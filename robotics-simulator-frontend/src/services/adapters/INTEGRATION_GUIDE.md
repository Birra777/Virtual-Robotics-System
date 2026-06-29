# Backend Integration Guide

This guide explains how to integrate the Virtual Robotics Simulator with any backend framework (FastAPI, Django, Node.js, etc.).

## Architecture Overview

The simulator uses a **Service Registry** pattern with pluggable **Backend Adapters** that allow seamless integration with any backend technology stack without modifying the core simulator code.

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   React App     │───▶│  Service Registry │───▶│ Backend Adapter │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                │                         │
                                ▼                         ▼
                       ┌──────────────────┐    ┌─────────────────┐
                       │   Core Services  │    │  Your Backend   │
                       └──────────────────┘    │   (Any Tech)    │
                                               └─────────────────┘
```

## Quick Start Integration

### 1. Install Dependencies

```bash
npm install monaco-editor @monaco-editor/react
npm install @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
npm install cannon cannon-es three-mesh-bvh
```

### 2. Create Your Backend Adapter

```typescript
// src/adapters/MyBackendAdapter.ts
import { IBackendAdapter, RobotDesign, CodeProject } from '../services/adapters/BackendAdapter';

export class MyBackendAdapter implements IBackendAdapter {
  private baseUrl: string;

  constructor(baseUrl: string, apiKey?: string) {
    this.baseUrl = baseUrl;
    // Initialize your API client
  }

  async saveRobot(robotConfig: RobotDesign): Promise<string> {
    const response = await fetch(`${this.baseUrl}/api/robots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(robotConfig)
    });
    const result = await response.json();
    return result.id;
  }

  async executeCode(code: string, robotId: string): Promise<ExecutionResult> {
    const response = await fetch(`${this.baseUrl}/api/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, robotId })
    });
    return await response.json();
  }

  // Implement other required methods...
}
```

### 3. Register Your Adapter

```typescript
// src/App.tsx or src/main.tsx
import { serviceRegistry } from './services/ServiceRegistry';
import { MyBackendAdapter } from './adapters/MyBackendAdapter';

// During app initialization
const backendAdapter = new MyBackendAdapter('http://localhost:8000');
serviceRegistry.setBackendAdapter(backendAdapter);
```

### 4. Use in Components

```typescript
// In any React component
import { serviceRegistry } from '../services/ServiceRegistry';

const MyComponent = () => {
  const saveRobot = async (robotData) => {
    const robotId = await serviceRegistry.saveRobotDesign(robotData);
    console.log('Robot saved:', robotId);
  };

  const executeCode = async (code, robotId) => {
    const result = await serviceRegistry.executeRobotCode(code, robotId);
    console.log('Execution result:', result);
  };

  // Component JSX...
};
```

## Backend Implementation Examples

### FastAPI Example

```python
# main.py
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import Dict, Any
import uuid
import asyncio

app = FastAPI()

# In-memory storage (use your database)
robots = {}
code_executions = {}

class RobotDesign(BaseModel):
    name: str
    parts: list
    connections: list
    configuration: Dict[str, Any]

class CodeExecution(BaseModel):
    code: str
    robot_id: str

@app.post("/api/robots")
async def save_robot(robot: RobotDesign):
    robot_id = str(uuid.uuid4())
    robots[robot_id] = robot.dict()
    return {"id": robot_id}

@app.get("/api/robots/{robot_id}")
async def get_robot(robot_id: str):
    if robot_id not in robots:
        raise HTTPException(status_code=404, detail="Robot not found")
    return robots[robot_id]

@app.post("/api/execute")
async def execute_code(execution: CodeExecution):
    # Your code execution logic here
    # This could integrate with your simulation engine
    try:
        # Simulate code execution
        result = await execute_robot_code(execution.code, execution.robot_id)
        return {
            "success": True,
            "output": result.output,
            "runtime": result.runtime,
            "memory_usage": result.memory_usage
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e),
            "runtime": 0,
            "memory_usage": 0
        }

@app.websocket("/api/telemetry/{session_id}")
async def telemetry_endpoint(websocket: WebSocket, session_id: str):
    await websocket.accept()
    try:
        while True:
            # Stream telemetry data
            data = await get_telemetry_data(session_id)
            await websocket.send_json(data)
            await asyncio.sleep(0.1)  # 10Hz
    except WebSocketDisconnect:
        pass
```

### Django REST Framework Example

```python
# views.py
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.http import JsonResponse
import uuid

