import * as THREE from 'three';
import { towerX, towerZ, trackZ, tunnelZ, valleyHeight, valleyRoadY } from '../propagationGeometry';
import { createRoadTexture, type Disposable } from '../propagationProps';
import mountainsUrl from './ridges.webp';
import forestUrl from './pines.webp';
import groundUrl from './ground.webp';

const extent = 18;
const loader = new THREE.TextureLoader();

function texture(url: string) {
  const map = loader.load(url);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  return map;
}

const skyFunction = `
  uniform sampler2D skyline;
  vec3 panorama(vec3 d) {
    float u = 0.5 + atan(d.x, -d.z) / 3.14159265;
    float v = clamp(0.80 + d.y * 1.72, 0.003, 0.997);
    vec3 color = texture2D(skyline, vec2(u, v)).rgb;
    color = mix(color, vec3(.046,.082,.064), smoothstep(.37,.59,-d.y));
    return mix(color, vec3(.17,.38,.66), smoothstep(.10,.35,d.y));
  }
`;

// Blend the outermost ridges into precisely the same sky sample that
// would be visible behind them, including when the camera is elevated.
export function aerialPerspective(material: THREE.Material, map: THREE.Texture) {
  material.onBeforeCompile = shader => {
    shader.uniforms.skyline = { value: map };
    shader.vertexShader = 'varying vec3 eyeRay;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', `#include <project_vertex>
      eyeRay = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz;`);
    shader.fragmentShader = 'varying vec3 eyeRay;\n' + skyFunction + shader.fragmentShader.replace(
      '#include <fog_fragment>', `#include <fog_fragment>
      vec3 ray = normalize(eyeRay);
      float farField = length((cameraPosition + eyeRay).xz);
      float blend = smoothstep(4.55, 8.4, farField);
      if (blend > 0.) {
        vec3 horizonRGB = linearToOutputTexel(vec4(panorama(ray),1.)).rgb;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, horizonRGB, blend);
      }`);
  };
}

