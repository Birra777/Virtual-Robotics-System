#pragma once

#ifdef BULLET_PHYSICS_ENABLED

#include "physics/PhysicsInterface.h"
#include <btBulletDynamicsCommon.h>
#include <unordered_map>
#include "ecs/Entity.h"

namespace vrs {

class PhysicsBullet : public IPhysics {
public:
    PhysicsBullet();
    ~PhysicsBullet() override;

    // IPhysics interface
    bool Initialize() override;
    void Shutdown() override;
    
    void SetGravity(const Vector3& gravity) override;
    Vector3 GetGravity() const override;
    
    void* CreateRigidBody(ecs::Entity entity, const RigidBodyDef& def) override;
    void DestroyRigidBody(void* body) override;
    
    void* CreateCollider(void* body, const ColliderDef& def) override;
    void DestroyCollider(void* collider) override;
    
    Transform GetTransform(void* body) const override;
    void SetTransform(void* body, const Transform& transform) override;
    
    Vector3 GetLinearVelocity(void* body) const override;
    void SetLinearVelocity(void* body, const Vector3& velocity) override;
    Vector3 GetAngularVelocity(void* body) const override;
    void SetAngularVelocity(void* body, const Vector3& velocity) override;
    
    void ApplyForce(void* body, const Vector3& force, const Vector3& point = Vector3{}) override;
    void ApplyImpulse(void* body, const Vector3& impulse, const Vector3& point = Vector3{}) override;
    void ApplyTorque(void* body, const Vector3& torque) override;
    
    void Step(float dt) override;
    
    bool Raycast(const Vector3& from, const Vector3& to, Vector3& hit_point, Vector3& hit_normal, ecs::Entity& hit_entity) override;

private:
    btVector3 ToBtVector3(const Vector3& v) const;
    Vector3 FromBtVector3(const btVector3& v) const;
    btQuaternion ToBtQuaternion(const Quaternion& q) const;
    Quaternion FromBtQuaternion(const btQuaternion& q) const;
    
    btCollisionShape* CreateCollisionShape(const ColliderDef& def);
    
    btDefaultCollisionConfiguration* collision_config_ = nullptr;
    btCollisionDispatcher* dispatcher_ = nullptr;
    btDbvtBroadphase* broadphase_ = nullptr;
    btSequentialImpulseConstraintSolver* solver_ = nullptr;
    btDiscreteDynamicsWorld* dynamics_world_ = nullptr;
    
    std::unordered_map<void*, ecs::Entity> body_to_entity_;
    std::unordered_map<ecs::Entity, void*> entity_to_body_;
};

} // namespace vrs

#endif // BULLET_PHYSICS_ENABLED
