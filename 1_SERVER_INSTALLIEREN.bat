@echo off
chcp 65001 >nul
title Ablauf-Assistent - Server Einrichtung

echo ============================================================
echo   ABLAUF-ASSISTENT - PRAXIS-SERVER INSTALLATION & SETUP
echo ============================================================
echo.

:: 1. Admin-Rechte prüfen
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [Hinweis] Für Firewall-Freigabe und System-Dienste sind Administrator-Rechte nötig.
    echo Bitte Rechtsklick auf diese Datei -> "Als Administrator ausführen".
    echo.
    echo Drücken Sie eine beliebige Taste zum Beenden...
    pause >nul
    exit /b
)

cd /d "%~dp0"

:: 2. Git Installation prüfen (Zwingend für automatische Updates von GitHub!)
echo [1/5] Prüfe Git-Installation für automatische Updates...
where git >nul 2>&1
if %errorlevel% neq 0 (
    echo [-] Git ist noch nicht installiert. Installiere Git automatisch via Windows winget...
    winget install --id Git.Git -e --source winget --accept-package-agreements --accept-source-agreements
    set "PATH=%PATH%;C:\Program Files\Git\cmd;C:\Program Files\Git\bin"
)
where git >nul 2>&1
if %errorlevel% neq 0 (
    echo [WARNUNG] Git konnte nicht automatisch installiert werden.
    echo Bitte Git manuell von https://git-scm.com herunterladen, damit automatische Updates funktionieren.
) else (
    echo [+] Git ist einsatzbereit.
)

:: 3. Node.js Prüfung
echo.
echo [2/5] Prüfe Node.js Laufzeitumgebung...
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [-] Node.js ist noch nicht installiert. Installiere Node.js LTS automatisch...
    winget install --id OpenJS.NodeJS.LTS -e --source winget --accept-package-agreements --accept-source-agreements
    set "PATH=%PATH%;C:\Program Files\nodejs"
)
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [FEHLER] Node.js fehlt. Bitte von https://nodejs.org installieren und Skript erneut starten.
    pause
    exit /b 1
)
echo [+] Node.js ist einsatzbereit.

:: 4. Windows Firewall für Port 3000 freigeben
echo.
echo [3/5] Konfiguriere Windows-Firewall für Port 3000...
netsh advfirewall firewall delete rule name="Ablauf-Assistent Server" >nul 2>&1
netsh advfirewall firewall add rule name="Ablauf-Assistent Server" dir=in action=allow protocol=TCP localport=3000 >nul 2>&1
echo [+] Port 3000 erfolgreich freigegeben.

:: 5. Pakete installieren & Produktions-Build bauen
echo.
echo [4/5] Richte Anwendungs-Pakete ein (npm install ^& build)...
call npm install
call npm run build

:: 6. Lokale Server-IP ermitteln
echo.
echo [5/5] Ermittle Netzwerk-Adresse des Praxis-Servers...
set "SERVER_IP="
for /f "tokens=4" %%a in ('route print ^| findstr 0.0.0.0 ^| findstr /v "0.0.0.0.*0.0.0.0"') do (
    if not defined SERVER_IP set "SERVER_IP=%%a"
)
if not defined SERVER_IP (
    for /f "tokens=2 delims=:" %%i in ('ipconfig ^| findstr /i "IPv4"') do (
        if not defined SERVER_IP (
            for /f "tokens=1" %%j in ("%%i") do set "SERVER_IP=%%j"
        )
    )
)

:: 7. Desktop-Verknüpfung auf dem Server anlegen
set "DESKTOP_PATH=%PUBLIC%\Desktop"
if not exist "%DESKTOP_PATH%" set "DESKTOP_PATH=%USERPROFILE%\Desktop"

powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut('%DESKTOP_PATH%\Ablauf-Assistent Server starten.lnk'); $s.TargetPath = '%~dp0start_praxis.bat'; $s.WorkingDirectory = '%~dp0'; if (Test-Path '%~dp0public\favicon.ico') { $s.IconLocation = '%~dp0public\favicon.ico' }; $s.Save()"

echo.
echo ============================================================
echo   ✅ PRAXIS-SERVER ERFOLGREICH EINGERICHTET!
echo ============================================================
echo.
echo  DIE IP-ADRESSE DIESES SERVERS LAUTET:
echo.
echo         >>>  %SERVER_IP%  <<<
echo.
echo  1. Notieren Sie sich diese IP-Adresse (%SERVER_IP%).
echo  2. Starten Sie auf den Arbeitsplatz-PCs die "2_CLIENT_VERKNUEPFUNG.bat"
echo     und geben Sie genau diese IP-Adresse ein.
echo.
echo ============================================================
echo.
echo Drücken Sie eine beliebige Taste, um den Praxisserver jetzt zu starten...
pause >nul
start "" "%~dp0start_praxis.bat"
exit