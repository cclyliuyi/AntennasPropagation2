import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { frameAtlasCamera } from './atlasCamera';
import groundUrl from './los/ground.webp';
import labUrl from './studio/lab-horizon.jpg';
import rangeUrl from './studio/range-horizon.jpg';

const textureLoader = new THREE.TextureLoader();

function loadStudioTile(url: string) {
  const map = textureLoader.load(url);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  return map;
}

// Probe only once. Software WebGL needs a preserved buffer and paced frames.
let softwareGl: boolean | undefined;
export function createAtlasRenderer() {
  try {
    if (softwareGl === undefined) {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return null;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      softwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(name);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    const renderer = new THREE.WebGLRenderer({
      antialias: true, alpha: false, preserveDrawingBuffer: softwareGl, powerPreference: 'high-performance',
    });
    configureAtlasRenderer(renderer, softwareGl);
    return { renderer, isSoftwareGl: softwareGl };
  } catch {
    // The browser can also refuse a context when it is low on GPU resources.
    return null;
  }
}

function configureAtlasRenderer(renderer: THREE.WebGLRenderer, software: boolean) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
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

const rangeSkyFn = `
  uniform sampler2D skyline;
  vec3 panorama(vec3 d) {
    float u = 0.5 + atan(d.x, -d.z) / 3.14159265;
    float v = clamp(0.67 + d.y * 1.42, 0.003, 0.997);
    vec3 color = texture2D(skyline, vec2(u, v)).rgb;
    color = mix(color, vec3(0.14, 0.17, 0.10), smoothstep(0.36, 0.68, -d.y));
    return mix(color, vec3(0.14, 0.36, 0.68), smoothstep(0.24, 0.58, d.y));
  }
`;

// Softly defocused RF studio laboratory panorama with 5-tap optical bokeh depth-of-field
// so foreground hardware & translucent 3D patterns stand out with crisp studio contrast.
const labSkyFn = `
  uniform sampler2D skyline;
  vec3 panorama(vec3 d) {
    float u = 0.5 + atan(d.x, -d.z) / 3.14159265;
    float v = clamp(0.50 + d.y * 0.96, 0.015, 0.985);
    vec2 uv = vec2(u, v);
    vec2 ox = vec2(0.0045, 0.0);
    vec2 oy = vec2(0.0, 0.0075);
    vec3 c = texture2D(skyline, uv).rgb * 0.36
           + texture2D(skyline, uv + ox + oy).rgb * 0.16
           + texture2D(skyline, uv - ox + oy).rgb * 0.16
           + texture2D(skyline, uv + ox - oy).rgb * 0.16
           + texture2D(skyline, uv - ox - oy).rgb * 0.16;
    // Soft editorial studio tone balance: warm airy ivory upper studio, calm neutral floor depth
    c = mix(c, vec3(0.84, 0.83, 0.79), 0.16);
    c *= mix(0.82, 0.96, smoothstep(-0.35, 0.28, d.y));
    return c;
  }
`;

export function rangeAerialPerspective(
  material: THREE.Material,
  map: THREE.Texture,
  start = 4.6,
  end = 13.5,
) {
  material.onBeforeCompile = shader => {
    shader.uniforms.skyline = { value: map };
    shader.vertexShader = 'varying vec3 eyeRay;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', `#include <project_vertex>
      eyeRay = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz;`);
    shader.fragmentShader = 'varying vec3 eyeRay;\n' + rangeSkyFn + shader.fragmentShader.replace(
      '#include <fog_fragment>', `#include <fog_fragment>
      vec3 ray = normalize(eyeRay);
      float farField = length((cameraPosition + eyeRay).xz);
      float blend = smoothstep(${start.toFixed(2)}, ${end.toFixed(2)}, farField);
      if (blend > 0.) {
        vec3 horizonRGB = linearToOutputTexel(vec4(panorama(ray), 1.)).rgb;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, horizonRGB, blend);
      }`);
  };
}

