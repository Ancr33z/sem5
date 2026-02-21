const http = require('http');
const url = require('url');
const fs = require('fs');
//Попросит отправить GET запрос через брарузер
//http://localhost:3000/fact?k=6
function calculateFactorial(k) {
    if (k < 0) return NaN;
    if (k === 0 || k === 1) return 1;
    return k * calculateFactorial(k - 1);
}

const server = http.createServer((req, res) => {

    const parsedUrl = url.parse(req.url, true);

    if (req.method === 'GET' && parsedUrl.pathname === '/fact') {

        const kValue = parseInt(parsedUrl.query.k);


        if (kValue === undefined || kValue === null) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Отсутствует параметр k.' }));
            return;
        }else if (isNaN(kValue) || kValue < 0) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Параметр k должен быть неотрицательным целым числом.' }));
            return;
        }

        const responseData = {
            k: kValue,
            fact: calculateFactorial(kValue)
        };

        res.writeHead(200, { 
            'Content-Type': 'application/json'
        });
        res.end(JSON.stringify(responseData));

    } 
    else if (req.method === 'GET' && parsedUrl.pathname === '/') {
        try {
            const htmlContent = fs.readFileSync('./03-02.html', 'utf8');
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(htmlContent);
        } catch (error) {
            res.writeHead(500, { 'Content-Type': 'text/plain' });
            res.end(`Internal Server Error: Could not read ./03-02.html`);
        }
    }
    else {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not Found');
    }
});

server.listen(3000, () => {
    console.log(`Server running at http://localhost:3000`);
    console.log(`Open http://localhost:3000 to view results.`);
});