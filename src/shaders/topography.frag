#pragma glslify: snoise = require('glsl-noise/simplex/2d')

uniform float uTime;
uniform vec3 uColor;
uniform vec2 uResolution;
uniform float uOpacity;
uniform float uLineOpacity;
uniform float uScale;
uniform float uLineThickness;
uniform float uPattern;
uniform sampler2D uTexture;
uniform float uHasTexture;
uniform float uImageLayout;
uniform float uImageTint;
uniform float uImageBlendMode;
uniform float uIsOpaque;
uniform float uTexAspect;
varying vec2 vUv;

float contourLine(float fieldVal, float thickness) {
  float lines = fract(fieldVal);
  return smoothstep(0.5 - thickness, 0.5, lines) - smoothstep(0.5, 0.5 + thickness, lines);
}

void main() {
  vec2 uv = vUv;

  // Correct aspect ratio based on the plane dimensions
  float aspect = uResolution.x / max(uResolution.y, 0.001);
  vec2 noiseUv = uv;
  noiseUv.x *= aspect;

  // Circle mask (aspect-corrected to stay perfectly round)
  vec2 centeredUv = uv - 0.5;
  centeredUv.x *= aspect;
  float dist = length(centeredUv);
  float radius = 0.6;
  float mask = 1.0 - smoothstep(radius - 0.01, radius + 0.01, dist);

  // Subtle film grain for procedural shapes
  float grain = (fract(sin(dot(vUv, vec2(12.9898, 78.233) * 2.0)) * 43758.5453) - 0.5) * 0.15;

  // Pattern 6: Custom Media Image (PNG, JPG, JPEG, WebP, SVG, or converted EPS motion)
  if (uPattern > 5.5) {
    if (uHasTexture < 0.5) {
      gl_FragColor = vec4(0.0);
      return;
    }

    float texAspect = max(uTexAspect, 0.1);
    vec2 sampleUv = vec2(0.5);
    float inBounds = 1.0;
    float finalMask = mask;

    if (uImageLayout < 0.5) {
      // Tiled seamless motion pattern mode
      vec2 tileUv = centeredUv * max(uScale * 0.65, 0.25);
      tileUv.x /= texAspect;
      tileUv += vec2(
        uTime * 0.028,
        sin(uTime * 0.22 + tileUv.x * 1.15) * 0.028
      );
      sampleUv = tileUv + 0.5;
      finalMask = 1.0 - smoothstep(0.56, 0.72, dist);
    } else {
      // Single centered motion image mode
      float breathe = 1.0 + sin(uTime * 0.35) * 0.022;
      float imgSize = max(uScale * 0.32, 0.18) * breathe;
      vec2 imgUv = centeredUv / imgSize;
      imgUv.x /= texAspect;
      imgUv.y += sin(uTime * 0.45) * 0.015;
      sampleUv = imgUv + 0.5;
      inBounds = step(0.0, sampleUv.x) * step(sampleUv.x, 1.0) * step(0.0, sampleUv.y) * step(sampleUv.y, 1.0);
      finalMask = 1.0 - smoothstep(0.46, 0.5, max(abs(uv.x - 0.5), abs(uv.y - 0.5)));
    }

    vec4 texColor = texture2D(uTexture, sampleUv);
    float lum = dot(texColor.rgb, vec3(0.299, 0.587, 0.114));

    // Blend mode:
    // 0 = auto (smart: extract dark lines if opaque + tinted, otherwise preserve original)
    // 1 = original image
    // 2 = extract dark lines on light background (e.g. black-on-white JPG/EPS)
    // 3 = extract light lines on dark background
    float effectiveAlpha = texColor.a;
    vec3 finalRgb = uImageTint > 0.5 ? uColor : texColor.rgb;

    if (uImageBlendMode > 1.5 && uImageBlendMode < 2.5) {
      // Extract dark lines / shapes
      effectiveAlpha = texColor.a * smoothstep(0.06, 0.75, 1.0 - lum);
      finalRgb = uImageTint > 0.5 ? uColor : texColor.rgb;
    } else if (uImageBlendMode > 2.5) {
      // Extract light lines / shapes
      effectiveAlpha = texColor.a * smoothstep(0.18, 0.85, lum);
      finalRgb = uImageTint > 0.5 ? uColor : texColor.rgb;
    } else if (uImageBlendMode < 0.5 && uIsOpaque > 0.5 && uImageTint > 0.5) {
      // Auto mode on opaque JPG/JPEG when user enables Tint w/ Line Color:
      // knock out bright background instead of filling screen with solid color
      effectiveAlpha = smoothstep(0.06, 0.75, 1.0 - lum);
      finalRgb = uColor;
    } else if (uImageBlendMode > 0.5 && uImageBlendMode < 1.5) {
      // Original image mode: keep RGB intact
      finalRgb = texColor.rgb;
      effectiveAlpha = texColor.a;
    } else if (uIsOpaque > 0.5 && uImageTint < 0.5) {
      // Auto mode on opaque JPG/JPEG without tint: keep artwork RGB cleanly
      finalRgb = texColor.rgb;
      effectiveAlpha = texColor.a;
    }

    float finalAlpha = effectiveAlpha * uLineOpacity * finalMask * uOpacity * inBounds;
    gl_FragColor = vec4(finalRgb, finalAlpha);
    return;
  }

  float pattern = 0.0;

  if (uPattern < 0.5) {
    // 0: Original Fluid Topography
    float n = snoise(noiseUv * uScale + uTime * 0.05);
    pattern = contourLine(n * 5.0, uLineThickness);
  } else if (uPattern < 1.5) {
    // 1: Moroccan Zellij Star & Octagon Lattice
    vec2 p = centeredUv * (uScale * 1.9);
    vec2 cid = floor(p);
    vec2 cell = fract(p) - 0.5;
    float k = 0.70710678;
    vec2 rcell = vec2(cell.x * k - cell.y * k, cell.x * k + cell.y * k);
    float sq1 = max(abs(cell.x), abs(cell.y));
    float sq2 = max(abs(rcell.x), abs(rcell.y));
    float star8 = min(sq1, sq2);
    float oct = max(sq1, sq2);
    float breath = 0.04 * sin(uTime * 0.45 + (cid.x + cid.y) * 0.9 + dist * 6.0);
    float p1 = contourLine(star8 * 3.0 + breath, uLineThickness * 1.4);
    float p2 = contourLine(oct * 2.0 - breath, uLineThickness * 1.2);
    float frame = smoothstep(0.5 - uLineThickness * 0.7, 0.5, sq1);
    pattern = clamp(max(max(p1, p2 * 0.85), frame * 0.55), 0.0, 1.0);
  } else if (uPattern < 2.5) {
    // 2: Moorish Scalloped Horseshoe Arches
    vec2 p = centeredUv * (uScale * 2.1);
    float row = floor(p.y);
    p.x += mod(row, 2.0) * 0.5;
    vec2 cell = fract(p) - vec2(0.5, 0.36);
    float ax = abs(cell.x);
    float upper = length(vec2(ax + 0.06, cell.y - 0.12));
    float lower = ax + 0.06;
    float archD = cell.y > 0.12 ? upper : lower;
    float wave = 0.04 * sin(uTime * 0.45 - row * 0.8 + p.x * 0.6);
    float ribs = contourLine(archD * 3.6 + wave, uLineThickness * 1.4);
    float baseLine = contourLine(p.y + 0.5, uLineThickness * 0.8);
    pattern = clamp(max(ribs, baseLine * 0.55), 0.0, 1.0);
  } else if (uPattern < 3.5) {
    // 3: Woven Palm & Raffia Basketweave
    vec2 p = centeredUv * (uScale * 2.5);
    float k = 0.70710678;
    vec2 q = vec2(p.x * k - p.y * k, p.x * k + p.y * k);
    q += 0.09 * vec2(sin(q.y * 1.4 + uTime * 0.45), cos(q.x * 1.4 - uTime * 0.4));
    vec2 id = floor(q);
    vec2 f = fract(q);
    float parity = mod(id.x + id.y, 2.0);
    float strandH = contourLine(f.y * 2.0, uLineThickness * 1.6);
    float strandV = contourLine(f.x * 2.0, uLineThickness * 1.6);
    float overUnder = mix(
      max(strandH, strandV * 0.35),
      max(strandV, strandH * 0.35),
      parity
    );
    float seam = max(
      smoothstep(0.5 - uLineThickness * 0.6, 0.5, abs(f.x - 0.5)),
      smoothstep(0.5 - uLineThickness * 0.6, 0.5, abs(f.y - 0.5))
    );
    pattern = clamp(max(overUnder, seam * 0.45), 0.0, 1.0);
  } else if (uPattern < 4.5) {
    // 4: Concentric Oasis Ripples
    vec2 p = centeredUv * (uScale * 1.6);
    float t = uTime * 0.25;
    vec2 c2 = vec2(cos(t * 0.7), sin(t * 0.5)) * 0.55;
    vec2 c3 = vec2(-cos(t * 0.6), sin(t * 0.8)) * 0.55;
    float d1 = length(p);
    float d2 = length(p - c2);
    float d3 = length(p - c3);
    float field = d1 * 2.8 - t * 0.5 + 0.16 * sin(d2 * 5.0 - t) + 0.16 * cos(d3 * 5.0 - t * 1.1);
    pattern = contourLine(field, uLineThickness * 1.4);
  } else {
    // 5: Sahara Silk Dunes
    vec2 p = centeredUv * (uScale * 1.4);
    float t = uTime * 0.12;
    float n = snoise(p * 0.75 + vec2(t, t * 0.3));
    float ridge = p.y * 2.4 + 0.55 * sin(p.x * 1.7 + t * 2.0) + 0.45 * n;
    pattern = contourLine(ridge * 2.2, uLineThickness * 1.3);
  }

  vec3 finalColor = uColor + grain;
  gl_FragColor = vec4(finalColor, pattern * uLineOpacity * mask * uOpacity);
}
