/**
 * Advanced Part Renderer
 * Creates realistic 3D meshes for robot parts with proper materials and geometry
 */

import * as THREE from "three";
import { STLLoader } from "three-stdlib";
import { RobotPart, PartType } from "../../services/adapters/BackendAdapter";
import { PartDefinition } from "../../services/interfaces/IRobotBuilderService";

interface PartMaterial {
  color: number;
  metalness: number;
  roughness: number;
  emissive?: number;
}

// Material definitions for different part types
const PART_MATERIALS: Record<PartType, PartMaterial> = {
  [PartType.CHASSIS]: { color: 0x2c3e50, metalness: 0.3, roughness: 0.6 },
  [PartType.WHEEL]: { color: 0x1a1a1a, metalness: 0.1, roughness: 0.8 },
  [PartType.MOTOR]: { color: 0x34495e, metalness: 0.4, roughness: 0.5 },
  [PartType.SENSOR_ULTRASONIC]: {
    color: 0x3498db,
    metalness: 0.6,
    roughness: 0.3,
    emissive: 0x2980b9,
  },
  [PartType.SENSOR_CAMERA]: {
    color: 0x27ae60,
    metalness: 0.5,
    roughness: 0.4,
    emissive: 0x229954,
  },
  [PartType.SENSOR_LIDAR]: {
    color: 0xe74c3c,
    metalness: 0.7,
    roughness: 0.2,
    emissive: 0xc0392b,
  },
  [PartType.SENSOR_IMU]: { color: 0x9b59b6, metalness: 0.5, roughness: 0.3 },
  [PartType.CONTROLLER]: { color: 0x8e44ad, metalness: 0.6, roughness: 0.4 },
  [PartType.BATTERY]: { color: 0xd35400, metalness: 0.2, roughness: 0.6 },
  [PartType.ARM]: { color: 0x16a085, metalness: 0.4, roughness: 0.5 },
  [PartType.GRIPPER]: { color: 0xc0392b, metalness: 0.5, roughness: 0.4 },
};

export class PartRenderer {
  private static stlLoader = new STLLoader();
  private static stlCache = new Map<string, THREE.BufferGeometry>();

  // Mapping of part types to STL file paths
  private static STL_MODELS: Partial<Record<PartType, string>> = {
    [PartType.CHASSIS]: "/assets/parts/chassis_basic.stl",
    [PartType.WHEEL]: "/assets/parts/wheel_standard.stl",
    [PartType.MOTOR]: "/assets/parts/dc_motor.stl",
    [PartType.BATTERY]: "/assets/parts/battery_pack.stl",
  };

  /**
   * Create a 3D mesh for a robot part
   */
  static createPartMesh(
    part: RobotPart,
    partDef?: PartDefinition,
  ): THREE.Group {
    const group = new THREE.Group();
    group.name = part.id;
    group.userData = { partId: part.id, partType: part.type };

    const material = this.getMaterial(part.type);

    // Handle different dimension formats from OpenSCAD
    let dimensions = { width: 100, height: 50, depth: 100 };
    if (partDef?.dimensions) {
      const d = partDef.dimensions as any;
      dimensions = {
        width: d.width || d.diameter || 100,
        height: d.height || d.diameter || 50,
        depth: d.depth || d.length || 100,
      };
    }

    // Check if we have an STL model for this part type
    if (this.STL_MODELS[part.type]) {
      this.loadSTLModel(group, part.type, material, dimensions);
    } else {
      // Fallback to procedural geometry
      this.addGeometryByType(group, part.type, dimensions, material);
    }

    // Add port indicators (connection points)
    this.addPortIndicators(group, partDef);

    // Add selection highlight material (will be used on selection)
    group.userData.originalMaterial = material;

    // Position the part (already in world units from backend)
    group.position.set(part.position.x, part.position.y, part.position.z);

    // Apply rotation
    if (part.rotation) {
      group.rotation.x = (part.rotation.x * Math.PI) / 180;
      group.rotation.y = (part.rotation.y * Math.PI) / 180;
      group.rotation.z = (part.rotation.z * Math.PI) / 180;
    }

    return group;
  }

