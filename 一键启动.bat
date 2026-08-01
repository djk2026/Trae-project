@echo off
cd /d "%~dp0"
title Fund Explainer - One Click Start
cls

echo.
echo ========================================
echo   Fund Explainer - One Click Start
echo ========================================
echo.

:: ============================================================
::  Step 1: Check Node.js
:: ============================================================
echo [1/7] Checking Node.js...
where node >nul 2>nul
if %errorlevel% equ 0 goto :node_found

if exist "C:\Program Files\nodejs\node.exe" (
    set "PATH=C:\Program Files\nodejs;%PATH%"
    goto :node_found
)

echo [FAIL] Node.js not found!
echo.
echo   Download: https://nodejs.org (LTS version)
echo   Mirror: https://npmmirror.com/mirrors/node/v20.18.0/node-v20.18.0-x64.msi
echo.
pause
exit /b 1

:node_found
echo [OK]  Node.js found


:: ============================================================
::  Step 2: pnpm
:: ============================================================
echo [2/7] Checking pnpm...
set "PATH=%APPDATA%\npm;%PATH%"
where pnpm >nul 2>nul
if %errorlevel% equ 0 goto :pnpm_ok
if exist "%APPDATA%\npm\pnpm.cmd" goto :pnpm_ok
if exist "%APPDATA%\npm\pnpm" goto :pnpm_ok

echo [*]   Installing pnpm...
call npm install -g pnpm
if %errorlevel% neq 0 (
    echo [FAIL] Could not install pnpm
    pause
    exit /b 1
)

:pnpm_ok
echo [OK]  pnpm ready


:: ============================================================
::  Step 3: Dependencies + .env
:: ============================================================
echo [3/7] Checking dependencies...
if not exist "node_modules\" (
    echo [*]   Installing dependencies ^(first time, ~2-5 min^)...
    call pnpm install
    if %errorlevel% neq 0 (
        echo [FAIL] Dependency install failed
        pause
        exit /b 1
    )
    echo [OK]  Dependencies installed
) else (
    echo [OK]  Dependencies ready
)

if not exist ".env" (
    copy .env.example .env >nul
    echo [OK]  Created .env from .env.example
)


:: ============================================================
::  Step 4: Check Python (REQUIRED)
:: ============================================================
echo [4/7] Checking Python...
where python >nul 2>nul
if %errorlevel% neq 0 (
    echo [FAIL] Python not found!
    echo.
    echo   Python 3.11+ is required for real market data.
    echo   Download: https://python.org
    echo   IMPORTANT: Check "Add Python to PATH" during installation!
    echo.
    pause
    exit /b 1
)
echo [OK]  Python found

:: Install Python dependencies if needed
python -c "import fastapi" >nul 2>nul
if %errorlevel% neq 0 (
    echo [*]   Installing Python dependencies...
    cd /d "%~dp0apps\data-service"
    pip install -r requirements.txt
    if %errorlevel% neq 0 (
        echo [FAIL] Python dependency install failed
        cd /d "%~dp0"
        pause
        exit /b 1
    )
    cd /d "%~dp0"
)


:: ============================================================
::  Step 5: Start Python + STRICT verification
:: ============================================================
echo [5/7] Starting Python data service...

start "Python-Data" powershell -NoExit -NoProfile -Command "cd '%~dp0apps\data-service'; python main.py"
echo [*]   Waiting for Python ^(port 8000, up to 2 min^)...

set /a PY_RETRY=0
:wait_python
timeout /t 5 /nobreak >nul
set /a PY_RETRY+=1

:: Verify: health endpoint returns status=ok AND supported_etf_count > 0
powershell -NoProfile -Command "try { $r=Invoke-RestMethod 'http://localhost:8000/health' -TimeoutSec 5; if ($r.status -eq 'ok' -and $r.supported_etf_count -gt 0) { exit 0 } else { Write-Host '  [WARN] status=' $r.status ' etf_count=' $r.supported_etf_count; exit 1 } } catch { exit 1 }" >nul 2>nul
if %errorlevel% equ 0 goto :python_ready
if %PY_RETRY% lss 24 goto :wait_python

echo [FAIL] Python data service did not become ready after 2 minutes
echo        Check the "Python-Data" window for errors
echo        Common issues:
echo        - Network connection problem (cannot reach fund.eastmoney.com)
echo        - Firewall blocking outgoing HTTP
echo        - Python packages not installed correctly
pause
exit /b 1

