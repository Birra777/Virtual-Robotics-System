@echo off
REM Simplified Windows build script

echo Building Virtual Robotics Simulator for Windows...

REM Check for required tools
where protoc >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo ERROR: protoc not found. Please install Protocol Buffers compiler.
    echo Download from: https://github.com/protocolbuffers/protobuf/releases
    pause
    exit /b 1
)

where go >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo ERROR: Go not found. Please install Go from https://golang.org/
    pause
    exit /b 1
)

REM Create build directory
if not exist "build" mkdir build

REM Generate protobuf files
echo Step 1: Generating protobuf files...
call tools\generate-proto.bat
if %ERRORLEVEL% neq 0 (
    echo Failed to generate protobuf files
    pause
    exit /b 1
)

REM Build Go services
echo Step 2: Building Go services...

REM Create proto directories for services
if not exist "services\orchestrator\proto" mkdir services\orchestrator\proto
if not exist "services\gateway\proto" mkdir services\gateway\proto

REM Copy the generated protobuf files
copy build\proto\go\*.go services\orchestrator\proto\ >nul 2>nul
copy build\proto\go\*.go services\gateway\proto\ >nul 2>nul

REM Build orchestrator
echo Building orchestrator...
cd services\orchestrator
go mod init github.com/robotics-simulation/orchestrator 2>nul
go mod tidy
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
go mod init github.com/robotics-simulation/gateway 2>nul
go mod tidy
go build -o ..\..\build\gateway.exe .
if %ERRORLEVEL% neq 0 (
    echo Failed to build gateway
    cd ..\..
    pause
    exit /b 1
)
cd ..\..

echo Step 3: C++ engine build...
echo NOTE: C++ engine requires CMake and C++ compiler with gRPC/Protobuf libraries
echo For now, building Go services only.
echo To build C++ engine, install:
echo - CMake
echo - Visual Studio Build Tools or MinGW
echo - vcpkg with gRPC and Protobuf packages

echo Build complete!
echo.
echo Built files:
echo - build\orchestrator.exe
echo - build\gateway.exe
echo.
echo To run the system:
echo 1. Start orchestrator: build\orchestrator.exe --port 50050
echo 2. Start gateway: build\gateway.exe --grpc-port 8080 --http-port 8081

pause
