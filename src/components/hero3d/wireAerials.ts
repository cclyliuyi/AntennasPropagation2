import * as THREE from 'three';
import { vehicle } from './vehicle.ts';
import { ch04WireMetrics, wireGeometry, roofAerial } from '../../utils/heroStagePhysics.ts';
import { createParametricPatternSurface, type HeroSceneBuilder } from './threeRuntime.ts';
import {
  TAU, anchor, batch, bead, box, cylinder, fieldGroup, group, hose, ink, legend, pathPoints,
  port, ring, rod, screw, studioFloor, trace, turntable, workshop, type FinishKit,
} from './workshop.ts';

const H = .38;
const FLOOR = -1.83;
const ROAD = -1.02;

function mountingPost(root: THREE.Group, k: FinishKit, x: number, z: number) {
  const base = group(root, x, FLOOR - H, z);
  turntable(base, k, 0, 0, 0, 1.02);
  cylinder(base, k.nickel, .312, .15, 0, .434, 0, 48, .247);
  cylinder(base, k.graphite, .194, 1.012, 0, .951, 0, 48, .165);
  cylinder(base, k.alloy, .126, .706, 0, 1.761, 0);
  for (const y of [.58, 1.356, 1.45]) cylinder(base, k.nickel, .203, .065, 0, y, 0);
  cylinder(base, k.signal, .204, .027, 0, 1.299, 0);
  rod(base, k.nickel, .055, [.114, 1.394, 0], [.251, 1.394, 0]);
  rod(base, k.rubber, .114, [.23, 1.394, 0], [.381, 1.394, 0], 14);
  rod(base, k.alloy, .07, [.381, 1.394, 0], [.396, 1.394, 0]);
  port(base, k, -.383, .377, .171, .72, true);
  batch(base);
}

function dipole(root: THREE.Group, k: FinishKit) {
  mountingPost(root, k, -1.13, -.54);
  const parts = group(root);
  box(parts, k.graphite, .445, .369, .4, -1.13, -.046, -.54, .048);
  rod(parts, k.alloy, .079, [-1.21, 0, -.572], [-.034, 0, -.013]);
  box(parts, k.paint, .473, .39, .359, 0, 0, 0, .045);
  box(parts, k.graphite, .447, .354, .035, 0, 0, .181, .014);
  for (const x of [-.163, .163]) for (const y of [-.11, .11])
    screw(parts, k, x, y, .201, .026).rotation.x = Math.PI / 2;
  legend(parts, 'DIPOLE', .278, .082, 0, 0, .203);
  port(parts, k, -.236, 0, .071, .68, true).rotation.z = Math.PI / 2;
  hose(parts, k.rubber, .039, [
    [-.598, 0, .071], [-.792, -.091, .121], [-.971, -.556, .057],
    [-1.419, -.73, .024], [-1.595, -.95, -.243], [-1.513, -1.436, -.369],
  ]);
  anchor(parts, 'balun', -.275, .012, .092);
  const arms = [-1, 1].map(s => {
    const arm = group(root);
    if (s < 0) arm.rotation.z = Math.PI;
    cylinder(arm, k.insulator, .115, .192, 0, .232, 0);
    cylinder(arm, k.brass, .123, .103, 0, .348, 0, 6);
    cylinder(arm, k.copper, .085, .151, 0, .461, 0);
    const extension = group(arm, 0, .513);
    cylinder(extension, k.copper, .063, .58, 0, .29, 0, 40);
    cylinder(extension, k.steel, .048, .42, 0, .79, 0, 40);
    ring(extension, k.brass, .063, .012, 0, .55, 0);
    const end = group(arm);
    cylinder(end, k.graphite, .053, .067, 0, -.031, 0);
    bead(end, k.graphite, .052, 0, 0, 0);
    if (s > 0) anchor(end, 'arm', 0, -.109, 0);
    return { extension, end };
  });
  const overlay = fieldGroup(root);
  const current = trace(overlay, pathPoints(96, () => [0, 0, 0]), 0xc16424, .94);
  current.frustumCulled = false;
  const marker = bead(overlay, ink(0xf28a31), .043, 0, 0, 0);
  const cursor = anchor(overlay, 'current');
  const vertex = current.geometry.getAttribute('position');
  batch(parts);
  return (length: number, t: number, light: boolean) => {
    const h = .41 + 1.06 * Math.sqrt(length);
    arms.forEach(({extension, end}) => {
      extension.scale.y = h - .513;
      end.position.y = h;
    });
    for (let i = 0; i <= 96; i++) {
      const v = i / 48 - 1;
      const value = Math.sin(Math.PI * length * (1 - Math.abs(v)));
      vertex.setXYZ(i, .131 + .588 * value, v * h, .076);
    }
    current.material.color.setHex(light ? 0xbc5216 : 0xffb145);
    vertex.needsUpdate = true;
    const n = Math.floor(48 + 47.9 * Math.sin(t * 2.15));
    marker.position.fromBufferAttribute(vertex, n);
    cursor.position.fromBufferAttribute(vertex, 35);
  };
}

