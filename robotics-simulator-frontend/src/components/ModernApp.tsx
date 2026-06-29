import React from 'react';
import { MainLayout } from './layout';
import { ThemeProvider } from './providers/ThemeProvider';
import { useAppStore } from '../store/appStore';
import { useSimulatorConnection } from '../hooks/useSimulatorConnection';
import { TelemetryDashboard } from './telemetry/TelemetryDashboard';
import {
  PlayIcon,
  PauseIcon,
  StopIcon,
  CameraIcon,
  VideoCameraIcon,
  ArrowPathIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
  RocketLaunchIcon,
  BookOpenIcon,
  CogIcon,
  WrenchScrewdriverIcon,
} from '@heroicons/react/24/outline';
import {
  PlayIcon as PlayIconSolid,
  PauseIcon as PauseIconSolid,
  StopIcon as StopIconSolid,
} from '@heroicons/react/24/solid';

export function ModernApp() {
  const { ui } = useAppStore();

  // Connect to Go backend
  const {
    connectToBackend,
    isConnected,
    getConnectionState,
    startSimulationSession,
    stopSimulationSession,
    pauseSimulationSession,
    controlRobot,
    checkBackendHealth,
  } = useSimulatorConnection({
    autoConnect: true,
    apiBaseUrl: 'http://localhost:3000/api',
    wsBaseUrl: 'ws://localhost:3000/ws',
  });

  return (
    <ThemeProvider>
      <MainLayout
        leftSidebar={
          ui.activeTab === 'simulation' ? (
            <SimulationSidebar
              onStartSession={startSimulationSession}
              onStopSession={stopSimulationSession}
              onPauseSession={pauseSimulationSession}
              isConnected={isConnected()}
              connectionState={getConnectionState()}
            />
          ) : (
            <BuilderSidebar />
          )
        }
        rightSidebar={<InspectorSidebar />}
      >
        {ui.activeTab === 'simulation' ? (
          <SimulationWorkspace
            onControlRobot={controlRobot}
            isConnected={isConnected()}
          />
        ) : (
          <RobotBuilderWorkspace />
        )}
      </MainLayout>
    </ThemeProvider>
  );
}

// Updated components with backend integration
interface SimulationSidebarProps {
  onStartSession: () => Promise<any>;
  onStopSession: (sessionId: string) => Promise<any>;
  onPauseSession: (sessionId: string) => Promise<any>;
  isConnected: boolean;
  connectionState: string;
}

