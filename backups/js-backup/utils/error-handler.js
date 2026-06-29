/**
 * COMPREHENSIVE ERROR HANDLING SYSTEM
 * Production-ready error management with logging, recovery, and user feedback
 */

export class ErrorHandler {
    constructor(options = {}) {
        this.config = {
            maxErrors: options.maxErrors || 50,
            logLevel: options.logLevel || 'error',
            enableReporting: options.enableReporting !== false,
            enableRecovery: options.enableRecovery !== false,
            reportingEndpoint: options.reportingEndpoint || '/api/errors',
            enableConsoleLogging: options.enableConsoleLogging !== false,
            enableUserNotifications: options.enableUserNotifications !== false,
            ...options
        };

        this.errorQueue = [];
        this.errorCounts = new Map();
        this.suppressedErrors = new Set();
        this.recoveryStrategies = new Map();
        this.listeners = new Map();

        this.setupGlobalHandlers();
        this.setupUnhandledRejectionHandler();
        this.setupResourceErrorHandler();

        console.log('🛡️ Comprehensive Error Handler initialized');
    }

    setupGlobalHandlers() {
        // Global JavaScript error handler
        window.addEventListener('error', (event) => {
            this.handleError({
                type: 'javascript',
                message: event.message,
                filename: event.filename,
                lineno: event.lineno,
                colno: event.colno,
                error: event.error,
                stack: event.error?.stack,
                timestamp: new Date().toISOString(),
                userAgent: navigator.userAgent,
                url: window.location.href
            });
        });

        // Handle unhandled promise rejections
        window.addEventListener('unhandledrejection', (event) => {
            this.handleError({
                type: 'unhandled_rejection',
                message: event.reason?.message || 'Unhandled Promise Rejection',
                error: event.reason,
                stack: event.reason?.stack,
                timestamp: new Date().toISOString(),
                userAgent: navigator.userAgent,
                url: window.location.href
            });

            // Prevent default browser handling
            event.preventDefault();
        });
    }

    setupUnhandledRejectionHandler() {
        // Additional promise rejection handling for older browsers
        if (typeof process !== 'undefined' && process.on) {
            process.on('unhandledRejection', (reason, promise) => {
                this.handleError({
                    type: 'node_unhandled_rejection',
                    message: reason?.message || 'Node.js Unhandled Rejection',
                    error: reason,
                    stack: reason?.stack,
                    promise: promise,
                    timestamp: new Date().toISOString()
                });
            });
        }
    }

    setupResourceErrorHandler() {
        // Handle resource loading errors (images, scripts, etc.)
        document.addEventListener('error', (event) => {
            if (event.target !== window) {
                this.handleError({
                    type: 'resource',
                    message: `Failed to load resource: ${event.target.src || event.target.href}`,
                    element: event.target.tagName,
                    src: event.target.src || event.target.href,
                    timestamp: new Date().toISOString(),
                    url: window.location.href
                }, 'warning');
            }
        }, true);
    }

    handleError(errorInfo, severity = 'error') {
        try {
            // Normalize error info
            const normalizedError = this.normalizeError(errorInfo, severity);

            // Check if this error should be suppressed
            if (this.shouldSuppressError(normalizedError)) {
                return;
            }

            // Track error frequency
            this.trackErrorFrequency(normalizedError);

            // Add to error queue
            this.addToErrorQueue(normalizedError);

            // Log error
            this.logError(normalizedError);

            // Attempt recovery
            if (this.config.enableRecovery) {
                this.attemptRecovery(normalizedError);
            }

            // Notify listeners
            this.notifyListeners(normalizedError);

            // Show user notification
            if (this.config.enableUserNotifications) {
                this.showUserNotification(normalizedError);
            }

            // Report to server
            if (this.config.enableReporting) {
                this.reportError(normalizedError);
            }

        } catch (handlerError) {
            // Prevent infinite error loops
            console.error('Error in error handler:', handlerError);
        }
    }

    normalizeError(errorInfo, severity) {
        const normalized = {
            id: this.generateErrorId(),
            timestamp: errorInfo.timestamp || new Date().toISOString(),
            severity: severity,
            type: errorInfo.type || 'unknown',
            message: errorInfo.message || 'Unknown error',
            stack: errorInfo.stack || new Error().stack,
            context: {
                url: errorInfo.url || window.location.href,
                userAgent: errorInfo.userAgent || navigator.userAgent,
                timestamp: errorInfo.timestamp || new Date().toISOString(),
                viewport: {
                    width: window.innerWidth,
                    height: window.innerHeight
                },
                memory: this.getMemoryInfo(),
                performance: this.getPerformanceInfo()
            },
            ...errorInfo
        };

        return normalized;
    }

