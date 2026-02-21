-- ============================================
-- ФУНКЦИИ ДЛЯ РАБОТЫ С МЕНЮ
-- ============================================
-- Объединенный файл для всех функций работы с меню
-- ============================================

-- ============================================
-- ЧАСТЬ 1: ФУНКЦИЯ ОБНОВЛЕНИЯ ЭЛЕМЕНТА МЕНЮ
-- ============================================

-- Удаление всех функций и процедур перед созданием
-- Примечание: Удаление выполняется в drop_all_functions_and_procedures.sql

CREATE OR REPLACE FUNCTION update_menuitem(
    p_menu_item_id INTEGER,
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

    IF p_menu_item_id IS NULL OR p_menu_item_id <= 0 THEN
        o_error_message := 'Неверный ID элемента меню';
        RETURN;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM menuitems WHERE id = p_menu_item_id) THEN
        o_error_message := 'Элемент меню не найден';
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

    UPDATE menuitems
    SET 
        name = TRIM(p_name),
        description = TRIM(p_description),
        price = p_price,
        imagepath = TRIM(p_imagepath),
        fulldescription = COALESCE(TRIM(p_fulldescription), TRIM(p_description)),
        category = TRIM(p_category)
    WHERE id = p_menu_item_id;
    
    o_success := TRUE;
END;
$$ LANGUAGE plpgsql;

