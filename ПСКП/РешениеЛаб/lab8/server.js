const http = require("http");
const url = require("url");
const fs = require("fs");
const path = require("path");
const { StringDecoder } = require("string_decoder");
const xml2js = require("xml2js");
const builder = new xml2js.Builder();

let KeepAliveTimeout = 5000; 

const server = http.createServer();

server.keepAliveTimeout = KeepAliveTimeout;

server.on("request", (req, res) => {
    const parsed = url.parse(req.url, true);
    const pathname = parsed.pathname;

    // ЗАДАНИЕ 01 
    if (pathname === "/connection") {
        if (parsed.query.set) {
            KeepAliveTimeout = Number(parsed.query.set);
            server.keepAliveTimeout = KeepAliveTimeout;
            res.writeHead(201, { 'Content-Type': 'text/plain; charset=utf-8'});
            res.end(`Установлено новое значение KeepAliveTimeout=${KeepAliveTimeout}`);
        } else {
            res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8'});
            res.end(`Текущее значение KeepAliveTimeout=${server.keepAliveTimeout}`);
        }
        return;
    }

    // ЗАДАНИЕ 02 
    if (pathname === "/headers") {
        res.setHeader("X-Custom-Header", "MyHeaderValue");

        res.write(" Request Headers \n");
        for (let h in req.headers) res.write(`${h}: ${req.headers[h]}\n`);

        res.write("\nResponse Headers \n");
        const hdrs = res.getHeaders();
        for (let h in hdrs) res.write(`${h}: ${hdrs[h]}\n`);

        res.end();
        return;
    }

    // ЗАДАНИЕ 03 
    if (pathname === "/parameter" && req.method === "GET" && parsed.query.x) {
        let { x, y } = parsed.query;
        if (!isNaN(x) && !isNaN(y)) {
            x = Number(x); y = Number(y);
            res.end(`sum=${x + y}; sub=${x - y}; mult=${x * y}; div=${x / y}`);
        } else {
            res.end("Ошибка: x и y должны быть числами");
        }
        return;
    }

    // ЗАДАНИЕ 04 
    if (pathname.startsWith("/parameter/")) {
        const parts = pathname.split("/");
        const x = parts[2];
        const y = parts[3];

        if (!isNaN(x) && !isNaN(y)) {
            const nx = Number(x), ny = Number(y);
            res.end(`sum=${nx + ny}; sub=${nx - ny}; mult=${nx * ny}; div=${nx / ny}`);
        } else {
            res.end(`URI: ${req.url}`);
        }
        return;
    }

    // ЗАДАНИЕ 05 
    if (pathname === "/close") {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8'});
        res.end("Сервер будет закрыт через 10 секунд...");
        setTimeout(() => server.close(), 10000);
        return;
    }

    // ЗАДАНИЕ 06 
    if (pathname === "/socket") {
        res.end(
            `Client: ${req.socket.remoteAddress}:${req.socket.remotePort}\n` +
            `Server: ${req.socket.localAddress}:${req.socket.localPort}`
        );
        return;
    }

    // ЗАДАНИЕ 07 
    if (pathname === "/req-data" && req.method === "POST") {
        let body = "";
        req.on("data", chunk => {
            body += chunk;
            console.log("Получен кусок:", chunk.length);
        });
        req.on("end", () => res.end("Данные получены. Размер: " + body.length));
        return;
    }

    // ЗАДАНИЕ 08
    if (pathname === "/resp-status") {
        const code = parsed.query.code || 200;
        const mess = parsed.query.mess || "OK";

        res.statusCode = Number(code);
        res.statusMessage = mess;
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8'}); 
        res.end(`Статус изменён: ${code} ${mess}`);
        return;
    }

    // ЗАДАНИЕ 09 
    // ВОПРОС: Как браузер понимает, куда отправлять форму (про location)?
    // ОТВЕТ: Браузер определяет URL для отправки формы по следующему алгоритму:
    // 1. Если в форме указан атрибут action="URL", то форма отправляется на этот URL
    // 2. Если атрибут action отсутствует (как в данном случае), браузер использует ТЕКУЩИЙ URL страницы


    // СИНТАКСИС атрибутов формы:
    // <form action="URL" method="GET|POST" enctype="...">
    // 
    // ПРИМЕРЫ:
    // 1. Форма с указанием action и method:
    //    <form action="/formparameter" method="POST">
    //    → Отправит данные на /formparameter методом POST

    // - method может быть "GET" или "POST" (по умолчанию GET)
    // - action может быть абсолютным URL, относительным путем или отсутствовать
    // - Если action отсутствует, используется текущий URL страницы
    if (pathname === "/formparameter") {
        if (req.method === "GET") {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8'});
            res.end(`
                <form method="POST">
                    <input type="text" name="text"><br>
                    <input type="number" name="num"><br>
                    <input type="date" name="date"><br>
                    <input type="checkbox" name="check"><br>
                    <input type="radio" name="r" value="yes"> YES
                    <input type="radio" name="r" value="no"> NO<br>
                    <textarea name="area"></textarea><br>
                    <input type="submit" name="btn" value="one">
                    <input type="submit" name="btn" value="two">
                </form>
            `);
        } else if (req.method === "POST") {
            let body = "";
            req.on("data", chunk => body += chunk);
            req.on("end", () => res.end(body));
        }
        return;
    }

    // ЗАДАНИЕ 10
    if (pathname === "/json" && req.method === "POST") {
        let body = "";
        req.on("data", chunk => body += chunk);
        req.on("end", () => {
            const data = JSON.parse(body);
            const values = Object.values(data.o);
            const concatO = values.join(", ");

            const response = {
                __comment: "Ответ.Лабораторная работа 8/10",
                x_plus_y: data.x + data.y,
                Concatination_s_o: data.s + " " + concatO,
                Length_m: data.m.length
            };

            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify(response));
        });
        return;
    }



    let responseIdCounter = 33; 

    // ЗАДАНИЕ 11 
    if (pathname === "/xml" && req.method === "POST") {
        let body = "";
        req.on("data", chunk => body += chunk);
        req.on("end", () => {
            if (!body) {
                res.writeHead(400, { "Content-Type": "text/plain" });
                res.end("Bad Request: Empty body");
                return;
            }

            xml2js.parseString(body, (err, obj) => {
                if (err) {
                    console.error("XML Parse Error:", err);
                    res.writeHead(400, { "Content-Type": "text/plain" });
                    res.end("Bad Request: Invalid XML format");
                    return;
                }

                const requestData = obj.request || {};
                const requestId = requestData.$.id || 'N/A';
                const xs = requestData.x || []; 
                const ms = requestData.m || [];
                const sumX = xs.reduce((acc, v) => {
                    const num = Number(v.$.value);
                    return acc + (isNaN(num) ? 0 : num); 
                }, 0);
                
                const concatM = ms.reduce((acc, v) => acc + v.$.value, "");


                const responseId = responseIdCounter++;
                
                const responseObject = {
                    response: {
                        $: { 
                            'id': String(responseId), 
                            'request-id': requestId 
                        },
                        sum: {
                            $: {
                                'element': 'x', 
                                'result': String(sumX) 
                            }
                        },
                        concat: {
                            $: {
                                'element': 'm', 
                                'result': concatM 
                            }
                        }
                    }
                };

                const xml = builder.buildObject(responseObject);

                res.writeHead(200, { "Content-Type": "text/xml" });
                res.end(xml);
            });
        });
        return;
    }

    // ЗАДАНИЕ 12 
    if (pathname === "/files") {
        const dir = path.join(__dirname, "static");
        fs.readdir(dir, (err, files) => {
            res.setHeader("X-static-files-count", files.length);
            res.end("Файлов: " + files.length);
        });
        return;
    }

    // ЗАДАНИЕ 13 
    if (pathname.startsWith("/files/")) {
        const filename = pathname.replace("/files/", "");
        const filepath = path.join(__dirname, "static", filename);

        if (!fs.existsSync(filepath)) {
            res.statusCode = 404;
            res.end("File not found");
            return;
        }
        fs.createReadStream(filepath).pipe(res);
        return;
    }

    // ЗАДАНИЕ 14
    // ВОПРОС: Как данные в запросе идут в формате multipart/form-data?
    // ОТВЕТ: multipart/form-data - это специальный формат кодирования данных формы для отправки файлов
    // 
    // СТРУКТУРА multipart/form-data:
    // 1. Content-Type: multipart/form-data; boundary=----WebKitFormBoundaryA1B2C3D4 - это заголовок запроса
    //    boundary - это уникальная строка-разделитель между частями данных, типо она генерирует строку раздлетель для данных
    // 2. Каждая часть (part) отделяется строкой --boundary, которая равна например ----WebKitFormBoundaryA1B2C3D4
    // 3. Последняя граница заканчивается на --boundary-- (с двумя дефисами в конце)
    // 
    if (pathname === "/upload") {
        if (req.method === "GET") {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8'});
            res.end(`
                <form method="POST" enctype="multipart/form-data">
                    <input type="file" name="file"><br>
                    <input type="file" name="file2"><br>
                    <input type="submit">
                </form>
            `);
        } else if (req.method === "POST") {
            // Извлекаем boundary из заголовка Content-Type
            // Формат: "multipart/form-data; boundary=----WebKitFormBoundaryA1B2C3D4"
            const boundary = req.headers["content-type"].split("boundary=")[1]; // ----WebKitFormBoundaryA1B2C3D4
            let body = Buffer.alloc(0);

            // Собираем все данные запроса в буфер (файлы могут быть большими)
            req.on("data", chunk => body = Buffer.concat([body, chunk]));
            req.on("end", () => {
                // Разбиваем тело запроса по границам (boundary)
                console.log(body.toString());
                // Каждая часть между --boundary и следующей --boundary - это отдельное поле формы
                const parts = body.toString().split(`--${boundary}`);
                
                // Ищем часть, которая содержит файл (имеет атрибут filename=)
                const filePart = parts.find(p => p.includes("filename="));

                // Извлекаем имя файла из заголовка Content-Disposition
                // Формат: Content-Disposition: form-data; name="file"; filename="test.txt"
                const matchName = /filename="(.+?)"/.exec(filePart);
                const filename = matchName[1];

                // Извлекаем содержимое файла
                // Структура части: [заголовки]\r\n\r\n[данные файла]\r\n--boundary--
                // split("\r\n\r\n") разделяет заголовки и данные
                // [1] - это данные после заголовков
                // replace(/\r\n--$/, "") убирает завершающие символы границы
                const fileData = filePart.split("\r\n\r\n")[1].replace(/\r\n--$/, "");

                // Сохраняем файл
                fs.writeFileSync(path.join(__dirname, "static", filename), fileData, "binary");
                res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8'});
                res.end("Файл загружен");
            });
        }
        return;
    }

    res.statusCode = 404;
    res.end("Not found");
});


server.listen(3000, () => console.log("Server running on port 3000"));