    shouldSuppressError(errorInfo) {
        // Suppress known non-critical errors
        const suppressedPatterns = [
            /Script error/i,
            /Non-Error promise rejection captured/i,
            /Network request failed/i,
            /ChunkLoadError/i, // Webpack chunk loading errors
            /Loading chunk \d+ failed/i,
            /ResizeObserver loop limit exceeded/i
        ];

        const errorSignature = `${errorInfo.type}:${errorInfo.message}`;

        if (this.suppressedErrors.has(errorSignature)) {
            return true;
        }

        for (const pattern of suppressedPatterns) {
            if (pattern.test(errorInfo.message)) {
                this.suppressedErrors.add(errorSignature);
                return true;
            }
        }

        // Suppress if too many of the same error
        const count = this.errorCounts.get(errorSignature) || 0;
        if (count > 10) {
            this.suppressedErrors.add(errorSignature);
            console.warn(`Suppressing error after ${count} occurrences: ${errorInfo.message}`);
            return true;
        }

        return false;
    }

    trackErrorFrequency(errorInfo) {
        const errorSignature = `${errorInfo.type}:${errorInfo.message}`;
        const count = this.errorCounts.get(errorSignature) || 0;
        this.errorCounts.set(errorSignature, count + 1);
    }

    addToErrorQueue(errorInfo) {
        this.errorQueue.push(errorInfo);

        // Limit queue size
        if (this.errorQueue.length > this.config.maxErrors) {
            this.errorQueue.shift();
        }
    }

    logError(errorInfo) {
        if (!this.config.enableConsoleLogging) return;

        const logMethod = this.getLogMethod(errorInfo.severity);
        const prefix = this.getLogPrefix(errorInfo.severity);

        logMethod(`${prefix} [${errorInfo.type}] ${errorInfo.message}`);

        if (errorInfo.stack && this.config.logLevel === 'debug') {
            console.group('Stack Trace:');
            console.log(errorInfo.stack);
            console.groupEnd();
        }

        if (errorInfo.context && this.config.logLevel === 'debug') {
            console.group('Error Context:');
            console.log(errorInfo.context);
            console.groupEnd();
        }
    }

    getLogMethod(severity) {
        switch (severity) {
            case 'critical':
            case 'error':
                return console.error;
            case 'warning':
                return console.warn;
            case 'info':
                return console.info;
            case 'debug':
                return console.debug;
            default:
                return console.log;
        }
    }

    getLogPrefix(severity) {
        const prefixes = {
            critical: '💀',
            error: '❌',
            warning: '⚠️',
            info: 'ℹ️',
            debug: '🐛'
        };
        return prefixes[severity] || '📝';
    }

    attemptRecovery(errorInfo) {
        const recoveryStrategy = this.recoveryStrategies.get(errorInfo.type);

        if (recoveryStrategy) {
            try {
                console.log(`🔄 Attempting recovery for ${errorInfo.type} error`);
                const result = recoveryStrategy(errorInfo);

                if (result) {
                    console.log(`✅ Recovery successful for ${errorInfo.type} error`);
                    errorInfo.recovered = true;
                    errorInfo.recoveryResult = result;
                }
            } catch (recoveryError) {
                console.error(`❌ Recovery failed for ${errorInfo.type} error:`, recoveryError);
                errorInfo.recoveryFailed = true;
                errorInfo.recoveryError = recoveryError.message;
            }
        }
    }

    registerRecoveryStrategy(errorType, strategy) {
        if (typeof strategy !== 'function') {
            throw new Error('Recovery strategy must be a function');
        }

        this.recoveryStrategies.set(errorType, strategy);
        console.log(`✅ Recovery strategy registered for ${errorType} errors`);
    }

    notifyListeners(errorInfo) {
        const listeners = this.listeners.get(errorInfo.type) || [];
        const globalListeners = this.listeners.get('*') || [];

        [...listeners, ...globalListeners].forEach(listener => {
            try {
                listener(errorInfo);
            } catch (listenerError) {
                console.error('Error in error listener:', listenerError);
            }
        });
    }

    addEventListener(errorType, listener) {
        if (!this.listeners.has(errorType)) {
            this.listeners.set(errorType, []);
        }

        this.listeners.get(errorType).push(listener);
    }

    removeEventListener(errorType, listener) {
        const listeners = this.listeners.get(errorType);
        if (listeners) {
            const index = listeners.indexOf(listener);
            if (index !== -1) {
                listeners.splice(index, 1);
            }
        }
    }

