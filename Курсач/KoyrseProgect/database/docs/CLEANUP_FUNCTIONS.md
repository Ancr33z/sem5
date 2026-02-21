# Очистка неиспользуемых функций

## Анализ функций в БД

### ✅ Используемые функции (НЕ УДАЛЯТЬ):

1. **Аутентификация и пользователи:**
   - `authenticate_user` - используется в `/api/auth/login`
   - `change_user_password` - используется в `/api/users/:id/password`
   - `get_all_users` - используется в `/api/users`
   - `update_user` - используется в `/api/users/:id`
   - `create_user` - используется в `/api/users`
   - `ban_user` - используется в `/api/users/:id/ban`
   - `register_user` - используется в `/api/auth/register`

2. **Заказы:**
   - `get_orders` - используется в `/api/orders` (универсальная, поддерживает фильтрацию по user_id)
   - `get_order_items` - используется в `/api/orders/:id/items`
   - `create_order` - используется в `/api/orders`
   - `update_order_status` - используется в `/api/orders/:id/status`

3. **Меню:**
   - `get_menuitems` - используется в `/api/menu-items` (для select)
   - `addmenuitemprocedure` - используется в `/api/menu` (POST)
   - `search_menuitems` - используется в `/api/menu` (GET с поиском) - в fulltext_search_setup.sql

4. **Промокоды:**
   - `get_promotions` - используется в `/api/promotions`
   - `get_promotion_by_code` - используется в `/api/promotions/:code`
   - `update_promotion` - используется в `/api/promotions/:id`

5. **Отзывы:**
   - `get_reviews` - используется в `/api/reviews` - в fulltext_search_setup.sql
   - `get_reviews_by_item_id` - используется в `/api/reviews/item/:menuItemId`
   - `add_review` - используется в `/api/reviews` (POST)

6. **Валидация:**
   - `validate_email`, `validate_phone`, `validate_full_name`, `validate_password`, `validate_price`, `validate_text` - используются внутри других функций

7. **Служебные:**
   - `cleanup_function_results` - используется для очистки временных результатов

### ⚠️ Системные функции PostgreSQL:

Эти функции создаются автоматически расширениями PostgreSQL и нужны для работы полнотекстового поиска:
- `gin_*` функции (gin_trgm_*, gin_extract_*, gin_trgm_consistent и т.д.)
- `gtrgm_*` функции (gtrgm_compress, gtrgm_decompress, gtrgm_consistent и т.д.)
- `similarity_*` функции (similarity, word_similarity, strict_word_similarity и т.д.)
- `unaccent_*` функции (unaccent, unaccent_init, unaccent_lexize)
- `set_limit`, `show_limit`, `show_trgm` - функции для настройки pg_trgm

### 📝 Добавленные функции:

1. **`get_menuitems()`** - добавлена в `functions.sql`
   - Используется в `call_get_menuitems` для получения списка элементов меню для select

2. **`get_promotions()`** - добавлена в `functions.sql`
   - Используется в `call_get_promotions` для получения всех промокодов

3. **`get_promotion_by_code(p_code TEXT)`** - добавлена в `functions.sql`
   - Используется в `call_get_promotion_by_code` для получения промокода по коду

## Инструкция по очистке

1. **Выполните `database/missing_functions.sql`** - создаст недостающие функции
2. **Выполните `database/remove_unused_functions.sql`** - удалит неиспользуемые функции
3. **Или выполните обновленный `database/functions.sql`** - он уже содержит все нужные функции и DROP для неиспользуемых

## Итоговый список функций после очистки:

### Наши функции (50):

**Основные функции (functions.sql): 25**
- 6 функций валидации (validate_*)
- 7 функций для работы с пользователями (authenticate_user, change_user_password, get_all_users, update_user, create_user, ban_user, register_user)
- 4 функции для работы с заказами (get_orders, get_order_items, create_order, update_order_status)
- 3 функции для работы с промокодами (get_promotions, get_promotion_by_code, update_promotion)
- 3 функции для работы с меню (get_menuitems, addmenuitemprocedure, search_menuitems*)
- 2 функции для работы с отзывами (get_reviews_by_item_id, add_review)
- 1 служебная функция (cleanup_function_results)

**Функции полнотекстового поиска (fulltext_search_setup.sql): 5**
- menuitems_tsvector_update (триггерная)
- reviews_tsvector_update (триггерная)
- highlight_similar_words_trgm
- search_menuitems
- get_reviews

**Процедуры-обертки (functions_no_select.sql): 20**
- call_authenticate_user
- call_change_user_password
- call_register_user
- call_get_all_users
- call_update_user
- call_create_user
- call_ban_user
- call_get_orders
- call_get_order_items
- call_create_order
- call_update_order_status
- call_update_promotion
- call_addmenuitemprocedure
- call_search_menuitems
- call_get_promotions
- call_get_promotion_by_code
- call_get_reviews
- call_get_menuitems
- get_function_result
- call_get_reviews_by_item_id

**Системные функции PostgreSQL: ~37-40** (не трогаем)
- gin_* функции (~8-10)
- gtrgm_* функции (~12)
- similarity* функции (~3)
- word_similarity* функции (~5)
- strict_word_similarity* функции (~5)
- unaccent* функции (~4)
- set_limit, show_limit, show_trgm

**ИТОГО В БД: ~87-90 функций**
- Наши: 50
- Системные: ~37-40

Если в БД 62 функции, возможно не все установлены или подсчет идет по другому критерию.

