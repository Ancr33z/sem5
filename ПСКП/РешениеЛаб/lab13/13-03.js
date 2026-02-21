const net = require('net');

let HOST = '0.0.0.0';
let PORT = 40000;

let server = net.createServer((sock) => {
    console.log('Server CONNECTED: ' + sock.remoteAddress + ':' + sock.remotePort);
    
    let sum = 0;
    
    sock.on('data', (data) => {
        console.log('Server DATA:', data, sum);
        sum += data.readInt32LE();
    });
    
    let buf = Buffer.alloc(4);
    let intervalId = setInterval(() => {
        buf.writeInt32LE(sum, 0);
        sock.write(buf);
        console.log('Server SENT: sum =', sum);
        sum = 0; // Сбрасываем сумму после отправки
    }, 5000);
    
    sock.on('close', (data) => {
        console.log('Server CLOSED: ', sock.remoteAddress + ' ' + sock.remotePort);
        clearInterval(intervalId);
    });
    
    sock.on('error', (e) => {
        console.log('Server error: ', sock.remoteAddress + ' ' + sock.remotePort);
        clearInterval(intervalId);
    });
});

server.on('listening', () => {
    console.log('TCP-server', HOST + ':' + PORT);
});

server.on('error', (e) => {
    console.log('TCP-server error', e);
});

server.listen(PORT, HOST);

