/**
 * Parts Library Service
 * Loads robot parts from the parts manifest and provides filtering/search capabilities
 */

export interface PartEntry {
  part_id: string;
  name: string;
  type: string;
  category: string;
  tags: string[];
  priority: number;
  source: string;
  license: string;
  description: string;
  model_url: string;
  thumbnail_url: string;
  icon_url: string;
  metadata_url: string;
  physics?: {
    mass?: number;
    material?: string;
    friction?: Record<string, number>;
    restitution?: number;
  };
  dimensions?: {
    length?: number;
    width?: number;
    height?: number;
    diameter?: number;
    bounding_box?: {
      min: number[];
      max: number[];
    };
    units?: string;
  };
  educational_level: string[];
}

export interface PartsManifest {
  schema_version: string;
  generated_at: string;
  manifest_version: string;
  total_parts: number;
  categories: string[];
  parts: PartEntry[];
}

export interface PartMetadata {
  schema_version: string;
  part_id: string;
  name: string;
  type: string;
  category: string;
  description: string;
  created_at: string;
  updated_at: string;
  physics?: Record<string, any>;
  dimensions?: Record<string, any>;
  mount_points?: Array<{
    id: string;
    name: string;
    type: string;
    position: number[];
    orientation: number[];
    transform_matrix: number[][];
    connector_type: string;
  }>;
  educational?: Record<string, any>;
  programming?: Record<string, any>;
  compatibility?: Record<string, any>;
  assets?: Record<string, string>;
  tags?: string[];
  search_keywords?: string[];
}

export interface SearchFilters {
  category?: string;
  tags?: string[];
  text?: string;
  educational_level?: string;
  priority?: number;
  type?: string;
}

export class PartsLibraryService {
  private manifestCache: PartsManifest | null = null;
  private metadataCache: Map<string, PartMetadata> = new Map();
  private baseUrl: string;

  constructor(baseUrl: string = "") {
    this.baseUrl = baseUrl;
  }

  /**
   * Load the parts manifest from the server or local file system
   */
  async loadPartsManifest(): Promise<PartsManifest> {
    if (this.manifestCache) {
      return this.manifestCache;
    }

    try {
      const manifestUrl = this.baseUrl + "/assets/parts/parts-manifest.json";
      const response = await fetch(manifestUrl);

      if (!response.ok) {
        throw new Error(
          `Failed to load parts manifest: ${response.statusText}`,
        );
      }

      const manifest: PartsManifest = await response.json();
      this.manifestCache = manifest;
      return manifest;
    } catch (error) {
      console.warn("Failed to load parts manifest, using fallback:", error);
      return this.getFallbackManifest();
    }
  }

  /**
   * Get all available parts - filtered to essential components only
   */
  async getAllParts(): Promise<PartEntry[]> {
    const manifest = await this.loadPartsManifest();
    return manifest.parts.filter((part) => this.isEssentialPart(part));
  }

  /**
   * Check if part is essential for basic robot building
   */
  private isEssentialPart(part: PartEntry): boolean {
    const type = part.type.toLowerCase();
    const category = part.category.toLowerCase();

    // Only include: chassis, wheels, motors, batteries
    return (
      (type.includes("chassis") ||
        type.includes("wheel") ||
        (type.includes("motor") && !type.includes("servo")) ||
        type.includes("battery")) &&
      !(
        type.includes("sensor") ||
        type.includes("controller") ||
        type.includes("actuator") ||
        type.includes("servo") ||
        type.includes("camera") ||
        type.includes("lidar") ||
        type.includes("ultrasonic") ||
        type.includes("imu")
      )
    );
  }

