/**
 * Constraint Validator Component
 * Validates robot design constraints and provides feedback
 */

import React, { useMemo } from 'react';
import { RobotDesign, RobotPart, Connection } from '../../services/adapters/BackendAdapter';
import { PartDefinition, ValidationResult, ConstraintViolation } from '../../services/interfaces/IRobotBuilderService';
// Temporarily disabled ServiceRegistry to fix compilation
// import { serviceRegistry } from '../../services/ServiceRegistry';
import {
  CheckCircleIcon,
  ExclamationTriangleIcon,
  XCircleIcon,
  InformationCircleIcon,
  ChevronDownIcon,
  ChevronRightIcon
} from '@heroicons/react/24/outline';

interface ConstraintValidatorProps {
  robotDesign: RobotDesign;
  partLibrary?: PartDefinition[];
  onValidationChange?: (isValid: boolean, violations: ConstraintViolation[]) => void;
  showDetails?: boolean;
  className?: string;
}

interface ValidationSectionProps {
  title: string;
  violations: ConstraintViolation[];
  icon: React.ReactNode;
  isExpanded: boolean;
  onToggle: () => void;
}

const ValidationSection: React.FC<ValidationSectionProps> = ({
  title,
  violations,
  icon,
  isExpanded,
  onToggle
}) => {
  const severityColor = {
    error: 'text-red-600',
    warning: 'text-yellow-600',
    info: 'text-blue-600'
  };

  const getSeverityIcon = (severity: 'error' | 'warning' | 'info') => {
    switch (severity) {
      case 'error': return <XCircleIcon className="w-4 h-4" />;
      case 'warning': return <ExclamationTriangleIcon className="w-4 h-4" />;
      case 'info': return <InformationCircleIcon className="w-4 h-4" />;
    }
  };

  return (
    <div className="validation-section">
      <div
        className="validation-section-header"
        onClick={onToggle}
      >
        <div className="section-icon">{icon}</div>
        <span className="section-title">{title}</span>
        <span className="violation-count">
          {violations.length > 0 ? `(${violations.length})` : ''}
        </span>
        <div className="expand-icon">
          {isExpanded ? <ChevronDownIcon className="w-4 h-4" /> : <ChevronRightIcon className="w-4 h-4" />}
        </div>
      </div>

      {isExpanded && violations.length > 0 && (
        <div className="validation-violations">
          {violations.map((violation, index) => (
            <div key={index} className={`violation-item ${violation.severity}`}>
              <div className="violation-icon">
                {getSeverityIcon(violation.severity)}
              </div>
              <div className="violation-content">
                <div className="violation-message">{violation.message}</div>
                {violation.suggestion && (
                  <div className="violation-suggestion">
                    💡 {violation.suggestion}
                  </div>
                )}
                {violation.affectedParts && violation.affectedParts.length > 0 && (
                  <div className="affected-parts">
                    Affected parts: {violation.affectedParts.join(', ')}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ConstraintValidator: React.FC<ConstraintValidatorProps> = ({
  robotDesign,
  partLibrary = [],
  onValidationChange,
  showDetails = true,
  className = ''
}) => {
  const [expandedSections, setExpandedSections] = React.useState<Set<string>>(
    new Set(['errors', 'warnings'])
  );

  // Perform comprehensive validation
  const validationResult = useMemo(() => {
    return validateRobotDesign(robotDesign, partLibrary);
  }, [robotDesign, partLibrary]);

  // Notify parent of validation changes
  React.useEffect(() => {
    const errors = validationResult.violations.filter(v => v.severity === 'error');
    onValidationChange?.(errors.length === 0, validationResult.violations);
  }, [validationResult, onValidationChange]);

  // Group violations by severity
  const violationsBySeverity = validationResult.violations.reduce((acc, violation) => {
    if (!acc[violation.severity]) {
      acc[violation.severity] = [];
    }
    acc[violation.severity].push(violation);
    return acc;
  }, {} as Record<string, ConstraintViolation[]>);

  const toggleSection = (sectionId: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(sectionId)) {
      newExpanded.delete(sectionId);
    } else {
      newExpanded.add(sectionId);
    }
    setExpandedSections(newExpanded);
  };

  const overallStatus = validationResult.violations.some(v => v.severity === 'error')
    ? 'error'
    : validationResult.violations.some(v => v.severity === 'warning')
    ? 'warning'
    : 'success';

  const getStatusIcon = () => {
    switch (overallStatus) {
      case 'success': return <CheckCircleIcon className="w-5 h-5 text-green-600" />;
      case 'warning': return <ExclamationTriangleIcon className="w-5 h-5 text-yellow-600" />;
      case 'error': return <XCircleIcon className="w-5 h-5 text-red-600" />;
    }
  };

  const getStatusText = () => {
    const errorCount = violationsBySeverity.error?.length || 0;
    const warningCount = violationsBySeverity.warning?.length || 0;
    const infoCount = violationsBySeverity.info?.length || 0;

    if (errorCount > 0) {
      return `${errorCount} error${errorCount > 1 ? 's' : ''} found`;
    } else if (warningCount > 0) {
      return `${warningCount} warning${warningCount > 1 ? 's' : ''} found`;
    } else if (infoCount > 0 && robotDesign.parts.length === 0) {
      return 'Ready to build';
    } else {
      return 'Robot design is valid';
    }
  };

  return (
    <div className={`constraint-validator ${className}`}>
      <div className="validator-header">
        <div className="status-indicator">
          {getStatusIcon()}
          <span className={`status-text ${overallStatus}`}>
            {getStatusText()}
          </span>
        </div>

        <div className="validation-summary">
          <span className="total-parts">
            {robotDesign.parts.length} parts, {robotDesign.connections.length} connections
          </span>
        </div>
      </div>

      {showDetails && validationResult.violations.length > 0 && (
        <div className="validation-details">
          {violationsBySeverity.error && violationsBySeverity.error.length > 0 && (
            <ValidationSection
              title="Errors"
              violations={violationsBySeverity.error}
              icon={<XCircleIcon className="w-5 h-5 text-red-600" />}
              isExpanded={expandedSections.has('errors')}
              onToggle={() => toggleSection('errors')}
            />
          )}

          {violationsBySeverity.warning && violationsBySeverity.warning.length > 0 && (
            <ValidationSection
              title="Warnings"
              violations={violationsBySeverity.warning}
              icon={<ExclamationTriangleIcon className="w-5 h-5 text-yellow-600" />}
              isExpanded={expandedSections.has('warnings')}
              onToggle={() => toggleSection('warnings')}
            />
          )}

          {violationsBySeverity.info && violationsBySeverity.info.length > 0 && (
            <ValidationSection
              title="Suggestions"
              violations={violationsBySeverity.info}
              icon={<InformationCircleIcon className="w-5 h-5 text-blue-600" />}
              isExpanded={expandedSections.has('info')}
              onToggle={() => toggleSection('info')}
            />
          )}
        </div>
      )}

      {validationResult.violations.length === 0 && showDetails && (
        <div className="validation-success">
          <CheckCircleIcon className="w-8 h-8 text-green-600" />
          <p>Your robot design meets all requirements!</p>
          <div className="success-details">
            <div className="metric">
              <span className="metric-label">Total Cost:</span>
              <span className="metric-value">${calculateTotalCost(robotDesign, partLibrary)}</span>
            </div>
            <div className="metric">
              <span className="metric-label">Total Weight:</span>
              <span className="metric-value">{calculateTotalWeight(robotDesign, partLibrary)}kg</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Core validation function
function validateRobotDesign(robotDesign: RobotDesign, partLibrary: PartDefinition[]): ValidationResult {
  const violations: ConstraintViolation[] = [];

  // Basic design validation - only show error if user has tried to add parts
  if (robotDesign.parts.length === 0) {
    violations.push({
      type: 'missing_parts',
      severity: 'info',
      message: 'Add parts to see your robot here',
      suggestion: 'Drag parts from the library to the canvas to begin building'
    });
    return { isValid: true, violations, errors: [], warnings: [] };
  }

  // Check for required parts
  const hasController = robotDesign.parts.some(part => part.type === 'controller');
  if (!hasController) {
    violations.push({
      type: 'missing_controller',
      severity: 'error',
      message: 'Robot must have at least one controller',
      suggestion: 'Add a microcontroller or similar control unit',
      affectedParts: []
    });
  }

  const hasPowerSource = robotDesign.parts.some(part => part.type === 'battery');
  if (!hasPowerSource) {
    violations.push({
      type: 'missing_power',
      severity: 'warning',
      message: 'Robot should have a power source',
      suggestion: 'Add a battery or power supply unit',
      affectedParts: []
    });
  }

  // Validate each part
  robotDesign.parts.forEach(part => {
    const partDef = partLibrary.find(def => def.type === part.type);
    if (!partDef) {
      violations.push({
        type: 'unknown_part',
        severity: 'warning',
        message: `Part definition not found for ${part.type}`,
        affectedParts: [part.name]
      });
      return;
    }

    // Check connections count
    const connectionCount = robotDesign.connections.filter(
      conn => conn.fromPartId === part.id || conn.toPartId === part.id
    ).length;

    if (partDef.constraints.maxConnections && connectionCount > partDef.constraints.maxConnections) {
      violations.push({
        type: 'max_connections_exceeded',
        severity: 'error',
        message: `${part.name} has too many connections (${connectionCount}/${partDef.constraints.maxConnections})`,
        suggestion: 'Remove some connections or use a part with higher connection capacity',
        affectedParts: [part.name]
      });
    }

    // Check parameter constraints
    if (partDef.parameterDefinitions) {
      partDef.parameterDefinitions.forEach(paramDef => {
        const value = part.parameters?.[paramDef.name];

        if (paramDef.required && (value === undefined || value === null || value === '')) {
          violations.push({
            type: 'missing_parameter',
            severity: 'error',
            message: `${part.name}: Required parameter '${paramDef.label}' is missing`,
            affectedParts: [part.name]
          });
        }

        if (value !== undefined && paramDef.constraints) {
          if (paramDef.type === 'number' && typeof value === 'number') {
            if (paramDef.constraints.min !== undefined && value < paramDef.constraints.min) {
              violations.push({
                type: 'parameter_constraint',
                severity: 'error',
                message: `${part.name}: ${paramDef.label} (${value}) is below minimum (${paramDef.constraints.min})`,
                affectedParts: [part.name]
              });
            }
            if (paramDef.constraints.max !== undefined && value > paramDef.constraints.max) {
              violations.push({
                type: 'parameter_constraint',
                severity: 'error',
                message: `${part.name}: ${paramDef.label} (${value}) is above maximum (${paramDef.constraints.max})`,
                affectedParts: [part.name]
              });
            }
          }
        }
      });
    }

    // Check dependencies
    if (partDef.constraints.dependencies) {
      partDef.constraints.dependencies.forEach(requiredType => {
        const hasDependency = robotDesign.parts.some(p => p.type === requiredType);
        if (!hasDependency) {
          violations.push({
            type: 'missing_dependency',
            severity: 'error',
            message: `${part.name} requires a ${requiredType} to function`,
            suggestion: `Add a ${requiredType} to your robot design`,
            affectedParts: [part.name]
          });
        }
      });
    }

    // Check conflicts
    if (partDef.constraints.conflicts) {
      partDef.constraints.conflicts.forEach(conflictType => {
        const hasConflict = robotDesign.parts.some(p => p.type === conflictType && p.id !== part.id);
        if (hasConflict) {
          violations.push({
            type: 'part_conflict',
            severity: 'warning',
            message: `${part.name} may conflict with ${conflictType} parts`,
            suggestion: 'Consider alternative part choices to avoid conflicts',
            affectedParts: [part.name]
          });
        }
      });
    }
  });

  // Validate connections
  robotDesign.connections.forEach(connection => {
    const fromPart = robotDesign.parts.find(p => p.id === connection.fromPartId);
    const toPart = robotDesign.parts.find(p => p.id === connection.toPartId);

    if (!fromPart || !toPart) {
      violations.push({
        type: 'invalid_connection',
        severity: 'error',
        message: 'Connection references non-existent parts',
        affectedParts: []
      });
      return;
    }

    const fromPartDef = partLibrary.find(def => def.type === fromPart.type);
    const toPartDef = partLibrary.find(def => def.type === toPart.type);

    // Check compatibility
    if (fromPartDef?.constraints.compatibleTypes &&
        !fromPartDef.constraints.compatibleTypes.includes(toPart.type)) {
      violations.push({
        type: 'incompatible_connection',
        severity: 'warning',
        message: `${fromPart.name} may not be compatible with ${toPart.name}`,
        suggestion: 'Check manufacturer specifications for compatibility',
        affectedParts: [fromPart.name, toPart.name]
      });
    }
  });

  // Check for isolated parts (no connections)
  const connectedPartIds = new Set();
  robotDesign.connections.forEach(conn => {
    connectedPartIds.add(conn.fromPartId);
    connectedPartIds.add(conn.toPartId);
  });

  robotDesign.parts.forEach(part => {
    if (!connectedPartIds.has(part.id) && robotDesign.parts.length > 1) {
      violations.push({
        type: 'isolated_part',
        severity: 'info',
        message: `${part.name} is not connected to other parts`,
        suggestion: 'Connect this part to other components or remove if unnecessary',
        affectedParts: [part.name]
      });
    }
  });

  // Performance suggestions
  const totalCost = calculateTotalCost(robotDesign, partLibrary);
  if (totalCost > 500) {
    violations.push({
      type: 'high_cost',
      severity: 'info',
      message: `Total cost (${totalCost}) is quite high`,
      suggestion: 'Consider using more cost-effective alternatives'
    });
  }

  const totalWeight = calculateTotalWeight(robotDesign, partLibrary);
  if (totalWeight > 5) {
    violations.push({
      type: 'heavy_design',
      severity: 'info',
      message: `Robot is quite heavy (${totalWeight}kg)`,
      suggestion: 'Consider lighter materials or fewer components'
    });
  }

  return {
    isValid: violations.filter(v => v.severity === 'error').length === 0,
    violations,
    errors: [],
    warnings: []
  };
}

// Helper functions
function calculateTotalCost(robotDesign: RobotDesign, partLibrary: PartDefinition[]): number {
  return robotDesign.parts.reduce((total, part) => {
    const partDef = partLibrary.find(def => def.type === part.type);
    return total + (partDef?.cost || 0);
  }, 0);
}

function calculateTotalWeight(robotDesign: RobotDesign, partLibrary: PartDefinition[]): number {
  return robotDesign.parts.reduce((total, part) => {
    const partDef = partLibrary.find(def => def.type === part.type);
    return total + (partDef?.weight || 0);
  }, 0);
}

export default ConstraintValidator;