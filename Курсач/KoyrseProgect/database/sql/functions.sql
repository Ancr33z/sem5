-- ============================================
-- PostgreSQL Functions для Restaurant App
-- ============================================
-- Все функции для работы с БД без прямых SELECT/UPDATE/INSERT в коде
-- ВСЯ ВАЛИДАЦИЯ выполняется в БД, не в React!
-- ВЫЗОВЫ БЕЗ SELECT - используется таблица результатов
-- ============================================

-- Создание служебной таблицы для результатов функций
-- Эта таблица используется для возврата результатов БЕЗ SELECT из основных таблиц
CREATE TABLE IF NOT EXISTS function_results (
    session_id TEXT PRIMARY KEY,
    result_data JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    expires_at TIMESTAMP DEFAULT NOW() + INTERVAL '1 minute'
);

-- Индекс для очистки устаревших записей
CREATE INDEX IF NOT EXISTS idx_function_results_expires ON function_results(expires_at);

-- ============================================
-- СОЗДАНИЕ ФУНКЦИЙ
-- ============================================
-- Примечание: Удаление функций выполняется в drop_all_functions_and_procedures.sql
-- ============================================

-- Функция для очистки устаревших записей
CREATE OR REPLACE FUNCTION cleanup_function_results()
RETURNS VOID AS $$
BEGIN
    DELETE FROM function_results WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- УСТАНОВКА ФУНКЦИЙ ПРОВЕРКИ ПРАВ ДОСТУПА
-- ============================================
-- Сначала устанавливаем функции проверки прав (из check_user_permission.sql)
-- Эти функции используются в других функциях для проверки доступа
-- ============================================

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
    IF is_admin(p_current_user_id) THEN
        RETURN TRUE;
    END IF;
    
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
    IF is_admin(p_user_id) THEN
        RETURN TRUE;
    END IF;
    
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
    RETURN is_admin(p_user_id);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Функция для проверки, может ли пользователь управлять промокодами
CREATE OR REPLACE FUNCTION can_manage_promotions(p_user_id INTEGER)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN is_admin(p_user_id);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Функция для проверки, может ли пользователь управлять пользователями
CREATE OR REPLACE FUNCTION can_manage_users(p_user_id INTEGER)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN is_admin(p_user_id);
END;
$$ LANGUAGE plpgsql IMMUTABLE;


-- ============================================
-- ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ВАЛИДАЦИИ
-- ============================================

