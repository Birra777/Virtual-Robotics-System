export function initializeSimulation() {
    try {
      console.log('Initializing simulation...');
      
      // Import SimulationManager dynamically
      const { SimulationManager } = require('./simulation-manager.js');
      const { ComponentManager } = require('./component-manager.js');
      const { RobotBuilder } = require('./robot-builder.js');
      
      const simulationCanvas = document.getElementById('simulation-canvas');
      if (!simulationCanvas) {
        console.error('Simulation canvas element not found');
        return null;
      }
      
      const simulationManager = new SimulationManager('simulation-canvas');
      
      // Add zoom and view methods explicitly
      simulationManager.zoomIn = function() {
        if (simulationManager.camera) {
          const currentPosition = simulationManager.camera.position.clone();
          simulationManager.camera.position.set(
            currentPosition.x * 0.9,
            currentPosition.y * 0.9,
            currentPosition.z * 0.9
          );
        }
      };
      
      simulationManager.zoomOut = function() {
        if (simulationManager.camera) {
          const currentPosition = simulationManager.camera.position.clone();
          simulationManager.camera.position.set(
            currentPosition.x * 1.1,
            currentPosition.y * 1.1,
            currentPosition.z * 1.1
          );
        }
      };
      
      simulationManager.resetView = function() {
        if (simulationManager.camera) {
          simulationManager.camera.position.set(5, 5, 5);
          simulationManager.camera.lookAt(0, 0, 0);
        }
      };
      
      // Create initial robot
      const robotId = simulationManager.createRobot({
        width: 1,
        height: 0.5,
        length: 1.5,
        color: 0x2196F3,
        position: { x: 0, y: 0.25, z: 0 }
      });
      
      console.log('Robot created with ID:', robotId);
      
      // Initialize the component manager
      const componentManager = new ComponentManager(simulationManager);
      
      // Set the first robot as selected
      componentManager.selectRobot(robotId);
      
      // Attach the component manager to the simulation manager
      simulationManager.componentManager = componentManager;
      
      // Initialize the robot builder
      const robotBuilder = new RobotBuilder(simulationManager);
      simulationManager.robotBuilder = robotBuilder;
      
      // Wrap SimulationManager in RoboticsSimulation for higher-level control
      const { RoboticsSimulation } = require('./simulation.js');
      // Use the same containerId as above
      const roboticsSimulation = new RoboticsSimulation('simulation-canvas');
      // Copy reference to simulationManager for advanced access if needed
      roboticsSimulation.simulationManager = simulationManager;
      return {
        robotics: roboticsSimulation,
        manager: simulationManager
      };
    } catch (error) {
      console.error('Error initializing simulation:', error);
      return {
        // Return a dummy object with required methods if initialization fails
        zoomIn: () => console.log('Zoom in (dummy)'),
        zoomOut: () => console.log('Zoom out (dummy)'),
        resetView: () => console.log('Reset view (dummy)'),
        resetSimulation: () => console.log('Reset simulation (dummy)'),
        saveConfiguration: () => ({}),
        loadConfiguration: () => {}
      };
    }
  }