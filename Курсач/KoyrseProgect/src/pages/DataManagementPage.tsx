import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppSelector } from '../store/hooks';
import { api } from '../services/api';
import Navigation from '../components/Navigation';

const DataManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const currentUser = useAppSelector((state) => state.user.currentUser);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importType, setImportType] = useState<'menuitems' | 'promotions' | 'users'>('menuitems');

  if (!currentUser || currentUser.accountType !== 'admin') {
    return (
      <div style={{ minHeight: '100vh', background: '#A4BA91' }}>
        <Navigation />
        <div style={{ padding: '40px', textAlign: 'center', color: 'white' }}>
          <h1>Доступ запрещен</h1>
          <p>Только администраторы могут управлять данными</p>
        </div>
      </div>
    );
  }

  const handleExport = async (type: 'all' | 'menuitems' | 'promotions') => {
    setLoading(true);
    setMessage(null);
    try {
      let response;
      let filename;
      let data;

      switch (type) {
        case 'all':
          response = await api.exportAllData();
          data = response;
          filename = response.filename || `backup_${new Date().toISOString().split('T')[0]}.json`;
          break;
        case 'menuitems':
          response = await api.exportMenuItems();
          // Если файл уже скачался автоматически (большой файл)
          if (response.downloaded) {
            data = response.data || [];
            filename = response.filename || `menuitems_${new Date().toISOString().split('T')[0]}.json`;
            // Файл уже скачался, просто показываем сообщение
            const savedPath = response.savedTo ? `\nСохранено на сервере: ${response.savedTo}` : '';
            setMessage({ type: 'success', text: `Файл ${filename} успешно скачан${savedPath}` });
            setLoading(false);
            return;
          }
          // Обычный ответ - обрабатываем как раньше
          data = response.data || response;
          filename = response.filename || `menuitems_${new Date().toISOString().split('T')[0]}.json`;
          break;
        case 'promotions':
          response = await api.exportPromotions();
          data = response.data || response;
          filename = response.filename || `promotions_${new Date().toISOString().split('T')[0]}.json`;
          break;
      }

      // Создаем и скачиваем файл
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      const savedPath = response.savedTo ? `\nСохранено на сервере: ${response.savedTo}` : '';
      setMessage({ type: 'success', text: `Данные успешно экспортированы в ${filename}${savedPath}` });
    } catch (err: any) {
      console.error('[DataManagement] Export error:', err);
      
      // Формируем детальное сообщение об ошибке
      let errorMessage = 'Ошибка экспорта';
      
      if (err.error) {
        errorMessage = err.error;
      } else if (err.message) {
        errorMessage = err.message;
      }
      
      // Добавляем код ошибки если есть
      if (err.errorCode) {
        errorMessage += ` (${err.errorCode})`;
      }
      
      // Добавляем детали если есть
      if (err.details) {
        errorMessage += `: ${err.details}`;
      }
      
      setMessage({ type: 'error', text: errorMessage });
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    if (!importFile) {
      // Если файл не выбран, создаем пример файла на сервере в корне проекта
      setLoading(true);
      setMessage(null);
      try {
        const response = await api.createExampleFile(importType);
        const exampleData = response.data || [];
        const filename = response.filename || `example_${importType}.json`;

        // Создаем и скачиваем пример файла
        const blob = new Blob([JSON.stringify(exampleData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        const savedPath = response.savedTo ? `\nСохранено на сервере: ${response.savedTo}` : '';
        setMessage({ 
          type: 'success', 
          text: `Создан пример файла: ${filename}. Заполните его и импортируйте.${savedPath}` 
        });
      } catch (err: any) {
        setMessage({ type: 'error', text: `Ошибка создания примера: ${err.error || err.message}` });
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    setMessage(null);
    
    // Показываем сообщение о начале импорта для больших файлов
    if (importFile && importFile.size > 10 * 1024 * 1024) { // Больше 10MB
      setMessage({ 
        type: 'success', 
        text: `Начат импорт большого файла (${(importFile.size / 1024 / 1024).toFixed(2)}MB). Это может занять несколько минут. Пожалуйста, подождите...` 
      });
    }

    try {
      // Проверяем, что файл все еще доступен
      if (!importFile || importFile.size === 0) {
        setMessage({ type: 'error', text: 'Файл недоступен или пуст. Выберите файл снова.' });
        setLoading(false);
        setImportFile(null);
        return;
      }

      // Читаем файл с обработкой ошибок
      let text: string;
      try {
        text = await importFile.text();
      } catch (readError: any) {
        // Если не удалось прочитать через .text(), пробуем через FileReader
        console.warn('[DataManagement] Failed to read file with .text(), trying FileReader:', readError);
        
        text = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          
          reader.onload = (e) => {
            if (e.target?.result && typeof e.target.result === 'string') {
              resolve(e.target.result);
            } else {
              reject(new Error('Не удалось прочитать содержимое файла'));
            }
          };
          
          reader.onerror = () => {
            reject(new Error('Ошибка чтения файла. Убедитесь, что файл не заблокирован и доступен.'));
          };
          
          reader.onabort = () => {
            reject(new Error('Чтение файла было прервано'));
          };
          
          // Читаем как текст
          reader.readAsText(importFile);
        });
      }

      if (!text || text.trim() === '') {
        setMessage({ type: 'error', text: 'Файл пуст или не содержит данных' });
        setLoading(false);
        return;
      }

      // Парсим JSON
      let data;
      try {
        data = JSON.parse(text);
      } catch (parseError: any) {
        setMessage({ type: 'error', text: `Ошибка парсинга JSON: ${parseError.message}. Убедитесь, что файл содержит валидный JSON.` });
        setLoading(false);
        return;
      }

      if (!Array.isArray(data)) {
        setMessage({ type: 'error', text: 'Неверный формат файла. Ожидается массив объектов' });
        setLoading(false);
        return;
      }

      if (data.length === 0) {
        setMessage({ type: 'error', text: 'Файл не содержит данных для импорта' });
        setLoading(false);
        return;
      }

      // Импортируем данные
      let result;
      try {
        switch (importType) {
          case 'menuitems':
            result = await api.importMenuItems(data, currentUser.id);
            break;
          case 'promotions':
            result = await api.importPromotions(data, currentUser.id);
            break;
          case 'users':
            result = await api.importUsers(data, currentUser.id);
            break;
        }
        
        console.log('[DataManagement] Import result:', result);
        
        // Проверяем, что результат получен
        if (!result) {
          throw { error: 'Не получен ответ от сервера', errorCode: 'NO_RESPONSE' };
        }
        
        // Формируем сообщение об успехе
        const successMessage = result.message || 
          `Импортировано: ${result.imported || 0}, Пропущено: ${result.skipped || 0}`;
        
        setMessage({
          type: 'success',
          text: successMessage
        });
        setImportFile(null);
      } catch (importError: any) {
        // Если это ошибка импорта, пробрасываем дальше
        throw importError;
      }
    } catch (err: any) {
      console.error('[DataManagement] Import error:', err);
      
      let errorMessage = 'Ошибка импорта';
      if (err.error) {
        errorMessage = err.error;
      } else if (err.message) {
        errorMessage = err.message;
      }
      
      // Специальная обработка для ошибок чтения файла
      if (err.message?.includes('could not be read') || 
          err.message?.includes('permission') ||
          err.message?.includes('заблокирован')) {
        errorMessage = 'Не удалось прочитать файл. Убедитесь, что:\n' +
          '1. Файл не открыт в другой программе\n' +
          '2. У вас есть права на чтение файла\n' +
          '3. Файл не был перемещен или удален\n' +
          'Попробуйте выбрать файл снова.';
      }
      
      // Специальная обработка для сетевых ошибок
      if (err.errorCode === 'NETWORK_ERROR' || 
          err.message?.includes('Failed to fetch') ||
          err.message?.includes('NetworkError')) {
        errorMessage = 'Не удалось подключиться к серверу.\n\n' +
          'Проверьте:\n' +
          '1. Сервер запущен (npm run server)\n' +
          '2. Сервер доступен на порту 5000\n' +
          '3. Нет проблем с сетью\n\n' +
          'Попробуйте обновить страницу и повторить попытку.';
      }
      
      // Обработка таймаута
      if (err.errorCode === 'TIMEOUT_ERROR') {
        errorMessage = 'Превышено время ожидания ответа от сервера (60 минут).\n\n' +
          'Возможные причины:\n' +
          '1. Файл слишком большой для импорта (более 100MB)\n' +
          '2. Сервер перегружен\n' +
          '3. Проблемы с сетью\n\n' +
          'Рекомендации:\n' +
          '- Разбейте данные на меньшие части (по 10-20 тысяч записей)\n' +
          '- Проверьте логи сервера - возможно импорт все еще выполняется\n' +
          '- Повторите попытку позже';
      }
      
      if (err.errorCode) {
        errorMessage += `\n\nКод ошибки: ${err.errorCode}`;
      }
      
      setMessage({ type: 'error', text: errorMessage });
      // Сбрасываем файл при ошибке, чтобы пользователь мог выбрать заново
      setImportFile(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#A4BA91' }}>
      <Navigation />
      <div style={{ padding: '40px', maxWidth: '1200px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
          <h1 style={{ color: 'white' }}>Управление данными</h1>
          <button
            onClick={() => navigate('/account')}
            style={{
              padding: '10px 20px',
              background: '#666',
              color: 'white',
              border: 'none',
              borderRadius: '10px',
              cursor: 'pointer',
            }}
          >
            Назад
          </button>
        </div>

        {message && (
          <div
            style={{
              padding: '15px',
              marginBottom: '20px',
              borderRadius: '10px',
              background: message.type === 'success' ? '#22C55E' : '#ef4444',
              color: 'white',
            }}
          >
            {message.text}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px' }}>
          {/* Экспорт */}
          <div style={{ background: '#E9E9E9', padding: '30px', borderRadius: '10px' }}>
            <h2 style={{ marginBottom: '20px' }}>Экспорт данных</h2>
            <p style={{ marginBottom: '20px', color: '#666' }}>
              Экспортируйте данные в JSON файл для резервного копирования или миграции
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                onClick={() => handleExport('all')}
                disabled={loading}
                style={{
                  padding: '15px',
                  background: '#308400',
                  color: 'white',
                  border: 'none',
                  borderRadius: '10px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.6 : 1,
                }}
              >
                {loading ? 'Экспорт...' : 'Экспорт всех данных (бэкап)'}
              </button>
              <button
                onClick={() => handleExport('menuitems')}
                disabled={loading}
                style={{
                  padding: '15px',
                  background: '#22C55E',
                  color: 'white',
                  border: 'none',
                  borderRadius: '10px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.6 : 1,
                }}
              >
                {loading ? 'Экспорт...' : 'Экспорт меню'}
              </button>
              <button
                onClick={() => handleExport('promotions')}
                disabled={loading}
                style={{
                  padding: '15px',
                  background: '#22C55E',
                  color: 'white',
                  border: 'none',
                  borderRadius: '10px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.6 : 1,
                }}
              >
                {loading ? 'Экспорт...' : 'Экспорт промокодов'}
              </button>
            </div>
          </div>

          {/* Импорт */}
          <div style={{ background: '#E9E9E9', padding: '30px', borderRadius: '10px' }}>
            <h2 style={{ marginBottom: '20px' }}>Импорт данных</h2>
            <p style={{ marginBottom: '20px', color: '#666' }}>
              Импортируйте данные из JSON файла (массовое добавление)
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
                  Тип данных:
                </label>
                <select
                  value={importType}
                  onChange={(e) => setImportType(e.target.value as any)}
                  style={{
                    width: '100%',
                    padding: '10px',
                    borderRadius: '10px',
                    border: 'none',
                    fontSize: '16px',
                  }}
                >
                  <option value="menuitems">Элементы меню</option>
                  <option value="promotions">Промокоды</option>
                  <option value="users">Пользователи</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
                  JSON файл:
                </label>
                <input
                  type="file"
                  accept=".json"
                  onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  style={{
                    width: '100%',
                    padding: '10px',
                    borderRadius: '10px',
                    border: '1px solid #ccc',
                    fontSize: '16px',
                  }}
                />
                {importFile && (
                  <p style={{ marginTop: '5px', fontSize: '14px', color: '#666' }}>
                    Выбран: {importFile.name}
                  </p>
                )}
              </div>
              <button
                onClick={handleImport}
                disabled={loading}
                style={{
                  padding: '15px',
                  background: loading ? '#ccc' : '#308400',
                  color: 'white',
                  border: 'none',
                  borderRadius: '10px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                }}
              >
                {loading ? (importFile ? 'Импорт... (может занять время)' : 'Создание...') : (importFile ? 'Импортировать' : 'Создать пример файла')}
              </button>
            </div>
          </div>
        </div>

        <div style={{ marginTop: '30px', background: '#E9E9E9', padding: '20px', borderRadius: '10px' }}>
          <h3 style={{ marginBottom: '15px' }}>Информация</h3>
          <ul style={{ lineHeight: '1.8', color: '#666' }}>
            <li>
              <strong>Экспорт всех данных:</strong> Создает полный бэкап всех таблиц (меню, пользователи, промокоды, заказы, отзывы)
            </li>
            <li>
              <strong>Экспорт меню:</strong> Экспортирует только элементы меню в JSON
            </li>
            <li>
              <strong>Экспорт промокодов:</strong> Экспортирует все промокоды
            </li>
            <li>
              <strong>Импорт меню:</strong> Массовое добавление элементов меню из JSON файла
            </li>
            <li>
              <strong>Импорт промокодов:</strong> Импорт промокодов (существующие обновляются)
            </li>
            <li>
              <strong>Импорт пользователей:</strong> Импорт пользователей (без паролей, нужно установить отдельно)
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default DataManagementPage;