-- Функция валидации email
CREATE OR REPLACE FUNCTION validate_email(p_email TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    IF p_email IS NULL OR LENGTH(TRIM(p_email)) = 0 THEN
        RETURN FALSE;
    END IF;
    RETURN p_email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$';
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Функция валидации телефона (минимум 10 цифр)
CREATE OR REPLACE FUNCTION validate_phone(p_phone TEXT)
RETURNS BOOLEAN AS $$
DECLARE
    v_clean_phone TEXT;
BEGIN
    IF p_phone IS NULL OR LENGTH(TRIM(p_phone)) = 0 THEN
        RETURN FALSE;
    END IF;
    v_clean_phone := REGEXP_REPLACE(p_phone, '[^0-9]', '', 'g');
    RETURN LENGTH(v_clean_phone) >= 10;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Функция валидации имени (минимум 2 символа, только буквы, пробелы, дефисы)
CREATE OR REPLACE FUNCTION validate_full_name(p_name TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    IF p_name IS NULL OR LENGTH(TRIM(p_name)) < 2 THEN
        RETURN FALSE;
    END IF;
    RETURN p_name ~* '^[A-Za-zА-Яа-яЁё\s\-\'']+$';
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Функция валидации пароля (минимум 6 символов, должна быть буква и цифра)
CREATE OR REPLACE FUNCTION validate_password(p_password TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    IF p_password IS NULL OR LENGTH(p_password) < 6 THEN
        RETURN FALSE;
    END IF;
    RETURN p_password ~* '[A-Za-z]' AND p_password ~* '[0-9]';
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Функция валидации цены (должна быть положительным числом)
CREATE OR REPLACE FUNCTION validate_price(p_price DECIMAL)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN p_price IS NOT NULL AND p_price > 0;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Функция валидации текста (не пустой, минимум 1 символ)
CREATE OR REPLACE FUNCTION validate_text(p_text TEXT, p_min_length INTEGER DEFAULT 1)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN p_text IS NOT NULL AND LENGTH(TRIM(p_text)) >= p_min_length;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- ============================================
-- AUTH FUNCTIONS (без SELECT в вызовах)
-- ============================================

-- Функция для аутентификации пользователя (возвращает через OUT параметры)
CREATE OR REPLACE FUNCTION authenticate_user(
    p_login TEXT,
    p_password TEXT,
    OUT o_id INTEGER,
    OUT o_full_name TEXT,
    OUT o_phone_number TEXT,
    OUT o_email TEXT,
    OUT o_account_type TEXT,
    OUT o_created_at TIMESTAMP,
    OUT o_image_path TEXT,
    OUT o_banned BOOLEAN,
    OUT o_needs_password BOOLEAN,
    OUT o_auth_success BOOLEAN,
    OUT o_error_message TEXT
) AS $$
DECLARE
    v_user RECORD;
BEGIN
    -- Инициализация OUT параметров
    o_id := NULL;
    o_full_name := NULL;
    o_phone_number := NULL;
    o_email := NULL;
    o_account_type := NULL;
    o_created_at := NULL;
    o_image_path := NULL;
    o_banned := NULL;
    o_needs_password := FALSE;
    o_auth_success := FALSE;
    o_error_message := NULL;

    -- Валидация входных данных
    IF p_login IS NULL OR LENGTH(TRIM(p_login)) = 0 THEN
        o_error_message := 'Логин не может быть пустым';
        RETURN;
    END IF;

    -- Ищем пользователя
    SELECT 
        u.id, u.full_name, u.phone_number, u.email, u.account_type,
        u.created_at, u.image_path, u.password, u.banned
    INTO v_user
    FROM users u
    WHERE (u.phone_number = TRIM(p_login) OR u.email = TRIM(p_login))
    LIMIT 1;

    IF NOT FOUND THEN
        o_error_message := 'Пользователь не найден';
        RETURN;
    END IF;

    -- Заполняем OUT параметры с явным приведением типов
    o_id := v_user.id;
    o_full_name := v_user.full_name::TEXT;
    o_phone_number := v_user.phone_number::TEXT;
    o_email := v_user.email::TEXT;
    o_account_type := v_user.account_type::TEXT;
    o_created_at := v_user.created_at::TIMESTAMP;
    o_image_path := v_user.image_path::TEXT;
    o_banned := v_user.banned;

    IF v_user.banned THEN
        o_error_message := 'Ваш аккаунт заблокирован';
        RETURN;
    END IF;

    IF v_user.password IS NULL OR v_user.password = '' THEN
        o_needs_password := TRUE;
        RETURN;
    END IF;

    IF v_user.password = p_password THEN
        o_auth_success := TRUE;
    ELSE
        o_error_message := 'Неверный пароль';
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Функция для смены пароля (OUT параметры)
CREATE OR REPLACE FUNCTION change_user_password(
    p_user_id INTEGER,
    p_password TEXT,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT
) AS $$
BEGIN
    o_success := FALSE;
    o_error_message := NULL;

    IF p_user_id IS NULL OR p_user_id <= 0 THEN
        o_error_message := 'Неверный ID пользователя';
        RETURN;
    END IF;

    IF NOT validate_password(p_password) THEN
        o_error_message := 'Пароль должен содержать минимум 6 символов, включая букву и цифру';
        RETURN;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id) THEN
        o_error_message := 'Пользователь не найден';
        RETURN;
    END IF;

    UPDATE users SET password = p_password WHERE id = p_user_id;
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- USER FUNCTIONS (объединенные где возможно)
-- ============================================

-- Функция для получения всех пользователей (возвращает TABLE, но вызывается без SELECT в коде)
CREATE OR REPLACE FUNCTION get_all_users()
RETURNS TABLE (
    id INTEGER,
    full_name TEXT,
    phone_number TEXT,
    email TEXT,
    account_type TEXT,
    created_at TIMESTAMP,
    image_path TEXT,
    banned BOOLEAN
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        u.id, 
        u.full_name::TEXT, 
        u.phone_number::TEXT, 
        u.email::TEXT, 
        u.account_type::TEXT,
        u.created_at::TIMESTAMP, 
        u.image_path::TEXT, 
        u.banned
    FROM users u
    ORDER BY u.created_at DESC;
END;
$$ LANGUAGE plpgsql;

-- Функция для обновления пользователя (OUT параметры)
CREATE OR REPLACE FUNCTION update_user(
    p_current_user_id INTEGER,
    p_user_id INTEGER,
    p_full_name TEXT,
    p_phone_number TEXT,
    p_email TEXT,
    p_account_type TEXT,
    p_image_path TEXT,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT
) AS $$
BEGIN
    o_success := FALSE;
    o_error_message := NULL;
    
    -- Проверка прав доступа
    IF NOT can_edit_user(p_current_user_id, p_user_id) THEN
        o_error_message := 'Недостаточно прав для редактирования пользователя';
        RETURN;
    END IF;

    IF p_user_id IS NULL OR p_user_id <= 0 THEN
        o_error_message := 'Неверный ID пользователя';
        RETURN;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id) THEN
        o_error_message := 'Пользователь не найден';
        RETURN;
    END IF;

    IF p_full_name IS NOT NULL AND NOT validate_full_name(p_full_name) THEN
        o_error_message := 'Имя должно содержать минимум 2 символа и состоять только из букв';
        RETURN;
    END IF;

    IF p_phone_number IS NOT NULL AND NOT validate_phone(p_phone_number) THEN
        o_error_message := 'Телефон должен содержать минимум 10 цифр';
        RETURN;
    END IF;

    IF p_email IS NOT NULL AND NOT validate_email(p_email) THEN
        o_error_message := 'Некорректный формат email';
        RETURN;
    END IF;

    IF p_account_type IS NOT NULL AND p_account_type NOT IN ('user', 'admin', 'guest') THEN
        o_error_message := 'Тип аккаунта должен быть: user, admin или guest';
        RETURN;
    END IF;

    IF p_email IS NOT NULL AND EXISTS (
        SELECT 1 FROM users WHERE email = TRIM(p_email) AND id != p_user_id
    ) THEN
        o_error_message := 'Пользователь с таким email уже существует';
        RETURN;
    END IF;

    IF p_phone_number IS NOT NULL AND EXISTS (
        SELECT 1 FROM users WHERE phone_number = TRIM(p_phone_number) AND id != p_user_id
    ) THEN
        o_error_message := 'Пользователь с таким телефоном уже существует';
        RETURN;
    END IF;

    UPDATE users 
    SET 
        full_name = COALESCE(TRIM(p_full_name), full_name),
        phone_number = COALESCE(TRIM(p_phone_number), phone_number),
        email = COALESCE(TRIM(p_email), email),
        account_type = COALESCE(p_account_type, account_type),
        image_path = COALESCE(p_image_path, image_path)
    WHERE id = p_user_id;
    
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- Функция для создания пользователя (OUT параметры)
CREATE OR REPLACE FUNCTION create_user(
    p_full_name TEXT,
    p_phone_number TEXT,
    p_email TEXT,
    p_account_type TEXT DEFAULT 'user',
    OUT o_user_id INTEGER,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT
) AS $$
BEGIN
    o_user_id := NULL;
    o_success := FALSE;
    o_error_message := NULL;

    IF NOT validate_full_name(p_full_name) THEN
        o_error_message := 'Имя должно содержать минимум 2 символа и состоять только из букв';
        RETURN;
    END IF;

    IF NOT validate_phone(p_phone_number) THEN
        o_error_message := 'Телефон должен содержать минимум 10 цифр';
        RETURN;
    END IF;

    IF NOT validate_email(p_email) THEN
        o_error_message := 'Некорректный формат email';
        RETURN;
    END IF;

    IF p_account_type NOT IN ('user', 'admin', 'guest') THEN
        o_error_message := 'Тип аккаунта должен быть: user, admin или guest';
        RETURN;
    END IF;

    IF EXISTS (SELECT 1 FROM users WHERE email = TRIM(p_email) OR phone_number = TRIM(p_phone_number)) THEN
        o_error_message := 'Пользователь с таким email или телефоном уже существует';
        RETURN;
    END IF;

    INSERT INTO users(full_name, email, phone_number, account_type, created_at)
    VALUES (TRIM(p_full_name), TRIM(p_email), TRIM(p_phone_number), p_account_type, NOW())
    RETURNING id INTO o_user_id;
    
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- Функция для бана/разбана пользователя (OUT параметры)
CREATE OR REPLACE FUNCTION ban_user(
    p_current_user_id INTEGER,
    p_user_id INTEGER,
    p_banned BOOLEAN,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT
) AS $$
BEGIN
    o_success := FALSE;
    o_error_message := NULL;
    
    -- Проверка прав доступа - только администратор может банить пользователей
    IF NOT can_manage_users(p_current_user_id) THEN
        o_error_message := 'Только администратор может блокировать пользователей';
        RETURN;
    END IF;

    IF p_user_id IS NULL OR p_user_id <= 0 THEN
        o_error_message := 'Неверный ID пользователя';
        RETURN;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id) THEN
        o_error_message := 'Пользователь не найден';
        RETURN;
    END IF;

    UPDATE users SET banned = p_banned WHERE id = p_user_id;
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- ORDER FUNCTIONS (объединенные)
-- ============================================

