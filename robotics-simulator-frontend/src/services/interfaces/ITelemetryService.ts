/**
 * Telemetry Service Interface
 * Handles real-time data streaming, recording, and analysis
 */

export interface ITelemetryService {
  // Data Streaming
  startTelemetryStream(sessionId: string, options?: StreamOptions): Promise<string>;
  stopTelemetryStream(streamId: string): Promise<void>;
  subscribeTo<T>(streamId: string, dataType: TelemetryDataType, callback: (data: T) => void): () => void;

  // Data Recording
  startRecording(sessionId: string, options?: RecordingOptions): Promise<string>;
  stopRecording(recordingId: string): Promise<RecordingResult>;
  pauseRecording(recordingId: string): Promise<void>;
  resumeRecording(recordingId: string): Promise<void>;

  // Data Analysis
  analyzeTelemetryData(data: TelemetryDataSet): Promise<TelemetryAnalysis>;
  generateReport(sessionId: string, options?: ReportOptions): Promise<TelemetryReport>;
  exportData(sessionId: string, format: ExportFormat, options?: ExportOptions): Promise<Blob>;

  // Data Management
  saveSnapshot(sessionId: string, name: string): Promise<string>;
  loadSnapshot(snapshotId: string): Promise<TelemetrySnapshot>;
  deleteRecording(recordingId: string): Promise<boolean>;
  listRecordings(sessionId?: string): Promise<RecordingInfo[]>;

  // Real-time Processing
  addDataProcessor(processor: TelemetryProcessor): string;
  removeDataProcessor(processorId: string): void;
  processData(data: TelemetryData): Promise<ProcessedData>;

  // Alerts & Monitoring
  setAlert(condition: AlertCondition): string;
  removeAlert(alertId: string): void;
  getActiveAlerts(): Alert[];
}

// Core telemetry types
export interface TelemetryData {
  timestamp: number;
  sessionId: string;
  robotId: string;
  type: TelemetryDataType;
  data: Record<string, any>;
  metadata?: Record<string, any>;
}

export enum TelemetryDataType {
  POSITION = 'position',
  VELOCITY = 'velocity',
  ACCELERATION = 'acceleration',
  ROTATION = 'rotation',
  SENSOR_DATA = 'sensor_data',
  MOTOR_STATE = 'motor_state',
  BATTERY_STATE = 'battery_state',
  SYSTEM_STATE = 'system_state',
  COLLISION = 'collision',
  USER_ACTION = 'user_action',
  CODE_EXECUTION = 'code_execution',
  PERFORMANCE = 'performance'
}

export interface StreamOptions {
  bufferSize?: number;
  sampleRate?: number;
  dataTypes?: TelemetryDataType[];
  compression?: boolean;
  encryption?: boolean;
}

export interface RecordingOptions {
  duration?: number;
  maxSize?: number;
  includeVideo?: boolean;
  dataTypes?: TelemetryDataType[];
  quality?: 'low' | 'medium' | 'high';
  metadata?: Record<string, any>;
}

export interface RecordingResult {
  recordingId: string;
  duration: number;
  size: number;
  dataPoints: number;
  summary: RecordingSummary;
}

export interface RecordingSummary {
  startTime: Date;
  endTime: Date;
  totalDistance: number;
  averageSpeed: number;
  maxSpeed: number;
  collisionCount: number;
  batteryUsage: number;
  codeExecutions: number;
  errors: number;
}

// Data analysis types
export interface TelemetryDataSet {
  sessionId: string;
  data: TelemetryData[];
  duration: number;
  metadata: Record<string, any>;
}

export interface TelemetryAnalysis {
  summary: AnalysisSummary;
  patterns: Pattern[];
  anomalies: Anomaly[];
  performance: PerformanceMetrics;
  recommendations: Recommendation[];
}

export interface AnalysisSummary {
  totalDataPoints: number;
  timeRange: { start: Date; end: Date };
  robotBehavior: BehaviorAnalysis;
  efficiency: EfficiencyAnalysis;
  reliability: ReliabilityAnalysis;
}

export interface Pattern {
  id: string;
  type: 'movement' | 'sensor' | 'behavior' | 'performance';
  description: string;
  frequency: number;
  confidence: number;
  timeRanges: TimeRange[];
  parameters: Record<string, any>;
}

export interface Anomaly {
  id: string;
  type: 'performance' | 'behavior' | 'sensor' | 'system';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  timestamp: Date;
  duration: number;
  affectedSystems: string[];
  possibleCauses: string[];
}

export interface PerformanceMetrics {
  cpu: CPUMetrics;
  memory: MemoryMetrics;
  network: NetworkMetrics;
  simulation: SimulationMetrics;
  robot: RobotMetrics;
}

export interface CPUMetrics {
  averageUsage: number;
  peakUsage: number;
  loadDistribution: number[];
  bottlenecks: Bottleneck[];
}

export interface MemoryMetrics {
  averageUsage: number;
  peakUsage: number;
  allocations: number;
  leaks: MemoryLeak[];
}

export interface NetworkMetrics {
  throughput: number;
  latency: number;
  packetLoss: number;
  bandwidth: number;
}

export interface SimulationMetrics {
  frameRate: number;
  physicsSteps: number;
  renderTime: number;
  simulationTime: number;
}

export interface RobotMetrics {
  distance: number;
  speed: SpeedAnalysis;
  energy: EnergyAnalysis;
  sensors: SensorAnalysis;
  motors: MotorAnalysis;
}

