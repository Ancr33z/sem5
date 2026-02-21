const http = require("http");
const webServer = http.createServer((request, response) => {
    response.setHeader("Set-Cookie", [
        "userToken=AccessibleByJavaScript; Path=/; Max-Age=3600",
        "sessionData=OnlyServerSide; HttpOnly; Path=/"
    ]);
    
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    
    const htmlContent = `<!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <title>Демонстрация Cookies</title>
        <style>
            body { font-family: Arial, sans-serif; margin: 40px; background: #f5f5f5; }
            .container { background: white; padding: 25px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            h1 { color: #333; border-bottom: 2px solid #007acc; padding-bottom: 10px; }
            .cookie-info { background: #e8f4fd; padding: 15px; border-radius: 5px; margin: 20px 0; }
            .highlight { color: #007acc; font-weight: bold; }
        </style>
    </head>
    <body>
        <div class="container">
            <h1>Управление Cookies в браузере</h1>
            <p>Страница для демонстрации установки и чтения cookies через JavaScript.</p>
            <div class="cookie-info">
                <h3>Доступные для JavaScript cookies:</h3>
                <div id="cookieDisplay" class="highlight">Загружаются...</div>
            </div>
        </div>
        
        <script>
            function displayAvailableCookies() {
                document.getElementById("cookieDisplay").textContent = 
                    document.cookie || "Нет доступных cookies";
            }
            displayAvailableCookies();
        </script>
    </body>
    </html>`;
    
    response.end(htmlContent);
    console.log("Веб-сервер запущен по адресу: http://localhost:3000");
}).listen(3000, () => {
    console.log("Сервер готов к работе на порту 3000");
});