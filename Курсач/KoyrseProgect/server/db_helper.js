// ============================================
// Helper для работы с БД БЕЗ SELECT в коде
// ============================================
// Использует служебную таблицу function_results
// ============================================

const { v4: uuidv4 } = require('uuid');

/**
 * Вызывает процедуру и получает результат через служебную таблицу
 * @param {Object} pool - Пул подключений PostgreSQL
 * @param {String} procedureName - Имя процедуры (call_*)
 * @param {Array} params - Параметры для процедуры
 * @returns {Promise<Object>} Результат функции
 */
async function callFunction(pool, procedureName, params = []) {
  const sessionId = uuidv4();
  
  try {
    // Вызываем процедуру через CALL (без SELECT из основных таблиц!)
    // Первый параметр - всегда session_id
    const allParams = [sessionId];
    
    // Обрабатываем параметры - для массивов/объектов преобразуем в JSON строку для JSONB
    const processedParams = [];
    const placeholders = ['$1']; // session_id всегда первый
    
    for (let i = 0; i < params.length; i++) {
      const param = params[i];
      // Если это Date объект, преобразуем в ISO строку
      if (param instanceof Date) {
        allParams.push(param.toISOString());
        placeholders.push(`$${allParams.length}::TIMESTAMP`);
      }
      // Если это массив или объект (но не Date), сериализуем в JSON строку
      else if (Array.isArray(param) || (typeof param === 'object' && param !== null)) {
        allParams.push(JSON.stringify(param));
        // Для call_create_order параметр items передается как TEXT, не JSONB
        if (procedureName === 'call_create_order' && i === 3) { // 4-й параметр (после session_id, user_id, total_amount, payment_method)
          placeholders.push(`$${allParams.length}::TEXT`);
        } else {
          placeholders.push(`$${allParams.length}::jsonb`);
        }
      } 
      // Если это null, передаем как есть
      else if (param === null || param === undefined) {
        allParams.push(null);
        placeholders.push(`$${allParams.length}`);
      }
      // Остальные типы передаем как есть
      else { 
        allParams.push(param);
        placeholders.push(`$${allParams.length}`);
      }
    }
    
    console.log(`[db_helper] Calling ${procedureName} with sessionId: ${sessionId}, params count:`, params.length);
    
    // Вызываем процедуру
    const callResult = await pool.query(`CALL ${procedureName}(${placeholders.join(', ')})`, allParams);
    console.log(`[db_helper] Procedure ${procedureName} called successfully`);
    
    // Ждем результат с повторными попытками (максимум 5 попыток, 200ms между попытками)
    let resultData = null;
    const maxRetries = 5;
    const retryDelay = 200;
    
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      if (attempt > 0) {
        await new Promise(resolve => setTimeout(resolve, retryDelay));
      }
      
      const checkResult = await pool.query(
        'SELECT result_data FROM function_results WHERE session_id = $1 AND expires_at > NOW()',
        [sessionId]
      );
      
      if (checkResult.rows && checkResult.rows.length > 0) {
        resultData = checkResult.rows[0].result_data;
        // Удаляем использованный результат
        await pool.query('DELETE FROM function_results WHERE session_id = $1', [sessionId]);
        // Не выводим весь resultData - это замедляет работу при больших данных
        console.log(`[db_helper] Found result on attempt ${attempt + 1}, type:`, resultData ? typeof resultData : 'null');
        break;
      } else {
        console.log(`[db_helper] Attempt ${attempt + 1}/${maxRetries}: No result yet, waiting...`);
      }
    }
    
    // Если результат не найден после всех попыток
    if (!resultData) {
      console.error(`[db_helper] No result found after ${maxRetries} attempts for sessionId: ${sessionId}`);
      
      // Проверяем, может быть процедура выдала ошибку
      const errorCheck = await pool.query(
        'SELECT result_data FROM function_results WHERE session_id = $1',
        [sessionId]
      );
      
      if (errorCheck.rows && errorCheck.rows.length > 0) {
        resultData = errorCheck.rows[0].result_data;
        await pool.query('DELETE FROM function_results WHERE session_id = $1', [sessionId]);
        // Не выводим весь resultData - это замедляет работу при больших данных
        console.log(`[db_helper] Found expired result, type:`, resultData ? typeof resultData : 'null');
      } else {
        return { error_message: 'Результат не получен после вызова процедуры' };
      }
    }
    
    // Проверяем, что resultData существует
    if (!resultData) {
      console.error(`[db_helper] resultData is null/undefined for sessionId: ${sessionId}`);
      return { error_message: 'Результат не получен' };
    }
    
    // Если это пустой JSONB объект {}, это может быть валидным результатом
    // Проверяем только если это действительно пустой объект без свойств
    if (typeof resultData === 'object' && !Array.isArray(resultData)) {
      const keys = Object.keys(resultData);
      // Если объект пустой И нет error_message, это проблема
      if (keys.length === 0) {
        console.error(`[db_helper] Empty result object for sessionId: ${sessionId}`);
        return { error_message: 'Результат не получен' };
      }
      // Если есть только error_message, это нормально - возвращаем как есть
    }
    
    return resultData;
  } catch (error) {
    console.error(`[db_helper] Error calling ${procedureName}:`, error);
    throw error;
  }
}

/**
 * Вызывает процедуру для получения множественных записей (TABLE)
 * Для call_search_menuitems собирает данные из нескольких батчей
 */