  /**
   * Load an STL model for a part
   */
  private static loadSTLModel(
    group: THREE.Group,
    partType: PartType,
    material: THREE.MeshStandardMaterial,
    dimensions: { width: number; height: number; depth: number },
  ): void {
    const stlPath = this.STL_MODELS[partType];
    if (!stlPath) return;

    const cacheKey = partType.toString();

    // Check cache first
    if (this.stlCache.has(cacheKey)) {
      const geometry = this.stlCache.get(cacheKey)!;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      // Apply scaling (STL is in mm, convert to world units)
      const SCALE = 30 / 1000; // Convert mm to meters then scale for visibility
      mesh.scale.set(SCALE, SCALE, SCALE);

      group.add(mesh);
      return;
    }

    // Load STL asynchronously
    this.stlLoader.load(
      stlPath,
      (geometry) => {
        // Cache the geometry
        this.stlCache.set(cacheKey, geometry);

        // Compute normals for proper lighting
        geometry.computeVertexNormals();

        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        // Apply scaling (STL is in mm, convert to world units)
        const SCALE = 30 / 1000; // Convert mm to meters then scale for visibility
        mesh.scale.set(SCALE, SCALE, SCALE);

        group.add(mesh);
      },
      undefined,
      (error) => {
        console.error(`Failed to load STL for ${partType}:`, error);
        // Fallback to procedural geometry
        this.addGeometryByType(group, partType, dimensions, material);
      },
    );
  }

  /**
   * Add geometry to the part based on its type
   */
  private static addGeometryByType(
    group: THREE.Group,
    partType: PartType,
    dimensions: { width: number; height: number; depth: number },
    material: THREE.MeshStandardMaterial,
  ): void {
    let geometry: THREE.BufferGeometry;
    let mesh: THREE.Mesh;

    // Convert mm to world units (divide by 1000 for meters, then scale up for visibility)
    const SCALE = 30; // Much larger scale for better proportions
    const w = (dimensions.width / 1000) * SCALE;
    const h = (dimensions.height / 1000) * SCALE;
    const d = (dimensions.depth / 1000) * SCALE;

    switch (partType) {
      case PartType.CHASSIS:
        // Main chassis box with beveled edges
        geometry = new THREE.BoxGeometry(w, h, d);
        mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);

        // Add mounting points (small cylinders on top)
        const mountPoints = [
          { x: w * 0.3, z: d * 0.3 },
          { x: w * 0.3, z: -d * 0.3 },
          { x: -w * 0.3, z: d * 0.3 },
          { x: -w * 0.3, z: -d * 0.3 },
        ];
        mountPoints.forEach((point) => {
          const mountGeom = new THREE.CylinderGeometry(0.02, 0.02, 0.02, 8);
          const mountMesh = new THREE.Mesh(mountGeom, material);
          mountMesh.position.set(point.x, h / 2 + 0.015, point.z);
          mountMesh.castShadow = true;
          mountMesh.receiveShadow = true;
          group.add(mountMesh);
        });
        break;

      case PartType.WHEEL:
        // Realistic wheel with rim and tire
        const rimGeom = new THREE.CylinderGeometry(w / 2, w / 2, d, 16);
        const rimMaterial = material.clone();
        rimMaterial.color.setHex(0x222222);
        const rimMesh = new THREE.Mesh(rimGeom, rimMaterial);
        rimMesh.rotation.z = Math.PI / 2;
        rimMesh.castShadow = true;
        rimMesh.receiveShadow = true;
        group.add(rimMesh);

        // Tire texture effect (darker outer edge)
        const tireGeom = new THREE.TorusGeometry(w / 2.05, d / 4, 8, 16);
        const tireMaterial = material.clone();
        tireMaterial.color.setHex(0x1a1a1a);
        const tireMesh = new THREE.Mesh(tireGeom, tireMaterial);
        tireMesh.rotation.y = Math.PI / 2;
        tireMesh.position.set(0, 0, 0);
        tireMesh.castShadow = true;
        group.add(tireMesh);
        break;

      case PartType.MOTOR:
        // Cylindrical motor with mounting brackets
        geometry = new THREE.CylinderGeometry(w / 2.5, w / 2.5, d, 16);
        mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);

        // Motor shaft (thin cylinder protruding from one end)
        const shaftGeom = new THREE.CylinderGeometry(0.008, 0.008, d * 1.2, 8);
        const shaftMaterial = material.clone();
        shaftMaterial.color.setHex(0x444444);
        const shaftMesh = new THREE.Mesh(shaftGeom, shaftMaterial);
        shaftMesh.position.z = d * 0.7;
        shaftMesh.castShadow = true;
        group.add(shaftMesh);

        // Mounting bracket
        const bracketGeom = new THREE.BoxGeometry(w * 0.3, h * 0.5, 0.01);
        const bracketMesh = new THREE.Mesh(bracketGeom, material);
        bracketMesh.position.y = -h * 0.3;
        bracketMesh.castShadow = true;
        group.add(bracketMesh);
        break;

