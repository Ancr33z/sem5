-- ============================================
-- Добавление связи промокодов с заказами
-- ============================================

-- 1. Добавляем новые поля в таблицу orders
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS promotion_id INTEGER REFERENCES promotions(id) ON DELETE SET NULL;

ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS discount_amount DECIMAL(10, 2) DEFAULT 0;

-- 2. Создаем индекс для быстрого поиска заказов по промокоду
CREATE INDEX IF NOT EXISTS idx_orders_promotion_id ON orders(promotion_id);

-- 3. Обновляем функцию создания заказа для поддержки промокодов
-- Удаление всех функций и процедур перед созданием
DO $$
DECLARE
    r RECORD;
BEGIN
    -- Удаляем функции и процедуры по именам
    FOR r IN 
        SELECT proname, oid::regprocedure as func_signature
        FROM pg_proc
        WHERE pronamespace = 'public'::regnamespace
        AND proname IN ('create_order', 'call_create_order', 'get_orders')
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.func_signature || ' CASCADE';
        RAISE NOTICE 'Удалена функция: %', r.func_signature;
    END LOOP;
END $$;

CREATE OR REPLACE FUNCTION create_order(
    p_user_id INTEGER,
    p_total_amount DECIMAL,
    p_payment_method TEXT,
    p_items JSONB,
    p_promotion_id INTEGER DEFAULT NULL,
    p_discount_amount DECIMAL DEFAULT 0,
    OUT o_order_id INTEGER,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT
) AS $$
DECLARE
    v_item JSONB;
    v_item_id INTEGER;
    v_quantity INTEGER;
    v_price DECIMAL;
    v_promo RECORD;
BEGIN
    o_order_id := NULL;
    o_success := FALSE;
    o_error_message := NULL;

    -- Валидация пользователя
    IF p_user_id IS NULL OR p_user_id <= 0 THEN
        o_error_message := 'Неверный ID пользователя';
        RETURN;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id) THEN
        o_error_message := 'Пользователь не найден';
        RETURN;
    END IF;

    -- Валидация суммы
    IF p_total_amount IS NULL OR p_total_amount <= 0 THEN
        o_error_message := 'Сумма заказа должна быть положительным числом';
        RETURN;
    END IF;

    -- Валидация метода оплаты
    IF p_payment_method IS NULL OR LENGTH(TRIM(p_payment_method)) = 0 THEN
        o_error_message := 'Метод оплаты не указан';
        RETURN;
    END IF;

    -- Валидация элементов заказа
    IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
        o_error_message := 'Заказ не может быть пустым';
        RETURN;
    END IF;

    -- Валидация промокода (если указан)
    IF p_promotion_id IS NOT NULL THEN
        SELECT * INTO v_promo FROM promotions WHERE id = p_promotion_id;
        
        IF NOT FOUND THEN
            o_error_message := 'Промокод не найден';
            RETURN;
        END IF;
        
        IF NOT v_promo.active THEN
            o_error_message := 'Промокод неактивен';
            RETURN;
        END IF;
        
        IF v_promo.valid_from IS NOT NULL AND v_promo.valid_from > NOW() THEN
            o_error_message := 'Промокод еще не действует';
            RETURN;
        END IF;
        
        IF v_promo.valid_to IS NOT NULL AND v_promo.valid_to < NOW() THEN
            o_error_message := 'Промокод истек';
            RETURN;
        END IF;
        
        -- Проверка лимита использования
        IF v_promo.usage_limit IS NOT NULL THEN
            IF (SELECT COUNT(*) FROM orders WHERE promotion_id = p_promotion_id) >= v_promo.usage_limit THEN
                o_error_message := 'Лимит использования промокода исчерпан';
                RETURN;
            END IF;
        END IF;
        
        -- Проверка минимальной суммы заказа
        IF v_promo.min_order_amount IS NOT NULL AND (p_total_amount + COALESCE(p_discount_amount, 0)) < v_promo.min_order_amount THEN
            o_error_message := 'Сумма заказа меньше минимальной для этого промокода';
            RETURN;
        END IF;
    END IF;

    -- Валидация элементов заказа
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

        IF v_price IS NULL OR v_price <= 0 THEN
            o_error_message := 'Цена должна быть положительным числом';
            RETURN;
        END IF;
    END LOOP;

    -- Создаем заказ
    -- Для наличных (Cash) устанавливаем статус 'confirmed', так как оплата происходит при получении
    -- Для других методов оплаты - 'pending'
    INSERT INTO orders(user_id, total_amount, payment_status, promotion_id, discount_amount)
    VALUES (
        p_user_id, 
        p_total_amount, 
        CASE WHEN UPPER(TRIM(p_payment_method)) = 'CASH' THEN 'confirmed' ELSE 'pending' END,
        p_promotion_id, 
        COALESCE(p_discount_amount, 0)
    )
    RETURNING id INTO o_order_id;
    
    -- Добавляем элементы заказа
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
    
    -- Создаем запись о платеже
    INSERT INTO payments(order_id, payment_method, amount)
    VALUES (o_order_id, TRIM(p_payment_method), p_total_amount);
    
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- 4. Обновляем процедуру-обертку для создания заказа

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
    
    SELECT * INTO v_result FROM create_order(p_user_id, p_total_amount, p_payment_method, v_items, p_promotion_id, p_discount_amount);
    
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

