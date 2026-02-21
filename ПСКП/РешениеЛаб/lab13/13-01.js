const net = require('net');

let HOST = '0.0.0.0';
let PORT = 40000;

let server = net.createServer((sock) => {
    console.log('Server CONNECTED: ' + sock.remoteAddress + ':' + sock.remotePort);
    
    sock.on('data', (data) => {
        console.log('Server DATA:', sock.remoteAddress + ':' + data);
        sock.write('ECHO: ' + data);
    });
    
    sock.on('close', (data) => {
        console.log('Server CLOSED: ', sock.remoteAddress + ' ' + sock.remotePort);
    });
    
    sock.on('error', (e) => {
        console.log('Server error: ', sock.remoteAddress + ' ' + sock.remotePort);
    });
});

server.on('listening', () => {
    console.log('TCP-server', HOST + ':' + PORT);
});

server.on('error', (e) => {
    console.log('TCP-server error', e);
});

server.listen(PORT, HOST);

// Порт — числовой идентификатор (0–65535) для различения приложений на одном IP-адресе.
// Сокет — программный интерфейс для сетевого взаимодействия, представляющий конечную точку соединения.
// IP-адрес и порт
// Состояние соединения
// Буферы для входящих/исходящих данных