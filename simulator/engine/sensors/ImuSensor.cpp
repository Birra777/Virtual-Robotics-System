#include "sensors/ImuSensor.h"
#include "components/Transform.h"
#include "components/RigidBody.h"
#include "components/ImuSensor.h"
#include "systems/SensorSystem.h"
// #include "sim.pb.h" // TODO: Add when protobuf is available
#include <iostream>
#include <random>
#include <cmath>
#include <sstream>
#include <chrono>

namespace vrs::sensors {

ImuSensor::ImuSensor() {
    std::cout << "ImuSensor initialized" << std::endl;
}

ImuSensor::~ImuSensor() = default;

void ImuSensor::Update(ecs::Registry& registry, float dt) {
    registry.Each<components::Transform, components::RigidBody, components::ImuSensor>(
        [this, dt](ecs::Entity entity, const components::Transform& transform, 
                   const components::RigidBody& rigidbody, components::ImuSensor& imu) {
            if (!imu.enabled) return;
            
            // Update sample timing
            imu.frame_time_accumulator += dt;
            const float sample_interval = 1.0f / imu.sample_rate;
            
            if (imu.frame_time_accumulator >= sample_interval) {
                imu.frame_time_accumulator -= sample_interval;
                
                // Generate IMU reading
                GenerateImuReading(entity, transform, rigidbody, imu, dt);
            }
        });
}

void ImuSensor::GenerateImuReading(ecs::Entity entity, const components::Transform& transform, 
                                  const components::RigidBody& rigidbody, components::ImuSensor& imu, float dt) {
    auto& reading = imu.last_reading;
    reading.timestamp_ns = GetCurrentSimTime();
    
    // Calculate accelerations from velocity changes
    CalculateAccelerations(rigidbody, imu, dt);
    
    // Add noise and bias
    ApplyNoiseAndBias(reading, imu);
    
    // Calculate orientation estimate (simplified)
    UpdateOrientationEstimate(reading, imu, dt);
    
    // Generate magnetometer reading if enabled
    if (imu.noise.magnetometer_enabled) {
        GenerateMagnetometerReading(reading, transform, imu);
    }
    
    // Handle calibration
    if (!imu.calibrated) {
        Vector3 raw_accel = reading.linear_acceleration;
        Vector3 raw_gyro = reading.angular_velocity;
        imu.UpdateCalibration(raw_accel, raw_gyro);
    }
    
    // Create and emit sensor frame
    sim::v1::SensorFrame frame;
    frame.set_sensor_id(imu.sensor_id);
    frame.set_sim_time_ns(reading.timestamp_ns);
    frame.set_mime(imu.mime_type);
    
    // Encode IMU data as JSON
    std::string json_data = EncodeImuDataToJson(reading);
    frame.set_payload(json_data);
    
    EmitSensorFrame(frame);
}

void ImuSensor::CalculateAccelerations(const components::RigidBody& rigidbody, components::ImuSensor& imu, float dt) {
    auto& reading = imu.last_reading;
    
    // Linear acceleration from velocity change
    Vector3 current_velocity = rigidbody.linear_velocity;
    Vector3 velocity_change = current_velocity - imu.previous_velocity;
    reading.linear_acceleration = velocity_change * (1.0f / dt);
    
    // Add gravity (IMU measures proper acceleration, which includes gravity)
    reading.linear_acceleration.y += 9.81f; // Assuming y-up coordinate system
    
    // Angular velocity (directly from rigid body)
    reading.angular_velocity = rigidbody.angular_velocity;
    
    // Store current velocity for next frame
    imu.previous_velocity = current_velocity;
}

void ImuSensor::ApplyNoiseAndBias(components::ImuReading& reading, components::ImuSensor& imu) {
    static std::random_device rd;
    static std::mt19937 gen(rd());
    
    // Accelerometer noise and bias
    std::normal_distribution<float> accel_noise(0.0f, imu.noise.accel_noise_stddev);
    reading.linear_acceleration.x += accel_noise(gen) + imu.noise.accel_bias.x;
    reading.linear_acceleration.y += accel_noise(gen) + imu.noise.accel_bias.y;
    reading.linear_acceleration.z += accel_noise(gen) + imu.noise.accel_bias.z;
    
    // Gyroscope noise and bias
    std::normal_distribution<float> gyro_noise(0.0f, imu.noise.gyro_noise_stddev);
    reading.angular_velocity.x += gyro_noise(gen) + imu.noise.gyro_bias.x;
    reading.angular_velocity.y += gyro_noise(gen) + imu.noise.gyro_bias.y;
    reading.angular_velocity.z += gyro_noise(gen) + imu.noise.gyro_bias.z;
    
    // Temperature effects (simplified)
    float temp_factor = 1.0f + (imu.noise.temperature - 25.0f) * imu.noise.temperature_coefficient;
    reading.linear_acceleration.x *= temp_factor;
    reading.linear_acceleration.y *= temp_factor;
    reading.linear_acceleration.z *= temp_factor;
}

void ImuSensor::UpdateOrientationEstimate(components::ImuReading& reading, components::ImuSensor& imu, float dt) {
    // Simplified complementary filter for orientation estimation
    // In production, this would be a more sophisticated algorithm like EKF or Madgwick filter
    
    // Integrate gyroscope for orientation change
    Vector3 gyro_rates = reading.angular_velocity;
    float magnitude = std::sqrt(gyro_rates.x * gyro_rates.x + gyro_rates.y * gyro_rates.y + gyro_rates.z * gyro_rates.z);
    
    if (magnitude > 0.001f) { // Avoid division by zero
        // Rotation axis
        Vector3 axis = gyro_rates * (1.0f / magnitude);
        float angle = magnitude * dt;
        
        // Convert to quaternion
        float half_angle = angle * 0.5f;
        Quaternion delta_q{
            std::cos(half_angle),
            axis.x * std::sin(half_angle),
            axis.y * std::sin(half_angle),
            axis.z * std::sin(half_angle)
        };
        
        // Apply rotation (simplified quaternion multiplication)
        reading.orientation = MultiplyQuaternions(reading.orientation, delta_q);
        
        // Normalize quaternion
        NormalizeQuaternion(reading.orientation);
    }
}

void ImuSensor::GenerateMagnetometerReading(components::ImuReading& reading, const components::Transform& transform, components::ImuSensor& imu) {
    // Simulate Earth's magnetic field
    // North magnetic field in NED (North-East-Down) coordinates
    Vector3 earth_mag_field{0.2f, 0.0f, 0.4f}; // Typical values in Tesla
    
    // TODO: Transform magnetic field to sensor frame based on orientation
    reading.magnetic_field = earth_mag_field;
    
    // Add noise
    static std::random_device rd;
    static std::mt19937 gen(rd());
    std::normal_distribution<float> mag_noise(0.0f, imu.noise.mag_noise_stddev);
    
    reading.magnetic_field.x += mag_noise(gen);
    reading.magnetic_field.y += mag_noise(gen);
    reading.magnetic_field.z += mag_noise(gen);
}

Quaternion ImuSensor::MultiplyQuaternions(const Quaternion& q1, const Quaternion& q2) {
    return Quaternion{
        q1.w * q2.w - q1.x * q2.x - q1.y * q2.y - q1.z * q2.z,
        q1.w * q2.x + q1.x * q2.w + q1.y * q2.z - q1.z * q2.y,
        q1.w * q2.y - q1.x * q2.z + q1.y * q2.w + q1.z * q2.x,
        q1.w * q2.z + q1.x * q2.y - q1.y * q2.x + q1.z * q2.w
    };
}

void ImuSensor::NormalizeQuaternion(Quaternion& q) {
    float magnitude = std::sqrt(q.w * q.w + q.x * q.x + q.y * q.y + q.z * q.z);
    if (magnitude > 0.0001f) {
        q.w /= magnitude;
        q.x /= magnitude;
        q.y /= magnitude;
        q.z /= magnitude;
    }
}

std::string ImuSensor::EncodeImuDataToJson(const components::ImuReading& reading) {
    std::ostringstream json;
    json << "{\n";
    json << "  \"timestamp_ns\": " << reading.timestamp_ns << ",\n";
    json << "  \"linear_acceleration\": {\n";
    json << "    \"x\": " << reading.linear_acceleration.x << ",\n";
    json << "    \"y\": " << reading.linear_acceleration.y << ",\n";
    json << "    \"z\": " << reading.linear_acceleration.z << "\n";
    json << "  },\n";
    json << "  \"angular_velocity\": {\n";
    json << "    \"x\": " << reading.angular_velocity.x << ",\n";
    json << "    \"y\": " << reading.angular_velocity.y << ",\n";
    json << "    \"z\": " << reading.angular_velocity.z << "\n";
    json << "  },\n";
    json << "  \"magnetic_field\": {\n";
    json << "    \"x\": " << reading.magnetic_field.x << ",\n";
    json << "    \"y\": " << reading.magnetic_field.y << ",\n";
    json << "    \"z\": " << reading.magnetic_field.z << "\n";
    json << "  },\n";
    json << "  \"orientation\": {\n";
    json << "    \"w\": " << reading.orientation.w << ",\n";
    json << "    \"x\": " << reading.orientation.x << ",\n";
    json << "    \"y\": " << reading.orientation.y << ",\n";
    json << "    \"z\": " << reading.orientation.z << "\n";
    json << "  }\n";
    json << "}";
    return json.str();
}

uint64_t ImuSensor::GetCurrentSimTime() const {
    return std::chrono::duration_cast<std::chrono::nanoseconds>(
        std::chrono::steady_clock::now().time_since_epoch()
    ).count();
}

void ImuSensor::EmitSensorFrame(const sim::v1::SensorFrame& frame) {
    static int reading_count = 0;
    reading_count++;
    
    if (reading_count % 100 == 0) { // Log every 100 readings
        std::cout << "ImuSensor: Generated reading " << reading_count 
                  << " for sensor " << frame.sensor_id() 
                  << " (" << frame.payload().size() << " bytes)" << std::endl;
    }
}

} // namespace vrs::sensors
