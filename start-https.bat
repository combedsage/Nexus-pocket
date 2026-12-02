@echo off
title NEXUS POCKET - HTTPS voor iPhone
cd /d "%~dp0"
where node >nul 2>nul || (echo [X] Node.js niet gevonden: https://nodejs.org & pause & exit /b 1)
if not exist node_modules call npm install
if not exist certs\cert.pem (
  echo [X] Geen certificaat in certs\. Volg README - stap "HTTPS op je iPhone" ^(mkcert^).
  pause & exit /b 1
)
echo [..] App bouwen...
call npm run build || (echo [X] Build mislukt & pause & exit /b 1)
call npm run serve:https
pause
