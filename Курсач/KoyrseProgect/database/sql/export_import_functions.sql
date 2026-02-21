-- ============================================
-- Функции экспорта и импорта данных в JSON
-- ============================================
-- Используется для резервного копирования, миграции данных, массового импорта
-- ============================================

-- ============================================
-- УДАЛЕНИЕ ВСЕХ ФУНКЦИЙ ПЕРЕД СОЗДАНИЕМ
-- ============================================
DO $$
DECLARE
    r RECORD;
BEGIN
    -- Удаляем функции по именам
    FOR r IN 
        SELECT proname, oid::regprocedure as func_signature
        FROM pg_proc
        WHERE pronamespace = 'public'::regnamespace
        AND proname IN ('export_menuitems', 'export_users', 'export_promotions', 'export_orders', 'export_reviews', 'export_all_data', 'import_menuitems', 'import_promotions', 'import_users')
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.func_signature || ' CASCADE';
    END LOOP;
END $$;

-- ============================================
-- ЭКСПОРТ ДАННЫХ
-- ============================================

-- Экспорт всех данных меню в JSON
CREATE OR REPLACE FUNCTION export_menuitems()
RETURNS JSONB AS $$
DECLARE
    v_result JSONB;
BEGIN
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'id', id,
                'name', name,
                'description', description,
                'price', price,
                'imagepath', imagepath,
                'fulldescription', fulldescription,
                'category', category
            ) ORDER BY id
        ),
        '[]'::jsonb
    ) INTO v_result
    FROM menuitems;
    
    RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- Экспорт всех пользователей в JSON (без паролей)
CREATE OR REPLACE FUNCTION export_users()
RETURNS JSONB AS $$
BEGIN
    RETURN COALESCE((
        SELECT jsonb_agg(
            jsonb_build_object(
                'id', id,
                'full_name', full_name,
                'email', email,
                'phone_number', phone_number,
                'account_type', account_type,
                'image_path', image_path,
                'banned', banned,
                'created_at', created_at
            ) ORDER BY id
        )
        FROM users
    ), '[]'::jsonb);
END;
$$ LANGUAGE plpgsql;

-- Экспорт всех промокодов в JSON
CREATE OR REPLACE FUNCTION export_promotions()
RETURNS JSONB AS $$
BEGIN
    RETURN COALESCE((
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
            ) ORDER BY id
        )
        FROM promotions
    ), '[]'::jsonb);
END;
$$ LANGUAGE plpgsql;

-- Экспорт всех заказов в JSON
CREATE OR REPLACE FUNCTION export_orders()
RETURNS JSONB AS $$
BEGIN
    RETURN COALESCE((
        SELECT jsonb_agg(
            jsonb_build_object(
                'id', id,
                'user_id', user_id,
                'total_amount', total_amount,
                'payment_status', payment_status,
                'created_at', created_at,
                'items', COALESCE((
                    SELECT jsonb_agg(
                        jsonb_build_object(
                            'menu_item_id', menu_item_id,
                            'quantity', quantity,
                            'unit_price', unit_price
                        ) ORDER BY menu_item_id
                    )
                    FROM order_items
                    WHERE order_id = o.id
                ), '[]'::jsonb)
            ) ORDER BY id
        )
        FROM orders o
    ), '[]'::jsonb);
END;
$$ LANGUAGE plpgsql;

-- Экспорт всех отзывов в JSON
CREATE OR REPLACE FUNCTION export_reviews()
RETURNS JSONB AS $$
BEGIN
    RETURN COALESCE((
        SELECT jsonb_agg(
            jsonb_build_object(
                'id', id,
                'user_id', user_id,
                'menu_item_id', menu_item_id,
                'rating', rating,
                'review_text', review_text,
                'created_at', created_at
            ) ORDER BY id
        )
        FROM reviews
    ), '[]'::jsonb);
END;
$$ LANGUAGE plpgsql;

-- Экспорт всех данных (полный бэкап)
CREATE OR REPLACE FUNCTION export_all_data()
RETURNS JSONB AS $$
BEGIN
    RETURN jsonb_build_object(
        'export_date', NOW(),
        'menuitems', export_menuitems(),
        'users', export_users(),
        'promotions', export_promotions(),
        'orders', export_orders(),
        'reviews', export_reviews()
    );
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- ИМПОРТ ДАННЫХ
-- ============================================

-- Импорт элементов меню из JSON
CREATE OR REPLACE FUNCTION import_menuitems(
    p_data JSONB,
    p_user_id INTEGER,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT,
    OUT o_imported_count INTEGER,
    OUT o_skipped_count INTEGER
) AS $$
DECLARE
    v_item JSONB;
    v_result RECORD;
BEGIN
    o_success := FALSE;
    o_error_message := NULL;
    o_imported_count := 0;
    o_skipped_count := 0;
    
    -- Проверка прав доступа
    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id AND account_type = 'admin') THEN
        o_error_message := 'Только администратор может импортировать данные';
        RETURN;
    END IF;
    
    -- Проверка формата данных
    IF p_data IS NULL OR jsonb_typeof(p_data) != 'array' THEN
        o_error_message := 'Неверный формат данных. Ожидается массив объектов';
        RETURN;
    END IF;
    
    -- Импорт каждого элемента
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_data)
    LOOP
        BEGIN
            -- Вызываем функцию добавления элемента меню
            SELECT * INTO v_result FROM addmenuitemprocedure(
                p_user_id,
                v_item->>'name',
                v_item->>'description',
                (v_item->>'price')::NUMERIC,
                v_item->>'imagepath',
                COALESCE(v_item->>'fulldescription', v_item->>'description'),
                v_item->>'category'
            );
            
            IF v_result.o_success THEN
                o_imported_count := o_imported_count + 1;
            ELSE
                o_skipped_count := o_skipped_count + 1;
            END IF;
        EXCEPTION WHEN OTHERS THEN
            o_skipped_count := o_skipped_count + 1;
        END;
    END LOOP;
    
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- Импорт промокодов из JSON
CREATE OR REPLACE FUNCTION import_promotions(
    p_data JSONB,
    p_user_id INTEGER,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT,
    OUT o_imported_count INTEGER,
    OUT o_skipped_count INTEGER
) AS $$
DECLARE
    v_promo JSONB;
    v_result RECORD;
