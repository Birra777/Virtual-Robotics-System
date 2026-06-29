/**
 * Part Library Component
 * Displays available robot parts in categorized groups with drag-and-drop support
 */

import React, { useState, useEffect } from "react";
import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  CpuChipIcon,
  CogIcon,
  EyeIcon,
  SignalIcon,
  BoltIcon,
  WrenchScrewdriverIcon,
  BeakerIcon,
  ComputerDesktopIcon,
} from "@heroicons/react/24/outline";

import { PartType } from "../../services/adapters/BackendAdapter";
import {
  PartDefinition,
  PartCategory,
} from "../../services/interfaces/IRobotBuilderService";
import {
  partsLibraryService,
  PartEntry,
  SearchFilters,
} from "../../services/PartsLibraryService";

interface PartLibraryProps {
  onPartDragStart?: (partType: PartType) => void;
  readonly?: boolean;
}

interface DraggablePartProps {
  part: PartEntry;
  readonly?: boolean;
}

const DraggablePart: React.FC<DraggablePartProps> = ({ part, readonly }) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: `part-type-${part.type}`,
      data: {
        part,
        partType: convertToPartType(part.type),
        isNewPart: true,
      },
      disabled: readonly,
    });

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`part-item ${isDragging ? "dragging" : ""} ${readonly ? "readonly" : ""}`}
      title={part.description}
    >
      <div className="part-thumbnail">
        <div className="part-icon">{getPartIcon(part.type)}</div>
        <div className="part-type-badge">
          {part.type.split("_").pop()?.toUpperCase() || part.type.toUpperCase()}
        </div>
      </div>
      <div className="part-info">
        <div className="part-name">{part.name}</div>
        <div className="part-type">{part.type}</div>
        <div className="part-tags">
          {part.tags.slice(0, 2).map((tag) => (
            <span key={tag} className="part-tag">
              {tag}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

export const PartLibrary: React.FC<PartLibraryProps> = ({
  onPartDragStart,
  readonly = false,
}) => {
  const [parts, setParts] = useState<PartEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [availableCategories, setAvailableCategories] = useState<string[]>([]);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    new Set(),
  );

  // Load parts from service
  useEffect(() => {
    loadPartLibrary();
  }, []);

  // Reload parts when search parameters change
  useEffect(() => {
    if (!loading) {
      searchParts();
    }
  }, [selectedCategory, searchQuery]);

  const loadPartLibrary = async () => {
    try {
      setLoading(true);
      setError(null);

      // Load all parts and categories
      const [allParts, categories] = await Promise.all([
        partsLibraryService.getAllParts(),
        partsLibraryService.getCategories(),
      ]);

      setParts(allParts);
      setAvailableCategories(categories);

      // Expand all categories by default
      setExpandedCategories(new Set(categories));

      console.log(
        `Loaded ${allParts.length} parts from ${categories.length} categories`,
      );
    } catch (err) {
      console.error("Failed to load parts library:", err);
      setError("Failed to load parts library. Using fallback parts.");

      // Try to load fallback
      try {
        const fallbackParts = await partsLibraryService.getAllParts(); // This will return fallback
        setParts(fallbackParts);
      } catch (fallbackError) {
        console.error("Fallback also failed:", fallbackError);
        setParts([]);
      }
    } finally {
      setLoading(false);
    }
  };

  const searchParts = async () => {
    try {
      const filters: SearchFilters = {
        category: selectedCategory !== "all" ? selectedCategory : undefined,
        text: searchQuery.trim() || undefined,
      };

      const filteredParts = await partsLibraryService.searchParts(filters);
      setParts(filteredParts);
    } catch (err) {
      console.error("Failed to search parts:", err);
      setError("Failed to search parts");
    }
  };

  // Group parts by category
  const partsByCategory = parts.reduce(
    (acc, part) => {
      if (!acc[part.category]) {
        acc[part.category] = [];
      }
      acc[part.category].push(part);
      return acc;
    },
    {} as Record<string, PartEntry[]>,
  );

  const toggleCategory = (category: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(category)) {
      newExpanded.delete(category);
    } else {
      newExpanded.add(category);
    }
    setExpandedCategories(newExpanded);
  };

  const handleDragStart = (part: PartEntry) => {
    // Convert PartEntry to PartType for backward compatibility
    const partType = convertToPartType(part.type);
    onPartDragStart?.(partType);
  };

  const handleRefresh = () => {
    partsLibraryService.clearCache();
    loadPartLibrary();
  };

  if (loading) {
    return (
      <div className="part-library loading">
        <div className="loading-spinner"></div>
        <p>Loading part library...</p>
      </div>
    );
  }

  return (
    <div className="part-library">
      <div className="library-header">
        <div className="header-title">
          <h3>Part Library</h3>
          {error && (
            <div className="error-badge" title={error}>
              ⚠️ Fallback mode
            </div>
          )}
        </div>

        {/* Stats */}
        <div className="library-stats">
          <span className="parts-count">{parts.length} parts</span>
          <span className="categories-count">
            {availableCategories.length} categories
          </span>
          <button
            onClick={handleRefresh}
            className="refresh-btn"
            title="Refresh parts library"
          >
            🔄
          </button>
        </div>

        {/* Search */}
        <div className="search-bar">
          <input
            type="text"
            placeholder="Search parts by name, type, or tag..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="clear-search"
              title="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        {/* Category filter */}
        <div className="category-filter">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="category-select"
          >
            <option value="all">All Categories ({parts.length})</option>
            {availableCategories.map((category) => {
              const categoryParts = partsByCategory[category] || [];
              return (
                <option key={category} value={category}>
                  {getCategoryDisplayName(category)} ({categoryParts.length})
                </option>
              );
            })}
          </select>
        </div>
      </div>

      <div className="library-content">
        {selectedCategory === "all" ? (
          // Show categorized view
          Object.entries(partsByCategory).map(([category, categoryParts]) => (
            <div key={category} className="category-section">
              <div
                className="category-header"
                onClick={() => toggleCategory(category)}
              >
                <div className="category-icon">{getCategoryIcon(category)}</div>
                <span className="category-name">
                  {getCategoryDisplayName(category)}
                </span>
                <span className="category-count">({categoryParts.length})</span>
                <div
                  className={`category-toggle ${expandedCategories.has(category) ? "expanded" : ""}`}
                >
                  ▼
                </div>
              </div>

              {expandedCategories.has(category) && (
                <div className="category-parts">
                  {categoryParts.map((part) => (
                    <DraggablePart
                      key={part.part_id}
                      part={part}
                      readonly={readonly}
                    />
                  ))}
                </div>
              )}
            </div>
          ))
        ) : (
          // Show flat list for specific category
          <div className="parts-grid">
            {parts.map((part) => (
              <DraggablePart
                key={part.part_id}
                part={part}
                readonly={readonly}
              />
            ))}
          </div>
        )}

        {parts.length === 0 && !loading && (
          <div className="no-parts">
            <p>No parts found.</p>
            {searchQuery && (
              <p>Try adjusting your search terms or category filter.</p>
            )}
            <button onClick={handleRefresh} className="retry-btn">
              Retry Loading
            </button>
          </div>
        )}
      </div>

      {!readonly && (
        <div className="library-footer">
          <p className="drag-instruction">
            💡 Drag parts to the design canvas to build your robot
          </p>
        </div>
      )}
    </div>
  );
};

// Helper functions
function getPartIcon(partType: string): React.JSX.Element {
  const type = partType.toLowerCase();

  // Map part types to icons with more comprehensive coverage
  if (type.includes("chassis") || type.includes("frame")) {
    return <span style={{ fontSize: "1.5rem" }}>▭</span>;
  } else if (type.includes("wheel")) {
    return <span style={{ fontSize: "1.5rem" }}>◉</span>;
  } else if (type.includes("motor") || type.includes("servo")) {
    return <CogIcon className="w-6 h-6" />;
  } else if (
    type.includes("ultrasonic") ||
    type.includes("lidar") ||
    type.includes("radar")
  ) {
    return <SignalIcon className="w-6 h-6" />;
  } else if (type.includes("camera") || type.includes("vision")) {
    return <EyeIcon className="w-6 h-6" />;
  } else if (
    type.includes("gyro") ||
    type.includes("accelerometer") ||
    type.includes("imu")
  ) {
    return <span style={{ fontSize: "1.5rem" }}>◈</span>;
  } else if (
    type.includes("microcontroller") ||
    type.includes("arduino") ||
    type.includes("controller")
  ) {
    return <ComputerDesktopIcon className="w-6 h-6" />;
  } else if (
    type.includes("computer") ||
    type.includes("raspberry") ||
    type.includes("pi")
  ) {
    return <CpuChipIcon className="w-6 h-6" />;
  } else if (type.includes("battery") || type.includes("power")) {
    return <BoltIcon className="w-6 h-6" />;
  } else if (
    type.includes("arm") ||
    type.includes("gripper") ||
    type.includes("manipulator") ||
    type.includes("claw")
  ) {
    return <WrenchScrewdriverIcon className="w-6 h-6" />;
  } else if (type.includes("led") || type.includes("light")) {
    return <span style={{ fontSize: "1.5rem" }}>◐</span>;
  } else if (
    type.includes("buzzer") ||
    type.includes("sound") ||
    type.includes("audio")
  ) {
    return <span style={{ fontSize: "1.5rem" }}>♪</span>;
  } else if (type.includes("breadboard") || type.includes("prototyping")) {
    return <span style={{ fontSize: "1.5rem" }}>▦</span>;
  } else if (
    type.includes("wire") ||
    type.includes("jumper") ||
    type.includes("cable")
  ) {
    return <div className="w-6 h-6 text-gray-400">🔗</div>;
  } else if (type.includes("sensor")) {
    return <SignalIcon className="w-6 h-6" />;
  }

  return <CpuChipIcon className="w-6 h-6" />;
}

function getCategoryIcon(category: string): React.JSX.Element {
  const cat = category.toLowerCase();

  if (
    cat.includes("chassis") ||
    cat.includes("structure") ||
    cat.includes("frame")
  ) {
    return <CpuChipIcon className="w-5 h-5" />;
  } else if (
    cat.includes("actuator") ||
    cat.includes("mobility") ||
    cat.includes("motor")
  ) {
    return <CogIcon className="w-5 h-5" />;
  } else if (cat.includes("sensor")) {
    return <SignalIcon className="w-5 h-5" />;
  } else if (cat.includes("control") || cat.includes("controller")) {
    return <ComputerDesktopIcon className="w-5 h-5" />;
  } else if (cat.includes("power") || cat.includes("battery")) {
    return <BoltIcon className="w-5 h-5" />;
  } else if (cat.includes("communication") || cat.includes("wireless")) {
    return <SignalIcon className="w-5 h-5" />;
  }

  return <CpuChipIcon className="w-5 h-5" />;
}

function getCategoryDisplayName(category: string): string {
  // Capitalize first letter and replace underscores with spaces
  return category
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function convertToPartType(partType: string): PartType {
  const type = partType.toLowerCase();

  // Map string types back to PartType enum for backward compatibility
  if (type.includes("chassis")) return PartType.CHASSIS;
  if (type.includes("wheel")) return PartType.WHEEL;
  if (type.includes("motor") || type.includes("servo")) return PartType.MOTOR;
  if (type.includes("ultrasonic")) return PartType.SENSOR_ULTRASONIC;
  if (type.includes("camera")) return PartType.SENSOR_CAMERA;
  if (type.includes("lidar")) return PartType.SENSOR_LIDAR;
  if (type.includes("imu")) return PartType.SENSOR_IMU;
  if (type.includes("controller")) return PartType.CONTROLLER;
  if (type.includes("battery")) return PartType.BATTERY;
  if (type.includes("arm")) return PartType.ARM;
  if (type.includes("gripper")) return PartType.GRIPPER;

  return PartType.CHASSIS; // Default fallback
}
