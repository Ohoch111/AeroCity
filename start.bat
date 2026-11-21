@echo off
chcp 65001 > nul
echo =======================================================
echo          AeroCity-Astana — Запуск системы
echo =======================================================
echo.
echo 1. Запуск бэкенд-сервера FastAPI (порт 8000)...
start "AeroCity-Astana API Server" "C:\Users\Sultan\AppData\Local\Python\bin\python.exe" -m uvicorn server.app:app --port 8000

echo 2. Ожидание готовности сервера...
timeout /t 2 > nul

echo 3. Открытие 3D-веб-интерфейса в браузере...
start "" "%~dp0frontend\index.html"

echo.
echo [ГОТОВО] Сервер запущен, веб-интерфейс открыт!
echo - Документация API Swagger: http://localhost:8000/docs
echo - Нажмите любую клавишу для закрытия этого окна.
echo.
pause
