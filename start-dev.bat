@echo off
chcp 65001 >nul
cd /d %~dp0

echo RiskFlow AI - 开发环境
echo 启动后端(8000) + 前端(3001)...
echo 若管理页 Not Found，请先关闭旧后端窗口再重试
echo.
start "RiskFlow Backend" cmd /k "cd /d %~dp0 && .venv\Scripts\activate && echo Backend: http://localhost:8000 && uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000"

timeout /t 5 /nobreak >nul

start "RiskFlow Frontend" cmd /k "cd /d %~dp0frontend && echo Frontend: http://localhost:3001 && npm run dev"

echo.
echo 已打开 2 个窗口，统一访问: http://localhost:3001
timeout /t 3 /nobreak >nul
exit
