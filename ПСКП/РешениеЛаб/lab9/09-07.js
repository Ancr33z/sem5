// 09-07.js
const http = require('http');
const fs = require('fs');
const path = require('path');

const boundary = 'lab09-lab09';
const filePath = path.join(__dirname, 'File.png'); 
const fileName = path.basename(filePath);

if (!fs.existsSync(filePath)) {
    console.error(`Файл ${fileName} не найден. Создайте файл размером более 0.5 МБ.`);
    process.exit(1);
}

let headBody = `--${boundary}\r\n`;
headBody += `Content-Disposition: form-data; name="file"; filename="${fileName}"\r\n`;
headBody += `Content-Type: application/octet-stream\r\n\r\n`; 

const endBody = `\r\n--${boundary}--\r\n`;

const options = {
    host: 'localhost',
    path: '/upload',
    port: 3000,
    method: 'POST',
    headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`
    }
};

const req = http.request(options, (res) => {
    let data = '';

    console.log(`Статус ответа: ${res.statusCode}`);

    res.on('data', (chunk) => {
        data += chunk.toString('utf8');
    });

    res.on('end', () => {
        console.log('\nДанные в теле ответа:');
        console.log(data);
    });
});

req.on('error', (e) => {
    console.error(`Ошибка запроса: ${e.message}`);
});

req.write(headBody);

const fileStream = fs.createReadStream(filePath);

fileStream.on('data', (chunk) => {
    req.write(chunk);
});

fileStream.on('end', () => {
    req.end(endBody); 
});