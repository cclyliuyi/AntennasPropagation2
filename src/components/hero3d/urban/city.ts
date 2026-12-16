import * as THREE from 'three';
import { vehicle } from './vehicle.ts';
import {
  TAU, anchor, artwork, batch, box, cylinder, finish, group, part, rod,
  seedRandom, type FinishKit,
} from './workshop.ts';

export const STREET = -1.816;
export const GLASS_Z = -1.40;
export const CENTRE_X = 2.332;
export const LANE = .701;
export const NORTH = .801;
export const SOUTH = 2.132;
export const TRACK = 2 * (SOUTH - NORTH) + LANE * TAU;

/** Constant distance round two straight runs and two semicircular turns. */
export function roadPosition(distance: number) {
  const d = distance % TRACK;
  const span = SOUTH - NORTH;
  const half = LANE * Math.PI;
  if (d < span) return {x: CENTRE_X + LANE, z: NORTH + d, yaw: -Math.PI / 2};
  if (d < span + half) {
    const a = (d - span) / LANE;
    return {x: CENTRE_X + LANE * Math.cos(a), z: SOUTH + LANE * Math.sin(a), yaw: -a - Math.PI / 2};
  }
  if (d < span * 2 + half) return {x: CENTRE_X - LANE, z: SOUTH - (d - span - half), yaw: Math.PI / 2};
  const a = (d - 2 * span - half) / LANE;
  return {x: CENTRE_X - LANE * Math.cos(a), z: NORTH - LANE * Math.sin(a), yaw: Math.PI / 2 - a};
}

function facade(kind: number) {
  const rng = seedRandom(578 + kind);
  const tex = artwork(512, 1024, g => {
    const rows = [7, 8, 10, 14][kind], cols = [6, 5, 8, 7][kind];
    const wall = ['#c4bba7', '#eee7db', '#426679', '#929ea3'][kind];
    const dx = 512 / cols, dy = 1024 / rows;
    g.fillStyle = wall;
    g.fillRect(0, 0, 512, 1024);
    for (let j = 0; j < rows; j++) {
      g.fillStyle = 'rgba(0,18,22,.26)';
      g.fillRect(0, j * dy + 3, 512, 7);
      for (let i = 0; i < cols; i++) {
        const x = dx * i, y = dy * j;
        const inset = kind === 2 ? 3 : kind === 0 ? 13 : 8;
        const top = kind === 2 ? 7 : 22;
        const w = dx - inset * 2, h = dy - top - 8;
        g.fillStyle = '#273436';
        g.fillRect(x + inset, y + top, w, h);
        const glass = g.createLinearGradient(0, y + top, 0, y + dy);
        const light = rng();
        glass.addColorStop(0, j < 3 ? '#9ab7be' : '#708c9c');
        glass.addColorStop(1, light > .63 ? '#18354d' : '#456173');
        g.fillStyle = glass;
        g.fillRect(x + inset + 2, y + top + 8, w - 4, h - 10);
        if (light < .51) {
          g.fillStyle = 'rgba(222,222,202,.57)';
          g.fillRect(x+inset+2, y+top+7, w-4, (h-16)*(.2+.676*rng()));
        }
        g.fillStyle = '#233b48';
        g.fillRect(x + dx / 2, y + top, 3, h);
        g.fillStyle = 'rgba(208,225,219,.6)';
        g.fillRect(x + inset, y + dy - 11, w, 3);
      }
    }
  });
  const mat = finish(0xffffff, kind === 2 ? .527 : .121, kind === 2 ? .248 : .589);
  mat.map = tex;
  const windows = artwork(512, 1024, g => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, 512, 1024);
    const rows = [7, 8, 10, 14][kind], cols = [6, 5, 8, 7][kind];
    const dx = 512 / cols, dy = 1024 / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = i * dx, y = j * dy;
      const inset = (kind === 2 ? 3 : kind === 0 ? 13 : 8) + 2;
      const top = kind === 2 ? 15 : 30;
      const glow = rng();
      if (glow < .576) continue;
      g.fillStyle = glow > .928 ? '#b6d9fa' : glow < .794 ? '#a67a43' : '#ffe4ab';
      g.fillRect(x + inset, y + top, dx - 2*inset, dy - top - 12);
      g.fillStyle = '#000';
      g.fillRect(x + dx/2, y + top, 3, dy - top);
    }
  });
  mat.emissiveMap = windows;
  mat.emissive.setHex(0xffffff);
  mat.emissiveIntensity = 0;
  return mat;
}