function SimulationSidebar({
  onStartSession,
  onStopSession,
  onPauseSession,
  isConnected,
  connectionState,
}: SimulationSidebarProps) {
  const { simulation } = useAppStore();
  const [currentSessionId, setCurrentSessionId] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);

  const handleStartSession = async () => {
    setIsLoading(true);
    try {
      const response = await onStartSession();
      setCurrentSessionId(response.sessionId);
      console.log('✅ Session started:', response);
    } catch (error) {
      console.error('❌ Failed to start session:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStopSession = async () => {
    if (!currentSessionId) return;

    setIsLoading(true);
    try {
      await onStopSession(currentSessionId);
      setCurrentSessionId(null);
      console.log('✅ Session stopped');
    } catch (error) {
      console.error('❌ Failed to stop session:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePauseSession = async () => {
    if (!currentSessionId) return;

    setIsLoading(true);
    try {
      await onPauseSession(currentSessionId);
      console.log('✅ Session paused/resumed');
    } catch (error) {
      console.error('❌ Failed to pause session:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Connection Status */}
      <div className="panel">
        <div className="panel-header">
          <h3 className="panel-title">Backend Connection</h3>
        </div>
        <div className="panel-content">
          <div className="flex items-center justify-between">
            <span className="text-sm">Status:</span>
            <div className="flex items-center space-x-2">
              <div className={`w-2 h-2 rounded-full ${
                isConnected ? 'bg-success-500' : 'bg-error-500'
              }`} />
              <span className="text-sm capitalize">{connectionState}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Session Control Panel */}
      <div className="panel">
        <div className="panel-header">
          <h3 className="panel-title">Session Control</h3>
        </div>
        <div className="panel-content">
          <div className="space-y-4">
            {/* Session Info */}
            <div className="grid grid-cols-2 gap-3">
              <div className="text-center p-3 bg-surface-50 dark:bg-surface-800 rounded-lg">
                <div className="text-lg font-bold text-primary-600">
                  {simulation.currentTime.toFixed(1)}s
                </div>
                <div className="text-xs text-surface-500">Time</div>
              </div>
              <div className="text-center p-3 bg-surface-50 dark:bg-surface-800 rounded-lg">
                <div className="text-lg font-bold text-primary-600">
                  {simulation.timeScale}x
                </div>
                <div className="text-xs text-surface-500">Speed</div>
              </div>
            </div>

            {/* Session ID Display */}
            {currentSessionId && (
              <div className="text-xs text-surface-500 bg-surface-50 dark:bg-surface-800 p-2 rounded font-mono">
                Session: {currentSessionId}
              </div>
            )}

            {/* Control Buttons */}
            <div className="space-y-2">
              {!currentSessionId ? (
                <button
                  onClick={handleStartSession}
                  disabled={!isConnected || isLoading}
                  className="btn btn-success w-full"
                >
                  {isLoading ? (
                    <div className="spinner mr-2" />
                  ) : (
                    <PlayIconSolid className="w-4 h-4 mr-2" />
                  )}
                  Start Simulation
                </button>
              ) : (
                <div className="space-y-2">
                  <button
                    onClick={handlePauseSession}
                    disabled={isLoading}
                    className="btn btn-warning w-full"
                  >
                    {simulation.isPaused ? (
                      <PlayIconSolid className="w-4 h-4 mr-2" />
                    ) : (
                      <PauseIconSolid className="w-4 h-4 mr-2" />
                    )}
                    {simulation.isPaused ? 'Resume' : 'Pause'}
                  </button>
                  <button
                    onClick={handleStopSession}
                    disabled={isLoading}
                    className="btn btn-error w-full"
                  >
                    <StopIconSolid className="w-4 h-4 mr-2" />
                    Stop Session
                  </button>
                </div>
              )}

              {!isConnected && (
                <div className="text-xs text-error-600 text-center">
                  Backend not connected. Please check if the Go server is running on port 3000.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Real-time Telemetry */}
      {currentSessionId && isConnected && (
        <TelemetryDashboard />
      )}
    </div>
  );
}

function BuilderSidebar() {
  return (
    <div className="space-y-4">
      {/* Component Library */}
      <div className="panel">
        <div className="panel-header">
          <h3 className="panel-title">Component Library</h3>
        </div>
        <div className="panel-content">
          <div className="grid grid-cols-2 gap-2">
            {['Chassis', 'Motors', 'Sensors', 'Controllers', 'Grippers', 'Accessories'].map((category) => (
              <button
                key={category}
                className="p-3 text-sm border border-surface-200 dark:border-surface-700 rounded-lg hover:bg-surface-50 dark:hover:bg-surface-800 transition-colors"
              >
                {category}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Build Settings */}
      <div className="panel">
        <div className="panel-header">
          <h3 className="panel-title">Build Settings</h3>
        </div>
        <div className="panel-content">
          <div className="space-y-3">
            <label className="flex items-center">
              <input type="checkbox" className="rounded" defaultChecked />
              <span className="ml-2 text-sm">Snap to Grid</span>
            </label>
            <div>
              <label className="form-label">Grid Size</label>
              <input
                type="range"
                min="10"
                max="50"
                defaultValue="20"
                className="w-full"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function InspectorSidebar() {
  const { ui } = useAppStore();

  return (
    <div className="space-y-4">
      <div className="panel">
        <div className="panel-header">
          <h3 className="panel-title">Properties</h3>
        </div>
        <div className="panel-content">
          {ui.selectedRobot || ui.selectedComponent ? (
            <div className="space-y-3">
              <div>
                <label className="form-label">Name</label>
                <input type="text" className="form-input" defaultValue="Robot 1" />
              </div>
              <div>
                <label className="form-label">Position X</label>
                <input type="number" className="form-input" defaultValue="0" />
              </div>
              <div>
                <label className="form-label">Position Y</label>
                <input type="number" className="form-input" defaultValue="0" />
              </div>
            </div>
          ) : (
            <div className="text-sm text-surface-500">
              Select an object to view its properties
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface SimulationWorkspaceProps {
  onControlRobot: (robotId: string, controls: { forward: number; turn: number }) => Promise<void>;
  isConnected: boolean;
}

function SimulationWorkspace({ onControlRobot, isConnected }: SimulationWorkspaceProps) {
  const { simulation } = useAppStore();

  return (
    <div className="flex-1 flex flex-col">
      {/* Toolbar */}
      <div className="h-12 bg-surface-50 dark:bg-surface-800 border-b border-surface-200 dark:border-surface-700 flex items-center px-4 space-x-3">
        <button className="btn btn-secondary btn-sm">
          <ArrowPathIcon className="w-4 h-4 mr-1" />
          Reset View
        </button>
        <button className="btn btn-secondary btn-sm">
          <CameraIcon className="w-4 h-4 mr-1" />
          Screenshot
        </button>
        <button className="btn btn-secondary btn-sm">
          <VideoCameraIcon className="w-4 h-4 mr-1" />
          Record
        </button>
        <div className="flex-1" />
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 text-sm text-surface-500">
            {isConnected ? (
              simulation.isRunning ? (
                <>
                  <CheckCircleIcon className="w-4 h-4 text-success-500" />
                  <span>Simulation Running</span>
                </>
              ) : (
                <>
                  <PauseIcon className="w-4 h-4 text-warning-500" />
                  <span>Ready</span>
                </>
              )
            ) : (
              <>
                <XCircleIcon className="w-4 h-4 text-error-500" />
                <span>Backend Disconnected</span>
              </>
            )}
          </div>
          {simulation.isRunning && (
            <div className="text-xs text-surface-400">
              {simulation.currentTime.toFixed(1)}s
            </div>
          )}
        </div>
      </div>

      {/* 3D Viewport */}
      <div className="flex-1 bg-gradient-to-br from-surface-900 to-surface-800 relative">
        {/* Connection Status Overlay */}
        {!isConnected && (
          <div className="absolute top-4 left-4 right-4 bg-error-600 text-white p-3 rounded-lg flex items-center space-x-3">
            <ExclamationTriangleIcon className="w-6 h-6 flex-shrink-0" />
            <div>
              <div className="font-semibold">Backend Not Connected</div>
              <div className="text-sm opacity-90">
                Make sure the Go server is running on localhost:3000
              </div>
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className="absolute inset-0 flex items-center justify-center text-surface-400">
          <div className="text-center">
            <div className="mb-6">
              <WrenchScrewdriverIcon className="w-24 h-24 mx-auto text-surface-600" />
            </div>
            <div className="text-xl font-semibold mb-2">
              3D Simulation Environment
            </div>
            <div className="text-sm mb-4 max-w-md">
              {isConnected ?
                (simulation.isRunning ?
                  'Simulation is running - robot data will appear here' :
                  'Connected to Go backend - start a simulation to begin'
                ) :
                'Waiting for backend connection...'
              }
            </div>

            {/* Quick Actions */}
            {isConnected && !simulation.isRunning && (
              <div className="flex justify-center space-x-3 mt-6">
                <button className="btn btn-primary">
                  <RocketLaunchIcon className="w-4 h-4 mr-2" />
                  Quick Start
                </button>
                <button className="btn btn-secondary">
                  <BookOpenIcon className="w-4 h-4 mr-2" />
                  Tutorial
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Debug Info Overlay (development only) */}
        {process.env.NODE_ENV === 'development' && (
          <div className="absolute bottom-4 left-4 bg-black/80 text-white p-3 rounded text-xs font-mono">
            <div className="flex items-center space-x-2">
              <span>Backend:</span>
              {isConnected ? (
                <CheckCircleIcon className="w-3 h-3 text-success-400" />
              ) : (
                <XCircleIcon className="w-3 h-3 text-error-400" />
              )}
              <span>{isConnected ? 'Connected' : 'Disconnected'}</span>
            </div>
            <div className="flex items-center space-x-2">
              <span>Simulation:</span>
              {simulation.isRunning ? (
                <PlayIcon className="w-3 h-3 text-success-400" />
              ) : (
                <StopIcon className="w-3 h-3 text-surface-400" />
              )}
              <span>{simulation.isRunning ? 'Running' : 'Stopped'}</span>
            </div>
            <div>Time: {simulation.currentTime.toFixed(1)}s</div>
            <div>Scale: {simulation.timeScale}x</div>
          </div>
        )}
      </div>
    </div>
  );
}

function RobotBuilderWorkspace() {
  return (
    <div className="flex-1 flex flex-col">
      {/* Toolbar */}
      <div className="h-12 bg-surface-50 dark:bg-surface-800 border-b border-surface-200 dark:border-surface-700 flex items-center px-4 space-x-3">
        <button className="btn btn-success btn-sm">
          <PlayIcon className="w-4 h-4 mr-1" />
          New Build
        </button>
        <button className="btn btn-secondary btn-sm">Save Build</button>
        <button className="btn btn-secondary btn-sm">Load Build</button>
        <div className="flex-1" />
        <button className="btn btn-primary btn-sm">Test Robot</button>
      </div>

      {/* Builder Canvas */}
      <div className="flex-1 bg-surface-50 dark:bg-surface-900 relative overflow-hidden">
        <div className="absolute inset-0 flex items-center justify-center text-surface-400">
          <div className="text-center">
            <div className="mb-6">
              <CogIcon className="w-24 h-24 mx-auto text-surface-600" />
            </div>
            <div className="text-xl font-semibold mb-2">Robot Builder</div>
            <div className="text-sm">Drag components from the sidebar to build your robot</div>
          </div>
        </div>

        {/* Grid overlay */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          <defs>
            <pattern
              id="grid"
              width="20"
              height="20"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 20 0 L 0 0 0 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.5"
                className="text-surface-300 dark:text-surface-700"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
      </div>
    </div>
  );
}