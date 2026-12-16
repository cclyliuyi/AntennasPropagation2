import * as THREE from 'three';

// One draw call per selectable part. Colour is stored on vertices, so the models
// work offline and do not need texture maps, an environment map or a decoder.
type Point = [number, number, number];
type Profile = [x: number, radius: number, height?: number][];
type AirKind = 'plane' | 'survey' | 'relay' | 'sar' | 'meteo';
type SpaceKind = Exclude<AirKind, 'plane' | 'survey'>;
const TAU = Math.PI * 2;
const WHITE = 0xf1f6fb, STEEL = 0x9aaec1, DARK = 0x263747, GLASS = 0x10273b;
const BLUE = 0x10467f, NAVY = 0x102f59, AMBER = 0xff862f, GOLD = 0xe5ac52;
const lerp = THREE.MathUtils.lerp;

class Part {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  add(color: number, geometry: THREE.BufferGeometry) {
    const offset = this.positions.length / 3;
    const pos = geometry.getAttribute('position');
    if (!geometry.hasAttribute('normal')) geometry.computeVertexNormals();
    const n = geometry.getAttribute('normal');
    const rgb = new THREE.Color(color);
    for (let i = 0; i < pos.count; i++) {
      this.positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      this.normals.push(n.getX(i), n.getY(i), n.getZ(i));
      this.colors.push(rgb.r, rgb.g, rgb.b);
    }
    if (geometry.index) {
      for (const i of geometry.index.array) this.indices.push(offset + i);
    } else {
      for (let i = 0; i < pos.count; i++) this.indices.push(offset + i);
    }
    geometry.dispose();
  }

