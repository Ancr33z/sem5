const WebSocket = require('ws');

const ws = new WebSocket('ws://localhost:4000');

ws.on('open', () => {
    console.log('Connected to notification server');
});

ws.on('message', (data) => {
    try {
        const message = JSON.parse(data.toString());
        console.log('Notification received:', message);
    } catch (e) {
        console.log('Notification received:', data.toString());
    }
});

ws.on('close', () => {
    console.log('Connection closed');
});

ws.on('error', (err) => {
    console.error('Error:', err);
});