-- Функция для получения заказов (универсальная - для всех или для одного пользователя)
CREATE OR REPLACE FUNCTION get_orders(p_user_id INTEGER DEFAULT NULL)
RETURNS TABLE (
    id INTEGER,
    total_amount DECIMAL,
    created_at TIMESTAMP,
    payment_status TEXT
) AS $$
BEGIN
    IF p_user_id IS NULL OR p_user_id <= 0 THEN
        RETURN QUERY
        SELECT o.id, o.total_amount, o.created_at::TIMESTAMP, o.payment_status::TEXT
        FROM orders o
        ORDER BY o.created_at DESC;
    ELSE
        RETURN QUERY
        SELECT o.id, o.total_amount, o.created_at::TIMESTAMP, o.payment_status::TEXT
        FROM orders o
        WHERE o.user_id = p_user_id
        ORDER BY o.created_at DESC;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Функция для получения элементов заказа
CREATE OR REPLACE FUNCTION get_order_items(p_order_id INTEGER)
RETURNS TABLE (
    menu_item_id INTEGER,
    quantity INTEGER,
    id INTEGER,
    name TEXT,
    description TEXT,
    price DECIMAL,
    imagepath TEXT,
    fulldescription TEXT,
    category TEXT
) AS $$
BEGIN
    IF p_order_id IS NULL OR p_order_id <= 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT 
        oi.menu_item_id, 
        oi.quantity, 
        mi.id, 
        mi.name::TEXT, 
        mi.description::TEXT,
        mi.price, 
        mi.imagepath::TEXT, 
        mi.fulldescription::TEXT, 
        mi.category::TEXT
    FROM order_items oi
    JOIN menuitems mi ON oi.menu_item_id = mi.id
    WHERE oi.order_id = p_order_id;