export interface BehaviorAnalysis {
  movementPatterns: MovementPattern[];
  sensorUsage: SensorUsage[];
  decisionMaking: DecisionAnalysis;
  efficiency: number;
}

export interface EfficiencyAnalysis {
  pathOptimality: number;
  energyEfficiency: number;
  timeEfficiency: number;
  resourceUtilization: number;
}

export interface ReliabilityAnalysis {
  uptime: number;
  errorRate: number;
  recoveryTime: number;
  failurePoints: FailurePoint[];
}

export interface Recommendation {
  id: string;
  type: 'performance' | 'efficiency' | 'code' | 'design';
  priority: 'low' | 'medium' | 'high';
  title: string;
  description: string;
  expectedImpact: string;
  implementation: string;
}

// Report generation
export interface ReportOptions {
  format: 'summary' | 'detailed' | 'technical';
  sections: ReportSection[];
  includeCharts: boolean;
  includeRawData: boolean;
  timeRange?: TimeRange;
}

export enum ReportSection {
  SUMMARY = 'summary',
  PERFORMANCE = 'performance',
  BEHAVIOR = 'behavior',
  ERRORS = 'errors',
  RECOMMENDATIONS = 'recommendations',
  RAW_DATA = 'raw_data'
}

export interface TelemetryReport {
  id: string;
  sessionId: string;
  generatedAt: Date;
  format: string;
  sections: ReportSectionData[];
  charts: ChartData[];
  metadata: Record<string, any>;
}

export interface ReportSectionData {
  section: ReportSection;
  title: string;
  content: string;
  data: Record<string, any>;
}

export interface ChartData {
  id: string;
  type: 'line' | 'bar' | 'scatter' | 'pie' | 'heatmap';
  title: string;
  data: any[];
  options: Record<string, any>;
}

// Export functionality
export enum ExportFormat {
  JSON = 'json',
  CSV = 'csv',
  XML = 'xml',
  PARQUET = 'parquet',
  HDF5 = 'hdf5'
}

export interface ExportOptions {
  compression?: boolean;
  includeMetadata?: boolean;
  timeRange?: TimeRange;
  dataTypes?: TelemetryDataType[];
  samplingRate?: number;
}

// Data processing
export interface TelemetryProcessor {
  id: string;
  name: string;
  description: string;
  inputTypes: TelemetryDataType[];
  outputTypes: TelemetryDataType[];
  process: (data: TelemetryData) => Promise<ProcessedData>;
  config: Record<string, any>;
}

export interface ProcessedData {
  originalData: TelemetryData;
  processedData: TelemetryData[];
  processingTime: number;
  metadata: Record<string, any>;
}

// Alerts and monitoring
export interface AlertCondition {
  id: string;
  name: string;
  description: string;
  condition: string; // Expression that evaluates to boolean
  dataType: TelemetryDataType;
  threshold?: number;
  duration?: number;
  severity: 'info' | 'warning' | 'error' | 'critical';
  actions: AlertAction[];
}

export interface Alert {
  id: string;
  conditionId: string;
  triggeredAt: Date;
  severity: 'info' | 'warning' | 'error' | 'critical';
  message: string;
  data: TelemetryData;
  acknowledged: boolean;
  resolvedAt?: Date;
}

export interface AlertAction {
  type: 'notification' | 'email' | 'webhook' | 'stop_simulation';
  config: Record<string, any>;
}

// Snapshots
export interface TelemetrySnapshot {
  id: string;
  sessionId: string;
  name: string;
  timestamp: Date;
  data: TelemetryData[];
  metadata: Record<string, any>;
  size: number;
}

export interface RecordingInfo {
  id: string;
  sessionId: string;
  name: string;
  startTime: Date;
  duration: number;
  size: number;
  dataTypes: TelemetryDataType[];
  status: 'recording' | 'completed' | 'error';
}

// Supporting types
export interface TimeRange {
  start: Date;
  end: Date;
}

export interface MovementPattern {
  type: 'linear' | 'circular' | 'zigzag' | 'random' | 'spiral';
  frequency: number;
  parameters: Record<string, number>;
}

export interface SensorUsage {
  sensorType: string;
  usage: number;
  accuracy: number;
  reliability: number;
}

export interface DecisionAnalysis {
  reactionTime: number;
  accuracy: number;
  consistency: number;
  adaptability: number;
}

export interface SpeedAnalysis {
  average: number;
  maximum: number;
  minimum: number;
  acceleration: number;
  deceleration: number;
}

export interface EnergyAnalysis {
  totalConsumption: number;
  averagePower: number;
  peakPower: number;
  efficiency: number;
}

export interface SensorAnalysis {
  accuracy: Record<string, number>;
  reliability: Record<string, number>;
  coverage: Record<string, number>;
  noise: Record<string, number>;
}

export interface MotorAnalysis {
  efficiency: Record<string, number>;
  wear: Record<string, number>;
  temperature: Record<string, number>;
  performance: Record<string, number>;
}

export interface Bottleneck {
  component: string;
  severity: number;
  duration: number;
  impact: string;
}

export interface MemoryLeak {
  component: string;
  size: number;
  growthRate: number;
  estimated: boolean;
}

export interface FailurePoint {
  component: string;
  type: string;
  frequency: number;
  impact: 'low' | 'medium' | 'high';
  mitigation: string;
}