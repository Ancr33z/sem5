const udp = require('dgram');

const PORT = 3000;

let client = udp.createSocket('udp4');

client.on('message', (msg, info) => {
    console.log('Client: от сервера получено ' + msg.toString('utf8'));
    console.log('Client: получено %d байтов от %s:%d\n', msg.length, info.address, info.port);
});

let data = Buffer.from('Client: сообщение 01', 'utf8');
client.send(data, PORT, 'localhost', (err) => {
    if (err) {
        client.close();
    } else {
        console.log('Client: Сообщение отправлено серверу');
    }
});

setTimeout(() => {
    client.close();
}, 2000);