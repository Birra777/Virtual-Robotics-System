/**
 * CANNON.JS PHYSICS ENGINE INTEGRATION
 * Production-ready physics simulation using Cannon.js library
 * Replaces the basic O(n²) collision detection with proper physics
 */

export class CannonPhysicsEngine {
    constructor(options = {}) {
        // Verify Cannon.js is loaded
        if (typeof CANNON === 'undefined') {
            throw new Error('Cannon.js library not found. Please include cannon.min.js');
        }

        // Initialize Cannon.js world
        this.world = new CANNON.World();
        this.world.gravity.set(0, options.gravity || -9.82, 0);
        this.world.broadphase = new CANNON.SAPBroadphase(this.world);

        // Enable contact material behavior
        this.world.defaultContactMaterial.friction = 0.4;
        this.world.defaultContactMaterial.restitution = 0.3;

        // Solver settings for stability
        this.world.solver.iterations = 10;
        this.world.solver.tolerance = 0.1;

        // Time stepping
        this.fixedTimeStep = options.timeStep || 1/60;
        this.maxSubSteps = options.maxSubSteps || 3;

        // Object tracking
        this.bodies = new Map(); // meshUUID -> { mesh, body, userData }
        this.materials = new Map();
        this.constraints = [];

        // Performance metrics
        this.metrics = {
            updateTime: 0,
            bodyCount: 0,
            contactCount: 0,
            constraintCount: 0
        };

        // Debug rendering (optional)
        this.debugRenderer = null;
        this.enableDebug = options.debug || false;

        this.initializeMaterials();
        this.setupContactEventHandlers();

        console.log('✅ Cannon.js Physics Engine initialized');
        console.log(`📊 Gravity: ${this.world.gravity.y} m/s²`);
        console.log(`⏱️ Fixed timestep: ${this.fixedTimeStep}s`);
    }

    initializeMaterials() {
        // Define realistic physics materials
        const materials = {
            steel: { friction: 0.7, restitution: 0.3, density: 7850 },
            aluminum: { friction: 0.6, restitution: 0.4, density: 2700 },
            rubber: { friction: 0.9, restitution: 0.8, density: 1500 },
            plastic: { friction: 0.4, restitution: 0.5, density: 1200 },
            wood: { friction: 0.8, restitution: 0.2, density: 600 },
            concrete: { friction: 0.7, restitution: 0.1, density: 2400 },
            ground: { friction: 0.6, restitution: 0.1, density: 1000 }
        };

        for (const [name, props] of Object.entries(materials)) {
            const material = new CANNON.Material(name);
            material.friction = props.friction;
            material.restitution = props.restitution;
            material.density = props.density;
            this.materials.set(name, material);
        }

        // Create contact materials for material interactions
        this.createContactMaterials();
    }

    createContactMaterials() {
        const materialNames = Array.from(this.materials.keys());

        for (let i = 0; i < materialNames.length; i++) {
            for (let j = i; j < materialNames.length; j++) {
                const matA = this.materials.get(materialNames[i]);
                const matB = this.materials.get(materialNames[j]);

                const contactMaterial = new CANNON.ContactMaterial(matA, matB, {
                    friction: Math.sqrt(matA.friction * matB.friction),
                    restitution: Math.min(matA.restitution, matB.restitution),
                    contactEquationStiffness: 1e8,
                    contactEquationRelaxation: 3,
                    frictionEquationStiffness: 1e8,
                    frictionEquationRelaxation: 3
                });

                this.world.addContactMaterial(contactMaterial);
            }
        }
    }

    setupContactEventHandlers() {
        // Handle collision events
        this.world.addEventListener('beginContact', (event) => {
            const { bodyA, bodyB } = event.contact;

            // Find corresponding mesh objects
            const objA = this.findObjectByBody(bodyA);
            const objB = this.findObjectByBody(bodyB);

            if (objA && objB) {
                this.onCollisionStart(objA, objB, event.contact);
            }
        });

        this.world.addEventListener('endContact', (event) => {
            const { bodyA, bodyB } = event.contact;

            const objA = this.findObjectByBody(bodyA);
            const objB = this.findObjectByBody(bodyB);

            if (objA && objB) {
                this.onCollisionEnd(objA, objB, event.contact);
            }
        });
    }

