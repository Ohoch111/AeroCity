Write-Host "=======================================================" -ForegroundColor Cyan
Write-Host "         AeroCity-Astana — Запуск системы" -ForegroundColor Cyan
Write-Host "=======================================================" -ForegroundColor Cyan
Write-Host ""

$pythonPath = "C:\Users\Sultan\AppData\Local\Python\bin\python.exe"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "1. Запуск бэкенда FastAPI (порт 8000)..." -ForegroundColor Yellow
Start-Process -FilePath $pythonPath -ArgumentList "-m uvicorn server.app:app --port 8000"

Start-Sleep -Seconds 2

Write-Host "2. Открытие 3D-интерфейса в браузере..." -ForegroundColor Yellow
$htmlPath = Join-Path $scriptDir "frontend\index.html"
Start-Process $htmlPath

Write-Host ""
Write-Host "[ГОТОВО] Сервер работает, сайт открыт!" -ForegroundColor Green
Write-Host "Swagger API Docs: http://localhost:8000/docs" -ForegroundColor Gray
