import * as THREE from 'three';
import {
  skywaveEarthCy,
  skywaveEarthR,
  skywaveHeadlandHeight,
  skywaveSurfaceY,
} from '../propagationGeometry';
import { oceanCap, type Disposable } from '../propagationProps';
import horizonUrl from './horizon.jpg';
import groundUrl from '../los/ground.webp';
import forestUrl from '../los/pines.webp';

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
    float v = clamp(0.47 + d.y * 1.12, 0.003, 0.997);
    vec3 color = texture2D(skyline, vec2(u, v)).rgb;
    color = mix(color, vec3(0.025, 0.075, 0.145), smoothstep(0.32, 0.58, -d.y));
    return mix(color, vec3(0.015, 0.032, 0.082), smoothstep(0.36, 0.65, d.y));
  }
`;

export function skywaveAerialPerspective(
  material: THREE.Material,
  map: THREE.Texture,
  start = 4.2,
  end = 6.4,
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

function buildSkywaveHorizon(scene: THREE.Scene, resources: Disposable[]) {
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

  scene.background = new THREE.Color('#0b2442');
  scene.fog = new THREE.Fog('#19466e', 7.5, 19);
  scene.environmentIntensity = 0.42;

  // Low warm twilight sun casting golden specular reflection across the curved ocean
  const sun = new THREE.DirectionalLight('#ffdfad', 2.85);
  sun.position.set(-5.8, 4.4, -3.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { near: 0.2, far: 24, left: -5.2, right: 5.2, top: 4.5, bottom: -4.5 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.004;
  sun.shadow.radius = 2.5;

  const rim = new THREE.DirectionalLight('#7cc7ff', 1.35);
  rim.position.set(4.5, 3.6, 5.0);
  scene.add(sun, rim, new THREE.HemisphereLight('#8dc6f2', '#1d3b54', 0.72));
  resources.push(geo, mat, map, sun.shadow);
  return map;
}

function buildCurvedOcean(scene: THREE.Scene, resources: Disposable[], sky: THREE.Texture) {
  const geo = oceanCap(skywaveEarthR, 0.56);
  const timeUniform = { value: 0 };

  const mat = new THREE.MeshStandardMaterial({
    color: '#0a2944',
    roughness: 0.34,
    metalness: 0.18,
  });

  mat.onBeforeCompile = shader => {
    shader.uniforms.skyline = { value: sky };
    shader.uniforms.uTime = timeUniform;
    shader.vertexShader = 'varying vec3 eyeRay;\nvarying vec3 wPos;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', `#include <project_vertex>
      vec4 wpOcean = modelMatrix * vec4(transformed, 1.0);
      wPos = wpOcean.xyz;
      eyeRay = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz;`);

    shader.fragmentShader = 'varying vec3 eyeRay;\nvarying vec3 wPos;\nuniform float uTime;\n'
      + skyFunction
      + shader.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          // Rich maritime twilight bathymetry + animated ocean wave crests & delicate coastal surf
          float coastLine = -1.32 + 0.24 * sin(wPos.z * 1.65) - 0.16 * cos(wPos.z * 2.9) - 0.18 * wPos.z * wPos.z;
          float dCoast = max(0.0, wPos.x - coastLine) + max(0.0, abs(wPos.z) - 1.35) * 0.85;
          float shallow = exp(-dCoast * 1.85);
          float w1 = sin(wPos.x * 11.0 + wPos.z * 7.5 - uTime * 3.8);
          float w2 = sin(wPos.x * 19.5 - wPos.z * 14.2 + uTime * 2.7);
          float w3 = sin(wPos.z * 28.0 + wPos.x * 8.4 - uTime * 4.5);
          float swell = (w1 * 0.45 + w2 * 0.35 + w3 * 0.20);
          vec3 deepSea = vec3(0.012, 0.058, 0.128);
          vec3 midSea = vec3(0.024, 0.122, 0.228);
          vec3 shoal = vec3(0.052, 0.265, 0.335);
          diffuseColor.rgb = mix(deepSea, midSea, 0.38 + 0.20 * swell);
          diffuseColor.rgb = mix(diffuseColor.rgb, shoal, shallow * 0.58);
          float surf = smoothstep(0.14, 0.0, dCoast) * (0.45 + 0.55 * sin(dCoast * 36.0 - uTime * 5.0));
          float crest = smoothstep(0.72, 0.96, swell) * 0.09;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.88, 0.94), clamp(surf * 0.52 + crest, 0.0, 0.62));
        `)
        .replace('#include <fog_fragment>', `#include <fog_fragment>
          vec3 ray = normalize(eyeRay);
          vec3 sunDir = normalize(vec3(-0.62, 0.44, -0.38));
          vec3 viewDir = normalize(-eyeRay);
          float ripple = sin(wPos.x * 23.0 + wPos.z * 15.0 - uTime * 4.2) * 0.045
                       + cos(wPos.x * 37.0 - wPos.z * 29.0 + uTime * 3.1) * 0.035;
          vec3 nOcean = normalize(vec3(ripple, 1.0, ripple * 0.8));
          vec3 halfV = normalize(sunDir + viewDir);
          float glint = pow(max(0.0, dot(nOcean, halfV)), 64.0);
          float fresnel = pow(1.0 - max(0.0, dot(nOcean, viewDir)), 3.6);
          gl_FragColor.rgb += vec3(1.0, 0.80, 0.48) * glint * 0.45 + vec3(0.18, 0.42, 0.68) * fresnel * 0.12;
          float farField = length((cameraPosition + eyeRay).xz);
          float blend = smoothstep(3.15, 5.45, farField);
          if (blend > 0.) {
            vec3 horizonRGB = linearToOutputTexel(vec4(panorama(ray), 1.)).rgb;
            gl_FragColor.rgb = mix(gl_FragColor.rgb, horizonRGB, blend);
          }`);
  };

  const ocean = new THREE.Mesh(geo, mat);
  ocean.position.set(0, skywaveEarthCy, 0);
  ocean.receiveShadow = true;
  scene.add(ocean);
  resources.push(geo, mat);

  return (phase: number) => {
    timeUniform.value = phase * Math.PI * 2;
  };
}

