// src/components/grid/gridConfig.js
// --- CONFIGURATION ---
// Default values - overridden by saved Admin Studio settings in backend/content.json
export const DEFAULT_CONFIG = {
  // Grid Layout
  gridCols: 10,
  itemSize: 3.5,
  gap: 1.1,
  titleFontSize: 1.35,
  priceFontSize: 1.9,

  // Physics & Movement
  dragSpeed: 2.2,
  dampFactor: 0.2,
  tiltFactor: 0.08,
  clickThreshold: 5,
  dragResistance: 0.25,

  // Camera & Zoom
  zoomIn: 12,
  zoomOut: 31,
  zoomDamp: 0.25,

  // Visuals & Focus
  focusScale: 1.5,
  dimScale: 0.5,
  dimOpacity: 0.15,

  // 3D Curvature Effect (subtle depth so side columns fill the full viewport width)
  curvatureStrength: 0.006,
  rotationStrength: 0,

  // Culling
  cullDistance: 16,

  // Minimap
  mapWidth: 120,
  mapDotSize: 2,

  // Fog
  fogNear: 38,
  fogFar: 130,

  // Animation & Transitions
  enterStartOpacity: 0.0,
  enterStartZ: -50,
  exitEndZ: 20,
  transitionZDamp: 0.25,
  enterOpacityDamp: 0.85,
  exitOpacityDamp: 0.15,
  enterStaggerDelay: 400,
  exitStaggerDelay: 300,
  cleanupTimeout: 700,
  exitSpreadY: 0.5,
  enterSpreadY: 1,
  transitionYDamp: 0.08,
  filterOpacityDamp: 0.06,
  filterScaleTarget: 0.5,

  // Tech Background Shader
  bgColor: "#e0e0e0",
  bgOpacity: 0.4,
  bgSpeed: 0.05,
  bgScale: 3.0,
  bgLineThickness: 0.03,
};

// Numeric bounds for server-side validation and Admin Studio sliders
export const GRID_NUMERIC_BOUNDS = {
  gridCols: [2, 16],
  itemSize: [1.0, 6.0],
  gap: [0.0, 3.0],
  titleFontSize: [0.6, 3.0],
  priceFontSize: [0.6, 3.0],
  dragSpeed: [0.1, 5.0],
  dampFactor: [0.02, 1.0],
  tiltFactor: [0.0, 0.4],
  clickThreshold: [1, 30],
  dragResistance: [0.0, 1.0],
  zoomIn: [4, 40],
  zoomOut: [10, 100],
  zoomDamp: [0.02, 1.0],
  focusScale: [0.8, 3.5],
  dimScale: [0.05, 1.0],
  dimOpacity: [0.0, 1.0],
  curvatureStrength: [0.0, 0.2],
  rotationStrength: [0.0, 5.0],
  cullDistance: [6, 80],
  mapWidth: [60, 260],
  mapDotSize: [1, 6],
  fogNear: [5, 150],
  fogFar: [20, 300],
  enterStartOpacity: [0.0, 1.0],
  enterStartZ: [-100, 0],
  exitEndZ: [0, 100],
  transitionZDamp: [0.02, 1.0],
  enterOpacityDamp: [0.02, 1.0],
  exitOpacityDamp: [0.02, 1.0],
  enterStaggerDelay: [0, 2500],
  exitStaggerDelay: [0, 2000],
  cleanupTimeout: [200, 4000],
  exitSpreadY: [0, 15],
  enterSpreadY: [0, 15],
  transitionYDamp: [0.01, 1.0],
  filterOpacityDamp: [0.01, 1.0],
  filterScaleTarget: [0.1, 1.0],
  bgOpacity: [0.0, 1.0],
  bgSpeed: [0.0, 0.5],
  bgScale: [0.5, 15.0],
  bgLineThickness: [0.005, 0.2],
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function sanitizeGridConfig(raw = {}, fallback = DEFAULT_CONFIG) {
  const source = raw && typeof raw === "object" ? raw : {};
  const base = { ...DEFAULT_CONFIG, ...(fallback && typeof fallback === "object" ? fallback : {}) };
  const result = {};

  for (const key of Object.keys(DEFAULT_CONFIG)) {
    if (key === "bgColor") {
      const candidate = typeof source.bgColor === "string" ? source.bgColor.trim() : "";
      result.bgColor = HEX_COLOR_RE.test(candidate)
        ? candidate.toLowerCase()
        : HEX_COLOR_RE.test(String(base.bgColor || ""))
        ? String(base.bgColor).toLowerCase()
        : DEFAULT_CONFIG.bgColor;
      continue;
    }

    const bounds = GRID_NUMERIC_BOUNDS[key];
    const fallbackVal = Number.isFinite(Number(base[key])) ? Number(base[key]) : DEFAULT_CONFIG[key];
    const parsed = Number(source[key]);
    let val = source[key] !== undefined && source[key] !== "" && Number.isFinite(parsed)
      ? parsed
      : fallbackVal;

    if (bounds) {
      val = Math.max(bounds[0], Math.min(bounds[1], val));
    }
    if (key === "gridCols" || key === "enterStaggerDelay" || key === "exitStaggerDelay" || key === "cleanupTimeout" || key === "clickThreshold" || key === "mapWidth" || key === "mapDotSize") {
      val = Math.round(val);
    }
    result[key] = val;
  }

  // Keep fogFar strictly greater than fogNear
  if (result.fogFar <= result.fogNear + 5) {
    result.fogFar = result.fogNear + 10;
  }
  // Keep zoomOut >= zoomIn
  if (result.zoomOut < result.zoomIn) {
    result.zoomOut = result.zoomIn;
  }

  return result;
}

// Shared mutable ref read inside R3F useFrame loops (60fps, zero React rerender overhead)
export const CONFIG = { ...DEFAULT_CONFIG };

export function applyGridConfig(partial) {
  const clean = sanitizeGridConfig(partial, CONFIG);
  Object.assign(CONFIG, clean);
  return clean;
}