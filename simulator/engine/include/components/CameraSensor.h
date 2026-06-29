#pragma once

#include "ecs/Entity.h"
#include "physics/PhysicsInterface.h"
#include <string>
#include <vector>

namespace vrs::components {

struct CameraSensor {
    std::string sensor_id;
    
    // Camera parameters
    float fov = 60.0f;          // Field of view in degrees
    float aspect_ratio = 16.0f / 9.0f;
    float near_plane = 0.1f;
    float far_plane = 100.0f;
    
    // Resolution
    int width = 640;
    int height = 480;
    
    // Frame rate
    float fps = 30.0f;
    float frame_time_accumulator = 0.0f;
    
    // Output format
    std::string mime_type = "image/jpeg";
    int quality = 85;           // JPEG quality 0-100
    
    // Camera properties
    Vector3 offset{0, 0, 0};    // Offset from parent transform
    Quaternion rotation_offset{1, 0, 0, 0}; // Rotation offset
    
    // Runtime data
    std::vector<uint8_t> last_frame;
    uint64_t last_capture_time = 0;
    bool enabled = true;
    
    CameraSensor() = default;
    CameraSensor(const std::string& id, int w, int h, float frame_rate = 30.0f) 
        : sensor_id(id), width(w), height(h), fps(frame_rate) {}
    
    // Factory methods
    static CameraSensor HD(const std::string& id) {
        return CameraSensor(id, 1280, 720, 30.0f);
    }
    
    static CameraSensor VGA(const std::string& id) {
        return CameraSensor(id, 640, 480, 30.0f);
    }
    
    static CameraSensor QVGA(const std::string& id) {
        return CameraSensor(id, 320, 240, 60.0f);
    }
};

} // namespace vrs::components
