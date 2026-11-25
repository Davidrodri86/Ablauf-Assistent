@echo off
chcp 65001 > nul
title Ablauf-Assistent Updater
cls

echo ========================================================
echo   [ABLAUF-ASSISTENT] SYSTEM-UPDATE
echo ========================================================
echo.

cd /d "%~dp0"

echo [INFO] Beende aktive Server-Dienste...
taskkill /f /im node.exe >nul 2>&1
timeout /t 2 /nobreak >nul

REM ========================================================
REM 1. GIT-VERBINDUNG MIT READ-ONLY-TOKEN EINRICHTEN
REM ========================================================
echo [INFO] Richte sichere GitHub-Verbindung ein...
if not exist ".git" (
    git init
)
git branch -M main

git remote remove origin >nul 2>&1
git remote add origin https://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@github.com/Davidrodri86/Ablauf-Assistent.git
echo [OK] Authentifizierung erfolgreich hinterlegt.
echo.

REM ========================================================
REM 2. SICHERHEITS-TRESOR FUER LIZENZ & PRAXIS-DATEN
REM ========================================================
echo [INFO] Sichere lokale Lizenz- und Praxisdaten...
if exist ".system_config.json" (
    copy /y ".system_config.json" ".system_config.json.bak" >nul
    echo [OK] Lizenz im lokalen Tresor gesichert.
)
if exist "praxis_db.json" (
    copy /y "praxis_db.json" "praxis_db.json.bak" >nul
    echo [OK] Praxis-Datenbank im lokalen Tresor gesichert.
)
echo.

REM ========================================================
REM 3. GITHUB-UPDATE HERUNTERLADEN & STRUKTUR BEREINIGEN
REM ========================================================
echo [INFO] Lade neueste Version von GitHub herunter...
git fetch origin main
if %errorlevel% neq 0 (
    echo [FEHLER] Verbindung zu GitHub fehlgeschlagen! Bitte Internetverbindung pruefen.
    if exist ".system_config.json.bak" copy /y ".system_config.json.bak" ".system_config.json" >nul
    if exist "praxis_db.json.bak" copy /y "praxis_db.json.bak" "praxis_db.json" >nul
    pause
    exit /b %errorlevel%
)

git checkout -B main origin/main
git reset --hard origin/main
git branch --set-upstream-to=origin/main main >nul 2>&1

if exist "Ablauf-Assistent-main\package.json" (
    echo [INFO] Entpacke Dateien in das Hauptverzeichnis...
    xcopy /e /y /i "Ablauf-Assistent-main\*" "." >nul
    rmdir /s /q "Ablauf-Assistent-main"
    echo [OK] Ordnerstruktur bereinigt.
)
echo.

REM ========================================================
REM 4. LIZENZ & PRAXIS-DATEN WIEDERHERSTELLEN
REM ========================================================
echo [INFO] Stelle Lizenz- und Praxisdaten wieder her...
if exist ".system_config.json.bak" (
    copy /y ".system_config.json.bak" ".system_config.json" >nul
    del /f /q ".system_config.json.bak" >nul
    echo [OK] Lizenzschutz aktiv: Lizenz bleibt unberuehrt!
)
if exist "praxis_db.json.bak" (
    copy /y "praxis_db.json.bak" "praxis_db.json" >nul
    del /f /q "praxis_db.json.bak" >nul
    echo [OK] Praxis-Datenbank erfolgreich beibehalten!
)
echo.

REM ========================================================
REM 5. DEPENDENCIES & PRODUKTIONS-BUILD
REM ========================================================
echo [INFO] Aktualisiere System-Pakete...
call npm install --no-audit --no-fund
echo.

echo [INFO] Erstelle optimierten Produktions-Build...
call npm run build
if %errorlevel% neq 0 (
    echo [FEHLER] Frontend-Build fehlgeschlagen! Bitte Fehlermeldung pruefen.
    pause
    exit /b %errorlevel%
)
echo.

echo ========================================================
echo   [OK] UPDATE ERFOLGREICH ABGESCHLOSSEN!
echo   Starte Server neu...
echo ========================================================
echo.

start "" "http://localhost:3000"
start "Praxis-Server (Port 3000)" cmd /k "node server.js"
exit