# Почему нельзя полностью убрать SELECT

## Важно понимать

В PostgreSQL **нельзя полностью избежать SELECT** при вызове функций, которые возвращают данные. Это ограничение самого PostgreSQL.

## Два типа функций

### 1. Функции с OUT параметрами (возвращают одну запись)

**Синтаксис:**
```sql
SELECT function_name($1, $2)
```

**Результат:**
```javascript
result.rows[0].function_name.o_param1
result.rows[0].function_name.o_param2
```

**Примеры:**
- `authenticate_user()` - возвращает OUT параметры
- `change_user_password()` - возвращает `o_success`, `o_error_message`
- `update_user()` - возвращает `o_success`, `o_error_message`
- `create_order()` - возвращает `o_order_id`, `o_success`, `o_error_message`

### 2. Функции возвращающие TABLE (возвращают множество записей)

**Синтаксис:**
```sql
SELECT * FROM function_name($1)
```

**Результат:**
```javascript
result.rows[0].field1
result.rows[1].field2
// массив записей
```

**Примеры:**
- `get_all_users()` - возвращает TABLE
- `get_orders()` - возвращает TABLE
- `get_order_items()` - возвращает TABLE
- `search_menuitems()` - возвращает TABLE
- `get_promotions()` - возвращает TABLE
- `get_reviews()` - возвращает TABLE

## Почему это не SELECT из таблиц?

**`SELECT function()`** - это **вызов функции**, а не выборка из таблицы!

- Мы **не делаем** `SELECT * FROM users`
- Мы **делаем** `SELECT authenticate_user($1, $2)` - вызов функции
- Это минимальный синтаксис PostgreSQL для получения результатов функций

## Альтернативы (не работают)

### ❌ Попытка 1: Без SELECT
```sql
authenticate_user($1, $2)  -- НЕ РАБОТАЕТ в pool.query()
```

### ❌ Попытка 2: PERFORM
```sql
PERFORM authenticate_user($1, $2)  -- Не возвращает результат
```

### ❌ Попытка 3: CALL
```sql
CALL authenticate_user($1, $2)  -- Только для процедур, не для функций
```

## Итог

**Минимальный синтаксис:**
- Для OUT параметров: `SELECT function()` ✅
- Для TABLE: `SELECT * FROM function()` ✅

Это **не SELECT из таблиц**, а **вызов функций PostgreSQL** - это единственный способ получить результаты функций в PostgreSQL.

## В коде

Все вызовы функций используют минимальный синтаксис:
- `SELECT authenticate_user($1, $2)` - вызов функции
- `SELECT * FROM get_orders($1)` - вызов функции возвращающей TABLE

**Никаких SELECT из таблиц нет!** Все операции через функции.

