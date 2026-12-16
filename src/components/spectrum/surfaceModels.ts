import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

type Point = [number, number, number];
type Kind = 'truck' | 'ship' | 'weather' | 'coast';
const tau = Math.PI * 2;
const up = new T.Vector3(0, 1, 0);
const sides = [-1, 1];
const white = 0xf4f6f2, enamel = 0xd8e5e9, alloy = 0x97acba, steel = 0x52677a;
const tire = 0x1a2229, ink = 0x142b40, glass = 0x16435d, blue = 0x0b558f;
const orange = 0xff731d, gold = 0xffbc46, red = 0xda3828;
const origin: Point = [0, 0, 0];
const vertex = new T.Vector3();
const color = new T.Color();
const cube = new T.BoxGeometry();
const tubes = new Map<number, T.CylinderGeometry>();

/** Bake each selectable assembly to a single vertex-coloured mesh. No textures or runtime CSG. */
class Assembly {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  add(g: T.BufferGeometry, paint: number, at: Point, scale?: Point, q?: T.Quaternion) {
    const { position, normal } = g.attributes;
    const base = this.positions.length / 3;
    color.setHex(paint);
    for (let i = 0; i < position.count; i++) {
      vertex.fromBufferAttribute(position, i);
      if (scale) vertex.set(vertex.x * scale[0], vertex.y * scale[1], vertex.z * scale[2]);
      if (q) vertex.applyQuaternion(q);
      this.positions.push(vertex.x + at[0], vertex.y + at[1], vertex.z + at[2]);
      vertex.fromBufferAttribute(normal, i);
      if (scale) vertex.set(vertex.x / scale[0], vertex.y / scale[1], vertex.z / scale[2]).normalize();
      if (q) vertex.applyQuaternion(q);
      this.normals.push(vertex.x, vertex.y, vertex.z);
      this.colors.push(color.r, color.g, color.b);
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) this.indices.push(base + g.index.getX(i));
    } else {
      for (let i = 0; i < position.count; i++) this.indices.push(base + i);
    }
  }

  box(c: number, at: Point, size: Point, bevel = 0, tilt = 0) {
    const q = tilt ? new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), tilt) : undefined;
    if (bevel) this.add(new RoundedBoxGeometry(...size, 1, bevel), c, at, undefined, q);
    else this.add(cube, c, at, size, q);
  }

  rod(c: number, a: Point, b: Point, radius: number, top = radius, n = 6) {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const length = d.length();
    const q = new T.Quaternion().setFromUnitVectors(up, d.normalize());
    if (!tubes.has(n)) tubes.set(n, new T.CylinderGeometry(1, 1, 1, n));
    const tube = top === radius ? tubes.get(n)! : new T.CylinderGeometry(top / radius, 1, 1, n);
    this.add(tube, c, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [radius, length, radius], q);
  }

  ring(c: number, at: Point, r: number, tube: number, n = 32) {
    this.add(new T.TorusGeometry(r, tube, 5, n).rotateX(Math.PI / 2), c, at);
  }

  panel(c: number, a: Point, b: Point, d: Point, e: Point) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...d, ...e], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    this.add(g, c, origin);
  }

  finish(root: T.Group, name: string, at: Point = origin, facing?: Point) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    if (facing) {
      geometry.rotateY(Math.atan2(facing[0], facing[2]));
      geometry.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, new T.Vector3(...facing).normalize()));
    }
    geometry.translate(...at);
    const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({
      vertexColors: true, roughness: .52, metalness: .12, side: T.DoubleSide,
    }));
    mesh.name = name;
    root.add(mesh);
  }
}

