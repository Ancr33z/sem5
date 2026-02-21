# Исправление ошибки addmenuitemprocedure

## Проблема

Ошибка: `addmenuitemprocedure(text, text, numeric, text, text, text) — процедура`

Это означает, что в БД есть процедура с таким именем, но без OUT параметров.

## Решение

1. **Удалите старую процедуру/функцию:**
```sql
DROP FUNCTION IF EXISTS addmenuitemprocedure(TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, OUT BOOLEAN, OUT TEXT);
DROP PROCEDURE IF EXISTS addmenuitemprocedure(TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT);
```

2. **Переустановите функции:**
```bash
psql -U postgres -d forcouseprog -f database/functions.sql
psql -U postgres -d forcouseprog -f database/functions_no_select.sql
```

Или напрямую в PostgreSQL:
```sql
-- Выполните весь файл database/functions.sql
-- Затем database/functions_no_select.sql
```

## Проверка

После переустановки проверьте:

```sql
-- Должна быть функция с OUT параметрами
SELECT routine_name, routine_type 
FROM information_schema.routines 
WHERE routine_name = 'addmenuitemprocedure';

-- Должна быть процедура call_addmenuitemprocedure
SELECT routine_name, routine_type 
FROM information_schema.routines 
WHERE routine_name = 'call_addmenuitemprocedure';
```

## Важно

- `addmenuitemprocedure` должна быть **ФУНКЦИЕЙ** с OUT параметрами
- `call_addmenuitemprocedure` должна быть **ПРОЦЕДУРОЙ**

Если в БД есть старая процедура `addmenuitemprocedure` без OUT параметров, она будет конфликтовать!

