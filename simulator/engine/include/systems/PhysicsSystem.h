#pragma once

#include "ecs/System.h"
#include "physics/PhysicsInterface.h"
#include <memory>

namespace vrs {

class PhysicsSystem : public ecs::System<PhysicsSystem> {
public:
    explicit PhysicsSystem(IPhysics& physics);
    ~PhysicsSystem() = default;

    void Update(ecs::Registry& registry, float dt) override;
    int GetPriority() const override { return 100; } // Physics runs early

private:
    void CreatePhysicsBodies(ecs::Registry& registry);
    void UpdateTransforms(ecs::Registry& registry);
    void SyncPhysicsToECS(ecs::Registry& registry);

    IPhysics& physics_;
    bool initialized_ = false;
};

} // namespace vrs
