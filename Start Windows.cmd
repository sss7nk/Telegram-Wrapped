@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul
if not errorlevel 1 (
  node.exe scripts\serve.mjs
  exit /b
)
powershell.exe -NoProfile -File "%~dp0scripts\start-windows.ps1"
if errorlevel 1 pause
