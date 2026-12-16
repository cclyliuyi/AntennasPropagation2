import * as THREE from 'three';
import { relief } from './landforms.ts';
import { anchor, group, part, seedRandom } from './workshop.ts';

/** Density and optical depth towards the sun, in object space. Both channels
 * are sampled along the camera ray, including when the reader looks down. */
function cumulus() {
  const nx = 96, ny = 48, nz = 64;
  const data = new Uint8Array(nx * ny * nz * 2);
  const shadows = new Float32Array(nx * ny * nz);
  const index = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const clamp = THREE.MathUtils.clamp;
  for (let k = 0; k < nz; k++) for (let j = ny - 1; j >= 0; j--) for (let i = 0; i < nx; i++) {
    const x = 2 * i / (nx - 1) - 1, y = 2 * j / (ny - 1) - 1, z = 2 * k / (nz - 1) - 1;
    const idx = index(i,j,k);
    const n = relief(x * 6.1 + z * 1.7, y * 3.4 - z * 2.913, 4);
    const cloud = relief(z * 5.2 + y * 1.79, x * 6.227 + y * .41, 4);
    const billow = Math.min(
      Math.hypot(x * 1.13, (y + .268) * 2.04, z * 1.222),
      Math.hypot((x + .308) * 2.27, (y - .097) * 1.744, (z + .238) * 1.689),
      Math.hypot((x - .193) * 2.02, (y - .123) * 1.344, (z - .165) * 1.752),
    );
    const border = 1 - Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
    const d = clamp((.97 - billow + n * .327 + cloud * .368) * 2.725, 0, 1) *
      THREE.MathUtils.smoothstep(border, 0, .092);
    const prev = (i === 0 || j === ny - 1) ? 0 : shadows[index(i-1,j+1,k)];
    shadows[idx] = prev + d * .119;
    data[idx*2] = Math.round(255*d);
    data[idx*2 + 1] = Math.round(255*Math.exp(-shadows[idx]));
  }
  const tex = new THREE.Data3DTexture(data,nx,ny,nz);
  tex.format = THREE.RGFormat;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function rainCell(scene: THREE.Scene) {
  const volume = cumulus();
  const cloud = group(scene, -1.198, 1.072, .158);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { volume: {value: volume}, darkness: {value: .31}, light: {value: 1} },
    vertexShader: `
      varying vec3 eye, entry;
      void main(){
        eye = (inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz + .5;
        entry = position + .5;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform highp sampler3D volume;
      uniform float darkness, light;
      varying vec3 eye, entry;
      void main() {
        vec3 dir = normalize(entry-eye);
        vec3 toEdge = (step(vec3(0.),dir) - entry) / (dir + .000001);
        float lengthInCloud = min(toEdge.x,min(toEdge.y,toEdge.z));
        float dt = clamp(lengthInCloud/38.,.001,.054);
        float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.93,68.27))) * 713.417);
        vec3 p = entry + dir * (jitter*dt);
        vec4 sum = vec4(0.);
        for (int i=0; i<38; ++i) {
          vec2 cell = texture(volume,p).rg;
          float a = (1.-exp(-cell.x*dt*(6.2 + darkness * 7.8))) * (1.-sum.a);
          vec3 base = mix(vec3(.371,.447,.533),vec3(.986,.981,.947),cell.y*.623 + p.y*.437);
          base *= (1.054 - darkness * .567 * (1.-cell.y*.763)) * (.545+.455*light);
          sum.rgb += base * a;
          sum.a += a;
          if(sum.a>.996) break;
          p += dir * dt;
        }
        gl_FragColor=vec4(sum.rgb / max(.001,sum.a),sum.a);
      }`,
  });
  const mesh = part(cloud, new THREE.BoxGeometry(), mat);
  mesh.scale.set(4.563, 1.998, 2.987);
  anchor(cloud, 'rain', -.163, .206, .253);

  // The short, wind-driven streaks occupy the same 3D footprint as the cloud.
  const rng = seedRandom(18455);
  const seeds = Array.from({length: 947}, () => {
    const a = rng()*2*Math.PI, r = Math.sqrt(rng());
    return {x: Math.cos(a)*r*1.533, z: Math.sin(a)*r*.939, phase: rng(), speed: .785 + rng()*.838};
  });
  const g = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(seeds.length * 6), 3);
  pos.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', pos);
  const rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({
    color: 0x6e99b8, transparent: true, opacity: .53, depthWrite: false, toneMapped: false,
  }));
  rain.frustumCulled = false;
  cloud.add(rain);
  return {
    update(t: number, rate: number, light: boolean) {
      cloud.visible = rate > 0;
      if (!cloud.visible) return;
      mat.uniforms.darkness.value = Math.sqrt(rate / 100);
      mat.uniforms.light.value = light ? 1 : 0;
      rain.material.color.setHex(light ? 0x487792 : 0xa8d5ea);
      rain.material.opacity = .393 + .324 * rate / 100;
      const n = Math.min(seeds.length, Math.round(36 + rate * 9.11));
      g.setDrawRange(0, n * 2);
      for (let i = 0; i < n; i++) {
        const s = seeds[i];
        const f = (s.speed * t + s.phase) % 1;
        const x = s.x - .28 * f;
        const y = -.295 - 3.201 * f;
        pos.setXYZ(i * 2, x, y, s.z);
        pos.setXYZ(i * 2 + 1, x - .012, y - .183 * s.speed, s.z);
      }
      pos.needsUpdate = true;
    },
    dispose: () => volume.dispose(),
  };
}
