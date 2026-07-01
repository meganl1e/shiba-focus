@echo off
rem One-click launcher for Shiba Focus.
rem Double-click this file (or a desktop shortcut to it) to start the app.
rem Keep the window that opens; close it to stop the app.

cd /d "%~dp0"

if not exist ".next\BUILD_ID" (
  echo First-time setup: building Shiba Focus. This can take a minute...
  call npm run build
  if errorlevel 1 (
    echo.
    echo Build failed - please check the messages above.
    pause
    exit /b 1
  )
)

echo.
echo   Shiba Focus is starting at http://localhost:3000
echo   Keep this window open while you work; close it to stop the app.
echo.

rem Open the browser a few seconds after the server starts.
start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 4; Start-Process 'http://localhost:3000'"

call npm run start
