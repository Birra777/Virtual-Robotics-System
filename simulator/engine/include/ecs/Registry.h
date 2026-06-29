#pragma once

#include <unordered_map>
#include <memory>
#include <typeindex>
#include <vector>
#include <bitset>
#include <functional>
#include <stdexcept>
#include "Entity.h"
#include "Component.h"

namespace vrs::ecs {

class Registry {
public:
    Registry();
    ~Registry();

    // Entity management
    Entity CreateEntity();
    void DestroyEntity(Entity entity);
    bool IsValid(Entity entity) const;

    // Component management
    template<typename T>
    T& AddComponent(Entity entity);
    
    template<typename T>
    T& GetComponent(Entity entity);
    
    template<typename T>
    const T& GetComponent(Entity entity) const;
    
    template<typename T>
    bool HasComponent(Entity entity) const;
    
    template<typename T>
    void RemoveComponent(Entity entity);
    
    // View/Query system
    template<typename... Components>
    auto View();
    
    template<typename... Components>
    auto View() const;
    
    // Iteration
    template<typename... Components>
    void Each(std::function<void(Entity, Components&...)> func);
    
    template<typename... Components>
    void Each(std::function<void(Entity, const Components&...)> func) const;

private:
    static constexpr size_t MAX_ENTITIES = 5000;
    static constexpr size_t MAX_COMPONENTS = 32;
    
    using ComponentMask = std::bitset<MAX_COMPONENTS>;
    
    template<typename T>
    ComponentId GetComponentId();
    
    template<typename T>
    ComponentPool<T>& GetComponentPool();
    
    std::vector<Entity> available_entities_;
    std::vector<ComponentMask> entity_masks_;
    std::unordered_map<std::type_index, std::unique_ptr<IComponentPool>> component_pools_;
    
    EntityId next_entity_id_ = 1;
    ComponentId next_component_id_ = 0;
    std::unordered_map<std::type_index, ComponentId> component_ids_;
};

// Template implementations
template<typename T>
T& Registry::AddComponent(Entity entity) {
    const auto component_id = GetComponentId<T>();
    auto& pool = GetComponentPool<T>();
    
    entity_masks_[entity.id].set(component_id);
    return pool.Add(entity, T{});
}

template<typename T>
T& Registry::GetComponent(Entity entity) {
    auto& pool = GetComponentPool<T>();
    return pool.Get(entity);
}

template<typename T>
const T& Registry::GetComponent(Entity entity) const {
    const auto& pool = GetComponentPool<T>();
    return pool.Get(entity);
}

template<typename T>
bool Registry::HasComponent(Entity entity) const {
    const auto component_id = GetComponentId<T>();
    return entity_masks_[entity.id].test(component_id);
}

template<typename T>
void Registry::RemoveComponent(Entity entity) {
    const auto component_id = GetComponentId<T>();
    auto& pool = GetComponentPool<T>();
    
    entity_masks_[entity.id].reset(component_id);
    pool.Remove(entity);
}

template<typename T>
ComponentId Registry::GetComponentId() {
    const auto type = std::type_index(typeid(T));
    auto it = component_ids_.find(type);
    
    if (it == component_ids_.end()) {
        const auto id = next_component_id_++;
        component_ids_[type] = id;
        return id;
    }
    
    return it->second;
}

template<typename T>
ComponentPool<T>& Registry::GetComponentPool() {
    const auto type = std::type_index(typeid(T));
    auto it = component_pools_.find(type);
    
    if (it == component_pools_.end()) {
        auto pool = std::make_unique<ComponentPool<T>>();
        auto& ref = *pool;
        component_pools_[type] = std::move(pool);
        return ref;
    }
    
    return static_cast<ComponentPool<T>&>(*it->second);
}

template<typename... Components>
void Registry::Each(std::function<void(Entity, Components&...)> func) {
    ComponentMask mask;
    (mask.set(GetComponentId<Components>()), ...);
    
    for (EntityId id = 1; id < next_entity_id_; ++id) {
        if ((entity_masks_[id] & mask) == mask) {
            Entity entity{id};
            func(entity, GetComponent<Components>(entity)...);
        }
    }
}

} // namespace vrs::ecs