-- 5. Функция для получения заказов с информацией о промокоде

CREATE OR REPLACE FUNCTION get_orders(p_user_id INTEGER DEFAULT NULL)
RETURNS TABLE (
    id INTEGER,
    total_amount DECIMAL,
    created_at TIMESTAMP,
    payment_status TEXT,
    promotion_id INTEGER,
    discount_amount DECIMAL,
    promo_code TEXT
) AS $$
BEGIN
    IF p_user_id IS NULL OR p_user_id <= 0 THEN
        RETURN QUERY
        SELECT 
            o.id, 
            o.total_amount, 
            o.created_at::TIMESTAMP, 
            o.payment_status::TEXT,
            o.promotion_id,
            COALESCE(o.discount_amount, 0::DECIMAL),
            p.promo_code::TEXT
        FROM orders o
        LEFT JOIN promotions p ON o.promotion_id = p.id
        ORDER BY o.created_at DESC;
    ELSE
        RETURN QUERY
        SELECT 
            o.id, 
            o.total_amount, 
            o.created_at::TIMESTAMP, 
            o.payment_status::TEXT,
            o.promotion_id,
            COALESCE(o.discount_amount, 0::DECIMAL),
            p.promo_code::TEXT
        FROM orders o
        LEFT JOIN promotions p ON o.promotion_id = p.id
        WHERE o.user_id = p_user_id
        ORDER BY o.created_at DESC;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- 6. Добавляем тестовые промокоды
INSERT INTO promotions (promo_code, description, discount_type, discount_value, special_application, valid_from, valid_to, usage_limit, min_order_amount, active)
VALUES 
    ('WELCOME10', 'Скидка 10% для новых клиентов', 'percentage', 10, NULL, NOW(), NOW() + INTERVAL '1 year', 1000, 10.00, TRUE),
    ('BURGER20', 'Скидка 20% на все бургеры', 'percentage', 20, 'Бургеры', NOW(), NOW() + INTERVAL '6 months', 500, 15.00, TRUE),
    ('SAVE5', 'Фиксированная скидка $5', 'fixed', 5.00, NULL, NOW(), NOW() + INTERVAL '3 months', 200, 25.00, TRUE),
    ('VIP30', 'VIP скидка 30%', 'percentage', 30, 'VIP клиенты', NOW(), NOW() + INTERVAL '1 year', 100, 50.00, TRUE),
    ('SUMMER15', 'Летняя скидка 15%', 'percentage', 15, NULL, NOW(), NOW() + INTERVAL '2 months', NULL, 20.00, TRUE)
ON CONFLICT (promo_code) DO UPDATE SET
    description = EXCLUDED.description,
    discount_type = EXCLUDED.discount_type,
    discount_value = EXCLUDED.discount_value,
    valid_from = EXCLUDED.valid_from,
    valid_to = EXCLUDED.valid_to,
    usage_limit = EXCLUDED.usage_limit,
    min_order_amount = EXCLUDED.min_order_amount,
    active = EXCLUDED.active;

-- 7. Выводим информацию о созданных промокодах
DO $$
DECLARE
    v_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_count FROM promotions WHERE active = TRUE;
    RAISE NOTICE 'Активных промокодов в базе: %', v_count;
END $$;

