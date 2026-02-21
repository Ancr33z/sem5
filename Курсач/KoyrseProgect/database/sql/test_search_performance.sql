-- ============================================
-- СРАВНИТЕЛЬНОЕ ТЕСТИРОВАНИЕ ПРОИЗВОДИТЕЛЬНОСТИ
-- ============================================
-- Тест 1: Поиск только с триграммами (медленный вариант)
-- Тест 2: Поиск со всеми индексами (быстрый вариант)
-- ============================================

-- ============================================
-- ТЕСТ 1: ПОИСК ТОЛЬКО С ТРИГРАММАМИ (МЕДЛЕННЫЙ ВАРИАНТ)
-- ============================================
-- Используются только индексы для поддержки опечаток (триграммы)
-- БЕЗ индекса search_vector для полнотекстового поиска
-- ============================================


DO $$
DECLARE
    v_start_time TIMESTAMP;
    v_end_time TIMESTAMP;
    v_execution_time INTERVAL;
    v_result_count INTEGER;
    v_search_text TEXT := 'бургер';  -- Текст для поиска
    v_limit INTEGER := 100;           -- Лимит результатов
    v_offset INTEGER := 0;            -- Смещение для пагинации
BEGIN
    RAISE NOTICE 'ТЕСТ 1';
    
    -- Удаляем индекс для полнотекстового поиска (search_vector)
    DROP INDEX IF EXISTS idx_menuitems_search_vector;
    
    -- Обеспечиваем наличие индексов триграмм (для поддержки опечаток)
    CREATE INDEX IF NOT EXISTS idx_menuitems_name_trgm ON menuitems USING GIN(name gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_menuitems_description_trgm ON menuitems USING GIN(description gin_trgm_ops);
    
    -- Засекаем время начала выполнения
    v_start_time := clock_timestamp();
    
    -- Выполняем поиск через функцию ТОЛЬКО с триграммами
    SELECT COUNT(*) INTO v_result_count
    FROM search_menuitems(v_search_text, v_limit, v_offset);
    
    -- Засекаем время окончания выполнения
    v_end_time := clock_timestamp();
    
    -- Вычисляем время выполнения
    v_execution_time := v_end_time - v_start_time;
    
    -- Выводим результаты
    RAISE NOTICE 'РЕЗУЛЬТАТЫ ТЕСТИРОВАНИЯ';
    RAISE NOTICE 'Время выполнения: %', v_execution_time;
    RAISE NOTICE 'Количество найденных результатов: %', v_result_count;
END $$;

-- ============================================
-- ТЕСТ 2: ПОИСК СО ВСЕМИ ИНДЕКСАМИ (БЫСТРЫЙ ВАРИАНТ)
-- ============================================
-- Используются все индексы: триграммы + search_vector
-- ============================================

DO $$
DECLARE
    v_start_time TIMESTAMP;
    v_end_time TIMESTAMP;
    v_execution_time INTERVAL;
    v_result_count INTEGER;
    v_search_text TEXT := 'бургер';  -- Текст для поиска
    v_limit INTEGER := 100;           -- Лимит результатов
    v_offset INTEGER := 0;            -- Смещение для пагинации
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'ТЕСТ 2: ПОИСК СО ВСЕМИ ИНДЕКСАМИ (БЫСТРЫЙ)';
    RAISE NOTICE '========================================';
    RAISE NOTICE '';
    RAISE NOTICE 'Настройка индексов: все индексы (триграммы + search_vector)...';
    
    -- Создаем все индексы для максимальной производительности
    CREATE INDEX IF NOT EXISTS idx_menuitems_search_vector ON menuitems USING GIN(search_vector);
    CREATE INDEX IF NOT EXISTS idx_menuitems_name_trgm ON menuitems USING GIN(name gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_menuitems_description_trgm ON menuitems USING GIN(description gin_trgm_ops);
    
    RAISE NOTICE 'Все индексы активны (триграммы + search_vector).';
    RAISE NOTICE 'Начинаем тестирование...';
    
    RAISE NOTICE '';
    RAISE NOTICE 'Поисковый запрос: %', v_search_text;
    RAISE NOTICE 'Лимит результатов: %', v_limit;
    RAISE NOTICE 'Смещение: %', v_offset;
    RAISE NOTICE '';
    
    -- Засекаем время начала выполнения
    v_start_time := clock_timestamp();
    
    -- Выполняем поиск через функцию С индексами
    SELECT COUNT(*) INTO v_result_count
    FROM search_menuitems(v_search_text, v_limit, v_offset);
    
    -- Засекаем время окончания выполнения
    v_end_time := clock_timestamp();
    
    -- Вычисляем время выполнения
    v_execution_time := v_end_time - v_start_time;
    
    -- Выводим результаты
    RAISE NOTICE '----------------------------------------';
    RAISE NOTICE 'РЕЗУЛЬТАТЫ ТЕСТИРОВАНИЯ (ВСЕ ИНДЕКСЫ):';
    RAISE NOTICE '----------------------------------------';
    RAISE NOTICE 'Время начала выполнения: %', v_start_time;
    RAISE NOTICE 'Время окончания выполнения: %', v_end_time;
    RAISE NOTICE 'Время выполнения: %', v_execution_time;
    RAISE NOTICE 'Время выполнения (миллисекунды): %', EXTRACT(EPOCH FROM v_execution_time) * 1000;
    RAISE NOTICE 'Количество найденных результатов: %', v_result_count;
    RAISE NOTICE '----------------------------------------';
    RAISE NOTICE '';
    
    -- Дополнительная информация
    RAISE NOTICE 'Дополнительная статистика:';
    
    -- Общее количество записей в таблице
    SELECT COUNT(*) INTO v_result_count FROM menuitems;
    RAISE NOTICE 'Всего записей в таблице MENUITEMS: %', v_result_count;
    
    -- Количество записей, соответствующих поисковому запросу (без лимита)
    SELECT COUNT(*) INTO v_result_count
    FROM search_menuitems(v_search_text, 10000, 0);
    RAISE NOTICE 'Всего найдено записей по запросу "%": %', v_search_text, v_result_count;
    
    RAISE NOTICE '';
    RAISE NOTICE '========================================';
END $$;

-- ============================================
-- СРАВНЕНИЕ ПРОИЗВОДИТЕЛЬНОСТИ (ТОЛЬКО ТРИГРАММЫ vs ВСЕ ИНДЕКСЫ)
-- ============================================

DO $$
DECLARE
    v_start_time TIMESTAMP;
    v_end_time TIMESTAMP;
    v_time_trgm_only INTERVAL;
    v_time_all_indexes INTERVAL;
    v_result_count INTEGER;
    v_search_text TEXT := 'бургер';
    v_limit INTEGER := 100;
    v_speedup_factor NUMERIC;
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'СРАВНИТЕЛЬНЫЙ АНАЛИЗ ПРОИЗВОДИТЕЛЬНОСТИ';
    RAISE NOTICE '========================================';
    RAISE NOTICE '';
    RAISE NOTICE 'Поисковый запрос: "%"', v_search_text;
    RAISE NOTICE 'Лимит результатов: %', v_limit;
    RAISE NOTICE '';
    
    -- ТЕСТ 1: ТОЛЬКО ТРИГРАММЫ (без search_vector)
    RAISE NOTICE 'Тест 1: Настройка индексов (только триграммы)...';
    DROP INDEX IF EXISTS idx_menuitems_search_vector;
    CREATE INDEX IF NOT EXISTS idx_menuitems_name_trgm ON menuitems USING GIN(name gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_menuitems_description_trgm ON menuitems USING GIN(description gin_trgm_ops);
    
    v_start_time := clock_timestamp();
    SELECT COUNT(*) INTO v_result_count
    FROM search_menuitems(v_search_text, v_limit, 0);
    v_end_time := clock_timestamp();
    v_time_trgm_only := v_end_time - v_start_time;
    
    RAISE NOTICE 'Время выполнения ТОЛЬКО с триграммами: % (%.2f мс)', 
        v_time_trgm_only, 
        EXTRACT(EPOCH FROM v_time_trgm_only) * 1000;
    RAISE NOTICE '';
    
    -- ТЕСТ 2: ВСЕ ИНДЕКСЫ (триграммы + search_vector)
    RAISE NOTICE 'Тест 2: Добавление индекса search_vector...';
    CREATE INDEX IF NOT EXISTS idx_menuitems_search_vector ON menuitems USING GIN(search_vector);
    
    -- Даем время на создание индекса
    PERFORM pg_sleep(1);
    
    v_start_time := clock_timestamp();
    SELECT COUNT(*) INTO v_result_count
    FROM search_menuitems(v_search_text, v_limit, 0);
    v_end_time := clock_timestamp();
    v_time_all_indexes := v_end_time - v_start_time;
    
    RAISE NOTICE 'Время выполнения СО ВСЕМИ индексами: % (%.2f мс)', 
        v_time_all_indexes, 
        EXTRACT(EPOCH FROM v_time_all_indexes) * 1000;
    RAISE NOTICE '';
    
    -- Вычисляем ускорение
    IF EXTRACT(EPOCH FROM v_time_all_indexes) > 0 THEN
        v_speedup_factor := EXTRACT(EPOCH FROM v_time_trgm_only) / EXTRACT(EPOCH FROM v_time_all_indexes);
        RAISE NOTICE '----------------------------------------';
        RAISE NOTICE 'РЕЗУЛЬТАТЫ СРАВНЕНИЯ:';
        RAISE NOTICE '----------------------------------------';
        RAISE NOTICE 'Ускорение благодаря индексу search_vector: %.2f раз', v_speedup_factor;
        RAISE NOTICE 'Экономия времени: % (%.2f мс)', 
            v_time_trgm_only - v_time_all_indexes,
            EXTRACT(EPOCH FROM (v_time_trgm_only - v_time_all_indexes)) * 1000;
        RAISE NOTICE 'Количество результатов: %', v_result_count;
        RAISE NOTICE '----------------------------------------';
    ELSE
        RAISE NOTICE 'Не удалось вычислить ускорение (время выполнения слишком мало)';
    END IF;
    
    RAISE NOTICE '';
    RAISE NOTICE '========================================';
END $$;

-- ============================================
-- Дополнительные тесты с разными запросами
-- ============================================

DO $$
DECLARE
    v_start_time TIMESTAMP;
    v_end_time TIMESTAMP;
    v_execution_time INTERVAL;
    v_result_count INTEGER;
    v_test_cases TEXT[] := ARRAY['бургер', 'чизбургер', 'грибы', 'острый', 'вегетарианский'];
    v_test_query TEXT;
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'ТЕСТИРОВАНИЕ С РАЗНЫМИ ЗАПРОСАМИ';
    RAISE NOTICE '========================================';
    RAISE NOTICE '';
    
    FOREACH v_test_query IN ARRAY v_test_cases
    LOOP
        -- Засекаем время начала
        v_start_time := clock_timestamp();
        
        -- Выполняем поиск
        SELECT COUNT(*) INTO v_result_count
        FROM search_menuitems(v_test_query, 100, 0);
        
        -- Засекаем время окончания
        v_end_time := clock_timestamp();
        
        -- Вычисляем время выполнения
        v_execution_time := v_end_time - v_start_time;
        
        -- Выводим результаты для каждого запроса
        RAISE NOTICE 'Запрос: "%" | Результатов: % | Время: %', 
            v_test_query, v_result_count, v_execution_time;
    END LOOP;
    
    RAISE NOTICE '';
    RAISE NOTICE '========================================';
END $$;

-- ============================================
-- Тест производительности пагинации
-- ============================================

DO $$
DECLARE
    v_start_time TIMESTAMP;
    v_end_time TIMESTAMP;
    v_execution_time INTERVAL;
    v_result_count INTEGER;
    v_search_text TEXT := 'бургер';
    v_page_size INTEGER := 20;
    v_page_number INTEGER;
    v_offset INTEGER;
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'ТЕСТИРОВАНИЕ ПРОИЗВОДИТЕЛЬНОСТИ ПАГИНАЦИИ';
    RAISE NOTICE '========================================';
    RAISE NOTICE '';
    RAISE NOTICE 'Поисковый запрос: %', v_search_text;
    RAISE NOTICE 'Размер страницы: %', v_page_size;
    RAISE NOTICE '';
    
    -- Тестируем первые 5 страниц
    FOR v_page_number IN 1..5
    LOOP
        v_offset := (v_page_number - 1) * v_page_size;
        
        -- Засекаем время начала
        v_start_time := clock_timestamp();
        
        -- Выполняем поиск с пагинацией
        SELECT COUNT(*) INTO v_result_count
        FROM search_menuitems(v_search_text, v_page_size, v_offset);
        
        -- Засекаем время окончания
        v_end_time := clock_timestamp();
        
        -- Вычисляем время выполнения
        v_execution_time := v_end_time - v_start_time;
        
        -- Выводим результаты
        RAISE NOTICE 'Страница % (offset: %, limit: %) | Результатов: % | Время: %', 
            v_page_number, v_offset, v_page_size, v_result_count, v_execution_time;
    END LOOP;
    
    RAISE NOTICE '';
    RAISE NOTICE '========================================';
END $$;

-- ============================================
-- Тест производительности без поискового запроса
-- (получение всех записей)
-- ============================================

DO $$
DECLARE
    v_start_time TIMESTAMP;
    v_end_time TIMESTAMP;
    v_execution_time INTERVAL;
    v_result_count INTEGER;
    v_limit INTEGER := 100;
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'ТЕСТИРОВАНИЕ БЕЗ ПОИСКОВОГО ЗАПРОСА';
    RAISE NOTICE '========================================';
    RAISE NOTICE '';
    RAISE NOTICE 'Получение всех записей (без фильтрации)';
    RAISE NOTICE 'Лимит результатов: %', v_limit;
    RAISE NOTICE '';
    
    -- Засекаем время начала
    v_start_time := clock_timestamp();
    
    -- Выполняем поиск без запроса (вернет все записи)
    SELECT COUNT(*) INTO v_result_count
    FROM search_menuitems(NULL, v_limit, 0);
    
    -- Засекаем время окончания
    v_end_time := clock_timestamp();
    
    -- Вычисляем время выполнения
    v_execution_time := v_end_time - v_start_time;
    
    -- Выводим результаты
    RAISE NOTICE 'Результатов: % | Время выполнения: %', v_result_count, v_execution_time;
    RAISE NOTICE '';
    RAISE NOTICE '========================================';
END $$;

-- ============================================
-- Детальный тест с выводом примеров результатов
-- ============================================

DO $$
DECLARE
    v_start_time TIMESTAMP;
    v_end_time TIMESTAMP;
    v_execution_time INTERVAL;
    v_result_count INTEGER;
    v_search_text TEXT := 'бургер';
    v_limit INTEGER := 20;
    v_sample_results TEXT;
    v_result RECORD;
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'ДЕТАЛЬНЫЙ ТЕСТ С ПРИМЕРАМИ РЕЗУЛЬТАТОВ';
    RAISE NOTICE '========================================';
    RAISE NOTICE '';
    RAISE NOTICE 'Поисковый запрос: "%"', v_search_text;
    RAISE NOTICE 'Лимит результатов: %', v_limit;
    RAISE NOTICE '';
    
    -- Засекаем время начала
    v_start_time := clock_timestamp();
    
    -- Выполняем поиск и получаем первые несколько результатов
    v_result_count := 0;
    v_sample_results := '';
    
    FOR v_result IN 
        SELECT * FROM search_menuitems(v_search_text, v_limit, 0)
        LIMIT 5
    LOOP
        v_result_count := v_result_count + 1;
        v_sample_results := v_sample_results || 
            E'\n  ' || v_result_count || '. ' || v_result.name || 
            ' (ID: ' || v_result.id || ', Рейтинг: ' || ROUND(v_result.rank::NUMERIC, 4) || ')';
    END LOOP;
    
    -- Засекаем время окончания
    v_end_time := clock_timestamp();
    
    -- Вычисляем время выполнения
    v_execution_time := v_end_time - v_start_time;
    
    -- Подсчитываем общее количество результатов
    SELECT COUNT(*) INTO v_result_count
    FROM search_menuitems(v_search_text, 10000, 0);
    
    -- Выводим результаты
    RAISE NOTICE 'Время выполнения: %', v_execution_time;
    RAISE NOTICE 'Всего найдено результатов: %', v_result_count;
    RAISE NOTICE 'Примеры найденных записей (первые 5):%', v_sample_results;
    RAISE NOTICE '';
    RAISE NOTICE '========================================';
END $$;

