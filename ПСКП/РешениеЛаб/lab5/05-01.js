var http = require('http');
var url = require('url');
var fs = require('fs');
var data = require('./db');

var db = new data.DB();

let sdTimer = null;
let scInterval = null;
let ssTimeout = null;
let isSSRunning = false;

let statistics = {
    start: null,
    finish: null,
    request: 0,
    commit: 0
};

db.on('COMMIT', () => {
    if (isSSRunning) {
        statistics.commit++;
    }
});

db.on('GET', (req, res) => {
    console.log('DB.GET');
    if (isSSRunning) statistics.request++; 
    res.end(JSON.stringify(db.select()));
});

db.on('POST', (req, res) => {
    console.log('DB.POST');
    if (isSSRunning) statistics.request++;
    let body = '';
    req.on('data', data => {
        body += data;
    });
    req.on('end', () => {
        let r = JSON.parse(body);
        let inserted_row = db.insert(r);
        res.end(JSON.stringify(inserted_row));
    });
});

db.on('PUT', (req, res) => {
    console.log('DB.PUT');
    if (isSSRunning) statistics.request++;
    let body = '';
    req.on('data', data => { 
        body += data;
    });
    req.on('end', () => {
        let r = JSON.parse(body);
        let updated_row = db.update(r);
        res.end(JSON.stringify(updated_row)); 
    });
});

db.on('DELETE', (req, res) => {
    console.log('DB.DELETE');
    if (isSSRunning) statistics.request++;
    let id = url.parse(req.url, true).query.id;
    if (id) {
        let deleted_row = db.delete(id);
        res.end(JSON.stringify(deleted_row));
    } else {
        res.statusCode = 400; 
        res.end(JSON.stringify({error: 'ID is required'}));
    }
});


var server = http.createServer(function (request, response) {
    let pathname = url.parse(request.url).pathname;

    if (pathname === '/') {
        let html = fs.readFileSync('./index.html');
        response.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
        response.end(html);

    } else if (pathname === '/api/db') {
        db.emit(request.method, request, response);
        
    } else if (pathname === '/api/ss' && request.method === 'GET') {
        response.writeHead(200, {'Content-Type': 'application/json'});
        
        let result = {
            start: statistics.start ? statistics.start.toISOString().split('T')[0] : null,
            finish: statistics.finish ? statistics.finish.toISOString().split('T')[0] : (isSSRunning ? '' : null),
            request: statistics.request,
            commit: statistics.commit
        };
        
        response.end(JSON.stringify(result));
        
    } else {
        response.writeHead(404);
        response.end('404 Not Found');
    }

}).listen(5000); 

server.on('listening', () => {
    console.log('Server running at http://localhost:5000/');
});


process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
    const input = chunk.trim();
    const parts = input.split(' ');
    const command = parts[0];
    const param = parts.length > 1 ? parseInt(parts[1]) : NaN;

    switch (command) {
        case 'sd':
            if (sdTimer) {
                clearTimeout(sdTimer);
                sdTimer = null;
            }
            if (!isNaN(param) && param > 0) {
                console.log(`Сервер будет остановлен через ${param} секунд.`);
                sdTimer = setTimeout(() => {
                    console.log('Остановка сервера по команде sd.');
                    server.close();
                    process.exit(0);
                }, param * 1000);
            } else {
                console.log('Остановка сервера отменена.');
            }
            break;

        case 'sc': 
            if (scInterval) {
                clearInterval(scInterval);
                scInterval = null;
                console.log('Периодическая фиксация остановлена.');
            }
            if (!isNaN(param) && param > 0) {
                console.log(`Запуск периодической фиксации commit() с интервалом ${param} секунд.`);
                scInterval = setInterval(() => {
                    db.commit();
                }, param * 1000);
                scInterval.unref(); 
            }
            break;

        case 'ss':
            if (ssTimeout) {
                clearTimeout(ssTimeout);
                ssTimeout = null;
                isSSRunning = false;
                statistics.finish = new Date();
                console.log('Сбор статистики остановлен.');
            }
            if (!isNaN(param) && param > 0) {
                console.log(`Запуск сбора статистики на ${param} секунд.`);
                statistics = {
                    start: new Date(),
                    finish: null,
                    request: 0,
                    commit: 0
                };
                isSSRunning = true;

                ssTimeout = setTimeout(() => {
                    isSSRunning = false;
                    statistics.finish = new Date();
                    ssTimeout = null;
                    console.log('Сбор статистики завершен.');
                }, param * 1000);
                ssTimeout.unref();
            }
            break;
            
        default:
            console.log(`Неизвестная команда: ${command}`);
            break;
    }
});