    addObject(options) {
        if (!options.mesh) {
            console.error('❌ Object must have a mesh property');
            return null;
        }

        try {
            const mesh = options.mesh;
            const body = this.createPhysicsBody(options);

            // Store object data
            const objData = {
                mesh: mesh,
                body: body,
                userData: options.userData || {},
                type: options.type || 'generic',
                material: options.materialType || 'steel'
            };

            this.bodies.set(mesh.uuid, objData);
            this.world.addBody(body);

            // Sync initial transform
            this.syncMeshToBody(objData);

            console.log(`✅ Added physics object: ${mesh.name || 'unnamed'} (${options.type || 'generic'})`);
            return objData;

        } catch (error) {
            console.error('❌ Error adding physics object:', error);
            return null;
        }
    }

    createPhysicsBody(options) {
        const mesh = options.mesh;
        const materialType = options.materialType || 'steel';
        const material = this.materials.get(materialType);

        // Calculate properties
        const volume = this.calculateMeshVolume(mesh);
        const mass = options.mass || (options.isStatic ? 0 : volume * material.density);

        // Create shape based on mesh geometry
        const shape = this.createShapeFromMesh(mesh, options.shapeType);

        // Create body
        const body = new CANNON.Body({
            mass: mass,
            material: material,
            shape: shape,
            type: options.isStatic ? CANNON.Body.KINEMATIC : CANNON.Body.DYNAMIC
        });

        // Set initial position and rotation
        const position = mesh.position;
        const quaternion = mesh.quaternion;

        body.position.set(position.x, position.y, position.z);
        body.quaternion.set(quaternion.x, quaternion.y, quaternion.z, quaternion.w);

        // Set initial velocity if provided
        if (options.velocity) {
            body.velocity.set(options.velocity.x, options.velocity.y, options.velocity.z);
        }

        if (options.angularVelocity) {
            body.angularVelocity.set(
                options.angularVelocity.x,
                options.angularVelocity.y,
                options.angularVelocity.z
            );
        }

        // Set damping
        body.linearDamping = options.linearDamping || 0.01;
        body.angularDamping = options.angularDamping || 0.01;

        // Sleep parameters
        body.sleepSpeedLimit = 0.1;
        body.sleepTimeLimit = 1;

        return body;
    }

    createShapeFromMesh(mesh, shapeType = 'auto') {
        // Calculate bounding box
        const bbox = new THREE.Box3().setFromObject(mesh);
        const size = bbox.getSize(new THREE.Vector3());
        const center = bbox.getCenter(new THREE.Vector3());

        // Determine shape type automatically if not specified
        if (shapeType === 'auto') {
            shapeType = this.determineOptimalShape(size);
        }

        switch (shapeType.toLowerCase()) {
            case 'box':
                return new CANNON.Box(new CANNON.Vec3(size.x/2, size.y/2, size.z/2));

            case 'sphere':
                const radius = Math.max(size.x, size.y, size.z) / 2;
                return new CANNON.Sphere(radius);

            case 'cylinder':
                const radiusTop = Math.max(size.x, size.z) / 2;
                const radiusBottom = radiusTop;
                const height = size.y;
                return new CANNON.Cylinder(radiusTop, radiusBottom, height, 8);

            case 'plane':
                return new CANNON.Plane();

            case 'capsule':
                const capsuleRadius = Math.max(size.x, size.z) / 2;
                const capsuleHeight = size.y - 2 * capsuleRadius;
                return new CANNON.Box(new CANNON.Vec3(capsuleRadius, capsuleHeight/2, capsuleRadius));

            case 'convex':
                return this.createConvexHullFromMesh(mesh);

            case 'trimesh':
                return this.createTrimeshFromMesh(mesh);

            default:
                console.warn(`⚠️ Unknown shape type: ${shapeType}, using box`);
                return new CANNON.Box(new CANNON.Vec3(size.x/2, size.y/2, size.z/2));
        }
    }

    determineOptimalShape(size) {
        const tolerance = 0.1;
        const ratioXY = size.x / size.y;
        const ratioXZ = size.x / size.z;
        const ratioYZ = size.y / size.z;

        // Check if it's roughly spherical
        if (Math.abs(ratioXY - 1) < tolerance &&
            Math.abs(ratioXZ - 1) < tolerance &&
            Math.abs(ratioYZ - 1) < tolerance) {
            return 'sphere';
        }

        // Check if it's roughly cylindrical
        if (Math.abs(ratioXZ - 1) < tolerance && (ratioXY > 2 || ratioXY < 0.5)) {
            return 'cylinder';
        }

        // Default to box
        return 'box';
    }

