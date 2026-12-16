import * as THREE from 'three';
import { relief } from './landforms.ts';
import { finish, part, seedRandom } from './workshop.ts';

/** Small tile of reproducible, filtered scalar noise for the sky and water. */
export function weatherNoise() {
  const rng = seedRandom(15471);
  const pixels = new Uint8Array(256 * 256);
  for (let i = 0; i < pixels.length; i++) pixels[i] = Math.floor(rng() * 256);
  const t = new THREE.DataTexture(pixels, 256, 256, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function openAir(scene: THREE.Scene, fogStart = 8.7) {
  const noise = weatherNoise();
  const fog = new THREE.Fog(0xd3e1e6, fogStart, 32);
  scene.fog = fog;
  const sky = new THREE.ShaderMaterial({
    uniforms: { noiseTex: {value: noise}, day: {value: 1}, storm: {value: 0} },
    side: THREE.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 viewRay;
      void main(){
        vec4 point = modelMatrix * vec4(position, 1.);
        viewRay = point.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * point;
      }`,
    fragmentShader: `
      uniform sampler2D noiseTex;
      uniform float day, storm;
      varying vec3 viewRay;
      void main() {
        vec3 ray = normalize(viewRay);
        float h = max(0., ray.y);
        vec3 sun = normalize(vec3(-.65,.305,-1.));
        float cost = max(dot(ray, sun), 0.);
        float zenith = pow(clamp(h * 2.3, 0., 1.), .66);
        vec3 c = mix(mix(vec3(.185,.267,.357), vec3(.03,.083,.175), zenith),
          mix(vec3(.925,.942,.94), vec3(.198,.476,.715), zenith), day);
        vec2 st = ray.xz / max(.024, h + .082) * .009;
        float density = texture2D(noiseTex, st).r * .47
          + texture2D(noiseTex, st*2.61).r * .245
          + texture2D(noiseTex, st*6.81).r * .157
          + texture2D(noiseTex, st*14.77).r * .086
          + texture2D(noiseTex, st*45.4).r * .042;
        float cloud = smoothstep(.456, .743, density) * smoothstep(.0,.122,h);
        c = mix(c, mix(vec3(.27,.363,.46),vec3(.994,.986,.953),day), cloud * .846);
        c = mix(c, mix(vec3(.107,.17,.227), vec3(.513,.623,.679), day), storm * .72);
        c += vec3(1.,.767,.506) * (pow(cost,22.) * .234 + pow(cost,192.) * .36) * day;
        c += vec3(1.,.885,.76) * smoothstep(.99945,.99976,cost) * (.42 + day);
        gl_FragColor = vec4(c,1.);
      }`,
  });
  const dome = part(scene, new THREE.SphereGeometry(61, 42, 20), sky);
  dome.castShadow = dome.receiveShadow = false;
  dome.renderOrder = -10;
  const sun = scene.children.find(o => o instanceof THREE.DirectionalLight) as THREE.DirectionalLight | undefined;
  const dayHaze = new THREE.Color(0xd7e3e6);
  const duskHaze = new THREE.Color(0x2b475e);
  const stormHaze = new THREE.Color(0x889dac);
  return {
    noise,
    update(light: boolean, storm = 0) {
      sky.uniforms.day.value = light ? 1 : 0;
      sky.uniforms.storm.value = storm;
      fog.color.copy(light ? dayHaze : duskHaze).lerp(stormHaze, light ? storm * .7 : storm * .16);
      if (sun) sun.intensity = (light ? 2.703 : .747) * (1 - .626 * storm);
      scene.environmentIntensity = (light ? .56 : .241) * (1 - .362 * storm);
    },
    dispose() { noise.dispose(); },
  };
}

/** Distant ridgelines wrap around the scene for 360-degree inspection. */
export function horizon(scene: THREE.Scene, height: number, ground: number, radius = 12) {
  const layers: THREE.MeshStandardMaterial[] = [];
  for (let j = 0; j < 3; j++) {
    const material = finish(0xffffff, 0, .95);
    layers.push(material);
    material.side = THREE.DoubleSide;
    material.vertexColors = true;
    const g = new THREE.PlaneGeometry(1, 1, 392, 16);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const tint = new THREE.Color(), snow = new THREE.Color(0xdbe0e3);
    const stone = new THREE.Color([0x4f6964, 0x617886, 0x748393][j]);
    for (let i = 0; i < pos.count; i++) {
      const a = pos.getX(i) * Math.PI * 2;
      const u = Math.sin(a), v = Math.cos(a);
      const f = .5 + pos.getY(i);
      const rugged = relief(u * 6.17 + 24 * j, v * 6.17 - 5 * j, 6);
      const r = radius + j * 3.88 + f * 3.3 + .654 * rugged;
      const n = relief(u * 21.8 + f * 1.12, v * 21.3 + j * 2.594);
      const peak = height * (.582 + j * .279 + .556 * rugged + .167 * n);
      const y = ground - 1.104 + f * (1.104 + peak) + .433 * n * Math.sin(f * Math.PI);
      pos.setXYZ(i, u * r, y, v * r);
      tint.copy(stone).lerp(snow, THREE.MathUtils.smoothstep(y - ground + .45 * n, height * 1.094, height * 1.346));
      tint.multiplyScalar(.82 + n * .3).toArray(colors, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    const mesh = part(scene, g, material);
    mesh.castShadow = mesh.receiveShadow = false;
  }
  return (day: boolean) => {
    layers.forEach(m => m.color.setHex(day ? 0xe9f5ff : 0x476880));
  };
}

/** Wind-rippled surface below the valley. The horizon fades into the same
 * daylight haze as the mountains. No network skybox or bitmap dependency. */
export function water(scene: THREE.Scene, noise: THREE.Texture, level: number) {
  const material = new THREE.ShaderMaterial({
    transparent: false, side: THREE.DoubleSide,
    uniforms: { noiseTex: { value: noise }, time: {value: 0}, day: {value: 1} },
    vertexShader: `
      varying vec3 at;
      void main(){
        vec4 world = modelMatrix * vec4(position,1.);
        at = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      varying vec3 at;
      uniform sampler2D noiseTex;
      uniform float time, day;
      void main(){
        vec3 look = normalize(cameraPosition - at);
        vec2 uv = at.xz * vec2(.031,.194) + vec2(.0017,-.008)*time;
        float n = texture2D(noiseTex,uv).r * .64 + texture2D(noiseTex,uv * 2.102 + time * .007).r * .36;
        float f = 1. - abs(look.y);
        vec3 c = mix(vec3(.095,.341,.36),vec3(.498,.737,.807),f);
        float glint = max(dot(normalize(vec3(.54,.24,.99)),look),.0);
        c += vec3(n * .134 - .052 + smoothstep(.69,.88,n) * (.19 + .612 * pow(glint, 11.)));
        c = mix(c * vec3(.19,.307,.419), c, day);
        c = mix(c, mix(vec3(.164,.252,.347),vec3(.836,.897,.913),day),
          smoothstep(9.,29.,length(cameraPosition-at)));
        gl_FragColor = vec4(c,1.);
      }`,
  });
  const surface = part(scene, new THREE.PlaneGeometry(69, 69), material, 0, level, 0);
  surface.rotation.x = -Math.PI / 2;
  surface.castShadow = surface.receiveShadow = false;
  return (time: number, day: boolean) => {
    material.uniforms.day.value = day ? 1 : 0;
    material.uniforms.time.value = time;
  };
}
