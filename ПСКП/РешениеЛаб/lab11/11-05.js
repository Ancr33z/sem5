const rpcServer = require('rpc-websockets').Server; 

const server = new rpcServer({ port: 4000, host: 'localhost' });
server.setAuth(l => l.login === 'nikitka' && l.password === '111');
// WebSocket - протокол прикладного уровня, используемый для обмена 
// данными посредством установки постоянного соеденения между клиентом и сервером.

// Какой канал связи используется в WebSocket? Дуплексный
// Дуплексный эта два симплексных, то есть двустороннее соединенике
// RPC (Remote Procedure Call) — это способ вызывать функцию на другом 
// компьютере/процессе так, будто она локальная.

// square - public
server.register('square', params => {
    if (params.length === 1) {
        // Площадь круга
        const r = params[0];
        return Math.PI * r * r;
    } else if (params.length === 2) {
        // Площадь прямоугольника
        const a = params[0];
        const b = params[1];
        return a * b;
    }
    return 0;
}).public();

// sum - public

server.register('sum', params => {
    let sum = 0;
    params.forEach(elem => {
        if (typeof elem === 'number')
            sum += elem;
    });
    return sum;
}).public();

// mul - public
server.register('mul', params => {
    let mul = 1;
    params.forEach(elem => {
        if (typeof elem === 'number')
            mul *= elem;
    });
    return mul;
}).public();

// fib - protected
server.register('fib', params => {
    if (params.length !== 1 || typeof params[0] !== 'number')
        return [];
    const n = params[0];
    return fibonacci(n);
}).protected();

// fact - protected
server.register('fact', params => {
    if (params.length !== 1 || typeof params[0] !== 'number')
        return 1;
    const n = params[0];
    return factorial(n);
}).protected();

function factorial(n) {
    if (n < 0) return 1;
    if (n === 0 || n === 1) return 1;
    return n * factorial(n - 1);
}

function fibonacci(n) {
    if (n <= 0) return [];
    if (n === 1) return [1];
    if (n === 2) return [1, 1];
    
    const result = [1, 1];
    for (let i = 2; i < n; i++) {
        result.push(result[i - 1] + result[i - 2]);
    }
    return result;
}

console.log('RPC Server running at ws://localhost:4000');