import { SimulationManager } from './simulation-manager.js';

export class RoboticsSimulation {
  constructor(containerId) {
    // Initialize the simulation manager
    this.simulation = new SimulationManager(containerId);
    
    // Initialize other properties
    this.robot = null;
    this.robotBodies = [];
    this.sensors = [];
    this.articulatedParts = [];
    this.running = false;
  }

  // Delegate methods to simulation manager
  createRobotChassis() {
    this.robot = this.simulation.createRobot();
    return this.robot;
  }

  addWheel(x, y, z) {
    const wheel = this.simulation.addComponent('wheel', x, y, z);
    this.robotBodies.push({
      mesh: wheel,
      parent: this.robot,
      offset: new THREE.Vector3(x, y, z).sub(this.robot.position),
      isWheel: true,
      velocity: new THREE.Vector3(0, 0, 0),
      rotation: new THREE.Vector3(0, 0, 0),
      mass: 0.2
    });
    return wheel;
  }

  addSensor(type, x, y, z) {
    const sensor = this.simulation.addComponent('sensor', x, y, z, { sensorType: type });
    this.sensors.push({
      type: type,
      mesh: sensor,
      parent: this.robot,
      offset: new THREE.Vector3(x, y, z).sub(this.robot.position),
      reading: 0,
      direction: new THREE.Vector3(0, 0, 1)
    });
    return sensor;
  }

  // Other methods that don't need to be delegated
  moveRobot(forward, turn) {
    if (!this.robot || !this.running) return;
    
    const mainBody = this.robotBodies[0];
    const direction = new THREE.Vector3(0, 0, forward).applyQuaternion(this.robot.quaternion);
    
    mainBody.velocity.add(direction.multiplyScalar(0.01));
    mainBody.rotation.y += turn * 0.02;
    
    this.robot.rotation.y += turn * 0.02;
  }

  startSimulation() {
    this.running = true;
    this.simulation.start();
  }

  stopSimulation() {
    this.running = false;
    this.simulation.stop();
  }

  resetSimulation() {
    if (this.robot) {
      this.robot.position.set(0, 0.5, 0);
      this.robot.rotation.set(0, 0, 0);
    }
    
    this.robotBodies.forEach(body => {
      body.velocity = new THREE.Vector3(0, 0, 0);
      body.rotation = new THREE.Vector3(0, 0, 0);
      
      if (body.parent) {
        body.mesh.position.copy(body.parent.position).add(body.offset);
      }
    });
  }

  getSensorReadings() {
    return this.sensors.map(sensor => ({
      type: sensor.type,
      id: this.sensors.indexOf(sensor),
      value: sensor.reading
    }));
  }

  // Camera controls
  zoomIn() {
    this.simulation.zoomIn();
  }

  zoomOut() {
    this.simulation.zoomOut();
  }

  resetView() {
    this.simulation.resetView();
  }
}