@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo RiskFlow AI
echo.

REM 检查前置条件
if not exist ".venv\Scripts\python.exe" (
    echo 错误：未检测到虚拟环境 .venv
    echo.
    echo 请先执行：
    echo   python -m venv .venv
    echo   .venv\Scripts\pip install -r requirements.txt
    echo.
    pause
    exit /b 1
)
if not exist "frontend\node_modules" (
    echo 错误：未检测到前端依赖 frontend\node_modules
    echo.
    echo 请先执行：
    echo   cd frontend
    echo   npm install
    echo.
    pause
    exit /b 1
)

REM 终止已在运行的进程，避免端口占用
echo 检查并释放端口 8000、3001...
for /f "tokens=5" %%a in ('netstat -ano 2^>nul ^| findstr :8000 ^| findstr LISTENING') do taskkill /PID %%a /F 2>nul
for /f "tokens=5" %%a in ('netstat -ano 2^>nul ^| findstr :3001 ^| findstr LISTENING') do taskkill /PID %%a /F 2>nul
timeout /t 2 /nobreak >nul

REM 启动
echo 启动后端与前端...
set "ROOT=%~dp0"
start "RiskFlow Backend" cmd /k "cd /d ""%ROOT:~0,-1%"" && .venv\Scripts\activate && echo Backend: http://localhost:8000 && uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000"

timeout /t 5 /nobreak >nul
start "RiskFlow Frontend" cmd /k "cd /d ""%ROOT%frontend"" && echo Frontend: http://localhost:3001 && npm run dev"

echo.
echo 已启动。前后端必须同时运行才能正常使用。
echo 访问 http://localhost:3001
echo 再次运行本脚本将先停止旧进程再启动。
timeout /t 3 /nobreak >nul
exit
