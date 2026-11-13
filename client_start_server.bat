@echo off
title Ablauf-Assistent Client Starter
cls

echo ========================================================
echo   [ABLAUF-ASSISTENT] PRAXIS-SERVER ANFUNKEN
echo ========================================================
echo.

set SERVER_IP=192.168.30.10

echo [INFO] Pruefe Verbindung zum Praxisserver (%SERVER_IP%)...
ping -n 1 %SERVER_IP% >nul 2>&1
if %errorlevel% neq 0 (
  echo [FEHLER] Praxisserver unter %SERVER_IP% nicht erreichbar!
  echo Bitte Netzwerk- oder WLAN-Verbindung pruefen.
  pause
  exit /b 1
)

echo [INFO] Sende Start-Signal an den Server...
schtasks /run /s %SERVER_IP% /tn "StartAblaufAssistent" >nul 2>&1

echo [INFO] Oeffne Browser...
start "" "http://%SERVER_IP%:3000"

exit