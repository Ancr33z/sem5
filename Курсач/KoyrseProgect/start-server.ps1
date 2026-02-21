# Скрипт для запуска сервера
Write-Host "🚀 Запуск сервера..." -ForegroundColor Green
Write-Host ""

# Проверяем наличие .env
if (-not (Test-Path .env)) {
    Write-Host "❌ Файл .env не найден!" -ForegroundColor Red
    Write-Host "Создайте файл .env с настройками БД" -ForegroundColor Yellow
    exit 1
}

# Проверяем, не занят ли порт
$port = 5000
$portInUse = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue
if ($portInUse) {
    Write-Host "⚠️  Порт $port уже занят!" -ForegroundColor Yellow
    Write-Host "Закройте процесс или измените SERVER_PORT в .env" -ForegroundColor Yellow
    exit 1
}

Write-Host "✅ Порт $port свободен" -ForegroundColor Green
Write-Host ""
Write-Host "Запускаю сервер на порту $port..." -ForegroundColor Cyan
Write-Host "Для остановки нажмите Ctrl+C" -ForegroundColor Gray
Write-Host ""

# Запускаем сервер
node server/index.js

