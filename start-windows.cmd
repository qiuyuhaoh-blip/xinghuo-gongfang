@echo off
setlocal
cd /d "%~dp0"
node -e "require('node:sqlite'); const [a,b]=process.versions.node.split('.').map(Number); if(a<22||a===22&&b<15)process.exit(1)" >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22.15 or later from https://nodejs.org and try again.
  pause
  exit /b 1
)
node launch.mjs
if errorlevel 1 pause
