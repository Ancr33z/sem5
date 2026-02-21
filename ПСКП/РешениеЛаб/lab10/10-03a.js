const WebSocket = require('ws');

const ws = new WebSocket('ws://localhost:5000');

ws.on('open', () => {
    setTimeout(() => {
        ws.send(`Hello from Client`);
    }, 2000);
});

ws.on('message', (data) => {
    console.log(`[Client] received: ${data}`);
});