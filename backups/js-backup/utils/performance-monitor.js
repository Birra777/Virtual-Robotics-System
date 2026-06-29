/**
 * PERFORMANCE MONITORING AND OPTIMIZATION
 * Comprehensive performance tracking and memory leak prevention
 */

export class PerformanceMonitor {
    constructor(options = {}) {
        this.config = {
            sampleRate: options.sampleRate || 60, // Samples per second
            maxSamples: options.maxSamples || 300, // 5 minutes at 60 FPS
            warningThresholds: {
                fps: options.fpsWarning || 30,
                frameTime: options.frameTimeWarning || 33.33, // 30 FPS in ms
                memoryGrowth: options.memoryGrowthWarning || 50 * 1024 * 1024, // 50MB
                heapUsage: options.heapUsageWarning || 0.8 // 80% of heap limit
            },
            enableAutoOptimization: options.enableAutoOptimization !== false,
            reportingInterval: options.reportingInterval || 30000, // 30 seconds
            ...options
        };

        this.metrics = {
            fps: [],
            frameTimes: [],
            memoryUsage: [],
            renderCalls: [],
            physicsTimes: [],
            networkLatency: [],
            errors: [],
            warnings: []
        };

        this.state = {
            isMonitoring: false,
            startTime: 0,
            frameCount: 0,
            lastFrameTime: 0,
            lastMemoryCheck: 0,
            optimizationLevel: 0 // 0 = no optimization, 5 = maximum optimization
        };

        this.optimizations = new Map();
        this.listeners = new Map();
        this.memoryLeakDetector = new MemoryLeakDetector();

        this.setupMonitoring();
        console.log('📊 Performance Monitor initialized');
    }

    setupMonitoring() {
        // Frame rate monitoring
        this.setupFrameRateMonitoring();

        // Memory monitoring
        this.setupMemoryMonitoring();

        // Network monitoring
        this.setupNetworkMonitoring();

        // Automatic reporting
        this.setupPeriodicReporting();
    }

    setupFrameRateMonitoring() {
        let lastTime = performance.now();
        let frameCount = 0;

        const monitorFrame = (currentTime) => {
            if (!this.state.isMonitoring) return;

            frameCount++;
            this.state.frameCount = frameCount;

            const deltaTime = currentTime - lastTime;
            this.addMetric('frameTimes', deltaTime);

            // Calculate FPS every second
            if (currentTime - this.state.lastFrameTime >= 1000) {
                const fps = frameCount / ((currentTime - this.state.lastFrameTime) / 1000);
                this.addMetric('fps', fps);

                // Check for performance warnings
                if (fps < this.config.warningThresholds.fps) {
                    this.handlePerformanceWarning('fps', fps);
                }

                frameCount = 0;
                this.state.lastFrameTime = currentTime;
            }

            lastTime = currentTime;
            requestAnimationFrame(monitorFrame);
        };

        requestAnimationFrame(monitorFrame);
    }

    setupMemoryMonitoring() {
        setInterval(() => {
            if (!this.state.isMonitoring) return;

            const memoryInfo = this.getMemoryInfo();
            if (memoryInfo) {
                this.addMetric('memoryUsage', memoryInfo);
                this.checkMemoryWarnings(memoryInfo);
                this.memoryLeakDetector.checkForLeaks(memoryInfo);
            }
        }, 5000); // Check every 5 seconds
    }

    setupNetworkMonitoring() {
        // Monitor fetch requests
        const originalFetch = window.fetch;
        window.fetch = async (...args) => {
            const startTime = performance.now();
            try {
                const response = await originalFetch(...args);
                const endTime = performance.now();
                const latency = endTime - startTime;

                this.addMetric('networkLatency', {
                    url: args[0],
                    latency: latency,
                    status: response.status,
                    timestamp: Date.now()
                });

                return response;
            } catch (error) {
                const endTime = performance.now();
                const latency = endTime - startTime;

                this.addMetric('networkLatency', {
                    url: args[0],
                    latency: latency,
                    error: error.message,
                    timestamp: Date.now()
                });

                throw error;
            }
        };
    }

    setupPeriodicReporting() {
        setInterval(() => {
            if (this.state.isMonitoring) {
                this.generateReport();
            }
        }, this.config.reportingInterval);
    }

    start() {
        this.state.isMonitoring = true;
        this.state.startTime = performance.now();
        this.state.lastFrameTime = performance.now();

        console.log('▶️ Performance monitoring started');
        this.notifyListeners('started', {});
    }

    stop() {
        this.state.isMonitoring = false;

        console.log('⏹️ Performance monitoring stopped');
        this.notifyListeners('stopped', {});
    }