  mesh(root: THREE.Group, name: string, pivot: Point = [0, 0, 0]) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.translate(-pivot[0], -pivot[1], -pivot[2]);
    const material = new THREE.MeshStandardMaterial({
      vertexColors: true, side: THREE.DoubleSide, metalness: 0.24, roughness: 0.44,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(...pivot);
    root.add(mesh);
    return mesh;
  }

  grid(color: number, nx: number, ny: number, point: (u: number, v: number) => Point) {
    const vertices: number[] = [], indices: number[] = [];
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        vertices.push(...point(i / nx, j / ny));
        if (i === nx || j === ny) continue;
        const a = j * (nx + 1) + i, b = a + nx + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    this.add(color, geometry);
  }

  box(color: number, p: Point, size: Point, rotation: Point = [0, 0, 0]) {
    const g = new THREE.BoxGeometry(...size);
    g.rotateX(rotation[0]).rotateY(rotation[1]).rotateZ(rotation[2]).translate(...p);
    this.add(color, g);
  }

  rod(color: number, a: Point, b: Point, r: number, end = r, sides = 8) {
    const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const g = new THREE.CylinderGeometry(end, r, v.length(), sides);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
    g.applyQuaternion(q).translate((a[0]+b[0])/2, (a[1]+b[1])/2, (a[2]+b[2])/2);
    this.add(color, g);
  }

  // Surface of revolution around the longitudinal (X) axis.
  shell(color: number, profile: Profile, z = 0, steps = 32) {
    this.grid(color, profile.length - 1, steps, (u, v) => {
      const [x, radius, y = 0] = profile[Math.round(u * (profile.length - 1))];
      const a = (v - 0.5) * TAU;
      return [x, y + radius * Math.cos(a), z + radius * Math.sin(a)];
    });
  }
}

function weatherRadar(root: THREE.Group, body: Part) {
  const hood = new Part(), dish = new Part();
  const originY = -0.08;
  const nose: Profile = [
    [4.11, .42, -.078], [4.29, .397, -.085], [4.5, .37, -.09],
    [4.7, .31, -.095], [4.85, .238, -.10], [4.96, .141, -.11], [5, .001, -.115],
  ];
  hood.shell(0xdce5ee, nose);
  hood.shell(0x556375, [[4.11,.42,-.078], [4.11,.392,-.078]]);
  hood.shell(0x8191a1, nose.map(([x,r,y]) => [x, Math.max(0, r-.028), y]));
  hood.mesh(root, 'radome', [4.11, .342, 0]);
  body.rod(DARK, [4.085,-.078,0], [4.105,-.078,0], .42, .42, 40);
  body.rod(0x697b89, [4.106,-.078,0], [4.116,-.078,0], .382, .382, 40);
  body.box(STEEL, [4.106,.317,0], [.063,.059,.182]);
  body.rod(DARK, [4.11,.342,-.1], [4.11,.342,.1], .022);
  for (const s of [-1, 1]) {
    body.box(DARK,[4.19,originY,s*.326], [.134,.125,.042]);
    body.rod(STEEL,[4.23,originY,s*.306], [4.23,originY,s*.352], .049, .049, 12);
  }
  dish.rod(DARK, [4.13,originY,0], [4.26,originY,0], .16, .222, 20);
  dish.rod(STEEL, [4.25,originY,0], [4.303,originY,0], .336, .336, 40);
  dish.rod(0xca863c, [4.303,originY,0], [4.313,originY,0], .317, .317, 40);
  dish.rod(0xffcf76, [4.313,originY,0], [4.317,originY,0], .292, .292, 40);
  // The number and spacing of visible slots are simplified for the close-up.
  for (let j = -6; j <= 6; j++) {
    for (let i = -5; i <= 5; i++) {
      const z = (i + (j % 2) * .5) * .052;
      const y = j * .041;
      if (Math.hypot(y,z) < .276) {
        dish.grid(0x513520, 1, 1, (u,v) => [4.318, originY+y+(u-.5)*.009, z+(v-.5)*.035]);
      }
    }
  }
  for (let i=0; i<16; i++) {
    const y = originY + .304 * Math.sin(i*TAU/16), z = .304 * Math.cos(i*TAU/16);
    dish.rod(DARK, [4.313,y,z], [4.317,y,z], .008,.008,6);
  }
  dish.mesh(root, 'antenna-0', [4.3,originY,0]);
}

function tailAndWings(body: Part, survey: boolean) {
  const finTop = survey ? 1.92 : 2.1;
  function fin(side: number, u: number, v: number, lift = 0): Point {
    const chord = lerp(2.08,.48,v);
    return [
      lerp(-2.53,-4.27,v) - u*chord,
      lerp(.28,finTop,v),
      side * (.012 + Math.sin(u*Math.PI) * .058 * chord + lift),
    ];
  }
  for (const s of [-1,1]) {
    body.grid(survey ? WHITE : BLUE, 12, 1, (u,v) => fin(s, u, v));
    body.grid(AMBER, 10, 1, (u,v) => fin(s, u, .37 + .28*u + .09*v, .006));
    body.grid(survey ? BLUE : WHITE, 10, 1, (u,v) => fin(s, u, .50 + .28*u + .031*v, .006));
    body.grid(NAVY, 1, 1, (u,v) => fin(s, .73+u*.01, v, .007));
    for (const tail of [false,true]) {
      const root = tail ? 0 : .21;
      const end = tail ? 1.78 : 4.65;
      const section = (u: number, v: number, lift = 0): Point => {
        const chord = tail ? lerp(1.12,.36,v) : lerp(2.23,.39,v);
        const leading = tail ? (survey ? -3.72 : -3.04)-v*1.06 : 1.29 - v*2.23;
        const y = tail ? (survey ? 1.84 : .26) + v*.143 : -.18 + v*.4 + v*v*.087;
        return [
          leading - u*chord,
          y + .118*chord*Math.sqrt(u)*(1-u)*Math.sign(lift) + lift,
          s*lerp(root,end,v),
        ];
      };
      for (const sign of [-1,1]) {
        body.grid(tail ? WHITE : 0xcbd7e3, 16, 4, (u,v) => section(u*u, v, sign*.004));
      }
      const panel = (color: number, a: number, b: number, c: number, d: number) => {
        body.grid(color, 6, 4, (u,v) => section(lerp(a,b,u),lerp(c,d,v), .009));
      };
      panel(STEEL,0,.098,0,1);
      panel(0x8496a8,.73,.746,0,1);
      panel(0xa8b9c7,.746,1,0,.78);
      panel(BLUE,.05,.95,.95,1);
      if (!tail) {
        for (const v of [.27,.53,.77]) {
          panel(0x8295ab,.55,1,v,v+.004);
          const [x,y,z] = section(.84,v,-.034);
          body.shell(STEEL, [[x-.49,.012,y], [x-.2,.046,y], [x,.058,y], [x+.24,.014,y]], z, 10);
        }
        body.grid(BLUE,1,1, (u,v) => [-.94-.28*v-u*lerp(.39,.165,v), .307+.48*v, s*(4.65+.14*v)]);
        body.grid(AMBER,1,1, (u,v) => [-1.154-.08*v-u*lerp(.217,.159,v), .67+.12*v, s*(4.756+.035*v)]);
        body.rod(s>0 ? 0x20ba7a : 0xe73636, [-1.275,.792,s*4.79], [-1.174,.792,s*4.79],.023);
      }
    }
  }
  body.grid(BLUE, 12, 1, (u,v) => fin(2*v-1,u,1));
  body.grid(BLUE, 1, 1, (u,v) => fin(2*u-1,0,v));
  body.grid(BLUE, 1, 1, (u,v) => fin(2*u-1,1,v));
}

function engines(body: Part, survey: boolean) {
  for (const s of [-1,1]) {
    const y = survey ? .3 : -.585, z = s*(survey ? .835 : 1.634);
    const scale = survey ? .72 : 1, x = survey ? -2.04 : 1.46;
    const p = (dx:number,dy=0,dz=0):Point => [x+dx*scale,y+dy*scale,z+dz*scale];
    if (survey) {
      body.box(STEEL, [-2.6,.26,.55*s], [.91,.115,.61], [s*.24,0,0]);
    } else {
      body.box(STEEL, [.53,-.18,z], [1.11,.375,.119], [0,0,-.1]);
    }
    const nacelle = (color:number, rings:Profile) =>
      body.shell(color, rings.map(([dx,r]) => [x+scale*dx,r*scale,y]),z,28);
    nacelle(DARK,[[-1.77,.01],[-1.37,.18],[-1.17,.18]]);
    nacelle(STEEL,[[-1.5,.178],[-1.25,.246],[-.83,.263]]);
    nacelle(survey ? WHITE : BLUE,[[-1.17,.274],[-.93,.335],[-.51,.391],[-.19,.384],[-.087,.367]]);
    nacelle(AMBER, [[-.99,.33],[-.94,.337]]);
    nacelle(STEEL,[[-.087,.367],[-.014,.353],[.007,.329],[0,.306],[-.035,.292]]);
    nacelle(DARK,[[-.035,.292],[-.266,.301],[-.268,.002]]);
    for (let i=0; i<20; i++) {
      body.grid(i%2 ? 0x485561 : 0x637786, 2, 2, (u,v) => {
        const r = .057 + u*.24, a = TAU*i/20 - .31*u + .21*v;
        return p(-.215+.064*v, r*Math.sin(a), r*Math.cos(a));
      });
    }
    nacelle(STEEL,[[-.246,.083],[-.152,.081],[-.075,.048],[-.05,.002]]);
  }
}

function cabin(body: Part, survey: boolean) {
  const hull: Profile = [
    [-4.96,.053,.312], [-4.7,.126,.297], [-4.36,.221,.245], [-3.94,.327,.175],
    [-3.38,.425,.094], [-2.74,.5,.034], [-2.32,.532,.006], [-2,.54,0],
    [3,.54,0],[3.27,.539,0], [3.49,.532,-.002], [3.86,.44,-.073],
    [3.99,.428,-.078],[4.106,.42,-.078],
  ];
  body.shell(WHITE, hull, 0, 40);
  body.rod(DARK, [-4.96,.312,0], [-4.95,.312,0], .054);
  if (survey) {
    body.shell(WHITE, [[4.106,.42,-.078], [4.43,.36,-.086], [4.76,.241,-.1], [4.96,.099,-.11], [5,.002,-.112]]);
  }
  // Doors, paint and windows follow the curvature of the pressure shell.
  function crossSection(x: number) {
    const i = hull.findIndex(row => row[0] >= x);
    const [x0,r0,y0=0] = hull[i-1], [x1,r1,y1=0] = hull[i];
    const f = (x-x0)/(x1-x0);
    return [lerp(r0,r1,f),lerp(y0,y1,f)];
  }
  function skin(x: number, y: number, side: number, lift: number): Point {
    const [radius,center] = crossSection(x);
    return [x,y,side*Math.sqrt(Math.max(0,(radius+lift)**2-(y-center)**2))];
  }
  for (const s of [-1,1]) {
    const stripe = (color: number, y: number, h: number) =>
      body.grid(color, 80, 3, (u,v) => {
        const x = lerp(-4.3,4.096,u), curve = Math.max(0,(-x-1.56)/2.74)**2;
        return skin(x,y+curve*.34+h*v,s,.006);
      });
    stripe(survey ? BLUE : NAVY,-.213,.12);
    stripe(AMBER,-.089,.028);
    stripe(survey ? NAVY : BLUE,-.294,.079);
    const oval = (color:number,x:number,y:number,w:number,h:number,lift:number) =>
      body.grid(color,12,2,(u,v) => {
        const a = TAU*u;
        return skin(x+w*v*Math.cos(a),y+h*v*Math.sin(a),s,lift);
      });
    const count = survey ? 7 : 23;
    for (let i=0; i<count; i++) {
      const x = lerp(-1.76,2.413,i/(count-1));
      const w = survey ? .112 : .052, h = survey ? .138 : .077;
      oval(STEEL, x,.102, w+.014,h+.013,.008);
      oval(GLASS,x,.102,w,h,.012);
    }
    for (const x of survey ? [2.82] : [-2.27,2.86]) {
      for (const [color,w,h,lift] of [[STEEL,.295,.57,.009],[WHITE,.264,.546,.013]]) {
        body.grid(color,3,10,(u,v) => skin(x+w*(u-.5),.03+h*(v-.5),s,lift));
      }
      oval(GLASS,x,.129,.044,.055,.018);
      body.grid(DARK,1,1,(u,v) => skin(x-.098+u*.109,.023+v*.015,s,.02));
    }
    // Windshield edges specified on the curved skin as x/angle pairs.
    const edges = [
      [3.035,1.42,3.061,.974], [3.37,1.335,3.326,.817],
      [3.72,1.163,3.479,.705], [3.872,0,3.493,0],
    ];
    for (let i=0; i<3; i++) {
      const left = edges[i], right = edges[i+1];
      for (const [color,pad,lift] of [[STEEL,0,.01],[GLASS,.032,.017]]) {
        body.grid(color,8,5,(u,v) => {
          const t = lerp(pad,1-pad,u), q = lerp(pad,1-pad,v);
          const at = (index:number) => lerp(left[index],right[index],t);
          const x = lerp(at(0),at(2),q), a=lerp(at(1),at(3),q);
          const [r,y] = crossSection(x);
          return [x,y+(r+lift)*Math.cos(a),s*(r+lift)*Math.sin(a)];
        });
      }
    }
  }
}

function surveyPod(root: THREE.Group, body: Part) {
  const pod = new Part();
  body.box(STEEL,[.042,-.594,0],[2.16,.21,.245]);
  body.shell(WHITE,[[-1.66,.013,-.8],[-1.42,.174,-.8],[-1.14,.229,-.8],
    [1.18,.229,-.8],[1.46,.181,-.8],[1.63,.098,-.8],[1.69,.003,-.8]],0,20);
  for (const x of [-1.182,1.182]) body.shell(BLUE, [[x-.04,.234,-.8],[x+.04,.234,-.8]],0,20);
  // Longitudinal side-looking array in a research aircraft belly pod.
  pod.box(DARK,[0,-.878,.19],[2.14,.34,.066],[.4,0,0]);
  for (let i=0; i<9; i++) {
    const x = (i-4)*.23;
    pod.box(GOLD,[x,-.896,.231],[.216,.305,.029],[.4,0,0]);
    for (const y of [-.085,0,.085]) {
      pod.box(0x865523,[x,-.906+y,.255+y*.422],[.17,.044,.008],[.4,0,0]);
    }
  }
  pod.mesh(root,'antenna-0',[0,-.89,.235]);
}

function aircraft(survey: boolean) {
  const root = new THREE.Group(), body = new Part(), blade = new Part(), satcom = new Part();
  cabin(body,survey);
  tailAndWings(body,survey);
  engines(body,survey);
  if (survey) surveyPod(root,body);
  else weatherRadar(root,body);
  body.mesh(root,'airframe');

  blade.box(STEEL,[2.06,.54,0],[.36,.043,.138]);
  for (const s of [-1,1]) {
    blade.grid(BLUE,1,1,(u,v) => [1.924-.043*v+u*lerp(.282,.105,v),.56+.271*v,s*.021]);
    blade.grid(AMBER,1,1,(u,v) => [1.881+.106*u,.819+.023*v,s*.022]);
    blade.grid(STEEL,1,1,(u,v) => [s>0 ? 2.206-.22*v : 1.924-.043*v,.56+.271*v,.021*(2*u-1)]);
  }
  blade.box(AMBER,[1.934,.838,0],[.112,.012,.047]);
  blade.mesh(root,'antenna-1',[2,.678,0]);
  const fairing = new THREE.SphereGeometry(1,26,12);
  satcom.add(0xd8e3ef, fairing.scale(.66,.193,.269).translate(-1.08,.53,0));
  satcom.add(STEEL,new THREE.SphereGeometry(1,24,8).scale(.719,.108,.305).translate(-1.08,.497,0));
  satcom.mesh(root,'antenna-2',[-1.08,.62,0]);
  return root;
}

/** Rotate the whole truss for SAR. The weather satellite has one five-panel wing. */
function solarWings(bus: Part, kind: SpaceKind) {
  const vertical = kind === 'sar';
  const transform = (x:number, y:number, z:number):Point => vertical ? [-y,x,z] : [x,y,z];
  const block = (c:number,x:number,y:number,z:number,w:number,h:number,d:number) =>
    bus.box(c, transform(x,y,z), vertical ? [h,w,d] : [w,h,d]);
  for (const s of kind === 'meteo' ? [-1] : [-1,1]) {
    bus.rod(STEEL,transform(s*.85,0,0),transform(s*1.59,0,0),.1,.1,12);
    bus.rod(GOLD,transform(s*1.11,0,0),transform(s*1.25,0,0),.187,.187,12);
    for (const edge of [-1,1]) {
      bus.rod(STEEL,transform(s*1.29,0,0),transform(s*1.69,edge*.82,0),.031);
    }
    for (let k=0; k<(kind === 'meteo' ? 5 : 3); k++) {
      const x = s*(2.194+1.12*k);
      block(STEEL,x,0,0,1.1,1.766,.071);
      block(NAVY,x,0,-.04,1.051,1.707,.015);
      block(0x607b9f,x,0,.039,1.061,1.707,.019);
      // Individual cells are quads, not separate objects or texture lookups.
      for (let col=0; col<6; col++) {
        for (let row=0; row<14; row++) {
          const cell = [0x102959,0x1b3c75,0x102d66,0x21477f][(row*51+col*13+k)%4];
          bus.grid(cell,1,1,(u,v) => transform(
            x+(col-2.5)*.176+(u-.5)*.16, (row-6.5)*.122+(v-.5)*.113, .052));
        }
      }
      block(0xd4e6ed,x,0,.06,.026,1.726,.015);
      for (const edge of [-1,1]) {
        block(GOLD,x-s*.54,.66*edge,.057,.09,.128,.067);
      }
    }
  }
}

function satelliteBus(bus: Part, kind: SpaceKind) {
  bus.box(0xa26221,[0,0,0],[1.875,1.928,1.406]);
  // Slightly irregular gold insulation, interspersed with radiators and rails.
  for (const s of [-1,1]) {
    for (let i=0; i<8; i++) {
      for (let j=0; j<8; j++) {
        const x = (i-3.5)*.233, y = (j-3.5)*.239;
        const color = [0xe7ab4d,0xecc571,0xf4b947,0xca832c,0xd09836][(i*7+j*13+i*j)%5];
        bus.grid(color,2,2,(u,v) => [
          x+(u-.5)*.233,y+(v-.5)*.239,s*(.71+.043*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)),
        ]);
      }
      bus.box(i%2 ? STEEL : 0xd6e1e6,[.945*s,(i-3.5)*.184,0],[.045,.169,1.25]);
    }
    for (const t of [-1,1]) {
      bus.box(STEEL,[.938*s,0,.716*t],[.056,1.94,.054]);
      bus.box(WHITE,[0,.94*s,.716*t],[1.933,.055,.054]);
      bus.box(DARK,[.956*s,.891*t,0],[.069,.083,1.479]);
    }
    bus.box(DARK,[0,.98*s,0],[1.65,.058,1.189]);
    for (let j=0;j<5;j++) bus.box(0xc3ced3,[(j-2)*.32,1.018*s,0],[.302,.045,1.12]);
    bus.box(DARK,[.512*s,.45,-.753],[.593,.651,.064]);
    for (let j=0;j<4;j++) bus.box(STEEL,[.512*s,.236+j*.146,-.802],[.501,.11,.048]);
    bus.rod(STEEL,[s*.56,-.53,-.743],[s*.56,-.53,-.94],.275,.202,18);
    bus.rod(GLASS,[s*.56,-.53,-.942],[s*.56,-.53,-.954],.172,.172,18);
  }
  solarWings(bus,kind);
}

