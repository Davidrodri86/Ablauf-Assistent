@echo off
chcp 65001 >nul
title Ablauf-Assistent - Arbeitsplatz Verknüpfung

echo ============================================================
echo   ABLAUF-ASSISTENT - ARBEITSPLATZ EINRICHTUNG (CLIENT)
echo ============================================================
echo.
echo Auf diesem PC muss KEINE Software installiert werden.
echo.
echo HINWEIS FUER TEST AUF DEMSELBEN PC: Tippen Sie einfach "localhost" ein!
echo.

set /p RAW_INPUT="Bitte Server-Adresse oder IP eingeben (z.B. 192.168.178.50 oder localhost): "

:: 1. Eingabe bereinigen (Leerzeichen, http://, https://, Port und Slashes entfernen)
set "SERVER_IP=%RAW_INPUT: =%"
set "SERVER_IP=%SERVER_IP:http://=%"
set "SERVER_IP=%SERVER_IP:https://=%"
set "SERVER_IP=%SERVER_IP::3000=%"
set "SERVER_IP=%SERVER_IP:/=%"

if "%SERVER_IP%"=="" (
    echo [-] Keine Eingabe erkannt. Einrichtung abgebrochen.
    pause
    exit /b
)

set "TARGET_URL=http://%SERVER_IP%:3000"

echo.
echo Verbindungsziel: %TARGET_URL%
echo Prüfe Erreichbarkeit des Praxisservers...

powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri '%TARGET_URL%' -TimeoutSec 3 -UseBasicParsing; exit 0 } catch { exit 1 }"
if %errorlevel% neq 0 (
    echo.
    echo [HINWEIS] Der Server unter %TARGET_URL% antwortet im Moment noch nicht.
    echo Bitte sicherstellen, dass der Praxisserver laeuft.
    echo Das Desktop-Symbol wird trotzdem fuer Sie eingerichtet.
) else (
    echo [+] Verbindung zum Server erfolgreich bestaetigt!
)

:: 2. Browser ermitteln (Edge bevorzugt fuer nativen App-Modus)
set "BROWSER_EXE="
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
    set "BROWSER_EXE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
) else if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
    set "BROWSER_EXE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
) else if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
    set "BROWSER_EXE=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
) else if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
    set "BROWSER_EXE=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
)

set "DESKTOP_DIR=%USERPROFILE%\Desktop"

if defined BROWSER_EXE (
    powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut('%DESKTOP_DIR%\Ablauf-Assistent.lnk'); $s.TargetPath = '%BROWSER_EXE%'; $s.Arguments = '--app=%TARGET_URL%'; $s.Save()"
) else (
    powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut('%DESKTOP_DIR%\Ablauf-Assistent.lnk'); $s.TargetPath = '%TARGET_URL%'; $s.Save()"
)

echo.
echo ============================================================
echo   ✅ FERTIG! Desktop-Symbol "Ablauf-Assistent" wurde erstellt.
echo ============================================================
echo Sie koennen das Programm jetzt direkt per Doppelklick auf dem
echo Desktop oeffnen (%TARGET_URL%).
echo.
pause