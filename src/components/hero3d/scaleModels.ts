import * as THREE from 'three';
import type { HeroSceneBuilder } from './threeRuntime.ts';
import { ch01ScaleFromLogFreq } from '../../utils/heroStagePhysics.ts';
import {
  TAU, anchor, artwork, batch, box, contact, cylinder, fieldGroup, finish, ink, group, legend,
  pathPoints, port, print, ring, screw, studioFloor, trace, workshop, type FinishKit,
} from './workshop.ts';
import { handset } from './terminals.ts';
import { radioTower } from './tower.ts';
import { alpineReference } from './landforms.ts';
import { vehicle } from './vehicle.ts';
import { surveyor } from './surveyor.ts';

function highRise(parent: THREE.Object3D, k: FinishKit) {
  const block = group(parent);
  const windows = finish(0x384f62, .43, .23);
  box(block, windows, .914, 3.062, .8, 0, 1.531, 0, .013);
  for (let i = 0; i < 26; i++) box(block, k.enamel, .942, .04, .818, 0, .034 + i * .122, 0);
  for (const s of [-1, 1]) for (let j = 0; j < 6; j++) {
    box(block, k.alloy, .029, 3.06, .03, -.445 + j * .178, 1.53, s * .395);
    box(block, k.enamel, .03, 3.06, .029, s * .452, 1.53, -.392 + j * .157);
  }
  batch(block);
  return block;
}

function coin(parent: THREE.Object3D, k: FinishKit) {
  const c = group(parent);
  c.rotation.x = Math.PI / 2;
  cylinder(c, k.alloy, .5, .074, 0, 0, 0, 84);
  for (const s of [-1, 1]) ring(c, k.steel, .466, .013, 0, s * .036, 0, 84);
  for (let j = 0; j < 64; j++) {
    const a = j * TAU / 64;
    box(c, k.nickel, .007, .07, .011, .499 * Math.sin(a), 0, .499 * Math.cos(a)).rotation.y = a;
  }
  print(c, artwork(384, 384, g => {
    g.textAlign = 'center';
    g.fillStyle = '#575f64';
    g.font = 'bold 265px Georgia,serif';
    g.fillText('1', 192, 254);
    g.font = 'bold 35px Arial,sans-serif';
    g.fillText('Y U A N', 192, 309);
    g.beginPath();
    g.arc(192, 192, 172, 0, TAU);
    g.strokeStyle = '#777e82';
    g.lineWidth = 2;
    g.stroke();
  }), .894, .894, 0, .041, 0, true);
  batch(c);
  return c;
}

function chipArray(parent: THREE.Object3D, k: FinishKit) {
  const board = group(parent, -1.225, .047, 0);
  board.rotation.y = -.205;
  box(board, k.pcb, 3.051, 2.219, .126, 0, 1.317, 0, .033);
  box(board, k.nickel, 3.064, 2.222, .063, 0, 1.317, -.082, .024);
  for (const x of [-1.321, 1.321]) {
    box(board, k.graphite, .173, .317, .626, x, .156, 0, .023);
    for (const y of [.38, 2.245]) {
      ring(board, k.brass, .099, .019, x, y, .068).rotation.x = 0;
      screw(board, k, x, y, .069, .058).rotation.x = Math.PI / 2;
    }
    port(board, k, x, .739, .069, .814).rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
    const x = (i - 3.5) * .274;
    const y = 1.187 + j * .272;
    box(board, k.brass, .183, .176, .021, x, y, .079, .006);
    box(board, k.copper, .021, .09, .021, x, y - .129, .079);
    if (j === 0) {
      box(board, k.copper, .014, .211, .015, x, .979, .078);
      box(board, k.black, .129, .217, .053, x, .758, .091, .012);
      for (const s of [-1, 1]) box(board, k.alloy, .158, .055, .057, x, .76 + s * .104, .092);
    }
  }
  legend(board, 'mmW   /   8 x 4', 1.715, .132, 0, .414, .074);
  batch(board);
  anchor(board, 'ant', .14, 1.871, .104);
  contact(board, 0, -.042, 0, 4.183, 1.701, .64);
  return board;
}

