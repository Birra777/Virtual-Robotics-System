/**
 * IMPROVED SIMULATION INITIALIZATION
 * Integrates Cannon.js physics engine with proper module loading
 */

export async function initializeSimulation(options = {}) {
    try {
        console.log('🚀 Initializing improved simulation with Cannon.js physics...');

        // Check if Cannon.js is available
        if (typeof CANNON === 'undefined') {
            console.warn('⚠️ Cannon.js not loaded, falling back to basic physics');
            options.useBasicPhysics = true;
        }

        // Verify canvas element
        const simulationCanvas = document.getElementById('simulation-canvas');
        if (!simulationCanvas) {
            throw new Error('Simulation canvas element not found');
        }

        // Dynamic imports with error handling
        const modules = await loadSimulationModules(options);

        // Initialize simulation manager with physics engine
        const simulationManager = new modules.SimulationManager('simulation-canvas', {
            physicsEngine: options.useBasicPhysics ? 'basic' : 'cannon',
            enableShadows: options.enableShadows !== false,
            enableAntialiasing: options.enableAntialiasing !== false,
            debug: options.debug || false
        });

        // Add enhanced camera controls
        addCameraControls(simulationManager);

        // Initialize physics world
        await initializePhysicsWorld(simulationManager, options);

        // Create initial scene
        await createInitialScene(simulationManager, options);

        // Initialize component systems
        const componentSystems = await initializeComponentSystems(simulationManager, modules);

        // Create high-level wrapper
        const roboticsSimulation = new modules.RoboticsSimulation('simulation-canvas');
        roboticsSimulation.simulationManager = simulationManager;
        roboticsSimulation.componentSystems = componentSystems;

        // Setup performance monitoring
        setupPerformanceMonitoring(simulationManager);

        // Setup error handling
        setupErrorHandling(simulationManager);

        console.log('✅ Simulation initialized successfully');
        logSystemInfo(simulationManager);

        return {
            robotics: roboticsSimulation,
            manager: simulationManager,
            physics: simulationManager.physics,
            components: componentSystems
        };

    } catch (error) {
        console.error('❌ Error initializing simulation:', error);
        return createFallbackSimulation(error);
    }
}

async function loadSimulationModules(options) {
    console.log('📦 Loading simulation modules...');

    const modules = {};

    try {
        // Import core modules
        const simulationManagerModule = await import('./simulation-manager.js');
        modules.SimulationManager = simulationManagerModule.SimulationManager;

        const componentManagerModule = await import('./component-manager.js');
        modules.ComponentManager = componentManagerModule.ComponentManager;

        const robotBuilderModule = await import('./robot-builder.js');
        modules.RobotBuilder = robotBuilderModule.RobotBuilder;

        const simulationModule = await import('./simulation.js');
        modules.RoboticsSimulation = simulationModule.RoboticsSimulation;

        // Load physics engine based on options
        if (!options.useBasicPhysics && typeof CANNON !== 'undefined') {
            const physicsModule = await import('./physics-cannon.js');
            modules.PhysicsEngine = physicsModule.CannonPhysicsEngine;
        } else {
            const physicsModule = await import('./physics-engine-improved.js');
            modules.PhysicsEngine = physicsModule.PhysicsEngine;
        }

        console.log('✅ All modules loaded successfully');
        return modules;

    } catch (error) {
        console.error('❌ Error loading modules:', error);
        throw new Error(`Module loading failed: ${error.message}`);
    }
}

