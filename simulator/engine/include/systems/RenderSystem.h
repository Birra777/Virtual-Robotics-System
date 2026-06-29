#pragma once

#include "ecs/System.h"

namespace vrs {

class RenderSystem : public ecs::System<RenderSystem> {
public:
    RenderSystem();
    ~RenderSystem();

    void Update(ecs::Registry& registry, float dt) override;
    int GetPriority() const override { return 200; } // Render runs after physics

private:
    bool initialized_ = false;
};

} // namespace vrs