BEGIN
    o_success := FALSE;
    o_error_message := NULL;
    o_imported_count := 0;
    o_skipped_count := 0;
    
    -- Проверка прав доступа
    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id AND account_type = 'admin') THEN
        o_error_message := 'Только администратор может импортировать данные';
        RETURN;
    END IF;
    
    -- Проверка формата данных
    IF p_data IS NULL OR jsonb_typeof(p_data) != 'array' THEN
        o_error_message := 'Неверный формат данных. Ожидается массив объектов';
        RETURN;
    END IF;
    
    -- Импорт каждого промокода
    FOR v_promo IN SELECT * FROM jsonb_array_elements(p_data)
    LOOP
        BEGIN
            -- Проверяем, существует ли промокод
            IF EXISTS (SELECT 1 FROM promotions WHERE promo_code = v_promo->>'promo_code') THEN
                -- Обновляем существующий
                SELECT * INTO v_result FROM update_promotion(
                    p_user_id,
                    (SELECT id FROM promotions WHERE promo_code = v_promo->>'promo_code' LIMIT 1),
                    v_promo->>'description',
                    v_promo->>'discount_type',
                    (v_promo->>'discount_value')::DECIMAL,
                    v_promo->>'special_application',
                    (v_promo->>'valid_from')::TIMESTAMP,
                    (v_promo->>'valid_to')::TIMESTAMP,
                    (v_promo->>'usage_limit')::INTEGER,
                    (v_promo->>'min_order_amount')::DECIMAL,
                    (v_promo->>'active')::BOOLEAN
                );
            ELSE
                -- Создаем новый промокод
                INSERT INTO promotions (
                    promo_code, description, discount_type, discount_value,
                    special_application, valid_from, valid_to,
                    usage_limit, min_order_amount, active
                ) VALUES (
                    v_promo->>'promo_code',
                    v_promo->>'description',
                    v_promo->>'discount_type',
                    (v_promo->>'discount_value')::DECIMAL,
                    v_promo->>'special_application',
                    (v_promo->>'valid_from')::TIMESTAMP,
                    (v_promo->>'valid_to')::TIMESTAMP,
                    (v_promo->>'usage_limit')::INTEGER,
                    (v_promo->>'min_order_amount')::DECIMAL,
                    (v_promo->>'active')::BOOLEAN
                );
                o_imported_count := o_imported_count + 1;
                CONTINUE;
            END IF;
            
            IF v_result.o_success THEN
                o_imported_count := o_imported_count + 1;
            ELSE
                o_skipped_count := o_skipped_count + 1;
            END IF;
        EXCEPTION WHEN OTHERS THEN
            o_skipped_count := o_skipped_count + 1;
        END;
    END LOOP;
    
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- Импорт пользователей из JSON (без паролей, только для восстановления данных)
CREATE OR REPLACE FUNCTION import_users(
    p_data JSONB,
    p_user_id INTEGER,
    OUT o_success BOOLEAN,
    OUT o_error_message TEXT,
    OUT o_imported_count INTEGER,
    OUT o_skipped_count INTEGER
) AS $$
DECLARE
    v_user JSONB;
    v_result RECORD;
BEGIN
    o_success := FALSE;
    o_error_message := NULL;
    o_imported_count := 0;
    o_skipped_count := 0;
    
    -- Проверка прав доступа
    IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id AND account_type = 'admin') THEN
        o_error_message := 'Только администратор может импортировать данные';
        RETURN;
    END IF;
    
    -- Проверка формата данных
    IF p_data IS NULL OR jsonb_typeof(p_data) != 'array' THEN
        o_error_message := 'Неверный формат данных. Ожидается массив объектов';
        RETURN;
    END IF;
    
    -- Импорт каждого пользователя
    FOR v_user IN SELECT * FROM jsonb_array_elements(p_data)
    LOOP
        BEGIN
            -- Проверяем, существует ли пользователь
            IF EXISTS (SELECT 1 FROM users WHERE email = v_user->>'email') THEN
                -- Обновляем существующего
                SELECT * INTO v_result FROM update_user(
                    p_user_id,
                    (SELECT id FROM users WHERE email = v_user->>'email' LIMIT 1),
                    v_user->>'full_name',
                    v_user->>'phone_number',
                    v_user->>'email',
                    v_user->>'account_type',
                    v_user->>'image_path'
                );
            ELSE
                -- Создаем нового (без пароля, нужно будет установить отдельно)
                SELECT * INTO v_result FROM create_user(
                    p_user_id,
                    v_user->>'full_name',
                    v_user->>'phone_number',
                    v_user->>'email',
                    COALESCE(v_user->>'account_type', 'user')
                );
            END IF;
            
            IF v_result.o_success THEN
                o_imported_count := o_imported_count + 1;
            ELSE
                o_skipped_count := o_skipped_count + 1;
            END IF;
        EXCEPTION WHEN OTHERS THEN
            o_skipped_count := o_skipped_count + 1;
        END;
    END LOOP;
    
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

