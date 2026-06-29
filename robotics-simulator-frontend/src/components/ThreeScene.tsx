import React, { useEffect, useRef, useCallback } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";
import { STLLoader } from "three-stdlib";
import { Robot } from "../types/Robot";
import { RobotModelLibrary, ROBOT_TYPES } from "./RobotModels";
import { PartType } from "../services/adapters/BackendAdapter";

// STL loader and cache
const stlLoader = new STLLoader();
const stlCache = new Map<string, THREE.BufferGeometry>();

// STL model mapping
const STL_MODELS: Partial<Record<PartType, string>> = {
  [PartType.CHASSIS]: "/assets/parts/chassis_basic.stl",
  [PartType.WHEEL]: "/assets/parts/wheel_standard.stl",
  [PartType.MOTOR]: "/assets/parts/dc_motor.stl",
  [PartType.BATTERY]: "/assets/parts/battery_pack.stl",
};

interface ThreeSceneProps {
  robots: Robot[];
  onRobotControl?: (
    robotId: string,
    controls: { forward: number; turn: number },
  ) => void;
  onRobotSelect?: (robotId: string) => void;
}

const ThreeScene: React.FC<ThreeSceneProps> = ({
  robots,
  onRobotControl,
  onRobotSelect,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | undefined>(undefined);
  const rendererRef = useRef<THREE.WebGLRenderer | undefined>(undefined);
  const cameraRef = useRef<THREE.PerspectiveCamera | undefined>(undefined);
  const robotMeshesRef = useRef<Map<string, THREE.Object3D>>(new Map());
  const animationIdRef = useRef<number | undefined>(undefined);
  const clockRef = useRef<THREE.Clock>(new THREE.Clock());
  const controlsRef = useRef<OrbitControls | null>(null);

  // Camera control state
  const mouseState = useRef({
    isDown: false,
    lastX: 0,
    lastY: 0,
  });

  const cameraState = useRef({
    distance: 15,
    azimuth: Math.PI / 4,
    elevation: Math.PI / 6,
    target: new THREE.Vector3(0, 0, 0),
  });

  // Initialize professional Three.js scene
  const initScene = useCallback(async () => {
    if (!mountRef.current) {
      console.warn("Mount ref not available, skipping scene initialization");
      return;
    }

    // Prevent multiple initializations
    if (rendererRef.current) {
      console.warn("Scene already initialized, skipping...");
      return;
    }

    // Clear any existing canvas elements and contexts
    const existingCanvas = mountRef.current.querySelector("canvas");
    if (existingCanvas) {
      // Dispose of any existing WebGL context
      const gl =
        existingCanvas.getContext("webgl") ||
        existingCanvas.getContext("webgl2");
      if (gl) {
        const ext = gl.getExtension("WEBGL_lose_context");
        if (ext) {
          ext.loseContext();
        }
      }
      existingCanvas.remove();
    }

    // Wait a bit for context cleanup
    await new Promise((resolve) => setTimeout(resolve, 100));

    console.log("Initializing Three.js scene...");
    console.log(
      "Container dimensions:",
      mountRef.current.clientWidth,
      "x",
      mountRef.current.clientHeight,
    );

    // Scene setup with realistic environment
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x1a1d23, 50, 200); // Professional depth
    scene.background = new THREE.Color(0x1a1d23);
    sceneRef.current = scene;

    // Professional camera setup
    const aspect = mountRef.current.clientWidth / mountRef.current.clientHeight;
    const camera = new THREE.PerspectiveCamera(
      60, // More realistic FOV
      aspect || 1.7, // Fallback aspect ratio
      0.1,
      1000,
    );
    updateCameraPosition();
    cameraRef.current = camera;

    // High-quality renderer setup with error handling
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
        preserveDrawingBuffer: false,
        failIfMajorPerformanceCaveat: false,
        stencil: false,
        depth: true,
      });

      // Check if WebGL context is properly created
      const gl = renderer.getContext();
      if (!gl) {
        throw new Error("Failed to get WebGL context");
      }

      console.log("WebGL context created successfully");
      console.log("WebGL vendor:", gl.getParameter(gl.VENDOR));
      console.log("WebGL renderer:", gl.getParameter(gl.RENDERER));
    } catch (error) {
      console.error("WebGL initialization failed:", error);
      // Try with basic settings as fallback
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        powerPreference: "default",
        stencil: false,
        depth: true,
      });
    }

    const width = Math.max(mountRef.current.clientWidth, 400);
    const height = Math.max(mountRef.current.clientHeight, 400);

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // Professional rendering settings
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    rendererRef.current = renderer;

    // Ensure the canvas has proper attributes for WebGL interaction
    const canvas = renderer.domElement;
    canvas.style.display = "block";
    canvas.style.touchAction = "none"; // Prevent touch gestures from interfering
    canvas.setAttribute("data-engine", "three-webgl"); // Debug attribute

    mountRef.current.appendChild(canvas);

    console.log("Renderer initialized with size:", width, "x", height);
    console.log("Canvas element:", canvas);
    console.log(
      "Canvas context type:",
      canvas.getContext("webgl") ? "WebGL" : "Unknown",
    );

    // Add OrbitControls for camera interaction
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.1; // Increased for smoother movement
    controls.screenSpacePanning = false;
    controls.minDistance = 2;
    controls.maxDistance = 50;
    controls.maxPolarAngle = Math.PI / 2; // Prevent camera from going below ground
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.enablePan = true;
    controls.rotateSpeed = 0.5; // Slower rotation
    controls.zoomSpeed = 0.8; // Slower zoom
    controls.panSpeed = 0.5; // Slower pan
    controlsRef.current = controls;

    // Professional lighting setup
    console.log("Setting up lighting...");
    setupLighting(scene);

    // Create realistic environment
    console.log("Creating environment...");
    createEnvironment(scene);

    // Add coordinate axes for better spatial reference
    const axesHelper = new THREE.AxesHelper(5);
    axesHelper.position.set(0, 0.01, 0); // Slightly above ground
    scene.add(axesHelper);
    console.log("✅ Added coordinate axes (Red=X, Green=Y, Blue=Z)");

    // Note: Using OrbitControls instead of custom camera controls to avoid conflicts

    console.log("Starting animation loop...");
    // Start animation loop
    animate();
  }, []);

  // Professional lighting setup
  const setupLighting = (scene: THREE.Scene) => {
    // Much brighter ambient lighting for clear visibility
    const ambientLight = new THREE.AmbientLight(0x404040, 0.8); // Strong ambient
    scene.add(ambientLight);

    // Hemisphere lighting for realistic ambient
    const hemisphereLight = new THREE.HemisphereLight(0x87ceeb, 0x8b4513, 0.4);
    hemisphereLight.position.set(0, 50, 0);
    scene.add(hemisphereLight);

    // Key light (main directional light) - much brighter
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0); // Increased intensity
    keyLight.position.set(20, 30, 20);
    keyLight.castShadow = true;

    // High-quality shadow settings
    keyLight.shadow.mapSize.width = 4096;
    keyLight.shadow.mapSize.height = 4096;
    keyLight.shadow.camera.near = 0.1;
    keyLight.shadow.camera.far = 100;
    keyLight.shadow.camera.left = -20;
    keyLight.shadow.camera.right = 20;
    keyLight.shadow.camera.top = 20;
    keyLight.shadow.camera.bottom = -20;
    keyLight.shadow.bias = -0.0005;

    scene.add(keyLight);

    // Fill light (softer secondary light)
    const fillLight = new THREE.DirectionalLight(0x74a8a4, 0.8);
    fillLight.position.set(-15, 20, -10);
    fillLight.castShadow = true;
    fillLight.shadow.mapSize.width = 2048;
    fillLight.shadow.mapSize.height = 2048;
    scene.add(fillLight);

    // Rim light for dramatic effect
    const rimLight = new THREE.DirectionalLight(0x86d9e0, 0.5);
    rimLight.position.set(0, 10, -20);
    scene.add(rimLight);

    // Point lights for local illumination
    const pointLight1 = new THREE.PointLight(0xffffff, 0.8, 30);
    pointLight1.position.set(10, 8, 10);
    pointLight1.castShadow = true;
    scene.add(pointLight1);

    const pointLight2 = new THREE.PointLight(0x74a8a4, 0.6, 25);
    pointLight2.position.set(-8, 6, -8);
    scene.add(pointLight2);
  };

  // Create professional environment
  const createEnvironment = (scene: THREE.Scene) => {
    // Much brighter industrial floor
    const floorGeometry = new THREE.PlaneGeometry(40, 40);
    const floorMaterial = new THREE.MeshStandardMaterial({
      color: 0x404040, // Brighter gray
      metalness: 0.2,
      roughness: 0.6,
      normalScale: new THREE.Vector2(0.5, 0.5),
    });

    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Brighter grid system for better visibility
    const gridHelper = new THREE.GridHelper(40, 80, 0x74a8a4, 0x86d9e0); // Much brighter colors
    gridHelper.material.opacity = 1.0; // Full opacity
    gridHelper.material.transparent = true;
    scene.add(gridHelper);

    // Workshop walls/boundaries
    const wallMaterial = new THREE.MeshStandardMaterial({
      color: 0x3a3d45,
      metalness: 0.2,
      roughness: 0.7,
    });

    // Back wall
    const wallGeometry = new THREE.PlaneGeometry(40, 8);
    const backWall = new THREE.Mesh(wallGeometry, wallMaterial);
    backWall.position.set(0, 4, -20);
    backWall.receiveShadow = true;
    scene.add(backWall);

    // Side walls
    const sideWallGeometry = new THREE.PlaneGeometry(40, 8);
    const leftWall = new THREE.Mesh(sideWallGeometry, wallMaterial);
    leftWall.position.set(-20, 4, 0);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(sideWallGeometry, wallMaterial);
    rightWall.position.set(20, 4, 0);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.receiveShadow = true;
    scene.add(rightWall);

    // Add highly visible demo objects for testing

    // Bright colored cubes
    const cubeGeometry = new THREE.BoxGeometry(2, 2, 2);
    const redCubeMaterial = new THREE.MeshStandardMaterial({ color: 0xff4444 });
    const redCube = new THREE.Mesh(cubeGeometry, redCubeMaterial);
    redCube.position.set(-5, 1, -5);
    redCube.castShadow = true;
    scene.add(redCube);

    const blueCubeMaterial = new THREE.MeshStandardMaterial({
      color: 0x4444ff,
    });
    const blueCube = new THREE.Mesh(cubeGeometry, blueCubeMaterial);
    blueCube.position.set(5, 1, -5);
    blueCube.castShadow = true;
    scene.add(blueCube);

    // Bright sphere
    const sphereGeometry = new THREE.SphereGeometry(1.5, 32, 32);
    const sphereMaterial = new THREE.MeshStandardMaterial({ color: 0x44ff44 });
    const sphere = new THREE.Mesh(sphereGeometry, sphereMaterial);
    sphere.position.set(0, 1.5, 5);
    sphere.castShadow = true;
    scene.add(sphere);

    // Tall cylinder as a landmark
    const cylinderGeometry = new THREE.CylinderGeometry(0.5, 0.5, 4, 16);
    const cylinderMaterial = new THREE.MeshStandardMaterial({
      color: 0xffaa44,
    });
    const cylinder = new THREE.Mesh(cylinderGeometry, cylinderMaterial);
    cylinder.position.set(-8, 2, 0);
    cylinder.castShadow = true;
    scene.add(cylinder);

    // Industrial equipment/obstacles
    createWorkshopEquipment(scene);
  };

  // Add workshop equipment for realistic environment
  const createWorkshopEquipment = (scene: THREE.Scene) => {
    const equipmentMaterial = new THREE.MeshStandardMaterial({
      color: 0x7f543d,
      metalness: 0.6,
      roughness: 0.4,
    });

    // Workbenches
    const benchPositions = [
      { x: -15, z: -15 },
      { x: 15, z: -15 },
      { x: -15, z: 15 },
    ];

    benchPositions.forEach((pos) => {
      const benchGeometry = new THREE.BoxGeometry(3, 1, 1.5);
      const bench = new THREE.Mesh(benchGeometry, equipmentMaterial);
      bench.position.set(pos.x, 0.5, pos.z);
      bench.castShadow = true;
      bench.receiveShadow = true;
      scene.add(bench);
    });

    // Storage racks
    for (let i = 0; i < 3; i++) {
      const rackGeometry = new THREE.BoxGeometry(0.5, 6, 2);
      const rack = new THREE.Mesh(rackGeometry, equipmentMaterial);
      rack.position.set(-18, 3, -10 + i * 10);
      rack.castShadow = true;
      scene.add(rack);
    }

    // Safety cones
    const coneGeometry = new THREE.ConeGeometry(0.3, 0.8, 8);
    const coneMaterial = new THREE.MeshStandardMaterial({
      color: 0xff6b00,
      metalness: 0.1,
      roughness: 0.9,
    });

    const conePositions = [
      { x: 8, z: 8 },
      { x: -8, z: 8 },
      { x: 8, z: -8 },
    ];

    conePositions.forEach((pos) => {
      const cone = new THREE.Mesh(coneGeometry, coneMaterial);
      cone.position.set(pos.x, 0.4, pos.z);
      cone.castShadow = true;
      scene.add(cone);
    });
  };

  // Camera control functions
  const updateCameraPosition = () => {
    if (!cameraRef.current) return;

    const camera = cameraRef.current;
    const { distance, azimuth, elevation, target } = cameraState.current;

    camera.position.x =
      target.x + distance * Math.sin(azimuth) * Math.cos(elevation);
    camera.position.y = target.y + distance * Math.sin(elevation);
    camera.position.z =
      target.z + distance * Math.cos(azimuth) * Math.cos(elevation);

    camera.lookAt(target);
  };

  const addCameraControls = (canvas: HTMLCanvasElement) => {
    const handleMouseDown = (event: MouseEvent) => {
      mouseState.current.isDown = true;
      mouseState.current.lastX = event.clientX;
      mouseState.current.lastY = event.clientY;
    };

    const handleMouseMove = (event: MouseEvent) => {
      if (!mouseState.current.isDown) return;

      const deltaX = event.clientX - mouseState.current.lastX;
      const deltaY = event.clientY - mouseState.current.lastY;

      cameraState.current.azimuth -= deltaX * 0.01;
      cameraState.current.elevation += deltaY * 0.01;

      // Clamp elevation
      cameraState.current.elevation = Math.max(
        Math.PI / 12,
        Math.min(Math.PI / 2.5, cameraState.current.elevation),
      );

      updateCameraPosition();

      mouseState.current.lastX = event.clientX;
      mouseState.current.lastY = event.clientY;
    };

    const handleMouseUp = () => {
      mouseState.current.isDown = false;
    };

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      cameraState.current.distance += event.deltaY * 0.01;
      cameraState.current.distance = Math.max(
        5,
        Math.min(50, cameraState.current.distance),
      );
      updateCameraPosition();
    };

    // Robot selection handler
    const handleClick = (event: MouseEvent) => {
      if (!cameraRef.current || !sceneRef.current || !onRobotSelect) return;

      const canvas = event.target as HTMLCanvasElement;
      const rect = canvas.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(mouse, cameraRef.current);

      const robotMeshes = Array.from(robotMeshesRef.current.values());
      const intersects = raycaster.intersectObjects(robotMeshes, true);

      if (intersects.length > 0) {
        // Find which robot was clicked
        robotMeshesRef.current.forEach((mesh, robotId) => {
          if (
            intersects[0].object === mesh ||
            intersects[0].object.parent === mesh
          ) {
            onRobotSelect(robotId);
            console.log("Robot selected:", robotId);
          }
        });
      }
    };

    canvas.addEventListener("mousedown", handleMouseDown);
    canvas.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("mouseup", handleMouseUp);
    canvas.addEventListener("wheel", handleWheel);
    canvas.addEventListener("click", handleClick);

    return () => {
      canvas.removeEventListener("mousedown", handleMouseDown);
      canvas.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("mouseup", handleMouseUp);
      canvas.removeEventListener("wheel", handleWheel);
      canvas.removeEventListener("click", handleClick);
    };
  };

  // Animation loop with professional rendering
  const animate = useCallback(() => {
    let frameCount = 0;
    const startTime = Date.now();

    const animateFrame = () => {
      // Check if we have valid refs
      if (!sceneRef.current || !rendererRef.current || !cameraRef.current) {
        console.warn("Missing Three.js refs, skipping frame");
        animationIdRef.current = requestAnimationFrame(animateFrame);
        return;
      }

      frameCount++;
      const deltaTime = clockRef.current.getDelta();

      // Update camera controls
      if (controlsRef.current) {
        controlsRef.current.update();
      }

      // Animate robots if any exist
      if (robotMeshesRef.current.size > 0) {
        robotMeshesRef.current.forEach((robotMesh, robotId) => {
          RobotModelLibrary.animateRobot(
            robotMesh as THREE.Group,
            ROBOT_TYPES.DIFFERENTIAL_DRIVE,
            deltaTime,
          );
        });
      }

      // Always render the scene
      try {
        rendererRef.current.render(sceneRef.current, cameraRef.current);

        // Log frame info periodically
        if (frameCount % 120 === 0) {
          // Every ~2 seconds at 60fps
          const elapsed = Date.now() - startTime;
          const fps = Math.round((frameCount * 1000) / elapsed);
          console.log(`Animation running: ${frameCount} frames, ~${fps} FPS`);
        }
      } catch (error) {
        console.error("Render error:", error);
        // Try to recover by continuing the loop
      }

      animationIdRef.current = requestAnimationFrame(animateFrame);
    };

    console.log("Starting Three.js animation loop");
    animateFrame();
  }, []);

  // Robot click selection handler (works with OrbitControls)
  const handleCanvasClick = useCallback(
    (event: MouseEvent) => {
      if (!cameraRef.current || !sceneRef.current || !onRobotSelect) return;
      if (!rendererRef.current) return;

      const canvas = rendererRef.current.domElement;
      const rect = canvas.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(mouse, cameraRef.current);

      const robotMeshes = Array.from(robotMeshesRef.current.values());
      if (robotMeshes.length === 0) {
        console.log("No robot meshes to select");
        return;
      }

      const intersects = raycaster.intersectObjects(robotMeshes, true);

      if (intersects.length > 0) {
        // Find which robot was clicked
        let foundRobot = false;
        robotMeshesRef.current.forEach((mesh, robotId) => {
          // Check if the clicked object is part of this robot mesh hierarchy
          let currentObject: THREE.Object3D | null = intersects[0].object;
          while (currentObject) {
            if (currentObject === mesh) {
              onRobotSelect(robotId);
              console.log("✅ Robot selected via click:", robotId);
              foundRobot = true;
              return;
            }
            currentObject = currentObject.parent;
          }
        });

        if (!foundRobot) {
          console.log("Clicked object not part of any robot");
        }
      } else {
        console.log("No robot intersected by click");
      }
    },
    [onRobotSelect],
  );

  // Helper function to create STL mesh for a part
  const createPartSTLMesh = useCallback(
    (partType: string, partPosition: any, partRotation: any) => {
      const group = new THREE.Group();

      // Map part type string to PartType enum
      const partTypeEnum = partType.toLowerCase() as PartType;
      const stlPath = STL_MODELS[partTypeEnum];

      if (!stlPath) {
        console.warn(`No STL model for part type: ${partType}`);
        return group;
      }

      const cacheKey = partTypeEnum.toString();

      // Check cache first
      if (stlCache.has(cacheKey)) {
        const stlGeometry = stlCache.get(cacheKey)!;
        const material = new THREE.MeshStandardMaterial({
          color: 0x2196f3,
          metalness: 0.3,
          roughness: 0.6,
        });

        const mesh = new THREE.Mesh(stlGeometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const SCALE = 30 / 1000; // Convert mm to meters then scale
        mesh.scale.set(SCALE, SCALE, SCALE);

        // Apply orientation fixes
        if (partTypeEnum === PartType.CHASSIS) {
          mesh.rotation.x = Math.PI / 2; // Lay flat
        } else if (partTypeEnum === PartType.MOTOR) {
          mesh.rotation.z = Math.PI / 2; // Stand upright
        }

        // Apply part rotation if provided
        if (partRotation) {
          mesh.rotation.x += partRotation.x || 0;
          mesh.rotation.y += partRotation.y || 0;
          mesh.rotation.z += partRotation.z || 0;
        }

        group.add(mesh);

        // Apply part position RELATIVE to robot (scale down from builder coords)
        if (partPosition) {
          // Scale position to match 30x scaling
          const scale = 0.1; // Adjust relative positioning
          group.position.set(
            (partPosition.x || 0) * scale,
            (partPosition.y || 0) * scale,
            (partPosition.z || 0) * scale,
          );
        }

        return group;
      }

      // Load asynchronously if not cached
      stlLoader.load(
        stlPath,
        (geometry) => {
          stlCache.set(cacheKey, geometry);
          geometry.computeVertexNormals();

          const material = new THREE.MeshStandardMaterial({
            color: 0x2196f3,
            metalness: 0.3,
            roughness: 0.6,
          });

          const mesh = new THREE.Mesh(geometry, material);
          mesh.castShadow = true;
          mesh.receiveShadow = true;

          const SCALE = 30 / 1000;
          mesh.scale.set(SCALE, SCALE, SCALE);

          if (partTypeEnum === PartType.CHASSIS) {
            mesh.rotation.x = Math.PI / 2;
          } else if (partTypeEnum === PartType.MOTOR) {
            mesh.rotation.z = Math.PI / 2;
          }

          // Apply part rotation if provided
          if (partRotation) {
            mesh.rotation.x += partRotation.x || 0;
            mesh.rotation.y += partRotation.y || 0;
            mesh.rotation.z += partRotation.z || 0;
          }

          group.add(mesh);
        },
        undefined,
        (error) => {
          console.error(`Failed to load STL for ${partType}:`, error);
        },
      );

      // Apply part position RELATIVE to robot (scale down from builder coords)
      if (partPosition) {
        const scale = 0.1; // Adjust relative positioning
        group.position.set(
          (partPosition.x || 0) * scale,
          (partPosition.y || 0) * scale,
          (partPosition.z || 0) * scale,
        );
      }

      return group;
    },
    [],
  );

  // Update robots when props change
  useEffect(() => {
    if (!sceneRef.current) return;

    robots.forEach((robot) => {
      let robotMesh = robotMeshesRef.current.get(robot.id);

      if (!robotMesh) {
        // Try to load robot design from localStorage
        const savedDesigns = JSON.parse(
          localStorage.getItem("robotDesigns") || "[]",
        );
        const robotDesign = savedDesigns.find((d: any) => d.id === robot.id);

        if (robotDesign && robotDesign.parts && robotDesign.parts.length > 0) {
          // Create robot from STL parts
          console.log(
            `✅ Loading robot ${robot.id} with ${robotDesign.parts.length} STL parts`,
          );

          const robotGroup = new THREE.Group();

          // Create STL mesh for each part
          robotDesign.parts.forEach((part: any) => {
            const partMesh = createPartSTLMesh(
              part.type,
              part.position,
              part.rotation,
            );
            robotGroup.add(partMesh);
          });

          robotMesh = robotGroup;
        } else {
          // Fallback to basic model if no design found
          console.log(`⚠️ No design found for ${robot.id}, using basic model`);
          robotMesh = RobotModelLibrary.getRobotModel(
            ROBOT_TYPES.DIFFERENTIAL_DRIVE,
          );
          robotMesh.scale.setScalar(2);
        }

        robotMeshesRef.current.set(robot.id, robotMesh);
        sceneRef.current!.add(robotMesh);
        console.log(`✅ Created new robot mesh for ${robot.id}`);
      }

      // Update robot position and rotation
      if (robot.position) {
        // Handle both THREE.Vector3 and plain objects
        if (robot.position instanceof THREE.Vector3) {
          robotMesh.position.copy(robot.position);
        } else {
          // Type assertion for plain object positions
          const pos = robot.position as any;
          robotMesh.position.set(pos.x || 0, pos.y || 0, pos.z || 0);
        }
        console.log(
          `📍 Updated robot ${robot.id} position:`,
          robotMesh.position,
        );
      }

      if (robot.rotation) {
        // Handle both THREE.Euler and plain objects
        if (robot.rotation instanceof THREE.Euler) {
          robotMesh.rotation.copy(robot.rotation);
        } else {
          // Type assertion for plain object rotations
          const rot = robot.rotation as any;
          robotMesh.rotation.set(rot.x || 0, rot.y || 0, rot.z || 0);
        }
        console.log(
          `🔄 Updated robot ${robot.id} rotation:`,
          robotMesh.rotation,
        );
      }
    });

    // Remove robots that no longer exist
    const currentRobotIds = new Set(robots.map((r) => r.id));
    robotMeshesRef.current.forEach((mesh, id) => {
      if (!currentRobotIds.has(id)) {
        sceneRef.current!.remove(mesh);
        robotMeshesRef.current.delete(id);
      }
    });
  }, [robots]);

  // Initialize scene on mount
  useEffect(() => {
    initScene();

    // Attach click handler for robot selection
    if (rendererRef.current) {
      const canvas = rendererRef.current.domElement;
      canvas.addEventListener("click", handleCanvasClick);
      console.log("✅ Attached robot click handler to canvas");
    }

    // Handle window resize with better timing
    const handleResize = () => {
      if (!mountRef.current || !cameraRef.current || !rendererRef.current)
        return;

      const camera = cameraRef.current;
      const renderer = rendererRef.current;
      const width = mountRef.current.clientWidth;
      const height = mountRef.current.clientHeight;

      // Ensure we have valid dimensions
      if (width <= 0 || height <= 0) return;

      // Update camera aspect ratio
      camera.aspect = width / height;
      camera.updateProjectionMatrix();

      // Resize renderer
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

      console.log(`ThreeJS: Resized to ${width}x${height}`);
    };

    window.addEventListener("resize", handleResize);

    // Use ResizeObserver for better container size detection
    let resizeObserver: ResizeObserver | null = null;
    if (mountRef.current) {
      resizeObserver = new ResizeObserver(() => {
        // Small delay to ensure layout is settled
        requestAnimationFrame(() => {
          handleResize();
        });
      });
      resizeObserver.observe(mountRef.current);
    }

    // Trigger initial resize after component is fully mounted
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        handleResize();
      });
    });

    // Cleanup
    return () => {
      console.log("Cleaning up Three.js scene...");

      // Remove click handler
      if (rendererRef.current) {
        const canvas = rendererRef.current.domElement;
        canvas.removeEventListener("click", handleCanvasClick);
      }

      window.removeEventListener("resize", handleResize);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (animationIdRef.current) {
        cancelAnimationFrame(animationIdRef.current);
        animationIdRef.current = undefined;
      }
      if (controlsRef.current) {
        controlsRef.current.dispose();
        controlsRef.current = null;
      }

      // Clean up renderer and canvas
      if (rendererRef.current) {
        const canvas = rendererRef.current.domElement;

        // Remove canvas from DOM
        if (canvas && canvas.parentNode) {
          try {
            canvas.parentNode.removeChild(canvas);
          } catch (e) {
            console.warn("Could not remove canvas from DOM:", e);
          }
        }

        // Dispose renderer
        rendererRef.current.dispose();
        rendererRef.current = undefined;
      }

      // Clear scene reference
      sceneRef.current = undefined;
      cameraRef.current = undefined;
      robotMeshesRef.current.clear();
    };
  }, [initScene, handleCanvasClick]);

  return (
    <div
      ref={mountRef}
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
        cursor: mouseState.current.isDown ? "grabbing" : "grab",
      }}
    />
  );
};

export default ThreeScene;
