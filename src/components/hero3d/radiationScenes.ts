import * as THREE from 'three';
import { oscillationMetrics, probeX, transverseField } from '../../utils/heroStagePhysics.ts';
import { type HeroSceneBuilder, type StudioPalette } from './threeRuntime.ts';

const tau = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const FRONT = new THREE.Vector3(0, 0, 1);

function rod(group: THREE.Object3D, r: number, h: number, y: number, mat: THREE.Material, x = 0, z = 0) {
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 48), mat);
  tube.position.set(x, y, z);
  group.add(tube);
  return tube;
}

function bead(group: THREE.Object3D, r: number, mat: THREE.Material) {
  const dot = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), mat);
  group.add(dot);
  return dot;
}

// A continuous filled section with a fine illuminated edge. All field samples
// share one dynamic buffer, including the signed area down to the reference axis.
function wave(group: THREE.Object3D, vertical: boolean, xStart: number, xEnd: number, copper = false) {
  const n = 320;
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array((n + 1) * 4 * 3), 3);
  positions.setUsage(THREE.DynamicDrawUsage);
  const rgba = new THREE.BufferAttribute(new Float32Array((n + 1) * 4 * 4), 4);
  const faces: number[] = [];
  for (let i = 0; i <= n; i++) {
    const k = i * 4;
    if (i < n) {
      for (let j = k; j < k + 3; j++) faces.push(j, j + 1, j + 4, j + 4, j + 1, j + 5);
    }
    [0.06, 0.32, 0.57, 0.94].forEach((alpha, j) => rgba.setXYZW(k+j, 1, 1, 1, alpha));
  }
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', rgba);
  geometry.setIndex(faces);
  const mat = new THREE.MeshBasicMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexColors: true, toneMapped: false,
  });
  mat.forceSinglePass = true;
  const surface = new THREE.Mesh(geometry, mat);
  surface.frustumCulled = false;
  group.add(surface);

  // A slim tubular trace stays legible when viewed edge-on.
  const sides = 6;
  const outline = new THREE.BufferGeometry();
  const edge = new THREE.BufferAttribute(new Float32Array((n + 1) * sides * 3), 3);
  edge.setUsage(THREE.DynamicDrawUsage);
  const indices: number[] = [];
  const cx = Array.from({length: sides}, (_, j) => 0.016 * Math.cos(tau*j/sides));
  const cz = Array.from({length: sides}, (_, j) => 0.016 * Math.sin(tau*j/sides));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i*sides + j, b = i*sides + (j+1)%sides;
      indices.push(a, b, a+sides, b, b+sides, a+sides);
    }
  }
  outline.setAttribute('position', edge);
  outline.setIndex(indices);
  const line = new THREE.Mesh(outline, new THREE.MeshBasicMaterial({side: THREE.DoubleSide, toneMapped: false}));
  line.frustumCulled = false;
  group.add(line);

  const heights = new Float32Array(n + 1);
  const width = (xEnd - xStart) / n;
  const fractions = [0, 0.65, 0.97, 1];
  return (sample: (t: number) => number, light?: boolean) => {
    mat.color.setHex(copper ? (light ? 0xc86525 : 0xff984a) : (light ? 0x078e8d : 0x24cdbc));
    line.material.color.setHex(copper ? (light ? 0xb34d1e : 0xffba72) : (light ? 0x05635e : 0x86fff0));
    for (let i = 0; i <= n; i++) heights[i] = sample(i / n);
    for (let i = 0; i <= n; i++) {
      const x = xStart + i * width, v = heights[i];
      const l = Math.max(i-1,0), r = Math.min(i+1,n);
      const slope = (heights[r] - heights[l]) / ((r-l)*width);
      const scale = 1 / Math.hypot(1, slope);
      for (let j = 0; j < 4; j++) {
        const p = v * fractions[j];
        positions.setXYZ(i*4+j, x, vertical ? p : 0, vertical ? 0 : p);
      }
      for (let j = 0; j < sides; j++) {
        const d = scale*cx[j];
        edge.setXYZ(i*sides+j, x - slope*d, vertical ? v+d : cz[j], vertical ? cz[j] : v+d);
      }
    }
    positions.needsUpdate = edge.needsUpdate = true;
  };
}

function vector(group: THREE.Object3D, axis: THREE.Vector3, mat: THREE.Material, radius = 0.014) {
  const root = new THREE.Group();
  group.add(root);
  const stem = rod(root, radius, 1, 0, mat);
  const head = new THREE.Mesh(new THREE.ConeGeometry(radius * 3.2, 1, 24), mat);
  root.add(head);
  return (x: number, value: number, y = 0, z = 0) => {
    root.position.set(x, y, z);
    root.visible = Math.abs(value) > 0.018;
    root.quaternion.setFromUnitVectors(UP, axis);
    if (value < 0) root.rotateX(Math.PI);
    const len = Math.abs(value), tip = Math.min(len * 0.5, 6 * radius);
    stem.scale.y = len - tip;
    stem.position.y = stem.scale.y / 2;
    head.scale.y = tip;
    head.position.y = len - tip / 2;
  };
}

