#pragma once

#include "ecs/Entity.h"
#include "physics/PhysicsInterface.h"
#include <string>
#include <vector>

namespace vrs::components {

struct LidarPoint {
    float x, y, z;
    float intensity;
    uint32_t ring;
    
    LidarPoint() : x(0), y(0), z(0), intensity(0), ring(0) {}
    LidarPoint(float x, float y, float z, float intensity = 1.0f, uint32_t ring = 0)
        : x(x), y(y), z(z), intensity(intensity), ring(ring) {}
};

struct LidarSensor {
    std::string sensor_id;
    
    // Scanning parameters
    float horizontal_fov = 360.0f;    // Degrees
    float vertical_fov = 30.0f;       // Degrees (e.g., -15 to +15)
    float vertical_angle_min = -15.0f;
    float vertical_angle_max = 15.0f;
    
    // Resolution
    int horizontal_resolution = 360;   // Points per rotation
    int vertical_resolution = 16;      // Number of rings/layers
    
    // Range
    float min_range = 0.1f;           // Minimum detection distance
    float max_range = 100.0f;         // Maximum detection distance
    
    // Timing
    float rotation_frequency = 10.0f; // Hz (rotations per second)
    float frame_time_accumulator = 0.0f;
    
    // Noise parameters
    float range_noise_stddev = 0.02f; // Standard deviation in meters
    float angular_noise_stddev = 0.01f; // Standard deviation in degrees
    
    // Position relative to parent
    Vector3 offset{0, 0, 0};
    Quaternion rotation_offset{1, 0, 0, 0};
    
    // Runtime data
    std::vector<LidarPoint> last_scan;
    uint64_t last_scan_time = 0;
    float current_rotation_angle = 0.0f;
    bool enabled = true;
    
    // Output format
    std::string mime_type = "application/pcd"; // Point Cloud Data format
    
    LidarSensor() = default;
    LidarSensor(const std::string& id, int h_res, int v_res, float max_range = 100.0f)
        : sensor_id(id), horizontal_resolution(h_res), vertical_resolution(v_res), max_range(max_range) {}
    
    // Factory methods for common LiDAR configurations
    static LidarSensor Velodyne16(const std::string& id) {
        auto sensor = LidarSensor(id, 360, 16, 100.0f);
        sensor.vertical_fov = 30.0f;
        sensor.rotation_frequency = 10.0f;
        return sensor;
    }
    
    static LidarSensor Velodyne32(const std::string& id) {
        auto sensor = LidarSensor(id, 360, 32, 200.0f);
        sensor.vertical_fov = 40.0f;
        sensor.rotation_frequency = 10.0f;
        return sensor;
    }
    
    static LidarSensor Sick2D(const std::string& id) {
        auto sensor = LidarSensor(id, 360, 1, 30.0f);
        sensor.vertical_fov = 0.0f;
        sensor.rotation_frequency = 25.0f;
        return sensor;
    }
};

} // namespace vrs::components