END;
$$ LANGUAGE plpgsql;

-- Функция для создания заказа (OUT параметры)
CREATE OR REPLACE FUNCTION create_order(
    p_user_id INTEGER,
    p_total_amount DECIMAL,
    p_payment_method TEXT,
    p_items JSONB,
    OUT o_order_id INTEGER,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT
) AS $$
DECLARE
    v_item JSONB;
    v_item_id INTEGER;
    v_quantity INTEGER;
    v_price DECIMAL;
BEGIN
    o_order_id := NULL;
    o_success := FALSE;
    o_error_message := NULL;

    IF p_user_id IS NULL OR p_user_id <= 0 THEN
        o_error_message := 'Неверный ID пользователя';
        RETURN;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id) THEN
        o_error_message := 'Пользователь не найден';
        RETURN;
    END IF;

    IF NOT validate_price(p_total_amount) THEN
        o_error_message := 'Сумма заказа должна быть положительным числом';
        RETURN;
    END IF;

    IF p_payment_method IS NULL OR LENGTH(TRIM(p_payment_method)) = 0 THEN
        o_error_message := 'Метод оплаты не указан';
        RETURN;
    END IF;

    IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
        o_error_message := 'Заказ не может быть пустым';
        RETURN;
    END IF;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        v_item_id := (v_item->>'id')::INTEGER;
        v_quantity := (v_item->>'quantity')::INTEGER;
        v_price := (v_item->>'price')::DECIMAL;

        IF v_item_id IS NULL OR v_item_id <= 0 THEN
            o_error_message := 'Неверный ID элемента меню';
            RETURN;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM menuitems WHERE id = v_item_id) THEN
            o_error_message := 'Элемент меню с ID ' || v_item_id || ' не найден';
            RETURN;
        END IF;

        IF v_quantity IS NULL OR v_quantity <= 0 THEN
            o_error_message := 'Количество должно быть положительным числом';
            RETURN;
        END IF;

        IF NOT validate_price(v_price) THEN
            o_error_message := 'Цена должна быть положительным числом';
            RETURN;
        END IF;
    END LOOP;

    -- Для наличных (Cash) устанавливаем статус 'confirmed', так как оплата происходит при получении
    -- Для других методов оплаты - 'pending'
    INSERT INTO orders(user_id, total_amount, payment_status)
    VALUES (
        p_user_id, 
        p_total_amount, 
        CASE WHEN UPPER(TRIM(p_payment_method)) = 'CASH' THEN 'confirmed' ELSE 'pending' END
    )
    RETURNING id INTO o_order_id;
    
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        INSERT INTO order_items(order_id, menu_item_id, quantity, unit_price)
        VALUES (
            o_order_id,
            (v_item->>'id')::INTEGER,
            (v_item->>'quantity')::INTEGER,
            (v_item->>'price')::DECIMAL
        );
    END LOOP;
    
    INSERT INTO payments(order_id, payment_method, amount)
    VALUES (o_order_id, TRIM(p_payment_method), p_total_amount);
    
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- Функция для обновления статуса заказа (OUT параметры)
CREATE OR REPLACE FUNCTION update_order_status(
    p_order_id INTEGER,
    p_status TEXT,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT
) AS $$
BEGIN
    o_success := FALSE;
    o_error_message := NULL;

    IF p_order_id IS NULL OR p_order_id <= 0 THEN
        o_error_message := 'Неверный ID заказа';
        RETURN;
    END IF;

    IF p_status IS NULL OR p_status NOT IN ('pending', 'confirmed', 'cancelled') THEN
        o_error_message := 'Статус должен быть: pending, confirmed или cancelled';
        RETURN;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM orders WHERE id = p_order_id) THEN
        o_error_message := 'Заказ не найден';
        RETURN;
    END IF;

    UPDATE orders SET payment_status = p_status WHERE id = p_order_id;
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- PROMOTION FUNCTIONS
-- ============================================

