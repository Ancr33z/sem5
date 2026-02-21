const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');

const PORT = 3000;
const STUDENT_FILE = './StudentList.json';
const BACKUP_DIR = './backup';

// Создаем директорию для бэкапов, если её нет
if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

// Инициализируем файл студентов, если его нет
if (!fs.existsSync(STUDENT_FILE)) {
    fs.writeFileSync(STUDENT_FILE, JSON.stringify([], null, 2));
}

// Функция для чтения списка студентов
function readStudents() {
    try {
        const data = fs.readFileSync(STUDENT_FILE, 'utf8');
        return JSON.parse(data);
    } catch (e) {
        return null;
    }
}

// Функция для записи списка студентов
function writeStudents(students) {
    try {
        fs.writeFileSync(STUDENT_FILE, JSON.stringify(students, null, 2));
        return true;
    } catch (e) {
        return false;
    }
}

// Функция для отправки уведомлений всем подключенным клиентам
function notifyClients(message) {
    wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify(message));
        }
    });
}

// Функция для создания бэкапа
function createBackup() {
    const now = new Date();
    const timestamp = now.getFullYear().toString() +
        String(now.getMonth() + 1).padStart(2, '0') +
        String(now.getDate()).padStart(2, '0') +
        String(now.getHours()).padStart(2, '0') +
        String(now.getMinutes()).padStart(2, '0') +
        String(now.getSeconds()).padStart(2, '0');
    
    const backupName = `${timestamp}_StudentList.json`;
    const backupPath = path.join(BACKUP_DIR, backupName);
    
    setTimeout(() => {
        fs.copyFile(STUDENT_FILE, backupPath, (err) => {
            if (err) {
                console.error('Backup error:', err);
            } else {
                console.log(`Backup created: ${backupName}`);
            }
        });
    }, 2000);
}

// Функция для получения списка бэкапов
function getBackups() {
    try {
        const files = fs.readdirSync(BACKUP_DIR);
        return files.filter(f => f.endsWith('_StudentList.json')).map(f => {
            const stats = fs.statSync(path.join(BACKUP_DIR, f));
            return {
                filename: f,
                created: stats.birthtime
            };
        });
    } catch (e) {
        return [];
    }
}

// Отслеживание изменений файла
let fileWatcher = fs.watchFile(STUDENT_FILE, (curr, prev) => {
    if (curr.mtime !== prev.mtime) {
        notifyClients({ type: 'file_changed', message: 'StudentList.json был изменен' });
    }
});

