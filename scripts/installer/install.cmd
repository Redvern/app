@echo off
setlocal
cd /d "%~dp0"
echo.
echo   Jewckle for Flackle
echo   -------------------
echo.
echo   Putting the files in place...
"Vackle.exe" install --local "."
if errorlevel 1 (
  echo   Trying again with a repair install...
  "Vackle.exe" repair --local "."
  if errorlevel 1 goto fail
)
echo   Making the shortcut...
powershell -NoProfile -ExecutionPolicy Bypass -File "shortcut.ps1"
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
