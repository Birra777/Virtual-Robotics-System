/**
 * Service Registry - Central hub for all backend services
 * Allows easy swapping of implementations for different backends
 */

import { IBackendAdapter, MockBackendAdapter } from './adapters/BackendAdapter';

// Minimal interfaces for now to avoid import issues
interface IRobotBuilderService {
  getPartLibrary(): Promise<PartDefinition[]>;
  getPartDefinition(): Promise<PartDefinition>;
  validatePartParameters(): any;
  createNewRobot(): any;
  addPartToRobot(): Promise<any>;
  removePartFromRobot(): Promise<any>;
  updatePartParameters(): Promise<any>;
  movePartInRobot(): Promise<any>;
  canConnectParts(): boolean;
  connectParts(): Promise<any>;
  disconnectParts(): Promise<any>;
  validateRobotDesign(): any;
  analyzeRobotPerformance(): any;
  estimateRobotCost(): any;
  exportRobotToJSON(): string;
  importRobotFromJSON(): Promise<any>;
  exportRobotToSTL(): Promise<Blob>;
  checkConstraints(): any[];
  autoFixConstraints(): Promise<any>;
  suggestImprovements(): any[];
}

interface PartDefinition {
  id: string;
  name: string;
}

interface ValidationResult {
  isValid: boolean;
  errors: any[];
  warnings: any[];
  violations: any[];
}

interface ICodeExecutionService {
  executeCode(code: string, robotId: string): Promise<any>;
}

interface ITelemetryService {
  streamData(): void;
}

interface IEducationService {
  getTutorials(): Promise<any[]>;
}

interface IAIAssistantService {
  getAssistance(query: string): Promise<string>;
}

// Mock implementation for development
class MockRobotBuilderService implements IRobotBuilderService {
  async getPartLibrary(): Promise<PartDefinition[]> {
    return [];
  }

  // Add minimal stubs for other required methods
  async getPartDefinition(): Promise<PartDefinition> { throw new Error('Not implemented'); }
  validatePartParameters(): ValidationResult { return { isValid: true, errors: [], warnings: [], violations: [] }; }
  createNewRobot(): any { throw new Error('Not implemented'); }
  async addPartToRobot(): Promise<any> { throw new Error('Not implemented'); }
  async removePartFromRobot(): Promise<any> { throw new Error('Not implemented'); }
  async updatePartParameters(): Promise<any> { throw new Error('Not implemented'); }
  async movePartInRobot(): Promise<any> { throw new Error('Not implemented'); }
  canConnectParts(): boolean { return false; }
  async connectParts(): Promise<any> { throw new Error('Not implemented'); }
  async disconnectParts(): Promise<any> { throw new Error('Not implemented'); }
  validateRobotDesign(): ValidationResult { return { isValid: true, errors: [], warnings: [], violations: [] }; }
  analyzeRobotPerformance(): any { throw new Error('Not implemented'); }
  estimateRobotCost(): any { throw new Error('Not implemented'); }
  exportRobotToJSON(): string { throw new Error('Not implemented'); }
  async importRobotFromJSON(): Promise<any> { throw new Error('Not implemented'); }
  async exportRobotToSTL(): Promise<Blob> { throw new Error('Not implemented'); }
  checkConstraints(): any[] { return []; }
  async autoFixConstraints(): Promise<any> { throw new Error('Not implemented'); }
  suggestImprovements(): any[] { return []; }
}

export class ServiceRegistry {
  private static instance: ServiceRegistry;

  // Core services
  private backendAdapter: IBackendAdapter;
  private robotBuilderService?: IRobotBuilderService;
  private codeExecutionService?: ICodeExecutionService;
  private telemetryService?: ITelemetryService;
  private educationService?: IEducationService;
  private aiAssistantService?: IAIAssistantService;

  private constructor() {
    // Initialize with mock adapter by default
    this.backendAdapter = new MockBackendAdapter();
  }

  public static getInstance(): ServiceRegistry {
    if (!ServiceRegistry.instance) {
      ServiceRegistry.instance = new ServiceRegistry();
    }
    return ServiceRegistry.instance;
  }

  // Backend adapter management
  public setBackendAdapter(adapter: IBackendAdapter): void {
    this.backendAdapter = adapter;
    console.log('Backend adapter updated:', adapter.constructor.name);
  }

  public getBackendAdapter(): IBackendAdapter {
    return this.backendAdapter;
  }

  // Service registration
  public registerRobotBuilderService(service: IRobotBuilderService): void {
    this.robotBuilderService = service;
  }

  public registerCodeExecutionService(service: ICodeExecutionService): void {
    this.codeExecutionService = service;
  }

