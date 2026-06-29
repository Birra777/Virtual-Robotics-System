/**
 * Part Mounting System
 * Handles physical attachment and positioning of connected parts
 */

import {
  RobotDesign,
  RobotPart,
  Connection,
} from "../../services/adapters/BackendAdapter";

interface MountPoint {
  partId: string;
  port: string;
  position: { x: number; y: number; z: number };
}

interface MountConstraint {
  connectionType: "mechanical" | "electrical" | "data";
  offsetDistance: number; // How far apart parts should be
  allowedRotations: number[]; // Allowed rotation angles
  lockRotation: boolean; // Whether parts share the same rotation
}

export class PartMountingSystem {
  /**
   * Calculate the position a child part should be mounted at
   * given a parent part and a connection
   */
  static calculateMountPosition(
    parentPart: RobotPart,
    childPart: RobotPart,
    connection: Connection,
    parts: RobotPart[],
  ): { x: number; y: number; z: number } {
    // Get parent position
    const parentPos = parentPart.position;

    // Determine offset based on connection type and part types
    const offset = this.getMountingOffset(
      parentPart,
      childPart,
      connection.connectionType,
    );

    // Calculate direction from parent to child
    const childCurrentPos = childPart.position;
    const dirX = childCurrentPos.x - parentPos.x;
    const dirY = childCurrentPos.y - parentPos.y;
    const dirZ = childCurrentPos.z - parentPos.z;

    // Normalize direction - if parts are at same position, use smart defaults
    const length = Math.sqrt(dirX * dirX + dirY * dirY + dirZ * dirZ);

    let normalizedDirX, normalizedDirY, normalizedDirZ;

    if (length < 10) {
      // Parts are very close or at same position - use smart mounting based on part types
      const smartDir = this.getSmartMountingDirection(
        parentPart,
        childPart,
        parts,
      );
      normalizedDirX = smartDir.x;
      normalizedDirY = smartDir.y;
      normalizedDirZ = smartDir.z;
    } else {
      // Use actual direction
      normalizedDirX = dirX / length;
      normalizedDirY = dirY / length;
      normalizedDirZ = dirZ / length;
    }

    // Calculate new position at offset distance
    const newX = parentPos.x + normalizedDirX * offset;
    const newY = parentPos.y + normalizedDirY * offset;
    const newZ = parentPos.z + normalizedDirZ * offset;

    console.log(
      `🔧 Mount calculation: ${parentPart.name} -> ${childPart.name}`,
    );
    console.log(
      `   Parent pos: (${parentPos.x}, ${parentPos.y}, ${parentPos.z})`,
    );
    console.log(
      `   Child old pos: (${childCurrentPos.x}, ${childCurrentPos.y}, ${childCurrentPos.z})`,
    );
    console.log(
      `   Direction: (${normalizedDirX.toFixed(2)}, ${normalizedDirY.toFixed(2)}, ${normalizedDirZ.toFixed(2)})`,
    );
    console.log(`   Offset: ${offset}`);
    console.log(`   Child new pos: (${newX}, ${newY}, ${newZ})`);

    return { x: newX, y: newY, z: newZ };
  }

  /**
   * Get smart mounting direction based on part types and count
   * Distributes multiple parts of the same type around the parent
   */
  private static getSmartMountingDirection(
    parentPart: RobotPart,
    childPart: RobotPart,
    parts: RobotPart[],
  ): { x: number; y: number; z: number } {
    const parentType = parentPart.type.toString().toLowerCase();
    const childType = childPart.type.toString().toLowerCase();

    // Chassis is the base - mount things on top, sides, or front
    if (parentType.includes("chassis")) {
      if (childType.includes("wheel")) {
        // Count existing wheels attached to this chassis
        const existingWheels = parts.filter(
          (p) =>
            p.type.toString().toLowerCase().includes("wheel") &&
            p.id !== childPart.id,
        ).length;

        // Distribute wheels to 4 corners - these are UNIT DIRECTIONS (normalized)
        const wheelDirections = [
          { x: -1, y: -0.3, z: 1 }, // Front-left
          { x: 1, y: -0.3, z: 1 }, // Front-right
          { x: -1, y: -0.3, z: -1 }, // Rear-left
          { x: 1, y: -0.3, z: -1 }, // Rear-right
        ];

        const direction = wheelDirections[existingWheels % 4];
        // Normalize the direction
        const length = Math.sqrt(
          direction.x * direction.x +
            direction.y * direction.y +
            direction.z * direction.z,
        );
        return {
          x: direction.x / length,
          y: direction.y / length,
          z: direction.z / length,
        };
      }
      if (childType.includes("motor")) {
        // Count existing motors
        const existingMotors = parts.filter(
          (p) =>
            p.type.toString().toLowerCase().includes("motor") &&
            p.id !== childPart.id,
        ).length;

        // Mount motors on sides - these are UNIT DIRECTIONS (normalized)
        const motorDirections = [
          { x: -1, y: 0, z: 0.5 }, // Left-front
          { x: 1, y: 0, z: 0.5 }, // Right-front
          { x: -1, y: 0, z: -0.5 }, // Left-rear
          { x: 1, y: 0, z: -0.5 }, // Right-rear
        ];

        const direction = motorDirections[existingMotors % 4];
        // Normalize the direction
        const length = Math.sqrt(
          direction.x * direction.x +
            direction.y * direction.y +
            direction.z * direction.z,
        );
        return {
          x: direction.x / length,
          y: direction.y / length,
          z: direction.z / length,
        };
      }
      if (childType.includes("sensor")) {
        // Sensors on top front - unit direction (normalized)
        return { x: 0, y: 2, z: 1 };
      }
      if (childType.includes("battery")) {
        // Battery on top center - unit direction (straight up, more prominent)
        return { x: 0, y: 3, z: 0 };
      }
      // Default: to the front
      return { x: 0, y: 0, z: 1 };
    }

    // Motor should have wheel attached to the side
    if (parentType.includes("motor") && childType.includes("wheel")) {
      return { x: 1, y: 0, z: 0 }; // Wheel extends from motor side (normalized)
    }

    // Default: offset to the right
    return { x: 1, y: 0, z: 0 };
  }