function buildCoastalHeadland(scene: THREE.Scene, resources: Disposable[], sky: THREE.Texture) {
  // Baked 1024x1024 AO for coastal pines & HF transmitter compound
  const minX = -5.2, maxX = -0.6, minZ = -2.8, maxZ = 2.8;
  const spanX = maxX - minX, spanZ = maxZ - minZ;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, 1024, 1024);

  const toU = (x: number) => ((x - minX) / spanX) * 1024;
  const toV = (z: number) => ((z - minZ) / spanZ) * 1024;

  // Compound grounding shadow
  const compG = ctx.createRadialGradient(toU(-2.5), toV(0), 12, toU(-2.5), toV(0), 120);
  compG.addColorStop(0, 'rgba(55,60,65,0.52)');
  compG.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = compG;
  ctx.fillRect(0, 0, 1024, 1024);

  // Plant cross-card photographic coastal pines along the western bluff & behind the HF curtain
  const pineAtlas = loadTile(forestUrl);
  const pineMat = new THREE.MeshBasicMaterial({
    map: pineAtlas,
    side: THREE.DoubleSide,
    alphaTest: 0.42,
    toneMapped: false,
  });
  skywaveAerialPerspective(pineMat, sky, 4.1, 6.2);

  let seed = 9137;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const transform = new THREE.Object3D();

  for (let column = 0; column < 4; column++) {
    const geo = new THREE.PlaneGeometry(1, 1);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, (column + 0.012 + 0.976 * uv.getX(i)) / 4);
    }
    const count = 190;
    const grove = new THREE.InstancedMesh(geo, pineMat, count * 2);
    let used = 0;
    for (let i = 0; i < count; i++) {
      const x = minX + 0.35 + rand() * (spanX - 1.15);
      const z = minZ + 0.35 + rand() * (spanZ - 0.7);
      const sea = skywaveSurfaceY(x, z);
      const y = skywaveHeadlandHeight(x, z);
      if (y < sea + 0.09) continue;
      // Keep tower pads, guy anchor corridor, and operations yard clear
      if (x > -2.72 && x < -1.65 && Math.abs(z) < 0.72) continue;
      if (Math.hypot(x + 2.52, z) < 0.48) continue;

      const height = 0.11 + rand() * 0.18;
      const width = height * (0.45 + rand() * 0.36);
      const rot = rand() * Math.PI;
      const shade = 0.28 + rand() * 0.44;
      const tint = new THREE.Color(shade * 0.55, shade * 0.88, shade * 0.96);

      transform.position.set(x, y + height * 0.42, z);
      transform.scale.set(width, height, 1);
      for (let j = 0; j < 2; j++) {
        transform.rotation.y = rot + j * Math.PI / 2;
        transform.updateMatrix();
        grove.setMatrixAt(used, transform.matrix);
        grove.setColorAt(used++, tint);
      }

      const cx = toU(x), cy = toV(z);
      const rad = (width / spanX) * 1024 * 1.1;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, 'rgba(0,0,0,0.82)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
    grove.count = used;
    grove.computeBoundingSphere();
    scene.add(grove);
    resources.push(geo, grove);
  }

  const aoMap = new THREE.CanvasTexture(canvas);
  const groundTex = loadTile(groundUrl);
  groundTex.repeat.set(6, 6);
  groundTex.anisotropy = 4;

  const landGeo = new THREE.PlaneGeometry(spanX, spanZ, 112, 96);
  landGeo.rotateX(-Math.PI / 2);
  const pos = landGeo.attributes.position;
  const uv = landGeo.attributes.uv;
  const cxMid = (minX + maxX) * 0.5;
  const czMid = (minZ + maxZ) * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + cxMid;
    const z = pos.getZ(i) + czMid;
    const y = skywaveHeadlandHeight(x, z);
    pos.setXYZ(i, x, y, z);
    uv.setXY(i, (x - minX) / spanX, 1 - (z - minZ) / spanZ);
  }
  landGeo.computeVertexNormals();

  const norm = landGeo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const turf = new THREE.Color('#54734d');
  const cliff = new THREE.Color('#8e7f68');
  const sand = new THREE.Color('#b6a27e');
  const pad = new THREE.Color('#8c8b82');
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const sea = skywaveSurfaceY(x, z);
    const alt = y - sea;
    const ny = Math.max(0, norm.getY(i));
    col.copy(turf);
    col.lerp(cliff, THREE.MathUtils.smoothstep(0.88, 0.58, ny) * 0.85);
    col.lerp(sand, (1 - THREE.MathUtils.smoothstep(alt, 0.0, 0.08)) * 0.8);
    if (x > -2.85 && x < -1.85 && Math.abs(z) < 0.65) {
      col.lerp(pad, 0.55);
    }
    const grain = 0.88 + 0.1 * Math.sin(x * 6.2 + z * 4.4);
    col.multiplyScalar(grain);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  landGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const landMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    aoMap,
    aoMapIntensity: 0.9,
    vertexColors: true,
    roughness: 0.92,
  });
  skywaveAerialPerspective(landMat, sky, 4.05, 6.15);
  const land = new THREE.Mesh(landGeo, landMat);
  land.receiveShadow = true;
  scene.add(land);

  resources.push(pineAtlas, pineMat, aoMap, groundTex, landGeo, landMat);
}

export function buildSkywaveWorld(scene: THREE.Scene, resources: Disposable[]) {
  const sky = buildSkywaveHorizon(scene, resources);
  const updateOcean = buildCurvedOcean(scene, resources, sky);
  buildCoastalHeadland(scene, resources, sky);
  return { sky, updateOcean };
}
