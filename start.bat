@echo off
chcp 65001 >nul
cd /d "%~dp0"

set PORT=8899

echo ==================================================
echo   琦迹街舞 · 圣诞粒子树（网页版）
echo --------------------------------------------------
echo   电脑打开：http://localhost:%PORT%
echo   手机打开：手机连同一个 Wi-Fi，扫「手机扫码.png」
echo             或手动输入下面任意一个 IPv4 地址：
echo             http://电脑IP:%PORT%
echo --------------------------------------------------
ipconfig | findstr /i "IPv4"
echo ==================================================
echo   关闭本窗口 = 停止服务（页面就打不开了）
echo ==================================================
echo.

start "" "http://localhost:%PORT%"

where python >nul 2>nul
if %errorlevel%==0 (
    python -m http.server %PORT% --bind 0.0.0.0
    goto :eof
)

where py >nul 2>nul
if %errorlevel%==0 (
    py -m http.server %PORT% --bind 0.0.0.0
    goto :eof
)

where npx >nul 2>nul
if %errorlevel%==0 (
    npx --yes http-server -p %PORT% -c-1 -a 0.0.0.0
    goto :eof
)

echo 没有找到 Python 或 Node.js。
echo 装一个 Python（https://www.python.org/downloads/）后再双击本文件即可。
pause
