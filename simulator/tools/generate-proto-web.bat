@echo off
REM Enhanced Windows batch script for protobuf generation including gRPC-Web

echo Generating protobuf files for all platforms (Go, C++, JavaScript/TypeScript)...

REM Create output directories
if not exist "build\proto\go" mkdir build\proto\go
if not exist "build\proto\cpp" mkdir build\proto\cpp
if not exist "build\proto\web" mkdir build\proto\web
if not exist "..\robotics-simulator-frontend\src\proto" mkdir ..\robotics-simulator-frontend\src\proto

REM Generate Go protobuf files
echo Generating Go files...
protoc --proto_path=proto ^
    --go_out=build\proto\go ^
    --go_opt=paths=source_relative ^
    --go-grpc_out=build\proto\go ^
    --go-grpc_opt=paths=source_relative ^
    proto\sim.proto

if %ERRORLEVEL% neq 0 (
    echo Failed to generate Go protobuf files
    exit /b 1
)

REM Generate C++ protobuf files
echo Generating C++ files...
protoc --proto_path=proto ^
    --cpp_out=build\proto\cpp ^
    --grpc_out=build\proto\cpp ^
    --plugin=protoc-gen-grpc=grpc_cpp_plugin ^
    proto\sim.proto

if %ERRORLEVEL% neq 0 (
    echo Failed to generate C++ protobuf files
    exit /b 1
)

REM Generate JavaScript/TypeScript protobuf files for gRPC-Web
echo Generating JavaScript/TypeScript files for gRPC-Web...

REM Generate JavaScript files
protoc --proto_path=proto ^
    --js_out=import_style=commonjs:build\proto\web ^
    --grpc-web_out=import_style=typescript,mode=grpcweb:build\proto\web ^
    proto\sim.proto

if %ERRORLEVEL% neq 0 (
    echo Warning: Failed to generate gRPC-Web files. Trying alternative approach...
    
    REM Alternative: Generate basic JavaScript files
    protoc --proto_path=proto ^
        --js_out=import_style=commonjs:build\proto\web ^
        proto\sim.proto
        
    REM Manual TypeScript definitions will be created
    echo Generated basic JavaScript files. TypeScript definitions will be created manually.
)

REM Copy Go files to services
echo Copying Go files to services...
xcopy /Y /S build\proto\go\* services\orchestrator\proto\ 2>nul
xcopy /Y /S build\proto\go\* services\gateway\proto\ 2>nul

REM Copy Web files to React frontend
echo Copying Web files to React frontend...
xcopy /Y /S build\proto\web\* ..\robotics-simulator-frontend\src\proto\ 2>nul

echo Protobuf generation complete!
echo Files generated in:
echo   - Go: build\proto\go\
echo   - C++: build\proto\cpp\
echo   - Web: build\proto\web\
echo   - React: ..\robotics-simulator-frontend\src\proto\

pause
