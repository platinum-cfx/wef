@echo off
setlocal EnableDelayedExpansion
title Watcher - Windows EXE Builder

echo ==============================================
echo   Watcher - build Watcher.exe for Windows
echo =============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not on PATH.
    echo Install Node.js 22 LTS from https://nodejs.org/ first, then re-run this file.
    pause
    exit /b 1
)

echo [1/5] Node.js found:
node -v
echo.

echo [2/5] Installing dependencies (this can take a minute)...
call npm install --no-audit --no-fund
if errorlevel 1 goto :err
echo.

echo [3/5] Bundling the bot into one file...
call npm run bundle
if errorlevel 1 goto :err
echo.

echo [4/5] Creating the SEA blob...
node --experimental-sea-config sea-config.json
if errorlevel 1 goto :err
echo.

echo [5/5] Building Watcher.exe...
set "NODE_EXE="
for /f "delims=" %%i in ('where node') do (
    copy /y "%%i" Watcher.exe >nul
    set "NODE_EXE=%%i"
    goto :inject
)
:inject
if not exist Watcher.exe goto :err
call npx postject Watcher.exe NODE_SEA_BLOB dist\sea-prep.blob --sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2
if errorlevel 1 goto :err

echo.
echo ==============================================
echo   Done!  Watcher.exe was created in this folder.
echo   Double-click it to start the bot.
echo ==============================================
pause
exit /b 0

:err
echo.
echo [ERROR] Build failed - scroll up to see what went wrong.
pause
exit /b 1