function reflectors(root: THREE.Group, bus: Part) {
  for (const s of [-1,1]) {
    const dish = new Part();
    const center: Point = [1.159*s,-.573*s,1.122];
    const radius = s>0 ? 1.064 : 1.367;
    const local = (r:number, a:number, dz=0):Point => [
      radius*r*Math.cos(a),radius*r*Math.sin(a),radius*(.265*r*r+dz),
    ];
    bus.rod(STEEL,[.653*s,-.51*s,.68],center,.111);
    bus.rod(STEEL,[.881*s,.139*s,.684],center,.068);
    bus.rod(GOLD,[.812*s,-.812*s,.684],center,.069);
    // Shallow revolved reflectors, feed tripod and rear reinforcing ribs.
    dish.grid(s>0 ? WHITE : 0xdce5ef,10,48,(u,v) => local(u,TAU*v));
    dish.add(s>0 ? STEEL : GOLD,
      new THREE.TorusGeometry(radius,.033,6,48).translate(0,0,.265*radius));
    for (let i=0; i<12; i++) {
      const a = i*TAU/12;
      for (let j=0;j<4;j++) {
        dish.rod(STEEL,local(j/4,a,-.044),local((j+1)/4,a,-.044),.026,.021,5);
      }
      if (i%4===0) dish.rod(DARK, local(.94,a),[0,0,.909*radius],.021,.013,6);
    }
    dish.rod(DARK,[0,0,-.135],[0,0,.03],.221,.159,16);
    dish.rod(GOLD,[0,0,.781*radius],[0,0,.958*radius],.118,.068,16);
    dish.rod(DARK,[0,0,.964*radius],[0,0,1.049*radius],.074,.074,16);
    const panel = dish.mesh(root,s<0 ? 'antenna-0' : 'antenna-1');
    panel.position.set(...center);
    panel.rotation.set(.082*s,.29*s,0);
  }
  const telemetry = new Part();
  telemetry.rod(DARK,[.58,1,-.14],[.58,1.45,-.14],.081,.056,12);
  telemetry.rod(GOLD,[.58,1.45,-.14],[.58,1.882,-.14],.104,.104,12);
  for(let j=0;j<5;j++) {
    const y = 1.48+j*.096;
    telemetry.rod(STEEL,[.58,y,-.14],[.58,y+.022,-.14],.12,.12,12);
  }
  telemetry.mesh(root,'antenna-2',[.58,1.59,-.14]);
}

