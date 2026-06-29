/**
 * Properties Panel Component
 * Displays and allows editing of selected robot part properties
 */

import React, { useState, useEffect } from 'react';
import { RobotPart, PartType } from '../../services/adapters/BackendAdapter';
import { PartDefinition, ParameterDefinition } from '../../services/interfaces/IRobotBuilderService';
// Temporarily disabled ServiceRegistry to fix compilation
// import { serviceRegistry } from '../../services/ServiceRegistry';
import {
  XMarkIcon,
  CheckIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon
} from '@heroicons/react/24/outline';

interface PropertiesPanelProps {
  selectedPart: RobotPart | null;
  onPartUpdate: (partId: string, updates: Partial<RobotPart>) => void;
  onClose: () => void;
  readonly?: boolean;
}

interface ParameterInputProps {
  parameter: ParameterDefinition;
  value: any;
  onChange: (value: any) => void;
  error?: string;
  readonly?: boolean;
}

const ParameterInput: React.FC<ParameterInputProps> = ({
  parameter,
  value,
  onChange,
  error,
  readonly = false
}) => {
  const handleChange = (newValue: any) => {
    if (readonly) return;
    onChange(newValue);
  };

  const renderInput = () => {
    switch (parameter.type) {
      case 'number':
        return (
          <input
            type="number"
            value={value || parameter.defaultValue || 0}
            onChange={(e) => handleChange(Number(e.target.value))}
            min={parameter.constraints?.min}
            max={parameter.constraints?.max}
            step={parameter.constraints?.step || 0.1}
            className={`parameter-input ${error ? 'error' : ''}`}
            disabled={readonly}
          />
        );

      case 'string':
        return (
          <input
            type="text"
            value={value || parameter.defaultValue || ''}
            onChange={(e) => handleChange(e.target.value)}
            maxLength={parameter.constraints?.maxLength}
            className={`parameter-input ${error ? 'error' : ''}`}
            disabled={readonly}
          />
        );

      case 'boolean':
        return (
          <input
            type="checkbox"
            checked={value !== undefined ? value : parameter.defaultValue}
            onChange={(e) => handleChange(e.target.checked)}
            className={`parameter-checkbox ${error ? 'error' : ''}`}
            disabled={readonly}
          />
        );

      case 'select':
        return (
          <select
            value={value || parameter.defaultValue}
            onChange={(e) => handleChange(e.target.value)}
            className={`parameter-select ${error ? 'error' : ''}`}
            disabled={readonly}
          >
            {parameter.constraints?.options?.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        );

      case 'color':
        return (
          <input
            type="color"
            value={value || parameter.defaultValue || '#000000'}
            onChange={(e) => handleChange(e.target.value)}
            className={`parameter-color ${error ? 'error' : ''}`}
            disabled={readonly}
          />
        );

      case 'range':
        return (
          <div className="parameter-range-container">
            <input
              type="range"
              value={value || parameter.defaultValue || 0}
              onChange={(e) => handleChange(Number(e.target.value))}
              min={parameter.constraints?.min || 0}
              max={parameter.constraints?.max || 100}
              step={parameter.constraints?.step || 1}
              className={`parameter-range ${error ? 'error' : ''}`}
              disabled={readonly}
            />
            <span className="range-value">
              {value || parameter.defaultValue || 0}
              {parameter.unit && ` ${parameter.unit}`}
            </span>
          </div>
        );

      default:
        return (
          <input
            type="text"
            value={value || parameter.defaultValue || ''}
            onChange={(e) => handleChange(e.target.value)}
            className={`parameter-input ${error ? 'error' : ''}`}
            disabled={readonly}
          />
        );
    }
  };

  return (
    <div className="parameter-group">
      <label className="parameter-label">
        {parameter.label}
        {parameter.required && <span className="required">*</span>}
        {parameter.unit && <span className="unit">({parameter.unit})</span>}
      </label>

      {parameter.description && (
        <div className="parameter-description">
          <InformationCircleIcon className="w-4 h-4" />
          {parameter.description}
        </div>
      )}

      <div className="parameter-input-container">
        {renderInput()}
        {error && (
          <div className="parameter-error">
            <ExclamationTriangleIcon className="w-4 h-4" />
            {error}
          </div>
        )}
      </div>
    </div>
  );
};

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  selectedPart,
  onPartUpdate,
  onClose,
  readonly = false
}) => {
  const [partDefinition, setPartDefinition] = useState<PartDefinition | null>(null);
  const [parameters, setParameters] = useState<Record<string, any>>({});
  const [parameterErrors, setParameterErrors] = useState<Record<string, string>>({});
  const [hasChanges, setHasChanges] = useState(false);
  const [loading, setLoading] = useState(false);

  // Load part definition when selected part changes
  useEffect(() => {
    if (selectedPart) {
      loadPartDefinition(selectedPart.type);
      setParameters(selectedPart.parameters || {});
      setParameterErrors({});
      setHasChanges(false);
    }
  }, [selectedPart]);

  const loadPartDefinition = async (partType: PartType) => {
    setLoading(true);
    try {
      // Mock service for now - return empty part library
      // const robotBuilderService = serviceRegistry.getRobotBuilderService();
      // const partLibrary = await robotBuilderService.getPartLibrary();
      const partLibrary: PartDefinition[] = [];
      const definition = partLibrary.find((p: PartDefinition) => p.type === partType);
      setPartDefinition(definition || null);
    } catch (error) {
      console.warn('Could not load part definition:', error);
      setPartDefinition(null);
    } finally {
      setLoading(false);
    }
  };

  const handleParameterChange = (parameterName: string, value: any) => {
    const newParameters = { ...parameters, [parameterName]: value };
    setParameters(newParameters);
    setHasChanges(true);

    // Clear error for this parameter
    if (parameterErrors[parameterName]) {
      setParameterErrors(prev => {
        const { [parameterName]: removed, ...rest } = prev;
        return rest;
      });
    }

    // Validate parameter
    if (partDefinition) {
      const paramDef = partDefinition.parameterDefinitions.find(p => p.name === parameterName);
      if (paramDef) {
        const error = validateParameter(paramDef, value);
        if (error) {
          setParameterErrors(prev => ({ ...prev, [parameterName]: error }));
        }
      }
    }
  };

  const validateParameter = (paramDef: ParameterDefinition, value: any): string | null => {
    if (paramDef.required && (value === undefined || value === null || value === '')) {
      return 'This field is required';
    }

    if (paramDef.type === 'number' && typeof value === 'number') {
      if (paramDef.constraints?.min !== undefined && value < paramDef.constraints.min) {
        return `Value must be at least ${paramDef.constraints.min}`;
      }
      if (paramDef.constraints?.max !== undefined && value > paramDef.constraints.max) {
        return `Value must be at most ${paramDef.constraints.max}`;
      }
    }

    if (paramDef.type === 'string' && typeof value === 'string') {
      if (paramDef.constraints?.minLength && value.length < paramDef.constraints.minLength) {
        return `Must be at least ${paramDef.constraints.minLength} characters`;
      }
      if (paramDef.constraints?.maxLength && value.length > paramDef.constraints.maxLength) {
        return `Must be at most ${paramDef.constraints.maxLength} characters`;
      }
    }

    return null;
  };

  const validateAllParameters = (): boolean => {
    if (!partDefinition) return true;

    const errors: Record<string, string> = {};
    let isValid = true;

    partDefinition.parameterDefinitions.forEach(paramDef => {
      const value = parameters[paramDef.name];
      const error = validateParameter(paramDef, value);
      if (error) {
        errors[paramDef.name] = error;
        isValid = false;
      }
    });

    setParameterErrors(errors);
    return isValid;
  };

  const handleSave = () => {
    if (!selectedPart || readonly) return;

    if (validateAllParameters()) {
      onPartUpdate(selectedPart.id, {
        parameters,
        name: parameters.name || selectedPart.name
      });
      setHasChanges(false);
    }
  };

  const handleReset = () => {
    if (selectedPart) {
      setParameters(selectedPart.parameters || {});
      setParameterErrors({});
      setHasChanges(false);
    }
  };

  if (!selectedPart) {
    return (
      <div className="properties-panel empty">
        <div className="panel-header">
          <h3>Properties</h3>
        </div>
        <div className="panel-content">
          <div className="empty-state">
            <InformationCircleIcon className="w-12 h-12" />
            <p>Select a part to view its properties</p>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="properties-panel loading">
        <div className="panel-header">
          <h3>Properties</h3>
          <button className="close-btn" onClick={onClose}>
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>
        <div className="panel-content">
          <div className="loading-state">
            <div className="loading-spinner"></div>
            <p>Loading properties...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="properties-panel">
      <div className="panel-header">
        <div className="panel-title">
          <h3>Properties</h3>
          <span className="part-type">{selectedPart.type}</span>
        </div>
        <button className="close-btn" onClick={onClose}>
          <XMarkIcon className="w-5 h-5" />
        </button>
      </div>

      <div className="panel-content">
        {/* Part Info */}
        <div className="part-info-section">
          <div className="part-icon">
            {getPartTypeIcon(selectedPart.type)}
          </div>
          <div className="part-details">
            <h4>{selectedPart.name}</h4>
            <p>ID: {selectedPart.id}</p>
            <p>Position: ({selectedPart.position.x}, {selectedPart.position.y})</p>
          </div>
        </div>

        {/* Parameters */}
        {partDefinition?.parameterDefinitions && partDefinition.parameterDefinitions.length > 0 ? (
          <div className="parameters-section">
            <h4>Parameters</h4>
            <div className="parameters-list">
              {partDefinition.parameterDefinitions.map(paramDef => (
                <ParameterInput
                  key={paramDef.name}
                  parameter={paramDef}
                  value={parameters[paramDef.name]}
                  onChange={(value) => handleParameterChange(paramDef.name, value)}
                  error={parameterErrors[paramDef.name]}
                  readonly={readonly}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="no-parameters">
            <p>This part has no configurable parameters.</p>
          </div>
        )}

        {/* Constraints */}
        {partDefinition?.constraints && (
          <div className="constraints-section">
            <h4>Constraints</h4>
            <div className="constraints-list">
              <div className="constraint-item">
                <label>Max Connections:</label>
                <span>{partDefinition.constraints.maxConnections || 'Unlimited'}</span>
              </div>
              <div className="constraint-item">
                <label>Compatible Types:</label>
                <span>{partDefinition.constraints.compatibleTypes?.length || 0} types</span>
              </div>
              {partDefinition.constraints.dependencies && partDefinition.constraints.dependencies.length > 0 && (
                <div className="constraint-item">
                  <label>Dependencies:</label>
                  <span>{partDefinition.constraints.dependencies.join(', ')}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Part Specifications */}
        {partDefinition && (
          <div className="specifications-section">
            <h4>Specifications</h4>
            <div className="specs-list">
              <div className="spec-item">
                <label>Cost:</label>
                <span>${partDefinition.cost}</span>
              </div>
              <div className="spec-item">
                <label>Weight:</label>
                <span>{partDefinition.weight}kg</span>
              </div>
              <div className="spec-item">
                <label>Dimensions:</label>
                <span>{partDefinition.dimensions.width}×{partDefinition.dimensions.height}×{partDefinition.dimensions.depth}mm</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Actions */}
      {!readonly && (
        <div className="panel-actions">
          <button
            className="btn btn-secondary"
            onClick={handleReset}
            disabled={!hasChanges}
          >
            Reset
          </button>
          <button
            className="btn btn-primary"
            onClick={handleSave}
            disabled={!hasChanges || Object.keys(parameterErrors).length > 0}
          >
            <CheckIcon className="w-4 h-4" />
            Save Changes
          </button>
        </div>
      )}

      {hasChanges && (
        <div className="unsaved-changes-indicator">
          <ExclamationTriangleIcon className="w-4 h-4" />
          You have unsaved changes
        </div>
      )}
    </div>
  );
};

// Helper function to get part type icon
function getPartTypeIcon(partType: PartType): string {
  const iconMap = {
    [PartType.CHASSIS]: '⚙️',
    [PartType.WHEEL]: '⭕',
    [PartType.MOTOR]: '🔧',
    [PartType.SENSOR_ULTRASONIC]: '📡',
    [PartType.SENSOR_CAMERA]: '📷',
    [PartType.SENSOR_LIDAR]: '🎯',
    [PartType.SENSOR_IMU]: '📐',
    [PartType.CONTROLLER]: '💻',
    [PartType.BATTERY]: '🔋',
    [PartType.ARM]: '🦾',
    [PartType.GRIPPER]: '🤏',
  };
  return iconMap[partType] || '❓';
}

export default PropertiesPanel;