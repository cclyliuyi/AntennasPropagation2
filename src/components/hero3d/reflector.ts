import * as THREE from 'three';
import {
  TAU, anchor, batch, box, cylinder, group, hose, part, pathPoints, ring, rod, screw,
  type FinishKit, type XYZ,
} from './workshop.ts';

/** Local +Y is the optical axis. The same parabola places the struts,
 * seam lines, ray hits and feed phase centre. Reused at the earth station. */
export const RADIUS = 1.728;
export const FOCUS = 1.393;
export const bowlHeight = (r: number) => r * r / (4 * FOCUS);

export function reflectorBowl(mount: THREE.Object3D, k: FinishKit, detailed = true) {
  const dish = group(mount);
  const edge = bowlHeight(RADIUS);
  const facePoints = Array.from({length: 37}, (_, i) => {
    const r = i * RADIUS / 36;
    return new THREE.Vector2(r, bowlHeight(r));
  });
  // Two offset sheets joined by a rolled lip. A radial AO gradient picks up
  // the darker hub and the highlights on the outermost panel.
  const segments = detailed ? 112 : 64;
  const paint = k.enamel.clone();
  paint.vertexColors = true;
  const geo = new THREE.LatheGeometry(facePoints.slice().reverse(), segments);
  const colors = new Float32Array(geo.attributes.position.count * 3);
  for (let i = 0; i < colors.length / 3; i++) {
    const t = 1 - (i % 37) / 36;
    const seam = .036 * Math.cos(Math.PI * 2 * Math.floor(i / 37) * 8 / segments);
    const tint = .78 + .19 * t + seam - .19 * Math.exp(-22 * t);
    colors.set([tint * .96, tint * .994, tint], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  part(dish, geo, paint);
  part(dish, new THREE.LatheGeometry(facePoints, segments), k.alloy, 0, -.049, 0);
  ring(dish, k.enamel, RADIUS, .045, 0, edge - .016, 0, segments);
  ring(dish, k.nickel, RADIUS + .026, .019, 0, edge - .033, 0, segments);
  const ribs = detailed ? 16 : 8;
  for (let i = 0; i < ribs; i++) {
    const a = i * TAU / ribs;
    const curve = (offset: number) => pathPoints(13, f => {
      const r = .166 + (RADIUS - .175) * f;
      return [r * Math.cos(a), bowlHeight(r) + offset, r * Math.sin(a)] as XYZ;
    });
    if (detailed) {
      hose(dish, k.nickel, .0051, curve(.003), 22);
      for (const rr of [1.13, 1.626]) {
        const stud = cylinder(dish, k.nickel, .016, .023, rr * Math.cos(a), bowlHeight(rr), rr * Math.sin(a), 8);
        stud.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
          new THREE.Vector3(-rr * Math.cos(a), 2 * FOCUS, -rr * Math.sin(a)).normalize());
      }
    }
    hose(dish, k.nickel, .037, curve(-.06), 25);
  }
  cylinder(dish, k.enamel, .234, .044, 0, .016, 0, 56, .196);
  cylinder(dish, k.nickel, .448, .201, 0, -.135, 0, 48, .393);
  cylinder(dish, k.graphite, .361, .178, 0, -.27, 0, 40);
  if (detailed) {
    ring(dish, k.nickel, 1.132, .005, 0, bowlHeight(1.132) + .001, 0, 112);
    ring(dish, k.alloy, 1.19, .04, 0, bowlHeight(1.19) - .077, 0, 96);
  }

  // Feed horn points into the reflector. Four paired A-frame stays bolt to the rim.
  for (let i = 0; i < 4; i++) {
    const a = TAU * (i + .5) / 4;
    const x = 1.577 * Math.cos(a), z = 1.577 * Math.sin(a);
    const y = bowlHeight(1.577);
    cylinder(dish, k.nickel, .067, .114, x, y, z, 8);
    rod(dish, k.graphite, .021, [x, y + .037, z], [x * .074, FOCUS + .229, z * .074]);
    if (detailed) rod(dish, k.enamel, .009, [x, y + .074, z], [x * .067, FOCUS + .273, z * .067]);
  }
  cylinder(dish, k.nickel, .227, .216, 0, FOCUS + .104, 0, 40, .122);
  cylinder(dish, k.black, .219, .015, 0, FOCUS - .009, 0, 40);
  ring(dish, k.brass, .224, .021, 0, FOCUS, 0);
  cylinder(dish, k.alloy, .156, .119, 0, FOCUS + .249, 0, 40);
  for (let i = 0; i < 4; i++) {
    ring(dish, k.nickel, .179, .013, 0, FOCUS + .193 + .035 * i, 0, 32);
  }
  cylinder(dish, k.enamel, .127, .221, 0, FOCUS + .424, 0);
  cylinder(dish, k.oxide, .132, .039, 0, FOCUS + .477, 0);
  if (detailed) {
    const v = 1.577 / Math.SQRT2;
    hose(dish, k.rubber, .019, [[0, FOCUS + .544, 0], [-.069, FOCUS + .581, v * .09],
      [-.201, FOCUS + .159, v * .204], [-v, bowlHeight(1.577) + .051, v],
      [-1.27, edge + .075, 1.25], [-1.289, edge - .082, 1.238],
      [-1.059, .142, 1.039], [-.285, -.243, .225]], 80);
    anchor(dish, 'focus', 0, FOCUS, 0);
    anchor(dish, 'dish', 1.27, bowlHeight(1.27), 0);
  }
  batch(dish);
  return dish;
}

export function dishMount(parent: THREE.Object3D, k: FinishKit) {
  const bracket = group(parent);
  cylinder(bracket, k.nickel, .335, .278, 0, -1.633, 0, 36, .302);
  cylinder(bracket, k.enamel, .236, .918, 0, -1.113, 0, 40);
  cylinder(bracket, k.graphite, .309, .171, 0, -.708, 0);
  cylinder(bracket, k.alloy, .302, .074, 0, -.599, 0);
  box(bracket, k.enamel, .57, .228, 1.151, 0, -.471, 0, .054);
  for (const s of [-1, 1]) {
    box(bracket, k.enamel, .349, .52, .153, 0, -.212, .492 * s, .069);
    rod(bracket, k.nickel, .221, [0, 0, .43 * s], [0, 0, .617 * s], 32);
    rod(bracket, k.graphite, .162, [0, 0, .617 * s], [0, 0, .726 * s], 32);
    rod(bracket, k.brass, .084, [0, 0, .726 * s], [0, 0, .788 * s], 6);
    for (const x of [-.174, .174]) screw(bracket, k, x, -.355, s * .254, .033);
  }
  box(bracket, k.graphite, .326, .456, .267, -.218, -1.087, .043, .049);
  hose(bracket, k.rubber, .037, [
    [-.103, -.074, .374], [-.438, -.378, .359], [-.468, -.893, .309],
    [-.32, -1.061, .192], [-.296, -1.139, .134],
  ]);
  batch(bracket);
}
