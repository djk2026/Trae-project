@echo off
chcp 65001 >nul
title 基金解释工具 - 启动所有服务

echo ========================================
echo  基金解释工具 - 服务启动脚本
echo ========================================
echo.

:: ── 1. 启动 Python 数据服务 (端口 8000) ──
echo [1/3] 启动 Python 数据服务 (localhost:8000)...
start "Python-DataService" cmd /c "cd /d "%~dp0apps\data-service" && python main.py"
echo   Python 数据服务已启动，等待预加载 ETF 列表...

:: ── 2. 启动 Node.js 后端服务 (端口 3000) ──
echo [2/3] 启动 Node.js 后端服务 (localhost:3000)...
start "Node-Backend" cmd /c "cd /d "%~dp0" && pnpm dev:server"
echo   Node.js 后端服务已启动...

:: ── 3. 启动前端开发服务器 (端口 5173) ──
echo [3/3] 启动前端开发服务器 (localhost:5173)...
start "Vue-Frontend" cmd /c "cd /d "%~dp0" && pnpm dev:web"
echo   前端开发服务器已启动...

echo.
echo ========================================
echo  所有服务启动中，请稍候...
echo.
echo  - Python 数据服务: http://localhost:8000/health
echo  - Node.js 后端:     http://localhost:3000/api/health
echo  - 前端界面:         http://localhost:5173/
echo ========================================
echo.
echo 提示：首次启动 Python 服务需 30-60 秒预加载 ETF 列表。
echo 请访问 http://localhost:8000/health 确认服务就绪后再打开前端。
echo.
pause
