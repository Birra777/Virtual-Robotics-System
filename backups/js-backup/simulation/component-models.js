/**
 * Component Models - 3D model definitions for robot components
 * Inspired by Gazebo robotics platform
 */
// THREE.js is expected to be available globally
export class ComponentModels {
  constructor(scene) {
    this.scene = scene;
    this.meshes = {};
    
    // Check if THREE is available
    if (!window.THREE) {
      console.error('THREE.js is not loaded!');
      return;
    }
    
    // Default material settings
    this.materials = {
      chassis: new window.THREE.MeshPhongMaterial({
        color: 0x2196F3,
        shininess: 50,
        specular: 0x111111
      }),
      wheel: new window.THREE.MeshPhongMaterial({
        color: 0x333333,
        shininess: 30,
        specular: 0x222222
      }),
      motor: new window.THREE.MeshPhongMaterial({
        color: 0x666666,
        shininess: 80,
        specular: 0x555555
      }),
      sensor: new window.THREE.MeshPhongMaterial({
        color: 0xff0000,
        shininess: 70,
        specular: 0x222222
      }),
      arm: new window.THREE.MeshPhongMaterial({
        color: 0x999999,
        shininess: 50,
        specular: 0x222222
      }),
      joint: new window.THREE.MeshPhongMaterial({
        color: 0x444444,
        shininess: 60,
        specular: 0x333333
      })
    };
  }
  
  /**
   * Creates a detailed chassis model
   */
  createChassis(config = {}) {
    // Create the main body
    const width = config.width || 1;
    const height = config.height || 0.5;
    const length = config.length || 1.5;
    
    // Create the group to hold all chassis parts
    const chassisGroup = new window.THREE.Group();
    
    // Main body - more complex geometry with beveled edges
    const bodyGeometry = new window.THREE.BoxGeometry(width, height, length);
    const bodyMaterial = this.materials.chassis.clone();
    
    if (config.color) {
      bodyMaterial.color.set(config.color);
    }
    
    const body = new window.THREE.Mesh(bodyGeometry, bodyMaterial);
    body.castShadow = true;
    body.receiveShadow = true;
    chassisGroup.add(body);
    
    // Add top section - slightly smaller than the main body
    const topWidth = width * 0.8;
    const topHeight = height * 0.3;
    const topLength = length * 0.7;
    
    const topGeometry = new window.THREE.BoxGeometry(topWidth, topHeight, topLength);
    const top = new window.THREE.Mesh(topGeometry, bodyMaterial);
    top.position.y = height / 2 + topHeight / 2;
    top.castShadow = true;
    top.receiveShadow = true;
    chassisGroup.add(top);
    
    // Add some detail elements
    this.addChassisDetails(chassisGroup, width, height, length, bodyMaterial);
    
    return chassisGroup;
  }
  
  /**
   * Add detailed elements to the chassis
   */
  addChassisDetails(chassisGroup, width, height, length, material) {
    // Front bumper
    const bumperGeometry = new window.THREE.BoxGeometry(width * 0.9, height * 0.2, length * 0.05);
    const bumper = new window.THREE.Mesh(bumperGeometry, material);
    bumper.position.set(0, -height * 0.2, length / 2);
    bumper.castShadow = true;
    chassisGroup.add(bumper);
    
    // Headlights
    const headlightGeometry = new window.THREE.CylinderGeometry(width * 0.06, width * 0.06, width * 0.02, 16);
    const headlightMaterial = new window.THREE.MeshPhongMaterial({
      color: 0xffffcc,
      emissive: 0xffffcc,
      emissiveIntensity: 0.5,
      shininess: 100
    });
    
    const leftHeadlight = new window.THREE.Mesh(headlightGeometry, headlightMaterial);
    leftHeadlight.rotation.z = Math.PI / 2;
    leftHeadlight.position.set(width * 0.3, 0, length / 2 + 0.01);
    chassisGroup.add(leftHeadlight);
    
    const rightHeadlight = new window.THREE.Mesh(headlightGeometry, headlightMaterial);
    rightHeadlight.rotation.z = Math.PI / 2;
    rightHeadlight.position.set(-width * 0.3, 0, length / 2 + 0.01);
    chassisGroup.add(rightHeadlight);
    
    // Windshield
    const windshieldGeometry = new window.THREE.PlaneGeometry(width * 0.6, height * 0.4);
    const windshieldMaterial = new window.THREE.MeshPhongMaterial({
      color: 0x3399ff,
      transparent: true,
      opacity: 0.7,
      shininess: 90,
      specular: 0x999999
    });
    
    const windshield = new window.THREE.Mesh(windshieldGeometry, windshieldMaterial);
    windshield.rotation.x = Math.PI / 4;
    windshield.position.set(0, height / 2 + 0.1, length / 4);
    chassisGroup.add(windshield);
  }
  
