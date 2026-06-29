/**
 * SmartPartPositioner - Intelligent part positioning based on physical robot hierarchy
 *
 * Physical connection rules:
 * 1. Chassis is the base - all parts mount to it
 * 2. DC Motors bolt to chassis using motor brackets
 * 3. Drive Wheels connect to motor shafts
 * 4. Omni Wheels mount to chassis as passive support (no motor)
 */

import { RobotPart, PartType } from "../../services/adapters/BackendAdapter";

interface Position3D {
  x: number;
  y: number;
  z: number;
}

export class SmartPartPositioner {
  /**
   * Calculate intelligent position for new part based on existing robot structure
   */
  static calculatePosition(
    partType: PartType,
    existingParts: RobotPart[],
  ): Position3D {
    // RULE 1: Chassis is at origin but ELEVATED above ground
    // Y = 0.05 ensures chassis sits on top of wheels, not sunk into ground
    if (partType === PartType.CHASSIS) {
      return { x: 0, y: 0.05, z: 0 };
    }

    // Find chassis - it's the foundation
    const chassis = existingParts.find((p) => p.type === PartType.CHASSIS);

    if (!chassis) {
      console.warn(
        `⚠️  Adding ${partType} without chassis! Add chassis first.`,
      );
      return { x: 0, y: 0, z: 0 };
    }

    const chassisPos = chassis.position;
    const motors = existingParts.filter((p) => p.type === PartType.MOTOR);
    const standardWheels = existingParts.filter(
      (p) =>
        p.type === PartType.WHEEL && !p.name.toLowerCase().includes("omni"),
    );
    const omniWheels = existingParts.filter((p) =>
      p.name.toLowerCase().includes("omni"),
    );

    // RULE 2: DC Motors mount to chassis sides
    if (partType === PartType.MOTOR) {
      return this.positionMotor(chassisPos, motors.length);
    }

    // RULE 3: Standard Drive Wheels attach to motor shafts
    if (partType === PartType.WHEEL) {
      // Check if this should be an omni wheel based on existing setup
      // If we already have 2 motors with wheels, next wheel should be omni
      const motorsWithWheels = motors.filter((motor) => {
        return standardWheels.some(
          (wheel) =>
            Math.abs(wheel.position.x - motor.position.x) < 0.2 &&
            Math.abs(wheel.position.z - motor.position.z) < 0.2,
        );
      });

      if (motorsWithWheels.length < motors.length) {
        // Attach to available motor
        const availableMotor = motors.find((motor) => {
          return !standardWheels.some(
            (wheel) =>
              Math.abs(wheel.position.x - motor.position.x) < 0.2 &&
              Math.abs(wheel.position.z - motor.position.z) < 0.2,
          );
        });

        if (availableMotor) {
          return this.positionWheelOnMotor(availableMotor.position, chassisPos);
        }
      }

      // No available motors - position as omni wheel (passive support)
      return this.positionOmniWheel(chassisPos, omniWheels.length);
    }

    // RULE 4: Sensors and other components mount on top of chassis
    return this.positionAccessory(chassisPos, existingParts.length);
  }

  /**
   * Position DC Motor on chassis side
   * Motors alternate left/right for balanced drive
   */
  private static positionMotor(
    chassisPos: Position3D,
    motorCount: number,
  ): Position3D {
    const side = motorCount % 2 === 0 ? -1 : 1; // Alternate left (-) and right (+)
    const offset = 0.4; // 40cm from chassis center

    return {
      x: chassisPos.x + side * offset,
      y: chassisPos.y - 0.05, // Slightly below chassis surface
      z: chassisPos.z,
    };
  }

  /**
   * Position Drive Wheel on motor shaft
   * Wheel extends outward from chassis
   */
  private static positionWheelOnMotor(
    motorPos: Position3D,
    chassisPos: Position3D,
  ): Position3D {
    // Determine which side of chassis this motor is on
    const side = motorPos.x > chassisPos.x ? 1 : -1;
    const wheelOffset = 0.12; // 12cm from motor center (shaft length)

    return {
      x: motorPos.x + side * wheelOffset,
      y: motorPos.y, // Same height as motor shaft
      z: motorPos.z,
    };
  }

  /**
   * Position Omni Wheel as passive support
   * Placed at rear or front center of chassis
   */
  private static positionOmniWheel(
    chassisPos: Position3D,
    omniCount: number,
  ): Position3D {
    const frontRear = omniCount % 2 === 0 ? 1 : -1; // Alternate front/back
    const offset = 0.35; // 35cm from chassis center

    return {
      x: chassisPos.x, // Centered on X axis
      y: chassisPos.y - 0.08, // Slightly below chassis
      z: chassisPos.z + frontRear * offset, // Front or rear
    };
  }

  /**
   * Position accessories (sensors, controllers, etc.) on chassis top
   */
  private static positionAccessory(
    chassisPos: Position3D,
    partCount: number,
  ): Position3D {
    const row = Math.floor(partCount / 3);
    const col = partCount % 3;

    return {
      x: chassisPos.x + (col - 1) * 0.15, // Spread across width
      y: chassisPos.y + 0.1 + row * 0.08, // Stack vertically
      z: chassisPos.z,
    };
  }

  /**
   * Get human-readable description of where part will be positioned
   */
  static getPositionDescription(
    partType: PartType,
    existingParts: RobotPart[],
  ): string {
    if (partType === PartType.CHASSIS) {
      return "Chassis base - foundation of robot";
    }

    const chassis = existingParts.find((p) => p.type === PartType.CHASSIS);
    if (!chassis) {
      return "⚠️  Add chassis first!";
    }

    const motors = existingParts.filter((p) => p.type === PartType.MOTOR);
    const wheels = existingParts.filter((p) => p.type === PartType.WHEEL);

    if (partType === PartType.MOTOR) {
      const side = motors.length % 2 === 0 ? "left" : "right";
      return `Motor mounts to ${side} side of chassis`;
    }

    if (partType === PartType.WHEEL) {
      const motorsWithWheels = motors.filter((motor) => {
        return wheels.some(
          (wheel) => Math.abs(wheel.position.x - motor.position.x) < 0.2,
        );
      });

      if (motorsWithWheels.length < motors.length) {
        return "Drive wheel connects to motor shaft";
      } else {
        return "Omni wheel as passive support (rear/front)";
      }
    }

    return "Component mounts on chassis top";
  }

  /**
   * Validate if robot structure follows physical rules
   */
  static validateStructure(parts: RobotPart[]): {
    valid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    const chassis = parts.find((p) => p.type === PartType.CHASSIS);
    if (!chassis) {
      errors.push("❌ Missing chassis - add chassis first");
      return { valid: false, errors };
    }

    const motors = parts.filter((p) => p.type === PartType.MOTOR);
    const wheels = parts.filter((p) => p.type === PartType.WHEEL);

    if (motors.length === 0 && wheels.length > 0) {
      errors.push("⚠️  Wheels without motors - add motors first");
    }

    if (motors.length > 0 && wheels.length === 0) {
      errors.push("⚠️  Motors without wheels - robot cannot move");
    }

    // Check if wheels are properly attached to motors
    wheels.forEach((wheel) => {
      const nearbyMotor = motors.find(
        (motor) =>
          Math.abs(wheel.position.x - motor.position.x) < 0.3 &&
          Math.abs(wheel.position.z - motor.position.z) < 0.3,
      );

      if (!nearbyMotor && !wheel.name.toLowerCase().includes("omni")) {
        errors.push(`⚠️  Wheel "${wheel.name}" not connected to motor`);
      }
    });

    return { valid: errors.length === 0, errors };
  }
}
