import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@components': path.resolve(__dirname, './src/components'),
      '@pages': path.resolve(__dirname, './src/pages'),
      '@store': path.resolve(__dirname, './src/store'),
      '@services': path.resolve(__dirname, './src/services'),
      '@utils': path.resolve(__dirname, './src/utils'),
      '@images': path.resolve(__dirname, './src/images'),
    },
  },
  server: {
    port: 3000,
    strictPort: false, // Разрешаем использовать другой порт, если 3000 занят
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
        ws: true,
        timeout: 10000, // Увеличиваем таймаут
        rewrite: (path) => path, // Не переписываем путь
        configure: (proxy, _options) => {
          // Логирование для отладки
          proxy.on('proxyReq', (proxyReq, req, res) => {
            console.log(`[PROXY] ${req.method} ${req.url} -> http://localhost:5000${req.url}`);
          });
          proxy.on('proxyRes', (proxyRes, req, res) => {
            console.log(`[PROXY] ${req.method} ${req.url} -> ${proxyRes.statusCode}`);
          });
          proxy.on('error', (err, _req, res) => {
            if (err.code === 'ECONNREFUSED') {
              console.error('');
              console.error('❌ ОШИБКА: Сервер не запущен!');
              console.error('');
              console.error('📋 Инструкция:');
              console.error('   1. Откройте НОВЫЙ терминал');
              console.error('   2. Перейдите в папку проекта: cd KoyrseProgect');
              console.error('   3. Запустите сервер: npm run server');
              console.error('   4. Дождитесь сообщения "🚀 Server running on port 5000"');
              console.error('   5. Вернитесь сюда и обновите страницу');
              console.error('');
            } else {
              console.error('Proxy error:', err);
            }
            if (res && !res.headersSent) {
              res.writeHead(503, {
                'Content-Type': 'application/json',
              });
              res.end(JSON.stringify({
                error: '❌ Сервер недоступен!\n\nЗапустите сервер в отдельном терминале:\nnpm run server\n\nЗатем обновите страницу.',
                code: 'SERVER_UNAVAILABLE',
              }));
            }
          });
        },
      },
    },
  },
});

