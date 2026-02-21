# Исправление ошибки типов данных

## Проблема

Ошибка: `structure of query does not match function result type`
Детали: `Возвращаемый тип character varying(255) не соответствует ожидаемому типу text`

## Причина

В таблице `menuitems` колонки имеют тип `VARCHAR(255)`, а функция `search_menuitems` объявлена как возвращающая `TEXT`. PostgreSQL требует точного соответствия типов.

## Решение

Добавлено явное приведение типов `::TEXT` для всех строковых полей в функции `search_menuitems` и `get_reviews`.

## Установка исправления

```bash
psql -U postgres -d forcouseprog -f database/fulltext_search_setup.sql
```

Или напрямую в PostgreSQL - выполните обновленный файл `fulltext_search_setup.sql`.

## Что исправлено

- Все поля `name`, `description`, `imagepath`, `fulldescription`, `category` теперь приводятся к `TEXT`
- Все поля `burger_name`, `user_name`, `review_text` в `get_reviews` также приведены к `TEXT`
- Поля `rank` приведены к `REAL`
- Поля `highlight` и `review_text_highlight` приведены к `TEXT`

После переустановки функции ошибка должна исчезнуть.

