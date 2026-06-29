/**
 * Code Execution Service Interface
 * Handles code editing, validation, and sandboxed execution
 */

export interface ICodeExecutionService {
  // Code Management
  validateCode(code: string, language: CodeLanguage): Promise<CodeValidationResult>;
  executeCode(code: string, robotId: string, options?: ExecutionOptions): Promise<ExecutionResult>;
  stopExecution(executionId: string): Promise<void>;

  // Language Support
  getSupportedLanguages(): CodeLanguage[];
  getLanguageFeatures(language: CodeLanguage): LanguageFeatures;

  // Code Templates & Snippets
  getCodeTemplates(language: CodeLanguage): CodeTemplate[];
  getCodeSnippets(language: CodeLanguage): CodeSnippet[];

  // Debugging Support
  setBreakpoint(executionId: string, line: number): Promise<void>;
  removeBreakpoint(executionId: string, line: number): Promise<void>;
  stepOver(executionId: string): Promise<DebugState>;
  stepInto(executionId: string): Promise<DebugState>;
  continue(executionId: string): Promise<DebugState>;

  // Robot API Integration
  getRobotAPI(robotId: string): Promise<RobotAPI>;
  validateAPIUsage(code: string, robotAPI: RobotAPI): APIValidationResult;

  // Block-based Programming
  convertBlocksToCode(blocks: BlockProgram, language: CodeLanguage): Promise<string>;
  convertCodeToBlocks(code: string, language: CodeLanguage): Promise<BlockProgram>;
  validateBlocks(blocks: BlockProgram): BlockValidationResult;
}

// Core types and interfaces
export enum CodeLanguage {
  PYTHON = 'python',
  JAVASCRIPT = 'javascript',
  BLOCKS = 'blocks'
}

export interface CodeValidationResult {
  isValid: boolean;
  errors: CodeError[];
  warnings: CodeWarning[];
  suggestions: CodeSuggestion[];
  metrics: CodeMetrics;
}

export interface CodeError {
  line: number;
  column: number;
  message: string;
  code: string;
  severity: 'error' | 'warning';
  type: 'syntax' | 'runtime' | 'logic' | 'api';
}

export interface CodeWarning {
  line: number;
  column: number;
  message: string;
  code: string;
  type: 'performance' | 'style' | 'best_practice';
}

export interface CodeSuggestion {
  line: number;
  column: number;
  message: string;
  replacement?: string;
  type: 'optimization' | 'simplification' | 'modernization';
}

export interface CodeMetrics {
  linesOfCode: number;
  complexity: number;
  maintainabilityIndex: number;
  estimatedExecutionTime: number;
  memoryUsage: number;
}

export interface ExecutionResult {
  executionId: string;
  success: boolean;
  output: string[];
  error?: ExecutionError;
  runtime: number;
  memoryUsage: number;
  robotActions: RobotAction[];
  telemetryData: any[];
  debugInfo?: DebugInfo;
}

export interface ExecutionOptions {
  timeout?: number;
  maxMemory?: number;
  enableDebugging?: boolean;
  stepByStep?: boolean;
  recordTelemetry?: boolean;
}

export interface ExecutionError {
  type: 'syntax' | 'runtime' | 'timeout' | 'memory' | 'api';
  message: string;
  line?: number;
  column?: number;
  stackTrace?: string[];
  context?: Record<string, any>;
}

export interface LanguageFeatures {
  syntax: 'text' | 'blocks' | 'visual';
  debugging: boolean;
  autocomplete: boolean;
  syntaxHighlighting: boolean;
  errorDetection: boolean;
  refactoring: boolean;
  codeFormatting: boolean;
  documentation: boolean;
}

export interface CodeTemplate {
  id: string;
  name: string;
  description: string;
  category: 'basic' | 'sensors' | 'movement' | 'advanced';
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  code: string;
  variables: TemplateVariable[];
  documentation: string;
}

export interface CodeSnippet {
  id: string;
  title: string;
  description: string;
  code: string;
  keywords: string[];
  category: string;
  usage: string;
}

export interface TemplateVariable {
  name: string;
  type: 'string' | 'number' | 'boolean';
  description: string;
  defaultValue: any;
  placeholder: string;
}

export interface DebugState {
  executionId: string;
  currentLine: number;
  variables: Record<string, any>;
  callStack: StackFrame[];
  robotState: RobotState;
  isRunning: boolean;
  isPaused: boolean;
  breakpoints: number[];
}

export interface StackFrame {
  function: string;
  line: number;
  file: string;
  variables: Record<string, any>;
}

export interface RobotState {
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
  sensors: Record<string, any>;
  motors: Record<string, MotorState>;
  battery: BatteryState;
}

export interface MotorState {
  speed: number;
  direction: number;
  power: number;
}

