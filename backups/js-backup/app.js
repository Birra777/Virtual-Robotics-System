// Import CSS directly in JS
import '../css/styles.css';

class App {
  constructor() {
    // Initialize components in order
    this.initUI();
  }

  initManagers() {
    try {
      console.log('Initializing app managers...');
      
      // Import files dynamically to ensure scripts are loaded first
      import('./simulation/simulation-init.js')
        .then(module => {
          const { initializeSimulation } = module;
          const simulationResult = initializeSimulation();
          this.simulation = simulationResult.robotics;
          this.simulationManager = simulationResult.manager;
          
          return import('./blockly/blockly-interface.js');
        })
        .then(module => {
          const { BlocklyInterface } = module;
          this.blockly = new BlocklyInterface('blockly-div');
          
          return import('./python/python-interpreter.js');
        })
        .then(module => {
          const { PythonInterpreter } = module;
          this.python = new PythonInterpreter(this.simulation);
          
          return import('./project/project-manager.js');
        })
        .then(module => {
          const { ProjectManager } = module;
          this.project = new ProjectManager(this.simulationManager, this.blockly);
          
          console.log('All managers initialized successfully');
          this.setupEventListeners();
        })
        .catch(error => {
          console.error('Error initializing components:', error);
        });
    } catch (error) {
      console.error('Error initializing managers:', error);
    }
  }
  
  setupEventListeners() {
    try {
      // Setup all UI event listeners
      const runButton = document.getElementById('run-button') || document.getElementById('run-simulation');
      if (runButton) {
        runButton.addEventListener('click', () => {
          const code = document.getElementById('python-code')?.value;
          if (code && this.python) this.python.runCode(code);
        });
      }
      
      const stopButton = document.getElementById('stop-button') || document.getElementById('stop-simulation');
      if (stopButton) {
        stopButton.addEventListener('click', () => {
          if (this.python) this.python.stopExecution();
        });
      }

      // Project management
      const newButton = document.getElementById('new-project');
      if (newButton) {
        newButton.addEventListener('click', () => {
          if (this.project) this.project.newProject();
        });
      }

      const saveButton = document.getElementById('save-project');
      if (saveButton) {
        saveButton.addEventListener('click', () => {
          if (this.project) this.project.saveProject();
        });
      }

      const loadButton = document.getElementById('load-project');
      if (loadButton) {
        loadButton.addEventListener('click', () => {
          if (this.project) this.project.loadProject();
        });
      }

      // Add simulation controls
      const zoomInButton = document.getElementById('zoom-in');
      if (zoomInButton && this.simulation) {
        zoomInButton.addEventListener('click', () => {
          if (this.simulation.zoomIn) {
            this.simulation.zoomIn();
          } else {
            console.warn('zoomIn method not available');
          }
        });
      }

      const zoomOutButton = document.getElementById('zoom-out');
      if (zoomOutButton && this.simulation) {
        zoomOutButton.addEventListener('click', () => {
          if (this.simulation.zoomOut) {
            this.simulation.zoomOut();
          } else {
            console.warn('zoomOut method not available');
          }
        });
      }

      const resetViewButton = document.getElementById('reset-view');
      if (resetViewButton && this.simulation) {
        resetViewButton.addEventListener('click', () => {
          if (this.simulation.resetView) {
            this.simulation.resetView();
          } else {
            console.warn('resetView method not available');
          }
        });
      }

      // Tab switching
      const tabButtons = document.querySelectorAll('.tab-btn');
      tabButtons.forEach(button => {
        button.addEventListener('click', () => {
          const tabId = button.getAttribute('data-tab');
          this.switchTab(tabId);
        });
      });

      // Console clear
      const clearConsoleButton = document.getElementById('clear-console');
      if (clearConsoleButton && this.python) {
        clearConsoleButton.addEventListener('click', () => {
          if (this.python.clearConsole) {
            this.python.clearConsole();
          } else {
            const consoleOutput = document.getElementById('console-output');
            if (consoleOutput) consoleOutput.innerHTML = '';
          }
        });
      }
      
      console.log('Event listeners set up successfully');
    } catch (error) {
      console.error('Error setting up event listeners:', error);
    }
  }

