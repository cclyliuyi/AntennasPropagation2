import * as THREE from 'three';
import { withBaseUrl } from '../../utils/assetUrl.ts';
import { weatherNoise } from './atmosphere.ts';
import { part, seedRandom } from './workshop.ts';

export const EARTH_RADIUS = 12.22;
export const CENTRE = .135 - EARTH_RADIUS;

/** Map credit: NASA Earth Observatory, Reto Stöckli, Blue Marble:
 * Next Generation, July 2004, topography and bathymetry, 8 km/pixel.
 * https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/ */
export function planet(scene: THREE.Scene, invalidate: () => void) {
  scene.background = new THREE.Color(0x061326);
  const rng = seedRandom(997);
  const stars = new Float32Array(6200 * 3);
  const tones = new Float32Array(stars.length);
  for (let i = 0; i < stars.length; i += 3) {
    const theta = rng() * Math.PI * 2;
    const z = rng() * 2 - 1;
    const r = Math.sqrt(1 - z * z);
    stars.set([46 * r * Math.cos(theta), 46 * z, 46 * r * Math.sin(theta)], i);
    const brightness = .11 + Math.pow(rng(), 5) * .78;
    tones.set([brightness * .76, brightness * .893, brightness], i);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(stars, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(tones, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
    size: 1.39, vertexColors: true, sizeAttenuation: false, transparent: true,
    opacity: .655, depthWrite: false, toneMapped: false,
  })));

  const noise = weatherNoise();
  let disposed = false;
  const earthMap = new THREE.TextureLoader().load(withBaseUrl('/hero3d/world.topo.bathy.200407.jpg'), () => {
    if (disposed) return;
    mat.uniforms.loaded.value = 1;
    invalidate();
  });
  earthMap.anisotropy = 4;
  const vertex = `
    varying vec2 mapUV;
    varying vec3 n, view;
    void main(){
      mapUV=uv;
      vec4 world = modelMatrix*vec4(position,1.);
      n = normalize(mat3(modelMatrix)*normal);
      view = cameraPosition-world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }`;
  const mat = new THREE.ShaderMaterial({
    uniforms: { globe: {value: earthMap}, noiseTex: {value:noise}, day: {value:1}, loaded: {value:0} },
    vertexShader: vertex,
    fragmentShader: `
      uniform sampler2D globe, noiseTex;
      uniform float day, loaded;
      varying vec2 mapUV;
      varying vec3 n, view;
      void main() {
        vec3 N=normalize(n), V=normalize(view);
        vec3 sun=normalize(vec3(-.72,.89,.38));
        float diffuse=clamp(dot(sun,N)*1.13,.0,1.);
        float rim=pow(1.-clamp(dot(N,V),0.,1.),4.);
        vec3 surface=mix(vec3(.035,.174,.293),texture2D(globe,mapUV).rgb,loaded);
        float ocean=smoothstep(.061,.247,surface.b-surface.r);
        surface=mix(surface,vec3(.034,.167,.29)+surface*vec3(.45,.526,.71),ocean);
        vec2 st=mapUV*vec2(3.6,1.8);
        float n1=texture2D(noiseTex,st*.48).r;
        st+=vec2(.008,.003)*n1;
        float clouds=.37*texture2D(noiseTex,st).r+.227*texture2D(noiseTex,st*2.26).r
          +.167*texture2D(noiseTex,st*5.78).r+.131*texture2D(noiseTex,st*13.354).r+.105*n1;
        float coverage=smoothstep(.498,.786,clouds);
        vec3 c=mix(surface,vec3(.914,.956,.995),coverage*.853);
        c*=.226 + diffuse*.892;
        c+=ocean*pow(max(dot(reflect(-sun,N),V),0.),28.)*.54;
        vec3 night=c*vec3(.246,.379,.562)+vec3(.015,.052,.093);
        c=mix(night,c,day);
        vec3 haze=mix(vec3(.128,.363,.662),vec3(.549,.786,.955),day);
        c=mix(c,haze,.894*rim);
        c+=vec3(.42,.773,.998)*pow(rim,6.)*.682;
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const planet = part(scene, new THREE.SphereGeometry(EARTH_RADIUS, 180, 104), mat, 0, CENTRE, 0);
  planet.rotation.set(-.693, 2.778, -.082);
  planet.castShadow = planet.receiveShadow = false;
  const haze = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    vertexShader: vertex,
    fragmentShader: `
      varying vec3 n, view;
      void main(){
        float d=clamp(abs(dot(normalize(n),normalize(view))),0.,1.);
        gl_FragColor=vec4(.128,.482,.932, .84*pow(smoothstep(0.,.219,d),1.84));
      }`,
  });
  part(scene, new THREE.SphereGeometry(EARTH_RADIUS + .296, 176, 96), haze, 0, CENTRE, 0);
  return {
    update(day: boolean) {
      mat.uniforms.day.value = day ? 1 : 0;
      (scene.background as THREE.Color).setHex(day ? 0x07172a : 0x020814);
    },
    dispose() { disposed = true; noise.dispose(); earthMap.dispose(); },
  };
}
