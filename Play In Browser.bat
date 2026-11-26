@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 goto launch_with_py
where python >nul 2>nul
if %errorlevel%==0 goto launch_with_python
echo Python is required to start the local browser game.
echo Install Python 3, then double-click this file again.
pause
exit /b 1

:launch_with_py
start "Ninja Game Server" /min cmd /c "py -m http.server 8000 --bind 127.0.0.1"
goto open_browser

:launch_with_python
start "Ninja Game Server" /min cmd /c "python -m http.server 8000 --bind 127.0.0.1"

:open_browser
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8000"
echo The game is open in your browser. Close the minimized Ninja Game Server window when finished.
