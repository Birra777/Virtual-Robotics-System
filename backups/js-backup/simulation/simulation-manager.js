import { PhysicsEngine } from './physics-engine.js';
import { ComponentModels } from './component-models.js';

/**
 * SimulationManager class manages the 3D simulation environment
 */
export class SimulationManager {
  constructor(containerId) {
    // Check if THREE is available
    if (typeof THREE === 'undefined') {
      console.error('THREE.js is not loaded. Please include the THREE.js library.');
      return;
    }
    
    // Store a global reference to this instance for direct access by Python code
    window._simulationManager = this;

    this.container = document.getElementById(containerId);
    if (!this.container) {
      console.error(`Container element with ID '${containerId}' not found.`);
      return;
    }

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      75,
      this.container.clientWidth / this.container.clientHeight,
      0.1,
      1000
    );
    
    // Set up renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setClearColor(0xf0f0f0);
    this.renderer.shadowMap.enabled = true;
    this.container.appendChild(this.renderer.domElement);

    // Initialize physics
    this.physics = new PhysicsEngine();
    this.clock = new THREE.Clock();

    // Initialize component models
    this.componentModels = new ComponentModels(this.scene);

    // Setup scene
    this.setupScene();
    
    // Initialize collections
    this.robots = new Map();
    this.components = new Map();
    this.sensors = new Map();
    
    // Setup controls
    if (typeof THREE.OrbitControls !== 'undefined') {
      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.05;
    } else {
      console.warn('OrbitControls not found. Camera controls will be disabled.');
    }

    // Animation state
    this.isRunning = false;
    this.animationFrame = null;

    // Bind methods
    this.animate = this.animate.bind(this);
    this.onWindowResize = this.onWindowResize.bind(this);

    // Event listeners
    window.addEventListener('resize', this.onWindowResize);

    // Start animation
    this.start();

