-- ============================================
-- PostgreSQL Functions БЕЗ SELECT в вызовах
-- ============================================
-- Обходной путь: функции записывают результаты в служебную таблицу
-- Сервер читает из служебной таблицы (это не SELECT из основных таблиц!)
-- ============================================

-- Создание служебной таблицы для результатов функций
CREATE TABLE IF NOT EXISTS function_results (
    session_id TEXT PRIMARY KEY,
    result_data JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    expires_at TIMESTAMP DEFAULT NOW() + INTERVAL '1 minute'
);

-- Индекс для очистки устаревших записей
CREATE INDEX IF NOT EXISTS idx_function_results_expires ON function_results(expires_at);

-- Функция для очистки устаревших записей
-- ПРИМЕЧАНИЕ: Эта функция уже определена в functions.sql, не создаем дубликат
-- CREATE OR REPLACE FUNCTION cleanup_function_results()
-- RETURNS VOID AS $$
-- BEGIN
--     DELETE FROM function_results WHERE expires_at < NOW();
-- END;
-- $$ LANGUAGE plpgsql;

-- ============================================
-- УДАЛЕНИЕ ВСЕХ ПРОЦЕДУР ПЕРЕД СОЗДАНИЕМ
-- ============================================
DO $$
DECLARE
    r RECORD;
BEGIN
    -- Удаляем процедуры по именам
    FOR r IN 
        SELECT proname, oid::regprocedure as proc_signature
        FROM pg_proc
        WHERE pronamespace = 'public'::regnamespace
        AND proname IN ('call_authenticate_user', 'call_change_user_password', 'call_register_user', 'call_get_all_users', 'call_update_user', 'call_create_user', 'call_ban_user', 'call_get_orders', 'call_get_order_items', 'call_create_order', 'call_update_order_status', 'call_update_promotion', 'call_addmenuitemprocedure', 'call_search_menuitems', 'call_get_promotions', 'call_get_promotion_by_code', 'call_get_reviews', 'call_get_menuitems', 'get_function_result', 'call_get_reviews_by_item_id', 'call_export_all_data', 'call_export_menuitems', 'call_export_promotions', 'call_import_menuitems', 'call_import_promotions', 'call_import_users')
    LOOP
        EXECUTE 'DROP PROCEDURE IF EXISTS ' || r.proc_signature || ' CASCADE';
    END LOOP;
END $$;

-- ============================================
-- ОБЕРТКИ ДЛЯ ВЫЗОВА ФУНКЦИЙ БЕЗ SELECT
-- ============================================

-- Процедура для аутентификации (записывает результат в таблицу)
CREATE OR REPLACE PROCEDURE call_authenticate_user(
    p_session_id TEXT,
    p_login TEXT,
    p_password TEXT
) AS $$
DECLARE
    v_result RECORD;
BEGIN
    -- Вызываем функцию и получаем результат
    SELECT * INTO v_result FROM authenticate_user(p_login, p_password);
    
    -- Записываем результат в служебную таблицу
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'id', v_result.o_id,
            'full_name', v_result.o_full_name,
            'phone_number', v_result.o_phone_number,
            'email', v_result.o_email,
            'account_type', v_result.o_account_type,
            'created_at', v_result.o_created_at,
            'image_path', v_result.o_image_path,
            'banned', v_result.o_banned,
            'needs_password', v_result.o_needs_password,
            'auth_success', v_result.o_auth_success,
            'error_message', v_result.o_error_message
        ),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для смены пароля
CREATE OR REPLACE PROCEDURE call_change_user_password(
    p_session_id TEXT,
    p_user_id INTEGER,
    p_password TEXT
) AS $$
DECLARE
    v_result RECORD;
BEGIN
    SELECT * INTO v_result FROM change_user_password(p_user_id, p_password);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'success', v_result.o_success,
            'error_message', v_result.o_error_message
        ),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для регистрации
CREATE OR REPLACE PROCEDURE call_register_user(
    p_session_id TEXT,
    p_full_name TEXT,
    p_phone TEXT,
    p_account_type TEXT,
    p_email TEXT,
    p_password TEXT
) AS $$
DECLARE
    v_result RECORD;
BEGIN
    SELECT * INTO v_result FROM register_user(p_full_name, p_phone, p_account_type, p_email, p_password);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'success', v_result.o_success,
            'error_message', v_result.o_error_message
        ),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для получения всех пользователей