function yagi(root: THREE.Group, k: FinishKit) {
  mountingPost(root, k, -.67, 0);
  const boom = box(root, k.nickel, 1, .144, .162, 0, 0, 0);
  const elements = Array.from({length: 5}, (_, i) => {
    const p = group(root);
    const h = [1.008, .915, .866, .834, .815][i];
    const active = i === 1;
    const mat = active ? k.copper : k.alloy;
    for (const s of [-1, 1]) {
      cylinder(p, mat, active ? .051 : .043, h - .027, 0, s * (h + .027) * .5, .126);
      cylinder(p, k.graphite, .046, .053, 0, s * h, .126);
      if (active) cylinder(p, k.brass, .071, .072, 0, s * .223, .126, 6);
    }
    box(p, active ? k.paint : k.graphite, active ? .349 : .175, active ? .396 : .256, .313, 0, 0, .062, .025);
    screw(p, k, 0, 0, .221, .04).rotation.x = Math.PI / 2;
    if (i === 0) anchor(p, 'ref', 0, h * .78, .126);
    if (i === 1) anchor(p, 'driven', 0, .18, .126);
    if (i === 4) anchor(p, 'dir', 0, -.59, .126);
    batch(p);
    return p;
  });
  port(root, k, -1.32, -.167, -.049, .75, true).rotation.z = Math.PI;
  hose(root, k.rubber, .037, [
    [-1.32, -.593, -.049], [-1.364, -.924, .01], [-1.115, -1.18, .086], [-1.053, -1.451, .171],
  ]);
  return (spacing: number) => {
    const step = spacing * 3.72;
    const left = -2.118;
    const right = -1.32 + 3 * step + .18;
    boom.scale.x = right - left;
    boom.position.x = (right + left) / 2;
    elements.forEach((e, i) => { e.position.x = i === 0 ? left + .137 : -1.32 + (i - 1) * step; });
  };
}

