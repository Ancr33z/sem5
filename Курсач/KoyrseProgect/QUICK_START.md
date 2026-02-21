# Быстрый старт

## Важно: Запуск в правильном порядке

### Шаг 1: Убедитесь, что PostgreSQL запущен
- Проверьте, что служба PostgreSQL работает
- Или запустите через pgAdmin

### Шаг 2: Создайте файл `.env` в корне проекта
```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=forcouseprog
DB_USER=postgres
DB_PASSWORD=2552
SERVER_PORT=5000
```

### Шаг 3: Запустите сервер (в первом терминале)
```bash
cd KoyrseProgect
npm run server
```

Должно появиться:
```
✅ Database connection test successful
🚀 Server running on port 5000
📡 API available at http://localhost:5000/api
💚 Health check: http://localhost:5000/api/health
```

**ВАЖНО**: Если видите ошибку подключения к БД, проверьте:
- PostgreSQL запущен
- База данных `forcouseprog` существует
- Правильные credentials в `.env`

### Шаг 4: Запустите клиент (во втором терминале)
```bash
cd KoyrseProgect
npm run dev
```

Должно появиться:
```
  VITE v5.0.8  ready in XXX ms

  ➜  Local:   http://localhost:3000/
```

### Шаг 5: Откройте браузер
Перейдите на: http://localhost:3000

## Проверка работы

1. **Проверьте сервер**: http://localhost:5000/api/health
   - Должен вернуть JSON с `status: "ok"`

2. **Проверьте клиент**: http://localhost:3000
   - Должна открыться страница логина

## Типичные ошибки

### "ECONNREFUSED" в консоли браузера
**Причина**: Сервер не запущен на порту 5000
**Решение**: Запустите `npm run server` в отдельном терминале

### "Database connection failed"
**Причина**: PostgreSQL не запущен или неправильные credentials
**Решение**: 
1. Запустите PostgreSQL
2. Проверьте `.env` файл
3. Убедитесь, что база данных существует

### "Port 5000 is already in use"
**Причина**: Порт 5000 занят другим процессом
**Решение**: 
1. Измените `SERVER_PORT` в `.env` на другой порт (например, 5001)
2. Обновите `vite.config.ts` - измените `target` на новый порт

## Порты

- **3000** - Vite dev server (клиент)
- **5000** - Express server (API)
- **5432** - PostgreSQL

Убедитесь, что все порты свободны!

