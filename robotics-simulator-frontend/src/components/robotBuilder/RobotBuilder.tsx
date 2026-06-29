/**
 * Robot Builder Component
 * Drag-and-drop interface for building robots with parts library and constraint validation
 */

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  DndContext,
  DragEndEvent,
  DragStartEvent,
  DragOverEvent,
  useSensor,
  useSensors,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";

import { PartLibrary } from "./PartLibrary";
import { DesignCanvas } from "./DesignCanvas";
import { PropertiesPanel } from "./PropertiesPanel";
import { ConstraintValidator } from "./ConstraintValidator";
import { RobotPreview } from "./RobotPreview";
import "./RobotBuilder.css";

import {
  RobotDesign,
  RobotPart,
  PartType,
  Connection,
} from "../../services/adapters/BackendAdapter";
import { PartMountingSystem } from "./PartMountingSystem";
import { SmartPartPositioner } from "./SmartPartPositioner";
// Temporarily disabled ServiceRegistry to fix compilation
// import { serviceRegistry } from '../../services/ServiceRegistry';

// Mock service implementations
const mockRobotBuilderService = {
  validateRobotDesign: async (robotDesign: RobotDesign) => ({
    isValid: true,
    errors: [],
    warnings: [],
    violations: [],
  }),
  addPartToRobot: async (
    robotDesign: RobotDesign,
    partType: PartType,
    position: any,
  ) => {
    throw new Error("Use fallback");
  },
  removePartFromRobot: async (robotDesign: RobotDesign, partId: string) => {
    throw new Error("Use fallback");
  },
  updatePartParameters: async (
    robotDesign: RobotDesign,
    partId: string,
    parameters: any,
  ) => {
    throw new Error("Use fallback");
  },
  movePartInRobot: async (
    robotDesign: RobotDesign,
    partId: string,
    newPosition: any,
  ) => {
    throw new Error("Use fallback");
  },
};

const mockServiceRegistry = {
  getRobotBuilderService: () => mockRobotBuilderService,
  saveRobotDesign: async (robotDesign: RobotDesign) => {
    // Validate design before saving
    if (robotDesign.parts.length === 0) {
      throw new Error("Cannot save empty robot design");
    }

    // Generate unique ID if not present
    const robotId = robotDesign.id || `robot-${Date.now()}`;

    // Save to localStorage for persistence
    const savedDesigns = JSON.parse(
      localStorage.getItem("robotDesigns") || "[]",
    );
    const existingIndex = savedDesigns.findIndex(
      (r: RobotDesign) => r.id === robotId,
    );

    const designToSave = { ...robotDesign, id: robotId };

    if (existingIndex >= 0) {
      savedDesigns[existingIndex] = designToSave;
    } else {
      savedDesigns.push(designToSave);
    }

    localStorage.setItem("robotDesigns", JSON.stringify(savedDesigns));
    console.log("Robot saved to localStorage:", robotId);

    return robotId;
  },
};

interface RobotBuilderProps {
  initialRobot?: RobotDesign;
  onSave?: (robot: RobotDesign) => void;
  onTest?: (robot: RobotDesign) => void;
  onRobotDesignChange?: (robot: RobotDesign | null) => void;
  readonly?: boolean;
}