  /**
   * Search and filter parts
   */
  async searchParts(filters: SearchFilters = {}): Promise<PartEntry[]> {
    const manifest = await this.loadPartsManifest();
    let filteredParts = manifest.parts;

    // Filter by category
    if (filters.category && filters.category !== "all") {
      filteredParts = filteredParts.filter(
        (part) =>
          part.category.toLowerCase() === filters.category!.toLowerCase(),
      );
    }

    // Filter by type
    if (filters.type) {
      filteredParts = filteredParts.filter(
        (part) => part.type.toLowerCase() === filters.type!.toLowerCase(),
      );
    }

    // Filter by tags
    if (filters.tags && filters.tags.length > 0) {
      filteredParts = filteredParts.filter((part) =>
        filters.tags!.some((tag) =>
          part.tags.some((partTag) =>
            partTag.toLowerCase().includes(tag.toLowerCase()),
          ),
        ),
      );
    }

    // Text search
    if (filters.text && filters.text.trim()) {
      const searchText = filters.text.toLowerCase().trim();
      filteredParts = filteredParts.filter((part) => {
        return (
          part.name.toLowerCase().includes(searchText) ||
          part.description.toLowerCase().includes(searchText) ||
          part.type.toLowerCase().includes(searchText) ||
          part.category.toLowerCase().includes(searchText) ||
          part.tags.some((tag) => tag.toLowerCase().includes(searchText))
        );
      });
    }

    // Filter by educational level
    if (filters.educational_level) {
      filteredParts = filteredParts.filter((part) =>
        part.educational_level.includes(filters.educational_level!),
      );
    }

    // Filter by priority (parts with priority <= specified value)
    if (filters.priority !== undefined) {
      filteredParts = filteredParts.filter(
        (part) => part.priority <= filters.priority!,
      );
    }

    return filteredParts;
  }

  /**
   * Get parts grouped by category
   */
  async getPartsByCategory(): Promise<Record<string, PartEntry[]>> {
    const parts = await this.getAllParts();

    return parts.reduce(
      (acc, part) => {
        if (!acc[part.category]) {
          acc[part.category] = [];
        }
        acc[part.category].push(part);
        return acc;
      },
      {} as Record<string, PartEntry[]>,
    );
  }

  /**
   * Get available categories
   */
  async getCategories(): Promise<string[]> {
    const manifest = await this.loadPartsManifest();
    return manifest.categories;
  }

  /**
   * Get available tags
   */
  async getTags(): Promise<string[]> {
    const parts = await this.getAllParts();
    const tagSet = new Set<string>();

    parts.forEach((part) => {
      part.tags.forEach((tag) => tagSet.add(tag));
    });

    return Array.from(tagSet).sort();
  }

  /**
   * Get part by ID
   */
  async getPartById(partId: string): Promise<PartEntry | null> {
    const parts = await this.getAllParts();
    return parts.find((part) => part.part_id === partId) || null;
  }

  /**
   * Load detailed metadata for a specific part
   */
  async getPartMetadata(partId: string): Promise<PartMetadata | null> {
    // Check cache first
    if (this.metadataCache.has(partId)) {
      return this.metadataCache.get(partId)!;
    }

    try {
      const metadataUrl =
        this.baseUrl + `/assets/parts/${partId}/metadata.json`;
      const response = await fetch(metadataUrl);

      if (!response.ok) {
        throw new Error(
          `Failed to load metadata for ${partId}: ${response.statusText}`,
        );
      }

      const metadata: PartMetadata = await response.json();
      this.metadataCache.set(partId, metadata);
      return metadata;
    } catch (error) {
      console.warn(`Failed to load metadata for part ${partId}:`, error);
      return null;
    }
  }