    console.log('SimulationManager initialized');
  }
  
  setupScene() {
    console.log('Setting up simulation scene');
    
    // Add grid helper - LARGER AND MORE VISIBLE
    const gridHelper = new THREE.GridHelper(30, 30, 0x000000, 0x555555);
    gridHelper.position.y = 0;
    this.scene.add(gridHelper);
    console.log('Grid helper added');

    // Add axes helper for orientation
    const axesHelper = new THREE.AxesHelper(5);
    this.scene.add(axesHelper);

    // Add ambient light
    const ambientLight = new THREE.AmbientLight(0x606060);
    this.scene.add(ambientLight);

    // Add directional light with shadows
    const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
    directionalLight.position.set(5, 10, 5);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 1024;
    directionalLight.shadow.mapSize.height = 1024;
    this.scene.add(directionalLight);

    // Add ground plane
    const groundGeometry = new THREE.PlaneGeometry(30, 30);
    const groundMaterial = new THREE.MeshStandardMaterial({ 
      color: 0xe0e0e0,
      roughness: 0.8,
      metalness: 0.2,
      transparent: true,
      opacity: 0.9
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.position.y = -0.01; // Slightly below grid to avoid z-fighting
    
    // Add collision properties to the ground plane
    this.physics.addObject({
      mesh: ground,
      mass: 0, // Static object
      type: 'ground'
    });
    
    this.scene.add(ground);

    // Set camera position - higher and farther back to see more of grid
    this.camera.position.set(8, 8, 8);
    this.camera.lookAt(0, 0, 0);
  }

  createRobot(config = {}) {
    const robotId = `robot_${Date.now()}`;
    
    // Create robot chassis
    const chassisGeometry = new THREE.BoxGeometry(
      config.width || 1,
      config.height || 0.5,
      config.length || 1.5
    );
    const chassisMaterial = new THREE.MeshPhongMaterial({
      color: config.color || 0x2196F3,
      shininess: 30
    });
    const chassis = new THREE.Mesh(chassisGeometry, chassisMaterial);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    
    // Position the robot
    chassis.position.set(
      config.position?.x || 0,
      config.position?.y || 0.25,
      config.position?.z || 0
    );

    // Add to scene and physics
    this.scene.add(chassis);
    this.physics.addObject({
      mesh: chassis,
      mass: config.mass || 1,
      type: 'robot'
    });

    // Store robot reference
    this.robots.set(robotId, {
      chassis,
      components: new Map(),
      sensors: new Map(),
      config
    });

    return robotId;
  }

  addComponent(robotId, type, position, rotation = { x: 0, y: 0, z: 0 }, config = {}) {
    const robot = this.robots.get(robotId);
    if (!robot) throw new Error('Robot not found');

    const componentId = `${type}_${Date.now()}`;
    let component;

    switch (type) {
      case 'wheel':
        component = this.createWheel(config);
        break;
      case 'sensor':
        component = this.createSensor(config);
        break;
      case 'arm':
        component = this.createRoboticArm(config);
        break;
      default:
        throw new Error(`Unknown component type: ${type}`);
    }

    // Position relative to robot
    component.position.set(position.x, position.y, position.z);
    component.rotation.set(rotation.x, rotation.y, rotation.z);
    robot.chassis.add(component);

    // Store component reference
    robot.components.set(componentId, {
      mesh: component,
      type,
      config
    });

    return componentId;
  }

  createWheel(config) {
    const wheelGeometry = new THREE.CylinderGeometry(
      config.radius || 0.2,
      config.radius || 0.2,
      config.width || 0.1,
      32
    );
    const wheelMaterial = new THREE.MeshPhongMaterial({
      color: config.color || 0x333333,
      shininess: 30
    });
    const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
    wheel.castShadow = true;
    wheel.rotation.z = Math.PI / 2; // Align wheel properly
    return wheel;
  }

  createSensor(config) {
    const sensorGeometry = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const sensorMaterial = new THREE.MeshPhongMaterial({
      color: config.color || 0xff0000,
      shininess: 30
    });
    const sensor = new THREE.Mesh(sensorGeometry, sensorMaterial);
    sensor.castShadow = true;
    return sensor;
  }

  createRoboticArm(config) {
    const armGroup = new THREE.Group();
    
    // Base
    const baseGeometry = new THREE.CylinderGeometry(0.2, 0.2, 0.1, 32);
    const baseMaterial = new THREE.MeshPhongMaterial({ color: 0x666666 });
    const base = new THREE.Mesh(baseGeometry, baseMaterial);
    armGroup.add(base);

    // Segments
    const segments = config.segments || 3;
    let previousSegment = base;
    
    for (let i = 0; i < segments; i++) {
      const segment = this.createArmSegment(0.5, 0.1);
      segment.position.y = 0.3 + i * 0.5;
      previousSegment.add(segment);
      previousSegment = segment;
    }

    return armGroup;
  }

  createArmSegment(length, width) {
    const segmentGeometry = new THREE.BoxGeometry(width, length, width);
    const segmentMaterial = new THREE.MeshPhongMaterial({ color: 0x999999 });
    const segment = new THREE.Mesh(segmentGeometry, segmentMaterial);
    segment.position.y = length / 2;
    return segment;
  }

  updateRobot(robotId, controls) {
    const robot = this.robots.get(robotId);
    if (!robot) return;

    const { forward, turn } = controls;
    
    // Update robot position and rotation
    const chassis = robot.chassis;
    const speed = forward * 0.1;
    const turnSpeed = turn * 0.05;

    // Calculate new position
    const direction = new THREE.Vector3(0, 0, 1);
    direction.applyQuaternion(chassis.quaternion);
    direction.multiplyScalar(speed);
    chassis.position.add(direction);

    // Update rotation
    chassis.rotation.y += turnSpeed;

    // Update physics
    this.physics.updateObject(chassis);
  }

  // Method specifically for Python code to move the robot
  moveRobotFromPython(forward, turn) {
    // Get the first robot if there is one
    if (this.robots.size === 0) {
      console.warn('No robots to move');
      return false;
    }
    
    // Get the first robot's ID
    const robotId = Array.from(this.robots.keys())[0];
    
    // Update that robot
    this.updateRobot(robotId, { forward, turn });
    return true;
  }

  getSensorReadings(robotId) {
    const robot = this.robots.get(robotId);
    if (!robot) return null;

    const readings = {};
    robot.sensors.forEach((sensor, sensorId) => {
      readings[sensorId] = this.calculateSensorReading(sensor);
    });

    return readings;
  }

  calculateSensorReading(sensor) {
    // Implement sensor-specific reading calculations
    switch (sensor.type) {
      case 'distance':
        return this.calculateDistanceSensorReading(sensor);
      case 'color':
        return this.calculateColorSensorReading(sensor);
      default:
        return null;
    }
  }

  calculateDistanceSensorReading(sensor) {
    // Implement distance sensor reading using raycaster
    const raycaster = new THREE.Raycaster();
    const direction = new THREE.Vector3(0, 0, 1);
    direction.applyQuaternion(sensor.mesh.quaternion);
    raycaster.set(sensor.mesh.getWorldPosition(new THREE.Vector3()), direction);

    const intersects = raycaster.intersectObjects(this.scene.children, true);
    return intersects.length > 0 ? intersects[0].distance : Infinity;
  }

  calculateColorSensorReading(sensor) {
    // Implement color sensor reading
    // This is a simplified implementation
    return { r: 128, g: 128, b: 128 };
  }

  start() {
    if (!this.isRunning) {
      this.isRunning = true;
      this.clock.start();
      this.animate();
    }
  }

  stop() {
    this.isRunning = false;
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }
    this.clock.stop();
  }

  animate() {
    if (!this.isRunning) return;

    this.animationFrame = requestAnimationFrame(this.animate);

    // Update physics
    const delta = this.clock.getDelta();
    this.physics.update(delta);

    // Update controls
    if (this.controls) {
      this.controls.update();
    }

    // Render scene
    this.renderer.render(this.scene, this.camera);
  }

  onWindowResize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  dispose() {
    this.stop();
    window.removeEventListener('resize', this.onWindowResize);
    if (this.controls) {
      this.controls.dispose();
    }
    this.renderer.dispose();
    
    // Clean up THREE.js resources
    this.scene.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        if (Array.isArray(object.material)) {
          object.material.forEach(material => material.dispose());
        } else {
          object.material.dispose();
        }
      }
    });
  }

  // Add the missing resetSimulation method
  resetSimulation() {
    // Reset each robot to initial position
    this.robots.forEach((robot, robotId) => {
      robot.chassis.position.set(0, 0.25, 0);
      robot.chassis.rotation.set(0, 0, 0);
      
      // Reset velocity and other physics properties
      const physicsObj = this.physics.objects.find(obj => obj.mesh === robot.chassis);
      if (physicsObj) {
        physicsObj.velocity.set(0, 0, 0);
        physicsObj.angularVelocity.set(0, 0, 0);
      }
    });
    
    console.log('Simulation reset');
  }

  // Configuration management
  saveConfiguration() {
    const config = {
      robots: {},
      timestamp: Date.now()
    };

    this.robots.forEach((robot, robotId) => {
      config.robots[robotId] = {
        position: robot.chassis.position.toArray(),
        rotation: robot.chassis.rotation.toArray(),
        components: {},
        sensors: {}
      };

      robot.components.forEach((component, componentId) => {
        config.robots[robotId].components[componentId] = {
          type: component.type,
          position: component.mesh.position.toArray(),
          rotation: component.mesh.rotation.toArray(),
          config: component.config
        };
      });
    });

    return config;
  }

  loadConfiguration(config) {
    // Clear existing robots
    this.robots.forEach((robot) => {
      this.scene.remove(robot.chassis);
    });
    this.robots.clear();

    // Load robots from config
    Object.entries(config.robots).forEach(([robotId, robotConfig]) => {
      const position = new THREE.Vector3().fromArray(robotConfig.position);
      const rotation = new THREE.Euler().fromArray(robotConfig.rotation);

      const newRobotId = this.createRobot({
        position: position,
        rotation: rotation
      });

      // Load components
      Object.entries(robotConfig.components).forEach(([componentId, componentConfig]) => {
        const position = new THREE.Vector3().fromArray(componentConfig.position);
        const rotation = new THREE.Euler().fromArray(componentConfig.rotation);

        this.addComponent(
          newRobotId,
          componentConfig.type,
          position,
          rotation,
          componentConfig.config
        );
      });
    });
  }

  // Add these utility methods
  zoomIn() {
    this.camera.position.multiplyScalar(0.9);
    this.camera.updateProjectionMatrix();
  }

  zoomOut() {
    this.camera.position.multiplyScalar(1.1);
    this.camera.updateProjectionMatrix();
  }

  resetView() {
    this.camera.position.set(8, 8, 8);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
  }

  /**
   * Creates a component in the simulation
   * @param {Object} componentData - The component data
   * @returns {THREE.Object3D} - The created component object
   */
  createComponent(componentData) {
    if (!componentData) return null;
    
    const { type, position, rotation, dimensions, color } = componentData;
    let componentObj = null;
    
    // Use our detailed component models instead of simple geometries
    switch (type) {
      case 'chassis':
        componentObj = this.componentModels.createChassis({
          width: dimensions?.width || 1,
          height: dimensions?.height || 0.5,
          length: dimensions?.length || 1.5,
          color: color || 0x2196F3
        });
        break;
        
      case 'wheel':
        componentObj = this.componentModels.createWheel({
          radius: dimensions?.radius || 0.2,
          width: dimensions?.width || 0.1,
          color: color || 0x333333
        });
        break;
        
      case 'sensor':
        componentObj = this.componentModels.createSensor({
          type: componentData.sensorType || 'distance',
          color: color || 0xff0000
        });
        break;
        
      case 'motor':
        componentObj = this.componentModels.createMotor({
          radius: dimensions?.radius || 0.1,
          length: dimensions?.length || 0.2,
          color: color || 0x666666
        });
        break;
        
      case 'arm':
        componentObj = this.componentModels.createRoboticArm({
          length: dimensions?.length || 0.5,
          segments: componentData.segments || 3,
          color: color || 0x999999
        });
        break;
        
      default:
        // Create a default box for unknown component types
        console.warn(`Unknown component type: ${type}, using default box`);
        const geometry = new THREE.BoxGeometry(
          dimensions?.width || 0.5,
          dimensions?.height || 0.5,
          dimensions?.depth || 0.5
        );
        const material = new THREE.MeshPhongMaterial({ color: color || 0x999999 });
        componentObj = new THREE.Mesh(geometry, material);
        break;
    }
    
    // Set component position and rotation
    if (position) {
      componentObj.position.set(
        position.x || 0,
        position.y || 0.5, // Raise it slightly above the grid by default
        position.z || 0
      );
    } else {
      componentObj.position.set(0, 0.5, 0); // Default position slightly above the grid
    }
    
    if (rotation) {
      componentObj.rotation.set(
        rotation.x || 0,
        rotation.y || 0,
        rotation.z || 0
      );
    }
    
    // Add physics properties
    this.physics.addObject({
      mesh: componentObj,
      mass: componentData.mass || 1,
      type: type
    });
    
    // Add to scene
    this.scene.add(componentObj);
    
    // Set unique ID and metadata
    componentObj.userData.id = `component_${this.componentCount++}`;
    componentObj.userData.type = type;
    componentObj.userData.properties = { ...componentData };
    
    // Enable shadows
    componentObj.traverse(child => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    
    console.log(`Created ${type} component:`, componentObj);
    return componentObj;
  }
}