import * as THREE from 'three';
import type { HeroCameraView } from '../../utils/heroStagePhysics.ts';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

let softwareGL = false;

/** Use the actual canvas context. No temporary WebGL context is needed to
 * determine pacing, and the fallback can run before Three allocates resources. */
function softwareContext(gl: WebGL2RenderingContext) {
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '') : '';
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(name);
}

export interface StudioPalette {
  copper: THREE.MeshPhysicalMaterial;
  gold: THREE.MeshPhysicalMaterial;
  titanium: THREE.MeshPhysicalMaterial;
  obsidian: THREE.MeshPhysicalMaterial;
  ceramic: THREE.MeshPhysicalMaterial;
  cyanGlow: THREE.MeshStandardMaterial;
  emeraldGlow: THREE.MeshStandardMaterial;
  violetGlow: THREE.MeshStandardMaterial;
  amberGlow: THREE.MeshStandardMaterial;
  crimsonGlow: THREE.MeshStandardMaterial;
}

/**
 * Museum-grade brushed rose-copper, champagne-brass, satin-titanium, alabaster ceramic,
 * and jewel-toned luminous accents inspired by the Unified Cover Plate.
 */
export function createStudioPalette(): StudioPalette {
  return {
    copper: new THREE.MeshPhysicalMaterial({
      color: 0xc86428,
      metalness: 0.86,
      roughness: 0.24,
      clearcoat: 0.36,
      clearcoatRoughness: 0.18,
    }),
    gold: new THREE.MeshPhysicalMaterial({
      color: 0xd47d42,
      metalness: 0.88,
      roughness: 0.22,
      clearcoat: 0.4,
      clearcoatRoughness: 0.18,
    }),
    titanium: new THREE.MeshPhysicalMaterial({
      color: 0x9aa9a8,
      metalness: 0.76,
      roughness: 0.28,
      clearcoat: 0.24,
      clearcoatRoughness: 0.25,
    }),
    obsidian: new THREE.MeshPhysicalMaterial({
      color: 0x13282b,
      metalness: 0.44,
      roughness: 0.42,
      clearcoat: 0.3,
      clearcoatRoughness: 0.32,
    }),
    ceramic: new THREE.MeshPhysicalMaterial({
      color: 0xf4efe4,
      metalness: 0.06,
      roughness: 0.24,
      clearcoat: 0.55,
      clearcoatRoughness: 0.14,
    }),
    cyanGlow: new THREE.MeshStandardMaterial({
      color: 0x136f6a,
      emissive: 0x2ea89a,
      emissiveIntensity: 0.74,
      metalness: 0.18,
      roughness: 0.2,
    }),
    emeraldGlow: new THREE.MeshStandardMaterial({
      color: 0x133f40,
      emissive: 0x1fa396,
      emissiveIntensity: 0.72,
      metalness: 0.16,
      roughness: 0.22,
    }),
    violetGlow: new THREE.MeshStandardMaterial({
      color: 0x2b5d5e,
      emissive: 0x4db8ad,
      emissiveIntensity: 0.64,
      metalness: 0.18,
      roughness: 0.24,
    }),
    amberGlow: new THREE.MeshStandardMaterial({
      color: 0xc25824,
      emissive: 0xe67c3c,
      emissiveIntensity: 0.82,
      metalness: 0.22,
      roughness: 0.22,
    }),
    crimsonGlow: new THREE.MeshStandardMaterial({
      color: 0xb3471e,
      emissive: 0xd96432,
      emissiveIntensity: 0.78,
      metalness: 0.18,
      roughness: 0.24,
    }),
  };
}

/**
 * Generates a smooth radial-gradient circular glow texture so THREE.Points
 * render as soft optical photon orbs rather than harsh square pixels.
 */
export function createSoftParticleTexture(doc: Document = document): THREE.CanvasTexture {
  const cv = doc.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const ctx = cv.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.32, 'rgba(255, 255, 255, 0.82)');
    grad.addColorStop(0.68, 'rgba(255, 255, 255, 0.22)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface BlownGlassOptions {
  coreColor?: number;
  rimColor?: number;
  lightCoreColor?: number;
  lightRimColor?: number;
  opacity?: number;
  rimPower?: number;
  specularIntensity?: number;
  pulseSpeed?: number;
  doubleSided?: boolean;
}

