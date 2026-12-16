import * as THREE from 'three';
import { ch02HertzMetrics } from '../../utils/heroStagePhysics.ts';
import type { HeroSceneBuilder } from './threeRuntime.ts';
import {
  TAU, anchor, artwork, batch, bead, box, contact, cylinder, fieldGroup, foot, group,
  hose, ink, legend, part, pathPoints, port, print, ring, rod, screw, studioFloor,
  trace, workshop, type FinishKit, type XYZ,
} from './workshop.ts';

const SOURCE_X = -.96;
const HEIGHT = .48;
const TABLE = -1.64;
// Square-root scale keeps the entire 27.5:1 travel visible. The same
// mapping is used to engrave the rail and locate the kr = 1 reference.
const travel = (kr: number) => 1.49 * Math.sqrt(kr);

function receiver(scene: THREE.Scene, k: FinishKit) {
  const rack = group(scene, -2.58, TABLE, .08);
  const body = group(rack);
  contact(body, 0, .005, 0, 3.76, 2.54, .64);
  for (const x of [-.78, .78]) for (const z of [-.44, .44]) foot(body, k, x, 0, z, .16);
  box(body, k.enamel, 1.98, 1.17, 1.25, 0, .708, 0, .105);
  box(body, k.graphite, 2.015, 1.192, .105, 0, .706, .566, .05);
  box(body, k.alloy, 1.91, 1.072, .075, 0, .706, .607, .035);
  box(body, k.rubber, 1.16, .826, .07, -.25, .697, .664, .035);
  box(body, k.black, 1.052, .719, .04, -.25, .697, .693, .018);
  for (let i = 0; i < 12; i++) {
    box(body, k.nickel, .032, .009, .35, -.67 + i * .088, 1.296, -.27, .004);
    box(body, k.black, .022, .01, .33, -.67 + i * .088, 1.298, -.27);
  }
  for (const s of [-1, 1]) {
    box(body, k.graphite, .113, 1.19, 1.34, s * .948, .715, 0, .051);
    for (const y of [.26, 1.14]) {
      screw(body, k, s * .854, y, .652, .033).rotation.x = Math.PI / 2;
    }
  }
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    box(body, i === 2 && j === 1 ? k.signal : k.graphite, .103, .065, .043,
      .484 + .137 * i, 1.077 - j * .097, .668, .015);
  }
  const knob = group(body, .621, .738, .653);
  knob.rotation.x = Math.PI / 2;
  cylinder(knob, k.black, .171, .048, 0, .021, 0, 48);
  cylinder(knob, k.graphite, .135, .129, 0, .091, 0, 48);
  cylinder(knob, k.alloy, .128, .026, 0, .165, 0, 48, .114);
  for (let i = 0; i < 26; i++) {
    const a = TAU * i / 26;
    box(knob, k.rubber, .01, .109, .018, .134 * Math.cos(a), .092, .134 * Math.sin(a)).rotation.y = -a;
  }
  box(knob, k.black, .014, .006, .061, .014, .18, .08);
  port(body, k, .68, .349, .65, .81, true).rotation.x = Math.PI / 2;
  cylinder(body, k.paint, .063, .05, .456, .349, .665).rotation.x = Math.PI / 2;
  cylinder(body, k.led, .034, .012, .456, .349, .692).rotation.x = Math.PI / 2;
  legend(body, 'RF  /  VECTOR METER', .855, .077, -.335, 1.171, .648, '#202f39');
  anchor(body, 'meter', -.25, .697, .724);
  batch(body);

  const screen = artwork(420, 288, () => {});
  print(rack, screen, .996, .675, -.25, .697, .718);
  const g = (screen.image as HTMLCanvasElement).getContext('2d')!;
  let lastKr = -1;
  return (kr: number) => {
    if (lastKr === kr) return;
    lastKr = kr;
    const {qOverP} = ch02HertzMetrics(kr);
    g.fillStyle = '#071f2c';
    g.fillRect(0, 0, 420, 288);
    g.font = 'bold 28px Consolas, monospace';
    g.fillStyle = '#b2d8e1';
    g.fillText('kr ' + kr.toFixed(2), 18, 40);
    g.fillStyle = '#5df7cf';
    g.fillText('|Q|/P ' + Number(qOverP.toPrecision(3)), 198, 40);
    g.lineWidth = 2;
    g.strokeStyle = '#244752';
    for (let i = 0; i <= 8; i++) {
      g.strokeRect(18 + 48 * i, 62, 1, 198);
      g.strokeRect(18, 62 + 24 * i, 384, 1);
    }
    // Graph of the same dimensionless ratio, with a tracking cursor.
    const plot = (v: number): [number, number] => [
      18 + 384 * (v - .2) / 5.3,
      62 + 192 * Math.log(v / .2) / Math.log(5.5 / .2),
    ];
    g.beginPath();
    for (let i = 0; i <= 120; i++) g.lineTo(...plot(.2 + i / 120 * 5.3));
    g.lineWidth = 6;
    g.strokeStyle = '#5df7cf';
    g.stroke();
    const [x, y] = plot(kr);
    g.fillStyle = '#ffb344';
    g.fillRect(x - 2, 60, 4, 198);
    g.beginPath();
    g.arc(x, y, 9, 0, TAU);
    g.fill();
    screen.needsUpdate = true;
  };
}

