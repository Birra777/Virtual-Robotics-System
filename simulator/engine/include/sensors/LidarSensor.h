#pragma once

#include "ecs/System.h"

namespace vrs::sensors {

class LidarSensor : public ecs::System<LidarSensor> {
public:
    LidarSensor();
    ~LidarSensor();

    void Update(ecs::Registry& registry, float dt) override;
    int GetPriority() const override { return 151; }

private:
    bool initialized_ = false;
};

} // namespace vrs::sensors