function helix(root: THREE.Group, k: FinishKit) {
  mountingPost(root, k, -1.54, 0);
  const reflector = group(root, -1.73, 0, 0);
  reflector.rotation.z = -Math.PI / 2;
  cylinder(reflector, k.alloy, .855, .067, 0, 0, 0, 80);
  ring(reflector, k.nickel, .844, .039, 0, 0, 0, 88);
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    screw(reflector, k, .735 * Math.sin(a), .037, .735 * Math.cos(a), .034);
  }
  anchor(root, 'gnd', -1.699, .709, .291);
  box(root, k.graphite, .449, .34, .318, -1.533, -.041, 0, .037);
  const tube = cylinder(root, k.insulator, .062, 1, 0, 0, 0);
  tube.rotation.z = -Math.PI / 2;
  const pitch = .442;
  const radius = 4 * pitch / TAU;
  port(root, k, -1.764, radius, 0, .709, true).rotation.z = Math.PI / 2;
  hose(root, k.rubber, .037, [
    [-2.17, radius, 0], [-2.409, .102, 0], [-2.46, -.836, .054],
    [-2.135, -1.092, .16], [-1.923, -1.445, .171],
  ]);
  const coil = group(root, -1.713, 0, 0);
  const sections = Array.from({length: 10}, (_, i) => {
    const section = group(coil, i * pitch, 0, 0);
    hose(section, k.copper, .043, pathPoints(48, f =>
      [f * pitch, radius * Math.cos(f * TAU), radius * Math.sin(f * TAU)]), 56);
    for (const s of [-1, 1]) {
      rod(section, k.enamel, .02, [s === 1 ? .11 : .33, 0, 0], [s === 1 ? .11 : .33, 0, radius * s]);
    }
    return section;
  });
  anchor(coil, 'coil', .75, -.059, -.28);
  const cap = bead(coil, k.brass, .046, 0, radius, 0);
  return (turns: number) => {
    sections.forEach((s, i) => { s.visible = i < turns; });
    cap.position.x = turns * pitch;
    tube.scale.y = turns * pitch;
    tube.position.x = coil.position.x + tube.scale.y / 2;
  };
}

// Keep the station and its polarization fixed in world coordinates. The car
// turns about the feed so the comparison changes only azimuth, not distance.
function carAerial(scene: THREE.Scene, k: FinishKit) {
  const rig = group(scene, 0, ROAD + .01, 0);
  const turn = group(rig);
  const car = vehicle(turn, k, 0x365a8a);
  car.position.x = .52;
  const base = group(turn, 0, 1.56, 0);
  cylinder(base, k.graphite, .098, .045, 0, .02, 0, 32, .067);
  cylinder(base, k.brass, .044, .045, 0, .054, 0);
  const whip = cylinder(base, k.copper, .018, 1, 0, .52, 0, 16, .012);
  const tip = bead(base, k.signal, .03, 0, 0, 0);
  const top = anchor(base, 'whip');
  anchor(turn, 'roof', -.85, 1.54, .43);
  const overlay = fieldGroup(rig, 0, 1.62, 0);
  const blue = ink(0x3a8bec, .86);
  const plane = ring(overlay, blue, 2.34, .009, 0, .04, 0, 144);
  for (let n = 0; n < 24; n++) {
    const t = n * TAU / 24;
    const x = Math.cos(t), z = Math.sin(t);
    rod(overlay, plane.material, .008, [x * 2.34, .04, z * 2.34], [x * 2.41, .04, z * 2.41]);
  }
  const ray = group(overlay);
  const copper = ink(0xdf6d22);
  rod(ray, copper, .013, [.37, 0, 0], [2.52, 0, 0]);
  cylinder(ray, copper, .067, .19, .30, 0, 0, 20, 0).rotation.z = Math.PI / 2;
  anchor(ray, 'incoming', 2.35, 0, 0);
  const pulse = bead(ray, ink(0xffa138), .047, 0, 0, 0);
  return (elapsed: number, dt: number, param: number, mode: number, light: boolean) => {
    rig.visible = mode >= 3;
    scene.userData.movingShadow = false;
    if (!rig.visible) return;
    const {heightM, heading} = roofAerial(param, mode);
    const delta = -heading * Math.PI / 180 - turn.rotation.y;
    const settling = dt > 0 && Math.abs(delta) > .001;
    turn.rotation.y += delta * (settling ? 1 - Math.exp(-5.5 * dt) : 1);
    scene.userData.movingShadow = settling;
    tip.position.y = top.position.y = heightM + .066;
    whip.scale.y = heightM;
    whip.position.y = .066 + heightM / 2;
    ray.position.y = heightM * .64;
    pulse.position.x = 2.47 - ((elapsed * .72) % 1) * 2.06;
    copper.color.setHex(light ? 0xbf4812 : 0xffad61);
    blue.color.setHex(light ? 0x2669b4 : 0x79bbff);
  };
}

