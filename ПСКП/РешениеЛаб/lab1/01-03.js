var http = require('http'); // импорт модуля http   (http - модуль для работы с http протоколом)

let h = (r) => { // функция для получения заголовков запроса
    let rc = ''; // строка для хранения заголовков
    for (key in r.headers) rc += '<h3>' + key + ':' + r.headers[key] + '</h3>'; // добавление заголовков в строку
    return rc; // возвращение строки с заголовками
}

http.createServer(function (request, response) { //CallBack функция которая вызывается при каждом запросе
    let b = ''; // строка для хранения тела запроса
    request.on('data', str => {b += str; console.log('data', b);}); // подписка на событие data, которое вызывается при каждом получении данных
    response.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); // запись заголовков в ответ
    request.on('end', () => response.end( // подписка на событие end, которое вызывается при завершении отправки данных (когда все данные получены) попадает в callback queue и вызывается после стека вызовов
        '<!DOCTYPE html><html><head></head><body>' +
        '<h1>Структура запроса</h1>' +
        '<h2>метод: ' + request.method + '</h2>' +
        '<h2>uri: ' + request.url + '</h2>' + 
        '<h2>версия: ' + request.httpVersion + '</h2>' +
        '<h2>ЗАГОЛОВКИ</h2>' +  
        h(request) +
        '<h2>тело: ' + b + '</h2>' +
        '</body>' +
        '</html>'
    ))
}).listen(3000); // запуск сервера на порту 3000

console.log('Server running at http://localhost:3000/');
