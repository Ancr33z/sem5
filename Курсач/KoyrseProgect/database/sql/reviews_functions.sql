-- ============================================
-- ФУНКЦИИ ДЛЯ РАБОТЫ С ОТЗЫВАМИ
-- ============================================
-- Объединенный файл для всех функций работы с отзывами
-- ============================================

-- ============================================
-- ЧАСТЬ 1: НАСТРОЙКА УНИКАЛЬНОСТИ ОТЗЫВОВ
-- ============================================

-- 1. Удаляем дубликаты отзывов перед добавлением UNIQUE ограничения
-- Оставляем только самый новый отзыв для каждой пары (user_id, menu_item_id)
DO $$
DECLARE
    v_duplicate_count INTEGER;
BEGIN
    -- Подсчитываем количество дубликатов
    SELECT COUNT(*) INTO v_duplicate_count
    FROM (
        SELECT user_id, menu_item_id, COUNT(*) as cnt
        FROM reviews
        WHERE user_id IS NOT NULL AND menu_item_id IS NOT NULL
        GROUP BY user_id, menu_item_id
        HAVING COUNT(*) > 1
    ) duplicates;
    
    IF v_duplicate_count > 0 THEN
        RAISE NOTICE 'Найдено % пар (user_id, menu_item_id) с дубликатами. Удаляем старые отзывы...', v_duplicate_count;
        
        -- Удаляем старые отзывы, оставляя только самый новый для каждой пары
        DELETE FROM reviews
        WHERE id IN (
            SELECT id
            FROM (
                SELECT 
                    id,
                    ROW_NUMBER() OVER (
                        PARTITION BY user_id, menu_item_id 
                        ORDER BY created_at DESC, id DESC
                    ) as rn
                FROM reviews
                WHERE user_id IS NOT NULL AND menu_item_id IS NOT NULL
            ) ranked
            WHERE rn > 1
        );
        
        RAISE NOTICE 'Дубликаты удалены. Осталось по одному отзыву на каждую пару (user_id, menu_item_id).';
    ELSE
        RAISE NOTICE 'Дубликатов не найдено.';
    END IF;
END $$;

-- 2. Добавляем UNIQUE ограничение на (user_id, menu_item_id)
-- Это гарантирует, что один пользователь может оставить только один отзыв на один бургер
DO $$
BEGIN
    -- Проверяем, существует ли уже ограничение
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'reviews_user_menu_item_unique'
    ) THEN
        ALTER TABLE reviews 
        ADD CONSTRAINT reviews_user_menu_item_unique 
        UNIQUE (user_id, menu_item_id);
        RAISE NOTICE 'UNIQUE ограничение успешно добавлено.';
    ELSE
        RAISE NOTICE 'UNIQUE ограничение уже существует.';
    END IF;
END $$;

-- ============================================
-- ЧАСТЬ 2: ФУНКЦИИ ПОЛУЧЕНИЯ ОТЗЫВОВ
-- ============================================

-- Удаление всех функций и процедур перед созданием
DO $$
DECLARE
    r RECORD;
BEGIN
    -- Удаляем функции и процедуры по именам
    FOR r IN 
        SELECT proname, oid::regprocedure as proc_signature, prokind
        FROM pg_proc
        WHERE pronamespace = 'public'::regnamespace
        AND proname IN ('get_reviews', 'get_reviews_by_item_id', 'get_user_reviews', 'update_review', 'delete_review', 'add_review', 'call_get_user_reviews', 'call_update_review', 'call_delete_review')
    LOOP
        -- Удаляем в зависимости от типа (функция или процедура)
        IF r.prokind = 'f' THEN
            EXECUTE 'DROP FUNCTION IF EXISTS ' || r.proc_signature || ' CASCADE';
        ELSIF r.prokind = 'p' THEN
            EXECUTE 'DROP PROCEDURE IF EXISTS ' || r.proc_signature || ' CASCADE';
        END IF;
    END LOOP;
END $$;

-- Функция для получения отзывов с поиском

CREATE OR REPLACE FUNCTION get_reviews(p_search_text TEXT DEFAULT NULL)
RETURNS TABLE (
    id INTEGER,
    burger_name TEXT,
    burger_name_highlight TEXT,
    user_name TEXT,
    rating INTEGER,
    review_text TEXT,
    review_text_highlight TEXT,
    created_at TIMESTAMP,
    rank REAL
) AS $$
DECLARE
    v_search_query tsquery;
    v_search_text_clean TEXT;
