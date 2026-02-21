-- ============================================
-- Функции для сбора и анализа статистики
-- ============================================
-- Доступны только для администраторов
-- ============================================

-- ============================================
-- УДАЛЕНИЕ ВСЕХ ФУНКЦИЙ И ПРОЦЕДУР ПЕРЕД СОЗДАНИЕМ
-- ============================================
DO $$
DECLARE
    r RECORD;
BEGIN
    -- Удаляем функции и процедуры по именам
    FOR r IN 
        SELECT proname, oid::regprocedure as func_signature
        FROM pg_proc
        WHERE pronamespace = 'public'::regnamespace
        AND proname IN ('get_general_statistics', 'get_sales_statistics', 'get_popular_items', 'get_users_statistics', 'get_reviews_statistics', 'get_promotions_statistics', 'call_get_general_statistics', 'call_get_sales_statistics', 'call_get_popular_items', 'call_get_users_statistics', 'call_get_reviews_statistics', 'call_get_promotions_statistics')
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.func_signature || ' CASCADE';
        EXECUTE 'DROP PROCEDURE IF EXISTS ' || r.func_signature || ' CASCADE';
    END LOOP;
END $$;

-- ============================================
-- ОБЩАЯ СТАТИСТИКА
-- ============================================

-- Получение общей статистики системы
CREATE OR REPLACE FUNCTION get_general_statistics(
    p_user_id INTEGER,
    OUT o_total_users INTEGER,
    OUT o_total_orders INTEGER,
    OUT o_total_revenue DECIMAL,
    OUT o_total_menu_items INTEGER,
    OUT o_total_reviews INTEGER,
    OUT o_active_promotions INTEGER,
    OUT o_pending_orders INTEGER,
    OUT o_completed_orders INTEGER,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT
) AS $$
BEGIN
    o_success := FALSE;
    o_error_message := NULL;
    
    -- Проверка прав доступа - только администратор
    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id AND account_type = 'admin' AND banned = FALSE) THEN
        o_error_message := 'Только администратор может просматривать статистику';
        RETURN;
    END IF;
    
    -- Общее количество пользователей
    SELECT COUNT(*)::INTEGER INTO o_total_users
    FROM users
    WHERE banned = FALSE;
    
    -- Общее количество заказов
    SELECT COUNT(*)::INTEGER INTO o_total_orders
    FROM orders;
    
    -- Общая выручка (сумма всех завершенных заказов)
    SELECT COALESCE(SUM(total_amount), 0)::DECIMAL INTO o_total_revenue
    FROM orders
    WHERE payment_status IN ('completed', 'confirmed');
    
    -- Общее количество элементов меню
    SELECT COUNT(*)::INTEGER INTO o_total_menu_items
    FROM menuitems;
    
    -- Общее количество отзывов
    SELECT COUNT(*)::INTEGER INTO o_total_reviews
    FROM reviews;
    
    -- Количество активных промокодов
    SELECT COUNT(*)::INTEGER INTO o_active_promotions
    FROM promotions
    WHERE active = TRUE
    AND (valid_to IS NULL OR valid_to >= NOW())
    AND (valid_from IS NULL OR valid_from <= NOW());
    
    -- Количество заказов в ожидании
    SELECT COUNT(*)::INTEGER INTO o_pending_orders
    FROM orders
    WHERE payment_status = 'pending';
    
    -- Количество завершенных заказов
    SELECT COUNT(*)::INTEGER INTO o_completed_orders
    FROM orders
    WHERE payment_status IN ('completed', 'confirmed');
    
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- СТАТИСТИКА ПО ПРОДАЖАМ
-- ============================================

-- Статистика продаж за период
CREATE OR REPLACE FUNCTION get_sales_statistics(
    p_user_id INTEGER,
    p_date_from TIMESTAMP DEFAULT NULL,
    p_date_to TIMESTAMP DEFAULT NULL,
    OUT o_total_sales DECIMAL,
    OUT o_order_count INTEGER,
    OUT o_average_order_value DECIMAL,
    OUT o_daily_sales JSONB,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT
) AS $$
DECLARE
    v_date_from TIMESTAMP;
    v_date_to TIMESTAMP;
