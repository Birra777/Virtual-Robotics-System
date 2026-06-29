/**
 * Robot Builder Service Interface
 * Handles robot design, part management, and constraint validation
 */

import { RobotDesign, RobotPart, Connection, PartType } from '../adapters/BackendAdapter';

export interface IRobotBuilderService {
  // Part Library Management
  getPartLibrary(): Promise<PartDefinition[]>;
  getPartDefinition(partType: PartType): Promise<PartDefinition>;
  validatePartParameters(partType: PartType, parameters: Record<string, any>): ValidationResult;

  // Robot Design Operations
  createNewRobot(name: string): RobotDesign;
  addPartToRobot(robotDesign: RobotDesign, partType: PartType, position: Position3D): Promise<RobotDesign>;
  removePartFromRobot(robotDesign: RobotDesign, partId: string): Promise<RobotDesign>;
  updatePartParameters(robotDesign: RobotDesign, partId: string, parameters: Record<string, any>): Promise<RobotDesign>;
  movePartInRobot(robotDesign: RobotDesign, partId: string, newPosition: Position3D): Promise<RobotDesign>;

  // Connection Management
  canConnectParts(fromPart: RobotPart, toPart: RobotPart, fromPort: string, toPort: string): boolean;
  connectParts(robotDesign: RobotDesign, fromPartId: string, toPartId: string, fromPort: string, toPort: string): Promise<RobotDesign>;
  disconnectParts(robotDesign: RobotDesign, connectionId: string): Promise<RobotDesign>;

  // Validation & Analysis
  validateRobotDesign(robotDesign: RobotDesign): ValidationResult;
  analyzeRobotPerformance(robotDesign: RobotDesign): PerformanceAnalysis;
  estimateRobotCost(robotDesign: RobotDesign): CostEstimate;

  // Import/Export
  exportRobotToJSON(robotDesign: RobotDesign): string;
  importRobotFromJSON(jsonData: string): Promise<RobotDesign>;
  exportRobotToSTL(robotDesign: RobotDesign): Promise<Blob>;

  // Constraint System
  checkConstraints(robotDesign: RobotDesign): ConstraintViolation[];
  autoFixConstraints(robotDesign: RobotDesign): Promise<RobotDesign>;
  suggestImprovements(robotDesign: RobotDesign): Suggestion[];
}

// Supporting interfaces and types
export interface PartDefinition {
  type: PartType;
  name: string;
  description: string;
  category: PartCategory;
  defaultParameters: Record<string, any>;
  parameterDefinitions: ParameterDefinition[];
  constraints: PartConstraints;
  ports: PortDefinition[];
  meshUrl: string;
  iconUrl: string;
  cost: number;
  dimensions: Dimensions3D;
  weight: number;
  specifications: Record<string, any>;
}

export interface ParameterDefinition {
  name: string;
  type: 'number' | 'string' | 'boolean' | 'select' | 'color' | 'range';
  label: string;
  description: string;
  defaultValue: any;
  constraints?: {
    min?: number;
    max?: number;
    step?: number;
    options?: string[];
    pattern?: string;
    minLength?: number;
    maxLength?: number;
  };
  unit?: string;
  required: boolean;
}

export interface PortDefinition {
  name: string;
  type: 'power' | 'data' | 'mechanical';
  direction: 'input' | 'output' | 'bidirectional';
  position: Position3D;
  compatiblePorts: string[];
  maxConnections: number;
}

export interface Position3D {
  x: number;
  y: number;
  z: number;
}

export interface Dimensions3D {
  width: number;
  height: number;
  depth: number;
}

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  violations: ConstraintViolation[];
}

export interface ValidationError {
  code: string;
  message: string;
  partId?: string;
  connectionId?: string;
  severity: 'error' | 'warning';
}

export interface ValidationWarning {
  code: string;
  message: string;
  partId?: string;
  suggestion?: string;
}

export interface PerformanceAnalysis {
  mobility: {
    maxSpeed: number;
    acceleration: number;
    turnRadius: number;
    powerEfficiency: number;
  };
  sensors: {
    coverage: number;
    accuracy: number;
    range: number;
    updateRate: number;
  };
  control: {
    responseTime: number;
    stability: number;
    precision: number;
  };
  overall: {
    score: number;
    rating: 'excellent' | 'good' | 'fair' | 'poor';
    recommendations: string[];
  };
}

export interface CostEstimate {
  parts: { partId: string; name: string; cost: number }[];
  totalCost: number;
  currency: string;
  breakdown: {
    mechanical: number;
    electrical: number;
    sensors: number;
    controllers: number;
  };
}

export interface ConstraintViolation {
  id?: string;
  type: 'collision' | 'connection' | 'balance' | 'power' | 'compatibility' | 'missing_parts' | 'missing_controller' | 'missing_power' | 'unknown_part' | 'max_connections_exceeded' | 'missing_parameter' | 'parameter_constraint' | 'missing_dependency' | 'part_conflict' | 'invalid_connection' | 'incompatible_connection' | 'isolated_part' | 'high_cost' | 'heavy_design';
  message: string;
  severity: 'error' | 'warning' | 'info';
  affectedParts?: string[];
  suggestedFix?: string;
  suggestion?: string;
}

export interface Suggestion {
  id: string;
  type: 'performance' | 'cost' | 'reliability' | 'feature';
  title: string;
  description: string;
  impact: 'high' | 'medium' | 'low';
  effort: 'easy' | 'moderate' | 'difficult';
  action: SuggestionAction;
}

export interface SuggestionAction {
  type: 'add_part' | 'remove_part' | 'replace_part' | 'modify_parameter';
  data: Record<string, any>;
}

export interface PartConstraints {
  maxConnections: number;
  compatibleTypes: PartType[];
  positionConstraints: {
    minX?: number; maxX?: number;
    minY?: number; maxY?: number;
    minZ?: number; maxZ?: number;
  };
  rotationConstraints: {
    allowedRotations: number[];
  };
  dependencies: PartType[];
  conflicts: PartType[];
}

export enum PartCategory {
  MOBILITY = 'mobility',
  SENSORS = 'sensors',
  ACTUATORS = 'actuators',
  CONTROL = 'control',
  POWER = 'power',
  STRUCTURE = 'structure',
  COMMUNICATION = 'communication'
}