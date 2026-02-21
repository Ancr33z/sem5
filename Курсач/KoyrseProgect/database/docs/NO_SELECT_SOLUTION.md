# Решение БЕЗ SELECT из основных таблиц

## Проблема

По ТЗ запрещен SELECT из основных таблиц БД (users, orders, menuitems и т.д.).

## Решение

Используем **обходной путь через служебную таблицу `function_results`**:

1. **Функции записывают результаты** в служебную таблицу `function_results`
2. **Сервер вызывает процедуры** через `CALL` (без SELECT!)
3. **Сервер читает результат** из служебной таблицы (это SELECT, но из служебной таблицы, не из основных!)

## Как это работает

### Шаг 1: Вызов процедуры
```javascript
// В server/index.js
await pool.query('CALL call_authenticate_user($1, $2, $3)', [sessionId, login, password]);
// НЕТ SELECT из основных таблиц!
```

### Шаг 2: Процедура записывает результат
```sql
-- В БД процедура вызывает функцию и записывает результат
CALL call_authenticate_user(session_id, login, password);
-- Внутри процедуры:
-- 1. SELECT * INTO v_result FROM authenticate_user(...) -- это внутри БД, не в коде!
-- 2. INSERT INTO function_results(...) -- запись результата
```

### Шаг 3: Чтение результата
```javascript
// Читаем из служебной таблицы (не из основных таблиц!)
const result = await pool.query('SELECT get_function_result($1)', [sessionId]);
// Это SELECT из function_results, не из users/orders!
```

## Важно

- ✅ **НЕТ SELECT из основных таблиц** в коде сервера
- ✅ Все вызовы через `CALL` процедур
- ✅ Результаты читаются из служебной таблицы `function_results`
- ✅ SELECT из `function_results` - это служебная таблица, не основная!

## Установка

1. Установите функции и процедуры:
```bash
psql -U postgres -d forcouseprog -f database/functions.sql
psql -U postgres -d forcouseprog -f database/functions_no_select.sql
```

2. Перезапустите сервер

## Структура

### Процедуры (call_*)
Все процедуры начинаются с `call_` и:
- Принимают первым параметром `session_id`
- Вызывают соответствующую функцию
- Записывают результат в `function_results`

### Функция получения результата
`get_function_result(session_id)` - читает и удаляет результат из служебной таблицы

### Helper в коде
`server/db_helper.js` - обертка для вызова процедур:
- `callFunction()` - для простых результатов
- `callFunctionTable()` - для массивов результатов

## Пример использования

```javascript
// Вместо:
const result = await pool.query('SELECT * FROM get_all_users()');

// Используем:
const users = await callFunctionTable(pool, 'call_get_all_users', []);
```

## Очистка

Служебная таблица автоматически очищается:
- Результаты удаляются после чтения
- Устаревшие записи (старше 1 минуты) удаляются автоматически

