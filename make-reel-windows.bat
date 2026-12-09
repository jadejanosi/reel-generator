@echo off
title Reel generator
rem Checks GitHub for a newer version, then makes the video. Drag a story file onto this file.
cd /d "%~dp0"
if exist "%~dp0update.ps1" powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0update.ps1"
call "%~dp0pipeline\run-windows.bat" %*