-- Функция для обновления промокода (OUT параметры)
CREATE OR REPLACE FUNCTION update_promotion(
    p_user_id INTEGER,
    p_promo_id INTEGER,
    p_description TEXT,
    p_discount_type TEXT,
    p_discount_value DECIMAL,
    p_special_application TEXT,
    p_valid_from TIMESTAMP,
    p_valid_to TIMESTAMP,
    p_usage_limit INTEGER,
    p_min_order_amount DECIMAL,
    p_active BOOLEAN,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT
) AS $$
BEGIN
    o_success := FALSE;
    o_error_message := NULL;
    
    -- Проверка прав доступа - только администратор может обновлять промокоды
    IF NOT can_manage_promotions(p_user_id) THEN
        o_error_message := 'Только администратор может обновлять промокоды';
        RETURN;
    END IF;

    IF p_promo_id IS NULL OR p_promo_id <= 0 THEN
        o_error_message := 'Неверный ID промокода';
        RETURN;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM promotions WHERE id = p_promo_id) THEN
        o_error_message := 'Промокод не найден';
        RETURN;
    END IF;

    IF NOT validate_text(p_description, 1) THEN
        o_error_message := 'Описание не может быть пустым';
        RETURN;
    END IF;

    IF p_discount_type NOT IN ('percentage', 'fixed_amount', 'special_offer') THEN
        o_error_message := 'Тип скидки должен быть: percentage, fixed_amount или special_offer';
        RETURN;
    END IF;

    IF p_discount_value IS NULL OR p_discount_value < 0 THEN
        o_error_message := 'Значение скидки должно быть неотрицательным числом';
        RETURN;
    END IF;

    IF p_valid_from IS NULL OR p_valid_to IS NULL THEN
        o_error_message := 'Даты начала и окончания должны быть указаны';
        RETURN;
    END IF;

    IF p_valid_from >= p_valid_to THEN
        o_error_message := 'Дата начала должна быть раньше даты окончания';
        RETURN;
    END IF;

    IF p_usage_limit IS NOT NULL AND p_usage_limit < 0 THEN
        o_error_message := 'Лимит использования должен быть неотрицательным числом';
        RETURN;
    END IF;

    IF p_min_order_amount IS NOT NULL AND p_min_order_amount < 0 THEN
        o_error_message := 'Минимальная сумма заказа должна быть неотрицательным числом';
        RETURN;
    END IF;

    UPDATE promotions 
    SET 
        description = TRIM(p_description),
        discount_type = p_discount_type,
        discount_value = p_discount_value,
        special_application = p_special_application,
        valid_from = p_valid_from,
        valid_to = p_valid_to,
        usage_limit = p_usage_limit,
        min_order_amount = p_min_order_amount,
        active = p_active
    WHERE id = p_promo_id;
    
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- REGISTRATION FUNCTION (с валидацией, OUT параметры)
-- ============================================