export const RobotBuilder: React.FC<RobotBuilderProps> = ({
  initialRobot,
  onSave,
  onTest,
  onRobotDesignChange,
  readonly = false,
}) => {
  // Fix any corrupted coordinates in initial robot
  const fixRobotCoordinates = (robot: RobotDesign): RobotDesign => {
    const fixedParts: RobotPart[] = [];
    let hasInvalidCoords = false;

    robot.parts.forEach((part) => {
      // If coordinates are very large (> 50), they're in wrong units - recalculate
      if (Math.abs(part.position.x) > 50 || Math.abs(part.position.z) > 50) {
        console.warn(
          `⚠️  Part ${part.name} has invalid coordinates (${part.position.x}, ${part.position.y}, ${part.position.z}), recalculating...`,
        );
        hasInvalidCoords = true;
        // Recalculate position based on already-fixed parts
        const newPos = SmartPartPositioner.calculatePosition(
          part.type,
          fixedParts,
        );
        fixedParts.push({ ...part, position: newPos });
        console.log(`✅  Recalculated ${part.name} position to:`, newPos);
      } else {
        fixedParts.push(part);
      }
    });

    if (hasInvalidCoords) {
      console.log(
        "🔧 Fixed robot coordinates. All parts now positioned correctly.",
      );
    }

    return {
      ...robot,
      parts: fixedParts,
    };
  };

  // State management
  const [robotDesign, setRobotDesign] = useState<RobotDesign>(
    fixRobotCoordinates(initialRobot || createEmptyRobot()),
  );
  const [selectedPart, setSelectedPart] = useState<RobotPart | null>(null);
  const [draggedPart, setDraggedPart] = useState<PartType | null>(null);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>(
    [],
  );
  const [isBuilding, setIsBuilding] = useState(false);
  const [viewMode, setViewMode] = useState<"2d" | "3d">("3d"); // Default to 3D view
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [gridSize] = useState(20);
  const [connectionMode, setConnectionMode] = useState(false);
  const [firstSelectedPartId, setFirstSelectedPartId] = useState<string | null>(
    null,
  );

  // Refs
  const designCanvasRef = useRef<HTMLDivElement>(null);
  const lastSavedRef = useRef<string>("");

  // DnD sensors configuration
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // Minimum drag distance
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // Initialize robot builder
  useEffect(() => {
    if (initialRobot) {
      setRobotDesign(initialRobot);
      lastSavedRef.current = JSON.stringify(initialRobot);
    }
    validateRobotDesign();
  }, [initialRobot]);

  // Notify parent component when robot design changes
  useEffect(() => {
    if (onRobotDesignChange) {
      onRobotDesignChange(robotDesign);
    }
  }, [robotDesign, onRobotDesignChange]);

  // Auto-validation when design changes
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      validateRobotDesign();
    }, 500); // Debounced validation

    return () => clearTimeout(timeoutId);
  }, [robotDesign]);

  // Create empty robot template
  function createEmptyRobot(): RobotDesign {
    return {
      id: "",
      name: "New Robot",
      description: "A custom robot design",
      parts: [],
      connections: [],
      configuration: {
        physics: {
          mass: 1.0,
          friction: 0.7,
          restitution: 0.3,
        },
        control: {
          maxSpeed: 10,
          maxTorque: 50,
          responseTime: 0.1,
        },
        sensors: {},
      },
      metadata: {
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: "current-user",
        version: "1.0",
      },
    };
  }

  // Validate robot design
  const validateRobotDesign = useCallback(async () => {
    try {
      const robotBuilderService = mockServiceRegistry.getRobotBuilderService();
      const validationResult =
        await robotBuilderService.validateRobotDesign(robotDesign);

      setValidationErrors(validationResult.errors || []);
    } catch (error) {
      console.warn("Robot validation service not available");
      // Use basic built-in validation
      const errors = performBasicValidation(robotDesign);
      setValidationErrors(errors);
    }
  }, [robotDesign]);

  // Basic validation fallback
  function performBasicValidation(design: RobotDesign): ValidationError[] {
    const errors: ValidationError[] = [];

    // Check for required chassis
    const hasChassis = design.parts.some(
      (part) => part.type === PartType.CHASSIS,
    );
    if (!hasChassis) {
      errors.push({
        code: "MISSING_CHASSIS",
        message: "Robot must have at least one chassis",
        severity: "error",
      });
    }

    // Check for mobility
    const hasMotors = design.parts.some(
      (part) => part.type === PartType.MOTOR || part.type === PartType.WHEEL,
    );
    if (!hasMotors) {
      errors.push({
        code: "NO_MOBILITY",
        message: "Robot needs motors or wheels for movement",
        severity: "warning",
      });
    }

    // Check for power
    const hasPower = design.parts.some(
      (part) => part.type === PartType.BATTERY,
    );
    if (!hasPower) {
      errors.push({
        code: "NO_POWER",
        message: "Robot needs a battery for power",
        severity: "error",
      });
    }

    // Check part overlaps
    for (let i = 0; i < design.parts.length; i++) {
      for (let j = i + 1; j < design.parts.length; j++) {
        if (partsOverlap(design.parts[i], design.parts[j])) {
          errors.push({
            code: "PARTS_OVERLAP",
            message: `Parts ${design.parts[i].name} and ${design.parts[j].name} overlap`,
            partId: design.parts[i].id,
            severity: "error",
          });
        }
      }
    }

    return errors;
  }

  // Check if two parts overlap
  function partsOverlap(part1: RobotPart, part2: RobotPart): boolean {
    const distance = Math.sqrt(
      Math.pow(part1.position.x - part2.position.x, 2) +
        Math.pow(part1.position.y - part2.position.y, 2),
    );
    return distance < 50; // Minimum distance threshold
  }

  // Handle drag start
  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    console.log("Drag start:", active.id, active.data.current);

    if (typeof active.id === "string" && active.id.startsWith("part-type-")) {
      // Dragging new part from library
      const dragData = active.data.current;
      if (dragData?.partType) {
        setDraggedPart(dragData.partType);
      } else {
        // Fallback: extract from ID
        const partTypeString = active.id.replace("part-type-", "");
        const partType = convertStringToPartType(partTypeString);
        setDraggedPart(partType);
      }
    } else {
      // Dragging existing part
      const part = robotDesign.parts.find((p) => p.id === active.id);
      if (part) {
        setSelectedPart(part);
      }
    }
  };

  // Handle drag end - add new part or move existing part
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over, delta } = event;
    console.log("Drag end:", active.id, over?.id, delta);
    setDraggedPart(null);

    if (readonly) return;

    // For new parts being dragged from library
    if (typeof active.id === "string" && active.id.startsWith("part-type-")) {
      // Check if dropped over the canvas (either 2D or 3D)
      if (
        over?.id === "design-canvas" ||
        over?.id === "robot-preview" ||
        !over
      ) {
        const dragData = active.data.current;
        const partType =
          dragData?.partType ||
          convertStringToPartType(active.id.replace("part-type-", ""));

        console.log("✅ Adding part type:", partType);
        // SmartPartPositioner will calculate the correct position
        addPartToRobot(partType, { x: 0, y: 0 }); // Dummy position, will be overridden
      }
    } else if (delta) {
      // Moving existing part
      movePartInRobot(active.id as string, { x: delta.x, y: delta.y });
    }
  };

  // Add new part to robot with intelligent positioning
  const addPartToRobot = useCallback(
    async (partType: PartType, position: { x: number; y: number }) => {
      if (readonly) return;

      // Use SmartPartPositioner for intelligent physical hierarchy
      const smartPosition = SmartPartPositioner.calculatePosition(
        partType,
        robotDesign.parts,
      );

      console.log("🔧 SMART POSITION CALCULATED:", partType, smartPosition);

      let finalPosition = smartPosition;

      // Snap to grid if enabled (DISABLE FOR NOW TO TEST)
      if (false && snapToGrid) {
        finalPosition.x = Math.round(finalPosition.x / gridSize) * gridSize;
        finalPosition.y = Math.round(finalPosition.y / gridSize) * gridSize;
        finalPosition.z = Math.round(finalPosition.z / gridSize) * gridSize;
      }

      // Get position description for user feedback
      const positionDesc = SmartPartPositioner.getPositionDescription(
        partType,
        robotDesign.parts,
      );

      console.warn("Robot builder service not available, using fallback");

      // Fallback: create part manually
      const newPart: RobotPart = {
        id: `part-${Date.now()}`,
        type: partType,
        name: getPartName(partType),
        position: finalPosition,
        rotation: { x: 0, y: 0, z: 0 },
        parameters: getDefaultPartParameters(partType),
        constraints: getPartConstraints(partType),
      };

      console.log(
        "🆕 NEW PART CREATED:",
        newPart.name,
        "at position:",
        newPart.position,
      );

      setRobotDesign((prev) => {
        const updated = {
          ...prev,
          parts: [...prev.parts, newPart],
          metadata: {
            ...prev.metadata,
            updatedAt: new Date(),
          },
        };
        console.log(
          "📦 UPDATED ROBOT DESIGN - Total parts:",
          updated.parts.length,
        );
        console.log(
          "📍 ALL PART POSITIONS:",
          updated.parts.map((p) => ({ name: p.name, pos: p.position })),
        );

        // Auto-connect to nearest compatible part if not chassis
        if (partType !== PartType.CHASSIS && prev.parts.length > 0) {
          // Find the nearest part to connect to
          let nearestPart: RobotPart | null = null;
          let nearestDistance = Infinity;

          prev.parts.forEach((existingPart) => {
            const dx = existingPart.position.x - newPart.position.x;
            const dy = existingPart.position.y - newPart.position.y;
            const dz = existingPart.position.z - newPart.position.z;
            const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);

            if (distance < nearestDistance) {
              nearestDistance = distance;
              nearestPart = existingPart;
            }
          });

          // Auto-connect if we found a nearby part
          if (nearestPart) {
            const parentPart: RobotPart = nearestPart; // Explicit type annotation

            if (nearestDistance < 2.0) {
              // Create the connection first
              const connection: Connection = {
                id: `conn-${Date.now()}`,
                fromPartId: parentPart.id,
                toPartId: newPart.id,
                fromPort: "output",
                toPort: "input",
                connectionType: "mechanical",
              };

              // Use PartMountingSystem to calculate proper mounting position
              const mountedPosition = PartMountingSystem.calculateMountPosition(
                parentPart,
                newPart,
                connection,
                updated.parts,
              );

              // Update the new part's position
              newPart.position = mountedPosition;

              updated.connections = [
                ...(updated.connections || []),
                connection,
              ];

              console.log(
                `🔗 Auto-connected ${newPart.name} to ${parentPart.name}`,
              );
              console.log(`📍 Mounted at position:`, mountedPosition);
            }
          }
        }

        return updated;
      });

      console.log(`✅ Added ${getPartName(partType)}: ${positionDesc}`);
      console.log(`   Position:`, finalPosition);
    },
    [robotDesign, readonly, snapToGrid, gridSize],
  );

  // Move existing part
  const movePartInRobot = useCallback(
    async (partId: string, offset: { x: number; y: number }) => {
      if (readonly) return;

      const part = robotDesign.parts.find((p) => p.id === partId);
      if (!part) return;

      let newPosition = {
        x: part.position.x + offset.x,
        y: part.position.y + offset.y,
        z: part.position.z,
      };

      // Snap to grid if enabled
      if (snapToGrid) {
        newPosition.x = Math.round(newPosition.x / gridSize) * gridSize;
        newPosition.y = Math.round(newPosition.y / gridSize) * gridSize;
      }

      try {
        const robotBuilderService =
          mockServiceRegistry.getRobotBuilderService();
        const updatedRobot = await robotBuilderService.movePartInRobot(
          robotDesign,
          partId,
          newPosition,
        );
        setRobotDesign(updatedRobot);
      } catch (error) {
        // Fallback: update position manually
        setRobotDesign((prev) => ({
          ...prev,
          parts: prev.parts.map((p) =>
            p.id === partId ? { ...p, position: newPosition } : p,
          ),
          metadata: {
            ...prev.metadata,
            updatedAt: new Date(),
          },
        }));
      }
    },
    [robotDesign, readonly, snapToGrid, gridSize],
  );

  // Remove part from robot
  const removePart = useCallback(
    async (partId: string) => {
      if (readonly) return;

      try {
        const robotBuilderService =
          mockServiceRegistry.getRobotBuilderService();
        const updatedRobot = await robotBuilderService.removePartFromRobot(
          robotDesign,
          partId,
        );
        setRobotDesign(updatedRobot);
      } catch (error) {
        // Fallback: remove manually
        setRobotDesign((prev) => ({
          ...prev,
          parts: prev.parts.filter((p) => p.id !== partId),
          connections: prev.connections.filter(
            (c) => c.fromPartId !== partId && c.toPartId !== partId,
          ),
          metadata: {
            ...prev.metadata,
            updatedAt: new Date(),
          },
        }));
      }

      if (selectedPart?.id === partId) {
        setSelectedPart(null);
      }
    },
    [robotDesign, selectedPart, readonly],
  );

  // Update part parameters
  const updatePartParameters = useCallback(
    async (partId: string, parameters: Record<string, any>) => {
      if (readonly) return;

      try {
        const robotBuilderService =
          mockServiceRegistry.getRobotBuilderService();
        const updatedRobot = await robotBuilderService.updatePartParameters(
          robotDesign,
          partId,
          parameters,
        );
        setRobotDesign(updatedRobot);
      } catch (error) {
        // Fallback: update manually
        setRobotDesign((prev) => ({
          ...prev,
          parts: prev.parts.map((p) =>
            p.id === partId
              ? { ...p, parameters: { ...p.parameters, ...parameters } }
              : p,
          ),
          metadata: {
            ...prev.metadata,
            updatedAt: new Date(),
          },
        }));
      }
    },
    [robotDesign, readonly],
  );

  // Handle part movement from 3D view
  const handlePartMove = useCallback(
    (partId: string, newPosition: { x: number; y: number; z: number }) => {
      if (readonly) return;

      setRobotDesign((prev) => ({
        ...prev,
        parts: prev.parts.map((p) =>
          p.id === partId ? { ...p, position: newPosition } : p,
        ),
        metadata: {
          ...prev.metadata,
          updatedAt: new Date(),
        },
      }));
    },
    [readonly],
  );

  // Handle part selection with connection mode support
  const handlePartSelection = useCallback(
    (part: RobotPart | null) => {
      if (!part) {
        setSelectedPart(null);
        return;
      }

      // If in connection mode, handle connection logic
      if (connectionMode) {
        if (!firstSelectedPartId) {
          // First part selected
          setFirstSelectedPartId(part.id);
          setSelectedPart(part);
          console.log("🔗 First part selected:", part.name);
        } else if (firstSelectedPartId !== part.id) {
          // Second part selected - create connection
          console.log(
            "🔗 Connecting parts:",
            firstSelectedPartId,
            "->",
            part.id,
          );
          handlePartConnect(firstSelectedPartId, part.id);
          setFirstSelectedPartId(null);
          setConnectionMode(false);
          setSelectedPart(null);
        }
      } else {
        // Normal selection
        setSelectedPart(part);
      }
    },
    [connectionMode, firstSelectedPartId, robotDesign],
  );

  // Handle part connection from 3D view
  const handlePartConnect = useCallback(
    (fromPartId: string, toPartId: string) => {
      if (readonly) return;

      const fromPart = robotDesign.parts.find((p) => p.id === fromPartId);
      const toPart = robotDesign.parts.find((p) => p.id === toPartId);

      if (!fromPart || !toPart) {
        console.warn("Cannot connect: parts not found");
        return;
      }

      // Check if connection is valid using mounting system
      if (!PartMountingSystem.canConnect(fromPart, toPart, "mechanical")) {
        console.warn("Cannot connect: parts are not mechanically compatible");
        return;
      }

      const newConnection: Connection = {
        id: `conn-${Date.now()}`,
        fromPartId,
        toPartId,
        fromPort: "default",
        toPort: "default",
        connectionType: "mechanical",
      };

      // Apply mounting constraints to position the parts correctly
      let updatedRobot = {
        ...robotDesign,
        connections: [...robotDesign.connections, newConnection],
        metadata: {
          ...robotDesign.metadata,
          updatedAt: new Date(),
        },
      };

      // Apply mounting system to position child part relative to parent
      updatedRobot = PartMountingSystem.applyMountingConstraints(
        updatedRobot,
        newConnection,
      );

      const updatedToPart = updatedRobot.parts.find((p) => p.id === toPartId);
      console.log("🔧 BEFORE mounting - toPart position:", toPart.position);
      console.log(
        "🔧 AFTER mounting - toPart position:",
        updatedToPart?.position,
      );

      setRobotDesign(updatedRobot);

      console.log(
        "✅ Created connection with mounting constraints:",
        newConnection,
      );
      console.log("📍 Child part repositioned to mount correctly");
      console.log(`✅ Connected ${fromPart.name} to ${toPart.name}`);
    },
    [robotDesign, readonly],
  );

  // Save robot design
  const handleSave = useCallback(async () => {
    if (readonly) return;

    setIsBuilding(true);
    try {
      const robotId = await mockServiceRegistry.saveRobotDesign(robotDesign);
      const updatedRobot = { ...robotDesign, id: robotId };
      setRobotDesign(updatedRobot);
      lastSavedRef.current = JSON.stringify(updatedRobot);

      onSave?.(updatedRobot);
    } catch (error) {
      console.error("Failed to save robot:", error);
    } finally {
      setIsBuilding(false);
    }
  }, [robotDesign, onSave, readonly]);

  // Test robot in simulation
  const handleTest = useCallback(() => {
    if (validationErrors.some((e) => e.severity === "error")) {
      console.warn("Cannot test robot - validation errors present");
      return;
    }

    onTest?.(robotDesign);
  }, [robotDesign, validationErrors, onTest]);

  // Check if robot has unsaved changes
  const hasUnsavedChanges =
    JSON.stringify(robotDesign) !== lastSavedRef.current;

  return (
    <div className="robot-builder">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        {/* Main content - NO HEADER */}
        <div className="builder-content" style={{ height: "100vh" }}>
          {/* Parts Library */}
          <div className="builder-sidebar">
            <PartLibrary
              onPartDragStart={(partType) => setDraggedPart(partType)}
              readonly={readonly}
            />
          </div>

          {/* Design Canvas */}
          <div className="canvas-section" ref={designCanvasRef}>
            {viewMode === "2d" ? (
              <DesignCanvas
                robotDesign={robotDesign}
                selectedPart={selectedPart}
                onSelectPart={setSelectedPart}
                onRemovePart={removePart}
                snapToGrid={snapToGrid}
                gridSize={gridSize}
                readonly={readonly}
              />
            ) : (
              <RobotPreview
                robotDesign={robotDesign}
                selectedPart={selectedPart}
                onPartSelect={handlePartSelection}
                onPartMove={handlePartMove}
                onPartConnect={handlePartConnect}
              />
            )}

            {/* Validation overlay */}
            <div
              style={{
                position: "absolute",
                top: "16px",
                right: "16px",
                zIndex: 100,
              }}
            >
              <ConstraintValidator
                robotDesign={robotDesign}
                showDetails={false}
              />
            </div>
          </div>

          {/* Properties Panel with Controls */}
          <div className="properties-section">
            {/* Robot Builder Controls */}
            <div style={{ padding: "1rem", borderBottom: "2px solid #006666" }}>
              <h3
                style={{
                  margin: "0 0 0.5rem 0",
                  color: "#00ffff",
                  fontSize: "0.875rem",
                  textTransform: "uppercase",
                  letterSpacing: "1px",
                }}
              >
                {robotDesign.name}
              </h3>
              <div
                style={{
                  fontSize: "0.625rem",
                  color: "#006666",
                  marginBottom: "1rem",
                }}
              >
                {robotDesign.parts.length} PARTS •{" "}
                {robotDesign.connections.length} CONNECTIONS
                {hasUnsavedChanges && <span> • UNSAVED</span>}
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.5rem",
                }}
              >
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    className={`btn ${viewMode === "2d" ? "active" : ""}`}
                    onClick={() => setViewMode("2d")}
                    style={{ flex: 1, padding: "0.5rem", fontSize: "0.75rem" }}
                  >
                    2D
                  </button>
                  <button
                    className={`btn ${viewMode === "3d" ? "active" : ""}`}
                    onClick={() => setViewMode("3d")}
                    style={{ flex: 1, padding: "0.5rem", fontSize: "0.75rem" }}
                  >
                    3D
                  </button>
                </div>

                <button
                  className={`btn ${connectionMode ? "btn-primary" : ""}`}
                  onClick={() => {
                    setConnectionMode(!connectionMode);
                    setFirstSelectedPartId(null);
                  }}
                  disabled={readonly || robotDesign.parts.length < 2}
                  style={{
                    width: "100%",
                    padding: "0.5rem",
                    fontSize: "0.75rem",
                  }}
                >
                  🔗{" "}
                  {connectionMode
                    ? `CONNECT (${firstSelectedPartId ? "1/2" : ""})`
                    : "CONNECT PARTS"}
                </button>

                {!readonly && (
                  <>
                    <button
                      onClick={handleSave}
                      disabled={isBuilding}
                      className="btn btn-primary"
                      style={{
                        width: "100%",
                        padding: "0.5rem",
                        fontSize: "0.75rem",
                      }}
                    >
                      {isBuilding ? "SAVING..." : "SAVE ROBOT"}
                    </button>
                    <button
                      onClick={handleTest}
                      disabled={validationErrors.some(
                        (e) => e.severity === "error",
                      )}
                      className="btn btn-secondary"
                      style={{
                        width: "100%",
                        padding: "0.5rem",
                        fontSize: "0.75rem",
                      }}
                    >
                      TEST ROBOT
                    </button>
                  </>
                )}

                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    fontSize: "0.75rem",
                    color: "#00ffff",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={snapToGrid}
                    onChange={(e) => setSnapToGrid(e.target.checked)}
                    disabled={readonly}
                  />
                  SNAP TO GRID
                </label>
              </div>
            </div>

            <PropertiesPanel
              selectedPart={selectedPart}
              onPartUpdate={updatePartParameters}
              onClose={() => setSelectedPart(null)}
              readonly={readonly}
            />
          </div>
        </div>
      </DndContext>
    </div>
  );
};

