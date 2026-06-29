#pragma once

#include <cstdint>
#include <functional>

namespace vrs::ecs {

using EntityId = uint32_t;
using ComponentId = uint8_t;

struct Entity {
    EntityId id;
    
    Entity() : id(0) {}
    explicit Entity(EntityId id) : id(id) {}
    
    bool operator==(const Entity& other) const { return id == other.id; }
    bool operator!=(const Entity& other) const { return id != other.id; }
    bool operator<(const Entity& other) const { return id < other.id; }
    
    explicit operator bool() const { return id != 0; }
};

} // namespace vrs::ecs

// Hash function for Entity
namespace std {
    template<>
    struct hash<vrs::ecs::Entity> {
        size_t operator()(const vrs::ecs::Entity& entity) const {
            return hash<vrs::ecs::EntityId>{}(entity.id);
        }
    };
}
