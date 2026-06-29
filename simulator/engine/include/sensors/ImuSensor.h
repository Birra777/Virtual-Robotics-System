#pragma once

#include "ecs/System.h"

namespace vrs::sensors {

class ImuSensor : public ecs::System<ImuSensor> {
public:
    ImuSensor();
    ~ImuSensor();

    void Update(ecs::Registry& registry, float dt) override;
    int GetPriority() const override { return 152; }

private:
    bool initialized_ = false;
};

} // namespace vrs::sensors
