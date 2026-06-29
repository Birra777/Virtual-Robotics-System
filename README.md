# Virtual Robotics Simulator

A web-based robotics simulation platform built for educational use, allowing students to build robots visually, write Python code to control them, and watch them move in a real-time 3D environment — all from a browser with no installation required.

## What this project does

My goal with this project was to build a platform where students can:

- Assemble a robot from parts (chassis, wheels, motors) using a drag-and-drop builder
- Write Python code to control the robot (forward, turn, stop, etc.)
- Run the simulation and see the robot respond in a 3D viewport in real time
- Share a session with multiple students simultaneously

## Architecture

The platform is split into two main parts:

```
robotics-simulator-frontend/    React + TypeScript frontend (UI, 3D viewport, code editor)
simulator/                      Backend — Go microservices + C++ simulation engine
```

### Frontend
- Built with React and TypeScript
- Three.js for 3D rendering
- Python code editor with syntax highlighting and quick-insert buttons
- Drag-and-drop robot builder
- Connects to the backend via WebSocket and gRPC-Web

### Backend (simulator/)
- **Go API Gateway** — handles authentication, rate limiting, and routes HTTP/gRPC traffic
- **Go Orchestrator** — manages simulation sessions, starts and stops engine instances
- **C++ Simulation Engine** — runs the physics simulation using an Entity-Component-System (ECS) architecture with Bullet Physics
- Services communicate over gRPC using Protobuf contracts defined in `simulator/proto/`

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Three.js |
| State management | Zustand |
| Styling | TailwindCSS |
| Backend services | Go 1.19+ |
| Simulation engine | C++20, Bullet Physics |
| Communication | gRPC, WebSocket |
| Data contracts | Protocol Buffers |
| Containerization | Docker |

## Getting started

### Prerequisites

- Node.js 16+
- Go 1.19+
- CMake 3.24+ (for the C++ engine)

### Run locally

**Start the backend:**
```bash
cd simulator
.\demo.bat        # Windows
# or
make dev-run      # Linux/macOS
```

**Start the frontend (in a separate terminal):**
```bash
cd robotics-simulator-frontend
npm install
npm start
```

Open `http://localhost:3000` in your browser.

## Project structure

```
robotics-simulator-frontend/
  src/
    components/         UI components (robot builder, 3D scene, code editor)
    services/           Backend communication and simulation logic
    store/              Application state (Zustand)

simulator/
  proto/                Protobuf definitions shared between Go and C++
  engine/               C++ simulation engine (ECS, physics, sensors)
  services/
    gateway/            Go API gateway
    orchestrator/       Go session manager
  deploy/               Docker and Kubernetes configuration
```

## Deployment

See `simulator/README.md` for full deployment instructions including Kubernetes and Helm chart setup.

## License

MIT
