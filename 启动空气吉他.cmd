@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where python.exe >nul 2>&1
if not errorlevel 1 (
  python -X utf8 run.py
  if not errorlevel 1 exit /b 0
)
where py.exe >nul 2>&1
if not errorlevel 1 (
  py -3 -X utf8 run.py
  if not errorlevel 1 exit /b 0
)
if exist "%~dp0Air-Chords.html" (
  start "" "%~dp0Air-Chords.html"
  exit /b 0
)
echo 请安装 Python 3，或用发行包中的 Air-Chords.html 直接打开演奏台。
pause
