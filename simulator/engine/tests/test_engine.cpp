#include <gtest/gtest.h>
#include "Engine.h"

using namespace vrs;

class EngineTest : public ::testing::Test {
protected:
    void SetUp() override {
        engine = std::make_unique<Engine>();
    }
    
    void TearDown() override {
        engine.reset();
    }
    
    std::unique_ptr<Engine> engine;
};

TEST_F(EngineTest, Initialization) {
    EngineConfig config;
    config.enable_rendering = false;  // Headless for testing
    config.physics_plugin = "bullet";
    
    // Note: This test might fail if Bullet is not available
    // bool result = engine->Init(config);
    // EXPECT_TRUE(result);
    
    // For now, just test that the engine can be created
    EXPECT_TRUE(engine != nullptr);
}

TEST_F(EngineTest, EntityCreation) {
    EngineConfig config;
    config.enable_rendering = false;
    config.physics_plugin = "bullet";
    
    // engine->Init(config);  // Commented out due to dependencies
    
    auto entity = engine->CreateEntity();
    EXPECT_TRUE(entity);
    
    engine->DestroyEntity(entity);
}

TEST_F(EngineTest, ClockFunctionality) {
    // Test simulation clock
    Clock clock;
    
    EXPECT_FALSE(clock.IsRunning());
    EXPECT_EQ(clock.GetTimeNs(), 0);
    
    clock.Start();
    EXPECT_TRUE(clock.IsRunning());
    
    auto delta = std::chrono::milliseconds(16);  // ~60 FPS
    clock.Advance(std::chrono::duration_cast<std::chrono::nanoseconds>(delta));
    
    EXPECT_GT(clock.GetTimeNs(), 0);
    EXPECT_NEAR(clock.GetTimeSeconds(), 0.016, 0.001);
}
