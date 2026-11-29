@echo off
chcp 65001 >nul
where node >nul 2>nul
if errorlevel 1 (
  echo Manca Node.js. Si apre la pagina per scaricarlo: installa la versione LTS e poi rifai doppio clic su questo file.
  start https://nodejs.org
  pause
  exit /b 1
)
node "%~dp0installer\install.mjs"
pause
