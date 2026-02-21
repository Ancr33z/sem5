-- ============================================
-- УТИЛИТЫ И ИСПРАВЛЕНИЯ
-- ============================================
-- Объединенный файл для утилит, исправлений и недостающих функций
-- ============================================

-- ============================================
-- ЧАСТЬ 1: ОЧИСТКА СТАРЫХ ПРОЦЕДУР
-- ============================================

-- Удаляем ВСЕ варианты addmenuitemprocedure (процедуры и функции)
DO $$
DECLARE
    r RECORD;
BEGIN
    -- Удаляем все функции с таким именем
    FOR r IN 
        SELECT oid::regprocedure as func_name
        FROM pg_proc
        WHERE proname = 'addmenuitemprocedure'
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.func_name || ' CASCADE';
        RAISE NOTICE 'Удалена функция: %', r.func_name;
    END LOOP;
    
    -- Удаляем все процедуры с таким именем
    FOR r IN 
        SELECT oid::regprocedure as proc_name
        FROM pg_proc
        WHERE proname = 'addmenuitemprocedure'
    LOOP
        EXECUTE 'DROP PROCEDURE IF EXISTS ' || r.proc_name || ' CASCADE';
        RAISE NOTICE 'Удалена процедура: %', r.proc_name;
    END LOOP;
    
    IF NOT FOUND THEN
        RAISE NOTICE 'Процедуры/функции addmenuitemprocedure не найдены';
    END IF;
END $$;

-- ============================================
-- ЧАСТЬ 2: ИСПРАВЛЕНИЕ ФУНКЦИИ ПОДСВЕТКИ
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
        AND proname IN ('highlight_similar_words_trgm', 'get_orders', 'get_all_users', 'get_order_items', 'get_menuitems', 'get_promotions', 'get_promotion_by_code')
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.func_signature || ' CASCADE';
    END LOOP;
END $$;

-- Исправление функции highlight_similar_words_trgm для правильной подсветки опечаток
-- Функция теперь обрабатывает все слова из поискового запроса, а не только первое

CREATE OR REPLACE FUNCTION highlight_similar_words_trgm(
    p_text TEXT,
    p_search_text TEXT
)
RETURNS TEXT AS $$
DECLARE
    v_result TEXT;
    v_text_word TEXT;
    v_search_word TEXT;
    v_similarity REAL;
    v_threshold REAL := 0.15;  -- Снижен порог для лучшего поиска опечаток (было 0.2)
    v_escaped_word TEXT;
    v_word_array TEXT[];
    v_word TEXT;
    v_search_text_clean TEXT;
BEGIN
    -- Если текст или поисковый запрос пустые, возвращаем исходный текст
    IF p_text IS NULL OR p_search_text IS NULL OR LENGTH(TRIM(p_text)) = 0 OR LENGTH(TRIM(p_search_text)) = 0 THEN
        RETURN p_text;
    END IF;
    
    -- Инициализируем результат
    v_result := p_text;
    
    -- Очищаем поисковый запрос от спецсимволов и приводим к нижнему регистру
    v_search_text_clean := trim(regexp_replace(lower(p_search_text), '[^а-яА-Яa-zA-Z0-9\s]', ' ', 'g'));
    
    -- Разбиваем поисковый запрос на слова
    -- Используем regexp_split_to_array для разделения по пробелам
    v_word_array := regexp_split_to_array(v_search_text_clean, '\s+');
    
    -- Обрабатываем каждое слово из поискового запроса
    FOREACH v_word IN ARRAY v_word_array
    LOOP
        -- Пропускаем слишком короткие слова
        IF LENGTH(v_word) < 3 THEN
            CONTINUE;
        END IF;
        
        v_search_word := v_word;
        
        -- Находим все слова в тексте и проверяем similarity для каждого
        FOR v_text_word IN 
            SELECT (regexp_matches(p_text, '\m([а-яА-Яa-zA-Z0-9]{3,})\M', 'g'))[1]
        LOOP
            IF v_text_word IS NOT NULL AND LENGTH(v_text_word) >= 3 THEN
                -- Проверяем similarity (сравниваем в нижнем регистре)
                v_similarity := similarity(LOWER(v_text_word), v_search_word);
                
                IF v_similarity > v_threshold THEN
                    -- Экранируем специальные символы для regexp
                    v_escaped_word := regexp_replace(v_text_word, '([.*+?^${}()|[\]\\])', '\\\1', 'g');
                    
                    -- Проверяем, не подсвечено ли уже это слово
                    -- Используем более надежную проверку: ищем слово без учета регистра и без учета уже подсвеченных частей
                    IF v_result !~* ('<mark>' || regexp_replace(v_escaped_word, '([.*+?^${}()|[\]\\])', '\\\1', 'g') || '</mark>') THEN
                        -- Подсвечиваем найденное слово (все вхождения)
                        -- Используем CASE для сохранения регистра исходного слова
                        v_result := regexp_replace(
                            v_result,
                            '\m' || v_escaped_word || '\M',
                            '<mark>' || v_text_word || '</mark>',
                            'gi'  -- 'gi' - глобально и без учета регистра
                        );
                    END IF;
                END IF;
            END IF;
        END LOOP;
    END LOOP;
    
    RETURN v_result;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- ============================================
