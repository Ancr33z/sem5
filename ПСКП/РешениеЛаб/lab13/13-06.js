const net = require('net');

let HOST = '127.0.0.1';
let PORT = 40000;
let X = process.argv[2] ? parseInt(process.argv[2]) : 1;

let client = new net.Socket();
let buf = Buffer.alloc(4);
let timerId = null;

client.connect(PORT, HOST, () => {
    console.log('Client CONNECTED:', client.remoteAddress + ' ' + client.remotePort);
    console.log('Client sending value:', X);
    timerId = setInterval(() => {
        console.log('Client DATA sent: ', X);
        client.write((buf.writeInt32LE(X, 0), buf));
    }, 1000);
});

client.on('data', (data) => {
    console.log('Client DATA: ', data.readInt32LE());
});

client.on('close', () => {
    console.log('Client CLOSE');
    if (timerId) clearInterval(timerId);
});

client.on('error', (e) => {
    console.log('Client ERROR', e);
    if (timerId) clearInterval(timerId);
});

