# Virtual Robotics Simulator

A scalable, production-grade robotics simulation platform built with C++ and Go, designed for educational environments and STEM workshops.

## Architecture

This project follows a microservices architecture as outlined in [REFACTOR.md](../REFACTOR.md):

```
┌─────────────────────────────────────────────┐
│                Web / Desktop UI              │
│  (React/Three.js via WebRTC/WebSocket)       │
└────────────────┬─────────────────────────────┘
                 │  (gRPC-Web / HTTP)
┌───────────────▼───────────────────────────┐
│                Go API Gateway               │
│  - AuthN/Z (JWT)        - gRPC-Web/REST    │
│  - Session mgmt         - Rate limiting    │
└───────────────┬─────────────────┬─────────┘
                │                 │
   (gRPC)       │                 │ (events/metrics)
                │                 │
      ┌─────────▼─────────┐   ┌──▼──────────────────┐
      │  Orchestrator     │   │  Telemetry/Logging   │
      │  (Go service)     │   │  (Go + OpenTelemetry)│
      │  - Start/stop sim │   │  - Metrics, traces   │
      └─────────┬─────────┘   └─────────────────────┘
                │
       (gRPC to engine)
                │
    ┌───────────▼─────────────────────────────────┐
    │        Simulation Engine (C++)               │
    │  - ECS core loop                             │
    │  - Physics (Bullet/ODE/MuJoCo plug-ins)      │
    │  - Sensors (LiDAR, cam, IMU)                 │
    │  - Deterministic & real-time modes           │
    └─────────────────────────────────────────────┘
```

## Key Features

- **Scalable**: Supports dozens to hundreds of concurrent student sessions
- **Low-latency**: <100ms round-trip response time on local networks
- **Extensible**: Plugin system for physics engines, sensors, and robots
- **Deterministic**: Reproducible simulations for grading and assessment
- **Portable**: Linux-first with containerized deployment

## Components

### C++ Simulation Engine
- **ECS Architecture**: Entity-Component-System for clean separation of concerns
- **Physics Integration**: Bullet Physics with plugin support for ODE/MuJoCo
- **Sensor Systems**: Camera, LiDAR, and IMU sensors with realistic data
- **gRPC Interface**: High-performance communication with services layer

### Go Services Layer
- **Orchestrator**: Session management and engine lifecycle
- **Gateway**: Authentication, rate limiting, and HTTP/gRPC-Web bridge
- **Telemetry**: Metrics collection and distributed tracing

### Build System
- **CMake**: C++ build system with dependency management
- **Go Modules**: Dependency management for Go services
- **Protobuf**: Shared data contracts between C++ and Go
- **Docker**: Containerized deployment with multi-stage builds

## Quick Start

### Prerequisites

```bash
# Ubuntu/Debian
sudo apt-get install -y \
    build-essential cmake ninja-build \
    libprotobuf-dev protobuf-compiler \
    libgrpc++-dev libgrpc-dev \
    libbullet-dev \
    golang-go

# Install Go protobuf tools
go install google.golang.org/protobuf/cmd/protoc-gen-go@latest
go install google.golang.org/grpc/cmd/protoc-gen-go-grpc@latest
go install github.com/grpc-ecosystem/grpc-gateway/v2/protoc-gen-grpc-gateway@latest
```

### Build and Run

```bash
# Setup development environment
make dev-setup

# Build all components
make build

# Run development servers
make dev-run
```

### Testing the System

```bash
# Start a simulation session
curl -X POST http://localhost:8081/api/v1/sessions \
  -H "Authorization: Bearer <your-jwt-token>" \
  -d '{
    "user_id": "student123",
    "world": {"id": "basic_world"},
    "robots": [{"id": "robot1"}],
    "target_fps": 60,
    "deterministic": false
  }'

# Control a robot
curl -X POST http://localhost:8081/api/v1/control \
  -H "Authorization: Bearer <your-jwt-token>" \
  -d '{
    "session_id": "<session-id>",
    "robot_id": "robot1",
    "actuators": [0.5, -0.3]
  }'
```

## Development

### Project Structure

```
simulator/
├── proto/              # Protobuf definitions
├── engine/             # C++ simulation engine
│   ├── include/        # Header files
│   ├── src/           # Source files
│   ├── ecs/           # Entity-Component-System
│   ├── physics/       # Physics integration
│   ├── sensors/       # Sensor systems
│   └── plugins/       # Plugin system
├── services/          # Go microservices
│   ├── gateway/       # HTTP/gRPC gateway
│   ├── orchestrator/  # Session management
│   └── telemetry/     # Metrics and logging
├── deploy/            # Docker and Kubernetes
└── tools/             # Build and development tools
```

### Adding New Physics Engines

1. Implement the `IPhysics` interface in `engine/physics/`
2. Create a plugin following the pattern in `plugins/BulletPhysicsPlugin.cpp`
3. Update CMakeLists.txt to build the new plugin
4. Register the plugin in the engine configuration

### Adding New Sensors

1. Create sensor component in `engine/include/components/`
2. Implement sensor system in `engine/sensors/`
3. Add sensor data to protobuf schema
4. Update sensor system to emit data via gRPC streams

## Deployment

### Docker

```bash
# Build images
make docker

# Push to registry
make docker-push

# Deploy to Kubernetes
make deploy
```

### Configuration

Environment variables:
- `ENGINE_IMAGE`: Container image for simulation engine
- `JWT_SECRET`: Secret key for JWT token validation
- `ORCHESTRATOR_ADDR`: Address of orchestrator service
- `LOG_LEVEL`: Logging level (debug, info, warn, error)

## Performance

### Benchmarks

- **Session startup**: <10 seconds (target)
- **Control latency**: <120ms p95 (LAN)
- **Physics simulation**: 60 FPS with 100+ rigid bodies
- **Concurrent sessions**: 50+ on modest hardware

### Monitoring

The system includes comprehensive observability:
- **Metrics**: Prometheus-compatible metrics for sessions, FPS, latency
- **Tracing**: Distributed tracing with OpenTelemetry
- **Logging**: Structured logging with correlation IDs

## License

[Your License Here]

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes with tests
4. Submit a pull request

## Support

For questions and support:
- Create an issue on GitHub
- Check the documentation in `docs/`
- Join our community Discord [link]
