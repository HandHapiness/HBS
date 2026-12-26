import * as THREE from "three";
import { CONFIG } from "./gridConfig";

// --- GLOBAL STATE ---
export const rigState = {
    target: new THREE.Vector3(0, 0, 0),
    current: new THREE.Vector3(0, 0, 0),
    velocity: new THREE.Vector3(0, 0, 0),
    zoom: CONFIG.zoomOut,
    isDragging: false,
    activeId: null,
    splitPreview: false,
    splitPanelWidthPx: 0,
};

// --- HELPER: Grid Dimensions ---
export const calculateGridDimensions = (count, settings) => {
    const maxCols = Math.max(1, Number(settings?.gridCols) || CONFIG.gridCols);
    const cols = count > 0 ? Math.min(maxCols, count) : maxCols;
    const rows = Math.max(1, Math.ceil(count / cols));
    const itemSize = Number(settings?.itemSize) || CONFIG.itemSize;
    const gap = settings?.gap !== undefined ? Number(settings.gap) : CONFIG.gap;
    const spacing = itemSize + gap;
    return {
        cols,
        rows,
        width: cols * spacing,
        height: rows * spacing,
    };
};

// Stable empty array to avoid unnecessary re-renders
export const EMPTY_COLORS = [];

// --- HELPER: Check if item matches filter ---
export const matchesFilter = (item, filter, colorFilter = EMPTY_COLORS) => {
    // Check type filter (sandals/slippers)
    let matchesType = true;
    if (filter !== "all") {
        const title = item.title.toLowerCase();
        if (filter === "sandals") matchesType = title.includes("sandal") || title.includes("sandals");
        else if (filter === "slippers") matchesType = title.includes("slipper") || title.includes("slippers") || title.includes("babouche") || title.includes("mule") || title.includes("mules");
    }

    // Check color filter (array - OR logic across colors)
    let matchesColor = true;
    if (colorFilter.length > 0) {
        const bagColor = item.primary_color || "";
        matchesColor = colorFilter.some((c) => {
            // Match gray variants (gray, dark_gray, light_gray) when "gray" is selected
            if (c === "gray") return bagColor.includes("gray");
            return bagColor === c;
        });
    }

    return matchesType && matchesColor;
};