BEGIN
    -- Если поисковый запрос пустой, возвращаем все отзывы
    IF p_search_text IS NULL OR LENGTH(TRIM(p_search_text)) = 0 THEN
        RETURN QUERY
        SELECT 
            r.id,
            mi.name::TEXT as burger_name,
            NULL::TEXT as burger_name_highlight,
            u.full_name::TEXT as user_name,
            r.rating,
            r.review_text::TEXT,
            r.review_text::TEXT as review_text_highlight,
            r.created_at::TIMESTAMP as created_at,
            0::REAL as rank
        FROM reviews r
        JOIN menuitems mi ON r.menu_item_id = mi.id
        JOIN users u ON r.user_id = u.id
        ORDER BY r.created_at DESC;
        RETURN;
    END IF;

    v_search_text_clean := TRIM(p_search_text);
    v_search_query := plainto_tsquery('russian', v_search_text_clean);
    
    -- Если tsquery пустой, используем поиск по триграммам
    IF v_search_query IS NULL OR v_search_query = ''::tsquery THEN
        RETURN QUERY
        SELECT 
            r.id,
            mi.name::TEXT as burger_name,
            -- Подсветка названия бургера через триграммы
            CASE 
                WHEN similarity(mi.name, v_search_text_clean) > 0.1 THEN
                    highlight_similar_words_trgm(mi.name, v_search_text_clean)
                ELSE NULL
            END::TEXT as burger_name_highlight,
            u.full_name::TEXT as user_name,
            r.rating,
            r.review_text::TEXT,
            -- Подсветка текста отзыва через триграммы
            highlight_similar_words_trgm(substring(r.review_text, 1, 200), v_search_text_clean) || '...' as review_text_highlight,
            r.created_at::TIMESTAMP as created_at,
            -- Ранжирование по триграммам
            GREATEST(
                similarity(r.review_text, v_search_text_clean),
                similarity(mi.name, v_search_text_clean) * 0.5
            )::REAL as rank
        FROM reviews r
        JOIN menuitems mi ON r.menu_item_id = mi.id
        JOIN users u ON r.user_id = u.id
        WHERE 
            similarity(r.review_text, v_search_text_clean) > 0.1 OR
            similarity(mi.name, v_search_text_clean) > 0.1
        ORDER BY rank DESC, r.created_at DESC
        LIMIT 100;
    ELSE
        -- Комбинированный поиск: полнотекстовый + триграммы для поддержки опечаток
        RETURN QUERY
        SELECT 
            r.id, 
            mi.name::TEXT as burger_name,
            -- Подсветка названия бургера
            COALESCE(
                ts_headline('russian', 
                    mi.name,
                    v_search_query,
                    'StartSel=<mark>, StopSel=</mark>, MaxWords=50, MinWords=10'
                ),
                CASE 
                    WHEN similarity(mi.name, v_search_text_clean) > 0.1 THEN
                        highlight_similar_words_trgm(mi.name, v_search_text_clean)
                    ELSE NULL
                END
            )::TEXT as burger_name_highlight,
            u.full_name::TEXT as user_name,
            r.rating,
            r.review_text::TEXT,
            -- Подсветка текста отзыва: сначала пробуем ts_headline, если не работает - используем триграммы
            COALESCE(
                ts_headline('russian', 
                    r.review_text,
                    v_search_query,
                    'StartSel=<mark>, StopSel=</mark>, MaxWords=50, MinWords=10'
                ),
                -- Если ts_headline не дал результата, используем поиск по триграммам с подсветкой
                highlight_similar_words_trgm(substring(r.review_text, 1, 200), v_search_text_clean) || '...'
            )::TEXT as review_text_highlight,
            r.created_at::TIMESTAMP as created_at,
            -- Комбинированное ранжирование: учитываем и полнотекстовый поиск, и триграммы
            GREATEST(
                COALESCE(ts_rank_cd(r.search_vector, v_search_query), 0),
                similarity(r.review_text, v_search_text_clean) * 0.5,
                similarity(mi.name, v_search_text_clean) * 0.3
            )::REAL as rank
        FROM reviews r
        JOIN menuitems mi ON r.menu_item_id = mi.id
        JOIN users u ON r.user_id = u.id
        WHERE 
            -- Ищем либо через полнотекстовый поиск, либо через триграммы (для опечаток)
            r.search_vector @@ v_search_query OR
            similarity(r.review_text, v_search_text_clean) > 0.1 OR
            similarity(mi.name, v_search_text_clean) > 0.1
        ORDER BY rank DESC, r.created_at DESC
        LIMIT 100;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Функция для получения отзывов по ID элемента меню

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

