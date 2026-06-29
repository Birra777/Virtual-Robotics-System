import * as THREE from 'three';

export const ROBOT_TYPES = {
  DIFFERENTIAL_DRIVE: 'differential_drive',
  MECANUM: 'mecanum',
  OMNIDIRECTIONAL: 'omnidirectional',
} as const;

export type RobotType = typeof ROBOT_TYPES[keyof typeof ROBOT_TYPES];

export class RobotModelLibrary {
  // Create a basic differential drive robot model
  static getRobotModel(robotType: RobotType): THREE.Group {
    const robotGroup = new THREE.Group();
    robotGroup.name = `robot_${robotType}`;

    switch (robotType) {
      case ROBOT_TYPES.DIFFERENTIAL_DRIVE:
        return this.createDifferentialDriveRobot();
      case ROBOT_TYPES.MECANUM:
        return this.createMecanumRobot();
      case ROBOT_TYPES.OMNIDIRECTIONAL:
        return this.createOmnidirectionalRobot();
      default:
        return this.createDifferentialDriveRobot();
    }
  }

  // Create a differential drive robot
  private static createDifferentialDriveRobot(): THREE.Group {
    const robotGroup = new THREE.Group();

    // Robot chassis (main body)
    const chassisGeometry = new THREE.BoxGeometry(1.2, 0.3, 0.8);
    const chassisMaterial = new THREE.MeshStandardMaterial({
      color: 0x2196F3, // Blue
      metalness: 0.3,
      roughness: 0.4,
    });
    const chassis = new THREE.Mesh(chassisGeometry, chassisMaterial);
    chassis.position.y = 0.15;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    robotGroup.add(chassis);

    // Left wheel
    const wheelGeometry = new THREE.CylinderGeometry(0.2, 0.2, 0.1, 16);
    const wheelMaterial = new THREE.MeshStandardMaterial({
      color: 0x333333,
      metalness: 0.8,
      roughness: 0.2,
    });

    const leftWheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
    leftWheel.position.set(-0.5, 0.2, 0.45);
    leftWheel.rotation.z = Math.PI / 2;
    leftWheel.castShadow = true;
    robotGroup.add(leftWheel);

    // Right wheel
    const rightWheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
    rightWheel.position.set(-0.5, 0.2, -0.45);
    rightWheel.rotation.z = Math.PI / 2;
    rightWheel.castShadow = true;
    robotGroup.add(rightWheel);

    // Front caster wheel
    const casterGeometry = new THREE.SphereGeometry(0.1, 8, 8);
    const casterMaterial = new THREE.MeshStandardMaterial({
      color: 0x666666,
      metalness: 0.5,
      roughness: 0.3,
    });
    const caster = new THREE.Mesh(casterGeometry, casterMaterial);
    caster.position.set(0.5, 0.1, 0);
    caster.castShadow = true;
    robotGroup.add(caster);

    // Sensor tower (LiDAR mount)
    const towerGeometry = new THREE.CylinderGeometry(0.1, 0.15, 0.6, 8);
    const towerMaterial = new THREE.MeshStandardMaterial({
      color: 0x4CAF50, // Green
      metalness: 0.2,
      roughness: 0.6,
    });
    const tower = new THREE.Mesh(towerGeometry, towerMaterial);
    tower.position.set(0, 0.6, 0);
    tower.castShadow = true;
    robotGroup.add(tower);

    // LiDAR sensor
    const lidarGeometry = new THREE.CylinderGeometry(0.08, 0.08, 0.1, 16);
    const lidarMaterial = new THREE.MeshStandardMaterial({
      color: 0xFF5722, // Orange
      metalness: 0.7,
      roughness: 0.1,
      emissive: 0x331100,
    });
    const lidar = new THREE.Mesh(lidarGeometry, lidarMaterial);
    lidar.position.set(0, 0.95, 0);
    lidar.castShadow = true;
    robotGroup.add(lidar);

    // Camera
    const cameraGeometry = new THREE.BoxGeometry(0.08, 0.06, 0.04);
    const cameraMaterial = new THREE.MeshStandardMaterial({
      color: 0x212121,
      metalness: 0.8,
      roughness: 0.2,
    });
    const camera = new THREE.Mesh(cameraGeometry, cameraMaterial);
    camera.position.set(0.6, 0.25, 0);
    camera.castShadow = true;
    robotGroup.add(camera);

    // Store references for animation
    robotGroup.userData = {
      leftWheel,
      rightWheel,
      lidar,
      type: ROBOT_TYPES.DIFFERENTIAL_DRIVE,
    };

    return robotGroup;
  }

