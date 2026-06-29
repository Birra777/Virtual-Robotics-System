/**
 * Backend Integration Adapter
 * Framework-agnostic interface for backend communication
 * Can be implemented for any backend (FastAPI, Django, Node.js, etc.)
 */

import { Robot } from '../../types/Robot';

// Base adapter interface that all backend implementations must follow
export interface IBackendAdapter {
  // Robot Management
  saveRobot(robotConfig: RobotDesign): Promise<string>;
  loadRobot(robotId: string): Promise<RobotDesign>;
  deleteRobot(robotId: string): Promise<boolean>;
  listRobots(userId?: string): Promise<RobotDesign[]>;

  // Code Management
  saveCode(projectId: string, code: CodeProject): Promise<string>;
  loadCode(projectId: string): Promise<CodeProject>;
  executeCode(code: string, robotId: string): Promise<ExecutionResult>;

  // Project Management
  saveProject(project: Project): Promise<string>;
  loadProject(projectId: string): Promise<Project>;
  shareProject(projectId: string, permissions: SharePermissions): Promise<string>;

  // Telemetry & Simulation Data
  streamTelemetry(sessionId: string, callback: (data: TelemetryData) => void): () => void;
  saveTelemetrySnapshot(sessionId: string, data: TelemetryData): Promise<void>;

  // Educational Content
  getTutorials(): Promise<Tutorial[]>;
  getChallenges(): Promise<Challenge[]>;
  saveProgress(userId: string, progress: LearningProgress): Promise<void>;

  // Authentication & User Management (if needed)
  getCurrentUser(): Promise<User | null>;
  authenticate?(credentials: AuthCredentials): Promise<AuthResult>;
}

// Core data types for the robotics simulator
export interface RobotDesign {
  id: string;
  name: string;
  description?: string;
  parts: RobotPart[];
  connections: Connection[];
  configuration: RobotConfiguration;
  metadata: {
    createdAt: Date;
    updatedAt: Date;
    createdBy: string;
    version: string;
  };
}

export interface RobotPart {
  id: string;
  type: PartType;
  name: string;
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
  parameters: Record<string, any>;
  constraints: PartConstraints;
}

export interface Connection {
  id: string;
  fromPartId: string;
  toPartId: string;
  fromPort: string;
  toPort: string;
  connectionType: 'mechanical' | 'electrical' | 'data';
}

export interface RobotConfiguration {
  physics: {
    mass: number;
    friction: number;
    restitution: number;
  };
  control: {
    maxSpeed: number;
    maxTorque: number;
    responseTime: number;
  };
  sensors: Record<string, SensorConfig>;
}

export interface CodeProject {
  id: string;
  name: string;
  language: 'python' | 'blocks';
  code: string;
  metadata: {
    createdAt: Date;
    updatedAt: Date;
    robotId: string;
  };
}

export interface Project {
  id: string;
  name: string;
  description: string;
  robotDesign: RobotDesign;
  codeProject: CodeProject;
  simulationSettings: SimulationSettings;
  isPublic: boolean;
  tags: string[];
  metadata: {
    createdAt: Date;
    updatedAt: Date;
    createdBy: string;
    lastModified: Date;
  };
}

export interface ExecutionResult {
  success: boolean;
  output?: string;
  error?: string;
  runtime: number;
  memoryUsage: number;
}

export interface TelemetryData {
  timestamp: number;
  robotId: string;
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number; w: number };
  velocity: { x: number; y: number; z: number };
  sensors: Record<string, any>;
  motors: Record<string, MotorState>;
  battery: BatteryState;
  collisions: CollisionEvent[];
}

export interface Tutorial {
  id: string;
  title: string;
  description: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  steps: TutorialStep[];
  requiredParts: string[];
  estimatedTime: number;
}

export interface Challenge {
  id: string;
  title: string;
  description: string;
  objectives: Objective[];
  environment: EnvironmentConfig;
  timeLimit?: number;
  maxAttempts?: number;
  difficulty: 'easy' | 'medium' | 'hard';
  rewards: Reward[];
}

