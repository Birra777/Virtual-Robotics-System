/**
 * Robot Builder - Provides UI for building and configuring robots
 */
export class RobotBuilder {
  constructor(simulationManager) {
    this.simulationManager = simulationManager;
    this.componentManager = simulationManager.componentManager;
    this.selectedRobotId = null;
    this.selectedComponentId = null;
    this.placementMode = false;
    this.componentToPlace = null;
    
    // Initialize the UI
    this.initUI();
    
    // Get the first robot as selected robot
    if (simulationManager.robots.size > 0) {
      this.selectedRobotId = Array.from(simulationManager.robots.keys())[0];
      this.updateRobotSelector();
    }
  }
  
  initUI() {
    // Create robot selector
    this.createRobotSelector();
    
    // Create component configuration panel
    this.createComponentConfigPanel();
    
    // Add event listeners
    this.addEventListeners();
  }
  
  createRobotSelector() {
    // First, check if the robot-selector already exists
    let robotSelector = document.querySelector('.robot-selector');
    
    // If it doesn't exist, create it
    if (!robotSelector) {
      const leftPanel = document.querySelector('.left-panel');
      
      if (!leftPanel) {
        console.error('Left panel not found, cannot create robot selector');
        return;
      }
      
      // Create the robot selector
      robotSelector = document.createElement('div');
      robotSelector.className = 'robot-selector';
      
      const heading = document.createElement('h3');
      heading.textContent = 'Current Robot';
      
      const selectContainer = document.createElement('div');
      selectContainer.className = 'select-container';
      
      const select = document.createElement('select');
      select.id = 'robot-select';
      
      // Add an option to create a new robot
      const newRobotOption = document.createElement('option');
      newRobotOption.value = 'new';
      newRobotOption.textContent = '+ Create New Robot';
      select.appendChild(newRobotOption);
      
      selectContainer.appendChild(select);
      
      // Create robot control buttons
      const controlButtons = document.createElement('div');
      controlButtons.className = 'robot-control-buttons';
      
      const deleteButton = document.createElement('button');
      deleteButton.id = 'delete-robot';
      deleteButton.textContent = 'Delete';
      deleteButton.title = 'Delete selected robot';
      
      const duplicateButton = document.createElement('button');
      duplicateButton.id = 'duplicate-robot';
      duplicateButton.textContent = 'Duplicate';
      duplicateButton.title = 'Duplicate selected robot';
      
      controlButtons.appendChild(duplicateButton);
      controlButtons.appendChild(deleteButton);
      
      // Assemble the robot selector
      robotSelector.appendChild(heading);
      robotSelector.appendChild(selectContainer);
      robotSelector.appendChild(controlButtons);
      
      // Insert the robot selector at the top of the left panel
      leftPanel.insertBefore(robotSelector, leftPanel.firstChild);
    }
    
    // Update the selector with current robots
    this.updateRobotSelector();
  }
  
  updateRobotSelector() {
    const select = document.getElementById('robot-select');
    if (!select) return;
    
    // Save the currently selected value
    const currentValue = select.value;
    
    // Clear all options except the "Create New Robot" option
    while (select.options.length > 1) {
      select.remove(1);
    }
    
    // Add options for each robot
    const robotIds = Array.from(this.simulationManager.robots.keys());
    robotIds.forEach((robotId, index) => {
      const option = document.createElement('option');
      option.value = robotId;
      option.textContent = `Robot ${index + 1}`;
      select.appendChild(option);
    });
    
    // Try to restore the previously selected value
    if (currentValue && currentValue !== 'new') {
      select.value = currentValue;
    } else if (this.selectedRobotId) {
      select.value = this.selectedRobotId;
    } else if (select.options.length > 1) {
      select.selectedIndex = 1; // Select the first robot
      this.selectedRobotId = select.value;
    }
  }
  