const BLOWN_GLASS_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BLOWN_GLASS_FRAG = /* glsl */ `
  uniform vec3 uCoreDark;
  uniform vec3 uRimDark;
  uniform vec3 uCoreLight;
  uniform vec3 uRimLight;
  uniform float uOpacity;
  uniform float uRimPower;
  uniform float uSpecIntensity;
  uniform float uIsLight;
  uniform float uTime;
  uniform float uPulseSpeed;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, uRimPower);

    vec3 coreCol = mix(uCoreDark, uCoreLight, uIsLight);
    vec3 rimCol = mix(uRimDark, uRimLight, uIsLight);

    // Dual studio softbox specular highlights for liquid-glass sheen
    vec3 L1 = normalize(vec3(0.55, 0.78, 0.52));
    vec3 L2 = normalize(vec3(-0.62, 0.42, -0.45));
    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);
    float spec1 = pow(max(dot(N, H1), 0.0), 56.0);
    float spec2 = pow(max(dot(N, H2), 0.0), 28.0) * 0.38;
    float spec = (spec1 + spec2) * uSpecIntensity;

    // Gentle internal caustic wave shimmer
    float shimmer = 1.0;
    if (uPulseSpeed > 0.001) {
      shimmer = 0.9 + 0.1 * sin(vUv.y * 18.8495 - uTime * uPulseSpeed);
    }

    vec3 col = mix(coreCol, rimCol, clamp(fresnel * 1.15, 0.0, 1.0)) * shimmer;
    vec3 specTint = mix(vec3(1.0, 0.98, 0.94), vec3(1.0), uIsLight);
    col += specTint * spec;

    float baseAlpha = uOpacity * mix(0.26, 0.34, uIsLight);
    float rimAlpha = fresnel * min(0.92, uOpacity * mix(1.45, 1.75, uIsLight));
    float alpha = clamp(baseAlpha + rimAlpha + spec * 0.52, 0.03, 0.95);

    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Single-pass refractive-look Murano blown-glass ShaderMaterial.
 * Automatically adapts between Dark Obsidian Observatory and Light Warm-Paper Gallery!
 */
export function createBlownGlassMaterial(opts: BlownGlassOptions = {}): THREE.ShaderMaterial {
  const coreDark = new THREE.Color(opts.coreColor ?? 0x1fa396);
  const rimDark = new THREE.Color(opts.rimColor ?? 0x80ead9);
  const coreLight = new THREE.Color(opts.lightCoreColor ?? opts.coreColor ?? 0x3ba89e);
  const rimLight = new THREE.Color(opts.lightRimColor ?? 0x133f40);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uCoreDark: { value: coreDark },
      uRimDark: { value: rimDark },
      uCoreLight: { value: coreLight },
      uRimLight: { value: rimLight },
      uOpacity: { value: opts.opacity ?? 0.42 },
      uRimPower: { value: opts.rimPower ?? 2.15 },
      uSpecIntensity: { value: opts.specularIntensity ?? 0.85 },
      uIsLight: { value: 0 },
      uTime: { value: 0 },
      uPulseSpeed: { value: opts.pulseSpeed ?? 0 },
    },
    vertexShader: BLOWN_GLASS_VERT,
    fragmentShader: BLOWN_GLASS_FRAG,
    transparent: true,
    depthWrite: false,
    side: opts.doubleSided === false ? THREE.FrontSide : THREE.DoubleSide,
  });
  mat.userData.isHeroGlass = true;
  return mat;
}

/**
 * Build an engraved museum astrolabe / polar protractor floor that blends naturally
 * into both warm ivory paper and deep night observatory backdrops.
 */
export function createObservatoryFloor(y = -2.0, radius = 5.4): THREE.Group {
  const group = new THREE.Group();
  group.name = 'h3d-floor-group';
  group.position.y = y;

  // Translucent museum plinth disc (subtle grounding shadow receiver without harsh dark cutout)
  const discGeo = new THREE.CircleGeometry(radius, 72);
  const discMat = new THREE.MeshStandardMaterial({
    color: 0x0a2327,
    roughness: 0.84,
    metalness: 0.1,
    transparent: true,
    opacity: 0.44,
  });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.name = 'h3d-floor-disc';
  disc.rotation.x = -Math.PI / 2;
  disc.receiveShadow = true;
  group.add(disc);

  // Concentric precision azimuth rings
  const ringRadii = [radius * 0.28, radius * 0.56, radius * 0.84, radius * 0.98];
  ringRadii.forEach((r, idx) => {
    const pts: THREE.Vector3[] = [];
    const segs = 96;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0.008, Math.sin(a) * r));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const isOuter = idx >= 2;
    const mat = new THREE.LineBasicMaterial({
      color: idx === 3 ? 0xc46834 : 0x326567,
      transparent: true,
      opacity: idx === 3 ? 0.44 : isOuter ? 0.3 : 0.2,
    });
    const line = new THREE.Line(geo, mat);
    line.name = idx === 3 ? 'h3d-floor-brass-ring' : 'h3d-floor-grid-line';
    group.add(line);
  });

  // 36 Precision 10-degree protractor tick marks around the outer ring
  const tickPts: THREE.Vector3[] = [];
  const rOuter = radius * 0.98;
  for (let deg = 0; deg < 360; deg += 10) {
    const a = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const rInner = rOuter - (isMajor ? 0.24 : 0.11);
    tickPts.push(
      new THREE.Vector3(Math.cos(a) * rInner, 0.009, Math.sin(a) * rInner),
      new THREE.Vector3(Math.cos(a) * rOuter, 0.009, Math.sin(a) * rOuter),
    );
  }
  const tickGeo = new THREE.BufferGeometry().setFromPoints(tickPts);
  const tickMat = new THREE.LineBasicMaterial({
    color: 0xc46834,
    transparent: true,
    opacity: 0.38,
  });
  const ticks = new THREE.LineSegments(tickGeo, tickMat);
  ticks.name = 'h3d-floor-brass-ring';
  group.add(ticks);

  // Cardinal & 45° crosshair hairlines
  const axesPts: THREE.Vector3[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    const span = radius * 0.84;
    axesPts.push(
      new THREE.Vector3(-Math.cos(a) * span, 0.006, -Math.sin(a) * span),
      new THREE.Vector3(Math.cos(a) * span, 0.006, Math.sin(a) * span),
    );
  }
  const axesGeo = new THREE.BufferGeometry().setFromPoints(axesPts);
  const axesMat = new THREE.LineBasicMaterial({
    color: 0x326567,
    transparent: true,
    opacity: 0.22,
  });
  const cross = new THREE.LineSegments(axesGeo, axesMat);
  cross.name = 'h3d-floor-grid-line';
  group.add(cross);

  return group;
}

/** Build a soft optical dust backdrop using circular gradient sprites (single Points draw call). */
export function createAmbientFieldStars(count = 110, spread = 18, doc?: Document): THREE.Points {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const c1 = new THREE.Color(0x80ead9);
  const c2 = new THREE.Color(0xffbd8a);
  const tmp = new THREE.Color();

  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  for (let i = 0; i < count; i++) {
    const r = spread * (0.48 + rand() * 0.52);
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi) * 0.62 + 1.2;
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    tmp.copy(c1).lerp(c2, rand() * 0.55);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const spriteTex =
    typeof document !== 'undefined' ? createSoftParticleTexture(doc ?? document) : null;
  const mat = new THREE.PointsMaterial({
    size: 0.14,
    map: spriteTex ?? undefined,
    vertexColors: true,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.name = 'h3d-ambient-stars';
  return pts;
}

/**
 * Create a refined editorial billboard sprite label for 3D coordinate axes (+z, +x, +y).
 */
function createAxisSpriteLabel(doc: Document, text: string, hexColor: string): THREE.Sprite {
  const cv = doc.createElement('canvas');
  cv.width = 96;
  cv.height = 96;
  const ctx = cv.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = 'rgba(8, 37, 44, 0.84)';
    ctx.beginPath();
    ctx.arc(48, 48, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hexColor;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f4f7f5';
    ctx.font = 'bold 51px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 48, 46);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, opacity: 0.86 });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(.611, .611, 1);
  return sprite;
}

/**
 * Create a textbook-convention spherical-coordinate triad mapped onto Three.js Y-up:
 *   Three +Y -> Textbook +z (polar axis, θ = 0°)
 *   Three +X -> Textbook +x (φ = 0°)
 *   Three +Z -> Textbook +y (φ = 90°)
 */
export function createCoordinateTriad(doc: Document, originY = -1.94, length = 1.05): THREE.Group {
  const group = new THREE.Group();
  group.name = 'h3d-coord-triad';
  group.position.set(-3.15, originY, -2.65);

  const axes: Array<{ dir: THREE.Vector3; color: number; hex: string; label: string }> = [
    { dir: new THREE.Vector3(0, 1, 0), color: 0xc86428, hex: '#ffac72', label: 'z' },
    { dir: new THREE.Vector3(1, 0, 0), color: 0x14877a, hex: '#80ead9', label: 'x' },
    { dir: new THREE.Vector3(0, 0, 1), color: 0x526b6b, hex: '#b8ccc9', label: 'y' },
  ];

  for (const ax of axes) {
    const end = ax.dir.clone().multiplyScalar(length);
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, length, 8),
      new THREE.MeshBasicMaterial({ color: ax.color, transparent: true, opacity: 0.78 }),
    );
    shaft.position.copy(end).multiplyScalar(0.5);
    shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ax.dir);
    group.add(shaft);

    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.042, 0.13, 12),
      new THREE.MeshBasicMaterial({ color: ax.color }),
    );
    tip.position.copy(end);
    tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ax.dir);
    group.add(tip);

    const lbl = createAxisSpriteLabel(doc, ax.label, ax.hex);
    lbl.position.copy(end).addScaledVector(ax.dir, 0.28);
    group.add(lbl);
  }

  return group;
}

const PATTERN_GLASS_VERT = /* glsl */ `
  attribute float aGain;
  attribute float aGrating;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;
  varying float vGain;
  varying float vGrating;
  varying float vRadial;

  void main() {
    vUv = uv;
    vGain = aGain;
    vGrating = aGrating;
    vRadial = length(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PATTERN_GLASS_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uIsLight;
  uniform float uOpacity;
  uniform float uWaveSpeed;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;
  varying float vGain;
  varying float vGrating;
  varying float vRadial;

  void main() {
    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 2.05);

    // Light Gallery Palette (Astra Pine-Teal glass graduating to warm Copper-Orange peak)
    vec3 lLow = vec3(0.46, 0.56, 0.55);   // Muted slate-pine sidelobe
    vec3 lMid = vec3(0.11, 0.48, 0.47);   // Deep jade-teal
    vec3 lHigh = vec3(0.07, 0.30, 0.31);  // Monograph pine-teal main lobe
    vec3 lPeak = vec3(0.76, 0.34, 0.14);  // Warm copper-orange peak highlight

    // Dark Observatory Palette (Luminous pine-jade glass with warm copper-orange crest)
    vec3 dLow = vec3(0.10, 0.34, 0.36);   // Deep pine sidelobe
    vec3 dMid = vec3(0.13, 0.62, 0.58);   // Clear pine-teal
    vec3 dHigh = vec3(0.44, 0.86, 0.78);  // Luminous mint-teal
    vec3 dPeak = vec3(0.96, 0.58, 0.32);  // Luminous copper-orange peak

    float g = clamp(vGain, 0.0, 1.0);
    vec3 colLight = g < 0.38
      ? mix(lLow, lMid, g / 0.38)
      : (g < 0.76 ? mix(lMid, lHigh, (g - 0.38) / 0.38) : mix(lHigh, lPeak, (g - 0.76) / 0.24));
    vec3 colDark = g < 0.36
      ? mix(dLow, dMid, g / 0.36)
      : (g < 0.74 ? mix(dMid, dHigh, (g - 0.36) / 0.38) : mix(dHigh, dPeak, (g - 0.74) / 0.26));

    vec3 baseCol = mix(colDark, colLight, uIsLight);

    // Grating-lobe spatial aliasing alert tint (intense burnt copper-orange glass)
    if (vGrating > 0.01) {
      vec3 gratCol = mix(vec3(0.98, 0.48, 0.20), vec3(0.78, 0.26, 0.12), uIsLight);
      baseCol = mix(baseCol, gratCol, clamp(vGrating, 0.0, 1.0));
    }

    // Outward-traveling equiphase harmonic ripples along radial distance
    float ripple = 0.5 + 0.5 * sin(vRadial * 6.8 - uTime * uWaveSpeed);
    float rippleBoost = smoothstep(0.62, 1.0, ripple) * (0.14 + 0.16 * g);

    // Precision iso-angle contour hairlines (12x24 meridians & parallels, zero triangle diagonals)
    float latGrid = abs( fract(vUv.y * 12.0) - 0.5 );
    float lonGrid = abs( fract(vUv.x * 24.0) - 0.5 );
    float isoLine = (1.0 - smoothstep(0.0, 0.024, min(latGrid, lonGrid))) * 0.24;

    // Studio softbox dual specular highlights for precision blown-glass surface
    vec3 L1 = normalize(vec3(0.52, 0.80, 0.48));
    vec3 L2 = normalize(vec3(-0.58, 0.35, -0.52));
    float spec1 = pow(max(dot(N, normalize(L1 + V)), 0.0), 64.0);
    float spec2 = pow(max(dot(N, normalize(L2 + V)), 0.0), 28.0) * 0.36;
    float spec = (spec1 + spec2) * (0.58 + 0.56 * g);

    vec3 rimTint = mix(baseCol * 1.34 + vec3(0.10), baseCol * 0.70, uIsLight);
    vec3 col = mix(baseCol * mix(0.88, 1.05, uIsLight), rimTint, fresnel * 0.86);
    col += mix(vec3(0.50, 0.92, 0.85), vec3(0.07, 0.26, 0.27), uIsLight) * (rippleBoost + isoLine * 0.72);
    col += vec3(1.0, 0.99, 0.96) * spec * 0.94;

    float interiorAlpha = uOpacity * (0.12 + 0.14 * g);
    float rimAlpha = fresnel * uOpacity * (0.68 + 0.31 * g);
    float alpha = clamp(interiorAlpha + rimAlpha + uOpacity * (spec * 0.24 + isoLine * 0.55 + rippleBoost * 0.20), 0., 0.89);

    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Reusable parametric 3D radiation pattern surface in textbook spherical coordinates
 * (θ from polar +z / Three +Y, φ in azimuth xz plane) rendered as a high-precision
 * Murano blown-glass sculpture with analytic normals, flowing wavefronts, clean iso-contours,
 * and optional crisp E-plane / H-plane principal-cut highlight curves.
 */
export function createParametricPatternSurface(
  uSegs = 120,
  vSegs = 96,
  options?: {
    maxTheta?: number;
    opacity?: number;
    wireOpacity?: number;
    additive?: boolean;
    waveSpeed?: number;
    showPrincipalCuts?: boolean;
  },
) {
  const isSoft = softwareGL;
  const effU = isSoft ? Math.min(80, uSegs) : uSegs;
  const effV = isSoft ? Math.min(64, vSegs) : vSegs;
  const maxTheta = options?.maxTheta ?? Math.PI;
  const showPrincipalCuts = options?.showPrincipalCuts ?? true;
  const cols = effU + 1;
  const rows = effV + 1;
  const vertCount = cols * rows;

  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const gains = new Float32Array(vertCount);
  const gratings = new Float32Array(vertCount);
  const indices: number[] = [];

  for (let iv = 0; iv <= effV; iv++) {
    const vFrac = iv / effV;
    for (let iu = 0; iu <= effU; iu++) {
      const idx2 = (iv * cols + iu) * 2;
      uvs[idx2] = iu / effU;
      uvs[idx2 + 1] = vFrac;
    }
  }

  for (let v = 0; v < effV; v++) {
    for (let u = 0; u < effU; u++) {
      const a = v * cols + u;
      const b = a + 1;
      const c = (v + 1) * cols + u;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aGain', new THREE.BufferAttribute(gains, 1));
  geo.setAttribute('aGrating', new THREE.BufferAttribute(gratings, 1));
  geo.setIndex(indices);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIsLight: { value: 0 },
      uOpacity: { value: options?.opacity ?? 0.78 },
      uWaveSpeed: { value: options?.waveSpeed ?? 2.8 },
    },
    vertexShader: PATTERN_GLASS_VERT,
    fragmentShader: PATTERN_GLASS_FRAG,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  mat.userData.isHeroGlass = true;
  mat.userData.baseOpacity = options?.opacity ?? 0.78;

  // Backward-compatible opacity setter proxy so existing scene updates (e.g. patchPattern.mat.opacity = ...) work seamlessly
  Object.defineProperty(mat, 'opacity', {
    get: () => mat.uniforms.uOpacity.value,
    set: (v: number) => {
      mat.uniforms.uOpacity.value = v;
    },
    configurable: true,
  });

  const mesh = new THREE.Mesh(geo, mat);
  // Keep lightweight invisible dummy group as `wire` for backward API compatibility without ugly triangle diagonals
  const wire = new THREE.Group();

  // Crisp E-plane (meridian φ = 0 / π) and H-plane (equatorial θ = π/2) principal-cut highlight loops
  let eCutGeo: THREE.BufferGeometry | null = null;
  let hCutGeo: THREE.BufferGeometry | null = null;
  const eCutCount = rows * 2;
  const hCutCount = cols;
  if (showPrincipalCuts) {
    eCutGeo = new THREE.BufferGeometry();
    eCutGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(eCutCount * 3), 3));
    const eCutLine = new THREE.Line(
      eCutGeo,
      new THREE.LineBasicMaterial({ color: 0xc96228, transparent: true, opacity: 0.78 }),
    );
    eCutLine.name = 'h3d-principal-e-cut';
    mesh.add(eCutLine);

    if (maxTheta >= Math.PI * 0.85) {
      hCutGeo = new THREE.BufferGeometry();
      hCutGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(hCutCount * 3), 3));
      const hCutLine = new THREE.Line(
        hCutGeo,
        new THREE.LineBasicMaterial({ color: 0x1a7f76, transparent: true, opacity: 0.72 }),
      );
      hCutLine.name = 'h3d-principal-h-cut';
      mesh.add(hCutLine);
    }
  }

  // Precomputed trig tables for fast zero-allocation surface morphing
  const sinT = new Float32Array(rows);
  const cosT = new Float32Array(rows);
  for (let iv = 0; iv <= effV; iv++) {
    const th = (iv / effV) * maxTheta;
    sinT[iv] = Math.sin(th);
    cosT[iv] = Math.cos(th);
  }
  const sinP = new Float32Array(cols);
  const cosP = new Float32Array(cols);
  for (let iu = 0; iu <= effU; iu++) {
    const ph = (iu / effU) * Math.PI * 2;
    sinP[iu] = Math.sin(ph);
    cosP[iu] = Math.cos(ph);
  }

  const updateSurface = (
    evalRadius: (theta: number, phi: number) => { r: number; norm: number; isGrating?: boolean },
  ) => {
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const normAttr = geo.attributes.normal as THREE.BufferAttribute;
    const gainAttr = geo.attributes.aGain as THREE.BufferAttribute;
    const gratAttr = geo.attributes.aGrating as THREE.BufferAttribute;

    let idx = 0;
    for (let iv = 0; iv <= effV; iv++) {
      const theta = (iv / effV) * maxTheta;
      const sT = sinT[iv];
      const cT = cosT[iv];
      for (let iu = 0; iu <= effU; iu++) {
        // Guarantee seamless periodic closure at phi = 2*PI
        if (iu === effU) {
          const firstIdx = iv * cols;
          posAttr.setXYZ(idx, posAttr.getX(firstIdx), posAttr.getY(firstIdx), posAttr.getZ(firstIdx));
          gainAttr.setX(idx, gainAttr.getX(firstIdx));
          gratAttr.setX(idx, gratAttr.getX(firstIdx));
        } else {
          const phi = (iu / effU) * Math.PI * 2;
          const { r, norm, isGrating } = evalRadius(theta, phi);
          posAttr.setXYZ(idx, r * sT * cosP[iu], r * cT, r * sT * sinP[iu]);
          gainAttr.setX(idx, norm);
          gratAttr.setX(idx, isGrating ? 1 : 0);
        }
        idx++;
      }
    }

    // Fast seam-free finite-difference normals across parametric (u, v) grid
    const pos = posAttr.array as Float32Array;
    const nrm = normAttr.array as Float32Array;
    for (let iv = 0; iv <= effV; iv++) {
      const ivPrev = Math.max(0, iv - 1);
      const ivNext = Math.min(effV, iv + 1);
      for (let iu = 0; iu <= effU; iu++) {
        const iuWrapped = iu === effU ? 0 : iu;
        const iuPrev = (iuWrapped - 1 + effU) % effU;
        const iuNext = (iuWrapped + 1) % effU;

        const iL = (iv * cols + iuPrev) * 3;
        const iR = (iv * cols + iuNext) * 3;
        const iD = (ivPrev * cols + iuWrapped) * 3;
        const iU = (ivNext * cols + iuWrapped) * 3;

        // Tangent along +phi (u) and +theta (v); outward normal = dP/dTheta x dP/dPhi
        const dux = pos[iR] - pos[iL];
        const duy = pos[iR + 1] - pos[iL + 1];
        const duz = pos[iR + 2] - pos[iL + 2];

        const dvx = pos[iU] - pos[iD];
        const dvy = pos[iU + 1] - pos[iD + 1];
        const dvz = pos[iU + 2] - pos[iD + 2];

        let nx = dvy * duz - dvz * duy;
        let ny = dvz * dux - dvx * duz;
        let nz = dvx * duy - dvy * dux;
        const len = Math.hypot(nx, ny, nz);
        if (len > 1e-8) {
          nx /= len;
          ny /= len;
          nz /= len;
        } else {
          // Polar singularity fallback along radial direction
          const iC = (iv * cols + iuWrapped) * 3;
          const rLen = Math.hypot(pos[iC], pos[iC + 1], pos[iC + 2]) || 1;
          nx = pos[iC] / rLen;
          ny = pos[iC + 1] / rLen;
          nz = pos[iC + 2] / rLen;
        }
        const out = (iv * cols + iu) * 3;
        nrm[out] = nx;
        nrm[out + 1] = ny;
        nrm[out + 2] = nz;
      }
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
    gainAttr.needsUpdate = true;
    gratAttr.needsUpdate = true;

    // Sync crisp E-plane & H-plane principal-cut loops slightly outside the glass skin (zero z-fighting)
    if (eCutGeo) {
      const ePos = eCutGeo.attributes.position as THREE.BufferAttribute;
      const oppU = Math.floor(effU / 2);
      const lift = 1.008;
      let k = 0;
      for (let iv = 0; iv <= effV; iv++) {
        const src = (iv * cols + 0) * 3;
        ePos.setXYZ(k++, pos[src] * lift, pos[src + 1] * lift, pos[src + 2] * lift);
      }
      for (let iv = effV; iv >= 0; iv--) {
        const src = (iv * cols + oppU) * 3;
        ePos.setXYZ(k++, pos[src] * lift, pos[src + 1] * lift, pos[src + 2] * lift);
      }
      ePos.needsUpdate = true;
    }
    if (hCutGeo) {
      const hPos = hCutGeo.attributes.position as THREE.BufferAttribute;
      const eqV = Math.round((Math.PI * 0.5 / maxTheta) * effV);
      const lift = 1.008;
      for (let iu = 0; iu <= effU; iu++) {
        const src = (eqV * cols + iu) * 3;
        hPos.setXYZ(iu, pos[src] * lift, pos[src + 1] * lift, pos[src + 2] * lift);
      }
      hPos.needsUpdate = true;
    }
  };

  return { mesh, wire, mat, updateSurface };
}

