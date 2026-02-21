// 09-06.js
const http = require('http');
const fs = require('fs');
const path = require('path');

const boundary = 'lab09-lab09'; 
const filePath = path.join(__dirname, 'Smelov09.txt');
const fileName = path.basename(filePath);

if (!fs.existsSync(filePath)) {
    console.error(`Файл ${fileName} не найден. Создайте его и добавьте текст.`);
    process.exit(1);
}
const fileData = fs.readFileSync(filePath, 'utf8'); 

let body = `--${boundary}\r\n`;
body += `Content-Disposition: form-data; name="file"; filename="${fileName}"\r\n`;
body += `Content-Type: text/plain\r\n\r\n`;
body += fileData; 
body += `\r\n--${boundary}--\r\n`;

const options = {
    host: 'localhost',
    path: '/upload',
    port: 3000,
    method: 'POST',
    headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': Buffer.byteLength(body)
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

req.write(body);
req.end();