  createComponentConfigPanel() {
    // Create a visual component library
    const componentList = document.querySelector('.component-list');
    if (!componentList) return;
    
    componentList.innerHTML = '';
    
    // Add component cards for each component type
    Object.entries(this.componentManager.componentTypes).forEach(([type, config]) => {
      const card = document.createElement('div');
      card.className = 'component';
      card.setAttribute('data-type', type);
      card.draggable = true;
      
      card.innerHTML = `
        <div class="component-icon">${config.icon}</div>
        <div class="component-name">${config.name}</div>
      `;
      
      // Add click handler to select component for placement
      card.addEventListener('click', () => {
        this.selectComponentForPlacement(type);
      });
      
      componentList.appendChild(card);
    });
  }
  
  selectComponentForPlacement(type) {
    this.placementMode = true;
    this.componentToPlace = type;
    
    // Update the UI to show placement mode
    document.body.classList.add('placement-mode');
    
    // Show placement instructions
    const simulationCanvas = document.getElementById('simulation-canvas');
    
    // Create or update the placement message
    let placementMsg = document.getElementById('placement-message');
    if (!placementMsg) {
      placementMsg = document.createElement('div');
      placementMsg.id = 'placement-message';
      placementMsg.className = 'placement-message';
      simulationCanvas.parentNode.appendChild(placementMsg);
    }
    
    placementMsg.textContent = `Click on the robot to place ${
      this.componentManager.componentTypes[type].name
    } (ESC to cancel)`;
    placementMsg.style.display = 'block';
    
    // Highlight the selected component
    document.querySelectorAll('.component').forEach(comp => {
      comp.classList.remove('selected');
      if (comp.getAttribute('data-type') === type) {
        comp.classList.add('selected');
      }
    });
    
    // Switch to the properties panel to configure the component
    this.showComponentProperties(type);
  }
  
  placeComponent(event) {
    if (!this.placementMode || !this.componentToPlace || !this.selectedRobotId) {
      return;
    }
    
    // Get the simulation canvas
    const canvas = document.getElementById('simulation-canvas');
    if (!canvas) return;
    
    // Calculate position relative to the canvas
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    
    // Create position for the component (simple mapping for now)
    const position = {
      x: x * 2,
      y: 0.3, // Slightly above the robot chassis
      z: y * 2
    };
    
    // Get default config from the component manager
    const config = {};
    const typeInfo = this.componentManager.componentTypes[this.componentToPlace];
    
    if (typeInfo) {
      typeInfo.properties.forEach(prop => {
        config[prop.name] = prop.default;
      });
    }
    
    try {
      // If placing a chassis, create a new robot
      if (this.componentToPlace === 'chassis') {
        const newRobotId = this.simulationManager.createRobot({
          width: config.width || 1,
          height: config.height || 0.5,
          length: config.length || 1.5,
          color: this.hexToRgb(config.color || '#2196F3'),
          position: { x: position.x, y: 0.25, z: position.z }
        });
        
        this.selectedRobotId = newRobotId;
        this.updateRobotSelector();
        console.log('Created new robot with ID:', newRobotId);
      } else {
        // Add component to existing robot
        const componentId = this.simulationManager.addComponent(
          this.selectedRobotId,
          this.componentToPlace,
          position,
          { x: 0, y: 0, z: 0 },
          config
        );
        
        this.selectedComponentId = componentId;
        console.log(`Added ${this.componentToPlace} with ID: ${componentId}`);
      }
      
      // Exit placement mode
      this.exitPlacementMode();
      
    } catch (error) {
      console.error('Error placing component:', error);
    }
  }
  
  exitPlacementMode() {
    this.placementMode = false;
    this.componentToPlace = null;
    
    // Update UI
    document.body.classList.remove('placement-mode');
    
    // Hide placement message
    const placementMsg = document.getElementById('placement-message');
    if (placementMsg) {
      placementMsg.style.display = 'none';
    }
    
    // Remove highlight from components
    document.querySelectorAll('.component').forEach(comp => {
      comp.classList.remove('selected');
    });
  }
  
