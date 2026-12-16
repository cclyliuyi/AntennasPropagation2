import * as THREE from 'three';
import { ch06ApertureMetrics } from '../../utils/heroStagePhysics.ts';
import { createParametricPatternSurface, type HeroSceneBuilder } from './threeRuntime.ts';
import { dishMount, bowlHeight, FOCUS, reflectorBowl } from './reflector.ts';
import { anchor, bead, cylinder, fieldGroup, group, ink, pathPoints, studioFloor, trace, turntable, workshop, TAU, type XYZ } from './workshop.ts';

/** First-order Bessel J1(x) rational/series approximation for true circular-aperture Airy patterns. */
function besselJ1(x: number): number {
  const ax = Math.abs(x);
  if (ax < 1e-6) return 0.5 * x;
  if (ax < 8.0) {
    const y = x * x;
    const ans1 =
      x *
      (72362614232.0 +
        y *
          (-7895059235.0 +
            y * (242396853.1 + y * (-2972611.439 + y * (15704.4826 + y * -30.16036606)))));
    const ans2 =
      144725228442.0 +
      y * (2300535178.0 + y * (18583304.74 + y * (99447.43394 + y * (376.9991397 + y))));
    return ans1 / ans2;
  }
  const z = 8.0 / ax;
  const y = z * z;
  const xx = ax - 2.356194491;
  const ans1 =
    1.0 + y * (0.183105e-2 + y * (-0.3516396496e-4 + y * (0.2457520174e-5 + y * -0.240337019e-6)));
  const ans2 =
    0.04687499995 +
    y * (-0.2002690873e-3 + y * (0.8449199096e-5 + y * (-0.88228987e-6 + y * 0.105787412e-6)));
  const res = Math.sqrt(0.636619772 / ax) * (Math.cos(xx) * ans1 - z * Math.sin(xx) * ans2);
  return x < 0 ? -res : res;
}

export const buildCh06Scene: HeroSceneBuilder = scene => {
  const k = workshop();
  studioFloor(scene, -2.334);
  turntable(scene, k, -1.92, -2.334, 0, 1.03);
  cylinder(scene, k.enamel, .249, .434, -1.92, -1.74, 0);
  cylinder(scene, k.graphite, .31, .092, -1.92, -1.907, 0);
  const pivot = group(scene, -1.92, .204, 0);
  pivot.rotation.y = -.133;
  dishMount(pivot, k);
  const aim = group(pivot);
  aim.rotation.z = -Math.PI / 2 + .128;
  const mount = group(aim, 0, .45);
  reflectorBowl(mount, k);
  const field = fieldGroup(mount);
  const pattern = createParametricPatternSurface(112, 104, {
    opacity: .72, waveSpeed: 3.2, maxTheta: Math.PI / 2, showPrincipalCuts: false,
  });
  pattern.mesh.position.y = FOCUS + .431;
  field.add(pattern.mesh);
  const peak = anchor(field, 'airy');
  const source = new THREE.Vector3(0, FOCUS, 0);
  const endY = 3.232;
  const gold = ink(0xffa322, .99);
  const rays = Array.from({length: 12}, (_, i) => {
    const a = TAU * i / 12;
    const r = i % 2 ? 1.127 : 1.526;
    const p: XYZ = [r * Math.cos(a), bowlHeight(r) + .014, r * Math.sin(a)];
    const vertex = new THREE.Vector3(...p);
    const line = trace(field, [[0, FOCUS, 0], p, [p[0], endY, p[2]]], 0xc88332, .57);
    const pulse = bead(field, gold, .029, ...p, 12);
    return { line, pulse, vertex, inward: source.distanceTo(vertex) };
  });
  const front = group(field);
  const outline = trace(front, pathPoints(96, f => [1.526 * Math.sin(f * TAU), 0, 1.526 * Math.cos(f * TAU)]),
    0x13959f, .67);
  const plane = new THREE.Mesh(new THREE.CircleGeometry(1.527, 96), ink(0x33a9ba, .068));
  plane.rotation.x = -Math.PI / 2;
  front.add(plane);
  anchor(field, 'wave', -1.27, 2.581, 0);
  let key = '';
  return {
    update(t, _dt, param, mode, light) {
      const m = ch06ApertureMetrics(param, mode);
      const d = ((t * .42 + .794) % 1) * (endY + FOCUS);
      for (const {line, vertex, pulse, inward} of rays) {
        line.material.color.setHex(light ? 0xba641b : 0xffbc66);
        if (d < inward) pulse.position.lerpVectors(source, vertex, d / inward);
        else pulse.position.set(vertex.x, vertex.y + d - inward, vertex.z);
      }
      front.position.y = d - FOCUS;
      front.visible = front.position.y > bowlHeight(1.526);
      outline.material.color.setHex(light ? 0x178594 : 0x61e6fc);
      const next = mode + ':' + m.dLambda.toFixed(3);
      if (key === next) return;
      key = next;
      const taper = mode === 1 ? .84 : 1;
      const extent = 2.37 + .039 * m.dLambda;
      peak.position.set(0, FOCUS + .43 + extent * .862, 0);
      pattern.updateSurface(theta => {
        const u = Math.PI * m.dLambda * taper * Math.sin(theta);
        const airy = u < 1e-4 ? 1 : Math.abs((2 * besselJ1(u)) / u);
        const norm = Math.min(1, airy * (u > 3.8317 && mode === 1 ? .55 : 1));
        // Expanded transverse scale makes the narrow 24-lambda lobe legible.
        return { r: .025 + Math.pow(norm, .745) * extent, norm };
      });
      pattern.mesh.scale.set(2.17, 1, 2.17);
    },
  };
};
