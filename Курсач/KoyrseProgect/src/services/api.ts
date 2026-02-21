// Базовый URL для API - используем proxy из vite.config.ts
const API_BASE = '/api';

// Вспомогательная функция для обработки ошибок
const handleResponse = async (res: Response) => {
  if (!res.ok) {
    let error;
    try {
      error = await res.json();
    } catch {
      error = { error: `HTTP ${res.status}: ${res.statusText}` };
    }
    throw error;
  }
  return res.json();
};

// Функция для обработки сетевых ошибок
const handleNetworkError = (error: any, defaultMessage: string) => {
  // Проверяем различные варианты ошибок подключения
  const isConnectionError = 
    error.message?.includes('Failed to fetch') || 
    error.message?.includes('NetworkError') ||
    error.message?.includes('ECONNREFUSED') ||
    error.message?.includes('ERR_CONNECTION_REFUSED') ||
    error.code === 'ECONNREFUSED' ||
    error.code === 'ERR_CONNECTION_REFUSED' ||
    (error.error && typeof error.error === 'string' && error.error.includes('ECONNREFUSED'));
    
  if (isConnectionError) {
    throw { 
      error: '❌ Сервер недоступен!\n\nУбедитесь, что сервер запущен на порту 5000.\n\nЗапустите в отдельном терминале:\nnpm run server\n\nЗатем обновите страницу.',
      code: 'SERVER_UNAVAILABLE'
    };
  }
  throw error;
};

