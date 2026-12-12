@echo off
rem KiranaWala: double-click to start database, backend and website
cd /d "%~dp0"

start "KiranaWala Database" /min "C:\Program Files\MongoDB\Server\8.2\bin\mongod.exe" --dbpath "%~dp0backend\.mongo-data" --bind_ip 127.0.0.1
timeout /t 5 /nobreak >nul

start "KiranaWala Backend" cmd /k "cd /d %~dp0backend && npm run dev"
start "KiranaWala Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"

timeout /t 6 /nobreak >nul
start http://localhost:5173
