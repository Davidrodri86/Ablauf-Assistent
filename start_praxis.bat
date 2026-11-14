@echo off
chcp 65001 > nul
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

REM Lokale Praxisdaten vor dem Abgleich sichern
if exist ".system_config.json" copy /y ".system_config.json" ".system_config.json.bak" >nul
if exist "praxis_db.json" copy /y "praxis_db.json" "praxis_db.json.bak" >nul

echo [INFO] Pruefe auf GitHub-Aktualisierungen...
if exist ".git" (
  git branch --set-upstream-to=origin/main main >nul 2>&1
  git pull origin main
  if %errorlevel% neq 0 (
    echo [WARNUNG] git pull nicht erfolgreich. Starte mit bestehendem Code...
  )
) else (
  echo [INFO] Kein Git-Repository verknuepft. Starte mit lokalem Code...
)

REM Falls ein Unterordner entpackt wurde, automatisch auf Hauptebene ziehen
if exist "Ablauf-Assistent-main\package.json" (
  xcopy /e /y /i "Ablauf-Assistent-main\*" "." >nul
  rmdir /s /q "Ablauf-Assistent-main"
)

REM Gesicherte Praxisdaten wiederherstellen
if exist ".system_config.json.bak" (
  copy /y ".system_config.json.bak" ".system_config.json" >nul
  del /f /q ".system_config.json.bak" >nul
)
if exist "praxis_db.json.bak" (
  copy /y "praxis_db.json.bak" "praxis_db.json" >nul
  del /f /q "praxis_db.json.bak" >nul
)
echo.

echo [INFO] Pruefe System-Pakete...
call npm install --no-audit --no-fund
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