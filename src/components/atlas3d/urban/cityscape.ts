import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Fittings } from '../los/hardware';
import type { Disposable } from '../propagationProps';
import horizonUrl from './horizon.jpg';
import treesUrl from './trees.jpg';

const extent = 18;
const loader = new THREE.TextureLoader();

function loadTile(url: string) {
  const map = loader.load(url);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  return map;
}

const skyFunction = `
  uniform sampler2D skyline;
  vec3 panorama(vec3 d) {
    float u = 0.5 + atan(d.x, -d.z) / 3.14159265;
    float v = clamp(0.56 + d.y * 1.48, 0.003, 0.997);
    vec3 color = texture2D(skyline, vec2(u, v)).rgb;
    color = mix(color, vec3(0.18, 0.20, 0.22), smoothstep(0.32, 0.58, -d.y));
    return mix(color, vec3(0.16, 0.48, 0.78), smoothstep(0.18, 0.45, d.y));
  }
`;

export function urbanAerialPerspective(
  material: THREE.Material,
  map: THREE.Texture,
  start = 5.4,
  end = 10.8,
) {
  material.onBeforeCompile = shader => {
    shader.uniforms.skyline = { value: map };
    shader.vertexShader = 'varying vec3 eyeRay;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', `#include <project_vertex>
      eyeRay = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz;`);
    shader.fragmentShader = 'varying vec3 eyeRay;\n' + skyFunction + shader.fragmentShader.replace(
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

function buildUrbanHorizon(scene: THREE.Scene, resources: Disposable[]) {
  const map = loadTile(horizonUrl);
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
      ${skyFunction}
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

  scene.background = new THREE.Color('#a8c9de');
  scene.fog = new THREE.Fog('#b5cedc', 7.2, 18.5);
  scene.environmentIntensity = 0.44;

  const sun = new THREE.DirectionalLight('#ffeed2', 2.8);
  sun.position.set(-5.8, 6.6, 3.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { near: 0.2, far: 24, left: -5.5, right: 5.5, top: 5.0, bottom: -4.5 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.004;
  sun.shadow.radius = 2.5;

  const rim = new THREE.DirectionalLight('#b7ddff', 1.25);
  rim.position.set(4.5, 3.8, -5.2);
  scene.add(sun, rim, new THREE.HemisphereLight('#d8eeff', '#9c9385', 0.72));
  resources.push(geo, mat, map, sun.shadow);
  return map;
}

function createArchitecturalGlassTexture(tintA = '#6ca4c4', tintB = '#326380'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const c = canvas.getContext('2d')!;
  const bg = c.createLinearGradient(0, 0, 512, 1024);
  bg.addColorStop(0, tintA);
  bg.addColorStop(0.45, tintB);
  bg.addColorStop(1, '#22465d');
  c.fillStyle = bg;
  c.fillRect(0, 0, 512, 1024);

  const floors = 20;
  const cols = 10;
  const fh = 1024 / floors;
  const cw = 512 / cols;

  for (let r = 0; r < floors; r++) {
    // Architectural aluminum floor spandrel band
    c.fillStyle = '#243c4d';
    c.fillRect(0, r * fh, 512, fh * 0.24);
    c.fillStyle = '#8fa3b0';
    c.fillRect(0, r * fh + fh * 0.24, 512, 2);

    for (let col = 0; col < cols; col++) {
      const seed = (r * 19 + col * 11 + r * col * 3) % 17;
      const x0 = col * cw + 3;
      const y0 = r * fh + fh * 0.27;
      const pw = cw - 6;
      const ph = fh * 0.70;
      const pane = c.createLinearGradient(x0, y0, x0, y0 + ph);
      if (seed < 4) {
        pane.addColorStop(0, 'rgba(214, 238, 252, 0.56)');
        pane.addColorStop(1, 'rgba(72, 126, 158, 0.34)');
      } else if (seed === 7 || seed === 12) {
        pane.addColorStop(0, 'rgba(255, 226, 182, 0.36)');
        pane.addColorStop(1, 'rgba(84, 108, 126, 0.28)');
      } else {
        pane.addColorStop(0, 'rgba(130, 182, 210, 0.30)');
        pane.addColorStop(1, 'rgba(22, 48, 68, 0.48)');
      }
      c.fillStyle = pane;
      c.fillRect(x0, y0, pw, ph);

      // Subtle interior roller blinds on random panes
      if (seed % 5 === 0) {
        c.fillStyle = 'rgba(232, 228, 220, 0.28)';
        c.fillRect(x0, y0, pw, ph * 0.36);
      }
    }
  }
  // Crisp anodized silver vertical curtain-wall mullions
  c.fillStyle = '#c2cfd8';
  for (let col = 0; col <= cols; col++) {
    c.fillRect(col * cw - 1.5, 0, 3, 1024);
  }
  // Double-height street-level lobby glazing
  c.fillStyle = '#192a36';
  c.fillRect(0, 1024 - fh * 1.6, 512, fh * 1.6);
  c.fillStyle = 'rgba(255, 234, 198, 0.32)';
  for (let col = 0; col < cols; col++) {
    c.fillRect(col * cw + 6, 1024 - fh * 1.45, cw - 12, fh * 1.25);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function createStoneFacadeTexture(stoneHex: string, jointHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const c = canvas.getContext('2d')!;
  c.fillStyle = stoneHex;
  c.fillRect(0, 0, 512, 512);

  // Subtle travertine / architectural precast stone grain
  for (let i = 0; i < 900; i++) {
    c.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(40,35,28,0.04)';
    c.fillRect((i * 83) % 512, (i * 59) % 512, 18, 4);
  }

  const rows = 8;
  const cols = 6;
  const rh = 512 / rows;
  const cw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    c.fillStyle = jointHex;
    c.fillRect(0, r * rh, 512, 4);
    c.fillStyle = 'rgba(255,255,255,0.22)';
    c.fillRect(0, r * rh + 4, 512, 2);
    for (let col = 0; col < cols; col++) {
      const wx = col * cw + 10;
      const wy = r * rh + 12;
      const ww = cw - 20;
      const wh = rh - 22;
      // Recessed shadow frame
      c.fillStyle = '#384652';
      c.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
      // Glazed window pane with sunlit sky reflection gradient
      const g = c.createLinearGradient(wx, wy, wx, wy + wh);
      g.addColorStop(0, '#7ea5bd');
      g.addColorStop(0.48, '#365163');
      g.addColorStop(1, '#1c2d3a');
      c.fillStyle = g;
      c.fillRect(wx, wy, ww, wh);
      // Window mullion bar & bright sill
      c.fillStyle = '#5c6a73';
      c.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
      c.fillStyle = '#e7e1d6';
      c.fillRect(wx - 3, wy + wh + 2, ww + 6, 3);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function createBoulevardAsphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#474f57';
  c.fillRect(0, 0, 1024, 256);

  // Subtle tire wear tracks & realistic mineral asphalt speckle
  c.fillStyle = 'rgba(28, 33, 38, 0.24)';
  for (const ty of [44, 88, 168, 212]) c.fillRect(0, ty - 11, 1024, 22);
  for (let i = 0; i < 2400; i++) {
    c.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(15,18,22,0.06)';
    c.fillRect((i * 137) % 1024, (i * 71) % 256, 3, 2);
  }
  // Outer white solid shoulder stripes
  c.fillStyle = '#e6e4dc';
  c.fillRect(0, 14, 1024, 6);
  c.fillRect(0, 236, 1024, 6);
  // Crisp double-amber center divider
  c.fillStyle = '#e5a941';
  c.fillRect(0, 121, 1024, 5);
  c.fillRect(0, 130, 1024, 5);
  // White dashed lane dividers
  c.fillStyle = 'rgba(240, 238, 232, 0.84)';
  for (let x = 24; x < 1024; x += 96) {
    c.fillRect(x, 68, 44, 5);
    c.fillRect(x, 183, 44, 5);
  }
  // Crisp pedestrian zebra crosswalks at both ends of the block
  c.fillStyle = 'rgba(244, 242, 236, 0.88)';
  for (let y = 26; y < 230; y += 22) {
    c.fillRect(88, y, 48, 12);
    c.fillRect(888, y, 48, 12);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

function createSidewalkPaverTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#cfc9be';
  c.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      const shade = 200 + ((x * 7 + y * 13) % 16) - 8;
      c.fillStyle = `rgb(${shade},${shade - 5},${shade - 13})`;
      c.fillRect(x + 1, y + 1, 30, 30);
    }
  }
  c.strokeStyle = 'rgba(90, 86, 78, 0.25)';
  c.lineWidth = 1;
  for (let p = 0; p <= 256; p += 32) {
    c.beginPath(); c.moveTo(p, 0); c.lineTo(p, 256); c.stroke();
    c.beginPath(); c.moveTo(0, p); c.lineTo(256, p); c.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = 4;
  return tex;
}

function plantUrbanTrees(
  scene: THREE.Scene,
  resources: Disposable[],
  sky: THREE.Texture,
  aoCtx: CanvasRenderingContext2D,
) {
  const atlas = loadTile(treesUrl);
  atlas.wrapS = atlas.wrapT = THREE.ClampToEdgeWrapping;
  // Use ShaderMaterial/onBeforeCompile white-key cutout so isolated white-bg JPG trees
  // have razor-sharp foliage edges without any white halo, plus aerialPerspective blend!
  const mat = new THREE.MeshBasicMaterial({
    map: atlas,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  mat.onBeforeCompile = shader => {
    shader.uniforms.skyline = { value: sky };
    shader.vertexShader = 'varying vec3 eyeRay;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', `#include <project_vertex>
      eyeRay = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz;`);
    shader.fragmentShader = 'varying vec3 eyeRay;\n' + skyFunction + shader.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        // White-key chroma cutout for isolated botanical studio tree sheet
        float cMin = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
        float cMax = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
        float sat = cMax - cMin;
        if (cMin > 0.78 && sat < 0.14) discard;
        // De-fringe bright edge pixels adjacent to white background
        float fringe = smoothstep(0.56, 0.78, cMin) * (1.0 - smoothstep(0.08, 0.24, sat));
        diffuseColor.rgb *= mix(1.0, 0.56, fringe);
      `)
      .replace('#include <fog_fragment>', `#include <fog_fragment>
        vec3 ray = normalize(eyeRay);
        float farField = length((cameraPosition + eyeRay).xz);
        float blend = smoothstep(5.4, 10.8, farField);
        if (blend > 0.) {
          vec3 horizonRGB = linearToOutputTexel(vec4(panorama(ray), 1.)).rgb;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, horizonRGB, blend);
        }`);
  };

  // Hero scattering tree at EXACT (-0.78, z = 1.38) + boulevard trees lining both sidewalks
  const placements: Array<{ x: number; z: number; h: number; col: number; rot: number }> = [
    { x: -0.78, z: 1.38, h: 0.72, col: 0, rot: 0.45 },
    { x: 1.48, z: 1.40, h: 0.68, col: 1, rot: 1.1 },
    { x: -2.14, z: 1.40, h: 0.66, col: 2, rot: 0.8 },
    { x: 2.52, z: 1.40, h: 0.70, col: 3, rot: 2.0 },
    { x: -3.25, z: 1.40, h: 0.64, col: 1, rot: 0.3 },
    { x: 3.65, z: 1.40, h: 0.66, col: 0, rot: 1.7 },
    { x: -4.55, z: 1.40, h: 0.68, col: 3, rot: 0.9 },
    { x: 4.85, z: 1.40, h: 0.64, col: 2, rot: 2.3 },
    // North sidewalk accent trees in pockets between buildings
    { x: -2.92, z: -0.14, h: 0.58, col: 2, rot: 0.6 },
    { x: 0.86, z: -0.16, h: 0.56, col: 3, rot: 1.5 },
    { x: 3.18, z: -0.15, h: 0.60, col: 1, rot: 2.2 },
    { x: -4.35, z: -0.15, h: 0.62, col: 0, rot: 1.1 },
  ];

  const transform = new THREE.Object3D();
  for (let column = 0; column < 4; column++) {
    const items = placements.filter(p => p.col === column);
    if (!items.length) continue;
    const geo = new THREE.PlaneGeometry(1, 1);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, (column + 0.02 + 0.96 * uv.getX(i)) / 4);
    }
    const inst = new THREE.InstancedMesh(geo, mat, items.length * 2);
    let idx = 0;
    for (const item of items) {
      const w = item.h * 0.62;
      transform.position.set(item.x, 0.045 + item.h * 0.48, item.z);
      transform.scale.set(w, item.h, 1);
      const tint = new THREE.Color().setHSL(0.28 + column * 0.015, 0.06, 0.88);
      for (let j = 0; j < 2; j++) {
        transform.rotation.y = item.rot + j * Math.PI / 2;
        transform.updateMatrix();
        inst.setMatrixAt(idx, transform.matrix);
        inst.setColorAt(idx++, tint);
      }
      // Bake soft radial contact AO shadow under each tree into ground AO map
      const r = w * 0.92;
      const sh = aoCtx.createRadialGradient(item.x, item.z, 0, item.x, item.z, r);
      sh.addColorStop(0, 'rgba(0,0,0,0.68)');
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      aoCtx.fillStyle = sh;
      aoCtx.fillRect(item.x - r, item.z - r, r * 2, r * 2);
    }
    inst.computeBoundingSphere();
    scene.add(inst);
    resources.push(geo, inst);
  }
  resources.push(atlas, mat);
}

export function buildUrbanCityscape(scene: THREE.Scene, resources: Disposable[]) {
  const sky = buildUrbanHorizon(scene, resources);

  // Baked 1536x1536 ground AO canvas grounding every building, curb, tree, and plaza
  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = aoCanvas.height = 1536;
  const aoCtx = aoCanvas.getContext('2d')!;
  aoCtx.fillStyle = 'white';
  aoCtx.fillRect(0, 0, 1536, 1536);
  aoCtx.translate(768, 768);
  aoCtx.scale(768 / extent, 768 / extent);

  const bakeRectAO = (x: number, z: number, w: number, d: number, alpha = 0.62) => {
    const pad = 0.24;
    const g = aoCtx.createRadialGradient(x, z, Math.min(w, d) * 0.35, x, z, Math.max(w, d) * 0.72 + pad);
    g.addColorStop(0, `rgba(25,28,32,${alpha})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    aoCtx.fillStyle = g;
    aoCtx.fillRect(x - w * 0.9 - pad, z - d * 0.9 - pad, w * 1.8 + pad * 2, d * 1.8 + pad * 2);
  };

  // Facade & pavement materials (all blended into skyline via urbanAerialPerspective!)
  const glassTexA = createArchitecturalGlassTexture('#72aac9', '#316483');
  const glassTexB = createArchitecturalGlassTexture('#88b3bf', '#3e6c78');
  const stoneTexA = createStoneFacadeTexture('#e7e0d4', '#c5baa7');
  const stoneTexB = createStoneFacadeTexture('#d8cec0', '#b5aa98');
  const warmStoneTex = createStoneFacadeTexture('#d5c0ab', '#b59d86');
  const roadTex = createBoulevardAsphaltTexture();
  roadTex.repeat.set(5, 1);
  const paverTex = createSidewalkPaverTexture();

  const glassMatA = new THREE.MeshStandardMaterial({ map: glassTexA, roughness: 0.16, metalness: 0.64 });
  const glassMatB = new THREE.MeshStandardMaterial({ map: glassTexB, roughness: 0.20, metalness: 0.56 });
  const stoneMatA = new THREE.MeshStandardMaterial({ map: stoneTexA, roughness: 0.72, metalness: 0.06 });
  const stoneMatB = new THREE.MeshStandardMaterial({ map: stoneTexB, roughness: 0.76, metalness: 0.05 });
  const warmMat = new THREE.MeshStandardMaterial({ map: warmStoneTex, roughness: 0.74, metalness: 0.06 });
  const roofTrimMat = new THREE.MeshStandardMaterial({ color: '#3b4752', roughness: 0.42, metalness: 0.55 });
  const roofCapMat = new THREE.MeshStandardMaterial({ color: '#cfc9be', roughness: 0.85 });
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.78, metalness: 0.05 });
  const curbMat = new THREE.MeshStandardMaterial({ color: '#b8b2a7', roughness: 0.82 });

  for (const m of [glassMatA, glassMatB, stoneMatA, stoneMatB, warmMat, roofTrimMat, roofCapMat, roadMat, curbMat]) {
    urbanAerialPerspective(m, sky);
  }

  const archDetail = new Fittings();
  const addBuilding = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    wallMat: THREE.Material,
    opts?: { penthouse?: boolean; fins?: boolean; helipad?: boolean; isHero?: boolean },
  ) => {
    bakeRectAO(x, z, w, d, opts?.isHero ? 0.68 : 0.45);
    const bodyGeo = opts?.isHero
      ? new RoundedBoxGeometry(w, h, d, 2, 0.012)
      : new THREE.BoxGeometry(w, h, d);
    const body = new THREE.Mesh(bodyGeo, wallMat);
    body.position.set(x, 0.045 + h * 0.5, z);
    body.castShadow = body.receiveShadow = true;
    scene.add(body);
    resources.push(bodyGeo);

    // Parapet cornice trim, roof gravel deck, and dark base plinth band
    archDetail.box('#3e4a56', [x, 0.045 + h + 0.018, z], [w + 0.04, 0.042, d + 0.04]);
    archDetail.box('#d2ccc2', [x, 0.045 + h + 0.032, z], [w - 0.04, 0.022, d - 0.04]);
    archDetail.box('#3b454f', [x, 0.072, z], [w + 0.018, 0.052, d + 0.018]);

    if (opts?.penthouse) {
      const phW = w * 0.42, phD = d * 0.40, phH = 0.16;
      archDetail.box('#c6c1b7', [x - w * 0.12, 0.045 + h + phH * 0.5 + 0.03, z - d * 0.12], [phW, phH, phD]);
      archDetail.box('#4d5a66', [x - w * 0.12, 0.045 + h + phH + 0.035, z - d * 0.12], [phW + 0.02, 0.018, phD + 0.02]);
      // Rooftop HVAC chiller units
      archDetail.box('#929ba3', [x + w * 0.18, 0.045 + h + 0.075, z + d * 0.14], [0.16, 0.08, 0.14]);
      archDetail.box('#45515c', [x + w * 0.18, 0.045 + h + 0.118, z + d * 0.14], [0.11, 0.01, 0.09]);
    }
    if (opts?.fins) {
      // Sleek vertical silver aluminum architectural fins on the glass skyscraper
      for (let i = -2; i <= 2; i++) {
        archDetail.box('#b7c6d1', [x + i * (w * 0.21), 0.045 + h * 0.5, z + d * 0.5 + 0.008], [0.014, h, 0.022]);
      }
    }
    if (opts?.helipad) {
      archDetail.rod('#4f5c66', [x, 0.045 + h + 0.04, z], [x, 0.045 + h + 0.056, z], Math.min(w, d) * 0.34);
      archDetail.box('#e6b83c', [x, 0.045 + h + 0.06, z], [0.18, 0.004, 0.028]);
    }
  };

  /* --- 1. HERO CBD STREET CANYON BUILDINGS (exact physics coordinates!) --- */
  // Left 5G Macro Mid-Rise (x = -2.0, z = -0.82, H = 1.66)
  addBuilding(-2.0, -0.82, 1.24, 1.66, 1.2, stoneMatA, { penthouse: true, isHero: true });
  // Central Obstructing Mid-Rise producing rooftop knife-edge diffraction at (-0.34, 1.19, -0.715)
  addBuilding(-0.34, -1.0, 0.98, 1.08, 0.52, stoneMatB, { isHero: true });
  // Right Glass Curtain-Wall Skyscraper (exact specular west face at x = 1.9 - 1.28/2 = 1.26!)
  addBuilding(1.9, -0.82, 1.28, 2.40, 1.56, glassMatA, { fins: true, isHero: true });
  // Stepped architectural glass crown + rooftop spire
  addBuilding(1.9, -0.82, 0.92, 2.74, 0.94, glassMatA, { helipad: true, isHero: true });
  archDetail.rod('#5b6a76', [1.9, 2.82, -0.82], [1.9, 3.28, -0.82], 0.022);
  archDetail.rod('#d63928', [1.9, 3.25, -0.82], [1.9, 3.30, -0.82], 0.014);

  /* --- 2. SURROUNDING METROPOLITAN CONTEXT BLOCKS (infinite city fabric!) --- */
  const contextBlocks: Array<[number, number, number, number, number, THREE.Material, boolean]> = [
    // Immediate background canyon row
    [0.52, -1.72, 1.18, 1.58, 0.92, stoneMatA, true],
    [-0.76, -1.85, 1.12, 1.98, 0.86, warmMat, true],
    [-3.68, -0.92, 1.38, 1.92, 1.34, glassMatB, true],
    [3.65, -0.96, 1.42, 2.15, 1.42, stoneMatB, true],
    // South side architectural civic & retail blocks (low foreground so camera view is unobstructed!)
    [-2.42, 2.18, 1.24, 0.62, 0.95, warmMat, false],
    [2.45, 2.18, 1.28, 0.54, 0.92, stoneMatA, false],
    [-4.15, 2.32, 1.45, 1.12, 1.28, stoneMatB, true],
    [4.22, 2.35, 1.52, 1.28, 1.32, glassMatB, true],
    // Deep northern skyline towers receding smoothly into urban/horizon.jpg
    [-2.85, -3.45, 1.48, 2.65, 1.32, glassMatB, true],
    [-1.12, -3.72, 1.35, 2.25, 1.24, stoneMatA, true],
    [0.85, -3.55, 1.52, 2.95, 1.38, glassMatA, true],
    [2.95, -3.65, 1.42, 2.38, 1.28, warmMat, true],
    [-5.45, -2.45, 1.65, 2.45, 1.55, stoneMatB, true],
    [5.65, -2.55, 1.72, 2.78, 1.62, glassMatA, true],
    [-5.95, 0.15, 1.55, 1.85, 1.48, warmMat, true],
    [6.15, -0.15, 1.62, 2.05, 1.52, stoneMatA, true],
    // Distant outer urban ring fading smoothly into haze
    [-4.2, -5.6, 1.8, 3.1, 1.6, glassMatA, false],
    [-1.4, -6.1, 1.9, 2.7, 1.7, stoneMatB, false],
    [1.8, -5.9, 1.85, 3.4, 1.65, glassMatB, false],
    [4.8, -5.7, 1.75, 2.8, 1.6, stoneMatA, false],
    [-0.2, 4.6, 1.6, 1.05, 1.3, stoneMatB, false],
    [-3.1, 4.7, 1.7, 1.35, 1.4, glassMatB, false],
    [3.2, 4.8, 1.8, 1.42, 1.4, warmMat, false],
  ];
  for (const [bx, bz, bw, bh, bd, bm, ph] of contextBlocks) {
    addBuilding(bx, bz, bw, bh, bd, bm, { penthouse: ph });
  }

  // Plant photographic broadleaf street trees (also bakes tree ground shadows into aoCtx!)
  plantUrbanTrees(scene, resources, sky, aoCtx);

  // Extended urban plaza/sidewalk ground plane with baked AO & aerialPerspective
  const aoMap = new THREE.CanvasTexture(aoCanvas);
  const groundGeo = new THREE.PlaneGeometry(extent * 2, extent * 2);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: paverTex,
    aoMap,
    aoMapIntensity: 0.92,
    roughness: 0.86,
  });
  urbanAerialPerspective(groundMat, sky);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.y = 0.045;
  ground.receiveShadow = true;
  scene.add(ground);

  // Continuous central asphalt boulevard recessed subtly below the granite curbs
  const roadGeo = new THREE.PlaneGeometry(extent * 2, 1.24);
  roadGeo.rotateX(-Math.PI / 2);
  const avenue = new THREE.Mesh(roadGeo, roadMat);
  avenue.position.set(0, 0.052, 0.56);
  avenue.receiveShadow = true;
  scene.add(avenue);

  // Raised beveled granite curbs along both sides of the central avenue
  const curbGeo = new THREE.BoxGeometry(extent * 2, 0.032, 0.06);
  for (const cz of [-0.07, 1.19]) {
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.position.set(0, 0.058, cz);
    curb.receiveShadow = true;
    scene.add(curb);
  }

  archDetail.mount(scene, resources);
  resources.push(
    glassTexA, glassTexB, stoneTexA, stoneTexB, warmStoneTex, roadTex, paverTex, aoMap,
    glassMatA, glassMatB, stoneMatA, stoneMatB, warmMat, roofTrimMat, roofCapMat, roadMat, curbMat,
    groundGeo, groundMat, roadGeo, curbGeo,
  );
  return sky;
}