function radio(parent: THREE.Object3D, k: FinishKit) {
  const device = group(parent, -1.49, .018, 0);
  device.rotation.y = -.224;
  box(device, k.graphite, 1.006, 1.94, .575, 0, .97, 0, .115);
  box(device, k.rubber, 1.038, .48, .607, 0, 1.62, 0, .071);
  for (let i = 0; i < 5; i++) box(device, k.nickel, .754, .034, .054, 0, 1.46 + i * .076, .313, .012);
  box(device, k.paint, .78, .38, .057, 0, 1.084, .294, .027);
  legend(device, 'UHF', .497, .212, 0, 1.08, .327, '#9fe4c8');
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) box(device, i === 0 && j === 2 ? k.signal : k.black,
    .161, .119, .077, (i - 1.5) * .206, .311 + j * .188, .303, .026);
  for (const x of [.041, .306]) cylinder(device, k.black, .104, .214, x, 1.969, 0, 16);
  cylinder(device, k.brass, .129, .079, -.286, 1.929, 0);
  cylinder(device, k.rubber, .104, 1.136, -.286, 2.534, 0, 32, .066);
  anchor(device, 'ant', -.286, 2.847, 0);
  batch(device);
  contact(device, 0, -.011, 0, 1.972, .999, .63);
  return device;
}

function scaleRule(parent: THREE.Object3D, k: FinishKit) {
  const rail = group(parent, 2.746, .008, .059);
  const plate = group(rail);
  box(plate, k.nickel, .608, .078, .66, 0, .041, 0, .036);
  box(plate, k.graphite, .406, .085, .422, 0, .119, 0, .033);
  box(plate, k.alloy, .226, 3.041, .103, 0, 1.613, 0, .011);
  print(plate, artwork(72, 1024, g => {
    g.fillStyle = '#e9e6d5';
    g.fillRect(0, 0, 72, 1024);
    g.fillStyle = '#2d3b3e';
    for (let j = 0; j <= 100; j++) {
      g.fillRect(0, 1021 - 10.18 * j, j % 10 ? j % 5 ? 21 : 36 : 60, j % 10 ? 2 : 4);
    }
  }), .185, 2.96, 0, 1.629, .054);
  contact(plate, 0, -.004, 0, 1.1, 1.02, .66);
  const moving = group(rail, 0, .08, .136);
  box(moving, k.signal, .374, .081, .097, -.016, 0, 0, .016);
  const mark = anchor(moving, 'caliper', -.183, 0, .046);
  const measurement = fieldGroup(rail);
  const rodScale = cylinder(measurement, ink(0xc96422), .036, 1, -.298, 0, .061);
  const cursor = trace(measurement, [[-.387, 0, .063], [-.048, 0, .063]], 0xcf551c);
  trace(measurement, [[-.387, 0, .063], [-.048, 0, .063]], 0xcf551c);
  return (length: number) => {
    moving.position.y = Math.max(.049, length);
    mark.position.y = length - moving.position.y;
    rodScale.scale.y = length;
    rodScale.position.y = length * .5;
    cursor.position.y = length;
  };
}

