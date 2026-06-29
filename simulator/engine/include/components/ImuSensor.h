#pragma once

#include "ecs/Entity.h"
#include "physics/PhysicsInterface.h"
#include <string>
#include <array>

namespace vrs::components {

struct ImuReading {
    // Linear acceleration (m/s²) in sensor frame
    Vector3 linear_acceleration{0, 0, 0};
    
    // Angular velocity (rad/s) in sensor frame  
    Vector3 angular_velocity{0, 0, 0};
    
    // Magnetic field (Tesla) in sensor frame (if magnetometer available)
    Vector3 magnetic_field{0, 0, 0};
    
    // Orientation estimate (if available)
    Quaternion orientation{1, 0, 0, 0};
    
    // Timestamp
    uint64_t timestamp_ns = 0;
    
    ImuReading() = default;
};

struct ImuSensor {
    std::string sensor_id;
    
    // Sensor configuration
    float sample_rate = 100.0f;        // Hz
    float frame_time_accumulator = 0.0f;
    
    // Noise parameters (realistic IMU characteristics)
    struct NoiseParams {
        // Accelerometer noise
        float accel_noise_stddev = 0.01f;    // m/s² 
        float accel_bias_stddev = 0.1f;      // m/s²
        Vector3 accel_bias{0, 0, 0};         // Current bias
        
        // Gyroscope noise  
        float gyro_noise_stddev = 0.001f;    // rad/s
        float gyro_bias_stddev = 0.01f;      // rad/s
        Vector3 gyro_bias{0, 0, 0};          // Current bias
        
        // Magnetometer noise (if enabled)
        float mag_noise_stddev = 0.05f;      // Tesla
        bool magnetometer_enabled = true;
        
        // Temperature effects
        float temperature_coefficient = 0.001f;
        float temperature = 25.0f;           // Celsius
    } noise;
    
    // Sensor frame relative to parent
    Vector3 offset{0, 0, 0};
    Quaternion rotation_offset{1, 0, 0, 0};
    
    // Runtime data
    ImuReading last_reading;
    Vector3 previous_velocity{0, 0, 0};
    uint64_t last_update_time = 0;
    bool enabled = true;
    
    // Output format
    std::string mime_type = "application/json";
    
    // Calibration state
    bool calibrated = false;
    int calibration_samples = 0;
    static constexpr int CALIBRATION_REQUIRED_SAMPLES = 100;
    Vector3 calibration_accel_sum{0, 0, 0};
    Vector3 calibration_gyro_sum{0, 0, 0};
    
    ImuSensor() = default;
    ImuSensor(const std::string& id, float rate = 100.0f) 
        : sensor_id(id), sample_rate(rate) {}
    
    // Factory methods for common IMU types
    static ImuSensor MPU6050(const std::string& id) {
        auto sensor = ImuSensor(id, 100.0f);
        sensor.noise.accel_noise_stddev = 0.02f;
        sensor.noise.gyro_noise_stddev = 0.002f;
        sensor.noise.magnetometer_enabled = false;
        return sensor;
    }
    
    static ImuSensor MPU9250(const std::string& id) {
        auto sensor = ImuSensor(id, 200.0f);
        sensor.noise.accel_noise_stddev = 0.015f;
        sensor.noise.gyro_noise_stddev = 0.001f;
        sensor.noise.magnetometer_enabled = true;
        return sensor;
    }
    
    static ImuSensor BNO055(const std::string& id) {
        auto sensor = ImuSensor(id, 100.0f);
        sensor.noise.accel_noise_stddev = 0.01f;
        sensor.noise.gyro_noise_stddev = 0.0005f;
        sensor.noise.magnetometer_enabled = true;
        return sensor;
    }
    
    // Calibration methods
    void StartCalibration() {
        calibrated = false;
        calibration_samples = 0;
        calibration_accel_sum = Vector3{0, 0, 0};
        calibration_gyro_sum = Vector3{0, 0, 0};
    }
    
    bool UpdateCalibration(const Vector3& accel, const Vector3& gyro) {
        if (calibrated) return true;
        
        calibration_accel_sum = calibration_accel_sum + accel;
        calibration_gyro_sum = calibration_gyro_sum + gyro;
        calibration_samples++;
        
        if (calibration_samples >= CALIBRATION_REQUIRED_SAMPLES) {
            // Calculate bias (assuming sensor is stationary during calibration)
            noise.accel_bias = Vector3{
                calibration_accel_sum.x / calibration_samples,
                calibration_accel_sum.y / calibration_samples - 9.81f, // Remove gravity
                calibration_accel_sum.z / calibration_samples
            };
            
            noise.gyro_bias = Vector3{
                calibration_gyro_sum.x / calibration_samples,
                calibration_gyro_sum.y / calibration_samples,
                calibration_gyro_sum.z / calibration_samples
            };
            
            calibrated = true;
            return true;
        }
        
        return false;
    }
};

} // namespace vrs::components
