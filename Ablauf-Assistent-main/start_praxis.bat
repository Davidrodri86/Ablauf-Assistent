@echo off
title Praxis-System Start
color 0A
echo ==================================================
echo 🚀 STARTE PRAXIS-SYSTEM (ABLAUF-ASSISTENT)
echo ==================================================
echo.
:: 1. Wechsle automatisch in genau den Ordner, in dem diese .bat Datei liegt!
cd /d "%~dp0"

:: 2. Pruefen ob Pakete installiert sind
IF NOT EXIST "node_modules\" (
    echo [INFO] Erster Start auf diesem PC! Lade benoetigte System-Bauteile herunter...
    echo Bitte kurz warten, das passiert nur heute einmalig...
    call npm install
    echo.
    echo ✅ Bauteile erfolgreich installiert!
    echo.
)

:: 3. Starte den Sync-Server in einem neuen Fenster
echo Starte Sync-Server...
start "Praxis Sync-Server" cmd /k "cd /d "%~dp0" && node server.js"

:: 4. Starte die Vue-Benutzeroberflaeche fuer ALLE Geraete im Netzwerk
echo Starte Benutzeroberflaeche...
start "Praxis Vue-App" cmd /k "cd /d "%~dp0" && npm run dev -- --host"

echo.
echo ✅ Alles erfolgreich gestartet!
echo Dieses kleine schwarze Fenster schliesst sich nun in 3 Sekunden.
timeout /t 3 >nul
exit