/** Recursively dispose geometries, materials, and textures in a Three.js object subtree. */
export function disposeSceneSubtree(root: THREE.Object3D): void {
  const resources = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
  root.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh || obj instanceof THREE.Light) obj.dispose();
    const { geometry, material } = obj as THREE.Mesh;
    if (geometry) resources.add(geometry);
    if (!material) return;
    for (const mat of Array.isArray(material) ? material : [material]) {
      if (resources.has(mat)) continue;
      resources.add(mat);
      for (const value of Object.values(mat)) {
        if (value instanceof THREE.Texture) resources.add(value);
      }
    }
  });
  for (const resource of resources) resource.dispose();
}

export interface HeroSceneController {
  update: (elapsedSec: number, dtSec: number, param: number, mode: number, isLight?: boolean, camera?: THREE.Camera) => void;
  dispose?: () => void;
}

export type HeroSceneBuilder = (
  scene: THREE.Scene,
  palette: StudioPalette,
  invalidate: () => void,
) => HeroSceneController;

export type HeroCameraPreset = 'iso' | 'front' | 'top';
export type HeroBackdropTheme = 'dark' | 'light';

export interface HeroRuntimeHandle {
  resetCamera: () => void;
  setCameraPreset: (preset: HeroCameraPreset, view?: HeroCameraView) => void;
  zoomBy: (factor: number) => void;
  setAxesVisible: (visible: boolean) => void;
  setBackdropTheme: (theme: HeroBackdropTheme) => void;
  requestRender: () => void;
  dispose: () => void;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  visible: boolean;
}