    addMetric(type, value) {
        if (!this.metrics[type]) {
            this.metrics[type] = [];
        }

        this.metrics[type].push({
            value: value,
            timestamp: performance.now()
        });

        // Limit array size
        if (this.metrics[type].length > this.config.maxSamples) {
            this.metrics[type].shift();
        }
    }

    getMemoryInfo() {
        if (performance.memory) {
            return {
                usedJSHeapSize: performance.memory.usedJSHeapSize,
                totalJSHeapSize: performance.memory.totalJSHeapSize,
                jsHeapSizeLimit: performance.memory.jsHeapSizeLimit,
                heapUsagePercent: performance.memory.usedJSHeapSize / performance.memory.jsHeapSizeLimit
            };
        }
        return null;
    }

    checkMemoryWarnings(memoryInfo) {
        // Check heap usage percentage
        if (memoryInfo.heapUsagePercent > this.config.warningThresholds.heapUsage) {
            this.handlePerformanceWarning('memory_heap', memoryInfo.heapUsagePercent);
        }

        // Check memory growth
        const previousMemory = this.metrics.memoryUsage[this.metrics.memoryUsage.length - 2];
        if (previousMemory) {
            const growth = memoryInfo.usedJSHeapSize - previousMemory.value.usedJSHeapSize;
            if (growth > this.config.warningThresholds.memoryGrowth) {
                this.handlePerformanceWarning('memory_growth', growth);
            }
        }
    }

    handlePerformanceWarning(type, value) {
        const warning = {
            type: type,
            value: value,
            timestamp: Date.now(),
            optimizationLevel: this.state.optimizationLevel
        };

        this.addMetric('warnings', warning);

        console.warn(`⚠️ Performance warning: ${type} = ${value}`);

        // Auto-optimization
        if (this.config.enableAutoOptimization) {
            this.applyOptimization(type, value);
        }

        this.notifyListeners('warning', warning);
    }

    applyOptimization(type, value) {
        switch (type) {
            case 'fps':
                this.optimizeFPS(value);
                break;
            case 'memory_heap':
                this.optimizeMemory();
                break;
            case 'memory_growth':
                this.forceGarbageCollection();
                break;
            default:
                console.log(`🔧 No optimization available for ${type}`);
        }
    }

    optimizeFPS(currentFPS) {
        console.log(`🔧 Applying FPS optimization (current: ${currentFPS.toFixed(1)})`);

        // Progressive optimization levels
        if (this.state.optimizationLevel < 5) {
            this.state.optimizationLevel++;

            switch (this.state.optimizationLevel) {
                case 1:
                    this.reduceRenderQuality();
                    break;
                case 2:
                    this.reduceShadowQuality();
                    break;
                case 3:
                    this.optimizePhysics();
                    break;
                case 4:
                    this.disableNonEssentialEffects();
                    break;
                case 5:
                    this.enableEmergencyMode();
                    break;
            }
        }
    }

    reduceRenderQuality() {
        console.log('🎨 Reducing render quality');

        // Reduce renderer pixel ratio
        if (window.app?.simulationManager?.renderer) {
            const renderer = window.app.simulationManager.renderer;
            const currentPixelRatio = renderer.getPixelRatio();
            if (currentPixelRatio > 1) {
                renderer.setPixelRatio(Math.max(1, currentPixelRatio * 0.75));
            }
        }

        this.notifyListeners('optimization', {
            type: 'render_quality',
            level: this.state.optimizationLevel
        });
    }

    reduceShadowQuality() {
        console.log('☀️ Reducing shadow quality');

        if (window.app?.simulationManager?.scene) {
            const scene = window.app.simulationManager.scene;

            scene.traverse((object) => {
                if (object.isLight && object.shadow) {
                    // Reduce shadow map size
                    object.shadow.mapSize.width = Math.max(512, object.shadow.mapSize.width / 2);
                    object.shadow.mapSize.height = Math.max(512, object.shadow.mapSize.height / 2);
                }
            });
        }

        this.notifyListeners('optimization', {
            type: 'shadow_quality',
            level: this.state.optimizationLevel
        });
    }

    optimizePhysics() {
        console.log('⚛️ Optimizing physics');

        if (window.app?.simulationManager?.physics) {
            const physics = window.app.simulationManager.physics;

            // Reduce physics update frequency
            if (physics.setTimeStep) {
                physics.setTimeStep(1/30); // Reduce from 60 to 30 FPS
            }

            // Enable object sleeping
            if (physics.enableSleeping) {
                physics.enableSleeping(true);
            }
        }

        this.notifyListeners('optimization', {
            type: 'physics',
            level: this.state.optimizationLevel
        });
    }

