@echo off
cd /d "%~dp0"
title Vexel Core Auto-Start Installer

echo ===================================================
echo   Registering Vexel Core for All Chromium Browsers
echo ===================================================
echo.
set "DEFAULT_ID=jmcpdhpfiondafcendlamdnjcibbnffd"
set /p EXT_ID="Enter Extension ID (or press Enter for %DEFAULT_ID%): "
if "%EXT_ID%"=="" set "EXT_ID=%DEFAULT_ID%"

set "EXE_PATH=%cd%\VexelCore.exe"
set "EXE_PATH_JSON=%EXE_PATH:\=\\%"
set "MANIFEST_PATH=%cd%\com.vexel.core.json"

(
echo {
echo   "name": "com.vexel.core",
echo   "description": "Vexel Xray Bridge Host",
echo   "path": "%EXE_PATH_JSON%",
echo   "type": "stdio",
echo   "allowed_origins": [
echo     "chrome-extension://%EXT_ID%/"
echo   ]
echo }
) > "%MANIFEST_PATH%"

reg add "HKCU\Software\Google\Chrome\NativeMessagingHosts\com.vexel.core" /ve /t REG_SZ /d "%MANIFEST_PATH%" /f >nul
reg add "HKCU\Software\Chromium\NativeMessagingHosts\com.vexel.core" /ve /t REG_SZ /d "%MANIFEST_PATH%" /f >nul
reg add "HKCU\Software\Microsoft\Edge\NativeMessagingHosts\com.vexel.core" /ve /t REG_SZ /d "%MANIFEST_PATH%" /f >nul
reg add "HKCU\Software\Yandex\YandexBrowser\NativeMessagingHosts\com.vexel.core" /ve /t REG_SZ /d "%MANIFEST_PATH%" /f >nul
reg add "HKCU\Software\BraveSoftware\Brave-Browser\NativeMessagingHosts\com.vexel.core" /ve /t REG_SZ /d "%MANIFEST_PATH%" /f >nul
reg add "HKCU\Software\Opera Software\Opera Stable\NativeMessagingHosts\com.vexel.core" /ve /t REG_SZ /d "%MANIFEST_PATH%" /f >nul
reg add "HKCU\Software\Opera Software\Opera GX Stable\NativeMessagingHosts\com.vexel.core" /ve /t REG_SZ /d "%MANIFEST_PATH%" /f >nul
reg add "HKCU\Software\Vivaldi\NativeMessagingHosts\com.vexel.core" /ve /t REG_SZ /d "%MANIFEST_PATH%" /f >nul
reg add "HKCU\Software\CentBrowser\NativeMessagingHosts\com.vexel.core" /ve /t REG_SZ /d "%MANIFEST_PATH%" /f >nul

echo.
echo [OK] Registered for Chrome, Chromium, Edge, Yandex, Brave, Opera, Vivaldi!
echo Manifest path: %MANIFEST_PATH%
pause
