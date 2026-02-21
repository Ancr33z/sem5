-- ============================================
-- РОЛИ И ПРАВА ДОСТУПА
-- ============================================
-- Объединенный файл для управления ролями PostgreSQL и проверки прав доступа
-- ============================================

-- ============================================
-- ЧАСТЬ 1: СОЗДАНИЕ РОЛЕЙ
-- ============================================

-- Удаление существующих ролей (если есть)
-- Сначала передаем владение объектами текущему пользователю, затем удаляем роли
DO $$
DECLARE
    current_user_name TEXT;
    r RECORD;
BEGIN
    -- Получаем имя текущего пользователя
    SELECT current_user INTO current_user_name;
    
    -- Для каждой роли передаем владение объектами текущему пользователю
    FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('app_admin', 'app_user', 'app_guest')
    LOOP
        -- Передаем владение таблицами
        EXECUTE format('REASSIGN OWNED BY %I TO %I', r.rolname, current_user_name);
        
        -- Отзываем все права
        EXECUTE format('REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM %I', r.rolname);
        EXECUTE format('REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM %I', r.rolname);
        EXECUTE format('REVOKE ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public FROM %I', r.rolname);
        EXECUTE format('REVOKE ALL PRIVILEGES ON ALL PROCEDURES IN SCHEMA public FROM %I', r.rolname);
        
        -- Удаляем роль
        BEGIN
            EXECUTE format('DROP ROLE %I', r.rolname);
        EXCEPTION WHEN OTHERS THEN
            -- Игнорируем ошибки при удалении (роль может не существовать или иметь другие зависимости)
            NULL;
        END;
    END LOOP;
END $$;

-- ============================================
-- СОЗДАНИЕ РОЛЕЙ
-- ============================================

-- Создаем роли с обработкой ошибок (если роль уже существует, пропускаем)
DO $$
BEGIN
    -- Роль администратора - полный доступ ко всем таблицам и функциям
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_admin') THEN
        CREATE ROLE app_admin WITH
            NOSUPERUSER
            NOCREATEDB
            NOCREATEROLE
            INHERIT
            LOGIN
            PASSWORD 'admin_password_change_me';
    END IF;
    
    -- Роль пользователя - ограниченный доступ (только чтение и свои данные)
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
        CREATE ROLE app_user WITH
            NOSUPERUSER
            NOCREATEDB
            NOCREATEROLE
            INHERIT
            LOGIN
            PASSWORD 'user_password_change_me';
    END IF;
    
    -- Роль гостя - минимальный доступ (только чтение публичных данных)
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_guest') THEN
        CREATE ROLE app_guest WITH
            NOSUPERUSER
            NOCREATEDB
            NOCREATEROLE
            INHERIT
            LOGIN
            PASSWORD 'guest_password_change_me';
    END IF;
END $$;

-- ============================================
-- ПРАВА ДОСТУПА ДЛЯ АДМИНИСТРАТОРА (app_admin)
-- ============================================

-- Полный доступ ко всем таблицам
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO app_admin;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO app_admin;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO app_admin;
GRANT ALL PRIVILEGES ON ALL PROCEDURES IN SCHEMA public TO app_admin;

-- Права на будущие объекты
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO app_admin;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO app_admin;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO app_admin;
-- ПРИМЕЧАНИЕ: PROCEDURES в PostgreSQL обрабатываются как FUNCTIONS, отдельная строка не нужна

-- ============================================
-- ПРАВА ДОСТУПА ДЛЯ ПОЛЬЗОВАТЕЛЯ (app_user)
-- ============================================

-- Чтение всех таблиц
GRANT SELECT ON ALL TABLES IN SCHEMA public TO app_user;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;

-- Вставка в таблицы (для создания заказов, отзывов)
GRANT INSERT ON users, orders, order_items, reviews TO app_user;

-- Обновление и удаление своих отзывов
GRANT UPDATE, DELETE ON reviews TO app_user;

-- Обновление своих данных
GRANT UPDATE ON users TO app_user;
GRANT UPDATE ON orders TO app_user;
-- ПРИМЕЧАНИЕ: Ограничение по user_id должно быть реализовано на уровне функций БД, 
-- а не через GRANT (GRANT не поддерживает WHERE)

-- Вызов функций (через процедуры call_*)
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO app_user;
GRANT EXECUTE ON ALL PROCEDURES IN SCHEMA public TO app_user;

-- Права на будущие объекты
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO app_user;
-- ПРИМЕЧАНИЕ: PROCEDURES в PostgreSQL обрабатываются как FUNCTIONS, отдельная строка не нужна

-- ============================================
-- ПРАВА ДОСТУПА ДЛЯ ГОСТЯ (app_guest)
-- ============================================

-- Только чтение публичных данных (меню, промокоды, отзывы)
GRANT SELECT ON menuitems, promotions, reviews TO app_guest;

