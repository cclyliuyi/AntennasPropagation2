import * as THREE from 'three';
import { ch03PolarizationMetrics } from '../../utils/heroStagePhysics.ts';
import { createParametricPatternSurface, type HeroSceneBuilder } from './threeRuntime.ts';
import {
  TAU, anchor, batch, bead, box, cylinder, fieldGroup, group, hose, ink, legend, part,
  pathPoints, port, ring, rod, screw, studioFloor, trace, turntable, workshop,
  type FinishKit,
} from './workshop.ts';

const RX = 2.34;
const TX = -1.62;
const H = .41;
const FLOOR = -1.67;

/** Four flared walls with a recessed throat and a rolled, bolted flange. */
function horn(scene: THREE.Scene, k: FinishKit) {
  const horn = group(scene, TX, H);
  const stand = turntable(horn, k, -.79, FLOOR - H, 0, .87);
  cylinder(stand, k.nickel, .233, .325, 0, .527, 0);
  cylinder(stand, k.alloy, .122, 1.14, 0, 1.206, 0);
  cylinder(stand, k.graphite, .182, .242, 0, 1.536, 0);
  rod(stand, k.nickel, .104, [0, 1.54, .135], [0, 1.54, .297], 12);
  box(horn, k.graphite, .54, .132, .615, -.79, -.545, 0, .032);
  box(horn, k.paint, .664, .527, .523, -1.26, 0, 0, .034);
  box(horn, k.nickel, .092, .699, .699, -1.014, 0, 0, .026);
  box(horn, k.black, .02, .475, .475, -.913, 0, 0);
  const lining = k.brass.clone();
  lining.vertexColors = true;
  const liningColors = new THREE.Float32BufferAttribute([
    .085, .075, .051, .085, .075, .051, 1, 1, .98, 1, 1, .98,
  ], 3);
  legend(horn, 'DUAL POL', .386, .092, -1.318, .04, .265);
  for (const [i, z] of [-.113, .113].entries()) {
    port(horn, k, -1.41, -.246, z, .76, true).rotation.z = Math.PI;
    hose(horn, i === 0 ? k.rubber : k.oxide, .034, [
      [-1.41, -.671, z], [-1.406, -1.222, z], [-1.296, -1.476, z * 1.6],
      [-1.055, -1.565, z * 2], [-.998, -1.794, z * 2.3],
    ]);
  }
  // Two sides of each wall have distinct finishes. Side seams are structural ribs.
  for (let i = 0; i < 4; i++) {
    const wall = group(horn);
    wall.rotation.x = i * TAU / 4;
    const lip = .781;
    const shape = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-1, .209, -.209), new THREE.Vector3(-1, .209, .209),
      new THREE.Vector3(0, lip, lip), new THREE.Vector3(0, lip, -lip),
    ]);
    shape.setIndex([0, 1, 2, 0, 2, 3]);
    shape.computeVertexNormals();
    part(wall, shape, k.enamel);
    const inside = part(wall, shape.clone(), lining, 0, -.013, 0);
    // Explicit reversed winding keeps the reflector single-sided in the shadow pass.
    inside.geometry.setAttribute('color', liningColors);
    inside.geometry.setIndex([2, 1, 0, 3, 2, 0]);
    inside.geometry.computeVertexNormals();
    rod(wall, k.alloy, .039, [-1, .23, .23], [.026, lip + .018, lip + .018]);
    box(wall, k.nickel, .079, .105, 1.69, .012, .81, 0, .017);
    box(wall, k.brass, .023, .027, 1.532, .061, .766, 0, .008);
    for (const z of [-.688, -.329, 0, .329, .688]) {
      screw(wall, k, .054, .818, z, .027).rotation.z = -Math.PI / 2;
    }
  }
  const marker = anchor(horn, 'horn', -.292, .639, .595);
  batch(horn);
  return marker;
}

function polarFrame(scene: THREE.Scene, k: FinishKit) {
  const frame = group(scene, RX, H);
  turntable(frame, k, 0, FLOOR - H, 0, .83);
  cylinder(frame, k.nickel, .174, .486, 0, -1.532, 0);
  cylinder(frame, k.steel, .109, .449, 0, -1.301, 0);
  box(frame, k.graphite, .29, .191, .47, 0, -1.196, 0, .033);
  for (const z of [-.168, .168]) screw(frame, k, .149, -1.195, z, .035).rotation.z = -Math.PI / 2;
  const dial = group(frame);
  dial.rotation.z = -Math.PI / 2;
  ring(dial, k.graphite, 1.183, .067, 0, 0, 0, 112);
  ring(dial, k.alloy, 1.242, .019, 0, .026, 0, 112);
  ring(dial, k.brass, 1.113, .019, 0, .043, 0, 112);
  for (let i = 0; i < 72; i++) {
    const a = i * TAU / 72;
    box(dial, i % 18 ? k.enamel : k.signal, i % 18 ? .011 : .035, .009, i % 3 ? .054 : .099,
      1.176 * Math.sin(a), .068, 1.176 * Math.cos(a)).rotation.y = a;
  }
  anchor(frame, 'dial', .063, -.654, .98);
  batch(frame);
}

