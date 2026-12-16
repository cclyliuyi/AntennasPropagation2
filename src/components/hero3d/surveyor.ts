import * as THREE from 'three';
import { batch, bead, box, cylinder, finish, group, rod, type FinishKit, type XYZ } from './workshop.ts';

/** Clothed 1.7 m observer looking towards the antenna, in a relaxed stance. */
export function surveyor(parent: THREE.Object3D, k: FinishKit) {
  const person = group(parent);
  const cotton = finish(0xb7682d, .02, .87);
  const denim = finish(0x213648, .03, .83);
  const skin = finish(0xb57952, .01, .65);
  const leather = finish(0x362922, .08, .71);
  const fabric = finish(0x704626, .04, .84);
  const torso = group(person);
  torso.rotation.z = -.034;
  cylinder(torso, cotton, .179, .371, 0, 1.127, 0, 28, .211).scale.z = .128;
  cylinder(torso, cotton, .191, .099, 0, .958, 0, 24, .18).scale.z = .133;
  cylinder(torso, fabric, .185, .024, 0, .919, 0, 24).scale.z = .132;
  bead(torso, cotton, .2, 0, 1.299, 0).scale.set(.231, .105, .131);
  bead(torso, denim, .18, 0, .888, -.012).scale.set(.179, .113, .118);
  cylinder(torso, skin, .065, .131, 0, 1.411, .011);
  cylinder(torso, fabric, .107, .091, 0, 1.365, -.006, 24, .077);
  bead(torso, skin, .114, 0, 1.541, .038).scale.set(.09, .125, .105);
  bead(torso, skin, .021, 0, 1.515, .135).scale.set(.017, .025, .021);
  bead(torso, leather, .094, 0, 1.56, .003).scale.set(.093, .101, .094);
  bead(torso, denim, .104, 0, 1.62, .02).scale.set(.107, .076, .118);
  bead(torso, denim, .074, 0, 1.604, .13).scale.set(.098, .013, .098);
  for (const s of [-1, 1]) {
    bead(torso, skin, .022, .089 * s, 1.526, .032).scale.set(.014, .027, .02);
    const hip: XYZ = [.086 * s, .867, 0];
    const knee: XYZ = [.108 * s, .506, .053 + .051 * s];
    const foot: XYZ = [.157 * s, .116, -.042 + .112 * s];
    rod(person, denim, .096, hip, knee, 18, .074);
    bead(person, denim, .075, ...knee);
    rod(person, denim, .075, knee, foot, 18, .063);
    bead(person, denim, .075, foot[0] * .88, .379, knee[2] - .027).scale.set(.071, .108, .071);
    const boot = group(person, foot[0], 0, foot[2]);
    boot.rotation.y = .14 * s;
    box(boot, k.rubber, .126, .035, .251, 0, .023, .043, .015);
    box(boot, leather, .119, .076, .247, 0, .064, .043, .035);
    cylinder(boot, leather, .066, .075, 0, .107, -.013);
    const elbow: XYZ = [.245 * s, 1.033, s > 0 ? .044 : -.018];
    const wrist: XYZ = [.213 * s, s > 0 ? .929 : .792, s > 0 ? .22 : .038];
    bead(torso, cotton, .078, .188 * s, 1.288, 0);
    rod(torso, cotton, .079, [.192 * s, 1.285, 0], elbow, 16, .064);
    bead(torso, cotton, .064, ...elbow);
    rod(torso, cotton, .065, elbow, wrist, 16, .041);
    bead(torso, fabric, .045, ...wrist);
    bead(torso, skin, .053, wrist[0], wrist[1] - .062, wrist[2] + .014).scale.set(.034, .071, .039);
    rod(torso, leather, .028, [.131 * s, 1.375, -.027], [.13 * s, 1.119, -.131]);
  }
  box(torso, fabric, .271, .356, .157, 0, 1.169, -.169, .073);
  box(torso, leather, .201, .142, .094, 0, 1.107, -.242, .042);
  batch(person);
  return person;
}
