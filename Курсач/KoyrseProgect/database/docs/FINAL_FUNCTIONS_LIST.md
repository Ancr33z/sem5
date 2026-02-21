# Финальный список всех наших функций в БД

## 📊 Подсчет:

### Основные функции (functions.sql): **24**
1. cleanup_function_results
2. validate_email
3. validate_phone
4. validate_full_name
5. validate_password
6. validate_price
7. validate_text
8. authenticate_user
9. change_user_password
10. get_all_users
11. update_user
12. create_user
13. ban_user
14. get_orders
15. get_order_items
16. create_order
17. update_order_status
18. update_promotion
19. register_user
20. addmenuitemprocedure
21. add_review (PROCEDURE)
22. get_menuitems
23. get_promotions
24. get_promotion_by_code
25. get_reviews_by_item_id

### Функции полнотекстового поиска (fulltext_search_setup.sql): **5**
26. menuitems_tsvector_update
27. reviews_tsvector_update
28. highlight_similar_words_trgm
29. search_menuitems
30. get_reviews

### Процедуры-обертки (functions_no_select.sql): **20**
31. call_authenticate_user
32. call_change_user_password
33. call_register_user
34. call_get_all_users
35. call_update_user
36. call_create_user
37. call_ban_user
38. call_get_orders
39. call_get_order_items
40. call_create_order
41. call_update_order_status
42. call_update_promotion
43. call_addmenuitemprocedure
44. call_search_menuitems
45. call_get_promotions
46. call_get_promotion_by_code
47. call_get_reviews
48. call_get_menuitems
49. get_function_result
50. call_get_reviews_by_item_id

## ✅ ИТОГО НАШИХ ФУНКЦИЙ: **50**

## ❌ УДАЛЕНЫ (неиспользуемые):
- get_orders_by_user - дубликат get_orders
- is_user_exists - не используется

## 🔧 ИСПРАВЛЕНО:
- Убран дубликат cleanup_function_results из functions_no_select.sql

## 📝 Системные функции PostgreSQL (~37-40):
Эти функции создаются расширениями и НЕ должны удаляться:
- gin_* (GIN индексы)
- gtrgm_* (триграммы)
- similarity* (сходство)
- word_similarity* (сходство слов)
- strict_word_similarity* (строгое сходство)
- unaccent* (удаление диакритики)
- set_limit, show_limit, show_trgm

## 🎯 ИТОГО В БД: ~87-90 функций
- Наши: 50
- Системные: ~37-40

Если в БД 62 функции, значит:
- Либо не все установлены
- Либо некоторые системные функции отсутствуют
- Либо подсчет идет по другому критерию

