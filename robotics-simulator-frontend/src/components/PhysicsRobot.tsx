/**
 * Physics Robot Component
 * Wraps robot parts with Rapier physics engine for realistic movement
 * Parts are treated as a single unified rigid body to prevent falling apart
 */

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  RigidBody,
  RapierRigidBody,
  CuboidCollider,
} from "@react-three/rapier";
import * as THREE from "three";
import { STLLoader } from "three-stdlib";
import { Robot } from "../types/Robot";
import { PartType } from "../services/adapters/BackendAdapter";

interface PhysicsRobotProps {
  robot: Robot;
  velocity?: { forward: number; turn: number };
}

const stlLoader = new STLLoader();
const stlCache = new Map<string, THREE.BufferGeometry>();

// Mapping of part types to STL file paths
const STL_MODELS: Partial<Record<PartType, string>> = {
  [PartType.CHASSIS]: "/assets/parts/chassis_basic.stl",
  [PartType.WHEEL]: "/assets/parts/wheel_standard.stl",
  [PartType.MOTOR]: "/assets/parts/dc_motor.stl",
  [PartType.BATTERY]: "/assets/parts/battery_pack.stl",
};

export const PhysicsRobot: React.FC<PhysicsRobotProps> = ({
  robot,
  velocity = { forward: 0, turn: 0 },
}) => {
  const robotBodyRef = useRef<RapierRigidBody>(null);
  const [stlGeometries, setStlGeometries] = React.useState<
    Map<string, THREE.BufferGeometry>
  >(new Map());

  // Load STL geometries on mount
  React.useEffect(() => {
    const loadSTLs = async () => {
      const newGeometries = new Map<string, THREE.BufferGeometry>();

      for (const component of robot.components) {
        const partType =
          component.type === "chassis"
            ? PartType.CHASSIS
            : component.type === "wheel"
              ? PartType.WHEEL
              : component.type === "motor"
                ? PartType.MOTOR
                : null;

        if (partType && STL_MODELS[partType]) {
          const stlPath = STL_MODELS[partType]!;
          const cacheKey = partType.toString();

          if (stlCache.has(cacheKey)) {
            newGeometries.set(component.id, stlCache.get(cacheKey)!);
          } else {
            try {
              const geometry = await new Promise<THREE.BufferGeometry>(
                (resolve, reject) => {
                  stlLoader.load(stlPath, resolve, undefined, reject);
                },
              );

              geometry.computeVertexNormals();
              stlCache.set(cacheKey, geometry);
              newGeometries.set(component.id, geometry);
            } catch (error) {
              console.error(`Failed to load STL for ${partType}:`, error);
            }
          }
        }
      }

      setStlGeometries(newGeometries);
    };

    loadSTLs();
  }, [robot]);

  // Apply velocity to robot
  useFrame(() => {
    if (!robotBodyRef.current) return;

    const forwardForce = velocity.forward * 0.3;
    const turnTorque = velocity.turn * 0.2;

    if (Math.abs(forwardForce) > 0.01 || Math.abs(turnTorque) > 0.01) {
      // Get current velocity and clamp to prevent excessive speeds
      const linvel = robotBodyRef.current.linvel();
      const angvel = robotBodyRef.current.angvel();
      const currentSpeed = Math.sqrt(linvel.x ** 2 + linvel.z ** 2);
      const MAX_SPEED = 2.0;
      const MAX_ANGULAR_SPEED = 3.0;

      // Only apply force if under speed limit
      if (currentSpeed < MAX_SPEED) {
        // Get robot's forward direction
        const rotation = robotBodyRef.current.rotation();
        const quat = new THREE.Quaternion(
          rotation.x,
          rotation.y,
          rotation.z,
          rotation.w,
        );
        const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(quat);

        // Apply forward force
        robotBodyRef.current.applyImpulse(
          {
            x: forward.x * forwardForce * 0.01,
            y: 0,
            z: forward.z * forwardForce * 0.01,
          },
          true,
        );
      }

      // Only apply torque if under angular speed limit
      if (Math.abs(angvel.y) < MAX_ANGULAR_SPEED) {
        robotBodyRef.current.applyTorqueImpulse(
          {
            x: 0,
            y: turnTorque * 0.01,
            z: 0,
          },
          true,
        );
      }
    } else {
      // Stop command - reset angular velocity to stop spinning
      robotBodyRef.current.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
  });

  // Get material for part type
  const getMaterial = (type: string) => {
    switch (type) {
      case "chassis":
        return (
          <meshStandardMaterial
            color="#606060"
            metalness={0.3}
            roughness={0.7}
          />
        );
      case "wheel":
        return (
          <meshStandardMaterial
            color="#2c2c2c"
            metalness={0.1}
            roughness={0.9}
          />
        );
      case "motor":
        return (
          <meshStandardMaterial
            color="#4a5568"
            metalness={0.5}
            roughness={0.5}
          />
        );
      default:
        return (
          <meshStandardMaterial
            color="#888888"
            metalness={0.3}
            roughness={0.7}
          />
        );
    }
  };

  // Calculate robot center and bounds
  const robotCenter = React.useMemo(() => {
    if (robot.components.length === 0) return new THREE.Vector3(0, 0.5, 0);

    const positions = robot.components.map((c) => c.transform.position);
    const center = new THREE.Vector3(
      positions.reduce((sum, p) => sum + p.x, 0) / positions.length,
      0.5, // Fixed height above ground
      positions.reduce((sum, p) => sum + p.z, 0) / positions.length,
    );
    return center;
  }, [robot]);

  // Render all parts as a single unified rigid body
  return (
    <RigidBody
      ref={robotBodyRef}
      position={[robotCenter.x, robotCenter.y, robotCenter.z]}
      type="dynamic"
      mass={2.0}
      linearDamping={3.0}
      angularDamping={5.0}
      friction={1.0}
      restitution={0.0}
      colliders={false}
    >
      {/* Single box collider for entire robot */}
      <CuboidCollider args={[0.15, 0.05, 0.15]} />

      {/* Render all robot parts together */}
      <group name={`unified-robot-${robot.id}`}>
        {robot.components.map((component) => {
          const stlGeometry = stlGeometries.get(component.id);
          const position = component.transform.position;
          const rotation = component.transform.rotation;

          // Scale positions appropriately
          const POSITION_SCALE = 0.03;
          const relativePos = new THREE.Vector3(
            position.x * POSITION_SCALE,
            position.y * POSITION_SCALE,
            position.z * POSITION_SCALE,
          );

          // Get dimensions for fallback geometry
          const getDimensions = (type: string) => {
            switch (type) {
              case "chassis":
                return { width: 0.3, height: 0.15, depth: 0.3 };
              case "wheel":
                return { radius: 0.12, thickness: 0.06 };
              case "motor":
                return { radius: 0.06, length: 0.18 };
              default:
                return { width: 0.15, height: 0.15, depth: 0.15 };
            }
          };

          const dims = getDimensions(component.type);

          // Add rotation offset for chassis STL (they export standing up)
          const rotationOffset =
            stlGeometry && component.type === "chassis"
              ? [rotation.x + Math.PI / 2, rotation.y, rotation.z]
              : [rotation.x, rotation.y, rotation.z];

          return (
            <group
              key={component.id}
              position={[relativePos.x, relativePos.y, relativePos.z]}
              rotation={rotationOffset as [number, number, number]}
            >
              <mesh
                castShadow
                receiveShadow
                scale={stlGeometry ? [0.03, 0.03, 0.03] : [1, 1, 1]}
              >
                {stlGeometry ? (
                  <primitive object={stlGeometry} attach="geometry" />
                ) : component.type === "wheel" ? (
                  <cylinderGeometry
                    args={[dims.radius, dims.radius, dims.thickness, 16]}
                  />
                ) : component.type === "motor" ? (
                  <cylinderGeometry
                    args={[dims.radius, dims.radius, dims.length, 8]}
                  />
                ) : (
                  <boxGeometry args={[dims.width, dims.height, dims.depth]} />
                )}
                {getMaterial(component.type)}
              </mesh>
            </group>
          );
        })}
      </group>
    </RigidBody>
  );
};