function guideRail(scene: THREE.Scene, k: FinishKit) {
  const rail = group(scene, SOURCE_X, TABLE, 0);
  contact(rail, 1.79, .004, 0, 6.15, 1.86, .62);
  for (const x of [-.18, 3.74]) for (const z of [-.29, .29]) foot(rail, k, x, 0, z, .178);
  box(rail, k.graphite, 4.49, .24, .88, 1.78, .246, 0, .05);
  box(rail, k.alloy, 4.43, .09, .86, 1.78, .399, 0, .025);
  for (const z of [-.252, .252]) {
    box(rail, k.black, 4.28, .031, .114, 1.78, .449, z);
    rod(rail, k.steel, .051, [-.35, .505, z], [3.91, .505, z], 24);
  }
  for (const x of [-.375, 3.935]) {
    box(rail, k.nickel, .153, .196, .815, x, .486, 0, .025);
    for (const z of [-.27, .27]) screw(rail, k, x, .586, z, .042);
  }
  const scale = artwork(2048, 96, g => {
    g.fillStyle = '#eef0e9';
    g.fillRect(0, 0, 2048, 96);
    g.font = 'bold 40px Consolas, monospace';
    g.textAlign = 'center';
    g.fillStyle = '#17303c';
    g.fillText('kr', 94, 68);
    for (let i = 1; i <= 110; i++) {
      const x = 2048 * (travel(i / 20) + .3) / 4.15;
      g.fillStyle = i === 20 ? '#c5511b' : '#14222b';
      g.fillRect(x - 2, 0, i === 20 ? 9 : 4, i % 10 === 0 ? 43 : i % 5 === 0 ? 29 : 17);
      if (i % 10 === 0) g.fillText(String(i / 20), x, 84);
    }
  });
  print(rail, scale, 4.15, .176, 1.775, .244, .443);

  // Source holder behind the feed gap, leaving the lower arm unobstructed.
  box(rail, k.graphite, .52, .196, .82, 0, .576, 0, .037);
  cylinder(rail, k.nickel, .138, .23, 0, .766, -.305);
  cylinder(rail, k.enamel, .073, 1.26, 0, 1.469, -.305);
  cylinder(rail, k.graphite, .102, .16, 0, 2.075, -.305);
  rod(rail, k.alloy, .081, [0, 2.12, -.355], [0, 2.12, 0]);
  cylinder(rail, k.insulator, .099, .292, 0, 2.12, 0);
  for (const sign of [-1, 1]) {
    cylinder(rail, k.brass, .105, .092, 0, 2.12 + .161 * sign, 0, 6);
    cylinder(rail, k.copper, .064, .52, 0, 2.12 + sign * .46, 0, 40);
    ring(rail, k.brass, .065, .009, 0, 2.12 + .686 * sign, 0);
    bead(rail, k.copper, .064, 0, 2.12 + sign * .72, 0, 28);
  }
  port(rail, k, -.258, .572, .026, .62, true).rotation.z = Math.PI / 2;
  anchor(rail, 'dipole', 0, 2.59, 0);
  batch(rail);
  hose(scene, k.rubber, .039, [
    [-1.9, -1.291, 1.18], [-1.92, -1.371, 1.57], [-2.37, -1.493, 1.71],
    [-2.81, -1.585, 1.52], [-2.85, -1.58, 1.17], [-2.08, -1.52, .936],
    [-1.738, -1.26, .645], [-1.758, -1.068, .085], [-1.552, -1.068, .026],
  ], 72);
  contact(scene, -2.41, TABLE + .002, 1.44, 1.85, .76, .21);
}