class RobotViewSet(viewsets.ModelViewSet):
    queryset = Robot.objects.all()
    serializer_class = RobotSerializer

    def create(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        robot = serializer.save()
        return Response({'id': str(robot.id)}, status=status.HTTP_201_CREATED)

class CodeExecutionView(APIView):
    def post(self, request):
        code = request.data.get('code')
        robot_id = request.data.get('robotId')

        try:
            # Your execution logic
            result = execute_code_in_sandbox(code, robot_id)
            return Response(result)
        except Exception as e:
            return Response({
                'success': False,
                'error': str(e)
            }, status=status.HTTP_400_BAD_REQUEST)

# urls.py
urlpatterns = [
    path('api/robots/', RobotViewSet.as_view({'post': 'create', 'get': 'list'})),
    path('api/robots/<uuid:pk>/', RobotViewSet.as_view({'get': 'retrieve'})),
    path('api/execute/', CodeExecutionView.as_view()),
]
```

### Node.js/Express Example

```javascript
// server.js
const express = require('express');
const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(express.json());

const robots = new Map();
const executions = new Map();

app.post('/api/robots', (req, res) => {
  const robotId = uuidv4();
  robots.set(robotId, req.body);
  res.json({ id: robotId });
});

app.get('/api/robots/:id', (req, res) => {
  const robot = robots.get(req.params.id);
  if (!robot) {
    return res.status(404).json({ error: 'Robot not found' });
  }
  res.json(robot);
});

app.post('/api/execute', async (req, res) => {
  const { code, robotId } = req.body;

  try {
    const result = await executeCodeInSandbox(code, robotId);
    res.json(result);
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
});

// WebSocket for telemetry
const wss = new WebSocket.Server({ port: 8080 });

wss.on('connection', (ws, req) => {
  const sessionId = req.url.split('/').pop();

  const interval = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      const telemetryData = generateTelemetryData(sessionId);
      ws.send(JSON.stringify(telemetryData));
    }
  }, 100);

  ws.on('close', () => {
    clearInterval(interval);
  });
});
```

## Advanced Integration Patterns

### 1. Custom Service Implementations

Create custom implementations for specific needs:

```typescript
// src/services/implementations/MyRobotBuilderService.ts
import { IRobotBuilderService, PartDefinition } from '../interfaces/IRobotBuilderService';

export class MyRobotBuilderService implements IRobotBuilderService {
  constructor(private backendAdapter: IBackendAdapter) {}

  async getPartLibrary(): Promise<PartDefinition[]> {
    // Custom logic for fetching parts from your backend
    return await this.backendAdapter.getPartLibrary();
  }

  async validateRobotDesign(robotDesign: RobotDesign): Promise<ValidationResult> {
    // Custom validation logic
    return await this.backendAdapter.validateRobotDesign(robotDesign);
  }

  // Implement other methods...
}

// Register the service
serviceRegistry.registerRobotBuilderService(new MyRobotBuilderService(backendAdapter));
```

### 2. Telemetry Processing Pipeline

```typescript
// src/services/TelemetryProcessor.ts
export class CustomTelemetryProcessor implements TelemetryProcessor {
  id = 'custom-processor';
  name = 'Custom Data Processor';

  async process(data: TelemetryData): Promise<ProcessedData> {
    // Custom processing logic
    const processed = {
      ...data,
      processed_at: Date.now(),
      custom_metrics: this.calculateCustomMetrics(data)
    };

    // Send to your analytics backend
    await this.sendToAnalytics(processed);

    return {
      originalData: data,
      processedData: [processed],
      processingTime: 5,
      metadata: { processor: this.id }
    };
  }

  private calculateCustomMetrics(data: TelemetryData) {
    // Your custom metrics calculation
    return {};
  }

  private async sendToAnalytics(data: any) {
    // Send to your analytics service
  }
}
```

### 3. Authentication Integration

```typescript
// src/adapters/AuthenticatedBackendAdapter.ts
export class AuthenticatedBackendAdapter implements IBackendAdapter {
  private token: string | null = null;

  constructor(private baseAdapter: IBackendAdapter, private authService: AuthService) {}

  async authenticate(credentials: AuthCredentials): Promise<AuthResult> {
    const result = await this.authService.login(credentials);
    if (result.success) {
      this.token = result.token;
    }
    return result;
  }

  async saveRobot(robotConfig: RobotDesign): Promise<string> {
    await this.ensureAuthenticated();
    return await this.baseAdapter.saveRobot(robotConfig);
  }

  private async ensureAuthenticated() {
    if (!this.token) {
      throw new Error('User not authenticated');
    }
    // Add token to all requests
  }