// Helper functions
function convertStringToPartType(partTypeString: string): PartType {
  const type = partTypeString.toLowerCase();

  // Map string types to PartType enum
  if (type.includes("chassis")) return PartType.CHASSIS;
  if (type.includes("wheel")) return PartType.WHEEL;
  if (type.includes("motor") || type.includes("servo")) return PartType.MOTOR;
  if (type.includes("ultrasonic")) return PartType.SENSOR_ULTRASONIC;
  if (type.includes("camera")) return PartType.SENSOR_CAMERA;
  if (type.includes("lidar")) return PartType.SENSOR_LIDAR;
  if (type.includes("imu")) return PartType.SENSOR_IMU;
  if (type.includes("controller") || type.includes("microcontroller"))
    return PartType.CONTROLLER;
  if (type.includes("battery")) return PartType.BATTERY;
  if (type.includes("arm")) return PartType.ARM;
  if (type.includes("gripper")) return PartType.GRIPPER;

  return PartType.CHASSIS; // Default fallback
}

function getPartName(partType: PartType): string {
  const names = {
    [PartType.CHASSIS]: "Chassis",
    [PartType.WHEEL]: "Wheel",
    [PartType.MOTOR]: "Motor",
    [PartType.SENSOR_ULTRASONIC]: "Ultrasonic Sensor",
    [PartType.SENSOR_CAMERA]: "Camera",
    [PartType.SENSOR_LIDAR]: "LiDAR",
    [PartType.SENSOR_IMU]: "IMU",
    [PartType.CONTROLLER]: "Controller",
    [PartType.BATTERY]: "Battery",
    [PartType.ARM]: "Robotic Arm",
    [PartType.GRIPPER]: "Gripper",
  };
  return names[partType] || partType;
}

