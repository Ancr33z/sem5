const WebSocket = require('ws');
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'upload');

const wsserver = new WebSocket.Server({ port: 4000, host: 'localhost' });
//RPC (Remote Procedure Call) — это способ вызывать функцию на другом 
// компьютере/процессе так, будто она локальная.

wsserver.on('connection', (ws) => {
    console.log('Client connected');
    const duplex = WebSocket.createWebSocketStream(ws, { encoding: 'utf8' });
    let wfile = fs.createWriteStream('./upload/zadanie1.txt');
    duplex.pipe(wfile);
});

wsserver.on('error', err => console.error('ws server error', err));
console.log(`ws server: host: ${wsserver.options.host}, port: ${wsserver.options.port}`);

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

