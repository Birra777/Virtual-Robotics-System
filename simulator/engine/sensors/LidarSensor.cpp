#include "sensors/LidarSensor.h"
#include "components/Transform.h"
#include "components/LidarSensor.h"
#include "systems/SensorSystem.h"
// #include "sim.pb.h" // TODO: Add when protobuf is available
#include <iostream>
#include <random>
#include <cmath>
#include <sstream>
#include <chrono>
#define _USE_MATH_DEFINES
#include <math.h>

namespace vrs::sensors {

LidarSensor::LidarSensor() {
    std::cout << "LidarSensor initialized" << std::endl;
}

LidarSensor::~LidarSensor() = default;

void LidarSensor::Update(ecs::Registry& registry, float dt) {
    registry.Each<components::Transform, components::LidarSensor>(
        [this, dt](ecs::Entity entity, const components::Transform& transform, components::LidarSensor& lidar) {
            if (!lidar.enabled) return;
            
            // Update rotation and timing
            lidar.frame_time_accumulator += dt;
            lidar.current_rotation_angle += lidar.rotation_frequency * 360.0f * dt;
            
            if (lidar.current_rotation_angle >= 360.0f) {
                lidar.current_rotation_angle -= 360.0f;
                
                // Generate complete scan
                GenerateLidarScan(entity, transform, lidar);
                lidar.frame_time_accumulator = 0.0f;
            }
        });
}

void LidarSensor::GenerateLidarScan(ecs::Entity entity, const components::Transform& transform, components::LidarSensor& lidar) {
    // Calculate LiDAR world position
    auto lidar_pos = transform.position + lidar.offset;
    auto lidar_rot = transform.rotation; // TODO: Apply rotation_offset
    
    // Generate point cloud
    GeneratePointCloud(lidar_pos, lidar_rot, lidar);
    
    // Create sensor frame message
    sim::v1::SensorFrame frame;
    frame.set_sensor_id(lidar.sensor_id);
    frame.set_sim_time_ns(GetCurrentSimTime());
    frame.set_mime(lidar.mime_type);
    
    // Encode point cloud data
    std::string pcd_data = EncodePointCloudToPCD(lidar.last_scan);
    frame.set_payload(pcd_data);
    
    // Emit frame
    EmitSensorFrame(frame);
    
    lidar.last_scan_time = GetCurrentSimTime();
}

void LidarSensor::GeneratePointCloud(const Vector3& position, const Quaternion& rotation, components::LidarSensor& lidar) {
    lidar.last_scan.clear();
    lidar.last_scan.reserve(lidar.horizontal_resolution * lidar.vertical_resolution);
    
    static std::random_device rd;
    static std::mt19937 gen(rd());
    static std::normal_distribution<float> range_noise(0.0f, lidar.range_noise_stddev);
    static std::normal_distribution<float> angle_noise(0.0f, lidar.angular_noise_stddev);
    
    // Calculate vertical angles
    std::vector<float> vertical_angles;
    for (int v = 0; v < lidar.vertical_resolution; ++v) {
        float angle = lidar.vertical_angle_min + 
                     (lidar.vertical_angle_max - lidar.vertical_angle_min) * v / (lidar.vertical_resolution - 1);
        vertical_angles.push_back(angle * M_PI / 180.0f); // Convert to radians
    }
    
    // Generate rays for each horizontal and vertical angle
    for (int h = 0; h < lidar.horizontal_resolution; ++h) {
        float horizontal_angle = (h * lidar.horizontal_fov / lidar.horizontal_resolution) * M_PI / 180.0f;
        
        for (int v = 0; v < lidar.vertical_resolution; ++v) {
            float vertical_angle = vertical_angles[v];
            
            // Add noise to angles
            float h_angle_noisy = horizontal_angle + angle_noise(gen) * M_PI / 180.0f;
            float v_angle_noisy = vertical_angle + angle_noise(gen) * M_PI / 180.0f;
            
            // Calculate ray direction
            Vector3 ray_dir{
                std::cos(v_angle_noisy) * std::cos(h_angle_noisy),
                std::sin(v_angle_noisy),
                std::cos(v_angle_noisy) * std::sin(h_angle_noisy)
            };
            
            // Simulate ray casting (in production, use physics engine)
            float range = SimulateRaycast(position, ray_dir, lidar.max_range);
            
            if (range >= lidar.min_range && range <= lidar.max_range) {
                // Add noise to range
                range += range_noise(gen);
                range = std::clamp(range, lidar.min_range, lidar.max_range);
                
                // Calculate 3D point
                Vector3 point{
                    position.x + ray_dir.x * range,
                    position.y + ray_dir.y * range,
                    position.z + ray_dir.z * range
                };
                
                // Calculate intensity (simplified)
                float intensity = 1.0f - (range / lidar.max_range);
                intensity = std::clamp(intensity, 0.0f, 1.0f);
                
                lidar.last_scan.emplace_back(point.x, point.y, point.z, intensity, v);
            }
        }
    }
}

float LidarSensor::SimulateRaycast(const Vector3& origin, const Vector3& direction, float max_range) {
    // Simplified raycast simulation
    // In production, this would use the physics engine's raycast functionality
    
    static std::random_device rd;
    static std::mt19937 gen(rd());
    static std::uniform_real_distribution<float> range_dist(5.0f, max_range);
    static std::uniform_real_distribution<float> hit_prob(0.0f, 1.0f);
    
    // Simulate ground plane hit
    if (direction.y < -0.1f) {
        float ground_y = -1.0f; // Ground plane at y = -1
        float t = (ground_y - origin.y) / direction.y;
        if (t > 0 && t < max_range) {
            return t;
        }
    }
    
    // Random obstacles (simplified environment)
    if (hit_prob(gen) < 0.7f) { // 70% chance of hitting something
        return range_dist(gen);
    }
    
    return max_range; // No hit
}

std::string LidarSensor::EncodePointCloudToPCD(const std::vector<components::LidarPoint>& points) {
    std::ostringstream pcd;
    
    // PCD header
    pcd << "# .PCD v0.7 - Point Cloud library\n";
    pcd << "VERSION 0.7\n";
    pcd << "FIELDS x y z intensity ring\n";
    pcd << "SIZE 4 4 4 4 4\n";
    pcd << "TYPE F F F F U\n";
    pcd << "COUNT 1 1 1 1 1\n";
    pcd << "WIDTH " << points.size() << "\n";
    pcd << "HEIGHT 1\n";
    pcd << "VIEWPOINT 0 0 0 1 0 0 0\n";
    pcd << "POINTS " << points.size() << "\n";
    pcd << "DATA ascii\n";
    
    // Point data
    for (const auto& point : points) {
        pcd << point.x << " " << point.y << " " << point.z << " " 
            << point.intensity << " " << point.ring << "\n";
    }
    
    return pcd.str();
}

uint64_t LidarSensor::GetCurrentSimTime() const {
    return std::chrono::duration_cast<std::chrono::nanoseconds>(
        std::chrono::steady_clock::now().time_since_epoch()
    ).count();
}

void LidarSensor::EmitSensorFrame(const sim::v1::SensorFrame& frame) {
    static int scan_count = 0;
    scan_count++;
    
    if (scan_count % 10 == 0) { // Log every 10 scans
        std::cout << "LidarSensor: Generated scan " << scan_count 
                  << " for sensor " << frame.sensor_id() 
                  << " (" << frame.payload().size() << " bytes)" << std::endl;
    }
}

} // namespace vrs::sensors
