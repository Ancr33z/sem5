// 09-03.js
const http = require('http');
const query = require('querystring');

const parms = query.stringify({ x: 15, y: 25, s: 'text' }); 

const options = {
    host: 'localhost',
    path: '/formparameter', // 9 задание - вернет сконкатенированнуб строку
    port: 3000,
    method: 'POST',
    headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(parms)
    }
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

req.write(parms); 
req.end();