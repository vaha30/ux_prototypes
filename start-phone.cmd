@echo off
cd /d "%~dp0"
if not exist "%~dp0server.ps1" (
  echo Server files are missing. Extract the WHOLE ZIP into a folder first.
  pause
  exit /b 1
)
if not exist "%~dp0special-offers.html" (
  echo Site files are missing. Extract the WHOLE ZIP into a folder first.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port 0 -Lan -OpenBrowser
pause
