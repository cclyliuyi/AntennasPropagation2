import * as THREE from 'three';
import type { HeroSceneBuilder } from './threeRuntime.ts';
import { horizon, openAir, water } from './atmosphere.ts';
import { hillside } from './hillside.ts';
import { radioTower } from './tower.ts';
import { relief } from './landforms.ts';
import {
  TAU, anchor, batch, bead, box, cylinder, fieldGroup, group, ink,
  pathPoints, ring, rod, trace, workshop, type FinishKit,
} from './workshop.ts';

const SPAN = 3.617;
const LOS = .726;
const R1 = 1.195;
const BASE = -1.376;
const STREAM = -2.143;

function valley(x: number, z: number) {
  const u = Math.abs(x), v = Math.abs(z);
  const rough = relief(x * 1.88 + 5.55, z * 1.687);
  const hills = relief(x * .367, z * .376, 4);
  const wild = THREE.MathUtils.smoothstep(Math.hypot(x * .717, z), .094, 2.633);
  const river = -1.983 + .556 * Math.sin(z * 1.67) + .368 * Math.sin(z * .31);
  const valleyFloor = -1.863 + rough * .184 + hills * .298 - .645 * Math.exp(-((x - river) ** 2) * 3.7);
  const distant = THREE.MathUtils.smoothstep(v + u * .172, 2, 9.379);
  const side = THREE.MathUtils.smoothstep(u, 2.234, 8.434);
  const land = valleyFloor + (distant + .847 * side) * (.842 + hills * .795 + rough * .212);
  const pad = 1 - THREE.MathUtils.smoothstep(Math.hypot(u - SPAN, z), .592, 1.907);
  const ground = land + (BASE - .058 - land) * pad;
  const spine = x - .175 * Math.sin(z * 1.463) - .21 * Math.sin(z * .746);
  const weight = Math.max(0, 1 - Math.hypot(spine * .615, z * .237));
  const lift = Math.pow(weight, 1.253);
  const base = ground * (1 - lift) + (LOS + Math.min(.14, rough * .293) * wild) * lift;
  return {base, lift};
}

function relay(scene: THREE.Scene, k: FinishKit, side: number) {
  const station = group(scene, SPAN * side, BASE, 0);
  box(station, k.nickel, .879, .111, .784, 0, -.054, 0, .018);
  const mast = radioTower(station, k, true);
  mast.scale.setScalar(.771);
  const front = group(station, 0, LOS - BASE, 0);
  front.rotation.z = side * Math.PI / 2;
  cylinder(front, k.nickel, .094, .178, 0, .102, 0, 32);
  cylinder(front, k.enamel, .207, .101, 0, .167, 0, 48, .228);
  ring(front, k.graphite, .224, .012, 0, .212, 0);
  anchor(station, side < 0 ? 'tx' : 'rx', -.157 * side, LOS - BASE, 0);
  const shelter = group(station, side * .574, -.101, .104);
  box(shelter, k.enamel, .464, .354, .572, 0, .145, 0);
  box(shelter, k.nickel, .517, .043, .624, 0, .331, 0);
  box(shelter, k.paint, .141, .249, .016, 0, .136, .292);
  for (let i = 0; i < 4; i++) box(shelter, k.graphite, .071, .016, .01, -.151, .205 - .026 * i, .292);
  for (const s of [-1, 1]) {
    rod(station, k.alloy, .013, [s * .21, 1.902, -.149], [s * .21, 1.902, .15]);
  }
  batch(station);
}

export const buildCh09Scene: HeroSceneBuilder = scene => {
  const k = workshop();
  const sky = openAir(scene, 6.871);
  const hills = horizon(scene, 3.283, -2.127);
  const ground = hillside(scene, valley, STREAM, 4020);
  const river = water(scene, sky.noise, STREAM);
  scene.userData.frameAspect = 1.91;
  relay(scene, k, -1);
  relay(scene, k, 1);
  const zone = fieldGroup(scene, 0, LOS, 0);
  const shape = bead(zone, ink(0x25abb2, .13), 1, 0, 0, 0, 88);
  shape.material.side = THREE.FrontSide;
  shape.scale.set(SPAN, R1, R1);
  const boundary = group(zone);
  const envelope = (r: number) => pathPoints(158, f => [SPAN * Math.cos(TAU * f), r * Math.sin(TAU * f), 0]);
  const outline = trace(boundary, envelope(R1), 0x056567, .94);
  trace(boundary, envelope(R1), 0x178083, .713).rotation.x = Math.PI / 2;
  trace(boundary, envelope(R1 * .6), 0xcd6520, .875, .076);
  const cross = trace(boundary, pathPoints(88, f => [0, R1 * Math.cos(TAU * f), R1 * Math.sin(TAU * f)]),
    0x248084, .68, .09);
  anchor(zone, 'zone', -SPAN * .281, R1 * .96, 0);
  const height = group(zone);
  const clearance = rod(height, ink(0xfbb640), .018, [0, 0, 0], [0, -1, 0]);
  const peak = group(scene);
  anchor(peak, 'ridge');
  const pulse = bead(zone, ink(0xffd855), .055, 0, 0, 0);
  const route = ink(0xf49d24);
  const line = rod(zone, route, .016, [-SPAN, 0, 0], [SPAN, 0, 0]);
  line.renderOrder = 1;
  const contact = bead(zone, ink(0xffb01a), .052, 0, 0, 0);
  return {
    update(t, _dt, ratio, _mode, light) {
      sky.update(!!light);
      river(t, !!light);
      hills(!!light);
      ground(-R1 * ratio, !!light);
      peak.position.y = LOS - R1 * ratio;
      height.rotation.z = ratio < 0 ? Math.PI : 0;
      clearance.scale.y = Math.max(.001, R1 * Math.abs(ratio));
      clearance.position.y = -.5 * clearance.scale.y;
      shape.material.opacity = light ? .171 : .233;
      outline.material.color.setHex(light ? 0x046b72 : 0x79f3e6);
      cross.material.color.copy(outline.material.color);
      route.color.setHex(ratio < 0 ? 0xe3592b : 0xf99d22);
      contact.position.y = -R1 * ratio;
      pulse.position.x = SPAN * (2 * ((t * .293 + .209) % 1) - 1);
    },
    dispose: sky.dispose,
  };
};
