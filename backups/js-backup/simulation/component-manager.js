/**
 * Manages the robot component UI interaction
 */
export class ComponentManager {
  constructor(simulationManager) {
    this.simulationManager = simulationManager;
    this.selectedRobot = null;
    this.selectedComponent = null;
    this.components = [];
    
    // Initialize the component library
    this.initializeComponentLibrary();
    
    // Initialize the UI
    this.initUI();
    
    // Set up the first robot as the selected robot
    if (simulationManager.robots.size > 0) {
      this.selectedRobot = Array.from(simulationManager.robots.keys())[0];
    }
  }
  
  /**
   * Initializes the component library with available components
   */
  initializeComponentLibrary() {
    // Define available component types and their properties
    const components = [
      {
        id: 'chassis',
        name: 'Chassis',
        description: 'Base chassis for robot',
        icon: '🔲',
        type: 'chassis',
        properties: {
          width: { type: 'number', default: 1, min: 0.5, max: 3, step: 0.1 },
          height: { type: 'number', default: 0.5, min: 0.2, max: 1.5, step: 0.1 },
          length: { type: 'number', default: 1.5, min: 0.5, max: 4, step: 0.1 },
          color: { type: 'color', default: '#2196F3' }
        }
      },
      {
        id: 'wheel',
        name: 'Wheel',
        description: 'Robot wheel component',
        icon: '⚙️',
        type: 'wheel',
        properties: {
          radius: { type: 'number', default: 0.2, min: 0.1, max: 0.5, step: 0.05 },
          width: { type: 'number', default: 0.1, min: 0.05, max: 0.3, step: 0.05 },
          color: { type: 'color', default: '#333333' }
        }
      },
      {
        id: 'distance-sensor',
        name: 'Distance Sensor',
        description: 'Measures distance to objects',
        icon: '📡',
        type: 'sensor',
        sensorType: 'distance',
        properties: {
          range: { type: 'number', default: 5, min: 1, max: 10, step: 0.5 },
          color: { type: 'color', default: '#FF0000' }
        }
      },
      {
        id: 'color-sensor',
        name: 'Color Sensor',
        description: 'Detects surface colors',
        icon: '👁️',
        type: 'sensor',
        sensorType: 'color',
        properties: {
          range: { type: 'number', default: 1, min: 0.5, max: 2, step: 0.1 },
          color: { type: 'color', default: '#00FF00' }
        }
      },
      {
        id: 'motor',
        name: 'Motor',
        description: 'Electric motor for driving wheels',
        icon: '🔄',
        type: 'motor',
        properties: {
          power: { type: 'number', default: 100, min: 50, max: 200, step: 10 },
          radius: { type: 'number', default: 0.1, min: 0.05, max: 0.2, step: 0.01 },
          length: { type: 'number', default: 0.2, min: 0.1, max: 0.4, step: 0.05 },
          color: { type: 'color', default: '#666666' }
        }
      },
      {
        id: 'robotic-arm',
        name: 'Robotic Arm',
        description: 'Articulated robotic arm',
        icon: '🦾',
        type: 'arm',
        properties: {
          length: { type: 'number', default: 0.5, min: 0.3, max: 1.5, step: 0.1 },
          segments: { type: 'number', default: 3, min: 1, max: 5, step: 1 },
          color: { type: 'color', default: '#999999' }
        }
      }
    ];

    // Display the components in the library
    this.renderComponentList(components);
    this.components = components;
    console.log('Component library initialized with', components.length, 'components');
  }
  
  renderComponentList(components) {
    const componentList = document.querySelector('.component-list');
    if (!componentList) return;
    
    // Clear existing components
    componentList.innerHTML = '';
    
    // Add components with better styling
    components.forEach(component => {
      const componentEl = document.createElement('div');
      componentEl.className = 'component';
      componentEl.setAttribute('draggable', 'true');
      componentEl.setAttribute('data-type', component.type);
      
      componentEl.innerHTML = `
        <div class="component-icon">${component.icon}</div>
        <div class="component-name">${component.name}</div>
      `;
      
      // Add click handler to show properties
      componentEl.addEventListener('click', () => {
        this.showComponentProperties(component.type);
      });
      
      componentList.appendChild(componentEl);
    });
  }
  
