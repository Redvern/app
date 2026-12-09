@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Jewckle needs Node.js on this PC.
  echo Install it from https://nodejs.org, or run the Jewckle installer.
  pause
  exit /b 1
)
node "launcher\jewckle.mjs" launch
if errorlevel 1 pause
