import * as THREE from 'three';
import {
  groundwaveEarthCy,
  groundwaveEarthR,
  groundwaveHeadlandHeight,
  groundwaveSurfaceY,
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
    float v = clamp(0.76 + d.y * 1.48, 0.003, 0.997);
    vec3 color = texture2D(skyline, vec2(u, v)).rgb;
    color = mix(color, vec3(0.015, 0.065, 0.145), smoothstep(0.42, 0.72, -d.y));
    return mix(color, vec3(0.055, 0.34, 0.72), smoothstep(0.18, 0.52, d.y));
  }
`;

export function groundwaveAerialPerspective(
  material: THREE.Material,
  map: THREE.Texture,
  start = 3.25,
  end = 5.55,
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

function buildDaytimeMaritimeHorizon(scene: THREE.Scene, resources: Disposable[]) {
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

  scene.background = new THREE.Color('#74b4dc');
  scene.fog = new THREE.Fog('#b9d6e4', 7.5, 21);
  scene.environmentIntensity = 0.44;

  // Crisp sunlit coastal daylight rig with warm solar key & cerulean sky hemisphere fill
  const sun = new THREE.DirectionalLight('#fff1d6', 2.95);
  sun.position.set(-5.2, 6.2, -3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { near: 0.2, far: 24, left: -5.2, right: 5.2, top: 4.5, bottom: -4.5 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.004;
  sun.shadow.radius = 2.5;

  const rim = new THREE.DirectionalLight('#a8dcff', 1.25);
  rim.position.set(4.6, 3.8, 4.8);
  scene.add(sun, rim, new THREE.HemisphereLight('#c4e6ff', '#2c5a74', 0.78));
  resources.push(geo, mat, map, sun.shadow);
  return map;
}

function buildSunlitCurvedOcean(scene: THREE.Scene, resources: Disposable[], sky: THREE.Texture) {
  const geo = oceanCap(groundwaveEarthR, 0.56);
  const timeUniform = { value: 0 };

  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.44,
    metalness: 0.14,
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
          float coastLine = -1.42 + 0.20 * sin(wPos.z * 1.45) - 0.14 * cos(wPos.z * 2.6) - 0.16 * wPos.z * wPos.z;
          float dCoast = max(0.0, wPos.x - coastLine) + max(0.0, abs(wPos.z) - 1.38) * 0.85;
          float shallow = exp(-dCoast * 2.05);
          float w1 = sin(wPos.x * 12.0 + wPos.z * 8.2 - uTime * 3.8);
          float w2 = sin(wPos.x * 21.0 - wPos.z * 15.5 + uTime * 2.9);
          float w3 = sin(wPos.z * 31.0 + wPos.x * 9.6 - uTime * 4.6);
          float swell = (w1 * 0.46 + w2 * 0.34 + w3 * 0.20);
          // True linear-space maritime sapphire & turquoise palette (never bleached in sRGB output)
          vec3 deepSea = vec3(0.004, 0.036, 0.095);
          vec3 midSea = vec3(0.010, 0.072, 0.162);
          vec3 shoal = vec3(0.024, 0.155, 0.210);
          diffuseColor.rgb = mix(deepSea, midSea, 0.46 + 0.28 * swell);
          diffuseColor.rgb = mix(diffuseColor.rgb, shoal, shallow * 0.58);
          // Crisp breaking shoreline surf ribbon & subtle ocean whitecaps
          float surf = smoothstep(0.14, 0.0, dCoast) * (0.45 + 0.55 * sin(dCoast * 40.0 - uTime * 5.2));
          float crest = smoothstep(0.76, 0.97, swell) * 0.08;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.56, 0.66, 0.72), clamp(surf * 0.58 + crest, 0.0, 0.64));
        `)
        .replace('#include <fog_fragment>', `#include <fog_fragment>
          vec3 ray = normalize(eyeRay);
          vec3 sunDir = normalize(vec3(-0.56, 0.58, -0.36));
          vec3 viewDir = normalize(-eyeRay);
          float ripple = sin(wPos.x * 25.0 + wPos.z * 17.0 - uTime * 4.4) * 0.045
                       + cos(wPos.x * 41.0 - wPos.z * 31.0 + uTime * 3.2) * 0.035;
          vec3 nOcean = normalize(vec3(ripple, 1.0, ripple * 0.75));
          vec3 halfV = normalize(sunDir + viewDir);
          float glint = pow(max(0.0, dot(nOcean, halfV)), 72.0);
          float fresnel = pow(1.0 - max(0.0, dot(nOcean, viewDir)), 4.0);
          gl_FragColor.rgb += vec3(0.95, 0.88, 0.74) * glint * 0.24 + vec3(0.18, 0.42, 0.64) * fresnel * 0.10;
          float farField = length((cameraPosition + eyeRay).xz);
          float blend = smoothstep(3.55, 5.45, farField);
          if (blend > 0.) {
            vec3 horizonRGB = linearToOutputTexel(vec4(panorama(ray), 1.)).rgb;
            gl_FragColor.rgb = mix(gl_FragColor.rgb, horizonRGB, blend);
          }`);
  };

  const ocean = new THREE.Mesh(geo, mat);
  ocean.position.set(0, groundwaveEarthCy, 0);
  ocean.receiveShadow = true;
  scene.add(ocean);
  resources.push(geo, mat);

  return (phase: number) => {
    timeUniform.value = phase * Math.PI * 2;
  };
}

