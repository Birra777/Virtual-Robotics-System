#pragma once

#include "ecs/Component.h"
#include "Vector3.h"

namespace vrs {
namespace components {

// Physics rigid body component
struct RigidBody : public ecs::Component {
    float mass = 1.0f;
    bool is_static = false;
    bool is_kinematic = false;
    
    // Physics properties
    float friction = 0.8f;
    float restitution = 0.1f;
    float linear_damping = 0.1f;
    float angular_damping = 0.1f;
    
    // Current physics state
    Vector3 linear_velocity = Vector3(0, 0, 0);
    Vector3 angular_velocity = Vector3(0, 0, 0);
    
    // Internal physics handle (opaque pointer to physics engine body)
    void* physics_handle = nullptr;
    
    // Constraints
    bool freeze_position_x = false;
    bool freeze_position_y = false;
    bool freeze_position_z = false;
    bool freeze_rotation_x = false;
    bool freeze_rotation_y = false;
    bool freeze_rotation_z = false;
    
    // Factory methods for common configurations
    static RigidBody Static() {
        RigidBody body;
        body.mass = 0.0f;
        body.is_static = true;
        return body;
    }
    
    static RigidBody Dynamic(float mass = 1.0f) {
        RigidBody body;
        body.mass = mass;
        body.is_static = false;
        return body;
    }
    
    static RigidBody Kinematic() {
        RigidBody body;
        body.mass = 0.0f;
        body.is_kinematic = true;
        return body;
    }
};

} // namespace components
} // namespace vrs