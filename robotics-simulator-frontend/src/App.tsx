import React, { useState, useEffect, useCallback, useRef } from "react";
import * as THREE from "three";
import "./App.css";
import ThreeScene from "./components/ThreeScene";
import { PhysicsScene } from "./components/PhysicsScene";
import RobotControls from "./components/RobotControls";
import SimulatorClient from "./services/SimulatorClient";
import { RobotBuilder } from "./components/robotBuilder/RobotBuilder";
import { RobotDesign } from "./services/adapters/BackendAdapter";
import { CodeEditor } from "./components/CodeEditor";
import { pythonExecutor, RobotCommand } from "./services/PythonExecutor";
import {
  SimulatorSession,
  SessionStatus,
  SimulationState,
  RobotState,
} from "./proto/sim";
import { Robot } from "./types/Robot";
import {
  CpuChipIcon,
  ArrowPathIcon,
  ListBulletIcon,
  WrenchScrewdriverIcon,
  PlayIcon,
  StopIcon,
  RocketLaunchIcon,
  PlusIcon,
  BeakerIcon,
  EyeIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  CogIcon,
  CameraIcon,
  CpuChipIcon as ProcessorIcon,
  MapPinIcon as CompassIcon,
  HandRaisedIcon,
  SpeakerWaveIcon,
  MagnifyingGlassIcon,
} from "@heroicons/react/24/outline";

// Connection status enum
enum ConnectionStatus {
  DISCONNECTED = "disconnected",
  CONNECTING = "connecting",
  CONNECTED = "connected",
  ERROR = "error",
}

// UI Panel visibility states
interface PanelState {
  sidebar: boolean;
  inspector: boolean;
  sessionPanel: boolean;
  robotPanel: boolean;
  controlsPanel: boolean;
}

// Application views
enum AppView {
  SIMULATION = "simulation",
  ROBOT_BUILDER = "robot_builder",
}

