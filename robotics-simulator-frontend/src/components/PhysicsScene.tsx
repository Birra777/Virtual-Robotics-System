/**
 * Physics Scene Component
 * React Three Fiber + Rapier Physics for realistic robot simulation
 */

import React, { useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Grid, Environment } from "@react-three/drei";
import { Physics, RigidBody } from "@react-three/rapier";
import { PhysicsRobot } from "./PhysicsRobot";
import { Robot } from "../types/Robot";

interface PhysicsSceneProps {
  robots: Robot[];
  robotVelocities?: Map<string, { forward: number; turn: number }>;
  onRobotControl?: (
    robotId: string,
    controls: { forward: number; turn: number },
  ) => void;
  onRobotSelect?: (robotId: string) => void;
  showDebug?: boolean;
}

export const PhysicsScene: React.FC<PhysicsSceneProps> = ({
  robots,
  robotVelocities = new Map(),
  onRobotControl,
  onRobotSelect,
  showDebug = false,
}) => {
  const [selectedRobotId, setSelectedRobotId] = useState<string | null>(null);

  const handleRobotSelect = (robotId: string) => {
    setSelectedRobotId(robotId);
    onRobotSelect?.(robotId);
  };

  return (
    <div style={{ width: "100%", height: "100%", background: "#1a1d23" }}>
      <Canvas
        camera={{ position: [15, 12, 15], fov: 60 }}
        shadows
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: "high-performance",
        }}
      >
        {/* Lighting */}
        <ambientLight intensity={0.5} />
        <directionalLight
          position={[20, 30, 20]}
          intensity={1.5}
          castShadow
          shadow-mapSize={[4096, 4096]}
          shadow-camera-left={-20}
          shadow-camera-right={20}
          shadow-camera-top={20}
          shadow-camera-bottom={-20}
        />
        <directionalLight
          position={[-15, 20, -10]}
          intensity={0.8}
          castShadow
        />
        <hemisphereLight args={[0x87ceeb, 0x8b4513, 0.4]} />
        <pointLight
          position={[10, 8, 10]}
          intensity={0.8}
          distance={30}
          castShadow
        />

        {/* Environment */}
        <Grid
          args={[40, 40]}
          cellSize={0.5}
          cellThickness={1}
          cellColor="#74a8a4"
          sectionSize={5}
          sectionThickness={1.5}
          sectionColor="#86d9e0"
          fadeDistance={50}
          fadeStrength={1}
          followCamera={false}
          infiniteGrid={false}
        />

        {/* Ground plane for physics */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
          position={[0, -0.01, 0]}
        >
          <planeGeometry args={[100, 100]} />
          <meshStandardMaterial
            color="#404040"
            metalness={0.2}
            roughness={0.6}
          />
        </mesh>

        {/* Camera Controls */}
        <OrbitControls
          enableDamping
          dampingFactor={0.1}
          minDistance={2}
          maxDistance={50}
          maxPolarAngle={Math.PI / 2}
          target={[0, 0, 0]}
        />

        {/* Physics Simulation */}
        <Physics gravity={[0, -9.81, 0]} timeStep={1 / 60}>
          {/* Ground collider - static rigid body */}
          <RigidBody type="fixed" friction={1.0}>
            <mesh
              position={[0, 0, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              receiveShadow
            >
              <planeGeometry args={[100, 100]} />
              <meshStandardMaterial visible={false} />
            </mesh>
          </RigidBody>

          {/* Render robots with physics */}
          {robots.map((robot) => (
            <PhysicsRobot
              key={robot.id}
              robot={robot}
              velocity={
                robotVelocities.get(robot.id) || { forward: 0, turn: 0 }
              }
            />
          ))}
        </Physics>

        {/* Environment lighting/reflections */}
        <Environment preset="warehouse" />
      </Canvas>

      {/* Debug overlay */}
      {showDebug && (
        <div
          style={{
            position: "absolute",
            top: 10,
            left: 10,
            color: "white",
            background: "rgba(0,0,0,0.7)",
            padding: "10px",
            borderRadius: "5px",
            fontSize: "12px",
            fontFamily: "monospace",
          }}
        >
          <div>Robots: {robots.length}</div>
          <div>Physics: Active</div>
          <div>Selected: {selectedRobotId || "None"}</div>
        </div>
      )}
    </div>
  );
};
