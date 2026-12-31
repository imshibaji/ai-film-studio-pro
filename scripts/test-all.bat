@echo off
setlocal
cd /d "%~dp0\.."

where node >nul 2>nul
if errorlevel 1 (
  echo Error: Node.js is not installed or not in PATH.
  pause
  exit /b 1
)

echo Running AI Film Studio Pro End-to-End Tests...
node scripts\run-tests.mjs --json %*
set EXIT_CODE=%ERRORLEVEL%
echo.
if %EXIT_CODE% equ 0 (
  echo ALL CHECKS PASSED!
) else (
  echo SOME CHECKS FAILED. See output above.
)
pause
exit /b %EXIT_CODE%
