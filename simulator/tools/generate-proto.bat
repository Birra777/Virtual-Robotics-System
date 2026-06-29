@echo off
REM Windows batch script for protobuf generation

echo Generating protobuf files for Windows...

REM Create output directories
if not exist "build\proto\go" mkdir build\proto\go
if not exist "build\proto\cpp" mkdir build\proto\cpp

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

REM Copy Go files to services
echo Copying Go files to services...
xcopy /Y /S build\proto\go\* services\orchestrator\proto\ 2>nul
xcopy /Y /S build\proto\go\* services\gateway\proto\ 2>nul

echo Protobuf generation complete!
pause