export const buildCh01Scene: HeroSceneBuilder = scene => {
  const k = workshop();
  const floor = -1.424;
  studioFloor(scene, floor);
  scene.userData.frameAspect = 2.046;
  const stand = group(scene, 0, floor, 0);
  const ruler = scaleRule(stand, k);

  const car = vehicle(stand, k);
  car.position.set(-1.595, 0, .003);
  car.scale.setScalar(1.087);
  car.rotation.y = -.135;
  const spring = group(car, -.881, 1.561, .017);
  cylinder(spring, k.graphite, .073, .056, 0, .022, 0, 24, .05);
  cylinder(spring, k.nickel, .036, .109, 0, .083, 0);
  const whip = cylinder(spring, k.copper, .021, 1, 0, .492, 0, 16, .009);
  const cap = cylinder(spring, k.black, .021, .039, 0, .986, 0, 12);
  anchor(cap, 'ant');
  const terminal = radio(stand, k);
  const phone = handset(stand, k, true);
  phone.scale.setScalar(2.239);
  phone.position.set(-1.522, 1.57, -.033);
  phone.rotation.y = -.287;
  box(phone, k.black, .557, .726, .023, 0, -.166, .071, .01);
  box(phone, k.pcb, .518, .306, .027, 0, .044, .088, .013);
  for (const x of [-.146, 0, .146]) {
    box(phone, k.alloy, .107, .107, .014, x, .072, .107, .005);
    for (let j = 0; j < 6; j++)
      box(phone, k.brass, .01, .06, .007, x + (j - 2.5) * .018, -.012, .106);
  }
  box(phone, k.brass, .297, .029, .018, .109, .247, .082, .005);
  box(phone, k.brass, .023, .118, .018, .234, .184, .085);
  box(phone, k.graphite, .922, .053, .47, 0, -.676, 0, .022);
  anchor(phone, 'ant', .099, .247, .093);
  batch(phone);
  const chip = chipArray(stand, k);
  const mast = radioTower(stand, k);
  mast.position.x = -2.051;

  const human = surveyor(stand, k);
  human.position.set(1.496, 0, .297);
  human.rotation.y = -1.921;
  const peak = alpineReference(stand);
  const building = highRise(stand, k);
  const currency = coin(stand, k);
  for (const g of [peak, building, currency]) g.position.x = .953;
  anchor(mast, 'ant', 0, 2.97, 0);
  anchor(human, 'ref', .024, 1.65, .015);
  anchor(peak, 'ref', 0, 3.085, 0);
  anchor(building, 'ref', .368, 3.031, 0);
  anchor(currency, 'ref', .162, .042, -.42);

  const waves = fieldGroup(stand);
  const arcs = Array.from({length: 3}, () => trace(waves,
    pathPoints(54, f => [Math.cos((f - .5) * 1.239), Math.sin((f - .5) * 1.239), 0]), 0x13767c));
  return {
    update(t, _dt, logFreq, _mode, light) {
      const m = ch01ScaleFromLogFreq(logFreq);
      const kind = m.archetype;
      car.visible = kind === 'whip';
      terminal.visible = kind === 'handset';
      phone.visible = kind === 'pcb';
      chip.visible = kind === 'mmwave';
      peak.visible = kind === 'vlf';
      building.visible = kind === 'tower';
      human.visible = car.visible || terminal.visible;
      currency.visible = phone.visible || chip.visible;
      mast.visible = peak.visible || building.visible;
      const scale = Math.min(2.995 / Math.max(m.quarterLambda, m.refMeters),
        car.visible ? 1.087 : terminal.visible ? 1.405 : phone.visible ? 22 : 79);
      ruler(m.quarterLambda * scale);
      const refH = scale * m.refMeters;
      human.scale.setScalar(refH / 1.696);
      peak.scale.setScalar(refH / 3.11);
      building.scale.setScalar(refH / 3.104);
      currency.scale.setScalar(refH);
      currency.position.y = refH * .5;
      const h = THREE.MathUtils.clamp(m.quarterLambda, .196, 1.296);
      whip.scale.y = h - .093;
      whip.position.y = .093 + .5 * whip.scale.y;
      cap.position.y = h;
      if (car.visible) waves.position.set(-2.521, 1.087 * (1.6 + .53 * h), -.104);
      else if (terminal.visible) waves.position.set(-1.778, 2.574, -.061);
      else if (mast.visible) waves.position.set(-2.051, 2.462, 0);
      else waves.position.set(-1.183, 2.046, .133);
      arcs.forEach((arc, i) => {
        const f = (i / 3 + .103 + t * .389) % 1;
        arc.scale.setScalar(.167 + 1.403 * f);
        arc.material.opacity = .84 * Math.sin(Math.PI * f);
        arc.material.color.setHex(light ? 0x107681 : 0x7fefe5);
      });
    },
  };
};
