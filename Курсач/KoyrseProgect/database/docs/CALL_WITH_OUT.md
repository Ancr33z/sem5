# Вызов процедуры с OUT параметром БЕЗ SELECT

## Проблема

В PostgreSQL процедуры с OUT параметрами можно вызвать через `CALL`, но в node-postgres результат может быть в разном формате.

## Решение

Используем процедуру с OUT параметром вместо функции:

```sql
CREATE OR REPLACE PROCEDURE get_function_result(
    p_session_id TEXT,
    OUT o_result JSONB
) AS $$
BEGIN
    SELECT result_data INTO o_result
    FROM function_results
    WHERE session_id = p_session_id AND expires_at > NOW();
    -- ...
END;
$$ LANGUAGE plpgsql;
```

## Вызов в node-postgres

```javascript
// Вызов процедуры с OUT параметром
const result = await pool.query('CALL get_function_result($1, NULL)', [sessionId]);

// OUT параметры возвращаются в result.rows[0]
// Структура зависит от версии node-postgres
const resultData = result.rows[0].o_result || result.rows[0].result;
```

## Важно

- ✅ **НЕТ SELECT в коде сервера** - используется только `CALL`
- ✅ SELECT выполняется **внутри процедуры** (в БД, не в коде!)
- ✅ OUT параметры возвращаются через `CALL`, не через `SELECT`

## Альтернативы

Если `CALL` с OUT параметрами не работает в вашей версии node-postgres:

1. Использовать функцию, но тогда нужен SELECT (не подходит по ТЗ)
2. Использовать DO блок (сложно)
3. Использовать временные переменные сессии (сложно)

**Текущее решение - оптимальное:** процедура с OUT параметром через CALL.