BEGIN
    o_success := FALSE;
    o_error_message := NULL;
    
    -- Проверка прав доступа
    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id AND account_type = 'admin' AND banned = FALSE) THEN
        o_error_message := 'Только администратор может просматривать статистику';
        RETURN;
    END IF;
    
    -- Установка периода (по умолчанию - последние 30 дней)
    v_date_from := COALESCE(p_date_from, NOW() - INTERVAL '30 days');
    v_date_to := COALESCE(p_date_to, NOW());
    
    -- Ограничение: нельзя запрашивать данные за будущие даты
    -- Сначала проверяем все условия, потом корректируем значения
    IF v_date_from > CURRENT_DATE THEN
        o_error_message := 'Дата начала периода не может быть в будущем';
        RETURN;
    END IF;
    
    -- Проверка корректности периода (до корректировки даты окончания)
    IF v_date_from > v_date_to THEN
        o_error_message := 'Дата начала периода не может быть больше даты окончания';
        RETURN;
    END IF;
    
    -- Корректируем дату окончания только если она в будущем (после всех проверок)
    IF v_date_to > CURRENT_DATE THEN
        v_date_to := CURRENT_DATE;
        -- Повторная проверка после корректировки
        IF v_date_from > v_date_to THEN
            o_error_message := 'Дата начала периода не может быть больше даты окончания';
            RETURN;
        END IF;
    END IF;
    
    -- Общая сумма продаж за период
    SELECT COALESCE(SUM(total_amount), 0)::DECIMAL INTO o_total_sales
    FROM orders
    WHERE payment_status IN ('completed', 'confirmed')
    AND created_at >= v_date_from
    AND created_at <= v_date_to;
    
    -- Количество заказов за период
    SELECT COUNT(*)::INTEGER INTO o_order_count
    FROM orders
    WHERE payment_status IN ('completed', 'confirmed')
    AND created_at >= v_date_from
    AND created_at <= v_date_to;
    
    -- Средний чек
    IF o_order_count > 0 THEN
        o_average_order_value := (o_total_sales / o_order_count)::DECIMAL;
    ELSE
        o_average_order_value := 0::DECIMAL;
    END IF;
    
    -- Продажи по дням
    SELECT jsonb_agg(
        jsonb_build_object(
            'date', daily_data.date,
            'total', daily_data.total,
            'count', daily_data.count
        ) ORDER BY daily_data.date
    ) INTO o_daily_sales
    FROM (
        SELECT 
            date_trunc('day', created_at)::DATE as date,
            SUM(total_amount) as total,
            COUNT(*)::INTEGER as count
        FROM orders
        WHERE payment_status IN ('completed', 'confirmed')
        AND created_at >= v_date_from
        AND created_at <= v_date_to
        GROUP BY date_trunc('day', created_at)
        ORDER BY date_trunc('day', created_at)
    ) daily_data;
    
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- СТАТИСТИКА ПО ПОПУЛЯРНЫМ БЛЮДАМ
-- ============================================

-- Топ популярных блюд
CREATE OR REPLACE FUNCTION get_popular_items(
    p_user_id INTEGER,
    p_limit INTEGER DEFAULT 10,
    p_date_from TIMESTAMP DEFAULT NULL,
    p_date_to TIMESTAMP DEFAULT NULL,
    OUT o_items JSONB,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT
) AS $$
DECLARE
    v_date_from TIMESTAMP;
    v_date_to TIMESTAMP;