  /**
   * Get parts recommendations based on existing parts
   */
  async getRecommendedParts(existingPartIds: string[]): Promise<PartEntry[]> {
    const allParts = await this.getAllParts();
    const existingParts = existingPartIds
      .map((id) => allParts.find((part) => part.part_id === id))
      .filter(Boolean) as PartEntry[];

    // Simple recommendation logic
    const recommendedParts: PartEntry[] = [];

    // If no chassis, recommend chassis
    const hasChassis = existingParts.some(
      (part) => part.category === "chassis",
    );
    if (!hasChassis) {
      const chassisParts = allParts.filter(
        (part) => part.category === "chassis",
      );
      recommendedParts.push(...chassisParts.slice(0, 2));
    }

    // If has chassis but no motors, recommend motors
    const hasMotors = existingParts.some(
      (part) => part.category === "actuators" && part.type === "motor",
    );
    if (hasChassis && !hasMotors) {
      const motorParts = allParts.filter(
        (part) => part.category === "actuators" && part.type === "motor",
      );
      recommendedParts.push(...motorParts.slice(0, 2));
    }

    // If has motors but no wheels, recommend wheels
    const hasWheels = existingParts.some((part) => part.type === "wheel");
    if (hasMotors && !hasWheels) {
      const wheelParts = allParts.filter((part) => part.type === "wheel");
      recommendedParts.push(...wheelParts.slice(0, 2));
    }

    // If has basic structure, recommend sensors
    if (hasChassis && hasMotors) {
      const hasSensors = existingParts.some(
        (part) => part.category === "sensors",
      );
      if (!hasSensors) {
        const sensorParts = allParts.filter(
          (part) => part.category === "sensors" && part.priority <= 2,
        );
        recommendedParts.push(...sensorParts.slice(0, 3));
      }
    }

    // Remove duplicates and parts already in design
    return recommendedParts.filter(
      (part, index, arr) =>
        arr.findIndex((p) => p.part_id === part.part_id) === index &&
        !existingPartIds.includes(part.part_id),
    );
  }

  /**
   * Clear caches (useful for development/testing)
   */
  clearCache(): void {
    this.manifestCache = null;
    this.metadataCache.clear();
  }

  /**
   * Fallback manifest for when the real one can't be loaded
   */
  private getFallbackManifest(): PartsManifest {
    return {
      schema_version: "1.0.0",
      generated_at: new Date().toISOString(),
      manifest_version: "1.0.0",
      total_parts: 5,
      categories: ["structural", "actuators", "power", "sensors"],
      parts: [
        {
          part_id: "chassis",
          name: "Chassis",
          type: "chassis",
          category: "structural",
          tags: ["chassis", "base"],
          priority: 1,
          source: "core",
          license: "MIT",
          description: "Robot chassis base",
          model_url: "",
          thumbnail_url: "",
          icon_url: "",
          metadata_url: "",
          educational_level: ["middle", "high"],
          physics: { mass: 0.15, material: "aluminum" },
          dimensions: { width: 100, height: 50, length: 100, units: "mm" },
        },
        {
          part_id: "motor",
          name: "Motor",
          type: "motor",
          category: "actuators",
          tags: ["motor"],
          priority: 1,
          source: "core",
          license: "MIT",
          description: "DC motor for movement",
          model_url: "",
          thumbnail_url: "",
          icon_url: "",
          metadata_url: "",
          educational_level: ["middle", "high"],
          physics: { mass: 0.08, material: "metal" },
          dimensions: { width: 37, height: 37, length: 70, units: "mm" },
        },
        {
          part_id: "wheel",
          name: "Wheel",
          type: "wheel",
          category: "actuators",
          tags: ["wheel"],
          priority: 1,
          source: "core",
          license: "MIT",
          description: "Robot wheel",
          model_url: "",
          thumbnail_url: "",
          icon_url: "",
          metadata_url: "",
          educational_level: ["middle", "high"],
          physics: { mass: 0.03, material: "rubber" },
          dimensions: { diameter: 65, width: 26, units: "mm" },
        },
        {
          part_id: "battery",
          name: "Battery",
          type: "battery",
          category: "power",
          tags: ["battery", "power"],
          priority: 1,
          source: "core",
          license: "MIT",
          description: "Battery pack",
          model_url: "",
          thumbnail_url: "",
          icon_url: "",
          metadata_url: "",
          educational_level: ["middle", "high"],
          physics: { mass: 0.12, material: "plastic" },
          dimensions: { width: 58, height: 15, length: 62, units: "mm" },
        },
        {
          part_id: "sensor",
          name: "Sensor",
          type: "ultrasonic",
          category: "sensors",
          tags: ["sensor", "ultrasonic"],
          priority: 1,
          source: "core",
          license: "MIT",
          description: "Distance sensor",
          model_url: "",
          thumbnail_url: "",
          icon_url: "",
          metadata_url: "",
          educational_level: ["middle", "high"],
          physics: { mass: 0.008, material: "plastic" },
          dimensions: { width: 20, height: 15, length: 45, units: "mm" },
        },
      ],
    };
  }
}

// Default instance
export const partsLibraryService = new PartsLibraryService();
