const WebSocket = require('ws');

let messageCounter = 0;
const wsServer = new WebSocket.Server({ port: 4000, host: 'localhost' });

// Отправка сообщений каждые 15 секунд всем подключенным клиентам
setInterval(() => {
    wsServer.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(`11-03-server: ${++messageCounter}`);
        }
    });
}, 15000);

// Проверка соединений через ping/pong каждые 5 секунд
setInterval(() => {
    let activeConnections = 0;
    wsServer.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
            activeConnections++;
            client.ping();
        }
    });
    console.log(`Active connections: ${activeConnections}`);
}, 5000);

wsServer.on('connection', (ws) => {
    console.log('New client connected');

    ws.on('pong', () => {
        console.log("pong");
    });

    ws.on('close', () => {
        console.log('Client disconnected');
    });

    ws.on('error', (err) => {
        console.error('Client error:', err);
    });
});

wsServer.on('error', (e) => {
    console.log('[ERROR]', e.message);
});

console.log('WebSocket Server running at ws://localhost:4000');