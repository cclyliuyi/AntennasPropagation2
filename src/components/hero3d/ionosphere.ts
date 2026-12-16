import * as THREE from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import type { HeroSceneBuilder } from './threeRuntime.ts';
import { ch11IonoMetrics } from '../../utils/heroStagePhysics.ts';
import { CENTRE, EARTH_RADIUS, planet } from './planet.ts';
import { radioTower } from './tower.ts';
import {
  anchor, bead, fieldGroup, group, ink, part, pathPoints, seedRandom,
  trace, workshop, type XYZ,
} from './workshop.ts';

const PLANE_Z = 2.294;
const R = Math.sqrt(EARTH_RADIUS ** 2 - PLANE_Z ** 2);
const ORIGIN = -.261;
const surface = (angle: number, h = 0): XYZ =>
  [(R + h) * Math.sin(angle), CENTRE + (R + h) * Math.cos(angle), PLANE_Z];

/** Vertical scale is deliberately expanded. The first returning ray and
 * shaded skip arc use the same distance as the readout rather than a preset. */
function ionosphere(scene: THREE.Object3D, h: number, night: boolean) {
  const layer = group(scene);
  const band = new THREE.PlaneGeometry(1, 1, 192, 8);
  const points = band.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const a = points.getX(i) * 1.743;
    const z = points.getY(i) * .829;
    points.setXYZ(i, ...surface(a, h + z));
  }
  const mat = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false,
    uniforms: { tint: {value: new THREE.Color(night ? 0x6cead4 : 0x87b9ff)} },
    vertexShader: `varying vec2 at; void main(){ at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      varying vec2 at;
      uniform vec3 tint;
      void main(){
        float q=abs(at.y-.5);
        float glow=exp(-q*q*18.);
        float k=glow*(.39+.61*pow(.5+.5*sin(137.*at.x),2.));
        gl_FragColor=vec4(tint,glow*.331 + k*.089);
      }`,
  });
  part(layer, band, mat);
  for (const offset of [-.249, .258]) {
    trace(layer, pathPoints(178, t => surface((t - .5) * 1.735, h+offset)), night ? 0x54e6cf : 0x81c7ff, .56);
  }
  const rng = seedRandom(621);
  const dust = new THREE.BufferGeometry();
  const samples = Array.from({length: night ? 518 : 973}, () => {
    const a = (rng() - .5) * 1.62;
    const [x,y,z] = surface(a, h + (rng()+rng()-1)*.279);
    return new THREE.Vector3(x, y, z + (rng() - .5) * .76);
  });
  dust.setFromPoints(samples);
  layer.add(new THREE.Points(dust, new THREE.PointsMaterial({
    color: night ? 0x70f3d9 : 0xb3dfff, size: 1.625, sizeAttenuation:false, transparent:true, opacity:.519, depthWrite:false,
  })));
  anchor(layer, 'f2', ...surface(.244, h));
  return layer;
}

function rayPath(g: THREE.Object3D, color: number, radius: number) {
  const segments = 108;
  // Two screen-space strokes share one path. Keep the ray legible over both
  // sunlit clouds and space, including on high-density small screens.
  const path = new LineGeometry().setPositions(new Float32Array((segments + 1) * 3));
  const start = path.getAttribute('instanceStart');
  const end = path.getAttribute('instanceEnd');
  for (const outline of [true, false]) {
    const line = new Line2(path, new LineMaterial({
      color: outline ? 0x051a2b : color,
      linewidth: outline ? 3.4 : 1.68,
      transparent: true, opacity: outline ? .53 : .985,
      depthWrite: false, toneMapped: false, alphaToCoverage: true,
    }));
    line.renderOrder = outline ? 1 : 2;
    line.frustumCulled = false;
    g.add(line);
  }
  const marker = bead(g, ink(color), radius, 0, 0, 0, 16);
  marker.renderOrder = 3;
  const p = new THREE.Vector3();
  return {
    shape(getPoint: (f: number) => XYZ) {
      for (let i = 0; i <= segments; i++) {
        const pt = getPoint(i / segments);
        if (i < segments) start.setXYZ(i, ...pt);
        if (i > 0) end.setXYZ(i - 1, ...pt);
      }
      start.needsUpdate = end.needsUpdate = true;
    },
    pulse(t: number) {
      const u = (t % 1) * segments;
      const i = Math.min(segments - 1, Math.floor(u));
      marker.position.fromBufferAttribute(start, i);
      marker.position.lerp(p.fromBufferAttribute(end, i), u - i);
    },
  };
}

