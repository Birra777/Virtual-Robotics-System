/**
 * Robot Preview Component
 * 3D visualization of the robot design using Three.js
 * CLEAN IMPLEMENTATION - Uses manual raycasting for dragging (NO TransformControls)
 */

import React, { useRef, useEffect, useState, useCallback } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";
import { TransformControls } from "three-stdlib";
import { STLLoader } from "three-stdlib";
import {
  RobotDesign,
  RobotPart,
  PartType,
} from "../../services/adapters/BackendAdapter";
import { PartDefinition } from "../../services/interfaces/IRobotBuilderService";
import { CubeIcon, ArrowPathIcon, LinkIcon } from "@heroicons/react/24/outline";

interface RobotPreviewProps {
  robotDesign: RobotDesign;
  partLibrary?: PartDefinition[];
  selectedPart?: RobotPart | null;
  onPartSelect?: (part: RobotPart | null) => void;
  onPartMove?: (
    partId: string,
    newPosition: { x: number; y: number; z: number },
  ) => void;
  onPartConnect?: (fromPartId: string, toPartId: string) => void;
  showGrid?: boolean;
  autoRotate?: boolean;
  className?: string;
}

interface ThreeJSObjects {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  controls: OrbitControls;
  transformControls: TransformControls;
  partMeshes: Map<string, THREE.Object3D>;
  connectionLines: THREE.Group;
  grid?: THREE.GridHelper;
}

interface DragState {
  isDragging: boolean;
  partId: string | null;
  dragPlane: THREE.Plane;
  offset: THREE.Vector3;
  originalPosition: THREE.Vector3;
}

// STL loader and cache (shared across all instances)
const stlLoader = new STLLoader();
const stlCache = new Map<string, THREE.BufferGeometry>();

// Mapping of part types to STL file paths
const STL_MODELS: Partial<Record<PartType, string>> = {
  [PartType.CHASSIS]: "/assets/parts/chassis_basic.stl",
  [PartType.WHEEL]: "/assets/parts/wheel_standard.stl",
  [PartType.MOTOR]: "/assets/parts/dc_motor.stl",
  [PartType.BATTERY]: "/assets/parts/battery_pack.stl",
};