CREATE OR REPLACE FUNCTION register_user(
    p_full_name TEXT,
    p_phone TEXT,
    p_account_type TEXT,
    p_email TEXT,
    p_password TEXT,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT
) AS $$
BEGIN
    o_success := FALSE;
    o_error_message := NULL;

    IF NOT validate_full_name(p_full_name) THEN
        o_error_message := 'Имя должно содержать минимум 2 символа и состоять только из букв';
        RETURN;
    END IF;

    IF NOT validate_phone(p_phone) THEN
        o_error_message := 'Телефон должен содержать минимум 10 цифр';
        RETURN;
    END IF;

    IF NOT validate_email(p_email) THEN
        o_error_message := 'Некорректный формат email';
        RETURN;
    END IF;

    IF NOT validate_password(p_password) THEN
        o_error_message := 'Пароль должен содержать минимум 6 символов, включая букву и цифру';
        RETURN;
    END IF;

    IF p_account_type NOT IN ('user', 'admin', 'guest') THEN
        o_error_message := 'Тип аккаунта должен быть: user, admin или guest';
        RETURN;
    END IF;

    IF EXISTS (SELECT 1 FROM users WHERE email = TRIM(p_email) OR phone_number = TRIM(p_phone)) THEN
        o_error_message := 'Пользователь с таким email или телефоном уже существует';
        RETURN;
    END IF;

    INSERT INTO users(full_name, email, phone_number, account_type, password, created_at)
    VALUES (TRIM(p_full_name), TRIM(p_email), TRIM(p_phone), p_account_type, p_password, NOW());
    
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- MENU ITEM FUNCTION (с валидацией, OUT параметры)
-- ============================================

