// 09-05.js
const http = require('http');
const xmlbuilder = require('xmlbuilder'); 
const xml2js = require('xml2js');
const parseString = xml2js.parseString; 

// Задание 11
const xmlDoc = xmlbuilder.create('request', { encoding: 'utf-8' })
    .att('id', 1) 
    .ele('x', { value: 3 })
    .up() 
    .ele('x', { value: 5 })
    .up() 
    .ele('m', { value: 'A' })
    .up()
    .ele('m', { value: 'B' });

const xml = xmlDoc.end({ pretty: true });

const options = {
    host: 'localhost',
    path: '/xml',
    port: 3000,
    method: 'POST',
    headers: {
        'content-type': 'text/xml',
        'accept': 'text/xml',
        'Content-Length': Buffer.byteLength(xml)
    }
};

const req = http.request(options, (res) => {
    let data = '';

    console.log(`Статус ответа: ${res.statusCode}`); 

    res.on('data', (chunk) => {
        data += chunk.toString('utf8');
    });

    res.on('end', () => {
        console.log('\nДанные в теле ответа (XML-строка):'); 
        console.log(data);

        parseString(data, (err, result) => { 
            if (err) {
                console.error('Ошибка при разборе XML ответа:', err.message);
                return;
            }
            console.log('\nРазобранный XML-объект:');
            console.log(JSON.stringify(result, null, 2));
        });
    });
});

req.on('error', (e) => {
    console.error(`Ошибка запроса: ${e.message}`);
});

req.write(xml);
req.end();