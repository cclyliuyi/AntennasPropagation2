import * as THREE from 'three';
import { ch08XlMimoMetrics } from '../../utils/heroStagePhysics.ts';
import { createParametricPatternSurface, type HeroSceneBuilder } from './threeRuntime.ts';
import { handset } from './terminals.ts';
import {
  TAU, UP, anchor, batch, bead, box, contact, cylinder, fieldGroup, foot, group, hose, ink,
  legend, pathPoints, port, ring, rod, screw, studioFloor, trace, turntable, workshop, type FinishKit, type XYZ,
} from './workshop.ts';

const X = -2.08, Y = .287, FLOOR = -1.919;
const PULSE_RADIUS = .051;

function panel(scene: THREE.Scene, k: FinishKit) {
  const p = group(scene, X, Y, 0);
  box(p, k.graphite, .35, 3.089, 3.089, -.211, 0, 0, .063);
  box(p, k.alloy, .091, 3.181, 3.181, -.059, 0, 0, .029);
  box(p, k.paint, .031, 3.054, 3.054, -.006, 0, 0);
  box(p, k.black, .02, 2.928, 2.928, .012, 0, 0);
  for (let i = 0; i < 19; i++) {
    box(p, k.nickel, .141, 2.886, .051, -.425, 0, (i - 9) * .154);
  }
  for (const s of [-1, 1]) {
    for (const dir of [-1, 1]) {
      screw(p, k, .014, s * 1.495, dir * 1.495, .047).rotation.z = -Math.PI / 2;
    }
    const stand = group(p, -.228, FLOOR - Y, s * 1.089);
    box(stand, k.nickel, 1.077, .095, .299, .008, .126, 0, .034);
    box(stand, k.graphite, .264, .601, .253, 0, .443, 0, .034);
    for (const xx of [-.379, .379]) {
      foot(stand, k, xx, 0, 0, .114);
      screw(stand, k, xx, .178, 0, .051);
    }
    rod(stand, k.alloy, .043, [.029, .427, 0], [.321, .154, 0]);
    rod(stand, k.alloy, .043, [-.029, .427, 0], [-.321, .154, 0]);
    const label = legend(p, 'XL - MIMO    /    28 GHz', 1.568, .12, -.247, .11, s * 1.552);
    label.rotation.z = Math.PI / 2;
    if (s < 0) label.rotation.y = Math.PI;
  }
  contact(p, -.211, FLOOR - Y + .002, 0, 2.647, 5.807, .53);
  for (let j = 0; j < 2; j++) {
    port(p, k, -.194, -1.524, -.39 + j * .78, .802, true).rotation.x = Math.PI;
    hose(p, k.rubber, .034, [
      [-.194, -1.947, -.39 + j * .78], [-.228, -2.078, -.39 + j * .78],
      [-.578, -2.118, -.321 + j * .683], [-.764, -1.743, -.167 + j * .418], [-.46, -1.308, -.154 + j * .348],
    ]);
  }
  const coords: XYZ[] = [];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const y = (i - 3.5) * .361;
    const z = (j - 3.5) * .361;
    coords.push([.129, y, z]);
    box(p, k.enamel, .054, .316, .316, .05, y, z);
    box(p, k.alloy, .025, .262, .262, .088, y, z);
    for (let n = 0; n < 2; n++) {
      box(p, k.brass, .022, .073, .264, .113, y, z).rotation.x = Math.PI * (.25 + n * .5);
    }
    cylinder(p, k.graphite, .044, .037, .126, y, z, 8).rotation.z = Math.PI / 2;
  }
  anchor(p, 'array', .116, .914, 1.245);
  batch(p);
  const field = fieldGroup(p);
  const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(.033, 10, 6), ink(0xffffff, .94), coords.length);
  field.add(lights);
  const matrix = new THREE.Matrix4();
  coords.forEach(([x, y, z], i) => lights.setMatrixAt(i, matrix.makeTranslation(x + .027, y, z)));
  const col = new THREE.Color();
  return (t: number, mode: number, edgePhase: number) => {
    coords.forEach(([, y, z], i) => {
      const phase = mode === 0 ? edgePhase * (y*y + z*z) / (1.264 ** 2) : 180 * (y + z);
      const value = .5 + .5 * Math.cos(t * 3 + phase * Math.PI / 180);
      lights.setColorAt(i, col.setHSL(.49 * value + .054, .92, .583));
    });
    if (lights.instanceColor) lights.instanceColor.needsUpdate = true;
  };
}