    disableNonEssentialEffects() {
        console.log('✨ Disabling non-essential effects');

        if (window.app?.simulationManager?.scene) {
            const scene = window.app.simulationManager.scene;

            // Disable particle effects, animations, etc.
            scene.traverse((object) => {
                if (object.userData.isEffect || object.userData.isParticle) {
                    object.visible = false;
                }
            });
        }

        this.notifyListeners('optimization', {
            type: 'effects',
            level: this.state.optimizationLevel
        });
    }

    enableEmergencyMode() {
        console.log('🚨 Enabling emergency performance mode');

        // Drastic measures for very poor performance
        if (window.app?.simulationManager) {
            const manager = window.app.simulationManager;

            // Reduce to wireframe rendering
            if (manager.scene) {
                manager.scene.traverse((object) => {
                    if (object.material) {
                        object.material.wireframe = true;
                    }
                });
            }

            // Disable anti-aliasing
            if (manager.renderer) {
                manager.renderer.setPixelRatio(1);
            }
        }

        this.notifyListeners('optimization', {
            type: 'emergency',
            level: this.state.optimizationLevel
        });
    }

    optimizeMemory() {
        console.log('🧹 Optimizing memory usage');

        // Force garbage collection if available
        this.forceGarbageCollection();

        // Clean up unused resources
        this.cleanupUnusedResources();

        // Compress textures
        this.compressTextures();
    }

    forceGarbageCollection() {
        // Force garbage collection in browsers that support it
        if (window.gc) {
            window.gc();
            console.log('♻️ Forced garbage collection');
        }

        // Clear performance entries
        if (performance.clearResourceTimings) {
            performance.clearResourceTimings();
        }
    }

    cleanupUnusedResources() {
        if (window.app?.simulationManager?.scene) {
            const scene = window.app.simulationManager.scene;

            // Remove objects marked for deletion
            const objectsToRemove = [];
            scene.traverse((object) => {
                if (object.userData.markedForDeletion) {
                    objectsToRemove.push(object);
                }
            });

            objectsToRemove.forEach(obj => {
                if (obj.geometry) obj.geometry.dispose();
                if (obj.material) {
                    if (Array.isArray(obj.material)) {
                        obj.material.forEach(mat => mat.dispose());
                    } else {
                        obj.material.dispose();
                    }
                }
                scene.remove(obj);
            });

            console.log(`🗑️ Cleaned up ${objectsToRemove.length} unused objects`);
        }
    }

    compressTextures() {
        if (window.app?.simulationManager?.scene) {
            const scene = window.app.simulationManager.scene;

            scene.traverse((object) => {
                if (object.material && object.material.map) {
                    const texture = object.material.map;
                    if (texture.image && texture.image.width > 512) {
                        // Reduce texture size
                        const canvas = document.createElement('canvas');
                        const ctx = canvas.getContext('2d');
                        canvas.width = Math.max(256, texture.image.width / 2);
                        canvas.height = Math.max(256, texture.image.height / 2);
                        ctx.drawImage(texture.image, 0, 0, canvas.width, canvas.height);

                        texture.image = canvas;
                        texture.needsUpdate = true;
                    }
                }
            });

            console.log('🖼️ Compressed textures for memory optimization');
        }
    }

    // Analytics and Reporting
    getAverageFPS() {
        if (this.metrics.fps.length === 0) return 0;
        const sum = this.metrics.fps.reduce((acc, metric) => acc + metric.value, 0);
        return sum / this.metrics.fps.length;
    }

    getAverageFrameTime() {
        if (this.metrics.frameTimes.length === 0) return 0;
        const sum = this.metrics.frameTimes.reduce((acc, metric) => acc + metric.value, 0);
        return sum / this.metrics.frameTimes.length;
    }

    getCurrentMemoryUsage() {
        const latest = this.metrics.memoryUsage[this.metrics.memoryUsage.length - 1];
        return latest ? latest.value : null;
    }

    getPerformanceGrade() {
        const avgFPS = this.getAverageFPS();
        const avgFrameTime = this.getAverageFrameTime();
        const memoryInfo = this.getCurrentMemoryUsage();

        let score = 100;

        // FPS scoring
        if (avgFPS < 30) score -= 30;
        else if (avgFPS < 45) score -= 15;
        else if (avgFPS < 55) score -= 5;

        // Frame time scoring
        if (avgFrameTime > 33.33) score -= 20;
        else if (avgFrameTime > 22.22) score -= 10;
        else if (avgFrameTime > 18.18) score -= 5;

        // Memory scoring
        if (memoryInfo && memoryInfo.heapUsagePercent > 0.8) score -= 20;
        else if (memoryInfo && memoryInfo.heapUsagePercent > 0.6) score -= 10;

        // Optimization penalty
        score -= this.state.optimizationLevel * 10;

        const grades = ['F', 'D', 'C', 'B', 'A'];
        const gradeIndex = Math.max(0, Math.min(4, Math.floor(score / 20)));
        return grades[gradeIndex];
    }