  /**
   * Creates a detailed wheel model
   */
  createWheel(config = {}) {
    const radius = config.radius || 0.2;
    const width = config.width || 0.1;
    
    // Create a group to hold wheel parts
    const wheelGroup = new window.THREE.Group();
    
    // Create the main wheel cylinder
    const wheelGeometry = new window.THREE.CylinderGeometry(radius, radius, width, 24);
    const wheelMaterial = this.materials.wheel.clone();
    
    if (config.color) {
      wheelMaterial.color.set(config.color);
    }
    
    const wheel = new window.THREE.Mesh(wheelGeometry, wheelMaterial);
    wheel.rotation.x = Math.PI / 2;
    wheel.castShadow = true;
    wheel.receiveShadow = true;
    wheelGroup.add(wheel);
    
    // Add wheel hub cap
    const hubCapRadius = radius * 0.6;
    const hubCapGeometry = new window.THREE.CircleGeometry(hubCapRadius, 16);
    const hubCapMaterial = new window.THREE.MeshPhongMaterial({
      color: 0x888888,
      shininess: 80,
      specular: 0x333333
    });
    
    const hubCap = new window.THREE.Mesh(hubCapGeometry, hubCapMaterial);
    hubCap.position.set(0, 0, width / 2 + 0.001);
    hubCap.rotation.y = Math.PI;
    hubCap.castShadow = false;
    wheelGroup.add(hubCap);
    
    // Add wheel hub cap bolts
    this.addWheelBolts(wheelGroup, hubCapRadius, width);
    
    // Add tread pattern
    this.addWheelTreads(wheelGroup, radius, width);
    
    return wheelGroup;
  }
  
  /**
   * Add bolts to wheel hub cap
   */
  addWheelBolts(wheelGroup, hubCapRadius, width) {
    const boltGeometry = new window.THREE.CylinderGeometry(hubCapRadius * 0.1, hubCapRadius * 0.1, 0.02, 8);
    const boltMaterial = new window.THREE.MeshPhongMaterial({
      color: 0x444444,
      shininess: 90
    });
    
    // Add some bolts around the hub
    const numBolts = 5;
    const boltRadius = hubCapRadius * 0.7;
    
    for (let i = 0; i < numBolts; i++) {
      const angle = (i / numBolts) * Math.PI * 2;
      const bolt = new window.THREE.Mesh(boltGeometry, boltMaterial);
      bolt.position.set(
        Math.sin(angle) * boltRadius,
        Math.cos(angle) * boltRadius,
        width / 2 + 0.015
      );
      bolt.rotation.y = Math.PI;
      wheelGroup.add(bolt);
    }
  }
  
  /**
   * Add tread pattern to wheel
   */
  addWheelTreads(wheelGroup, radius, width) {
    const numTreads = 12;
    
    for (let i = 0; i < numTreads; i++) {
      const angle = (i / numTreads) * Math.PI * 2;
      
      // Create tread geometry
      const treadGeometry = new window.THREE.BoxGeometry(0.02, width * 1.01, radius * 0.2);
      const treadMaterial = new window.THREE.MeshPhongMaterial({
        color: 0x222222,
        shininess: 10
      });
      
      const tread = new window.THREE.Mesh(treadGeometry, treadMaterial);
      
      // Position at angle around wheel perimeter
      tread.position.set(
        Math.sin(angle) * (radius - 0.02),
        0,
        Math.cos(angle) * (radius - 0.02)
      );
      
      // Rotate to face center
      tread.rotation.y = angle;
      
      wheelGroup.add(tread);
    }
  }
  
  /**
   * Creates a detailed sensor model
   */
  createSensor(config = {}) {
    // Determine which type of sensor to create
    const sensorType = config.type || 'distance';
    const method = `create${this.capitalizeFirstLetter(sensorType)}Sensor`;
    
    // Call the appropriate method if it exists, otherwise create a default sensor
    if (typeof this[method] === 'function') {
      return this[method](config);
    }
    
    return this.createDefaultSensor(config);
  }
  
