const http = require('http');
const fs = require('fs');
const url = require('url');
const querystring = require('querystring');

// на что деляться порты - порты 1024 и ниже используются системными службами!!!! ,  
// порты 1025 - 49151 - зарезервированы!!!!  для пользовательских приложений по типу Oracle Database, Node.js и т.д.
// порт 49152 - 65535 - свободны для использования
// IANA - Internet Assigned Numbers Authority - организация, которая управляет IP-адресами и портами
// она выдает права на использование портов для пользователей
// сервис - сервер + протокол

const PORT = 3000;

const http_handler = (req, resp) => {
    const parsedUrl = url.parse(req.url, true);
    resp.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});

    if (parsedUrl.pathname === '/' && req.method === 'GET') {
        fs.readFile('./form.html', (err, data) => {
            if (err) {
                resp.end('<h1>Error reading form file</h1>');
                return; 
            }
            resp.end(data);
        });
    } else if (parsedUrl.pathname === '/' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => {
            body += chunk.toString();
        });
        req.on('end', () => {
            const parm = querystring.parse(body);
            resp.end(`<h1>OK: ${parm.recipient}, ${parm.sender}, ${parm.message}</h1>`); 
        });
    } else {
        resp.end('<h1>404 Not Found</h1>');
    }
};

const server = http.createServer(http_handler);
server.listen(PORT, () => {
    console.log(`Сервер запущен и работает по адресу http://localhost:${PORT}/`);
});