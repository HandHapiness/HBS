import React, { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { easing } from "maath";

const TEX_W = 2048;
const TEX_H = 440;
const TEX_ASPECT = TEX_W / TEX_H;

function drawWatermarkCanvas(canvas, { title, subtitle, isDark, isRtl }) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, TEX_W, TEX_H);

  const cleanTitle = String(title || "").trim();
  const cleanSubtitle = String(subtitle || "").trim();
  if (!cleanTitle) return;

  // Base ink color matches brand palette; mesh material controls subtle final opacity
  const primaryColor = isDark ? "#f5f0ea" : "#241811";
  const secondaryColor = isDark ? "#d6b89c" : "#6b5344";

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  try {
    ctx.direction = isRtl ? "rtl" : "ltr";
  } catch {
    // Ignore on browsers without canvas direction support
  }

  const displayTitle = isRtl ? cleanTitle : cleanTitle.toUpperCase();
  const maxWidth = TEX_W * 0.88;

  // Unique, minimal, professional geometric sans-serif typography
  const fontFamily = isRtl
    ? "'Cairo', 'Segoe UI', 'Tahoma', Arial, sans-serif"
    : "'Space Grotesk', 'Helvetica Neue', Helvetica, Arial, sans-serif";

  // Auto-size title so long translated names never clip
  let fontSize = 152;
  const minFontSize = 72;
  while (fontSize > minFontSize) {
    ctx.font = `500 ${fontSize}px ${fontFamily}`;
    const letterSpaceEstimate = isRtl ? 0 : fontSize * 0.14 * displayTitle.length;
    if (ctx.measureText(displayTitle).width + letterSpaceEstimate <= maxWidth) {
      break;
    }
    fontSize -= 6;
  }

  // Refined wide architectural tracking
  if ("letterSpacing" in ctx) {
    try {
      ctx.letterSpacing = isRtl ? "0px" : `${Math.round(fontSize * 0.14)}px`;
    } catch {
      // Ignore if unsupported
    }
  }

  const titleY = cleanSubtitle ? TEX_H * 0.42 : TEX_H * 0.5;
  ctx.font = `500 ${fontSize}px ${fontFamily}`;
  ctx.fillStyle = primaryColor;
  ctx.fillText(displayTitle, TEX_W / 2, titleY, maxWidth);

  if (cleanSubtitle) {
    const subSize = Math.max(24, Math.round(fontSize * 0.19));
    if ("letterSpacing" in ctx) {
      try {
        ctx.letterSpacing = isRtl ? "0px" : `${Math.round(subSize * 0.34)}px`;
      } catch {
        // Ignore if unsupported
      }
    }
    ctx.font = `500 ${subSize}px ${fontFamily}`;
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = secondaryColor;
    const subText = isRtl ? cleanSubtitle : cleanSubtitle.toUpperCase();
    ctx.fillText(subText, TEX_W / 2, titleY + fontSize * 0.76, maxWidth);
    ctx.globalAlpha = 1;
  }
}

/**
 * Subtle top-middle TradingView-style collection watermark rendered inside the 3D scene
 * at z = -2 (in front of TopologyBackground at -15, strictly behind product cards at 0).
 * Fades out completely whenever a product is opened / zoomed in.
 */
export function CollectionWatermark({
  title = "",
  subtitle = "",
  isDark = false,
  isRtl = false,
  isZoomedIn = false,
}) {
  const { camera } = useThree();
  const meshRef = useRef();
  const matRef = useRef();
  const resourcesRef = useRef(null);

  // Create and dispose the offscreen canvas texture strictly inside an effect
  useEffect(() => {
    if (typeof document === "undefined") return;
    const canvas = document.createElement("canvas");
    canvas.width = TEX_W;
    canvas.height = TEX_H;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;

    resourcesRef.current = { canvas, texture };
    if (matRef.current) {
      matRef.current.map = texture;
      matRef.current.needsUpdate = true;
    }

    return () => {
      if (matRef.current) {
        matRef.current.map = null;
      }
      texture.dispose();
      resourcesRef.current = null;
    };
  }, []);

  // Draw immediately, fade in smoothly on collection switch, and redraw once custom fonts finish loading
  useEffect(() => {
    const res = resourcesRef.current;
    if (!res || !title) return;

    const payload = { title, subtitle, isDark, isRtl };
    drawWatermarkCanvas(res.canvas, payload);
    res.texture.needsUpdate = true;

    if (matRef.current) {
      matRef.current.map = res.texture;
      matRef.current.needsUpdate = true;
      matRef.current.opacity = 0;
    }

    if (typeof document === "undefined" || !document.fonts) return;
    let active = true;
    const fontPromises = [];
    if (typeof document.fonts.load === "function") {
      try {
        fontPromises.push(
          Promise.resolve(document.fonts.load('500 120px "Space Grotesk"')).catch(() => null)
        );
        fontPromises.push(
          Promise.resolve(document.fonts.load('600 120px "Cairo"')).catch(() => null)
        );
      } catch {
        // Ignore font load API errors on older browsers
      }
    }
    Promise.allSettled([...fontPromises, document.fonts.ready]).then(() => {
      if (!active || !resourcesRef.current) return;
      drawWatermarkCanvas(resourcesRef.current.canvas, payload);
      resourcesRef.current.texture.needsUpdate = true;
    });

    return () => {
      active = false;
    };
  }, [title, subtitle, isDark, isRtl]);

  useFrame((_, delta) => {
    if (!meshRef.current || !matRef.current || !resourcesRef.current) return;

    const planeZ = -2;
    const dist = Math.max(0.5, camera.position.z - planeZ);
    const vFovRad = THREE.MathUtils.degToRad(camera.fov || 45);
    const visH = 2 * dist * Math.tan(vFovRad / 2);
    const visW = visH * (camera.aspect || 1);

    // Sleek, unobtrusive top-middle sizing across desktop and mobile
    const targetW = Math.min(visW * 0.72, visH * 0.24 * TEX_ASPECT);
    const targetH = targetW / TEX_ASPECT;
    const topMargin = visH * 0.045;
    const targetY = camera.position.y + visH / 2 - targetH / 2 - topMargin;

    meshRef.current.position.set(camera.position.x, targetY, planeZ);
    meshRef.current.scale.set(targetW, targetH, 1);

    // Hide completely when viewing a product; subtle TradingView opacity on collection grid
    const baseOpacity = isDark ? 0.09 : 0.085;
    const targetOpacity = !title || isZoomedIn ? 0 : baseOpacity;
    const dampTime = isZoomedIn ? 0.16 : 0.28;
    easing.damp(matRef.current, "opacity", targetOpacity, dampTime, Math.min(delta, 0.1));
  });

  return (
    <mesh
      ref={meshRef}
      position={[0, 0, -2]}
      renderOrder={0}
      frustumCulled={false}
    >
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        ref={matRef}
        transparent
        opacity={0}
        depthWrite={false}
        depthTest={true}
        fog={false}
        toneMapped={false}
      />
    </mesh>
  );
}