function imagingArray(root: THREE.Group, bus: Part) {
  const array = new Part(), horn = new Part(), gnss = new Part();
  for (const s of [-1,1]) {
    bus.rod(STEEL,[s*.691,-.29,.718],[s*1.304,-.702,1.061],.075);
    bus.rod(STEEL,[s*.691,-.89,.718],[s*1.304,-.702,1.061],.075);
  }
  const y = -.618;
  for (let k=0;k<10;k++) {
    const x = k-4.5;
    array.box(DARK,[x,y,1.04],[.973,1.162,.149]);
    array.box(0xf1d997,[x,y,1.124],[.937,1.101,.046]);
    for (const s of [-1,1]) {
      array.box(STEEL,[x,y+s*.551,1.16],[.991,.055,.053]);
      array.box(GOLD,[x+s*.458,y,1.153],[.046,1.09,.054]);
      array.rod(STEEL,[x-s*.456,y-.49,.958],[x+s*.456,y+.49,.958],.036,.036,6);
    }
    for (let i=0;i<5;i++) {
      for (let j=0;j<6;j++) {
        const cx=x+(i-2)*.17, cy=y+(j-2.5)*.173;
        array.grid((i+j)%2 ? 0x995614 : 0xb77420,1,1,
          (u,v) => [cx+(u-.5)*.152,cy+(v-.5)*.153,1.15]);
        array.grid(0xe3a74e,1,1,(u,v) => [cx+(u-.5)*.087,cy+(v-.5)*.094,1.154]);
      }
    }
  }
  array.mesh(root,'antenna-0',[0,y,1.11]);
  horn.rod(DARK,[.393,.449,.731],[.393,.449,.995],.139,.126,16);
  horn.rod(WHITE,[.393,.449,.983],[.393,.449,1.291],.133,.342,24);
  horn.rod(0x725332,[.393,.449,1.291],[.393,.449,1.304],.315,.315,24);
  horn.rod(GOLD,[.393,.449,1.304],[.393,.449,1.315],.184,.184,24);
  horn.mesh(root,'antenna-1',[.393,.449,1.13]);
  gnss.box(DARK,[-.508,1.079,.336],[.542,.106,.515]);
  gnss.box(WHITE,[-.508,1.162,.336],[.449,.084,.428]);
  gnss.box(GOLD,[-.508,1.219,.336],[.318,.039,.304]);
  gnss.mesh(root,'antenna-2',[-.508,1.156,.336]);
}

