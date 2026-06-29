#pragma once

#include "ecs/Component.h"
#include "Vector3.h"

namespace vrs {
namespace components {

enum class ColliderType {
    Box,
    Sphere,
    Cylinder,
    Capsule,
    Plane,
    Mesh
};

// Collision detection component
struct Collider : public ecs::Component {
    ColliderType type = ColliderType::Box;
    
    // Shape parameters
    Vector3 size = Vector3(1, 1, 1);  // For box colliders
    float radius = 0.5f;              // For sphere, cylinder, capsule
    float height = 1.0f;              // For cylinder, capsule
    
    // Collision settings
    bool is_trigger = false;          // No physical collision response
    bool is_convex = true;            // Optimization hint
    
    // Collision layers/groups (bitmasks)
    uint32_t collision_layer = 1;     // What layer this object is on
    uint32_t collision_mask = 0xFFFFFFFF; // What layers this object collides with
    
    // Material properties (can override RigidBody values)
    float friction_override = -1.0f;   // -1 means use RigidBody value
    float restitution_override = -1.0f; // -1 means use RigidBody value
    
    // Mesh data (for mesh colliders)
    std::string mesh_path;
    bool use_convex_mesh = true;
    
    // Factory methods for common shapes
    static Collider Box(const Vector3& size) {
        Collider collider;
        collider.type = ColliderType::Box;
        collider.size = size;
        return collider;
    }
    
    static Collider Sphere(float radius) {
        Collider collider;
        collider.type = ColliderType::Sphere;
        collider.radius = radius;
        return collider;
    }
    
    static Collider Cylinder(float radius, float height) {
        Collider collider;
        collider.type = ColliderType::Cylinder;
        collider.radius = radius;
        collider.height = height;
        return collider;
    }
    
    static Collider Capsule(float radius, float height) {
        Collider collider;
        collider.type = ColliderType::Capsule;
        collider.radius = radius;
        collider.height = height;
        return collider;
    }
    
    static Collider Plane() {
        Collider collider;
        collider.type = ColliderType::Plane;
        return collider;
    }
    
    static Collider Mesh(const std::string& mesh_path, bool convex = true) {
        Collider collider;
        collider.type = ColliderType::Mesh;
        collider.mesh_path = mesh_path;
        collider.use_convex_mesh = convex;
        return collider;
    }
};

} // namespace components
} // namespace vrs