function App() {
  // Client and connection state
  const [client] = useState(
    () => new SimulatorClient("http://localhost:8081", "http://localhost:8081"),
  );
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(
    ConnectionStatus.DISCONNECTED,
  );
  const [connectionError, setConnectionError] = useState<string>("");

  // Session state
  const [session, setSession] = useState<SimulatorSession | null>(null);
  const [sessionStatus, setSessionStatus] = useState<SessionStatus | null>(
    null,
  );
  const [simulationState, setSimulationState] =
    useState<SimulationState | null>(null);

  // Robot state for Three.js scene
  const [robots, setRobots] = useState<Robot[]>([]);
  const [designedRobots, setDesignedRobots] = useState<Robot[]>([]);
  const [selectedRobotId, setSelectedRobotId] = useState<string>("");

  // Code execution state
  const [isCodeRunning, setIsCodeRunning] = useState(false);

  // Robot velocity state for physics control
  const [robotVelocities, setRobotVelocities] = useState<
    Map<string, { forward: number; turn: number }>
  >(new Map());

  // Use physics engine flag
  const [usePhysics, setUsePhysics] = useState(true);

  // Utility function to convert RobotDesign to Robot for 3D rendering
  const convertRobotDesignToRobot = useCallback(
    (robotDesign: RobotDesign): Robot => {
      // Map PartType to RobotComponent type
      const mapPartTypeToComponentType = (
        partType: string,
      ): "chassis" | "wheel" | "sensor" | "motor" | "arm" => {
        if (partType === "chassis") return "chassis";
        if (partType === "wheel") return "wheel";
        if (partType === "motor") return "motor";
        if (partType.startsWith("sensor_")) return "sensor";
        if (partType === "arm" || partType === "gripper") return "arm";
        return "chassis"; // default fallback
      };

      // Convert RobotDesign parts to RobotComponents
      const components = robotDesign.parts.map((part) => ({
        id: part.id,
        type: mapPartTypeToComponentType(String(part.type)),
        transform: {
          position: part.position,
          rotation: {
            w: 1,
            x: part.rotation.x,
            y: part.rotation.y,
            z: part.rotation.z,
          },
          scale: { x: 1, y: 1, z: 1 },
        },
        properties: part.parameters,
      }));

      // Calculate proper floor position based on robot parts
      // Chassis should be elevated to sit on wheels
      const hasChassis = robotDesign.parts.some(
        (p) => String(p.type) === "chassis",
      );
      const floorHeight = hasChassis ? 0.1 : 0.05; // Slightly above ground

      // Create initial transform with proper floor positioning
      const initialTransform = {
        position: { x: 0, y: floorHeight, z: 0 },
        rotation: { w: 1, x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
      };

      return {
        id: robotDesign.id,
        name: robotDesign.name,
        components,
        initial_transform: initialTransform,
        position: new THREE.Vector3(0, floorHeight, 0),
        rotation: new THREE.Euler(0, 0, 0),
      };
    },
    [],
  );

  // Handle robot design changes from Robot Builder
  const handleRobotDesignChange = useCallback(
    (robotDesign: RobotDesign | null) => {
      if (robotDesign && robotDesign.parts.length > 0) {
        const robot = convertRobotDesignToRobot(robotDesign);
        setDesignedRobots([robot]); // For now, support one designed robot
        console.log("Robot design converted for 3D rendering:", robot);
      } else {
        setDesignedRobots([]);
      }
    },
    [convertRobotDesignToRobot],
  );

  // Handle save robot from Robot Builder
  const handleSaveRobot = useCallback(
    (robotDesign: RobotDesign) => {
      console.log("💾 Saving robot to library:", robotDesign);

      // Save to localStorage
      const savedDesigns = JSON.parse(
        localStorage.getItem("robotDesigns") || "[]",
      );
      const existingIndex = savedDesigns.findIndex(
        (r: RobotDesign) => r.id === robotDesign.id,
      );

      if (existingIndex >= 0) {
        savedDesigns[existingIndex] = robotDesign;
      } else {
        savedDesigns.push(robotDesign);
      }

      localStorage.setItem("robotDesigns", JSON.stringify(savedDesigns));

      // Convert to Robot format for rendering
      const robot = convertRobotDesignToRobot(robotDesign);

      // Add to robots list
      setRobots((prev) => {
        const existingRobotIndex = prev.findIndex((r) => r.id === robot.id);
        if (existingRobotIndex >= 0) {
          const updated = [...prev];
          updated[existingRobotIndex] = robot;
          return updated;
        }
        return [...prev, robot];
      });

      alert(`✅ Robot "${robotDesign.name}" saved successfully!`);
    },
    [convertRobotDesignToRobot],
  );

  // Handle test robot from Robot Builder
  const handleTestRobot = useCallback(
    (robotDesign: RobotDesign) => {
      console.log("🧪 Testing robot:", robotDesign);

      // Save robot first
      handleSaveRobot(robotDesign);

      // Convert to Robot format
      const robot = convertRobotDesignToRobot(robotDesign);

      // Auto-select the robot
      setSelectedRobotId(robot.id);

      // Switch to simulation view
      setCurrentView(AppView.SIMULATION);

      console.log("✅ Switched to simulation view with robot:", robot.id);
    },
    [handleSaveRobot, convertRobotDesignToRobot],
  );

  // UI Panel states - for dynamic layout
  const [panels, setPanels] = useState<PanelState>({
    sidebar: true,
    inspector: true,
    sessionPanel: true,
    robotPanel: true,
    controlsPanel: true,
  });

  // Current view state
  const [currentView, setCurrentView] = useState<AppView>(AppView.SIMULATION);

  // Streaming cleanup functions
  const stateStreamCleanup = useRef<(() => void) | null>(null);
  const sensorStreamCleanup = useRef<(() => void) | null>(null);

  // Toggle panel visibility
  const togglePanel = useCallback((panelName: keyof PanelState) => {
    setPanels((prev) => ({
      ...prev,
      [panelName]: !prev[panelName],
    }));
  }, []);

  // Check connection to backend services
  const checkConnection = useCallback(async () => {
    setConnectionStatus(ConnectionStatus.CONNECTING);
    try {
      const gatewayHealthy = await client.ping();
      const engineHealthy = await client.pingEngine();

      if (gatewayHealthy && engineHealthy) {
        setConnectionStatus(ConnectionStatus.CONNECTED);
        setConnectionError("");
      } else {
        setConnectionStatus(ConnectionStatus.ERROR);
        setConnectionError(
          `Gateway: ${gatewayHealthy ? "OK" : "Error"}, Engine: ${engineHealthy ? "OK" : "Error"}`,
        );
      }
    } catch (error) {
      setConnectionStatus(ConnectionStatus.ERROR);
      setConnectionError(
        `Connection failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }, [client]);

  // Start a new simulation session
  const startSession = useCallback(async () => {
    try {
      setConnectionStatus(ConnectionStatus.CONNECTING);

      const sessionResponse = await client.createBasicSession("student_user");
      console.log("Session started:", sessionResponse);

      await client.loadWorld(client.getDefaultWorld());
      const defaultRobot = client.getDefaultRobot();
      await client.spawnRobot(defaultRobot);

      const currentSession = client.getCurrentSession();
      setSession(currentSession);

      // Add default robot to robots state for rendering
      const typedRobot: Robot = {
        ...defaultRobot,
        components: defaultRobot.components.map((comp) => ({
          ...comp,
          type:
            comp.type === "chassis" ||
            comp.type === "wheel" ||
            comp.type === "sensor" ||
            comp.type === "motor" ||
            comp.type === "arm"
              ? comp.type
              : "chassis",
        })),
      };
      setRobots([typedRobot]);

      // Auto-select robot - use default robot ID
      setSelectedRobotId(defaultRobot.id);
      console.log("Auto-selected robot:", defaultRobot.id);

      setConnectionStatus(ConnectionStatus.CONNECTED);
      startStreaming();
    } catch (error) {
      console.error("Failed to start session:", error);
      setConnectionStatus(ConnectionStatus.ERROR);
      setConnectionError(
        `Failed to start session: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }, [client]);

  // Stop the current session
  const stopSession = useCallback(async () => {
    try {
      if (stateStreamCleanup.current) {
        stateStreamCleanup.current();
        stateStreamCleanup.current = null;
      }
      if (sensorStreamCleanup.current) {
        sensorStreamCleanup.current();
        sensorStreamCleanup.current = null;
      }

      await client.stopSession();

      setSession(null);
      setSessionStatus(null);
      setSimulationState(null);
      setRobots([]);
      setSelectedRobotId("");
    } catch (error) {
      console.error("Failed to stop session:", error);
      setConnectionError(
        `Failed to stop session: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }, [client]);

  // Start streaming simulation data
  const startStreaming = useCallback(() => {
    if (!session) return;

    stateStreamCleanup.current = client.createStateStream(
      (state: SimulationState) => {
        setSimulationState(state);

        const updatedRobots: Robot[] = session.robots.map((robot) => {
          const physicsState = state.physics_states.find(
            (ps) => ps.object_id === robot.id,
          );
          if (physicsState) {
            return {
              id: robot.id,
              name: robot.name,
              components: robot.components,
              initial_transform: {
                position: robot.position,
                rotation: robot.rotation,
                scale: { x: 1, y: 1, z: 1 },
              },
              position: new THREE.Vector3(
                physicsState.transform.position.x,
                physicsState.transform.position.y,
                physicsState.transform.position.z,
              ),
              rotation: new THREE.Euler().setFromQuaternion(
                new THREE.Quaternion(
                  physicsState.transform.rotation.x,
                  physicsState.transform.rotation.y,
                  physicsState.transform.rotation.z,
                  physicsState.transform.rotation.w,
                ),
              ),
            } as Robot;
          }
          // Convert RobotState to Robot with default initial_transform
          return {
            id: robot.id,
            name: robot.name,
            components: robot.components,
            initial_transform: {
              position: robot.position,
              rotation: robot.rotation,
              scale: { x: 1, y: 1, z: 1 },
            },
            position: new THREE.Vector3(
              robot.position.x,
              robot.position.y,
              robot.position.z,
            ),
            rotation: new THREE.Euler().setFromQuaternion(
              new THREE.Quaternion(
                robot.rotation.x,
                robot.rotation.y,
                robot.rotation.z,
                robot.rotation.w,
              ),
            ),
          } as Robot;
        });

        setRobots(updatedRobots);
      },
    );

    sensorStreamCleanup.current = client.createSensorStream((frame) => {
      console.log("Sensor frame received:", frame.sensor_id, frame.mime);
    });
  }, [client, session]);

  // Control robot movement
  const controlRobot = useCallback(
    async (robotId: string, controls: { forward: number; turn: number }) => {
      try {
        await client.quickControlRobot(
          robotId,
          controls.forward,
          controls.turn,
        );
      } catch (error) {
        console.error("Failed to control robot:", error);
      }
    },
    [client],
  );

  // Execute Python code
  const executeCode = useCallback(
    async (code: string) => {
      if (!selectedRobotId) {
        alert("Select a robot first");
        return;
      }

      setIsCodeRunning(true);

      // Educational mode: local execution without backend
      const localMode = connectionStatus !== ConnectionStatus.CONNECTED;

      await pythonExecutor.execute(code, {
        robotId: selectedRobotId,
        onCommand: (cmd: RobotCommand) => {
          if (localMode && usePhysics) {
            // Physics mode: control robot via velocity
            setRobotVelocities((prev) => {
              const newVelocities = new Map(prev);

              if (cmd.type === "forward") {
                newVelocities.set(selectedRobotId, {
                  forward: cmd.value || 1.0,
                  turn: 0,
                });
              } else if (cmd.type === "backward") {
                newVelocities.set(selectedRobotId, {
                  forward: -(cmd.value || 1.0),
                  turn: 0,
                });
              } else if (cmd.type === "turn_left") {
                const current = newVelocities.get(selectedRobotId) || {
                  forward: 0,
                  turn: 0,
                };
                newVelocities.set(selectedRobotId, {
                  forward: current.forward,
                  turn: -(cmd.value || 90) / 90,
                });
              } else if (cmd.type === "turn_right") {
                const current = newVelocities.get(selectedRobotId) || {
                  forward: 0,
                  turn: 0,
                };
                newVelocities.set(selectedRobotId, {
                  forward: current.forward,
                  turn: (cmd.value || 90) / 90,
                });
              } else if (cmd.type === "stop") {
                newVelocities.set(selectedRobotId, { forward: 0, turn: 0 });
              }

              return newVelocities;
            });
          } else if (localMode) {
            // Non-physics mode: update robot position directly
            setRobots((prevRobots) => {
              return prevRobots.map((robot) => {
                if (robot.id !== selectedRobotId) return robot;

                const pos =
                  robot.position instanceof THREE.Vector3
                    ? robot.position.clone()
                    : new THREE.Vector3(
                        (robot.position as any)?.x || 0,
                        (robot.position as any)?.y || 0,
                        (robot.position as any)?.z || 0,
                      );
                const rot =
                  robot.rotation instanceof THREE.Euler
                    ? robot.rotation.clone()
                    : new THREE.Euler(
                        (robot.rotation as any)?.x || 0,
                        (robot.rotation as any)?.y || 0,
                        (robot.rotation as any)?.z || 0,
                      );

                if (cmd.type === "forward") {
                  const distance = (cmd.value || 1.0) * 0.5;
                  pos.z -= distance;
                  return { ...robot, position: pos, rotation: rot };
                } else if (cmd.type === "backward") {
                  const distance = (cmd.value || 1.0) * 0.5;
                  pos.z += distance;
                  return { ...robot, position: pos, rotation: rot };
                } else if (cmd.type === "turn_left") {
                  const angle = (cmd.value || 90) * (Math.PI / 180);
                  rot.y += angle;
                  return { ...robot, position: pos, rotation: rot };
                } else if (cmd.type === "turn_right") {
                  const angle = (cmd.value || 90) * (Math.PI / 180);
                  rot.y -= angle;
                  return { ...robot, position: pos, rotation: rot };
                }
                return robot;
              });
            });
          } else {
            // Backend mode: send control commands
            if (cmd.type === "forward") {
              controlRobot(selectedRobotId, {
                forward: cmd.value || 1.0,
                turn: 0,
              });
            } else if (cmd.type === "backward") {
              controlRobot(selectedRobotId, {
                forward: -(cmd.value || 1.0),
                turn: 0,
              });
            } else if (cmd.type === "turn_left") {
              controlRobot(selectedRobotId, {
                forward: 0,
                turn: -(cmd.value || 90) / 90,
              });
            } else if (cmd.type === "turn_right") {
              controlRobot(selectedRobotId, {
                forward: 0,
                turn: (cmd.value || 90) / 90,
              });
            } else if (cmd.type === "stop") {
              controlRobot(selectedRobotId, { forward: 0, turn: 0 });
            }
          }
        },
        onOutput: (line: string) => console.log("[Output]:", line),
        onError: (error: string) => console.error("[Error]:", error),
        onComplete: () => {
          setIsCodeRunning(false);
          // Stop robot movement when code completes
          if (usePhysics) {
            setRobotVelocities((prev) => {
              const newVelocities = new Map(prev);
              newVelocities.set(selectedRobotId, { forward: 0, turn: 0 });
              return newVelocities;
            });
          }
        },
      });
    },
    [selectedRobotId, controlRobot, connectionStatus, usePhysics],
  );

  const stopCode = useCallback(() => {
    pythonExecutor.stop();
    setIsCodeRunning(false);
  }, []);

  // Load saved robots from localStorage on mount
  // Don't auto-load all robots on mount - robots should only appear when explicitly tested
  // useEffect(() => {
  //   const loadSavedRobots = () => {
  //     try {
  //       const savedDesigns = JSON.parse(
  //         localStorage.getItem("robotDesigns") || "[]",
  //       ) as RobotDesign[];

  //       if (savedDesigns.length > 0) {
  //         const loadedRobots = savedDesigns.map(convertRobotDesignToRobot);
  //         setRobots(loadedRobots);
  //         console.log("✅ Loaded", loadedRobots.length, "robots from storage");

  //         // Auto-select first robot if none selected
  //         if (!selectedRobotId && loadedRobots.length > 0) {
  //           setSelectedRobotId(loadedRobots[0].id);
  //           console.log("Auto-selected robot:", loadedRobots[0].id);
  //         }
  //       }
  //     } catch (error) {
  //       console.error("Failed to load saved robots:", error);
  //     }
  //   };

  //   loadSavedRobots();
  // }, [convertRobotDesignToRobot, selectedRobotId]);

  // Initialize connection check on mount
  useEffect(() => {
    checkConnection();
  }, [checkConnection]);

  // Cleanup streams on unmount
  useEffect(() => {
    return () => {
      if (stateStreamCleanup.current) {
        stateStreamCleanup.current();
      }
      if (sensorStreamCleanup.current) {
        sensorStreamCleanup.current();
      }
    };
  }, []);

  return (
    <div className="App">
      {/* Top Header */}
      <header className="header">
        <div className="header-left">
          <div className="header-title">
            <RocketLaunchIcon className="inline w-6 h-6 mr-2" />
            Virtual Robotics Simulator
          </div>
          <div className="connection-status">
            <div className={`status-dot ${connectionStatus}`}></div>
            <span>
              {connectionStatus === ConnectionStatus.CONNECTED && "Connected"}
              {connectionStatus === ConnectionStatus.CONNECTING &&
                "Connecting..."}
              {connectionStatus === ConnectionStatus.DISCONNECTED &&
                "Disconnected"}
              {connectionStatus === ConnectionStatus.ERROR &&
                "Connection Error"}
            </span>
          </div>
        </div>

        <div className="header-controls">
          {/* View Toggle Tabs */}
          <div className="view-tabs">
            <button
              className={`btn tab ${currentView === AppView.SIMULATION ? "active" : "secondary"}`}
              onClick={() => setCurrentView(AppView.SIMULATION)}
              title="Simulation View"
            >
              <RocketLaunchIcon className="w-4 h-4 mr-1" />
              Simulation
            </button>
            <button
              className={`btn tab ${currentView === AppView.ROBOT_BUILDER ? "active" : "secondary"}`}
              onClick={() => setCurrentView(AppView.ROBOT_BUILDER)}
              title="Robot Builder View"
            >
              <PlusIcon className="w-4 h-4 mr-1" />
              Robot Builder
            </button>
          </div>

          {currentView === AppView.SIMULATION && (
            <>
              <button
                className="btn secondary"
                onClick={() => togglePanel("sidebar")}
                title="Toggle Components Panel"
              >
                <ListBulletIcon className="w-5 h-5" />
              </button>
              <button
                className="btn secondary"
                onClick={() => togglePanel("inspector")}
                title="Toggle Inspector Panel"
              >
                <WrenchScrewdriverIcon className="w-5 h-5" />
              </button>
              <button
                className="btn secondary"
                onClick={checkConnection}
                title="Refresh Connection"
              >
                <ArrowPathIcon className="w-5 h-5" />
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Layout */}
      <div className="main-layout">
        {currentView === AppView.ROBOT_BUILDER ? (
          /* Robot Builder View */
          <div className="robot-builder-container">
            <RobotBuilder
              onRobotDesignChange={handleRobotDesignChange}
              onSave={handleSaveRobot}
              onTest={handleTestRobot}
            />
          </div>
        ) : (
          <>
            {/* Left Sidebar - Robot Components & Session */}
            <aside className={`sidebar ${!panels.sidebar ? "collapsed" : ""}`}>
              <div className="sidebar-header">
                <span style={{ opacity: panels.sidebar ? 1 : 0 }}>
                  Components
                </span>
                <button
                  className="sidebar-toggle"
                  onClick={() => togglePanel("sidebar")}
                  title={panels.sidebar ? "Collapse Sidebar" : "Expand Sidebar"}
                >
                  {panels.sidebar ? (
                    <ChevronLeftIcon className="w-4 h-4" />
                  ) : (
                    <ChevronRightIcon className="w-4 h-4" />
                  )}
                </button>
              </div>

              <div className="sidebar-content">
                {panels.sidebar && (
                  <>
                    {/* Session Control Panel */}
                    <div
                      className={`panel ${!panels.sessionPanel ? "collapsed" : ""}`}
                    >
                      <div
                        className="panel-header"
                        onClick={() => togglePanel("sessionPanel")}
                      >
                        <div className="panel-title">
                          <CogIcon className="inline w-4 h-4 mr-2" />
                          Session Control
                        </div>
                        <button className="panel-toggle">
                          <ChevronDownIcon className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="panel-content">
                        {!session ? (
                          <div>
                            <button
                              onClick={startSession}
                              disabled={
                                connectionStatus !== ConnectionStatus.CONNECTED
                              }
                              className="btn success"
                              style={{ width: "100%", marginBottom: "12px" }}
                            >
                              <PlayIcon className="inline w-4 h-4 mr-2" />
                              Start Simulation
                            </button>
                            <button
                              onClick={checkConnection}
                              className="btn secondary"
                              style={{ width: "100%" }}
                            >
                              <ArrowPathIcon className="inline w-4 h-4 mr-2" />
                              Check Connection
                            </button>
                          </div>
                        ) : (
                          <div>
                            <div className="session-info">
                              <div className="info-card">
                                <div className="info-label">FPS</div>
                                <div className="info-value">
                                  {sessionStatus?.fps || 0}
                                </div>
                              </div>
                              <div className="info-card">
                                <div className="info-label">Sim Time</div>
                                <div className="info-value">
                                  {simulationState?.sim_time_ns
                                    ? (
                                        simulationState.sim_time_ns / 1e9
                                      ).toFixed(1)
                                    : 0}
                                  s
                                </div>
                              </div>
                            </div>
                            <button
                              onClick={stopSession}
                              className="btn danger"
                              style={{ width: "100%" }}
                            >
                              <StopIcon className="inline w-4 h-4 mr-2" />
                              Stop Session
                            </button>
                          </div>
                        )}

                        {connectionError && (
                          <div className="error-message">{connectionError}</div>
                        )}
                      </div>
                    </div>

                    {/* Robot Components Panel */}
                    <div
                      className={`panel ${!panels.robotPanel ? "collapsed" : ""}`}
                    >
                      <div
                        className="panel-header"
                        onClick={() => togglePanel("robotPanel")}
                      >
                        <div className="panel-title">
                          <RocketLaunchIcon className="inline w-4 h-4 mr-2" />
                          Robot Library
                        </div>
                        <button className="panel-toggle">
                          <ChevronDownIcon className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="panel-content">
                        {session && robots.length > 0 ? (
                          <div>
                            <select
                              value={selectedRobotId}
                              onChange={(e) =>
                                setSelectedRobotId(e.target.value)
                              }
                              className="robot-selector"
                            >
                              {robots.map((robot) => (
                                <option key={robot.id} value={robot.id}>
                                  {robot.name || robot.id}
                                </option>
                              ))}
                            </select>

                            <div className="control-grid">
                              <button className="btn secondary">
                                <CpuChipIcon className="inline w-4 h-4 mr-1" />
                                Chassis
                              </button>
                              <button className="btn secondary">
                                <CogIcon className="inline w-4 h-4 mr-1" />
                                Motors
                              </button>
                              <button className="btn secondary">
                                <CameraIcon className="inline w-4 h-4 mr-1" />
                                Camera
                              </button>
                              <button className="btn secondary">
                                <SpeakerWaveIcon className="inline w-4 h-4 mr-1" />
                                LiDAR
                              </button>
                              <button className="btn secondary">
                                <CompassIcon className="inline w-4 h-4 mr-1" />
                                IMU
                              </button>
                              <button className="btn secondary">
                                <HandRaisedIcon className="inline w-4 h-4 mr-1" />
                                Gripper
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="loading">
                            <div className="spinner"></div>
                            No robots loaded
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Robot Controls Panel */}
                    {session && selectedRobotId && panels.controlsPanel && (
                      <div className="panel">
                        <div
                          className="panel-header"
                          onClick={() => togglePanel("controlsPanel")}
                        >
                          <div className="panel-title">
                            <CogIcon className="inline w-4 h-4 mr-2" />
                            Robot Controls
                          </div>
                          <button className="panel-toggle">
                            <ChevronDownIcon className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="panel-content">
                          <RobotControls
                            robotId={selectedRobotId}
                            onControlChange={(robotId, controls) =>
                              controlRobot(robotId, controls)
                            }
                          />
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </aside>

            {/* Main Simulation Area */}
            <main className="simulation-container">
              <div className="simulation-toolbar">
                <button className="btn secondary">
                  <ArrowPathIcon className="inline w-4 h-4 mr-1" />
                  Reset View
                </button>
                <button className="btn secondary">
                  <CameraIcon className="inline w-4 h-4 mr-1" />
                  Screenshot
                </button>
                <button className="btn secondary">
                  <EyeIcon className="inline w-4 h-4 mr-1" />
                  Record
                </button>
                <div
                  style={{ marginLeft: "auto", display: "flex", gap: "8px" }}
                >
                  <span className="info-label">Status:</span>
                  <span
                    className={`info-value ${session ? "connected" : "disconnected"}`}
                  >
                    {session ? "Simulation Active" : "No Session"}
                  </span>
                </div>
              </div>

              <div
                style={{ position: "relative", width: "100%", height: "100%" }}
              >
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: "300px",
                  }}
                >
                  {usePhysics ? (
                    <PhysicsScene
                      robots={robots}
                      robotVelocities={robotVelocities}
                      onRobotControl={controlRobot}
                      onRobotSelect={setSelectedRobotId}
                      showDebug={false}
                    />
                  ) : (
                    <ThreeScene
                      robots={robots}
                      onRobotControl={controlRobot}
                      onRobotSelect={setSelectedRobotId}
                    />
                  )}
                </div>

                <div
                  style={{
                    position: "absolute",
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: "300px",
                    borderTop: "1px solid #3e3e3e",
                    background: "#1e1e1e",
                    zIndex: 100,
                  }}
                >
                  <CodeEditor
                    onExecute={executeCode}
                    onStop={stopCode}
                    isRunning={isCodeRunning}
                  />
                </div>
              </div>
            </main>

            {/* Right Inspector Panel */}
            <aside
              className={`inspector-panel ${!panels.inspector ? "collapsed" : ""}`}
            >
              <div className="sidebar-header">
                <span style={{ opacity: panels.inspector ? 1 : 0 }}>
                  Inspector
                </span>
                <button
                  className="sidebar-toggle"
                  onClick={() => togglePanel("inspector")}
                  title={
                    panels.inspector ? "Collapse Inspector" : "Expand Inspector"
                  }
                >
                  {panels.inspector ? (
                    <ChevronRightIcon className="w-4 h-4" />
                  ) : (
                    <ChevronLeftIcon className="w-4 h-4" />
                  )}
                </button>
              </div>

              <div className="sidebar-content">
                {panels.inspector && (
                  <div className="panel">
                    <div className="panel-header">
                      <div className="panel-title">
                        <MagnifyingGlassIcon className="inline w-4 h-4 mr-2" />
                        Properties
                      </div>
                    </div>
                    <div className="panel-content">
                      {selectedRobotId ? (
                        <div>
                          <div className="info-card">
                            <div className="info-label">Selected Robot</div>
                            <div className="info-value">{selectedRobotId}</div>
                          </div>
                          <div className="info-card">
                            <div className="info-label">Components</div>
                            <div className="info-value">
                              {robots.find((r) => r.id === selectedRobotId)
                                ?.components?.length || 0}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="loading">
                          Select a robot to view properties
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </aside>
          </>
        )}
      </div>
    </div>
  );
}

export default App;