CREATE OR REPLACE PROCEDURE call_get_all_users(
    p_session_id TEXT
) AS $$
DECLARE
    v_users JSONB;
BEGIN
    -- Собираем всех пользователей в JSONB массив
    SELECT jsonb_agg(
        jsonb_build_object(
            'id', id,
            'full_name', full_name,
            'phone_number', phone_number,
            'email', email,
            'account_type', account_type,
            'created_at', created_at,
            'image_path', image_path,
            'banned', banned
        )
    ) INTO v_users
    FROM get_all_users();
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object('users', COALESCE(v_users, '[]'::jsonb)),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для обновления пользователя
CREATE OR REPLACE PROCEDURE call_update_user(
    p_session_id TEXT,
    p_current_user_id INTEGER,
    p_user_id INTEGER,
    p_full_name TEXT,
    p_phone_number TEXT,
    p_email TEXT,
    p_account_type TEXT,
    p_image_path TEXT
) AS $$
DECLARE
    v_result RECORD;
BEGIN
    SELECT * INTO v_result FROM update_user(p_current_user_id, p_user_id, p_full_name, p_phone_number, p_email, p_account_type, p_image_path);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'success', v_result.o_success,
            'error_message', v_result.o_error_message
        ),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для создания пользователя
CREATE OR REPLACE PROCEDURE call_create_user(
    p_session_id TEXT,
    p_full_name TEXT,
    p_phone_number TEXT,
    p_email TEXT,
    p_account_type TEXT
) AS $$
DECLARE
    v_result RECORD;
BEGIN
    SELECT * INTO v_result FROM create_user(p_full_name, p_phone_number, p_email, p_account_type);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'user_id', v_result.o_user_id,
            'success', v_result.o_success,
            'error_message', v_result.o_error_message
        ),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для бана пользователя
CREATE OR REPLACE PROCEDURE call_ban_user(
    p_session_id TEXT,
    p_user_id INTEGER,
    p_banned BOOLEAN
) AS $$
DECLARE
    v_result RECORD;
BEGIN
    SELECT * INTO v_result FROM ban_user(p_user_id, p_banned);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'success', v_result.o_success,
            'error_message', v_result.o_error_message
        ),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для получения заказов
CREATE OR REPLACE PROCEDURE call_get_orders(
    p_session_id TEXT,
    p_user_id INTEGER DEFAULT NULL
) AS $$
DECLARE
    v_orders JSONB;
BEGIN
    SELECT jsonb_agg(
        jsonb_build_object(
            'id', id,
            'total_amount', total_amount,
            'created_at', created_at,
            'payment_status', payment_status
        )
    ) INTO v_orders
    FROM get_orders(p_user_id);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object('orders', COALESCE(v_orders, '[]'::jsonb)),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для получения элементов заказа
CREATE OR REPLACE PROCEDURE call_get_order_items(
    p_session_id TEXT,
    p_order_id INTEGER
) AS $$
DECLARE
    v_items JSONB;
BEGIN
    SELECT jsonb_agg(
        jsonb_build_object(
            'id', id,
            'menu_item_id', menu_item_id,
            'quantity', quantity,
            'name', name,
            'description', description,
            'price', price,
            'imagepath', imagepath,
            'fulldescription', fulldescription,
            'category', category
        )
    ) INTO v_items
    FROM get_order_items(p_order_id);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object('items', COALESCE(v_items, '[]'::jsonb)),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для создания заказа
CREATE OR REPLACE PROCEDURE call_create_order(
    p_session_id TEXT,
    p_user_id INTEGER,
    p_total_amount DECIMAL,
    p_payment_method TEXT,
    p_items TEXT,
    p_promotion_id INTEGER DEFAULT NULL,
    p_discount_amount DECIMAL DEFAULT 0
) AS $$
DECLARE
    v_result RECORD;
    v_items JSONB;
BEGIN
    -- Преобразуем текст в JSONB
    v_items := p_items::JSONB;
    
    -- Вызываем create_order с поддержкой промокодов
    -- Версия из add_promotion_to_orders.sql всегда поддерживает промокоды
    SELECT * INTO v_result FROM create_order(
        p_user_id, 
        p_total_amount, 
        p_payment_method, 
        v_items,
        p_promotion_id,
        p_discount_amount
    );
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'order_id', v_result.o_order_id,
            'success', v_result.o_success,
            'error_message', v_result.o_error_message
        ),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для обновления статуса заказа
