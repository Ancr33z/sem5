// ============================================
// Скрипт для инициализации базы данных
// ============================================
// Использование: node database/init_db.js
// ============================================

const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'your_database',
  password: process.env.DB_PASSWORD || '',
  port: process.env.DB_PORT || 5432,
});

async function executeSQL(sql, description = '') {
  if (description) console.log(description);
  
  // Удаляем пустые строки и комментарии, оставляем только валидный SQL
  const cleanedSQL = sql
    .trim()
    .split('\n')
    .filter(line => {
      const trimmed = line.trim();
      // Пропускаем пустые строки и однострочные комментарии
      return trimmed && !trimmed.startsWith('--') && trimmed !== '';
    })
    .join('\n')
    .trim();
  
  if (!cleanedSQL) {
    return; // Пропускаем пустые блоки
  }
  
  // Пропускаем команды, которые состоят только из комментариев
  const withoutComments = cleanedSQL
    .split('\n')
    .filter(line => {
      const trimmed = line.trim();
      return trimmed && !trimmed.startsWith('--');
    })
    .join('\n')
    .trim();
  
  if (!withoutComments) {
    return; // Пропускаем команды только с комментариями
  }
  
  try {
    await pool.query(withoutComments);
    return true;
  } catch (error) {
    console.error(`❌ Ошибка: ${error.message}`);
    // Выводим первые 500 символов SQL для отладки
    if (cleanedSQL.length > 500) {
      console.error(`SQL (первые 500 символов): ${cleanedSQL.substring(0, 500)}...`);
    } else {
      console.error(`SQL: ${cleanedSQL}`);
    }
    throw error;
  }
}

async function executeSQLFile(filePath) {
  const fullPath = path.join(__dirname, 'sql', filePath);
  if (!fs.existsSync(fullPath)) {
    console.log(`⚠️  Файл ${filePath} не найден, пропускаем`);
    return;
  }
  
  const sql = fs.readFileSync(fullPath, 'utf8');
  console.log(`📄 Выполняется: ${filePath}`);
  
  // Удаляем команды psql (\i, \echo) - они не работают в Node.js
  const cleanedSQL = sql
    .replace(/\\i\s+[^\n]+/g, '') // Удаляем \i команды
    .replace(/\\echo\s+'[^']*'/g, '') // Удаляем \echo команды
    .replace(/\\echo\s+""/g, '') // Удаляем пустые \echo
    .replace(/\\echo\s+''/g, '') // Удаляем пустые \echo
    .trim();
  
  if (!cleanedSQL) {
    console.log(`⚠️  Файл ${filePath} пуст после очистки, пропускаем`);
    return;
  }
  
  try {
    // Разбиваем на отдельные команды и выполняем по очереди
    const commands = splitSQLCommands(cleanedSQL);
    let successCount = 0;
    
    for (const cmd of commands) {
      const trimmedCmd = cmd.trim();
      if (trimmedCmd) {
        try {
          await pool.query(trimmedCmd);
          successCount++;
        } catch (cmdError) {
          // Выводим информацию об ошибке для конкретной команды
          console.error(`❌ Ошибка в команде из ${filePath}:`, cmdError.message);
          // Выводим первые 200 символов проблемной команды
          const cmdPreview = trimmedCmd.length > 200 
            ? trimmedCmd.substring(0, 200) + '...' 
            : trimmedCmd;
          console.error(`Проблемная команда: ${cmdPreview}`);
          throw cmdError;
        }
      }
    }
    
    console.log(`✅ ${filePath} выполнен успешно (${successCount} команд)\n`);
  } catch (error) {
    console.error(`❌ Ошибка в ${filePath}:`, error.message);
    throw error;
  }
}

