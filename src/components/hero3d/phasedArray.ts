import * as THREE from 'three';
import { ch05ArrayMetrics, computeArrayFactor } from '../../utils/heroStagePhysics.ts';
import { createParametricPatternSurface, type HeroSceneBuilder } from './threeRuntime.ts';
import {
  TAU, anchor, artwork, batch, box, contact, cylinder, fieldGroup, foot, group, ink, legend, pathPoints, port,
  print, rod, screw, studioFloor, trace, workshop, type FinishKit,
} from './workshop.ts';

const Y = -.49;
const FLOOR = -1.295;

function chassis(scene: THREE.Scene, k: FinishKit) {
  const base = group(scene, 0, Y, 0);
  contact(base, 0, FLOOR - Y + .003, 0, 7.41, 6.36, .66);
  box(base, k.graphite, 4.332, .462, 3.36, 0, -.438, 0, .066);
  box(base, k.nickel, 4.355, .063, 3.374, 0, -.58, 0, .026);
  box(base, k.alloy, 4.44, .177, 3.494, 0, -.183, 0, .043);
  box(base, k.rubber, 4.358, .046, 3.415, 0, -.083, 0, .014);
  box(base, k.pcb, 4.315, .074, 3.355, 0, -.041, 0, .023);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      foot(base, k, 1.846 * s, FLOOR - Y, 1.427 * t, .189);
      screw(base, k, 2.046 * s, 0, 1.557 * t, .069);
    }
    for (let i = 0; i < 24; i++) {
      box(base, k.nickel, .151, .341, .049, s * 2.175, -.424, -1.38 + i * .12, .012);
    }
    for (const x of [-1.768, 1.768]) screw(base, k, x, 0, s * 1.563, .042);
  }
  box(base, k.rubber, 3.826, .244, .035, 0, -.42, 1.685, .016);
  for (let i = 0; i < 4; i++) port(base, k, .637 + .337 * i, -.412, 1.694, .83).rotation.x = Math.PI / 2;
  legend(base, 'PLANAR ARRAY   /   8 x 8', 1.612, .121, -.936, -.414, 1.706);
  for (let i = 0; i < 3; i++) {
    cylinder(base, i === 0 ? k.led : k.paint, .039, .012, .097 + i * .137, -.412, 1.708).rotation.x = Math.PI / 2;
  }
  print(base, artwork(1024, 1024, g => {
    g.strokeStyle = '#d5d5b8';
    g.lineWidth = 1.5;
    g.strokeRect(64, 51, 896, 922);
    g.font = 'bold 18px Consolas,monospace';
    g.fillStyle = '#f2ebd3';
    for (let i = 0; i < 8; i++) {
      g.fillText(String.fromCharCode(65 + i), 26, 128 + i * 112);
      g.fillText(String.fromCharCode(65 + i), 987, 128 + i * 112);
      for (let j = 0; j < 4; j++) {
        const y = 86 + i * 112 + j * 24;
        g.strokeStyle = '#287968';
        g.beginPath();
        g.moveTo(76, y);
        g.lineTo(108, y);
        g.lineTo(126, y + 16);
        g.lineTo(892, y + 16);
        g.lineTo(909, y);
        g.lineTo(949, y);
        g.stroke();
      }
    }
  }), 4.31, 3.34, 0, -.001, 0, true);
  anchor(base, 'array', -1.304, .035, 1.309);
  batch(base);
}

function tileColumn(scene: THREE.Scene, k: FinishKit, index: number) {
  const column = group(scene, 0, Y, 0);
  const phase = ink(0x58dde0, .7);
  const lights = fieldGroup(column);
  const hardware = group(column);
  for (let j = 0; j < 8; j++) {
    const z = (j - 3.5) * .367;
    box(hardware, k.paint, .353, .03, .343, 0, .014, z, .012);
    box(hardware, k.brass, .251, .022, .243, 0, .037, z - .014, .006);
    box(hardware, k.copper, .033, .02, .083, 0, .036, z + .122);
    for (const s of [-1, 1]) {
      cylinder(hardware, k.brass, .014, .009, s * .141, .032, z + .143, 8);
    }
    box(lights, phase, .168, .006, .018, 0, .056, z - .106);
  }
  batch(hardware);
  const number = legend(column, String(index + 1).padStart(2, '0'), .131, .103, 0, .002, 1.559, '#f1efd2', true);
  number.renderOrder = 1;
  return { column, phase };
}