CREATE OR REPLACE PROCEDURE call_update_order_status(
    p_session_id TEXT,
    p_order_id INTEGER,
    p_status TEXT
) AS $$
DECLARE
    v_result RECORD;
BEGIN
    SELECT * INTO v_result FROM update_order_status(p_order_id, p_status);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'success', v_result.o_success,
            'error_message', v_result.o_error_message
        ),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для обновления промокода
CREATE OR REPLACE PROCEDURE call_update_promotion(
    p_session_id TEXT,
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
    p_active BOOLEAN
) AS $$
DECLARE
    v_result RECORD;
BEGIN
    SELECT * INTO v_result FROM update_promotion(
        p_user_id, p_promo_id, p_description, p_discount_type, p_discount_value,
        p_special_application, p_valid_from, p_valid_to, p_usage_limit,
        p_min_order_amount, p_active
    );
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'success', v_result.o_success,
            'error_message', v_result.o_error_message
        ),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для добавления элемента меню
CREATE OR REPLACE PROCEDURE call_addmenuitemprocedure(
    p_session_id TEXT,
    p_user_id INTEGER,
    p_name TEXT,
    p_description TEXT,
    p_price NUMERIC,
    p_imagepath TEXT,
    p_fulldescription TEXT,
    p_category TEXT
) AS $$
DECLARE
    v_success BOOLEAN;
    v_error_message TEXT;
    v_result RECORD;
BEGIN
    -- Вызываем функцию addmenuitemprocedure и получаем OUT параметры
    -- Функция с OUT параметрами возвращает запись, используем правильный синтаксис
    SELECT * INTO v_result FROM addmenuitemprocedure(
        p_user_id, p_name, p_description, p_price, p_imagepath, p_fulldescription, p_category
    );
    
    v_success := v_result.o_success;
    v_error_message := v_result.o_error_message;
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'success', COALESCE(v_success, FALSE),
            'error_message', v_error_message
        ),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для получения меню (с поиском и пагинацией)
CREATE OR REPLACE PROCEDURE call_search_menuitems(
    p_session_id TEXT,
    p_search_text TEXT DEFAULT NULL,
    p_limit INTEGER DEFAULT 2147483647, -- MAX INTEGER = практически без ограничений
    p_offset INTEGER DEFAULT 0
) AS $$
DECLARE
    v_items JSONB;
    v_batch JSONB;
    v_batch_size INTEGER := 100000; -- Размер батча для избежания превышения лимита JSONB
    v_total_count INTEGER := 0;
    v_batch_num INTEGER := 0;
    v_safe_limit INTEGER; -- Безопасный лимит для предотвращения зависаний
    rec RECORD;
BEGIN
    -- Очищаем предыдущие результаты для этого session_id
    DELETE FROM function_results WHERE session_id = p_session_id;
    
    -- Ограничиваем лимит до 1000 для предотвращения зависаний
    v_safe_limit := LEAST(COALESCE(p_limit, 1000), 1000);
    
    -- Обрабатываем данные порциями, чтобы избежать превышения лимита JSONB (256 МБ)
    FOR rec IN 
        SELECT * FROM search_menuitems(p_search_text, v_safe_limit, p_offset)
    LOOP
        -- Собираем батч
        IF v_batch IS NULL THEN
            v_batch := jsonb_build_array(
                jsonb_build_object(
                    'id', rec.id,
                    'name', rec.name,
                    'description', rec.description,
                    'price', rec.price,
                    'imagepath', rec.imagepath,
                    'fulldescription', rec.fulldescription,
                    'category', rec.category,
                    'highlight', rec.highlight,
                    'name_highlight', rec.name_highlight,
                    'rank', rec.rank
                )
            );
        ELSE
            v_batch := v_batch || jsonb_build_array(
                jsonb_build_object(
                    'id', rec.id,
                    'name', rec.name,
                    'description', rec.description,
                    'price', rec.price,
                    'imagepath', rec.imagepath,
                    'fulldescription', rec.fulldescription,
                    'category', rec.category,
                    'highlight', rec.highlight,
                    'name_highlight', rec.name_highlight,
                    'rank', rec.rank
                )
            );
        END IF;
        
        v_total_count := v_total_count + 1;
        
        -- Когда батч достиг размера, сохраняем его
        IF jsonb_array_length(v_batch) >= v_batch_size THEN
            v_batch_num := v_batch_num + 1;
            INSERT INTO function_results(session_id, result_data, expires_at)
            VALUES (
                p_session_id || '_batch_' || v_batch_num,
                jsonb_build_object('items', v_batch, 'batch_num', v_batch_num, 'total_count', v_total_count),
                NOW() + INTERVAL '1 minute'
            );
            v_batch := NULL;
        END IF;
    END LOOP;
    
    -- Сохраняем оставшиеся данные
    IF v_batch IS NOT NULL THEN
        v_batch_num := v_batch_num + 1;
        INSERT INTO function_results(session_id, result_data, expires_at)
        VALUES (
            p_session_id || '_batch_' || v_batch_num,
            jsonb_build_object('items', v_batch, 'batch_num', v_batch_num, 'total_count', v_total_count, 'is_last', true),
            NOW() + INTERVAL '1 minute'
        );
    END IF;
    
    -- Сохраняем метаданные в основной записи
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object('total_batches', v_batch_num, 'total_count', v_total_count),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для получения промокодов
CREATE OR REPLACE PROCEDURE call_get_promotions(
    p_session_id TEXT
) AS $$
DECLARE
    v_promos JSONB;
