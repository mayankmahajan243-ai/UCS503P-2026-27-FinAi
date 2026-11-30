@echo off
cd /d "%~dp0"
echo ========================================================
echo   Starting FinSight AI Microservice (port 9000)...
echo   Health: http://localhost:9000/health
echo   Docs  : http://localhost:9000/docs
echo ========================================================
echo.

if exist ".venv\Scripts\python.exe" (
    ".venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 9000
) else (
    python -m uvicorn app.main:app --host 127.0.0.1 --port 9000
)

if %ERRORLEVEL% neq 0 (
    echo.
    echo Failed to start AI service (check if port 9000 is already running).
    pause >nul
)
