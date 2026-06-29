import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { Robot } from '../types/Robot';

export type Theme = 'light' | 'dark';
export type AppMode = 'simulation' | 'builder';

export interface TelemetryData {
  timestamp: number;
  robotId: string;
  speed: number;
  batteryLevel: number;
  sensorData: Record<string, number>;
  motorLoad: number[];
  position: { x: number; y: number; z: number };
}

export interface RobotComponent {
  id: string;
  type: 'chassis' | 'motor' | 'sensor' | 'controller' | 'gripper' | 'accessory';
  name: string;
  description: string;
  category: string;
  properties: Record<string, any>;
  connectionPoints: ConnectionPoint[];
  icon?: string;
  cost?: number;
}

export interface ConnectionPoint {
  id: string;
  type: 'input' | 'output' | 'bidirectional';
  dataType: 'power' | 'data' | 'mechanical';
  position: { x: number; y: number };
}

export interface RobotBuild {
  id: string;
  name: string;
  components: RobotComponent[];
  connections: Connection[];
  configuration: Record<string, any>;
  isValid: boolean;
  validationErrors: string[];
}

export interface Connection {
  id: string;
  fromComponent: string;
  fromPort: string;
  toComponent: string;
  toPort: string;
}

export interface UIState {
  sidebarCollapsed: boolean;
  inspectorCollapsed: boolean;
  activeTab: AppMode;
  selectedRobot: string | null;
  selectedComponent: string | null;
  panelStates: Record<string, boolean>;
}

export interface SimulationState {
  isRunning: boolean;
  isPaused: boolean;
  currentTime: number;
  timeScale: number;
  robots: Robot[];
  telemetryData: TelemetryData[];
  environmentObjects: any[];
  cameraSettings: {
    position: { x: number; y: number; z: number };
    target: { x: number; y: number; z: number };
    mode: 'orbit' | 'first-person' | 'follow';
  };
}

export interface BuilderState {
  currentBuild: RobotBuild | null;
  availableComponents: RobotComponent[];
  componentLibraryFilter: string;
  selectedCategory: string;
  draggedComponent: RobotComponent | null;
  snapToGrid: boolean;
  gridSize: number;
}

export interface AppState {
  // Theme and UI
  theme: Theme;
  ui: UIState;

  // Simulation
  simulation: SimulationState;

  // Robot Builder
  builder: BuilderState;

  // Actions
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;

  // UI Actions
  toggleSidebar: () => void;
  toggleInspector: () => void;
  setActiveTab: (tab: AppMode) => void;
  setSelectedRobot: (robotId: string | null) => void;
  setSelectedComponent: (componentId: string | null) => void;
  togglePanel: (panelId: string) => void;

  // Simulation Actions
  startSimulation: () => void;
  pauseSimulation: () => void;
  stopSimulation: () => void;
  resetSimulation: () => void;
  setTimeScale: (scale: number) => void;
  addTelemetryData: (data: TelemetryData) => void;
  updateCameraSettings: (settings: Partial<SimulationState['cameraSettings']>) => void;

  // Builder Actions
  setCurrentBuild: (build: RobotBuild | null) => void;
  addComponentToBuild: (component: RobotComponent, position: { x: number; y: number }) => void;
  removeComponentFromBuild: (componentId: string) => void;
  updateComponentProperties: (componentId: string, properties: Record<string, any>) => void;
  createConnection: (connection: Connection) => void;
  removeConnection: (connectionId: string) => void;
  setDraggedComponent: (component: RobotComponent | null) => void;
  validateBuild: () => void;
  saveBuild: () => void;
  loadBuild: (buildId: string) => void;
}

const initialUIState: UIState = {
  sidebarCollapsed: false,
  inspectorCollapsed: false,
  activeTab: 'simulation',
  selectedRobot: null,
  selectedComponent: null,
  panelStates: {
    sessionControl: true,
    robotLibrary: true,
    robotControls: true,
    telemetry: true,
    properties: true,
  },
};

