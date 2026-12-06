@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Than So Hoc - Co May Kiem Tien
set PYTHONIOENCODING=utf-8
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 server.py
  goto :end
)
where python >nul 2>nul
if %errorlevel%==0 (
  python server.py
  goto :end
)
echo May chua cai Python 3. Hay cai tai https://www.python.org/downloads/ (tick "Add python.exe to PATH").
echo Tam thoi mo app o che do xem du lieu dong goi san...
start "" "%~dp0app.html"
:end
pause
