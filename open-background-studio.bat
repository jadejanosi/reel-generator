@echo off
title Background Studio - Jade in Retrograde
rem Checks GitHub for a newer version, then opens the Background Studio in your browser.
cd /d "%~dp0"
if exist "%~dp0update.ps1" powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0update.ps1"
call "%~dp0pipeline\studio-windows.bat"
