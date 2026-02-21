# Установка полнотекстового поиска

## Порядок установки

### 1. Основные функции
```bash
psql -U postgres -d forcouseprog -f database/functions.sql
```

### 2. Полнотекстовый поиск
```bash
psql -U postgres -d forcouseprog -f database/fulltext_search_setup.sql
```

### 3. Процедуры-обертки (БЕЗ SELECT)
```bash
psql -U postgres -d forcouseprog -f database/functions_no_select.sql
```

## Что устанавливается

### Расширения
- `pg_trgm` - поддержка триграмм для поиска с опечатками

### Индексы
- GIN индексы для триграмм (быстрый поиск с опечатками)
- GIN индексы для tsvector (быстрый полнотекстовый поиск)

### Колонки
- `menuitems.search_vector` - индексированный текст для меню
- `reviews.search_vector` - индексированный текст для отзывов

### Триггеры
- `menuitems_tsvector_update_trigger` - автоматическое обновление search_vector для меню
- `reviews_tsvector_update_trigger` - автоматическое обновление search_vector для отзывов

### Функции
- `search_menuitems(search_text)` - поиск по меню с поддержкой опечаток
- `get_reviews(search_text)` - поиск по отзывам с поддержкой опечаток

### Процедуры (БЕЗ SELECT)
- `call_search_menuitems` - обертка для поиска по меню
- `call_get_reviews` - обертка для поиска по отзывам

## Проверка установки

```sql
-- Проверка расширения
SELECT * FROM pg_extension WHERE extname = 'pg_trgm';

-- Проверка функций
SELECT routine_name FROM information_schema.routines 
WHERE routine_name IN ('search_menuitems', 'get_reviews');

-- Проверка индексов
SELECT indexname FROM pg_indexes 
WHERE tablename IN ('menuitems', 'reviews') 
AND indexname LIKE '%trgm%' OR indexname LIKE '%search_vector%';

-- Тест поиска
SELECT * FROM search_menuitems('бургер');
SELECT * FROM get_reviews('вкусный');
```

## Важно

- Функции поиска создаются в `fulltext_search_setup.sql`, не в `functions.sql`
- Процедуры-обертки уже есть в `functions_no_select.sql`
- После установки все существующие записи автоматически индексируются

