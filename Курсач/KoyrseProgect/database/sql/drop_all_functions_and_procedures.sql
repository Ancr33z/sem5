-- ============================================
-- Удаление всех структур БД проекта
-- ============================================
-- Этот файл должен выполняться ПЕРВЫМ при инициализации БД
-- Используется для обеспечения идемпотентности - можно запускать многократно
-- Удаляет ВСЕ: таблицы, функции, процедуры, триггеры, индексы, последовательности
-- ============================================

DO $$
DECLARE
    r RECORD;
    func_sig RECORD;
BEGIN
    RAISE NOTICE '========================================';
    RAISE NOTICE 'НАЧАЛО УДАЛЕНИЯ ВСЕХ СТРУКТУР БД';
    RAISE NOTICE '========================================';
    
    -- ============================================
    -- 1. Удаление всех ТРИГГЕРОВ (TRIGGER)
    -- ============================================
    RAISE NOTICE '';
    RAISE NOTICE '1. Пропуск удаления триггеров (будут удалены автоматически при удалении таблиц)...';
    
    -- Триггеры будут автоматически удалены при удалении таблиц через CASCADE
    -- Не удаляем их вручную, чтобы избежать зависаний и блокировок
    
    RAISE NOTICE '   ✓ Триггеры будут удалены вместе с таблицами';
    
    -- ============================================
    -- 2. Удаление всех ПРОЦЕДУР (PROCEDURE)
    -- ============================================
    RAISE NOTICE '';
    RAISE NOTICE '2. Удаление всех процедур...';
    
    -- Удаляем процедуры по именам (все сигнатуры)
    FOR r IN 
        SELECT DISTINCT proname
        FROM pg_proc
        WHERE pronamespace = 'public'::regnamespace
        AND prokind = 'p'  -- только процедуры
        AND proname IN (
            -- Процедуры из functions_no_select.sql
            'call_authenticate_user',
            'call_change_user_password',
            'call_register_user',
            'call_get_all_users',
            'call_update_user',
            'call_create_user',
            'call_ban_user',
            'call_get_orders',
            'call_get_order_items',
            'call_create_order',
            'call_update_order_status',
            'call_update_promotion',
            'call_addmenuitemprocedure',
            'call_search_menuitems',
            'call_get_promotions',
            'call_get_promotion_by_code',
            'call_get_reviews',
            'call_get_menuitems',
            'get_function_result',
            'call_get_reviews_by_item_id',
            'call_export_all_data',
            'call_export_menuitems',
            'call_export_promotions',
            'call_import_menuitems',
            'call_import_promotions',
            'call_import_users',
            -- Процедуры из menu_functions.sql
            'call_update_menuitem',
            -- Процедуры из reviews_functions.sql
            'add_review',
            'call_get_user_reviews',
            'call_update_review',
            'call_delete_review',
            -- Процедуры из statistics_functions.sql
            'call_get_general_statistics',
            'call_get_sales_statistics',
            'call_get_popular_items',
            'call_get_users_statistics',
            'call_get_reviews_statistics',
            'call_get_promotions_statistics',
            -- Процедуры из add_promotion_to_orders.sql
            'call_create_order'
        )
    LOOP
        BEGIN
            -- Удаляем все варианты процедуры с разными сигнатурами
            FOR func_sig IN 
                SELECT oid::regprocedure as proc_signature
                FROM pg_proc
                WHERE pronamespace = 'public'::regnamespace
                AND prokind = 'p'
                AND proname = r.proname
            LOOP
                BEGIN
                    EXECUTE 'DROP PROCEDURE IF EXISTS ' || func_sig.proc_signature || ' CASCADE';
                    -- Не логируем каждую процедуру, чтобы не засорять вывод
                EXCEPTION WHEN OTHERS THEN
                    -- Игнорируем ошибки - процедура может не существовать или уже удалена
                    NULL;
                END;
            END LOOP;
        EXCEPTION WHEN OTHERS THEN
            -- Игнорируем ошибки на уровне имени процедуры
            NULL;
        END;
    END LOOP;
    
    RAISE NOTICE '   ✓ Процедуры удалены';
    
    -- ============================================
    -- 3. Удаление всех ФУНКЦИЙ (FUNCTION)
    -- ============================================
    RAISE NOTICE '';
    RAISE NOTICE '3. Удаление всех функций...';
    
    -- Удаляем функции по именам (все сигнатуры)
    -- ВАЖНО: Удаляются только функции из явного списка ниже
    -- Системные функции расширений (pg_trgm, unaccent и т.д.) НЕ удаляются
    FOR r IN 
        SELECT DISTINCT proname
        FROM pg_proc
        WHERE pronamespace = 'public'::regnamespace
        AND prokind = 'f'  -- только функции
        AND proname IN (
            -- Функции из functions.sql
            'cleanup_function_results',
            'is_admin',
            'can_edit_user',
            'can_manage_orders',
            'can_manage_menu',
            'can_manage_promotions',
            'can_manage_users',
            'validate_email',
            'validate_phone',
            'validate_full_name',
            'validate_password',
            'validate_price',
            'validate_text',
            'authenticate_user',
            'change_user_password',
            'get_all_users',
            'update_user',
            'create_user',
            'ban_user',
            'get_orders',
            'get_order_items',
            'create_order',
            'update_order_status',
            'update_promotion',
            'register_user',
            'addmenuitemprocedure',
            'get_menuitems',
            'get_promotions',
            'get_promotion_by_code',
            'get_reviews_by_item_id',
            -- Функции из fulltext_search_setup.sql
            -- Исключаем menuitems_tsvector_update и reviews_tsvector_update - удалим после таблиц
            'highlight_similar_words_trgm',
            'search_menuitems',
            'get_reviews',
            -- Функции из export_import_functions.sql
            'export_menuitems',
            'export_users',
            'export_promotions',
            'export_orders',
            'export_reviews',
            'export_all_data',
            'import_menuitems',
            'import_promotions',
            'import_users',
            -- Функции из menu_functions.sql
            'update_menuitem',
            -- Функции из reviews_functions.sql
            'get_user_reviews',
            'update_review',
            'delete_review',
            -- Функции из statistics_functions.sql
            'get_general_statistics',
            'get_sales_statistics',
            'get_popular_items',
            'get_users_statistics',
            'get_reviews_statistics',
            'get_promotions_statistics',
            -- Функции из add_promotion_to_orders.sql (если есть дубликаты, они будут удалены)
            'create_order',
            'get_orders'
        )
    LOOP
        BEGIN
            -- Удаляем все варианты функции с разными сигнатурами
            FOR func_sig IN 
                SELECT oid::regprocedure as func_signature
                FROM pg_proc
                WHERE pronamespace = 'public'::regnamespace
                AND prokind = 'f'
                AND proname = r.proname
            LOOP
                BEGIN
                    -- Используем CASCADE для автоматического удаления зависимостей (триггеров и т.д.)
                    EXECUTE 'DROP FUNCTION IF EXISTS ' || func_sig.func_signature || ' CASCADE';
                    -- Не логируем каждую функцию, чтобы не засорять вывод
                EXCEPTION WHEN OTHERS THEN
                    -- Игнорируем ошибки - функция может не существовать или уже удалена
                    NULL;
                END;
            END LOOP;
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Ошибка при удалении функции %: %', r.proname, SQLERRM;
        END;
    END LOOP;
    
    -- ============================================
    -- Удаление всех функций и процедур по паттерну (на случай, если что-то пропущено)
    -- ============================================
    RAISE NOTICE 'Удаление оставшихся функций и процедур по паттерну...';
    
    -- Удаляем все процедуры, начинающиеся с 'call_' (на случай, если что-то пропущено)
    FOR r IN 
        SELECT DISTINCT proname
        FROM pg_proc
        WHERE pronamespace = 'public'::regnamespace
        AND prokind = 'p'
        AND proname LIKE 'call_%'
    LOOP
        BEGIN
            -- Удаляем все варианты процедуры с разными сигнатурами
            FOR func_sig IN 
                SELECT oid::regprocedure as proc_signature
                FROM pg_proc
                WHERE pronamespace = 'public'::regnamespace
                AND prokind = 'p'
                AND proname = r.proname
            LOOP
                BEGIN
                    EXECUTE 'DROP PROCEDURE IF EXISTS ' || func_sig.proc_signature || ' CASCADE';
                    RAISE NOTICE 'Удалена процедура (по паттерну): %', func_sig.proc_signature;
                EXCEPTION WHEN OTHERS THEN
                    RAISE NOTICE 'Ошибка при удалении процедуры %: %', func_sig.proc_signature, SQLERRM;
                END;
            END LOOP;
        EXCEPTION WHEN OTHERS THEN
            -- Игнорируем ошибки на уровне имени процедуры
            NULL;
        END;
    END LOOP;
    
    RAISE NOTICE '   ✓ Дополнительная очистка завершена';
    
    -- ============================================
    -- 4. Удаление всех ТАБЛИЦ (TABLE)
    -- ============================================
    RAISE NOTICE '';
    RAISE NOTICE '4. Удаление всех таблиц...';
    
    -- Завершаем блокирующие сессии для таблиц в схеме public
    -- Это предотвратит зависания при удалении таблиц
    BEGIN
        FOR r IN 
            SELECT DISTINCT pid
            FROM pg_locks l
            JOIN pg_class c ON l.relation = c.oid
            JOIN pg_namespace n ON c.relnamespace = n.oid
            WHERE n.nspname = 'public'
            AND c.relkind = 'r'  -- только таблицы
            AND l.pid != pg_backend_pid()  -- не текущая сессия
        LOOP
            BEGIN
                PERFORM pg_terminate_backend(r.pid);
            EXCEPTION WHEN OTHERS THEN
                NULL;  -- Игнорируем ошибки при завершении сессий
            END;
        END LOOP;
    EXCEPTION WHEN OTHERS THEN
        NULL;  -- Игнорируем ошибки при проверке блокировок
    END;
    
    -- Устанавливаем таймаут для операций блокировки (3 секунды)
    PERFORM set_config('lock_timeout', '3000', false);
    
    -- Удаляем все таблицы с CASCADE (автоматически удалит зависимости, индексы, триггеры)
    -- CASCADE удалит все внешние ключи, индексы, триггеры и зависимости
    FOR r IN 
        SELECT tablename
        FROM pg_tables
        WHERE schemaname = 'public'
        AND tablename NOT LIKE 'pg_%'  -- Исключаем системные таблицы
        ORDER BY tablename  -- Упорядочиваем для предсказуемости
    LOOP
        BEGIN
            -- Пытаемся удалить таблицу с таймаутом
            EXECUTE 'SET LOCAL lock_timeout = ''3s''';
            EXECUTE 'DROP TABLE IF EXISTS ' || quote_ident(r.tablename) || ' CASCADE';
            RAISE NOTICE '   Удалена таблица: %', r.tablename;
        EXCEPTION WHEN OTHERS THEN
            -- Если не удалось удалить из-за блокировки, пропускаем с предупреждением
            RAISE NOTICE '   Ошибка при удалении таблицы %: %', r.tablename, SQLERRM;
        END;
    END LOOP;
    
    RAISE NOTICE '   ✓ Таблицы удалены';
    
    -- ============================================
    -- 5. Удаление всех ИНДЕКСОВ (INDEX) - на случай, если что-то осталось
    -- ============================================
    RAISE NOTICE '';
    RAISE NOTICE '5. Удаление оставшихся индексов...';
    
    -- Удаляем все оставшиеся индексы из схемы public
    FOR r IN 
        SELECT indexname
        FROM pg_indexes
        WHERE schemaname = 'public'
        AND indexname NOT LIKE 'pg_%'  -- Исключаем системные индексы
    LOOP
        BEGIN
            EXECUTE 'DROP INDEX IF EXISTS ' || quote_ident(r.indexname) || ' CASCADE';
        EXCEPTION WHEN OTHERS THEN
            -- Игнорируем ошибки
            NULL;
        END;
    END LOOP;
    
    RAISE NOTICE '   ✓ Индексы удалены';
    
    -- ============================================
    -- 6. Удаление всех ПОСЛЕДОВАТЕЛЬНОСТЕЙ (SEQUENCE)
    -- ============================================
    RAISE NOTICE '';
    RAISE NOTICE '6. Удаление всех последовательностей...';
    
    -- Последовательности обычно удаляются вместе с таблицами через CASCADE,
    -- но на всякий случай удаляем явно
    FOR r IN 
        SELECT sequence_name
        FROM information_schema.sequences
        WHERE sequence_schema = 'public'
    LOOP
        BEGIN
            EXECUTE 'DROP SEQUENCE IF EXISTS ' || quote_ident(r.sequence_name) || ' CASCADE';
        EXCEPTION WHEN OTHERS THEN
            -- Игнорируем ошибки
            NULL;
        END;
    END LOOP;
    
    RAISE NOTICE '   ✓ Последовательности удалены';
    
    -- ============================================
    -- 7. Удаление всех ТИПОВ ДАННЫХ (TYPE)
    -- ============================================
    RAISE NOTICE '';
    RAISE NOTICE '7. Удаление всех пользовательских типов...';
    
    FOR r IN 
        SELECT typname
        FROM pg_type
        WHERE typnamespace = 'public'::regnamespace
        AND typtype = 'c'  -- только составные типы
        AND typname NOT LIKE 'pg_%'  -- Исключаем системные типы
    LOOP
        BEGIN
            EXECUTE 'DROP TYPE IF EXISTS ' || quote_ident(r.typname) || ' CASCADE';
        EXCEPTION WHEN OTHERS THEN
            -- Игнорируем ошибки
            NULL;
        END;
    END LOOP;
    
    RAISE NOTICE '   ✓ Типы данных удалены';
    
    -- ============================================
    -- 8. Удаление функций триггеров (после удаления таблиц)
    -- ============================================
    RAISE NOTICE '';
    RAISE NOTICE '8. Удаление функций триггеров (после удаления таблиц)...';
    
    -- Удаляем функции, которые использовались в триггерах
    -- Теперь они безопасны для удаления, так как таблицы и триггеры уже удалены
    FOR r IN 
        SELECT DISTINCT proname
        FROM pg_proc
        WHERE pronamespace = 'public'::regnamespace
        AND prokind = 'f'
        AND proname IN ('menuitems_tsvector_update', 'reviews_tsvector_update')
    LOOP
        BEGIN
            FOR func_sig IN 
                SELECT oid::regprocedure as func_signature
                FROM pg_proc
                WHERE pronamespace = 'public'::regnamespace
                AND prokind = 'f'
                AND proname = r.proname
            LOOP
                BEGIN
                    EXECUTE 'DROP FUNCTION IF EXISTS ' || func_sig.func_signature || ' CASCADE';
                EXCEPTION WHEN OTHERS THEN
                    NULL;
                END;
            END LOOP;
        EXCEPTION WHEN OTHERS THEN
            NULL;
        END;
    END LOOP;
    
    RAISE NOTICE '   ✓ Функции триггеров удалены';
    
    RAISE NOTICE '';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'УДАЛЕНИЕ ВСЕХ СТРУКТУР БД ЗАВЕРШЕНО';
    RAISE NOTICE '========================================';
END $$;