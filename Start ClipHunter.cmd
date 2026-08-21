@echo off
setlocal
cd /d "%~dp0"

where node.exe >nul 2>&1
if errorlevel 1 (
  echo Node.js 22 or newer is required.
  echo Download it from https://nodejs.org/
  pause
  exit /b 1
)

set "CLIPHUNTER_SETUP_REQUIRED="
if not exist "node_modules\.package-lock.json" set "CLIPHUNTER_SETUP_REQUIRED=1"
if not exist "resources\bin\yt-dlp.exe" set "CLIPHUNTER_SETUP_REQUIRED=1"
if not exist "resources\bin\ffmpeg.exe" set "CLIPHUNTER_SETUP_REQUIRED=1"
if not exist "resources\bin\ffprobe.exe" set "CLIPHUNTER_SETUP_REQUIRED=1"
if not exist "resources\bin\deno.exe" set "CLIPHUNTER_SETUP_REQUIRED=1"
if not exist "resources\bin\whisper.exe" set "CLIPHUNTER_SETUP_REQUIRED=1"

if defined CLIPHUNTER_SETUP_REQUIRED (
  echo Preparing ClipHunter for the first launch...
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\setup.ps1" -SkipValidation
  if errorlevel 1 (
    echo Setup failed. Review the error above and try again.
    pause
    exit /b 1
  )
)

call npm.cmd run dev
if errorlevel 1 (
  echo ClipHunter exited with an error.
  pause
  exit /b 1
)
