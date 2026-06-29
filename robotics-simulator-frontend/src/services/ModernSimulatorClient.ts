import { TelemetryData } from '../store/appStore';

export interface BackendConfig {
  apiBaseUrl: string;
  wsBaseUrl: string;
  authToken?: string;
}

export interface SessionStartRequest {
  projectData?: any;
  userId?: string;
}

export interface SessionResponse {
  sessionId: string;
  status: string;
  message: string;
}

export interface SessionStatus {
  sessionId: string;
  status: 'running' | 'stopped' | 'paused' | 'error';
  uptime: string;
  objects: number;
  physics: string;
}

export interface HealthResponse {
  status: string;
  timestamp: string;
  version: string;
}

export class ModernSimulatorClient {
  private config: BackendConfig;
  private wsConnection: WebSocket | null = null;
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private messageHandlers: Map<string, (data: any) => void> = new Map();

  constructor(config: BackendConfig) {
    this.config = {
      ...config,
    };
  }

  // Health Check
  async checkHealth(): Promise<HealthResponse> {
    const response = await this.fetch('/health');
    return response.json();
  }

  // Session Management
  async startSession(request: SessionStartRequest = {}): Promise<SessionResponse> {
    const response = await this.fetch('/sessions/start', {
      method: 'POST',
      body: JSON.stringify({
        projectData: request.projectData || {},
        userId: request.userId || 'default-user',
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to start session: ${response.statusText}`);
    }

    return response.json();
  }

  async stopSession(sessionId: string): Promise<SessionResponse> {
    const response = await this.fetch(`/sessions/${sessionId}/stop`, {
      method: 'POST',
    });

    if (!response.ok) {
      throw new Error(`Failed to stop session: ${response.statusText}`);
    }

    return response.json();
  }

  async getSessionStatus(sessionId: string): Promise<SessionStatus> {
    const response = await this.fetch(`/sessions/${sessionId}/status`);

    if (!response.ok) {
      throw new Error(`Failed to get session status: ${response.statusText}`);
    }

    return response.json();
  }

  // Error Reporting
  async reportError(errorData: any): Promise<void> {
    try {
      await this.fetch('/errors', {
        method: 'POST',
        body: JSON.stringify({
          timestamp: new Date().toISOString(),
          userAgent: navigator.userAgent,
          url: window.location.href,
          ...errorData,
        }),
      });
    } catch (error) {
      console.error('Failed to report error to backend:', error);
    }
  }

  // WebSocket Connection
  connectWebSocket(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.wsConnection = new WebSocket(this.config.wsBaseUrl);

        this.wsConnection.onopen = () => {
          console.log('✅ WebSocket connected to Go backend');
          resolve();
        };

        this.wsConnection.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            this.handleWebSocketMessage(data);
          } catch (error) {
            console.warn('Failed to parse WebSocket message:', event.data);
          }
        };

        this.wsConnection.onclose = () => {
          console.log('🔌 WebSocket connection closed');
          this.scheduleReconnect();
        };

        this.wsConnection.onerror = (error) => {
          console.error('❌ WebSocket error:', error);
          reject(error);
        };
      } catch (error) {
        reject(error);
      }
    });
  }

  disconnectWebSocket(): void {
    if (this.wsConnection) {
      this.wsConnection.close();
      this.wsConnection = null;
    }

    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
  }

  // WebSocket Message Handling
  private handleWebSocketMessage(data: any): void {
    const { type, payload } = data;

    const handler = this.messageHandlers.get(type);
    if (handler) {
      handler(payload);
    } else {
      console.log('📦 Unhandled WebSocket message:', type, payload);
    }
  }

  onWebSocketMessage(type: string, handler: (data: any) => void): void {
    this.messageHandlers.set(type, handler);
  }

  sendWebSocketMessage(type: string, payload: any): void {
    if (this.wsConnection && this.wsConnection.readyState === WebSocket.OPEN) {
      this.wsConnection.send(JSON.stringify({ type, payload }));
    } else {
      console.warn('WebSocket not connected, message not sent:', type);
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }

    this.reconnectTimeout = setTimeout(() => {
      console.log('[INFO] Attempting to reconnect WebSocket...');
      this.connectWebSocket().catch(error => {
        console.error('Failed to reconnect:', error);
      });
    }, 3000);
  }

  // HTTP Helper
  private async fetch(endpoint: string, options: RequestInit = {}): Promise<Response> {
    const url = `${this.config.apiBaseUrl}${endpoint}`;

    const defaultOptions: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
        ...(this.config.authToken && {
          Authorization: `Bearer ${this.config.authToken}`,
        }),
      },
    };

    const response = await fetch(url, {
      ...defaultOptions,
      ...options,
      headers: {
        ...defaultOptions.headers,
        ...options.headers,
      },
    });

    return response;
  }

  // Robot Control (mock implementation for now)
  async controlRobot(robotId: string, controls: { forward: number; turn: number }): Promise<void> {
    this.sendWebSocketMessage('robot_control', {
      robotId,
      controls,
      timestamp: Date.now(),
    });
  }

  // Simulation Control
  async pauseSimulation(sessionId: string): Promise<void> {
    this.sendWebSocketMessage('simulation_control', {
      sessionId,
      action: 'pause',
    });
  }

  async resumeSimulation(sessionId: string): Promise<void> {
    this.sendWebSocketMessage('simulation_control', {
      sessionId,
      action: 'resume',
    });
  }

  async resetSimulation(sessionId: string): Promise<void> {
    this.sendWebSocketMessage('simulation_control', {
      sessionId,
      action: 'reset',
    });
  }

  // Telemetry Subscription
  subscribeTelemetry(callback: (data: TelemetryData) => void): void {
    this.onWebSocketMessage('telemetry', callback);
  }

  subscribeRobotState(callback: (data: any) => void): void {
    this.onWebSocketMessage('robot_state', callback);
  }

  subscribeSimulationState(callback: (data: any) => void): void {
    this.onWebSocketMessage('simulation_state', callback);
  }

  // Connection Status
  isConnected(): boolean {
    return this.wsConnection?.readyState === WebSocket.OPEN;
  }

  getConnectionState(): string {
    if (!this.wsConnection) return 'disconnected';

    switch (this.wsConnection.readyState) {
      case WebSocket.CONNECTING:
        return 'connecting';
      case WebSocket.OPEN:
        return 'connected';
      case WebSocket.CLOSING:
        return 'disconnecting';
      case WebSocket.CLOSED:
        return 'disconnected';
      default:
        return 'unknown';
    }
  }
}