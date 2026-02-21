-- ============================================
-- ПОЛНАЯ ИНИЦИАЛИЗАЦИЯ БАЗЫ ДАННЫХ С НУЛЯ
-- ============================================
-- Этот скрипт создает всю структуру БД, функции, процедуры и настройки
-- Использование: \i sql/init_database.sql
-- ============================================

\echo '========================================'
\echo 'НАЧАЛО ИНИЦИАЛИЗАЦИИ БАЗЫ ДАННЫХ'
\echo '========================================'

-- ============================================
-- 1. СОЗДАНИЕ РАСШИРЕНИЙ
-- ============================================
\echo ''
\echo '1. Создание расширений PostgreSQL...'

CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

\echo '   ✓ Расширения созданы'

-- ============================================
-- 1.5. УДАЛЕНИЕ ВСЕХ СТРУКТУР БД
-- ============================================
\echo ''
\echo '1.5. Удаление всех существующих структур БД (таблицы, функции, процедуры, триггеры, индексы)...'
\i sql/drop_all_functions_and_procedures.sql
\echo '   ✓ Все структуры БД удалены'

-- ============================================
-- 2. СОЗДАНИЕ ТАБЛИЦ
-- ============================================
\echo ''
\echo '2. Создание таблиц...'

-- Таблица пользователей
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone_number VARCHAR(20),
    password VARCHAR(255),
    account_type VARCHAR(20) DEFAULT 'user' CHECK (account_type IN ('user', 'admin')),
    image_path TEXT,
    banned BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Таблица элементов меню
CREATE TABLE IF NOT EXISTS menuitems (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) NOT NULL CHECK (price > 0),
    imagepath TEXT,
    fulldescription TEXT,
    category VARCHAR(100),
    search_vector tsvector,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Таблица промокодов
CREATE TABLE IF NOT EXISTS promotions (
    id SERIAL PRIMARY KEY,
    promo_code VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    discount_type VARCHAR(20) CHECK (discount_type IN ('percentage', 'fixed')),
    discount_value DECIMAL(10, 2) NOT NULL CHECK (discount_value > 0),
    special_application TEXT,
    valid_from TIMESTAMP,
    valid_to TIMESTAMP,
    usage_limit INTEGER,
    min_order_amount DECIMAL(10, 2),
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Таблица заказов
CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    total_amount DECIMAL(10, 2) NOT NULL CHECK (total_amount > 0),
    payment_status VARCHAR(20) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'confirmed', 'completed', 'failed', 'refunded', 'cancelled')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Таблица платежей
CREATE TABLE IF NOT EXISTS payments (
    id SERIAL PRIMARY KEY,
    order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
    payment_method VARCHAR(50) NOT NULL CHECK (payment_method IN ('CreditCard', 'PayPal', 'Cash')),
    amount DECIMAL(10, 2) NOT NULL CHECK (amount > 0),
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed', 'refunded')),
    transaction_id VARCHAR(255),
    cardholder_name VARCHAR(255),
    card_last_four VARCHAR(4),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Таблица элементов заказа
CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
    menu_item_id INTEGER REFERENCES menuitems(id) ON DELETE SET NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price DECIMAL(10, 2) NOT NULL CHECK (unit_price > 0)
);

