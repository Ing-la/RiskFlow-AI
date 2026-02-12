@echo off
chcp 65001 >nul
echo RiskFlow AI - 环境初始化
echo.

REM 创建虚拟环境（若不存在）
if not exist .venv (
    echo [1/2] 创建虚拟环境...
    python -m venv .venv
    echo 完成.
) else (
    echo [1/2] 虚拟环境已存在，跳过.
)

REM 安装依赖
echo.
echo [2/2] 安装依赖...
.venv\Scripts\pip.exe install -r requirements.txt
if errorlevel 1 (
    echo.
    echo 安装失败。若提示文件被占用，请关闭 PyCharm、VS Code 等 IDE 后重试。
    pause
    exit /b 1
)
echo.
echo 初始化完成！
echo 启动后端: .venv\Scripts\activate ^&^& uvicorn backend.main:app --reload
pause
