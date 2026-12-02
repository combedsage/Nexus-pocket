@echo off
title NEXUS POCKET - ontwikkelserver
cd /d "%~dp0"
where node >nul 2>nul || (echo [X] Node.js is niet gevonden. Installeer de LTS-versie via https://nodejs.org en start dit bestand opnieuw. & pause & exit /b 1)
where npm  >nul 2>nul || (echo [X] npm is niet gevonden. Installeer Node.js opnieuw via https://nodejs.org & pause & exit /b 1)
for /f "tokens=*" %%v in ('node -v') do echo [OK] Node.js %%v
for /f "tokens=*" %%v in ('npm -v') do echo [OK] npm %%v
if not exist node_modules (
  echo [..] Afhankelijkheden installeren - eenmalig, even geduld...
  call npm install || (echo [X] npm install mislukt & pause & exit /b 1)
)
echo.
echo [..] Start ontwikkelserver. Open http://localhost:5173 in je browser.
echo      (Op je iPhone werkt HTTP alleen beperkt - gebruik start-https.bat voor de PWA.)
echo.
call npm run dev
pause
