@echo off
chcp 65001 >nul
echo 正在停止后端 (端口 8000)...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8000 ^| findstr LISTENING') do (
    taskkill /PID %%a /F 2>nul && echo 已停止 PID %%a
)
echo 完成。可重新运行 start-dev.bat 启动后端。
