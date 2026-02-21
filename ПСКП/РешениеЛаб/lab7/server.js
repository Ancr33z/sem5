// server.js

const http = require('http');
const staticHandler = require('./m07-01');

const PORT = 3000;
const STATIC_ROOT_DIR = 'static';

const requestListener = staticHandler(STATIC_ROOT_DIR);

const server = http.createServer(requestListener);

server.listen(PORT, () => {
    console.log(`Server 07-01 running at http://localhost:${PORT}/`);
    console.log(`Serving static files from directory: ${STATIC_ROOT_DIR}`);
});