/** A circular section of the parent paraboloid. An offset feed sits outside the aperture. */
function dish(root: T.Group, at: Point, facing: Point, r: number, offset = 0) {
  const p = new Assembly();
  const f = r * (offset ? 1.27 : .92);
  const depth = (a: number) => a * a / (4 * f);
  const shear = -offset / (2 * f);
  const shape = new T.Matrix4().makeShear(0, 0, 0, 0, 0, shear);
  const profile = Array.from({ length: 10 }, (_, i) => {
    const a = r * (1 - i / 9);
    return new T.Vector2(a, depth(a));
  });
  p.add(new T.LatheGeometry(profile, 40).applyMatrix4(shape), white, origin);
  p.add(new T.TorusGeometry(r, r * .025, 5, 40).rotateX(Math.PI / 2).applyMatrix4(shape), alloy, [0,depth(r)-r*.014,0]);
  p.rod(steel, [0, -r * .24, 0], [0, -r * (offset ? .094 : .014), 0], r * .18, r * .197, 16);
  const focus: Point = [0, f-depth(offset), offset];
  for (let i = 0; i < 12; i++) {
    const x = r * Math.sin(i * tau / 12), z = r * Math.cos(i * tau / 12);
    const mid: Point = [x*.55,depth(r*.55)+shear*z*.55-r*.094,z*.55];
    p.rod(alloy,[0,-r*.177,0],mid,r*.017);
    p.rod(alloy,mid,[x,depth(r)+shear*z-r*.028,z],r*.017);
    if (offset ? i===0 || i===2 || i===10 : i%3===0) {
      p.rod(steel,[x*.93,depth(r*.93)+shear*z*.93,z*.93],focus,i===0 && offset ? r*.033 : r*.016);
    }
  }
  p.rod(orange,[0,focus[1]*.91,offset*.91],focus,r*.12,r*.069,16);
  p.rod(ink,focus,[0,focus[1]*1.14,offset*1.14],r*.069,r*.069,16);
  p.finish(root, 'antenna-0', at, facing);
}

