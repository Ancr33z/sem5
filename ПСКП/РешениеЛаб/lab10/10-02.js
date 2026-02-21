const WebSocket = require('ws');

const ws = new WebSocket('ws://localhost:4000');
let n = 0;

ws.on('open', () => {
    console.log('Client connected to server');

    const interval = setInterval(() => {
        const message = `10-01-client: ${++n}`;
        console.log(`Sending: ${message}`);
        ws.send(message);
    }, 3000);

    setTimeout(() => {
        console.log('Closing connection by timeout...');
        clearInterval(interval);
        ws.close();
    }, 25000);
});

ws.on('message', (data) => {
    console.log(`Received from server: ${data}`);
});

ws.on('close', () => {
    console.log('Client disconnected');
});

ws.on('error', (e) => {
    console.error('Client error:', e);
});