CREATE OR REPLACE FUNCTION addmenuitemprocedure(
    p_user_id INTEGER,
    p_name TEXT,
    p_description TEXT,
    p_price NUMERIC,
    p_imagepath TEXT,
    p_fulldescription TEXT,
    p_category TEXT,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT
) AS $$
BEGIN
    o_success := FALSE;
    o_error_message := NULL;
    
    -- Проверка прав доступа - только администратор может добавлять элементы меню
    IF NOT can_manage_menu(p_user_id) THEN
        o_error_message := 'Только администратор может добавлять элементы меню';
        RETURN;
    END IF;

    IF NOT validate_text(p_name, 1) THEN
        o_error_message := 'Название не может быть пустым';
        RETURN;
    END IF;

    IF NOT validate_text(p_description, 1) THEN
        o_error_message := 'Описание не может быть пустым';
        RETURN;
    END IF;

    IF NOT validate_price(p_price) THEN
        o_error_message := 'Цена должна быть положительным числом';
        RETURN;
    END IF;

    IF NOT validate_text(p_imagepath, 1) THEN
        o_error_message := 'Путь к изображению не может быть пустым';
        RETURN;
    END IF;

    IF p_category IS NULL OR LENGTH(TRIM(p_category)) = 0 THEN
        o_error_message := 'Категория не может быть пустой';
        RETURN;
    END IF;

    INSERT INTO menuitems(name, description, price, imagepath, fulldescription, category)
    VALUES (TRIM(p_name), TRIM(p_description), p_price, TRIM(p_imagepath), 
            COALESCE(TRIM(p_fulldescription), TRIM(p_description)), TRIM(p_category));
    
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- ФУНКЦИЯ ДЛЯ ДОБАВЛЕНИЯ ОТЗЫВА
-- ============================================

CREATE OR REPLACE PROCEDURE add_review(
    p_user_id INTEGER,
    p_menu_item_id INTEGER,
    p_rating INTEGER,
    p_review_text TEXT
) AS $$
BEGIN
    -- Валидация рейтинга
    IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'Рейтинг должен быть от 1 до 5';
    END IF;
    
    -- Валидация текста отзыва
    IF p_review_text IS NULL OR LENGTH(TRIM(p_review_text)) = 0 THEN
        RAISE EXCEPTION 'Текст отзыва не может быть пустым';
    END IF;
    
    -- Валидация пользователя
    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id) THEN
        RAISE EXCEPTION 'Пользователь не найден';
    END IF;
    
    -- Валидация меню элемента
    IF NOT EXISTS (SELECT 1 FROM menuitems WHERE id = p_menu_item_id) THEN
        RAISE EXCEPTION 'Элемент меню не найден';
    END IF;
    
    -- Вставляем отзыв
    -- Триггер reviews_tsvector_update() автоматически обновит search_vector (tsvector) для полнотекстового поиска
    INSERT INTO reviews(user_id, menu_item_id, rating, review_text, created_at)
    VALUES (p_user_id, p_menu_item_id, p_rating, TRIM(p_review_text), NOW());
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- ФУНКЦИИ ДЛЯ РАБОТЫ С МЕНЮ И ПРОМОКОДАМИ
-- ============================================

