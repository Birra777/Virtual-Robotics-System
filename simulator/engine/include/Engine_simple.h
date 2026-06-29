#pragma once

#include <memory>
#include <chrono>
#include <vector>
#include "ecs/Registry.h"
#include "Clock.h"

namespace vrs {

struct EngineConfig {
    bool deterministic = false;
    int target_fps = 60;
    bool enable_rendering = true;
    std::string physics_plugin = "bullet";
};

class SensorSink; // Forward declaration

class Engine {
public:
    Engine();
    ~Engine();

    bool Init(const EngineConfig& config);
    void Shutdown();
    
    void Step(std::chrono::milliseconds dt);
    void RegisterSensorStream(SensorSink* sink);
    
    // Entity management
    ecs::Entity CreateEntity();
    void DestroyEntity(ecs::Entity entity);
    
    // Component management
    template<typename T>
    T& AddComponent(ecs::Entity entity);
    
    template<typename T>
    T& GetComponent(ecs::Entity entity);
    
    template<typename T>
    bool HasComponent(ecs::Entity entity) const;
    
    template<typename T>
    void RemoveComponent(ecs::Entity entity);
    
    // State access
    const ecs::Registry& GetRegistry() const { return ecs_; }
    ecs::Registry& GetRegistry() { return ecs_; }
    
    uint64_t GetSimTimeNs() const { return sim_clock_.GetTimeNs(); }
    
private:
    ecs::Registry ecs_;
    Clock sim_clock_;
    std::vector<SensorSink*> sensor_sinks_;
    
    EngineConfig config_;
    bool initialized_ = false;
};

// Template implementations
template<typename T>
T& Engine::AddComponent(ecs::Entity entity) {
    return ecs_.AddComponent<T>(entity);
}

template<typename T>
T& Engine::GetComponent(ecs::Entity entity) {
    return ecs_.GetComponent<T>(entity);
}

template<typename T>
bool Engine::HasComponent(ecs::Entity entity) const {
    return ecs_.HasComponent<T>(entity);
}

template<typename T>
void Engine::RemoveComponent(ecs::Entity entity) {
    ecs_.RemoveComponent<T>(entity);
}

} // namespace vrs
