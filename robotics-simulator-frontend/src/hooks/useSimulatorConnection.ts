import { useEffect, useRef, useCallback } from 'react';
import { useAppStore } from '../store/appStore';
import { ModernSimulatorClient } from '../services/ModernSimulatorClient';

interface UseSimulatorConnectionOptions {
  autoConnect?: boolean;
  apiBaseUrl?: string;
  wsBaseUrl?: string;
}

export function useSimulatorConnection(options: UseSimulatorConnectionOptions = {}) {
  const {
    autoConnect = true,
    apiBaseUrl = 'http://localhost:3000/api',
    wsBaseUrl = 'ws://localhost:3000/ws',
  } = options;

  const clientRef = useRef<ModernSimulatorClient | null>(null);
  const {
    simulation,
    startSimulation,
    pauseSimulation,
    stopSimulation,
    addTelemetryData,
  } = useAppStore();

  // Initialize client
  useEffect(() => {
    clientRef.current = new ModernSimulatorClient({
      apiBaseUrl,
      wsBaseUrl,
    });

    const client = clientRef.current;

    // Set up telemetry subscription
    client.subscribeTelemetry((data) => {
      addTelemetryData(data);
    });

    // Set up robot state subscription
    client.subscribeRobotState((data) => {
      console.log('Robot state update:', data);
      // Update robot positions in store
    });

    // Set up simulation state subscription
    client.subscribeSimulationState((data) => {
      console.log('Simulation state update:', data);
      // Update simulation state in store
    });

    return () => {
      if (client) {
        client.disconnectWebSocket();
      }
    };
  }, [apiBaseUrl, wsBaseUrl, addTelemetryData]);

  // Auto-connect if requested
  useEffect(() => {
    if (autoConnect && clientRef.current) {
      connectToBackend();
    }
  }, [autoConnect]);

  const connectToBackend = useCallback(async () => {
    if (!clientRef.current) return;

    try {
      // Check health first
      const health = await clientRef.current.checkHealth();
      console.log('✅ Backend health check:', health);

      // Connect WebSocket
      await clientRef.current.connectWebSocket();
      console.log('✅ Connected to Go backend successfully');

    } catch (error) {
      console.error('❌ Failed to connect to backend:', error);
      // Report error
      if (clientRef.current) {
        clientRef.current.reportError({
          type: 'connection_error',
          message: error instanceof Error ? error.message : 'Unknown error',
          context: 'initial_connection',
        });
      }
    }
  }, []);

  const disconnectFromBackend = useCallback(() => {
    if (clientRef.current) {
      clientRef.current.disconnectWebSocket();
    }
  }, []);

  const startSimulationSession = useCallback(async () => {
    if (!clientRef.current) {
      throw new Error('Client not initialized');
    }

    try {
      const response = await clientRef.current.startSession({
        userId: 'student-user',
        projectData: {
          timestamp: Date.now(),
          mode: 'educational',
        },
      });

      console.log('✅ Simulation session started:', response);
      startSimulation();

      return response;
    } catch (error) {
      console.error('❌ Failed to start simulation:', error);
      if (clientRef.current) {
        clientRef.current.reportError({
          type: 'simulation_start_error',
          message: error instanceof Error ? error.message : 'Unknown error',
        });
      }
      throw error;
    }
  }, [startSimulation]);

  const stopSimulationSession = useCallback(async (sessionId: string) => {
    if (!clientRef.current) {
      throw new Error('Client not initialized');
    }

    try {
      const response = await clientRef.current.stopSession(sessionId);
      console.log('✅ Simulation session stopped:', response);
      stopSimulation();

      return response;
    } catch (error) {
      console.error('❌ Failed to stop simulation:', error);
      throw error;
    }
  }, [stopSimulation]);

  const pauseSimulationSession = useCallback(async (sessionId: string) => {
    if (!clientRef.current) {
      throw new Error('Client not initialized');
    }

    try {
      if (simulation.isPaused) {
        await clientRef.current.resumeSimulation(sessionId);
      } else {
        await clientRef.current.pauseSimulation(sessionId);
      }
      pauseSimulation();
    } catch (error) {
      console.error('❌ Failed to pause/resume simulation:', error);
      throw error;
    }
  }, [simulation.isPaused, pauseSimulation]);

  const controlRobot = useCallback(async (robotId: string, controls: { forward: number; turn: number }) => {
    if (!clientRef.current) {
      throw new Error('Client not initialized');
    }

    try {
      await clientRef.current.controlRobot(robotId, controls);
    } catch (error) {
      console.error('❌ Failed to control robot:', error);
      throw error;
    }
  }, []);

  const checkBackendHealth = useCallback(async () => {
    if (!clientRef.current) {
      throw new Error('Client not initialized');
    }

    try {
      const health = await clientRef.current.checkHealth();
      return health;
    } catch (error) {
      console.error('❌ Backend health check failed:', error);
      throw error;
    }
  }, []);

  const getConnectionState = useCallback(() => {
    if (!clientRef.current) return 'disconnected';
    return clientRef.current.getConnectionState();
  }, []);

  const isConnected = useCallback(() => {
    if (!clientRef.current) return false;
    return clientRef.current.isConnected();
  }, []);

  return {
    // Connection management
    connectToBackend,
    disconnectFromBackend,
    isConnected,
    getConnectionState,
    checkBackendHealth,

    // Simulation control
    startSimulationSession,
    stopSimulationSession,
    pauseSimulationSession,

    // Robot control
    controlRobot,

    // Direct client access if needed
    client: clientRef.current,
  };
}