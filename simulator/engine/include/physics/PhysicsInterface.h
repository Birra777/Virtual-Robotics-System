#pragma once

#include "Vector3.h"
#include "components/Collider.h"
#include <vector>
#include <string>

namespace vrs {

// Physics raycast result
struct RaycastResult {
    bool hit = false;
    Vector3 point;
    Vector3 normal;
    float distance = 0.0f;
    ecs::Entity entity = 0;  // Which entity was hit
};

// Contact point information
struct ContactPoint {
    Vector3 point;
    Vector3 normal;
    float impulse = 0.0f;
    float distance = 0.0f;
    ecs::Entity other_entity = 0;
};

// Abstract interface for physics engines
class IPhysics {
public:
    virtual ~IPhysics() = default;
    
    // Lifecycle
    virtual bool Initialize() = 0;
    virtual void Shutdown() = 0;
    virtual void Step(float dt) = 0;
    
    // Rigid body management
    virtual void* CreateRigidBody(const Vector3& position, const Quaternion& rotation, 
                                 float mass, const components::Collider& collider) = 0;
    virtual void DestroyRigidBody(void* handle) = 0;
    
    // Transform access
    virtual void GetBodyTransform(void* handle, Vector3& position, Quaternion& rotation) = 0;
    virtual void SetBodyTransform(void* handle, const Vector3& position, const Quaternion& rotation) = 0;
    
    // Velocity access
    virtual void GetBodyVelocity(void* handle, Vector3& linear_velocity, Vector3& angular_velocity) = 0;
    virtual void SetBodyVelocity(void* handle, const Vector3& linear_velocity, const Vector3& angular_velocity) = 0;
    
    // Physics properties
    virtual void SetBodyProperties(void* handle, float friction, float restitution, 
                                  float linear_damping, float angular_damping) = 0;
    
    // Forces and impulses
    virtual void ApplyForce(void* handle, const Vector3& force, const Vector3& position) = 0;
    virtual void ApplyImpulse(void* handle, const Vector3& impulse, const Vector3& position) = 0;
    virtual void ApplyTorque(void* handle, const Vector3& torque) = 0;
    virtual void ApplyTorqueImpulse(void* handle, const Vector3& torque_impulse) = 0;
    
    // World settings
    virtual void SetGravity(const Vector3& gravity) = 0;
    virtual Vector3 GetGravity() const = 0;
    
    // Queries
    virtual RaycastResult Raycast(const Vector3& origin, const Vector3& direction, float max_distance) = 0;
    virtual std::vector<ContactPoint> GetContactPoints(void* handle) = 0;
    
    // Robot-specific functionality
    virtual void SetJointTorque(void* handle, const std::string& joint_name, float torque) = 0;
    virtual void SetJointPosition(void* handle, const std::string& joint_name, float position) = 0;
    virtual void SetJointVelocity(void* handle, const std::string& joint_name, float velocity) = 0;
    virtual float GetJointPosition(void* handle, const std::string& joint_name) = 0;
    virtual float GetJointVelocity(void* handle, const std::string& joint_name) = 0;
    
    // Constraints and joints
    virtual void* CreateHingeJoint(void* body_a, void* body_b, const Vector3& anchor, const Vector3& axis) = 0;
    virtual void* CreateSliderJoint(void* body_a, void* body_b, const Vector3& anchor, const Vector3& axis) = 0;
    virtual void DestroyJoint(void* joint_handle) = 0;
    
    // Debug rendering support
    virtual void DebugDrawWorld() = 0;
    virtual void SetDebugDrawEnabled(bool enabled) = 0;
};

} // namespace vrs