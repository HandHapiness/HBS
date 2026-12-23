import React, { useEffect, useMemo, useRef } from "react";
import { useControls, button } from "leva";
import {
  DEFAULT_CONFIG,
  BG_PATTERN_OPTIONS,
  BG_IMAGE_LAYOUTS,
  BG_IMAGE_BLEND_MODES,
  sanitizeGridConfig,
  applyGridConfig,
} from "./gridConfig";

const BG_PATTERN_LEVA_OPTIONS = Object.fromEntries(
  BG_PATTERN_OPTIONS.map((opt) => [opt.label, opt.id])
);

const BG_LAYOUT_LEVA_OPTIONS = Object.fromEntries(
  BG_IMAGE_LAYOUTS.map((opt) => [opt.label, opt.id])
);

const BG_BLEND_LEVA_OPTIONS = Object.fromEntries(
  BG_IMAGE_BLEND_MODES.map((opt) => [opt.label, opt.id])
);

// Full Leva control panel mounted ONLY inside Admin 3D Studio (/admin/studio)
// Regular storefront visitors never mount this component, so saved settings are never overwritten.
export function StudioLevaControls({
  initialConfig,
  onUpdate,
  controlsApiRef,
  onUploadStatus,
}) {
  const init = useMemo(
    () => sanitizeGridConfig(initialConfig, DEFAULT_CONFIG),
    // Initialize sliders once from the loaded saved config; Reset button updates via Leva set()
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const fileInputRef = useRef(null);
  const setBgRef = useRef(null);
  const bgLibraryRef = useRef(Array.isArray(init.bgImageLibrary) ? init.bgImageLibrary : []);
  const onUploadStatusRef = useRef(onUploadStatus);
  useEffect(() => {
    onUploadStatusRef.current = onUploadStatus;
  }, [onUploadStatus]);

  const [layout, setLayout] = useControls(
    "Grid Layout",
    () => ({
      gridCols: { value: init.gridCols, min: 2, max: 16, step: 1, label: "Columns" },
      itemSize: { value: init.itemSize, min: 1.0, max: 6.0, step: 0.1, label: "Card Size" },
      gap: { value: init.gap, min: 0.0, max: 3.0, step: 0.05, label: "Card Gap" },
      titleFontSize: { value: init.titleFontSize, min: 0.6, max: 3.0, step: 0.05, label: "Title Size" },
      priceFontSize: { value: init.priceFontSize, min: 0.6, max: 3.0, step: 0.05, label: "Price Size" },
    }),
    { collapsed: false, order: 0 }
  );

  const [view, setView] = useControls(
    "Curve & Camera",
    () => ({
      curvatureStrength: { value: init.curvatureStrength, min: 0, max: 0.2, step: 0.001, label: "Curve Strength" },
      rotationStrength: { value: init.rotationStrength, min: 0, max: 5, step: 0.1, label: "Curve Rotation" },
      zoomOut: { value: init.zoomOut, min: 10, max: 100, step: 1, label: "Zoom Out" },
      zoomIn: { value: init.zoomIn, min: 4, max: 40, step: 1, label: "Zoom In" },
      zoomDamp: { value: init.zoomDamp, min: 0.02, max: 1.0, step: 0.01, label: "Zoom Smoothness" },
      fogNear: { value: init.fogNear, min: 5, max: 150, step: 1, label: "Fog Start" },
      fogFar: { value: init.fogFar, min: 20, max: 300, step: 1, label: "Fog End" },
      cullDistance: { value: init.cullDistance, min: 6, max: 80, step: 1, label: "Render Distance" },
    }),
    { collapsed: false, order: 1 }
  );

  const [focus, setFocus] = useControls(
    "Focus & Dim",
    () => ({
      focusScale: { value: init.focusScale, min: 0.8, max: 3.5, step: 0.05, label: "Selected Scale" },
      dimScale: { value: init.dimScale, min: 0.05, max: 1.0, step: 0.05, label: "Others Scale" },
      dimOpacity: { value: init.dimOpacity, min: 0, max: 1, step: 0.05, label: "Others Opacity" },
      filterScaleTarget: { value: init.filterScaleTarget, min: 0.1, max: 1.0, step: 0.05, label: "Filtered Scale" },
    }),
    { collapsed: true, order: 2 }
  );

  const [physics, setPhysics] = useControls(
    "Physics & Moves",
    () => ({
      dragSpeed: { value: init.dragSpeed, min: 0.1, max: 5.0, step: 0.1, label: "Drag Speed" },
      dampFactor: { value: init.dampFactor, min: 0.02, max: 1.0, step: 0.01, label: "Inertia / Damp" },
      tiltFactor: { value: init.tiltFactor, min: 0, max: 0.4, step: 0.01, label: "Camera Tilt" },
      dragResistance: { value: init.dragResistance, min: 0, max: 1.0, step: 0.05, label: "Edge Resistance" },
      clickThreshold: { value: init.clickThreshold, min: 1, max: 30, step: 1, label: "Click Threshold" },
    }),
    { collapsed: true, order: 3 }
  );

  const [transition, setTransition] = useControls(
    "Transitions",
    () => ({
      enterStartOpacity: { value: init.enterStartOpacity, min: 0, max: 1, step: 0.05, label: "Enter Opacity" },
      enterStartZ: { value: init.enterStartZ, min: -100, max: 0, step: 1, label: "Enter Z Depth" },
      exitEndZ: { value: init.exitEndZ, min: 0, max: 100, step: 1, label: "Exit Z Depth" },
      transitionZDamp: { value: init.transitionZDamp, min: 0.02, max: 1.0, step: 0.01, label: "Z Speed" },
      enterOpacityDamp: { value: init.enterOpacityDamp, min: 0.02, max: 1.0, step: 0.01, label: "Fade In Speed" },
      exitOpacityDamp: { value: init.exitOpacityDamp, min: 0.02, max: 1.0, step: 0.01, label: "Fade Out Speed" },
      enterStaggerDelay: { value: init.enterStaggerDelay, min: 0, max: 2500, step: 50, label: "Enter Stagger (ms)" },
      exitStaggerDelay: { value: init.exitStaggerDelay, min: 0, max: 2000, step: 50, label: "Exit Stagger (ms)" },
      cleanupTimeout: { value: init.cleanupTimeout, min: 200, max: 4000, step: 100, label: "Cleanup (ms)" },
      exitSpreadY: { value: init.exitSpreadY, min: 0, max: 15, step: 0.5, label: "Exit Spread Y" },
      enterSpreadY: { value: init.enterSpreadY, min: 0, max: 15, step: 0.5, label: "Enter Spread Y" },
      transitionYDamp: { value: init.transitionYDamp, min: 0.01, max: 1.0, step: 0.01, label: "Y Speed" },
      filterOpacityDamp: { value: init.filterOpacityDamp, min: 0.01, max: 1.0, step: 0.01, label: "Filter Fade Speed" },
    }),
    { collapsed: true, order: 4 }
  );

  const [bg, setBg] = useControls(
    "BG Shader",
    () => ({
      bgPattern: {
        value: init.bgPattern,
        options: BG_PATTERN_LEVA_OPTIONS,
        label: "Shape / Pattern",
      },
      bgColor: { value: init.bgColor, label: "Line Color" },
      bgOpacity: { value: init.bgOpacity, min: 0, max: 1, step: 0.02, label: "Opacity" },
      bgSpeed: { value: init.bgSpeed, min: 0, max: 0.5, step: 0.005, label: "Wave Speed" },
      bgScale: { value: init.bgScale, min: 0.5, max: 15, step: 0.25, label: "Pattern Scale" },
      bgLineThickness: { value: init.bgLineThickness, min: 0.005, max: 0.2, step: 0.005, label: "Line Thickness" },
      bgImageLayout: {
        value: init.bgImageLayout,
        options: BG_LAYOUT_LEVA_OPTIONS,
        label: "Media Layout",
      },
      bgImageBlendMode: {
        value: init.bgImageBlendMode,
        options: BG_BLEND_LEVA_OPTIONS,
        label: "Blend Mode",
      },
      bgImageTint: { value: init.bgImageTint, label: "Tint w/ Line Color" },
      bgImageUrl: { value: init.bgImageUrl, label: "Active Media URL" },
      "Upload Media (Multi)": button(() => {
        fileInputRef.current?.click();
      }),
      "Clear Active Media": button(() => {
        if (setBgRef.current) {
          setBgRef.current({ bgImageUrl: "", bgPattern: "topography" });
        }
        if (onUploadStatusRef.current) {
          onUploadStatusRef.current("success", "Active media cleared — switched back to Topography.");
        }
      }),
    }),
    { collapsed: false, order: 5 }
  );

  useEffect(() => {
    setBgRef.current = setBg;
  }, [setBg]);

  const onUpdateRef = useRef(onUpdate);
  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  const emitMerged = (nextBgOverride = null) => {
    const merged = applyGridConfig({
      ...layout,
      ...view,
      ...focus,
      ...physics,
      ...transition,
      ...(nextBgOverride || bg),
      bgImageLibrary: bgLibraryRef.current,
    });
    if (onUpdateRef.current) onUpdateRef.current(merged);
  };

  const handleMediaUpload = async (e) => {
    const selectedFiles = Array.from(e.target.files || []);
    e.target.value = "";
    if (selectedFiles.length === 0) return;

    const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
    if (!token) {
      if (onUploadStatusRef.current) {
        onUploadStatusRef.current("error", "Admin session missing. Please log in again.");
      }
      return;
    }

    if (onUploadStatusRef.current) {
      onUploadStatusRef.current(
        "success",
        `Uploading ${selectedFiles.length} file${selectedFiles.length > 1 ? "s" : ""}...`
      );
    }

    try {
      const formData = new FormData();
      selectedFiles.forEach((file) => {
        formData.append("files", file);
      });
      const res = await fetch("/api/admin/upload?folder=backgrounds", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });
      const data = await res.json();
      const uploadedFiles =
        Array.isArray(data?.files) && data.files.length > 0
          ? data.files
          : data?.url
          ? [
              {
                id: `bg_${Date.now()}`,
                url: data.url,
                sourceUrl: data.url,
                name: selectedFiles[0]?.name || "background",
                ext: (selectedFiles[0]?.name || "").split(".").pop()?.toLowerCase() || "png",
                isMotion: false,
                converted: false,
              },
            ]
          : [];

      if (!res.ok || uploadedFiles.length === 0) {
        throw new Error(data?.error || "Media upload failed");
      }

      const existing = Array.isArray(bgLibraryRef.current) ? bgLibraryRef.current : [];
      const seenUrls = new Set(existing.map((it) => it.url));
      const newEntries = uploadedFiles
        .filter((f) => f?.url && !seenUrls.has(f.url))
        .map((f) => ({
          id: f.id || `bg_${Date.now()}_${Math.round(Math.random() * 1e6)}`,
          url: f.url,
          sourceUrl: f.sourceUrl || f.url,
          name: f.name || "background",
          ext: f.ext || "png",
          isMotion: Boolean(f.isMotion || f.ext === "eps"),
          converted: Boolean(f.converted),
        }));
      bgLibraryRef.current = [...newEntries, ...existing].slice(0, 50);

      const firstRenderable =
        uploadedFiles.find((f) => !String(f.url || "").toLowerCase().endsWith(".eps")) ||
        uploadedFiles[0];

      setBg({
        bgPattern: "custom-png",
        bgImageUrl: firstRenderable.url,
      });
      emitMerged({
        ...bg,
        bgPattern: "custom-png",
        bgImageUrl: firstRenderable.url,
      });

      const epsConvertedCount = uploadedFiles.filter((f) => f.ext === "eps" && f.converted).length;
      if (onUploadStatusRef.current) {
        const msg = epsConvertedCount > 0
          ? `${uploadedFiles.length} uploaded (${epsConvertedCount} EPS converted)! Click 'Save Permanently' to publish.`
          : `${uploadedFiles.length} file${uploadedFiles.length > 1 ? "s" : ""} uploaded & applied! Click 'Save Permanently' to publish.`;
        onUploadStatusRef.current("success", msg);
      }
    } catch (err) {
      if (onUploadStatusRef.current) {
        onUploadStatusRef.current("error", err.message || "Failed to upload media");
      }
    }
  };

  useEffect(() => {
    const merged = applyGridConfig({
      ...layout,
      ...view,
      ...focus,
      ...physics,
      ...transition,
      ...bg,
      bgImageLibrary: bgLibraryRef.current,
    });
    if (onUpdateRef.current) onUpdateRef.current(merged);
  }, [layout, view, focus, physics, transition, bg]);

  // Expose reset/apply helpers to the floating Admin Studio toolbar
  useEffect(() => {
    if (!controlsApiRef) return;
    controlsApiRef.current = {
      applyPreset: (targetRaw) => {
        const next = sanitizeGridConfig(targetRaw, DEFAULT_CONFIG);
        setLayout({
          gridCols: next.gridCols,
          itemSize: next.itemSize,
          gap: next.gap,
          titleFontSize: next.titleFontSize,
          priceFontSize: next.priceFontSize,
        });
        setView({
          curvatureStrength: next.curvatureStrength,
          rotationStrength: next.rotationStrength,
          zoomOut: next.zoomOut,
          zoomIn: next.zoomIn,
          zoomDamp: next.zoomDamp,
          fogNear: next.fogNear,
          fogFar: next.fogFar,
          cullDistance: next.cullDistance,
        });
        setFocus({
          focusScale: next.focusScale,
          dimScale: next.dimScale,
          dimOpacity: next.dimOpacity,
          filterScaleTarget: next.filterScaleTarget,
        });
        setPhysics({
          dragSpeed: next.dragSpeed,
          dampFactor: next.dampFactor,
          tiltFactor: next.tiltFactor,
          dragResistance: next.dragResistance,
          clickThreshold: next.clickThreshold,
        });
        setTransition({
          enterStartOpacity: next.enterStartOpacity,
          enterStartZ: next.enterStartZ,
          exitEndZ: next.exitEndZ,
          transitionZDamp: next.transitionZDamp,
          enterOpacityDamp: next.enterOpacityDamp,
          exitOpacityDamp: next.exitOpacityDamp,
          enterStaggerDelay: next.enterStaggerDelay,
          exitStaggerDelay: next.exitStaggerDelay,
          cleanupTimeout: next.cleanupTimeout,
          exitSpreadY: next.exitSpreadY,
          enterSpreadY: next.enterSpreadY,
          transitionYDamp: next.transitionYDamp,
          filterOpacityDamp: next.filterOpacityDamp,
        });
        bgLibraryRef.current = Array.isArray(next.bgImageLibrary) ? next.bgImageLibrary : [];
        setBg({
          bgPattern: next.bgPattern,
          bgColor: next.bgColor,
          bgOpacity: next.bgOpacity,
          bgSpeed: next.bgSpeed,
          bgScale: next.bgScale,
          bgLineThickness: next.bgLineThickness,
          bgImageLayout: next.bgImageLayout,
          bgImageBlendMode: next.bgImageBlendMode,
          bgImageTint: next.bgImageTint,
          bgImageUrl: next.bgImageUrl,
        });
      },
    };
  }, [controlsApiRef, setLayout, setView, setFocus, setPhysics, setTransition, setBg]);

  return (
    <input
      ref={fileInputRef}
      type="file"
      multiple
      accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml,.eps,application/postscript,application/eps,application/x-eps,image/x-eps"
      onChange={handleMediaUpload}
      style={{ display: "none" }}
      aria-hidden="true"
    />
  );
}
