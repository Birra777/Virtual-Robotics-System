#pragma once

#include <unordered_map>
#include <vector>
#include <memory>
#include "Entity.h"

namespace vrs::ecs {

// Base interface for component pools
class IComponentPool {
public:
    virtual ~IComponentPool() = default;
    virtual void Remove(Entity entity) = 0;
    virtual bool Has(Entity entity) const = 0;
};

// Type-safe component pool
template<typename T>
class ComponentPool : public IComponentPool {
public:
    T& Add(Entity entity, T component) {
        components_[entity] = std::move(component);
        return components_[entity];
    }
    
    T& Get(Entity entity) {
        return components_.at(entity);
    }
    
    const T& Get(Entity entity) const {
        return components_.at(entity);
    }
    
    void Remove(Entity entity) override {
        components_.erase(entity);
    }
    
    bool Has(Entity entity) const override {
        return components_.find(entity) != components_.end();
    }
    
    auto begin() { return components_.begin(); }
    auto end() { return components_.end(); }
    auto begin() const { return components_.begin(); }
    auto end() const { return components_.end(); }

private:
    std::unordered_map<Entity, T> components_;
};

} // namespace vrs::ecs
