@echo off
rem Double-click to run net-check.ps1 (30 min). Bypasses the execution policy for this run only.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0net-check.ps1" %*
pause
