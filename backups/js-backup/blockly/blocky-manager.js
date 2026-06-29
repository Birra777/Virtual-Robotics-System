export class BlocklyInterface {
    constructor(blocklyDivId) {
      this.blocklyDiv = document.getElementById(blocklyDivId);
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
        }
      });
    }
  
    createToolbox() {
      return {
        kind: 'categoryToolbox',
        contents: [
          {
            kind: 'category',
            name: 'Logic',
            colour: '%{BKY_LOGIC_HUE}',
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
            colour: '%{BKY_LOOPS_HUE}',
            contents: [
              { kind: 'block', type: 'controls_repeat_ext' },
              { kind: 'block', type: 'controls_whileUntil' },
              { kind: 'block', type: 'controls_for' }
            ]
          }
        ]
      };
    }
  
    getPythonCode() {
      return Blockly.Python.workspaceToCode(this.workspace);
    }
  
    clear() {
      this.workspace.clear();
    }
  }