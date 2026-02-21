// 09-01.js
const http = require('http');

const opt = {
    host: 'localhost',
    path: '/headers',
    port: 3000,
    method: 'GET'
};

const req = http.request(opt, (res) => {
    let data = '';
    console.log(`Статус ответа: ${res.statusCode}`);
    console.log(`Сообщение к статусу ответа: ${res.statusMessage}`);
    console.log(`IP-адрес удаленного сервера: ${res.socket.remoteAddress}`);
    console.log(`Порт удаленного сервера: ${res.socket.remotePort}`);
    console.log(`Заголовки ответа: ${JSON.stringify(res.headers, null, 2)}`);

    res.on('data', (chunk) => {
        data += chunk.toString('utf8');
    });

    res.on('end', () => {
        console.log('\nТело ответа:');
        console.log(data);
    });
});

req.on('error', (e) => {
    console.error(`Ошибка запроса: ${e.message}`);
});

req.end();