# Точный подсчет всех функций в БД

## Наши функции (из functions.sql):

1. `cleanup_function_results()` - служебная
2. `validate_email(p_email TEXT)` - валидация
3. `validate_phone(p_phone TEXT)` - валидация
4. `validate_full_name(p_name TEXT)` - валидация
5. `validate_password(p_password TEXT)` - валидация
6. `validate_price(p_price DECIMAL)` - валидация
7. `validate_text(p_text TEXT, p_min_length INTEGER)` - валидация
8. `authenticate_user(...)` - аутентификация
9. `change_user_password(...)` - смена пароля
10. `get_all_users()` - получение пользователей
11. `update_user(...)` - обновление пользователя
12. `create_user(...)` - создание пользователя
13. `ban_user(...)` - бан пользователя
14. `get_orders(p_user_id INTEGER)` - получение заказов
15. `get_order_items(p_order_id INTEGER)` - получение элементов заказа
16. `create_order(...)` - создание заказа
17. `update_order_status(...)` - обновление статуса заказа
18. `update_promotion(...)` - обновление промокода
19. `register_user(...)` - регистрация пользователя
20. `addmenuitemprocedure(...)` - добавление элемента меню
21. `add_review(...)` - процедура добавления отзыва
22. `get_menuitems()` - получение элементов меню
23. `get_promotions()` - получение промокодов
24. `get_promotion_by_code(p_code TEXT)` - получение промокода по коду
25. `get_reviews_by_item_id(p_menu_item_id INTEGER)` - получение отзывов по элементу меню

**Итого из functions.sql: 25 функций/процедур**

## Наши функции (из fulltext_search_setup.sql):

26. `menuitems_tsvector_update()` - триггерная функция для меню
27. `reviews_tsvector_update()` - триггерная функция для отзывов
28. `highlight_similar_words_trgm(...)` - подсветка похожих слов
29. `search_menuitems(p_search_text TEXT)` - поиск элементов меню
30. `get_reviews(p_search_text TEXT)` - получение отзывов с поиском

**Итого из fulltext_search_setup.sql: 5 функций**

## Наши процедуры (из functions_no_select.sql - обертки call_*):

31. `cleanup_function_results()` - дубликат из functions.sql
32. `call_authenticate_user(...)` - обертка
33. `call_change_user_password(...)` - обертка
34. `call_register_user(...)` - обертка
35. `call_get_all_users(...)` - обертка
36. `call_update_user(...)` - обертка
37. `call_create_user(...)` - обертка
38. `call_ban_user(...)` - обертка
39. `call_get_orders(...)` - обертка
40. `call_get_order_items(...)` - обертка
41. `call_create_order(...)` - обертка
42. `call_update_order_status(...)` - обертка
43. `call_update_promotion(...)` - обертка
44. `call_addmenuitemprocedure(...)` - обертка
45. `call_search_menuitems(...)` - обертка
46. `call_get_promotions(...)` - обертка
47. `call_get_promotion_by_code(...)` - обертка
48. `call_get_reviews(...)` - обертка
49. `call_get_menuitems(...)` - обертка
50. `get_function_result(...)` - получение результата из таблицы
51. `call_get_reviews_by_item_id(...)` - обертка

**Итого из functions_no_select.sql: 21 процедура (включая 1 дубликат cleanup_function_results)**

## Системные функции PostgreSQL (НЕ УДАЛЯТЬ):

- `gin_*` функции (~8-10 функций) - для GIN индексов
- `gtrgm_*` функции (~12 функций) - для триграмм
- `similarity*` функции (~3 функции) - для сходства текста
- `word_similarity*` функции (~5 функций) - для сходства слов
- `strict_word_similarity*` функции (~5 функций) - для строгого сходства слов
- `unaccent*` функции (~4 функции) - для удаления диакритики
- `set_limit`, `show_limit`, `show_trgm` - настройки pg_trgm

**Итого системных: ~37-40 функций**

## ИТОГО В БД:

- **Наши функции/процедуры: ~50** (25 + 5 + 21 - 1 дубликат = 50)
- **Системные функции: ~37-40**
- **ВСЕГО: ~87-90 функций**

Но пользователь говорит, что их 62. Возможно:
1. Не все функции установлены
2. Некоторые функции были удалены
3. Подсчет идет только по определенным критериям

## Проблема: Дубликаты и неиспользуемые функции

### Дубликаты:
- `cleanup_function_results()` определена и в `functions.sql` и в `functions_no_select.sql`

### Неиспользуемые (уже добавлены в DROP):
- `get_orders_by_user(INTEGER)` - дубликат `get_orders`
- `is_user_exists(TEXT, TEXT)` - не используется

### Возможные проблемы:
1. В `functions_no_select.sql` есть `cleanup_function_results()` - это дубликат
2. Процедуры `call_*` - это обертки, они нужны, но их много
3. Может быть старые версии функций, которые не были удалены