    showUserNotification(errorInfo) {
        // Only show user notifications for critical errors or user-facing issues
        if (errorInfo.severity !== 'critical' && errorInfo.severity !== 'error') {
            return;
        }

        const notification = this.createErrorNotification(errorInfo);
        document.body.appendChild(notification);

        // Auto-remove after 5 seconds for non-critical errors
        if (errorInfo.severity !== 'critical') {
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 5000);
        }
    }

    createErrorNotification(errorInfo) {
        const notification = document.createElement('div');
        notification.className = `error-notification error-${errorInfo.severity}`;

        const userFriendlyMessage = this.getUserFriendlyMessage(errorInfo);
        const showDetails = errorInfo.severity === 'critical';

        notification.innerHTML = `
            <div class="error-notification-content">
                <div class="error-header">
                    <span class="error-icon">${this.getLogPrefix(errorInfo.severity)}</span>
                    <span class="error-title">${this.getErrorTitle(errorInfo.severity)}</span>
                    <button class="error-close" onclick="this.parentElement.parentElement.parentElement.remove()">×</button>
                </div>
                <div class="error-message">${userFriendlyMessage}</div>
                ${showDetails ? `
                    <div class="error-details">
                        <strong>Error:</strong> ${errorInfo.message}<br>
                        <strong>Type:</strong> ${errorInfo.type}<br>
                        <strong>Time:</strong> ${new Date(errorInfo.timestamp).toLocaleString()}
                    </div>
                ` : ''}
                <div class="error-actions">
                    ${errorInfo.severity === 'critical' ? `
                        <button onclick="location.reload()" class="error-button error-button-primary">
                            Reload Page
                        </button>
                    ` : ''}
                    <button onclick="this.parentElement.parentElement.parentElement.remove()" class="error-button">
                        Dismiss
                    </button>
                </div>
            </div>
        `;

        // Add styles
        this.addNotificationStyles();

        return notification;
    }

    getUserFriendlyMessage(errorInfo) {
        const friendlyMessages = {
            javascript: 'A script error occurred. The application may not function correctly.',
            resource: 'Failed to load a required resource. Some features may be unavailable.',
            physics: 'Physics simulation error. The simulation may behave unexpectedly.',
            network: 'Network connection error. Please check your internet connection.',
            rendering: 'Graphics rendering error. Try refreshing the page.',
            unhandled_rejection: 'An unexpected error occurred in the application.'
        };

        return friendlyMessages[errorInfo.type] || 'An unexpected error occurred.';
    }

    getErrorTitle(severity) {
        const titles = {
            critical: 'Critical Error',
            error: 'Error',
            warning: 'Warning',
            info: 'Information',
            debug: 'Debug'
        };
        return titles[severity] || 'Notice';
    }

    addNotificationStyles() {
        if (document.getElementById('error-notification-styles')) return;

        const styles = document.createElement('style');
        styles.id = 'error-notification-styles';
        styles.textContent = `
            .error-notification {
                position: fixed;
                top: 20px;
                right: 20px;
                background: white;
                border-radius: 8px;
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
                max-width: 400px;
                z-index: 10000;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                animation: slideIn 0.3s ease-out;
            }

            .error-critical {
                border-left: 4px solid #f44336;
            }

            .error-error {
                border-left: 4px solid #ff9800;
            }

            .error-warning {
                border-left: 4px solid #ffeb3b;
            }

            .error-notification-content {
                padding: 16px;
            }

            .error-header {
                display: flex;
                align-items: center;
                margin-bottom: 8px;
            }

            .error-icon {
                margin-right: 8px;
                font-size: 18px;
            }

            .error-title {
                font-weight: 600;
                flex: 1;
            }

            .error-close {
                background: none;
                border: none;
                font-size: 20px;
                cursor: pointer;
                color: #666;
            }

            .error-message {
                margin-bottom: 12px;
                color: #333;
                line-height: 1.4;
            }

            .error-details {
                background: #f5f5f5;
                padding: 8px;
                border-radius: 4px;
                font-size: 12px;
                margin-bottom: 12px;
                color: #666;
            }

            .error-actions {
                display: flex;
                gap: 8px;
            }

            .error-button {
                padding: 6px 12px;
                border: 1px solid #ddd;
                border-radius: 4px;
                background: white;
                cursor: pointer;
                font-size: 12px;
            }

            .error-button-primary {
                background: #2196f3;
                color: white;
                border-color: #2196f3;
            }

            @keyframes slideIn {
                from {
                    transform: translateX(100%);
                    opacity: 0;
                }
                to {
                    transform: translateX(0);
                    opacity: 1;
                }
            }
        `;

        document.head.appendChild(styles);
    }

    async reportError(errorInfo) {
        try {
            const response = await fetch(this.config.reportingEndpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    error: errorInfo,
                    environment: {
                        url: window.location.href,
                        userAgent: navigator.userAgent,
                        timestamp: new Date().toISOString(),
                        sessionId: this.getSessionId()
                    }
                })
            });

            if (!response.ok) {
                throw new Error(`Reporting failed: ${response.status}`);
            }

            console.log('📤 Error reported successfully');

        } catch (reportingError) {
            console.warn('⚠️ Failed to report error:', reportingError.message);
        }
    }

    getMemoryInfo() {
        if (performance.memory) {
            return {
                usedJSHeapSize: performance.memory.usedJSHeapSize,
                totalJSHeapSize: performance.memory.totalJSHeapSize,
                jsHeapSizeLimit: performance.memory.jsHeapSizeLimit
            };
        }
        return null;
    }

    getPerformanceInfo() {
        if (performance.timing) {
            return {
                loadTime: performance.timing.loadEventEnd - performance.timing.navigationStart,
                domContentLoaded: performance.timing.domContentLoadedEventEnd - performance.timing.navigationStart,
                timeOrigin: performance.timeOrigin
            };
        }
        return null;
    }

    getSessionId() {
        let sessionId = sessionStorage.getItem('error_session_id');
        if (!sessionId) {
            sessionId = this.generateErrorId();
            sessionStorage.setItem('error_session_id', sessionId);
        }
        return sessionId;
    }

    generateErrorId() {
        return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }

    // Public API methods
    logInfo(message, context = {}) {
        this.handleError({
            type: 'manual',
            message: message,
            context: context
        }, 'info');
    }

    logWarning(message, context = {}) {
        this.handleError({
            type: 'manual',
            message: message,
            context: context
        }, 'warning');
    }

    logError(message, error = null, context = {}) {
        this.handleError({
            type: 'manual',
            message: message,
            error: error,
            stack: error?.stack,
            context: context
        }, 'error');
    }

    logCritical(message, error = null, context = {}) {
        this.handleError({
            type: 'manual',
            message: message,
            error: error,
            stack: error?.stack,
            context: context
        }, 'critical');
    }

    wrapFunction(fn, context = {}) {
        return (...args) => {
            try {
                return fn.apply(this, args);
            } catch (error) {
                this.handleError({
                    type: 'wrapped_function',
                    message: `Error in wrapped function: ${error.message}`,
                    error: error,
                    stack: error.stack,
                    context: {
                        ...context,
                        functionName: fn.name,
                        arguments: args
                    }
                });
                throw error;
            }
        };
    }

    wrapPromise(promise, context = {}) {
        return promise.catch(error => {
            this.handleError({
                type: 'wrapped_promise',
                message: `Promise rejection: ${error.message}`,
                error: error,
                stack: error.stack,
                context: context
            });
            throw error;
        });
    }

    getErrorReport() {
        return {
            errors: [...this.errorQueue],
            errorCounts: Object.fromEntries(this.errorCounts),
            suppressedErrors: Array.from(this.suppressedErrors),
            timestamp: new Date().toISOString(),
            sessionId: this.getSessionId()
        };
    }

    clearErrors() {
        this.errorQueue.length = 0;
        this.errorCounts.clear();
        this.suppressedErrors.clear();
        console.log('🧹 Error queue cleared');
    }

    dispose() {
        // Remove event listeners
        window.removeEventListener('error', this.handleError);
        window.removeEventListener('unhandledrejection', this.handleError);

        // Clear data
        this.clearErrors();
        this.recoveryStrategies.clear();
        this.listeners.clear();

        console.log('🗑️ Error Handler disposed');
    }
}

