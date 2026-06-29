#include "Engine.h"
#include "EngineService.h"
#include <grpcpp/grpcpp.h>
#include <iostream>
#include <memory>
#include <string>

using grpc::Server;
using grpc::ServerBuilder;

int main(int argc, char** argv) {
    // Parse command line arguments
    std::string server_address = "0.0.0.0:50051";
    bool deterministic = false;
    
    for (int i = 1; i < argc; i++) {
        std::string arg = argv[i];
        if (arg == "--address" && i + 1 < argc) {
            server_address = argv[++i];
        } else if (arg == "--deterministic") {
            deterministic = true;
        } else if (arg == "--help") {
            std::cout << "Usage: " << argv[0] << " [options]\n"
                      << "Options:\n"
                      << "  --address <address>  Server address (default: 0.0.0.0:50051)\n"
                      << "  --deterministic      Enable deterministic mode\n"
                      << "  --help               Show this help message\n";
            return 0;
        }
    }
    
    try {
        // Create and initialize engine
        auto engine = std::make_shared<vrs::Engine>();
        
        vrs::EngineConfig config;
        config.deterministic = deterministic;
        config.target_fps = 60;
        config.enable_rendering = false; // Headless mode for server
        config.physics_plugin = "bullet";
        
        if (!engine->Init(config)) {
            std::cerr << "Failed to initialize engine" << std::endl;
            return 1;
        }
        
        // Create gRPC service
        auto service = std::make_unique<vrs::EngineService>(engine);
        
        // Set up gRPC server
        ServerBuilder builder;
        builder.AddListeningPort(server_address, grpc::InsecureServerCredentials());
        builder.RegisterService(service.get());
        
        // Set gRPC options
        builder.SetMaxReceiveMessageSize(32 * 1024 * 1024); // 32MB
        builder.SetMaxSendMessageSize(32 * 1024 * 1024);    // 32MB
        
        std::unique_ptr<Server> server(builder.BuildAndStart());
        if (!server) {
            std::cerr << "Failed to start gRPC server" << std::endl;
            return 1;
        }
        
        std::cout << "Engine server listening on " << server_address << std::endl;
        std::cout << "Deterministic mode: " << (deterministic ? "enabled" : "disabled") << std::endl;
        
        // Wait for server shutdown
        server->Wait();
        
        // Clean shutdown
        engine->Shutdown();
        
    } catch (const std::exception& e) {
        std::cerr << "Server error: " << e.what() << std::endl;
        return 1;
    }
    
    return 0;
}
