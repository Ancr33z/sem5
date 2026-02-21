# Настройка ролей для доступа к БД

## Описание

Система ролей PostgreSQL для управления доступом к базе данных на основе `account_type` пользователей.

## Роли

### 1. `app_admin` - Администратор
- **Полный доступ** ко всем таблицам, функциям и процедурам
- Может создавать, читать, обновлять и удалять любые данные
- Может управлять пользователями, заказами, меню, промокодами

### 2. `app_user` - Пользователь
- **Чтение** всех таблиц
- **Создание** заказов, отзывов
- **Обновление** только своих данных (профиль, свои заказы)
- **Вызов** функций через процедуры `call_*`

### 3. `app_guest` - Гость
- **Только чтение** публичных данных (меню, промокоды, отзывы)
- **Вызов** функций для просмотра меню и отзывов
- Не может создавать заказы или отзывы

## Установка

### Шаг 1: Создание ролей
```sql
\i database/create_roles.sql
```

### Шаг 2: Назначение функций проверки прав
```sql
\i database/check_user_permission.sql
```

### Шаг 3: Функция назначения роли (опционально)
```sql
\i database/assign_user_role.sql
```

## Использование в приложении

### Вариант 1: Подключение с разными ролями (рекомендуется)

В `server/index.js` создайте пул подключений на основе `account_type` пользователя:

```javascript
// Пример (упрощенный)
function getPoolForUser(accountType) {
  const roleConfig = {
    'admin': { user: 'app_admin', password: process.env.DB_ADMIN_PASSWORD },
    'user': { user: 'app_user', password: process.env.DB_USER_PASSWORD },
    'guest': { user: 'app_guest', password: process.env.DB_GUEST_PASSWORD }
  };
  
  return new pg.Pool({
    ...baseConfig,
    ...roleConfig[accountType] || roleConfig['guest']
  });
}
```

### Вариант 2: Использование функций проверки прав

Используйте функции `can_manage_*` в ваших функциях БД:

```sql
-- Пример в функции update_user
IF NOT can_manage_users(p_current_user_id) THEN
    RAISE EXCEPTION 'Недостаточно прав для управления пользователями';
END IF;
```

## Безопасность

1. **Измените пароли** ролей после установки:
```sql
ALTER ROLE app_admin WITH PASSWORD 'strong_password_here';
ALTER ROLE app_user WITH PASSWORD 'strong_password_here';
ALTER ROLE app_guest WITH PASSWORD 'strong_password_here';
```

2. **Храните пароли** в переменных окружения (`.env`):
```
DB_ADMIN_PASSWORD=your_admin_password
DB_USER_PASSWORD=your_user_password
DB_GUEST_PASSWORD=your_guest_password
```

3. **Не используйте** роли напрямую в production без дополнительной защиты

## Соответствие account_type и ролей

| account_type | Роль PostgreSQL | Доступ |
|--------------|----------------|--------|
| `admin` | `app_admin` | Полный доступ |
| `user` | `app_user` | Ограниченный доступ |
| `guest` | `app_guest` | Только чтение |

## Проверка прав доступа

Используйте функции проверки прав в ваших функциях БД:

- `is_admin(user_id)` - проверка, является ли пользователь администратором
- `can_edit_user(current_user_id, target_user_id)` - может ли редактировать пользователя
- `can_manage_orders(user_id)` - может ли управлять заказами
- `can_manage_menu(user_id)` - может ли управлять меню
- `can_manage_promotions(user_id)` - может ли управлять промокодами
- `can_manage_users(user_id)` - может ли управлять пользователями

## Примеры использования

### Проверка прав в функции обновления пользователя

```sql
CREATE OR REPLACE FUNCTION update_user(...)
AS $$
BEGIN
    IF NOT can_edit_user(p_current_user_id, p_user_id) THEN
        o_error_message := 'Недостаточно прав для редактирования пользователя';
        RETURN;
    END IF;
    -- ... остальной код
END;
$$;
```

### Проверка прав в функции добавления элемента меню

```sql
CREATE OR REPLACE FUNCTION addmenuitemprocedure(...)
AS $$
BEGIN
    IF NOT can_manage_menu(p_user_id) THEN
        o_error_message := 'Только администратор может добавлять элементы меню';
        RETURN;
    END IF;
    -- ... остальной код
END;
$$;
```