// Export a singleton instance
export const globalErrorHandler = new ErrorHandler();

// Auto-register common recovery strategies
globalErrorHandler.registerRecoveryStrategy('resource', (errorInfo) => {
    // Attempt to reload failed resources
    if (errorInfo.src && errorInfo.element === 'SCRIPT') {
        console.log(`🔄 Attempting to reload script: ${errorInfo.src}`);
        const script = document.createElement('script');
        script.src = errorInfo.src;
        document.head.appendChild(script);
        return true;
    }
    return false;
});

globalErrorHandler.registerRecoveryStrategy('physics', (errorInfo) => {
    // Reset physics engine if available
    if (window.app?.simulationManager?.physics?.reset) {
        console.log('🔄 Resetting physics engine');
        window.app.simulationManager.physics.reset();
        return true;
    }
    return false;
});

globalErrorHandler.registerRecoveryStrategy('rendering', (errorInfo) => {
    // Attempt to recreate WebGL context
    if (window.app?.simulationManager?.renderer) {
        console.log('🔄 Attempting WebGL context recovery');
        const renderer = window.app.simulationManager.renderer;
        const canvas = renderer.domElement;

        // Force context loss and restoration
        const ext = renderer.getContext().getExtension('WEBGL_lose_context');
        if (ext) {
            ext.loseContext();
            setTimeout(() => ext.restoreContext(), 100);
            return true;
        }
    }
    return false;
});

export default ErrorHandler;