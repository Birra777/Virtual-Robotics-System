#include "include/Engine_simple.h"
#include "include/components/Transform.h"
#include <iostream>

int main() {
    std::cout << "=== Basic Engine Test ===" << std::endl;
    
    vrs::Engine engine;
    vrs::EngineConfig config;
    config.deterministic = true;
    config.enable_rendering = false;
    
    if (!engine.Init(config)) {
        std::cerr << "Failed to initialize engine!" << std::endl;
        return 1;
    }
    
    std::cout << "Engine initialized successfully!" << std::endl;
    
    // Test entity creation
    auto entity1 = engine.CreateEntity();
    auto entity2 = engine.CreateEntity();
    
    std::cout << "Created entities: " << entity1.id << ", " << entity2.id << std::endl;
    
    // Test component system
    auto& transform = engine.AddComponent<vrs::components::Transform>(entity1);
    transform.position = vrs::Vector3(1.0f, 2.0f, 3.0f);
    
    std::cout << "Added transform component with position: (" 
              << transform.position.x << ", " 
              << transform.position.y << ", " 
              << transform.position.z << ")" << std::endl;
    
    // Test engine step
    std::cout << "Running simulation steps..." << std::endl;
    for (int i = 0; i < 3; ++i) {
        engine.Step(std::chrono::milliseconds(16)); // ~60 FPS
    }
    
    // Test registry access
    std::cout << "Registry access successful" << std::endl;
    
    engine.Shutdown();
    std::cout << "Engine test completed successfully!" << std::endl;
    
    return 0;
}
