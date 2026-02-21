# Установка функций БЕЗ SELECT

## Важно!

Это решение **полностью убирает SELECT из основных таблиц** в коде сервера.

## Установка

1. Сначала установите основные функции:
```bash
psql -U postgres -d forcouseprog -f database/functions.sql
```

2. Затем установите процедуры-обертки:
```bash
psql -U postgres -d forcouseprog -f database/functions_no_select.sql
```

## Как это работает

### В коде сервера:
```javascript
// ❌ БЫЛО (запрещено по ТЗ):
const result = await pool.query('SELECT * FROM users WHERE id = $1', [id]);

// ✅ СТАЛО:
const result = await callFunction(pool, 'call_get_user', [id]);
```

### В БД:
1. Процедура `call_*` вызывает функцию
2. Функция выполняет SELECT внутри БД (это нормально - SELECT только внутри БД!)
3. Процедура записывает результат в `function_results`
4. Сервер читает из `function_results` (это служебная таблица, не основная!)

## Структура вызовов

### Простые результаты (success/error):
```javascript
const result = await callFunction(pool, 'call_authenticate_user', [login, password]);
// result.success, result.error_message, result.id и т.д.
```

### Множественные записи:
```javascript
const users = await callFunctionTable(pool, 'call_get_all_users', []);
// users - массив объектов
```

## Служебная таблица

`function_results` - временная таблица для хранения результатов:
- `session_id` - уникальный ID сессии
- `result_data` - JSONB с результатом
- `expires_at` - время истечения (1 минута)

**Автоматическая очистка:**
- Результаты удаляются после чтения
- Устаревшие записи удаляются автоматически

## Проверка

После установки проверьте:

```sql
-- Проверка процедур
SELECT routine_name 
FROM information_schema.routines 
WHERE routine_schema = 'public' 
AND routine_type = 'PROCEDURE'
AND routine_name LIKE 'call_%'
ORDER BY routine_name;

-- Проверка таблицы результатов
SELECT * FROM function_results LIMIT 5;
```

## Важно

- ✅ В коде сервера **НЕТ SELECT из основных таблиц**
- ✅ Все вызовы через `CALL` процедур
- ✅ SELECT только из служебной таблицы `function_results`
- ✅ SELECT внутри функций БД - это нормально (SELECT только внутри БД, не в коде!)