export interface LearningProgress {
  userId: string;
  completedTutorials: string[];
  completedChallenges: string[];
  skillLevel: number;
  achievements: Achievement[];
  totalTimeSpent: number;
}

// Enum types
export enum PartType {
  CHASSIS = 'chassis',
  WHEEL = 'wheel',
  MOTOR = 'motor',
  SENSOR_ULTRASONIC = 'sensor_ultrasonic',
  SENSOR_CAMERA = 'sensor_camera',
  SENSOR_LIDAR = 'sensor_lidar',
  SENSOR_IMU = 'sensor_imu',
  CONTROLLER = 'controller',
  BATTERY = 'battery',
  ARM = 'arm',
  GRIPPER = 'gripper'
}

// Supporting interfaces
export interface PartConstraints {
  maxConnections: number;
  compatibleTypes: PartType[];
  positionConstraints: {
    minX?: number; maxX?: number;
    minY?: number; maxY?: number;
    minZ?: number; maxZ?: number;
  };
}

export interface SensorConfig {
  range: number;
  accuracy: number;
  updateRate: number;
  enabled: boolean;
}

export interface SimulationSettings {
  physics: {
    gravity: number;
    timeStep: number;
    iterations: number;
  };
  environment: EnvironmentConfig;
  rendering: {
    shadows: boolean;
    lighting: string;
    quality: 'low' | 'medium' | 'high';
  };
}

export interface EnvironmentConfig {
  type: string;
  dimensions: { width: number; height: number; depth: number };
  obstacles: Obstacle[];
  lighting: LightConfig[];
  textures: Record<string, string>;
}

export interface User {
  id: string;
  username: string;
  email: string;
  role: 'student' | 'teacher' | 'admin';
  preferences: Record<string, any>;
}

export interface AuthCredentials {
  username: string;
  password: string;
}

export interface AuthResult {
  success: boolean;
  token?: string;
  user?: User;
  error?: string;
}

export interface SharePermissions {
  canView: boolean;
  canEdit: boolean;
  canShare: boolean;
  userIds?: string[];
  isPublic: boolean;
}

export interface MotorState {
  speed: number;
  torque: number;
  temperature: number;
  current: number;
}

export interface BatteryState {
  voltage: number;
  current: number;
  charge: number;
  temperature: number;
}

export interface CollisionEvent {
  timestamp: number;
  objectA: string;
  objectB: string;
  force: number;
  position: { x: number; y: number; z: number };
}

export interface TutorialStep {
  id: string;
  title: string;
  description: string;
  instructions: string[];
  hints: string[];
  validation: ValidationRule[];
  nextStep?: string;
}

export interface Objective {
  id: string;
  description: string;
  type: 'position' | 'time' | 'sensor' | 'custom';
  target: any;
  tolerance?: number;
  completed: boolean;
}

export interface Reward {
  type: 'points' | 'badge' | 'unlock';
  value: number | string;
  description: string;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  unlockedAt: Date;
}

export interface Obstacle {
  id: string;
  type: 'box' | 'sphere' | 'cylinder' | 'mesh';
  position: { x: number; y: number; z: number };
  dimensions: { width: number; height: number; depth: number };
  material: string;
  isStatic: boolean;
}

export interface LightConfig {
  type: 'directional' | 'point' | 'ambient';
  position: { x: number; y: number; z: number };
  color: string;
  intensity: number;
}

export interface ValidationRule {
  type: 'code' | 'robot_position' | 'sensor_reading' | 'time';
  condition: string;
  expected: any;
  message: string;
}

/**
 * Default Mock Implementation for Development
 * Replace with your actual backend adapter
 */
export class MockBackendAdapter implements IBackendAdapter {
  private robots: Map<string, RobotDesign> = new Map();
  private projects: Map<string, Project> = new Map();
  private codes: Map<string, CodeProject> = new Map();

  async saveRobot(robotConfig: RobotDesign): Promise<string> {
    const id = robotConfig.id || this.generateId();
    this.robots.set(id, { ...robotConfig, id });
    return id;
  }

