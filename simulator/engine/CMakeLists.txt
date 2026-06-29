cmake_minimum_required(VERSION 3.24)
project(vrs_engine LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Compiler options
if(CMAKE_CXX_COMPILER_ID MATCHES "Clang|GNU")
    add_compile_options(-Wall -Wextra -Wpedantic)
    if(CMAKE_BUILD_TYPE STREQUAL "Debug")
        add_compile_options(-fsanitize=address -fsanitize=undefined)
        add_link_options(-fsanitize=address -fsanitize=undefined)
    endif()
endif()

# Find packages (make optional for now)
find_package(PkgConfig QUIET)
find_package(Protobuf QUIET)
find_package(gRPC QUIET)

# Find Bullet Physics (optional)
find_package(Bullet QUIET)
if(Bullet_FOUND)
    message(STATUS "Bullet Physics found")
    add_compile_definitions(BULLET_PHYSICS_ENABLED)
endif()

# Generate protobuf and gRPC files (only if Protobuf found)
if(Protobuf_FOUND)
    set(PROTO_PATH "${CMAKE_CURRENT_SOURCE_DIR}/../proto")
    set(PROTO_FILES "${PROTO_PATH}/sim.proto")
    set(GENERATED_PROTOBUF_PATH "${CMAKE_CURRENT_BINARY_DIR}/proto")

    file(MAKE_DIRECTORY ${GENERATED_PROTOBUF_PATH})

    protobuf_generate_cpp(PROTO_SRCS PROTO_HDRS 
        PROTOC_OUT_DIR ${GENERATED_PROTOBUF_PATH}
        PROTOS ${PROTO_FILES})
else()
    set(PROTO_SRCS "")
    set(PROTO_HDRS "")
    message(STATUS "Protobuf not found, building without gRPC support")
endif()

# Core engine library - progressive build
add_library(engine_core STATIC
    # Core
    src/Clock.cpp
    src/Engine_simple.cpp
    
    # ECS  
    ecs/Registry.cpp
    ecs/Entity.cpp
    ecs/Component.cpp
    ecs/System.cpp
    ecs/SystemGraph.cpp
    
    # Physics
    physics/PhysicsInterface.cpp
    
    # Generated protobuf files
    ${PROTO_SRCS}
)

target_include_directories(engine_core PUBLIC
    include
    ${CMAKE_CURRENT_SOURCE_DIR}
)

# Add protobuf includes and libs only if found
if(Protobuf_FOUND)
    target_include_directories(engine_core PUBLIC
        ${GENERATED_PROTOBUF_PATH}
        ${Protobuf_INCLUDE_DIRS}
    )
    target_link_libraries(engine_core PUBLIC
        ${Protobuf_LIBRARIES}
    )
endif()

if(gRPC_FOUND)
    target_link_libraries(engine_core PUBLIC
        gRPC::grpc++
    )
endif()

# Link Bullet Physics if available
if(Bullet_FOUND)
    target_link_libraries(engine_core PUBLIC
        ${BULLET_LIBRARIES}
    )
    target_include_directories(engine_core PUBLIC
        ${BULLET_INCLUDE_DIRS}
    )
endif()

# Plugin system support
add_library(plugin_api SHARED
    plugins/PluginApi.cpp
)

target_include_directories(plugin_api PUBLIC include)

# Example Bullet physics plugin
if(Bullet_FOUND)
    add_library(bullet_plugin SHARED
        plugins/BulletPhysicsPlugin.cpp
    )
    
    target_link_libraries(bullet_plugin PRIVATE
        plugin_api
        ${BULLET_LIBRARIES}
    )
    
    target_include_directories(bullet_plugin PRIVATE
        include
        ${BULLET_INCLUDE_DIRS}
    )
endif()

# Engine gRPC server executable (only if gRPC found)
if(gRPC_FOUND AND Protobuf_FOUND)
    add_executable(engine_server
        src/main.cpp
        src/EngineService.cpp
    )

    target_link_libraries(engine_server PRIVATE
        engine_core
        gRPC::grpc++
    )
    message(STATUS "Building engine_server with gRPC support")
else()
    message(STATUS "Skipping engine_server - gRPC/Protobuf not found")
endif()

# Simple engine test executable
add_executable(test_engine
    test_engine.cpp
)

target_link_libraries(test_engine PRIVATE
    engine_core
)

# Tests
enable_testing()
add_subdirectory(tests)

# Install targets
set(INSTALL_TARGETS engine_core)
if(TARGET engine_server)
    list(APPEND INSTALL_TARGETS engine_server)
endif()

install(TARGETS ${INSTALL_TARGETS}
    LIBRARY DESTINATION lib
    ARCHIVE DESTINATION lib
    RUNTIME DESTINATION bin
)

install(DIRECTORY include/ DESTINATION include)
