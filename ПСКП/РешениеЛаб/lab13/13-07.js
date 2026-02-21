const net = require('net');

let HOST = '0.0.0.0';
let PORT1 = 40000;
let PORT2 = 50000;

let h = (n) => {
    return (sock) => {
        console.log('CONNECTED' + n + ': ' + sock.remoteAddress + ':' + sock.remotePort);
        
        sock.on('data', (data) => {
            let value = data.readInt32LE();
            console.log('DATA' + n + ': ' + sock.remoteAddress + ':' + value);
            sock.write('ECHO' + n + ': ' + value);
        });
        
        sock.on('close', (data) => {
            console.log('CLOSED' + n + ': ' + sock.remoteAddress + ' ' + sock.remotePort);
        });
        
        sock.on('error', (e) => {
            console.log('ERROR' + n + ': ' + sock.remoteAddress + ' ' + sock.remotePort);
        });
    };
};

net.createServer(h(PORT1)).listen(PORT1, HOST).on('listening', () => {
    console.log(`TCP-server ${HOST}:${PORT1}`);
});

net.createServer(h(PORT2)).listen(PORT2, HOST).on('listening', () => {
    console.log(`TCP-server ${HOST}:${PORT2}`);
});

