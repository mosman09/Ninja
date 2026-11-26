@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 goto launch_with_py
where python >nul 2>nul
if %errorlevel%==0 goto launch_with_python
echo Python 3 is required to start Ninja Mushroom Quest.
echo Install Python 3 and Pygame, then run this file again.
pause
exit /b 1

:launch_with_py
py game.py
if errorlevel 1 pause
exit /b

:launch_with_python
python game.py
if errorlevel 1 pause