@echo off
rem Creates (or refreshes) a "Shiba Focus" shortcut on your Desktop.
rem Double-click this once. After that, launch the app from the desktop icon.
rem Safe to run again anytime (e.g. if you move this folder or delete the icon).

set "TARGET=%~dp0start-shiba.bat"
set "ICON=%~dp0shiba.ico"

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$desktop = [Environment]::GetFolderPath('Desktop');" ^
  "$lnk = Join-Path $desktop 'Shiba Focus.lnk';" ^
  "$ws = New-Object -ComObject WScript.Shell;" ^
  "$s = $ws.CreateShortcut($lnk);" ^
  "$s.TargetPath = '%TARGET%';" ^
  "$s.WorkingDirectory = '%~dp0';" ^
  "$s.IconLocation = '%ICON%';" ^
  "$s.Description = 'Shiba Focus - your pixel-art focus companion';" ^
  "$s.Save();" ^
  "Write-Host ('Created desktop shortcut: ' + $lnk)"

echo.
echo Done. Look for "Shiba Focus" on your Desktop.
echo (You can delete THIS file's window now.)
pause
