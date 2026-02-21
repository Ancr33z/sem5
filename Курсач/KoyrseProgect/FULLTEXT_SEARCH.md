# Полнотекстовый поиск - Логика работы

## Обзор

В базе данных реализован полнотекстовый поиск через PostgreSQL `tsvector` для:
1. **Меню (menuitems)** - поиск по названию, описанию, полному описанию
2. **Отзывы (reviews)** - поиск по тексту отзывов

## Триггерные функции

### 1. `menuitems_tsvector_update()`
- **Назначение**: Автоматически обновляет `tsvector` поле в таблице `menuitems` при изменении данных
- **Когда срабатывает**: При INSERT, UPDATE записей в таблице `menuitems`
- **Что делает**: Создает `tsvector` из полей `name`, `description`, `fulldescription` для полнотекстового поиска

### 2. `reviews_tsvector_update()`
- **Назначение**: Автоматически обновляет `search_vector` (tsvector) и `search_text` в таблице `reviews`
- **Когда срабатывает**: При INSERT, UPDATE записей в таблице `reviews`
- **Что делает**: 
  - Обновляет `search_vector` (tsvector) из поля `review_text`
  - Обновляет `search_text` для хранения текста отзыва

## Функции полнотекстового поиска

### 1. `search_menuitems(p_search_text text)`
- **Параметры**: 
  - `p_search_text` - текст для поиска (может быть NULL для получения всех элементов)
- **Логика**:
  - Если `p_search_text` NULL или пустой - возвращает все элементы меню
  - Если указан - использует полнотекстовый поиск через `tsvector` по полям `name`, `description`, `fulldescription`
  - Возвращает результаты отсортированные по релевантности (rank)
  - Может возвращать поле `highlight` с подсветкой найденных слов
- **Использование в коде**:
  ```javascript
  const result = await pool.query(
    'SELECT * FROM search_menuitems($1)',
    [search && search.trim() ? search.trim() : null]
  );
  ```

### 2. `get_reviews(p_search_text text)`
- **Параметры**:
  - `p_search_text` - текст для поиска (может быть NULL для получения всех отзывов)
- **Логика**:
  - Если `p_search_text` NULL или пустой - возвращает все отзывы
  - Если указан - использует полнотекстовый поиск через `search_vector` (tsvector) по полю `review_text`
  - Возвращает `review_text_highlight` с подсветкой найденных слов через `ts_headline`
  - Возвращает `rank` - релевантность результата (чем выше, тем релевантнее)
  - Результаты отсортированы по релевантности
- **Использование в коде**:
  ```javascript
  const result = await pool.query(
    'SELECT * FROM get_reviews($1)',
    [search && search.trim() ? search.trim() : null]
  );
  ```

## Автоматическое обновление tsvector

### При добавлении меню-элемента:
1. Вызывается процедура `addmenuitemprocedure(...)`
2. Вставляется запись в таблицу `menuitems`
3. **Автоматически** срабатывает триггер с функцией `menuitems_tsvector_update()`
4. Обновляется `tsvector` поле для полнотекстового поиска

### При добавлении отзыва:
1. Вызывается процедура `add_review(...)`
2. Вставляется запись в таблицу `reviews`
3. **Автоматически** срабатывает триггер с функцией `reviews_tsvector_update()`
4. Обновляется `search_vector` (tsvector) и `search_text`

## Обработка результатов в API

### Меню (search_menuitems):
```javascript
{
  id: number,
  name: string,
  description: string,
  price: string, // форматированная как "0.00"
  imagePath: string,
  fullDescription: string,
  category: string,
  highlight: string | null, // подсветка найденных слов (если есть)
  rank: number | null // релевантность (если есть)
}
```

### Отзывы (get_reviews):
```javascript
{
  id: number,
  burgerName: string,
  userName: string,
  rating: number,
  reviewText: string, // оригинальный текст
  reviewTextHighlighted: string, // текст с подсветкой найденных слов
  createdAt: string, // ISO дата
  rank: number // релевантность результата поиска
}
```

## Важные моменты

1. **Триггеры работают автоматически** - не нужно вручную обновлять tsvector
2. **NULL параметр** - передается `null` в функции для получения всех записей
3. **Пустая строка** - обрабатывается как `null` для получения всех записей
4. **Подсветка** - функция `get_reviews` возвращает `review_text_highlight` с HTML-подсветкой найденных слов
5. **Релевантность** - результаты сортируются по `rank` (чем выше, тем релевантнее)

## Проверка работы

Для проверки полнотекстового поиска:
1. Добавьте меню-элемент - триггер автоматически обновит tsvector
2. Добавьте отзыв - триггер автоматически обновит search_vector
3. Выполните поиск - функции используют tsvector для быстрого поиска
4. Проверьте highlight - в отзывах должны подсвечиваться найденные слова

