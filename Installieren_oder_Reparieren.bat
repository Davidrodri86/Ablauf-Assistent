@echo off
title Ablauf-Assistent - Installation und Update
cls

echo ========================================================
echo   ABLAUF-ASSISTENT - INSTALLATION UND UPDATE
echo ========================================================
echo.

cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 (
    echo [FEHLER] Node.js ist auf diesem PC nicht installiert.
    echo Bitte installieren Sie Node.js von https://nodejs.org und starten Sie diese Datei erneut.
    pause
    exit /b 1
)

echo [1/4] Beende laufende Server-Prozesse...
taskkill /f /im node.exe >nul 2>&1
timeout /t 2 /nobreak >nul

echo [2/4] Pruefe Praxisdaten und Lizenz...
if exist "praxis_db.json" echo       - Bestehende Praxis-Datenbank gefunden und geschuetzt.
if exist ".system_config.json" echo       - Bestehende Lizenz gefunden und geschuetzt.

echo [3/4] Installiere benoetigte Server-Pakete...
call npm install --omit=dev --no-audit --no-fund
if errorlevel 1 (
    echo [FEHLER] Installation der Server-Pakete fehlgeschlagen.
    pause
    exit /b 1
)

echo [4/4] Erstelle Desktop-Verknuepfung und starte Server...
powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut([Environment]::GetFolderPath('Desktop') + '\Ablauf-Assistent starten.lnk'); $s.TargetPath = '%CD%\start_praxis.bat'; $s.WorkingDirectory = '%CD%'; $s.Save()" >nul 2>&1

echo.
echo ========================================================
echo   FERTIG! Der Ablauf-Assistent wird jetzt geoeffnet.
echo ========================================================
echo.

start "" "http://localhost:3000"
start "Praxis-Server" cmd /k "node server.js"
exit