#include "sensors/CameraSensor.h"
#include "components/Transform.h"
#include "components/CameraSensor.h"
#include "systems/SensorSystem.h"
// #include "sim.pb.h" // TODO: Add when protobuf is available
#include <iostream>
#include <random>
#include <cmath>
#include <chrono>

namespace vrs::sensors {

CameraSensor::CameraSensor() {
    std::cout << "CameraSensor initialized" << std::endl;
}

CameraSensor::~CameraSensor() = default;

void CameraSensor::Update(ecs::Registry& registry, float dt) {
    registry.Each<components::Transform, components::CameraSensor>(
        [this, dt](ecs::Entity entity, const components::Transform& transform, components::CameraSensor& camera) {
            if (!camera.enabled) return;
            
            // Update frame timing
            camera.frame_time_accumulator += dt;
            const float frame_interval = 1.0f / camera.fps;
            
            if (camera.frame_time_accumulator >= frame_interval) {
                camera.frame_time_accumulator -= frame_interval;
                
                // Generate camera frame
                GenerateCameraFrame(entity, transform, camera);
            }
        });
}

void CameraSensor::GenerateCameraFrame(ecs::Entity entity, const components::Transform& transform, components::CameraSensor& camera) {
    // Calculate camera world position and orientation
    auto camera_pos = transform.position + camera.offset;
    auto camera_rot = transform.rotation; // TODO: Apply rotation_offset
    
    // Generate synthetic image data (in production, this would be actual rendering)
    GenerateSyntheticImage(camera);
    
    // Create sensor frame message
    sim::v1::SensorFrame frame;
    frame.set_sensor_id(camera.sensor_id);
    frame.set_sim_time_ns(GetCurrentSimTime());
    frame.set_mime(camera.mime_type);
    
    // Copy image data to protobuf
    frame.set_payload(camera.last_frame.data(), camera.last_frame.size());
    
    // Emit frame to sensor sinks
    EmitSensorFrame(frame);
    
    camera.last_capture_time = GetCurrentSimTime();
}

void CameraSensor::GenerateSyntheticImage(components::CameraSensor& camera) {
    // Generate a synthetic image for demonstration
    // In production, this would be replaced with actual 3D rendering
    
    const int total_pixels = camera.width * camera.height * 3; // RGB
    camera.last_frame.resize(total_pixels);
    
    static std::random_device rd;
    static std::mt19937 gen(rd());
    static std::uniform_int_distribution<> noise_dist(0, 255);
    
    // Generate a simple gradient with some noise
    for (int y = 0; y < camera.height; ++y) {
        for (int x = 0; x < camera.width; ++x) {
            int idx = (y * camera.width + x) * 3;
            
            // Create a simple pattern
            uint8_t r = static_cast<uint8_t>((x * 255) / camera.width);
            uint8_t g = static_cast<uint8_t>((y * 255) / camera.height);
            uint8_t b = static_cast<uint8_t>((x + y) % 255);
            
            // Add noise
            r = std::clamp(r + noise_dist(gen) % 20 - 10, 0, 255);
            g = std::clamp(g + noise_dist(gen) % 20 - 10, 0, 255);
            b = std::clamp(b + noise_dist(gen) % 20 - 10, 0, 255);
            
            camera.last_frame[idx] = r;
            camera.last_frame[idx + 1] = g;
            camera.last_frame[idx + 2] = b;
        }
    }
}

uint64_t CameraSensor::GetCurrentSimTime() const {
    // TODO: Get from engine clock
    return std::chrono::duration_cast<std::chrono::nanoseconds>(
        std::chrono::steady_clock::now().time_since_epoch()
    ).count();
}

void CameraSensor::EmitSensorFrame(const sim::v1::SensorFrame& frame) {
    // TODO: Send to registered sensor sinks
    static int frame_count = 0;
    frame_count++;
    
    if (frame_count % 30 == 0) { // Log every 30 frames
        std::cout << "CameraSensor: Generated frame " << frame_count 
                  << " for sensor " << frame.sensor_id() 
                  << " (" << frame.payload().size() << " bytes)" << std::endl;
    }
}

} // namespace vrs::sensors