  // Create a mecanum wheel robot
  private static createMecanumRobot(): THREE.Group {
    const robotGroup = new THREE.Group();

    // Similar to differential drive but with 4 mecanum wheels
    const chassisGeometry = new THREE.BoxGeometry(1.0, 0.3, 1.0);
    const chassisMaterial = new THREE.MeshStandardMaterial({
      color: 0x9C27B0, // Purple
      metalness: 0.3,
      roughness: 0.4,
    });
    const chassis = new THREE.Mesh(chassisGeometry, chassisMaterial);
    chassis.position.y = 0.15;
    chassis.castShadow = true;
    robotGroup.add(chassis);

    // Four mecanum wheels
    const wheelPositions = [
      { x: 0.4, z: 0.4 },   // Front left
      { x: 0.4, z: -0.4 },  // Front right
      { x: -0.4, z: 0.4 },  // Rear left
      { x: -0.4, z: -0.4 }, // Rear right
    ];

    const mecanumGeometry = new THREE.CylinderGeometry(0.15, 0.15, 0.1, 16);
    const mecanumMaterial = new THREE.MeshStandardMaterial({
      color: 0x444444,
      metalness: 0.7,
      roughness: 0.3,
    });

    wheelPositions.forEach((pos, index) => {
      const wheel = new THREE.Mesh(mecanumGeometry, mecanumMaterial);
      wheel.position.set(pos.x, 0.15, pos.z);
      wheel.rotation.z = Math.PI / 2;
      wheel.castShadow = true;
      robotGroup.add(wheel);
    });

    robotGroup.userData = { type: ROBOT_TYPES.MECANUM };
    return robotGroup;
  }

  // Create an omnidirectional robot
  private static createOmnidirectionalRobot(): THREE.Group {
    const robotGroup = new THREE.Group();

    // Circular chassis
    const chassisGeometry = new THREE.CylinderGeometry(0.6, 0.6, 0.3, 16);
    const chassisMaterial = new THREE.MeshStandardMaterial({
      color: 0xFF9800, // Orange
      metalness: 0.3,
      roughness: 0.4,
    });
    const chassis = new THREE.Mesh(chassisGeometry, chassisMaterial);
    chassis.position.y = 0.15;
    chassis.castShadow = true;
    robotGroup.add(chassis);

    // Three omnidirectional wheels at 120-degree intervals
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3;
      const wheelGeometry = new THREE.SphereGeometry(0.12, 8, 8);
      const wheelMaterial = new THREE.MeshStandardMaterial({
        color: 0x555555,
        metalness: 0.6,
        roughness: 0.4,
      });
      const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
      wheel.position.set(
        Math.cos(angle) * 0.5,
        0.12,
        Math.sin(angle) * 0.5
      );
      wheel.castShadow = true;
      robotGroup.add(wheel);
    }

    robotGroup.userData = { type: ROBOT_TYPES.OMNIDIRECTIONAL };
    return robotGroup;
  }

  // Animate robot based on type
  static animateRobot(robotGroup: THREE.Group, robotType: RobotType, deltaTime: number) {
    const userData = robotGroup.userData;

    switch (robotType) {
      case ROBOT_TYPES.DIFFERENTIAL_DRIVE:
        if (userData.leftWheel && userData.rightWheel) {
          // Rotate wheels
          userData.leftWheel.rotation.x += deltaTime * 2;
          userData.rightWheel.rotation.x += deltaTime * 2;
        }
        if (userData.lidar) {
          // Rotate LiDAR sensor
          userData.lidar.rotation.y += deltaTime * 3;
        }
        break;

      case ROBOT_TYPES.MECANUM:
        // Animate mecanum wheels with slight rotation
        robotGroup.children.forEach(child => {
          if (child instanceof THREE.Mesh && child.geometry instanceof THREE.CylinderGeometry) {
            child.rotation.x += deltaTime * 1.5;
          }
        });
        break;

      case ROBOT_TYPES.OMNIDIRECTIONAL:
        // Rotate the entire robot slowly
        robotGroup.rotation.y += deltaTime * 0.5;
        break;
    }
  }

  // Get available robot types
  static getAvailableTypes(): RobotType[] {
    return Object.values(ROBOT_TYPES);
  }

  // Get robot type display name
  static getTypeName(robotType: RobotType): string {
    switch (robotType) {
      case ROBOT_TYPES.DIFFERENTIAL_DRIVE:
        return 'Differential Drive';
      case ROBOT_TYPES.MECANUM:
        return 'Mecanum Wheels';
      case ROBOT_TYPES.OMNIDIRECTIONAL:
        return 'Omnidirectional';
      default:
        return 'Unknown';
    }
  }
}

export default RobotModelLibrary;