-- ЧАСТЬ 3: ИСПРАВЛЕНИЕ ОШИБОК ТИПОВ ДАННЫХ
-- ============================================

-- 1. Исправление get_orders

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

-- 2. Исправление get_all_users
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

-- 3. Исправление get_order_items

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

-- 4. Исправление authenticate_user (присваивания OUT параметров)
-- Эта функция уже должна быть исправлена в functions.sql, но на всякий случай проверьте
-- что присваивания имеют явное приведение типов:
-- o_full_name := v_user.full_name::TEXT;
-- o_phone_number := v_user.phone_number::TEXT;
-- o_email := v_user.email::TEXT;
-- o_account_type := v_user.account_type::TEXT;
-- o_created_at := v_user.created_at::TIMESTAMP;
-- o_image_path := v_user.image_path::TEXT;

-- ============================================
-- ЧАСТЬ 4: СОЗДАНИЕ НЕДОСТАЮЩИХ ФУНКЦИЙ
-- ============================================

-- 1. get_menuitems() - используется в call_get_menuitems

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

-- 2. get_promotions() - используется в call_get_promotions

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

-- 3. get_promotion_by_code() - используется в call_get_promotion_by_code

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
-- ЧАСТЬ 5: УТИЛИТЫ ДЛЯ ПОДСЧЕТА ФУНКЦИЙ
-- ============================================

-- Скрипт для подсчета всех функций в БД
-- Раскомментируйте следующие запросы для использования:

-- Всего функций в public схеме
-- SELECT COUNT(*) as total_functions 
-- FROM pg_proc 
-- WHERE pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public');

-- Наши функции (исключая системные pg_trgm, unaccent)
-- SELECT proname, pronargs, prokind
-- FROM pg_proc 
-- WHERE pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
--   AND proname NOT LIKE 'gin_%'
--   AND proname NOT LIKE 'gtrgm_%'
--   AND proname NOT LIKE 'similarity%'
--   AND proname NOT LIKE 'word_similarity%'
--   AND proname NOT LIKE 'strict_word_similarity%'
--   AND proname NOT LIKE 'unaccent%'
--   AND proname NOT IN ('set_limit', 'show_limit', 'show_trgm')
-- ORDER BY proname;

-- Системные функции pg_trgm
-- SELECT COUNT(*) as pg_trgm_functions
-- FROM pg_proc 
-- WHERE pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
--   AND (proname LIKE 'gin_%' 
--        OR proname LIKE 'gtrgm_%' 
--        OR proname LIKE 'similarity%'
--        OR proname LIKE 'word_similarity%'
--        OR proname LIKE 'strict_word_similarity%'
--        OR proname IN ('set_limit', 'show_limit', 'show_trgm'));

-- Функции unaccent
-- SELECT COUNT(*) as unaccent_functions
-- FROM pg_proc 
-- WHERE pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
--   AND proname LIKE 'unaccent%';
