const rpcClient = require('rpc-websockets').Client;

const ws = new rpcClient('ws://localhost:4000/');

ws.on('open', () => {
    ws.login({ login: 'nikitka', password: '111' })
        .then(async (login) => {
            if (login) {
                await calculate();
            } else {
                console.log('[ERROR] Incorrect login or password.');
            }
        })
        .catch((error) => {
            console.log('[ERROR]', error.message);
        });
});

async function calculate() {
    try {
        const square3 = await ws.call('square', [3]);
        const square54 = await ws.call('square', [5, 4]);
        const mul1 = await ws.call('mul', [3, 5, 7, 9, 11, 13]);
        const sumResult = await ws.call('sum', [square3, square54, mul1]);
        
        const fib7 = await ws.call('fib', [7]);
        const fibSum = Array.isArray(fib7) ? fib7.reduce((a, b) => a + b, 0) : fib7;
        
        const mul2 = await ws.call('mul', [2, 4, 6]);
        
        const result = sumResult + fibSum * mul2;
        
        console.log('\nExpression: sum(square(3), square(5,4), mul(3,5,7,9,11,13)) + fib(7) * mul(2,4,6)');
        console.log(`square(3) = ${square3}`);
        console.log(`square(5,4) = ${square54}`);
        console.log(`mul(3,5,7,9,11,13) = ${mul1}`);
        console.log(`sum(...) = ${sumResult}`);
        console.log(`fib(7) = [${fib7.join(', ')}] (sum = ${fibSum})`);
        console.log(`mul(2,4,6) = ${mul2}`);
        console.log(`Result = ${result}`);
    } catch (error) {
        console.error('[ERROR]', error.message);
    } finally {
        ws.close();
    }
}