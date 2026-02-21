// Утилита для проверки доступности сервера
export const checkServerHealth = async (): Promise<boolean> => {
  try {
    const res = await fetch('/api/health', {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    const data = await res.json();
    return data.status === 'ok';
  } catch {
    return false;
  }
};

export const getServerStatus = async (): Promise<{
  serverAvailable: boolean;
  databaseConnected: boolean;
  message: string;
}> => {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) {
      return {
        serverAvailable: false,
        databaseConnected: false,
        message: 'Сервер недоступен. Запустите: npm run server',
      };
    }
    const data = await res.json();
    return {
      serverAvailable: true,
      databaseConnected: data.database === 'connected',
      message: data.database === 'connected' 
        ? 'Сервер и база данных работают' 
        : 'Сервер работает, но база данных недоступна',
    };
  } catch (error: any) {
    return {
      serverAvailable: false,
      databaseConnected: false,
      message: 'Сервер недоступен. Убедитесь, что сервер запущен на порту 5000.\nЗапустите в отдельном терминале: npm run server',
    };
  }
};

