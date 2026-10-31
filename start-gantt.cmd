@echo off
rem Research Gantt - development launcher (SPEC A1).
rem Starts the Vite dev server and the Electron app together (npm run dev).
rem Data is saved to %APPDATA%\Research Gantt. Close the app window to stop.
setlocal
cd /d "%~dp0"

if not exist "node_modules\" (
  echo Installing dependencies...
  call npm install || goto fail
)

call npm run dev || goto fail
exit /b 0

:fail
echo.
echo Failed to start Research Gantt. See the messages above.
echo If another program uses port 5173, close it and try again.
pause
exit /b 1
