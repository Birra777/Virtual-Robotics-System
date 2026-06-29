#include "EngineService.h"
#include "components/Transform.h"
#include "components/RigidBody.h"
#include "components/Collider.h"
#include "components/Robot.h"
#include <iostream>
#include <thread>

namespace vrs {

EngineService::EngineService(std::shared_ptr<Engine> engine) : engine_(engine) {
    // Register this service as a sensor sink
    engine_->RegisterSensorStream(this);
}

grpc::Status EngineService::Step(grpc::ServerContext* context, 
                                const sim::v1::StepCommand* request, 
                                sim::v1::Empty* response) {
    try {
        if (request->session_id() != session_id_) {
            return grpc::Status(grpc::StatusCode::INVALID_ARGUMENT, "Invalid session ID");
        }
        
        auto step_duration = std::chrono::milliseconds(request->step_ms());
        if (step_duration.count() == 0) {
            // Default to 16.67ms (60 FPS)
            step_duration = std::chrono::milliseconds(16);
        }
        
        engine_->Step(step_duration);
        
        return grpc::Status::OK;
    } catch (const std::exception& e) {
        return grpc::Status(grpc::StatusCode::INTERNAL, e.what());
    }
}

grpc::Status EngineService::Control(grpc::ServerContext* context, 
                                   const sim::v1::ControlCommand* request, 
                                   sim::v1::Empty* response) {
    try {
        if (request->session_id() != session_id_) {
            return grpc::Status(grpc::StatusCode::INVALID_ARGUMENT, "Invalid session ID");
        }
        
        engine_->Apply(*request);
        
        return grpc::Status::OK;
    } catch (const std::exception& e) {
        return grpc::Status(grpc::StatusCode::INTERNAL, e.what());
    }
}

grpc::Status EngineService::StreamSensors(grpc::ServerContext* context, 
                                         const sim::v1::SessionId* request, 
                                         grpc::ServerWriter<sim::v1::SensorFrame>* writer) {
    if (request->session_id() != session_id_) {
        return grpc::Status(grpc::StatusCode::INVALID_ARGUMENT, "Invalid session ID");
    }
    
    // Register this writer for sensor data
    {
        std::lock_guard<std::mutex> lock(sensor_writers_mutex_);
        sensor_writers_.push_back(writer);
    }
    
    std::cout << "Started sensor streaming for session: " << request->session_id() << std::endl;
    
    // Keep the stream alive until client disconnects
    while (!context->IsCancelled()) {
        std::this_thread::sleep_for(std::chrono::milliseconds(50));
    }
    
    // Remove writer when stream ends
    {
        std::lock_guard<std::mutex> lock(sensor_writers_mutex_);
        auto it = std::find(sensor_writers_.begin(), sensor_writers_.end(), writer);
        if (it != sensor_writers_.end()) {
            sensor_writers_.erase(it);
        }
    }
    
    std::cout << "Ended sensor streaming for session: " << request->session_id() << std::endl;
    return grpc::Status::OK;
}

grpc::Status EngineService::StreamState(grpc::ServerContext* context, 
                                       const sim::v1::SessionId* request, 
                                       grpc::ServerWriter<sim::v1::SimulationState>* writer) {
    if (request->session_id() != session_id_) {
        return grpc::Status(grpc::StatusCode::INVALID_ARGUMENT, "Invalid session ID");
    }
    
    // Register this writer for state updates
    {
        std::lock_guard<std::mutex> lock(state_writers_mutex_);
        state_writers_.push_back(writer);
    }
    
    std::cout << "Started state streaming for session: " << request->session_id() << std::endl;
    
    // Send state updates periodically
    auto last_update = std::chrono::steady_clock::now();
    const auto update_interval = std::chrono::milliseconds(33); // ~30 FPS
    
    while (!context->IsCancelled()) {
        auto now = std::chrono::steady_clock::now();
        if (now - last_update >= update_interval) {
            auto state = GetCurrentState();
            if (!writer->Write(state)) {
                break; // Client disconnected
            }
            last_update = now;
        }
        
        std::this_thread::sleep_for(std::chrono::milliseconds(10));
    }
    
    // Remove writer when stream ends
    {
        std::lock_guard<std::mutex> lock(state_writers_mutex_);
        auto it = std::find(state_writers_.begin(), state_writers_.end(), writer);
        if (it != state_writers_.end()) {
            state_writers_.erase(it);
        }
    }
    
    std::cout << "Ended state streaming for session: " << request->session_id() << std::endl;
    return grpc::Status::OK;
}

grpc::Status EngineService::LoadWorld(grpc::ServerContext* context, 
                                     const sim::v1::World* request, 
                                     sim::v1::Empty* response) {
    try {
        WorldManifest manifest;
        manifest.id = request->id();
        manifest.name = request->name();
        
        // Convert protobuf world objects to engine entities
        for (const auto& obj : request->objects()) {
            // Create entity for world object
            auto entity = engine_->CreateEntity();
            
            // Add transform component
            auto& transform = engine_->AddComponent<components::Transform>(entity);
            if (obj.has_transform()) {
                const auto& pb_transform = obj.transform();
                if (pb_transform.has_position()) {
                    transform.position = Vector3(pb_transform.position().x(), 
                                               pb_transform.position().y(), 
                                               pb_transform.position().z());
                }
                if (pb_transform.has_rotation()) {
                    transform.rotation = Quaternion(pb_transform.rotation().w(),
                                                  pb_transform.rotation().x(),
                                                  pb_transform.rotation().y(),
                                                  pb_transform.rotation().z());
                }
                if (pb_transform.has_scale()) {
                    transform.scale = Vector3(pb_transform.scale().x(),
                                            pb_transform.scale().y(),
                                            pb_transform.scale().z());
                }
            }
            
            // Add rigid body if mass is specified
            if (obj.mass() >= 0) {
                auto& rigid_body = engine_->AddComponent<components::RigidBody>(entity);
                rigid_body.mass = obj.mass();
                rigid_body.is_static = (obj.mass() == 0);
                
                // Add default box collider
                auto& collider = engine_->AddComponent<components::Collider>(entity);
                collider = components::Collider::Box(transform.scale * 0.5f);
            }
        }
        
        engine_->LoadWorld(manifest);
        
        std::cout << "Loaded world: " << request->name() << " with " << request->objects_size() << " objects" << std::endl;
        return grpc::Status::OK;
    } catch (const std::exception& e) {
        return grpc::Status(grpc::StatusCode::INTERNAL, e.what());
    }
}

grpc::Status EngineService::SpawnRobot(grpc::ServerContext* context, 
                                      const sim::v1::Robot* request, 
                                      sim::v1::Empty* response) {
    try {
        ConvertToEngineComponents(*request);
        
        std::cout << "Spawned robot: " << request->name() << " with " << request->components_size() << " components" << std::endl;
        return grpc::Status::OK;
    } catch (const std::exception& e) {
        return grpc::Status(grpc::StatusCode::INTERNAL, e.what());
    }
}

void EngineService::OnSensorFrame(const sim::v1::SensorFrame& frame) {
    std::lock_guard<std::mutex> lock(sensor_writers_mutex_);
    
    // Send to all registered sensor writers
    for (auto writer : sensor_writers_) {
        if (!writer->Write(frame)) {
            // Writer is disconnected, we'll clean it up later
        }
    }
}

void EngineService::ConvertToEngineComponents(const sim::v1::Robot& robot) {
    // Create main robot entity
    auto robot_entity = engine_->CreateEntity();
    
    // Add robot component to track all sub-components
    auto& robot_comp = engine_->AddComponent<components::Robot>(robot_entity);
    robot_comp.id = robot.id();
    robot_comp.name = robot.name();
    robot_comp.chassis_entity = robot_entity;
    
    // Set initial transform
    if (robot.has_initial_transform()) {
        auto& transform = engine_->AddComponent<components::Transform>(robot_entity);
        const auto& pb_transform = robot.initial_transform();
        
        if (pb_transform.has_position()) {
            transform.position = Vector3(pb_transform.position().x(),
                                       pb_transform.position().y(),
                                       pb_transform.position().z());
        }
        if (pb_transform.has_rotation()) {
            transform.rotation = Quaternion(pb_transform.rotation().w(),
                                          pb_transform.rotation().x(),
                                          pb_transform.rotation().y(),
                                          pb_transform.rotation().z());
        }
        if (pb_transform.has_scale()) {
            transform.scale = Vector3(pb_transform.scale().x(),
                                    pb_transform.scale().y(),
                                    pb_transform.scale().z());
        }
    } else {
        auto& transform = engine_->AddComponent<components::Transform>(robot_entity);
        transform.position = Vector3(0, 1, 0); // Default spawn position
    }
    
    // Add physics components for main chassis
    auto& rigid_body = engine_->AddComponent<components::RigidBody>(robot_entity);
    rigid_body.mass = 1.0f; // Default mass
    
    auto& collider = engine_->AddComponent<components::Collider>(robot_entity);
    collider = components::Collider::Box(Vector3(0.5f, 0.25f, 0.75f)); // Default chassis size
    
    // Process robot components
    for (const auto& component : robot.components()) {
        components::RobotComponent robot_component;
        robot_component.id = component.id();
        robot_component.type = component.type();
        robot_component.entity = robot_entity; // For now, attach all to main entity
        
        // Copy properties
        for (const auto& prop : component.properties()) {
            robot_component.properties[prop.first] = prop.second;
        }
        
        robot_comp.components.push_back(robot_component);
        
        // TODO: Create separate entities for complex components like wheels, arms, etc.
    }
}

sim::v1::SimulationState EngineService::GetCurrentState() {
    sim::v1::SimulationState state;
    state.set_sim_time_ns(engine_->GetSimTimeNs());
    
    // Collect physics states from all entities with transforms and rigid bodies
    engine_->GetRegistry().Each<components::Transform, components::RigidBody>(
        [&state](ecs::Entity entity, const components::Transform& transform, const components::RigidBody& rigid_body) {
            auto* physics_state = state.add_physics_states();
            physics_state->set_object_id(std::to_string(entity.id));
            
            // Set transform
            auto* pb_transform = physics_state->mutable_transform();
            auto* position = pb_transform->mutable_position();
            position->set_x(transform.position.x);
            position->set_y(transform.position.y);
            position->set_z(transform.position.z);
            
            auto* rotation = pb_transform->mutable_rotation();
            rotation->set_w(transform.rotation.w);
            rotation->set_x(transform.rotation.x);
            rotation->set_y(transform.rotation.y);
            rotation->set_z(transform.rotation.z);
            
            auto* scale = pb_transform->mutable_scale();
            scale->set_x(transform.scale.x);
            scale->set_y(transform.scale.y);
            scale->set_z(transform.scale.z);
            
            // Set velocities
            auto* linear_vel = physics_state->mutable_linear_velocity();
            linear_vel->set_x(rigid_body.linear_velocity.x);
            linear_vel->set_y(rigid_body.linear_velocity.y);
            linear_vel->set_z(rigid_body.linear_velocity.z);
            
            auto* angular_vel = physics_state->mutable_angular_velocity();
            angular_vel->set_x(rigid_body.angular_velocity.x);
            angular_vel->set_y(rigid_body.angular_velocity.y);
            angular_vel->set_z(rigid_body.angular_velocity.z);
        });
    
    return state;
}

} // namespace vrs
