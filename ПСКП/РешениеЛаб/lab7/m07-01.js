// m07-01.js
const fs = require('fs');
const path = require('path');
// MIME - Multipurpose Internet Mail Extensions 
const MIME_TYPES = {
    '.html': 'text/html', // HTML файлы
    '.css': 'text/css', // CSS файлы
    '.js': 'text/javascript', // JavaScript файлы
    '.png': 'image/png', // PNG изображения
    '.jpg': 'image/jpeg', // JPEG изображения
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // DOCX документы
    '.json': 'application/json', // JSON данные
    '.xml': 'application/xml', // XML данные
    '.mp4': 'video/mp4' // MP4 видео
};

module.exports = (staticRoot) => {
    return (req, res) => { // всё что не гет запросы не обрабатываем
        if (req.method !== 'GET') {
            res.writeHead(405, { 'Content-Type': 'text/plain' }); // text/plain - простой текст ошибки 405
            res.end('Method Not Allowed (405): Server accepts only GET requests.');
            return;
        }

        let urlPath = req.url === '/' ? './index.html' : req.url; // если запрос на главную страницу, то отдаём index.html
        
        const relativeFilePath = urlPath.substring(1);
        const fullPath = path.join(__dirname, staticRoot, relativeFilePath);
        
        const ext = path.extname(fullPath).toLowerCase();
        const mimeType = MIME_TYPES[ext]; // определяем mime тип файла

        if (!mimeType) {
            res.writeHead(404, { 'Content-Type': 'text/plain' }); // 404 ошибка не найден
            res.end(`Not Found (404): Unsupported file extension: ${ext}`);
            return;
        }

        fs.readFile(fullPath, (err, data) => {
            if (err) {
                console.error(`Error reading file ${fullPath}: ${err.code}`);
                res.writeHead(404, { 'Content-Type': 'text/plain' });
                res.end('Not Found (404): The requested file was not found.');
                return;
            }

            const headers = { 'Content-Type': mimeType };
            if (mimeType.startsWith('text/') || mimeType === 'application/json' || mimeType === 'application/xml') {
                headers['Content-Type'] = mimeType + '; charset=utf-8'; // если текст, json или xml, то добавляем charset=utf-8
            }
            res.writeHead(200, headers);
            res.end(data);
        });
    };
};