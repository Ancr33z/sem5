# Установка системы ролей

## Порядок установки

1. **Создание ролей PostgreSQL:**
```sql
\i database/create_roles.sql
```

2. **Установка функций проверки прав:**
```sql
\i database/check_user_permission.sql
```
Или они уже включены в `functions.sql` (в начале файла).

3. **Обновление основных функций:**
```sql
\i database/functions.sql
```

4. **Обновление процедур-оберток:**
```sql
\i database/functions_no_select.sql
```

## Важно!

После установки ролей нужно обновить вызовы функций в `server/index.js` и `functions_no_select.sql`, чтобы передавать `user_id` для проверки прав.

## Изменения в функциях

Следующие функции теперь требуют `user_id` для проверки прав:

1. `update_user(p_current_user_id, p_user_id, ...)` - добавлен `p_current_user_id`
2. `create_user(p_current_user_id, ...)` - добавлен `p_current_user_id`
3. `ban_user(p_current_user_id, p_user_id, ...)` - добавлен `p_current_user_id`
4. `addmenuitemprocedure(p_user_id, ...)` - добавлен `p_user_id`
5. `update_promotion(p_user_id, ...)` - добавлен `p_user_id`

## Следующие шаги

1. Обновить `functions_no_select.sql` - добавить `user_id` в вызовы функций
2. Обновить `server/index.js` - передавать `currentUser.id` в вызовы функций
3. Протестировать права доступа

