import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function configureAtlasRenderer(renderer: THREE.WebGLRenderer, software: boolean) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.86;
  renderer.setPixelRatio(software ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !software;
  renderer.shadowMap.type = THREE.PCFShadowMap;
}

export function lightAtlas(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const target = pmrem.fromScene(room, 0.04);
  scene.environment = target.texture;
  room.dispose();
  return () => {
    scene.environment = null;
    target.dispose();
    pmrem.dispose();
  };
}

// Preserve the horizontal field of view on narrow cards. Move the optical
// centre into the space between the title and the wrapping playback dock.
export function frameAtlasCamera(
  camera: THREE.PerspectiveCamera, w: number, h: number, top: number, bottom: number,
) {
  const scale = Math.max(1, 1.32 * h / w, 0.8 * h / Math.max(h * 0.6, h - top - bottom));
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(Math.PI / 9) * scale));
  camera.setViewOffset(w, h, 0, (bottom - top) / 2, w, h);
}

export function observeAtlasFrame(container: HTMLElement, camera: THREE.PerspectiveCamera, resize: (w: number, h: number) => void) {
  const title = container.parentElement?.querySelector<HTMLElement>('.ch01-3d-topbar');
  const dock = container.parentElement?.querySelector<HTMLElement>('.ch01-3d-dock');
  const measure = () => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    frameAtlasCamera(camera, w, h, title?.offsetHeight ?? 0, dock?.offsetHeight ?? 0);
    resize(w, h);
  };
  const observer = new ResizeObserver(measure);
  for (const el of [container, title, dock]) if (el) observer.observe(el);
  measure();
  return observer;
}

export type Backdrop = 'bench' | 'range' | 'valley' | 'alpine' | 'sea' | 'ionosphere' | 'city';

// A matte backdrop, independent of the geometry used for propagation.
// Seeded to keep the silhouettes identical on every visit and in offline exports.
function backdrop(kind: Backdrop) {
  const canvas = document.createElement('canvas');
  const w = canvas.width = kind === 'bench' ? 384 : 1536;
  const h = canvas.height = kind === 'bench' ? 256 : 1024;
  const ctx = canvas.getContext('2d')!;
  const bench = kind === 'bench';
  const night = kind === 'ionosphere';
  const marine = night || kind === 'sea';
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  const stops = bench ? ['#102836','#354f5e','#77909b','#1d3540']
    : night ? ['#061835','#134064','#387997','#0d2f4a']
    : marine ? ['#194767','#538fa9','#a6c8cb','#184563']
    : ['#4085ae','#96c4d5','#ffe8c4','#5a8791'];
  [0, 0.19, 0.42, 1].forEach((p, i) => sky.addColorStop(p, stops[i]));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w * 0.23, h * 0.29, 0, w * 0.23, h * 0.29, w * 0.56);
  glow.addColorStop(0, bench || night ? '#7cd9ff32' : '#fff1cebc');
  glow.addColorStop(1, '#fff5d900');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  let seed = 1723;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  if (night) {
    for (let i = 0; i < 340; i++) {
      ctx.fillStyle = 'rgba(210,240,255,' + rand() * 0.6 + ')';
      ctx.fillRect(rand() * w, rand() * h * 0.39, 1.6, 1.6);
    }
  }
  if (!bench && !marine) {
    ctx.globalAlpha = kind === 'range' ? 0.54 : 0.84;
    const city = kind === 'city';
    for (let layer = 0; layer < 4; layer++) {
      const y = (0.235 + layer * 0.085) * h;
      const gradient = ctx.createLinearGradient(0, y - 80, 0, y + 170);
      gradient.addColorStop(0, ['#97b5c1','#7299ac','#497b8d','#285868'][layer]);
      gradient.addColorStop(1, ['#f7ead3','#bad0d1','#97b7bf','#557e86'][layer]);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(0, h);
      let last = y;
      for (let x = 0; x <= w; x += city ? 16 + Math.floor(rand() * 44) : 2) {
        const t = x / w * 12 + layer * 5;
        const ridge = 44 * Math.sin(t) + 26 * Math.sin(t * 2.1) + 9 * Math.sin(t * 6.9)
          + 5 * Math.sin(t * 17.7) + (rand() - 0.5) * (layer + 1) * 4;
        const next = y + (city ? rand() * 130 : ridge * (kind === 'alpine' ? 1.45 : 0.88));
        if (city) ctx.lineTo(x, last);
        ctx.lineTo(x, next);
        last = next;
      }
      ctx.lineTo(w, last);
      ctx.lineTo(w, h);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function addDaylightRig(scene: THREE.Scene, kind: Backdrop, disposables: { dispose(): void }[]) {
  const sky = backdrop(kind);
  scene.background = sky;
  const studio = kind === 'bench';
  scene.environmentIntensity = studio ? 0.45 : 0.32;
  scene.fog = new THREE.Fog(studio ? '#688491' : '#aac5cf', 8, 28);
  const hemi = new THREE.HemisphereLight('#d4ebff', '#bcab94', 0.62);
  const key = new THREE.DirectionalLight('#fff0d2', 2.45);
  key.position.set(-5.6, 6.4, 3.1);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  Object.assign(key.shadow.camera, { near: 0.5, far: 24, left: -5, right: 5, top: 5, bottom: -4 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.005;
  key.shadow.bias = -0.00025;
  key.shadow.radius = 3;
  const rim = new THREE.DirectionalLight('#b6e3ff', 1.35);
  rim.position.set(3, 2.5, -5);
  scene.add(hemi, key, rim);
  disposables.push(sky, key.shadow);
}

// Retain the original gain samples and opacity controls. Use grazing-angle
// highlights to separate the silhouette from the transparent interior.
export function createPatternMaterial(accent: string) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, transparent: true, opacity: 0.72, roughness: 0.35,
    emissive: accent, emissiveIntensity: 0.1, side: THREE.DoubleSide, depthWrite: false,
  });
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float edge = pow(1.0 - min(abs(dot(normal, normalize(vViewPosition))), 1.0), 2.0);
      outgoingLight += diffuseColor.rgb * (0.28 + edge * 1.4);
      diffuseColor.a *= 0.50 + edge * 0.68;
      #include <opaque_fragment>
    `);
  };
  return mat;
}

// Etched guide rings are part of the turntable, independent of the gain mesh.
export function rangeDeck(disposables: { dispose(): void }[]) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(512, 512);
  const surface = ctx.createRadialGradient(0, 0, 0, 0, 0, 512);
  surface.addColorStop(0, '#728b96');
  surface.addColorStop(1, '#354e5c');
  ctx.fillStyle = surface;
  ctx.fillRect(-512, -512, 1024, 1024);
  ctx.strokeStyle = '#c1e9eb47';
  ctx.lineWidth = 1.5;
  for (const r of [130, 245, 360, 475, 502]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 120; i++) {
    ctx.rotate(Math.PI / 60);
    ctx.fillStyle = i % 10 ? '#bbe9ed55' : '#ffda87';
    ctx.fillRect(-1, 479, 2, i % 10 ? 8 : 18);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  disposables.push(map);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.66, metalness: 0.21 });
}