// HTTP сервер
const httpServer = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    const url = req.url;
    const method = req.method;

    // GET / - полный список студентов
    if (method === 'GET' && url === '/') {
        const students = readStudents();
        if (students === null) {
            res.writeHead(500);
            res.end(JSON.stringify({ error: 1, message: 'ошибка чтения файла ' + path.resolve(STUDENT_FILE) }));
        } else {
            res.writeHead(200);
            res.end(JSON.stringify(students));
        }
        return;
    }

    // GET /backup - список бэкапов
    if (method === 'GET' && url === '/backup') {
        const backups = getBackups();
        res.writeHead(200);
        res.end(JSON.stringify(backups));
        return;
    }

    // GET /n - студент с id=n
    if (method === 'GET' && url.match(/^\/\d+$/)) {
        const id = parseInt(url.substring(1));
        const students = readStudents();
        if (students === null) {
            res.writeHead(500);
            res.end(JSON.stringify({ error: 1, message: 'ошибка чтения файла ' + path.resolve(STUDENT_FILE) }));
        } else {
            const student = students.find(s => s.id === id);
            if (student) {
                res.writeHead(200);
                res.end(JSON.stringify(student));
            } else {
                res.writeHead(404);
                res.end(JSON.stringify({ error: 2, message: `студент с id равным ${id} не найден` }));
            }
        }
        return;
    }

    // POST / - добавление студента
    if (method === 'POST' && url === '/') {
        let body = '';
        req.on('data', chunk => {
            body += chunk.toString();
        });
        req.on('end', () => {
            try {
                const newStudent = JSON.parse(body);
                const students = readStudents();
                if (students === null) {
                    res.writeHead(500);
                    res.end(JSON.stringify({ error: 1, message: 'ошибка чтения файла ' + path.resolve(STUDENT_FILE) }));
                    return;
                }
                
                const existing = students.find(s => s.id === newStudent.id);
                if (existing) {
                    res.writeHead(400);
                    res.end(JSON.stringify({ error: 3, message: `студент с id равным ${newStudent.id} уже есть` }));
                } else {
                    students.push(newStudent);
                    if (writeStudents(students)) {
                        res.writeHead(200);
                        res.end(JSON.stringify(newStudent));
                        notifyClients({ type: 'student_added', student: newStudent });
                    } else {
                        res.writeHead(500);
                        res.end(JSON.stringify({ error: 1, message: 'ошибка записи файла ' + path.resolve(STUDENT_FILE) }));
                    }
                }
            } catch (e) {
                res.writeHead(400);
                res.end(JSON.stringify({ error: 1, message: 'ошибка парсинга JSON' }));
            }
        });
        return;
    }

    // PUT / - обновление студента
    if (method === 'PUT' && url === '/') {
        let body = '';
        req.on('data', chunk => {
            body += chunk.toString();
        });
        req.on('end', () => {
            try {
                const updatedStudent = JSON.parse(body);
                const students = readStudents();
                if (students === null) {
                    res.writeHead(500);
                    res.end(JSON.stringify({ error: 1, message: 'ошибка чтения файла ' + path.resolve(STUDENT_FILE) }));
                    return;
                }
                
                const index = students.findIndex(s => s.id === updatedStudent.id);
                if (index === -1) {
                    res.writeHead(404);
                    res.end(JSON.stringify({ error: 2, message: `студент с id равным ${updatedStudent.id} не найден` }));
                } else {
                    students[index] = updatedStudent;
                    if (writeStudents(students)) {
                        res.writeHead(200);
                        res.end(JSON.stringify(updatedStudent));
                        notifyClients({ type: 'student_updated', student: updatedStudent });
                    } else {
                        res.writeHead(500);
                        res.end(JSON.stringify({ error: 1, message: 'ошибка записи файла ' + path.resolve(STUDENT_FILE) }));
                    }
                }
            } catch (e) {
                res.writeHead(400);
                res.end(JSON.stringify({ error: 1, message: 'ошибка парсинга JSON' }));
            }
        });
        return;
    }

    // DELETE /n - удаление студента
    if (method === 'DELETE' && url.match(/^\/\d+$/)) {
        const id = parseInt(url.substring(1));
        const students = readStudents();
        if (students === null) {
            res.writeHead(500);
            res.end(JSON.stringify({ error: 1, message: 'ошибка чтения файла ' + path.resolve(STUDENT_FILE) }));
        } else {
            const index = students.findIndex(s => s.id === id);
            if (index === -1) {
                res.writeHead(404);
                res.end(JSON.stringify({ error: 2, message: `студент с id равным ${id} не найден` }));
            } else {
                const deletedStudent = students[index];
                students.splice(index, 1);
                if (writeStudents(students)) {
                    res.writeHead(200);
                    res.end(JSON.stringify(deletedStudent));
                    notifyClients({ type: 'student_deleted', student: deletedStudent });
                } else {
                    res.writeHead(500);
                    res.end(JSON.stringify({ error: 1, message: 'ошибка записи файла ' + path.resolve(STUDENT_FILE) }));
                }
            }
        }
        return;
    }

    // POST /backup - создание бэкапа
    if (method === 'POST' && url === '/backup') {
        createBackup();
        res.writeHead(200);
        res.end(JSON.stringify({ message: 'Backup creation initiated' }));
        return;
    }

    // DELETE /backup/yyyyddmm - удаление старых бэкапов
    if (method === 'DELETE' && url.match(/^\/backup\/\d{8}$/)) {
        const dateStr = url.substring(8);
        const year = parseInt(dateStr.substring(0, 4));
        const month = parseInt(dateStr.substring(4, 6));
        const day = parseInt(dateStr.substring(6, 8));
        const cutoffDate = new Date(year, month - 1, day, 0, 0, 0);
        
        const backups = getBackups();
        let deletedCount = 0;
        
        backups.forEach(backup => {
            const backupDate = new Date(backup.created);
            if (backupDate < cutoffDate) {
                try {
                    fs.unlinkSync(path.join(BACKUP_DIR, backup.filename));
                    deletedCount++;
                } catch (e) {
                    console.error('Error deleting backup:', e);
                }
            }
        });
        
        res.writeHead(200);
        res.end(JSON.stringify({ message: `Deleted ${deletedCount} backup(s)` }));
        return;
    }

    // 404 для неизвестных маршрутов
    res.writeHead(404);
    res.end(JSON.stringify({ error: 404, message: 'Not found' }));
});

httpServer.listen(PORT, () => {
    console.log(`HTTP Server running at http://localhost:${PORT}/`);
});

// WebSocket сервер для уведомлений
const wss = new WebSocket.Server({ port: 4000, host: 'localhost' });

wss.on('connection', (ws) => {
    console.log('WebSocket client connected');
    
    ws.on('close', () => {
        console.log('WebSocket client disconnected');
    });
    
    ws.on('error', (err) => {
        console.error('WebSocket error:', err);
    });
});

console.log('WebSocket Server running at ws://localhost:4000');