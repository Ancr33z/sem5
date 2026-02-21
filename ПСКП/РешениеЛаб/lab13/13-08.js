const net = require('net');

let HOST = '127.0.0.1';
let PORT = process.argv[2] ? parseInt(process.argv[2]) : 40000;

let client = new net.Socket();
let buf = Buffer.alloc(4);
let timerId = null;

client.connect(PORT, HOST, () => {
    console.log('Client CONNECTED:', client.remoteAddress + ' ' + client.remotePort);
    timerId = setInterval(() => {
        let randomNum = Math.floor(Math.random() * 50) + 1;
        client.write((buf.writeInt32LE(randomNum, 0), buf));
    }, 1000);
    setTimeout(() => {
        clearInterval(timerId);
        client.end();
    }, 30000);
});

client.on('data', (data) => {
    console.log('Client DATA: ', data.toString());
});

client.on('close', () => {
    console.log('Client CLOSE');
});

client.on('error', (e) => {
    console.log('Client ERROR', e);
});