  async loadRobot(robotId: string): Promise<RobotDesign> {
    const robot = this.robots.get(robotId);
    if (!robot) throw new Error(`Robot ${robotId} not found`);
    return robot;
  }

  async deleteRobot(robotId: string): Promise<boolean> {
    return this.robots.delete(robotId);
  }

  async listRobots(userId?: string): Promise<RobotDesign[]> {
    return Array.from(this.robots.values());
  }

  async saveCode(projectId: string, code: CodeProject): Promise<string> {
    this.codes.set(projectId, code);
    return projectId;
  }

  async loadCode(projectId: string): Promise<CodeProject> {
    const code = this.codes.get(projectId);
    if (!code) throw new Error(`Code project ${projectId} not found`);
    return code;
  }

  async executeCode(code: string, robotId: string): Promise<ExecutionResult> {
    // Mock execution - replace with actual sandbox execution
    return {
      success: true,
      output: "Robot code executed successfully",
      runtime: 150,
      memoryUsage: 1024
    };
  }

  async saveProject(project: Project): Promise<string> {
    const id = project.id || this.generateId();
    this.projects.set(id, { ...project, id });
    return id;
  }

  async loadProject(projectId: string): Promise<Project> {
    const project = this.projects.get(projectId);
    if (!project) throw new Error(`Project ${projectId} not found`);
    return project;
  }

  async shareProject(projectId: string, permissions: SharePermissions): Promise<string> {
    // Mock sharing - return shareable URL
    return `https://your-domain.com/projects/${projectId}`;
  }

  streamTelemetry(sessionId: string, callback: (data: TelemetryData) => void): () => void {
    // Mock telemetry stream
    const interval = setInterval(() => {
      callback({
        timestamp: Date.now(),
        robotId: sessionId,
        position: { x: Math.random() * 10, y: 0, z: Math.random() * 10 },
        rotation: { x: 0, y: Math.random() * Math.PI * 2, z: 0, w: 1 },
        velocity: { x: Math.random() * 2 - 1, y: 0, z: Math.random() * 2 - 1 },
        sensors: {
          ultrasonic: Math.random() * 100,
          temperature: 25 + Math.random() * 10
        },
        motors: {
          left: { speed: Math.random() * 100, torque: Math.random() * 50, temperature: 30, current: 1.2 },
          right: { speed: Math.random() * 100, torque: Math.random() * 50, temperature: 30, current: 1.1 }
        },
        battery: { voltage: 12.0, current: 2.5, charge: Math.random() * 100, temperature: 25 },
        collisions: []
      });
    }, 100);

    return () => clearInterval(interval);
  }

  async saveTelemetrySnapshot(sessionId: string, data: TelemetryData): Promise<void> {
    // Mock save - in real implementation, save to backend
    console.log(`Saving telemetry for session ${sessionId}:`, data);
  }

  async getTutorials(): Promise<Tutorial[]> {
    return [
      {
        id: 'basic-movement',
        title: 'Basic Robot Movement',
        description: 'Learn how to make your robot move forward, backward, and turn',
        difficulty: 'beginner',
        steps: [],
        requiredParts: ['chassis', 'wheel', 'motor'],
        estimatedTime: 15
      }
    ];
  }

  async getChallenges(): Promise<Challenge[]> {
    return [
      {
        id: 'maze-navigation',
        title: 'Navigate the Maze',
        description: 'Program your robot to navigate through a maze using sensors',
        objectives: [],
        environment: { type: 'maze', dimensions: { width: 10, height: 10, depth: 1 }, obstacles: [], lighting: [], textures: {} },
        difficulty: 'medium',
        rewards: []
      }
    ];
  }

  async saveProgress(userId: string, progress: LearningProgress): Promise<void> {
    console.log(`Saving progress for user ${userId}:`, progress);
  }

  async getCurrentUser(): Promise<User | null> {
    return {
      id: 'mock-user',
      username: 'student',
      email: 'student@example.com',
      role: 'student',
      preferences: {}
    };
  }

  private generateId(): string {
    return Math.random().toString(36).substr(2, 9);
  }
}