BEGIN
    o_success := FALSE;
    o_error_message := NULL;
    
    -- Проверка прав доступа
    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id AND account_type = 'admin' AND banned = FALSE) THEN
        o_error_message := 'Только администратор может просматривать статистику';
        RETURN;
    END IF;
    
    -- Валидация лимита
    IF p_limit IS NULL OR p_limit <= 0 OR p_limit > 100 THEN
        p_limit := 10;
    END IF;
    
    -- Установка периода
    v_date_from := COALESCE(p_date_from, NOW() - INTERVAL '30 days');
    v_date_to := COALESCE(p_date_to, NOW());
    
    -- Ограничение: нельзя запрашивать данные за будущие даты
    -- Сначала проверяем все условия, потом корректируем значения
    IF v_date_from > CURRENT_DATE THEN
        o_error_message := 'Дата начала периода не может быть в будущем';
        RETURN;
    END IF;
    
    -- Проверка корректности периода (до корректировки даты окончания)
    IF v_date_from > v_date_to THEN
        o_error_message := 'Дата начала периода не может быть больше даты окончания';
        RETURN;
    END IF;
    
    -- Корректируем дату окончания только если она в будущем (после всех проверок)
    IF v_date_to > CURRENT_DATE THEN
        v_date_to := CURRENT_DATE;
        -- Повторная проверка после корректировки
        IF v_date_from > v_date_to THEN
            o_error_message := 'Дата начала периода не может быть больше даты окончания';
            RETURN;
        END IF;
    END IF;
    
    -- Топ блюд по количеству заказов
    SELECT jsonb_agg(
        jsonb_build_object(
            'menu_item_id', item_data.menu_item_id,
            'name', item_data.name,
            'category', item_data.category,
            'price', item_data.price,
            'total_quantity', item_data.total_quantity,
            'total_revenue', item_data.total_revenue,
            'order_count', item_data.order_count,
            'average_rating', item_data.average_rating,
            'review_count', item_data.review_count
        ) ORDER BY item_data.total_quantity DESC
    ) INTO o_items
    FROM (
        SELECT 
            mi.id as menu_item_id,
            mi.name,
            mi.category,
            mi.price,
            SUM(oi.quantity) as total_quantity,
            SUM(oi.quantity * oi.unit_price) as total_revenue,
            COUNT(DISTINCT oi.order_id) as order_count,
            COALESCE(AVG(r.rating), 0) as average_rating,
            COUNT(DISTINCT r.id) as review_count
        FROM order_items oi
        JOIN menuitems mi ON oi.menu_item_id = mi.id
        JOIN orders o ON oi.order_id = o.id
        LEFT JOIN reviews r ON r.menu_item_id = mi.id
        WHERE o.payment_status IN ('completed', 'confirmed')
        AND o.created_at >= v_date_from
        AND o.created_at <= v_date_to
        GROUP BY mi.id, mi.name, mi.category, mi.price
        ORDER BY SUM(oi.quantity) DESC
        LIMIT p_limit
    ) item_data;
    
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- СТАТИСТИКА ПО ПОЛЬЗОВАТЕЛЯМ
-- ============================================

-- Статистика по пользователям
CREATE OR REPLACE FUNCTION get_users_statistics(
    p_user_id INTEGER,
    OUT o_total_users INTEGER,
    OUT o_active_users INTEGER,
    OUT o_new_users_today INTEGER,
    OUT o_new_users_week INTEGER,
    OUT o_new_users_month INTEGER,
    OUT o_banned_users INTEGER,
    OUT o_top_customers JSONB,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT
) AS $$
BEGIN
    o_success := FALSE;
    o_error_message := NULL;
    
    -- Проверка прав доступа
    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id AND account_type = 'admin' AND banned = FALSE) THEN
        o_error_message := 'Только администратор может просматривать статистику';
        RETURN;
    END IF;
    
    -- Общее количество пользователей
    SELECT COUNT(*)::INTEGER INTO o_total_users
    FROM users;
    
    -- Активные пользователи (сделавшие хотя бы один заказ)
    SELECT COUNT(DISTINCT user_id)::INTEGER INTO o_active_users
    FROM orders
    WHERE user_id IS NOT NULL;
    
    -- Новые пользователи сегодня
    SELECT COUNT(*)::INTEGER INTO o_new_users_today
    FROM users
    WHERE DATE(created_at) = CURRENT_DATE;
    
    -- Новые пользователи за неделю
    SELECT COUNT(*)::INTEGER INTO o_new_users_week
    FROM users
    WHERE created_at >= NOW() - INTERVAL '7 days';
    
    -- Новые пользователи за месяц
    SELECT COUNT(*)::INTEGER INTO o_new_users_month
    FROM users
    WHERE created_at >= NOW() - INTERVAL '30 days';
    
    -- Заблокированные пользователи
    SELECT COUNT(*)::INTEGER INTO o_banned_users
    FROM users
    WHERE banned = TRUE;
    
    -- Топ клиентов по сумме заказов
    SELECT jsonb_agg(
        jsonb_build_object(
            'user_id', customer_data.user_id,
            'full_name', customer_data.full_name,
            'email', customer_data.email,
            'total_orders', customer_data.total_orders,
            'total_spent', customer_data.total_spent,
            'average_order_value', customer_data.average_order_value,
            'last_order_date', customer_data.last_order_date
        ) ORDER BY customer_data.total_spent DESC
    ) INTO o_top_customers
    FROM (
        SELECT 
            u.id as user_id,
            u.full_name,
            u.email,
            COUNT(DISTINCT o.id)::INTEGER as total_orders,
            COALESCE(SUM(o.total_amount), 0)::DECIMAL as total_spent,
            COALESCE(AVG(o.total_amount), 0)::DECIMAL as average_order_value,
            MAX(o.created_at) as last_order_date
        FROM users u
        LEFT JOIN orders o ON u.id = o.user_id AND o.payment_status IN ('completed', 'confirmed')
        WHERE u.banned = FALSE
        GROUP BY u.id, u.full_name, u.email
        HAVING COUNT(DISTINCT o.id) > 0
        ORDER BY COALESCE(SUM(o.total_amount), 0) DESC
        LIMIT 10
    ) customer_data;
    
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- СТАТИСТИКА ПО ОТЗЫВАМ И РЕЙТИНГАМ
-- ============================================

