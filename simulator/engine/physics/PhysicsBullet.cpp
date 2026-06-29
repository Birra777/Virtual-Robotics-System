#include "physics/PhysicsBullet.h"

#ifdef BULLET_PHYSICS_ENABLED

#include <btBulletDynamicsCommon.h>
#include <iostream>

namespace vrs {

// Internal Bullet Physics world implementation
struct BulletWorld {
    std::unique_ptr<btDefaultCollisionConfiguration> collision_config;
    std::unique_ptr<btCollisionDispatcher> dispatcher;
    std::unique_ptr<btDbvtBroadphase> broadphase;
    std::unique_ptr<btSequentialImpulseConstraintSolver> solver;
    std::unique_ptr<btDiscreteDynamicsWorld> dynamics_world;
    
    std::vector<std::unique_ptr<btCollisionShape>> collision_shapes;
    std::vector<std::unique_ptr<btRigidBody>> rigid_bodies;
    std::vector<std::unique_ptr<btMotionState>> motion_states;
};

PhysicsBullet::PhysicsBullet() = default;

PhysicsBullet::~PhysicsBullet() {
    Shutdown();
}

bool PhysicsBullet::Initialize() {
    world_ = std::make_unique<BulletWorld>();
    
    // Initialize Bullet Physics components
    world_->collision_config = std::make_unique<btDefaultCollisionConfiguration>();
    world_->dispatcher = std::make_unique<btCollisionDispatcher>(world_->collision_config.get());
    world_->broadphase = std::make_unique<btDbvtBroadphase>();
    world_->solver = std::make_unique<btSequentialImpulseConstraintSolver>();
    
    world_->dynamics_world = std::make_unique<btDiscreteDynamicsWorld>(
        world_->dispatcher.get(),
        world_->broadphase.get(), 
        world_->solver.get(),
        world_->collision_config.get()
    );
        
        // Set default gravity
    world_->dynamics_world->setGravity(btVector3(0, -9.81f, 0));
        
    std::cout << "Bullet Physics initialized successfully" << std::endl;
        return true;
}

void PhysicsBullet::Shutdown() {
    if (world_) {
        // Clean up all rigid bodies
        for (int i = world_->dynamics_world->getNumCollisionObjects() - 1; i >= 0; i--) {
            btCollisionObject* obj = world_->dynamics_world->getCollisionObjectArray()[i];
        btRigidBody* body = btRigidBody::upcast(obj);
        if (body && body->getMotionState()) {
            delete body->getMotionState();
        }
            world_->dynamics_world->removeCollisionObject(obj);
        }
        
        world_.reset();
        std::cout << "Bullet Physics shutdown complete" << std::endl;
    }
}

void PhysicsBullet::Step(float dt) {
    if (world_ && world_->dynamics_world) {
        // Use fixed timestep for deterministic simulation
        world_->dynamics_world->stepSimulation(dt, 10, 1.0f/60.0f);
    }
}

void* PhysicsBullet::CreateRigidBody(const Vector3& position, const Quaternion& rotation, 
                                    float mass, const components::Collider& collider) {
    if (!world_) return nullptr;
    
    // Create collision shape
    btCollisionShape* shape = CreateCollisionShape(collider);
    if (!shape) return nullptr;
    
    world_->collision_shapes.emplace_back(shape);
    
    // Calculate inertia
    btVector3 local_inertia(0, 0, 0);
    if (mass > 0.0f) {
        shape->calculateLocalInertia(mass, local_inertia);
    }
    
    // Create transform
    btTransform initial_transform;
    initial_transform.setIdentity();
    initial_transform.setOrigin(btVector3(position.x, position.y, position.z));
    initial_transform.setRotation(btQuaternion(rotation.x, rotation.y, rotation.z, rotation.w));
    
    // Create motion state
    auto motion_state = std::make_unique<btDefaultMotionState>(initial_transform);
    btDefaultMotionState* motion_state_ptr = motion_state.get();
    world_->motion_states.push_back(std::move(motion_state));
    
    // Create rigid body
    btRigidBody::btRigidBodyConstructionInfo rb_info(mass, motion_state_ptr, shape, local_inertia);
    auto rigid_body = std::make_unique<btRigidBody>(rb_info);
    
    // Set properties
    rigid_body->setFriction(0.8f);
    rigid_body->setRestitution(0.1f);
    rigid_body->setDamping(0.1f, 0.1f);
    
    btRigidBody* body_ptr = rigid_body.get();
    world_->rigid_bodies.push_back(std::move(rigid_body));
    
    // Add to world
    world_->dynamics_world->addRigidBody(body_ptr);
    
    return body_ptr;
}

void PhysicsBullet::DestroyRigidBody(void* handle) {
    if (!world_ || !handle) return;
    
    btRigidBody* body = static_cast<btRigidBody*>(handle);
    world_->dynamics_world->removeRigidBody(body);
    
    if (body->getMotionState()) {
        delete body->getMotionState();
    }
}

void PhysicsBullet::GetBodyTransform(void* handle, Vector3& position, Quaternion& rotation) {
    if (!handle) return;
    
    btRigidBody* body = static_cast<btRigidBody*>(handle);
    btTransform transform;
    body->getMotionState()->getWorldTransform(transform);
    
    btVector3 origin = transform.getOrigin();
    btQuaternion rot = transform.getRotation();
    
    position = Vector3(origin.x(), origin.y(), origin.z());
    rotation = Quaternion(rot.w(), rot.x(), rot.y(), rot.z());
}

btCollisionShape* PhysicsBullet::CreateCollisionShape(const components::Collider& collider) {
    switch (collider.type) {
        case components::ColliderType::Box:
            return new btBoxShape(btVector3(collider.size.x * 0.5f, collider.size.y * 0.5f, collider.size.z * 0.5f));
        case components::ColliderType::Sphere:
            return new btSphereShape(collider.radius);
        case components::ColliderType::Cylinder:
            return new btCylinderShape(btVector3(collider.radius, collider.height * 0.5f, collider.radius));
        default:
            return new btBoxShape(btVector3(1, 1, 1));
    }
}

} // namespace vrs

#else

// Stub implementation when Bullet not available
namespace vrs {

PhysicsBullet::PhysicsBullet() = default;
PhysicsBullet::~PhysicsBullet() = default;
bool PhysicsBullet::Initialize() { return false; }
void PhysicsBullet::Shutdown() {}
void PhysicsBullet::Step(float dt) {}
void* PhysicsBullet::CreateRigidBody(const Vector3&, const Quaternion&, float, const components::Collider&) { return nullptr; }
void PhysicsBullet::DestroyRigidBody(void*) {}
void PhysicsBullet::GetBodyTransform(void*, Vector3&, Quaternion&) {}

} // namespace vrs

#endif