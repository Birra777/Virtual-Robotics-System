@echo off
REM Test script for Windows

echo Testing Virtual Robotics Simulator System...

REM Check if services are built
if not exist "build\orchestrator.exe" (
    echo ERROR: orchestrator.exe not found. Run build-simple.bat first.
    pause
    exit /b 1
)

if not exist "build\gateway.exe" (
    echo ERROR: gateway.exe not found. Run build-simple.bat first.
    pause
    exit /b 1
)

REM Create logs directory
if not exist "logs" mkdir logs

echo Starting services...

REM Start orchestrator in background
echo Starting orchestrator...
start /B "Orchestrator" build\orchestrator.exe --port 50050 > logs\orchestrator.log 2>&1

REM Wait a moment
timeout /t 3 /nobreak > nul

REM Start gateway in background  
echo Starting gateway...
start /B "Gateway" build\gateway.exe --grpc-port 8080 --http-port 8081 --orchestrator localhost:50050 > logs\gateway.log 2>&1

REM Wait for services to start
echo Waiting for services to start...
timeout /t 5 /nobreak > nul

REM Test if services are responding
echo Testing service health...

REM Try to connect to gateway HTTP port
powershell -Command "try { Invoke-WebRequest -Uri 'http://localhost:8081' -TimeoutSec 5 -ErrorAction Stop; Write-Host 'Gateway HTTP is responding' } catch { Write-Host 'Gateway HTTP not responding:' $_.Exception.Message }"

echo.
echo System test complete!
echo.
echo Services running:
echo - Orchestrator: localhost:50050 (gRPC)
echo - Gateway: localhost:8080 (gRPC), localhost:8081 (HTTP)
echo.
echo Check logs in the 'logs' directory for detailed information.
echo.
echo To test the API:
echo curl -X POST http://localhost:8081/api/v1/sessions -H "Authorization: Bearer test-token" -d "{\"user_id\":\"test\"}"
echo.
echo Press any key to stop services...
pause > nul

echo Stopping services...
taskkill /F /IM orchestrator.exe 2>nul
taskkill /F /IM gateway.exe 2>nul

echo Services stopped.
