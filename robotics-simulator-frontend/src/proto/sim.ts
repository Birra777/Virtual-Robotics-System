// TypeScript interfaces generated from sim.proto
// These match the protobuf schema for the Virtual Robotics Simulator

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Quaternion {
  w: number;
  x: number;
  y: number;
  z: number;
}

export interface Transform {
  position: Vector3;
  rotation: Quaternion;
  scale: Vector3;
}

export interface WorldRef {
  id: string;
}

export interface RobotRef {
  id: string;
}

export interface StartSessionRequest {
  user_id: string;
  world: WorldRef;
  robots: RobotRef[];
  target_fps: number; // 0 = engine default
  deterministic: boolean;
}

export interface StartSessionResponse {
  session_id: string;
  engine_endpoint: string;
}

export interface StepCommand {
  session_id: string;
  step_ms: number; // Duration in sim-time (ms). 0 = "run as fast as realtime"
}

export interface ControlCommand {
  session_id: string;
  robot_id: string;
  actuators: number[]; // normalized [-1,1] per actuator
}

export interface SensorFrame {
  session_id: string;
  sensor_id: string;
  sim_time_ns: number;
  payload: Uint8Array; // e.g., depth image, point cloud, compressed camera frame
  mime: string; // "image/jpeg", "application/pcd", etc.
}

export interface SessionId {
  session_id: string;
}

export interface SessionStatus {
  session_id: string;
  active: boolean;
  sim_time_ns: number;
  fps: number;
}

export interface RobotComponent {
  id: string;
  type: string; // "chassis", "wheel", "sensor", "motor", "arm"
  transform: Transform;
  properties: Record<string, string>;
}

export interface Robot {
  id: string;
  name: string;
  components: RobotComponent[];
  initial_transform: Transform;
}

export interface WorldObject {
  id: string;
  type: string; // "static", "dynamic", "ground"
  transform: Transform;
  mesh_path: string;
  mass: number;
}

export interface World {
  id: string;
  name: string;
  objects: WorldObject[];
  gravity: Vector3;
}

export interface PhysicsState {
  object_id: string;
  transform: Transform;
  linear_velocity: Vector3;
  angular_velocity: Vector3;
}

export interface SimulationState {
  sim_time_ns: number;
  physics_states: PhysicsState[];
}

// Service interfaces for gRPC-Web client

export interface OrchestratorService {
  startSession(request: StartSessionRequest): Promise<StartSessionResponse>;
  stopSession(request: SessionId): Promise<void>;
  getSessionStatus(request: SessionId): Promise<SessionStatus>;
}

export interface EngineService {
  step(request: StepCommand): Promise<void>;
  control(request: ControlCommand): Promise<void>;
  streamSensors(request: SessionId): AsyncIterable<SensorFrame>;
  streamState(request: SessionId): AsyncIterable<SimulationState>;
  loadWorld(request: World): Promise<void>;
  spawnRobot(request: Robot): Promise<void>;
}

// Helper types for React components
export interface RobotState {
  id: string;
  name: string;
  position: Vector3;
  rotation: Quaternion;
  components: RobotComponent[];
}

export interface SimulatorSession {
  session_id: string;
  active: boolean;
  robots: RobotState[];
  world: World;
  sim_time_ns: number;
  fps: number;
}
