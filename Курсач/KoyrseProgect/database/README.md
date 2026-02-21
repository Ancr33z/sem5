# Database Scripts Organization

## Структура папок

- **`sql/`** - все SQL скрипты для работы с базой данных
- **`docs/`** - вся документация в формате Markdown (.md файлы)

## Быстрый старт

### Порядок установки

1. **Основные функции:**
   ```sql
   \i sql/functions.sql
   ```

2. **Полнотекстовый поиск:**
   ```sql
   \i sql/fulltext_search_setup.sql
   ```

3. **Процедуры-обертки:**
   ```sql
   \i sql/functions_no_select.sql
   ```

4. **Роли:**
   ```sql
   \i sql/create_roles.sql
   \i sql/check_user_permission.sql
   ```

5. **Обновления (если нужно):**
   ```sql
   \i sql/update_search_menuitems_pagination.sql
   ```

6. **Тестовые данные (опционально):**
   ```sql
   \i sql/seed_menuitems_direct.sql
   ```

## Подробная документация

- **`sql/README.md`** - описание всех SQL скриптов
- **`docs/README.md`** - описание всей документации
- **`docs/INSTALL.md`** - подробная инструкция по установке

## Основные файлы

### SQL скрипты (sql/)
- `functions.sql` - основные функции БД
- `functions_no_select.sql` - процедуры-обертки
- `fulltext_search_setup.sql` - полнотекстовый поиск
- `create_roles.sql` - роли PostgreSQL

### Документация (docs/)
- `ROLES_SETUP.md` - настройка ролей
- `PAGINATION_SETUP.md` - настройка пагинации
- `FULLTEXT_SEARCH_README.md` - полнотекстовый поиск
- И другие...