export const buildCh04Scene: HeroSceneBuilder = scene => {
  const k = workshop();
  const shadow = studioFloor(scene, FLOOR);
  const groups = Array.from({length: 3}, () => group(scene, 0, H, 0));
  const updateDipole = dipole(groups[0], k);
  const updateYagi = yagi(groups[1], k);
  const updateHelix = helix(groups[2], k);
  const updateCar = carAerial(scene, k);
  const fields = fieldGroup(scene, 0, H, 0);
  const lobe = createParametricPatternSurface(116, 88, { opacity: .43, waveSpeed: 2.6 });
  fields.add(lobe.mesh);
  const point = anchor(fields, 'lobe');
  let lastKey = '';
  return {
    update(elapsed, _dt, param, mode, light) {
      groups.forEach((g, i) => { g.visible = mode === i; });
      shadow.position.y = mode >= 3 ? ROAD : FLOOR;
      updateCar(elapsed, _dt, param, mode, !!light);
      lobe.mesh.visible = mode < 3;
      if (mode >= 3) return;
      if (mode === 0) updateDipole(param, elapsed, !!light);
      const key = mode + ':' + param.toFixed(4);
      if (key !== lastKey) {
        lastKey = key;
        const m = ch04WireMetrics(param, mode);
        const geometry = wireGeometry(param);
        if (mode === 1) updateYagi(geometry.spacing);
        if (mode === 2) updateHelix(geometry.turns);
        lobe.mesh.rotation.z = mode ? -Math.PI / 2 : 0;
        lobe.mesh.position.x = mode === 1 ? -1.32 : mode === 2 ? -1.73 : 0;
        point.position.set(mode ? 2.81 : 2.4, mode ? .25 : 0, mode ? 0 : 1.05);
        if (mode === 0) {
          const kh = Math.PI * Math.max(0.2, param);
          // True normalization search across theta so multi-lobe 1.25*lambda patterns scale accurately
          let peak = 0.1;
          for (let s = 1; s < 45; s++) {
            const th = (s / 45) * Math.PI;
            const v = Math.abs((Math.cos(kh * Math.cos(th)) - Math.cos(kh)) / Math.sin(th));
            if (v > peak) peak = v;
          }
          lobe.updateSurface((theta) => {
            const sinT = Math.sin(theta);
            if (sinT < 1e-4) return { r: 0.05, norm: 0.02 };
            const raw = Math.abs((Math.cos(kh * Math.cos(theta)) - Math.cos(kh)) / sinT);
            const norm = Math.min(1, raw / peak);
            return { r: 0.12 + norm * 2.59, norm };
          });
        } else if (mode === 1) {
          const focus = 3.2 + (m.gainDbi - 9) * 0.48;
          lobe.updateSurface((theta) => {
            const main = theta < Math.PI / 2 ? Math.pow(Math.max(0, Math.cos(theta)), focus) : 0;
            const side = 0.12 * Math.abs(Math.sin(theta * 3.8)) * Math.exp(-theta * 0.8);
            const back = theta > Math.PI * 0.68 ? 0.15 * Math.pow(-Math.cos(theta), 2.2) : 0;
            const norm = Math.min(1, main + side + back);
            return { r: 0.14 + norm * 4.23, norm };
          });
        } else {
          const { turns } = wireGeometry(param);
          const focus = 3.4 + (turns - 4) * 0.42;
          lobe.updateSurface((theta) => {
            const main = theta < Math.PI / 2 ? Math.pow(Math.max(0, Math.cos(theta)), focus) : 0;
            const side = 0.11 * Math.abs(Math.sin(theta * 4.4)) * Math.exp(-theta * 0.9);
            const norm = Math.min(1, main + side);
            return { r: 0.14 + norm * 4.48, norm };
          });
        }
      }

    },
  };
};
