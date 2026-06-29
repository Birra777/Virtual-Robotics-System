cmake_minimum_required(VERSION 3.24)

# Find GTest
find_package(GTest)

if(GTest_FOUND)
    # Basic engine tests
    add_executable(engine_tests
        test_ecs.cpp
        test_physics.cpp
        test_engine.cpp
    )
    
    target_link_libraries(engine_tests
        engine_core
        GTest::gtest_main
    )
    
    # Register tests with CTest
    include(GoogleTest)
    gtest_discover_tests(engine_tests)
    
    add_test(NAME engine_unit_tests COMMAND engine_tests)
else()
    message(WARNING "GTest not found, skipping engine tests")
endif()
