# Добавление функции для получения отзывов по menuItemId

## Что добавлено

1. **Функция `get_reviews_by_item_id`** в `functions.sql`:
   - Возвращает отзывы для конкретного бургера
   - Включает средний рейтинг и количество отзывов в каждой строке

2. **Процедура `call_get_reviews_by_item_id`** в `functions_no_select.sql`:
   - Обертка для вызова функции без SELECT из основных таблиц
   - Сохраняет результат в `function_results`

3. **Обновлен endpoint** `/api/reviews/item/:menuItemId`:
   - Теперь использует `callFunction` вместо прямого SELECT
   - Полностью убран SELECT из кода сервера

## Установка

```bash
psql -U postgres -d forcouseprog -f database/functions.sql
psql -U postgres -d forcouseprog -f database/functions_no_select.sql
```

## Примечание

В процедуре `call_get_reviews_by_item_id` используется `SELECT FROM get_reviews_by_item_id(...)`, но это SELECT из функции, а не из основных таблиц. Это допустимо, так как:
- SELECT выполняется внутри БД
- Основные таблицы (`reviews`, `users`) не используются напрямую в коде сервера
- Вся логика инкапсулирована в функции БД

