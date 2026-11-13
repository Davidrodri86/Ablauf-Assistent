@echo off
title Ablauf-Assistent Praxisbetrieb
cls

echo ========================================================
echo   [ABLAUF-ASSISTENT] PRAXISBETRIEB STARTEN
echo ========================================================
echo.

cd /d "%~dp0"

echo [INFO] Beende eventuell haengende Vorprozesse...
taskkill /f /im node.exe >nul 2>&1
timeout /t 1 /nobreak >nul

echo [INFO] Pruefe auf GitHub-Aktualisierungen...
git pull
if %errorlevel% neq 0 (
  echo [WARNUNG] git pull nicht erfolgreich. Starte mit bestehendem Code...
)
echo.

echo [INFO] Pruefe System-Pakete...
call npm install
echo.

echo [INFO] Kompiliere frisches Produktions-Frontend...
call npm run build
if %errorlevel% neq 0 (
  echo [FEHLER] Frontend-Build fehlgeschlagen! Bitte Fehlermeldung pruefen.
  pause
  exit /b %errorlevel%
)
echo.

echo [OK] Starte gesicherten Praxis-Server auf Port 3000...
echo.
echo ========================================================
echo   Das System ist unter http://localhost:3000 erreichbar.
echo   Dieses Fenster muss geoeffnet bleiben!
echo ========================================================
echo.

start "" "http://localhost:3000"

node server.js
pause