import * as THREE from 'three';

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

export interface RobotComponent {
  id: string;
  type: 'chassis' | 'wheel' | 'sensor' | 'motor' | 'arm';
  transform: Transform;
  properties: Record<string, any>;
}

export interface Robot {
  id: string;
  name: string;
  components: RobotComponent[];
  initial_transform: Transform;
  position?: THREE.Vector3;
  rotation?: THREE.Euler;
  mesh?: THREE.Object3D;
}

export interface World {
  id: string;
  name: string;
  objects: WorldObject[];
  gravity: Vector3;
}

export interface WorldObject {
  id: string;
  type: 'static' | 'dynamic' | 'ground';
  transform: Transform;
  mesh_path: string;
  mass: number;
}

export interface Session {
  id: string;
  user_id: string;
  world: World;
  robots: Robot[];
  active: boolean;
  start_time: Date;
}

export interface ControlInput {
  forward: number;  // -1 to 1
  turn: number;     // -1 to 1
  action?: string;  // 'pickup', 'drop', etc.
}

export interface SensorReading {
  sensor_id: string;
  type: 'camera' | 'lidar' | 'imu';
  timestamp: number;
  data: any;
}

export interface SimulationMetrics {
  fps: number;
  sim_time: number;
  physics_step_time: number;
  render_time: number;
  active_objects: number;
}
