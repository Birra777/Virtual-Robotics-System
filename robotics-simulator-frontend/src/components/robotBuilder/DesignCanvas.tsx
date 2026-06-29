/**
 * Design Canvas Component
 * 2D design surface for positioning robot parts with grid and snapping
 */

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { useSortable, SortableContext, rectSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import { RobotDesign, RobotPart, PartType } from '../../services/adapters/BackendAdapter';
import { TrashIcon, Cog6ToothIcon } from '@heroicons/react/24/outline';

interface DesignCanvasProps {
  robotDesign: RobotDesign;
  selectedPart: RobotPart | null;
  onSelectPart: (part: RobotPart | null) => void;
  onRemovePart: (partId: string) => void;
  snapToGrid?: boolean;
  gridSize?: number;
  readonly?: boolean;
}

interface CanvasPartProps {
  part: RobotPart;
  isSelected: boolean;
  onSelect: () => void;
  onRemove: () => void;
  readonly?: boolean;
}

const CanvasPart: React.FC<CanvasPartProps> = ({
  part,
  isSelected,
  onSelect,
  onRemove,
  readonly = false
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: part.id,
    disabled: readonly,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    left: part.position.x,
    top: part.position.y,
    opacity: isDragging ? 0.6 : 1,
    zIndex: isDragging ? 1000 : isSelected ? 100 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`canvas-part ${isSelected ? 'selected' : ''} ${isDragging ? 'dragging' : ''} ${readonly ? 'readonly' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        // Double-click to open part properties
      }}
    >
      <div className="part-visual">
        <div className={`part-shape ${part.type}`}>
          {getPartIcon(part.type)}
        </div>
        <div className="part-label">{part.name}</div>
      </div>

      {isSelected && !readonly && (
        <div className="part-controls">
          <button
            className="part-control-btn remove"
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            title="Remove Part"
          >
            <TrashIcon className="w-4 h-4" />
          </button>
          <button
            className="part-control-btn configure"
            onClick={(e) => {
              e.stopPropagation();
              // Open configuration
            }}
            title="Configure Part"
          >
            <Cog6ToothIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Connection points */}
      <div className="connection-points">
        {part.constraints?.maxConnections &&
          Array.from({ length: Math.min(4, part.constraints.maxConnections) }).map((_, i) => (
            <div
              key={i}
              className={`connection-point connection-${i}`}
              style={{
                transform: `rotate(${i * 90}deg) translateY(-25px)`,
              }}
            />
          ))
        }
      </div>
    </div>
  );
};

export const DesignCanvas: React.FC<DesignCanvasProps> = ({
  robotDesign,
  selectedPart,
  onSelectPart,
  onRemovePart,
  snapToGrid = true,
  gridSize = 20,
  readonly = false
}) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 600 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 });

  // Make canvas droppable
  const { setNodeRef: setDroppableRef, isOver } = useDroppable({
    id: 'design-canvas',
  });

  // Update canvas size on mount and resize
  useEffect(() => {
    const updateCanvasSize = () => {
      if (canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        setCanvasSize({ width: rect.width, height: rect.height });
      }
    };

    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);
    return () => window.removeEventListener('resize', updateCanvasSize);
  }, []);

  // Handle canvas click (deselect parts)
  const handleCanvasClick = useCallback((e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onSelectPart(null);
    }
  }, [onSelectPart]);

  // Handle mouse wheel for zooming
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();

    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    const newZoom = Math.max(0.25, Math.min(4, zoom * delta));

    setZoom(newZoom);
  }, [zoom]);

  // Handle mouse events for panning
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button === 1 || (e.button === 0 && e.ctrlKey)) { // Middle mouse or Ctrl+click
      setIsPanning(true);
      setLastMousePos({ x: e.clientX, y: e.clientY });
      e.preventDefault();
    }
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isPanning) {
      const deltaX = e.clientX - lastMousePos.x;
      const deltaY = e.clientY - lastMousePos.y;

      setPan(prev => ({
        x: prev.x + deltaX,
        y: prev.y + deltaY
      }));

      setLastMousePos({ x: e.clientX, y: e.clientY });
    }
  }, [isPanning, lastMousePos]);

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
  }, []);

  // Reset view
  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Center view on robot
  const centerOnRobot = () => {
    if (robotDesign.parts.length === 0) return;

    // Calculate bounding box of all parts
    const bounds = robotDesign.parts.reduce(
      (acc, part) => ({
        minX: Math.min(acc.minX, part.position.x),
        maxX: Math.max(acc.maxX, part.position.x),
        minY: Math.min(acc.minY, part.position.y),
        maxY: Math.max(acc.maxY, part.position.y),
      }),
      { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }
    );

    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerY = (bounds.minY + bounds.maxY) / 2;

    setPan({
      x: canvasSize.width / 2 - centerX,
      y: canvasSize.height / 2 - centerY
    });
  };

  // Grid pattern
  const gridPattern = (
    <defs>
      <pattern
        id="grid"
        width={gridSize * zoom}
        height={gridSize * zoom}
        patternUnits="userSpaceOnUse"
      >
        <path
          d={`M ${gridSize * zoom} 0 L 0 0 0 ${gridSize * zoom}`}
          fill="none"
          stroke="rgba(255, 255, 255, 0.1)"
          strokeWidth="1"
        />
      </pattern>
    </defs>
  );

  return (
    <div className="design-canvas-container">
      {/* Canvas toolbar */}
      <div className="canvas-toolbar">
        <div className="toolbar-group">
          <button
            className="toolbar-btn"
            onClick={resetView}
            title="Reset View"
          >
            🔄 Reset
          </button>
          <button
            className="toolbar-btn"
            onClick={centerOnRobot}
            title="Center on Robot"
            disabled={robotDesign.parts.length === 0}
          >
            🎯 Center
          </button>
        </div>

        <div className="toolbar-group">
          <span className="zoom-indicator">
            {Math.round(zoom * 100)}%
          </span>
          <input
            type="range"
            min="25"
            max="400"
            value={zoom * 100}
            onChange={(e) => setZoom(Number(e.target.value) / 100)}
            className="zoom-slider"
          />
        </div>

        <div className="toolbar-group">
          <div className="robot-info">
            Parts: {robotDesign.parts.length} |
            Connections: {robotDesign.connections.length}
          </div>
        </div>
      </div>

      {/* Main canvas */}
      <div
        ref={(node) => {
          canvasRef.current = node;
          setDroppableRef(node);
        }}
        className={`design-canvas ${isPanning ? 'panning' : ''} ${isOver ? 'drop-active' : ''}`}
        onClick={handleCanvasClick}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        style={{
          cursor: isPanning ? 'grabbing' : 'grab',
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
        }}
      >
        {/* Grid background */}
        {snapToGrid && (
          <svg className="canvas-grid" style={{ transform: `scale(${1/zoom})` }}>
            {gridPattern}
            <rect
              width="100%"
              height="100%"
              fill="url(#grid)"
            />
          </svg>
        )}

        {/* Canvas origin indicator */}
        <div className="canvas-origin">
          <div className="origin-marker"></div>
          <div className="origin-axes">
            <div className="axis-x"></div>
            <div className="axis-y"></div>
          </div>
        </div>

        {/* Robot parts */}
        <SortableContext
          items={robotDesign.parts.map(part => part.id)}
          strategy={rectSortingStrategy}
        >
          {robotDesign.parts.map((part) => (
            <CanvasPart
              key={part.id}
              part={part}
              isSelected={selectedPart?.id === part.id}
              onSelect={() => onSelectPart(part)}
              onRemove={() => onRemovePart(part.id)}
              readonly={readonly}
            />
          ))}
        </SortableContext>

        {/* Connection lines */}
        <svg className="connections-overlay">
          {robotDesign.connections.map((connection) => {
            const fromPart = robotDesign.parts.find(p => p.id === connection.fromPartId);
            const toPart = robotDesign.parts.find(p => p.id === connection.toPartId);

            if (!fromPart || !toPart) return null;

            return (
              <line
                key={connection.id}
                x1={fromPart.position.x}
                y1={fromPart.position.y}
                x2={toPart.position.x}
                y2={toPart.position.y}
                stroke="rgba(116, 168, 164, 0.6)"
                strokeWidth="2"
                strokeDasharray="5,5"
              />
            );
          })}
        </svg>

        {/* Drop zone indicator */}
        <div className="drop-zone-indicator">
          {!readonly && (
            <div className="drop-hint">
              Drop parts here to add them to your robot
            </div>
          )}
        </div>
      </div>

      {/* Canvas info panel */}
      <div className="canvas-info">
        <div className="info-item">
          <label>Grid:</label>
          <span>{snapToGrid ? `${gridSize}px` : 'Off'}</span>
        </div>
        <div className="info-item">
          <label>Zoom:</label>
          <span>{Math.round(zoom * 100)}%</span>
        </div>
        {selectedPart && (
          <div className="info-item">
            <label>Selected:</label>
            <span>{selectedPart.name}</span>
          </div>
        )}
      </div>
    </div>
  );
};

// Helper function to get part icon
function getPartIcon(partType: PartType): string {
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

export default DesignCanvas;