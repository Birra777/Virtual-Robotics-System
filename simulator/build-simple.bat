@echo off
REM Simplified build script that works without protoc

echo Building Virtual Robotics Simulator (Simplified Version)...

REM Check for Go
where go >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo ERROR: Go not found. Please install Go from https://golang.org/
    pause
    exit /b 1
)

REM Create build directory
if not exist "build" mkdir build

echo Step 1: Setting up Go modules...

REM Setup orchestrator
echo Setting up orchestrator...
cd services\orchestrator
go mod init github.com/robotics-simulation/orchestrator 2>nul
go mod tidy
if %ERRORLEVEL% neq 0 (
    echo Failed to setup orchestrator module
    cd ..\..
    pause
    exit /b 1
)
cd ..\..

REM Setup gateway  
echo Setting up gateway...
cd services\gateway
go mod init github.com/robotics-simulation/gateway 2>nul
go mod tidy
if %ERRORLEVEL% neq 0 (
    echo Failed to setup gateway module
    cd ..\..
    pause
    exit /b 1
)
cd ..\..

echo Step 2: Building Go services...

REM Build orchestrator
echo Building orchestrator...
cd services\orchestrator
go build -o ..\..\build\orchestrator.exe .
if %ERRORLEVEL% neq 0 (
    echo Failed to build orchestrator
    cd ..\..
    pause
    exit /b 1
)
cd ..\..

REM Build gateway
echo Building gateway...
cd services\gateway
go build -o ..\..\build\gateway.exe .
if %ERRORLEVEL% neq 0 (
    echo Failed to build gateway
    cd ..\..
    pause
    exit /b 1
)
cd ..\..

echo Build complete!
echo.
echo Built files:
echo - build\orchestrator.exe
echo - build\gateway.exe
echo.
echo To run the system:
echo 1. Start orchestrator: build\orchestrator.exe --port 50050
echo 2. Start gateway: build\gateway.exe --grpc-port 8080 --http-port 8081
echo.
echo NOTE: This is a simplified build without the C++ engine.
echo For full functionality, install protoc and build the complete system.

pause
