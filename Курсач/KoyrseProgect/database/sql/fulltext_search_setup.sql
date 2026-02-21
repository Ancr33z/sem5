-- ============================================
-- Настройка полнотекстового поиска с поддержкой опечаток
-- ============================================
-- Реализует полнотекстовый поиск по названиям, описаниям и отзывам блюд
-- С поддержкой опечаток, ранжированием и подсветкой совпадений
-- ============================================

-- 1. Включаем расширение для поддержки опечаток (триграммы)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 2. Создаем индексы GIN для быстрого поиска
-- Для меню
CREATE INDEX IF NOT EXISTS idx_menuitems_name_trgm ON menuitems USING gin(name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_menuitems_description_trgm ON menuitems USING gin(description gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_menuitems_fulldescription_trgm ON menuitems USING gin(fulldescription gin_trgm_ops);

-- Для отзывов
CREATE INDEX IF NOT EXISTS idx_reviews_review_text_trgm ON reviews USING gin(review_text gin_trgm_ops);

-- 3. Создаем колонки tsvector для полнотекстового поиска (если их нет)
DO $$
BEGIN
    -- Для меню
    IF NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = 'menuitems'::regclass AND attname = 'search_vector') THEN
        ALTER TABLE menuitems ADD COLUMN search_vector tsvector;
    END IF;
    
    -- Для отзывов
    IF NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = 'reviews'::regclass AND attname = 'search_vector') THEN
        ALTER TABLE reviews ADD COLUMN search_vector tsvector;
    END IF;
END $$;

-- 4. Удаление функций перед созданием
DO $$
DECLARE
    r RECORD;
BEGIN
    -- Удаляем функции по именам
    FOR r IN 
        SELECT proname, oid::regprocedure as func_signature
        FROM pg_proc
        WHERE pronamespace = 'public'::regnamespace
        AND proname IN ('menuitems_tsvector_update', 'reviews_tsvector_update', 'highlight_similar_words_trgm', 'search_menuitems', 'get_reviews')
    LOOP
        EXECUTE 'DROP FUNCTION IF EXISTS ' || r.func_signature || ' CASCADE';
    END LOOP;
END $$;

-- Создаем функцию для обновления search_vector для меню
CREATE OR REPLACE FUNCTION menuitems_tsvector_update()
RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector := 
        setweight(to_tsvector('russian', COALESCE(NEW.name, '')), 'A') ||
        setweight(to_tsvector('russian', COALESCE(NEW.description, '')), 'B') ||
        setweight(to_tsvector('russian', COALESCE(NEW.fulldescription, '')), 'C');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 5. Создаем триггер для автоматического обновления search_vector при изменении меню
DROP TRIGGER IF EXISTS menuitems_tsvector_update_trigger ON menuitems;
CREATE TRIGGER menuitems_tsvector_update_trigger
    BEFORE INSERT OR UPDATE ON menuitems
    FOR EACH ROW
    EXECUTE FUNCTION menuitems_tsvector_update();

-- 6. Создаем функцию для обновления search_vector для отзывов
CREATE OR REPLACE FUNCTION reviews_tsvector_update()
RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector := to_tsvector('russian', COALESCE(NEW.review_text, ''));
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 7. Создаем триггер для автоматического обновления search_vector при изменении отзывов
DROP TRIGGER IF EXISTS reviews_tsvector_update_trigger ON reviews;
CREATE TRIGGER reviews_tsvector_update_trigger
    BEFORE INSERT OR UPDATE ON reviews
    FOR EACH ROW
    EXECUTE FUNCTION reviews_tsvector_update();

-- 8. Обновляем существующие записи
UPDATE menuitems SET search_vector = 
    setweight(to_tsvector('russian', COALESCE(name, '')), 'A') ||
    setweight(to_tsvector('russian', COALESCE(description, '')), 'B') ||
    setweight(to_tsvector('russian', COALESCE(fulldescription, '')), 'C')