const initialSimulationState: SimulationState = {
  isRunning: false,
  isPaused: false,
  currentTime: 0,
  timeScale: 1,
  robots: [],
  telemetryData: [],
  environmentObjects: [],
  cameraSettings: {
    position: { x: 15, y: 10, z: 15 },
    target: { x: 0, y: 0, z: 0 },
    mode: 'orbit',
  },
};

const initialBuilderState: BuilderState = {
  currentBuild: null,
  availableComponents: [],
  componentLibraryFilter: '',
  selectedCategory: 'all',
  draggedComponent: null,
  snapToGrid: true,
  gridSize: 20,
};

export const useAppStore = create<AppState>()(
  subscribeWithSelector((set, get) => ({
    // Initial state
    theme: (localStorage.getItem('theme') as Theme) || 'dark',
    ui: initialUIState,
    simulation: initialSimulationState,
    builder: initialBuilderState,

    // Theme actions
    setTheme: (theme) => {
      localStorage.setItem('theme', theme);
      document.documentElement.classList.toggle('dark', theme === 'dark');
      set({ theme });
    },

    toggleTheme: () => {
      const currentTheme = get().theme;
      const newTheme = currentTheme === 'light' ? 'dark' : 'light';
      get().setTheme(newTheme);
    },

    // UI actions
    toggleSidebar: () => {
      set((state) => ({
        ui: { ...state.ui, sidebarCollapsed: !state.ui.sidebarCollapsed },
      }));
    },

    toggleInspector: () => {
      set((state) => ({
        ui: { ...state.ui, inspectorCollapsed: !state.ui.inspectorCollapsed },
      }));
    },

    setActiveTab: (tab) => {
      set((state) => ({
        ui: { ...state.ui, activeTab: tab },
      }));
    },

    setSelectedRobot: (robotId) => {
      set((state) => ({
        ui: { ...state.ui, selectedRobot: robotId },
      }));
    },

    setSelectedComponent: (componentId) => {
      set((state) => ({
        ui: { ...state.ui, selectedComponent: componentId },
      }));
    },

    togglePanel: (panelId) => {
      set((state) => ({
        ui: {
          ...state.ui,
          panelStates: {
            ...state.ui.panelStates,
            [panelId]: !state.ui.panelStates[panelId],
          },
        },
      }));
    },

    // Simulation actions
    startSimulation: () => {
      set((state) => ({
        simulation: { ...state.simulation, isRunning: true, isPaused: false },
      }));
    },

    pauseSimulation: () => {
      set((state) => ({
        simulation: { ...state.simulation, isPaused: !state.simulation.isPaused },
      }));
    },

    stopSimulation: () => {
      set((state) => ({
        simulation: {
          ...state.simulation,
          isRunning: false,
          isPaused: false,
          currentTime: 0,
          telemetryData: [],
        },
      }));
    },

    resetSimulation: () => {
      set((state) => ({
        simulation: {
          ...state.simulation,
          currentTime: 0,
          telemetryData: [],
        },
      }));
    },

    setTimeScale: (scale) => {
      set((state) => ({
        simulation: { ...state.simulation, timeScale: scale },
      }));
    },

    addTelemetryData: (data) => {
      set((state) => ({
        simulation: {
          ...state.simulation,
          telemetryData: [...state.simulation.telemetryData.slice(-1000), data], // Keep last 1000 entries
        },
      }));
    },

    updateCameraSettings: (settings) => {
      set((state) => ({
        simulation: {
          ...state.simulation,
          cameraSettings: { ...state.simulation.cameraSettings, ...settings },
        },
      }));
    },

    // Builder actions
    setCurrentBuild: (build) => {
      set((state) => ({
        builder: { ...state.builder, currentBuild: build },
      }));
    },

    addComponentToBuild: (component, position) => {
      const build = get().builder.currentBuild;
      if (!build) return;

      const newComponent = {
        ...component,
        id: `${component.id}-${Date.now()}`,
        properties: {
          ...component.properties,
          position,
        },
      };

      const updatedBuild = {
        ...build,
        components: [...build.components, newComponent],
        isValid: false,
      };

      set((state) => ({
        builder: { ...state.builder, currentBuild: updatedBuild },
      }));

      get().validateBuild();
    },

    removeComponentFromBuild: (componentId) => {
      const build = get().builder.currentBuild;
      if (!build) return;

      const updatedBuild = {
        ...build,
        components: build.components.filter((c) => c.id !== componentId),
        connections: build.connections.filter(
          (conn) => conn.fromComponent !== componentId && conn.toComponent !== componentId
        ),
        isValid: false,
      };

      set((state) => ({
        builder: { ...state.builder, currentBuild: updatedBuild },
      }));

      get().validateBuild();
    },

    updateComponentProperties: (componentId, properties) => {
      const build = get().builder.currentBuild;
      if (!build) return;

      const updatedBuild = {
        ...build,
        components: build.components.map((c) =>
          c.id === componentId
            ? { ...c, properties: { ...c.properties, ...properties } }
            : c
        ),
        isValid: false,
      };

      set((state) => ({
        builder: { ...state.builder, currentBuild: updatedBuild },
      }));

      get().validateBuild();
    },

    createConnection: (connection) => {
      const build = get().builder.currentBuild;
      if (!build) return;

      const updatedBuild = {
        ...build,
        connections: [...build.connections, connection],
        isValid: false,
      };

      set((state) => ({
        builder: { ...state.builder, currentBuild: updatedBuild },
      }));

      get().validateBuild();
    },

    removeConnection: (connectionId) => {
      const build = get().builder.currentBuild;
      if (!build) return;

      const updatedBuild = {
        ...build,
        connections: build.connections.filter((c) => c.id !== connectionId),
        isValid: false,
      };

      set((state) => ({
        builder: { ...state.builder, currentBuild: updatedBuild },
      }));

      get().validateBuild();
    },

    setDraggedComponent: (component) => {
      set((state) => ({
        builder: { ...state.builder, draggedComponent: component },
      }));
    },

    validateBuild: () => {
      const build = get().builder.currentBuild;
      if (!build) return;

      const errors: string[] = [];

      // Basic validation rules
      if (build.components.length === 0) {
        errors.push('Build must have at least one component');
      }

      const hasController = build.components.some((c) => c.type === 'controller');
      if (!hasController) {
        errors.push('Build must have a controller');
      }

      const hasChassis = build.components.some((c) => c.type === 'chassis');
      if (!hasChassis) {
        errors.push('Build must have a chassis');
      }

      // Check for unconnected components
      const connectedComponents = new Set();
      build.connections.forEach((conn) => {
        connectedComponents.add(conn.fromComponent);
        connectedComponents.add(conn.toComponent);
      });

      build.components.forEach((component) => {
        if (component.type !== 'chassis' && !connectedComponents.has(component.id)) {
          errors.push(`Component ${component.name} is not connected`);
        }
      });

      const isValid = errors.length === 0;

      const updatedBuild = {
        ...build,
        isValid,
        validationErrors: errors,
      };

      set((state) => ({
        builder: { ...state.builder, currentBuild: updatedBuild },
      }));
    },

    saveBuild: () => {
      const build = get().builder.currentBuild;
      if (!build) return;

      // Save to localStorage for now
      const savedBuilds = JSON.parse(localStorage.getItem('robotBuilds') || '[]');
      const existingIndex = savedBuilds.findIndex((b: RobotBuild) => b.id === build.id);

      if (existingIndex >= 0) {
        savedBuilds[existingIndex] = build;
      } else {
        savedBuilds.push(build);
      }

      localStorage.setItem('robotBuilds', JSON.stringify(savedBuilds));
    },

    loadBuild: (buildId) => {
      const savedBuilds = JSON.parse(localStorage.getItem('robotBuilds') || '[]');
      const build = savedBuilds.find((b: RobotBuild) => b.id === buildId);

      if (build) {
        set((state) => ({
          builder: { ...state.builder, currentBuild: build },
        }));
      }
    },
  }))
);

// Initialize theme on app start
const { theme, setTheme } = useAppStore.getState();
setTheme(theme);