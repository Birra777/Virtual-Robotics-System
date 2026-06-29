#pragma once

#include <vector>
#include <memory>
#include <algorithm>
#include "System.h"
#include "Registry.h"

namespace vrs::ecs {

class SystemGraph {
public:
    template<typename T, typename... Args>
    T& RegisterSystem(Args&&... args) {
        auto system = std::make_unique<T>(std::forward<Args>(args)...);
        auto& ref = *system;
        systems_.push_back(std::move(system));
        
        // Sort by priority
        std::sort(systems_.begin(), systems_.end(), 
            [](const auto& a, const auto& b) {
                return a->GetPriority() < b->GetPriority();
            });
        
        return ref;
    }
    
    template<typename T>
    T* GetSystem() {
        for (auto& system : systems_) {
            if (auto* casted = dynamic_cast<T*>(system.get())) {
                return casted;
            }
        }
        return nullptr;
    }
    
    void Update(Registry& registry, float dt) {
        for (auto& system : systems_) {
            system->Update(registry, dt);
        }
    }
    
    void Clear() {
        systems_.clear();
    }

private:
    std::vector<std::unique_ptr<ISystem>> systems_;
};

} // namespace vrs::ecs
