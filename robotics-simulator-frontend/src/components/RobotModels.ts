// Professional Robot Model Library
// Inspired by industry-standard robotics simulation platforms

import * as THREE from 'three';

export interface RobotModelConfig {
  id: string;
  name: string;
  type: 'mobile' | 'arm' | 'humanoid' | 'industrial';
  scale: number;
  materials: {
    chassis: THREE.Material;
    wheels: THREE.Material;
    joints: THREE.Material;
    sensors: THREE.Material;
  };
}

export class RobotModelLibrary {
  private static models: Map<string, THREE.Group> = new Map();
  
  // Professional Material Library
  static createMaterials() {
    return {
      // Chassis materials with realistic PBR
      chassisMetal: new THREE.MeshStandardMaterial({
        color: 0x2196F3,
        metalness: 0.8,
        roughness: 0.2,
        envMapIntensity: 1.0,
      }),
      
      chassisPlastic: new THREE.MeshStandardMaterial({
        color: 0x74A8A4,
        metalness: 0.1,
        roughness: 0.7,
      }),
      
      // Wheel materials
      wheelRubber: new THREE.MeshStandardMaterial({
        color: 0x1a1a1a,
        metalness: 0.0,
        roughness: 0.9,
      }),
      
      wheelMetal: new THREE.MeshStandardMaterial({
        color: 0x666666,
        metalness: 0.9,
        roughness: 0.1,
      }),
      
      // Joint materials
      jointMetal: new THREE.MeshStandardMaterial({
        color: 0x444444,
        metalness: 0.8,
        roughness: 0.3,
      }),
      
      // Sensor materials
      sensorCamera: new THREE.MeshStandardMaterial({
        color: 0x000000,
        metalness: 0.3,
        roughness: 0.1,
        emissive: 0x001122,
        emissiveIntensity: 0.3,
      }),
      
      sensorLiDAR: new THREE.MeshStandardMaterial({
        color: 0x008800,
        metalness: 0.5,
        roughness: 0.2,
        emissive: 0x002200,
        emissiveIntensity: 0.5,
      }),
      
      // Warning/Safety materials
      warningOrange: new THREE.MeshStandardMaterial({
        color: 0xFF6B00,
        metalness: 0.1,
        roughness: 0.6,
      }),
      
      safetyYellow: new THREE.MeshStandardMaterial({
        color: 0xFFD700,
        metalness: 0.0,
        roughness: 0.8,
      }),
    };
  }
  
  // Create Differential Drive Robot (like TurtleBot)
  static createDifferentialDriveRobot(): THREE.Group {
    const robot = new THREE.Group();
    const materials = this.createMaterials();
    
    // Main chassis
    const chassisGeometry = new THREE.BoxGeometry(0.4, 0.15, 0.35);
    const chassis = new THREE.Mesh(chassisGeometry, materials.chassisMetal);
    chassis.position.y = 0.075;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    robot.add(chassis);
    
    // Wheels with realistic proportions
    const wheelGeometry = new THREE.CylinderGeometry(0.08, 0.08, 0.03, 16);
    const wheelPositions = [
      { x: -0.15, y: 0.08, z: 0.2 },   // Front left
      { x: 0.15, y: 0.08, z: 0.2 },    // Front right
      { x: -0.15, y: 0.08, z: -0.1 },  // Rear left  
      { x: 0.15, y: 0.08, z: -0.1 },   // Rear right
    ];
    
    wheelPositions.forEach((pos, index) => {
      const wheel = new THREE.Mesh(wheelGeometry, materials.wheelRubber);
      wheel.position.set(pos.x, pos.y, pos.z);
      wheel.rotation.z = Math.PI / 2;
      wheel.castShadow = true;
      wheel.name = `wheel_${index}`;
      robot.add(wheel);
      
      // Wheel rims
      const rimGeometry = new THREE.CylinderGeometry(0.06, 0.06, 0.035, 8);
      const rim = new THREE.Mesh(rimGeometry, materials.wheelMetal);
      rim.position.set(pos.x, pos.y, pos.z);
      rim.rotation.z = Math.PI / 2;
      robot.add(rim);
    });
    
    // Sensor tower
    const towerGeometry = new THREE.CylinderGeometry(0.06, 0.06, 0.25, 8);
    const tower = new THREE.Mesh(towerGeometry, materials.chassisPlastic);
    tower.position.set(0, 0.275, 0.1);
    tower.castShadow = true;
    robot.add(tower);
    
    // LiDAR sensor
    const lidarGeometry = new THREE.CylinderGeometry(0.08, 0.08, 0.06, 16);
    const lidar = new THREE.Mesh(lidarGeometry, materials.sensorLiDAR);
    lidar.position.set(0, 0.43, 0.1);
    lidar.castShadow = true;
    lidar.name = 'lidar_sensor';
    robot.add(lidar);
    
    // Camera sensor
    const cameraGeometry = new THREE.BoxGeometry(0.04, 0.03, 0.06);
    const camera = new THREE.Mesh(cameraGeometry, materials.sensorCamera);
    camera.position.set(0, 0.15, 0.2);
    camera.castShadow = true;
    camera.name = 'camera_sensor';
    robot.add(camera);
    
    // Safety bumper
    const bumperGeometry = new THREE.TorusGeometry(0.25, 0.01, 8, 16);
    const bumper = new THREE.Mesh(bumperGeometry, materials.warningOrange);
    bumper.position.set(0, 0.03, 0);
    bumper.rotation.x = Math.PI / 2;
    robot.add(bumper);
    
    robot.name = 'differential_drive_robot';
    return robot;
  }
  