function truck(root: T.Group) {
  const p = new Assembly();
  // Chassis and axles, with recessed hubs and mudguards.
  p.box(ink, [-.2, .92, 0], [9.35, .54, 1.69]);
  p.box(steel, [-1.46, 1.27, 0], [6.8, .22, 2.51]);
  p.box(steel, [-4.88, .69, 0], [.22, .29, 2.52]);
  const tread = new T.LatheGeometry(
    [[.31, -.2], [.53, -.21], [.61, -.162], [.61, .162], [.53, .21], [.31, .2]].map(([x, y]) => new T.Vector2(x, y)),
    24,
  ).rotateX(Math.PI / 2);
  for (const s of sides) {
    for (const x of [-3.35, -1.91, 3.44]) {
      p.add(tread, tire, [x, .61, s * 1.044]);
      p.rod(alloy, [x, .61, s * .86], [x, .61, s * 1.24], .34, .34, 24);
      p.rod(steel, [x, .61, s * 1.24], [x, .61, s * 1.25], .269, .269, 20);
      p.rod(enamel, [x, .61, s * 1.25], [x, .61, s * 1.31], .142, .129, 12);
      for (let i = 0; i < 8; i++) {
        const a = x + .206 * Math.cos(i * tau / 8), b = .61 + .206 * Math.sin(i * tau / 8);
        p.rod(alloy, [a, b, 1.247 * s], [a, b, 1.278 * s], .029);
      }
      p.add(new T.TorusGeometry(.707, .063, 5, 12, Math.PI), ink, [x, .61, s * 1.23]);
    }
    p.box(steel, [.35, .788, s], [2.7, .68, .49], .09);
    for (const x of [-.63, 1.18]) p.box(ink, [x, .788, s], [.096, .72, .51]);
    p.box(tire, [-4.11, .52, s], [.075, .69, .47]);
    p.box(red, [-5, .73, s * .93], [.035, .1, .41]);
  }

  // Forward-control cab, swept windshield, sun visor, steps and mirrors.
  p.box(white, [3.47, 1.747, 0], [2.66, .932, 2.43], .12);
  p.box(white, [3.2, 2.65, 0], [2.1, 1.21, 2.39], .08);
  p.box(ink, [4.586, 2.69, 0], [.27, 1.155, 2.368], .085, .242);
  p.box(glass, [4.691, 2.71, 0], [.088, .954, 2.196], .04, .242);
  p.box(white, [3.412, 3.311, 0], [2.502, .246, 2.464], .11);
  p.box(blue, [4.484, 3.251, 0], [.522, .093, 2.468], .04);
  p.box(ink, [4.81, 1.626, 0], [.08, 1.03, 1.643], .04);
  for (let i = 0; i < 6; i++) p.box(steel, [4.86, 1.21 + .148 * i, 0], [.058, .057, 1.471]);
  p.box(alloy, [4.875, 1.77, 0], [.08, .25, .417], .025);
  p.box(blue, [4.558, .862, 0], [.887, .878, 2.456], .096);
  p.box(ink, [4.997, .858, 0], [.026, .44, 1.246]);
  p.box(alloy, [4.875, .468, 0], [.29, .12, 2.273], .046);
  for (const s of sides) {
    p.panel(ink, [2.529, 2.117, 1.203 * s], [4.77, 2.117, 1.203 * s], [4.503, 3.219, 1.203 * s], [2.529, 3.219, 1.203 * s]);
    p.panel(glass, [2.641, 2.173, 1.21 * s], [4.644, 2.173, 1.21 * s], [4.389, 3.125, 1.21 * s], [2.641, 3.125, 1.21 * s]);
    p.box(ink, [3.146, 2.65, 1.219 * s], [.079, 1.07, .03]);
    p.box(ink, [2.575, 1.988, 1.22 * s], [.276, .064, .06]);
    p.box(blue, [3.506, 1.566, 1.198 * s], [2.482, .268, .058]);
    p.box(orange, [3.505, 1.77, 1.202 * s], [2.48, .064, .058]);
    p.box(ink, [4.415, 2.771, 1.429 * s], [.224, .659, .236], .068);
    for (const y of [2.34, 3.156]) p.rod(ink, [4.295, y, s * 1.19], [4.415, y, s * 1.472], .033);
    p.box(ink, [4.409, 2.748, s * 1.45], [.064, .85, .065]);
    p.box(white, [4.997, .966, .905 * s], [.065, .216, .446], .027);
    p.box(orange, [4.997, .785, .944 * s], [.053, .071, .356]);
    p.box(blue, [2.495, .95, s * .972], [.667, .69, .445], .057);
    for (const y of [.579, .861, 1.144]) p.box(alloy, [2.497, y, 1.187 * s], [.56, .06, .194]);
    p.box(orange, [3.987, 3.474, .892 * s], [.25, .121, .394], .055);
    p.rod(tire, [4.8, 2.278, s * .804], [4.76, 2.417, s * .12], .021);
  }
  // Equipment box, inspection hatches, ventilation grilles, folding ladder.
  p.box(white, [-1.45, 2.592, 0], [6.834, 2.433, 2.518], .08);
  for (const s of sides) {
    const z = 1.266 * s;
    for (const x of [-4.776, 1.89]) p.box(alloy, [x, 2.574, z], [.073, 2.33, .03]);
    for (const [x, w] of [[-3.575, 1.724], [-1.527, 1.913], [.923, 1.228]]) {
      p.box(alloy, [x, 2.553, z], [w, 2.082, .056]);
      p.box(white, [x, 2.553, z * 1.018], [w - .052, 2.03, .04]);
      p.box(ink, [x + w / 2 - .197, 2.392, z * 1.032], [.162, .084, .03]);
      for (const y of [1.913, 3.223]) p.box(steel, [x - w / 2, y, z * 1.03], [.066, .124, .042]);
      if (x > -3) {
        p.box(ink, [x, 3.03, z * 1.03], [w * .729, .608, .05], .022);
        p.box(glass, [x, 3.03, z * 1.056], [w * .69, .538, .012]);
      } else {
        for (let i = 0; i < 7; i++) p.box(steel, [x, 2.731 + i * .096, z * 1.04], [w * .777, .05, .051]);
      }
    }
    p.box(blue, [-1.46, 1.934, z * 1.043], [6.73, .404, .018]);
    p.box(orange, [-1.46, 2.215, z * 1.043], [6.73, .088, .018]);
    p.box(alloy, [-1.456, 3.74, z], [6.735, .093, .034]);
    p.rod(steel, [-4.674, 3.99, s * 1.175], [1.803, 3.99, s * 1.175], .034);
    for (const x of [-4.652, -2.568, -.153, 1.796]) p.box(steel, [x, 3.886, s * 1.175], [.066, .214, .066]);
    p.box(steel, [-4.979, 2.507, s * .27], [.073, 2.948, .066]);
  }
  for (let i = 0; i < 10; i++) p.box(alloy, [-4.969, 1.179 + .295 * i, 0], [.06, .057, .586]);
  p.box(enamel, [-3.449, 3.981, 0], [1.572, .379, 1.634], .105);
  for (let i = 0; i < 7; i++) p.box(steel, [-3.938 + i * .163, 4.17, 0], [.076, .045, 1.082]);
  p.rod(steel, [-.383, 3.761, 0], [-.383, 4.336, 0], .595, .39, 24);
  p.rod(alloy, [-.383, 4.313, 0], [-.383, 4.907, 0], .272, .228, 16);
  p.rod(ink, [-.383, 4.803, 0], [-.332, 5.05, .11], .224, .186, 16);
  p.finish(root, 'body');
  dish(root, [-.33, 5.242, .343], [.04, .68, .873], 1.235, 1.418);

  const mobile = new Assembly();
  mobile.rod(steel, [3.21, 3.401, 0], [3.21, 3.521, 0], .627, .627, 32);
  mobile.add(new T.SphereGeometry(1, 24, 10, 0, tau, 0, Math.PI / 2), white, [3.21, 3.509, 0], [.61, .348, .61]);
  mobile.finish(root, 'antenna-1');

  const whip = new Assembly();
  whip.rod(ink, [-4.562, 3.797, .949], [-4.562, 4.333, .949], .093, .084, 12);
  whip.rod(orange, [-4.562, 4.258, .949], [-4.562, 4.412, .949], .08);
  whip.rod(alloy, [-4.562, 4.401, .949], [-4.796, 6.804, .949], .045, .023);
  whip.rod(red, [-4.796, 6.804, .949], [-4.812, 6.958, .949], .032);
  whip.finish(root, 'antenna-2');
}

