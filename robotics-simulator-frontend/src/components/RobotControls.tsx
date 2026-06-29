import React, { useState, useEffect } from 'react';
import { ControlInput } from '../types/Robot';

interface RobotControlsProps {
  robotId: string;
  onControlChange: (robotId: string, controls: ControlInput) => void;
  disabled?: boolean;
}

const RobotControls: React.FC<RobotControlsProps> = ({ 
  robotId, 
  onControlChange, 
  disabled = false 
}) => {
  const [controls, setControls] = useState<ControlInput>({
    forward: 0,
    turn: 0
  });

  const [keyStates, setKeyStates] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (disabled) return;
      
      setKeyStates(prev => ({ ...prev, [event.key.toLowerCase()]: true }));
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (disabled) return;
      
      setKeyStates(prev => ({ ...prev, [event.key.toLowerCase()]: false }));
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [disabled]);

  useEffect(() => {
    let forward = 0;
    let turn = 0;

    // WASD or Arrow key controls
    if (keyStates['w'] || keyStates['arrowup']) forward += 1;
    if (keyStates['s'] || keyStates['arrowdown']) forward -= 1;
    if (keyStates['a'] || keyStates['arrowleft']) turn -= 1;
    if (keyStates['d'] || keyStates['arrowright']) turn += 1;

    const newControls = { forward, turn };
    
    if (newControls.forward !== controls.forward || newControls.turn !== controls.turn) {
      setControls(newControls);
      onControlChange(robotId, newControls);
    }
  }, [keyStates, controls, robotId, onControlChange]);

  const handleSliderChange = (type: 'forward' | 'turn', value: number) => {
    const newControls = { ...controls, [type]: value };
    setControls(newControls);
    onControlChange(robotId, newControls);
  };

  const stopRobot = () => {
    const stopControls = { forward: 0, turn: 0 };
    setControls(stopControls);
    onControlChange(robotId, stopControls);
  };

  return (
    <div style={{ 
      padding: '20px', 
      border: '1px solid #ccc', 
      borderRadius: '8px',
      backgroundColor: '#f9f9f9',
      margin: '10px 0'
    }}>
      <h3>Robot Controls - {robotId}</h3>
      
      {/* Keyboard Instructions */}
      <div style={{ marginBottom: '15px', fontSize: '14px', color: '#666' }}>
        <strong>Keyboard:</strong> WASD or Arrow Keys
      </div>

      {/* Manual Controls */}
      <div style={{ display: 'grid', gap: '15px' }}>
        <div>
          <label>
            Forward/Backward: {controls.forward.toFixed(2)}
          </label>
          <input
            type="range"
            min="-1"
            max="1"
            step="0.1"
            value={controls.forward}
            onChange={(e) => handleSliderChange('forward', parseFloat(e.target.value))}
            disabled={disabled}
            style={{ width: '100%', margin: '5px 0' }}
          />
        </div>

        <div>
          <label>
            Turn Left/Right: {controls.turn.toFixed(2)}
          </label>
          <input
            type="range"
            min="-1"
            max="1"
            step="0.1"
            value={controls.turn}
            onChange={(e) => handleSliderChange('turn', parseFloat(e.target.value))}
            disabled={disabled}
            style={{ width: '100%', margin: '5px 0' }}
          />
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={stopRobot}
            disabled={disabled}
            style={{
              padding: '10px 20px',
              backgroundColor: '#f44336',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: disabled ? 'not-allowed' : 'pointer'
            }}
          >
            STOP
          </button>

          <button
            onClick={() => handleSliderChange('forward', 1)}
            disabled={disabled}
            style={{
              padding: '10px 20px',
              backgroundColor: '#4CAF50',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: disabled ? 'not-allowed' : 'pointer'
            }}
          >
            Full Forward
          </button>

          <button
            onClick={() => handleSliderChange('forward', -1)}
            disabled={disabled}
            style={{
              padding: '10px 20px',
              backgroundColor: '#2196F3',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: disabled ? 'not-allowed' : 'pointer'
            }}
          >
            Full Reverse
          </button>
        </div>
      </div>

      {/* Control Status */}
      <div style={{ marginTop: '15px', fontSize: '12px', color: '#888' }}>
        Status: {disabled ? 'Disabled' : 'Active'} | 
        Forward: {controls.forward > 0 ? 'Forward' : controls.forward < 0 ? 'Reverse' : 'Stop'} | 
        Turn: {controls.turn > 0 ? 'Right' : controls.turn < 0 ? 'Left' : 'Straight'}
      </div>
    </div>
  );
};

export default RobotControls;
