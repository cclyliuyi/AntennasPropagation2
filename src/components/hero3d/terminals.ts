import * as THREE from 'three';
import {
  TAU, artwork, batch, box, cylinder, finish, group, print, ring, type FinishKit,
} from './workshop.ts';

/** Unbranded handset. Local +Z is the screen. */
export function handset(parent: THREE.Object3D, k: FinishKit, rear = false) {
  const phone = group(parent);
  const front = group(phone);
  if (rear) front.rotation.y = Math.PI;
  box(front, k.nickel, .694, 1.397, .101, 0, 0, 0, .05);
  box(front, k.black, .677, 1.376, .034, 0, 0, .048, .017);
  box(front, k.paint, .669, 1.358, .029, 0, 0, -.048, .014);
  const display = artwork(240, 496, g => {
    const grad = g.createLinearGradient(20, 0, 262, 496);
    grad.addColorStop(0, '#1e3e56');
    grad.addColorStop(.63, '#086875');
    grad.addColorStop(1, '#153552');
    g.fillStyle = grad;
    g.fillRect(0, 0, 240, 496);
    g.fillStyle = '#faffff';
    g.fillRect(187, 13, 27, 12);
    g.fillRect(214, 17, 4, 4);
    for (let i = 0; i < 4; i++) g.fillRect(142 + 8 * i, 21 - i * 4, 5, 5 + i * 4);
    for (let i = 0; i < 24; i++) {
      g.beginPath();
      g.strokeStyle = 'rgba(111,225,215,.49)';
      g.lineWidth = 2;
      g.moveTo(-5, 405 + i * 5);
      g.bezierCurveTo(55, 154 + i * 9, 180, 489 - i * 8, 255, 129 + i * 6);
      g.stroke();
    }
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.strokeStyle = '#fdfff7';
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(120, 193, 29 + i * 21, -TAU * .36, -TAU * .14);
      g.stroke();
    }
    g.beginPath();
    g.arc(120, 193, 10, 0, TAU);
    g.fill();
    g.fillRect(75, 476, 90, 5);
  });
  print(front, display, .622, 1.298, 0, 0, .066);
  box(front, k.black, .18, .041, .009, 0, .594, .068, .004);
  box(front, k.rubber, .285, .332, .045, .145, .457, -.078, .022);
  for (const z of [-1, 1]) {
    const y = .457 + z * .079;
    cylinder(front, k.black, .067, .022, .171, y, -.105, 28).rotation.x = Math.PI / 2;
    ring(front, k.steel, .065, .009, .171, y, -.119, 32).rotation.x = 0;
    cylinder(front, finish(0x182635, .47, .18), .041, .009, .171, y, -.118, 24).rotation.x = Math.PI / 2;
    box(front, k.enamel, .697, .012, .069, 0, z * .519, 0);
  }
  box(front, k.alloy, .023, .174, .038, .35, .201, 0, .011);
  box(front, k.black, .152, .004, .039, 0, -.697, 0);
  batch(front);
  return phone;
}
