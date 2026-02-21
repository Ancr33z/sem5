const http = require('http');
const fs = require('fs');
const WebSocket = require('ws'); 

// WebSocket - протокол прикладного уровня, используемый для обмена 
// данными посредством установки постоянного соеденения между клиентом и сервером.

// Какой канал связи используется в WebSocket? Дуплексный
// Дуплексный эта два симплексных, то есть двустороннее соединенике

// Что такое HandShake? Рукопожатие между клиентом и сервером, регламентируют по какому протоколу будут работать.

// Какие заголовки отправляет клиент? Какие сервер?
// GET /chat HTTP/1.1
// Host: server.example.com
// Upgrade: websocket
// Connection: Upgrade
// Origin: http://javascript.ru
// Sec-WebSocket-Key: Iv8io/9s+lYFgZWcXczP8Q==
// Sec-WebSocket-Version: 13

const httpServer = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/start') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(fs.readFileSync('./10-01.html'));
    } else {
        res.statusCode = 400;
        res.end();
    }
});

// Если сервер согласен перейти на WebSocket, то высылает такие заголовки
// HTTP/1.1 101 Switching Protocols
// Upgrade: websocket
// Connection: Upgrade
// Sec-WebSocket-Accept: hsBlbuDTkk24srzEOTBUlZAlC2g= -- Это перекодированный ключ Sec-WebSocket-Key.

httpServer.listen(3000, () => {
    console.log('HTTP Server running at http://localhost:3000/start');
});

const wss = new WebSocket.Server({ port: 4000, host: 'localhost' });

wss.on('connection', (ws) => {
    let lastClientMessageNum = 0;
    let serverMessageCount = 0;

    console.log('WS Client connected');

    ws.on('message', (message) => {
        console.log(`Received: ${message}`);
        
        const msgString = message.toString();
        const parts = msgString.split(':');
        if (parts.length > 1) {
            lastClientMessageNum = parseInt(parts[1].trim());
        }
    });

    const interval = setInterval(() => {
        ws.send(`10-01-server: ${lastClientMessageNum}->${++serverMessageCount}`);
    }, 5000);

    ws.on('close', () => {
        console.log('WS Client disconnected');
        clearInterval(interval);
    });
});

console.log('WebSocket Server running at ws://localhost:4000');


