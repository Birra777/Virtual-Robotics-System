#pragma once

#include "ecs/Component.h"
#include "Vector3.h"
#include <string>
#include <vector>
#include <map>

namespace vrs {
namespace components {

// Robot motor/actuator component
struct Motor : public ecs::Component {
    std::string name;
    float target_velocity = 0.0f;
    float target_position = 0.0f;
    float max_torque = 10.0f;
    float max_velocity = 10.0f;
    
    // Current state
    float current_velocity = 0.0f;
    float current_position = 0.0f;
    float current_torque = 0.0f;
    
    // Control mode
    enum ControlMode {
        VELOCITY_CONTROL,
        POSITION_CONTROL,
        TORQUE_CONTROL
    } control_mode = VELOCITY_CONTROL;
    
    // PID parameters for position/velocity control
    float kp = 1.0f;
    float ki = 0.0f;
    float kd = 0.1f;
    
    // Internal state for PID controller
    float integral_error = 0.0f;
    float previous_error = 0.0f;
};

// Robot joint component (connects two bodies)
struct Joint : public ecs::Component {
    std::string name;
    ecs::Entity parent_entity = 0;
    ecs::Entity child_entity = 0;
    
    enum JointType {
        REVOLUTE,    // Hinge joint (1 DOF rotation)
        PRISMATIC,   // Sliding joint (1 DOF translation)
        SPHERICAL,   // Ball joint (3 DOF rotation)
        FIXED,       // No movement
        PLANAR       // 2D movement
    } type = REVOLUTE;
    
    // Joint limits
    bool has_limits = true;
    float lower_limit = -3.14159f;
    float upper_limit = 3.14159f;
    
    // Joint properties
    Vector3 axis = Vector3(0, 1, 0);  // Rotation/translation axis
    Vector3 anchor_point = Vector3(0, 0, 0); // Connection point
    
    // Physics handle for the joint constraint
    void* physics_joint_handle = nullptr;
    
    // Motor attached to this joint
    bool has_motor = false;
    Motor motor;
};

// Robot configuration component
struct Robot : public ecs::Component {
    std::string name;
    std::string type; // "differential_drive", "robot_arm", "quadrotor", etc.
    
    // Robot specifications
    float max_linear_velocity = 2.0f;   // m/s
    float max_angular_velocity = 3.14f; // rad/s
    float wheelbase = 0.5f;             // Distance between wheels (for diff drive)
    float wheel_radius = 0.1f;          // Wheel radius (for wheeled robots)
    
    // Robot components/parts
    std::vector<std::string> component_names;
    std::map<std::string, ecs::Entity> component_entities;
    
    // Control interface
    std::vector<std::string> motor_names;
    std::vector<std::string> sensor_names;
    
    // Robot state
    bool is_enabled = true;
    bool emergency_stop = false;
    
    // Robot-specific properties
    std::map<std::string, float> properties;
    
    // Factory methods for common robot types
    static Robot DifferentialDrive(const std::string& name) {
        Robot robot;
        robot.name = name;
        robot.type = "differential_drive";
        robot.motor_names = {"left_wheel", "right_wheel"};
        robot.sensor_names = {"imu", "encoders"};
        return robot;
    }
    
    static Robot RobotArm(const std::string& name, int num_joints) {
        Robot robot;
        robot.name = name;
        robot.type = "robot_arm";
        
        for (int i = 0; i < num_joints; i++) {
            robot.motor_names.push_back("joint_" + std::to_string(i));
        }
        robot.sensor_names = {"joint_encoders", "force_torque"};
        return robot;
    }
    
    static Robot Quadrotor(const std::string& name) {
        Robot robot;
        robot.name = name;
        robot.type = "quadrotor";
        robot.motor_names = {"motor_0", "motor_1", "motor_2", "motor_3"};
        robot.sensor_names = {"imu", "gps", "barometer", "camera"};
        return robot;
    }
};

// Robot controller component (high-level control logic)
struct RobotController : public ecs::Component {
    std::string controller_type; // "pid", "mpc", "reinforcement_learning", etc.
    
    // Control inputs (from user or autonomous system)
    Vector3 target_linear_velocity = Vector3(0, 0, 0);
    Vector3 target_angular_velocity = Vector3(0, 0, 0);
    Vector3 target_position = Vector3(0, 0, 0);
    
    // Control gains
    float linear_velocity_gain = 1.0f;
    float angular_velocity_gain = 1.0f;
    float position_gain = 1.0f;
    
    // Control mode
    enum ControlMode {
        VELOCITY_CONTROL,
        POSITION_CONTROL,
        TRAJECTORY_FOLLOWING,
        MANUAL_CONTROL
    } mode = VELOCITY_CONTROL;
    
    // Trajectory following
    std::vector<Vector3> trajectory_points;
    size_t current_trajectory_index = 0;
    float trajectory_tolerance = 0.1f;
    
    // Internal state
    bool control_enabled = true;
    float last_update_time = 0.0f;
};

} // namespace components
} // namespace vrs