function block(parent: THREE.Object3D, k: FinishKit, walls: THREE.MeshStandardMaterial[],
  x: number, z: number, width: number, height: number, depth: number, kind: number) {
  const b = group(parent, x, 0, z);
  const frame = kind === 2 ? k.nickel : k.enamel;
  box(b, walls[kind], width, height, depth, 0, height * .5, 0);
  box(b, frame, width + .041, .071, depth + .04, 0, height + .023, 0, .018);
  box(b, k.nickel, width - .119, .024, depth - .119, 0, height + .061, 0);
  for (const side of [-1, 1]) {
    box(b, frame, .048, .103, depth, side * (width - .048) * .5, height + .087, 0);
    box(b, frame, width, .103, .048, 0, height + .087, side * (depth - .048) * .5);
    for (const dir of [-1, 1]) {
      box(b, frame, .061, height, .061, side * (width * .5 - .022), height * .5, dir * (depth * .5 - .022));
    }
  }
  for (let i = 1; i < 4; i++) {
    box(b, frame, width + .025, .036, depth + .026, 0, i * height * .25, 0);
  }
  box(b, k.enamel, .49, .221, .54, -.167, height + .175, -.191);
  for (let j = 0; j < 2; j++) {
    const zz = -.174 + .384 * j;
    box(b, k.alloy, .209, .134, .287, width * .273, height + .135, zz);
    cylinder(b, k.graphite, .077, .018, width * .273, height + .209, zz, 12);
    cylinder(b, k.alloy, .026, .022, width * .273, height + .212, zz, 12);
  }
  box(b, k.graphite, .343, .421, .017, 0, .202, depth / 2 + .017);
  box(b, k.alloy, .603, .03, .274, 0, .438, depth / 2 + .117);
  box(b, k.graphite, .017, .379, .388, width / 2 + .017, .187, 0);
  box(b, frame, width + .169, .061, depth + .19, 0, .008, 0);
  return b;
}

function trees(parent: THREE.Object3D, k: FinishKit) {
  const rng = seedRandom(9454);
  const leaf = finish(0xffffff, .012, .87);
  const pos: [number, number, number][] = [];
  for (let j = 0; j < 22; j++) {
    const x = -6.7 + .657 * j;
    for (const z of [-.723, 3.493]) {
      if (x < 1.09 || x > 3.556 || z > 3) pos.push([x, z, .689 + .44 * rng()]);
    }
  }
  for (let i = 0; i < 5; i++) {
    pos.push([.661, .072 + i * .523, .83]);
    pos.push([3.911, .078 + i * .564, .909]);
  }
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), leaf, pos.length * 4);
  const matrix = new THREE.Matrix4();
  const shade = new THREE.Color();
  pos.forEach(([x,z,h], index) => {
    cylinder(parent, k.graphite, .027, .355*h, x, .186*h, z, 6, .017);
    for (let j = 0; j < 4; j++) {
      matrix.makeScale(.139*h,.179*h,.126*h).setPosition(x + Math.sin(j*2)*.085, (.345+j*.063)*h, z+Math.cos(j*2)*.081);
      crowns.setMatrixAt(index*4+j,matrix);
      crowns.setColorAt(index*4+j,shade.setHSL(.204+rng()*.063,.34,.055+.089*rng()));
    }
  });
  crowns.castShadow = crowns.receiveShadow = true;
  parent.add(crowns);
}

