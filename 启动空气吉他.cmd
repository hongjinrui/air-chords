@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 空气吉他将运行在 http://127.0.0.1:8765
echo 请保持此窗口开启；关闭窗口即可停止服务。
python run.py
pause
