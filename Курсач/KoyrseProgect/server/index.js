const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { callFunction, callFunctionTable } = require('./db_helper');
require('dotenv').config();

const app = express();

// CORS настройка - разрешаем все источники для разработки
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Увеличиваем лимиты для больших JSON ответов и импорта (до 100MB)
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '100mb' }));

// Настройка multer для загрузки файлов
const uploadDir = path.join(__dirname, '../public/images');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Генерируем уникальное имя файла: timestamp-originalname
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    const name = path.basename(file.originalname, ext);
    cb(null, `${name}-${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp|svg/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (extname && mimetype) {
      cb(null, true);
    } else {
      cb(new Error('Только изображения разрешены (jpeg, jpg, png, gif, webp, svg)'));
    }
  }
});

// Статические файлы для изображений
app.use('/images', express.static(path.join(__dirname, '../public/images')));

// Настройка подключения к БД
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || 'forcouseprog',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '2552',
  // Дополнительные настройки для стабильности подключения
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000, // Увеличено до 5 секунд
});

// Проверка подключения к БД при старте
pool.on('connect', () => {
  console.log('✅ Connected to PostgreSQL database');
});

pool.on('error', (err) => {
  console.error('❌ Unexpected error on idle client', err);
  // Не завершаем процесс, просто логируем ошибку
});

// Функция для проверки подключения к БД (используем простой SELECT NOW для проверки)
async function testConnection() {
  try {
    const result = await pool.query('SELECT NOW()');
    console.log('✅ Database connection test successful');
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    console.error('   Please check:');
    console.error('   1. PostgreSQL is running');
    console.error('   2. Database credentials in .env file');
    console.error('   3. Database "forcouseprog" exists');
    console.error(`   Connection string: ${process.env.DB_USER || 'postgres'}@${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 5432}/${process.env.DB_NAME || 'forcouseprog'}`);
    return false;
  }
}

// Тестовый endpoint для проверки подключения
app.get('/api/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.json({ 
      status: 'ok', 
      database: 'connected',
      timestamp: result.rows[0].now,
      connection: {
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 5432,
        database: process.env.DB_NAME || 'forcouseprog',
      }
    });
  } catch (error) {
    res.status(500).json({ 
      status: 'error', 
      database: 'disconnected',
      error: error.message,
      code: error.code,
      connection: {
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 5432,
        database: process.env.DB_NAME || 'forcouseprog',
      }
    });
  }
});

// Middleware для обработки ошибок БД
const handleDbError = (error, res) => {
  console.error('Database error:', error);
  
  // Ошибки подключения к БД
  if (error.code === 'ECONNREFUSED') {
    return res.status(503).json({ 
      error: 'Не удалось подключиться к базе данных. Убедитесь, что PostgreSQL запущен.',
      code: 'DB_CONNECTION_REFUSED'
    });
  }
  if (error.code === '28P01') {
    return res.status(503).json({ 
      error: 'Ошибка аутентификации базы данных. Проверьте credentials в .env файле.',
      code: 'DB_AUTH_ERROR'
    });
  }
  if (error.code === '3D000') {
    return res.status(503).json({ 
      error: 'База данных не найдена. Убедитесь, что база данных "forcouseprog" существует.',
      code: 'DB_NOT_FOUND'
    });
  }
  
  // Ошибки функций/процедур
  if (error.code === '42883') {
    // Функция не существует
    const funcMatch = error.message?.match(/функция\s+(\w+)/i) || error.message?.match(/function\s+(\w+)/i);
    const funcName = funcMatch ? funcMatch[1] : 'неизвестная';
    return res.status(500).json({ 
      error: `Функция "${funcName}" не найдена в базе данных. Возможно, требуется перезапустить инициализацию БД.`,
      code: 'FUNCTION_NOT_FOUND',
      details: error.message
    });
  }
  
  // Ошибки таймаута
  if (error.message?.includes('timeout') || error.message?.includes('Procedure call timeout')) {
    return res.status(504).json({ 
      error: 'Превышено время ожидания ответа от базы данных. Попробуйте позже или уменьшите объем запроса.',
      code: 'DB_TIMEOUT'
    });
  }
  
  // Ошибки валидации данных
  if (error.code === '23505') {
    return res.status(409).json({ 
      error: 'Запись с такими данными уже существует.',
      code: 'DUPLICATE_ENTRY'
    });
  }
  if (error.code === '23503') {
    return res.status(400).json({ 
      error: 'Нарушение целостности данных. Проверьте связанные записи.',
      code: 'FOREIGN_KEY_VIOLATION'
    });
  }
  if (error.code === '23502') {
    return res.status(400).json({ 
      error: 'Не заполнены обязательные поля.',
      code: 'NOT_NULL_VIOLATION'
    });
  }
  
  // Общая ошибка БД
  return res.status(500).json({ 
    error: error.message || 'Внутренняя ошибка сервера',
    code: error.code || 'INTERNAL_ERROR',
    details: process.env.NODE_ENV === 'development' ? error.stack : undefined
  });
};

// Auth endpoints
app.post('/api/auth/login', async (req, res) => {
  try {
    const { login, password } = req.body;
    console.log(`[auth/login] Attempting login for: ${login}`);
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    const result = await callFunction(pool, 'call_authenticate_user', [login, password]);
    console.log(`[auth/login] Result:`, JSON.stringify(result, null, 2));
    
    // Проверяем наличие ошибки
    if (result.error || result.error_message) {
      const errorMsg = result.error_message || result.error || 'Ошибка аутентификации';
      if (errorMsg === 'Пользователь не найден') {
        return res.status(404).json({ error: errorMsg });
      }
      if (errorMsg === 'Ваш аккаунт заблокирован') {
        return res.status(403).json({ error: errorMsg });
      }
      if (errorMsg === 'Неверный пароль') {
        return res.status(401).json({ error: errorMsg });
      }
      // Если это общая ошибка из db_helper
      return res.status(401).json({ error: errorMsg });
    }

    if (result.needs_password) {
      return res.status(200).json({ 
        user: {
          id: result.id,
          fullName: result.full_name || '',
          phoneNumber: result.phone_number || '',
          email: result.email || '',
          accountType: result.account_type || 'user',
          createdAt: result.created_at,
          imagePath: result.image_path || null,
          banned: result.banned || false,
        }, 
        needsPassword: true 
      });
    }

    if (result.auth_success) {
      res.json({ 
        user: {
          id: result.id,
          fullName: result.full_name || '',
          phoneNumber: result.phone_number || '',
          email: result.email || '',
          accountType: result.account_type || 'user',
          createdAt: result.created_at,
          imagePath: result.image_path || null,
          banned: result.banned || false,
        }
      });
    } else {
      res.status(401).json({ error: result.error_message || 'Ошибка аутентификации' });
    }
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { fullName, phoneNumber, email, password, accountType = 'user' } = req.body;

    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    const result = await callFunction(pool, 'call_register_user', [fullName, phoneNumber, accountType, email, password]);
    
    if (result.success) {
      res.json({ success: true });
    } else {
      res.status(400).json({ error: result.error_message || 'Ошибка при регистрации' });
    }
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.post('/api/auth/change-password', async (req, res) => {
  try {
    const { userId, password } = req.body;
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    const result = await callFunction(pool, 'call_change_user_password', [userId, password]);
    
    if (result.success) {
      res.json({ success: true });
    } else {
      res.status(400).json({ error: result.error_message || 'Ошибка при смене пароля' });
    }
  } catch (error) {
    return handleDbError(error, res);
  }
});

// Menu endpoints
app.get('/api/menu', async (req, res) => {
  // Устанавливаем таймаут для запроса (60 секунд для больших запросов)
  const timeout = setTimeout(() => {
    if (!res.headersSent) {
      console.error('[menu] Request timeout after 60 seconds');
      res.status(504).json({ error: 'Превышено время ожидания ответа от сервера' });
    }
  }, 60000);

  try {
    const { search, limit, offset } = req.query;
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    const searchParam = search && search.trim() ? search.trim() : null;
    
    // Валидация параметра поиска
    if (search && typeof search !== 'string') {
      clearTimeout(timeout);
      return res.status(400).json({ error: 'Неверный параметр search' });
    }
    
    // Устанавливаем лимиты для предотвращения зависаний
    // По умолчанию: 1000 элементов (можно увеличить через параметр)
    const validLimit = limit ? Math.min(parseInt(limit) || 1000, 10000) : 1000; // Максимум 10000
    const validOffset = offset ? Math.max(parseInt(offset) || 0, 0) : 0;
    
    console.log(`[menu] Request: search=${searchParam || 'all'}, limit=${validLimit}, offset=${validOffset}`);
    
    const items = await callFunctionTable(pool, 'call_search_menuitems', [searchParam, validLimit, validOffset]);
    
    clearTimeout(timeout);
    
    // Валидация ответа
    if (!Array.isArray(items)) {
      console.error('[menu] Получен невалидный ответ от БД, ожидается массив');
      return res.status(500).json({ error: 'Неверный формат данных от базы данных' });
    }
    
    console.log(`[menu] Response: ${items.length} items returned`);
    
    res.json(items.map(row => ({
      id: row.id,
      name: row.name || '',
      description: row.description || '',
      price: row.price ? parseFloat(row.price).toFixed(2) : '0.00',
      imagePath: row.imagepath || '',
      fullDescription: row.fulldescription || row.description || '',
      category: row.category || '',
      highlight: row.highlight || null,
      nameHighlight: row.name_highlight || null,
      rank: row.rank ? parseFloat(row.rank) : null,
    })));
  } catch (error) {
    clearTimeout(timeout);
    return handleDbError(error, res);
  }
});

app.post('/api/menu', async (req, res) => {
  try {
    const { name, description, price, imagePath, fullDescription, category, userId } = req.body;
    
    if (!userId) {
      return res.status(401).json({ error: 'Необходима авторизация. Укажите userId в теле запроса' });
    }
    
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    // Триггер menuitems_tsvector_update() автоматически обновит tsvector для полнотекстового поиска
    const result = await callFunction(pool, 'call_addmenuitemprocedure', [
      parseInt(userId), name, description, price, imagePath, fullDescription || description, category
    ]);
    
    if (result.success) {
      res.json({ success: true });
    } else {
      res.status(400).json({ error: result.error_message || 'Ошибка при добавлении элемента меню' });
    }
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.put('/api/menu/:id', async (req, res) => {
  try {
    const menuItemId = parseInt(req.params.id);
    const { name, description, price, imagePath, fullDescription, category } = req.body;
    
    if (isNaN(menuItemId) || menuItemId <= 0) {
      return res.status(400).json({ error: 'Неверный ID элемента меню' });
    }
    
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    // Триггер menuitems_tsvector_update() автоматически обновит tsvector для полнотекстового поиска
    const result = await callFunction(pool, 'call_update_menuitem', [
      menuItemId, name, description, price, imagePath, fullDescription || description, category
    ]);
    
    if (result.success) {
      res.json({ success: true });
    } else {
      res.status(400).json({ error: result.error_message || 'Ошибка при обновлении элемента меню' });
    }
  } catch (error) {
    return handleDbError(error, res);
  }
});

// User endpoints
app.get('/api/users', async (req, res) => {
  try {
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    const users = await callFunctionTable(pool, 'call_get_all_users', []);
    
    res.json(users.map(row => ({
      id: row.id,
      fullName: row.full_name || '',
      phoneNumber: row.phone_number || '',
      email: row.email || '',
      accountType: row.account_type || 'user',
      createdAt: row.created_at,
      imagePath: row.image_path || null,
      banned: row.banned || false,
    })));
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.put('/api/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { fullName, phoneNumber, email, accountType, imagePath, currentUserId } = req.body;
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    // currentUserId - кто обновляет, id - кого обновляют
    const result = await callFunction(pool, 'call_update_user', [
      currentUserId || parseInt(id), // Если не указан, считаем что пользователь обновляет сам себя
      parseInt(id), 
      fullName, 
      phoneNumber, 
      email, 
      accountType, 
      imagePath
    ]);
    
    if (result.success) {
      res.json({ success: true });
    } else {
      res.status(400).json({ error: result.error_message || 'Ошибка при обновлении пользователя' });
    }
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.post('/api/users', async (req, res) => {
  try {
    const { fullName, phoneNumber, email, accountType } = req.body;
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    const result = await callFunction(pool, 'call_create_user', [
      fullName, phoneNumber, email, accountType || 'user'
    ]);
    
    if (result.success) {
      res.json({ success: true, userId: result.user_id });
    } else {
      res.status(400).json({ error: result.error_message || 'Ошибка при создании пользователя' });
    }
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.put('/api/users/:id/ban', async (req, res) => {
  try {
    const { id } = req.params;
    const { banned } = req.body;
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    const result = await callFunction(pool, 'call_ban_user', [id, banned]);
    
    if (result.success) {
      res.json({ success: true });
    } else {
      res.status(400).json({ error: result.error_message || 'Ошибка при изменении статуса пользователя' });
    }
  } catch (error) {
    return handleDbError(error, res);
  }
});

// Orders endpoints
app.get('/api/orders', async (req, res) => {
  try {
    const { userId } = req.query;
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    const orders = await callFunctionTable(pool, 'call_get_orders', [userId || null]);
    
    res.json(orders.map(row => ({
      id: row.id,
      totalAmount: parseFloat(row.total_amount),
      createdAt: new Date(row.created_at).toISOString(),
      paymentStatus: row.payment_status.toLowerCase(),
      statusColor: row.payment_status.toLowerCase() === 'confirmed' ? 'green' : 
                   row.payment_status.toLowerCase() === 'cancelled' ? 'red' : 'gray',
      promotionId: row.promotion_id || null,
      discountAmount: row.discount_amount ? parseFloat(row.discount_amount) : 0,
      promoCode: row.promo_code || null,
    })));
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.get('/api/orders/:id/items', async (req, res) => {
  try {
    const { id } = req.params;
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    const items = await callFunctionTable(pool, 'call_get_order_items', [id]);
    
    res.json(items.map(row => ({
      id: row.id,
      name: row.name,
      description: row.description,
      price: row.price.toString(),
      imagePath: row.imagepath,
      fullDescription: row.fulldescription,
      category: row.category,
      quantity: row.quantity,
    })));
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const { userId, items, totalAmount, paymentMethod, paymentDetails, promotionId, discountAmount } = req.body;
    
    // Подготавливаем JSON для передачи элементов заказа
    const itemsJson = JSON.stringify(items.map(item => ({
      id: item.item.id,
      quantity: item.quantity,
      price: parseFloat(item.item.price)
    })));
    
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    // Функция сама управляет транзакцией внутри БД
    const result = await callFunction(pool, 'call_create_order', [
      userId, 
      totalAmount, 
      paymentMethod, 
      itemsJson,
      promotionId || null,
      discountAmount || 0
    ]);
    
    if (result.success) {
      res.json({ orderId: result.order_id, success: true });
    } else {
      res.status(400).json({ error: result.error_message || 'Ошибка при создании заказа' });
    }
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.put('/api/orders/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    const result = await callFunction(pool, 'call_update_order_status', [id, status]);
    
    if (result.success) {
      res.json({ success: true });
    } else {
      res.status(400).json({ error: result.error_message || 'Ошибка при обновлении статуса заказа' });
    }
  } catch (error) {
    return handleDbError(error, res);
  }
});

// Promotions endpoints
app.get('/api/promotions', async (req, res) => {
  try {
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    const promotions = await callFunctionTable(pool, 'call_get_promotions', []);
    
    res.json(promotions.map(row => {
      // Маппинг discount_type из БД в формат фронта
      const discountType = row.discount_type === 'fixed' ? 'fixed_amount' : row.discount_type;
      
      return {
        id: row.id,
        promoCode: row.promo_code,
        description: row.description,
        discountType: discountType,
        discountValue: parseFloat(row.discount_value),
        specialApplication: row.special_application,
        validFrom: new Date(row.valid_from).toISOString(),
        validTo: new Date(row.valid_to).toISOString(),
        usageLimit: row.usage_limit || 0,
        minOrderAmount: parseFloat(row.min_order_amount),
        active: row.active,
      };
    }));
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.get('/api/promotions/:code', async (req, res) => {
  try {
    const { code } = req.params;
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    const result = await callFunction(pool, 'call_get_promotion_by_code', [code]);
    const promo = result.promotion;
    
    if (!promo || !promo.id) {
      return res.status(404).json({ error: 'Промокод не найден' });
    }
    
    // Маппинг discount_type из БД в формат фронта
    const rawDiscountType = promo.discount_type || promo.discounttype;
    const discountType = rawDiscountType === 'fixed' ? 'fixed_amount' : rawDiscountType;
    
    res.json({
      id: promo.id,
      promoCode: promo.promo_code || promo.promocode,
      description: promo.description,
      discountType: discountType,
      discountValue: parseFloat(promo.discount_value || promo.discountvalue || 0),
      specialApplication: promo.special_application || promo.specialapplication || null,
      validFrom: promo.valid_from ? new Date(promo.valid_from).toISOString() : new Date().toISOString(),
      validTo: promo.valid_to ? new Date(promo.valid_to).toISOString() : new Date().toISOString(),
      usageLimit: promo.usage_limit || promo.usagelimit || 0,
      minOrderAmount: parseFloat(promo.min_order_amount || promo.minorderamount || 0),
      active: promo.active !== undefined ? promo.active : true,
    });
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.put('/api/promotions/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { description, discountType, discountValue, specialApplication, validFrom, validTo, usageLimit, minOrderAmount, active, userId } = req.body;
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    if (!userId) {
      return res.status(401).json({ error: 'Необходима авторизация. Укажите userId в теле запроса' });
    }
    const result = await callFunction(pool, 'call_update_promotion', [
      parseInt(userId),
      parseInt(id), 
      description, 
      discountType, 
      discountValue, 
      specialApplication || null,
      validFrom, 
      validTo, 
      usageLimit, 
      minOrderAmount, 
      active
    ]);
    
    if (result.success) {
      res.json({ success: true });
    } else {
      res.status(400).json({ error: result.error_message || 'Ошибка при обновлении промокода' });
    }
  } catch (error) {
    return handleDbError(error, res);
  }
});

// Reviews endpoints
app.get('/api/reviews', async (req, res) => {
  try {
    const { search } = req.query;
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    // Триггер reviews_tsvector_update() автоматически обновляет search_vector (tsvector) при изменении review_text
    const searchParam = search && search.trim() ? search.trim() : null;
    const reviews = await callFunctionTable(pool, 'call_get_reviews', [searchParam]);
    
    if (!reviews) {
      return res.json([]);
    }
    
    if (!Array.isArray(reviews)) {
      return res.json([]);
    }
    
    res.json(reviews.map(row => {
      return {
      id: row.id,
      burgerName: row.burger_name || row.burgername || '',
      burgerNameHighlighted: row.burger_name_highlight || null,
      userName: row.user_name || row.username || '',
      rating: row.rating || 0,
      reviewText: row.review_text || row.reviewtext || '',
      reviewTextHighlighted: row.review_text_highlight || row.reviewtexthighlight || row.review_text || row.reviewtext || '',
      createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
      rank: parseFloat(row.rank || 0),
      };
    }));
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.get('/api/reviews/item/:menuItemId', async (req, res) => {
  try {
    const { menuItemId } = req.params;
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    const data = await callFunction(pool, 'call_get_reviews_by_item_id', [parseInt(menuItemId)]);
    
    res.json({
      reviews: (data.reviews || []).map((review) => ({
        id: review.id,
        rating: review.rating,
        reviewText: review.reviewText || review.review_text,
        userName: review.userName || review.user_name,
        createdAt: review.createdAt || review.created_at || new Date().toISOString(),
      })),
      averageRating: parseFloat(data.averageRating || 0),
      reviewCount: parseInt(data.reviewCount || data.review_count || 0),
    });
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.post('/api/reviews', async (req, res) => {
  try {
    const { userId, menuItemId, rating, reviewText } = req.body;
    
    // Вызываем процедуру добавления отзыва
    // Триггер reviews_tsvector_update() автоматически обновит search_vector (tsvector) для полнотекстового поиска
    // Триггер также обновит search_text для хранения текста отзыва
    await pool.query(
      'CALL public.add_review($1, $2, $3, $4)',
      [userId, menuItemId, rating, reviewText]
    );
    res.json({ success: true });
  } catch (error) {
    return handleDbError(error, res);
  }
});

// Получение отзывов пользователя
app.get('/api/reviews/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const reviews = await callFunctionTable(pool, 'call_get_user_reviews', [parseInt(userId)]);
    
    res.json(reviews.map(row => ({
      id: row.id,
      menuItemId: row.menu_item_id || row.menuitemid,
      burgerName: row.burger_name || row.burgername || '',
      rating: row.rating || 0,
      reviewText: row.review_text || row.reviewtext || '',
      createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    })));
  } catch (error) {
    return handleDbError(error, res);
  }
});

// Обновление отзыва
app.put('/api/reviews/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId, rating, reviewText } = req.body;
    
    const result = await callFunction(pool, 'call_update_review', [
      parseInt(id),
      userId,
      rating,
      reviewText
    ]);
    
    if (result.success) {
      res.json({ success: true });
    } else {
      res.status(400).json({ error: result.error_message || 'Ошибка при обновлении отзыва' });
    }
  } catch (error) {
    return handleDbError(error, res);
  }
});

// Удаление отзыва
app.delete('/api/reviews/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.query;
    
    const result = await callFunction(pool, 'call_delete_review', [
      parseInt(id),
      parseInt(userId)
    ]);
    
    if (result.success) {
      res.json({ success: true });
    } else {
      res.status(400).json({ error: result.error_message || 'Ошибка при удалении отзыва' });
    }
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.get('/api/menu-items', async (req, res) => {
  try {
    // Вызов через процедуру БЕЗ SELECT из основных таблиц
    const items = await callFunctionTable(pool, 'call_get_menuitems', []);
    
    res.json(items.map(row => ({
      id: row.id,
      name: row.name || '',
    })));
  } catch (error) {
    return handleDbError(error, res);
  }
});

// Upload endpoints
app.post('/api/upload/image', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Файл не загружен' });
    }

    // Возвращаем путь к файлу относительно /images
    const imagePath = `/images/${req.file.filename}`;
    res.json({ 
      success: true, 
      imagePath: imagePath,
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.size
    });
  } catch (error) {
    console.error('Upload error:', error);
    return res.status(500).json({ error: 'Ошибка при загрузке файла: ' + error.message });
  }
});

// Endpoint для удаления изображения (опционально)
app.delete('/api/upload/image/:filename', async (req, res) => {
  try {
    const { filename } = req.params;
    const filePath = path.join(uploadDir, filename);
    
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      res.json({ success: true, message: 'Файл удален' });
    } else {
      res.status(404).json({ error: 'Файл не найден' });
    }
  } catch (error) {
    return res.status(500).json({ error: 'Ошибка при удалении файла: ' + error.message });
  }
});

// ============================================
// ЭКСПОРТ/ИМПОРТ ДАННЫХ
// ============================================

// Экспорт всех данных (бэкап)
app.get('/api/export/all', async (req, res) => {
  try {
    const result = await callFunction(pool, 'call_export_all_data', []);
    
    // Сохраняем файл на сервере в корне проекта (где папка Курсач)
    // __dirname = KoyrseProgect/server, поэтому ../../ = Курсач/ (корень проекта)
    const exportDir = path.resolve(__dirname, '../../');
    const filename = `backup_${new Date().toISOString().split('T')[0]}.json`;
    const filePath = path.join(exportDir, filename);
    
    // Создаем директорию если не существует
    if (!fs.existsSync(exportDir)) {
      fs.mkdirSync(exportDir, { recursive: true });
    }
    
    fs.writeFileSync(filePath, JSON.stringify(result, null, 2), 'utf8');
    
    // Также отправляем в ответ для скачивания
    res.json({
      ...result,
      savedTo: filePath,
      filename: filename
    });
  } catch (error) {
    return handleDbError(error, res);
  }
});

// Экспорт меню
app.get('/api/export/menuitems', async (req, res) => {
  try {
    console.log('[export] Starting export...');
    
    // Проверяем, что процедура существует
    try {
      const checkProc = await pool.query(`
        SELECT EXISTS (
          SELECT 1 FROM pg_proc p
          JOIN pg_namespace n ON p.pronamespace = n.oid
          WHERE n.nspname = 'public' AND p.proname = 'call_export_menuitems'
        ) as exists
      `);
      
      if (!checkProc.rows[0]?.exists) {
        console.error('[export] Procedure call_export_menuitems does not exist');
        return res.status(500).json({ 
          error: 'Процедура экспорта не найдена в базе данных',
          errorCode: 'PROCEDURE_NOT_FOUND',
          data: []
        });
      }
    } catch (checkError) {
      console.error('[export] Error checking procedure:', checkError);
      // Продолжаем выполнение, возможно процедура есть, но проверка не прошла
    }
    
    let result;
    try {
      result = await callFunction(pool, 'call_export_menuitems', []);
    } catch (callError) {
      console.error('[export] Error calling callFunction:', callError);
      return res.status(500).json({ 
        error: 'Ошибка при вызове процедуры экспорта',
        errorCode: 'EXPORT_ERROR',
        errorDetails: callError.message,
        data: []
      });
    }
    
    // Не выводим весь result в консоль - это замедляет работу при больших данных
    console.log('[export] callFunction completed, result type:', result ? typeof result : 'null');
    
    if (!result) {
      console.error('[export] No result returned from callFunction');
      return res.status(500).json({ 
        error: 'Не удалось получить данные для экспорта',
        errorCode: 'EXPORT_ERROR',
        data: []
      });
    }
    
    // Извлекаем данные из результата
    let data = [];
    if (result.menuitems && Array.isArray(result.menuitems)) {
      data = result.menuitems;
    } else if (Array.isArray(result)) {
      data = result;
    } else if (result.data && Array.isArray(result.data)) {
      data = result.data;
    } else if (result.error_message) {
      console.error('[export] Error message in result:', result.error_message);
      return res.status(400).json({
        error: result.error_message,
        errorCode: 'EXPORT_ERROR',
        data: []
      });
    }
    
    console.log('[export] Extracted data length:', data.length);
    
    // Проверяем, что есть данные
    if (!data || data.length === 0) {
      console.warn('[export] No data to export');
      return res.json({
        data: [],
        message: 'Нет данных для экспорта',
        filename: null
      });
    }
    
    // Сохраняем файл на сервере в корне проекта (где папка Курсач)
    const exportDir = path.resolve(__dirname, '../../');
    const filename = `menuitems_${new Date().toISOString().split('T')[0]}.json`;
    const filePath = path.join(exportDir, filename);
    
    // Создаем директорию если не существует
    if (!fs.existsSync(exportDir)) {
      fs.mkdirSync(exportDir, { recursive: true });
    }
    
    // Сохраняем файл
    const jsonData = JSON.stringify(data, null, 2);
    try {
      fs.writeFileSync(filePath, jsonData, 'utf8');
      console.log('[export] File saved to:', filePath);
    } catch (fileError) {
      console.error('[export] Error saving file:', fileError);
      return res.status(500).json({ 
        error: 'Ошибка при сохранении файла',
        errorCode: 'FILE_SAVE_ERROR',
        data: []
      });
    }
    
    console.log('[export] Sending file, data length:', data.length);
    
    // Для больших файлов (>10000 записей) отдаем файл напрямую через download
    // Это избегает проблем с ERR_EMPTY_RESPONSE при больших JSON ответах
    if (data.length > 10000) {
      console.log('[export] Large file detected, using direct download');
      // Большой файл - используем res.download для автоматической обработки
      return res.download(filePath, filename, (err) => {
        if (err) {
          console.error('[export] Error sending file:', err);
          if (!res.headersSent) {
            res.status(500).json({ 
              error: 'Ошибка при отправке файла',
              errorCode: 'FILE_SEND_ERROR',
              data: []
            });
          }
        } else {
          console.log('[export] File sent successfully via download');
        }
      });
    } else {
      // Маленький файл - отдаем через JSON как раньше
      const responseData = {
        data: data,
        savedTo: filePath,
        filename: filename
      };
      
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.json(responseData);
      console.log('[export] Response sent successfully');
    }
  } catch (error) {
    console.error('[export] Unexpected error:', error);
    // Убеждаемся, что ответ всегда отправляется
    if (!res.headersSent) {
      return handleDbError(error, res);
    } else {
      // Если заголовки уже отправлены, пытаемся отправить ошибку
      try {
        res.status(500).json({ 
          error: 'Ошибка при обработке экспорта',
          errorCode: 'EXPORT_ERROR',
          data: []
        });
      } catch (sendError) {
        console.error('[export] Failed to send error response:', sendError);
      }
    }
  }
});

// Экспорт промокодов
app.get('/api/export/promotions', async (req, res) => {
  try {
    const result = await callFunction(pool, 'call_export_promotions', []);
    const data = result.promotions || [];
    
    // Сохраняем файл на сервере в корне проекта (где папка Курсач)
    const exportDir = path.resolve(__dirname, '../../');
    const filename = `promotions_${new Date().toISOString().split('T')[0]}.json`;
    const filePath = path.join(exportDir, filename);
    
    // Создаем директорию если не существует
    if (!fs.existsSync(exportDir)) {
      fs.mkdirSync(exportDir, { recursive: true });
    }
    
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    
    // Также отправляем в ответ для скачивания
    res.json({
      data: data,
      savedTo: filePath,
      filename: filename
    });
  } catch (error) {
    return handleDbError(error, res);
  }
});

// Импорт меню
app.post('/api/import/menuitems', async (req, res) => {
  try {
    console.log('[import] Received import request');
    const { data, userId } = req.body;
    
    if (!userId) {
      console.error('[import] Missing userId');
      return res.status(401).json({ error: 'Необходима авторизация. Укажите userId в теле запроса' });
    }
    
    if (!data || !Array.isArray(data)) {
      console.error('[import] Invalid data format');
      return res.status(400).json({ error: 'Неверный формат данных. Ожидается массив объектов' });
    }
    
    console.log(`[import] Data received: ${data.length} items`);
    
    // Проверяем размер данных (примерно, через JSON.stringify)
    const dataSize = Buffer.byteLength(JSON.stringify(data), 'utf8');
    const maxSize = 100 * 1024 * 1024; // 100MB
    console.log(`[import] Data size: ${(dataSize / 1024 / 1024).toFixed(2)}MB`);
    
    if (dataSize > maxSize) {
      console.error(`[import] Data too large: ${(dataSize / 1024 / 1024).toFixed(2)}MB`);
      return res.status(413).json({ 
        error: `Размер данных превышает лимит в 100MB. Текущий размер: ${(dataSize / 1024 / 1024).toFixed(2)}MB`,
        errorCode: 'PAYLOAD_TOO_LARGE'
      });
    }
    
    console.log('[import] Calling call_import_menuitems...');
    // Передаем данные - db_helper автоматически преобразует массивы/объекты в JSONB
    const result = await callFunction(pool, 'call_import_menuitems', [userId, data]);
    console.log('[import] Import completed:', result);
    
    if (!result.success) {
      console.error('[import] Import failed:', result.error_message);
      return res.status(400).json({ error: result.error_message });
    }
    
    const responseData = {
      success: true,
      imported: result.imported_count,
      skipped: result.skipped_count,
      message: `Импортировано: ${result.imported_count}, Пропущено: ${result.skipped_count}`
    };
    
    console.log('[import] Sending response:', responseData);
    
    try {
      // Убеждаемся, что заголовки еще не отправлены
      if (!res.headersSent) {
        res.json(responseData);
        console.log('[import] Response sent successfully');
      } else {
        console.error('[import] Headers already sent, cannot send response');
      }
    } catch (sendError) {
      console.error('[import] Error sending response:', sendError);
      // Если не удалось отправить, но заголовки еще не отправлены, пробуем еще раз
      if (!res.headersSent) {
        try {
          res.status(200).json(responseData);
        } catch (retryError) {
          console.error('[import] Failed to send response on retry:', retryError);
        }
      }
    }
  } catch (error) {
    console.error('[import] Unexpected error:', error);
    return handleDbError(error, res);
  }
});

// Импорт промокодов
app.post('/api/import/promotions', async (req, res) => {
  try {
    const { data, userId } = req.body;
    
    if (!userId) {
      return res.status(401).json({ error: 'Необходима авторизация. Укажите userId в теле запроса' });
    }
    
    if (!data || !Array.isArray(data)) {
      return res.status(400).json({ error: 'Неверный формат данных. Ожидается массив объектов' });
    }
    
    // Проверяем размер данных (примерно, через JSON.stringify)
    const dataSize = Buffer.byteLength(JSON.stringify(data), 'utf8');
    const maxSize = 100 * 1024 * 1024; // 100MB
    if (dataSize > maxSize) {
      return res.status(413).json({ 
        error: `Размер данных превышает лимит в 100MB. Текущий размер: ${(dataSize / 1024 / 1024).toFixed(2)}MB`,
        errorCode: 'PAYLOAD_TOO_LARGE'
      });
    }
    
    // Передаем данные - db_helper автоматически преобразует массивы/объекты в JSONB
    const result = await callFunction(pool, 'call_import_promotions', [userId, data]);
    
    if (!result.success) {
      return res.status(400).json({ error: result.error_message });
    }
    
    res.json({
      success: true,
      imported: result.imported_count,
      skipped: result.skipped_count,
      message: `Импортировано: ${result.imported_count}, Пропущено: ${result.skipped_count}`
    });
  } catch (error) {
    return handleDbError(error, res);
  }
});

// Импорт пользователей
app.post('/api/import/users', async (req, res) => {
  try {
    const { data, userId } = req.body;
    
    if (!userId) {
      return res.status(401).json({ error: 'Необходима авторизация. Укажите userId в теле запроса' });
    }
    
    if (!data || !Array.isArray(data)) {
      return res.status(400).json({ error: 'Неверный формат данных. Ожидается массив объектов' });
    }
    
    // Проверяем размер данных (примерно, через JSON.stringify)
    const dataSize = Buffer.byteLength(JSON.stringify(data), 'utf8');
    const maxSize = 100 * 1024 * 1024; // 100MB
    if (dataSize > maxSize) {
      return res.status(413).json({ 
        error: `Размер данных превышает лимит в 100MB. Текущий размер: ${(dataSize / 1024 / 1024).toFixed(2)}MB`,
        errorCode: 'PAYLOAD_TOO_LARGE'
      });
    }
    
    // Передаем данные - db_helper автоматически преобразует массивы/объекты в JSONB
    const result = await callFunction(pool, 'call_import_users', [userId, data]);
    
    if (!result.success) {
      return res.status(400).json({ error: result.error_message });
    }
    
    res.json({
      success: true,
      imported: result.imported_count,
      skipped: result.skipped_count,
      message: `Импортировано: ${result.imported_count}, Пропущено: ${result.skipped_count}`
    });
  } catch (error) {
    return handleDbError(error, res);
  }
});

// Statistics endpoints (только для админов)
app.get('/api/statistics/general', async (req, res) => {
  try {
    const { userId } = req.query;
    
    if (!userId) {
      return res.status(401).json({ error: 'Необходима авторизация. Укажите userId в query параметрах' });
    }
    
    const result = await callFunction(pool, 'call_get_general_statistics', [parseInt(userId)]);
    
    if (!result.success) {
      return res.status(403).json({ error: result.error_message });
    }
    
    res.json(result);
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.get('/api/statistics/sales', async (req, res) => {
  try {
    const { userId, dateFrom, dateTo } = req.query;
    
    if (!userId) {
      return res.status(401).json({ error: 'Необходима авторизация. Укажите userId в query параметрах' });
    }
    
    const dateFromParam = dateFrom ? new Date(dateFrom) : null;
    const dateToParam = dateTo ? new Date(dateTo) : null;
    
    const result = await callFunction(pool, 'call_get_sales_statistics', [
      parseInt(userId),
      dateFromParam,
      dateToParam
    ]);
    
    if (!result.success) {
      return res.status(403).json({ error: result.error_message });
    }
    
    res.json(result);
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.get('/api/statistics/popular-items', async (req, res) => {
  try {
    const { userId, limit, dateFrom, dateTo } = req.query;
    
    if (!userId) {
      return res.status(401).json({ error: 'Необходима авторизация. Укажите userId в query параметрах' });
    }
    
    const limitParam = limit ? parseInt(limit) : 10;
    const dateFromParam = dateFrom ? new Date(dateFrom) : null;
    const dateToParam = dateTo ? new Date(dateTo) : null;
    
    const result = await callFunction(pool, 'call_get_popular_items', [
      parseInt(userId),
      limitParam,
      dateFromParam,
      dateToParam
    ]);
    
    if (!result.success) {
      return res.status(403).json({ error: result.error_message });
    }
    
    res.json(result);
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.get('/api/statistics/users', async (req, res) => {
  try {
    const { userId } = req.query;
    
    if (!userId) {
      return res.status(401).json({ error: 'Необходима авторизация. Укажите userId в query параметрах' });
    }
    
    const result = await callFunction(pool, 'call_get_users_statistics', [parseInt(userId)]);
    
    if (!result.success) {
      return res.status(403).json({ error: result.error_message });
    }
    
    res.json(result);
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.get('/api/statistics/reviews', async (req, res) => {
  try {
    const { userId } = req.query;
    
    if (!userId) {
      return res.status(401).json({ error: 'Необходима авторизация. Укажите userId в query параметрах' });
    }
    
    const result = await callFunction(pool, 'call_get_reviews_statistics', [parseInt(userId)]);
    
    if (!result.success) {
      return res.status(403).json({ error: result.error_message });
    }
    
    res.json(result);
  } catch (error) {
    return handleDbError(error, res);
  }
});

app.get('/api/statistics/promotions', async (req, res) => {
  try {
    const { userId } = req.query;
    
    if (!userId) {
      return res.status(401).json({ error: 'Необходима авторизация. Укажите userId в query параметрах' });
    }
    
    const result = await callFunction(pool, 'call_get_promotions_statistics', [parseInt(userId)]);
    
    if (!result.success) {
      return res.status(403).json({ error: result.error_message });
    }
    
    res.json(result);
  } catch (error) {
    return handleDbError(error, res);
  }
});

// Создание примера файла для импорта
app.get('/api/export/example/:type', async (req, res) => {
  try {
    const { type } = req.params;
    let exampleData = [];
    let filename = '';

    switch (type) {
      case 'menuitems':
        exampleData = [{
          name: 'Пример бургера',
          description: 'Описание бургера',
          price: 15.99,
          imagepath: '/images/burger.jpg',
          fulldescription: 'Полное описание бургера',
          category: 'Бургеры'
        }];
        filename = 'example_menuitems.json';
        break;
      case 'promotions':
        exampleData = [{
          promo_code: 'EXAMPLE2025',
          description: 'Пример промокода',
          discount_type: 'percentage',
          discount_value: 10,
          special_application: null,
          valid_from: new Date().toISOString(),
          valid_to: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          usage_limit: 100,
          min_order_amount: 50,
          active: true
        }];
        filename = 'example_promotions.json';
        break;
      case 'users':
        exampleData = [{
          full_name: 'Иван Иванов',
          email: 'ivan@example.com',
          phone_number: '+1234567890',
          account_type: 'user',
          image_path: null,
          banned: false
        }];
        filename = 'example_users.json';
        break;
      default:
        return res.status(400).json({ error: 'Неверный тип. Используйте: menuitems, promotions, users' });
    }

    // Сохраняем файл на сервере в корне проекта (где папка Курсач)
    const exportDir = path.resolve(__dirname, '../../');
    const filePath = path.join(exportDir, filename);
    
    // Создаем директорию если не существует
    if (!fs.existsSync(exportDir)) {
      fs.mkdirSync(exportDir, { recursive: true });
    }
    
    fs.writeFileSync(filePath, JSON.stringify(exampleData, null, 2), 'utf8');
    
    // Отправляем файл для скачивания
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.json({
      data: exampleData,
      savedTo: filePath,
      filename: filename
    });
  } catch (error) {
    return res.status(500).json({ error: 'Ошибка создания примера файла: ' + error.message });
  }
});

// Middleware для обработки ошибки превышения размера запроса
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large' || err.status === 413 || err.statusCode === 413) {
    return res.status(413).json({ 
      error: 'Размер данных превышает лимит в 100MB',
      errorCode: 'PAYLOAD_TOO_LARGE',
      details: 'Максимальный размер данных для импорта/экспорта: 100MB'
    });
  }
  next(err);
});

const PORT = process.env.SERVER_PORT || 5000;

// Запуск сервера с проверкой подключения к БД
async function startServer() {
  // Проверяем подключение к БД перед запуском сервера
  const dbConnected = await testConnection();
  
  if (!dbConnected) {
    console.error('\n⚠️  WARNING: Database connection failed, but server will start anyway.');
    console.error('   Some endpoints may not work until database is available.\n');
  }

  // Обработка ошибок при запуске сервера
const server = app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`📡 API available at http://localhost:${PORT}/api`);
    console.log(`💚 Health check: http://localhost:${PORT}/api/health`);
    // Увеличиваем таймаут для долгих операций (импорт/экспорт больших данных)
    // По умолчанию Express имеет таймаут 2 минуты, увеличиваем до 2 часов
    server.timeout = 2 * 60 * 60 * 1000; // 2 часа
    server.keepAliveTimeout = 2 * 60 * 60 * 1000; // 2 часа
    console.log(`⏱️  Server timeout set to 2 hours for long operations`);
  }).on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`❌ Port ${PORT} is already in use. Please use a different port.`);
    } else {
      console.error('❌ Server error:', err);
    }
    process.exit(1);
  });
}

// Запускаем сервер
startServer().catch((err) => {
  console.error('❌ Failed to start server:', err);
  process.exit(1);
});

