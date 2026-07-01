@echo off
rem Use this ONLY after the app's code has changed and you want those
rem changes to show up. It throws away the old compiled build, then hands
rem off to the normal launcher (which rebuilds because the build is gone).
rem
rem Day to day you do NOT need this - just use the "Shiba Focus" desktop icon.

cd /d "%~dp0"

echo Refreshing Shiba Focus with your latest code changes...
if exist ".next" (
  echo Removing old build...
  rmdir /s /q ".next"
)

rem start-shiba.bat sees no build and rebuilds, then starts + opens the browser.
call "%~dp0start-shiba.bat"
