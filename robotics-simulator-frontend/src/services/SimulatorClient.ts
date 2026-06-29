// Enhanced gRPC-Web client for the Virtual Robotics Simulator
// Uses proper protobuf-compatible types and communication patterns

import {
  StartSessionRequest,
  StartSessionResponse,
  ControlCommand,
  SessionStatus,
  SensorFrame,
  SimulationState,
  SessionId,
  StepCommand,
  World,
  Robot,
  SimulatorSession,
  RobotState,
  Vector3,
  Transform
} from '../proto/sim';

class SimulatorClient {
  private baseUrl: string;
  private gatewayUrl: string;
  private token: string | null = null;
  private currentSession: SimulatorSession | null = null;

  constructor(
    gatewayUrl: string = 'http://localhost:8081',
    baseUrl: string = 'http://localhost:8081'
  ) {
    this.gatewayUrl = gatewayUrl;
    this.baseUrl = baseUrl;
  }

  setAuthToken(token: string) {
    this.token = token;
  }

  getCurrentSession(): SimulatorSession | null {
    return this.currentSession;
  }

  private async makeRequest<T>(
    endpoint: string,
    method: string = 'GET',
    body?: any
  ): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    console.log(`Making ${method} request to: ${this.gatewayUrl}${endpoint}`);

