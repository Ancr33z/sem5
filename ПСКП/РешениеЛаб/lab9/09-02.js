// 09-02.js
const http = require('http');
const query = require('querystring');

const options = {
    host: 'localhost',
    path: '/parameter?x=10&y=5', //вернет результат арифметических операций
    port: 3000,
    method: 'GET'
};

const req = http.request(options, (res) => {
    let data = '';

    console.log(`Статус ответа: ${res.statusCode}`);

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