export const RobotPreview: React.FC<RobotPreviewProps> = ({
  robotDesign,
  partLibrary = [],
  selectedPart,
  onPartSelect,
  onPartMove,
  onPartConnect,
  showGrid = true,
  autoRotate = false,
  className = "",
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const threeObjectsRef = useRef<ThreeJSObjects | null>(null);
  const animationRef = useRef<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<
    "perspective" | "top" | "front" | "side"
  >("perspective");

  // Drag state
  const dragStateRef = useRef<DragState>({
    isDragging: false,
    partId: null,
    dragPlane: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
    offset: new THREE.Vector3(),
    originalPosition: new THREE.Vector3(),
  });

  // Raycasting
  const raycaster = useRef(new THREE.Raycaster());
  const mouse = useRef(new THREE.Vector2());
  const snapThreshold = 0.2;
  const [snapTarget, setSnapTarget] = useState<string | null>(null);

  // Connection mode
  const [connectionMode, setConnectionMode] = useState(false);
  const [firstSelectedForConnection, setFirstSelectedForConnection] = useState<
    string | null
  >(null);

  // Initialize Three.js scene
  const initializeThreeJS = useCallback(() => {
    if (!mountRef.current) return null;

    // Clear any existing canvas elements
    const existingCanvas = mountRef.current.querySelector("canvas");
    if (existingCanvas) {
      existingCanvas.remove();
    }

    const width = mountRef.current.clientWidth;
    const height = mountRef.current.clientHeight;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a1a);

    // Camera positioned to see parts better (adjusted for 30x scale)
    const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 10000);
    camera.position.set(15, 12, 15);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();

    // Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    mountRef.current.appendChild(renderer.domElement);

    // Enhanced lighting for better visibility
    const ambientLight = new THREE.AmbientLight(0x404040, 1.0);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.2);
    directionalLight.position.set(10, 10, 5);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    scene.add(directionalLight);

    const hemisphereLight = new THREE.HemisphereLight(0x87ceeb, 0x8b4513, 0.8);
    scene.add(hemisphereLight);

    const pointLight = new THREE.PointLight(0xffffff, 0.8, 20);
    pointLight.position.set(5, 5, 5);
    scene.add(pointLight);

    // Grid
    let grid: THREE.GridHelper | undefined;
    if (showGrid) {
      grid = new THREE.GridHelper(20, 20, 0x444444, 0x222222);
      scene.add(grid);
    }

    // OrbitControls for camera rotation
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.screenSpacePanning = false;
    controls.minDistance = 1;
    controls.maxDistance = 50;
    controls.maxPolarAngle = Math.PI / 2;

    // TransformControls for moving/rotating parts
    const transformControls = new TransformControls(
      camera,
      renderer.domElement,
    );
    transformControls.setMode("translate"); // Default to translate mode
    transformControls.setSize(0.5); // Smaller gizmo size
    transformControls.setSpace("local"); // Use local space to preserve camera angle
    scene.add(transformControls);

    // Disable orbit controls when using transform controls
    (transformControls as any).addEventListener(
      "dragging-changed",
      (event: any) => {
        controls.enabled = !event.value;
      },
    );

    const threeObjects: ThreeJSObjects = {
      scene,
      camera,
      renderer,
      controls,
      transformControls,
      partMeshes: new Map(),
      connectionLines: new THREE.Group(),
      grid,
    };

    scene.add(threeObjects.connectionLines);

    return threeObjects;
  }, [showGrid]);

  // Get material for STL models based on part type
  const getStlMaterial = (partType: PartType): THREE.MeshStandardMaterial => {
    switch (partType) {
      case PartType.CHASSIS:
        return new THREE.MeshStandardMaterial({
          color: 0x606060,
          metalness: 0.3,
          roughness: 0.7,
        });
      case PartType.WHEEL:
        return new THREE.MeshStandardMaterial({
          color: 0x2c2c2c,
          metalness: 0.1,
          roughness: 0.9,
        });
      case PartType.MOTOR:
        return new THREE.MeshStandardMaterial({
          color: 0x4a5568,
          metalness: 0.5,
          roughness: 0.5,
        });
      case PartType.BATTERY:
        return new THREE.MeshStandardMaterial({
          color: 0xe53e3e,
          metalness: 0.2,
          roughness: 0.7,
        });
      default:
        return new THREE.MeshStandardMaterial({
          color: 0x888888,
          metalness: 0.3,
          roughness: 0.7,
        });
    }
  };

  // Create part mesh based on part type
  const createPartMesh = (
    part: RobotPart,
    partDef?: PartDefinition,
  ): THREE.Object3D => {
    const group = new THREE.Group();
    group.name = part.id;

    let geometry: THREE.BufferGeometry;
    let material: THREE.Material;

    // Get dimensions from part definition or use defaults
    const dimensions = partDef?.dimensions || {
      width: 100,
      height: 50,
      depth: 100,
    };

    // Check if we have an STL model for this part type
    const stlPath = STL_MODELS[part.type];
    if (stlPath) {
      // Try to load STL model
      const cacheKey = part.type.toString();

      // Check cache first
      if (stlCache.has(cacheKey)) {
        const stlGeometry = stlCache.get(cacheKey)!;
        const stlMaterial = getStlMaterial(part.type);
        const mesh = new THREE.Mesh(stlGeometry, stlMaterial);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        // Apply scaling (STL is in mm, convert to world units)
        const SCALE = 30 / 1000; // Convert mm to meters then scale for visibility
        mesh.scale.set(SCALE, SCALE, SCALE);

        // Apply default rotation for OpenSCAD models (they export with different orientation)
        if (part.type === PartType.CHASSIS) {
          mesh.rotation.x = Math.PI / 2; // Rotate 90 degrees to lay flat
        } else if (part.type === PartType.MOTOR) {
          mesh.rotation.y = Math.PI / 2; // Rotate motor to point forward
        }

        mesh.userData = { partId: part.id, partType: part.type };

        group.add(mesh);

        // Set position
        group.position.set(part.position.x, part.position.y, part.position.z);
        if (part.rotation) {
          group.rotation.set(
            (part.rotation.x * Math.PI) / 180,
            (part.rotation.y * Math.PI) / 180,
            (part.rotation.z * Math.PI) / 180,
          );
        }

        return group;
      }

      // Load STL asynchronously
      stlLoader.load(
        stlPath,
        (stlGeometry) => {
          console.log(`✅ Loaded STL model for ${part.type}`);

          // Cache the geometry
          stlCache.set(cacheKey, stlGeometry);

          // Compute normals for proper lighting
          stlGeometry.computeVertexNormals();

          // Remove old mesh if any
          const oldMesh = group.children.find(
            (child) => child instanceof THREE.Mesh,
          );
          if (oldMesh) {
            group.remove(oldMesh);
          }

          const stlMaterial = getStlMaterial(part.type);
          const mesh = new THREE.Mesh(stlGeometry, stlMaterial);
          mesh.castShadow = true;
          mesh.receiveShadow = true;

          // Apply scaling
          const SCALE = 30 / 1000;
          mesh.scale.set(SCALE, SCALE, SCALE);

          // Apply default rotation for OpenSCAD models (they export with different orientation)
          if (part.type === PartType.CHASSIS) {
            mesh.rotation.x = Math.PI / 2; // Rotate 90 degrees to lay flat
          } else if (part.type === PartType.MOTOR) {
            // Motors should stand upright on chassis
            mesh.rotation.z = Math.PI / 2; // Rotate to stand vertical
          }

          mesh.userData = { partId: part.id, partType: part.type };

          group.add(mesh);
        },
        undefined,
        (error) => {
          console.error(`❌ Failed to load STL for ${part.type}:`, error);
          // Will fall through to create basic geometry below
        },
      );

      // Return the group immediately (STL will load async)
      group.position.set(part.position.x, part.position.y, part.position.z);
      if (part.rotation) {
        group.rotation.set(
          (part.rotation.x * Math.PI) / 180,
          (part.rotation.y * Math.PI) / 180,
          (part.rotation.z * Math.PI) / 180,
        );
      }
      return group;
    }

    // Fallback to basic geometry if no STL available
    switch (part.type) {
      case PartType.CHASSIS:
        geometry = new THREE.BoxGeometry(
          dimensions.width / 1000,
          dimensions.height / 1000,
          dimensions.depth / 1000,
        );
        material = new THREE.MeshStandardMaterial({
          color: 0x606060,
          metalness: 0.3,
          roughness: 0.7,
        });
        break;

      case PartType.WHEEL:
        geometry = new THREE.CylinderGeometry(
          dimensions.width / 2000,
          dimensions.width / 2000,
          dimensions.depth / 1000,
          16,
        );
        geometry.rotateZ(Math.PI / 2);
        material = new THREE.MeshStandardMaterial({
          color: 0x2c2c2c,
          metalness: 0.1,
          roughness: 0.9,
        });
        break;

      case PartType.MOTOR:
        geometry = new THREE.CylinderGeometry(
          dimensions.width / 2000,
          dimensions.width / 2000,
          dimensions.depth / 1000,
          8,
        );
        material = new THREE.MeshStandardMaterial({
          color: 0x4a5568,
          metalness: 0.5,
          roughness: 0.5,
        });
        break;

      case PartType.SENSOR_ULTRASONIC:
        geometry = new THREE.BoxGeometry(
          dimensions.width / 1000,
          dimensions.height / 1000,
          dimensions.depth / 1000,
        );
        material = new THREE.MeshStandardMaterial({
          color: 0x3182ce,
          metalness: 0.2,
          roughness: 0.6,
        });
        break;

      case PartType.SENSOR_CAMERA:
        geometry = new THREE.BoxGeometry(
          dimensions.width / 1000,
          dimensions.height / 1000,
          dimensions.depth / 1000,
        );
        material = new THREE.MeshStandardMaterial({
          color: 0x38a169,
          metalness: 0.2,
          roughness: 0.6,
        });
        break;

      case PartType.CONTROLLER:
        geometry = new THREE.BoxGeometry(
          dimensions.width / 1000,
          dimensions.height / 1000,
          dimensions.depth / 1000,
        );
        material = new THREE.MeshStandardMaterial({
          color: 0x805ad5,
          metalness: 0.3,
          roughness: 0.6,
        });
        break;

      case PartType.BATTERY:
        geometry = new THREE.BoxGeometry(
          dimensions.width / 1000,
          dimensions.height / 1000,
          dimensions.depth / 1000,
        );
        material = new THREE.MeshStandardMaterial({
          color: 0xe53e3e,
          metalness: 0.2,
          roughness: 0.7,
        });
        break;

      default:
        geometry = new THREE.BoxGeometry(0.05, 0.03, 0.05);
        material = new THREE.MeshStandardMaterial({
          color: 0x888888,
          metalness: 0.3,
          roughness: 0.7,
        });
    }

    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { partId: part.id, partType: part.type };

    group.add(mesh);

    // Add part label
    const labelCanvas = document.createElement("canvas");
    const labelContext = labelCanvas.getContext("2d");
    if (labelContext) {
      labelCanvas.width = 256;
      labelCanvas.height = 64;
      labelContext.fillStyle = "#ffffff";
      labelContext.fillRect(0, 0, 256, 64);
      labelContext.fillStyle = "#000000";
      labelContext.font = "20px Arial";
      labelContext.textAlign = "center";
      labelContext.fillText(part.name, 128, 40);

      const labelTexture = new THREE.CanvasTexture(labelCanvas);
      const labelMaterial = new THREE.SpriteMaterial({ map: labelTexture });
      const labelSprite = new THREE.Sprite(labelMaterial);
      labelSprite.position.y = 0.1;
      labelSprite.scale.set(0.2, 0.05, 1);
      group.add(labelSprite);
    }

    // Position the part using its actual 3D coordinates
    const x = part.position.x;
    const y = part.position.y;
    const z = part.position.z;
    group.position.set(x, y, z);

    // Apply rotation if specified
    if (part.rotation) {
      group.rotation.set(
        part.rotation.x || 0,
        part.rotation.y || 0,
        part.rotation.z || 0,
      );
    }

    return group;
  };

  // Create connection lines
  const createConnectionLines = (
    connections: RobotDesign["connections"],
    parts: RobotPart[],
  ) => {
    const group = new THREE.Group();

    connections.forEach((connection) => {
      const fromPart = parts.find((p) => p.id === connection.fromPartId);
      const toPart = parts.find((p) => p.id === connection.toPartId);

      if (fromPart && toPart) {
        const points = [
          new THREE.Vector3(
            fromPart.position.x,
            fromPart.position.y,
            fromPart.position.z,
          ),
          new THREE.Vector3(
            toPart.position.x,
            toPart.position.y,
            toPart.position.z,
          ),
        ];

        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const material = new THREE.LineBasicMaterial({
          color: 0x74a8a4,
          linewidth: 2,
          transparent: true,
          opacity: 0.8,
        });
        const line = new THREE.Line(geometry, material);
        group.add(line);
      }
    });

    return group;
  };

  // Update robot visualization
  const updateRobotVisualization = useCallback(() => {
    const threeObjects = threeObjectsRef.current;
    if (!threeObjects) {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Clear existing meshes
      threeObjects.partMeshes.forEach((mesh) => {
        threeObjects.scene.remove(mesh);
      });
      threeObjects.partMeshes.clear();
      threeObjects.scene.remove(threeObjects.connectionLines);

      // Create new meshes for each part
      robotDesign.parts.forEach((part) => {
        const partDef = partLibrary.find((def) => def.type === part.type);
        const mesh = createPartMesh(part, partDef);

        // Store original materials for highlighting later
        mesh.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            (child as any).originalMaterial = child.material.clone();
          }
        });

        threeObjects.scene.add(mesh);
        threeObjects.partMeshes.set(part.id, mesh);
      });

      // Create connection lines
      threeObjects.connectionLines = createConnectionLines(
        robotDesign.connections,
        robotDesign.parts,
      );
      threeObjects.scene.add(threeObjects.connectionLines);

      // Center camera on robot if parts exist
      if (robotDesign.parts.length > 0) {
        const box = new THREE.Box3();
        threeObjects.partMeshes.forEach((mesh) => {
          box.expandByObject(mesh);
        });

        if (!box.isEmpty()) {
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z);
          const fov = threeObjects.camera.fov * (Math.PI / 180);
          const distance = Math.abs(maxDim / Math.sin(fov / 2));

          threeObjects.camera.position.set(
            center.x + distance * 0.7,
            center.y + distance * 0.5,
            center.z + distance * 0.7,
          );
          threeObjects.camera.lookAt(center);
        }
      }
    } catch (err) {
      console.error("Error updating robot visualization:", err);
      setError("Failed to update robot visualization");
    } finally {
      setIsLoading(false);
    }
  }, [robotDesign, partLibrary]);

  // Update mouse coordinates from event
  const updateMouseCoords = (event: MouseEvent) => {
    if (!mountRef.current) return;
    const rect = mountRef.current.getBoundingClientRect();
    mouse.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  };

  // Handle mouse down - start dragging
  const handleMouseDown = useCallback(
    (event: MouseEvent) => {
      if (!threeObjectsRef.current) return;

      updateMouseCoords(event);

      raycaster.current.setFromCamera(
        mouse.current,
        threeObjectsRef.current.camera,
      );

      const intersects = raycaster.current.intersectObjects(
        Array.from(threeObjectsRef.current.partMeshes.values()),
        true,
      );

      if (intersects.length > 0) {
        const intersectedObject = intersects[0].object;
        const partId =
          intersectedObject.userData.partId ||
          intersectedObject.parent?.userData.partId ||
          intersectedObject.parent?.name;

        if (partId) {
          const part = robotDesign.parts.find((p) => p.id === partId);
          const partMesh = threeObjectsRef.current.partMeshes.get(partId);

          if (!part || !partMesh) return;

          // Handle connection mode
          if (connectionMode) {
            if (!firstSelectedForConnection) {
              setFirstSelectedForConnection(part.id);
            } else if (firstSelectedForConnection !== part.id) {
              onPartConnect?.(firstSelectedForConnection, part.id);
              setFirstSelectedForConnection(null);
              setConnectionMode(false);
            }
            return;
          }

          // Select part
          onPartSelect?.(part);

          // Start dragging
          const dragState = dragStateRef.current;
          dragState.isDragging = true;
          dragState.partId = partId;
          dragState.originalPosition.copy(partMesh.position);

          // Set up drag plane at the part's Y position
          dragState.dragPlane.setFromNormalAndCoplanarPoint(
            new THREE.Vector3(0, 1, 0),
            partMesh.position,
          );

          // Calculate offset from part position to intersection point
          const planeIntersect = new THREE.Vector3();
          raycaster.current.ray.intersectPlane(
            dragState.dragPlane,
            planeIntersect,
          );
          if (planeIntersect) {
            dragState.offset.subVectors(partMesh.position, planeIntersect);
          }

          // Disable orbit controls while dragging
          threeObjectsRef.current.controls.enabled = false;
        }
      } else {
        // Clicked on empty space
        onPartSelect?.(null);

        if (connectionMode) {
          setConnectionMode(false);
          setFirstSelectedForConnection(null);
        }
      }
    },
    [
      robotDesign.parts,
      onPartSelect,
      onPartConnect,
      connectionMode,
      firstSelectedForConnection,
    ],
  );

  // Handle mouse move - drag part
  const handleMouseMove = useCallback((event: MouseEvent) => {
    const dragState = dragStateRef.current;
    if (!dragState.isDragging || !dragState.partId) return;
    if (!threeObjectsRef.current) return;

    updateMouseCoords(event);

    raycaster.current.setFromCamera(
      mouse.current,
      threeObjectsRef.current.camera,
    );

    const partMesh = threeObjectsRef.current.partMeshes.get(dragState.partId);
    if (!partMesh) return;

    // Find intersection with drag plane
    const planeIntersect = new THREE.Vector3();
    const intersected = raycaster.current.ray.intersectPlane(
      dragState.dragPlane,
      planeIntersect,
    );

    if (intersected) {
      // Update part position
      partMesh.position.copy(planeIntersect.add(dragState.offset));

      // Check for snap targets
      let closestSnapTarget: string | null = null;
      let closestDistance = Infinity;

      threeObjectsRef.current.partMeshes.forEach((otherMesh, otherPartId) => {
        if (otherPartId === dragState.partId) return;

        const distance = partMesh.position.distanceTo(otherMesh.position);

        if (distance < snapThreshold && distance < closestDistance) {
          closestDistance = distance;
          closestSnapTarget = otherPartId;
        }
      });

      setSnapTarget(closestSnapTarget);

      // Apply snap if found
      if (closestSnapTarget) {
        const snapMesh =
          threeObjectsRef.current.partMeshes.get(closestSnapTarget);
        if (snapMesh) {
          const direction = partMesh.position
            .clone()
            .sub(snapMesh.position)
            .normalize();
          partMesh.position.copy(
            snapMesh.position.clone().add(direction.multiplyScalar(0.12)),
          );
        }
      }
    }
  }, []);

  // Handle mouse up - end dragging
  const handleMouseUp = useCallback(() => {
    const dragState = dragStateRef.current;
    if (!dragState.isDragging || !dragState.partId) return;
    if (!threeObjectsRef.current) return;

    const partMesh = threeObjectsRef.current.partMeshes.get(dragState.partId);
    if (partMesh) {
      const newPosition = {
        x: partMesh.position.x,
        y: partMesh.position.y,
        z: partMesh.position.z,
      };

      // Validate position
      if (
        isFinite(newPosition.x) &&
        isFinite(newPosition.y) &&
        isFinite(newPosition.z)
      ) {
        onPartMove?.(dragState.partId, newPosition);

        // Auto-connect if snapped
        if (snapTarget && onPartConnect) {
          onPartConnect(snapTarget, dragState.partId);
        }
      } else {
        // Invalid position - revert
        partMesh.position.copy(dragState.originalPosition);
      }
    }

    // Reset drag state
    dragState.isDragging = false;
    dragState.partId = null;
    setSnapTarget(null);

    // Re-enable orbit controls
    if (threeObjectsRef.current) {
      threeObjectsRef.current.controls.enabled = true;
    }
  }, [onPartMove, onPartConnect, snapTarget]);

  // Animation loop
  const animate = useCallback(() => {
    if (!threeObjectsRef.current) return;

    const { scene, camera, renderer, controls } = threeObjectsRef.current;

    controls.update();

    if (autoRotate && !dragStateRef.current.isDragging) {
      scene.rotation.y += 0.005;
    }

    renderer.render(scene, camera);
    animationRef.current = requestAnimationFrame(animate);
  }, [autoRotate]);

  // Handle window resize
  const handleResize = useCallback(() => {
    if (!threeObjectsRef.current || !mountRef.current) return;

    const width = mountRef.current.clientWidth;
    const height = mountRef.current.clientHeight;

    threeObjectsRef.current.camera.aspect = width / height;
    threeObjectsRef.current.camera.updateProjectionMatrix();
    threeObjectsRef.current.renderer.setSize(width, height);
  }, []);

  // Set camera view
  const setCameraView = (mode: typeof viewMode) => {
    if (!threeObjectsRef.current) return;

    const { camera } = threeObjectsRef.current;
    const distance = 20; // Increased for 30x scale parts

    switch (mode) {
      case "top":
        camera.position.set(0, distance, 0);
        camera.lookAt(0, 0, 0);
        break;
      case "front":
        camera.position.set(0, 0, distance);
        camera.lookAt(0, 0, 0);
        break;
      case "side":
        camera.position.set(distance, 0, 0);
        camera.lookAt(0, 0, 0);
        break;
      default: // perspective
        camera.position.set(distance * 0.75, distance * 0.6, distance * 0.75);
        camera.lookAt(0, 0, 0);
    }

    setViewMode(mode);
  };

  // Reset camera
  const resetCamera = () => {
    setCameraView("perspective");
  };

  // Initialize Three.js on mount
  useEffect(() => {
    threeObjectsRef.current = initializeThreeJS();

    if (threeObjectsRef.current) {
      animate();
      window.addEventListener("resize", handleResize);

      // Add mouse event listeners to the renderer's DOM element
      const canvas = threeObjectsRef.current.renderer.domElement;
      canvas.addEventListener("mousedown", handleMouseDown);
      canvas.addEventListener("mousemove", handleMouseMove);
      canvas.addEventListener("mouseup", handleMouseUp);
      canvas.addEventListener("mouseleave", handleMouseUp); // Handle mouse leaving canvas

      return () => {
        if (animationRef.current) {
          cancelAnimationFrame(animationRef.current);
        }
        window.removeEventListener("resize", handleResize);

        if (threeObjectsRef.current) {
          const canvas = threeObjectsRef.current.renderer.domElement;
          canvas.removeEventListener("mousedown", handleMouseDown);
          canvas.removeEventListener("mousemove", handleMouseMove);
          canvas.removeEventListener("mouseup", handleMouseUp);
          canvas.removeEventListener("mouseleave", handleMouseUp);

          threeObjectsRef.current.renderer.dispose();
          if (mountRef.current && mountRef.current.contains(canvas)) {
            mountRef.current.removeChild(canvas);
          }
        }
      };
    }
  }, [
    animate,
    handleResize,
    initializeThreeJS,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
  ]);

  // Update visualization when robot design changes
  useEffect(() => {
    updateRobotVisualization();
  }, [updateRobotVisualization]);

  // Handle highlighting separately without re-rendering the scene
  useEffect(() => {
    const threeObjects = threeObjectsRef.current;
    if (!threeObjects) return;

    // Reset all materials first
    threeObjects.partMeshes.forEach((mesh) => {
      mesh.traverse((child) => {
        if (child instanceof THREE.Mesh && (child as any).originalMaterial) {
          child.material = (child as any).originalMaterial.clone();
        }
      });
    });

    // Highlight selected part with brighter color and outline
    if (selectedPart) {
      const selectedMesh = threeObjects.partMeshes.get(selectedPart.id);
      if (selectedMesh) {
        selectedMesh.traverse((child) => {
          if (child instanceof THREE.Mesh && (child as any).originalMaterial) {
            const originalMat = (child as any).originalMaterial;
            const highlightMat = originalMat.clone();

            // Brighten the color
            if (highlightMat.color) {
              highlightMat.color.multiplyScalar(1.5);
            }

            // Add emissive glow
            if ("emissive" in highlightMat) {
              (highlightMat as any).emissive = new THREE.Color(0x444444);
            }

            child.material = highlightMat;
          }
        });
      }
    }

    // Highlight snap target with green glow
    if (snapTarget) {
      const snapMesh = threeObjects.partMeshes.get(snapTarget);
      if (snapMesh) {
        snapMesh.traverse((child) => {
          if (child instanceof THREE.Mesh && (child as any).originalMaterial) {
            const originalMat = (child as any).originalMaterial;
            const snapMat = originalMat.clone();

            if ("emissive" in snapMat) {
              (snapMat as any).emissive = new THREE.Color(0x00ff00);
              (snapMat as any).emissiveIntensity = 0.5;
            }

            child.material = snapMat;
          }
        });
      }
    }
  }, [selectedPart, snapTarget]);

  // Attach TransformControls to selected part
  useEffect(() => {
    const threeObjects = threeObjectsRef.current;
    if (!threeObjects) return;

    const transformControls = threeObjects.transformControls;

    if (selectedPart) {
      const selectedMesh = threeObjects.partMeshes.get(selectedPart.id);
      if (selectedMesh) {
        transformControls.attach(selectedMesh);
        console.log(`🎯 Transform controls attached to ${selectedPart.name}`);
      }
    } else {
      transformControls.detach();
    }

    // Listen for transform changes to update part position
    const handleTransformChange = () => {
      if (!selectedPart) return;
      const selectedMesh = threeObjects.partMeshes.get(selectedPart.id);
      if (selectedMesh && onPartMove) {
        onPartMove(selectedPart.id, {
          x: selectedMesh.position.x,
          y: selectedMesh.position.y,
          z: selectedMesh.position.z,
        });
      }
    };

    (transformControls as any).addEventListener(
      "change",
      handleTransformChange,
    );

    return () => {
      (transformControls as any).removeEventListener(
        "change",
        handleTransformChange,
      );
    };
  }, [selectedPart, onPartSelect, onPartMove]);

  return (
    <div className={`robot-preview ${className}`}>
      <div className="preview-header">
        <h3>Robot Preview</h3>

        <div className="preview-controls">
          <button
            className={`view-btn ${viewMode === "perspective" ? "active" : ""}`}
            onClick={() => setCameraView("perspective")}
            title="Perspective View"
          >
            <CubeIcon className="w-4 h-4" />
          </button>
          <button
            className={`view-btn ${viewMode === "top" ? "active" : ""}`}
            onClick={() => setCameraView("top")}
            title="Top View"
          >
            Top
          </button>
          <button
            className={`view-btn ${viewMode === "front" ? "active" : ""}`}
            onClick={() => setCameraView("front")}
            title="Front View"
          >
            Front
          </button>
          <button
            className={`view-btn ${viewMode === "side" ? "active" : ""}`}
            onClick={() => setCameraView("side")}
            title="Side View"
          >
            Side
          </button>

          <div className="divider" />

          <button
            className="control-btn"
            onClick={resetCamera}
            title="Reset Camera"
          >
            <ArrowPathIcon className="w-4 h-4" />
          </button>

          <button
            className={`control-btn ${connectionMode ? "active" : ""}`}
            onClick={() => {
              setConnectionMode(!connectionMode);
              setFirstSelectedForConnection(null);
            }}
            title={
              connectionMode
                ? "Cancel Connection Mode"
                : "Connect Parts - Click two parts to connect them"
            }
            style={{
              backgroundColor: connectionMode ? "#74a8a4" : undefined,
              color: connectionMode ? "white" : undefined,
            }}
          >
            <LinkIcon className="w-4 h-4" />
            {connectionMode && firstSelectedForConnection && " (1/2)"}
          </button>
        </div>
      </div>

      <div
        ref={mountRef}
        className="preview-canvas"
        style={{
          width: "100%",
          height: "100%",
          minHeight: "400px",
          position: "relative",
          cursor: dragStateRef.current.isDragging ? "grabbing" : "default",
        }}
      >
        {isLoading && (
          <div className="preview-loading">
            <div className="loading-spinner"></div>
            <p>Loading robot preview...</p>
          </div>
        )}

        {error && (
          <div className="preview-error">
            <p>{error}</p>
          </div>
        )}

        {robotDesign.parts.length === 0 && !isLoading && !error && (
          <div className="preview-empty">
            <CubeIcon className="w-12 h-12" />
            <p>Add parts to see your robot here</p>
          </div>
        )}
      </div>

      <div className="preview-info">
        <div className="info-item">
          <span className="label">Parts:</span>
          <span className="value">{robotDesign.parts.length}</span>
        </div>
        <div className="info-item">
          <span className="label">Connections:</span>
          <span className="value">{robotDesign.connections.length}</span>
        </div>
        {selectedPart && (
          <div className="info-item">
            <span className="label">Selected:</span>
            <span className="value">{selectedPart.name}</span>
          </div>
        )}
        {dragStateRef.current.isDragging && (
          <div className="info-item" style={{ color: "#74a8a4" }}>
            <span className="label">Status:</span>
            <span className="value">
              Dragging... {snapTarget ? "(Snapping)" : ""}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default RobotPreview;