      case PartType.SENSOR_CAMERA:
        // Camera module (small cube with lens)
        geometry = new THREE.BoxGeometry(w, h, d);
        mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);

        // Camera lens (sphere on front)
        const lensGeom = new THREE.SphereGeometry(w / 3, 16, 16);
        const lensMaterial = material.clone();
        lensMaterial.color.setHex(0x111111);
        lensMaterial.metalness = 0.9;
        lensMaterial.roughness = 0.1;
        const lensMesh = new THREE.Mesh(lensGeom, lensMaterial);
        lensMesh.position.z = d / 2 + 0.02;
        lensMesh.castShadow = true;
        group.add(lensMesh);
        break;

      case PartType.SENSOR_ULTRASONIC:
        // Two ultrasonic sensor heads
        geometry = new THREE.BoxGeometry(w, h, d);
        mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);

        // Two sensor heads (cylinders)
        const sensorHeadDist = w * 0.3;
        [-sensorHeadDist, sensorHeadDist].forEach((offset) => {
          const headGeom = new THREE.CylinderGeometry(0.015, 0.015, 0.02, 8);
          const headMesh = new THREE.Mesh(headGeom, material);
          headMesh.position.set(offset, h / 2 + 0.015, 0);
          headMesh.castShadow = true;
          group.add(headMesh);
        });
        break;

      case PartType.SENSOR_LIDAR:
        // LiDAR module (rotating top)
        geometry = new THREE.CylinderGeometry(w / 2, w / 2, h / 2, 16);
        mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);

        // Rotating head
        const lidarHeadGeom = new THREE.CylinderGeometry(
          w / 2.2,
          w / 2.2,
          0.015,
          16,
        );
        const lidarHeadMaterial = material.clone();
        lidarHeadMaterial.color.setHex(0xd35400);
        const lidarHeadMesh = new THREE.Mesh(lidarHeadGeom, lidarHeadMaterial);
        lidarHeadMesh.position.y = h / 2 + 0.02;
        lidarHeadMesh.castShadow = true;
        lidarHeadMesh.userData.isRotating = true;
        group.add(lidarHeadMesh);
        break;

      case PartType.SENSOR_IMU:
        // IMU module (small compact box)
        geometry = new THREE.BoxGeometry(w * 0.6, h * 0.6, d * 0.6);
        mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);

        // Status LED
        const ledGeom = new THREE.SphereGeometry(0.005, 8, 8);
        const ledMaterial = material.clone();
        ledMaterial.color.setHex(0x00ff00);
        ledMaterial.emissive = new THREE.Color(0x00ff00);
        ledMaterial.emissiveIntensity = 0.5;
        const ledMesh = new THREE.Mesh(ledGeom, ledMaterial);
        ledMesh.position.set(w * 0.3, h * 0.3, 0);
        group.add(ledMesh);
        break;

      case PartType.CONTROLLER:
        // Microcontroller board
        geometry = new THREE.BoxGeometry(w, h, d);
        mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);

        // Port connectors
        const portCount = 4;
        for (let i = 0; i < portCount; i++) {
          const portGeom = new THREE.BoxGeometry(0.01, 0.008, 0.015);
          const portMesh = new THREE.Mesh(portGeom, material);
          portMesh.position.x = -w / 2 - 0.01;
          portMesh.position.y = (i - portCount / 2) * 0.02;
          portMesh.castShadow = true;
          group.add(portMesh);
        }
        break;

      case PartType.BATTERY:
        // Battery pack (rounded box)
        geometry = new THREE.BoxGeometry(w, h, d);
        mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);

        // Battery terminal (+/-)
        const terminalGeom = new THREE.CylinderGeometry(0.01, 0.01, 0.005, 8);
        [-0.015, 0.015].forEach((offset) => {
          const terminalMesh = new THREE.Mesh(terminalGeom, material);
          terminalMesh.position.set(offset, h / 2 + 0.01, 0);
          terminalMesh.castShadow = true;
          group.add(terminalMesh);
        });
        break;

      case PartType.ARM:
        // Robotic arm (simplified - segments)
        const segmentCount = Math.min(
          3,
          Math.max(1, (dimensions.width / 50) | 0),
        );
        const segmentLength = d / segmentCount;

        for (let i = 0; i < segmentCount; i++) {
          const segGeom = new THREE.BoxGeometry(
            w * 0.3,
            h * 0.3,
            segmentLength,
          );
          const segMesh = new THREE.Mesh(segGeom, material);
          segMesh.position.z = -d / 2 + segmentLength * (i + 0.5);
          segMesh.castShadow = true;
          group.add(segMesh);

          // Joint spheres
          if (i < segmentCount - 1) {
            const jointGeom = new THREE.SphereGeometry(w * 0.2, 8, 8);
            const jointMesh = new THREE.Mesh(jointGeom, material);
            jointMesh.position.z = -d / 2 + segmentLength * (i + 1);
            jointMesh.castShadow = true;
            group.add(jointMesh);
          }
        }
        break;

      case PartType.GRIPPER:
        // Gripper (two finger design)
        geometry = new THREE.BoxGeometry(w * 0.4, h, d * 0.3);
        mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        group.add(mesh);

        // Two fingers
        [-w * 0.3, w * 0.3].forEach((offset) => {
          const fingerGeom = new THREE.BoxGeometry(w * 0.2, h * 0.4, d * 0.2);
          const fingerMesh = new THREE.Mesh(fingerGeom, material);
          fingerMesh.position.x = offset;
          fingerMesh.position.y = h * 0.3;
          fingerMesh.castShadow = true;
          group.add(fingerMesh);
        });
        break;

      default:
        // Default generic box
        geometry = new THREE.BoxGeometry(w, h, d);
        mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
    }
  }

  /**
   * Add visual port indicators to show connection points
   */
  private static addPortIndicators(
    group: THREE.Group,
    partDef?: PartDefinition,
  ): void {
    if (!partDef?.ports || partDef.ports.length === 0) return;

    const portMaterial = new THREE.MeshStandardMaterial({
      color: 0xffff00,
      metalness: 0.8,
      roughness: 0.1,
      emissive: 0xffff00,
      emissiveIntensity: 0.3,
    });

    partDef.ports.forEach((port, index) => {
      const portGeom = new THREE.SphereGeometry(0.01, 8, 8);
      const portMesh = new THREE.Mesh(portGeom, portMaterial);

      // Position port based on definition or distribute around part
      if (port.position) {
        portMesh.position.set(
          port.position.x,
          port.position.y,
          port.position.z,
        );
      } else {
        // Default distribution
        const angle = (index / Math.max(1, partDef.ports.length)) * Math.PI * 2;
        portMesh.position.set(
          Math.cos(angle) * 0.06,
          0,
          Math.sin(angle) * 0.06,
        );
      }

      group.add(portMesh);
    });
  }

  /**
   * Create a material for a part type
   */
  private static getMaterial(partType: PartType): THREE.MeshStandardMaterial {
    const matDef = PART_MATERIALS[partType];
    const material = new THREE.MeshStandardMaterial({
      color: matDef.color,
      metalness: matDef.metalness,
      roughness: matDef.roughness,
    });

    if (matDef.emissive) {
      material.emissive = new THREE.Color(matDef.emissive);
      material.emissiveIntensity = 0.2;
    }

    return material;
  }

  /**
   * Highlight a selected part
   */
  static highlightPart(group: THREE.Group, highlight: boolean): void {
    group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        if (highlight) {
          child.material = (
            child.material as THREE.MeshStandardMaterial
          ).clone();
          (
            child.material as THREE.MeshStandardMaterial
          ).emissive.multiplyScalar(2);
          (child.material as THREE.MeshStandardMaterial).emissiveIntensity =
            0.5;
        } else {
          // Reset to original material
          const original = group.userData.originalMaterial;
          if (original) {
            child.material = original.clone();
          }
        }
      }
    });
  }

  /**
   * Create connection line with visual styling
   */
  static createConnectionLine(
    fromPos: THREE.Vector3,
    toPos: THREE.Vector3,
    connectionType: "mechanical" | "electrical" | "data",
  ): THREE.Line {
    const points = [fromPos, toPos];
    const geometry = new THREE.BufferGeometry().setFromPoints(points);

    let color = 0x74a8a4;
    let linewidth = 2;
    let dashSize = 0;

    switch (connectionType) {
      case "mechanical":
        color = 0xff6b6b;
        linewidth = 3;
        break;
      case "electrical":
        color = 0xffd43b;
        linewidth = 2;
        dashSize = 0.01;
        break;
      case "data":
        color = 0x74c0fc;
        linewidth = 2;
        dashSize = 0.02;
        break;
    }

    const material = new THREE.LineBasicMaterial({
      color,
      linewidth,
      transparent: true,
      opacity: 0.8,
    });

    return new THREE.Line(geometry, material);
  }
}