  public registerTelemetryService(service: ITelemetryService): void {
    this.telemetryService = service;
  }

  public registerEducationService(service: IEducationService): void {
    this.educationService = service;
  }

  public registerAIAssistantService(service: IAIAssistantService): void {
    this.aiAssistantService = service;
  }

  // Service getters with lazy initialization
  public getRobotBuilderService(): IRobotBuilderService {
    if (!this.robotBuilderService) {
      // Return a mock implementation for development
      return new MockRobotBuilderService();
    }
    return this.robotBuilderService;
  }

  public getCodeExecutionService(): ICodeExecutionService {
    if (!this.codeExecutionService) {
      throw new Error('Code Execution Service not registered. Register a service using registerCodeExecutionService()');
    }
    return this.codeExecutionService;
  }

  public getTelemetryService(): ITelemetryService {
    if (!this.telemetryService) {
      throw new Error('Telemetry Service not registered. Register a service using registerTelemetryService()');
    }
    return this.telemetryService;
  }

  public getEducationService(): IEducationService {
    if (!this.educationService) {
      throw new Error('Education Service not registered. Register a service using registerEducationService()');
    }
    return this.educationService;
  }

  public getAIAssistantService(): IAIAssistantService {
    if (!this.aiAssistantService) {
      throw new Error('AI Assistant Service not registered. Register a service using registerAIAssistantService()');
    }
    return this.aiAssistantService;
  }

  // Utility methods for easy service access
  public async executeRobotCode(code: string, robotId: string) {
    return await this.backendAdapter.executeCode(code, robotId);
  }

  public async saveRobotDesign(robotConfig: any) {
    return await this.backendAdapter.saveRobot(robotConfig);
  }

  public async loadRobotDesign(robotId: string) {
    return await this.backendAdapter.loadRobot(robotId);
  }

  public streamTelemetry(sessionId: string, callback: (data: any) => void) {
    return this.backendAdapter.streamTelemetry(sessionId, callback);
  }

  // Configuration helpers
  public configure(config: ServiceRegistryConfig): void {
    if (config.backendAdapter) {
      this.setBackendAdapter(config.backendAdapter);
    }

    if (config.services) {
      const { services } = config;

      if (services.robotBuilder) {
        this.registerRobotBuilderService(services.robotBuilder);
      }

      if (services.codeExecution) {
        this.registerCodeExecutionService(services.codeExecution);
      }

      if (services.telemetry) {
        this.registerTelemetryService(services.telemetry);
      }

      if (services.education) {
        this.registerEducationService(services.education);
      }

      if (services.aiAssistant) {
        this.registerAIAssistantService(services.aiAssistant);
      }
    }
  }

  // Health check and diagnostics
  public async healthCheck(): Promise<HealthCheckResult> {
    const results: HealthCheckResult = {
      overall: 'healthy',
      services: {}
    };

    try {
      // Test backend adapter
      await this.backendAdapter.getCurrentUser();
      results.services.backend = 'healthy';
    } catch (error) {
      results.services.backend = 'unhealthy';
      results.overall = 'degraded';
    }

    // Test other services
    const serviceTests = [
      { name: 'robotBuilder', service: this.robotBuilderService },
      { name: 'codeExecution', service: this.codeExecutionService },
      { name: 'telemetry', service: this.telemetryService },
      { name: 'education', service: this.educationService },
      { name: 'aiAssistant', service: this.aiAssistantService }
    ];

    for (const { name, service } of serviceTests) {
      if (service) {
        results.services[name] = 'registered';
      } else {
        results.services[name] = 'not_registered';
      }
    }

    return results;
  }

  // Reset to default state (useful for testing)
  public reset(): void {
    this.backendAdapter = new MockBackendAdapter();
    this.robotBuilderService = undefined;
    this.codeExecutionService = undefined;
    this.telemetryService = undefined;
    this.educationService = undefined;
    this.aiAssistantService = undefined;
  }
}

// Configuration interfaces
export interface ServiceRegistryConfig {
  backendAdapter?: IBackendAdapter;
  services?: {
    robotBuilder?: IRobotBuilderService;
    codeExecution?: ICodeExecutionService;
    telemetry?: ITelemetryService;
    education?: IEducationService;
    aiAssistant?: IAIAssistantService;
  };
}

export interface HealthCheckResult {
  overall: 'healthy' | 'degraded' | 'unhealthy';
  services: Record<string, 'healthy' | 'unhealthy' | 'registered' | 'not_registered'>;
}

// Convenience singleton access
export const serviceRegistry = ServiceRegistry.getInstance();