// Batch the small field arrows into two draws per component. The larger
// probe vectors are independent and keep their own geometry.
function fieldArrows(scene: THREE.Scene, count: number, direction: THREE.Vector3, material: THREE.Material) {
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(.007, .007, 1, 6), material, count);
  const tips = new THREE.InstancedMesh(new THREE.ConeGeometry(.027, 1, 10), material, count);
  const pose = new THREE.Object3D();
  for (const mesh of [stems, tips]) {
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
  }
  return (i: number, x: number, v: number) => {
    pose.position.set(x, 0, 0);
    pose.quaternion.setFromUnitVectors(UP, direction);
    if (v < 0) pose.rotateX(Math.PI);
    const tip = Math.min(Math.abs(v)*.5, .072);
    const shaft = Math.abs(v) - tip;
    pose.translateY(shaft/2);
    pose.scale.set(1, shaft, 1);
    pose.updateMatrix();
    stems.setMatrixAt(i, pose.matrix);
    pose.translateY((shaft+tip)/2);
    pose.scale.set(1, tip, 1);
    pose.updateMatrix();
    tips.setMatrixAt(i, pose.matrix);
    if (i === count-1) stems.instanceMatrix.needsUpdate = tips.instanceMatrix.needsUpdate = true;
  };
}

function baseline(group: THREE.Object3D, start: number, end: number, count: number, mat: THREE.Material) {
  rod(group, .009, end - start, 0, mat, (end + start)/2).rotation.z = Math.PI/2;
  for (let i = 1; i <= count; i++) {
    rod(group, .011, i % 2 === 0 ? .115 : .065, 0, mat, start + (end-start)*i/count);
  }
}

function electron(group: THREE.Object3D, radius: number, palette: StudioPalette) {
  const particle = bead(group, radius, palette.emeraldGlow);
  // Orient the minus sign toward the camera even after rotating the model.
  particle.onBeforeRender = (_renderer, _scene, camera) => {
    particle.quaternion.copy(camera.quaternion);
    particle.updateMatrixWorld(true);
  };
  const minus = new THREE.Mesh(new THREE.BoxGeometry(radius*1.12, radius*.18, .012), palette.ceramic);
  minus.position.z = radius;
  particle.add(minus);
  return particle;
}

// Open a longitudinal window in ONE piece of wire. The charge carriers
// oscillate locally while the transverse disturbance travels away from them.
export const buildCh01Scene: HeroSceneBuilder = (scene, palette) => {
  const source = new THREE.Group();
  source.position.x = -2.8;
  scene.add(source);
  const wire = new THREE.Group();
  source.add(wire);
  const metal = palette.copper.clone();
  metal.side = THREE.DoubleSide;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(.46, .46, 2.55, 64, 1, true, 1.32, tau-2.64), metal);
  wire.add(wall);
  for (const sign of [-1, 1]) {
    rod(wire, .46, .39, sign*1.47, palette.copper);
    rod(wire, .464, .034, sign*1.29, palette.gold);
    rod(wire, .452, .024, sign*1.66, palette.gold);
    rod(wire, .025, 2.56, 0, palette.gold, sign*.445, .115);
    for (let i = 0; i < 3; i++) rod(wire, .462, .009, sign*(1.52+.036*i), palette.gold);
  }
  const carriers = new THREE.Group();
  wire.add(carriers);
  for (let i = -2; i <= 2; i++) {
    for (const sign of [-1, 1]) {
      electron(carriers, .065, palette).position.set(.23*sign, i*.405, .17);
    }
  }
  const center = electron(source, .22, palette);
  const guide = rod(source, .008, 2.03, 0, palette.titanium);
  const current = vector(wire, UP, palette.amberGlow, .036);
  const drift = vector(source, UP, palette.emeraldGlow, .023);
  const left = -2.17, right = 3.5;
  baseline(scene, left, right, 12, palette.titanium);
  const draw = wave(scene, true, left, right);
  const samples = fieldArrows(scene, 18, UP, palette.emeraldGlow);
  const sensor = new THREE.Group();
  sensor.position.x = right;
  scene.add(sensor);
  rod(sensor, .014, 2.95, 0, palette.titanium);
  for (const sign of [-1, 1]) {
    rod(sensor, .045, .115, sign*1.49, palette.gold);
    rod(sensor, .026, .07, sign*1.4, palette.obsidian);
  }
  const mark = bead(sensor, .079, palette.gold);
  let phase = Math.PI * .35;
  const carrier = new THREE.Vector3(), field = new THREE.Vector3(), cursor = new THREE.Vector3();
  const currentTip = new THREE.Vector3();
  return {
    anchor: id => {
      if (id === 'source') return carrier;
      if (id === 'field') return field;
      if (id === 'probe') return cursor;
      if (id === 'current') return currentTip;
    },
    update(_time, dt, mhz, mode, light) {
      const { angularSpeed, delayNs } = oscillationMetrics(mhz);
      phase = (phase + dt * angularSpeed * 3.4e-9) % tau;
      const showWire = mode === 1;
      wire.visible = showWire;
      guide.visible = !showWire;
      const y = (showWire ? .32 : .88) * Math.sin(phase);
      center.position.set(0, y, showWire ? .27 : 0);
      center.scale.setScalar(showWire ? .68 : 1);
      carriers.position.y = y;
      const speed = Math.cos(phase);
      current(-.8, -speed * 1.38, speed * .69);
      drift(.44, speed * .65, y, .38);
      // For a negative charge, the broadside radiation field follows
      // acceleration. Show the waveform at equal gain, omitting 1/r.
      const sample = (t: number) => -1.13 * Math.sin(phase - t * delayNs * 1e-9 * angularSpeed);
      draw(sample, light);
      for (let i = 0; i < 18; i++) {
        const t = (i+1)/19;
        samples(i, left + t*(right-left), sample(t));
      }
      mark.position.y = sample(1);
      carrier.set(source.position.x, y, center.position.z);
      cursor.set(right, mark.position.y, 0);
      currentTip.set(source.position.x-.8, -speed*.69, 0);
      field.set(left + (right-left)*.45, sample(.45), 0);
    },
  };
};

