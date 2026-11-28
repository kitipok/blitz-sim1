@echo off
cd /d "%~dp0"
where docker >nul 2>&1 || (echo Please install and start Docker Desktop first. & pause & exit /b 1)
if not exist .env powershell -NoProfile -Command "Set-Content -Encoding ASCII '.env' ('POSTGRES_PASSWORD=' + [guid]::NewGuid().ToString('N'))"
docker compose up -d --build
if errorlevel 1 (echo Start failed. Run docker compose logs game for details. & pause & exit /b 1)
powershell -NoProfile -Command "for($i=0;$i -lt 90;$i++){try{if((Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 'http://localhost:3000/api/health').StatusCode -eq 200){Start-Process 'http://localhost:3000';exit 0}}catch{};Start-Sleep -Seconds 2};exit 1"
if errorlevel 1 echo Open http://localhost:3000 after the game has started.
pause