  // Implement other methods with authentication...
}
```

## Environment Variables Configuration

```typescript
// src/config/environment.ts
export const config = {
  backend: {
    baseUrl: process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000',
    apiKey: process.env.REACT_APP_API_KEY,
    timeout: parseInt(process.env.REACT_APP_TIMEOUT || '30000'),
  },
  features: {
    aiAssistant: process.env.REACT_APP_ENABLE_AI === 'true',
    telemetry: process.env.REACT_APP_ENABLE_TELEMETRY !== 'false',
    collaboration: process.env.REACT_APP_ENABLE_COLLABORATION === 'true',
  },
  simulation: {
    maxRobots: parseInt(process.env.REACT_APP_MAX_ROBOTS || '10'),
    physicsSteps: parseInt(process.env.REACT_APP_PHYSICS_STEPS || '60'),
  }
};
```

## Testing Your Integration

```typescript
// src/__tests__/integration.test.ts
import { serviceRegistry } from '../services/ServiceRegistry';
import { MockBackendAdapter } from '../services/adapters/BackendAdapter';

describe('Backend Integration', () => {
  beforeEach(() => {
    // Reset to mock adapter for testing
    serviceRegistry.setBackendAdapter(new MockBackendAdapter());
  });

  test('should save and load robot design', async () => {
    const robotDesign = {
      id: '',
      name: 'Test Robot',
      parts: [],
      connections: [],
      configuration: {},
      metadata: {
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: 'test',
        version: '1.0'
      }
    };

    const savedId = await serviceRegistry.saveRobotDesign(robotDesign);
    expect(savedId).toBeTruthy();

    const loadedRobot = await serviceRegistry.loadRobotDesign(savedId);
    expect(loadedRobot.name).toBe('Test Robot');
  });

  test('should execute code', async () => {
    const code = 'robot.move_forward(1.0, 2.0)';
    const result = await serviceRegistry.executeRobotCode(code, 'test-robot');

    expect(result.success).toBe(true);
    expect(result.output).toBeDefined();
  });
});
```

## Deployment Considerations

### 1. CORS Configuration

```python
# FastAPI
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "https://yourdomain.com"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

### 2. Rate Limiting

```javascript
// Express.js
const rateLimit = require('express-rate-limit');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});

app.use('/api/', limiter);
```

### 3. WebSocket Scaling

For production, consider using Redis for WebSocket scaling:

```javascript
// Using socket.io with Redis adapter
const io = require('socket.io')(server);
const redis = require('socket.io-redis');
io.adapter(redis({ host: 'localhost', port: 6379 }));
```

## Error Handling Best Practices

```typescript
// src/services/ErrorHandler.ts
export class RoboticsSimulatorError extends Error {
  constructor(
    message: string,
    public code: string,
    public category: 'network' | 'validation' | 'execution' | 'system',
    public retryable: boolean = false
  ) {
    super(message);
    this.name = 'RoboticsSimulatorError';
  }
}

export const handleServiceError = (error: any): RoboticsSimulatorError => {
  if (error instanceof RoboticsSimulatorError) {
    return error;
  }

  // Network errors
  if (error.code === 'NETWORK_ERROR') {
    return new RoboticsSimulatorError(
      'Unable to connect to the server. Please check your internet connection.',
      'NETWORK_ERROR',
      'network',
      true
    );
  }

  // Validation errors
  if (error.status === 400) {
    return new RoboticsSimulatorError(
      error.message || 'Invalid request data',
      'VALIDATION_ERROR',
      'validation',
      false
    );
  }

  // Default error
  return new RoboticsSimulatorError(
    'An unexpected error occurred',
    'UNKNOWN_ERROR',
    'system',
    true
  );
};
```

## Performance Optimization

### 1. Request Batching

```typescript
// src/services/BatchingService.ts
export class BatchingService {
  private batch: any[] = [];
  private timeout: NodeJS.Timeout | null = null;

  addToBatch(operation: any) {
    this.batch.push(operation);

    if (!this.timeout) {
      this.timeout = setTimeout(() => {
        this.processBatch();
      }, 100); // 100ms batching window
    }
  }

  private async processBatch() {
    const operations = [...this.batch];
    this.batch = [];
    this.timeout = null;

    // Send batch to backend
    await this.sendBatchToBackend(operations);
  }
}
```

### 2. Caching Strategy

```typescript
// src/services/CacheService.ts
export class CacheService {
  private cache = new Map<string, { data: any; timestamp: number; ttl: number }>();

  get<T>(key: string): T | null {
    const item = this.cache.get(key);
    if (!item) return null;

    if (Date.now() - item.timestamp > item.ttl) {
      this.cache.delete(key);
      return null;
    }

    return item.data;
  }

  set(key: string, data: any, ttlMs: number = 5 * 60 * 1000) {
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl: ttlMs
    });
  }
}
```

This integration guide provides a complete framework for connecting the Virtual Robotics Simulator to any backend technology while maintaining clean separation of concerns and maximum flexibility.