WHERE search_vector IS NULL;

UPDATE reviews SET search_vector = to_tsvector('russian', COALESCE(review_text, ''))
WHERE search_vector IS NULL;

-- 9. Создаем GIN индекс для tsvector (для быстрого поиска)
CREATE INDEX IF NOT EXISTS idx_menuitems_search_vector ON menuitems USING gin(search_vector);
CREATE INDEX IF NOT EXISTS idx_reviews_search_vector ON reviews USING gin(search_vector);

-- 10. Вспомогательная функция для подсветки похожих слов (с учетом опечаток)
-- Функция обрабатывает все слова из поискового запроса, а не только первое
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
    -- Сохраняем пробелы для разделения на слова
    v_search_text_clean := trim(regexp_replace(lower(p_search_text), '[^а-яА-Яa-zA-Z0-9\s]', ' ', 'g'));
    
    -- Разбиваем поисковый запрос на слова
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
                    -- Используем более надежную проверку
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

-- 11. Функция полнотекстового поиска по меню с поддержкой опечаток
CREATE OR REPLACE FUNCTION search_menuitems(
    p_search_text TEXT DEFAULT NULL,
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
BEGIN
    -- Устанавливаем значения по умолчанию для limit и offset
    -- Если limit = NULL, возвращаем все элементы без ограничений
    v_limit := COALESCE(p_limit, 2147483647); -- MAX INTEGER если limit не указан (практически без ограничений)
    v_offset := COALESCE(p_offset, 0);
    
    -- Если поисковый запрос пустой, возвращаем все элементы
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
        ORDER BY mi.name
        LIMIT v_limit
        OFFSET v_offset;
        RETURN;
    END IF;

    v_search_text_clean := TRIM(p_search_text);
    
    -- Создаем tsquery для полнотекстового поиска
    -- Используем русскую конфигурацию
    v_search_query := plainto_tsquery('russian', v_search_text_clean);
    
    -- Всегда используем поиск по триграммам для поддержки опечаток
    -- Комбинируем с полнотекстовым поиском, если он возможен
    IF v_search_query IS NULL OR v_search_query = ''::tsquery THEN
        RETURN QUERY
        SELECT 
            mi.id,
            mi.name::TEXT,
            mi.description::TEXT,
            mi.price,
            mi.imagepath::TEXT,
            mi.fulldescription::TEXT,
            mi.category::TEXT,
            -- Подсветка через триграммы (поддержка опечаток)
            -- Используем функцию для поиска и подсветки похожих слов
            CASE 
                WHEN similarity(mi.name, v_search_text_clean) > 0.1 THEN
                    -- Подсвечиваем похожие слова в названии
                    highlight_similar_words_trgm(mi.name, v_search_text_clean)
                WHEN similarity(mi.description, v_search_text_clean) > 0.1 THEN
                    -- Подсвечиваем похожие слова в описании
                    highlight_similar_words_trgm(mi.description, v_search_text_clean)
                WHEN similarity(mi.fulldescription, v_search_text_clean) > 0.1 THEN
                    -- Подсвечиваем похожие слова в полном описании
                    highlight_similar_words_trgm(substring(mi.fulldescription, 1, 200), v_search_text_clean) || '...'
                ELSE NULL
            END::TEXT as highlight,
            -- Отдельная подсветка для названия
            CASE 
                WHEN similarity(mi.name, v_search_text_clean) > 0.1 THEN
                    highlight_similar_words_trgm(mi.name, v_search_text_clean)
                ELSE NULL
            END::TEXT as name_highlight,
            -- Ранжирование по триграммам (поддержка опечаток)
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
    ELSE
        -- Комбинированный поиск: полнотекстовый + триграммы для поддержки опечаток
        RETURN QUERY
        SELECT 
            mi.id,
            mi.name::TEXT,
            mi.description::TEXT,
            mi.price,
            mi.imagepath::TEXT,
            mi.fulldescription::TEXT,
            mi.category::TEXT,
            -- Подсветка: используем функцию для подсветки похожих слов (с учетом опечаток)
            -- Это работает и для полнотекстового поиска, и для триграмм
            CASE 
                WHEN similarity(mi.name, v_search_text_clean) > 0.1 THEN
                    highlight_similar_words_trgm(mi.name, v_search_text_clean)
                WHEN similarity(mi.description, v_search_text_clean) > 0.1 THEN
                    highlight_similar_words_trgm(mi.description, v_search_text_clean)
                WHEN similarity(mi.fulldescription, v_search_text_clean) > 0.1 THEN
                    highlight_similar_words_trgm(substring(mi.fulldescription, 1, 200), v_search_text_clean) || '...'
                ELSE 
                    -- Если не нашли через триграммы, пробуем ts_headline
                    ts_headline('russian', 
                        COALESCE(mi.name, '') || ' ' || 
                        COALESCE(mi.description, '') || ' ' || 
                        COALESCE(mi.fulldescription, ''),
                        v_search_query,
                        'StartSel=<mark>, StopSel=</mark>, MaxWords=50, MinWords=10'
                    )
            END::TEXT as highlight,
            -- Отдельная подсветка для названия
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
            -- Комбинированное ранжирование: учитываем и полнотекстовый поиск, и триграммы
            GREATEST(
                COALESCE(ts_rank_cd(mi.search_vector, v_search_query), 0),
                similarity(mi.name, v_search_text_clean) * 0.5,
                similarity(mi.description, v_search_text_clean) * 0.3,
                similarity(mi.fulldescription, v_search_text_clean) * 0.2
            )::REAL as rank
        FROM menuitems mi
        WHERE 
            -- Ищем либо через полнотекстовый поиск, либо через триграммы (для опечаток)
            mi.search_vector @@ v_search_query OR
            similarity(mi.name, v_search_text_clean) > 0.1 OR
            similarity(mi.description, v_search_text_clean) > 0.1 OR
            similarity(mi.fulldescription, v_search_text_clean) > 0.1
        ORDER BY rank DESC, mi.name
        LIMIT v_limit
        OFFSET v_offset;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- 11. Функция поиска по отзывам с поддержкой опечаток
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

-- 12. Оптимизация для больших объемов данных (100000+ строк)
-- Убеждаемся что все индексы созданы и оптимизированы
CREATE INDEX IF NOT EXISTS idx_menuitems_name_trgm ON menuitems USING gin(name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_menuitems_description_trgm ON menuitems USING gin(description gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_menuitems_fulldescription_trgm ON menuitems USING gin(fulldescription gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_menuitems_search_vector ON menuitems USING gin(search_vector);

-- Настройка статистики для планировщика запросов (для лучшей производительности)
ALTER TABLE menuitems SET (autovacuum_analyze_scale_factor = 0.01);
ALTER TABLE reviews SET (autovacuum_analyze_scale_factor = 0.01);

-- 13. Настройка порога для поиска по триграммам (для поддержки опечаток)
-- Чем меньше значение, тем больше опечаток будет найдено (но и больше ложных срабатываний)
-- 0.1 - хороший баланс между поиском опечаток и точностью
SET pg_trgm.similarity_threshold = 0.1;

-- Примечание: Для улучшения поиска опечаток можно временно снизить порог до 0.05,
-- но это может привести к большему количеству нерелевантных результатов.
-- Текущее значение 0.1 позволяет находить опечатки типа "бикон" -> "бекон"

-- ============================================
-- Проверка установки
-- ============================================
-- Проверьте расширения:
-- SELECT * FROM pg_extension WHERE extname = 'pg_trgm';

-- Проверьте индексы:
-- SELECT indexname, indexdef FROM pg_indexes WHERE tablename IN ('menuitems', 'reviews');

-- Проверьте функции:
-- SELECT routine_name FROM information_schema.routines WHERE routine_name IN ('search_menuitems', 'get_reviews');

