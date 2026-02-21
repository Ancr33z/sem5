const WebSocket = require('ws');

const ws = new WebSocket('ws://localhost:4000');

ws.on('open', () => {
    console.log('Client connected to server');
});

ws.on('message', (mess) => {
    console.log('Received from server:', mess.toString());
});


ws.on('close', () => {
    console.log('Connection closed');
});

ws.on('error', (err) => {
    console.error('Client error:', err);
});
