#pragma once

#include "ecs/System.h"
#include <vector>

namespace vrs {

class SensorSink;

class SensorSystem : public ecs::System<SensorSystem> {
public:
    SensorSystem();
    ~SensorSystem() = default;

    void Update(ecs::Registry& registry, float dt) override;
    int GetPriority() const override { return 150; } // Sensors run between physics and render

    void RegisterSensorSink(SensorSink* sink);

private:
    void UpdateCameraSensors(ecs::Registry& registry, float dt);
    void UpdateLidarSensors(ecs::Registry& registry, float dt);
    void UpdateImuSensors(ecs::Registry& registry, float dt);

    std::vector<SensorSink*> sinks_;
};

// Interface for receiving sensor data
class SensorSink {
public:
    virtual ~SensorSink() = default;
    // virtual void OnSensorFrame(const sim::v1::SensorFrame& frame) = 0; // TODO: Add when protobuf is available
};

} // namespace vrs
