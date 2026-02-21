// 04-01.js DOM - модель представления бразуеров html страницы внутри себя, в виде связанных обьектов.
// event emitter - функция node.js для генерации и подписки на события
var http = require('http');
var url = require('url');
var data = require('./db');

var db = new data.DB();

// GET /api/db
db.on('GET', (req, res) => {
    console.log('DB.GET');
    res.writeHead(200, {'Content-Type': 'application/json; charset=utf-8'})
    res.end(JSON.stringify(db.select()));
});

// POST /api/db
db.on('POST', (req, res) => {
    console.log('DB.POST');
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

// PUT /api/db
db.on('PUT', (req, res) => {
    console.log('DB.PUT');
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

// DELETE /api/db?id=X
db.on('DELETE', (req, res) => {
    console.log('DB.DELETE');
    let id = url.parse(req.url, true).query.id;
    if (id) {
        let deleted_row = db.delete(id);
        res.end(JSON.stringify(deleted_row));
    } else {
        res.statusCode = 400; 
        res.end(JSON.stringify({error: 'ID is required'}));
    }
});


http.createServer(function (request, response) {
    let pathname = url.parse(request.url).pathname;

    if (pathname === '/api/db') {
        db.emit(request.method, request, response);
        
    } else {
        response.writeHead(404);
        response.end('404 Not Found: Visit /api/db');
    }

}).listen(5000);

console.log('Server running at http://localhost:5000/api/db');




// unref указывает Node.js не завершать процесс, если он не имеет других задач для выполнения
// блокирует завершение работы node.js процесса