async function callFunctionTable(pool, procedureName, params = []) {
  // Специальная обработка для call_search_menuitems - собираем батчи
  if (procedureName === 'call_search_menuitems') {
    const { v4: uuidv4 } = require('uuid');
    const sessionId = uuidv4(); // Генерируем session_id заранее
    
    // Обрабатываем параметры для call_search_menuitems
    // Формат: [search_text, limit, offset]
    const processedParams = [sessionId];
    const placeholders = ['$1']; // session_id всегда первый
    
    for (let i = 0; i < params.length; i++) {
      const param = params[i];
      if (param === null || param === undefined) {
        processedParams.push(null);
        placeholders.push(`$${processedParams.length}`);
      } else {
        processedParams.push(param);
        placeholders.push(`$${processedParams.length}`);
      }
    }
    
    try {
      const startTime = Date.now();
      console.log(`[db_helper] Calling ${procedureName} with sessionId: ${sessionId}, params:`, params);
      
      // Вызываем процедуру с таймаутом (30 секунд)
      const callStartTime = Date.now();
      const callPromise = pool.query(`CALL ${procedureName}(${placeholders.join(', ')})`, processedParams);
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Procedure call timeout after 30 seconds')), 30000);
      });
      
      await Promise.race([callPromise, timeoutPromise]);
      const callDuration = Date.now() - callStartTime;
      console.log(`[db_helper] Procedure ${procedureName} called successfully in ${callDuration}ms`);
      
      // Ждем метаданные с повторными попытками (максимум 10 попыток, 500ms между попытками)
      let metaResult = null;
      const maxMetaRetries = 10;
      const metaRetryDelay = 500;
      
      for (let attempt = 0; attempt < maxMetaRetries; attempt++) {
        if (attempt > 0) {
          await new Promise(resolve => setTimeout(resolve, metaRetryDelay));
        }
        
        metaResult = await pool.query(
          'SELECT result_data FROM function_results WHERE session_id = $1 AND expires_at > NOW()',
          [sessionId]
        );
        
        if (metaResult.rows && metaResult.rows.length > 0) {
          console.log(`[db_helper] Metadata found on attempt ${attempt + 1} for sessionId: ${sessionId}`);
          break;
        } else {
          console.log(`[db_helper] Attempt ${attempt + 1}/${maxMetaRetries}: Waiting for metadata for sessionId: ${sessionId}...`);
        }
      }
      
      if (!metaResult || !metaResult.rows || metaResult.rows.length === 0) {
        console.warn(`[db_helper] No metadata found after ${maxMetaRetries} attempts for sessionId: ${sessionId}`);
        return [];
      }
      
      const metaData = metaResult.rows[0].result_data;
      const totalBatches = metaData.total_batches || 0;
      const allItems = [];
      
      if (totalBatches === 0) {
        // Если нет батчей, возможно данные в одной записи (старый формат или пустой результат)
        console.log(`[db_helper] No batches found for sessionId: ${sessionId}, total_count: ${metaData.total_count || 0}`);
        // Удаляем метаданные
        await pool.query('DELETE FROM function_results WHERE session_id = $1', [sessionId]);
        return [];
      }
      
      console.log(`[db_helper] Collecting ${totalBatches} batches for sessionId: ${sessionId}`);
      
      // Собираем все батчи
      for (let batchNum = 1; batchNum <= totalBatches; batchNum++) {
        const batchSessionId = `${sessionId}_batch_${batchNum}`;
        
        // Получаем батч из БД с повторными попытками
        let batchData = null;
        for (let attempt = 0; attempt < 5; attempt++) {
          if (attempt > 0) {
            await new Promise(resolve => setTimeout(resolve, 200));
          }
          
          const batchResult = await pool.query(
            'SELECT result_data FROM function_results WHERE session_id = $1 AND expires_at > NOW()',
            [batchSessionId]
          );
          
          if (batchResult.rows && batchResult.rows.length > 0) {
            batchData = batchResult.rows[0].result_data;
            break;
          }
        }
        
        if (batchData && batchData.items && Array.isArray(batchData.items)) {
          allItems.push(...batchData.items);
          console.log(`[db_helper] Batch ${batchNum}/${totalBatches}: ${batchData.items.length} items (total: ${allItems.length})`);
        } else {
          console.warn(`[db_helper] Failed to get batch ${batchNum} for sessionId: ${sessionId}`);
        }
        
        // Удаляем использованный батч
        await pool.query('DELETE FROM function_results WHERE session_id = $1', [batchSessionId]);
      }
      
      // Удаляем метаданные
      await pool.query('DELETE FROM function_results WHERE session_id = $1', [sessionId]);
      
      console.log(`[db_helper] Collected ${allItems.length} items from ${totalBatches} batches`);
      return allItems;
    } catch (error) {
      console.error(`[db_helper] Error calling ${procedureName}:`, error);
      // Если произошла ошибка, пытаемся очистить результаты для этого session_id
      try {
        await pool.query('DELETE FROM function_results WHERE session_id LIKE $1', [`${sessionId}%`]);
      } catch (cleanupError) {
        console.error(`[db_helper] Error cleaning up function_results:`, cleanupError);
      }
      throw error;
    }
  }
  
  // Для других процедур - стандартная обработка
  const result = await callFunction(pool, procedureName, params);
  
  if (result.error) {
    return [];
  }
  
  const possibleKeys = ['reviews', 'users', 'orders', 'items', 'promotions'];
  for (const key of possibleKeys) {
    if (result[key] && Array.isArray(result[key])) {
      return result[key];
    }
  }
  
  // Если не нашли, пробуем первый ключ
  const key = Object.keys(result)[0];
  if (key && Array.isArray(result[key])) {
    return result[key];
  }
  
  return [];
}

module.exports = {
  callFunction,
  callFunctionTable,
};

