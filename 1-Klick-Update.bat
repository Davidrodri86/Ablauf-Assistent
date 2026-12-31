@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ========================================================
echo   ABLAUF-ASSISTENT - 1-KLICK AUTO-UPDATER
echo ========================================================
echo.
echo [1/2] Lade aktuelle Setup-Datei von GitHub herunter...

curl -L -s -S -f "https://github.com/Davidrodri86/Ablauf-Assistent/releases/download/latest/Ablauf-Assistent-Setup.bat" -o "Ablauf-Assistent-Setup.bat.tmp"

if errorlevel 1 (
    echo.
    echo [FEHLER] Download fehlgeschlagen!
    echo Bitte Internetverbindung pruefen oder spaeter erneut versuchen.
    if exist "Ablauf-Assistent-Setup.bat.tmp" del /f /q "Ablauf-Assistent-Setup.bat.tmp"
    pause
    exit /b 1
)

move /y "Ablauf-Assistent-Setup.bat.tmp" "Ablauf-Assistent-Setup.bat" >nul
echo       Download erfolgreich!
echo.
echo [2/2] Starte Update-Prozess...
echo.

call "Ablauf-Assistent-Setup.bat"