  // Create 6-DOF Robot Arm (like UR5)
  static createRobotArm(): THREE.Group {
    const arm = new THREE.Group();
    const materials = this.createMaterials();
    
    // Base
    const baseGeometry = new THREE.CylinderGeometry(0.12, 0.15, 0.1, 16);
    const base = new THREE.Mesh(baseGeometry, materials.chassisMetal);
    base.position.y = 0.05;
    base.castShadow = true;
    arm.add(base);
    
    // Joint positions and rotations for realistic arm kinematics
    const jointConfigs = [
      { pos: [0, 0.15, 0], rot: [0, 0, 0], length: 0.2 },      // Shoulder
      { pos: [0, 0.35, 0.1], rot: [Math.PI/6, 0, 0], length: 0.25 }, // Upper arm
      { pos: [0.15, 0.35, 0.25], rot: [-Math.PI/4, 0, 0], length: 0.2 }, // Forearm
      { pos: [0.25, 0.35, 0.35], rot: [0, 0, Math.PI/3], length: 0.1 }, // Wrist 1
      { pos: [0.3, 0.35, 0.4], rot: [Math.PI/2, 0, 0], length: 0.08 }, // Wrist 2
      { pos: [0.32, 0.35, 0.45], rot: [0, 0, 0], length: 0.06 }, // End effector
    ];
    
    jointConfigs.forEach((config, index) => {
      // Joint cylinder
      const jointGeometry = new THREE.CylinderGeometry(0.04, 0.04, 0.08, 12);
      const joint = new THREE.Mesh(jointGeometry, materials.jointMetal);
      joint.position.set(config.pos[0], config.pos[1], config.pos[2]);
      joint.rotation.set(config.rot[0], config.rot[1], config.rot[2]);
      joint.castShadow = true;
      joint.name = `joint_${index}`;
      arm.add(joint);
      
      // Link segment
      if (index < jointConfigs.length - 1) {
        const linkGeometry = new THREE.CylinderGeometry(0.025, 0.025, config.length, 8);
        const link = new THREE.Mesh(linkGeometry, materials.chassisPlastic);
        link.position.set(
          config.pos[0] + config.length * 0.3,
          config.pos[1],
          config.pos[2] + config.length * 0.3
        );
        link.rotation.set(0, 0, Math.PI / 4);
        link.castShadow = true;
        arm.add(link);
      }
    });
    
    // End effector (gripper)
    const gripperGeometry = new THREE.BoxGeometry(0.06, 0.04, 0.08);
    const gripper = new THREE.Mesh(gripperGeometry, materials.warningOrange);
    gripper.position.set(0.35, 0.35, 0.48);
    gripper.castShadow = true;
    gripper.name = 'end_effector';
    arm.add(gripper);
    
    arm.name = 'robot_arm_6dof';
    return arm;
  }
  