function receivingHead(scene: THREE.Scene, k: FinishKit) {
  const head = group(scene, 0, Y, 0);
  turntable(head, k, .491, FLOOR - Y, 0, .598);
  cylinder(head, k.graphite, .137, .919, .491, -1.542, 0);
  cylinder(head, k.steel, .074, 1.014, .491, -.637, 0);
  cylinder(head, k.alloy, .146, .111, .491, -1.127, 0);
  rod(head, k.nickel, .107, [.493, -1.145, 0], [.689, -1.145, 0]);
  box(head, k.graphite, .447, .382, .415, .469, 0, 0, .036);
  box(head, k.enamel, .345, .28, .428, .469, 0, 0, .034);
  rod(head, k.brass, .236, [0, 0, 0], [.323, 0, 0], 40, .102);
  rod(head, k.black, .206, [-.007, 0, 0], [.021, 0, 0], 40);
  ring(head, k.brass, .225, .02, 0, 0, 0).rotation.z = Math.PI / 2;
  legend(head, 'RX', .167, .123, .469, 0, .218, '#133c44');
  port(head, k, .688, 0, 0, .736, true).rotation.z = -Math.PI / 2;
  hose(head, k.rubber, .037, [
    [1.108, 0, 0], [1.35, -.054, .046], [1.484, -.426, .046],
    [1.302, -1.231, .048], [.908, -1.693, .128], [.773, -2.01, .125],
  ]);
  anchor(head, 'focus', 0, 0, 0);
  batch(head);
  return head;
}

function users(scene: THREE.Scene, k: FinishKit) {
  const receivers = group(scene);
  const beamSet = fieldGroup(receivers, X + .142, Y, 0);
  const origin = new THREE.Vector3(X + .142, Y, 0);
  const points: XYZ[] = [[3.03, 1.023, -1.74], [X + .142 + ch08XlMimoMetrics(1.5, 1).displayDistance, Y, 0], [1.432, -.157, 1.532]];
  const beams = points.map(([x, y, z], i) => {
    const terminal = group(receivers, x, y, z);
    const phone = handset(terminal, k);
    phone.scale.setScalar(.746);
    phone.rotation.y = -.182;
    const h = y - FLOOR;
    turntable(terminal, k, 0, -h, 0, .445);
    cylinder(terminal, k.alloy, .05, h - .625, 0, (-h - .288) / 2, 0);
    box(terminal, k.graphite, .521, .114, .204, 0, -.491, 0, .032);
    anchor(terminal, 'user' + i, 0, 0, .049);
    const aim = new THREE.Vector3(x, y, z).sub(origin);
    const len = aim.length();
    const beam = group(beamSet);
    beam.quaternion.setFromUnitVectors(UP, aim.normalize());
    const surface = createParametricPatternSurface(56, 44, { opacity: .41, maxTheta: Math.PI / 2, showPrincipalCuts: false });
    surface.updateSurface(theta => {
      const psi = Math.PI * Math.sin(theta);
      const af = Math.abs(psi) < 1e-5 ? 1 : Math.abs(Math.sin(4 * psi) / (8 * Math.sin(.5 * psi)));
      const norm = af * Math.cos(theta);
      return { r: .015 + norm * len * .965, norm };
    });
    beam.add(surface.mesh);
    const color = [0x118993, 0xd0711a, 0x367fad][i];
    rod(beam, ink(color, .68), .012, [0, 0, 0], [0, len, 0]);
    const pulse = bead(beam, ink(color), PULSE_RADIUS, 0, 0, 0);
    if (i === 0) anchor(beam, 'beams', 0, .667 * len, 0);
    return { terminal, beam, pulse, len };
  });
  return {receivers, beams};
}

