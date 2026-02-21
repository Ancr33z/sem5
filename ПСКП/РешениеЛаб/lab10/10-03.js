const WebSocket = require('ws');

const wss = new WebSocket.Server({ port: 5000, host: 'localhost' });

wss.on('connection', (ws) => {
    console.log('New client connected');

    ws.on('message', (message) => {
        console.log(`Broadcasting: ${message}`);
        
        wss.clients.forEach((client) => {
            if (client.readyState === WebSocket.OPEN) {
                client.send(`Broadcast: ${message}`);
            }
        });
    });
});

console.log('Broadcast Server running at ws://localhost:5000');