-- Функция для получения всех отзывов пользователя
CREATE OR REPLACE FUNCTION get_user_reviews(p_user_id INTEGER)
RETURNS TABLE (
    id INTEGER,
    menu_item_id INTEGER,
    burger_name TEXT,
    rating INTEGER,
    review_text TEXT,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        r.id,
        r.menu_item_id,
        mi.name::TEXT as burger_name,
        r.rating,
        r.review_text::TEXT,
        r.created_at::TIMESTAMP,
        r.created_at::TIMESTAMP as updated_at  -- Пока нет поля updated_at, используем created_at
    FROM reviews r
    JOIN menuitems mi ON r.menu_item_id = mi.id
    WHERE r.user_id = p_user_id
    ORDER BY r.created_at DESC;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- ЧАСТЬ 3: ФУНКЦИИ УПРАВЛЕНИЯ ОТЗЫВАМИ
-- ============================================

-- Функция для обновления отзыва
CREATE OR REPLACE FUNCTION update_review(
    p_review_id INTEGER,
    p_user_id INTEGER,
    p_rating INTEGER,
    p_review_text TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
    v_review_user_id INTEGER;
BEGIN
    -- Проверяем, существует ли отзыв и принадлежит ли он пользователю
    SELECT user_id INTO v_review_user_id
    FROM reviews
    WHERE id = p_review_id;
    
    IF v_review_user_id IS NULL THEN
        RAISE EXCEPTION 'Отзыв не найден';
    END IF;
    
    IF v_review_user_id != p_user_id THEN
        RAISE EXCEPTION 'Вы можете редактировать только свои отзывы';
    END IF;
    
    -- Валидация рейтинга
    IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'Рейтинг должен быть от 1 до 5';
    END IF;
    
    -- Валидация текста отзыва
    IF p_review_text IS NULL OR LENGTH(TRIM(p_review_text)) = 0 THEN
        RAISE EXCEPTION 'Текст отзыва не может быть пустым';
    END IF;
    
    -- Обновляем отзыв
    -- Триггер reviews_tsvector_update() автоматически обновит search_vector
    UPDATE reviews
    SET 
        rating = p_rating,
        review_text = TRIM(p_review_text),
        created_at = created_at  -- Сохраняем оригинальную дату создания
    WHERE id = p_review_id AND user_id = p_user_id;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- Функция для удаления отзыва
CREATE OR REPLACE FUNCTION delete_review(
    p_review_id INTEGER,
    p_user_id INTEGER
)
RETURNS BOOLEAN AS $$
DECLARE
    v_review_user_id INTEGER;
BEGIN
    -- Проверяем, существует ли отзыв и принадлежит ли он пользователю
    SELECT user_id INTO v_review_user_id
    FROM reviews
    WHERE id = p_review_id;
    
    IF v_review_user_id IS NULL THEN
        RAISE EXCEPTION 'Отзыв не найден';
    END IF;
    
    IF v_review_user_id != p_user_id THEN
        RAISE EXCEPTION 'Вы можете удалять только свои отзывы';
    END IF;
    
    -- Удаляем отзыв
    DELETE FROM reviews
    WHERE id = p_review_id AND user_id = p_user_id;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- Процедура для добавления отзыва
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
    
    -- Проверяем, существует ли уже отзыв от этого пользователя на этот бургер
    IF EXISTS (
        SELECT 1 FROM reviews 
        WHERE user_id = p_user_id AND menu_item_id = p_menu_item_id
    ) THEN
        RAISE EXCEPTION 'Вы уже оставили отзыв на этот бургер. Вы можете только редактировать существующий отзыв.';
    END IF;
    
    -- Вставляем отзыв
    -- Триггер reviews_tsvector_update() автоматически обновит search_vector (tsvector) для полнотекстового поиска
    INSERT INTO reviews(user_id, menu_item_id, rating, review_text, created_at)
    VALUES (p_user_id, p_menu_item_id, p_rating, TRIM(p_review_text), NOW());
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- ЧАСТЬ 4: ПРОЦЕДУРЫ-ОБЕРТКИ (БЕЗ SELECT)
-- ============================================

-- Процедура для получения отзывов пользователя (без SELECT)
CREATE OR REPLACE PROCEDURE call_get_user_reviews(
    p_session_id TEXT,
    p_user_id INTEGER
) AS $$
DECLARE
    v_reviews JSONB;
BEGIN
    SELECT jsonb_agg(
        jsonb_build_object(
            'id', id,
            'menu_item_id', menu_item_id,
            'burger_name', burger_name,
            'rating', rating,
            'review_text', review_text,
            'created_at', created_at,
            'updated_at', updated_at
        )
    ) INTO v_reviews
    FROM get_user_reviews(p_user_id);
    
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

-- Процедура для обновления отзыва (без SELECT)
CREATE OR REPLACE PROCEDURE call_update_review(
    p_session_id TEXT,
    p_review_id INTEGER,
    p_user_id INTEGER,
    p_rating INTEGER,
    p_review_text TEXT
) AS $$
DECLARE
    v_result BOOLEAN;
BEGIN
    v_result := update_review(p_review_id, p_user_id, p_rating, p_review_text);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object('success', v_result),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;

-- Процедура для удаления отзыва (без SELECT)
CREATE OR REPLACE PROCEDURE call_delete_review(
    p_session_id TEXT,
    p_review_id INTEGER,
    p_user_id INTEGER
) AS $$
DECLARE
    v_result BOOLEAN;
BEGIN
    v_result := delete_review(p_review_id, p_user_id);
    
    INSERT INTO function_results(session_id, result_data, expires_at)
    VALUES (
        p_session_id,
        jsonb_build_object('success', v_result),
        NOW() + INTERVAL '1 minute'
    )
    ON CONFLICT (session_id) DO UPDATE SET
        result_data = EXCLUDED.result_data,
        expires_at = EXCLUDED.expires_at;
END;
$$ LANGUAGE plpgsql;
