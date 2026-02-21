-- ============================================
-- Оптимизация для работы с большими объемами данных (100000+ строк)
-- ============================================

-- ============================================
-- ВАЖНО: Функции highlight_similar_words_trgm уже создана в fulltext_search_setup.sql
-- Этот файл содержит только дополнительные оптимизации
-- ============================================

-- 1. Дополнительные индексы (если нужны)
CREATE OR REPLACE FUNCTION highlight_with_typos(
    p_text TEXT,
    p_search_text TEXT
)
RETURNS TEXT AS $$
DECLARE
    v_words TEXT[];
    v_word TEXT;
    v_result TEXT;
    v_pattern TEXT;
    v_matched_word TEXT;
BEGIN
    IF p_text IS NULL OR p_search_text IS NULL THEN
        RETURN p_text;
    END IF;
    
    v_result := p_text;
    v_words := string_to_array(trim(regexp_replace(lower(p_search_text), '[^а-яА-Яa-zA-Z0-9 ]', '', 'g')), ' ');
    
    -- Для каждого слова из запроса ищем похожие слова в тексте
    FOREACH v_word IN ARRAY v_words
    LOOP
        IF LENGTH(v_word) >= 3 THEN
            -- Используем similarity для поиска похожих слов
            -- Находим все слова в тексте и проверяем их similarity
            -- Это упрощенная версия - в реальности нужно разбить текст на слова
            -- и для каждого проверить similarity
            
            -- Простой подход: используем regexp для поиска слов, похожих на запрос
            -- Более точный подход требует разбора текста на слова
            v_pattern := '\m[а-яА-Яa-zA-Z0-9]{' || GREATEST(LENGTH(v_word) - 2, 3) || ',' || (LENGTH(v_word) + 2) || '}\M';
            
            -- Для упрощения используем прямой поиск слова и похожих через similarity
            -- В реальной реализации нужно разбить текст на слова и проверить каждое
        END IF;
    END LOOP;
    
    RETURN v_result;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 3. Оптимизация индексов для больших таблиц
-- Убеждаемся что все необходимые индексы созданы