export const buildCh02Scene: HeroSceneBuilder = (scene, palette) => {
  const source = new THREE.Group();
  scene.add(source);
  source.position.x = -3.29;
  rod(source, .087, 1.55, 0, palette.copper);
  for (const s of [-1, 1]) {
    rod(source, .108, .052, .78*s, palette.gold);
    bead(source, .105, palette.copper).position.y = .8*s;
    rod(source, .091, .043, .15*s, palette.obsidian);
  }
  const current = vector(source, UP, palette.amberGlow, .027);
  const left = probeX(.2), right = probeX(16);
  baseline(scene, probeX(0), right, 16, palette.titanium);
  const electric = wave(scene, true, left, right);
  const magnetic = wave(scene, false, left, right, true);
  const probe = new THREE.Group();
  scene.add(probe);
  const guideMat = new THREE.MeshBasicMaterial({ color: 0x839995, transparent: true, opacity: .52 });
  rod(probe, .008, 3.1, 0, guideMat);
  rod(probe, .008, 3.1, 0, guideMat).rotation.x = Math.PI/2;
  bead(probe, .072, palette.obsidian);
  for (const sign of [-1, 1]) {
    rod(probe, .042, .095, sign*1.56, palette.titanium);
    rod(probe, .042, .095, 0, palette.titanium, 0, sign*1.56).rotation.x = Math.PI/2;
  }
  const vecE = vector(probe, UP, palette.emeraldGlow, .026);
  const vecH = vector(probe, FRONT, palette.amberGlow, .026);
  const tipE = bead(probe, .059, palette.cyanGlow);
  const tipH = bead(probe, .059, palette.amberGlow);
  const eAnchor = new THREE.Vector3(), hAnchor = new THREE.Vector3();
  const mobile = new THREE.Vector3();
  const eVectors = fieldArrows(scene, 24, UP, palette.emeraldGlow);
  const hVectors = fieldArrows(scene, 24, FRONT, palette.amberGlow);
  return {
    anchor: id => id === 'e' ? eAnchor : id === 'h' ? hAnchor : id === 'probe' ? mobile : undefined,
    update(time, _dt, kr, _mode, light) {
      const phase = tau * (time * .34 + .1);
      current(-.24, Math.cos(phase), -.5 * Math.cos(phase));
      // Show instantaneous fields with each component divided by its local
      // peak. Exact E/H phase difference is retained even in the near zone.
      const sample = (q: number, isE: boolean) => {
        const f = transverseField(q);
        const im = isE ? f.electricImag : f.magneticImag;
        const angle = phase - q;
        return -1.35 * (f.real*Math.cos(angle) - im*Math.sin(angle)) / Math.hypot(f.real, im);
      };
      electric(t => sample(.2 + 15.8*t, true), light);
      magnetic(t => sample(.2 + 15.8*t, false), light);
      probe.position.x = probeX(kr);
      const e = sample(kr, true), h = sample(kr, false);
      vecE(0, e);
      vecH(0, h);
      tipE.position.y = e;
      tipH.position.z = h;
      mobile.set(probe.position.x,1.56,0);
      eAnchor.set(probeX(12), sample(12,true), 0);
      hAnchor.set(probeX(8.7), 0, sample(8.7,false));
      for (let i = 0; i < 24; i++) {
        const q = 1 + .6*i;
        const x = probeX(q);
        const visible = Math.abs(q-kr) > .18;
        eVectors(i, x, visible ? sample(q, true) : 0);
        hVectors(i, x, visible ? sample(q, false) : 0);
      }
    },
  };
};
