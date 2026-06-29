@echo off
REM Build script for C++ Engine with modern CMake

echo ========================================
echo   Virtual Robotics Simulator
echo   C++ Engine Build Script
echo ========================================
echo.

REM Check if build directory exists
if not exist "build\engine" (
    echo Creating build directory...
    mkdir build\engine
)

REM Navigate to build directory
cd build\engine

echo Step 1: Configuring CMake...
echo.

REM Configure with CMake (Release build for performance)
cmake ..\..\engine ^
    -DCMAKE_BUILD_TYPE=Release ^
    -DCMAKE_INSTALL_PREFIX=..\install ^
    -DBUILD_TESTING=ON

if %ERRORLEVEL% neq 0 (
    echo ERROR: CMake configuration failed
    echo.
    echo Possible issues:
    echo - CMake not installed or not in PATH
    echo - Missing dependencies (Bullet Physics, protobuf, gRPC)
    echo - C++ compiler not found
    echo.
    echo To install dependencies on Windows:
    echo   vcpkg install bullet3 protobuf grpc
    echo.
    pause
    exit /b 1
)

echo.
echo Step 2: Building engine...
echo.

REM Build the project
cmake --build . --config Release --parallel

if %ERRORLEVEL% neq 0 (
    echo ERROR: Build failed
    echo.
    echo Check the error messages above for details.
    echo Common issues:
    echo - Missing Bullet Physics headers
    echo - Missing protobuf/gRPC libraries
    echo - C++20 compiler requirements not met
    echo.
    pause
    exit /b 1
)

echo.
echo Step 3: Running tests...
echo.

REM Run tests if they were built
if exist "Release\test_engine.exe" (
    echo Running basic engine tests...
    Release\test_engine.exe
    
    if %ERRORLEVEL% neq 0 (
        echo WARNING: Some tests failed
    ) else (
        echo All tests passed!
    )
) else (
    echo Tests not built (this is normal if dependencies are missing)
)

echo.
echo Step 4: Installing...
echo.

REM Install the built components
cmake --install . --config Release

if %ERRORLEVEL% neq 0 (
    echo WARNING: Install failed, but build may still be usable
)

echo.
echo ========================================
echo   C++ Engine Build Complete!
echo ========================================
echo.

REM Check what was built
echo Built components:
if exist "Release\engine_core.lib" (
    echo   ✓ Engine Core Library
) else (
    echo   ✗ Engine Core Library
)

if exist "Release\engine_server.exe" (
    echo   ✓ Engine gRPC Server
) else (
    echo   ✗ Engine gRPC Server (requires protobuf/gRPC)
)

if exist "Release\test_engine.exe" (
    echo   ✓ Test Executable
) else (
    echo   ✗ Test Executable
)

if exist "Release\bullet_plugin.dll" (
    echo   ✓ Bullet Physics Plugin
) else (
    echo   ✗ Bullet Physics Plugin (requires Bullet Physics)
)

echo.
echo Engine files location: build\engine\Release\
echo Installation location: build\install\
echo.

echo The engine is now ready for integration with the Go services!
echo.
echo Next steps:
echo 1. Start the Go orchestrator and gateway services
echo 2. Connect the React frontend
echo 3. Test robot simulation and control
echo.

pause