-- Вызов функций для просмотра меню и отзывов
GRANT EXECUTE ON FUNCTION get_menuitems() TO app_guest;
-- search_menuitems имеет сигнатуру (TEXT, INTEGER DEFAULT NULL, INTEGER DEFAULT 0)
GRANT EXECUTE ON FUNCTION search_menuitems(TEXT, INTEGER, INTEGER) TO app_guest;
GRANT EXECUTE ON FUNCTION get_reviews(TEXT) TO app_guest;
GRANT EXECUTE ON FUNCTION get_reviews_by_item_id(INTEGER) TO app_guest;
GRANT EXECUTE ON FUNCTION get_promotions() TO app_guest;
GRANT EXECUTE ON FUNCTION get_promotion_by_code(TEXT) TO app_guest;

-- Вызов процедур для просмотра
GRANT EXECUTE ON PROCEDURE call_get_menuitems(TEXT) TO app_guest;
-- call_search_menuitems имеет сигнатуру (TEXT, TEXT, INTEGER, INTEGER)
GRANT EXECUTE ON PROCEDURE call_search_menuitems(TEXT, TEXT, INTEGER, INTEGER) TO app_guest;
GRANT EXECUTE ON PROCEDURE call_get_reviews(TEXT, TEXT) TO app_guest;
GRANT EXECUTE ON PROCEDURE call_get_reviews_by_item_id(TEXT, INTEGER) TO app_guest;
GRANT EXECUTE ON PROCEDURE call_get_promotions(TEXT) TO app_guest;
GRANT EXECUTE ON PROCEDURE call_get_promotion_by_code(TEXT, TEXT) TO app_guest;

-- Права для работы с отзывами пользователя
-- Обертываем в блок с обработкой ошибок, так как функции могут быть созданы позже
DO $$
BEGIN
    -- Функции для работы с отзывами
    IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_user_reviews' AND pronamespace = 'public'::regnamespace) THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION get_user_reviews(INTEGER) TO app_user, app_admin';
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_review' AND pronamespace = 'public'::regnamespace) THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION update_review(INTEGER, INTEGER, INTEGER, TEXT) TO app_user, app_admin';
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'delete_review' AND pronamespace = 'public'::regnamespace) THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION delete_review(INTEGER, INTEGER) TO app_user, app_admin';
    END IF;
    
    -- Процедуры для работы с отзывами
    IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'call_get_user_reviews' AND pronamespace = 'public'::regnamespace) THEN
        EXECUTE 'GRANT EXECUTE ON PROCEDURE call_get_user_reviews(TEXT, INTEGER) TO app_user, app_admin';
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'call_update_review' AND pronamespace = 'public'::regnamespace) THEN
        EXECUTE 'GRANT EXECUTE ON PROCEDURE call_update_review(TEXT, INTEGER, INTEGER, INTEGER, TEXT) TO app_user, app_admin';
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'call_delete_review' AND pronamespace = 'public'::regnamespace) THEN
        EXECUTE 'GRANT EXECUTE ON PROCEDURE call_delete_review(TEXT, INTEGER, INTEGER) TO app_user, app_admin';
    END IF;
EXCEPTION WHEN OTHERS THEN
    -- Игнорируем ошибки - функции могут быть созданы позже
    NULL;
END $$;

-- Права на будущие объекты
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO app_guest;

-- ============================================
-- ЧАСТЬ 2: ФУНКЦИИ ДЛЯ ПРОВЕРКИ ПРАВ ДОСТУПА
-- ============================================

-- Удаление всех функций перед созданием
DO $$
DECLARE
    r RECORD;
BEGIN
    -- Удаляем функции по именам
    FOR r IN 
        SELECT proname, oid::regprocedure as func_signature
        FROM pg_proc
        WHERE pronamespace = 'public'::regnamespace
        AND proname IN ('is_admin', 'can_edit_user', 'can_manage_orders', 'can_manage_menu', 'can_manage_promotions', 'can_manage_users', 'assign_user_role')
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.func_signature || ' CASCADE';
    END LOOP;
END $$;

-- Функция для проверки, является ли пользователь администратором
CREATE OR REPLACE FUNCTION is_admin(p_user_id INTEGER)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 
        FROM users 
        WHERE id = p_user_id 
        AND account_type = 'admin'
        AND banned = FALSE
    );
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Функция для проверки, может ли пользователь редактировать другого пользователя
CREATE OR REPLACE FUNCTION can_edit_user(
    p_current_user_id INTEGER,
    p_target_user_id INTEGER
)
RETURNS BOOLEAN AS $$
BEGIN
    -- Администратор может редактировать всех
    IF is_admin(p_current_user_id) THEN
        RETURN TRUE;
    END IF;
    
    -- Пользователь может редактировать только себя
    IF p_current_user_id = p_target_user_id THEN
        RETURN EXISTS (
            SELECT 1 
            FROM users 
            WHERE id = p_current_user_id 
            AND banned = FALSE
        );
    END IF;
    
    RETURN FALSE;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Функция для проверки, может ли пользователь управлять заказами