function ship(root: T.Group) {
  const p = new Assembly();
  // Each station along the keel defines the flare, waterline, beam and sheer.
  const stations = [
    [-4.98, -.025, .765, .93, .836], [-4.85, -.024, .84, 1.025, .836],
    [-4.38, 0, .91, 1.083, .86], [-3.6, 0, .958, 1.104, .86],
    [-2.2, 0, .96, 1.104, .87], [0, 0, .964, 1.1, .9],
    [1.14, .056, .916, 1.087, .956], [2, .08, .87, 1.061, 1.058],
    [2.82, .143, .745, .979, 1.193], [3.72, .193, .468, .724, 1.331],
    [4.46, .303, .182, .382, 1.454], [5.02, .4, .005, .009, 1.531],
  ];
  const hull = (i: number, t: number, s: number): Point => {
    const [x, shift, a, b, y] = stations[i];
    return [x - shift * (1 - t), y * t, (a + (b - a) * (1 - (1 - t) ** 2)) * s];
  };
  for (const s of sides) {
    for (let i = 0; i < stations.length - 1; i++) {
      for (const [lo, hi, paint] of [[0,.073,0xbe3926],[.073,.17,ink],[.17,.41,blue],[.41,.81,blue],[.81,.85,white],[.85,1,blue]]) {
        p.panel(paint, hull(i,lo,s), hull(i+1,lo,s), hull(i+1,hi,s), hull(i,hi,s));
        if (i === 0 && s === 1) p.panel(paint, hull(0,lo,-1), hull(0,lo,1), hull(0,hi,1), hull(0,hi,-1));
      }
      const a = hull(i, 1, s), b = hull(i+1, 1, s);
      p.panel(0x45696b, a, b, hull(i+1,1,0), hull(i,1,0));
      if (s===1) p.panel(ink,hull(i,0,1),hull(i+1,0,1),hull(i+1,0,-1),hull(i,0,-1));
      p.rod(enamel, a, b, .027);
      for (const h of [.095,.179]) p.rod(white, [a[0],a[1]+h,a[2]], [b[0],b[1]+h,b[2]], .009, .009, 4);
      const n = Math.ceil((b[0]-a[0])/.336);
      for (let j = 0; j < n; j++) {
        const [x,y,z] = a.map((v,k) => T.MathUtils.lerp(v,b[k],j/n));
        p.box(white, [x,y+.088,z], [.02,.183,.02]);
      }
    }
    for (let i = 0; i < 13; i++) {
      const x = -3.92 + i*.456;
      p.rod(ink, [x,.532,s*1.03], [x,.532,s*1.105], .064, .064, 10);
    }
    for (const x of [-4.7,-4.21,-3.65,-2.86,-1.88]) {
      p.box(ink, [x,.603,s*(x < -4.5 ? 1.06:1.11)], [.108,.435,.078]);
    }
    p.rod(ink, [3.93,.9,s*.453], [4.025,.91,s*.608], .125, .125, 12);
    p.rod(alloy, [3.99,.92,s*.527], [4.028,.91,s*.617], .073, .073, 10);
    // Broad orange slash and a white pinstripe forward of the lab.
    function stripe(t:number, u:number):Point {
      const a = hull(7,t,s), b = hull(8,t,s);
      const pt = a.map((v,i)=>T.MathUtils.lerp(v,b[i],u+.291*t)) as Point;
      pt[2] += s*.011;
      return pt;
    }
    for (const [u,w,c] of [[.018,.414,orange],[.521,.122,white]]) {
      for (const [lo,hi] of [[.17,.41],[.41,.81],[.81,.85],[.85,1]]) {
        p.panel(c,stripe(lo,u),stripe(lo,u+w),stripe(hi,u+w),stripe(hi,u));
      }
    }
  }

  // Terraced lab block. The wheelhouse has outward-slanted windows on all four sides.
  for (const [x, y, length, width] of [[.206,1.154,4.532,1.963],[.424,1.591,3.673,1.713],[.738,2.017,2.592,1.504]]) {
    p.box(white, [x,y,0], [length,.476,width], .043);
    p.box(alloy, [x,y+.24,0], [length+.071,.047,width+.124]);
    for (const s of sides) {
      const z = s*(width/2+.021);
      for (let i = 0; i < Math.floor((length-.231)/.306); i++) {
        const d = x-length/2+.201+i*.306;
        if (i % 5 === 1) {
          p.box(alloy,[d,y,z],[.184,.362,.037]);
          p.box(ink,[d,y+.069,z*1.026],[.112,.125,.012]);
        } else {
          p.box(glass,[d,y+.058,z],[.154,.184,.037]);
        }
      }
      for (const h of [-.176,-.031]) p.box(white,[x,y+h,z+s*.068],[length,.017,.019]);
      for (let i = 0; i * .347 < length; i++) p.box(white, [x-length/2+.086+i*.347,y-.109,z+s*.068], [.018,.215,.018]);
      for (let i = -2; i <= 2; i++) p.box(glass,[x+s*length/2,y+.051,i*.265],[.041,.157,.163]);
    }
  }
  p.box(white, [1.394,2.282,0], [1.543,.165,2.225], .054);
  p.box(ink, [1.419,2.498,0], [1.305,.358,1.852]);
  p.box(white, [1.443,2.73,0], [1.72,.133,2.22], .051);
  p.box(blue, [1.44,2.812,0], [1.662,.048,2.181]);
  for (const s of sides) {
    for (let i=0; i<5; i++) {
      const x = .882 + i*.286;
      p.box(glass, [x,2.523,s*.964], [.289,.295,.058]);
      p.rod(enamel, [x-.143,2.349,s*.964], [x-.143,2.682,s*1.02], .022);
    }
    p.rod(enamel, [2.073,2.339,s*.948], [2.173,2.687,s*1.018], .037);
    for (let i=-3; i<=3; i++) {
      const x = 1.418+s*.701;
      p.box(glass, [x,2.514,i*.269], [.046,.327,.264], 0, -.268*s);
      p.box(white, [x+.02*s,2.514,i*.269-.132], [.053,.336,.023], 0, -.268*s);
    }
    // Enclosed lifeboats, cradles and life rafts.
    const z = s*.995;
    for (const x of [-1.316,-.518]) p.rod(alloy,[x,1.392,z],[x,1.961,.834*s],.034);
    p.add(new T.SphereGeometry(1,16,7),orange,[-.923,1.635,z],[.558,.179,.188]);
    p.box(orange,[-.89,1.773,z],[.541,.154,.269],.055);
    p.box(ink,[-.89,1.797,1.126*s],[.431,.064,.023]);
    for (let i=0; i<3; i++) {
      const x = -.383+.257*i;
      p.rod(enamel,[x,1.962,.714*s],[x,1.962,1.027*s],.114,.114,10);
      p.rod(steel,[x,1.962,.886*s],[x,1.962,.93*s],.116,.116,10);
    }
    // A-frame, winch, scientific sampling gear and working deck.
    p.rod(gold, [-4.135,.858,.785*s], [-4.783,2.166,.717*s], .099,.071);
    p.rod(orange, [-3.66,.86,.763*s], [-4.543,1.66,.736*s], .045);
    p.box(steel, [-4.135,.946,.768*s], [.441,.235,.297]);
    p.rod(ink, [-3.79,1.184,.428*s], [-3.79,1.184,.478*s], .306,.306,14);
    p.box(enamel, [-2.707,1.169,.497*s], [1.041,.612,.757]);
    for (let i=0; i<8; i++) p.box(alloy, [-3.137+.119*i,1.151,.88*s], [.042,.523,.023]);
    p.box(ink, [3.424,1.326,.31*s], [.252,.235,.212]);
    p.box(white, [3.424,1.458,.31*s], [.333,.061,.256]);
  }
  p.rod(gold, [-4.783,2.166,-.827], [-4.783,2.166,.827], .092);
  p.rod(steel, [-3.79,1.184,-.428], [-3.79,1.184,.428], .201,.201,12);
  p.rod(tire, [-3.79,1.366,0], [-4.78,2.166,0], .018);
  p.rod(tire, [-4.78,2.166,0], [-4.78,1.469,0], .018);
  p.rod(orange, [-4.78,1.387,0], [-4.78,1.547,0], .081);
  p.rod(alloy, [4.511,1.419,0], [4.511,2.268,0], .033,.014);
  p.box(white, [4.511,2.276,0], [.059,.094,.062]);
  // Stack, navigation mast and lights.
  p.box(blue, [-.866,2.267,0], [.635,1.043,.805],.087,.142);
  p.box(orange, [-.907,2.588,0], [.647,.113,.82],.026,.142);
  p.box(ink, [-.94,2.756,0], [.683,.188,.837],.039,.142);
  for (const s of sides) {
    p.rod(steel, [-.941,2.771,.19*s], [-.963,2.983,.19*s], .121,.121,14);
    p.rod(ink, [-.965,2.976,.19*s], [-.965,2.998,.19*s], .103,.103,14);
    p.rod(white, [.98,2.834,.33*s], [1.16,3.933,0], .061,.027);
    p.box(s>0?red:0x18d495, [1.213,3.674,.736*s], [.082,.085,.071]);
  }
  p.rod(white, [1.217,2.826,0], [1.217,4.177,0], .094,.042,10);
  for (const y of [3.341,3.613]) p.box(white,[1.217,y,0],[.128,.054,1.572]);
  p.box(white,[1.371,3.401,0],[.294,.091,.176]);
  p.box(enamel,[1.482,3.47,0],[.13,.067,1.196]);
  p.rod(red, [1.217,4.138,0], [1.217,4.217,0], .046);
  p.finish(root, 'body');

  const vhf = new Assembly(), hf = new Assembly();
  for (const s of sides) {
    const sat = new Assembly();
    const z = s > 0 ? .582 : -.351, r = s > 0 ? .266 : .176;
    sat.rod(alloy, [.121,2.232,z],[.121,2.712,z],.105,.079);
    sat.rod(steel, [.121,2.71,z],[.121,2.792,z],r,r,24);
    sat.rod(white, [.121,2.774,z],[.121,2.77+r,z],r,r,24);
    sat.add(new T.SphereGeometry(r,24,8,0,tau,0,Math.PI/2), white, [.121,2.77+r,z]);
    sat.finish(root, s > 0 ? 'antenna-0' : 'antenna-3');
    vhf.rod(white, [1.217,3.63,.61*s],[1.217,4.421,.61*s],.023,.012);
    hf.rod(steel, [-1.59,1.379,.763*s],[-1.59,2.254,.763*s],.05,.043);
    hf.rod(orange, [-1.59,2.217,.763*s],[-1.59,2.368,.763*s],.051);
    hf.rod(white, [-1.59,2.36,.763*s],[-1.807,4.523,.763*s],.031,.014);
  }
  vhf.finish(root, 'antenna-1');
  hf.finish(root, 'antenna-2');
}

