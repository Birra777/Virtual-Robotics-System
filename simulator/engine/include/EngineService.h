#pragma once

#include "sim.grpc.pb.h"
#include "Engine.h"
#include "systems/SensorSystem.h"
#include <grpcpp/grpcpp.h>
#include <memory>
#include <string>

namespace vrs {

class EngineService final : public sim::v1::Engine::Service, public SensorSink {
public:
    explicit EngineService(std::shared_ptr<Engine> engine);
    ~EngineService() = default;

    // Engine service methods
    grpc::Status Step(grpc::ServerContext* context, 
                     const sim::v1::StepCommand* request, 
                     sim::v1::Empty* response) override;

    grpc::Status Control(grpc::ServerContext* context, 
                        const sim::v1::ControlCommand* request, 
                        sim::v1::Empty* response) override;

    grpc::Status StreamSensors(grpc::ServerContext* context, 
                              const sim::v1::SessionId* request, 
                              grpc::ServerWriter<sim::v1::SensorFrame>* writer) override;

    grpc::Status StreamState(grpc::ServerContext* context, 
                            const sim::v1::SessionId* request, 
                            grpc::ServerWriter<sim::v1::SimulationState>* writer) override;

    grpc::Status LoadWorld(grpc::ServerContext* context, 
                          const sim::v1::World* request, 
                          sim::v1::Empty* response) override;

    grpc::Status SpawnRobot(grpc::ServerContext* context, 
                           const sim::v1::Robot* request, 
                           sim::v1::Empty* response) override;

    // SensorSink interface
    void OnSensorFrame(const sim::v1::SensorFrame& frame) override;

    // Session management
    void SetSessionId(const std::string& session_id) { session_id_ = session_id; }

private:
    std::shared_ptr<Engine> engine_;
    std::string session_id_;
    
    // Sensor streaming
    std::vector<grpc::ServerWriter<sim::v1::SensorFrame>*> sensor_writers_;
    std::mutex sensor_writers_mutex_;
    
    // State streaming
    std::vector<grpc::ServerWriter<sim::v1::SimulationState>*> state_writers_;
    std::mutex state_writers_mutex_;
    
    // Helper methods
    void ConvertToEngineComponents(const sim::v1::Robot& robot);
    sim::v1::SimulationState GetCurrentState();
};

} // namespace vrs