function getDefaultPartParameters(partType: PartType): Record<string, any> {
  const defaults = {
    [PartType.CHASSIS]: { length: 100, width: 80, height: 30 },
    [PartType.WHEEL]: { diameter: 40, width: 20 },
    [PartType.MOTOR]: { torque: 10, maxRPM: 1000, voltage: 12 },
    [PartType.SENSOR_ULTRASONIC]: { range: 100, angle: 30 },
    [PartType.SENSOR_CAMERA]: { resolution: "640x480", fps: 30 },
    [PartType.SENSOR_LIDAR]: { range: 500, accuracy: 1 },
    [PartType.SENSOR_IMU]: { sensitivity: "high", updateRate: 100 },
    [PartType.CONTROLLER]: { type: "microcontroller", memory: 32 },
    [PartType.BATTERY]: { voltage: 12, capacity: 2000 },
    [PartType.ARM]: { segments: 3, reach: 200 },
    [PartType.GRIPPER]: { force: 50, opening: 80 },
  };
  return defaults[partType] || {};
}

function getPartConstraints(partType: PartType): any {
  // Return basic constraints - in real implementation,
  // this would come from the part library service
  return {
    maxConnections: 4,
    compatibleTypes: Object.values(PartType),
    positionConstraints: {},
    rotationConstraints: { allowedRotations: [0, 90, 180, 270] },
    dependencies: [],
    conflicts: [],
  };
}

// Validation error interface
interface ValidationError {
  code: string;
  message: string;
  partId?: string;
  connectionId?: string;
  severity: "error" | "warning";
}

export default RobotBuilder;
