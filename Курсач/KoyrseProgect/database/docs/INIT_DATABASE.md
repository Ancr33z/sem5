# Полная инициализация базы данных с нуля

## Описание

Скрипт `init_database.sql` предназначен для полной инициализации базы данных PostgreSQL с нуля. Он автоматически создает всю необходимую структуру, функции, процедуры и настройки.

## Использование

### Вариант 1: Из psql (рекомендуется)

```bash
# Подключитесь к PostgreSQL
psql -U postgres -d your_database_name

# Выполните скрипт
\i database/sql/init_database.sql
```

### Вариант 2: Из командной строки

```bash
psql -U postgres -d your_database_name -f database/sql/init_database.sql
```

### Вариант 3: В Docker контейнере

```bash
# Если база данных в Docker контейнере
docker exec -i your_postgres_container psql -U postgres -d your_database_name < database/sql/init_database.sql
```

## Что делает скрипт

Скрипт выполняет следующие шаги в правильном порядке:

1. **Создание расширений PostgreSQL**
   - `pg_trgm` - для поддержки опечаток в поиске
   - `uuid-ossp` - для генерации UUID

2. **Создание таблиц**
   - `users` - пользователи системы
   - `menuitems` - элементы меню
   - `promotions` - промокоды
   - `orders` - заказы
   - `order_items` - элементы заказов
   - `reviews` - отзывы
   - `function_results` - служебная таблица для процедур

3. **Создание индексов**
   - GIN индексы для полнотекстового поиска
   - Триграммные индексы для поддержки опечаток
   - Обычные индексы для производительности

4. **Создание триггеров**
   - Автоматическое обновление `search_vector` для полнотекстового поиска

5. **Установка функций**
   - Основные функции БД (`functions.sql`)
   - Функции полнотекстового поиска (`fulltext_search_setup.sql`)
   - Функции экспорта/импорта (`export_import_functions.sql`)

6. **Установка процедур-оберток**
   - Процедуры для вызова функций без SELECT (`functions_no_select.sql`)

7. **Создание ролей и прав доступа**
   - Роли PostgreSQL (`create_roles.sql`)
   - Функции проверки прав (`check_user_permission.sql`)

8. **Применение оптимизаций**
   - Оптимизации для больших объемов данных

## После инициализации

После успешной инициализации вы можете:

1. **Заполнить тестовыми данными (опционально):**
   ```sql
   \i sql/seed_menuitems_direct.sql
   ```

2. **Создать первого администратора:**
   ```sql
   -- Используйте функцию create_user через процедуру call_create_user
   -- или создайте пользователя напрямую через API приложения
   ```

## Требования

- PostgreSQL 12 или выше
- Права суперпользователя для создания расширений
- База данных должна быть создана заранее

## Устранение неполадок

### Ошибка: "extension pg_trgm does not exist"
Убедитесь, что у вас установлен пакет `postgresql-contrib`:
```bash
# Ubuntu/Debian
sudo apt-get install postgresql-contrib

# CentOS/RHEL
sudo yum install postgresql-contrib
```

### Ошибка: "permission denied"
Убедитесь, что вы подключены как пользователь с правами суперпользователя (обычно `postgres`).

### Ошибка: "relation already exists"
Если таблицы уже существуют, скрипт использует `CREATE TABLE IF NOT EXISTS`, поэтому это не должно быть проблемой. Если проблема сохраняется, удалите существующие таблицы перед запуском скрипта.

## Проверка успешной инициализации

После выполнения скрипта проверьте:

```sql
-- Проверка таблиц
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' 
ORDER BY table_name;

-- Проверка функций
SELECT count(*) FROM pg_proc WHERE pronamespace = 'public'::regnamespace;

-- Проверка расширений
SELECT * FROM pg_extension;
```

## Откат изменений

Если нужно удалить все созданные объекты:

```sql
-- ВНИМАНИЕ: Это удалит все данные!
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO postgres;
GRANT ALL ON SCHEMA public TO public;
```

Затем запустите `init_database.sql` снова.

