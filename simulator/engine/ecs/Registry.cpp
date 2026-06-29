#include "ecs/Registry.h"
#include <algorithm>

namespace vrs::ecs {

Registry::Registry() {
    // Pre-allocate entity IDs
    available_entities_.reserve(MAX_ENTITIES);
    for (EntityId id = MAX_ENTITIES; id >= 1; --id) {
        available_entities_.push_back(Entity{id});
    }
    
    entity_masks_.resize(MAX_ENTITIES + 1);
}

Registry::~Registry() = default;

Entity Registry::CreateEntity() {
    if (available_entities_.empty()) {
        // In a production system, you might want to handle this more gracefully
        throw std::runtime_error("Maximum number of entities reached");
    }
    
    Entity entity = available_entities_.back();
    available_entities_.pop_back();
    
    // Clear the entity's component mask
    entity_masks_[entity.id].reset();
    
    return entity;
}

void Registry::DestroyEntity(Entity entity) {
    if (!IsValid(entity)) {
        return;
    }
    
    // Remove all components for this entity
    for (auto& [type, pool] : component_pools_) {
        if (pool->Has(entity)) {
            pool->Remove(entity);
        }
    }
    
    // Clear component mask
    entity_masks_[entity.id].reset();
    
    // Return entity ID to available pool
    available_entities_.push_back(entity);
}

bool Registry::IsValid(Entity entity) const {
    return entity.id > 0 && entity.id <= MAX_ENTITIES &&
           std::find(available_entities_.begin(), available_entities_.end(), entity) == available_entities_.end();
}

} // namespace vrs::ecs
