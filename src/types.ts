export interface Point {
  x: number;
  y: number;
}

export type BuildingType =
  | 'residential'
  | 'commercial'
  | 'school'
  | 'windbreak_trees'
  | 'deflector'
  | 'amenity'
  | 'arch';

export interface Building {
  id: string;
  name: string;
  type: BuildingType;
  points: Point[]; // Normalized polygon coordinates [0, 1] relative to domain or absolute grid coords
  height?: number; // In meters (e.g. 9-storey = 27m, 25-storey = 75m)
  floors?: number; // Storey count
  rotation?: number; // Rotation in degrees
  porosity?: number; // 0 = solid obstacle, 0.4-0.7 = trees/green belt
  color?: string;
  isAiSuggested?: boolean;
  category?: string;
  templateId?: string;
}

export type BlockCategory =
  | 'linear'
  | 'corner'
  | 'u_shape'
  | 'tower'
  | 'curved'
  | 'arch'
  | 'environmental'
  | 'amenity';

export interface BuildingBlockTemplate {
  id: string;
  name: string;
  nameRu?: string;
  category: BlockCategory;
  type: BuildingType;
  defaultPoints: Point[]; // Normalized polygon coordinates [0, 1] relative to block center
  defaultHeight: number; // in meters (e.g. 36m)
  defaultFloors?: number;
  color: string;
  description: string;
  icon: string; // icon identifier: 'Square' | 'CornerDownRight' | 'Maximize2' | 'Building2' | 'Circle' | 'DoorOpen' | 'Trees' | 'Shield' | 'Gamepad2'
  defaultScale?: { width: number; height: number };
  porosity?: number;
  windImpactRu?: string;
}

export interface ComplexPresetTemplate {
  id: string;
  name: string;
  nameRu: string;
  district?: string;
  category?: string;
  coords?: [number, number];
  description: string;
  aerodynamicNotes: string;
  windRisk: 'high' | 'medium' | 'critical';
  defaultWind: {
    speed: number;
    direction: number;
  };
  buildings: Building[];
}

export type DisplayMode = 'heatmap' | 'streamlines' | 'particles' | 'pressure' | 'comfort';

export interface SimulationConfig {
  windSpeed: number; // m/s, e.g. 1 to 30
  windDirection: number; // degrees, 0 = North, 90 = East, 180 = South, 270 = West
  gridWidth: number; // e.g. 128 or 160
  gridHeight: number; // e.g. 128 or 160
  viscosity: number; // kinematic viscosity
  iterations: number; // solver iterations per frame
  displayMode: DisplayMode;
  showParticles: boolean;
  showStreamlines: boolean;
  showVectors: boolean;
  particleCount: number;
  simulationSpeed: number; // 1x, 2x
}

export interface PedestrianComfort {
  calmPercent: number; // < 4 m/s (ideal for sitting / cafes)
  pleasantPercent: number; // 4 - 8 m/s (comfortable strolling)
  breezyPercent: number; // 8 - 12 m/s (noticeable wind, brisk walking)
  uncomfortablePercent: number; // 12 - 15 m/s (difficult walking, hair disheveled)
  dangerousPercent: number; // > 15 m/s (danger of falling, umbrellas turn inside out)
}

export interface WindMetrics {
  inflowSpeed: number;
  maxVelocity: number;
  avgCourtyardVelocity: number;
  venturiAccelerationFactor: number; // peak speed / inflow speed
  comfortScore: number; // 0 - 100
  pedestrianComfort: PedestrianComfort;
  highRiskAreaPercentage: number;
}

export interface OptimizationSuggestion {
  id: string;
  title: string;
  category: 'greenery' | 'baffle' | 'geometry' | 'orientation';
  impact: 'high' | 'medium' | 'low';
  description: string;
  speedReductionEstimate: string; // e.g. "-35%"
  applied: boolean;
  affectedBuildingId?: string;
}

export interface OptimizationResult {
  title: string;
  summary: string;
  suggestions: OptimizationSuggestion[];
  modifiedBuildings: Building[];
  metricsBefore: WindMetrics;
  metricsAfter: WindMetrics;
}

export interface AstanaPreset {
  id: string;
  name: string;
  nameRu: string;
  district: string;
  coords: [number, number]; // [lat, lng]
  description: string;
  windRisk: 'high' | 'medium' | 'critical';
  defaultWind: {
    speed: number;
    direction: number;
  };
  buildings: Building[];
  aerodynamicNotes?: string;
}
