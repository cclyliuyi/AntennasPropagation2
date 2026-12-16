import * as THREE from 'three';
import { part, seedRandom } from './workshop.ts';

/** Small tile of reproducible, filtered scalar noise for the sky. */
function weatherNoise() {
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