    createConvexHullFromMesh(mesh) {
        const geometry = mesh.geometry;
        const vertices = [];

        if (geometry.attributes.position) {
            const positionArray = geometry.attributes.position.array;
            for (let i = 0; i < positionArray.length; i += 3) {
                vertices.push(new CANNON.Vec3(
                    positionArray[i],
                    positionArray[i + 1],
                    positionArray[i + 2]
                ));
            }
        }

        // Simplify vertices for performance (max 255 vertices for Cannon.js)
        if (vertices.length > 255) {
            const step = Math.ceil(vertices.length / 255);
            const simplifiedVertices = [];
            for (let i = 0; i < vertices.length; i += step) {
                simplifiedVertices.push(vertices[i]);
            }
            return new CANNON.ConvexPolyhedron({ vertices: simplifiedVertices });
        }

        return new CANNON.ConvexPolyhedron({ vertices });
    }

    createTrimeshFromMesh(mesh) {
        const geometry = mesh.geometry;
        const vertices = [];
        const indices = [];

        if (geometry.attributes.position) {
            const positionArray = geometry.attributes.position.array;
            for (let i = 0; i < positionArray.length; i += 3) {
                vertices.push(
                    positionArray[i],
                    positionArray[i + 1],
                    positionArray[i + 2]
                );
            }
        }

        if (geometry.index) {
            const indexArray = geometry.index.array;
            for (let i = 0; i < indexArray.length; i++) {
                indices.push(indexArray[i]);
            }
        } else {
            // Generate indices for non-indexed geometry
            for (let i = 0; i < vertices.length / 3; i++) {
                indices.push(i);
            }
        }

        return new CANNON.Trimesh(vertices, indices);
    }

    calculateMeshVolume(mesh) {
        const bbox = new THREE.Box3().setFromObject(mesh);
        const size = bbox.getSize(new THREE.Vector3());

        // Approximate volume as bounding box volume
        // In production, you might want more accurate volume calculation
        return size.x * size.y * size.z;
    }

    update(deltaTime) {
        const startTime = performance.now();

        try {
            // Clamp deltaTime to prevent instability
            deltaTime = Math.min(deltaTime, 0.033); // max 33ms

            // Step the physics world
            this.world.step(this.fixedTimeStep, deltaTime, this.maxSubSteps);

            // Sync mesh transforms with physics bodies
            for (const objData of this.bodies.values()) {
                if (!objData.body.isStatic) {
                    this.syncBodyToMesh(objData);
                }
            }

            // Update metrics
            this.updateMetrics(performance.now() - startTime);

            // Update debug renderer if enabled
            if (this.debugRenderer) {
                this.debugRenderer.update();
            }

        } catch (error) {
            console.error('❌ Physics update error:', error);
        }
    }

    syncBodyToMesh(objData) {
        const { mesh, body } = objData;

        // Update position
        mesh.position.set(body.position.x, body.position.y, body.position.z);

        // Update rotation
        mesh.quaternion.set(
            body.quaternion.x,
            body.quaternion.y,
            body.quaternion.z,
            body.quaternion.w
        );

        // Update matrix
        mesh.updateMatrix();
    }

    syncMeshToBody(objData) {
        const { mesh, body } = objData;

        // Update body position
        body.position.set(mesh.position.x, mesh.position.y, mesh.position.z);

        // Update body rotation
        body.quaternion.set(
            mesh.quaternion.x,
            mesh.quaternion.y,
            mesh.quaternion.z,
            mesh.quaternion.w
        );
    }

    removeObject(mesh) {
        const objData = this.bodies.get(mesh.uuid);
        if (objData) {
            this.world.removeBody(objData.body);
            this.bodies.delete(mesh.uuid);
            console.log(`✅ Removed physics object: ${mesh.name || 'unnamed'}`);
            return true;
        }
        return false;
    }

    applyForce(mesh, force, worldPoint) {
        const objData = this.bodies.get(mesh.uuid);
        if (objData && !objData.body.isStatic) {
            const cannonForce = new CANNON.Vec3(force.x, force.y, force.z);

            if (worldPoint) {
                const cannonPoint = new CANNON.Vec3(worldPoint.x, worldPoint.y, worldPoint.z);
                objData.body.applyForce(cannonForce, cannonPoint);
            } else {
                objData.body.force.vadd(cannonForce, objData.body.force);
            }
        }
    }

