@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Redvern needs Node.js on this PC.
  echo Install it from https://nodejs.org, or run the Redvern installer.
  pause
  exit /b 1
)
node "launcher\redvern.mjs" launch
if errorlevel 1 pause