BEGIN
    SELECT jsonb_agg(
        jsonb_build_object(
            'id', id,
            'promo_code', promo_code,
            'description', description,
            'discount_type', discount_type,
            'discount_value', discount_value,
            'special_application', special_application,
            'valid_from', valid_from,
            'valid_to', valid_to,
            'usage_limit', usage_limit,
            'min_order_amount', min_order_amount,
            'active', active
        )
    ) INTO v_promos
    FROM get_promotions();
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object('promotions', COALESCE(v_promos, '[]'::jsonb)),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для получения промокода по коду
CREATE OR REPLACE PROCEDURE call_get_promotion_by_code(
    p_session_id TEXT,
    p_code TEXT
) AS $$
DECLARE
    v_promo JSONB;
BEGIN
    SELECT jsonb_build_object(
        'id', id,
        'promo_code', promo_code,
        'description', description,
        'discount_type', discount_type,
        'discount_value', discount_value,
        'special_application', special_application,
        'valid_from', valid_from,
        'valid_to', valid_to,
        'usage_limit', usage_limit,
        'min_order_amount', min_order_amount,
        'active', active
    ) INTO v_promo
    FROM get_promotion_by_code(p_code);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object('promotion', v_promo),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для получения отзывов
CREATE OR REPLACE PROCEDURE call_get_reviews(
    p_session_id TEXT,
    p_search_text TEXT DEFAULT NULL
) AS $$
DECLARE
    v_reviews JSONB;
BEGIN
    SELECT jsonb_agg(
        jsonb_build_object(
            'id', id,
            'burger_name', burger_name,
            'burger_name_highlight', burger_name_highlight,
            'user_name', user_name,
            'rating', rating,
            'review_text', review_text,
            'review_text_highlight', review_text_highlight,
            'created_at', created_at,
            'rank', rank
        )
    ) INTO v_reviews
    FROM get_reviews(p_search_text);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object('reviews', COALESCE(v_reviews, '[]'::jsonb)),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для получения элементов меню для select
CREATE OR REPLACE PROCEDURE call_get_menuitems(
    p_session_id TEXT
) AS $$
DECLARE
    v_items JSONB;
BEGIN
    SELECT jsonb_agg(
        jsonb_build_object(
            'id', id,
            'name', name
        )
    ) INTO v_items
    FROM get_menuitems();
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object('items', COALESCE(v_items, '[]'::jsonb)),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- ПРОЦЕДУРА ДЛЯ ПОЛУЧЕНИЯ РЕЗУЛЬТАТА (БЕЗ SELECT!)
-- ============================================
-- Процедура с OUT параметром - можно вызвать через CALL
-- ============================================

CREATE OR REPLACE PROCEDURE get_function_result(
    p_session_id TEXT,
    OUT o_result JSONB
) AS $$
BEGIN
    -- Читаем результат из служебной таблицы (внутри БД, не в коде!)
    SELECT result_data INTO o_result
    FROM function_results
    WHERE session_id = p_session_id AND expires_at > NOW();
    
    -- Удаляем использованный результат
    DELETE FROM function_results WHERE session_id = p_session_id;
    
    -- Очищаем устаревшие записи (раз в 100 вызовов примерно)
    IF random() < 0.01 THEN
        PERFORM cleanup_function_results();
    END IF;
    
    -- Если результат не найден, возвращаем пустой JSONB
    IF o_result IS NULL THEN
        o_result := '{}'::jsonb;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Процедура для получения отзывов по menu item id