export const buildCh05Scene: HeroSceneBuilder = scene => {
  const k = workshop();
  scene.userData.frameAspect = 1.415;
  studioFloor(scene, FLOOR);
  chassis(scene, k);
  const array = Array.from({length: 8}, (_, i) => tileColumn(scene, k, i));
  const overlay = fieldGroup(scene, 0, Y + .065, 0);
  overlay.scale.setScalar(.82);
  const afSurface = createParametricPatternSurface(144, 104, {
    maxTheta: Math.PI * .5, opacity: .78, waveSpeed: 3.1,
  });
  overlay.add(afSurface.mesh);
  const beamRig = group(overlay);
  const main = anchor(beamRig, 'main');
  const wave = anchor(beamRig, 'wave', -.425, 1.676, 0);
  const normal = trace(overlay, [[0, 0, 0], [0, 3.265, 0]], 0x566f77, .75, .071);
  const beamInk = ink(0x0d7d8b, .82);
  rod(beamRig, beamInk, .013, [0, 0, 0], [0, 3.48, 0]);
  const wavefronts = Array.from({length: 4}, () => {
    const line = trace(beamRig, pathPoints(72, f =>
      [.477 * Math.cos(f * TAU), 0, .477 * Math.sin(f * TAU)]), 0x197b81);
    return line;
  });
  const arc = trace(overlay, pathPoints(42, () => [0, 0, 0]), 0xd27b23);
  arc.frustumCulled = false;
  const grating = group(overlay);
  rod(grating, ink(0xcd450d, .91), .018, [0, 0, 0], [0, 3.12, 0]);
  rod(grating, ink(0xcf440c), .081, [0, 3.07, 0], [0, 3.31, 0], 18, .001);
  anchor(grating, 'grating', 0, 3.09, 0);
  let lastKey = '';
  return {
    update(elapsed, _dt, param, mode, light) {
      const m = ch05ArrayMetrics(param, mode);
      const steerRad = param * Math.PI / 180;
      array.forEach(({column, phase}, i) => {
        const pitch = [.39, .449, .488][mode];
        column.position.x = (i - 3.5) * pitch;
        column.scale.x = [1, .844, .691][mode];
        const p = elapsed * 3.5 + m.betaDeg * i * Math.PI / 180;
        phase.opacity = .32 + .66 * (.5 + .5 * Math.sin(p));
        phase.color.setHex(Math.cos(p) > 0 ? 0x20eee4 : 0xff7022);
      });
      normal.material.color.setHex(light ? 0x48656b : 0xccdfeb);
      beamInk.color.setHex(light ? 0x077c8a : 0x53fff0);
      wavefronts.forEach((w, i) => {
        const progress = (elapsed * .284 + i * .25) % 1;
        w.position.y = .583 + 2.874 * progress;
        w.material.opacity = .86 * Math.sin(Math.PI * progress);
        w.material.color.copy(beamInk.color);
      });
      const key = param.toFixed(3) + ':' + mode;
      if (key === lastKey) return;
      lastKey = key;
      beamRig.rotation.z = -steerRad;
      main.position.set(0, 3.39, 0);
      wave.position.x = steerRad < 0 ? .453 : -.453;
      grating.visible = m.hasGrating;
      if (m.hasGrating) {
        const alias = Math.sin(steerRad) - (steerRad >= 0 ? 1 : -1) / m.dLambda;
        grating.rotation.z = -Math.asin(THREE.MathUtils.clamp(alias, -1, 1));
      }
      const vs = arc.geometry.getAttribute('position');
      for (let i = 0; i <= 42; i++) {
        const a = steerRad * i / 42;
        vs.setXYZ(i, 1.07 * Math.sin(a), 1.07 * Math.cos(a), 0);
      }
      vs.needsUpdate = true;
      afSurface.updateSurface((theta, phi) => {
        const ux = Math.sin(theta) * Math.cos(phi);
        const uz = Math.sin(theta) * Math.sin(phi);
        const tx = Math.asin(Math.max(-1, Math.min(1, ux)));
        const tz = Math.asin(Math.max(-1, Math.min(1, uz)));
        const afX = computeArrayFactor(8, m.dLambda, tx, steerRad);
        const afZ = computeArrayFactor(8, 0.5, tz, 0);
        const val = afX * afZ * Math.pow(Math.max(0, Math.cos(theta)), 0.3);
        const isGrating =
          m.hasGrating &&
          val > 0.28 &&
          Math.abs(ux - Math.sin(steerRad)) > 0.36;
        return { r: 0.09 + val * 3.42, norm: val, isGrating };
      });
      },
  };
};