-- Таблица отзывов
CREATE TABLE IF NOT EXISTS reviews (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    menu_item_id INTEGER REFERENCES menuitems(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    review_text TEXT,
    search_vector tsvector,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

\echo '   ✓ Таблицы созданы'

-- ============================================
-- 3. СОЗДАНИЕ ИНДЕКСОВ
-- ============================================
\echo ''
\echo '3. Создание индексов...'

-- Индексы для полнотекстового поиска
CREATE INDEX IF NOT EXISTS idx_menuitems_search_vector ON menuitems USING GIN(search_vector);
CREATE INDEX IF NOT EXISTS idx_reviews_search_vector ON reviews USING GIN(search_vector);

-- Индексы для триграмм (поддержка опечаток)
CREATE INDEX IF NOT EXISTS idx_menuitems_name_trgm ON menuitems USING GIN(name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_menuitems_description_trgm ON menuitems USING GIN(description gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_reviews_text_trgm ON reviews USING GIN(review_text gin_trgm_ops);

-- Обычные индексы для производительности
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_order_id ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_created_at ON payments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_menu_item_id ON order_items(menu_item_id);
CREATE INDEX IF NOT EXISTS idx_reviews_menu_item_id ON reviews(menu_item_id);
CREATE INDEX IF NOT EXISTS idx_reviews_user_id ON reviews(user_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_promotions_promo_code ON promotions(promo_code);
CREATE INDEX IF NOT EXISTS idx_promotions_active ON promotions(active) WHERE active = TRUE;

\echo '   ✓ Индексы созданы'

-- ============================================
-- 4. СОЗДАНИЕ ТРИГГЕРОВ ДЛЯ ПОЛНОТЕКСТОВОГО ПОИСКА
-- ============================================
\echo ''
\echo '4. Создание триггеров для полнотекстового поиска...'

-- Функция для обновления search_vector в menuitems
CREATE OR REPLACE FUNCTION update_menuitems_search_vector()
RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector := 
        setweight(to_tsvector('russian', COALESCE(NEW.name, '')), 'A') ||
        setweight(to_tsvector('russian', COALESCE(NEW.description, '')), 'B') ||
        setweight(to_tsvector('russian', COALESCE(NEW.fulldescription, '')), 'C');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Функция для обновления search_vector в reviews
CREATE OR REPLACE FUNCTION update_reviews_search_vector()
RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector := 
        setweight(to_tsvector('russian', COALESCE(NEW.review_text, '')), 'A');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Триггеры для menuitems
DROP TRIGGER IF EXISTS menuitems_search_vector_update ON menuitems;
CREATE TRIGGER menuitems_search_vector_update
    BEFORE INSERT OR UPDATE ON menuitems
    FOR EACH ROW
    EXECUTE FUNCTION update_menuitems_search_vector();

-- Триггеры для reviews
DROP TRIGGER IF EXISTS reviews_search_vector_update ON reviews;
CREATE TRIGGER reviews_search_vector_update
    BEFORE INSERT OR UPDATE ON reviews
    FOR EACH ROW
    EXECUTE FUNCTION update_reviews_search_vector();

-- Обновляем search_vector для существующих записей
UPDATE menuitems SET search_vector = 
    setweight(to_tsvector('russian', COALESCE(name, '')), 'A') ||
    setweight(to_tsvector('russian', COALESCE(description, '')), 'B') ||
    setweight(to_tsvector('russian', COALESCE(fulldescription, '')), 'C')
WHERE search_vector IS NULL;

UPDATE reviews SET search_vector = 
    setweight(to_tsvector('russian', COALESCE(review_text, '')), 'A')
WHERE search_vector IS NULL;

\echo '   ✓ Триггеры созданы'

-- ============================================
-- 4.5. УСТАНОВКА УТИЛИТ И ИСПРАВЛЕНИЙ
-- ============================================
\echo ''
\echo '4.5. Установка утилит и исправлений...'
\i sql/utilities_and_fixes.sql
\echo '   ✓ Утилиты и исправления установлены'

-- ============================================
-- 5. УСТАНОВКА ОСНОВНЫХ ФУНКЦИЙ
-- ============================================
\echo ''
\echo '5. Установка основных функций...'
\i sql/functions.sql
\echo '   ✓ Основные функции установлены'

-- ============================================
-- 6. УСТАНОВКА ФУНКЦИЙ ПОЛНОТЕКСТОВОГО ПОИСКА
-- ============================================
\echo ''
\echo '6. Установка функций полнотекстового поиска...'
\i sql/fulltext_search_setup.sql
\echo '   ✓ Функции полнотекстового поиска установлены'

-- ============================================
-- 7. УСТАНОВКА ФУНКЦИЙ ЭКСПОРТА/ИМПОРТА
-- ============================================
\echo ''
\echo '7. Установка функций экспорта/импорта...'
\i sql/export_import_functions.sql
\echo '   ✓ Функции экспорта/импорта установлены'

-- ============================================
-- 7.5. УСТАНОВКА ФУНКЦИЙ СТАТИСТИКИ
-- ============================================
\echo ''
\echo '7.5. Установка функций статистики...'
\i sql/statistics_functions.sql
\echo '   ✓ Функции статистики установлены'

-- ============================================
-- 7.6. ДОБАВЛЕНИЕ СВЯЗИ ПРОМОКОДОВ С ЗАКАЗАМИ
-- ============================================
\echo ''
\echo '7.6. Добавление связи промокодов с заказами...'
\i sql/add_promotion_to_orders.sql
\echo '   ✓ Связь промокодов с заказами добавлена'

-- ============================================
-- 8. УСТАНОВКА ПРОЦЕДУР-ОБЕРОК (БЕЗ SELECT)
-- ============================================
\echo ''
\echo '8. Установка процедур-оберток...'
\i sql/functions_no_select.sql
\echo '   ✓ Процедуры-обертки установлены'

-- ============================================
-- 8.5. УСТАНОВКА ФУНКЦИЙ МЕНЮ
-- ============================================
\echo ''
\echo '8.5. Установка функций меню...'
\i sql/menu_functions.sql
\echo '   ✓ Функции меню установлены'

-- ============================================
-- 9. СОЗДАНИЕ РОЛЕЙ И ПРАВ ДОСТУПА
-- ============================================
\echo ''
\echo '9. Создание ролей и прав доступа...'
\i sql/user_roles_and_permissions.sql
\echo '   ✓ Роли и права доступа созданы'

-- ============================================
-- 10. СОЗДАНИЕ СЛУЖЕБНОЙ ТАБЛИЦЫ (если еще не создана)
-- ============================================
\echo ''
\echo '10. Проверка служебной таблицы...'

-- Таблица уже создается в functions_no_select.sql, но на всякий случай
CREATE TABLE IF NOT EXISTS function_results (
    session_id TEXT PRIMARY KEY,
    result_data JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    expires_at TIMESTAMP DEFAULT NOW() + INTERVAL '1 minute'
);

CREATE INDEX IF NOT EXISTS idx_function_results_expires ON function_results(expires_at);

\echo '   ✓ Служебная таблица проверена'

-- ============================================
-- 11. УСТАНОВКА ФУНКЦИЙ ОТЗЫВОВ
-- ============================================
\echo ''
\echo '11. Установка функций отзывов...'
\i sql/reviews_functions.sql
\echo '   ✓ Функции отзывов установлены'

-- ============================================
-- 12. ОПТИМИЗАЦИЯ ДЛЯ БОЛЬШИХ ОБЪЕМОВ ДАННЫХ
-- ============================================
\echo ''
\echo '12. Применение оптимизаций...'
-- Файл optimize_for_scale.sql содержит только функции, которые уже включены в fulltext_search_setup.sql
-- Поэтому пропускаем его, чтобы избежать дублирования
\echo '   ✓ Оптимизации уже применены в fulltext_search_setup.sql'

-- ============================================
-- 13. ПРОВЕРКА УСТАНОВКИ
-- ============================================
\echo ''
\echo '13. Проверка установки...'

-- Проверка количества таблиц
DO $$
DECLARE
    v_table_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_table_count
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
    
    IF v_table_count >= 8 THEN
        RAISE NOTICE '   ✓ Таблиц создано: %', v_table_count;
    ELSE
        RAISE WARNING '   ⚠ Создано таблиц: % (ожидалось минимум 8)', v_table_count;
    END IF;
END $$;

-- Проверка количества функций
DO $$
DECLARE
    v_function_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_function_count
    FROM pg_proc
    WHERE pronamespace = 'public'::regnamespace;
    
    IF v_function_count >= 20 THEN
        RAISE NOTICE '   ✓ Функций создано: %', v_function_count;
    ELSE
        RAISE WARNING '   ⚠ Создано функций: % (ожидалось минимум 20)', v_function_count;
    END IF;
END $$;

-- Проверка расширений
DO $$
DECLARE
    v_ext_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_ext_count
    FROM pg_extension
    WHERE extname IN ('pg_trgm', 'uuid-ossp');
    
    IF v_ext_count = 2 THEN
        RAISE NOTICE '   ✓ Расширения установлены: pg_trgm, uuid-ossp';
    ELSE
        RAISE WARNING '   ⚠ Установлено расширений: % (ожидалось 2)', v_ext_count;
    END IF;
END $$;

\echo '   ✓ Проверка завершена'

-- ============================================
-- ЗАВЕРШЕНИЕ
-- ============================================
\echo ''
\echo '========================================'
\echo 'ИНИЦИАЛИЗАЦИЯ БАЗЫ ДАННЫХ ЗАВЕРШЕНА'
\echo '========================================'
\echo ''
\echo '✓ Все таблицы созданы (8 таблиц)'
\echo '✓ Все функции и процедуры установлены'
\echo '✓ Все индексы и триггеры настроены'
\echo '✓ Роли и права доступа созданы'
\echo '✓ Полнотекстовый поиск настроен'
\echo '✓ Экспорт/импорт данных готов'
\echo ''
\echo 'База данных готова к использованию!'
\echo ''
\echo 'Для заполнения тестовыми данными выполните:'
\echo '  \i sql/seed_menuitems_direct.sql'
\echo ''
\echo 'Для создания первого администратора используйте API приложения'
\echo 'или функцию:'
\echo '  CALL call_create_user(''session_id'', admin_user_id, ''Admin Name'', ''+1234567890'', ''admin@example.com'', ''admin'');'
\echo ''