    generateReport() {
        const report = {
            timestamp: Date.now(),
            duration: performance.now() - this.state.startTime,
            frameCount: this.state.frameCount,
            performance: {
                averageFPS: this.getAverageFPS(),
                averageFrameTime: this.getAverageFrameTime(),
                grade: this.getPerformanceGrade()
            },
            memory: this.getCurrentMemoryUsage(),
            optimization: {
                level: this.state.optimizationLevel,
                applied: Array.from(this.optimizations.keys())
            },
            warnings: this.metrics.warnings.slice(-10), // Last 10 warnings
            network: {
                averageLatency: this.getAverageNetworkLatency(),
                requestCount: this.metrics.networkLatency.length
            }
        };

        console.log('📊 Performance Report:', report);
        this.notifyListeners('report', report);

        return report;
    }

    getAverageNetworkLatency() {
        if (this.metrics.networkLatency.length === 0) return 0;
        const validLatencies = this.metrics.networkLatency
            .filter(metric => !metric.value.error)
            .map(metric => metric.value.latency);

        if (validLatencies.length === 0) return 0;
        return validLatencies.reduce((sum, latency) => sum + latency, 0) / validLatencies.length;
    }

    // Event System
    addEventListener(event, listener) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, []);
        }
        this.listeners.get(event).push(listener);
    }

    removeEventListener(event, listener) {
        const listeners = this.listeners.get(event);
        if (listeners) {
            const index = listeners.indexOf(listener);
            if (index !== -1) {
                listeners.splice(index, 1);
            }
        }
    }

    notifyListeners(event, data) {
        const listeners = this.listeners.get(event) || [];
        listeners.forEach(listener => {
            try {
                listener(data);
            } catch (error) {
                console.error('Error in performance monitor listener:', error);
            }
        });
    }

    // Public API
    reset() {
        Object.keys(this.metrics).forEach(key => {
            this.metrics[key] = [];
        });

        this.state.optimizationLevel = 0;
        this.state.frameCount = 0;

        console.log('🔄 Performance monitor reset');
    }

    dispose() {
        this.stop();
        this.listeners.clear();
        this.optimizations.clear();
        this.memoryLeakDetector.dispose();

        console.log('🗑️ Performance monitor disposed');
    }
}

/**
 * MEMORY LEAK DETECTOR
 * Detects and reports potential memory leaks
 */
class MemoryLeakDetector {
    constructor() {
        this.memoryHistory = [];
        this.leakThreshold = 10 * 1024 * 1024; // 10MB
        this.checkInterval = 30; // Check every 30 samples
        this.sampleCount = 0;
    }

    checkForLeaks(memoryInfo) {
        this.memoryHistory.push({
            used: memoryInfo.usedJSHeapSize,
            timestamp: Date.now()
        });

        // Keep only last 100 samples
        if (this.memoryHistory.length > 100) {
            this.memoryHistory.shift();
        }

        this.sampleCount++;

        // Check for leaks every N samples
        if (this.sampleCount % this.checkInterval === 0) {
            this.analyzeMemoryTrend();
        }
    }

    analyzeMemoryTrend() {
        if (this.memoryHistory.length < 50) return;

        // Calculate trend over last 50 samples
        const recent = this.memoryHistory.slice(-50);
        const oldest = recent[0];
        const newest = recent[recent.length - 1];

        const growth = newest.used - oldest.used;
        const timeSpan = newest.timestamp - oldest.timestamp;
        const growthRate = growth / timeSpan; // bytes per millisecond

        if (growth > this.leakThreshold && growthRate > 0) {
            this.reportPotentialLeak(growth, growthRate);
        }
    }

    reportPotentialLeak(growth, growthRate) {
        const leak = {
            type: 'memory_leak',
            growth: growth,
            growthRate: growthRate,
            timestamp: Date.now(),
            memoryHistory: this.memoryHistory.slice(-10) // Last 10 samples
        };

        console.warn('🚨 Potential memory leak detected:', leak);

        // Emit event for performance monitor
        if (window.performanceMonitor) {
            window.performanceMonitor.handlePerformanceWarning('memory_leak', leak);
        }
    }

    dispose() {
        this.memoryHistory = [];
        this.sampleCount = 0;
    }
}

// Create global performance monitor instance
export const globalPerformanceMonitor = new PerformanceMonitor({
    enableAutoOptimization: true,
    reportingInterval: 30000
});

// Auto-start monitoring in development
if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production') {
    globalPerformanceMonitor.start();
}

// Make available globally for debugging
window.performanceMonitor = globalPerformanceMonitor;

export default PerformanceMonitor;