  // Create Industrial AGV (Automated Guided Vehicle)
  static createIndustrialAGV(): THREE.Group {
    const agv = new THREE.Group();
    const materials = this.createMaterials();
    
    // Main platform
    const platformGeometry = new THREE.BoxGeometry(1.2, 0.1, 0.8);
    const platform = new THREE.Mesh(platformGeometry, materials.chassisMetal);
    platform.position.y = 0.15;
    platform.castShadow = true;
    agv.add(platform);
    
    // Safety stripes
    for (let i = 0; i < 3; i++) {
      const stripeGeometry = new THREE.BoxGeometry(1.22, 0.02, 0.08);
      const stripe = new THREE.Mesh(stripeGeometry, materials.safetyYellow);
      stripe.position.set(0, 0.21, -0.3 + i * 0.3);
      agv.add(stripe);
    }
    
    // Mecanum wheels (4 wheels, omnidirectional)
    const mecanumPositions = [
      { x: -0.5, y: 0.08, z: 0.35 },   // Front left
      { x: 0.5, y: 0.08, z: 0.35 },    // Front right
      { x: -0.5, y: 0.08, z: -0.35 },  // Rear left
      { x: 0.5, y: 0.08, z: -0.35 },   // Rear right
    ];
    
    mecanumPositions.forEach((pos, index) => {
      const wheelGeometry = new THREE.CylinderGeometry(0.08, 0.08, 0.12, 16);
      const wheel = new THREE.Mesh(wheelGeometry, materials.wheelRubber);
      wheel.position.set(pos.x, pos.y, pos.z);
      wheel.rotation.z = Math.PI / 2;
      wheel.castShadow = true;
      wheel.name = `mecanum_wheel_${index}`;
      agv.add(wheel);
      
      // Mecanum rollers (visual detail)
      for (let r = 0; r < 8; r++) {
        const rollerGeometry = new THREE.CylinderGeometry(0.01, 0.01, 0.05, 6);
        const roller = new THREE.Mesh(rollerGeometry, materials.wheelMetal);
        const angle = (r / 8) * Math.PI * 2;
        roller.position.set(
          pos.x + Math.cos(angle) * 0.075,
          pos.y,
          pos.z + Math.sin(angle) * 0.075
        );
        roller.rotation.x = Math.PI / 2;
        agv.add(roller);
      }
    });
    
    // Cargo area
    const cargoGeometry = new THREE.BoxGeometry(0.8, 0.3, 0.6);
    const cargo = new THREE.Mesh(cargoGeometry, materials.chassisPlastic);
    cargo.position.set(0, 0.35, 0);
    cargo.castShadow = true;
    agv.add(cargo);
    
    // Navigation sensors
    const sensorPositions = [
      { x: 0, y: 0.5, z: 0.4 },    // Front
      { x: 0.6, y: 0.3, z: 0 },    // Right
      { x: -0.6, y: 0.3, z: 0 },   // Left
      { x: 0, y: 0.3, z: -0.4 },   // Rear
    ];
    
    sensorPositions.forEach((pos, index) => {
      const sensorGeometry = new THREE.BoxGeometry(0.04, 0.04, 0.08);
      const sensor = new THREE.Mesh(sensorGeometry, materials.sensorLiDAR);
      sensor.position.set(pos.x, pos.y, pos.z);
      sensor.castShadow = true;
      sensor.name = `nav_sensor_${index}`;
      agv.add(sensor);
    });
    
    agv.name = 'industrial_agv';
    return agv;
  }
  
  // Get or create robot model
  static getRobotModel(type: string): THREE.Group {
    if (this.models.has(type)) {
      return this.models.get(type)!.clone();
    }
    
    let model: THREE.Group;
    
    switch (type) {
      case 'differential_drive':
        model = this.createDifferentialDriveRobot();
        break;
      case 'robot_arm':
        model = this.createRobotArm();
        break;
      case 'industrial_agv':
        model = this.createIndustrialAGV();
        break;
      default:
        model = this.createDifferentialDriveRobot(); // Default
    }
    
    this.models.set(type, model);
    return model.clone();
  }
  
  // Add realistic animations for robot movement
  static animateRobot(robot: THREE.Group, type: string, deltaTime: number) {
    switch (type) {
      case 'differential_drive':
        this.animateDifferentialDrive(robot, deltaTime);
        break;
      case 'robot_arm':
        this.animateRobotArm(robot, deltaTime);
        break;
      case 'industrial_agv':
        this.animateAGV(robot, deltaTime);
        break;
    }
  }
  
  private static animateDifferentialDrive(robot: THREE.Group, deltaTime: number) {
    // Rotate wheels based on movement
    const wheels = robot.children.filter(child => child.name.startsWith('wheel_'));
    wheels.forEach(wheel => {
      wheel.rotation.x += deltaTime * 2; // Simulate rolling
    });
    
    // Rotate LiDAR sensor
    const lidar = robot.getObjectByName('lidar_sensor');
    if (lidar) {
      lidar.rotation.y += deltaTime * 3; // Spinning LiDAR
    }
  }
  
  private static animateRobotArm(robot: THREE.Group, deltaTime: number) {
    // Subtle joint movement simulation
    const joints = robot.children.filter(child => child.name.startsWith('joint_'));
    joints.forEach((joint, index) => {
      joint.rotation.y += Math.sin(Date.now() * 0.001 + index) * 0.01;
    });
  }
  
  private static animateAGV(robot: THREE.Group, deltaTime: number) {
    // Rotate mecanum wheels
    const wheels = robot.children.filter(child => child.name.startsWith('mecanum_wheel_'));
    wheels.forEach(wheel => {
      wheel.rotation.x += deltaTime * 1.5;
    });
    
    // Blinking navigation sensors
    const sensors = robot.children.filter(child => child.name.startsWith('nav_sensor_'));
    sensors.forEach((sensor, index) => {
      if (sensor instanceof THREE.Mesh && sensor.material instanceof THREE.MeshStandardMaterial) {
        sensor.material.emissiveIntensity = 
          0.3 + 0.3 * Math.sin(Date.now() * 0.002 + index * Math.PI / 2);
      }
    });
  }
}

// Export robot types for UI selection
export const ROBOT_TYPES = {
  DIFFERENTIAL_DRIVE: 'differential_drive',
  ROBOT_ARM: 'robot_arm', 
  INDUSTRIAL_AGV: 'industrial_agv',
} as const;

export type RobotType = typeof ROBOT_TYPES[keyof typeof ROBOT_TYPES];
