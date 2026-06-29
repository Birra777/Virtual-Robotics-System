#include "Engine_simple.h"
#include <iostream>
#include <thread>
#include <chrono>

namespace vrs {

Engine::Engine() = default;

Engine::~Engine() {
    Shutdown();
}

bool Engine::Init(const EngineConfig& config) {
    if (initialized_) {
        return true;
    }
    
    config_ = config;
    
    // Initialize simulation clock
    sim_clock_.Reset();
    if (!config.deterministic) {
        sim_clock_.Start();
    }
    
    std::cout << "Basic Engine initialized successfully (minimal mode)" << std::endl;
    initialized_ = true;
    return true;
}

void Engine::Shutdown() {
    if (!initialized_) {
        return;
    }
    
    sim_clock_.Stop();
    initialized_ = false;
    
    std::cout << "Engine shutdown complete" << std::endl;
}

void Engine::Step(std::chrono::milliseconds dt) {
    if (!initialized_) {
        return;
    }
    
    // Basic simulation step - just advance time
    std::this_thread::sleep_for(dt);
    std::cout << "Engine step: " << dt.count() << "ms" << std::endl;
}

ecs::Entity Engine::CreateEntity() {
    return ecs_.CreateEntity();
}

void Engine::DestroyEntity(ecs::Entity entity) {
    ecs_.DestroyEntity(entity);
}

void Engine::RegisterSensorStream(SensorSink* sink) {
    // TODO: Implement when sensors are working
    std::cout << "Sensor stream registered" << std::endl;
}

// Stub implementations for protobuf-dependent methods
// void Engine::LoadWorld(const WorldManifest& manifest) { ... }
// void Engine::Apply(const sim::v1::ControlCommand& cmd) { ... }

} // namespace vrs
