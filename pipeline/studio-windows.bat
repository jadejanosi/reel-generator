@echo off
rem Called by open-background-studio.bat after it checks for updates. This file can be updated; that one stays fixed.
cd /d "%~dp0.."
for /f "delims=" %%H in ('certutil -hashfile package.json SHA256 ^| findstr /v ":"') do if not defined PKGHASH set "PKGHASH=%%H"
set "OLDHASH="
if exist ".package-hash" set /p OLDHASH=<.package-hash
if not "%PKGHASH%"=="%OLDHASH%" (
  echo Installing updated video tools. This takes a few minutes...
  call npm install
  call npx remotion browser ensure
  >.package-hash echo %PKGHASH%
)
echo.
echo Starting the Background Studio. Your browser will open in a moment.
echo Keep this window open while you work. Close it when you are done.
echo.
node studio\server.mjs
echo.
echo The studio stopped. If that was not you, take a screenshot of this window and send it to Claude.
pause