// GOES-R Series Data Book, figure 9-5. The two optical instruments look
// towards Earth (+Z) but are independent of the two communication antennas.
function weatherSatellite(root: THREE.Group, bus: Part) {
  const grb = new Part(), xBand = new Part();
  const lens = (x: number, y: number, r: number, z: number) => {
    bus.box(GOLD,[x,y,.93],[2*r,2*r,.46]);
    bus.rod(DARK,[x,y,1.13],[x,y,z],r,r*.91,24);
    for (const offset of [-.24,-.13,-.03]) {
      bus.rod(STEEL,[x,y,z+offset],[x,y,z+offset+.035],r*.978,r*.978,24);
    }
    bus.rod(0x071721,[x,y,z],[x,y,z+.04],r*.88,r*.82,24);
    bus.rod(0x286385,[x,y,z+.04],[x,y,z+.062],r*.57,r*.48,24);
    bus.rod(0x92daff,[x-r*.18,y+r*.16,z+.062],[x-r*.18,y+r*.16,z+.073],r*.112);
  };
  lens(-.375,.28,.51,1.91);
  lens(.506,-.365,.303,1.64);
  bus.box(STEEL,[.58,.475,.947],[.61,.62,.423]);
  for (let i=0;i<6;i++) bus.box(WHITE,[.58,.226+i*.098,1.17],[.575,.07,.035]);
  // Deployable antenna wing, with the L-band multimode horn on its outer end.
  for (const s of [-1,1]) {
    bus.rod(STEEL,[.93,.785*s,.28],[2.56,.785*s,.28],.055);
    bus.rod(GOLD,[.93,.785*s,-.423],[2.41,.785*s,.28],.042);
    bus.rod(STEEL,[.93,.785*s,.28],[2.56,-.785*s,.28],.041);
    bus.rod(DARK,[2.56,.785*s,.28],[2.56,0,.28],.056);
  }
  bus.box(0xc7842b,[1.956,.163,.34],[1.082,1.18,.15]);
  grb.rod(DARK,[1.96,.17,.394],[1.96,.17,.75],.236,.193,16);
  grb.rod(GOLD,[1.96,.17,.62],[1.96,.17,.78],.247,.247,24);
  const throat = (u:number, v:number, inner:number):Point => {
    const radius = lerp(.178,.603,u) - inner;
    return [1.96+radius*Math.sin(TAU*v),.17+radius*Math.cos(TAU*v),.756+.823*u];
  };
  grb.grid(WHITE,1,32,(u,v) => throat(u,v,0));
  grb.grid(0xa46628,1,32,(u,v) => throat(u,v,.04));
  for (const u of [.31,.92,1]) {
    grb.add(u===1 ? STEEL : GOLD,
      new THREE.TorusGeometry(lerp(.178,.603,u),.032,6,32).translate(1.96,.17,.756+.823*u));
  }
  grb.mesh(root,'antenna-0',[1.96,.17,1.159]);
  // X-band parabolic reflector with an articulated support and feed.
  for (const s of [-1,1]) {
    bus.rod(STEEL,[s*.67,-.95,.38],[.43,-1.806,.366],.071);
  }
  bus.add(DARK,new THREE.SphereGeometry(.24,18,10).translate(.43,-1.806,.366));
  bus.rod(GOLD,[.138,-1.806,.366],[.722,-1.806,.366],.127,.127,16);
  xBand.rod(STEEL,[.43,-1.806,.475],[.43,-1.806,.793],.133,.207,16);
  xBand.grid(WHITE,8,36,(u,v) =>
    [.43+.783*u*Math.cos(TAU*v),-1.806+.783*u*Math.sin(TAU*v),.78+.217*u*u]);
  xBand.add(STEEL,new THREE.TorusGeometry(.783,.028,6,36).translate(.43,-1.806,.997));
  for (let i=0;i<3;i++) {
    const a = TAU*i/3;
    xBand.rod(DARK,[.43+.751*Math.cos(a),-1.806+.751*Math.sin(a),.988],[.43,-1.806,1.515],.019);
  }
  xBand.rod(GOLD,[.43,-1.806,1.397],[.43,-1.806,1.573],.104,.065,16);
  xBand.mesh(root,'antenna-1',[.43,-1.806,.95]);
}

export function makeAir(kind: AirKind): THREE.Group {
  if (kind === 'plane' || kind === 'survey') return aircraft(kind === 'survey');
  const root = new THREE.Group(), bus = new Part();
  satelliteBus(bus,kind);
  if (kind==='sar') imagingArray(root,bus);
  else if (kind==='meteo') weatherSatellite(root,bus);
  else reflectors(root,bus);
  bus.mesh(root,'spacecraft');
  if (kind === 'meteo') {
    for (const part of root.children) part.position.add(new THREE.Vector3(2.32,.77,-.48));
  }
  return root;
}