function buildCoastalPeninsula(scene: THREE.Scene, resources: Disposable[], sky: THREE.Texture) {
  const minX = -5.0, maxX = -0.7, minZ = -2.7, maxZ = 2.7;
  const spanX = maxX - minX, spanZ = maxZ - minZ;

  // Baked 1024x1024 AO for coastal pines, lighthouse, ops compound, and monopole plinths
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, 1024, 1024);

  const toU = (x: number) => ((x - minX) / spanX) * 1024;
  const toV = (z: number) => ((z - minZ) / spanZ) * 1024;

  // Operations compound & lighthouse grounding AO
  for (const [ax, az, rad] of [[-2.48, -0.42, 92], [-2.42, 0.56, 62]] as const) {
    const g = ctx.createRadialGradient(toU(ax), toV(az), 8, toU(ax), toV(az), rad);
    g.addColorStop(0, 'rgba(48,54,58,0.56)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 1024);
  }

  // Cross-card photographic coastal pine forest on the headland ridge behind the radar line
  const pineAtlas = loadTile(forestUrl);
  const pineMat = new THREE.MeshBasicMaterial({
    map: pineAtlas,
    side: THREE.DoubleSide,
    alphaTest: 0.42,
    toneMapped: false,
  });
  groundwaveAerialPerspective(pineMat, sky, 3.25, 5.4);

  let seed = 4871;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const transform = new THREE.Object3D();

  for (let column = 0; column < 4; column++) {
    const geo = new THREE.PlaneGeometry(1, 1);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, (column + 0.012 + 0.976 * uv.getX(i)) / 4);
    }
    const count = 195;
    const grove = new THREE.InstancedMesh(geo, pineMat, count * 2);
    let used = 0;
    for (let i = 0; i < count; i++) {
      const x = minX + 0.3 + rand() * (spanX - 1.15);
      const z = minZ + 0.32 + rand() * (spanZ - 0.64);
      const sea = groundwaveSurfaceY(x, z);
      const y = groundwaveHeadlandHeight(x, z);
      if (y < sea + 0.085) continue;
      // Clear the coastal monopole corridor, ops building, and lighthouse yard
      if (x > -2.18 && Math.abs(z) < 1.24) continue;
      if (Math.hypot(x + 2.48, z + 0.42) < 0.44) continue;
      if (Math.hypot(x + 2.42, z - 0.56) < 0.32) continue;

      const height = 0.11 + rand() * 0.17;
      const width = height * (0.46 + rand() * 0.34);
      const rot = rand() * Math.PI;
      const shade = 0.34 + rand() * 0.46;
      const tint = new THREE.Color(shade * 0.64, shade * 0.94, shade * 0.84);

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
      g.addColorStop(0, 'rgba(0,0,0,0.80)');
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
    const y = groundwaveHeadlandHeight(x, z);
    pos.setXYZ(i, x, y, z);
    uv.setXY(i, (x - minX) / spanX, 1 - (z - minZ) / spanZ);
  }
  landGeo.computeVertexNormals();

  const norm = landGeo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const turf = new THREE.Color('#5a7c4e');
  const cliff = new THREE.Color('#978569');
  const beach = new THREE.Color('#cbb68c');
  const gravel = new THREE.Color('#a49c8e');
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const sea = groundwaveSurfaceY(x, z);
    const alt = y - sea;
    const ny = Math.max(0, norm.getY(i));
    col.copy(turf);
    col.lerp(cliff, THREE.MathUtils.smoothstep(0.89, 0.58, ny) * 0.85);
    col.lerp(beach, (1 - THREE.MathUtils.smoothstep(alt, 0.0, 0.085)) * 0.86);
    if (x > -2.72 && x < -1.78 && Math.abs(z) < 1.15) {
      col.lerp(gravel, 0.42);
    }
    const grain = 0.88 + 0.1 * Math.sin(x * 6.0 + z * 4.5);
    col.multiplyScalar(grain);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  landGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const landMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    aoMap,
    aoMapIntensity: 0.90,
    vertexColors: true,
    roughness: 0.92,
  });
  groundwaveAerialPerspective(landMat, sky, 3.2, 5.35);
  const land = new THREE.Mesh(landGeo, landMat);
  land.receiveShadow = true;
  scene.add(land);

  resources.push(pineAtlas, pineMat, aoMap, groundTex, landGeo, landMat);
}

export function buildGroundwaveWorld(scene: THREE.Scene, resources: Disposable[]) {
  const sky = buildDaytimeMaritimeHorizon(scene, resources);
  const updateOcean = buildSunlitCurvedOcean(scene, resources, sky);
  buildCoastalPeninsula(scene, resources, sky);
  return { sky, updateOcean };
}
