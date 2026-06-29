/**
 * IMPROVED APPLICATION ARCHITECTURE
 * Clean module loading, error handling, and dependency management
 */

import '../css/styles.css';

// Configuration
const APP_CONFIG = {
    dependencies: {
        three: 'https://unpkg.com/three@0.148.0/build/three.min.js',
        orbitControls: 'https://unpkg.com/three@0.148.0/examples/js/controls/OrbitControls.js',
        blockly: 'https://unpkg.com/blockly@9.3.3/blockly_compressed.js',
        blocklyBlocks: 'https://unpkg.com/blockly@9.3.3/blocks_compressed.js',
        blocklyPython: 'https://unpkg.com/blockly@9.3.3/python_compressed.js',
        blocklyLang: 'https://unpkg.com/blockly@9.3.3/msg/en.js',
        socketIO: 'https://cdn.socket.io/4.7.2/socket.io.min.js'
    },
    retryAttempts: 3,
    retryDelay: 1000,
    timeout: 30000
};

class ImprovedApp {
    constructor() {
        this.state = 'initializing';
        this.managers = new Map();
        this.eventListeners = new Map();
        this.dependencies = new Map();
        this.errorHandler = new ErrorHandler();

        console.log('🚀 Initializing Improved Robotics Simulation Platform');
        this.initialize();
    }

    async initialize() {
        try {
            // Show loading screen
            this.showLoadingScreen();

            // Load dependencies in parallel where possible
            await this.loadDependencies();

            // Initialize core managers
            await this.initializeManagers();

            // Setup UI event listeners
            this.setupEventListeners();

            // Setup global error handling
            this.setupGlobalErrorHandling();

            // Hide loading screen and show success
            this.hideLoadingScreen();
            this.showSuccessMessage();

            this.state = 'ready';
            console.log('✅ Application initialized successfully');

        } catch (error) {
            this.errorHandler.handleCriticalError('Application initialization failed', error);
            this.showErrorScreen(error);
        }
    }

