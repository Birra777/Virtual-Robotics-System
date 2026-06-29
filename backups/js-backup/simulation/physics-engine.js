export class PhysicsEngine {
    constructor() {
      this.gravity = new THREE.Vector3(0, -9.8, 0);
      this.objects = [];
      this.timeStep = 1 / 60;
      this.colliders = [];
    }
  
    addObject(object) {
      if (!object.mesh) {
        console.error('Object must have a mesh property');
        return;
      }
      
      const physicsObject = {
        mesh: object.mesh,
        mass: object.mass || 0,
        velocity: new THREE.Vector3(0, 0, 0),
        acceleration: new THREE.Vector3(0, 0, 0),
        angularVelocity: new THREE.Vector3(0, 0, 0),
        isStatic: object.isStatic || false,
        collider: object.collider || this.createBoxCollider(object.mesh),
        type: object.type || 'generic'
      };
      
      this.objects.push(physicsObject);
      
      return physicsObject;
    }
    
    createBoxCollider(mesh) {
      try {
        // Create a simple box collider based on the mesh's bounding box
        const bbox = new THREE.Box3().setFromObject(mesh);
        return {
          type: 'box',
          min: bbox.min,
          max: bbox.max,
          size: bbox.getSize(new THREE.Vector3())
        };
      } catch (error) {
        console.error('Error creating box collider:', error);
        return {
          type: 'box',
          min: new THREE.Vector3(-0.5, -0.5, -0.5),
          max: new THREE.Vector3(0.5, 0.5, 0.5),
          size: new THREE.Vector3(1, 1, 1)
        };
      }
    }
  
    updateObject(mesh) {
      const obj = this.objects.find(o => o.mesh === mesh);
      if (obj) {
        // Update the object's collider based on its current position
        this.updateCollider(obj);
      }
    }
    
    updateCollider(obj) {
      try {
        const bbox = new THREE.Box3().setFromObject(obj.mesh);
        obj.collider.min = bbox.min;
        obj.collider.max = bbox.max;
        obj.collider.size = bbox.getSize(new THREE.Vector3());
      } catch (error) {
        console.error('Error updating collider:', error);
      }
    }
  
    update(deltaTime) {
      try {
        const steps = Math.ceil(deltaTime / this.timeStep);
        const dt = deltaTime / steps;
        
        for (let i = 0; i < steps; i++) {
          // Update physics for each object
          this.objects.forEach(obj => {
            if (obj.isStatic) return; // Skip static objects
            
            // Apply gravity if object has mass
            if (obj.mass > 0) {
              obj.acceleration.copy(this.gravity);
            }
            
            // Update velocity based on acceleration
            obj.velocity.addScaledVector(obj.acceleration, dt);
            
            // Update position based on velocity
            obj.mesh.position.addScaledVector(obj.velocity, dt);
            
            // Update rotation based on angular velocity
            if (obj.angularVelocity.length() > 0) {
              const rotationChange = obj.angularVelocity.clone().multiplyScalar(dt);
              obj.mesh.rotation.x += rotationChange.x;
              obj.mesh.rotation.y += rotationChange.y;
              obj.mesh.rotation.z += rotationChange.z;
            }
            
            // Update collider
            this.updateCollider(obj);
          });
          
          // Detect and resolve collisions
          this.detectCollisions();
        }
      } catch (error) {
        console.error('Physics update error:', error);
      }
    }
  
    detectCollisions() {
      try {
        // Basic collision detection between all pairs of objects
        for (let i = 0; i < this.objects.length; i++) {
          const objA = this.objects[i];
          
          for (let j = i + 1; j < this.objects.length; j++) {
            const objB = this.objects[j];
            
            // Skip collision between two static objects
            if (objA.isStatic && objB.isStatic) continue;
            
            // Check for collision between the two objects
            if (this.checkCollision(objA, objB)) {
              this.resolveCollision(objA, objB);
            }
          }
        }
      } catch (error) {
        console.error('Collision detection error:', error);
      }
    }
    
    checkCollision(objA, objB) {
      try {
        // Simple AABB collision detection
        return !(
          objA.collider.max.x < objB.collider.min.x || 
          objA.collider.min.x > objB.collider.max.x ||
          objA.collider.max.y < objB.collider.min.y ||
          objA.collider.min.y > objB.collider.max.y ||
          objA.collider.max.z < objB.collider.min.z ||
          objA.collider.min.z > objB.collider.max.z
        );
      } catch (error) {
        console.error('Check collision error:', error);
        return false;
      }
    }
    
    resolveCollision(objA, objB) {
      try {
        // Skip if both objects are static
        if (objA.isStatic && objB.isStatic) return;
        
        // Special handling for ground collisions
        if (objA.type === 'ground' || objB.type === 'ground') {
          const groundObj = objA.type === 'ground' ? objA : objB;
          const otherObj = objA.type === 'ground' ? objB : objA;
          
          // Don't let objects fall through the ground
          if (otherObj.mesh.position.y - (otherObj.collider.size.y * 0.5) < groundObj.mesh.position.y + 0.01) {
            // Adjust position to be on top of ground
            otherObj.mesh.position.y = groundObj.mesh.position.y + (otherObj.collider.size.y * 0.5) + 0.01;
            
            // Reverse velocity with damping
            otherObj.velocity.y = Math.abs(otherObj.velocity.y) * 0.2; // Strong damping on ground
            
            // Apply friction to horizontal movement
            otherObj.velocity.x *= 0.9;
            otherObj.velocity.z *= 0.9;
            
            // Update collider
            this.updateCollider(otherObj);
            return;
          }
        }
        
        // Calculate collision normal (simplified)
        const posA = objA.mesh.position;
        const posB = objB.mesh.position;
        const normal = new THREE.Vector3().subVectors(posB, posA).normalize();
        
        // Calculate relative velocity
        const relVel = new THREE.Vector3().subVectors(objB.velocity, objA.velocity);
        
        // Calculate relative velocity along normal
        const velAlongNormal = relVel.dot(normal);
        
        // If objects are moving away from each other, skip
        if (velAlongNormal > 0) return;
        
        // Calculate restitution (bounciness)
        const restitution = 0.3;
        
        // Calculate impulse scalar
        let j = -(1 + restitution) * velAlongNormal;
        j /= (1 / (objA.mass || 0.001)) + (1 / (objB.mass || 0.001));
        
        // Apply impulse
        const impulse = normal.clone().multiplyScalar(j);
        
        if (!objA.isStatic && objA.mass > 0) {
          objA.velocity.sub(impulse.clone().multiplyScalar(1 / objA.mass));
        }
        
        if (!objB.isStatic && objB.mass > 0) {
          objB.velocity.add(impulse.clone().multiplyScalar(1 / objB.mass));
        }
        
        // Correct position to prevent objects from sinking into each other
        this.correctPosition(objA, objB);
      } catch (error) {
        console.error('Resolve collision error:', error);
      }
    }
    
    correctPosition(objA, objB) {
      try {
        // Skip if both objects are static
        if (objA.isStatic && objB.isStatic) return;
        
        // Calculate overlap and correction
        const overlap = 0.1; // Simple fixed value for now
        
        // Calculate correction vector
        const posA = objA.mesh.position;
        const posB = objB.mesh.position;
        const correction = new THREE.Vector3().subVectors(posB, posA)
          .normalize().multiplyScalar(overlap);
        
        // Apply correction
        if (!objA.isStatic) {
          objA.mesh.position.sub(correction.clone().multiplyScalar(0.5));
        }
        
        if (!objB.isStatic) {
          objB.mesh.position.add(correction.clone().multiplyScalar(0.5));
        }
      } catch (error) {
        console.error('Position correction error:', error);
      }
    }
  }