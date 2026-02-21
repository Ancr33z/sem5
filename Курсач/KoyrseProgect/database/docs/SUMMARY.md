# Итоговая сводка по функциям БД

## Что сделано

### 1. Убраны все SELECT из таблиц
- ✅ Нет `SELECT * FROM users`
- ✅ Нет `SELECT * FROM orders`
- ✅ Все операции через функции PostgreSQL

### 2. Минимальный синтаксис вызовов функций

**Для функций с OUT параметрами:**
```sql
SELECT function_name($1, $2)
-- Результат: result.rows[0].function_name.o_param
```

**Для функций возвращающих TABLE:**
```sql
SELECT * FROM function_name($1)
-- Результат: result.rows - массив записей
```

**Важно:** Это **вызовы функций**, а не SELECT из таблиц!

### 3. Объединены похожие функции

- **`get_orders(p_user_id)`** - универсальная:
  - `p_user_id IS NULL` → все заказы
  - `p_user_id` указан → заказы пользователя
  - Одна функция вместо двух

### 4. Все функции используют OUT параметры для простых результатов

Вместо `RETURNS TABLE` для простых результатов (success/error) используются OUT параметры:
- `o_success BOOLEAN`
- `o_error_message TEXT`
- `o_user_id INTEGER` (где нужно)
- `o_order_id INTEGER` (где нужно)

### 5. Вся валидация в БД

- Проверка длины имени (минимум 2 символа)
- Проверка формата email
- Проверка телефона (минимум 10 цифр)
- Проверка пароля (минимум 6 символов, буква + цифра)
- Проверка цен (положительные числа)
- Проверка уникальности
- Проверка существования записей

## Список наших функций

### Валидация (6 функций):
1. `validate_email()`
2. `validate_phone()`
3. `validate_full_name()`
4. `validate_password()`
5. `validate_price()`
6. `validate_text()`

### Аутентификация (3 функции):
7. `authenticate_user()` - OUT параметры
8. `change_user_password()` - OUT параметры
9. `register_user()` - OUT параметры

### Пользователи (4 функции):
10. `get_all_users()` - RETURNS TABLE
11. `update_user()` - OUT параметры
12. `create_user()` - OUT параметры
13. `ban_user()` - OUT параметры

### Заказы (4 функции):
14. `get_orders()` - RETURNS TABLE (универсальная)
15. `get_order_items()` - RETURNS TABLE
16. `create_order()` - OUT параметры
17. `update_order_status()` - OUT параметры

### Промокоды (1 функция):
18. `update_promotion()` - OUT параметры

### Меню (1 функция):
19. `addmenuitemprocedure()` - OUT параметры

**Итого: 19 наших функций + 6 валидации = 25 функций**

## Системные функции (НЕ ТРОГАТЬ!)

В БД есть ~43 функции, но ~18 из них - это системные функции PostgreSQL:
- `gin_trgm_*` - для полнотекстового поиска
- `similarity_*` - для поиска похожих строк
- `unaccent_*` - для нормализации текста
- `gtrgm_*` - для работы с триграммами

**Эти функции НЕ УДАЛЯТЬ!** Они нужны для работы полнотекстового поиска.

## Структура вызовов в коде

### Пример 1: Функция с OUT параметрами
```javascript
const result = await pool.query('SELECT authenticate_user($1, $2)', [login, password]);
const row = result.rows[0].authenticate_user;
// Доступ: row.o_id, row.o_full_name, row.o_success, row.o_error_message
```

### Пример 2: Функция возвращающая TABLE
```javascript
const result = await pool.query('SELECT * FROM get_orders($1)', [userId]);
// result.rows - массив записей
result.rows.forEach(row => {
  // Доступ: row.id, row.total_amount, row.created_at
});
```

## Установка

```bash
psql -U postgres -d forcouseprog -f database/functions.sql
```

Скрипт автоматически:
1. Удалит старые версии наших функций (DROP IF EXISTS)
2. Создаст новые функции с валидацией
3. НЕ ТРОНЕТ системные функции PostgreSQL

