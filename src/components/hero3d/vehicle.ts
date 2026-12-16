import * as THREE from 'three';
import {
  TAU, batch, bead, box, contact, finish, group, hose, part, pathPoints, ring, rod,
  type FinishKit, type XYZ,
} from './workshop.ts';

// Stations along the car, in metres. Front is +X. The lower shell and glazed
// upper cabin have their own sections so the belt line stays sharp.
type Section = [x: number, y: number, halfWidth: number, sill: number, sillWidth: number];
function shell(parent: THREE.Object3D, mat: THREE.Material, stations: Section[], roof = false) {
  const contour = roof
    ? [[0, 1], [.68, .972], [.886, .904], [.955, .788], [1, .06], [.989, 0]]
    : [[0, 1], [.63, .989], [.836, .934], [.976, .845], [1, .731], [.983, .355], [.968, .09], [.904, 0]];
  const points: number[] = [], indices: number[] = [];
  const profile = [...contour, ...contour.slice(1).reverse().map(([w, h]) => [-w, h])];
  const n = profile.length;
  for (let i = 0; i < stations.length; i++) {
    const [x, y, w, base, baseW] = stations[i];
    profile.forEach(([u, v]) => points.push(x, base + (y - base) * v, u * (w * v + baseW * (1 - v))));
    if (i === 0) continue;
    for (let j = 0; j < n; j++) {
      const a = (i - 1) * n + j, b = (i - 1) * n + (j + 1) % n;
      indices.push(a, b, a + n, b, b + n, a + n);
    }
  }
  for (let j = 1; j < n - 1; j++) {
    const end = n * (stations.length - 1);
    indices.push(0, j + 1, j, end, end + j, end + j + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return part(parent, g, mat);
}

function wheel(parent: THREE.Object3D, k: FinishKit, x: number, s: number, detailed: boolean) {
  const rim = group(parent, x, .342, s * .824);
  if (s < 0) rim.rotation.y = Math.PI;
  const tire = ring(rim, k.rubber, .266, .077, 0, 0, .021, 48);
  tire.rotation.x = 0;
  tire.scale.z = 1.57;
  rod(rim, k.black, .286, [0, 0, -.076], [0, 0, .097], 40);
  rod(rim, k.nickel, .226, [0, 0, .098], [0, 0, .112], 40);
  rod(rim, k.black, .199, [0, 0, .112], [0, 0, .115], 40);
  ring(rim, k.alloy, .222, .014, 0, 0, .116).rotation.x = 0;
  if (detailed) {
    ring(rim, k.graphite, .272, .006, 0, 0, .143).rotation.x = 0;
    ring(rim, k.nickel, .147, .021, 0, 0, .113).rotation.x = 0;
    box(rim, k.oxide, .049, .13, .031, -.142, 0, .125, .012);
    for (let l = 0; l < 10; l++) {
      const a = TAU * l / 10 + .107;
      rod(rim, k.alloy, .022, [.039 * Math.cos(a), .039 * Math.sin(a), .141],
        [.212 * Math.cos(a + .143), .212 * Math.sin(a + .143), .128], 5, .016);
    }
  }
  rod(rim, k.alloy, .063, [0, 0, .113], [0, 0, .15]);
  rod(rim, k.black, .041, [0, 0, .15], [0, 0, .157]);
  if (detailed) contact(rim, 0, -.34, 0, .769, .57, .9);
}

/** A compact estate car, shared by the electrical-length and urban-channel scenes. */
export function vehicle(parent: THREE.Object3D, k: FinishKit, paintColor = 0x235969, detailed = true) {
  const car = group(parent);
  const paint = new THREE.MeshPhysicalMaterial({ color: paintColor, metalness: .56, roughness: .257,
    clearcoat: .84, clearcoatRoughness: .17 });
  const glazing = new THREE.MeshPhysicalMaterial({color: 0x142838, roughness: .128,
    metalness: .27, clearcoat: .92, clearcoatRoughness: .091});
  const lamp = finish(0xfdecdb, .15, .142);
  lamp.emissive.setHex(0xc7e9ff);
  lamp.emissiveIntensity = .732;
  const tail = finish(0xb91b0d, .38, .24);
  tail.emissive.setHex(0x510400);
  if (detailed) contact(car, 0, .007, 0, 6.04, 2.927, .8);
  shell(car, paint, [
    [-2.151, .832, .735, .262, .733], [-2.087, .984, .847, .199, .853],
    [-1.863, 1.032, .908, .173, .919], [-1.329, 1.047, .939, .175, .942],
    [-.654, 1.021, .936, .168, .923], [.366, .985, .93, .171, .913],
    [.862, .954, .931, .182, .923], [1.306, .915, .951, .191, .942],
    [1.798, .829, .922, .191, .903], [2.043, .754, .855, .217, .868],
    [2.162, .672, .74, .259, .761],
  ]);
  shell(car, glazing, [
    [-2.044, 1.009, .768, .903, .848], [-1.727, 1.409, .738, .943, .85],
    [-1.44, 1.504, .721, .949, .851], [-.88, 1.538, .728, .927, .864],
    [-.166, 1.533, .734, .901, .864], [.143, 1.473, .738, .888, .86],
    [.514, 1.27, .754, .868, .858], [.979, .91, .813, .833, .844],
  ], true);
  shell(car, paint, [
    [-1.918, 1.451, .629, 1.406, .705], [-1.503, 1.536, .672, 1.452, .725],
    [-.963, 1.57, .702, 1.489, .709], [-.183, 1.563, .706, 1.483, .701],
    [.117, 1.517, .702, 1.445, .688], [.218, 1.461, .621, 1.427, .667],
  ]);
  for (const s of [-1, 1]) {
    for (const x of [-1.386, 1.381]) {
      wheel(car, k, x, s, detailed);
      if (!detailed) continue;
      const arch = pathPoints(24, f => [x - .371 * Math.cos(f * Math.PI), .33 + .369 * Math.sin(f * Math.PI), s * .937]);
      hose(car, k.graphite, .031, arch, 26);
      hose(car, paint, .016, arch.map(([x,y,z]) => [x, y + .032, z]), 26);
    }
    const side = (ps: XYZ[]) => ps.map(([x,y,z]) => [x,y,s * z] as XYZ);
    hose(car, paint, .041, side([[-1.969, .952, .86], [-1.759, 1.293, .775], [-1.567, 1.471, .659]]));
    hose(car, paint, .032, side([[.915, .902, .84], [.512, 1.224, .76], [.116, 1.457, .675]]));
    rod(car, k.rubber, .059, [-.359, .892, s * .858], [-.392, 1.478, s * .684]);
    rod(car, k.graphite, .033, [-1.311, .953, s * .854], [-1.076, 1.482, s * .7]);
    hose(car, k.alloy, .015, side([[-1.899, .968, .858], [-.713, .939, .89], [.832, .871, .863]]));
    box(car, k.graphite, 1.98, .114, .062, 0, .194, .923 * s, .019);
    box(car, k.nickel, 1.897, .029, .063, 0, .201, .936 * s, .012);
    box(car, tail, .235, .124, .111, -1.993, .789, s * .839, .037);
    box(car, lamp, .332, .079, .097, 1.93, .671, s * .866, .029);

    if (!detailed) continue;
    for (const x of [-.996, -.128]) {
      box(car, k.graphite, .195, .044, .032, x, .761, s * .934, .014);
      box(car, k.alloy, .156, .026, .039, x, .768, s * .942, .011);
    }
    for (const x of [-.331, .788]) {
      hose(car, k.graphite, .006, side([[x, .885, .885], [x, .783, .934],
        [x - .024, .484, .93], [x - .075, .245, .921]]), 10);
    }
    rod(car, k.black, .028, [.611, .945, s * .827], [.599, 1.008, s * .974]);
    bead(car, paint, .104, .589, 1.028, s * .98).scale.set(.108, .068, .134);
    rod(car, k.graphite, .018, [-1.585, 1.446, .588 * s], [-1.521, 1.526, .588 * s]);
    rod(car, k.graphite, .018, [.01, 1.445, .588 * s], [-.087, 1.526, .588 * s]);
    hose(car, k.alloy, .017, side([[-1.626, 1.469, .588], [-1.485, 1.544, .588],
      [-.793, 1.586, .588], [-.152, 1.544, .588], [-.025, 1.473, .588]]));
    hose(car, k.nickel, .006, side([[.934, .919, .691], [1.513, .86, .603], [2.03, .753, .466]]), 16);
    box(car, lamp, .081, .098, .362, 2.096, .657, s * .647, .03).rotation.y = s * .216;
    box(car, tail, .055, .108, .392, -2.14, .767, s * .585, .014);
  }
  box(car, k.black, .061, .238, 1.198, 2.141, .445, 0, .024);
  for (let i = 0; i < 4; i++) box(car, k.nickel, .029, .015, 1.126, 2.166, .36 + .056 * i, 0);
  box(car, k.enamel, .047, .118, .432, 2.177, .427, 0, .018);
  box(car, k.graphite, .111, .086, 1.511, 2.124, .256, 0, .028);
  box(car, k.graphite, .159, .098, 1.515, -2.126, .297, 0, .026);
  box(car, k.enamel, .046, .131, .433, -2.163, .647, 0, .016);
  batch(car);
  return car;
}