export const api = {
  // Auth
  login: async (login: string, password: string) => {
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login, password }),
      });
      
      // Для ошибок аутентификации (400, 401) возвращаем ошибку напрямую, не как сетевую
      if (!res.ok) {
        let error;
        try {
          error = await res.json();
        } catch {
          error = { error: `HTTP ${res.status}: ${res.statusText}` };
        }
        // Если это ошибка аутентификации, возвращаем её как есть
        if (res.status === 400 || res.status === 401) {
          return error;
        }
        // Для других ошибок пробрасываем дальше
        throw error;
      }
      
      return await res.json();
    } catch (error: any) {
      // Проверяем, это уже обработанная ошибка (с полем error) или сетевая ошибка
      if (error?.error) {
        // Это уже обработанная ошибка от сервера, возвращаем как есть
        return error;
      }
      // Это сетевая ошибка, обрабатываем через handleNetworkError
      return handleNetworkError(error, 'Не удалось подключиться к серверу');
    }
  },

  register: async (data: {
    fullName: string;
    phoneNumber: string;
    email: string;
    password: string;
    accountType?: string;
  }) => {
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return await handleResponse(res);
    } catch (error: any) {
      return handleNetworkError(error, 'Не удалось подключиться к серверу');
    }
  },

  changePassword: async (userId: number, password: string) => {
    const res = await fetch(`${API_BASE}/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, password }),
    });
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  // Menu
  getMenuItems: async (search?: string, limit: number = 1000, offset: number = 0) => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    params.append('limit', limit.toString());
    params.append('offset', offset.toString());
    
    const queryString = params.toString();
    const url = `${API_BASE}/menu${queryString ? `?${queryString}` : ''}`;
    console.log(`[api] getMenuItems: search=${search || 'all'}, limit=${limit}, offset=${offset}, URL=${url}`);
    
    // Увеличиваем таймаут до 60 секунд для больших запросов
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);
    
    try {
      const res = await fetch(url, {
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!res.ok) {
        const error = await res.json().catch(() => ({ error: `HTTP ${res.status}: ${res.statusText}` }));
        throw error;
      }
      
      const data = await res.json();
      
      // Валидация ответа
      if (!Array.isArray(data)) {
        console.error('[api] getMenuItems: получен невалидный ответ, ожидается массив');
        throw { error: 'Неверный формат ответа от сервера', errorCode: 'INVALID_RESPONSE' };
      }
      
      console.log(`[api] getMenuItems response: ${data.length} items`);
      return data;
    } catch (error: any) {
      clearTimeout(timeoutId);
      
      if (error.name === 'AbortError') {
        throw { error: 'Превышено время ожидания ответа от сервера (60 секунд)', errorCode: 'TIMEOUT_ERROR' };
      }
      
      if (error.message?.includes('Failed to fetch') || error.message?.includes('ERR_EMPTY_RESPONSE')) {
        throw { error: 'Сервер не ответил. Возможно, проблема с подключением или сервер перегружен.', errorCode: 'EMPTY_RESPONSE' };
      }
      
      throw error;
    }
  },

  addMenuItem: async (data: {
    name: string;
    description: string;
    price: number;
    imagePath: string;
    fullDescription: string;
    category: string;
    userId?: number;
  }) => {
    const res = await fetch(`${API_BASE}/menu`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  updateMenuItem: async (id: number, data: {
    name: string;
    description: string;
    price: number;
    imagePath: string;
    fullDescription: string;
    category: string;
    userId?: number;
  }) => {
    const res = await fetch(`${API_BASE}/menu/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  // Users
  getUsers: async () => {
    const res = await fetch(`${API_BASE}/users`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  updateUser: async (id: number, data: Partial<any>) => {
    const res = await fetch(`${API_BASE}/users/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  createUser: async (data: any) => {
    const res = await fetch(`${API_BASE}/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  banUser: async (id: number, banned: boolean) => {
    const res = await fetch(`${API_BASE}/users/${id}/ban`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ banned }),
    });
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  // Orders
  getOrders: async (userId?: number) => {
    const res = await fetch(`${API_BASE}/orders${userId ? `?userId=${userId}` : ''}`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  getOrderItems: async (orderId: number) => {
    const res = await fetch(`${API_BASE}/orders/${orderId}/items`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  createOrder: async (data: any) => {
    const res = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  updateOrderStatus: async (id: number, status: string) => {
    const res = await fetch(`${API_BASE}/orders/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  // Promotions
  getPromotions: async () => {
    const res = await fetch(`${API_BASE}/promotions`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  getPromotionByCode: async (code: string) => {
    const res = await fetch(`${API_BASE}/promotions/${code}`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  updatePromotion: async (id: number, data: any) => {
    const res = await fetch(`${API_BASE}/promotions/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  // Reviews
  getReviews: async (search?: string) => {
    const res = await fetch(`${API_BASE}/reviews${search ? `?search=${encodeURIComponent(search)}` : ''}`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  getReviewsByMenuItem: async (menuItemId: number) => {
    const res = await fetch(`${API_BASE}/reviews/item/${menuItemId}`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  addReview: async (data: {
    userId: number;
    menuItemId: number;
    rating: number;
    reviewText: string;
  }) => {
    const res = await fetch(`${API_BASE}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  getUserReviews: async (userId: number) => {
    const res = await fetch(`${API_BASE}/reviews/user/${userId}`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  updateReview: async (reviewId: number, data: {
    userId: number;
    rating: number;
    reviewText: string;
  }) => {
    const res = await fetch(`${API_BASE}/reviews/${reviewId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  deleteReview: async (reviewId: number, userId: number) => {
    const res = await fetch(`${API_BASE}/reviews/${reviewId}?userId=${userId}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  getMenuItemsForSelect: async () => {
    const res = await fetch(`${API_BASE}/menu-items`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  // Upload
  uploadImage: async (file: File) => {
    try {
      const formData = new FormData();
      formData.append('image', file);
      
      const res = await fetch(`${API_BASE}/upload/image`, {
        method: 'POST',
        body: formData,
      });
      return await handleResponse(res);
    } catch (error: any) {
      return handleNetworkError(error, 'Не удалось загрузить изображение');
    }
  },

  // Export/Import
  exportAllData: async () => {
    const res = await fetch(`${API_BASE}/export/all`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  exportMenuItems: async () => {
    try {
      // Создаем AbortController для таймаута (5 минут для больших файлов)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5 * 60 * 1000); // 5 минут
      
      try {
        const res = await fetch(`${API_BASE}/export/menuitems`, {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
          },
          signal: controller.signal,
        });
        
        clearTimeout(timeoutId);
        
        // Проверяем статус ответа
        if (!res.ok) {
          let error;
          try {
            const errorText = await res.text();
            try {
              error = JSON.parse(errorText);
            } catch {
              error = { error: `HTTP ${res.status}: ${res.statusText}`, details: errorText };
            }
          } catch (parseError) {
            error = { error: `HTTP ${res.status}: ${res.statusText}` };
          }
          throw error;
        }
        
        // Проверяем, это файл или JSON
        const contentType = res.headers.get('content-type') || '';
        const contentDisposition = res.headers.get('content-disposition') || '';
        const fileName = res.headers.get('x-file-name') || `menuitems_${new Date().toISOString().split('T')[0]}.json`;
        const filePath = res.headers.get('x-file-path') || '';
        
        // Если это файл (большой ответ через res.download), читаем как blob
        if (contentDisposition.includes('attachment')) {
          // Для больших файлов читаем как blob и создаем download ссылку
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName || contentDisposition.match(/filename="?([^"]+)"?/)?.[1] || `menuitems_${new Date().toISOString().split('T')[0]}.json`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          
          // Возвращаем информацию о файле
          return {
            data: [],
            filename: a.download,
            savedTo: filePath,
            downloaded: true
          };
        }
        
        // Обычный JSON ответ
        let result;
        try {
          const responseText = await res.text();
          if (!responseText || responseText.trim() === '') {
            throw { error: 'Пустой ответ от сервера', errorCode: 'EMPTY_RESPONSE' };
          }
          
          try {
            result = JSON.parse(responseText);
          } catch (parseError) {
            // Не выводим весь responseText - это замедляет работу при больших данных
            console.error('[api] Failed to parse JSON response:', parseError);
            throw { 
              error: 'Ошибка парсинга ответа от сервера', 
              errorCode: 'PARSE_ERROR',
              details: parseError instanceof Error ? parseError.message : String(parseError)
            };
          }
        } catch (textError: any) {
          // Если это уже наша ошибка, пробрасываем дальше
          if (textError.errorCode) {
            throw textError;
          }
          throw { 
            error: 'Ошибка при чтении ответа от сервера', 
            errorCode: 'READ_ERROR',
            details: textError.message || String(textError)
          };
        }
        
        // Проверяем наличие данных
        if (!result || (!result.data && !result.menuitems)) {
          // Если это пустой массив, это нормально
          if (result && result.data && Array.isArray(result.data) && result.data.length === 0) {
            return result;
          }
          if (result && result.menuitems && Array.isArray(result.menuitems) && result.menuitems.length === 0) {
            return result;
          }
          throw { error: 'Нет данных для экспорта', errorCode: 'NO_DATA' };
        }
        
        // Возвращаем data если есть, иначе весь результат
        return result.data || result.menuitems || result;
        } catch (fetchError: any) {
          clearTimeout(timeoutId);
          
          // Проверяем, это таймаут или другая ошибка
          if (fetchError.name === 'AbortError') {
            throw { 
              error: 'Превышено время ожидания ответа от сервера. Файл может быть слишком большим.',
              errorCode: 'TIMEOUT_ERROR'
            };
          }
          throw fetchError;
        }
    } catch (error: any) {
      // Различаем сетевые ошибки и ошибки обработки
      if (error instanceof TypeError && error.message === 'Failed to fetch') {
        console.error('[api] Network error - server may be down or unreachable');
        throw { 
          error: 'Не удалось подключиться к серверу. Проверьте, что сервер запущен.',
          errorCode: 'NETWORK_ERROR',
          originalError: error.message
        };
      }
      
      // Если это уже обработанная ошибка, пробрасываем дальше
      if (error.errorCode) {
        throw error;
      }
      
      console.error('[api] Export error:', error);
      throw error;
    }
  },

  exportPromotions: async () => {
    const res = await fetch(`${API_BASE}/export/promotions`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    const result = await res.json();
    // Возвращаем data если есть, иначе весь результат
    return result.data ? result : result;
  },

  importMenuItems: async (data: any[], userId: number) => {
    // Проверяем размер данных на клиенте (примерно)
    const dataSize = new Blob([JSON.stringify({ data, userId })]).size;
    const maxSize = 100 * 1024 * 1024; // 100MB
    if (dataSize > maxSize) {
      throw { 
        error: `Размер данных превышает лимит в 100MB. Текущий размер: ${(dataSize / 1024 / 1024).toFixed(2)}MB`,
        errorCode: 'PAYLOAD_TOO_LARGE'
      };
    }
    
    // Создаем AbortController для таймаута (60 минут для больших импортов)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60 * 60 * 1000); // 60 минут
    
    try {
      console.log('[api] Starting import request, data length:', data.length);
      const res = await fetch(`${API_BASE}/import/menuitems`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data, userId }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      console.log('[api] Import request completed, status:', res.status, res.statusText);
      
      if (!res.ok) {
        let error;
        try {
          const errorText = await res.text();
          try {
            error = JSON.parse(errorText);
          } catch {
            error = { error: `HTTP ${res.status}: ${res.statusText}`, details: errorText };
          }
        } catch {
          error = { error: `HTTP ${res.status}: ${res.statusText}` };
        }
        throw error;
      }
      
      // Читаем ответ как текст, затем парсим (более надежно)
      console.log('[api] Reading response text...');
      const responseText = await res.text();
      console.log('[api] Response text length:', responseText?.length || 0);
      
      if (!responseText || responseText.trim() === '') {
        console.error('[api] Empty response from server');
        throw { error: 'Пустой ответ от сервера', errorCode: 'EMPTY_RESPONSE' };
      }
      
      try {
        const parsed = JSON.parse(responseText);
        console.log('[api] Response parsed successfully:', parsed);
        return parsed;
      } catch (parseError) {
        console.error('[api] Failed to parse import response:', parseError);
        console.error('[api] Response text (first 500 chars):', responseText.substring(0, 500));
        throw { 
          error: 'Ошибка парсинга ответа от сервера', 
          errorCode: 'PARSE_ERROR',
          details: parseError instanceof Error ? parseError.message : String(parseError)
        };
      }
    } catch (error: any) {
      clearTimeout(timeoutId);
      
      // Обрабатываем различные типы ошибок
      if (error.name === 'AbortError') {
        throw { 
          error: 'Превышено время ожидания ответа от сервера (60 минут). Импорт может быть слишком большим или сервер перегружен.',
          errorCode: 'TIMEOUT_ERROR'
        };
      }
      
      // Сетевые ошибки
      if (error instanceof TypeError && error.message === 'Failed to fetch') {
        throw { 
          error: 'Не удалось подключиться к серверу. Проверьте, что сервер запущен и доступен.',
          errorCode: 'NETWORK_ERROR',
          originalError: error.message
        };
      }
      
      // Если это уже обработанная ошибка, пробрасываем дальше
      if (error.errorCode) {
        throw error;
      }
      
      throw error;
    }
  },

  importPromotions: async (data: any[], userId: number) => {
    // Проверяем размер данных на клиенте (примерно)
    const dataSize = new Blob([JSON.stringify({ data, userId })]).size;
    const maxSize = 100 * 1024 * 1024; // 100MB
    if (dataSize > maxSize) {
      throw { 
        error: `Размер данных превышает лимит в 100MB. Текущий размер: ${(dataSize / 1024 / 1024).toFixed(2)}MB`,
        errorCode: 'PAYLOAD_TOO_LARGE'
      };
    }
    
    // Создаем AbortController для таймаута (60 минут для больших импортов)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60 * 60 * 1000); // 60 минут
    
    try {
      const res = await fetch(`${API_BASE}/import/promotions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data, userId }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      
      if (!res.ok) {
        let error;
        try {
          error = await res.json();
        } catch {
          error = { error: `HTTP ${res.status}: ${res.statusText}` };
        }
        throw error;
      }
      return res.json();
    } catch (error: any) {
      clearTimeout(timeoutId);
      
      // Обрабатываем различные типы ошибок
      if (error.name === 'AbortError') {
        throw { 
          error: 'Превышено время ожидания ответа от сервера (60 минут). Импорт может быть слишком большим или сервер перегружен.',
          errorCode: 'TIMEOUT_ERROR'
        };
      }
      
      // Сетевые ошибки
      if (error instanceof TypeError && error.message === 'Failed to fetch') {
        throw { 
          error: 'Не удалось подключиться к серверу. Проверьте, что сервер запущен и доступен.',
          errorCode: 'NETWORK_ERROR',
          originalError: error.message
        };
      }
      
      // Если это уже обработанная ошибка, пробрасываем дальше
      if (error.errorCode) {
        throw error;
      }
      
      throw error;
    }
  },

  importUsers: async (data: any[], userId: number) => {
    // Проверяем размер данных на клиенте (примерно)
    const dataSize = new Blob([JSON.stringify({ data, userId })]).size;
    const maxSize = 100 * 1024 * 1024; // 100MB
    if (dataSize > maxSize) {
      throw { 
        error: `Размер данных превышает лимит в 100MB. Текущий размер: ${(dataSize / 1024 / 1024).toFixed(2)}MB`,
        errorCode: 'PAYLOAD_TOO_LARGE'
      };
    }
    
    // Создаем AbortController для таймаута (60 минут для больших импортов)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60 * 60 * 1000); // 60 минут
    
    try {
      const res = await fetch(`${API_BASE}/import/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data, userId }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      
      if (!res.ok) {
        let error;
        try {
          error = await res.json();
        } catch {
          error = { error: `HTTP ${res.status}: ${res.statusText}` };
        }
        throw error;
      }
      return res.json();
    } catch (error: any) {
      clearTimeout(timeoutId);
      
      // Обрабатываем различные типы ошибок
      if (error.name === 'AbortError') {
        throw { 
          error: 'Превышено время ожидания ответа от сервера (60 минут). Импорт может быть слишком большим или сервер перегружен.',
          errorCode: 'TIMEOUT_ERROR'
        };
      }
      
      // Сетевые ошибки
      if (error instanceof TypeError && error.message === 'Failed to fetch') {
        throw { 
          error: 'Не удалось подключиться к серверу. Проверьте, что сервер запущен и доступен.',
          errorCode: 'NETWORK_ERROR',
          originalError: error.message
        };
      }
      
      // Если это уже обработанная ошибка, пробрасываем дальше
      if (error.errorCode) {
        throw error;
      }
      
      throw error;
    }
  },

  // Создание примера файла для импорта
  createExampleFile: async (type: 'menuitems' | 'promotions' | 'users') => {
    const res = await fetch(`${API_BASE}/export/example/${type}`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  // Statistics (только для админов)
  getGeneralStatistics: async (userId: number) => {
    const res = await fetch(`${API_BASE}/statistics/general?userId=${userId}`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  getSalesStatistics: async (userId: number, dateFrom?: string, dateTo?: string) => {
    const params = new URLSearchParams({ userId: userId.toString() });
    if (dateFrom) params.append('dateFrom', dateFrom);
    if (dateTo) params.append('dateTo', dateTo);
    const res = await fetch(`${API_BASE}/statistics/sales?${params}`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  getPopularItems: async (userId: number, limit?: number, dateFrom?: string, dateTo?: string) => {
    const params = new URLSearchParams({ userId: userId.toString() });
    if (limit) params.append('limit', limit.toString());
    if (dateFrom) params.append('dateFrom', dateFrom);
    if (dateTo) params.append('dateTo', dateTo);
    const res = await fetch(`${API_BASE}/statistics/popular-items?${params}`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  getUsersStatistics: async (userId: number) => {
    const res = await fetch(`${API_BASE}/statistics/users?userId=${userId}`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  getReviewsStatistics: async (userId: number) => {
    const res = await fetch(`${API_BASE}/statistics/reviews?userId=${userId}`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },

  getPromotionsStatistics: async (userId: number) => {
    const res = await fetch(`${API_BASE}/statistics/promotions?userId=${userId}`);
    if (!res.ok) {
      const error = await res.json();
      throw error;
    }
    return res.json();
  },
};