    const response = await fetch(`${this.gatewayUrl}${endpoint}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    const responseText = await response.text();
    console.log(`Response status: ${response.status}, Content-Type: ${response.headers.get('content-type')}`);
    console.log(`Response text (first 200 chars): ${responseText.substring(0, 200)}`);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText} - ${responseText}`);
    }

    // Check if the response is actually JSON
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      throw new Error(`Expected JSON response but got ${contentType || 'unknown content type'}. Response: ${responseText.substring(0, 200)}...`);
    }

    try {
      return JSON.parse(responseText);
    } catch (parseError) {
      throw new Error(`Failed to parse JSON response: ${parseError}. Response: ${responseText.substring(0, 200)}...`);
    }
  }

  private async makeEngineRequest<T>(
    endpoint: string,
    method: string = 'GET',
    body?: any
  ): Promise<T> {
    if (!this.currentSession) {
      throw new Error('No active session. Start a session first.');
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Engine HTTP ${response.status}: ${response.statusText} - ${errorText}`);
    }

    return response.json();
  }

  // Orchestrator service methods (via Gateway)
  async startSession(request: StartSessionRequest): Promise<StartSessionResponse> {
    console.log('Starting simulation session:', request);
    
    const response = await this.makeRequest<StartSessionResponse>('/api/v1/sessions', 'POST', request);
    
    // Create and store session state
    this.currentSession = {
      session_id: response.session_id,
      active: true,
      robots: [],
      world: request.world as any, // Will be populated by getSessionStatus
      sim_time_ns: 0,
      fps: 0
    };
    
    console.log('Session started:', response);
    return response;
  }

  async stopSession(sessionId?: string): Promise<void> {
    const id = sessionId || this.currentSession?.session_id;
    if (!id) {
      throw new Error('No session ID provided and no active session');
    }
    
    console.log('Stopping session:', id);
    await this.makeRequest(`/api/v1/sessions/${id}`, 'DELETE');
    
    if (this.currentSession?.session_id === id) {
      this.currentSession = null;
    }
  }

  async getSessionStatus(sessionId?: string): Promise<SessionStatus> {
    const id = sessionId || this.currentSession?.session_id;
    if (!id) {
      throw new Error('No session ID provided and no active session');
    }
    
    const status = await this.makeRequest<SessionStatus>(`/api/v1/sessions/${id}/status`);
    
    // Update current session if it matches
    if (this.currentSession?.session_id === id) {
      this.currentSession.active = status.active;
      this.currentSession.sim_time_ns = status.sim_time_ns;
      this.currentSession.fps = status.fps;
    }
    
    return status;
  }

  // Engine service methods (direct to engine or via Gateway)
  async stepSimulation(stepMs: number = 0): Promise<void> {
    if (!this.currentSession) {
      throw new Error('No active session');
    }
    
    const command: StepCommand = {
      session_id: this.currentSession.session_id,
      step_ms: stepMs
    };
    
    await this.makeEngineRequest('/api/v1/step', 'POST', command);
  }

  async controlRobot(robotId: string, actuators: number[]): Promise<void> {
    if (!this.currentSession) {
      throw new Error('No active session');
    }
    
    const command: ControlCommand = {
      session_id: this.currentSession.session_id,
      robot_id: robotId,
      actuators
    };
    
    console.log('Controlling robot:', command);
    await this.makeEngineRequest('/api/v1/control', 'POST', command);
  }

  async loadWorld(world: World): Promise<void> {
    console.log('Loading world:', world);
    await this.makeEngineRequest('/api/v1/world', 'POST', world);
    
    if (this.currentSession) {
      this.currentSession.world = world;
    }
  }

  async spawnRobot(robot: Robot): Promise<void> {
    console.log('Spawning robot:', robot);
    await this.makeEngineRequest('/api/v1/robots', 'POST', robot);
    
    if (this.currentSession) {
      const robotState: RobotState = {
        id: robot.id,
        name: robot.name,
        position: robot.initial_transform.position,
        rotation: robot.initial_transform.rotation,
        components: robot.components
      };
      this.currentSession.robots.push(robotState);
    }
  }

  // Data streaming methods
  async getSensorData(sessionId?: string): Promise<SensorFrame[]> {
    const id = sessionId || this.currentSession?.session_id;
    if (!id) {
      throw new Error('No session ID provided and no active session');
    }
    
    return this.makeRequest<SensorFrame[]>(`/api/v1/sessions/${id}/sensors`);
  }

  async getSimulationState(sessionId?: string): Promise<SimulationState> {
    const id = sessionId || this.currentSession?.session_id;
    if (!id) {
      throw new Error('No session ID provided and no active session');
    }
    
    const state = await this.makeRequest<SimulationState>(`/api/v1/sessions/${id}/state`);
    
    // Update robot positions in current session
    if (this.currentSession) {
      state.physics_states.forEach(physicsState => {
        const robot = this.currentSession!.robots.find(r => r.id === physicsState.object_id);
        if (robot) {
          robot.position = physicsState.transform.position;
          robot.rotation = physicsState.transform.rotation;
        }
      });
    }
    
    return state;
  }

  // Streaming methods - Enhanced with better error handling and session management
  createSensorStream(onFrame: (frame: SensorFrame) => void, sessionId?: string): () => void {
    const id = sessionId || this.currentSession?.session_id;
    if (!id) {
      throw new Error('No session ID provided and no active session');
    }
    
    let isActive = true;
    
    const poll = async () => {
      while (isActive && this.currentSession?.active) {
        try {
          const frames = await this.getSensorData(id);
          frames.forEach(onFrame);
        } catch (error) {
          console.error('Sensor stream error:', error);
          await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1s on error
        }
        await new Promise(resolve => setTimeout(resolve, 100)); // 10 FPS polling
      }
    };
    
    poll();
    
    return () => {
      isActive = false;
    };
  }

  createStateStream(onState: (state: SimulationState) => void, sessionId?: string): () => void {
    const id = sessionId || this.currentSession?.session_id;
    if (!id) {
      throw new Error('No session ID provided and no active session');
    }
    
    let isActive = true;
    
    const poll = async () => {
      while (isActive && this.currentSession?.active) {
        try {
          const state = await this.getSimulationState(id);
          onState(state);
        } catch (error) {
          console.error('State stream error:', error);
          await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1s on error
        }
        await new Promise(resolve => setTimeout(resolve, 33)); // ~30 FPS polling
      }
    };
    
    poll();
    
    return () => {
      isActive = false;
    };
  }

  // Utility methods (ping methods moved to end of class)

  // Convenience methods for common operations
  async createBasicSession(userId: string): Promise<StartSessionResponse> {
    const request: StartSessionRequest = {
      user_id: userId,
      world: { id: 'default_world' },
      robots: [{ id: 'robot1' }],
      target_fps: 60,
      deterministic: false
    };
    
    return this.startSession(request);
  }

  async quickControlRobot(robotId: string, forward: number, turn: number): Promise<void> {
    // Convert simplified controls to actuator values
    const leftWheel = forward - turn;
    const rightWheel = forward + turn;
    
    await this.controlRobot(robotId, [leftWheel, rightWheel]);
  }

  // Helper to create default world and robot for testing
  getDefaultWorld(): World {
    return {
      id: 'default_world',
      name: 'Default Testing World',
      objects: [
        {
          id: 'ground',
          type: 'static',
          transform: {
            position: { x: 0, y: 0, z: 0 },
            rotation: { w: 1, x: 0, y: 0, z: 0 },
            scale: { x: 10, y: 1, z: 10 }
          },
          mesh_path: 'ground.obj',
          mass: 0
        }
      ],
      gravity: { x: 0, y: -9.81, z: 0 }
    };
  }

  getDefaultRobot(): Robot {
    return {
      id: 'robot1',
      name: 'Default Robot',
      components: [
        {
          id: 'chassis',
          type: 'chassis',
          transform: {
            position: { x: 0, y: 0, z: 0 },
            rotation: { w: 1, x: 0, y: 0, z: 0 },
            scale: { x: 1, y: 1, z: 1 }
          },
          properties: {
            mass: '10.0',
            material: 'metal'
          }
        },
        {
          id: 'left_wheel',
          type: 'wheel',
          transform: {
            position: { x: -0.5, y: 0, z: 0 },
            rotation: { w: 1, x: 0, y: 0, z: 0 },
            scale: { x: 0.2, y: 0.2, z: 0.2 }
          },
          properties: {
            radius: '0.2',
            friction: '0.8'
          }
        },
        {
          id: 'right_wheel',
          type: 'wheel',
          transform: {
            position: { x: 0.5, y: 0, z: 0 },
            rotation: { w: 1, x: 0, y: 0, z: 0 },
            scale: { x: 0.2, y: 0.2, z: 0.2 }
          },
          properties: {
            radius: '0.2',
            friction: '0.8'
          }
        }
      ],
      initial_transform: {
        position: { x: 0, y: 0.5, z: 0 },
        rotation: { w: 1, x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 }
      }
    };
  }

  // Connectivity checking methods
  async ping(): Promise<boolean> {
    try {
      // Check if Gateway is reachable using a simple HTTP request
      // Since gRPC-Gateway may not expose all endpoints as REST, we'll use a basic connectivity test
      const response = await fetch(`${this.gatewayUrl}/`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
        }
      });
      
      // Any response (200, 404, etc.) means the Gateway is reachable
      // Only network errors (connection refused) should return false
      return true;
    } catch (error) {
      console.error('Gateway ping failed:', error);
      return false;
    }
  }

  async pingEngine(): Promise<boolean> {
    try {
      // For now, we'll assume engine is reachable if gateway is reachable
      // In a production setup, you'd ping the engine directly
      return await this.ping();
    } catch (error) {
      console.error('Engine ping failed:', error);
      return false;
    }
  }
}

export default SimulatorClient;
