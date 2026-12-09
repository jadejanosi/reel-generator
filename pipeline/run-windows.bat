@echo off
rem Called by make-reel-windows.bat after it checks for updates. This file can be updated; that one stays fixed.
cd /d "%~dp0.."
rem Install new tools only when the list of tools (package.json) changed.
for /f "delims=" %%H in ('certutil -hashfile package.json SHA256 ^| findstr /v ":"') do if not defined PKGHASH set "PKGHASH=%%H"
set "OLDHASH="
if exist ".package-hash" set /p OLDHASH=<.package-hash
if not "%PKGHASH%"=="%OLDHASH%" (
  echo Installing updated video tools. This takes a few minutes...
  call npm install
  call npx remotion browser ensure
  >.package-hash echo %PKGHASH%
)
if not exist "node_modules\astronomy-engine" (
  echo First run in this folder: installing the video tools. This takes a few minutes...
  call npm install
  call npx remotion browser ensure
)
set "STORY=%~1"
if "%STORY%"=="" (
  echo Type the name of your story file inside the "stories" folder, for example: vesalius.txt or pluto-enters-aquarius.txt
  set /p "NAME=Story file: "
)
if "%STORY%"=="" set "STORY=stories\%NAME%"
if not exist "%STORY%" if exist "%STORY%.txt" set "STORY=%STORY%.txt"
node pipeline\make-reel.mjs "%STORY%"
set "RC=%errorlevel%"
echo.
if not "%RC%"=="0" (
  echo Something went wrong. Take a screenshot of this window and send it to Claude.
) else (
  echo Your video and its credits file are in the "out" folder.
  start "" "%CD%\out"
)
pause