    applyImpulse(mesh, impulse, worldPoint) {
        const objData = this.bodies.get(mesh.uuid);
        if (objData && !objData.body.isStatic) {
            const cannonImpulse = new CANNON.Vec3(impulse.x, impulse.y, impulse.z);

            if (worldPoint) {
                const cannonPoint = new CANNON.Vec3(worldPoint.x, worldPoint.y, worldPoint.z);
                objData.body.applyImpulse(cannonImpulse, cannonPoint);
            } else {
                objData.body.velocity.vadd(cannonImpulse.scale(1 / objData.body.mass), objData.body.velocity);
            }
        }
    }

    setVelocity(mesh, velocity) {
        const objData = this.bodies.get(mesh.uuid);
        if (objData && !objData.body.isStatic) {
            objData.body.velocity.set(velocity.x, velocity.y, velocity.z);
            objData.body.wakeUp();
        }
    }

    getVelocity(mesh) {
        const objData = this.bodies.get(mesh.uuid);
        if (objData) {
            const v = objData.body.velocity;
            return new THREE.Vector3(v.x, v.y, v.z);
        }
        return new THREE.Vector3();
    }

    setAngularVelocity(mesh, angularVelocity) {
        const objData = this.bodies.get(mesh.uuid);
        if (objData && !objData.body.isStatic) {
            objData.body.angularVelocity.set(
                angularVelocity.x,
                angularVelocity.y,
                angularVelocity.z
            );
            objData.body.wakeUp();
        }
    }

    getAngularVelocity(mesh) {
        const objData = this.bodies.get(mesh.uuid);
        if (objData) {
            const av = objData.body.angularVelocity;
            return new THREE.Vector3(av.x, av.y, av.z);
        }
        return new THREE.Vector3();
    }

    // Constraint system
    addConstraint(constraintOptions) {
        let constraint;

        switch (constraintOptions.type) {
            case 'distance':
                constraint = this.createDistanceConstraint(constraintOptions);
                break;
            case 'hinge':
                constraint = this.createHingeConstraint(constraintOptions);
                break;
            case 'point':
                constraint = this.createPointToPointConstraint(constraintOptions);
                break;
            case 'lock':
                constraint = this.createLockConstraint(constraintOptions);
                break;
            default:
                console.error(`❌ Unknown constraint type: ${constraintOptions.type}`);
                return null;
        }

        if (constraint) {
            this.world.addConstraint(constraint);
            this.constraints.push(constraint);
            console.log(`✅ Added ${constraintOptions.type} constraint`);
        }

        return constraint;
    }

    createDistanceConstraint(options) {
        const bodyA = this.bodies.get(options.meshA.uuid)?.body;
        const bodyB = this.bodies.get(options.meshB.uuid)?.body;

        if (!bodyA || !bodyB) {
            console.error('❌ Invalid bodies for distance constraint');
            return null;
        }

        return new CANNON.DistanceConstraint(
            bodyA,
            bodyB,
            options.distance || bodyA.position.distanceTo(bodyB.position)
        );
    }

    createHingeConstraint(options) {
        const bodyA = this.bodies.get(options.meshA.uuid)?.body;
        const bodyB = this.bodies.get(options.meshB.uuid)?.body;

        if (!bodyA || !bodyB) {
            console.error('❌ Invalid bodies for hinge constraint');
            return null;
        }

        const pivotA = new CANNON.Vec3().copy(options.pivotA || new CANNON.Vec3(0, 0, 0));
        const pivotB = new CANNON.Vec3().copy(options.pivotB || new CANNON.Vec3(0, 0, 0));
        const axisA = new CANNON.Vec3().copy(options.axisA || new CANNON.Vec3(0, 1, 0));
        const axisB = new CANNON.Vec3().copy(options.axisB || new CANNON.Vec3(0, 1, 0));

        return new CANNON.HingeConstraint(bodyA, bodyB, {
            pivotA: pivotA,
            axisA: axisA,
            pivotB: pivotB,
            axisB: axisB
        });
    }

    createPointToPointConstraint(options) {
        const bodyA = this.bodies.get(options.meshA.uuid)?.body;
        const bodyB = this.bodies.get(options.meshB.uuid)?.body;

        if (!bodyA || !bodyB) {
            console.error('❌ Invalid bodies for point-to-point constraint');
            return null;
        }

        const pivotA = new CANNON.Vec3().copy(options.pivotA || new CANNON.Vec3(0, 0, 0));
        const pivotB = new CANNON.Vec3().copy(options.pivotB || new CANNON.Vec3(0, 0, 0));

        return new CANNON.PointToPointConstraint(bodyA, pivotA, bodyB, pivotB);
    }

