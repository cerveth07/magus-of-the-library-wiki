@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
set "WIKI_URL=http://127.0.0.1:4321/"

powershell.exe -NoProfile -Command "try { $page = Invoke-WebRequest -Uri $env:WIKI_URL -UseBasicParsing -TimeoutSec 2; if ($page.Content.Contains('data-bookshelf') -and $page.Content.Contains('magus:theme')) { exit 0 } } catch {}; exit 1"
if not errorlevel 1 (
    start "" "%WIKI_URL%"
    popd
    exit /b 0
)

where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo 请先安装 Node.js 24，再双击启动百科。
    goto failed
)
if not exist "node_modules\.bin\astro.cmd" (
    call npm.cmd ci
    if errorlevel 1 goto failed
)
call npm.cmd run build
if errorlevel 1 goto failed
call npm.cmd run preview -- --host 127.0.0.1 --port 4321 --open
if errorlevel 1 goto failed
popd
exit /b 0

:failed
echo 百科启动失败，请查看上方的错误信息。
pause
popd
exit /b 1
