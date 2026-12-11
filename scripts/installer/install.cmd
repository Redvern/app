@echo off
setlocal
cd /d "%~dp0"
echo.
echo   Redvern for Flackle
echo   -------------------
echo.
echo   Closing Flackle so the files can be replaced...
taskkill /IM flackle-desktop.exe /T /F >nul 2>&1
timeout /t 2 /nobreak >nul
echo   Putting the files in place...
"%~dp0node.exe" "%~dp0redvern.mjs" install --local "%~dp0."
if errorlevel 1 (
  echo   Trying again with a repair install...
  "%~dp0node.exe" "%~dp0redvern.mjs" repair --local "%~dp0."
  if errorlevel 1 goto fail
)
if defined REDVERN_RELAUNCH (
  echo   Starting Flackle again...
  "%~dp0node.exe" "%~dp0redvern.mjs" launch-hidden
)
echo.
echo   Done. Open Flackle the way you always do, and Redvern comes up with it.
echo.
if not defined REDVERN_SILENT pause
exit /b 0

:fail
echo.
echo   The install did not finish. Close Flackle first, then run this file again.
echo.
if not defined REDVERN_SILENT pause
exit /b 1
