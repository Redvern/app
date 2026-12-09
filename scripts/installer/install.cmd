@echo off
setlocal
cd /d "%~dp0"
echo.
echo   Jewckle for Flackle
echo   -------------------
echo.
echo   Closing Flackle so the files can be replaced...
taskkill /IM Vackle.exe /F >nul 2>&1
taskkill /IM flackle-desktop.exe /T /F >nul 2>&1
timeout /t 2 /nobreak >nul
echo   Putting the files in place...
"%~dp0Vackle.exe" install --local "%~dp0."
if errorlevel 1 (
  echo   Trying again with a repair install...
  "%~dp0Vackle.exe" repair --local "%~dp0."
  if errorlevel 1 goto fail
)
echo   Making the shortcut...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0shortcut.ps1"
if errorlevel 1 goto fail
echo.
echo   Done. Start Flackle from the shortcut on your desktop.
echo.
if not defined JEWCKLE_SILENT pause
exit /b 0

:fail
echo.
echo   The install did not finish. Close Flackle first, then run this file again.
echo.
if not defined JEWCKLE_SILENT pause
exit /b 1
