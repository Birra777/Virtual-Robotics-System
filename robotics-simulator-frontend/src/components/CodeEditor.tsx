import React, { useState, useRef, useEffect } from "react";
import "./CodeEditor.css";

interface CodeEditorProps {
  onExecute: (code: string) => void;
  onStop: () => void;
  isRunning: boolean;
  defaultCode?: string;
}

const STARTER_CODE = `# Move robot forward
robot.forward(0.5)
time.sleep(2)
robot.stop()

# Turn in square pattern
for i in range(4):
    robot.forward(1.0)
    time.sleep(1)
    robot.turn_right(90)
    time.sleep(0.5)

robot.stop()
print("Done!")
`;

export const CodeEditor: React.FC<CodeEditorProps> = ({
  onExecute,
  onStop,
  isRunning,
  defaultCode = STARTER_CODE,
}) => {
  const [code, setCode] = useState(defaultCode);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const insertTemplate = (template: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const newCode = code.substring(0, start) + template + code.substring(end);
    setCode(newCode);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + template.length,
        start + template.length,
      );
    }, 0);
  };

  return (
    <div className="code-editor-container">
      <div className="code-editor-header">
        <span className="editor-title">PYTHON CODE EDITOR</span>
        <div className="editor-actions">
          <button
            onClick={() => onExecute(code)}
            disabled={isRunning}
            className={`btn-editor ${isRunning ? "disabled" : "success"}`}
          >
            {isRunning ? "RUNNING..." : "RUN CODE"}
          </button>
          <button
            onClick={onStop}
            disabled={!isRunning}
            className={`btn-editor ${!isRunning ? "disabled" : "danger"}`}
          >
            STOP
          </button>
          <button
            onClick={() => setCode(STARTER_CODE)}
            className="btn-editor secondary"
          >
            RESET
          </button>
        </div>
      </div>

      <div className="code-editor-toolbar">
        <span className="toolbar-label">QUICK INSERT:</span>
        <button
          onClick={() => insertTemplate("robot.forward(1.0)\n")}
          className="toolbar-btn"
        >
          Forward
        </button>
        <button
          onClick={() => insertTemplate("robot.backward(1.0)\n")}
          className="toolbar-btn"
        >
          Backward
        </button>
        <button
          onClick={() => insertTemplate("robot.turn_left(90)\n")}
          className="toolbar-btn"
        >
          Turn Left
        </button>
        <button
          onClick={() => insertTemplate("robot.turn_right(90)\n")}
          className="toolbar-btn"
        >
          Turn Right
        </button>
        <button
          onClick={() => insertTemplate("robot.stop()\n")}
          className="toolbar-btn"
        >
          Stop
        </button>
        <button
          onClick={() => insertTemplate("time.sleep(1)\n")}
          className="toolbar-btn"
        >
          Wait 1s
        </button>
      </div>

      <textarea
        ref={textareaRef}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        spellCheck={false}
        className="code-editor-textarea"
        placeholder="WRITE YOUR PYTHON CODE HERE..."
      />

      <div className="code-editor-footer">
        <details className="command-details">
          <summary className="command-summary">▸ AVAILABLE COMMANDS</summary>
          <div className="command-list">
            <code className="command-item">robot.forward(speed)</code>{" "}
            <span className="command-desc">- MOVE FORWARD (0.0-1.0)</span>
            <br />
            <code className="command-item">robot.backward(speed)</code>{" "}
            <span className="command-desc">- MOVE BACKWARD</span>
            <br />
            <code className="command-item">robot.turn_left(degrees)</code>{" "}
            <span className="command-desc">- TURN LEFT</span>
            <br />
            <code className="command-item">robot.turn_right(degrees)</code>{" "}
            <span className="command-desc">- TURN RIGHT</span>
            <br />
            <code className="command-item">robot.stop()</code>{" "}
            <span className="command-desc">- STOP MOVEMENT</span>
            <br />
            <code className="command-item">time.sleep(seconds)</code>{" "}
            <span className="command-desc">- WAIT</span>
            <br />
            <code className="command-item">print(message)</code>{" "}
            <span className="command-desc">- PRINT OUTPUT</span>
          </div>
        </details>
      </div>
    </div>
  );
};

const templateButtonStyle: React.CSSProperties = {
  padding: "4px 8px",
  background: "#444",
  color: "#fff",
  border: "none",
  borderRadius: "3px",
  cursor: "pointer",
  fontSize: "12px",
};