function probeAssembly(scene: THREE.Scene, k: FinishKit) {
  const carriage = group(scene, 0, TABLE, 0);
  box(carriage, k.graphite, .495, .205, .8, 0, .591, 0, .035);
  box(carriage, k.paint, .459, .097, .73, 0, .727, 0, .016);
  box(carriage, k.signal, .055, .26, .04, 0, .45, .425);
  for (const x of [-.162, .162]) for (const z of [-.261, .261]) screw(carriage, k, x, .777, z, .034);
  cylinder(carriage, k.nickel, .151, .238, 0, .879, 0);
  cylinder(carriage, k.steel, .075, .67, 0, 1.276, 0);
  cylinder(carriage, k.graphite, .116, .244, 0, 1.585, 0);
  for (let i = 0; i < 4; i++) ring(carriage, k.nickel, .116, .009, 0, 1.507 + i * .034, 0);
  cylinder(carriage, k.insulator, .088, .312, 0, 1.854, 0, 32, .059);
  ring(carriage, k.signal, .085, .017, 0, 1.775, 0);
  cylinder(carriage, k.brass, .029, .204, 0, 2.071, 0);
  bead(carriage, k.brass, .069, 0, 2.12, 0);
  rod(carriage, k.steel, .044, [0, .892, .108], [0, .892, .268]);
  rod(carriage, k.rubber, .088, [0, .892, .24], [0, .892, .335], 16);
  rod(carriage, k.alloy, .064, [0, .892, .335], [0, .892, .345]);
  anchor(carriage, 'probe', 0, 2.12, 0);
  batch(carriage);
  return carriage;
}

export const buildCh02Scene: HeroSceneBuilder = scene => {
  const k = workshop();
  studioFloor(scene, TABLE);
  scene.userData.frameAspect = 1.94;
  const updateDisplay = receiver(scene, k);
  guideRail(scene, k);
  const carriage = probeAssembly(scene, k);
  const field = fieldGroup(scene, SOURCE_X, HEIGHT, 0);
  const ref = travel(1);
  const refShell = part(field, new THREE.SphereGeometry(ref, 60, 40), ink(0xf2a352, .045));
  refShell.material.side = THREE.FrontSide;
  for (const a of [0, Math.PI * .5]) {
    trace(field, pathPoints(128, t => [ref * Math.cos(TAU * t), ref * Math.sin(TAU * t), 0]),
      0xc16a29, .69, .07).rotation.y = a;
  }
  trace(field, pathPoints(128, t => [ref * Math.cos(TAU * t), 0, ref * Math.sin(TAU * t)]), 0xc16a29, .6, .07);
  anchor(field, 'kr1', ref * .6, ref * .8, 0);

  // Meridional dipole contours and azimuthal magnetic field, in separate inks.
  const contours: ReturnType<typeof trace>[] = [];
  for (const radius of [.54, .85, 1.21]) {
    for (const a of [0, Math.PI, 1.34, 1.34 + Math.PI]) {
      const line = trace(field, pathPoints(68, t => {
        const theta = Math.PI * t;
        const s = Math.sin(theta);
        return [radius * s ** 3, (.63 + radius * .55 * s ** 2) * Math.cos(theta), 0];
      }), 0xd97025, .68);
      line.rotation.y = a;
      contours.push(line);
    }
    trace(field, pathPoints(80, t => [radius * Math.cos(TAU * t), 0, radius * Math.sin(TAU * t)]), 0x148497, .65);
  }
  const waves = Array.from({ length: 3 }, (_, i) => {
    const pts = pathPoints(64, t => {
      const a = (t - .5) * .83;
      return [Math.cos(a), Math.sin(a), 0] as XYZ;
    });
    const wave = trace(field, pts, 0x128594, .5);
    return { wave, phase: i / 3 };
  });
  const ray = trace(field, [[0, 0, 0], [1, 0, 0]], 0x127c89, .9, .058);
  const cursor = ring(field, ink(0xd87721, .91), .132, .014, 0, 0, 0);
  cursor.rotation.x = 0;
  return {
    update(t, _, kr, _mode, light) {
      updateDisplay(kr);
      const distance = travel(kr);
      carriage.position.x = SOURCE_X + distance;
      cursor.position.x = ray.scale.x = distance;
      contours.forEach((line, i) => {
        line.material.opacity = (.59 + .25 * Math.sin(t * 3 - Math.floor(i / 4) * .72)) * (i % 4 < 2 ? 1 : .46);
        line.material.color.setHex(light ? 0xd66525 : 0xffba72);
      });
      waves.forEach(({ wave, phase }) => {
        const u = (t * .28 + phase) % 1;
        wave.scale.setScalar(1.49 + u * 2.55);
        wave.material.opacity = .8 * Math.sin(Math.PI * u);
        wave.material.color.setHex(light ? 0x178591 : 0x6ae1e8);
      });
    },
  };
};