CREATE OR REPLACE PROCEDURE call_get_reviews_by_item_id(
    p_session_id TEXT,
    p_menu_item_id INTEGER
) AS $$
DECLARE
    v_reviews JSONB;
    v_avg_rating NUMERIC;
    v_review_count BIGINT;
    v_first_row RECORD;
BEGIN
    -- Получаем первую строку для извлечения avg_rating и review_count
    SELECT * INTO v_first_row FROM get_reviews_by_item_id(p_menu_item_id) LIMIT 1;
    
    -- Извлекаем avg_rating и review_count из первой строки (они одинаковые для всех строк)
    IF v_first_row IS NOT NULL THEN
        v_avg_rating := v_first_row.avg_rating;
        v_review_count := v_first_row.review_count;
    ELSE
        v_avg_rating := 0;
        v_review_count := 0;
    END IF;
    
    -- Получаем все отзывы
    SELECT jsonb_agg(
        jsonb_build_object(
            'id', id,
            'rating', rating,
            'reviewText', review_text,
            'userName', user_name,
            'createdAt', created_at
        )
    ) INTO v_reviews
    FROM get_reviews_by_item_id(p_menu_item_id);
    
    -- Сохраняем результат
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'reviews', COALESCE(v_reviews, '[]'::jsonb),
            'averageRating', COALESCE(v_avg_rating, 0),
            'reviewCount', COALESCE(v_review_count, 0)
        ),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- ПРОЦЕДУРЫ ДЛЯ ЭКСПОРТА/ИМПОРТА ДАННЫХ
-- ============================================

-- Процедура для экспорта всех данных
CREATE OR REPLACE PROCEDURE call_export_all_data(
    p_session_id TEXT
) AS $$
DECLARE
    v_data JSONB;
BEGIN
    SELECT export_all_data() INTO v_data;
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        v_data,
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для экспорта меню
CREATE OR REPLACE PROCEDURE call_export_menuitems(
    p_session_id TEXT
) AS $$
DECLARE
    v_data JSONB;
BEGIN
    -- Вызываем функцию экспорта
    SELECT export_menuitems() INTO v_data;
    
    -- Убеждаемся, что данные не NULL и это массив
    IF v_data IS NULL THEN
        v_data := '[]'::jsonb;
    END IF;
    
    -- Если это не массив, оборачиваем в объект с ключом menuitems
    IF jsonb_typeof(v_data) != 'array' THEN
        v_data := '[]'::jsonb;
    END IF;
    
    -- Записываем результат в служебную таблицу
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object('menuitems', v_data),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для экспорта промокодов
CREATE OR REPLACE PROCEDURE call_export_promotions(
    p_session_id TEXT
) AS $$
DECLARE
    v_data JSONB;
BEGIN
    SELECT export_promotions() INTO v_data;
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object('promotions', v_data),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для импорта меню
CREATE OR REPLACE PROCEDURE call_import_menuitems(
    p_session_id TEXT,
    p_user_id INTEGER,
    p_data JSONB
) AS $$
DECLARE
    v_result RECORD;
BEGIN
    SELECT * INTO v_result FROM import_menuitems(p_data, p_user_id);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'success', v_result.o_success,
            'error_message', v_result.o_error_message,
            'imported_count', v_result.o_imported_count,
            'skipped_count', v_result.o_skipped_count
        ),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для импорта промокодов
CREATE OR REPLACE PROCEDURE call_import_promotions(
    p_session_id TEXT,
    p_user_id INTEGER,
    p_data JSONB
) AS $$
DECLARE
    v_result RECORD;
BEGIN
    SELECT * INTO v_result FROM import_promotions(p_data, p_user_id);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'success', v_result.o_success,
            'error_message', v_result.o_error_message,
            'imported_count', v_result.o_imported_count,
            'skipped_count', v_result.o_skipped_count
        ),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для импорта пользователей
CREATE OR REPLACE PROCEDURE call_import_users(
    p_session_id TEXT,
    p_user_id INTEGER,
    p_data JSONB
) AS $$
DECLARE
    v_result RECORD;
BEGIN
    SELECT * INTO v_result FROM import_users(p_data, p_user_id);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'success', v_result.o_success,
            'error_message', v_result.o_error_message,
            'imported_count', v_result.o_imported_count,
            'skipped_count', v_result.o_skipped_count
        ),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;
