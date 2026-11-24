@echo off
setlocal
echo ============================================
echo   Dukaan / Vasundhara Stores DB Backup
echo ============================================
node "%~dp0db-backup.js"
if %ERRORLEVEL% EQU 0 (
  echo Backup finished successfully.
) else (
  echo Backup failed with error code %ERRORLEVEL%.
)
pause