function mountPanoramaDome(
  scene: THREE.Scene,
  map: THREE.Texture,
  fnGlsl: string,
  disposables: { dispose(): void }[],
) {
  const geo = new THREE.SphereGeometry(54, 48, 32);
  const mat = new THREE.ShaderMaterial({
    uniforms: { skyline: { value: map } },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
      }`,
    fragmentShader: `
      ${fnGlsl}
      varying vec3 direction;
      void main() {
        gl_FragColor = vec4(panorama(normalize(direction)), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.renderOrder = -100;
  sky.frustumCulled = false;
  scene.add(sky);
  disposables.push(geo, mat, map);
}

// Seamless sunlit test-range meadow surrounding the outdoor azimuth turntable so
// outdoor antenna test ranges never float as disconnected discs over empty sky.
function mountOutdoorRangeMeadow(
  scene: THREE.Scene,
  skyMap: THREE.Texture,
  disposables: { dispose(): void }[],
) {
  const groundMap = loadStudioTile(groundUrl);
  groundMap.repeat.set(14, 14);
  groundMap.anisotropy = 4;

  // Baked radial contact AO & concrete apron ring immediately around the 3.4m turntable
  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = aoCanvas.height = 512;
  const ctx = aoCanvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 512);
  const g = ctx.createRadialGradient(256, 256, 34, 256, 256, 98);
  g.addColorStop(0, 'rgba(34,42,36,0.68)');
  g.addColorStop(0.55, 'rgba(58,66,54,0.34)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const aoMap = new THREE.CanvasTexture(aoCanvas);

  const geo = new THREE.PlaneGeometry(34, 34, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    map: groundMap,
    aoMap,
    aoMapIntensity: 0.92,
    color: '#c8ccb8',
    roughness: 0.94,
    metalness: 0.02,
  });
  rangeAerialPerspective(mat, skyMap, 4.8, 13.8);
  const meadow = new THREE.Mesh(geo, mat);
  meadow.position.y = -0.155;
  meadow.receiveShadow = true;
  scene.add(meadow);
  disposables.push(groundMap, aoMap, geo, mat);
}

export interface DaylightRigOptions {
  outdoorGround?: boolean;
}

export function addDaylightRig(
  scene: THREE.Scene,
  kind: Backdrop,
  disposables: { dispose(): void }[],
  options?: DaylightRigOptions,
) {
  const studio = kind === 'bench';

  if (studio) {
    const labMap = loadStudioTile(labUrl);
    mountPanoramaDome(scene, labMap, labSkyFn, disposables);
    scene.background = new THREE.Color('#dbd8d0');
    scene.fog = new THREE.Fog('#dcdad2', 12, 34);
    scene.environmentIntensity = 0.92;

    const hemi = new THREE.HemisphereLight('#f6f8fc', '#9e9b93', 0.72);
    const key = new THREE.DirectionalLight('#fff5e4', 2.45);
    key.position.set(-5.2, 6.6, 3.8);
    key.castShadow = true;
    key.shadow.mapSize.set(1536, 1536);
    Object.assign(key.shadow.camera, { near: 0.5, far: 24, left: -5, right: 5, top: 5, bottom: -4 });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias = 0.005;
    key.shadow.bias = -0.00025;
    key.shadow.radius = 2.8;
    const rim = new THREE.DirectionalLight('#c6e4ff', 1.55);
    rim.position.set(3.8, 3.4, -5.2);
    scene.add(hemi, key, rim);
    disposables.push(key.shadow);
    return labMap;
  }

  // Outdoor sunlit antenna test range panorama + seamless meadow horizon
  const rangeMap = loadStudioTile(rangeUrl);
  mountPanoramaDome(scene, rangeMap, rangeSkyFn, disposables);
  scene.background = new THREE.Color('#c8dce6');
  scene.fog = new THREE.Fog('#d8e1d9', 10, 32);
  scene.environmentIntensity = 0.84;

  const hemi = new THREE.HemisphereLight('#d6ecff', '#8f8b76', 0.72);
  const key = new THREE.DirectionalLight('#fff0d0', 2.65);
  key.position.set(-5.6, 6.4, 3.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  Object.assign(key.shadow.camera, { near: 0.5, far: 24, left: -5.2, right: 5.2, top: 5, bottom: -4 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.005;
  key.shadow.bias = -0.00025;
  key.shadow.radius = 2.8;
  const rim = new THREE.DirectionalLight('#b4e0ff', 1.48);
  rim.position.set(3.2, 2.8, -5.2);
  scene.add(hemi, key, rim);
  disposables.push(key.shadow);

  if (options?.outdoorGround !== false) {
    mountOutdoorRangeMeadow(scene, rangeMap, disposables);
  }
  return rangeMap;
}

// Retain the original gain samples and opacity controls. Use luminous grazing-angle
// Fresnel glass highlights and balanced core density so patterns stay vivid against
// both airy studio lab walls and bright sunlit outdoor skies.
export function createPatternMaterial(accent: string) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.74,
    roughness: 0.30,
    metalness: 0.06,
    emissive: accent,
    emissiveIntensity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float edge = pow(1.0 - min(abs(dot(normal, normalize(vViewPosition))), 1.0), 2.1);
      outgoingLight += diffuseColor.rgb * (0.24 + edge * 1.48);
      diffuseColor.a *= 0.58 + edge * 0.58;
      #include <opaque_fragment>
    `);
  };
  return mat;
}

// Fine directional lathe/brushed-metal procedural bump map for CNC aluminum, copper & brass hardware.
export function createBrushedMetalBump(disposables: { dispose(): void }[]) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  let seed = 4111;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let y = 0; y < 256; y++) {
    const tone = 112 + Math.floor(rand() * 32);
    ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
    ctx.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 180; i++) {
    const y = rand() * 256;
    const x = rand() * 256;
    const w = 24 + rand() * 90;
    const v = rand() > 0.5 ? 165 : 92;
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(x, y, w, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  disposables.push(tex);
  return tex;
}

// Fine tactile anti-static elastomer stipple bump map for RF laboratory ESD workbenches.
export function createBenchMicroBump(disposables: { dispose(): void }[]) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(256, 256);
  let seed = 8821;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 116 + Math.floor(rand() * 24);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 6);
  disposables.push(tex);
  return tex;
}

// Photorealistic precision outdoor azimuth test-range turntable deck:
// brushed satin concrete & anodized aluminum ring, laser-etched 0-330 deg vernier markings,
// stainless perimeter bolt circle, and radial micro-grain bump relief.
export function rangeDeck(disposables: { dispose(): void }[]) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(512, 512);

  // Brushed architectural concrete + satin anodized slate radial base
  const surface = ctx.createRadialGradient(0, 0, 18, 0, 0, 512);
  surface.addColorStop(0, '#9aa5aa');
  surface.addColorStop(0.32, '#8b979e');
  surface.addColorStop(0.84, '#6e7c85');
  surface.addColorStop(0.92, '#4a5862');
  surface.addColorStop(1, '#394650');
  ctx.fillStyle = surface;
  ctx.fillRect(-512, -512, 1024, 1024);

  // Subtle concentric lathe/machined grain rings & micro-speckle
  let seed = 3191;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let r = 24; r < 495; r += 4) {
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,255,255,0.032)' : 'rgba(22,32,38,0.04)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Radial expansion & calibration crosshairs
  ctx.strokeStyle = 'rgba(228, 240, 244, 0.22)';
  ctx.lineWidth = 1.5;
  for (let a = 0; a < 12; a++) {
    const rad = (a / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(rad) * 84, Math.sin(rad) * 84);
    ctx.lineTo(Math.cos(rad) * 442, Math.sin(rad) * 442);
    ctx.stroke();
  }

  // Concentric range guide rings
  for (const [r, lw, col] of [
    [90, 2.2, 'rgba(235, 244, 246, 0.34)'],
    [185, 1.5, 'rgba(224, 240, 244, 0.26)'],
    [295, 1.5, 'rgba(224, 240, 244, 0.26)'],
    [405, 1.8, 'rgba(224, 240, 244, 0.32)'],
    [448, 3.0, 'rgba(218, 174, 96, 0.65)'],
    [500, 3.2, 'rgba(228, 236, 240, 0.45)'],
  ] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Precision 360-degree vernier tick ring + cardinal brass markers
  for (let i = 0; i < 120; i++) {
    ctx.save();
    ctx.rotate((i / 120) * Math.PI * 2);
    const major = i % 10 === 0;
    const mid = i % 5 === 0;
    ctx.fillStyle = major ? '#f3ca74' : mid ? 'rgba(228,244,246,0.72)' : 'rgba(205,230,236,0.36)';
    const len = major ? 24 : mid ? 15 : 9;
    ctx.fillRect(-1.2, 452, major ? 2.8 : 1.6, len);
    ctx.restore();
  }

  // Laser-etched degree numerals every 30 deg
  ctx.fillStyle = 'rgba(246, 224, 170, 0.85)';
  ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let deg = 0; deg < 360; deg += 30) {
    ctx.save();
    ctx.rotate((deg * Math.PI) / 180);
    ctx.fillText(`${deg}°`, 0, -424);
    ctx.restore();
  }

  // Stainless perimeter anchor bolt circle
  for (let b = 0; b < 24; b++) {
    const a = (b / 24) * Math.PI * 2;
    const bx = Math.cos(a) * 488;
    const by = Math.sin(a) * 488;
    ctx.fillStyle = 'rgba(20, 28, 34, 0.55)';
    ctx.beginPath();
    ctx.arc(bx + 1.5, by + 1.5, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c8d2d8';
    ctx.beginPath();
    ctx.arc(bx, by, 4.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bump = createBrushedMetalBump(disposables);
  bump.repeat.set(4, 4);
  disposables.push(map);

  return new THREE.MeshStandardMaterial({
    map,
    bumpMap: bump,
    bumpScale: 0.008,
    roughness: 0.54,
    metalness: 0.30,
  });
}