export interface BatteryState {
  charge: number;
  voltage: number;
  current: number;
}

export interface DebugInfo {
  totalSteps: number;
  executionPath: ExecutionStep[];
  performanceProfile: PerformanceProfile;
}

export interface ExecutionStep {
  line: number;
  timestamp: number;
  variables: Record<string, any>;
  robotAction?: RobotAction;
}

export interface PerformanceProfile {
  functionCalls: FunctionCall[];
  hotSpots: HotSpot[];
  memoryAllocations: MemoryAllocation[];
}

export interface FunctionCall {
  name: string;
  calls: number;
  totalTime: number;
  averageTime: number;
}

export interface HotSpot {
  line: number;
  executionTime: number;
  callCount: number;
}

export interface MemoryAllocation {
  line: number;
  size: number;
  type: string;
}

// Robot API types
export interface RobotAPI {
  version: string;
  methods: APIMethod[];
  events: APIEvent[];
  properties: APIProperty[];
  constants: APIConstant[];
}

export interface APIMethod {
  name: string;
  description: string;
  parameters: APIParameter[];
  returnType: string;
  examples: string[];
  category: 'movement' | 'sensors' | 'actuators' | 'communication';
}

export interface APIParameter {
  name: string;
  type: string;
  description: string;
  required: boolean;
  defaultValue?: any;
  constraints?: {
    min?: number;
    max?: number;
    options?: any[];
  };
}

export interface APIEvent {
  name: string;
  description: string;
  parameters: APIParameter[];
  when: string;
}

export interface APIProperty {
  name: string;
  type: string;
  description: string;
  readonly: boolean;
  value?: any;
}

export interface APIConstant {
  name: string;
  value: any;
  description: string;
  type: string;
}

export interface APIValidationResult {
  isValid: boolean;
  errors: APIError[];
  warnings: APIWarning[];
  suggestions: APISuggestion[];
}

export interface APIError {
  line: number;
  column: number;
  message: string;
  methodName: string;
  issue: 'method_not_found' | 'invalid_parameters' | 'permission_denied';
}

export interface APIWarning {
  line: number;
  column: number;
  message: string;
  methodName: string;
  issue: 'deprecated' | 'inefficient' | 'unsafe';
}

export interface APISuggestion {
  line: number;
  column: number;
  message: string;
  replacement: string;
  improvement: 'performance' | 'readability' | 'best_practice';
}

export interface RobotAction {
  timestamp: number;
  type: 'movement' | 'sensor_read' | 'actuator' | 'communication';
  action: string;
  parameters: Record<string, any>;
  result?: any;
  duration: number;
}

// Block-based programming types
export interface BlockProgram {
  id: string;
  name: string;
  blocks: Block[];
  connections: BlockConnection[];
  metadata: {
    version: string;
    created: Date;
    modified: Date;
  };
}

export interface Block {
  id: string;
  type: BlockType;
  category: BlockCategory;
  position: { x: number; y: number };
  parameters: Record<string, any>;
  inputs: BlockInput[];
  outputs: BlockOutput[];
}

export interface BlockConnection {
  id: string;
  fromBlockId: string;
  fromOutput: string;
  toBlockId: string;
  toInput: string;
}

export interface BlockInput {
  name: string;
  type: 'number' | 'string' | 'boolean' | 'connection';
  required: boolean;
  defaultValue?: any;
}

export interface BlockOutput {
  name: string;
  type: 'number' | 'string' | 'boolean' | 'connection';
}

export enum BlockType {
  START = 'start',
  END = 'end',
  MOVEMENT = 'movement',
  SENSOR = 'sensor',
  LOGIC = 'logic',
  MATH = 'math',
  VARIABLE = 'variable',
  FUNCTION = 'function',
  LOOP = 'loop',
  CONDITION = 'condition'
}

export enum BlockCategory {
  CONTROL = 'control',
  MOVEMENT = 'movement',
  SENSORS = 'sensors',
  MATH = 'math',
  LOGIC = 'logic',
  VARIABLES = 'variables',
  FUNCTIONS = 'functions'
}

export interface BlockValidationResult {
  isValid: boolean;
  errors: BlockError[];
  warnings: BlockWarning[];
  flowAnalysis: FlowAnalysis;
}

export interface BlockError {
  blockId: string;
  message: string;
  type: 'connection' | 'parameter' | 'logic' | 'flow';
  severity: 'error' | 'warning';
}

export interface BlockWarning {
  blockId: string;
  message: string;
  type: 'performance' | 'best_practice' | 'unused';
}

export interface FlowAnalysis {
  entryPoints: string[];
  exitPoints: string[];
  unreachableBlocks: string[];
  infiniteLoops: string[];
  deadEnds: string[];
}