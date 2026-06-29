#include "systems/PhysicsSystem.h"
#include "components/Transform.h"
#include "components/RigidBody.h"
#include "components/Collider.h"
#include "physics/PhysicsInterface.h"

#ifdef BULLET_PHYSICS_ENABLED
#include "physics/PhysicsBullet.h"
#endif

#include <iostream>

namespace vrs {

PhysicsSystem::PhysicsSystem() {
    std::cout << "PhysicsSystem initialized" << std::endl;
    
    // Initialize physics backend
    #ifdef BULLET_PHYSICS_ENABLED
    physics_ = std::make_unique<PhysicsBullet>();
    physics_->Initialize();
    std::cout << "Bullet Physics backend initialized" << std::endl;
    #else
    std::cout << "Warning: No physics backend available" << std::endl;
    #endif
}

PhysicsSystem::~PhysicsSystem() {
    if (physics_) {
        physics_->Shutdown();
    }
}

void PhysicsSystem::Update(ecs::Registry& registry, float dt) {
    if (!physics_) {
        return;
    }
    
    // Update physics simulation
    physics_->Step(dt);
    
    // Sync physics results back to ECS components
    SyncPhysicsToComponents(registry);
    
    // Handle new physics bodies that need to be added
    ProcessNewBodies(registry);
    
    // Handle bodies that need to be removed
    ProcessRemovedBodies(registry);
}

void PhysicsSystem::SyncPhysicsToComponents(ecs::Registry& registry) {
    // Iterate through all entities with both Transform and RigidBody components
    registry.ForEach<components::Transform, components::RigidBody>(
        [this](ecs::Entity entity, components::Transform& transform, components::RigidBody& body) {
            if (body.physics_handle != nullptr) {
                // Get updated position and rotation from physics simulation
                physics_->GetBodyTransform(body.physics_handle, transform.position, transform.rotation);
                physics_->GetBodyVelocity(body.physics_handle, body.linear_velocity, body.angular_velocity);
            }
        }
    );
}

void PhysicsSystem::ProcessNewBodies(ecs::Registry& registry) {
    // Find entities with RigidBody that don't have physics handles yet
    registry.ForEach<components::Transform, components::RigidBody, components::Collider>(
        [this](ecs::Entity entity, components::Transform& transform, components::RigidBody& body, components::Collider& collider) {
            if (body.physics_handle == nullptr) {
                // Create physics body
                body.physics_handle = physics_->CreateRigidBody(
                    transform.position,
                    transform.rotation,
                    body.mass,
                    collider
                );
                
                // Set initial velocity if specified
                if (body.linear_velocity.length() > 0.001f || body.angular_velocity.length() > 0.001f) {
                    physics_->SetBodyVelocity(body.physics_handle, body.linear_velocity, body.angular_velocity);
                }
                
                // Apply physics properties
                physics_->SetBodyProperties(body.physics_handle, body.friction, body.restitution, body.linear_damping, body.angular_damping);
                
                std::cout << "Created physics body for entity " << entity << std::endl;
            }
        }
    );
}

void PhysicsSystem::ProcessRemovedBodies(ecs::Registry& registry) {
    // Clean up physics handles for destroyed entities
    // This would be called by the ECS when components are removed
    for (auto& handle : bodies_to_remove_) {
        physics_->DestroyRigidBody(handle);
    }
    bodies_to_remove_.clear();
}

void PhysicsSystem::SetGravity(const Vector3& gravity) {
    if (physics_) {
        physics_->SetGravity(gravity);
    }
}

void PhysicsSystem::ApplyForce(ecs::Entity entity, const Vector3& force, const Vector3& position) {
    // Find the entity's physics handle
    auto* body = registry_cache_->GetComponent<components::RigidBody>(entity);
    if (body && body->physics_handle) {
        physics_->ApplyForce(body->physics_handle, force, position);
    }
}

void PhysicsSystem::ApplyImpulse(ecs::Entity entity, const Vector3& impulse, const Vector3& position) {
    auto* body = registry_cache_->GetComponent<components::RigidBody>(entity);
    if (body && body->physics_handle) {
        physics_->ApplyImpulse(body->physics_handle, impulse, position);
    }
}

void PhysicsSystem::SetBodyVelocity(ecs::Entity entity, const Vector3& linear_velocity, const Vector3& angular_velocity) {
    auto* body = registry_cache_->GetComponent<components::RigidBody>(entity);
    if (body && body->physics_handle) {
        physics_->SetBodyVelocity(body->physics_handle, linear_velocity, angular_velocity);
        body->linear_velocity = linear_velocity;
        body->angular_velocity = angular_velocity;
    }
}

RaycastResult PhysicsSystem::Raycast(const Vector3& origin, const Vector3& direction, float max_distance) {
    if (physics_) {
        return physics_->Raycast(origin, direction, max_distance);
    }
    return {}; // Empty result
}

void PhysicsSystem::SetCachedRegistry(ecs::Registry* registry) {
    registry_cache_ = registry;
}

void PhysicsSystem::MarkBodyForRemoval(void* physics_handle) {
    bodies_to_remove_.push_back(physics_handle);
}

// Robot-specific physics operations
void PhysicsSystem::SetWheelTorque(ecs::Entity robot_entity, const std::string& wheel_name, float torque) {
    // This would be used for differential drive robots
    auto* body = registry_cache_->GetComponent<components::RigidBody>(robot_entity);
    if (body && body->physics_handle) {
        // Apply torque to specific wheel joint
        physics_->SetJointTorque(body->physics_handle, wheel_name, torque);
    }
}

void PhysicsSystem::SetJointPosition(ecs::Entity robot_entity, const std::string& joint_name, float position) {
    // This would be used for robot arms
    auto* body = registry_cache_->GetComponent<components::RigidBody>(robot_entity);
    if (body && body->physics_handle) {
        physics_->SetJointPosition(body->physics_handle, joint_name, position);
    }
}

void PhysicsSystem::SetJointVelocity(ecs::Entity robot_entity, const std::string& joint_name, float velocity) {
    auto* body = registry_cache_->GetComponent<components::RigidBody>(robot_entity);
    if (body && body->physics_handle) {
        physics_->SetJointVelocity(body->physics_handle, joint_name, velocity);
    }
}

std::vector<ContactPoint> PhysicsSystem::GetContactPoints(ecs::Entity entity) {
    auto* body = registry_cache_->GetComponent<components::RigidBody>(entity);
    if (body && body->physics_handle) {
        return physics_->GetContactPoints(body->physics_handle);
    }
    return {};
}

} // namespace vrs