-- Статистика по отзывам
CREATE OR REPLACE FUNCTION get_reviews_statistics(
    p_user_id INTEGER,
    OUT o_total_reviews INTEGER,
    OUT o_average_rating NUMERIC,
    OUT o_rating_distribution JSONB,
    OUT o_recent_reviews JSONB,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT
) AS $$
BEGIN
    o_success := FALSE;
    o_error_message := NULL;
    
    -- Проверка прав доступа
    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id AND account_type = 'admin' AND banned = FALSE) THEN
        o_error_message := 'Только администратор может просматривать статистику';
        RETURN;
    END IF;
    
    -- Общее количество отзывов
    SELECT COUNT(*)::INTEGER INTO o_total_reviews
    FROM reviews;
    
    -- Средний рейтинг
    SELECT COALESCE(AVG(rating), 0)::NUMERIC INTO o_average_rating
    FROM reviews;
    
    -- Распределение по рейтингам
    SELECT jsonb_agg(
        jsonb_build_object(
            'rating', rating,
            'count', count
        ) ORDER BY rating DESC
    ) INTO o_rating_distribution
    FROM (
        SELECT rating, COUNT(*) as count
        FROM reviews
        GROUP BY rating
    ) subquery;
    
    -- Последние отзывы
    SELECT jsonb_agg(
        jsonb_build_object(
            'id', review_data.id,
            'rating', review_data.rating,
            'review_text', review_data.review_text,
            'user_name', review_data.user_name,
            'menu_item_name', review_data.menu_item_name,
            'created_at', review_data.created_at
        ) ORDER BY review_data.created_at DESC
    ) INTO o_recent_reviews
    FROM (
        SELECT 
            r.id,
            r.rating,
            LEFT(r.review_text, 100) || CASE WHEN LENGTH(r.review_text) > 100 THEN '...' ELSE '' END as review_text,
            u.full_name as user_name,
            mi.name as menu_item_name,
            r.created_at
        FROM reviews r
        JOIN users u ON r.user_id = u.id
        JOIN menuitems mi ON r.menu_item_id = mi.id
        ORDER BY r.created_at DESC
        LIMIT 10
    ) review_data;
    
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- СТАТИСТИКА ПО ПРОМОКОДАМ
-- ============================================

-- Статистика по промокодам
CREATE OR REPLACE FUNCTION get_promotions_statistics(
    p_user_id INTEGER,
    OUT o_total_promotions INTEGER,
    OUT o_active_promotions INTEGER,
    OUT o_expired_promotions INTEGER,
    OUT o_promotions_list JSONB,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT
) AS $$
BEGIN
    o_success := FALSE;
    o_error_message := NULL;
    
    -- Проверка прав доступа
    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id AND account_type = 'admin' AND banned = FALSE) THEN
        o_error_message := 'Только администратор может просматривать статистику';
        RETURN;
    END IF;
    
    -- Общее количество промокодов
    SELECT COUNT(*)::INTEGER INTO o_total_promotions
    FROM promotions;
    
    -- Активные промокоды
    SELECT COUNT(*)::INTEGER INTO o_active_promotions
    FROM promotions
    WHERE active = TRUE
    AND (valid_to IS NULL OR valid_to >= NOW())
    AND (valid_from IS NULL OR valid_from <= NOW());
    
    -- Истекшие промокоды
    SELECT COUNT(*)::INTEGER INTO o_expired_promotions
    FROM promotions
    WHERE active = TRUE
    AND valid_to IS NOT NULL
    AND valid_to < NOW();
    
    -- Список промокодов с информацией
    SELECT jsonb_agg(
        jsonb_build_object(
            'id', promo_data.id,
            'promo_code', promo_data.promo_code,
            'description', promo_data.description,
            'discount_type', promo_data.discount_type,
            'discount_value', promo_data.discount_value,
            'valid_from', promo_data.valid_from,
            'valid_to', promo_data.valid_to,
            'active', promo_data.active,
            'is_expired', promo_data.is_expired,
            'is_active_now', promo_data.is_active_now
        ) ORDER BY promo_data.id DESC
    ) INTO o_promotions_list
    FROM (
        SELECT 
            id,
            promo_code,
            description,
            discount_type,
            discount_value,
            valid_from,
            valid_to,
            active,
            CASE WHEN valid_to IS NOT NULL AND valid_to < NOW() THEN TRUE ELSE FALSE END as is_expired,
            CASE 
                WHEN active = TRUE 
                AND (valid_to IS NULL OR valid_to >= NOW())
                AND (valid_from IS NULL OR valid_from <= NOW())
                THEN TRUE 
                ELSE FALSE 
            END as is_active_now
        FROM promotions
        ORDER BY id DESC
    ) promo_data;
    
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- ПРОЦЕДУРЫ-ОБЕРТКИ ДЛЯ ВЫЗОВА БЕЗ SELECT
-- ============================================

