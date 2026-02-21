# Прямое выполнение скрипта в PostgreSQL

## Вариант 1: Через pgAdmin / DBeaver / другой GUI клиент

1. Откройте ваш клиент PostgreSQL (pgAdmin, DBeaver и т.д.)
2. Подключитесь к базе данных `forcouseprog`
3. Откройте файл `seed_menuitems_direct.sql`
4. Выполните весь скрипт (F5 или кнопка "Execute")

## Вариант 2: Через psql в командной строке

```bash
psql -U postgres -d forcouseprog -f database/seed_menuitems_direct.sql
```

## Вариант 3: Через SQL редактор в pgAdmin

1. В pgAdmin: правый клик на базе данных `forcouseprog` → **Query Tool**
2. Скопируйте содержимое `seed_menuitems_direct.sql`
3. Вставьте в редактор
4. Нажмите **Execute** (F5)

## Отличия от seed_menuitems.sql

- **seed_menuitems.sql** - использует DO блоки (для скриптов)
- **seed_menuitems_direct.sql** - использует прямые CALL (для GUI клиентов)

Оба варианта работают одинаково, просто разный синтаксис.

## Проверка

После выполнения:

```sql
-- Количество элементов
SELECT COUNT(*) FROM menuitems;

-- Список всех бургеров
SELECT name, price, category FROM menuitems ORDER BY id;

-- Проверка полнотекстового поиска
SELECT * FROM search_menuitems('бургер');
SELECT * FROM search_menuitems('сыр');
```

## Важно

Убедитесь, что установлены функции:
```bash
psql -U postgres -d forcouseprog -f database/functions.sql
psql -U postgres -d forcouseprog -f database/functions_no_select.sql
```