export type Project3DTo2DFn = (x: number, y: number, z: number, out: ProjectedPoint, id?: string) => void;

export interface HeroRuntimeOptions {
  container: HTMLElement;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  buildScene: HeroSceneBuilder;
  getState: () => { param: number; mode: number; playing: boolean; fields?: boolean };
  initialTheme?: HeroBackdropTheme;
  onContextLost?: () => void;
  onProjectFrame?: (project: Project3DTo2DFn, width: number, height: number) => void;
}

/**
 * Mounts a museum-grade Three.js Observatory & Blown-Glass Gallery stage with:
 * - Adaptive Light Warm-Paper Gallery & Dark Obsidian-Sapphire Observatory studio lighting
 * - Critically damped parameter morphing so slider & preset jumps glide like silk
 * - Scroll-safe OrbitControls (plain wheel scrolls page; Ctrl/Pinch wheel zooms camera; double-click resets)
 * - Software-WebGL fenceSync + 80ms pacing so headless/SwiftShader never starves the main thread
 * - IntersectionObserver auto-pause when offscreen
 */
export function mountHeroObservatory(opts: HeroRuntimeOptions): HeroRuntimeHandle {
  const {
    container,
    cameraPos,
    cameraTarget,
    buildScene,
    getState,
    initialTheme = 'light',
    onContextLost,
    onProjectFrame,
  } = opts;
  const doc = container.ownerDocument;
  const win = doc.defaultView ?? window;
  const prefersReducedMotion =
    typeof win.matchMedia === 'function' &&
    win.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let viewportW = Math.max(240, container.clientWidth || 640);
  let viewportH = Math.max(200, container.clientHeight || 400);

  const canvas = doc.createElement('canvas');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  const context = canvas.getContext('webgl2', {
    antialias: true, alpha: true, powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  if (!context) throw new Error('WebGL 2 unavailable');
  const isSoftwareGl = softwareGL = softwareContext(context);
  container.replaceChildren(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: true });
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(Math.max(1.25, win.devicePixelRatio || 1), 2));
  renderer.setSize(viewportW, viewportH, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0); // Let CSS radial studio cyclorama gradient shine cleanly behind 3D objects!
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Wave and camera motion do not change shadows cast by the hardware.
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();

  // Studio IBL environment map initialized consistently across hardware & software WebGL
  let envTarget: THREE.WebGLRenderTarget | null = null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    envTarget = pmrem.fromScene(roomEnv, 0.015);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.88;
    roomEnv.dispose();
    pmrem.dispose();
  } catch {
    envTarget = null;
  }

  // Four-point museum gallery lighting (warm paper key, pine-teal rim, copper bounce, neutral fill)
  const hemi = new THREE.HemisphereLight(0xeef6f3, 0x193133, 0.94);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff6ea, 2.35);
  keyLight.position.set(-5, 9, 4.8);
  keyLight.castShadow = true;
  const shadowSize = isSoftwareGl ? 1024 : 2048;
  keyLight.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(keyLight.shadow.camera, { near: 1, far: 28, left: -6, right: 6, top: 6, bottom: -6 });
  keyLight.shadow.camera.updateProjectionMatrix();
  keyLight.shadow.normalBias = .011;
  keyLight.shadow.bias = -.00024;
  keyLight.shadow.radius = shadowSize / 205;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x5ed4c6, 1.2);
  rimLight.position.set(5, 4, -6.5);
  scene.add(rimLight);

  const bounceLight = new THREE.DirectionalLight(0xffecd1, 0.28);
  bounceLight.position.set(0, -5, 3);
  scene.add(bounceLight);

  // Subtle ambient photon dust & spherical-coordinate triad (+z = θ=0°, +x, +y)
  const ambientStars = createAmbientFieldStars(110, 17, doc);
  scene.add(ambientStars);

  const triad = createCoordinateTriad(doc);
  triad.visible = false;
  triad.traverse(o => {
    if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) {
      o.renderOrder = 90;
      o.material.depthTest = o.material.depthWrite = false;
      o.material.transparent = true;
    }
  });
  scene.add(triad);

  const baseTargetVec = new THREE.Vector3(cameraTarget[0], cameraTarget[1], cameraTarget[2]);
  const baseCameraVec = new THREE.Vector3(cameraPos[0], cameraPos[1], cameraPos[2]);
  const baseDist = Math.max(2.0, baseCameraVec.distanceTo(baseTargetVec));

  const camera = new THREE.PerspectiveCamera(39, viewportW / viewportH, 0.1, 85);
  camera.position.set(cameraPos[0], cameraPos[1], cameraPos[2]);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(cameraTarget[0], cameraTarget[1], cameraTarget[2]);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.065;
  controls.rotateSpeed = 0.78;
  controls.enablePan = false;
  controls.enableZoom = false; // Plain vertical scroll passes cleanly to textbook!
  controls.minPolarAngle = .001;
  controls.maxPolarAngle = Math.PI * 0.58;
  controls.update();

  const palette = createStudioPalette();
  const controller = buildScene(scene, palette, () => requestRender());
  const overlays: THREE.Object3D[] = [];
  const anchors = new Map<string, THREE.Object3D[]>();
  scene.traverse(o => {
    if (o.name === 'h3d-overlay') overlays.push(o);
    if (!o.name.startsWith('h3d-anchor-')) return;
    const id = o.name.substring('h3d-anchor-'.length);
    const candidates = anchors.get(id) ?? [];
    candidates.push(o);
    anchors.set(id, candidates);
  });
  let shadowParam = NaN;
  let shadowMode = -1;

  // Collect custom blown-glass shader materials once + dynamically on theme/frame update
  const glassMaterials = new Set<THREE.ShaderMaterial>();
  const refreshGlassMaterialRegistry = () => {
    glassMaterials.clear();
    scene.traverse((obj) => {
      const m = (obj as THREE.Mesh).material;
      if (!m) return;
      const list = Array.isArray(m) ? m : [m];
      for (const item of list) {
        if (item.userData?.isHeroGlass) {
          glassMaterials.add(item as THREE.ShaderMaterial);
        }
      }
    });
  };
  refreshGlassMaterialRegistry();

  let currentTheme: HeroBackdropTheme = initialTheme;
  let disposed = false;
  let visible = true;
  let elapsed = 0;
  let lastNow = performance.now();
  let rafId: number | null = null;
  let timerId: number | null = null;
  let activeSync: WebGLSync | null = null;
  let renderBusy = false;
  let renderDirty = false;
  let isUpdatingControls = false;
  let userDragging = false;

  // Silky exponential parameter damping state
  const initSt = getState();
  let smoothParam = initSt.param;

  // Smooth eased camera glide state (zero per-frame allocations)
  const camStartPos = new THREE.Vector3();
  const camGoalPos = new THREE.Vector3();
  const camStartTarget = new THREE.Vector3();
  const camGoalTarget = new THREE.Vector3();
  let camAnimStartMs = 0;
  let camAnimDurMs = 0;
  let camAnimating = false;

  const applyThemeToScene = (bgTheme: HeroBackdropTheme) => {
    currentTheme = bgTheme;
    const isLight = bgTheme === 'light';
    renderer.toneMappingExposure = isLight ? 1.0 : .94;
    scene.environmentIntensity = isLight ? .67 : .53;
    hemi.color.setHex(isLight ? 0xfffcf7 : 0xd2ece7);
    hemi.groundColor.setHex(isLight ? 0x99a1a9 : 0x303c53);
    hemi.intensity = isLight ? .68 : .54;
    keyLight.intensity = isLight ? 2.75 : 2.2;
    rimLight.color.setHex(isLight ? 0xc4e1ff : 0x86c9ff);
    rimLight.intensity = isLight ? 1.85 : 2.55;

    palette.obsidian.color.setHex(isLight ? 0x1c2b2c : 0x112528);
    ambientStars.visible = !isLight && overlays.length === 0;

    refreshGlassMaterialRegistry();
    for (const gm of glassMaterials) {
      if (gm.uniforms.uIsLight) {
        gm.uniforms.uIsLight.value = isLight ? 1.0 : 0.0;
      }
    }

    scene.traverse((obj) => {
      if (obj.name === 'h3d-floor-disc') {
        const m = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (m && m.color) {
          m.color.setHex(isLight ? 0xe9e2d4 : 0x0a2327);
          m.opacity = isLight ? 0.5 : 0.46;
        }
      } else if (obj.name === 'h3d-floor-grid-line') {
        const m = (obj as THREE.Line).material as THREE.LineBasicMaterial;
        if (m && m.color) {
          m.color.setHex(isLight ? 0x5c7574 : 0x326567);
          m.opacity = isLight ? 0.26 : 0.24;
        }
      } else if (obj.name === 'h3d-floor-brass-ring') {
        const m = (obj as THREE.Line).material as THREE.LineBasicMaterial;
        if (m && m.color) {
          m.color.setHex(isLight ? 0xb35223 : 0xd97d45);
          m.opacity = isLight ? 0.44 : 0.4;
        }
      } else if (obj.name === 'h3d-principal-e-cut') {
        const m = (obj as THREE.Line).material as THREE.LineBasicMaterial;
        if (m && m.color) {
          m.color.setHex(isLight ? 0xb35223 : 0xffac72);
          m.opacity = isLight ? 0.86 : 0.82;
        }
      } else if (obj.name === 'h3d-principal-h-cut') {
        const m = (obj as THREE.Line).material as THREE.LineBasicMaterial;
        if (m && m.color) {
          m.color.setHex(isLight ? 0x134e4f : 0x80ead9);
          m.opacity = isLight ? 0.82 : 0.76;
        }
      }
    });
  };

  const requestRender = () => {
    if (disposed || !visible) return;
    renderDirty = true;
    if (!renderBusy && rafId === null && timerId === null) {
      lastNow = performance.now();
      scheduleNextLoop();
    }
  };

  const startCameraGlide = (
    goalPos: THREE.Vector3,
    goalTarget: THREE.Vector3,
    durationMs = 340,
  ) => {
    if (prefersReducedMotion || isSoftwareGl || durationMs <= 0) {
      camAnimating = false;
      isUpdatingControls = true;
      try {
        camera.position.copy(goalPos);
        controls.target.copy(goalTarget);
        controls.update();
      } finally {
        isUpdatingControls = false;
      }
      requestRender();
      return;
    }
    camStartPos.copy(camera.position);
    camGoalPos.copy(goalPos);
    camStartTarget.copy(controls.target);
    camGoalTarget.copy(goalTarget);
    camAnimStartMs = performance.now();
    camAnimDurMs = durationMs;
    camAnimating = true;
    requestRender();
  };

  const gl2 = renderer.getContext() as WebGL2RenderingContext;
  const hasFence = isSoftwareGl && typeof gl2.fenceSync === 'function';

  const cancelScheduled = () => {
    if (rafId !== null) {
      win.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (timerId !== null) {
      win.clearTimeout(timerId);
      timerId = null;
    }
    if (activeSync) {
      try {
        gl2.deleteSync(activeSync);
      } catch {
        // Ignore if context already lost
      }
      activeSync = null;
    }
    renderBusy = false;
  };

  const afterSoftwareDraw = (cb: () => void) => {
    if (disposed) return;
    if (hasFence) {
      const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
      activeSync = sync;
      gl2.flush();
      const poll = () => {
        timerId = null;
        if (disposed || !visible) {
          if (activeSync) {
            try {
              gl2.deleteSync(activeSync);
            } catch {
              // Ignore
            }
            activeSync = null;
          }
          renderBusy = false;
          return;
        }
        const status = sync ? gl2.clientWaitSync(sync, 0, 0) : gl2.ALREADY_SIGNALED;
        if (status === gl2.TIMEOUT_EXPIRED) {
          timerId = win.setTimeout(poll, 16);
          return;
        }
        if (activeSync) {
          try {
            gl2.deleteSync(activeSync);
          } catch {
            // Ignore
          }
          activeSync = null;
        }
        timerId = win.setTimeout(() => {
          timerId = null;
          cb();
        }, 85);
      };
      timerId = win.setTimeout(poll, 16);
    } else {
      timerId = win.setTimeout(() => {
        timerId = null;
        cb();
      }, 95);
    }
  };

  const scheduleNextLoop = () => {
    if (disposed || !visible || renderBusy) return;
    if (rafId !== null || timerId !== null) return;
    rafId = win.requestAnimationFrame(() => {
      rafId = null;
      renderFrame();
    });
  };

  const renderFrame = () => {
    if (disposed || !visible) return;
    if (renderBusy) {
      renderDirty = true;
      return;
    }
    renderBusy = true;
    renderDirty = false;
    let controlsMoved = false;
    let paramSettling = false;

    try {
      const now = performance.now();
      const rawDt = Math.min(0.08, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const st = getState();
      const isActiveLoop = st.playing;
      const dt = isActiveLoop ? rawDt : 0;
      elapsed += dt;

      // Critically damped exponential smoothing for parameter transitions
      const paramDiff = st.param - smoothParam;
      if (prefersReducedMotion || isSoftwareGl || Math.abs(paramDiff) < 1e-4) {
        smoothParam = st.param;
      } else {
        const alpha = 1 - Math.exp(-rawDt * 15.5);
        smoothParam += paramDiff * alpha;
        paramSettling = Math.abs(st.param - smoothParam) > 1e-4;
      }

      // Advance smooth eased camera glide if active
      if (camAnimating) {
        const t = Math.min(1, (now - camAnimStartMs) / Math.max(1, camAnimDurMs));
        // Quintic smooth-out for luxurious weighted camera arrival
        const inv = 1 - t;
        const ease = 1 - inv * inv * inv * inv;
        camera.position.lerpVectors(camStartPos, camGoalPos, ease);
        controls.target.lerpVectors(camStartTarget, camGoalTarget, ease);
        if (t >= 1) {
          camAnimating = false;
        }
      }

      isUpdatingControls = true;
      try {
        controlsMoved = Boolean(controls.update());
      } finally {
        isUpdatingControls = false;
      }

      for (const gm of glassMaterials) {
        if (gm.uniforms.uTime) {
          gm.uniforms.uTime.value = elapsed;
        }
      }

      if (triad.visible) {
        // Project a constant-sized orientation guide in the side margin.
        // The camera moves around the guide, its world axes never rotate.
        camera.updateMatrixWorld();
        const side = viewportW < 665 ? 37 : 51;
        const d = .5;
        const unit = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov * .5)) / (viewportH * camera.zoom);
        triad.position.set((side - viewportW / 2) * unit, 0, -d).applyMatrix4(camera.matrixWorld);
        triad.scale.setScalar(unit * side * .524);
      }
      controller.update(elapsed, dt, smoothParam, st.mode, currentTheme === 'light', camera);
      for (const overlay of overlays) overlay.visible = st.fields !== false;
      if (shadowParam !== smoothParam || shadowMode !== st.mode || scene.userData.movingShadow) {
        renderer.shadowMap.needsUpdate = true;
        shadowParam = smoothParam;
        shadowMode = st.mode;
      }
      renderer.render(scene, camera);
      if (onProjectFrame) {
        onProjectFrame(projectWorldToViewport, viewportW, viewportH);
      }
    } catch (err) {
      console.error('[Hero3D] renderFrame error:', err);
      renderBusy = false;
      onContextLost?.();
      return;
    }

    const finishFrame = () => {
      renderBusy = false;
      if (disposed || !visible) return;
      const stNow = getState();
      const shouldContinue =
        stNow.playing ||
        renderDirty ||
        paramSettling ||
        userDragging ||
        camAnimating ||
        (controls.enableDamping && controlsMoved);
      if (shouldContinue) {
        scheduleNextLoop();
      }
    };

    if (isSoftwareGl) {
      afterSoftwareDraw(finishFrame);
    } else {
      finishFrame();
    }
  };

  const zoomBy = (factor: number, dur = 200) => {
    if (disposed) return;
    const fromPos = camAnimating ? camGoalPos : camera.position;
    const fromTarget = camAnimating ? camGoalTarget : controls.target;
    const offset = fromPos.clone().sub(fromTarget);
    const curDist = Math.max(0.5, offset.length());
    const nextDist = Math.max(baseDist * 0.44, Math.min(baseDist * 1.95, curDist * factor));
    offset.setLength(nextDist);
    const goal = fromTarget.clone().add(offset);
    startCameraGlide(goal, fromTarget, dur);
  };

  // Support trackpad pinch / Ctrl+wheel zoom without ever blocking normal page vertical scroll!
  const handleWheel = (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.09 : 0.91;
    zoomBy(factor, 90);
  };

  // Double-click canvas smoothly resets camera view
  const handleDblClick = () => {
    startCameraGlide(baseCameraVec, baseTargetVec, 340);
  };

  canvas.addEventListener('wheel', handleWheel, { passive: false });
  canvas.addEventListener('dblclick', handleDblClick);

  const handleControlStart = () => {
    userDragging = true;
    camAnimating = false;
    requestRender();
  };
  const handleControlEnd = () => {
    userDragging = false;
    requestRender();
  };
  const handleControlChange = () => {
    if (disposed || isUpdatingControls) return;
    requestRender();
  };
  controls.addEventListener('start', handleControlStart);
  controls.addEventListener('end', handleControlEnd);
  controls.addEventListener('change', handleControlChange);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    cancelScheduled();
    disposed = true;
    onContextLost?.();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost);

  const projVec = new THREE.Vector3();
  const projectWorldToViewport: Project3DTo2DFn = (x, y, z, out, id) => {
    const candidates = id ? anchors.get(id) : undefined;
    if (candidates) {
      const point = candidates.find(p => {
        for (let obj: THREE.Object3D | null = p; obj; obj = obj.parent) if (!obj.visible) return false;
        return true;
      });
      if (!point) {
        out.visible = false;
        return;
      }
      projVec.setFromMatrixPosition(point.matrixWorld);
    } else {
      projVec.set(x, y, z);
    }
    projVec.project(camera);
    out.visible = projVec.z >= -1 && projVec.z <= 1;
    out.x = (projVec.x * 0.5 + 0.5) * viewportW;
    out.y = (-projVec.y * 0.5 + 0.5) * viewportH;
  };

  const resizeObserver = new win.ResizeObserver(() => {
    if (disposed) return;
    viewportW = Math.max(240, container.clientWidth || 640);
    viewportH = Math.max(200, container.clientHeight || 400);
    camera.aspect = viewportW / viewportH;
    // Preserve the horizontal extent of the stage on narrow portrait viewports.
    camera.zoom = Math.min(1, camera.aspect / (scene.userData.frameAspect ?? 1.65));
    camera.updateProjectionMatrix();
    renderer.setSize(viewportW, viewportH, false);
    requestRender();
  });
  resizeObserver.observe(container);

  const intersectionObserver = new win.IntersectionObserver(
    (entries) => {
      const isVis = entries.some((entry) => entry.isIntersecting);
      if (isVis === visible) return;
      visible = isVis;
      if (!visible) {
        cancelScheduled();
      } else if (!disposed) {
        lastNow = performance.now();
        requestRender();
      }
    },
    { threshold: 0.02 },
  );
  intersectionObserver.observe(container);

  // Apply initial gallery theme and render synchronous opening frame
  applyThemeToScene(initialTheme);
  renderFrame();

  return {
    resetCamera: () => {
      if (disposed) return;
      startCameraGlide(baseCameraVec, baseTargetVec, 340);
    },
    setCameraPreset: (preset, view) => {
      if (disposed) return;
      const target = view?.target ? new THREE.Vector3(...view.target) : baseTargetVec;
      const goal = new THREE.Vector3();
      if (view?.eye) {
        goal.set(...view.eye);
      } else if (preset === 'iso') {
        goal.copy(baseCameraVec);
      } else if (preset === 'front') {
        goal.set(target.x, target.y + 0.14, target.z + baseDist);
      } else {
        goal.set(target.x, target.y + baseDist * 0.96, target.z + baseDist * 0.22);
      }
      startCameraGlide(goal, target, 340);
    },
    zoomBy: (factor: number) => zoomBy(factor, 200),
    setAxesVisible: (vis: boolean) => {
      if (disposed) return;
      triad.visible = vis;
      requestRender();
    },
    setBackdropTheme: (bgTheme: HeroBackdropTheme) => {
      if (disposed) return;
      applyThemeToScene(bgTheme);
      requestRender();
    },
    requestRender,
    dispose: () => {
      disposed = true;
      cancelScheduled();
      canvas.removeEventListener('wheel', handleWheel);
      canvas.removeEventListener('dblclick', handleDblClick);
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('end', handleControlEnd);
      controls.removeEventListener('change', handleControlChange);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      controls.dispose();
      controller.dispose?.();
      disposeSceneSubtree(scene);
      envTarget?.dispose();
      for (const m of Object.values(palette)) {
        m.dispose();
      }
      renderer.dispose();
      if (!context.isContextLost()) renderer.forceContextLoss();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    },
  };
}