  /**
   * Creates a distance sensor model
   */
  createDistanceSensor(config = {}) {
    const sensorGroup = new window.THREE.Group();
    
    // Base
    const baseGeometry = new window.THREE.BoxGeometry(0.1, 0.1, 0.05);
    const baseMaterial = this.materials.sensor.clone();
    
    if (config.color) {
      baseMaterial.color.set(config.color);
    }
    
    const base = new window.THREE.Mesh(baseGeometry, baseMaterial);
    base.castShadow = true;
    sensorGroup.add(base);
    
    // Emitter lens
    const lensGeometry = new window.THREE.SphereGeometry(0.03, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const lensMaterial = new window.THREE.MeshPhongMaterial({
      color: 0x00ffff,
      transparent: true,
      opacity: 0.8,
      shininess: 100,
      specular: 0x99ffff
    });
    
    const lens = new window.THREE.Mesh(lensGeometry, lensMaterial);
    lens.position.set(0, 0, 0.025 + 0.015);
    lens.rotation.x = Math.PI;
    sensorGroup.add(lens);
    
    // Add connectors
    const connectorGeometry = new window.THREE.CylinderGeometry(0.01, 0.01, 0.05, 8);
    const connectorMaterial = new window.THREE.MeshPhongMaterial({
      color: 0x333333
    });
    
    const connector1 = new window.THREE.Mesh(connectorGeometry, connectorMaterial);
    connector1.rotation.x = Math.PI / 2;
    connector1.position.set(0.03, -0.03, -0.02);
    sensorGroup.add(connector1);
    
    const connector2 = new window.THREE.Mesh(connectorGeometry, connectorMaterial);
    connector2.rotation.x = Math.PI / 2;
    connector2.position.set(-0.03, -0.03, -0.02);
    sensorGroup.add(connector2);
    
    // Visualization of sensing beam when active
    const beamGeometry = new window.THREE.CylinderGeometry(0.005, 0.02, 1, 8);
    const beamMaterial = new window.THREE.MeshBasicMaterial({
      color: 0x00ffff,
      transparent: true,
      opacity: 0.2
    });
    
    const beam = new window.THREE.Mesh(beamGeometry, beamMaterial);
    beam.position.set(0, 0, 0.5); // Position it 0.5 units away from origin
    beam.rotation.x = Math.PI / 2;
    beam.visible = false; // Initially hidden
    
    // Store reference to beam for later activation
    sensorGroup.userData.beam = beam;
    sensorGroup.add(beam);
    
    return sensorGroup;
  }
  
  /**
   * Creates a color sensor model
   */
  createColorSensor(config = {}) {
    const sensorGroup = new window.THREE.Group();
    
    // Base
    const baseGeometry = new window.THREE.CylinderGeometry(0.05, 0.05, 0.05, 16);
    const baseMaterial = new window.THREE.MeshPhongMaterial({
      color: 0x333333,
      shininess: 70
    });
    
    const base = new window.THREE.Mesh(baseGeometry, baseMaterial);
    base.rotation.x = Math.PI / 2;
    base.castShadow = true;
    sensorGroup.add(base);
    
    // Sensor face with multiple elements
    const faceGeometry = new window.THREE.CircleGeometry(0.04, 16);
    const faceMaterial = new window.THREE.MeshPhongMaterial({
      color: 0xffffff,
      shininess: 90
    });
    
    const face = new window.THREE.Mesh(faceGeometry, faceMaterial);
    face.position.set(0, 0, 0.025 + 0.001);
    face.rotation.x = Math.PI;
    sensorGroup.add(face);
    
    // Add RGB elements
    const elementRadius = 0.01;
    const elementGeometry = new window.THREE.CircleGeometry(elementRadius, 8);
    
    const redMaterial = new window.THREE.MeshPhongMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 0.3 });
    const greenMaterial = new window.THREE.MeshPhongMaterial({ color: 0x00ff00, emissive: 0x00ff00, emissiveIntensity: 0.3 });
    const blueMaterial = new window.THREE.MeshPhongMaterial({ color: 0x0000ff, emissive: 0x0000ff, emissiveIntensity: 0.3 });
    
    const redElement = new window.THREE.Mesh(elementGeometry, redMaterial);
    redElement.position.set(-0.02, 0, 0.026);
    redElement.rotation.x = Math.PI;
    sensorGroup.add(redElement);
    
