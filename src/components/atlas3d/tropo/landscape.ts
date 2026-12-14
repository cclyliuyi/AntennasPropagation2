import * as THREE from 'three';
import { alpineHeight, tropoPadY, tropoStationX } from '../propagationGeometry';
import type { Disposable } from '../propagationProps';
import horizonUrl from './horizon.jpg';
import rockUrl from './rock.jpg';
import forestUrl from '../los/pines.webp';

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
    float v = clamp(0.68 + d.y * 1.45, 0.003, 0.997);
    vec3 color = texture2D(skyline, vec2(u, v)).rgb;
    color = mix(color, vec3(0.11, 0.15, 0.16), smoothstep(0.36, 0.60, -d.y));
    return mix(color, vec3(0.12, 0.36, 0.68), smoothstep(0.16, 0.42, d.y));
  }
`;

export function tropoAerialPerspective(material: THREE.Material, map: THREE.Texture) {
  material.onBeforeCompile = shader => {
    shader.uniforms.skyline = { value: map };
    shader.vertexShader = 'varying vec3 eyeRay;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', `#include <project_vertex>
      eyeRay = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz;`);
    shader.fragmentShader = 'varying vec3 eyeRay;\n' + skyFunction + shader.fragmentShader.replace(
      '#include <fog_fragment>', `#include <fog_fragment>
      vec3 ray = normalize(eyeRay);
      float farField = length((cameraPosition + eyeRay).xz);
      float blend = smoothstep(4.8, 9.2, farField);
      if (blend > 0.) {
        vec3 horizonRGB = linearToOutputTexel(vec4(panorama(ray), 1.)).rgb;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, horizonRGB, blend);
      }`);
  };
}

function buildHorizon(scene: THREE.Scene, resources: Disposable[]) {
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

  scene.background = new THREE.Color('#9ec0d8');
  scene.fog = new THREE.Fog('#9bbad0', 6.8, 17);
  scene.environmentIntensity = 0.36;

  const sun = new THREE.DirectionalLight('#ffecd0', 2.9);
  sun.position.set(-6.5, 5.4, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { near: 0.2, far: 24, left: -5.5, right: 5.5, top: 4.5, bottom: -4.5 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.004;
  sun.shadow.radius = 2.5;

  const rim = new THREE.DirectionalLight('#bde0ff', 1.25);
  rim.position.set(3.5, 3.2, -5.5);
  scene.add(sun, rim, new THREE.HemisphereLight('#d6ecff', '#8f9387', 0.72));
  resources.push(geo, mat, map, sun.shadow);
  return map;
}

function plantAlpineForest(scene: THREE.Scene, resources: Disposable[], sky: THREE.Texture) {
  const atlas = loadTile(forestUrl);
  const mat = new THREE.MeshBasicMaterial({
    map: atlas,
    side: THREE.DoubleSide,
    alphaTest: 0.42,
    toneMapped: false,
  });
  tropoAerialPerspective(mat, sky);

  // Baked 1536x1536 ground AO under pines, station pads, shelters, and dish pedestals
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1536;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(768, 768);
  ctx.scale(768 / extent, 768 / extent);

  // Grounding AO beneath both plateau station pads & shelters
  for (const side of [-1, 1]) {
    const sx = side * tropoStationX;
    const g = ctx.createRadialGradient(sx, 0, 0.15, sx, 0, 0.95);
    g.addColorStop(0, 'rgba(60,64,68,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - 1.0, -1.0, 2.0, 2.0);
  }

  let seed = 4817;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const transform = new THREE.Object3D();

  for (let column = 0; column < 4; column++) {
    const geo = new THREE.PlaneGeometry(1, 1);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, (column + 0.012 + 0.976 * uv.getX(i)) / 4);
    }
    const count = 1350;
    const grove = new THREE.InstancedMesh(geo, mat, count * 2);
    let used = 0;
    for (let i = 0; i < count; i++) {
      const span = i < 650 ? 4.3 : 9.4;
      const x = (rand() * 2 - 1) * span;
      const z = (rand() * 2 - 1) * span;
      const padDist = Math.hypot((Math.abs(x) - tropoStationX) * 0.9, z * 0.8);
      if (padDist < 0.82) continue;
      const y = alpineHeight(x, z);
      // Timberline: dense alpine conifers below y = 0.72, sparse krummholz up to 0.88
      if (y > 0.84 || (y > 0.66 && rand() < 0.72)) continue;
      // Avoid very steep rocky cliffs
      const slope = Math.hypot(
        alpineHeight(x + 0.08, z) - alpineHeight(x - 0.08, z),
        alpineHeight(x, z + 0.08) - alpineHeight(x, z - 0.08),
      ) / 0.16;
      if (slope > 0.95) continue;

      const cluster = Math.sin(x * 2.6 + z * 3.8) + Math.cos(z * 4.5 - x * 2.2);
      if (cluster < -1.05) continue;

      const height = (0.10 + rand() * 0.21) * (1 - 0.42 * Math.max(0, y - 0.42)) * (1 + 0.1 * cluster);
      const width = height * (0.42 + rand() * 0.36);
      const rotation = rand() * Math.PI;
      const shade = 0.28 + rand() * 0.48;
      // Cool alpine spruce tint with slight frost/sun warmth
      const tint = new THREE.Color(shade * (column < 2 ? 0.56 : 0.76), shade * 0.92, shade * (1.02 + rand() * 0.45));

      transform.position.set(x, y + height * 0.42, z);
      transform.scale.set(width, height, 1);
      for (let j = 0; j < 2; j++) {
        transform.rotation.y = rotation + j * Math.PI / 2;
        transform.updateMatrix();
        grove.setMatrixAt(used, transform.matrix);
        grove.setColorAt(used++, tint);
      }
      const r = width * 0.82;
      const shadow = ctx.createRadialGradient(x, z, 0, x, z, r);
      shadow.addColorStop(0, 'rgba(0,0,0,0.82)');
      shadow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = shadow;
      ctx.fillRect(x - r, z - r, 2 * r, 2 * r);
    }
    grove.count = used;
    grove.computeBoundingSphere();
    scene.add(grove);
    resources.push(geo, grove);
  }

  const ao = new THREE.CanvasTexture(canvas);
  resources.push(atlas, mat, ao);
  return ao;
}

export function buildAlpineLandscape(scene: THREE.Scene, resources: Disposable[]) {
  const sky = buildHorizon(scene, resources);
  const aoMap = plantAlpineForest(scene, resources, sky);

  const rockMap = loadTile(rockUrl);
  rockMap.repeat.set(14, 14);
  rockMap.anisotropy = 4;

  const geo = new THREE.PlaneGeometry(2, 2, 224, 196);
  geo.rotateX(-Math.PI / 2);
  const { position, uv } = geo.attributes;
  const expand = (v: number) => v * 5.1 + (extent - 5.1) * v ** 7;

  const ys = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const x = expand(position.getX(i));
    const z = expand(position.getZ(i));
    const y = alpineHeight(x, z);
    ys[i] = y;
    position.setXYZ(i, x, y, z);
    uv.setXY(i, 0.5 + x / (2 * extent), 0.5 - z / (2 * extent));
  }
  geo.computeVertexNormals();

  const normal = geo.attributes.normal;
  const colors = new Float32Array(position.count * 3);
  const meadow = new THREE.Color('#5a6d4f');
  const scree = new THREE.Color('#7f858b');
  const granite = new THREE.Color('#5d656f');
  const snow = new THREE.Color('#eef4fa');
  const gravel = new THREE.Color('#958d80');
  const col = new THREE.Color();

  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = ys[i];
    const z = position.getZ(i);
    const ny = Math.max(0, normal.getY(i));
    const grain = 0.88 + 0.1 * Math.sin(x * 3.8 + z * 2.4) + 0.08 * Math.cos(z * 5.2 - x * 2.1);

    // Smooth alpine elevation & slope stratification: mossy foothills -> granite cliff -> snow cap
    const rockBlend = THREE.MathUtils.smoothstep(y, 0.36, 0.78);
    col.copy(meadow).lerp(scree, rockBlend);
    const cliffBlend = THREE.MathUtils.smoothstep(0.84, 0.52, ny);
    col.lerp(granite, cliffBlend * 0.75);

    const snowFactor = THREE.MathUtils.smoothstep(y + 0.22 * (ny - 0.72), 0.86, 1.24);
    col.lerp(snow, snowFactor * 0.94);

    // Compacted gravel station terraces
    const padDist = Math.hypot((Math.abs(x) - tropoStationX) * 0.92, z * 0.82);
    const padBlend = 1 - THREE.MathUtils.smoothstep(padDist, 0.45, 0.72);
    if (padBlend > 0.01 && Math.abs(y - tropoPadY) < 0.08) {
      col.lerp(gravel, padBlend * 0.88);
    }

    col.multiplyScalar(grain);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshStandardMaterial({
    map: rockMap,
    aoMap,
    aoMapIntensity: 0.92,
    vertexColors: true,
    roughness: 0.93,
    metalness: 0.02,
  });
  tropoAerialPerspective(mat, sky);
  const terrain = new THREE.Mesh(geo, mat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  resources.push(rockMap, geo, mat);
  return sky;
}
