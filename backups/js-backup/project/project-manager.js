export class ProjectManager {
    constructor(simulation, blockly) {
      this.simulation = simulation;
      this.blockly = blockly;
      this.consoleOutput = document.getElementById('console-output');
    }
  
    newProject() {
      if (confirm('Create a new project? Any unsaved changes will be lost.')) {
        // Clear the blockly workspace
        this.blockly.clear();
        
        // Reset the simulation
        this.simulation.resetSimulation();
        
        // Clear the Python code
        const pythonCode = document.getElementById('python-code');
        if (pythonCode) {
          pythonCode.value = '';
        }
        
        this.logToConsole('New project created');
      }
    }
  
    saveProject() {
      try {
        // Get the Python code
        const pythonCode = this.blockly.getPythonCode();
        
        // Get the current robot configuration
        const robotConfig = this.simulation.saveConfiguration();
        
        // Prompt for project name
        const projectName = prompt('Enter a name for your project:', 'MyRobot');
        if (!projectName) return;
        
        // Create project data
        const projectData = {
          name: projectName,
          pythonCode,
          robotConfig,
          timestamp: new Date().toISOString()
        };
        
        // Save to local storage
        this.saveToLocalStorage(projectName, projectData);
        
        this.logToConsole(`Project "${projectName}" saved successfully`);
      } catch (error) {
        this.logToConsole(`Error saving project: ${error.message}`, 'error');
        console.error('Error saving project:', error);
      }
    }
    
    saveToLocalStorage(projectName, projectData) {
      // Get existing projects
      let projects = JSON.parse(localStorage.getItem('robotProjects') || '{}');
      projects[projectName] = projectData;
      
      // Save to local storage
      localStorage.setItem('robotProjects', JSON.stringify(projects));
    }
  
    loadProject() {
      try {
        const projects = JSON.parse(localStorage.getItem('robotProjects') || '{}');
        const projectNames = Object.keys(projects);
        
        if (projectNames.length === 0) {
          this.logToConsole('No saved projects found', 'warning');
          return;
        }
        
        // Show project selection dialog
        const projectList = projectNames.map((name, i) => 
          `${i+1}: ${name} (${new Date(projects[name].timestamp).toLocaleString()})`
        ).join('\n');
        
        const projectIndex = prompt(`Select a project to load:\n${projectList}`);
        
        if (projectIndex && !isNaN(parseInt(projectIndex))) {
          const selectedName = projectNames[parseInt(projectIndex) - 1];
          if (selectedName && projects[selectedName]) {
            this.loadProjectData(projects[selectedName]);
          }
        }
      } catch (error) {
        this.logToConsole(`Error loading project: ${error.message}`, 'error');
        console.error('Error loading project:', error);
      }
    }
    
    loadProjectData(projectData) {
      try {
        // Clear current state
        this.blockly.clear();
        
        // Reset the simulation
        this.simulation.resetSimulation();
        
        // Load Python code
        if (projectData.pythonCode) {
          const pythonCode = document.getElementById('python-code');
          if (pythonCode) {
            pythonCode.value = projectData.pythonCode;
          }
        }
        
        // Load robot configuration
        if (projectData.robotConfig) {
          this.simulation.loadConfiguration(projectData.robotConfig);
        }
        
        this.logToConsole(`Project "${projectData.name}" loaded successfully`);
      } catch (error) {
        this.logToConsole(`Error loading project data: ${error.message}`, 'error');
        console.error('Error loading project data:', error);
      }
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
  }