    const greenElement = new window.THREE.Mesh(elementGeometry, greenMaterial);
    greenElement.position.set(0, 0, 0.026);
    greenElement.rotation.x = Math.PI;
    sensorGroup.add(greenElement);
    
    const blueElement = new window.THREE.Mesh(elementGeometry, blueMaterial);
    blueElement.position.set(0.02, 0, 0.026);
    blueElement.rotation.x = Math.PI;
    sensorGroup.add(blueElement);
    
    return sensorGroup;
  }
  
  /**
   * Creates a default sensor model
   */
  createDefaultSensor(config = {}) {
    // Create a basic sensor box
    const sensorGeometry = new window.THREE.BoxGeometry(0.1, 0.1, 0.1);
    const sensorMaterial = this.materials.sensor.clone();
    
    if (config.color) {
      sensorMaterial.color.set(config.color);
    }
    
    const sensor = new window.THREE.Mesh(sensorGeometry, sensorMaterial);
    sensor.castShadow = true;
    
    return sensor;
  }
  
  /**
   * Creates a detailed robotic arm model
   */
  createRoboticArm(config = {}) {
    const armGroup = new window.THREE.Group();
    
    // Create the base - more detailed
    const baseRadius = 0.15;
    const baseGeometry = new window.THREE.CylinderGeometry(baseRadius, baseRadius * 1.2, 0.1, 16);
    const baseMaterial = this.materials.arm.clone();
    
    if (config.color) {
      baseMaterial.color.set(config.color);
    }
    
    const base = new window.THREE.Mesh(baseGeometry, baseMaterial);
    base.castShadow = true;
    armGroup.add(base);
    
    // Add rotational joint
    const jointRadius = 0.1;
    const jointGeometry = new window.THREE.SphereGeometry(jointRadius, 16, 16);
    const jointMaterial = this.materials.joint.clone();
    
    const baseJoint = new window.THREE.Mesh(jointGeometry, jointMaterial);
    baseJoint.position.y = 0.1;
    baseJoint.castShadow = true;
    armGroup.add(baseJoint);
    
    // Create arm segments
    const segments = config.segments || 3;
    let previousJoint = baseJoint;
    let totalHeight = 0.1; // Start after the base
    
    for (let i = 0; i < segments; i++) {
      const segmentLength = (config.length || 0.5) * (1 - i * 0.15); // Slightly shorter segments as we go up
      const segmentWidth = 0.08 * (1 - i * 0.15); // Slightly thinner segments as we go up
      
      // Create segment with proper joint attachment
      const segment = this.createArmSegment(segmentLength, segmentWidth, baseMaterial, jointMaterial);
      segment.position.y = totalHeight;
      armGroup.add(segment);
      
      // Update for next segment
      totalHeight += segmentLength;
    }
    
    // Add a simple gripper at the end
    if (segments > 0) {
      const gripper = this.createGripper(0.15, 0.05, baseMaterial);
      gripper.position.y = totalHeight;
      armGroup.add(gripper);
    }
    
    return armGroup;
  }
  
  /**
   * Creates a robotic arm segment with joint
   */
  createArmSegment(length, width, material, jointMaterial) {
    const segmentGroup = new window.THREE.Group();
    
    // Create segment body
    const segmentGeometry = new window.THREE.BoxGeometry(width, length, width);
    const segment = new window.THREE.Mesh(segmentGeometry, material);
    segment.position.y = length / 2;
    segment.castShadow = true;
    segmentGroup.add(segment);
    
    // Add joint at the end
    const jointRadius = width * 0.8;
    const jointGeometry = new window.THREE.SphereGeometry(jointRadius, 16, 16);
    const joint = new window.THREE.Mesh(jointGeometry, jointMaterial);
    joint.position.y = length;
    joint.castShadow = true;
    segmentGroup.add(joint);
    
    // Add some details to the segment
    const detailGeometry = new window.THREE.CylinderGeometry(width * 0.1, width * 0.1, length * 0.8, 8);
    const detailMaterial = new window.THREE.MeshPhongMaterial({
      color: 0x333333,
      shininess: 50
    });
    
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;
      const xOffset = Math.sin(angle) * (width * 0.3);
      const zOffset = Math.cos(angle) * (width * 0.3);
      
      const detail = new window.THREE.Mesh(detailGeometry, detailMaterial);
      detail.position.set(xOffset, length / 2, zOffset);
      segmentGroup.add(detail);
    }
    
    return segmentGroup;
  }
  
  /**
   * Creates a simple gripper for the robotic arm
   */
  createGripper(size, width, material) {
    const gripperGroup = new window.THREE.Group();
    
    // Central mount
    const mountGeometry = new window.THREE.CylinderGeometry(width * 1.5, width * 1.5, width, 16);
    const mount = new window.THREE.Mesh(mountGeometry, material);
    mount.castShadow = true;
    gripperGroup.add(mount);
    
    // Gripper fingers
    const fingerGeometry = new window.THREE.BoxGeometry(width, size, width);
    const fingerMaterial = new window.THREE.MeshPhongMaterial({
      color: 0x333333,
      shininess: 70
    });
    
    // Left finger
    const leftFinger = new window.THREE.Mesh(fingerGeometry, fingerMaterial);
    leftFinger.position.set(size / 2, size / 2, 0);
    leftFinger.rotation.z = Math.PI / 4;
    leftFinger.castShadow = true;
    gripperGroup.add(leftFinger);
    
    // Right finger
    const rightFinger = new window.THREE.Mesh(fingerGeometry, fingerMaterial);
    rightFinger.position.set(-size / 2, size / 2, 0);
    rightFinger.rotation.z = -Math.PI / 4;
    rightFinger.castShadow = true;
    gripperGroup.add(rightFinger);
    
    return gripperGroup;
  }
  
  /**
   * Creates a motor model
   */
  createMotor(config = {}) {
    const motorGroup = new window.THREE.Group();
    
    // Motor body
    const radius = config.radius || 0.1;
    const length = config.length || 0.2;
    
    const bodyGeometry = new window.THREE.CylinderGeometry(radius, radius, length, 16);
    const bodyMaterial = this.materials.motor.clone();
    
    if (config.color) {
      bodyMaterial.color.set(config.color);
    }
    
    const body = new window.THREE.Mesh(bodyGeometry, bodyMaterial);
    body.rotation.z = Math.PI / 2; // Lay motor on its side
    body.castShadow = true;
    motorGroup.add(body);
    
    // Add shaft
    const shaftGeometry = new window.THREE.CylinderGeometry(radius * 0.2, radius * 0.2, length * 0.4, 16);
    const shaftMaterial = new window.THREE.MeshPhongMaterial({
      color: 0xcccccc,
      metalness: 0.8,
      shininess: 90
    });
    
    const shaft = new window.THREE.Mesh(shaftGeometry, shaftMaterial);
    shaft.position.set(length * 0.6, 0, 0);
    shaft.rotation.z = Math.PI / 2;
    shaft.castShadow = true;
    motorGroup.add(shaft);
    
    // Add cooling fins
    const finGeometry = new window.THREE.BoxGeometry(length * 0.8, radius * 2, radius * 0.1);
    const finMaterial = new window.THREE.MeshPhongMaterial({
      color: 0x444444,
      shininess: 50
    });
    
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;
      
      const fin = new window.THREE.Mesh(finGeometry, finMaterial);
      fin.position.set(0, Math.sin(angle) * radius * 0.7, Math.cos(angle) * radius * 0.7);
      fin.rotation.x = angle;
      motorGroup.add(fin);
    }
    
    // Add wires
    const wireGeometry = new window.THREE.CylinderGeometry(radius * 0.05, radius * 0.05, length * 0.3, 8);
    const wireMaterial = new window.THREE.MeshPhongMaterial({
      color: 0xff0000, // Red wire
      shininess: 30
    });
    
    const redWire = new window.THREE.Mesh(wireGeometry, wireMaterial);
    redWire.position.set(-length * 0.55, radius * 0.4, 0);
    redWire.rotation.z = Math.PI / 2;
    motorGroup.add(redWire);
    
    const blackWireMaterial = new window.THREE.MeshPhongMaterial({
      color: 0x111111, // Black wire
      shininess: 30
    });
    
    const blackWire = new window.THREE.Mesh(wireGeometry, blackWireMaterial);
    blackWire.position.set(-length * 0.55, -radius * 0.4, 0);
    blackWire.rotation.z = Math.PI / 2;
    motorGroup.add(blackWire);
    
    return motorGroup;
  }
  
  /**
   * Utility function to capitalize the first letter of a string
   */
  capitalizeFirstLetter(string) {
    return string.charAt(0).toUpperCase() + string.slice(1);
  }
}