function horizon(scene: THREE.Scene, resources: Disposable[]) {
  // Mount the panorama at infinity. Its azimuth follows the camera's world
  // direction, while only the 3D foothills and trees exhibit parallax.
  const map = texture(mountainsUrl);
  const geo = new THREE.SphereGeometry(54, 48, 32);
  const mat = new THREE.ShaderMaterial({
    uniforms: { skyline: { value: map } },
    side: THREE.BackSide, depthWrite: false,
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
  scene.background = new THREE.Color('#a2bbcc');
  scene.fog = new THREE.Fog('#779eb6', 6.4, 16);
  scene.environmentIntensity = 0.35;
  const sun = new THREE.DirectionalLight('#ffebca', 2.85);
  sun.position.set(-6, 5, 2.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { near: 0.2, far: 24, left: -5, right: 5, top: 4, bottom: -4 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.004;
  sun.shadow.radius = 2.5;
  const rim = new THREE.DirectionalLight('#bfdfff', 1.15);
  rim.position.set(2, 3, -5);
  scene.add(sun, rim, new THREE.HemisphereLight('#d3e7ff', '#9e9574', 0.69));
  resources.push(geo, mat, map, sun.shadow);
  return map;
}

function plantForest(scene: THREE.Scene, resources: Disposable[], sky: THREE.Texture) {
  const atlas = texture(forestUrl);
  const mat = new THREE.MeshBasicMaterial({
    map: atlas, side: THREE.DoubleSide, alphaTest: 0.42, toneMapped: false,
  });
  aerialPerspective(mat, sky);
  // An occlusion texture is baked once, so the tree bases and the bridge
  // are grounded even on devices that disable real-time shadow maps.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1536;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(768, 768);
  ctx.scale(768 / extent, 768 / extent);
  const viaduct = ctx.createLinearGradient(0, trackZ - 0.54, 0, trackZ + 0.34);
  viaduct.addColorStop(0, '#fff');
  viaduct.addColorStop(0.5, '#737373');
  viaduct.addColorStop(1, '#fff');
  ctx.fillStyle = viaduct;
  ctx.fillRect(-extent, trackZ - 0.54, extent * 2, 0.88);
  let seed = 6941;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const transform = new THREE.Object3D();
  for (let column = 0; column < 4; column++) {
    const geo = new THREE.PlaneGeometry(1, 1);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, (column + 0.012 + 0.976 * uv.getX(i)) / 4);
    }
    const count = 1500;
    const grove = new THREE.InstancedMesh(geo, mat, count * 2);
    let used = 0;
    for (let i = 0; i < count; i++) {
      const span = i < 740 ? 3.95 : 9;
      const x = (rand() * 2 - 1) * span;
      const z = (rand() * 2 - 1) * span - 0.85;
      const crest = Math.hypot(Math.abs(x) - towerX, z - towerZ);
      if ((Math.abs(x) < 0.32 && z > tunnelZ - 0.35) || Math.abs(z - trackZ) < 0.39 || crest < 0.34) continue;
      if (Math.abs(z - towerZ) < 0.17 && Math.abs(x) < towerX) continue;
      if (Math.hypot(x - 0.62, z - 1.59) < 0.37) continue;
      const cluster = Math.sin(x * 3 + z * 5) + Math.cos(z * 6 - x * 2);
      if (cluster < -1.1 || (z > 1.55 && rand() < 0.56)) continue;
      const height = (0.105 + rand() * 0.24) * (z > 1.55 ? 0.54 : 1) * (1 + 0.12 * cluster);
      const width = height * (0.43 + rand() * 0.42);
      const y = valleyHeight(x, z);
      const rotation = rand() * Math.PI;
      const shade = 0.31 + rand() * 0.54;
      const tint = new THREE.Color(shade * (column < 2 ? 0.6 : 0.88), shade, shade * (1.15 + rand() * 0.85));
      transform.position.set(x, y + height * 0.43, z);
      transform.scale.set(width, height, 1);
      // Two intersecting, independently rotated cards per tree, never
      // screen-facing sprites. The trunk stays anchored during an orbit.
      for (let j = 0; j < 2; j++) {
        transform.rotation.y = rotation + j * Math.PI / 2;
        transform.updateMatrix();
        grove.setMatrixAt(used, transform.matrix);
        grove.setColorAt(used++, tint);
      }
      const r = width * 0.85;
      const shadow = ctx.createRadialGradient(x, z, 0, x, z, r);
      shadow.addColorStop(0, 'rgba(0,0,0,0.85)');
      shadow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = shadow;
      ctx.fillRect(x - r, z - r, 2 * r, 2 * r);
    }
    grove.count = used;
    scene.add(grove);
    resources.push(geo, grove);
  }
  const ao = new THREE.CanvasTexture(canvas);
  resources.push(atlas, mat, ao);
  return ao;
}

function roadTunnel(scene: THREE.Scene, resources: Disposable[]) {
  const profile = new THREE.Shape();
  profile.moveTo(-0.284, 0);
  profile.lineTo(-0.284, 0.135);
  profile.absarc(0, 0.135, 0.284, Math.PI, 0, true);
  profile.lineTo(0.284, 0);
  profile.lineTo(0.236, 0);
  profile.lineTo(0.236, 0.135);
  profile.absarc(0, 0.135, 0.236, 0, Math.PI, false);
  profile.lineTo(-0.236, 0);
  profile.closePath();
  const arch = new THREE.ExtrudeGeometry(profile, { depth: 0.32, bevelSize: 0.004, bevelThickness: 0.005 });
  const lining = new THREE.MeshStandardMaterial({ color: '#8a8d86', roughness: 0.92 });
  const portal = new THREE.Mesh(arch, lining);
  portal.position.set(0, 0, tunnelZ - 0.32);
  portal.castShadow = portal.receiveShadow = true;
  const opening = new THREE.Shape();
  opening.moveTo(-0.244, 0);
  opening.lineTo(-0.244, 0.135);
  opening.absarc(0, 0.135, 0.244, Math.PI, 0, true);
  opening.lineTo(0.244, 0);
  opening.closePath();
  const geo = new THREE.ShapeGeometry(opening);
  const dark = new THREE.MeshBasicMaterial({ color: '#10151b' });
  const interior = new THREE.Mesh(geo, dark);
  interior.position.set(0, 0, tunnelZ - 0.065);
  scene.add(portal, interior);
  resources.push(arch, lining, geo, dark);
}

export function buildLandscape(scene: THREE.Scene, resources: Disposable[]) {
  const sky = horizon(scene, resources);
  const aoMap = plantForest(scene, resources, sky);
  const map = texture(groundUrl);
  map.repeat.set(18, 18);
  map.anisotropy = 4;
  // Concentrate vertices in the central valley, retaining a continuous
  // land surface down to the horizon at large orbit distances.
  const geo = new THREE.PlaneGeometry(2, 2, 224, 196);
  geo.rotateX(-Math.PI / 2);
  const { position, uv } = geo.attributes;
  const expand = (v: number) => v * 5 + (extent - 5) * v ** 7;
  const colors = [];
  for (let i = 0; i < position.count; i++) {
    const x = expand(position.getX(i)), z = expand(position.getZ(i));
    const y = valleyHeight(x, z);
    position.setXYZ(i, x, y, z);
    uv.setXY(i, 0.5 + x / (2 * extent), 0.5 - z / (2 * extent));
    const shade = 0.72 + 0.14 * Math.sin(4.2 * x + z * 2.1) + 0.12 * Math.cos(6 * z - x);
    colors.push(shade * 0.64, shade * 0.87, shade * 0.82);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map, aoMap, vertexColors: true, roughness: 0.95 });
  aerialPerspective(mat, sky);
  const land = new THREE.Mesh(geo, mat);
  land.receiveShadow = true;
  scene.add(land);
  const asphalt = createRoadTexture(false);
  asphalt.repeat.set(20, 1);
  asphalt.anisotropy = 4;
  const roadGeo = new THREE.PlaneGeometry(2 * extent, 0.42);
  roadGeo.rotateX(-Math.PI / 2);
  roadGeo.rotateY(Math.PI / 2);
  const paved = new THREE.MeshStandardMaterial({ map: asphalt, color: '#97989b', roughness: 0.87 });
  aerialPerspective(paved, sky);
  const road = new THREE.Mesh(roadGeo, paved);
  road.receiveShadow = true;
  road.position.y = valleyRoadY;
  scene.add(road);
  roadTunnel(scene, resources);
  resources.push(map, geo, mat, asphalt, roadGeo, paved);
  return sky;
}
