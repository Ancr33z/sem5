const http = require('http');

const VALID_STATES = ['norm', 'stop', 'test', 'idle'];
let currentState = 'norm';

const server = http.createServer((req, res) => {
    if (req.url === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!DOCTYPE html><html><head><title>State</title></head><body><h1>${currentState}</h1></body></html>`);
    } else {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not Found');
    }
});

server.listen(3000, () => {
    console.log(`Server running at http://localhost:3000`);
    setupConsoleInput();
});

function displayPrompt() {
    process.stdout.write(`reg = ${currentState} --> `);
}

function setupConsoleInput() {
    displayPrompt();
    // поток - абстракция над данными, все данные представляются в виде последовательности байт
    // дает возможность одинаковыми способами работать со всеми данными независимо от их происхождения
    process.stdin.on('readable', () => { // OS передает stdin и stdout -> node.js предоставляет нам потоки через обьект process
    // 2 задание: Попросит отправить GET запрос через брарузер http://localhost:3000/fact?k=6
    // 3 задание: //nextTick() - функция js, которая перемещает функцию внутри него в самое начало очереди CallBack
    // 4 задание: //setImmediate() - функция js, которая перемещает функцию внутри него в фазу check в очереди callback
        let chunk;
        
        while ((chunk = process.stdin.read()) !== null) {
            
            const input = chunk.toString().trim().toLowerCase(); 

            if (input === 'exit') {
                console.log('Exiting application...');
                server.close(() => {
                    process.exit(0);
                });
                return;
            }

            const newState = input;
            
            if (VALID_STATES.includes(newState)) {
                const previousState = currentState;
                currentState = newState;
                console.log(`\n${previousState} --> ${currentState}`); 
            } 
            else if (newState.length > 0) {
                console.log(`\n${newState}`); 
            }
            
            displayPrompt();
        }
    });
}