// A tapered square lattice with alternating painted bays and diagonal bracing.
function mast(p: Assembly, x: number, z: number, base: number, top: number, width: number, tip: number, bays: number, radius: number) {
  for (let j = 0; j < bays; j++) {
    const c = j % 2 ? white : red;
    const point = (n: number, corner: number): Point => {
      const a = T.MathUtils.lerp(width, tip, n / bays);
      return [x + (corner%3 ? a : -a), T.MathUtils.lerp(base,top,n/bays), z + (corner>1 ? a : -a)];
    };
    for (let k = 0; k < 4; k++) {
      const a = point(j,k), b = point(j+1,k), d = point(j,(k+1)%4), e = point(j+1,(k+1)%4);
      p.rod(c, a,b,radius);
      p.rod(c, b,e,radius*.77);
      p.rod(c, a,e,radius*.46,radius*.46,4);
      p.rod(c, b,d,radius*.46,radius*.46,4);
    }
  }
}

function weather(root: T.Group) {
  const p = new Assembly();
  p.box(steel, [0,.073,0], [3.74,.146,3.74], .053);
  p.box(alloy, [0,.163,0], [3.71,.041,3.71]);
  for (const x of sides) for (const z of sides) p.box(enamel, [x*1.437,.358,z*1.437], [.496,.393,.496]);
  p.rod(enamel, [0,.158,0],[0,6.393,0],.574,.551,16);
  mast(p,0,0,.441,6.252,1.429,.882,5,.099);
  for (const [y,r] of [[1.589,1.419],[3.925,1.214],[6.157,1.574]]) {
    p.box(steel,[0,y,0],[r*2,.118,r*2]);
    p.box(alloy,[0,y+.071,0],[r*2,.024,r*2]);
  }
  for (const s of sides) {
    p.rod(steel,[s*.168,.217,1.566],[s*.168,6.193,1.566],.025);
    for (const z of sides) p.rod(white,[1.03*s,5.388,1.03*z],[1.477*s,6.157,1.477*z],.067);
  }
  for (let i=0; i<29; i++) p.rod(alloy,[-.168,.325+i*.202,1.566],[.168,.325+i*.202,1.566],.018,.018,4);
  p.rod(enamel, [0,6.208,0],[0,6.365,0],2.258,2.258,40);
  p.rod(steel, [0,6.369,0],[0,6.429,0],2.27,2.27,40);
  for (let i=0; i<32; i++) {
    const x = 2.226*Math.cos(tau*i/32), z = 2.226*Math.sin(tau*i/32);
    p.rod(alloy,[x,6.423,z],[x,6.852,z],.021);
    if (i % 8 === 0) p.rod(red,[x,6.846,z],[x,6.971,z],.046);
  }
  for (const y of [6.649,6.852]) p.ring(white, [0,y,0], 2.23, .018);
  // Azimuth drive and elevation yoke.
  p.rod(blue,[0,6.412,0],[0,6.591,0],.832,.832,24);
  p.rod(alloy,[0,6.588,0],[0,6.889,0],.652,.584,24);
  p.rod(steel,[0,6.869,0],[-.221,7.72,-.368],.294,.193,16);
  p.rod(steel,[-.221,7.72,-.368],[-.221,8.061,-.368],.238,.212,16);
  p.rod(ink,[-.221,8.061,-.368],[-.149,8.082,-.21],.194,.171,16);
  p.finish(root, 'body');
  dish(root, [-.076,8.117,-.093], [.199,.425,.91], 1.472);

  // The dome is a separate, removable shell. Omit panels below the platform.
  const dome = new Assembly();
  const shell = new T.IcosahedronGeometry(1.96, 4);
  const {position} = shell.attributes;
  const seams = new Set<string>();
  const pt = (i:number): Point => [position.getX(i),position.getY(i)+8.046,position.getZ(i)];
  for (let i=0; i<position.count; i+=3) {
    const pts = [pt(i),pt(i+1),pt(i+2)];
    if (pts.every(v=>v[1]<6.398)) continue;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pts.flat(),3));
    g.computeVertexNormals();
    dome.add(g, [white,0xe5eef2,0xeef3fa,0xeaf2f6][(i*7)%4], origin);
    pts.forEach((a,j)=>{
      const b = pts[(j+1)%3];
      const id = [a,b].map(v=>v.map(x=>Math.round(x*1e4)).join(',')).sort().join('/');
      if (!seams.has(id)) dome.rod(0xb0c4d2,a,b,.007,.007,3);
      seams.add(id);
    });
  }
  dome.rod(enamel,[0,6.402,0],[0,6.65,0],1.314,1.382,32);
  dome.finish(root,'radome');
}