export const buildCh03Scene: HeroSceneBuilder = scene => {
  const k = workshop();
  studioFloor(scene, FLOOR);
  scene.userData.frameAspect = 1.61;
  const hornLabel = horn(scene, k);
  polarFrame(scene, k);
  const field = fieldGroup(scene, TX, H, 0);
  const pattern = createParametricPatternSurface(100, 80, {
    opacity: .43, waveSpeed: 2.6, maxTheta: Math.PI / 2, showPrincipalCuts: false,
  });
  pattern.mesh.rotation.z = -Math.PI / 2;
  field.add(pattern.mesh);
  const beam = anchor(field, 'pattern');
  const length = RX - TX;
  const readout = group(field, length + .032, 0, 0);
  const radius = .714;
  // An axial view isolates the time trace from the field at other z-planes.
  // Fade in a ruled backing as the line of sight aligns with the dial normal.
  const centre = new THREE.Vector3(RX, H, 0);
  const look = new THREE.Vector3();
  const backing = part(field, new THREE.CircleGeometry(1.094, 128), ink(0xfbf9ef, 0), length + .007);
  backing.rotation.y = Math.PI / 2;
  backing.renderOrder = 2;
  const rings = [.5, 1, Math.SQRT2].map(mul => trace(readout,
    pathPoints(120, f => [0, radius * mul * Math.cos(TAU*f), radius * mul * Math.sin(TAU*f)]), 0x587577, 0));
  for (const dir of [-1, 1]) {
    trace(readout, [[0, -1.12, 0], [0, 1.12, 0]].map(([x,y,z]) =>
      dir < 0 ? [x, y, z] : [x, z, y]), 0x516975, .63);
  }
  trace(field, [[0, 0, 0], [length, 0, 0]], 0x4a6d74, .45, .075);
  const empty = (n: number) => pathPoints(n, () => [0, 0, 0]);
  const spiral = trace(field, empty(164), 0x147982, 1);
  const ellipse = trace(readout, empty(120), 0xda6126, 1);
  const spoke = rod(readout, ink(0xd66417), .021, [0, 0, 0], [0, 1, 0]);
  const tip = bead(readout, ink(0xf67c19), .065, 0, 0, 0);
  const marker = anchor(readout, 'locus');
  const stems = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(
    Array.from({ length: 58 }, () => new THREE.Vector3())),
    new THREE.LineBasicMaterial({color: 0x167c80, transparent: true, opacity: .57, depthWrite: false, toneMapped: false}));
  field.add(stems);
  for (const line of [spiral, ellipse, stems]) line.frustumCulled = false;
  readout.traverse(o => { o.renderOrder = 3; });
  spoke.renderOrder = tip.renderOrder = 4;
  let lastMode = -1, lastDelta = -1;
  return {
    update(t, _dt, param, mode, light, camera) {
      const axis = camera ? look.subVectors(camera.position, centre).normalize().x : 0;
      const face = THREE.MathUtils.smoothstep(axis, .91, .988);
      backing.visible = face > 0;
      backing.material.opacity = face * .99;
      backing.material.color.setHex(light ? 0xfbf9ef : 0x122829);
      for (const ring of rings) {
        ring.visible = face > 0;
        ring.material.opacity = face * .32;
        ring.material.color.setHex(light ? 0x6d8c8e : 0x90afa6);
      }
      beam.visible = hornLabel.visible = face < .62;
      const delta = param * Math.PI / 180;
      if (mode !== lastMode) {
        lastMode = mode;
        const { order } = ch03PolarizationMetrics(param, mode);
        const extent = 1.5 + .129 * order;
        pattern.updateSurface(theta => {
          const norm = Math.max(0, Math.cos(theta)) ** order;
          return { r: norm * extent, norm };
        });
        const a = .74 / Math.sqrt(order);
        const r = Math.pow(Math.cos(a), order) * extent;
        beam.position.set(r * Math.cos(a), r * Math.sin(a), 0);
      }
      if (lastDelta !== param) {
        lastDelta = param;
        const attr = ellipse.geometry.getAttribute('position');
        for (let i = 0; i <= 120; i++) {
          const ph = TAU * i / 120;
          attr.setXYZ(i, 0, radius * Math.cos(ph), radius * Math.cos(ph - delta));
        }
        attr.needsUpdate = true;
        marker.position.set(0, radius, radius * Math.cos(delta));
      }
      const phase = (f: number) => t * 2.54 - f * TAU * 1.82;
      const wave = spiral.geometry.getAttribute('position');
      const vectors = stems.geometry.getAttribute('position');
      for (let i = 0; i <= 164; i++) {
        const f = i / 164;
        wave.setXYZ(i, f * length, radius * Math.cos(phase(f)), radius * Math.cos(phase(f) - delta));
      }
      for (let i = 0; i <= 28; i++) {
        const f = i / 28;
        vectors.setXYZ(2 * i, f * length, 0, 0);
        vectors.setXYZ(2 * i + 1, f * length, radius * Math.cos(phase(f)), radius * Math.cos(phase(f) - delta));
      }
      wave.needsUpdate = vectors.needsUpdate = true;
      const y = radius * Math.cos(phase(1)), z = radius * Math.cos(phase(1) - delta);
      tip.position.set(0, y, z);
      spoke.rotation.x = Math.atan2(z, y);
      spoke.position.copy(tip.position).multiplyScalar(.5);
      spoke.scale.y = Math.max(.001, Math.hypot(y, z));
      spiral.material.color.setHex(light ? 0x147982 : 0x7bead5);
      stems.material.color.copy(spiral.material.color);
      ellipse.material.color.setHex(light ? 0xd6601c : 0xffb254);
    },
  };
};
