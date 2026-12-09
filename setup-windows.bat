@echo off
title Reel generator - setup
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js is not installed yet. Install the LTS version from https://nodejs.org
  echo then double-click this file again.
  echo.
  pause
  exit /b 1
)
echo Installing the video tools. This takes a few minutes the first time...
call npm install
if errorlevel 1 goto failed
echo.
echo Downloading the browser Remotion uses to draw each frame (one time)...
call npx remotion browser ensure
if errorlevel 1 goto failed
echo.
echo ==========================================
echo  Setup finished. You can close this window.
echo ==========================================
pause
exit /b 0
:failed
echo.
echo Setup stopped because of an error. Take a screenshot of this window and send it to Claude.
pause
exit /b 1