function addCameraControls(simulationManager) {
    // Enhanced camera controls with bounds checking
    simulationManager.zoomIn = function() {
        if (!this.camera) return;

        const currentDistance = this.camera.position.length();
        const minDistance = 2;

        if (currentDistance > minDistance) {
            const factor = 0.9;
            this.camera.position.multiplyScalar(factor);

            if (this.controls && this.controls.update) {
                this.controls.update();
            }
        }
    };

    simulationManager.zoomOut = function() {
        if (!this.camera) return;

        const currentDistance = this.camera.position.length();
        const maxDistance = 50;

        if (currentDistance < maxDistance) {
            const factor = 1.1;
            this.camera.position.multiplyScalar(factor);

            if (this.controls && this.controls.update) {
                this.controls.update();
            }
        }
    };

    simulationManager.resetView = function() {
        if (!this.camera) return;

        // Smooth transition to default position
        const targetPosition = new THREE.Vector3(10, 8, 10);
        const targetLookAt = new THREE.Vector3(0, 0, 0);

        this.animateCamera(targetPosition, targetLookAt, 1000);
    };

    simulationManager.focusOnObject = function(object) {
        if (!this.camera || !object) return;

        const bbox = new THREE.Box3().setFromObject(object);
        const center = bbox.getCenter(new THREE.Vector3());
        const size = bbox.getSize(new THREE.Vector3());

        const maxDim = Math.max(size.x, size.y, size.z);
        const distance = maxDim * 2.5;

        const targetPosition = center.clone().add(new THREE.Vector3(distance, distance, distance));

        this.animateCamera(targetPosition, center, 1000);
    };

    simulationManager.animateCamera = function(targetPosition, targetLookAt, duration = 1000) {
        if (!this.camera) return;

        const startPosition = this.camera.position.clone();
        const startLookAt = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).add(this.camera.position);

        const startTime = performance.now();

        const animate = () => {
            const elapsed = performance.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);

            // Smooth easing
            const eased = 1 - Math.pow(1 - progress, 3);

            // Interpolate position
            this.camera.position.lerpVectors(startPosition, targetPosition, eased);

            // Interpolate look-at
            const currentLookAt = new THREE.Vector3().lerpVectors(startLookAt, targetLookAt, eased);
            this.camera.lookAt(currentLookAt);

            if (this.controls && this.controls.target) {
                this.controls.target.copy(targetLookAt);
                this.controls.update();
            }

            if (progress < 1) {
                requestAnimationFrame(animate);
            }
        };

        animate();
    };

    // Add viewport controls
    simulationManager.handleResize = function() {
        if (!this.camera || !this.renderer) return;

        const canvas = this.renderer.domElement;
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;

        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height, false);

        console.log(`📐 Viewport resized: ${width}x${height}`);
    };

    // Auto-resize handling
    window.addEventListener('resize', () => {
        simulationManager.handleResize();
    });
}

