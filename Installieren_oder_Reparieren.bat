@echo off
title Ablauf-Assistent - Installation und Reparatur
cls

echo ========================================================
echo   ABLAUF-ASSISTENT - AUTOMATISCHE EINRICHTUNG
echo ========================================================
echo.

cd /d "%~dp0"

REM Falls die Datei in einem Unterordner entpackt wurde (z. B. D:\Software\Ablauf\Installieren_oder_Reparieren),
REM automatisch in den eigentlichen Praxis-Ordner wechseln!
if not exist "praxis_db.json" (
    if exist "..\praxis_db.json" (
        cd /d "%~dp0.."
    ) else if exist "..\server.js" (
        cd /d "%~dp0.."
    )
)

echo Zielordner: %CD%
echo.

REM 1. Pruefen ob Node.js und Git installiert sind
where node >nul 2>&1
if errorlevel 1 (
    echo [FEHLER] Node.js ist auf diesem PC nicht installiert.
    echo Bitte installieren Sie Node.js von https://nodejs.org und starten Sie diese Datei erneut.
    pause
    exit /b 1
)

where git >nul 2>&1
if errorlevel 1 (
    echo [FEHLER] Git ist auf diesem PC nicht installiert.
    echo Bitte installieren Sie Git for Windows von https://git-scm.com und starten Sie diese Datei erneut.
    pause
    exit /b 1
)

echo [1/5] Beende laufende Server-Prozesse...
taskkill /f /im node.exe >nul 2>&1
timeout /t 2 /nobreak >nul

echo [2/5] Sichere bestehende Lizenz- und Praxisdaten...
if exist ".system_config.json" (
    copy /y ".system_config.json" ".system_config.json.bak" >nul
    echo       - Lizenz gesichert.
)
if exist "praxis_db.json" (
    copy /y "praxis_db.json" "praxis_db.json.bak" >nul
    echo       - Praxis-Datenbank gesichert.
)

echo [3/5] Verknuepfe mit Update-Server auf GitHub...
if not exist ".git" (
    git init >nul 2>&1
)
git branch -M main >nul 2>&1
git remote remove origin >nul 2>&1
git remote add origin https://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@github.com/Davidrodri86/Ablauf-Assistent.git
git fetch origin main
if errorlevel 1 (
    echo [FEHLER] Verbindung zum Update-Server fehlgeschlagen.
    echo Bitte pruefen Sie die Internetverbindung dieses PCs.
    if exist ".system_config.json.bak" copy /y ".system_config.json.bak" ".system_config.json" >nul
    if exist "praxis_db.json.bak" copy /y "praxis_db.json.bak" "praxis_db.json" >nul
    pause
    exit /b 1
)

git checkout -B main origin/main
git reset --hard origin/main
git branch --set-upstream-to=origin/main main >nul 2>&1

if exist "Ablauf-Assistent-main\package.json" (
    xcopy /e /y /i "Ablauf-Assistent-main\*" "." >nul
    rmdir /s /q "Ablauf-Assistent-main"
)

if exist ".system_config.json.bak" (
    copy /y ".system_config.json.bak" ".system_config.json" >nul
    del /f /q ".system_config.json.bak" >nul
)
if exist "praxis_db.json.bak" (
    copy /y "praxis_db.json.bak" "praxis_db.json" >nul
    del /f /q "praxis_db.json.bak" >nul
)

echo [4/5] Installiere Komponenten und erstelle Anwendung...
call npm install --no-audit --no-fund
call npm run build
if errorlevel 1 (
    echo [FEHLER] Beim Erstellen der Anwendung ist ein Fehler aufgetreten.
    pause
    exit /b 1
)

echo [5/5] Erstelle Desktop-Verknuepfung und starte Server...
powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut([Environment]::GetFolderPath('Desktop') + '\Ablauf-Assistent starten.lnk'); $s.TargetPath = '%CD%\start_praxis.bat'; $s.WorkingDirectory = '%CD%'; $s.Save()" >nul 2>&1

echo.
echo ========================================================
echo   INSTALLATION ERFOLGREICH ABGESCHLOSSEN!
echo   Ab sofort werden alle Updates automatisch installiert.
echo ========================================================
echo.

start "" "http://localhost:3000"
start "Praxis-Server" cmd /k "node server.js"
exit