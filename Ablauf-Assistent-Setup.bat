@echo off
title Ablauf-Assistent - 1-Klick Installation und Update
cls

echo ====================================================================
echo   ABLAUF-ASSISTENT - AUTOMATISCHE INSTALLATION / UPDATE
echo ====================================================================
echo.

cd /d "%~dp0"

REM Zielordner bestimmen:
REM 1. Wenn die Datei bereits im Praxis-Ordner liegt (praxis_db.json oder server.js vorhanden), diesen nutzen.
REM 2. Wenn sie im Downloads-Ordner liegt, pruefen ob C:\Ablauf-Assistent existiert, sonst dort neu anlegen.
set "TARGET_DIR=%CD%"
if not exist "%TARGET_DIR%\praxis_db.json" (
    if not exist "%TARGET_DIR%\server.js" (
        set "TARGET_DIR=C:\Ablauf-Assistent"
    )
)

echo Zielordner: %TARGET_DIR%
echo.

REM 1. Pruefen ob Node.js installiert ist
where node >nul 2>&1
if errorlevel 1 (
    echo [HINWEIS] Node.js ist auf diesem PC noch nicht installiert.
    echo Die Download-Seite wird jetzt geoeffnet. Bitte installieren Sie die LTS-Version
    echo und starten Sie diese Datei danach erneut.
    start "" "https://nodejs.org/de/download"
    pause
    exit /b 1
)

echo [1/5] Beende laufende Server-Dienste...
taskkill /f /im node.exe >nul 2>&1
timeout /t 2 /nobreak >nul

if not exist "%TARGET_DIR%" (
    mkdir "%TARGET_DIR%"
)

echo [2/5] Lade neueste Version von GitHub herunter...
set "ZIP_URL=https://github.com/Davidrodri86/Ablauf-Assistent/releases/download/latest/Ablauf-Assistent-Setup.zip"
set "TEMP_ZIP=%TEMP%\Ablauf-Assistent-Setup.zip"

powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri '%ZIP_URL%' -OutFile '%TEMP_ZIP%' -UseBasicParsing"
if errorlevel 1 (
    echo [FEHLER] Download fehlgeschlagen. Bitte Internetverbindung pruefen.
    pause
    exit /b 1
)

echo [3/5] Entpacke Programmdateien und schuetze Praxisdaten...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Expand-Archive -Path '%TEMP_ZIP%' -DestinationPath '%TARGET_DIR%' -Force"
if errorlevel 1 (
    echo [FEHLER] Entpacken fehlgeschlagen. Bitte pruefen Sie Schreibrechte im Zielordner.
    pause
    exit /b 1
)
del /f /q "%TEMP_ZIP%" >nul 2>&1

cd /d "%TARGET_DIR%"

echo [4/5] Installiere Server-Komponenten...
call npm install --omit=dev --no-audit --no-fund
if errorlevel 1 (
    echo [FEHLER] Installation der Server-Pakete fehlgeschlagen.
    pause
    exit /b 1
)

echo [5/5] Erstelle Desktop-Verknuepfung und starte Server...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut([Environment]::GetFolderPath('Desktop') + '\Ablauf-Assistent starten.lnk'); $s.TargetPath = '%TARGET_DIR%\start_praxis.bat'; $s.WorkingDirectory = '%TARGET_DIR%'; $s.Save()" >nul 2>&1

echo.
echo ====================================================================
echo   FERTIG! Der Ablauf-Assistent wird jetzt geoeffnet.
echo ====================================================================
echo.

start "" "http://localhost:3000"
start "Praxis-Server" cmd /k "node server.js"
exit