  /**
   * Get mounting offset based on part types and connection type
   */
  private static getMountingOffset(
    parentPart: RobotPart,
    childPart: RobotPart,
    connectionType: "mechanical" | "electrical" | "data",
  ): number {
    // Base offset from connection type
    const baseOffset = this.getConnectionOffset(connectionType);

    // Adjust based on part types
    const parentType = parentPart.type.toString().toLowerCase();
    const childType = childPart.type.toString().toLowerCase();

    // Wheels need specific offset from motors/chassis
    if (childType.includes("wheel")) {
      return 1.2; // Wheels close to mounting point (scaled 3x from 0.4)
    }

    // Sensors can be closer
    if (childType.includes("sensor")) {
      return 1.05; // (scaled 3x)
    }

    // Batteries on chassis
    if (parentType.includes("chassis") && childType.includes("battery")) {
      return 1.5; // (scaled 3x)
    }

    return baseOffset;
  }

  /**
   * Get default offset distance for each connection type
   */
  private static getConnectionOffset(
    connectionType: "mechanical" | "electrical" | "data",
  ): number {
    switch (connectionType) {
      case "mechanical":
        return 1.5; // Mechanical parts attach closer (scaled 3x)
      case "electrical":
        return 1.05; // Electrical connections can be a bit loose (scaled 3x)
      case "data":
        return 0.9; // Data connections minimal distance (scaled 3x)
      default:
        return 1.05;
    }
  }

  /**
   * Check if two parts can be connected based on constraints
   */
  static canConnect(
    fromPart: RobotPart,
    toPart: RobotPart,
    connectionType: "mechanical" | "electrical" | "data",
  ): boolean {
    // Basic rules - can't connect same part to itself
    if (fromPart.id === toPart.id) {
      return false;
    }

    // Mechanical connections require compatible parts
    if (connectionType === "mechanical") {
      // Wheels can connect to chassis/motors
      // Motors can connect to chassis/wheels
      // Sensors can connect to chassis/controllers
      // Controllers can connect to anything
      return this.areMechanicallyCompatible(fromPart, toPart);
    }

    // Electrical connections require controller
    if (connectionType === "electrical") {
      return this.hasCompatibleController(fromPart, toPart);
    }

    // Data connections require devices with sensors/controllers
    if (connectionType === "data") {
      return this.hasDataPort(fromPart) || this.hasDataPort(toPart);
    }

    return true;
  }

  /**
   * Check if two parts are mechanically compatible
   */
  private static areMechanicallyCompatible(
    part1: RobotPart,
    part2: RobotPart,
  ): boolean {
    const typeStr1 = part1.type.toString().toLowerCase();
    const typeStr2 = part2.type.toString().toLowerCase();

    // Chassis is compatible with most things
    if (typeStr1.includes("chassis") || typeStr2.includes("chassis")) {
      return true;
    }

    // Wheels and motors can connect
    if (
      (typeStr1.includes("wheel") && typeStr2.includes("motor")) ||
      (typeStr1.includes("motor") && typeStr2.includes("wheel"))
    ) {
      return true;
    }

    // Grippers and arms can connect
    if (
      (typeStr1.includes("gripper") && typeStr2.includes("arm")) ||
      (typeStr1.includes("arm") && typeStr2.includes("gripper"))
    ) {
      return true;
    }

    // Same type can connect
    if (typeStr1 === typeStr2) {
      return true;
    }

    return false;
  }

  /**
   * Check if parts have a controller for electrical connections
   */
  private static hasCompatibleController(
    part1: RobotPart,
    part2: RobotPart,
  ): boolean {
    const typeStr1 = part1.type.toString().toLowerCase();
    const typeStr2 = part2.type.toString().toLowerCase();

    // At least one must be a controller
    return typeStr1.includes("controller") || typeStr2.includes("controller");
  }

