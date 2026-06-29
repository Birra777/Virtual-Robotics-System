export class PythonInterpreter {
    constructor(simulation) {
      // Store reference but don't rely on it being valid at construction time
      this.simulation = simulation; 
      this.isRunning = false;
      this.consoleOutput = document.getElementById('console-output');
    }
  
    async runCode(code) {
      if (this.isRunning) {
        this.logToConsole('Code is already running. Please stop the current execution first.', 'warning');
        return;
      }
      
      this.isRunning = true;
      try {
        this.logToConsole('Running Python code...', 'info');
        console.log('Running Python code:', code);

        // Look for robot.move(forward, turn) in the code
        const moveRegex = /robot\.move\(([^,]+),\s*([^\)]+)\)/;
        const match = code.match(moveRegex);
        if (match) {
          // Try to evaluate the arguments as numbers
          let forward = parseFloat(match[1]);
          let turn = parseFloat(match[2]);
          if (isNaN(forward)) forward = 0;
          if (isNaN(turn)) turn = 0;
          
          // Use the global moveRobot function we added to the window object
          let moved = false;
          
          if (typeof window.moveRobot === 'function') {
            moved = window.moveRobot(forward, turn);
            if (moved) {
              this.logToConsole(`Moved robot: forward=${forward}, turn=${turn}`, 'success');
            } else {
              this.logToConsole(`Attempted to move robot with: forward=${forward}, turn=${turn}`, 'info');
            }
          }
          // Fallback to old methods if global function fails
          else if (this.simulation && typeof this.simulation.moveRobot === 'function') {
            this.simulation.moveRobot(forward, turn);
            moved = true;
            this.logToConsole(`Moved robot: forward=${forward}, turn=${turn}`, 'success');
          }
          else if (window.app && window.app.simulationManager && typeof window.app.simulationManager.moveRobotFromPython === 'function') {
            moved = window.app.simulationManager.moveRobotFromPython(forward, turn);
            if (moved) {
              this.logToConsole(`Moved robot: forward=${forward}, turn=${turn}`, 'success');
            }
          }
          
          if (!moved) {
            console.error('Failed to move robot. Simulation object:', this.simulation);
            if (window.app) console.error('App simulation:', window.app.simulation, 'App simulationManager:', window.app.simulationManager);
            this.logToConsole('Simulation does not support moving the robot. Check console for details.', 'error');
          }
        } else {
          this.logToConsole('No movement command found in code.', 'warning');
        }

        await new Promise(resolve => setTimeout(resolve, 500));
        this.logToConsole('Code execution completed.', 'success');
      } catch (error) {
        this.logToConsole('Error executing Python code: ' + error.message, 'error');
        console.error('Error executing Python code:', error);
      } finally {
        this.isRunning = false;
      }
    }
  
    stopExecution() {
      if (!this.isRunning) {
        return;
      }
      
      this.isRunning = false;
      this.logToConsole('Execution stopped by user.', 'info');
    }
    
    logToConsole(message, type = 'info') {
      if (!this.consoleOutput) {
        this.consoleOutput = document.getElementById('console-output');
        if (!this.consoleOutput) {
          console.log(message);
          return;
        }
      }
      
      const logEntry = document.createElement('div');
      logEntry.className = `log-entry log-${type}`;
      
      const timestamp = new Date().toLocaleTimeString();
      logEntry.innerHTML = `<span class="log-time">[${timestamp}]</span> ${message}`;
      
      this.consoleOutput.appendChild(logEntry);
      this.consoleOutput.scrollTop = this.consoleOutput.scrollHeight;
    }
  
    clearConsole() {
      if (this.consoleOutput) {
        this.consoleOutput.innerHTML = '';
      }
    }
  }