CREATE OR REPLACE FUNCTION can_manage_orders(p_user_id INTEGER)
RETURNS BOOLEAN AS $$
BEGIN
    -- Администратор может управлять всеми заказами
    IF is_admin(p_user_id) THEN
        RETURN TRUE;
    END IF;
    
    -- Обычный пользователь может управлять только своими заказами
    RETURN EXISTS (
        SELECT 1 
        FROM users 
        WHERE id = p_user_id 
        AND account_type IN ('user', 'admin')
        AND banned = FALSE
    );
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Функция для проверки, может ли пользователь управлять меню
CREATE OR REPLACE FUNCTION can_manage_menu(p_user_id INTEGER)
RETURNS BOOLEAN AS $$
BEGIN
    -- Только администратор может управлять меню
    RETURN is_admin(p_user_id);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Функция для проверки, может ли пользователь управлять промокодами
CREATE OR REPLACE FUNCTION can_manage_promotions(p_user_id INTEGER)
RETURNS BOOLEAN AS $$
BEGIN
    -- Только администратор может управлять промокодами
    RETURN is_admin(p_user_id);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Функция для проверки, может ли пользователь управлять пользователями
CREATE OR REPLACE FUNCTION can_manage_users(p_user_id INTEGER)
RETURNS BOOLEAN AS $$
BEGIN
    -- Только администратор может управлять пользователями
    RETURN is_admin(p_user_id);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- ============================================
-- ЧАСТЬ 3: ФУНКЦИЯ ДЛЯ НАЗНАЧЕНИЯ РОЛИ ПОЛЬЗОВАТЕЛЮ
-- ============================================

-- Функция для назначения роли пользователю по его account_type
CREATE OR REPLACE FUNCTION assign_user_role(
    p_user_id INTEGER,
    p_account_type TEXT
)
RETURNS VOID AS $$
DECLARE
    v_user_email TEXT;
    v_role_name TEXT;
BEGIN
    -- Получаем email пользователя
    SELECT email INTO v_user_email
    FROM users
    WHERE id = p_user_id;
    
    IF v_user_email IS NULL THEN
        RAISE EXCEPTION 'Пользователь с ID % не найден', p_user_id;
    END IF;
    
    -- Определяем роль на основе account_type
    CASE p_account_type
        WHEN 'admin' THEN
            v_role_name := 'app_admin';
        WHEN 'user' THEN
            v_role_name := 'app_user';
        WHEN 'guest' THEN
            v_role_name := 'app_guest';
        ELSE
            RAISE EXCEPTION 'Неизвестный тип аккаунта: %', p_account_type;
    END CASE;
    
    -- Проверяем, существует ли роль
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = v_role_name) THEN
        RAISE EXCEPTION 'Роль % не существует. Выполните создание ролей в начале этого файла', v_role_name;
    END IF;
    
    -- Обновляем account_type в таблице users
    UPDATE users
    SET account_type = p_account_type
    WHERE id = p_user_id;
    
    -- В реальном приложении подключение к БД должно происходить с соответствующей ролью
    -- на основе account_type пользователя
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- КОММЕНТАРИИ К ФУНКЦИЯМ
-- ============================================

COMMENT ON FUNCTION is_admin(INTEGER) IS 'Проверяет, является ли пользователь администратором';
COMMENT ON FUNCTION can_edit_user(INTEGER, INTEGER) IS 'Проверяет, может ли пользователь редактировать другого пользователя';
COMMENT ON FUNCTION can_manage_orders(INTEGER) IS 'Проверяет, может ли пользователь управлять заказами';
COMMENT ON FUNCTION can_manage_menu(INTEGER) IS 'Проверяет, может ли пользователь управлять меню';
COMMENT ON FUNCTION can_manage_promotions(INTEGER) IS 'Проверяет, может ли пользователь управлять промокодами';
COMMENT ON FUNCTION can_manage_users(INTEGER) IS 'Проверяет, может ли пользователь управлять пользователями';
COMMENT ON FUNCTION assign_user_role(INTEGER, TEXT) IS 'Назначает роль пользователю на основе account_type. В реальном приложении подключение к БД должно происходить с соответствующей ролью.';

-- ============================================
-- ПРИМЕЧАНИЯ
-- ============================================
-- 1. После создания ролей нужно изменить пароли на безопасные
-- 2. В production используйте сильные пароли
-- 3. Роли можно назначать пользователям через функцию assign_user_role()
-- 4. Приложение должно подключаться к БД с соответствующими ролями
-- ============================================
