# Решение проблем подключения к серверу

## Проблема: Ошибка подключения к серверу

### 1. Проверка запуска сервера

Убедитесь, что сервер запущен:
```bash
npm run server
```

Должно появиться сообщение:
```
🚀 Server running on port 5000
📡 API available at http://localhost:5000/api
💚 Health check: http://localhost:5000/api/health
✅ Connected to PostgreSQL database
```

### 2. Проверка подключения к БД

Проверьте файл `.env` в корне проекта:
```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=forcouseprog
DB_USER=postgres
DB_PASSWORD=2552
SERVER_PORT=5000
```

### 3. Проверка здоровья сервера

Откройте в браузере: http://localhost:5000/api/health

Должен вернуться JSON:
```json
{
  "status": "ok",
  "database": "connected",
  "timestamp": "..."
}
```

### 4. Проверка портов

Убедитесь, что порты не заняты:
- **Сервер**: порт 5000
- **Клиент (Vite)**: порт 3000

Если порт 5000 занят, измените в `.env`:
```
SERVER_PORT=5001
```

И в `vite.config.ts`:
```typescript
proxy: {
  '/api': {
    target: 'http://localhost:5001',
    changeOrigin: true,
  },
}
```

### 5. Проверка PostgreSQL

Убедитесь, что PostgreSQL запущен и доступен:
```bash
# Проверка подключения через psql
psql -h localhost -p 5432 -U postgres -d forcouseprog
```

### 6. CORS проблемы

Если видите ошибки CORS в консоли браузера:
- Сервер уже настроен с `cors()` middleware
- Проверьте, что сервер запущен на правильном порту

### 7. Проблемы с proxy в Vite

Если запросы не проходят через proxy:
1. Убедитесь, что `vite.config.ts` настроен правильно
2. Перезапустите dev сервер: `npm run dev`
3. Проверьте, что запросы идут на `/api/*`, а не на полный URL

### 8. Типичные ошибки

#### "Failed to fetch"
- Сервер не запущен
- Неправильный порт
- Проблемы с сетью

#### "Connection refused"
- Сервер не запущен
- Неправильный порт в proxy

#### "Database connection error"
- PostgreSQL не запущен
- Неправильные credentials в `.env`
- База данных не существует

### 9. Логи для отладки

В консоли сервера должны быть видны:
- Успешные подключения к БД
- Ошибки запросов
- Ошибки подключения к БД

### 10. Быстрая проверка

1. Запустите сервер: `npm run server`
2. Откройте: http://localhost:5000/api/health
3. Если видите JSON с `status: "ok"` - сервер работает
4. Запустите клиент: `npm run dev`
5. Откройте: http://localhost:3000

Если проблемы остаются, проверьте:
- Файрвол не блокирует порты
- Антивирус не блокирует подключения
- Все зависимости установлены: `npm install`