async function processInitSQL(initSQL) {
  // Разбиваем SQL на блоки по командам \i
  const lines = initSQL.split('\n');
  let currentBlock = [];
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmedLine = line.trim();
    
    // Обрабатываем команду \echo (выводим сообщение)
    const echoMatch = line.match(/\\echo\s+['"](.*?)['"]/);
    if (echoMatch) {
      console.log(echoMatch[1]);
      continue;
    }
    
    // Пропускаем пустые \echo и комментарии
    if (trimmedLine.match(/\\echo\s+["']{2}/) || trimmedLine.startsWith('--')) {
      continue;
    }
    
    // Проверяем команду \i
    const includeMatch = line.match(/\\i\s+sql\/(.+)/);
    if (includeMatch) {
      // Выполняем накопленный SQL блок
      if (currentBlock.length > 0) {
        const sqlBlock = currentBlock.join('\n');
        // Удаляем команды \echo (уже обработаны выше)
        const cleanedSQL = sqlBlock
          .replace(/\\echo\s+['"](.*?)['"]/g, '')
          .replace(/\\echo\s+""/g, '')
          .replace(/\\echo\s+''/g, '')
          .replace(/\\echo[^\n]*/g, '')
          .trim();
        
        if (cleanedSQL) {
          // Разбиваем на отдельные команды по точкам с запятой (с учетом строковых литералов)
          const commands = splitSQLCommands(cleanedSQL);
          for (const cmd of commands) {
            if (cmd.trim()) {
              await executeSQL(cmd);
            }
          }
        }
        currentBlock = [];
      }
      
      // Выполняем включенный файл
      const fileName = includeMatch[1].trim();
      await executeSQLFile(fileName);
      continue;
    }
    
    // Добавляем строку в текущий блок (если это не \echo и не комментарий)
    if (!trimmedLine.startsWith('\\echo') && !trimmedLine.startsWith('--')) {
      currentBlock.push(line);
    }
  }
  
  // Выполняем последний блок
  if (currentBlock.length > 0) {
    const sqlBlock = currentBlock.join('\n');
    const cleanedSQL = sqlBlock
      .replace(/\\echo\s+['"](.*?)['"]/g, '')
      .replace(/\\echo\s+""/g, '')
      .replace(/\\echo\s+''/g, '')
      .replace(/\\echo[^\n]*/g, '')
      .trim();
    
    if (cleanedSQL) {
      const commands = splitSQLCommands(cleanedSQL);
      for (const cmd of commands) {
        if (cmd.trim()) {
          await executeSQL(cmd);
        }
      }
    }
  }
}

// Функция для разбиения SQL на отдельные команды с учетом строковых литералов
function splitSQLCommands(sql) {
  const commands = [];
  let currentCommand = '';
  let inString = false;
  let stringChar = null;
  let inDollarQuote = false;
  let dollarTag = '';
  let inComment = false; // Многострочный комментарий /* */
  let i = 0;
  
  while (i < sql.length) {
    const char = sql[i];
    const nextChar = i + 1 < sql.length ? sql[i + 1] : null;
    
    // Обработка многострочных комментариев /* */
    if (!inString && !inDollarQuote && !inComment && char === '/' && nextChar === '*') {
      inComment = true;
      i++; // Пропускаем *
      // Не добавляем комментарий в команду
    } else if (inComment && char === '*' && nextChar === '/') {
      inComment = false;
      i++; // Пропускаем /
      // Не добавляем комментарий в команду
    } else if (inComment) {
      // Пропускаем содержимое комментария
      i++;
      continue;
    }
    
    // Обработка dollar-quoted strings ($$ или $tag$)
    if (!inString && !inDollarQuote && !inComment && char === '$') {
      // Ищем закрывающий $ для определения тега
      let j = i + 1;
      while (j < sql.length && sql[j] !== '$') {
        j++;
      }
      if (j < sql.length) {
        dollarTag = sql.substring(i, j + 1); // Включая оба $
        inDollarQuote = true;
        currentCommand += dollarTag;
        i = j; // Переходим к позиции после открывающего тега
      } else {
        currentCommand += char;
      }
    } else if (inDollarQuote) {
      // Проверяем, не конец ли это dollar-quoted string
      const remaining = sql.substring(i);
      if (remaining.startsWith(dollarTag)) {
        currentCommand += dollarTag;
        i += dollarTag.length - 1; // -1 потому что в конце цикла будет i++
        inDollarQuote = false;
        dollarTag = '';
      } else {
        currentCommand += char;
      }
    } else if (!inString && !inDollarQuote && !inComment && (char === "'" || char === '"')) {
      // Обработка обычных строковых литералов
      inString = true;
      stringChar = char;
      currentCommand += char;
    } else if (inString && char === stringChar) {
      // Экранированные кавычки
      if (nextChar === stringChar) {
        currentCommand += char + nextChar;
        i++; // Пропускаем следующую кавычку
      } else {
        inString = false;
        stringChar = null;
        currentCommand += char;
      }
    } else if (!inString && !inDollarQuote && !inComment && char === ';') {
      // Конец команды (только если не в строке, не в dollar-quote и не в комментарии)
      currentCommand += char;
      const trimmed = currentCommand.trim();
      if (trimmed) {
        commands.push(trimmed);
      }
      currentCommand = '';
    } else if (!inComment) {
      // Добавляем символ только если не в комментарии
      currentCommand += char;
    }
    
    i++;
  }
  
  // Добавляем последнюю команду, если она есть
  const trimmed = currentCommand.trim();
  if (trimmed) {
    commands.push(trimmed);
  }
  
  return commands;
}

async function initDatabase() {
  console.log('========================================');
  console.log('НАЧАЛО ИНИЦИАЛИЗАЦИИ БАЗЫ ДАННЫХ');
  console.log('========================================\n');
  
  try {
    // Читаем главный скрипт инициализации
    const initSQL = fs.readFileSync(path.join(__dirname, 'sql', 'init_database.sql'), 'utf8');
    
    // Выполняем весь скрипт последовательно, обрабатывая команды \i
    await processInitSQL(initSQL);
    
    // Оптимизация (если есть)
    const optimizePath = path.join(__dirname, 'sql', 'optimize_for_scale.sql');
    if (fs.existsSync(optimizePath)) {
      console.log('\n5. Применение оптимизаций...');
      await executeSQLFile('optimize_for_scale.sql');
      console.log('   ✓ Оптимизации применены\n');
    }
    
    console.log('========================================');
    console.log('ИНИЦИАЛИЗАЦИЯ БАЗЫ ДАННЫХ ЗАВЕРШЕНА');
    console.log('========================================\n');
    console.log('✓ Все таблицы созданы');
    console.log('✓ Все функции и процедуры установлены');
    console.log('✓ Все индексы и триггеры настроены');
    console.log('✓ Роли и права доступа созданы');
    console.log('✓ Полнотекстовый поиск настроен');
    console.log('✓ Экспорт/импорт данных готов\n');
    console.log('База данных готова к использованию!\n');
    
  } catch (error) {
    console.error('\n❌ ОШИБКА ИНИЦИАЛИЗАЦИИ:', error.message);
    if (error.stack) {
      console.error('Stack:', error.stack);
    }
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Запуск
initDatabase();