    showLoadingScreen() {
        const existingLoader = document.querySelector('.loading-overlay');
        if (existingLoader) {
            existingLoader.remove();
        }

        const loadingHTML = `
            <div class="loading-overlay" id="app-loader">
                <div class="loading-content">
                    <div class="spinner"></div>
                    <h3>Loading Robotics Simulation Platform</h3>
                    <div class="loading-progress">
                        <div class="progress-bar">
                            <div class="progress-fill" id="progress-fill"></div>
                        </div>
                        <div class="loading-status" id="loading-status">Initializing...</div>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', loadingHTML);
    }

    updateLoadingProgress(percentage, status) {
        const progressFill = document.getElementById('progress-fill');
        const loadingStatus = document.getElementById('loading-status');

        if (progressFill) {
            progressFill.style.width = `${percentage}%`;
        }

        if (loadingStatus) {
            loadingStatus.textContent = status;
        }
    }

    hideLoadingScreen() {
        const loader = document.getElementById('app-loader');
        if (loader) {
            loader.style.opacity = '0';
            setTimeout(() => loader.remove(), 300);
        }
    }

    showErrorScreen(error) {
        const loader = document.getElementById('app-loader');
        if (loader) {
            loader.innerHTML = `
                <div class="loading-content error-content">
                    <div class="error-icon">⚠️</div>
                    <h3>Failed to Load Application</h3>
                    <p class="error-message">${error.message}</p>
                    <button onclick="location.reload()" class="retry-button">
                        Retry
                    </button>
                </div>
            `;
        }
    }

    async loadDependencies() {
        const dependencies = Object.entries(APP_CONFIG.dependencies);
        const loadPromises = [];
        let loadedCount = 0;

        for (const [name, url] of dependencies) {
            const promise = this.loadScript(url, name)
                .then(() => {
                    loadedCount++;
                    const percentage = (loadedCount / dependencies.length) * 50; // 50% for dependencies
                    this.updateLoadingProgress(percentage, `Loaded ${name}`);
                    this.dependencies.set(name, true);
                })
                .catch(error => {
                    throw new Error(`Failed to load ${name}: ${error.message}`);
                });

            loadPromises.push(promise);
        }

        await Promise.all(loadPromises);
        console.log('✅ All dependencies loaded successfully');
    }

    async loadScript(url, name) {
        return new Promise((resolve, reject) => {
            // Check if already loaded
            if (document.querySelector(`script[src="${url}"]`)) {
                resolve();
                return;
            }

            const script = document.createElement('script');
            script.src = url;
            script.async = true;
            script.crossOrigin = 'anonymous';

            let attempts = 0;
            const maxAttempts = APP_CONFIG.retryAttempts;

            const attemptLoad = () => {
                attempts++;

                const timeout = setTimeout(() => {
                    reject(new Error(`Timeout loading ${name} (attempt ${attempts})`));
                }, APP_CONFIG.timeout);

                script.onload = () => {
                    clearTimeout(timeout);
                    console.log(`✅ Loaded: ${name}`);
                    resolve();
                };

                script.onerror = () => {
                    clearTimeout(timeout);

                    if (attempts < maxAttempts) {
                        console.warn(`⚠️ Retry loading ${name} (attempt ${attempts + 1})`);
                        setTimeout(attemptLoad, APP_CONFIG.retryDelay);
                    } else {
                        reject(new Error(`Failed to load ${name} after ${maxAttempts} attempts`));
                    }
                };

                document.head.appendChild(script);
            };

            attemptLoad();
        });
    }

    async initializeManagers() {
        this.updateLoadingProgress(60, 'Initializing simulation engine...');

        try {
            // Import and initialize simulation with improved physics
            const { initializeSimulation } = await import('./simulation/simulation-init.js');
            const simulationResult = initializeSimulation({ useImprovedPhysics: true });

            this.managers.set('simulation', simulationResult.robotics);
            this.managers.set('simulationManager', simulationResult.manager);

            // Store global references for backward compatibility
            window._simulationManager = simulationResult.manager;
            window.app = this;

            this.updateLoadingProgress(70, 'Initializing visual programming...');

            // Initialize Blockly
            const { BlocklyInterface } = await import('./blockly/blockly-interface.js');
            const blockly = new BlocklyInterface('blockly-div');
            this.managers.set('blockly', blockly);

            this.updateLoadingProgress(80, 'Initializing Python interpreter...');

            // Initialize Python interpreter
            const { PythonInterpreter } = await import('./python/python-interpreter.js');
            const python = new PythonInterpreter(this.managers.get('simulation'));
            this.managers.set('python', python);

            this.updateLoadingProgress(90, 'Initializing project manager...');

            // Initialize project manager
            const { ProjectManager } = await import('./project/project-manager.js');
            const project = new ProjectManager(
                this.managers.get('simulationManager'),
                this.managers.get('blockly')
            );
            this.managers.set('project', project);

            this.updateLoadingProgress(100, 'Ready!');

            console.log('✅ All managers initialized successfully');

        } catch (error) {
            throw new Error(`Manager initialization failed: ${error.message}`);
        }
    }

    setupEventListeners() {
        // Button event listeners
        const eventMap = new Map([
            ['run-simulation', () => this.runSimulation()],
            ['stop-simulation', () => this.stopSimulation()],
            ['new-project', () => this.newProject()],
            ['save-project', () => this.saveProject()],
            ['load-project', () => this.loadProject()],
            ['deploy-to-hardware', () => this.deployToHardware()],
            ['zoom-in', () => this.zoomIn()],
            ['zoom-out', () => this.zoomOut()],
            ['reset-view', () => this.resetView()],
            ['clear-console', () => this.clearConsole()]
        ]);

        for (const [id, handler] of eventMap) {
            const element = document.getElementById(id);
            if (element) {
                const wrappedHandler = this.errorHandler.wrapHandler(handler.bind(this));
                element.addEventListener('click', wrappedHandler);
                this.eventListeners.set(id, wrappedHandler);
            }
        }

        // Tab switching
        const tabButtons = document.querySelectorAll('.tab-btn');
        tabButtons.forEach(button => {
            const handler = this.errorHandler.wrapHandler(() => {
                const tabId = button.getAttribute('data-tab');
                this.switchTab(tabId);
            });
            button.addEventListener('click', handler);
        });

        // Window events
        window.addEventListener('beforeunload', () => {
            this.cleanup();
        });

        window.addEventListener('resize', this.errorHandler.wrapHandler(() => {
            const simulation = this.managers.get('simulation');
            if (simulation && simulation.handleResize) {
                simulation.handleResize();
            }
        }));

        console.log('✅ Event listeners setup complete');
    }

    setupGlobalErrorHandling() {
        // Global error handler
        window.addEventListener('error', (event) => {
            this.errorHandler.handleGlobalError(event.error, {
                filename: event.filename,
                lineno: event.lineno,
                colno: event.colno
            });
        });

        // Unhandled promise rejection handler
        window.addEventListener('unhandledrejection', (event) => {
            this.errorHandler.handleUnhandledRejection(event.reason);
            event.preventDefault();
        });

        console.log('✅ Global error handling setup complete');
    }

    // Action methods
    async runSimulation() {
        try {
            const code = document.getElementById('python-code')?.value;
            const python = this.managers.get('python');

            if (!code) {
                this.showMessage('Please enter Python code to run', 'warning');
                return;
            }

            if (!python) {
                throw new Error('Python interpreter not available');
            }

            await python.runCode(code);
            this.showMessage('Simulation started successfully', 'success');

        } catch (error) {
            this.errorHandler.handleError('Failed to run simulation', error);
        }
    }

    stopSimulation() {
        try {
            const python = this.managers.get('python');
            if (python) {
                python.stopExecution();
                this.showMessage('Simulation stopped', 'info');
            }
        } catch (error) {
            this.errorHandler.handleError('Failed to stop simulation', error);
        }
    }

    async newProject() {
        try {
            const project = this.managers.get('project');
            if (project) {
                await project.newProject();
                this.showMessage('New project created', 'success');
            }
        } catch (error) {
            this.errorHandler.handleError('Failed to create new project', error);
        }
    }

    async saveProject() {
        try {
            const project = this.managers.get('project');
            if (project) {
                await project.saveProject();
                this.showMessage('Project saved successfully', 'success');
            }
        } catch (error) {
            this.errorHandler.handleError('Failed to save project', error);
        }
    }

    async loadProject() {
        try {
            const project = this.managers.get('project');
            if (project) {
                await project.loadProject();
                this.showMessage('Project loaded successfully', 'success');
            }
        } catch (error) {
            this.errorHandler.handleError('Failed to load project', error);
        }
    }

    deployToHardware() {
        try {
            // TODO: Implement hardware deployment
            this.showMessage('Hardware deployment feature coming soon', 'info');
        } catch (error) {
            this.errorHandler.handleError('Failed to deploy to hardware', error);
        }
    }

    zoomIn() {
        try {
            const simulation = this.managers.get('simulation');
            if (simulation && simulation.zoomIn) {
                simulation.zoomIn();
            }
        } catch (error) {
            this.errorHandler.handleError('Failed to zoom in', error);
        }
    }

    zoomOut() {
        try {
            const simulation = this.managers.get('simulation');
            if (simulation && simulation.zoomOut) {
                simulation.zoomOut();
            }
        } catch (error) {
            this.errorHandler.handleError('Failed to zoom out', error);
        }
    }

    resetView() {
        try {
            const simulation = this.managers.get('simulation');
            if (simulation && simulation.resetView) {
                simulation.resetView();
            }
        } catch (error) {
            this.errorHandler.handleError('Failed to reset view', error);
        }
    }

    clearConsole() {
        try {
            const python = this.managers.get('python');
            if (python && python.clearConsole) {
                python.clearConsole();
            } else {
                const consoleOutput = document.getElementById('console-output');
                if (consoleOutput) {
                    consoleOutput.innerHTML = '';
                }
            }
        } catch (error) {
            this.errorHandler.handleError('Failed to clear console', error);
        }
    }

    switchTab(tabId) {
        try {
            // Update tab buttons
            document.querySelectorAll('.tab-btn').forEach(button => {
                button.classList.toggle('active', button.getAttribute('data-tab') === tabId);
            });

            // Update tab content
            document.querySelectorAll('.editor').forEach(editor => {
                editor.classList.toggle('active', editor.getAttribute('data-tab') === tabId);
            });

            // Trigger resize for active tab content
            if (tabId === 'blockly') {
                setTimeout(() => {
                    const blockly = this.managers.get('blockly');
                    if (blockly && blockly.resize) {
                        blockly.resize();
                    }
                }, 100);
            }

        } catch (error) {
            this.errorHandler.handleError('Failed to switch tab', error);
        }
    }

    showMessage(message, type = 'info') {
        const consoleOutput = document.getElementById('console-output');
        if (consoleOutput) {
            const timestamp = new Date().toLocaleTimeString();
            const messageElement = document.createElement('div');
            messageElement.className = `log-entry log-${type}`;
            messageElement.innerHTML = `
                <span class="log-time">[${timestamp}]</span> ${message}
            `;
            consoleOutput.appendChild(messageElement);
            consoleOutput.scrollTop = consoleOutput.scrollHeight;
        }
    }

    showSuccessMessage() {
        setTimeout(() => {
            this.showMessage('Robotics Simulation Platform initialized successfully', 'success');
        }, 500);
    }

    cleanup() {
        try {
            // Remove event listeners
            for (const [id, handler] of this.eventListeners) {
                const element = document.getElementById(id);
                if (element) {
                    element.removeEventListener('click', handler);
                }
            }

            // Cleanup managers
            for (const [name, manager] of this.managers) {
                if (manager && typeof manager.dispose === 'function') {
                    manager.dispose();
                }
            }

            this.state = 'disposed';
            console.log('✅ Application cleanup complete');

        } catch (error) {
            console.error('❌ Cleanup error:', error);
        }
    }

    // Public API
    getManager(name) {
        return this.managers.get(name);
    }

    getState() {
        return this.state;
    }

    isDependencyLoaded(name) {
        return this.dependencies.get(name) === true;
    }

    areAllDependenciesLoaded() {
        return Array.from(this.dependencies.values()).every(loaded => loaded);
    }
}

/**
 * ERROR HANDLER CLASS
 * Centralized error handling with logging and user feedback
 */
class ErrorHandler {
    constructor() {
        this.errorCount = 0;
        this.maxErrors = 10;
        this.errors = [];
    }

    wrapHandler(handler) {
        return (...args) => {
            try {
                return handler(...args);
            } catch (error) {
                this.handleError('Event handler error', error);
            }
        };
    }

    handleError(context, error) {
        this.errorCount++;

        const errorInfo = {
            context,
            error: error.message,
            stack: error.stack,
            timestamp: new Date().toISOString(),
            userAgent: navigator.userAgent
        };

        this.errors.push(errorInfo);

        // Keep only recent errors
        if (this.errors.length > this.maxErrors) {
            this.errors.shift();
        }

        console.error(`❌ ${context}:`, error);

        // Show user-friendly error message
        this.showUserError(context, error);

        // Send to error tracking service in production
        this.reportError(errorInfo);
    }

    handleCriticalError(context, error) {
        console.error(`💀 CRITICAL ERROR - ${context}:`, error);

        // Log critical error
        this.handleError(context, error);

        // Additional critical error handling
        this.showCriticalErrorDialog(context, error);
    }

    handleGlobalError(error, details = {}) {
        this.handleError(`Global error in ${details.filename}:${details.lineno}`, error);
    }

    handleUnhandledRejection(reason) {
        this.handleError('Unhandled promise rejection', new Error(reason));
    }

    showUserError(context, error) {
        const consoleOutput = document.getElementById('console-output');
        if (consoleOutput) {
            const timestamp = new Date().toLocaleTimeString();
            const messageElement = document.createElement('div');
            messageElement.className = 'log-entry log-error';
            messageElement.innerHTML = `
                <span class="log-time">[${timestamp}]</span>
                <strong>Error:</strong> ${context} - ${error.message}
            `;
            consoleOutput.appendChild(messageElement);
            consoleOutput.scrollTop = consoleOutput.scrollHeight;
        }
    }

    showCriticalErrorDialog(context, error) {
        const dialog = document.createElement('div');
        dialog.className = 'error-dialog';
        dialog.innerHTML = `
            <div class="error-dialog-content">
                <h3>Critical Error</h3>
                <p><strong>Context:</strong> ${context}</p>
                <p><strong>Error:</strong> ${error.message}</p>
                <div class="error-actions">
                    <button onclick="location.reload()">Reload Page</button>
                    <button onclick="this.parentElement.parentElement.parentElement.remove()">Close</button>
                </div>
            </div>
        `;
        document.body.appendChild(dialog);
    }

    reportError(errorInfo) {
        // In production, send errors to monitoring service
        if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
            // Example: Send to error tracking service
            // fetch('/api/errors', {
            //     method: 'POST',
            //     headers: { 'Content-Type': 'application/json' },
            //     body: JSON.stringify(errorInfo)
            // }).catch(() => {}); // Fail silently
        }
    }

    getErrorReport() {
        return {
            totalErrors: this.errorCount,
            recentErrors: this.errors,
            timestamp: new Date().toISOString()
        };
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new ImprovedApp();
});

export { ImprovedApp, ErrorHandler };