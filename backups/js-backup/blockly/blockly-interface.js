export class BlocklyInterface {
  constructor(blocklyDivId) {
    this.blocklyDiv = document.getElementById(blocklyDivId);
    this.workspace = null;
    
    if (!this.blocklyDiv) {
      console.error(`Element with ID ${blocklyDivId} not found`);
      return;
    }
    
    // Make sure Blockly is loaded
    if (typeof Blockly === 'undefined') {
      console.error('Blockly is not loaded. Please include the Blockly library.');
      return;
    }
    
    // Add a brief timeout to ensure DOM is fully loaded
    setTimeout(() => this.init(), 100);
  }

  init() {
    console.log('Initializing Blockly workspace...');
    
    try {
      // Define custom robot blocks
      this.defineCustomBlocks();
      
      // Create the workspace
      this.workspace = Blockly.inject(this.blocklyDiv, {
        toolbox: this.createToolbox(),
        grid: {
          spacing: 20,
          length: 3,
          colour: '#ccc',
          snap: true
        },
        trashcan: true,
        zoom: {
          controls: true,
          wheel: true,
          startScale: 1.0,
          maxScale: 3,
          minScale: 0.3,
          scaleSpeed: 1.2
        },
        scrollbars: true
      });
      
      // Add change listener to update Python code
      this.workspace.addChangeListener(() => {
        this.updatePythonCode();
      });
      
      console.log('Blockly workspace initialized');
      
      // Add a test block to verify workspace is working
      this.addTestBlocks();
    } catch (error) {
      console.error('Error initializing Blockly:', error);
    }
  }

  defineCustomBlocks() {
    // Define a move robot block
    Blockly.Blocks['robot_move'] = {
      init: function() {
        this.appendDummyInput()
            .appendField("Move robot");
        this.appendValueInput("SPEED")
            .setCheck("Number")
            .appendField("speed");
        this.appendValueInput("DIRECTION")
            .setCheck("Number")
            .appendField("direction");
        this.setInputsInline(true);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setColour(230);
        this.setTooltip("Move the robot with the given speed and direction");
        this.setHelpUrl("");
      }
    };

    // Define code generator for the move robot block
    Blockly.Python['robot_move'] = function(block) {
      const speed = Blockly.Python.valueToCode(block, 'SPEED', Blockly.Python.ORDER_ATOMIC) || '0';
      const direction = Blockly.Python.valueToCode(block, 'DIRECTION', Blockly.Python.ORDER_ATOMIC) || '0';
      const code = `robot.move(${speed}, ${direction})\n`;
      return code;
    };

    // Define a read sensor block
    Blockly.Blocks['robot_sensor'] = {
      init: function() {
        this.appendDummyInput()
            .appendField("Read")
            .appendField(new Blockly.FieldDropdown([
              ["distance sensor", "DISTANCE"],
              ["light sensor", "LIGHT"],
              ["touch sensor", "TOUCH"]
            ]), "SENSOR_TYPE");
        this.setOutput(true, "Number");
        this.setColour(160);
        this.setTooltip("Read the value from a sensor");
        this.setHelpUrl("");
      }
    };

    // Define code generator for the sensor block
    Blockly.Python['robot_sensor'] = function(block) {
      const sensorType = block.getFieldValue('SENSOR_TYPE');
      let code;
      switch (sensorType) {
        case 'DISTANCE':
          code = 'robot.get_distance_sensor()';
          break;
        case 'LIGHT':
          code = 'robot.get_light_sensor()';
          break;
        case 'TOUCH':
          code = 'robot.get_touch_sensor()';
          break;
        default:
          code = '0';
      }
      return [code, Blockly.Python.ORDER_FUNCTION_CALL];
    };

    // Define a wait block
    Blockly.Blocks['robot_wait'] = {
      init: function() {
        this.appendValueInput("SECONDS")
            .setCheck("Number")
            .appendField("Wait");
        this.appendDummyInput()
            .appendField("seconds");
        this.setInputsInline(true);
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
        this.setColour(230);
        this.setTooltip("Wait for the specified number of seconds");
        this.setHelpUrl("");
      }
    };

    // Define code generator for the wait block
    Blockly.Python['robot_wait'] = function(block) {
      const seconds = Blockly.Python.valueToCode(block, 'SECONDS', Blockly.Python.ORDER_ATOMIC) || '1';
      const code = `robot.wait(${seconds})\n`;
      return code;
    };
  }

  createToolbox() {
    return {
      kind: 'categoryToolbox',
      contents: [
        {
          kind: 'category',
          name: 'Logic',
          colour: '#5C81A6',
          contents: [
            { kind: 'block', type: 'controls_if' },
            { kind: 'block', type: 'logic_compare' },
            { kind: 'block', type: 'logic_operation' },
            { kind: 'block', type: 'logic_negate' },
            { kind: 'block', type: 'logic_boolean' }
          ]
        },
        {
          kind: 'category',
          name: 'Loops',
          colour: '#5CA65C',
          contents: [
            { kind: 'block', type: 'controls_repeat_ext' },
            {
              kind: 'block',
              type: 'controls_repeat_ext',
              inputs: {
                TIMES: {
                  shadow: {
                    type: 'math_number',
                    fields: { NUM: 10 }
                  }
                }
              }
            },
            { kind: 'block', type: 'controls_whileUntil' },
            { kind: 'block', type: 'controls_for' }
          ]
        },
        {
          kind: 'category',
          name: 'Math',
          colour: '#5C68A6',
          contents: [
            { kind: 'block', type: 'math_number' },
            { kind: 'block', type: 'math_arithmetic' },
            { kind: 'block', type: 'math_single' },
            { kind: 'block', type: 'math_random_int' }
          ]
        },
        {
          kind: 'category',
          name: 'Robot',
          colour: '#A65C81',
          contents: [
            { 
              kind: 'block', 
              type: 'robot_move',
              inputs: {
                SPEED: {
                  shadow: {
                    type: 'math_number',
                    fields: { NUM: 0.5 }
                  }
                },
                DIRECTION: {
                  shadow: {
                    type: 'math_number',
                    fields: { NUM: 0 }
                  }
                }
              }
            },
            { 
              kind: 'block', 
              type: 'robot_wait',
              inputs: {
                SECONDS: {
                  shadow: {
                    type: 'math_number',
                    fields: { NUM: 1 }
                  }
                }
              }
            },
            { kind: 'block', type: 'robot_sensor' }
          ]
        },
        {
          kind: 'category',
          name: 'Variables',
          custom: 'VARIABLE',
          colour: '#A6745C'
        },
        {
          kind: 'category',
          name: 'Functions',
          custom: 'PROCEDURE',
          colour: '#995BA5'
        }
      ]
    };
  }

  addTestBlocks() {
    // Add some test blocks to the workspace
    try {
      // A simple program that moves the robot forward and backward
      const xmlText = `
        <xml xmlns="https://developers.google.com/blockly/xml">
          <block type="robot_move" x="20" y="20">
            <value name="SPEED">
              <shadow type="math_number">
                <field name="NUM">0.5</field>
              </shadow>
            </value>
            <value name="DIRECTION">
              <shadow type="math_number">
                <field name="NUM">0</field>
              </shadow>
            </value>
            <next>
              <block type="robot_wait">
                <value name="SECONDS">
                  <shadow type="math_number">
                    <field name="NUM">2</field>
                  </shadow>
                </value>
                <next>
                  <block type="robot_move">
                    <value name="SPEED">
                      <shadow type="math_number">
                        <field name="NUM">-0.5</field>
                      </shadow>
                    </value>
                    <value name="DIRECTION">
                      <shadow type="math_number">
                        <field name="NUM">0</field>
                      </shadow>
                    </value>
                  </block>
                </next>
              </block>
            </next>
          </block>
        </xml>
      `;
      
      // Updated to use the new recommended method
      const xml = Blockly.utils.xml.textToDom(xmlText);
      Blockly.Xml.domToWorkspace(xml, this.workspace);
    } catch (e) {
      console.error('Error adding test blocks:', e);
    }
  }


  updatePythonCode() {
    try {
      const code = Blockly.Python.workspaceToCode(this.workspace);
      const pythonCodeElement = document.getElementById('python-code');
      if (pythonCodeElement) {
        pythonCodeElement.value = code;
      }
    } catch (e) {
      console.error('Error generating Python code:', e);
    }
  }

  getPythonCode() {
    return document.getElementById('python-code')?.value || 
           Blockly.Python.workspaceToCode(this.workspace);
  }

  clear() {
    if (this.workspace) {
      this.workspace.clear();
    }
  }
}