-- Обертка для get_general_statistics
CREATE OR REPLACE PROCEDURE call_get_general_statistics(
    p_session_id TEXT,
    p_user_id INTEGER
) AS $$
DECLARE
    v_result RECORD;
BEGIN
    SELECT * INTO v_result FROM get_general_statistics(p_user_id);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'total_users', v_result.o_total_users,
            'total_orders', v_result.o_total_orders,
            'total_revenue', v_result.o_total_revenue,
            'total_menu_items', v_result.o_total_menu_items,
            'total_reviews', v_result.o_total_reviews,
            'active_promotions', v_result.o_active_promotions,
            'pending_orders', v_result.o_pending_orders,
            'completed_orders', v_result.o_completed_orders,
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

-- Обертка для get_sales_statistics
CREATE OR REPLACE PROCEDURE call_get_sales_statistics(
    p_session_id TEXT,
    p_user_id INTEGER,
    p_date_from TIMESTAMP DEFAULT NULL,
    p_date_to TIMESTAMP DEFAULT NULL
) AS $$
DECLARE
    v_result RECORD;
BEGIN
    SELECT * INTO v_result FROM get_sales_statistics(p_user_id, p_date_from, p_date_to);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'total_sales', v_result.o_total_sales,
            'order_count', v_result.o_order_count,
            'average_order_value', v_result.o_average_order_value,
            'daily_sales', v_result.o_daily_sales,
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

-- Обертка для get_popular_items
CREATE OR REPLACE PROCEDURE call_get_popular_items(
    p_session_id TEXT,
    p_user_id INTEGER,
    p_limit INTEGER DEFAULT 10,
    p_date_from TIMESTAMP DEFAULT NULL,
    p_date_to TIMESTAMP DEFAULT NULL
) AS $$
DECLARE
    v_result RECORD;
BEGIN
    SELECT * INTO v_result FROM get_popular_items(p_user_id, p_limit, p_date_from, p_date_to);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'items', v_result.o_items,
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

-- Обертка для get_users_statistics
CREATE OR REPLACE PROCEDURE call_get_users_statistics(
    p_session_id TEXT,
    p_user_id INTEGER
) AS $$
DECLARE
    v_result RECORD;
BEGIN
    SELECT * INTO v_result FROM get_users_statistics(p_user_id);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'total_users', v_result.o_total_users,
            'active_users', v_result.o_active_users,
            'new_users_today', v_result.o_new_users_today,
            'new_users_week', v_result.o_new_users_week,
            'new_users_month', v_result.o_new_users_month,
            'banned_users', v_result.o_banned_users,
            'top_customers', v_result.o_top_customers,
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

-- Обертка для get_reviews_statistics
CREATE OR REPLACE PROCEDURE call_get_reviews_statistics(
    p_session_id TEXT,
    p_user_id INTEGER
) AS $$
DECLARE
    v_result RECORD;
BEGIN
    SELECT * INTO v_result FROM get_reviews_statistics(p_user_id);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'total_reviews', v_result.o_total_reviews,
            'average_rating', v_result.o_average_rating,
            'rating_distribution', v_result.o_rating_distribution,
            'recent_reviews', v_result.o_recent_reviews,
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

-- Обертка для get_promotions_statistics
CREATE OR REPLACE PROCEDURE call_get_promotions_statistics(
    p_session_id TEXT,
    p_user_id INTEGER
) AS $$
DECLARE
    v_result RECORD;
BEGIN
    SELECT * INTO v_result FROM get_promotions_statistics(p_user_id);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object(
            'total_promotions', v_result.o_total_promotions,
            'active_promotions', v_result.o_active_promotions,
            'expired_promotions', v_result.o_expired_promotions,
            'promotions_list', v_result.o_promotions_list,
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