  initUI() {
    // Set up drag and drop for components
    this.setupDragAndDrop();
    
    // Set up properties panel
    this.setupPropertiesPanel();
  }
  
  setupDragAndDrop() {
    const components = document.querySelectorAll('.component');
    const simulationCanvas = document.getElementById('simulation-canvas');
    
    components.forEach(component => {
      component.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', component.getAttribute('data-type'));
      });
    });
    
    if (simulationCanvas) {
      simulationCanvas.addEventListener('dragover', (e) => {
        e.preventDefault(); // Allow drop
      });
      
      simulationCanvas.addEventListener('drop', (e) => {
        e.preventDefault();
        
        // Get component type
        const componentType = e.dataTransfer.getData('text/plain');
        
        // Calculate position relative to the canvas
        const rect = simulationCanvas.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        
        // Add component to the selected robot
        this.addComponentToRobot(componentType, x, y);
      });
    }
  }
  
  addComponentToRobot(componentType, x, y) {
    if (!this.selectedRobot) {
      console.error('No robot selected');
      return;
    }
    
    // Create a position based on the screen coordinates
    // This is a simple mapping - you might want to implement a more sophisticated raycasting approach
    const position = {
      x: x,
      y: 0.2, // Slightly above the robot chassis
      z: y
    };
    
    // Default configuration based on component type
    const config = {};
    const typeInfo = this.components.find(component => component.type === componentType);
    
    if (typeInfo) {
      Object.keys(typeInfo.properties).forEach(prop => {
        config[prop] = typeInfo.properties[prop].default;
      });
    }
    
    console.log(`Adding ${componentType} to robot at position:`, position);
    
    try {
      // Handle chassis differently - creates a new robot
      if (componentType === 'chassis') {
        const newRobotId = this.simulationManager.createRobot({
          width: config.width,
          height: config.height,
          length: config.length,
          color: this.hexToRgb(config.color),
          position: { x: position.x * 2, y: 0.25, z: position.z * 2 }
        });
        this.selectedRobot = newRobotId;
        console.log('Created new robot with ID:', newRobotId);
      } else {
        // Add component to existing robot
        const componentId = this.simulationManager.addComponent(
          this.selectedRobot,
          componentType === 'motor' ? 'wheel' : componentType, // Map motor to wheel for now
          position,
          { x: 0, y: 0, z: 0 },
          config
        );
        console.log(`Added ${componentType} with ID: ${componentId}`);
      }
      
      // Show properties for the new component
      this.showComponentProperties(componentType);
      
    } catch (error) {
      console.error('Error adding component:', error);
    }
  }
  
  setupPropertiesPanel() {
    const propertiesPanel = document.querySelector('#properties-panel .property-list');
    if (!propertiesPanel) return;
    
    // Add heading
    const heading = document.createElement('h3');
    heading.textContent = 'Component Properties';
    propertiesPanel.appendChild(heading);
    
    // Add empty state message
    const emptyState = document.createElement('p');
    emptyState.className = 'empty-state';
    emptyState.textContent = 'Select a component to edit its properties';
    propertiesPanel.appendChild(emptyState);
  }
  
  showComponentProperties(componentType) {
    const propertiesPanel = document.querySelector('#properties-panel .property-list');
    if (!propertiesPanel) return;
    
    // Clear existing properties
    propertiesPanel.innerHTML = '';
    
    // Add heading
    const heading = document.createElement('h3');
    heading.textContent = `${this.getComponentName(componentType)} Properties`;
    propertiesPanel.appendChild(heading);
    
    // Get properties for this component type
    const typeInfo = this.components.find(component => component.type === componentType);
    const properties = typeInfo ? typeInfo.properties : {};
    
    // Create form
    const form = document.createElement('form');
    form.className = 'properties-form';
    
    Object.keys(properties).forEach(property => {
      const formGroup = document.createElement('div');
      formGroup.className = 'form-group';
      
      const label = document.createElement('label');
      label.textContent = this.capitalizeFirstLetter(property);
      
      let input;
      
      switch (properties[property].type) {
        case 'number':
          input = document.createElement('input');
          input.type = 'range';
          input.min = properties[property].min;
          input.max = properties[property].max;
          input.step = properties[property].step;
          input.value = properties[property].default;
          
          // Add numeric display
          const valueDisplay = document.createElement('span');
          valueDisplay.className = 'value-display';
          valueDisplay.textContent = properties[property].default;
          
          input.addEventListener('input', () => {
            valueDisplay.textContent = input.value;
          });
          
          formGroup.appendChild(label);
          formGroup.appendChild(input);
          formGroup.appendChild(valueDisplay);
          break;
          
        case 'color':
          input = document.createElement('input');
          input.type = 'color';
          input.value = properties[property].default;
          
          formGroup.appendChild(label);
          formGroup.appendChild(input);
          break;
          
        case 'select':
          input = document.createElement('select');
          
          properties[property].options.forEach(option => {
            const optionEl = document.createElement('option');
            optionEl.value = option;
            optionEl.textContent = this.capitalizeFirstLetter(option);
            input.appendChild(optionEl);
          });
          
          input.value = properties[property].default;
          
          formGroup.appendChild(label);
          formGroup.appendChild(input);
          break;
          
        default:
          input = document.createElement('input');
          input.type = 'text';
          input.value = properties[property].default;
          
          formGroup.appendChild(label);
          formGroup.appendChild(input);
      }
      
      // Add property name as data attribute for later reference
      input.setAttribute('data-property', property);
      
      form.appendChild(formGroup);
    });
    
    // Add apply button
    const applyButton = document.createElement('button');
    applyButton.type = 'button';
    applyButton.className = 'apply-button';
    applyButton.textContent = 'Apply';
    
    applyButton.addEventListener('click', () => {
      this.applyComponentProperties(componentType, form);
    });
    
    form.appendChild(applyButton);
    propertiesPanel.appendChild(form);
  }
  
  applyComponentProperties(componentType, form) {
    // Gather all the form values
    const properties = {};
    
    form.querySelectorAll('input, select').forEach(input => {
      const propertyName = input.getAttribute('data-property');
      if (propertyName) {
        properties[propertyName] = input.value;
      }
    });
    
    console.log(`Applying ${componentType} properties:`, properties);
    
    // If we're working with a chassis, update the robot
    if (componentType === 'chassis' && this.selectedRobot) {
      const robot = this.simulationManager.robots.get(this.selectedRobot);
      if (robot) {
        // Update the chassis properties
        const chassis = robot.chassis;
        
        // Update dimensions
        if (properties.width) {
          chassis.scale.x = properties.width;
        }
        if (properties.height) {
          chassis.scale.y = properties.height;
        }
        if (properties.length) {
          chassis.scale.z = properties.length;
        }
        
        // Update color if provided
        if (properties.color) {
          chassis.material.color.set(properties.color);
        }
      }
    }
    // Other component updates would go here
  }
  
  getComponentName(componentType) {
    const typeInfo = this.components.find(component => component.type === componentType);
    return typeInfo ? typeInfo.name : '';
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
  
  capitalizeFirstLetter(string) {
    return string.charAt(0).toUpperCase() + string.slice(1);
  }
  
  // Select a specific robot
  selectRobot(robotId) {
    if (this.simulationManager.robots.has(robotId)) {
      this.selectedRobot = robotId;
      console.log(`Selected robot: ${robotId}`);
    }
  }
  
  // Get the IDs of all robots
  getRobotIds() {
    return Array.from(this.simulationManager.robots.keys());
  }
}