-- Функция для получения всех элементов меню (для select)
CREATE OR REPLACE FUNCTION get_menuitems()
RETURNS TABLE (
    id INTEGER,
    name TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        mi.id,
        mi.name::TEXT
    FROM menuitems mi
    ORDER BY mi.name;
END;
$$ LANGUAGE plpgsql;

-- Функция для получения всех промокодов
CREATE OR REPLACE FUNCTION get_promotions()
RETURNS TABLE (
    id INTEGER,
    promo_code TEXT,
    description TEXT,
    discount_type TEXT,
    discount_value DECIMAL,
    special_application TEXT,
    valid_from TIMESTAMP,
    valid_to TIMESTAMP,
    usage_limit INTEGER,
    min_order_amount DECIMAL,
    active BOOLEAN
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        p.id,
        p.promo_code::TEXT,
        p.description::TEXT,
        p.discount_type::TEXT,
        p.discount_value,
        p.special_application::TEXT,
        p.valid_from::TIMESTAMP,
        p.valid_to::TIMESTAMP,
        p.usage_limit,
        p.min_order_amount,
        p.active
    FROM promotions p
    ORDER BY p.valid_from DESC;
END;
$$ LANGUAGE plpgsql;

-- Функция для получения промокода по коду
CREATE OR REPLACE FUNCTION get_promotion_by_code(p_code TEXT)
RETURNS TABLE (
    id INTEGER,
    promo_code TEXT,
    description TEXT,
    discount_type TEXT,
    discount_value DECIMAL,
    special_application TEXT,
    valid_from TIMESTAMP,
    valid_to TIMESTAMP,
    usage_limit INTEGER,
    min_order_amount DECIMAL,
    active BOOLEAN
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        p.id,
        p.promo_code::TEXT,
        p.description::TEXT,
        p.discount_type::TEXT,
        p.discount_value,
        p.special_application::TEXT,
        p.valid_from::TIMESTAMP,
        p.valid_to::TIMESTAMP,
        p.usage_limit,
        p.min_order_amount,
        p.active
    FROM promotions p
    WHERE UPPER(TRIM(p.promo_code)) = UPPER(TRIM(p_code))
    LIMIT 1;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- ПРИМЕЧАНИЕ О ФУНКЦИЯХ ПОЛНОТЕКСТОВОГО ПОИСКА
-- ============================================
-- Функции search_menuitems и get_reviews определены в fulltext_search_setup.sql
-- Они реализуют полнотекстовый поиск с поддержкой опечаток, ранжированием и подсветкой
-- 
-- Установка:
-- 1. Выполните fulltext_search_setup.sql для создания функций поиска
-- 2. Затем используйте функции через процедуры call_search_menuitems и call_get_reviews
-- ============================================

-- ============================================
-- ПРИМЕЧАНИЕ О СИСТЕМНЫХ ФУНКЦИЯХ
-- ============================================
-- В БД есть ~43 функции, но большинство из них - это системные функции PostgreSQL:
-- - gin_trgm_* - функции для полнотекстового поиска (расширение pg_trgm)
-- - similarity_* - функции для поиска похожих строк
-- - unaccent_* - функции для удаления диакритических знаков
-- - gtrgm_* - функции для работы с триграммами
-- 
-- ЭТИ ФУНКЦИИ НЕ НУЖНО УДАЛЯТЬ - они используются для полнотекстового поиска!
-- 
-- Наши функции (которые мы создали):
-- - authenticate_user
-- - change_user_password
-- - get_all_users
-- - update_user
-- - create_user
-- - ban_user
-- - get_orders
-- - get_order_items
-- - create_order
-- - update_order_status
-- - get_promotions
-- - get_promotion_by_code
-- - update_promotion
-- - register_user
-- - addmenuitemprocedure
-- - get_menuitems
-- - get_reviews_by_item_id
-- - add_review
-- + вспомогательные функции валидации (validate_*)
-- + функции полнотекстового поиска (search_menuitems, get_reviews) - в fulltext_search_setup.sql
-- ============================================

-- ============================================
-- ФУНКЦИЯ ДЛЯ ПОЛУЧЕНИЯ ОТЗЫВОВ ПО МЕНЮ ИТЕМУ
-- ============================================

CREATE OR REPLACE FUNCTION get_reviews_by_item_id(p_menu_item_id INTEGER)
RETURNS TABLE (
    id INTEGER,
    rating INTEGER,
    review_text TEXT,
    created_at TIMESTAMP,
    user_name TEXT,
    avg_rating NUMERIC,
    review_count BIGINT
) AS $$
DECLARE
    v_avg_rating NUMERIC;
    v_review_count BIGINT;
BEGIN
    -- Вычисляем средний рейтинг и количество отзывов один раз
    SELECT COALESCE(AVG(r.rating), 0), COUNT(*)
    INTO v_avg_rating, v_review_count
    FROM reviews r
    WHERE r.menu_item_id = p_menu_item_id;
    
    -- Возвращаем отзывы с вычисленными значениями
    RETURN QUERY
    SELECT 
        r.id,
        r.rating,
        r.review_text::TEXT,
        r.created_at::TIMESTAMP as created_at,
        u.full_name::TEXT as user_name,
        v_avg_rating as avg_rating,
        v_review_count as review_count
    FROM reviews r
    JOIN users u ON r.user_id = u.id
    WHERE r.menu_item_id = p_menu_item_id
    ORDER BY r.created_at DESC;
END;
$$ LANGUAGE plpgsql;