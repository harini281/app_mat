@echo off
title RS Matrimony services
cd /d "%~dp0"
if not exist ".env.live" (
  echo Open setup-live.bat first. It connects Supabase and creates the settings file.
  pause
  exit /b 1
)
echo Connect your website address, email, SMS, PayHere, WhatsApp and Facebook.
echo Press n for anything you do not have yet.
echo.
call npm run -s live:services
pause
