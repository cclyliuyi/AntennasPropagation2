import * as THREE from 'three';
import { TAU, batch, box, cylinder, group, rod, type FinishKit, type XYZ } from './workshop.ts';

/** Free-standing lattice communications tower with a narrowing square section.
 * Local height 3.1, feet at zero. */
export function radioTower(parent: THREE.Object3D, k: FinishKit, painted = true) {
  const mast = group(parent);
  const bays = 9;
  const joint = (level: number, side: number): XYZ => {
    const t = level / bays;
    const a = Math.PI * .25 + side * TAU / 4;
    const r = .105 + .299 * Math.pow(1 - t, 1.65);
    return [r * Math.cos(a), t * 2.799, r * Math.sin(a)];
  };
  for (let i = 0; i < bays; i++) {
    const mat = !painted ? k.alloy : Math.floor(i / 2) % 2 ? k.enamel : k.oxide;
    for (let j = 0; j < 4; j++) {
      const p = joint(i, j), q = joint(i, j + 1);
      const a = joint(i + 1, j), b = joint(i + 1, j + 1);
      rod(mast, mat, .021, p, a, 8, .018);
      rod(mast, mat, .014, a, b, 8);
      rod(mast, mat, .01, p, b, 6);
      rod(mast, mat, .01, q, a, 6);
      if (!i) box(mast, k.nickel, .169, .093, .169, p[0], .048, p[2], .009);
    }
  }
  cylinder(mast, k.nickel, .018, 2.8, 0, 1.4, 0, 12);
  for (const i of [5, 8]) {
    const y = i * 2.799 / bays;
    box(mast, k.nickel, .482, .035, .482, 0, y, 0);
    for (const z of [-.233, .233]) {
      for (const x of [-.226, 0, .226]) cylinder(mast, k.alloy, .007, .114, x, y + .064, z, 6);
      rod(mast, k.nickel, .009, [-.236, y + .122, z], [.236, y + .122, z], 6);
    }
  }
  cylinder(mast, k.alloy, .027, .348, 0, 2.91, 0, 12);
  cylinder(mast, k.signal, .043, .067, 0, 3.097, 0);
  batch(mast);
  return mast;
}
