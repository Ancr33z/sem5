// 09-04.js
const http = require('http');

const jsonPayload = {
    __comment: "Запрос.Лабораторная работа 9/04",
    x: 100,
    y: 200,
    s: 'Привет',
    m: [1, 2, 3],
    o: {
        prop1: 'Иван',
        prop2: 'Иванов'
    }
};

const jsonm = JSON.stringify(jsonPayload);

const options = {
    host: 'localhost',
    path: '/json',
    port: 3000,
    method: 'POST',
    headers: {
        'content-type': 'application/json',
        'accept': 'application/json',
        'Content-Length': Buffer.byteLength(jsonm)
    }
};

const req = http.request(options, (res) => {
    let data = '';
    console.log(`Статус ответа: ${res.statusCode}`);

    res.on('data', (chunk) => {
        data += chunk.toString('utf8');
    });

    res.on('end', () => {
        console.log('\nДанные в теле ответа (JSON-строка):'); 
        console.log(data); 

        try {
            const parsedData = JSON.parse(data);
            console.log('\nРазобранный JSON-объект:');
            console.log(parsedData);
        } catch (e) {
            console.error('Ошибка при разборе JSON ответа:', e.message);
        }
    });
});

req.on('error', (e) => {
    console.error(`Ошибка запроса: ${e.message}`);
});

req.write(jsonm);
req.end();