    createLockConstraint(options) {
        const bodyA = this.bodies.get(options.meshA.uuid)?.body;
        const bodyB = this.bodies.get(options.meshB.uuid)?.body;

        if (!bodyA || !bodyB) {
            console.error('❌ Invalid bodies for lock constraint');
            return null;
        }

        return new CANNON.LockConstraint(bodyA, bodyB);
    }

    removeConstraint(constraint) {
        const index = this.constraints.indexOf(constraint);
        if (index !== -1) {
            this.world.removeConstraint(constraint);
            this.constraints.splice(index, 1);
            console.log('✅ Removed constraint');
            return true;
        }
        return false;
    }

    // Event handlers
    onCollisionStart(objA, objB, contact) {
        // Override this method to handle collision events
        console.log(`🔥 Collision start: ${objA.mesh.name} <-> ${objB.mesh.name}`);

        // Example: Trigger sound effect, particle effect, etc.
        if (objA.userData.onCollision) {
            objA.userData.onCollision(objB, contact);
        }
        if (objB.userData.onCollision) {
            objB.userData.onCollision(objA, contact);
        }
    }

    onCollisionEnd(objA, objB, contact) {
        // Override this method to handle collision end events
        console.log(`❄️ Collision end: ${objA.mesh.name} <-> ${objB.mesh.name}`);
    }

    // Utility methods
    findObjectByBody(body) {
        for (const objData of this.bodies.values()) {
            if (objData.body === body) {
                return objData;
            }
        }
        return null;
    }

    updateMetrics(updateTime) {
        this.metrics.updateTime = updateTime;
        this.metrics.bodyCount = this.world.bodies.length;
        this.metrics.contactCount = this.world.contacts.length;
        this.metrics.constraintCount = this.constraints.length;
    }

    getMetrics() {
        return { ...this.metrics };
    }

    // Raycast system
    raycast(from, to, options = {}) {
        const cannonFrom = new CANNON.Vec3(from.x, from.y, from.z);
        const cannonTo = new CANNON.Vec3(to.x, to.y, to.z);

        const result = new CANNON.RaycastResult();
        this.world.raycastClosest(cannonFrom, cannonTo, options, result);

        if (result.hasHit) {
            const objData = this.findObjectByBody(result.body);
            return {
                hit: true,
                distance: result.distance,
                point: new THREE.Vector3(result.hitPointWorld.x, result.hitPointWorld.y, result.hitPointWorld.z),
                normal: new THREE.Vector3(result.hitNormalWorld.x, result.hitNormalWorld.y, result.hitNormalWorld.z),
                object: objData,
                body: result.body
            };
        }

        return { hit: false };
    }

    // Debug visualization
    enableDebugRenderer(scene, camera) {
        if (typeof CANNON.DebugRenderer !== 'undefined') {
            this.debugRenderer = new CANNON.DebugRenderer(scene, this.world, {
                color: 0x00ff00,
                scale: 1.0
            });
            this.enableDebug = true;
            console.log('✅ Debug renderer enabled');
        } else {
            console.warn('⚠️ Cannon.js debug renderer not available');
        }
    }

    disableDebugRenderer() {
        if (this.debugRenderer) {
            this.debugRenderer.dispose();
            this.debugRenderer = null;
            this.enableDebug = false;
            console.log('✅ Debug renderer disabled');
        }
    }

    // Cleanup
    dispose() {
        // Remove all bodies
        for (const objData of this.bodies.values()) {
            this.world.removeBody(objData.body);
        }
        this.bodies.clear();

        // Remove all constraints
        for (const constraint of this.constraints) {
            this.world.removeConstraint(constraint);
        }
        this.constraints.length = 0;

        // Clear materials
        this.materials.clear();

        // Dispose debug renderer
        if (this.debugRenderer) {
            this.debugRenderer.dispose();
        }

        console.log('✅ Cannon.js Physics Engine disposed');
    }

    // Static utility methods
    static checkCannonAvailability() {
        return typeof CANNON !== 'undefined';
    }

    static getVersion() {
        return typeof CANNON !== 'undefined' ? CANNON.version : 'Not loaded';
    }
}