-- GIN индексы для триграмм (уже созданы, но проверяем)
CREATE INDEX IF NOT EXISTS idx_menuitems_name_trgm ON menuitems USING gin(name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_menuitems_description_trgm ON menuitems USING gin(description gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_menuitems_fulldescription_trgm ON menuitems USING gin(fulldescription gin_trgm_ops);

-- GIN индекс для tsvector (уже создан, но проверяем)
CREATE INDEX IF NOT EXISTS idx_menuitems_search_vector ON menuitems USING gin(search_vector);

-- 4. Настройка статистики для планировщика запросов
-- Увеличиваем статистику для лучшего планирования запросов
ALTER TABLE menuitems SET (autovacuum_analyze_scale_factor = 0.01);
ALTER TABLE reviews SET (autovacuum_analyze_scale_factor = 0.01);

-- 5. Создаем составной индекс для часто используемых запросов (если нужно)
-- CREATE INDEX IF NOT EXISTS idx_menuitems_category_name ON menuitems(category, name);

-- 6. Настройка параметров для производительности
-- Эти настройки лучше делать на уровне сервера, но можно и здесь
-- work_mem - для сортировок и соединений
-- maintenance_work_mem - для создания индексов
-- effective_cache_size - для планировщика

-- 7. Функция для анализа производительности
CREATE OR REPLACE FUNCTION analyze_search_performance()
RETURNS TABLE (
    index_name TEXT,
    table_name TEXT,
    index_size TEXT,
    index_usage TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        i.indexname::TEXT,
        t.tablename::TEXT,
        pg_size_pretty(pg_relation_size(i.indexname::regclass))::TEXT,
        'Check with pg_stat_user_indexes'::TEXT
    FROM pg_indexes i
    JOIN pg_tables t ON i.tablename = t.tablename
    WHERE i.tablename IN ('menuitems', 'reviews')
    ORDER BY pg_relation_size(i.indexname::regclass) DESC;
END;
$$ LANGUAGE plpgsql;

-- 8. Рекомендации по использованию:
-- - Всегда используйте LIMIT в запросах поиска
-- - Используйте параметризованные запросы
-- - Регулярно запускайте ANALYZE для обновления статистики
-- - Мониторьте использование индексов через pg_stat_user_indexes

-- ============================================
-- 9. БАЗОВОЕ ЗАПОЛНЕНИЕ ДАННЫХ
-- ============================================

-- Миграция: переименование password_hash в password (если нужно)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'users' 
        AND column_name = 'password_hash'
    ) THEN
        ALTER TABLE users RENAME COLUMN password_hash TO password;
    END IF;
END $$;

-- Создание администратора (если еще не создан)
DO $$
DECLARE
    v_admin_exists BOOLEAN;
    v_admin_id INTEGER;
BEGIN
    -- Проверяем, есть ли уже администратор
    SELECT EXISTS(SELECT 1 FROM users WHERE account_type = 'admin' LIMIT 1) INTO v_admin_exists;
    
    IF NOT v_admin_exists THEN
        -- Создаем администратора
        INSERT INTO users (full_name, email, phone_number, password, account_type)
        VALUES (
            'Администратор',
            'admin@example.com',
            '+11111',
            '2552',
            'admin'
        )
        RETURNING id INTO v_admin_id;
        
        RAISE NOTICE 'Создан администратор с ID: %', v_admin_id;
    ELSE
        -- Обновляем данные администратора (пароль и телефон)
        UPDATE users 
        SET password = '2552', 
            phone_number = '+11111',
            email = 'admin@example.com'
        WHERE account_type = 'admin'
        RETURNING id INTO v_admin_id;
        
        RAISE NOTICE 'Администратор обновлен с ID: %', v_admin_id;
    END IF;
END $$;

-- Генерация 100,000 элементов меню (если еще не созданы)
DO $$
DECLARE
    v_count BIGINT;
    v_categories TEXT[] := ARRAY['Бургеры', 'Пицца', 'Суши', 'Салаты', 'Напитки', 'Десерты', 'Завтраки', 'Обеды'];
    v_names TEXT[] := ARRAY[
        'Классический бургер', 'Чизбургер', 'Биг Мак', 'Воппер', 'Бургер с беконом',
        'Маргарита', 'Пепперони', 'Четыре сыра', 'Гавайская', 'Мясная',
        'Калифорния', 'Филадельфия', 'Дракон', 'Аляска', 'Бостон',
        'Цезарь', 'Греческий', 'Оливье', 'Винегрет', 'С овощами'
    ];
    v_descriptions TEXT[] := ARRAY[
        'Сочный бургер с мясом', 'С сыром и соусом', 'Большой и сытный', 'С овощами', 'С беконом',
        'Классическая пицца', 'Острая с колбасой', 'С четырьмя видами сыра', 'С ананасами', 'С мясом',
        'С крабом', 'С лососем', 'Острая', 'С креветками', 'С угрем',
        'С курицей', 'С фетой', 'Классический', 'С овощами', 'Свежий'
    ];
    v_images TEXT[] := ARRAY[
        '/images/B1.jpg', '/images/B2.jpg', '/images/B3.jpg', '/images/B4.jpg', '/images/B5.jpg',
        '/images/B6.jpg', '/images/B7.jpg', '/images/B8.jpg', '/images/B9.jpg', '/images/B10.jpg',
        '/images/B11.jpg', '/images/B12.jpg', '/images/Pizza.png', '/images/MainPageBurger.png',
        '/images/burgerAbout.png', '/images/hamburger-g202d339d8_19201.png'
    ];
    v_i INTEGER;
    v_category TEXT;
    v_name TEXT;
    v_description TEXT;
    v_price NUMERIC;
    v_imagepath TEXT;
BEGIN
    -- Проверяем количество элементов меню
    SELECT COUNT(*) INTO v_count FROM menuitems;
    
    IF v_count < 100000 THEN
        RAISE NOTICE 'Начинаем генерацию элементов меню...';
        
        -- Генерируем 100,000 элементов
        FOR v_i IN 1..100000 LOOP
            -- Выбираем случайные значения
            v_category := v_categories[1 + floor(random() * array_length(v_categories, 1))::INTEGER];
            v_name := v_names[1 + floor(random() * array_length(v_names, 1))::INTEGER] || ' #' || v_i;
            v_description := v_descriptions[1 + floor(random() * array_length(v_descriptions, 1))::INTEGER];
            v_price := 100 + (random() * 900)::NUMERIC(10,2); -- Цена от 100 до 1000
            v_imagepath := v_images[1 + floor(random() * array_length(v_images, 1))::INTEGER]; -- Случайное изображение из имеющихся
            
            INSERT INTO menuitems (name, description, price, category, fulldescription, imagepath)
            VALUES (
                v_name,
                v_description,
                v_price,
                v_category,
                v_description || '. Подробное описание блюда номер ' || v_i || '. Вкусное и сытное блюдо для всей семьи.',
                v_imagepath
            );
            
            -- Выводим прогресс каждые 10000 записей
            IF v_i % 10000 = 0 THEN
                RAISE NOTICE 'Создано элементов меню: %', v_i;
            END IF;
        END LOOP;
        
        RAISE NOTICE 'Генерация завершена. Создано 100,000 элементов меню';
    ELSE
        RAISE NOTICE 'Элементы меню уже существуют. Текущее количество: %', v_count;
    END IF;
END $$;

-- Создание нескольких отзывов (если еще не созданы)
DO $$
DECLARE
    v_review_count BIGINT;
    v_admin_id INTEGER;
    v_menu_item_ids INTEGER[];
    v_i INTEGER;
    v_menu_item_id INTEGER;
    v_rating INTEGER;
    v_review_text TEXT;
    v_review_texts TEXT[] := ARRAY[
        'Отличное блюдо! Очень вкусно и сытно.',
        'Понравилось, но можно было бы добавить больше соуса.',
        'Вкусно, но порция небольшая.',
        'Прекрасное качество, рекомендую!',
        'Не очень понравилось, слишком острое.',
        'Великолепно! Буду заказывать еще.',
        'Нормально, ничего особенного.',
        'Очень вкусно, быстро готовят!'
    ];
BEGIN
    -- Проверяем количество отзывов
    SELECT COUNT(*) INTO v_review_count FROM reviews;
    
    -- Получаем ID администратора
    SELECT id INTO v_admin_id FROM users WHERE account_type = 'admin' LIMIT 1;
    
    IF v_admin_id IS NULL THEN
        RAISE NOTICE 'Администратор не найден, пропускаем создание отзывов';
        RETURN;
    END IF;
    
    -- Получаем несколько ID элементов меню
    SELECT ARRAY_AGG(id) INTO v_menu_item_ids 
    FROM menuitems 
    LIMIT 10;
    
    IF v_menu_item_ids IS NULL OR array_length(v_menu_item_ids, 1) = 0 THEN
        RAISE NOTICE 'Элементы меню не найдены, пропускаем создание отзывов';
        RETURN;
    END IF;
    
    IF v_review_count < 5 THEN
        RAISE NOTICE 'Создаем отзывы...';
        
        -- Создаем 5-10 отзывов
        FOR v_i IN 1..LEAST(10, array_length(v_menu_item_ids, 1)) LOOP
            v_menu_item_id := v_menu_item_ids[v_i];
            v_rating := 3 + floor(random() * 3)::INTEGER; -- Рейтинг от 3 до 5
            v_review_text := v_review_texts[1 + floor(random() * array_length(v_review_texts, 1))::INTEGER];
            
            INSERT INTO reviews (user_id, menu_item_id, rating, review_text)
            VALUES (
                v_admin_id,
                v_menu_item_id,
                v_rating,
                v_review_text
            );
        END LOOP;
        
        RAISE NOTICE 'Создано отзывов: %', LEAST(10, array_length(v_menu_item_ids, 1));
    ELSE
        RAISE NOTICE 'Отзывы уже существуют. Текущее количество: %', v_review_count;
    END IF;
END $$;

-- Обновляем статистику после заполнения
ANALYZE menuitems;
ANALYZE reviews;
ANALYZE users;

DO $$
BEGIN
    RAISE NOTICE 'Базовое заполнение данных завершено!';
END $$;