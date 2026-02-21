const http = require('http');
const url = require('url');
const fs = require('fs');

function calculateFactorialAsync(k) {
    return new Promise((resolve, reject) => {
        if (k < 0) {
            reject(NaN);
            return;
        }

        setImmediate(() => { //setImmediate() - функция js, которая перемещает функцию внутри него в фазу check в очереди callback
            try {
                const result = (function recursiveFactorial(n) {
                    if (n === 0 || n === 1) return 1;
                    return n * recursiveFactorial(n - 1);
                })(k);
                
                resolve(result);
            } catch (e) {
                reject(e);
            }
        });
    });
}

const server = http.createServer((req, res) => {
    const parsedUrl = url.parse(req.url, true);
    
    if (req.method === 'GET' && parsedUrl.pathname === '/fact') {

        const kValue = parseInt(parsedUrl.query.k);

        if (isNaN(kValue) || kValue < 0) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Параметр k должен быть неотрицательным целым числом.' }));
            return;
        }

        calculateFactorialAsync(kValue)
            .then(factValue => {
                const responseData = {
                    k: kValue,
                    fact: factValue 
                };
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify(responseData));
            })
            .catch(error => {
                const status = 500;
                const message = (error === NaN) ? "Invalid k" : (error instanceof RangeError) ? "Calculation failed (Stack Overflow)" : "Server error";
                
                res.writeHead(status, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: message }));
            });
    } 
    else if (req.method === 'GET' && parsedUrl.pathname === '/') {
        try {
            const htmlContent = fs.readFileSync('./03-02.html', 'utf8');
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(htmlContent);
        } catch (error) {
            res.writeHead(500, { 'Content-Type': 'text/plain' });
            res.end(`Internal Server Error: Could not read ./03-05.html`);
        }
    }
    else {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not Found');
    }
});

server.listen(3000, () => {
    console.log(`Server 03-05 running at http://localhost:3000`);
});