-- Процедура-обертка для вызова функции обновления элемента меню
CREATE OR REPLACE PROCEDURE call_update_menuitem(
    p_session_id TEXT,
    p_menu_item_id INTEGER,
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
    -- Вызываем функцию update_menuitem и получаем OUT параметры
    SELECT * INTO v_result FROM update_menuitem(
        p_menu_item_id, p_name, p_description, p_price, p_imagepath, p_fulldescription, p_category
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

-- ============================================
-- ЧАСТЬ 2: ФУНКЦИЯ ПОИСКА МЕНЮ С ПАГИНАЦИЕЙ И УНИКАЛЬНЫМИ НАЗВАНИЯМИ
-- ============================================

-- Обновление функции search_menuitems для обеспечения уникальных названий в первых 20-30 записях
-- Всегда возвращает разные названия в начале списка, даже при поиске

-- Удаляем все варианты функции search_menuitems перед созданием новой
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN 
        SELECT oid::regprocedure as func_signature
        FROM pg_proc
        WHERE pronamespace = 'public'::regnamespace
        AND proname = 'search_menuitems'
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.func_signature || ' CASCADE';
    END LOOP;
END $$;

CREATE OR REPLACE FUNCTION search_menuitems(
    p_search_text TEXT,
    p_limit INTEGER DEFAULT NULL,
    p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
    id INTEGER,
    name TEXT,
    description TEXT,
    price DECIMAL,
    imagepath TEXT,
    fulldescription TEXT,
    category TEXT,
    highlight TEXT,
    name_highlight TEXT,
    rank REAL
) AS $$
DECLARE
    v_search_query tsquery;
    v_search_text_clean TEXT;
    v_limit INTEGER;
    v_offset INTEGER;
    v_unique_limit INTEGER := 30; -- Количество уникальных названий в начале
BEGIN
    -- Валидация параметров пагинации
    -- Ограничиваем лимит до 1000 для производительности
    v_limit := COALESCE(p_limit, 1000);
    IF v_limit < 1 THEN
        v_limit := 1000;
    ELSIF v_limit > 1000 THEN
        v_limit := 1000; -- Максимум 1000 записей за раз
    END IF;
    
    v_offset := COALESCE(p_offset, 0);
    IF v_offset < 0 THEN
        v_offset := 0;
    END IF;
    
    -- Если поисковый запрос пустой, возвращаем все элементы с пагинацией
    -- Упрощенная версия для производительности
    IF p_search_text IS NULL OR LENGTH(TRIM(p_search_text)) = 0 THEN
        RETURN QUERY
        SELECT 
            mi.id,
            mi.name::TEXT,
            mi.description::TEXT,
            mi.price,
            mi.imagepath::TEXT,
            mi.fulldescription::TEXT,
            mi.category::TEXT,
            NULL::TEXT as highlight,
            NULL::TEXT as name_highlight,
            0::REAL as rank
        FROM menuitems mi
        ORDER BY mi.id  -- Используем id для быстрой сортировки
        LIMIT v_limit
        OFFSET v_offset;
        RETURN;
    END IF;

    v_search_text_clean := TRIM(p_search_text);
    
    -- Создаем tsquery для полнотекстового поиска
    v_search_query := plainto_tsquery('russian', v_search_text_clean);
    
    -- Всегда используем поиск по триграммам для поддержки опечаток
    IF v_search_query IS NULL OR v_search_query = ''::tsquery THEN
        -- Если offset = 0, сначала возвращаем уникальные названия
        IF v_offset = 0 THEN
            RETURN QUERY
            WITH ranked_items AS (
                SELECT 
                    mi.id,
                    mi.name::TEXT,
                    mi.description::TEXT,
                    mi.price,
                    mi.imagepath::TEXT,
                    mi.fulldescription::TEXT,
                    mi.category::TEXT,
                    CASE 
                        WHEN similarity(mi.name, v_search_text_clean) > 0.1 THEN
                            highlight_similar_words_trgm(mi.name, v_search_text_clean)
                        WHEN similarity(mi.description, v_search_text_clean) > 0.1 THEN
                            highlight_similar_words_trgm(mi.description, v_search_text_clean)
                        WHEN similarity(mi.fulldescription, v_search_text_clean) > 0.1 THEN
                            highlight_similar_words_trgm(substring(mi.fulldescription, 1, 200), v_search_text_clean) || '...'
                        ELSE NULL
                    END::TEXT as highlight,
                    CASE 
                        WHEN similarity(mi.name, v_search_text_clean) > 0.1 THEN
                            highlight_similar_words_trgm(mi.name, v_search_text_clean)
                        ELSE NULL
                    END::TEXT as name_highlight,
                    GREATEST(
                        similarity(mi.name, v_search_text_clean),
                        similarity(mi.description, v_search_text_clean),
                        similarity(mi.fulldescription, v_search_text_clean)
                    )::REAL as rank,
                    ROW_NUMBER() OVER (PARTITION BY mi.name ORDER BY GREATEST(
                        similarity(mi.name, v_search_text_clean),
                        similarity(mi.description, v_search_text_clean),
                        similarity(mi.fulldescription, v_search_text_clean)
                    ) DESC) as rn
                FROM menuitems mi
                WHERE 
                    similarity(mi.name, v_search_text_clean) > 0.1 OR
                    similarity(mi.description, v_search_text_clean) > 0.1 OR
                    similarity(mi.fulldescription, v_search_text_clean) > 0.1
            ),
            unique_names AS (
                SELECT 
                    ri.id::INTEGER,
                    ri.name::TEXT,
                    ri.description::TEXT,
                    ri.price::DECIMAL,
                    ri.imagepath::TEXT,
                    ri.fulldescription::TEXT,
                    ri.category::TEXT,
                    ri.highlight::TEXT,
                    ri.name_highlight::TEXT,
                    ri.rank::REAL
                FROM ranked_items ri
                WHERE ri.rn = 1
                ORDER BY ri.rank DESC, ri.name
                LIMIT v_unique_limit
            ),
            remaining_items AS (
                SELECT 
                    mi.id,
                    mi.name::TEXT,
                    mi.description::TEXT,
                    mi.price,
                    mi.imagepath::TEXT,
                    mi.fulldescription::TEXT,
                    mi.category::TEXT,
                    CASE 
                        WHEN similarity(mi.name, v_search_text_clean) > 0.1 THEN
                            highlight_similar_words_trgm(mi.name, v_search_text_clean)
                        WHEN similarity(mi.description, v_search_text_clean) > 0.1 THEN
                            highlight_similar_words_trgm(mi.description, v_search_text_clean)
                        WHEN similarity(mi.fulldescription, v_search_text_clean) > 0.1 THEN
                            highlight_similar_words_trgm(substring(mi.fulldescription, 1, 200), v_search_text_clean) || '...'
                        ELSE NULL
                    END::TEXT as highlight,
                    CASE 
                        WHEN similarity(mi.name, v_search_text_clean) > 0.1 THEN
                            highlight_similar_words_trgm(mi.name, v_search_text_clean)
                        ELSE NULL
                    END::TEXT as name_highlight,
                    GREATEST(
                        similarity(mi.name, v_search_text_clean),
                        similarity(mi.description, v_search_text_clean),
                        similarity(mi.fulldescription, v_search_text_clean)
                    )::REAL as rank
                FROM menuitems mi
                WHERE 
                    (similarity(mi.name, v_search_text_clean) > 0.1 OR
                     similarity(mi.description, v_search_text_clean) > 0.1 OR
                     similarity(mi.fulldescription, v_search_text_clean) > 0.1)
                    AND NOT EXISTS (SELECT 1 FROM unique_names un WHERE un.name = mi.name)
                ORDER BY rank DESC, mi.name, mi.id
                LIMIT GREATEST(0, v_limit - v_unique_limit)
            ),
            combined_results AS (
                SELECT 
                    un.id::INTEGER as id,
                    un.name::TEXT as name,
                    un.description::TEXT as description,
                    un.price::DECIMAL as price,
                    un.imagepath::TEXT as imagepath,
                    un.fulldescription::TEXT as fulldescription,
                    un.category::TEXT as category,
                    un.highlight::TEXT as highlight,
                    un.name_highlight::TEXT as name_highlight,
                    un.rank::REAL as rank
                FROM unique_names un
                UNION ALL
                SELECT 
                    mi.id::INTEGER as id,
                    mi.name::TEXT as name,
                    mi.description::TEXT as description,
                    mi.price::DECIMAL as price,
                    mi.imagepath::TEXT as imagepath,
                    mi.fulldescription::TEXT as fulldescription,
                    mi.category::TEXT as category,
                    mi.highlight::TEXT as highlight,
                    mi.name_highlight::TEXT as name_highlight,
                    mi.rank::REAL as rank
                FROM remaining_items mi
            )
            SELECT 
                cr.id,
                cr.name,
                cr.description,
                cr.price,
                cr.imagepath,
                cr.fulldescription,
                cr.category,
                cr.highlight,
                cr.name_highlight,
                cr.rank
            FROM combined_results cr
            ORDER BY cr.rank DESC, cr.name
            LIMIT v_limit;
        ELSE
            -- Если offset > 0, возвращаем обычный запрос
            RETURN QUERY
            SELECT 
                mi.id,
                mi.name::TEXT,
                mi.description::TEXT,
                mi.price,
                mi.imagepath::TEXT,
                mi.fulldescription::TEXT,
                mi.category::TEXT,
                CASE 
                    WHEN similarity(mi.name, v_search_text_clean) > 0.1 THEN
                        highlight_similar_words_trgm(mi.name, v_search_text_clean)
                    WHEN similarity(mi.description, v_search_text_clean) > 0.1 THEN
                        highlight_similar_words_trgm(mi.description, v_search_text_clean)
                    WHEN similarity(mi.fulldescription, v_search_text_clean) > 0.1 THEN
                        highlight_similar_words_trgm(substring(mi.fulldescription, 1, 200), v_search_text_clean) || '...'
                    ELSE NULL
                END::TEXT as highlight,
                CASE 
                    WHEN similarity(mi.name, v_search_text_clean) > 0.1 THEN
                        highlight_similar_words_trgm(mi.name, v_search_text_clean)
                    ELSE NULL
                END::TEXT as name_highlight,
                GREATEST(
                    similarity(mi.name, v_search_text_clean),
                    similarity(mi.description, v_search_text_clean),
                    similarity(mi.fulldescription, v_search_text_clean)
                )::REAL as rank
            FROM menuitems mi
            WHERE 
                similarity(mi.name, v_search_text_clean) > 0.1 OR
                similarity(mi.description, v_search_text_clean) > 0.1 OR
                similarity(mi.fulldescription, v_search_text_clean) > 0.1
            ORDER BY rank DESC, mi.name
            LIMIT v_limit
            OFFSET v_offset;
        END IF;
    ELSE
        -- Комбинированный поиск: полнотекстовый + триграммы
        -- Если offset = 0, сначала возвращаем уникальные названия
        IF v_offset = 0 THEN
            RETURN QUERY
            WITH ranked_items AS (
                SELECT 
                    mi.id,
                    mi.name::TEXT,
                    mi.description::TEXT,
                    mi.price,
                    mi.imagepath::TEXT,
                    mi.fulldescription::TEXT,
                    mi.category::TEXT,
                    CASE 
                        WHEN similarity(mi.name, v_search_text_clean) > 0.1 THEN
                            highlight_similar_words_trgm(mi.name, v_search_text_clean)
                        WHEN similarity(mi.description, v_search_text_clean) > 0.1 THEN
                            highlight_similar_words_trgm(mi.description, v_search_text_clean)
                        WHEN similarity(mi.fulldescription, v_search_text_clean) > 0.1 THEN
                            highlight_similar_words_trgm(substring(mi.fulldescription, 1, 200), v_search_text_clean) || '...'
                        ELSE 
                            ts_headline('russian', 
                                COALESCE(mi.name, '') || ' ' || 
                                COALESCE(mi.description, '') || ' ' || 
                                COALESCE(mi.fulldescription, ''),
                                v_search_query,
                                'StartSel=<mark>, StopSel=</mark>, MaxWords=50, MinWords=10'
                            )
                    END::TEXT as highlight,
                    CASE 
                        WHEN similarity(mi.name, v_search_text_clean) > 0.1 THEN
                            highlight_similar_words_trgm(mi.name, v_search_text_clean)
                        ELSE 
                            ts_headline('russian', 
                                mi.name,
                                v_search_query,
                                'StartSel=<mark>, StopSel=</mark>, MaxWords=50, MinWords=10'
                            )
                    END::TEXT as name_highlight,
                    GREATEST(
                        COALESCE(ts_rank_cd(mi.search_vector, v_search_query), 0),
                        similarity(mi.name, v_search_text_clean) * 0.5,
                        similarity(mi.description, v_search_text_clean) * 0.3,
                        similarity(mi.fulldescription, v_search_text_clean) * 0.2
                    )::REAL as rank,
                    ROW_NUMBER() OVER (PARTITION BY mi.name ORDER BY GREATEST(
                        COALESCE(ts_rank_cd(mi.search_vector, v_search_query), 0),
                        similarity(mi.name, v_search_text_clean) * 0.5,
                        similarity(mi.description, v_search_text_clean) * 0.3,
                        similarity(mi.fulldescription, v_search_text_clean) * 0.2
                    ) DESC) as rn
                FROM menuitems mi
                WHERE 
                    mi.search_vector @@ v_search_query OR
                    similarity(mi.name, v_search_text_clean) > 0.1 OR
                    similarity(mi.description, v_search_text_clean) > 0.1 OR
                    similarity(mi.fulldescription, v_search_text_clean) > 0.1
            ),
            unique_names AS (
                SELECT 
                    ri.id::INTEGER,
                    ri.name::TEXT,
                    ri.description::TEXT,
                    ri.price::DECIMAL,
                    ri.imagepath::TEXT,
                    ri.fulldescription::TEXT,
                    ri.category::TEXT,
                    ri.highlight::TEXT,
                    ri.name_highlight::TEXT,
                    ri.rank::REAL
                FROM ranked_items ri
                WHERE ri.rn = 1
                ORDER BY ri.rank DESC, ri.name
                LIMIT v_unique_limit
            ),
            remaining_items AS (
                SELECT 
                    mi.id,
                    mi.name::TEXT,
                    mi.description::TEXT,
                    mi.price,
                    mi.imagepath::TEXT,
                    mi.fulldescription::TEXT,
                    mi.category::TEXT,
                    CASE 
                        WHEN similarity(mi.name, v_search_text_clean) > 0.1 THEN
                            highlight_similar_words_trgm(mi.name, v_search_text_clean)
                        WHEN similarity(mi.description, v_search_text_clean) > 0.1 THEN
                            highlight_similar_words_trgm(mi.description, v_search_text_clean)
                        WHEN similarity(mi.fulldescription, v_search_text_clean) > 0.1 THEN
                            highlight_similar_words_trgm(substring(mi.fulldescription, 1, 200), v_search_text_clean) || '...'
                        ELSE 
                            ts_headline('russian', 
                                COALESCE(mi.name, '') || ' ' || 
                                COALESCE(mi.description, '') || ' ' || 
                                COALESCE(mi.fulldescription, ''),
                                v_search_query,
                                'StartSel=<mark>, StopSel=</mark>, MaxWords=50, MinWords=10'
                            )
                    END::TEXT as highlight,
                    CASE 
                        WHEN similarity(mi.name, v_search_text_clean) > 0.1 THEN
                            highlight_similar_words_trgm(mi.name, v_search_text_clean)
                        ELSE 
                            ts_headline('russian', 
                                mi.name,
                                v_search_query,
                                'StartSel=<mark>, StopSel=</mark>, MaxWords=50, MinWords=10'
                            )
                    END::TEXT as name_highlight,
                    GREATEST(
                        COALESCE(ts_rank_cd(mi.search_vector, v_search_query), 0),
                        similarity(mi.name, v_search_text_clean) * 0.5,
                        similarity(mi.description, v_search_text_clean) * 0.3,
                        similarity(mi.fulldescription, v_search_text_clean) * 0.2
                    )::REAL as rank
                FROM menuitems mi
                WHERE 
                    (mi.search_vector @@ v_search_query OR
                     similarity(mi.name, v_search_text_clean) > 0.1 OR
                     similarity(mi.description, v_search_text_clean) > 0.1 OR
                     similarity(mi.fulldescription, v_search_text_clean) > 0.1)
                    AND NOT EXISTS (SELECT 1 FROM unique_names un WHERE un.name = mi.name)
                ORDER BY rank DESC, mi.name, mi.id
                LIMIT GREATEST(0, v_limit - v_unique_limit)
            ),
            combined_results AS (
                SELECT 
                    un.id::INTEGER as id,
                    un.name::TEXT as name,
                    un.description::TEXT as description,
                    un.price::DECIMAL as price,
                    un.imagepath::TEXT as imagepath,
                    un.fulldescription::TEXT as fulldescription,
                    un.category::TEXT as category,
                    un.highlight::TEXT as highlight,
                    un.name_highlight::TEXT as name_highlight,
                    un.rank::REAL as rank
                FROM unique_names un
                UNION ALL
                SELECT 
                    mi.id::INTEGER as id,
                    mi.name::TEXT as name,
                    mi.description::TEXT as description,
                    mi.price::DECIMAL as price,
                    mi.imagepath::TEXT as imagepath,
                    mi.fulldescription::TEXT as fulldescription,
                    mi.category::TEXT as category,
                    mi.highlight::TEXT as highlight,
                    mi.name_highlight::TEXT as name_highlight,
                    mi.rank::REAL as rank
                FROM remaining_items mi
            )
            SELECT 
                cr.id,
                cr.name,
                cr.description,
                cr.price,
                cr.imagepath,
                cr.fulldescription,
                cr.category,
                cr.highlight,
                cr.name_highlight,
                cr.rank
            FROM combined_results cr
            ORDER BY cr.rank DESC, cr.name
            LIMIT v_limit;
        ELSE
            -- Если offset > 0, возвращаем обычный запрос
            RETURN QUERY
            SELECT 
                mi.id,
                mi.name::TEXT,
                mi.description::TEXT,
                mi.price,
                mi.imagepath::TEXT,
                mi.fulldescription::TEXT,
                mi.category::TEXT,
                CASE 
                    WHEN similarity(mi.name, v_search_text_clean) > 0.1 THEN
                        highlight_similar_words_trgm(mi.name, v_search_text_clean)
                    WHEN similarity(mi.description, v_search_text_clean) > 0.1 THEN
                        highlight_similar_words_trgm(mi.description, v_search_text_clean)
                    WHEN similarity(mi.fulldescription, v_search_text_clean) > 0.1 THEN
                        highlight_similar_words_trgm(substring(mi.fulldescription, 1, 200), v_search_text_clean) || '...'
                    ELSE 
                        ts_headline('russian', 
                            COALESCE(mi.name, '') || ' ' || 
                            COALESCE(mi.description, '') || ' ' || 
                            COALESCE(mi.fulldescription, ''),
                            v_search_query,
                            'StartSel=<mark>, StopSel=</mark>, MaxWords=50, MinWords=10'
                        )
                END::TEXT as highlight,
                CASE 
                    WHEN similarity(mi.name, v_search_text_clean) > 0.1 THEN
                        highlight_similar_words_trgm(mi.name, v_search_text_clean)
                    ELSE 
                        ts_headline('russian', 
                            mi.name,
                            v_search_query,
                            'StartSel=<mark>, StopSel=</mark>, MaxWords=50, MinWords=10'
                        )
                END::TEXT as name_highlight,
                GREATEST(
                    COALESCE(ts_rank_cd(mi.search_vector, v_search_query), 0),
                    similarity(mi.name, v_search_text_clean) * 0.5,
                    similarity(mi.description, v_search_text_clean) * 0.3,
                    similarity(mi.fulldescription, v_search_text_clean) * 0.2
                )::REAL as rank
            FROM menuitems mi
            WHERE 
                mi.search_vector @@ v_search_query OR
                similarity(mi.name, v_search_text_clean) > 0.1 OR
                similarity(mi.description, v_search_text_clean) > 0.1 OR
                similarity(mi.fulldescription, v_search_text_clean) > 0.1
            ORDER BY rank DESC, mi.name
            LIMIT v_limit
            OFFSET v_offset;
        END IF;
    END IF;
END;
$$ LANGUAGE plpgsql;