  /**
   * Check if part has a data port
   */
  private static hasDataPort(part: RobotPart): boolean {
    const typeStr = part.type.toString().toLowerCase();
    return (
      typeStr.includes("sensor") ||
      typeStr.includes("camera") ||
      typeStr.includes("controller") ||
      typeStr.includes("lidar") ||
      typeStr.includes("ultrasonic") ||
      typeStr.includes("imu")
    );
  }

  /**
   * Apply mounting constraints when connection is created
   */
  static applyMountingConstraints(
    robot: RobotDesign,
    connection: Connection,
  ): RobotDesign {
    const fromPart = robot.parts.find((p) => p.id === connection.fromPartId);
    const toPart = robot.parts.find((p) => p.id === connection.toPartId);

    if (!fromPart || !toPart) {
      return robot;
    }

    // Calculate correct position for toPart
    const newPosition = this.calculateMountPosition(
      fromPart,
      toPart,
      connection,
      robot.parts,
    );

    // Update toPart position
    const updatedParts = robot.parts.map((p) =>
      p.id === connection.toPartId ? { ...p, position: newPosition } : p,
    );

    return {
      ...robot,
      parts: updatedParts,
    };
  }

  /**
   * Get visual representation of a connection
   */
  static getConnectionVisuals(connection: Connection) {
    return {
      color: this.getConnectionColor(connection.connectionType),
      width: this.getConnectionWidth(connection.connectionType),
      style: this.getConnectionStyle(connection.connectionType),
    };
  }

  private static getConnectionColor(
    type: "mechanical" | "electrical" | "data",
  ): string {
    switch (type) {
      case "mechanical":
        return "#ff6b6b"; // Red for mechanical
      case "electrical":
        return "#ffd43b"; // Yellow for electrical
      case "data":
        return "#74c0fc"; // Blue for data
      default:
        return "#888888";
    }
  }

  private static getConnectionWidth(
    type: "mechanical" | "electrical" | "data",
  ): number {
    switch (type) {
      case "mechanical":
        return 3;
      case "electrical":
        return 2;
      case "data":
        return 2;
      default:
        return 1;
    }
  }

  private static getConnectionStyle(
    type: "mechanical" | "electrical" | "data",
  ): string {
    switch (type) {
      case "mechanical":
        return "solid";
      case "electrical":
        return "dashed";
      case "data":
        return "dotted";
      default:
        return "solid";
    }
  }

  /**
   * Validate connection chain (ensure no circular dependencies)
   */
  static validateConnectionChain(
    robot: RobotDesign,
    newConnection: Connection,
  ): boolean {
    // Simple check: prevent A -> B -> A cycles
    const connections = [...robot.connections, newConnection];

    for (const conn of connections) {
      if (this.hasCycle(conn, connections)) {
        return false;
      }
    }

    return true;
  }

  private static hasCycle(
    startConn: Connection,
    allConnections: Connection[],
  ): boolean {
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const dfs = (partId: string): boolean => {
      visited.add(partId);
      recursionStack.add(partId);

      const connectedParts = allConnections
        .filter((c) => c.fromPartId === partId)
        .map((c) => c.toPartId);

      for (const nextPartId of connectedParts) {
        if (!visited.has(nextPartId)) {
          if (dfs(nextPartId)) {
            return true;
          }
        } else if (recursionStack.has(nextPartId)) {
          return true;
        }
      }

      recursionStack.delete(partId);
      return false;
    };

    return dfs(startConn.fromPartId);
  }

  /**
   * Auto-arrange connected parts in a sensible layout
   */
  static autoArrangeConnectedParts(robot: RobotDesign): RobotDesign {
    if (robot.parts.length === 0 || robot.connections.length === 0) {
      return robot;
    }

    // Find root parts (parts with no incoming connections)
    const connectedTo = new Set(robot.connections.map((c) => c.toPartId));
    const rootParts = robot.parts.filter((p) => !connectedTo.has(p.id));

    if (rootParts.length === 0) {
      return robot; // No arrangement possible if all parts are connected to something
    }

    const updatedParts = [...robot.parts];
    const processed = new Set<string>();

    // BFS to arrange parts
    const queue: string[] = rootParts.map((p) => p.id);

    while (queue.length > 0) {
      const partId = queue.shift()!;
      if (processed.has(partId)) continue;
      processed.add(partId);

      // Find all parts connected to this one
      const children = robot.connections
        .filter((c) => c.fromPartId === partId)
        .map((c) => c.toPartId);

      for (let i = 0; i < children.length; i++) {
        const childId = children[i];
        const childIndex = updatedParts.findIndex((p) => p.id === childId);
        const parentIndex = updatedParts.findIndex((p) => p.id === partId);

        if (childIndex >= 0 && parentIndex >= 0) {
          const parentPart = updatedParts[parentIndex];
          const childPart = updatedParts[childIndex];
          const connection = robot.connections.find(
            (c) => c.fromPartId === partId && c.toPartId === childId,
          );

          if (connection) {
            const newPos = this.calculateMountPosition(
              parentPart,
              childPart,
              connection,
              updatedParts,
            );
            updatedParts[childIndex] = {
              ...childPart,
              position: newPos,
            };
          }
        }

        queue.push(childId);
      }
    }

    return {
      ...robot,
      parts: updatedParts,
    };
  }
}
