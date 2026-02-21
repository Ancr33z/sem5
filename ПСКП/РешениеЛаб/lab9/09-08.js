// 09-08.js
const http = require('http');
const fs = require('fs');
const path = require('path');

const filenameToDownload = 'lab07.docx'; 
const serverPath = `/files/${filenameToDownload}`; 
const localFilePath = path.join(__dirname, 'SAVED_' + filenameToDownload);

const file = fs.createWriteStream(localFilePath);

const options = {
    host: 'localhost',
    path: serverPath,
    port: 3000,
    method: 'GET'
};

const req = http.request(options, (res) => {
    if (res.statusCode === 200) {
        // Потоковая передача данных из ответа (res) в файл (file) 
        res.pipe(file); 
        console.log(`Статус ответа: ${res.statusCode}`);
        console.log(`Начато скачивание файла: ${localFilePath}`);

        file.on('finish', () => {
            file.close(); 
            console.log(`\nСкачивание завершено. Файл сохранен: ${localFilePath}`);
        });

    } else {
        console.log(`Статус ответа: ${res.statusCode}`);
        let errorData = '';
        res.on('data', (chunk) => errorData += chunk.toString());
        res.on('end', () => console.log('Тело ошибки:', errorData));
    }
});

req.on('error', (e) => {
    console.error(`Ошибка запроса: ${e.message}`); 
});

req.end();