export const buildCh11Scene: HeroSceneBuilder = (scene, _palette, invalidate) => {
  const earth = planet(scene, invalidate);
  const k = workshop();
  const tower = radioTower(scene, k, true);
  tower.position.set(...surface(ORIGIN, .008));
  tower.rotation.z = -ORIGIN;
  tower.scale.setScalar(.173);
  anchor(tower, 'tx', 0, 2.966, 0);
  const overlay = fieldGroup(scene);
  const layers = [ionosphere(overlay, 1.845, false), ionosphere(overlay, 2.159, true)];
  const first = rayPath(overlay, 0xffbf5b, .052);
  const farther = rayPath(overlay, 0x81f5eb, .039);
  const escaping = group(overlay);
  const upper = rayPath(escaping, 0xf88848, .043);
  const shoot = anchor(escaping, 'escape');
  const lower = group(overlay);
  const interval = trace(lower, pathPoints(62, () => [0,0,0]), 0xffad46, .989);
  interval.frustumCulled = false;
  const vertex = interval.geometry.getAttribute('position');
  const target = group(overlay);
  bead(target, ink(0xffbf5b), .067, 0, .015, 0);
  const spot = bead(target, ink(0xffbd46, .329), .174, 0, .016, 0, 28);
  spot.scale.y = .041;
  anchor(target, 'skip');
  const returnPoint = bead(overlay, ink(0x93fff9), .054, 0, 0, 0, 16);

  let previous = -1, previousLayer = -1;
  return {
    update(t, _dt, param, mode) {
      const m = ch11IonoMetrics(param, mode);
      if (param !== previous || previousLayer !== mode) {
        previous = param;
        previousLayer = mode;
        earth.update(mode === 0);
        layers.forEach((l,i) => {l.visible = mode === i;});
        const height = 1.845 * m.hmKm / 300;
        const skip = Math.min(.517, m.skipKm * .000276);
        const end = ORIGIN + skip;
        const second = ORIGIN + Math.min(.631, Math.max(.378, skip + .162));
        // Keep the outgoing and returning halves separate even for a
        // near-vertical echo with zero skip distance.
        const flight = (a: number, f: number) => {
          const bearing = ORIGIN + (a - ORIGIN) * f;
          const lift = .51 * (1 - f) + .047 * f + (height - .28) * (4 * f * (1 - f));
          return surface(bearing, lift);
        };
        first.shape(f => flight(end, f));
        farther.shape(f => flight(second, f));
        returnPoint.position.set(...surface(second,.05));
        target.position.set(...surface(end,.05));
        target.rotation.z = -end;
        lower.visible = m.skipKm > 0;
        for (let i = 0; i <= 62; i++) vertex.setXYZ(i, ...surface(ORIGIN + skip * i / 62, .046));
        vertex.needsUpdate = true;
        escaping.visible = param > 1;
        const departure = Math.min(1.39, (90 - m.maxRefractElevDeg) * Math.PI / 180);
        const escape = (f: number) => surface(ORIGIN + .123 * f * Math.sin(departure), .514 + 2.297 * f);
        upper.shape(escape);
        shoot.position.set(...escape(.913));
      }
      first.pulse(.38 * t + .414);
      farther.pulse(.336 * t + .712);
      upper.pulse(.45 * t + .803);
      spot.scale.x = spot.scale.z = .164 + .063 * Math.sin(3.81 * t);
    },
    dispose: earth.dispose,
  };
};
