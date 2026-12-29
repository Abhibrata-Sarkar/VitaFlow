@echo off
setlocal
title PulseCare - Start All Services
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-all.ps1" %*
set "EXIT_CODE=%ERRORLEVEL%"
if /i not "%NO_PAUSE%"=="1" (
    echo.
    pause
)
exit /b %EXIT_CODE%