  switchTab(tabId) {
    try {
      // Update tab buttons
      document.querySelectorAll('.tab-btn').forEach(button => {
        button.classList.remove('active');
        if (button.getAttribute('data-tab') === tabId) {
          button.classList.add('active');
        }
      });

      // Update tab content
      document.querySelectorAll('.editor').forEach(editor => {
        editor.classList.remove('active');
        if (editor.getAttribute('data-tab') === tabId) {
          editor.classList.add('active');
        }
      });
    } catch (error) {
      console.error('Error switching tabs:', error);
    }
  }

  initUI() {
    try {
      console.log('Initializing UI and loading scripts...');
      
      // Create a loading indicator
      const loadingEl = document.createElement('div');
      loadingEl.className = 'loading-overlay';
      loadingEl.innerHTML = '<div class="spinner"></div><div>Loading resources...</div>';
      document.body.appendChild(loadingEl);
      
      // Track script loading
      const scriptsToLoad = 3; // THREE.js, Blockly and Blockly extras
      let scriptsLoaded = 0;
      
      const checkAllLoaded = () => {
        scriptsLoaded++;
        if (scriptsLoaded >= scriptsToLoad) {
          console.log('All external scripts loaded');
          document.body.removeChild(loadingEl);
          this.initManagers();
        }
      };
      
      // Load THREE.js first
      this.loadScript('https://unpkg.com/three@0.128.0/build/three.min.js')
        .then(() => {
          console.log('THREE.js loaded');
          return this.loadScript('https://unpkg.com/three@0.128.0/examples/js/controls/OrbitControls.js');
        })
        .then(() => {
          console.log('OrbitControls loaded');
          checkAllLoaded();
        })
        .catch(err => {
          console.error('Failed to load THREE.js:', err);
          checkAllLoaded();
        });
      
      // Load Blockly in parallel
      this.loadScript('https://unpkg.com/blockly@9.3.3/blockly_compressed.js')
        .then(() => {
          console.log('Blockly core loaded');
          return Promise.all([
            this.loadScript('https://unpkg.com/blockly@9.3.3/blocks_compressed.js'),
            this.loadScript('https://unpkg.com/blockly@9.3.3/python_compressed.js'),
            this.loadScript('https://unpkg.com/blockly@9.3.3/msg/en.js')
          ]);
        })
        .then(() => {
          console.log('All Blockly components loaded');
          checkAllLoaded();
        })
        .catch(err => {
          console.error('Failed to load Blockly:', err);
          checkAllLoaded();
        });
        
      // Load Socket.IO
      this.loadScript('https://cdn.socket.io/4.4.1/socket.io.min.js')
        .then(() => {
          console.log('Socket.IO loaded');
          checkAllLoaded();
        })
        .catch(err => {
          console.error('Failed to load Socket.IO:', err);
          checkAllLoaded();
        });
      
      // Initialize UI components
      const simulationCanvas = document.getElementById('simulation-canvas');
      if (simulationCanvas) {
        simulationCanvas.style.display = 'block';
        simulationCanvas.style.height = '100%';
        simulationCanvas.style.width = '100%';
      }
      
      const blocklyDiv = document.getElementById('blockly-div');
      if (blocklyDiv) {
        blocklyDiv.style.display = 'block';
        blocklyDiv.style.height = '100%';
        blocklyDiv.style.width = '100%';
      }
      
      console.log('UI initialized');
    } catch (error) {
      console.error('Error initializing UI:', error);
    }
  }
  
  loadScript(src) {
    return new Promise((resolve, reject) => {
      // Check if script is already loaded
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  window.app = new App();
  
  // Output success message to console
  setTimeout(() => {
    const consoleOutput = document.getElementById('console-output');
    if (consoleOutput) {
      const message = document.createElement('div');
      message.className = 'log-entry log-info';
      message.innerHTML = `<span class="log-time">[${new Date().toLocaleTimeString()}]</span> Robotics Simulation Platform initialized successfully`;
      consoleOutput.appendChild(message);
    }
  }, 2000);
});