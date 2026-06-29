#pragma once

#include <chrono>
#include <memory>
#include <functional>
#include "ecs/Registry.h"
#include "ecs/SystemGraph.h"
#include "Clock.h"

namespace vrs {

struct EngineConfig {
    uint32_t target_fps = 60;
    bool deterministic = false;
    bool enable_rendering = true;
    std::string physics_plugin = "bullet";
};

struct WorldManifest {
    std::string id;
    std::string name;
    std::vector<std::string> object_paths;
};

// Forward declarations
class IPhysics;
class SensorSink;

class Engine {
public:
    Engine();
    ~Engine();

    bool Init(const EngineConfig& config);
    void Shutdown();
    
    // void LoadWorld(const WorldManifest& manifest); // TODO: Implement world loading
    void Step(std::chrono::milliseconds dt); // fixed-step
    // void Apply(const sim::v1::ControlCommand& cmd); // TODO: Add when protobuf is available
    void RegisterSensorStream(SensorSink* sink); // pushes SensorFrame
    
    // Entity management
    ecs::Entity CreateEntity();
    void DestroyEntity(ecs::Entity entity);
    
    // Component access
    template<typename T>
    T& AddComponent(ecs::Entity entity);
    
    template<typename T>
    T& GetComponent(ecs::Entity entity);
    
    template<typename T>
    bool HasComponent(ecs::Entity entity) const;
    
    template<typename T>
    void RemoveComponent(ecs::Entity entity);
    
    // System management
    template<typename T, typename... Args>
    T& RegisterSystem(Args&&... args);
    
    // State access
    const ecs::Registry& GetRegistry() const { return ecs_; }
    ecs::Registry& GetRegistry() { return ecs_; }
    
    uint64_t GetSimTimeNs() const { return sim_clock_.GetTimeNs(); }
    
private:
    void UpdateSystems(float dt);
    void LoadPhysicsPlugin(const std::string& plugin_name);
    
    ecs::Registry ecs_;        // entities/components
    ecs::SystemGraph systems_; // physics, sensors, controllers
    Clock sim_clock_;
    
    std::unique_ptr<IPhysics> physics_;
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

template<typename T, typename... Args>
T& Engine::RegisterSystem(Args&&... args) {
    return systems_.RegisterSystem<T>(std::forward<Args>(args)...);
}

} // namespace vrs
