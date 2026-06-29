#pragma once

#include "ecs/System.h"

namespace vrs::sensors {

class CameraSensor : public ecs::System<CameraSensor> {
public:
    CameraSensor();
    ~CameraSensor();

    void Update(ecs::Registry& registry, float dt) override;
    int GetPriority() const override { return 150; }

private:
    bool initialized_ = false;
};

} // namespace vrs::sensors