function coast(root: T.Group) {
  const p = new Assembly();
  p.box(steel,[0,.058,0],[10,.116,3.617],.052);
  p.box(alloy,[0,.133,0],[9.921,.043,3.546]);
  p.box(white,[-.211,1.023,.181],[3.617,1.786,2.331],.043);
  p.box(blue,[-.211,.327,.181],[3.642,.329,2.351]);
  p.box(steel,[-.211,1.926,.181],[3.832,.135,2.527],.048);
  p.box(enamel,[-.211,2.014,.181],[3.551,.046,2.337]);
  for (const s of sides) {
    const z = .181+1.172*s;
    for (const x of [-1.496,-.744]) {
      p.box(steel,[x,1.224,z],[.646,.568,.051]);
      p.box(glass,[x,1.224,z+s*.023],[.582,.503,.042]);
      p.box(enamel,[x,1.224,z+s*.045],[.029,.503,.019]);
    }
    p.box(ink,[.119,.99,z],[.674,1.454,.062]);
    p.box(blue,[.119,.99,z+s*.041],[.61,1.389,.025]);
    p.box(steel,[.119,.213,z+s*.182],[.792,.143,.337]);
    p.box(enamel,[.332,1.01,z+s*.076],[.113,.044,.05]);
    p.box(alloy,[1.046,1.169,z],[.709,.79,.087]);
    for (let j=0;j<8;j++) p.box(steel,[1.046,.87+j*.081,z+s*.063],[.602,.036,.073]);
    p.box(steel,[.117,1.744,z+s*.167],[.941,.049,.402]);
    const x = s*4.216;
    p.box(enamel,[x,.262,0],[1.006,.241,.998],.048);
    mast(p,x,0,.314,6.451,.374,.132,9,.041);
    p.box(steel,[x,6.451,0],[.421,.076,.439]);
    p.rod(white,[x,6.479,0],[x,6.729,0],.037);
    p.rod(red,[x,6.719,0],[x,6.863,0],.069);
    p.box(steel,[x,6.283,0],[.723,.071,.141]);
    p.rod(steel,[x,5.984,0],[x-s*.321,6.283,0],.036);
    p.rod(steel,[x,5.914,0],[x+s*.678,.171,-1.373],.012);
    p.rod(steel,[x,5.914,0],[x+s*.678,.171,1.373],.012);
  }
  p.box(alloy,[-1.255,2.151,.271],[1.278,.25,1.128],.037);
  for (let j=0;j<7;j++) p.box(steel,[-1.769+.174*j,2.276,.271],[.067,.02,.897]);
  p.finish(root,'body');

  const hf = new Assembly(), vhf = new Assembly();
  // Two parallel conductors folded together at their ends. The feed runs to the equipment room.
  for (const s of sides) {
    hf.rod(steel,[s*3.899,6.274,0],[s*3.373,6.169,0],.021);
    for (let i=0;i<4;i++) {
      const x = 3.555+.073*i;
      hf.rod(enamel,[s*x,6.209+i*.013,0],[s*(x+.053),6.218+i*.013,0],.067);
    }
    for (const h of [0,.191]) hf.rod(gold,[0,5.79+h,0],[s*3.437,6.081+h,0],.032);
    hf.rod(gold,[s*3.437,6.081,0],[s*3.437,6.272,0],.036);
  }
  hf.box(ink,[0,5.781,0],[.307,.214,.157],.026);
  hf.box(orange,[0,5.791,0],[.217,.141,.163]);
  hf.rod(ink,[0,5.702,0],[0,2.021,0],.024);
  hf.finish(root,'antenna-0');
  vhf.rod(steel,[1.286,2.016,.766],[1.286,3.71,.766],.059);
  vhf.rod(orange,[1.286,3.676,.766],[1.286,3.896,.766],.072);
  vhf.rod(white,[1.286,3.877,.766],[1.286,4.965,.766],.047,.023);
  vhf.finish(root,'antenna-1');
}

/** Civilian teaching models, y up, nose/bow towards +x. Fine features are exaggerated for readability. */
export function makeSurface(kind: Kind): T.Group {
  const root = new T.Group();
  root.name = kind;
  ({ truck, ship, weather, coast })[kind](root);
  const bounds = new T.Box3().setFromObject(root,true);
  const center = bounds.getCenter(new T.Vector3()).negate();
  const scale = 10 / Math.max(...bounds.getSize(new T.Vector3()).toArray());
  for (const part of root.children) {
    if (part instanceof T.Mesh) part.geometry.translate(...center.toArray()).scale(scale,scale,scale);
  }
  return root;
}