  showComponentProperties(type) {
    // Get properties panel
    const propertiesTab = document.querySelector('[data-tab="properties"]');
    if (propertiesTab) {
      // Activate properties tab
      document.querySelectorAll('.tab-btn').forEach(tab => {
        tab.classList.remove('active');
        if (tab.getAttribute('data-tab') === 'properties') {
          tab.classList.add('active');
        }
      });
      
      document.querySelectorAll('.editor').forEach(editor => {
        editor.classList.remove('active');
        if (editor.getAttribute('data-tab') === 'properties') {
          editor.classList.add('active');
        }
      });
    }
    
    // Show component properties in the properties panel
    this.componentManager.showComponentProperties(type);
  }
  
  addEventListeners() {
    // Robot selection change
    const robotSelect = document.getElementById('robot-select');
    if (robotSelect) {
      robotSelect.addEventListener('change', (e) => {
        if (e.target.value === 'new') {
          // Create a new robot at the center of the scene
          const newRobotId = this.simulationManager.createRobot({
            width: 1,
            height: 0.5,
            length: 1.5,
            color: 0x2196F3,
            position: { x: 0, y: 0.25, z: 0 }
          });
          
          this.selectedRobotId = newRobotId;
          this.updateRobotSelector();
        } else {
          this.selectedRobotId = e.target.value;
          this.componentManager.selectRobot(this.selectedRobotId);
        }
      });
    }
    
    // Delete robot button
    const deleteButton = document.getElementById('delete-robot');
    if (deleteButton) {
      deleteButton.addEventListener('click', () => {
        if (this.selectedRobotId && confirm('Are you sure you want to delete this robot?')) {
          // Check if there's more than one robot
          if (this.simulationManager.robots.size <= 1) {
            alert('Cannot delete the only robot.');
            return;
          }
          
          // Remove the robot
          const robot = this.simulationManager.robots.get(this.selectedRobotId);
          if (robot) {
            // Remove from scene
            this.simulationManager.scene.remove(robot.chassis);
            // Remove from collection
            this.simulationManager.robots.delete(this.selectedRobotId);
            
            // Select another robot
            this.selectedRobotId = Array.from(this.simulationManager.robots.keys())[0];
            this.updateRobotSelector();
          }
        }
      });
    }
    
    // Duplicate robot button
    const duplicateButton = document.getElementById('duplicate-robot');
    if (duplicateButton) {
      duplicateButton.addEventListener('click', () => {
        if (this.selectedRobotId) {
          const sourceRobot = this.simulationManager.robots.get(this.selectedRobotId);
          if (sourceRobot) {
            // Clone the robot configuration
            const config = { ...sourceRobot.config };
            
            // Offset position slightly
            config.position = {
              x: config.position.x + 1,
              y: config.position.y,
              z: config.position.z + 1
            };
            
            // Create new robot
            const newRobotId = this.simulationManager.createRobot(config);
            
            // Clone components (not implemented yet)
            // Would need to iterate through sourceRobot.components and add each one
            
            this.selectedRobotId = newRobotId;
            this.updateRobotSelector();
          }
        }
      });
    }
    
    // Canvas click for component placement
    const canvas = document.getElementById('simulation-canvas');
    if (canvas) {
      canvas.addEventListener('click', (e) => {
        if (this.placementMode) {
          this.placeComponent(e);
        }
      });
    }
    
    // ESC key to cancel placement
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.placementMode) {
        this.exitPlacementMode();
      }
    });
  }
  
  hexToRgb(hex) {
    // Remove the # if it exists
    hex = hex.replace('#', '');
    
    // Parse the hex values
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    
    // Convert to the THREE.js color format (0x prefix)
    return (r << 16) | (g << 8) | b;
  }
}