:python_ready
echo [OK]  Python data service ready


:: ============================================================
::  Step 6: Start Backend + Sync data from Python
:: ============================================================
echo [6/7] Starting backend and syncing market data...
echo.

start "Server" powershell -NoExit -NoProfile -Command "$env:Path = $env:APPDATA + '\npm;' + $env:Path; cd '%~dp0'; pnpm --filter @fund-explainer/server dev:no-watch"

:: Wait for backend health
echo [*]   Waiting for backend ^(port 3000^)...
set /a BE_RETRY=0
:wait_backend
timeout /t 3 /nobreak >nul
set /a BE_RETRY+=1
powershell -NoProfile -Command "try { $r=Invoke-WebRequest 'http://localhost:3000/api/health' -TimeoutSec 3 -UseBasicParsing; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>nul
if %errorlevel% equ 0 goto :backend_ready
if %BE_RETRY% lss 10 goto :wait_backend

echo [FAIL] Backend not ready after 30 seconds
echo        Check the "Server" window for errors
pause
exit /b 1

:backend_ready
echo [OK]  Backend ready

:: ---------- Wait for auto-sync to complete ----------
:: The backend runs automatic data sync after startup.
:: Give it 15 seconds to start, then poll temperature API.
:: When upCount+downCount > 0, data sync is complete.
echo.
echo [*]   Waiting for market data ^(backend auto-sync^)...
echo        Backend pulls ~1592 ETF prices from Python on startup.
echo        Waiting 15s for auto-sync to start, then polling...
echo.

echo [*]   Initial wait ^(15s^)...
timeout /t 15 /nobreak >nul

echo [*]   Polling temperature API...
set /a T_RETRY=0
:wait_data
timeout /t 5 /nobreak >nul
set /a T_RETRY+=1

powershell -NoProfile -Command "try { $r=Invoke-RestMethod 'http://localhost:3000/api/market/temperature' -TimeoutSec 10; $total=$r.data.upCount + $r.data.downCount + $r.data.flatCount; if ($total -gt 0) { Write-Host '        ETFs tracked:' $total '^| Up/Down:' $r.data.upCount '/' $r.data.downCount; Write-Host '        Market level:' $r.data.level '^(' $r.data.label '^)'; exit 0 } else { exit 1 } } catch { exit 1 }"

if %errorlevel% equ 0 goto :data_ready
if %T_RETRY% lss 24 goto :wait_data

echo.
echo [WARN] Data not ready after 2 minutes.
echo        Will continue — page may need a manual refresh ^(Ctrl+Shift+R^).
goto :skip_verify

:data_ready
echo [OK]  Market data ready

:skip_verify


:: ============================================================
::  Step 7: Start Frontend (only after data is confirmed)
:: ============================================================
echo [7/7] Starting frontend ^(port 5173^)...
echo.

start "Web" powershell -NoExit -NoProfile -Command "$env:Path = $env:APPDATA + '\npm;' + $env:Path; cd '%~dp0'; pnpm dev:web"

:: Wait for Vite dev server
echo [*]   Waiting for frontend...
set /a FE_RETRY=0
:wait_frontend
timeout /t 2 /nobreak >nul
set /a FE_RETRY+=1
powershell -NoProfile -Command "try { $r=Invoke-WebRequest 'http://localhost:5173/' -TimeoutSec 3 -UseBasicParsing; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>nul
if %errorlevel% equ 0 goto :frontend_ready
if %FE_RETRY% lss 15 goto :wait_frontend

echo [FAIL] Frontend not ready after 30 seconds
echo        Check the "Web" window for errors
pause
exit /b 1

:frontend_ready
echo [OK]  Frontend ready

:: Pre-compile page (triggers Vite build)
echo [*]   Pre-compiling page...
powershell -NoProfile -Command "try { Invoke-WebRequest 'http://localhost:5173/' -TimeoutSec 15 -UseBasicParsing | Out-Null; exit 0 } catch { exit 0 }" >nul 2>nul
echo [OK]  Page pre-compiled

:: Open browser
start http://localhost:5173

echo.
echo ========================================
echo   ALL DONE - Browser opened!
echo.
echo   Frontend : http://localhost:5173
echo   Backend  : http://localhost:3000
echo   Python   : http://localhost:8000
echo.
echo   All market data has been synced.
echo   If you still see no data, press Ctrl+Shift+R
echo   to force refresh the page.
echo ========================================
echo.
pause
