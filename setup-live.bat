@echo off
title RS Matrimony live setup
cd /d "%~dp0"
echo.
echo  RS Matrimony: connect the live Supabase database
echo  ------------------------------------------------
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get the LTS version from https://nodejs.org and open this file again.
  pause
  exit /b 1
)
node -e "const v=process.versions.node.split('.').map(Number);process.exit(v[0]>20||(v[0]===20&&v[1]>=9)?0:1)"
if errorlevel 1 (
  echo Your Node.js is too old. Get the LTS version from https://nodejs.org and open this file again.
  pause
  exit /b 1
)
if not exist "node_modules\tsx" (
  echo Installing the project. This takes a few minutes the first time.
  call npm ci
  if errorlevel 1 (
    echo The install did not finish. Check your internet connection and open this file again.
    pause
    exit /b 1
  )
)
echo.
echo Two Supabase pages will open in your browser.
echo   Page 1: reset the database password and copy it.
echo   Page 2: copy the key that starts with sb_secret_
echo On either page, press Connect at the top and copy the Transaction pooler address.
echo.
echo Type them only in this window. Passwords stay hidden as you type.
echo.
pause
start "" "https://supabase.com/dashboard/project/tfbevrgldivnlsnqhlvi/database/settings"
start "" "https://supabase.com/dashboard/project/tfbevrgldivnlsnqhlvi/settings/api-keys"
echo.
call npm run -s live:setup
if errorlevel 1 (
  echo.
  echo Nothing was lost. Fix the message above and open this file again.
) else (
  echo.
  echo Supabase is connected. Tell Claude: setup finished
)
pause