function streets(district: THREE.Group, k: FinishKit) {
  const asphalt = finish(0x3d454a, .068, .828);
  const roadTexture = artwork(384,384, ctx => {
    const rng = seedRandom(145);
    const pixels = ctx.createImageData(384,384);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const c = Math.round(149 + 106 * rng());
      pixels.data.set([c,c,c,255],i);
    }
    ctx.putImageData(pixels,0,0);
  });
  roadTexture.wrapS = roadTexture.wrapT = THREE.RepeatWrapping;
  roadTexture.repeat.set(14,14);
  asphalt.map = roadTexture;
  const pavement = finish(0x747879, .042, .869);
  const garden = finish(0x577342, .02, .83);
  box(district, asphalt, 43, .059, 43, 0, -.041, 0);
  for (const x of [-3.281, -.37, 5.44]) {
    box(district, pavement, 2.369, .052, 3.605, x, .008, 1.391);
  }
  box(district,pavement,23,.04,2.616,0,.004,-1.958);
  // Boulevard, sidewalks and marked parking bays frame the demonstration road.
  for (const z of [3.568,5.348]) {
    box(district,pavement,27,.081,.739,0,.018,z);
    for (let j=-16;j<=16;j++) {
      box(district,asphalt,.008,.003,.736,j*.579,.061,z);
    }
  }
  const yellow = finish(0xdfa848,.02,.87);
  for (const z of [4.421,4.485]) box(district,yellow,27,.008,.024,0,-.006,z);
  for (let j=-6;j<7;j++) {
    box(district,k.enamel,.015,.015,.953,-3.066+j*.513,.04,2.673);
  }
  for (let j=0;j<8;j++) {
    box(district,k.enamel,.404,.004,.071,.274,-.006,3.999+j*.129);
  }
  const stock = [0x456477,0xe8e1cd,0x253c4e,0x6a5953].map(c => vehicle(district,k,c,false));
  const parked = [[-4.094,2.655],[-3.58,2.655],[-2.042,2.655],[-2.555,2.655],[-.511,2.655],[-5.114,2.655]];
  parked.forEach(([x,z],i) => {
    const car = stock[i] ?? stock[i%stock.length].clone();
    if (i>=stock.length) district.add(car);
    car.position.set(x-.253,.039,z);
    car.rotation.y = Math.PI*.5*(i%3?1:-1);
    car.scale.setScalar(.197);
  });
  for (const x of [-1.22, 3.64]) {
    const car = stock[x<0 ? 1 : 2].clone();
    district.add(car);
    car.scale.setScalar(.196);
    car.position.set(x,-.009,x<0?4.165:4.731);
    car.rotation.y = x<0 ? 0 : Math.PI;
  }
  box(district, garden, .674, .049, SOUTH - NORTH, CENTRE_X, .037, (SOUTH + NORTH) / 2);
  for (const z of [NORTH, SOUTH]) cylinder(district, garden, .337, .048, CENTRE_X, .037, z, 32);
  for (let i = 0; i < 5; i++) {
    const r = LANE + (i - 2) * .185;
    if (i === 1 || i === 3) continue;
    if (i === 2) {
      for (let j = 0; j < 45; j++) {
        const q = roadPosition(TRACK * j / 45);
        box(district, k.enamel, .094, .003, .022, q.x, -.008, q.z).rotation.y = q.yaw;
      }
    } else {
      const width = .019;
      for (const s of [-1, 1]) {
        box(district, k.enamel, width, .005, SOUTH-NORTH, CENTRE_X + s*r, -.008, (NORTH+SOUTH)/2);
        const arc = part(district, new THREE.RingGeometry(r-width/2,r+width/2,40,1,s<0?0:Math.PI,Math.PI),
          k.enamel, CENTRE_X,-.005,s<0?NORTH:SOUTH);
        arc.rotation.x = -Math.PI/2;
      }
    }
  }
  for (const z of [-.566, 3.193]) for (let j = 0; j < 11; j++) {
    box(district, k.enamel, .086, .005, .29, .921 - j*.142, -.006, z);
  }
  const bulb = finish(0xefe9d6, .134, .22);
  bulb.emissive.setHex(0xffc07a);
  const pools = group(district);
  const pool = artwork(128,128, ctx => {
    const g = ctx.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'rgba(255,175,85,.57)');
    g.addColorStop(1,'rgba(224,155,74,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0,0,128,128);
  });
  const glow = new THREE.MeshBasicMaterial({map:pool,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  for (const x of [.96,3.718]) for (const z of [.121, 1.481, 2.781]) {
    cylinder(district, k.nickel, .015, .729, x, .365, z, 8);
    rod(district, k.nickel, .012, [x,.731,z], [x+.106,.813,z], 8);
    box(district, bulb,.152,.035,.063,x+.157,.814,z);
    part(pools,new THREE.PlaneGeometry(1.745,1.634),glow,x+.155,.039,z).rotation.x = -Math.PI/2;
  }
  return (light:boolean) => {
    bulb.emissiveIntensity = light ? .16 : 2.6;
    pools.visible = !light;
  };
}

export function district(scene: THREE.Scene, k: FinishKit) {
  const city = group(scene, 0, STREET);
  const walls = [0,1,2,3].map(facade);
  const rng = seedRandom(7811);
  const distant = group(city);
  for (let i = -8; i <= 8; i++) for (let j = -7; j <= 7; j++) {
    if (j >= -1 && j <= 2 && Math.abs(i) < 4) continue;
    if (i === 0 || j === 0 || (j > 0 && Math.abs(i) < 2)) continue;
    const h = .869 + rng() ** 1.4 * (j < -2 ? 4.615 : 2.84);
    const w = 1.128 + .796 * rng();
    const d = 1.151 + .658 * rng();
    const x = i * 2.26, z = j * 2.146;
    box(distant, walls[Math.floor(rng()*4)], w, h, d, x, .5*h, z);
    box(distant, k.enamel, w+.024,.082,d+.024,x,h,z);
    box(distant, k.nickel, .462,.253,.59, x-.149,h+.153,z);
  }
  batch(distant);
  const centre = group(city);
  const lighting = streets(centre, k);
  trees(centre, k);
  const bs = block(centre,k,walls,-3.328,.511,1.772,1.874,1.536,0);
  const mid = block(centre,k,walls,-.387,1.201,1.512,2.851,2.238,1);
  anchor(mid,'city',.43,2.418,1.128);
  block(centre,k,walls,1.515,-2.161,1.96,3.504,1.413,2);
  // Keep the specular point on this glass façade throughout the drive.
  block(centre,k,walls,-.763,GLASS_Z - .79,2.49,2.68,1.53,2);
  block(centre,k,walls,-4.128,-2.347,1.986,3.316,1.569,2);
  block(centre,k,walls,4.742,-2.544,2.01,2.733,1.929,0);
  block(centre,k,walls,5.961,.497,1.877,1.596,1.767,3);
  block(centre,k,walls,-6.126,.673,1.83,2.317,2.02,1);
  const mast = group(bs,0,1.929,0);
  cylinder(mast,k.nickel,.113,.234,0,.101,0);
  cylinder(mast,k.alloy,.051,1.646,0,.824,0,12,.036);
  cylinder(mast,k.signal,.062,.091,0,1.659,0);
  for (let i = 0; i < 3; i++) {
    const frame = group(mast);
    frame.rotation.y = TAU * i / 3;
    for (const y of [.821,1.364]) rod(frame,k.nickel,.027,[0,y,0],[0,y,.241],10);
    box(frame,k.enamel,.217,.78,.123,0,1.106,.267,.036);
    box(frame,k.paint,.163,.049,.012,0,.81,.33);
    rod(frame,k.black,.016,[0,.746,.258],[0,.119,.071],8);
  }
  anchor(mast,'bs',0,1.227,.272);
  batch(centre);
  const rim = scene.children.filter(o => o instanceof THREE.DirectionalLight)[1] as THREE.DirectionalLight;
  const hemi = scene.children.find(o => o instanceof THREE.HemisphereLight) as THREE.HemisphereLight;
  return (day: boolean) => {
    lighting(day);
    for (const mat of walls) {
      mat.emissiveIntensity = day ? 0 : 1.418;
      mat.color.setHex(day ? 0xffffff : 0x789fc6);
    }
    k.enamel.color.setHex(day ? 0xd4d5cf : 0x698498);
    k.nickel.color.setHex(day ? 0x6e7a83 : 0x455572);
    if (rim) rim.intensity = day ? 1.67 : .57;
    if (hemi) hemi.intensity = day ? .685 : .206;
  };
}
