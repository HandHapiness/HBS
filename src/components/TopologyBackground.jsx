import React, { useEffect, useMemo, useRef } from "react";
import { useFrame, extend } from "@react-three/fiber";
import { shaderMaterial, Plane } from "@react-three/drei";
import * as THREE from "three";
import { easing } from "maath";
import vertexShader from "@/shaders/topography.vert";
import fragmentShader from "@/shaders/topography.frag";
import { getBgPatternIndex } from "@/components/grid/gridConfig";

function createEmptyTexture() {
  const tex = new THREE.DataTexture(
    new Uint8Array([0, 0, 0, 0]),
    1,
    1,
    THREE.RGBAFormat
  );
  tex.needsUpdate = true;
  return tex;
}

// --- 1. SHADER: CONFIGURABLE BACKGROUND PATTERN / TRANSPARENT PNG ---
const TopographyMaterial = shaderMaterial(
  {
    uTime: 0,
    uColor: new THREE.Color("#e0e0e0"),
    uResolution: new THREE.Vector2(1, 1),
    uOpacity: 1.0,
    uLineOpacity: 0.4,
    uScale: 3.0,
    uLineThickness: 0.03,
    uPattern: 0.0,
    uTexture: createEmptyTexture(),
    uHasTexture: 0.0,
    uImageLayout: 0.0,
    uImageTint: 0.0,
    uTexAspect: 1.0,
  },
  vertexShader,
  fragmentShader
);

extend({ TopographyMaterial });

export function TopologyBackground({
  isZoomedIn = false,
  quality = 1,
  color = "#e0e0e0",
  opacity = 0.4,
  speed = 0.05,
  scale = 3.0,
  lineThickness = 0.03,
  pattern = "topography",
  imageUrl = "",
  imageLayout = "tile",
  imageTint = false,
}) {
  const materialRef = useRef();
  const emptyTexture = useMemo(() => createEmptyTexture(), []);
  const textureStateRef = useRef({
    url: "",
    texture: null,
    aspect: 1.0,
  });
  const imageLayoutRef = useRef(imageLayout);

  useEffect(() => {
    imageLayoutRef.current = imageLayout;
    const tex = textureStateRef.current.texture;
    if (!tex) return;
    const wrapMode =
      imageLayout === "center" ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    if (tex.wrapS !== wrapMode || tex.wrapT !== wrapMode) {
      tex.wrapS = wrapMode;
      tex.wrapT = wrapMode;
      tex.needsUpdate = true;
    }
  }, [imageLayout]);

  // Load custom transparent PNG texture asynchronously into ref without Suspense or extra renders
  useEffect(() => {
    const cleanUrl = typeof imageUrl === "string" ? imageUrl.trim() : "";
    if (!cleanUrl) {
      if (textureStateRef.current.texture) {
        textureStateRef.current.texture.dispose();
      }
      textureStateRef.current = { url: "", texture: null, aspect: 1.0 };
      return;
    }

    let cancelled = false;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");

    loader.load(
      cleanUrl,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        const wrapMode =
          imageLayoutRef.current === "center"
            ? THREE.ClampToEdgeWrapping
            : THREE.RepeatWrapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        tex.wrapS = wrapMode;
        tex.wrapT = wrapMode;
        tex.needsUpdate = true;

        const w = tex.image?.width || 1;
        const h = tex.image?.height || 1;
        const aspect = w / Math.max(h, 1);

        if (textureStateRef.current.texture && textureStateRef.current.texture !== tex) {
          textureStateRef.current.texture.dispose();
        }
        textureStateRef.current = { url: cleanUrl, texture: tex, aspect };
      },
      undefined,
      () => {
        if (cancelled) return;
        if (textureStateRef.current.texture) {
          textureStateRef.current.texture.dispose();
        }
        textureStateRef.current = { url: "", texture: null, aspect: 1.0 };
      }
    );

    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  useEffect(() => {
    return () => {
      if (textureStateRef.current.texture) {
        textureStateRef.current.texture.dispose();
        textureStateRef.current.texture = null;
      }
      emptyTexture.dispose();
    };
  }, [emptyTexture]);

  // Fixed world-space dimensions (doesn't change with camera zoom)
  const planeWidth = 90;
  const planeHeight = 40;

  useFrame((_, delta) => {
    if (!materialRef.current) return;

    materialRef.current.uTime += delta * (speed / 0.05); // Normalize speed
    materialRef.current.uResolution.set(planeWidth, planeHeight);
    materialRef.current.uColor.set(color);
    materialRef.current.uLineOpacity = opacity;
    materialRef.current.uScale = scale;
    materialRef.current.uLineThickness = lineThickness;
    materialRef.current.uPattern = getBgPatternIndex(pattern);

    const activeTex = textureStateRef.current.texture;
    materialRef.current.uTexture = activeTex || emptyTexture;
    materialRef.current.uHasTexture = activeTex ? 1.0 : 0.0;
    materialRef.current.uImageLayout = imageLayout === "center" ? 1.0 : 0.0;
    materialRef.current.uImageTint = imageTint ? 1.0 : 0.0;
    materialRef.current.uTexAspect = textureStateRef.current.aspect || 1.0;

    // Tween opacity based on zoom state
    const targetOpacity = isZoomedIn ? 0.25 : 1.0;
    easing.damp(materialRef.current, "uOpacity", targetOpacity, 0.3, delta);
  });

  // Low quality mode: render simple solid color plane (no shader)
  if (quality < 0.5) {
    return (
      <Plane args={[planeWidth, planeHeight]} position={[0, 0, -15]} renderOrder={-1}>
        <meshBasicMaterial color="#e8e8e8" />
      </Plane>
    );
  }

  return (
    // Pass the calculated Width/Height to the geometry
    <Plane args={[planeWidth, planeHeight]} position={[0, 0, -15]} renderOrder={-1}>
      <topographyMaterial
        ref={materialRef}
        transparent
        depthWrite={false}
      />
    </Plane>
  );
}