@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22.18 or later, then open this launcher again.
  pause
  exit /b 1
)
if not exist "node_modules\.bin\astro.cmd" (
  echo Installing the website dependencies for first use...
  call npm.cmd ci
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
call npm.cmd run cms:local
if errorlevel 1 pause
