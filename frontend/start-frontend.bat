@echo off
cd /d "%~dp0"
echo ========================================================
echo   Starting FinSight React Frontend (port 5173)...
echo   Open: http://localhost:5173
echo ========================================================
echo.

call npm.cmd run dev

if %ERRORLEVEL% neq 0 (
    echo.
    echo Failed to start frontend (check if port 5173 is already running).
    pause >nul
)