export const buildCh08Scene: HeroSceneBuilder = scene => {
  const k = workshop();
  studioFloor(scene, FLOOR);
  scene.userData.frameAspect = 1.72;
  const updatePanel = panel(scene, k);
  const { receivers, beams } = users(scene, k);
  const head = receivingHead(scene, k);
  const overlay = fieldGroup(scene, X + .147, Y, 0);
  const near = group(overlay);
  // Scale only the axial coordinate. The paths always meet the mouth of
  // the moving receiving horn, even with playback paused.
  const bundle = group(near);
  const rays = Array.from({length: 12}, (_, i) => {
    const a = i * TAU / 12;
    return trace(bundle, [[0, Math.cos(a) * 1.244, Math.sin(a) * 1.244], [1, 0, 0]],
      i % 3 === 0 ? 0xcc6b26 : 0x22868e, i % 3 === 0 ? .81 : .48);
  });
  const ref = group(near, ch08XlMimoMetrics(1, 0).displayDistance, 0, 0);
  const plane = trace(ref, pathPoints(114, f => [0, 1.203 * Math.sin(f * TAU), 1.203 * Math.cos(f * TAU)]), 0xb16623, .78, .073);
  anchor(ref, 'rayleigh', 0, 1.203, 0);
  const caps = Array.from({length: 4}, () => {
    const cap = group(near);
    const rim = trace(cap, pathPoints(72, f => [0, Math.cos(f * TAU), Math.sin(f * TAU)]), 0x13818d, .79);
    const cross = [0, Math.PI / 2].map(a => {
      const section = trace(cap, pathPoints(38, f => {
        const s = 2 * f - 1;
        return [1 - s * s, s, 0];
      }), 0x168394, .48);
      section.rotation.x = a;
      return section;
    });
    return { cap, rim, cross };
  });
  const ellipsoid = bead(near, ink(0xeca251, .195), 1, 0, 0, 0, 40);
  const focus = bead(near, ink(0xf27b1a), .067, 0, 0, 0);
  return {
    update(t, _dt, param, mode, light) {
      const { phaseErrorDeg, displayDistance: distance } = ch08XlMimoMetrics(param, mode);
      updatePanel(t, mode, phaseErrorDeg);
      head.visible = near.visible = mode === 0;
      receivers.visible = mode === 1;
      if (mode !== 0) {
        // Keep the lateral users fixed. The central handset travels along the normal,
        // so the comparison isolates the path length without changing the beam angle.
        const center = beams[1];
        center.terminal.position.x = X + .142 + distance;
        center.beam.scale.setScalar(distance / center.len);
        center.pulse.scale.setScalar(PULSE_RADIUS * center.len / distance);
        beams.forEach(({pulse, len}, i) => { pulse.position.y = len * ((t * .629 + i * .387) % 1); });
        return;
      }
      head.position.x = X + .147 + distance;
      bundle.scale.x = distance;
      ellipsoid.position.x = focus.position.x = distance;
      ellipsoid.scale.set(.313 + .428 * param, .177 + .106 * param, .177 + .106 * param);
      plane.material.color.setHex(light ? 0xad682d : 0xffc566);
      rays.forEach((r, i) => {
        if (i % 3 !== 0) r.material.color.setHex(light ? 0x167b86 : 0x77ebed);
      });
      caps.forEach(({cap, rim, cross}, i) => {
        const f = (t * .357 + .14 + i / 4) % 1;
        const radius = 1.244 * (1 - f);
        cap.position.x = distance * f;
        cap.scale.set(radius * .544 / distance, radius, radius);
        rim.material.color.setHex(light ? 0x167b86 : 0x77ebed);
        rim.material.opacity = .98 * Math.sin(f * Math.PI);
        cross.forEach(l => {
          l.material.color.copy(rim.material.color);
          l.material.opacity = rim.material.opacity * .74;
        });
      });
    },
  };
};
