# Restaurant Management Application

React-Redux приложение для управления рестораном с полным функционалом заказа еды.

## Технологии

- React 18
- Redux Toolkit
- TypeScript
- Vite
- Express.js
- PostgreSQL
- React Router

## Установка

1. Установите зависимости:
```bash
npm install
```

2. Настройте базу данных PostgreSQL:
   - Создайте базу данных `forcouseprog`
   - Убедитесь, что все stored procedures и функции созданы

3. Создайте файл `.env` в корне проекта (для сервера):
```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=forcouseprog
DB_USER=postgres
DB_PASSWORD=2552
SERVER_PORT=5000
```

4. Запустите сервер (в первом терминале):

**Вариант 1 (рекомендуется):**
```powershell
cd KoyrseProgect
npm run server
```

**Вариант 2 (с проверками):**
```powershell
cd KoyrseProgect
.\start-server.ps1
```

Вы должны увидеть:
```
✅ Database connection test successful
🚀 Server running on port 5000
📡 API available at http://localhost:5000/api
💚 Health check: http://localhost:5000/api/health
```

**⚠️ ВАЖНО:** 
- Оставьте этот терминал открытым - сервер должен работать постоянно
- Если видите ошибку подключения к БД, сервер все равно запустится, но API может не работать
- Если порт 5000 занят, измените `SERVER_PORT` в `.env`

5. В другом терминале запустите клиент:
```bash
cd KoyrseProgect
npm run dev
```

**Важно:** Сервер должен быть запущен ДО запуска клиента, иначе будет ошибка `ECONNREFUSED`.

Приложение будет доступно по адресу http://localhost:3000

## Функциональность

### Для пользователей:
- Регистрация и авторизация
- Просмотр меню с поиском и сортировкой
- Добавление товаров в корзину
- Применение промокодов
- Оформление заказов
- Просмотр истории заказов
- Оставление отзывов
- Редактирование профиля

### Для администраторов:
- Управление пользователями (добавление, редактирование, блокировка)
- Управление заказами (подтверждение, отмена)
- Управление промокодами
- Добавление новых блюд в меню

## Структура проекта

```
KoyrseProgect/
├── database/
│   ├── functions.sql   # SQL функции PostgreSQL
│   └── README.md       # Документация по функциям
├── public/
│   └── images/         # Все изображения (загруженные и статические)
├── server/
│   └── index.js        # Express сервер с API (только вызовы функций БД)
├── src/
│   ├── components/     # React компоненты
│   │   ├── modals/     # Модальные окна
│   │   └── Navigation.tsx
│   ├── pages/          # Страницы приложения
│   ├── services/       # API сервисы
│   ├── store/          # Redux store и slices
│   ├── types/          # TypeScript типы
│   └── App.tsx          # Главный компонент
├── DATABASE_FUNCTIONS.md # Инструкция по работе с функциями БД
└── package.json
```

## Подключение к БД

**ВАЖНО:** Приложение использует **только функции PostgreSQL** для всех операций с БД. Прямые SQL запросы (SELECT, UPDATE, INSERT, DELETE) в коде сервера отсутствуют.

### Установка функций БД

После создания базы данных выполните:

```bash
psql -U postgres -d forcouseprog -f database/functions.sql
```

Подробнее см. `DATABASE_FUNCTIONS.md`

### Основные функции PostgreSQL:

**Аутентификация:**
- `authenticate_user(login, password)`
- `change_user_password(user_id, password)`

**Пользователи:**
- `get_all_users()`
- `update_user(...)`
- `create_user(...)`
- `ban_user(user_id, banned)`

**Заказы:**
- `get_orders(user_id)`
- `get_order_items(order_id)`
- `create_order(...)`
- `update_order_status(order_id, status)`

**Меню:**
- `search_menuitems(search_text)`
- `addmenuitemprocedure(...)`
- `get_menuitems()`

**Промокоды:**
- `get_promotions()`
- `get_promotion_by_code(code)`
- `update_promotion(...)`

**Отзывы:**
- `get_reviews(search_text)`
- `add_review(...)`

**Регистрация:**
- `register_user(...)`
- `is_user_exists(email, phone_number)`

## Изображения

### Хранение изображений

- Все изображения находятся в папке `public/images/`
- В базе данных хранятся только **пути к файлам**, не сами файлы
- Можно загружать изображения через API: `POST /api/upload/image`
- Можно указывать пути вручную (например, `account.jpg` или полный URL)

### Загрузка изображений для пользователя

1. В профиле пользователя выберите файл через кнопку "Choose File"
2. Файл автоматически загрузится на сервер
3. Путь к файлу сохранится в поле `image_path` пользователя
4. Изображение будет отображаться в профиле

### Формат путей

- `/images/filename.jpg` - файл из папки `public/images/`
- `filename.jpg` - файл из папки `public/images/` (автоматически добавляется `/images/`)
- `https://example.com/image.jpg` - внешний URL

## Решение проблем

### Ошибка подключения к серверу (ECONNREFUSED)

Если видите ошибку `ECONNREFUSED`:

1. **Убедитесь, что PostgreSQL запущен**
   - Проверьте службу PostgreSQL в Windows Services
   - Или запустите через pgAdmin

2. **Проверьте файл `.env`**
   - Убедитесь, что файл существует в корне проекта
   - Проверьте правильность credentials

3. **Проверьте подключение к БД**
   - Откройте: http://localhost:5000/api/health
   - Должен вернуться JSON с `status: "ok"`

4. **Проверьте, что база данных существует**
   ```sql
   CREATE DATABASE forcouseprog;
   ```

5. **Проверьте порты**
   - Сервер: порт 5000
   - Клиент: порт 3000
   - PostgreSQL: порт 5432

Подробнее см. `TROUBLESHOOTING.md`