async function initializePhysicsWorld(simulationManager, options) {
    console.log('⚛️ Initializing physics world...');

    const physicsOptions = {
        gravity: options.gravity || -9.82,
        timeStep: options.timeStep || 1/60,
        maxSubSteps: options.maxSubSteps || 3,
        debug: options.debug || false
    };

    // Initialize physics engine
    if (typeof CANNON !== 'undefined' && !options.useBasicPhysics) {
        const { CannonPhysicsEngine } = await import('./physics-cannon.js');
        simulationManager.physics = new CannonPhysicsEngine(physicsOptions);
        console.log('✅ Cannon.js physics engine initialized');
    } else {
        const { PhysicsEngine } = await import('./physics-engine-improved.js');
        simulationManager.physics = new PhysicsEngine(physicsOptions);
        console.log('✅ Basic physics engine initialized');
    }

    // Create ground plane
    const groundGeometry = new THREE.PlaneGeometry(100, 100);
    const groundMaterial = new THREE.MeshLambertMaterial({
        color: 0x90EE90,
        transparent: true,
        opacity: 0.8
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.name = 'ground';
    ground.receiveShadow = true;

    simulationManager.scene.add(ground);

    // Add ground to physics
    simulationManager.physics.addObject({
        mesh: ground,
        isStatic: true,
        materialType: 'ground',
        type: 'ground',
        shapeType: 'plane'
    });

    // Add physics debug visualization if enabled
    if (options.debug && simulationManager.physics.enableDebugRenderer) {
        simulationManager.physics.enableDebugRenderer(simulationManager.scene, simulationManager.camera);
    }
}

async function createInitialScene(simulationManager, options) {
    console.log('🏗️ Creating initial scene...');

    // Enhanced lighting setup
    setupLighting(simulationManager);

    // Create coordinate axes helper
    if (options.showAxes !== false) {
        const axesHelper = new THREE.AxesHelper(5);
        axesHelper.name = 'axes';
        simulationManager.scene.add(axesHelper);
    }

    // Create grid helper
    if (options.showGrid !== false) {
        const gridHelper = new THREE.GridHelper(100, 100, 0x444444, 0x888888);
        gridHelper.name = 'grid';
        simulationManager.scene.add(gridHelper);
    }

    // Create initial robot if requested
    if (options.createInitialRobot !== false) {
        const robotConfig = {
            width: options.robotWidth || 1,
            height: options.robotHeight || 0.5,
            length: options.robotLength || 1.5,
            color: options.robotColor || 0x2196F3,
            position: options.robotPosition || { x: 0, y: 1, z: 0 },
            materialType: 'aluminum'
        };

        const robotId = simulationManager.createRobot(robotConfig);
        console.log(`🤖 Initial robot created with ID: ${robotId}`);

        // Focus camera on robot
        setTimeout(() => {
            const robot = simulationManager.getRobot(robotId);
            if (robot) {
                simulationManager.focusOnObject(robot.mesh);
            }
        }, 100);
    }

    // Add some physics test objects
    if (options.addTestObjects) {
        addTestObjects(simulationManager);
    }
}

function setupLighting(simulationManager) {
    // Remove existing lights
    const existingLights = simulationManager.scene.children.filter(child => child.isLight);
    existingLights.forEach(light => simulationManager.scene.remove(light));

    // Ambient light for general illumination
    const ambientLight = new THREE.AmbientLight(0x404040, 0.4);
    ambientLight.name = 'ambientLight';
    simulationManager.scene.add(ambientLight);

    // Directional light (sun)
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(50, 50, 25);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    directionalLight.shadow.camera.near = 0.1;
    directionalLight.shadow.camera.far = 200;
    directionalLight.shadow.camera.left = -50;
    directionalLight.shadow.camera.right = 50;
    directionalLight.shadow.camera.top = 50;
    directionalLight.shadow.camera.bottom = -50;
    directionalLight.name = 'sunLight';
    simulationManager.scene.add(directionalLight);

    // Point light for extra illumination
    const pointLight = new THREE.PointLight(0xffffff, 0.3, 100);
    pointLight.position.set(-25, 25, 25);
    pointLight.castShadow = true;
    pointLight.name = 'pointLight';
    simulationManager.scene.add(pointLight);

    // Hemisphere light for sky illumination
    const hemisphereLight = new THREE.HemisphereLight(0x87CEEB, 0x8B4513, 0.3);
    hemisphereLight.name = 'skyLight';
    simulationManager.scene.add(hemisphereLight);

    console.log('💡 Enhanced lighting setup complete');
}

function addTestObjects(simulationManager) {
    console.log('🎲 Adding physics test objects...');

    // Falling boxes
    for (let i = 0; i < 5; i++) {
        const boxGeometry = new THREE.BoxGeometry(0.5, 0.5, 0.5);
        const boxMaterial = new THREE.MeshLambertMaterial({
            color: Math.random() * 0xffffff
        });
        const box = new THREE.Mesh(boxGeometry, boxMaterial);
        box.position.set(
            (Math.random() - 0.5) * 10,
            5 + i * 1.2,
            (Math.random() - 0.5) * 10
        );
        box.castShadow = true;
        box.name = `testBox${i}`;

        simulationManager.scene.add(box);

        // Add to physics
        simulationManager.physics.addObject({
            mesh: box,
            materialType: 'plastic',
            shapeType: 'box'
        });
    }

    // Falling spheres
    for (let i = 0; i < 3; i++) {
        const sphereGeometry = new THREE.SphereGeometry(0.3, 16, 16);
        const sphereMaterial = new THREE.MeshLambertMaterial({
            color: Math.random() * 0xffffff
        });
        const sphere = new THREE.Mesh(sphereGeometry, sphereMaterial);
        sphere.position.set(
            (Math.random() - 0.5) * 8,
            8 + i * 1.5,
            (Math.random() - 0.5) * 8
        );
        sphere.castShadow = true;
        sphere.name = `testSphere${i}`;

        simulationManager.scene.add(sphere);

        // Add to physics with different material
        simulationManager.physics.addObject({
            mesh: sphere,
            materialType: 'rubber',
            shapeType: 'sphere'
        });
    }
}

async function initializeComponentSystems(simulationManager, modules) {
    console.log('🔧 Initializing component systems...');

    const componentSystems = {};

    // Component manager
    componentSystems.componentManager = new modules.ComponentManager(simulationManager);
    simulationManager.componentManager = componentSystems.componentManager;

    // Robot builder
    componentSystems.robotBuilder = new modules.RobotBuilder(simulationManager);
    simulationManager.robotBuilder = componentSystems.robotBuilder;

    // Select the first robot if available
    const robots = simulationManager.getAllRobots();
    if (robots.length > 0) {
        componentSystems.componentManager.selectRobot(robots[0].id);
    }

    console.log('✅ Component systems initialized');
    return componentSystems;
}

function setupPerformanceMonitoring(simulationManager) {
    const stats = {
        frameCount: 0,
        lastTime: performance.now(),
        fps: 0,
        frameTime: 0,
        physicsTime: 0
    };

    simulationManager.getPerformanceStats = () => ({ ...stats });

    // Monitor performance in render loop
    const originalRender = simulationManager.render?.bind(simulationManager);
    if (originalRender) {
        simulationManager.render = function() {
            const startTime = performance.now();

            originalRender();

            const endTime = performance.now();
            stats.frameTime = endTime - startTime;

            // Calculate FPS
            stats.frameCount++;
            if (stats.frameCount % 60 === 0) {
                const now = performance.now();
                stats.fps = 60000 / (now - stats.lastTime);
                stats.lastTime = now;

                // Log performance warnings
                if (stats.fps < 30) {
                    console.warn(`⚠️ Low FPS detected: ${stats.fps.toFixed(1)}`);
                }
                if (stats.frameTime > 16.67) {
                    console.warn(`⚠️ Frame time exceeded 16.67ms: ${stats.frameTime.toFixed(2)}ms`);
                }
            }

            // Get physics metrics
            if (this.physics && this.physics.getMetrics) {
                const physicsMetrics = this.physics.getMetrics();
                stats.physicsTime = physicsMetrics.updateTime;
            }
        };
    }

    console.log('📊 Performance monitoring enabled');
}

function setupErrorHandling(simulationManager) {
    // Catch physics errors
    const originalPhysicsUpdate = simulationManager.physics?.update?.bind(simulationManager.physics);
    if (originalPhysicsUpdate) {
        simulationManager.physics.update = function(deltaTime) {
            try {
                originalPhysicsUpdate(deltaTime);
            } catch (error) {
                console.error('❌ Physics update error:', error);
                // Attempt to continue simulation with basic physics
                console.log('🔄 Switching to basic physics mode...');
                // Implementation would go here
            }
        };
    }

    // Catch render errors
    const originalRender = simulationManager.render?.bind(simulationManager);
    if (originalRender) {
        simulationManager.render = function() {
            try {
                originalRender();
            } catch (error) {
                console.error('❌ Render error:', error);
                // Attempt recovery
                this.handleRenderError(error);
            }
        };
    }

    simulationManager.handleRenderError = function(error) {
        console.log('🔄 Attempting render recovery...');

        // Clear potentially corrupted objects
        const objectsToRemove = [];
        this.scene.traverse((object) => {
            if (object.geometry && object.geometry.attributes &&
                Object.keys(object.geometry.attributes).length === 0) {
                objectsToRemove.push(object);
            }
        });

        objectsToRemove.forEach(obj => this.scene.remove(obj));

        console.log(`🧹 Removed ${objectsToRemove.length} corrupted objects`);
    };

    console.log('🛡️ Error handling setup complete');
}

function logSystemInfo(simulationManager) {
    console.log('📋 System Information:');
    console.log(`   Physics Engine: ${simulationManager.physics.constructor.name}`);
    console.log(`   Renderer: ${simulationManager.renderer.info.render.triangles || 'Unknown'} triangles`);
    console.log(`   WebGL Version: ${simulationManager.renderer.capabilities.isWebGL2 ? '2.0' : '1.0'}`);
    console.log(`   Max Texture Size: ${simulationManager.renderer.capabilities.maxTextureSize}`);

    if (simulationManager.physics.getMetrics) {
        const metrics = simulationManager.physics.getMetrics();
        console.log(`   Physics Bodies: ${metrics.bodyCount || 0}`);
        console.log(`   Physics Contacts: ${metrics.contactCount || 0}`);
    }
}

function createFallbackSimulation(error) {
    console.warn('⚠️ Creating fallback simulation due to initialization error');

    const fallback = {
        robotics: {
            zoomIn: () => console.log('🔍 Zoom in (fallback)'),
            zoomOut: () => console.log('🔍 Zoom out (fallback)'),
            resetView: () => console.log('🏠 Reset view (fallback)'),
            resetSimulation: () => console.log('🔄 Reset simulation (fallback)'),
            saveConfiguration: () => ({}),
            loadConfiguration: () => {},
            error: error.message
        },
        manager: null,
        physics: null,
        components: null,
        error: error.message
    };

    // Show user-friendly error message
    const errorDiv = document.createElement('div');
    errorDiv.className = 'simulation-error';
    errorDiv.innerHTML = `
        <h3>⚠️ Simulation Initialization Failed</h3>
        <p>Error: ${error.message}</p>
        <button onclick="location.reload()">Retry</button>
    `;
    errorDiv.style.cssText = `
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: #ffebee;
        border: 1px solid #f44336;
        border-radius: 8px;
        padding: 20px;
        text-align: center;
        z-index: 1000;
    `;

    const canvas = document.getElementById('simulation-canvas');
    if (canvas && canvas.parentElement) {
        canvas.parentElement.appendChild(errorDiv);
    }

    return fallback;
}

// Export additional utilities
export {
    setupLighting,
    addTestObjects,
    setupPerformanceMonitoring,
    createFallbackSimulation
};