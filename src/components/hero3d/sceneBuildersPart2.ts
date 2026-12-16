import * as THREE from 'three';
import {
  ch07MicrostripMetrics,
  ch08XlMimoMetrics,
  ch09FresnelMetrics,
  ch10AtmoMetrics,
  ch11IonoMetrics,
} from '../../utils/heroStagePhysics.ts';
import {
  createObservatoryFloor,
  createParametricPatternSurface,
  type HeroSceneBuilder,
} from './threeRuntime.ts';

import { createBeveledBox, createBrushedRoughnessMap } from '../atlas3d/antennaCraft.ts';
import { buildFlaredHornGeometry } from '../atlas3d/specimenSceneUtils.ts';
import { buildDetailedDish } from '../atlas3d/propagationProps.ts';
import { buildFresnelVolume } from '../atlas3d/propagationFields.ts';
import { zoneMidRadius } from '../atlas3d/propagationGeometry.ts';
import { addForest, addMast, blocks, box, landscape, pathSegment, relief } from './propagationModel.ts';
import { fieldSheet, fieldStroke, instrumentPost, machinedParts } from './instrumentParts.ts';

type Point = [number, number, number];

function part(parent: THREE.Object3D, shape: THREE.BufferGeometry, mat: THREE.Material, ...pos: Point) {
  const mesh = new THREE.Mesh(shape, mat);
  mesh.position.set(...pos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function copies(parent: THREE.Object3D, shape: THREE.BufferGeometry, mat: THREE.Material, points: Point[]) {
  const mesh = new THREE.InstancedMesh(shape, mat, points.length);
  const transform = new THREE.Matrix4();
  points.forEach((p, i) => mesh.setMatrixAt(i, transform.makeTranslation(...p)));
  parent.add(mesh);
  return mesh;
}

// 7. Rectangular patch. The board stays the same size when the laminate changes.
// The copper thickness and the air gaps in the exploded view are exaggerated.
const boardHalfLength = 2.04;
const holes: Point[] = [[-1.79, 0, -1.6], [-1.79, 0, 1.6], [1.79, 0, -1.6], [1.79, 0, 1.6]];
function pcbLayer(height: number) {
  const x = boardHalfLength, z = 1.85, r = 0.13;
  const outline = new THREE.Shape();
  outline.moveTo(-x + r, -z);
  outline.lineTo(x - r, -z);
  outline.quadraticCurveTo(x, -z, x, -z + r);
  outline.lineTo(x, z - r);
  outline.quadraticCurveTo(x, z, x - r, z);
  outline.lineTo(-x + r, z);
  outline.quadraticCurveTo(-x, z, -x, z - r);
  outline.lineTo(-x, -z + r);
  outline.quadraticCurveTo(-x, -z, -x + r, -z);
  for (const [hx, , hz] of holes) {
    const drill = new THREE.Path();
    drill.absarc(hx, hz, 0.092, 0, 2 * Math.PI, true);
    outline.holes.push(drill);
  }
  const bevel = 0.006;
  return new THREE.ExtrudeGeometry(outline, {
    depth: height - 2 * bevel, bevelSegments: 2, bevelSize: bevel, bevelThickness: bevel,
  }).translate(0, 0, -height / 2 + bevel).rotateX(Math.PI / 2);
}

function insetPatch(halfL: number, halfW: number, trace: number) {
  const inset = halfL * 0.48;
  const notch = trace + 0.092;
  const shape = new THREE.Shape([
    [-halfL, -halfW], [halfL, -halfW], [halfL, -notch], [inset, -notch],
    [inset, -trace], [boardHalfLength, -trace], [boardHalfLength, trace], [inset, trace],
    [inset, notch], [halfL, notch], [halfL, halfW], [-halfL, halfW],
  ].map(([x, z]) => new THREE.Vector2(x, z)));
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.017, bevelThickness: 0.0065, bevelSize: 0.006, bevelSegments: 2,
  }).translate(0, 0, -0.0085).rotateX(Math.PI / 2);
}

export const buildCh07Scene: HeroSceneBuilder = (scene, palette) => {
  scene.add(createObservatoryFloor(-2.02, 5.5));
  const ground = new THREE.Group();
  const patch = new THREE.Group();
  scene.add(ground, patch);
  const laminate = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0.1 });
  const foil = palette.copper.clone();
  foil.roughness = 0.48;
  if (typeof document !== 'undefined') {
    foil.roughnessMap = createBrushedRoughnessMap([], 1, 0.6);
    laminate.roughnessMap = createBrushedRoughnessMap([], 1.2, 1.4);
  }
  const plating = palette.gold.clone();
  plating.color.setHex(0xe1ae59);
  plating.roughness = 0.31;

  const back = palette.titanium.clone();
  back.color.setHex(0x607478);
  back.roughness = 0.4;
  part(ground, pcbLayer(0.03), back, 0, 0, 0);
  part(scene, pcbLayer(0.13), laminate, 0, 0, 0);
  copies(scene, new THREE.RingGeometry(0.087, 0.15, 40).rotateX(-Math.PI / 2), plating, holes).position.y = 0.067;
  const lining = plating.clone();
  lining.side = THREE.DoubleSide;
  copies(scene, new THREE.CylinderGeometry(0.086, 0.086, 0.131, 32, 1, true), lining, holes);
  const vias: Point[] = [];
  for (const side of [-1, 1]) {
    for (let row = 0; row < 5; row++) vias.push([1.97 - 0.11 * row, 0.068, side * 0.41]);
  }
  copies(scene, new THREE.CylinderGeometry(0.044, 0.044, 0.009, 20), plating, vias);
  copies(scene, new THREE.CylinderGeometry(0.022, 0.022, 0.011, 16), palette.obsidian, vias);
  copies(scene, createBeveledBox(0.32, 0.012, 0.115, 0.003), plating,
    [[1.88, 0.071, -0.29], [1.88, 0.071, 0.29]]);

  // A socket on the board edge. The centre conductor meets the trace, the
  // outer shield straddles the substrate and contacts the bottom foil.
  const connector = new THREE.Group();
  connector.position.set(boardHalfLength, 0, 0);
  patch.add(connector);
  const sma = machinedParts(connector);
  sma.block([0.11, 0.44, 0.72], [0.064, -0.055, 0], plating, 0.018);
  const profile = [[0.19, 0.11], [0.19, 0.17], [0.17, 0.18]];
  for (let i = 0; i < 7; i++) {
    const x = 0.19 + i * 0.04;
    profile.push([0.191, x], [0.172, x + 0.02]);
  }
  profile.push([0.172, 0.51], [0.16, 0.52], [0.11, 0.52], [0.11, 0.48]);
  const barrel = new THREE.LatheGeometry(profile.map(([r, x]) => new THREE.Vector2(r, x)), 48);
  sma.part(barrel.rotateZ(-Math.PI / 2), plating);
  sma.shaft([0.46, 0, 0], [0.5, 0, 0], 0.11, palette.ceramic, 36);
  sma.shaft([0.494, 0, 0], [0.514, 0, 0], 0.04, plating);
  sma.shaft([0.505, 0, 0], [0.515, 0, 0], 0.022, palette.obsidian);
  sma.shaft([-0.24, 0.026, 0], [0.02, 0.026, 0], 0.033, plating);
  for (const z of [-0.29, 0.29]) {
    for (const y of [0.025, -0.205]) sma.block([0.29, 0.06, 0.085], [-0.13, y, z], plating, 0.01);
  }
  sma.finish();

  // Split the radiating edge on either side of the feed notch. Both families
  // share the same curve, but their normal fields have opposite signs.
  const fringe = new THREE.CubicBezierCurve3(
    new THREE.Vector3(), new THREE.Vector3(0.17, 0.08, 0),
    new THREE.Vector3(0.45, -0.26, 0), new THREE.Vector3(0.45, -1, 0),
  );
  const arcs = new THREE.TubeGeometry(fringe, 36, 0.013, 8, false);
  const positions: Point[] = [-0.88, -0.66, -0.44, 0.44, 0.66, 0.88].map(z => [0, 0, z]);
  const slotEdges = [-1, 1].map(side => {
    const color = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false });
    const edge = new THREE.Group();
    const fibers = copies(edge, arcs, color, positions);
    const tips = copies(edge, new THREE.ConeGeometry(0.037, 0.116, 12), color, positions);
    edge.rotation.y = side > 0 ? 0 : Math.PI;
    scene.add(edge);
    return { side, edge, fibers, tips, color };
  });

  // Normalized broadside pattern of two equivalent slots. The spacing and
  // slot-width factors multiply both polarizations of the elementary slot.
  const pattern = createParametricPatternSurface(72, 40, {
    maxTheta: Math.PI / 2, showPrincipalCuts: false, waveSpeed: 0, opacity: 0.44,
  });
  scene.add(pattern.mesh);
  let lastMode = -1;
  let copper: THREE.Mesh;
  const mid = fringe.getPoint(0.52);
  const tangent = fringe.getTangent(0.52);

  return {
    update(elapsed, _dt, param, mode, isLight) {
      const m = ch07MicrostripMetrics(param, mode);
      const halfL = m.patchLengthMm * 0.032;
      const halfW = m.patchWidthMm * 0.032;
      const y = 0.08 + m.explode;
      patch.position.y = y;
      ground.position.y = -y;

      if (lastMode !== mode) {
        lastMode = mode;
        laminate.color.setHex([0x0a3e32, 0x856845, 0xababaa][mode]);
        const geometry = insetPatch(halfL, halfW, [0.096, 0.156, 0.05][mode]);
        if (!copper) copper = part(patch, geometry, foil, 0, 0, 0);
        else {
          copper.geometry.dispose();
          copper.geometry = geometry;
        }
        const kL = Math.PI / (2 * Math.sqrt(m.epsEff));
        const kW = Math.PI / Math.sqrt(2 * (m.epsR + 1));
        pattern.updateSurface((theta, phi) => {
          const u = Math.sin(theta) * Math.cos(phi);
          const v = Math.sin(theta) * Math.sin(phi);
          const sinc = Math.abs(v) < 1e-6 ? 1 : Math.sin(kW * v) / (kW * v);
          const gain = Math.abs(Math.cos(kL * u) * sinc) * Math.sqrt(Math.max(0, 1 - v * v));
          return { r: 1.65 * gain, norm: gain };
        });
      }
      pattern.mesh.position.y = y + 0.02;
      pattern.mesh.visible = m.explode < 0.36;
      pattern.mat.opacity = 0.54 * Math.max(0, 1 - m.explode / 0.36);

      const span = y * 2 - 0.03;
      const amplitude = Math.cos(2.8 * elapsed);
      const width = 0.34 + 0.66 * Math.sqrt(m.explode);
      for (const { side, edge, fibers, tips, color } of slotEdges) {
        edge.position.set(side * halfL, y - 0.015, 0);
        fibers.scale.set(width, span, halfW);
        tips.scale.z = halfW;
        tips.position.set(width * mid.x, span * mid.y, 0);
        tips.rotation.z = Math.atan2(-width * tangent.x, span * tangent.y) + (side * amplitude < 0 ? Math.PI : 0);
        color.color.setHex(side * amplitude > 0
          ? (isLight ? 0xb9501e : 0xffb066)
          : (isLight ? 0x077c78 : 0x5ce0cc));
        color.opacity = 0.08 + 0.9 * Math.abs(amplitude);
        tips.visible = Math.abs(amplitude) > 0.08 && m.explode > 0.05;
      }
    },
  };
};

// 8. Axially compressed range with an 8 × 8 panel of subarrays. The array's
// phase map follows the readout, independent of the compressed display distance.
export const buildCh08Scene: HeroSceneBuilder = (scene, palette) => {
  scene.add(createObservatoryFloor(-2.12, 5.8));
  const arrayX = -2.45;
  const axisY = 0.2;
  const rangeX = (ratio: number) => -1.1 + (ratio - 0.18) / 1.62 * 4.2;
  const array = new THREE.Group();
  array.position.set(arrayX, axisY, 0);
  scene.add(array);

  // Machined rim, four replaceable carrier panels and ribbed heat sink.
  const carrier = new THREE.MeshStandardMaterial({ color: 0x12403d, roughness: 0.56, metalness: 0.12 });
  const brass = palette.gold.clone();
  brass.color.setHex(0xe7bc78);
  brass.roughness = 0.42;
  part(array, createBeveledBox(0.22, 3.16, 3.16, 0.074), palette.titanium, -0.19, 0, 0);
  part(array, createBeveledBox(0.08, 2.98, 2.98, 0.034), palette.obsidian, -0.06, 0, 0);
  copies(array, createBeveledBox(0.06, 1.38, 1.38), carrier, [
    [-0.03, -0.7, -0.7], [-0.03, -0.7, 0.7], [-0.03, 0.7, -0.7], [-0.03, 0.7, 0.7],
  ]);
  copies(array, createBeveledBox(0.21, 2.88, 0.038, 0.012, 1), palette.obsidian,
    Array.from({ length: 21 }, (_, i) => [-0.4, 0, (i - 10) * 0.136]));
  const bolts: Point[] = [];
  for (const sign of [-1, 1]) {
    for (const p of [-1.46, -0.73, 0, 0.73, 1.46]) {
      bolts.push([-0.071, sign * 1.529, p], [-0.071, p, sign * 1.529]);
    }
  }
  copies(array, new THREE.CylinderGeometry(0.026, 0.033, 0.024, 6).rotateZ(-Math.PI / 2), palette.obsidian, bolts);
  for (const z of [-1.04, 1.04]) {
    const leg = new THREE.Group();
    const parts = machinedParts(leg);
    instrumentPost(parts, palette, -0.19, -2.32, -1.55);
    parts.finish();
    leg.position.z = z;
    array.add(leg);
  }

  const centers: Point[] = [];
  const cells: Point[] = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const y = (row - 3.5) * 0.35;
      const z = (col - 3.5) * 0.35;
      centers.push([0.018, y, z]);
      for (const dy of [-0.074, 0.074]) {
        for (const dz of [-0.074, 0.074]) cells.push([0.009, y + dy, z + dz]);
      }
    }
  }
  copies(array, new THREE.BoxGeometry(0.018, 0.112, 0.112), brass, cells);
  const phaseTiles = copies(array, new THREE.BoxGeometry(0.021, 0.275, 0.275),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.66, depthWrite: false, toneMapped: false }), centers);

  const range = new THREE.Group();
  const users = new THREE.Group();
  scene.add(range, users);
  part(range, createBeveledBox(5.18, 0.18, 0.54, 0.03), palette.obsidian, 1.21, -1.965, 0);
  copies(range, createBeveledBox(0.28, 0.07, 0.62), palette.titanium, [
    [-1.18, -2.085, 0], [3.6, -2.085, 0],
  ]);
  copies(range, new THREE.CylinderGeometry(0.046, 0.046, 5.12, 20).rotateZ(Math.PI / 2),
    palette.titanium, [[1.21, -1.85, -0.142], [1.21, -1.85, 0.142]]);
  const ticks: Point[] = [];
  for (let i = 2; i <= 18; i++) ticks.push([rangeX(i / 10), -1.93, 0.272]);
  copies(range, new THREE.BoxGeometry(0.012, 0.095, 0.008), palette.ceramic, ticks);
  part(range, createBeveledBox(0.06, 0.22, 0.58, 0.012), palette.amberGlow, rangeX(1), -1.96, 0);

  // Receiving probe mounted on a carriage. Its mouth stays at the selected
  // distance and faces back along -X.
  const receiver = new THREE.Group();
  range.add(receiver);
  const probe = machinedParts(receiver);
  probe.block([0.68, 0.14, 0.64], [0.34, -1.78, 0], palette.titanium, 0.03);
  probe.block([0.043, 0.13, 0.05], [0.02, -1.82, 0.324], palette.amberGlow, 0.01);
  instrumentPost(probe, palette, 0.36, -1.71, 0.104);
  const hornMaterial = palette.copper.clone();
  hornMaterial.side = THREE.DoubleSide;
  const horn = buildFlaredHornGeometry(0.21, 0.14, 0.65, 0.48, 0.4).rotateY(-Math.PI / 2);
  part(receiver, horn, hornMaterial, 0.4, axisY, 0);
  probe.block([0.072, 0.3, 0.35], [0.43, axisY, 0], brass, 0.018);
  probe.block([0.03, 0.138, 0.205], [0.39, axisY, 0], palette.obsidian);
  probe.block([0.24, 0.2, 0.27], [0.54, axisY, 0], palette.titanium, 0.018);
  for (const side of [-1, 1]) {
    probe.block([0.03, 0.018, 0.68], [0, axisY + side * 0.24, 0], brass);
    probe.block([0.03, 0.48, 0.018], [0, axisY, side * 0.329], brass);
  }
  probe.shaft([0.65, 0.2, 0], [0.745, 0.2, 0], 0.055, brass, 6);
  probe.pipe([
    [0.728, 0.2, 0], [0.91, 0.14, 0], [0.84, -0.08, 0], [0.47, -0.36, 0],
    [0.47, -1.66, 0], [0.49, -1.73, 0],
  ], 0.016, palette.obsidian, 56);
  probe.finish();

  // Paraxial equal-phase sheets: the aperture edges lead the centre. One
  // displayed spatial period corresponds to 360° of phase. Taper the field
  // window toward the probe, without making a hard boundary at Rayleigh range.
  const paths = [];
  for (const side of [-1, 1]) {
    for (const depth of [-1, 1]) {
      paths.push(0, 1.225 * side, 1.225 * depth, 1, 0.225 * side, 0.31 * depth);
    }
  }
  const pathGeometry = new THREE.BufferGeometry();
  pathGeometry.setAttribute('position', new THREE.Float32BufferAttribute(paths, 3));
  const sightLines = new THREE.LineSegments(pathGeometry,
    new THREE.LineBasicMaterial({ transparent: true, opacity: 0.32, toneMapped: false, depthWrite: false }));
  sightLines.position.set(arrayX + 0.04, axisY, 0);
  range.add(sightLines);

  const sheet = new THREE.PlaneGeometry(2, 2, 32, 32);
  const coords = sheet.attributes.position;
  for (let i = 0; i < coords.count; i++) {
    const y = coords.getY(i), z = coords.getX(i);
    coords.setXYZ(i, (y * y + z * z) / 2, y, z);
  }
  const period = 0.78;
  const fronts = Array.from({ length: Math.ceil((rangeX(1.8) - arrayX) / period) }, () => {
    const field = new THREE.ShaderMaterial({
      uniforms: { fade: { value: 0 }, light: { value: 0 } },
      transparent: true, side: THREE.DoubleSide, depthWrite: false,
      vertexShader: `
        varying vec2 p;
        void main(){
          p = 2. * uv - 1.;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
      fragmentShader: `
        uniform float fade, light;
        varying vec2 p;
        void main(){
          float rho = length(p*p);
          float window = 1. - smoothstep(.48, 1.0, rho);
          float rim = 1. - smoothstep(.01, .04 + fwidth(rho), abs(rho - .72));
          vec3 tint = mix(vec3(.31,.94,.84), vec3(.025,.41,.4), light);
          float crest = exp(-7. * rho);
          gl_FragColor = vec4(tint, fade * window * (.20 + rim*.58 + crest*.46));
        }`,
    });
    const mesh = new THREE.Mesh(sheet, field);
    range.add(mesh);
    return mesh;
  });

  // Three finite-width beams in the multiplexing view. Changing the range
  // moves all terminals and reorients their beams, even while paused.
  const beams = [
    { y: 1.35, z: -1.05, color: 0x008c81 },
    { y: 0.15, z: 0, color: 0xba5d25 },
    { y: -1.02, z: 1.05, color: 0x36779b },
  ].map(({ y, z, color }) => {
    const phone = new THREE.Group();
    phone.rotation.y = 0.27;
    users.add(phone);
    const glass = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.24, roughness: 0.28 });
    part(phone, createBeveledBox(0.34, 0.67, 0.067, 0.03), palette.titanium, 0, 0, 0);
    part(phone, createBeveledBox(0.327, 0.653, 0.045), palette.obsidian, 0, 0, 0.018);
    part(phone, createBeveledBox(0.293, 0.612, 0.014), glass, 0, 0, 0.04);
    part(phone, createBeveledBox(0.103, 0.022, 0.014), palette.obsidian, 0, 0.28, 0.047);
    const beam = createParametricPatternSurface(40, 36, {
      maxTheta: Math.PI / 2, opacity: 0.5, waveSpeed: 0, showPrincipalCuts: false,
    });
    beam.updateSurface(theta => {
      const gain = Math.exp(-11 * theta * theta);
      return { r: gain, norm: gain };
    });
    beam.mesh.position.set(arrayX + 0.04, axisY, 0);
    users.add(beam.mesh);
    const signal = copies(users, new THREE.SphereGeometry(0.032, 12, 8),
      new THREE.MeshBasicMaterial({ color, toneMapped: false }), [[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
    signal.frustumCulled = false;
    return { y, z, phone, beam, signal };
  });

  const amber = new THREE.Color(0xf1b564);
  const turquoise = new THREE.Color(0x119b95);
  const color = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const point = new THREE.Vector3();
  const transform = new THREE.Matrix4();

  return {
    update(elapsed, _dt, param, mode, isLight) {
      const { phaseErrorDeg } = ch08XlMimoMetrics(param, mode);
      const x = rangeX(param);
      const span = x - arrayX - 0.04;
      const phase = elapsed * 2.8 + Math.PI / 2;
      const cycle = (phase / (2 * Math.PI)) % 1;
      range.visible = mode === 0;
      users.visible = mode === 1;
      phaseTiles.visible = mode === 0;

      if (mode === 0) {
        receiver.position.x = x;
        sightLines.scale.x = span;
        sightLines.material.color.setHex(isLight ? 0x136c68 : 0x70dbcd);
        for (let i = 0; i < centers.length; i++) {
          const [, y, z] = centers[i];
          const offset = THREE.MathUtils.degToRad(phaseErrorDeg) * (y * y + z * z) / (2 * 1.225 ** 2);
          color.copy(turquoise).lerp(amber, 0.5 + 0.5 * Math.cos(phase + offset));
          phaseTiles.setColorAt(i, color);
        }
        if (phaseTiles.instanceColor) phaseTiles.instanceColor.needsUpdate = true;

        for (let i = 0; i < fronts.length; i++) {
          const surface = fronts[i];
          const travel = (i + cycle) * period;
          const t = travel / span;
          surface.visible = t < 1;
          if (!surface.visible) continue;
          const aperture = 1.26 - 1.04 * t;
          surface.position.set(x - span + travel, axisY, 0);
          surface.scale.set(period * (phaseErrorDeg / 360) * (1 - t), aperture, aperture);
          surface.material.uniforms.fade.value = Math.min(1, travel * 5, (span - travel) * 5);
          surface.material.uniforms.light.value = isLight ? 1 : 0;
        }
      } else {
        for (const { y, z, phone, beam, signal } of beams) {
          phone.position.set(x, y, z);
          dir.subVectors(phone.position, beam.mesh.position);
          const length = dir.length();
          beam.mesh.scale.setScalar(length * 0.97);
          beam.mesh.quaternion.setFromUnitVectors(up, dir.normalize());
          for (let i = 0; i < signal.count; i++) {
            point.lerpVectors(beam.mesh.position, phone.position, (i + cycle) / signal.count);
            signal.setMatrixAt(i, transform.makeTranslation(point.x, point.y, point.z));
          }
          signal.instanceMatrix.needsUpdate = true;
        }
      }
    },
  };
};

const V = THREE.Vector3;

/* 9. Midpoint clearance on a microwave relay link. */
export const buildCh09Scene: HeroSceneBuilder = (scene, palette) => {
  const center = 0.54, radius = 1.08;
  const tx = new V(-3.45, center, 0), rx = new V(3.45, center, 0);
  const height = (x: number, z: number) => {
    const t = Math.min(1, Math.hypot(Math.abs(x) - 3.63, z));
    const pad = THREE.MathUtils.smoothstep(t, 0.33, 0.95);
    const valley = -1.73 + 0.23 * relief(x, z) + 0.095 * z * z;
    return THREE.MathUtils.lerp(-1.13, valley, pad);
  };
  const ridge = (x: number, z: number) => {
    const hills = Math.min(1, Math.abs(x) * 1.8) * relief(x, z);
    const section = Math.max(0, 1 - Math.abs(x) / 2.44);
    const crest = 1 - 0.29 * z * z;
    return section ** 2.1 * crest * (1 + hills * 0.34);
  };
  const deform = landscape(scene, 8.36, 3.24, -2.04, height, ridge);
  const forest = [];
  for (let i = 0; i < 156; i++) {
    const x = (i % 2 ? 1 : -1) * (2.48 + 1.54 * ((i * 0.61803) % 1));
    const z = ((i * 0.42137) % 1 - 0.5) * 3.06;
    if (Math.hypot(Math.abs(x) - 3.63, z) > 0.41) {
      forest.push({ x, y: height(x, z) - 0.025, z, scale: 0.32 + 0.46 * ((i * 0.384) % 1) });
    }
  }
  addForest(scene, forest);
  for (const side of [-1, 1]) {
    const x = side * 3.63;
    addMast(scene, x, -1.13, 0, 1.77);
    buildDetailedDish(scene, new V(side * 3.58, center, 0), side < 0 ? rx : tx, 1.05, []);
    box(scene, palette.ceramic, x, -1.0, -0.31, 0.3, 0.23, 0.18);
    box(scene, palette.titanium, x, -0.88, -0.31, 0.32, 0.025, 0.2);
  }

  const zone = new THREE.Group();
  zone.position.y = center;
  zone.scale.set(1, radius / zoneMidRadius, radius / zoneMidRadius);
  scene.add(zone);
  const setZone = buildFresnelVolume(zone, new V(tx.x, 0, 0), new V(rx.x, 0, 0), []);
  setZone(0.69);
  const gauge = new THREE.Mesh(new THREE.TorusGeometry(0.6 * radius, 0.012, 8, 80),
    new THREE.MeshBasicMaterial({ color: 0xc67022, toneMapped: false }));
  gauge.rotation.y = Math.PI / 2;
  gauge.position.y = center;
  scene.add(gauge);
  const reference = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([tx, rx]),
    new THREE.LineDashedMaterial({ color: 0x987756, dashSize: 0.095, gapSize: 0.06 }),
  );
  reference.computeLineDistances();
  const ruler = box(scene, palette.gold, 0, center, 0, 0.026, 1, 0.026);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), palette.amberGlow);
  scene.add(reference, tip);
  const first = pathSegment(scene, 0.022), last = pathSegment(scene, 0.022);
  const bend = new V();
  let lastParam = NaN;
  return {
    anchor: (id: string) => id === 'knife' ? tip.position : undefined,
    update(elapsed, _dt, param, _mode, light) {
      if (lastParam !== param) {
        lastParam = param;
        const y = center - param * radius;
        deform(y - height(0, 0));
        tip.position.set(0, y, 0);
        ruler.position.y = (center + y) / 2;
        ruler.scale.y = Math.max(0.001, Math.abs(y - center));
        ruler.visible = Math.abs(param) > 0.01;
        reference.visible = param < 0;
        bend.set(0, Math.max(center, y), 0);
      }
      const { lossDb } = ch09FresnelMetrics(param);
      const color = param >= 0.6 ? (light ? 0x006351 : 0x35efc0) : (light ? 0xbe4719 : 0xff9945);
      const dist = first(tx, bend, elapsed, color);
      last(bend, rx, elapsed, color, 10 ** (-lossDb / 20), dist);
    },
  };
};

/* 10. Slant-path attenuation. A tapered, translucent curtain joins the
 * instantaneous field profile to the propagation axis. */
export const buildCh10Scene: HeroSceneBuilder = (scene, palette) => {
  const station = new V(-2.45, -1.48, 0.15), satellite = new V(2.48, 2.08, -0.15);
  const axis = new V().subVectors(station, satellite).normalize();
  const transverse = new V(-axis.y, axis.x, 0).normalize();
  const terrain = (x: number, z: number) => {
    const pad = THREE.MathUtils.smoothstep(Math.hypot(x - station.x, z - station.z), 0.46, 0.88);
    return -1.93 + pad * (0.22 * relief(x, z) + 0.48 * THREE.MathUtils.smoothstep(-z, 0.25, 1.5));
  };
  landscape(scene, 7.04, 2.9, -2.23, terrain);
  const pines = [];
  for (let i = 0; i < 160; i++) {
    const x = 6.85 * ((i * 0.3461) % 1 - 0.5);
    const z = -1.38 + ((i * 0.6122) % 1) * (i % 5 ? 1.2 : 2.72);
    if (Math.hypot(x - station.x, z - station.z) < 0.71) continue;
    pines.push({ x, z, y: terrain(x, z) - 0.02, scale: 0.36 + ((i * 0.242) % 1) * 0.7 });
  }
  addForest(scene, pines);
  buildDetailedDish(scene, station, satellite, 1.86, []);
  for (const [y, r, h, mat] of [
    [-1.9, 0.34, 0.09, palette.ceramic], [-1.7, 0.125, 0.36, palette.obsidian],
    [-1.77, 0.18, 0.08, palette.titanium], [-1.58, 0.16, 0.045, palette.gold],
  ] as const) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(r, 1.12 * r, h, 28), mat);
    stand.position.set(station.x, y, station.z);
    scene.add(stand);
  }

  const bus = new THREE.Group();
  bus.position.copy(satellite);
  bus.rotation.set(-0.18, -0.34, -0.17);
  scene.add(bus);
  box(bus, palette.gold, 0, 0, 0, 0.57, 0.49, 0.48);
  box(bus, palette.obsidian, 0, 0.265, 0, 0.59, 0.055, 0.5);
  box(bus, palette.ceramic, 0, 0.01, 0.248, 0.45, 0.24, 0.02);
  const fins = blocks(bus, palette.titanium);
  for (let i = 0; i < 8; i++) fins.add(i * 0.056 - 0.194, 0.01, 0.266, 0.013, 0.26, 0.024);
  const cells = blocks(bus, new THREE.MeshStandardMaterial({ color: 0x193958, metalness: 0.36, roughness: 0.27 }));
  for (const side of [-1, 1]) {
    fins.add(side * 0.37, 0, 0, 0.23, 0.056, 0.056);
    for (let panel = 0; panel < 2; panel++) {
      const cx = side * (0.69 + 0.48 * panel);
      fins.add(cx, 0, 0, 0.46, 0.67, 0.034);
      for (let col = 0; col < 4; col++) {
        for (let row = 0; row < 6; row++) {
          cells.add(cx + 0.11 * (col - 1.5), 0.106 * (row - 2.5), 0, 0.099, 0.097, 0.045);
        }
      }
    }
  }
  fins.draw();
  cells.draw();
  buildDetailedDish(scene, satellite.clone().addScaledVector(axis, 0.31), station, 0.94, []);

  // Soft, depth-layered wisps. Billboard size is in scene units, independent
  // of pixel ratio. Their luminance follows altitude within the cloud.
  const cloud = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(2, 2);
  cloud.setIndex(quad.index);
  cloud.setAttribute('position', quad.attributes.position);
  cloud.setAttribute('uv', quad.attributes.uv);
  const tufts: number[] = [];
  for (let i = 1; i <= 540; i++) {
    const x = ((i * 0.618034) % 1) * 3.72 - 2.98;
    const z = Math.sin(i * 11.3) * 0.47;
    const proximity = Math.max(0, 1 - ((x + 1.12) / 1.94) ** 2 - (z / 0.65) ** 2);
    const h = (0.73 + 0.32 * Math.sin(x * 3) + 0.15 * Math.cos(x * 7)) * proximity;
    tufts.push(x, 0.36 + ((i * 0.4271) % 1) * h, z, (0.14 + 0.18 * ((i * 0.131) % 1)) * (0.56 + proximity));
  }
  cloud.instanceCount = tufts.length / 4;
  cloud.setAttribute('tuft', new THREE.InstancedBufferAttribute(new Float32Array(tufts), 4));
  const cloudMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { density: { value: 0 } },
    vertexShader: `
      attribute vec4 tuft;
      varying vec2 coord;
      varying float light;
      void main() {
        coord = position.xy;
        vec4 p = modelViewMatrix * vec4(tuft.xyz, 1.);
        p.xy += position.xy * tuft.w * vec2(1., .72);
        light = smoothstep(.33, 1.22, tuft.y);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform float density;
      varying vec2 coord;
      varying float light;
      void main() {
        float mask = max(0., 1. - dot(coord, coord));
        vec3 rgb = mix(vec3(.072,.121,.148), vec3(.74,.83,.9), light);
        gl_FragColor = vec4(rgb, mask * mask * density);
        #include <colorspace_fragment>
      }`,
  });
  const cloudMesh = new THREE.Mesh(cloud, cloudMat);
  cloudMesh.frustumCulled = false;
  const rainCell = new THREE.Group();
  rainCell.name = 'rain-cell';
  rainCell.add(cloudMesh);
  scene.add(rainCell);

  const N = 460;
  const drops = new THREE.BufferGeometry();
  const fall = new THREE.BufferAttribute(new Float32Array(N * 6), 3);
  drops.setAttribute('position', fall);
  const rain = new THREE.LineSegments(drops, new THREE.LineBasicMaterial({
    color: 0x6497aa, transparent: true, opacity: 0.53, depthWrite: false,
  }));
  rain.frustumCulled = false;
  rainCell.add(rain);

  const source = satellite.clone().addScaledVector(axis, 0.5);
  const receiver = station.clone().addScaledVector(axis, -0.33);
  const startRain = (source.y - 0.36) / (source.y - receiver.y);
  const base = new THREE.Line(new THREE.BufferGeometry().setFromPoints([source, receiver]),
    new THREE.LineDashedMaterial({ color: 0x688b91, dashSize: 0.085, gapSize: 0.065 }));
  base.computeLineDistances();
  scene.add(base);
  const samples = 288;
  const trace = fieldStroke(scene, samples, 0.017, 0x00665f);
  const field = fieldSheet(scene, samples, 0x00665f);
  field.mat.name = 'slant-field';
  const point = new V();

  return {
    update(elapsed, _dt, param, mode, light) {
      // Suppress the last isolated drop while the parameter settles to zero.
      const m = ch10AtmoMetrics(param < 0.1 ? 0 : param, mode);
      const fraction = Math.sqrt(m.rainRate / 100);
      const count = Math.round(N * fraction);
      cloudMat.uniforms.density.value = 0.27 * fraction;
      rainCell.visible = count > 0;
      drops.setDrawRange(0, 2 * count);
      rain.material.color.setHex(light ? 0x316377 : 0x96d9e6);
      for (let i = 0; i < count; i++) {
        const x = ((i * 0.618034) % 1) * 3.55 - 2.9;
        const z = ((i * 0.37123) % 1 - 0.5) * 1.05;
        const t = (elapsed * (0.67 + (i % 9) * 0.035) + i * 0.30117) % 1;
        const y = 0.34 - t * 2.23;
        fall.setXYZ(2 * i, x + 0.1 * t, y, z);
        fall.setXYZ(2 * i + 1, x + 0.1 * t + 0.007, y - 0.089 - 0.012 * (i % 6), z);
      }
      fall.needsUpdate = true;
      trace.mat.color.setHex(light ? 0x00665f : 0x56f8dc);
      field.mat.color.copy(trace.mat.color);
      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const through = Math.max(0, (u - startRain) / (1 - startRain));
        const amplitude = 0.32 * 10 ** (-m.rainAttenDb * through / 20);
        point.lerpVectors(source, receiver, u);
        const offset = amplitude * Math.sin(2 * Math.PI * (8 * u - elapsed * 1.28));
        field.sample(i, point.x, point.y, point.z, transverse.x * offset, transverse.y * offset, transverse.z * offset);
        point.addScaledVector(transverse, offset);
        trace.point(i, point.x, point.y, point.z);
      }
    },
  };
};

/* 11. One-hop ray fan in the same flat, equivalent-height model as the
 * readouts. Vertical and ground distances use different display scales. */
export const buildCh11Scene: HeroSceneBuilder = (scene, palette) => {
  const source = new V(-2.86, -1.44, 0);
  const ground = -1.47;
  const island = (x: number, z: number) => {
    const detail = relief(x, z);
    const inland = 1 - THREE.MathUtils.smoothstep(x + 0.27 * Math.sin(4 * z) + 0.13 * detail, -2.6, -2.05);
    const headland = THREE.MathUtils.smoothstep(x - z + 0.54 * detail, 3.22, 4.16);
    const shore = -0.16 + inland * (0.21 + 0.068 * detail) + headland * (0.34 + 0.12 * detail);
    return ground + THREE.MathUtils.clamp(shore, -0.008, 0.005 + 0.18 * Math.abs(z));
  };
  landscape(scene, 7.5, 2.86, -1.74, island);
  const water = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, daylight: { value: 1 } },
    vertexShader: `
      varying vec2 p;
      void main() {
        p = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float time, daylight;
      varying vec2 p;
      void main() {
        float swell = sin(3.7 * p.x + 4.2 * p.y - time);
        float ripple = sin(12. * p.x - 31. * p.y + 1.9 * swell + time)
                       + .25 * sin(77. * p.y - 12. * p.x - swell)
                       + .18 * cos(36. * p.x + 47. * p.y - 2. * time);
        float crest = smoothstep(1.1, 1.44, ripple);
        float shelf = 1. - smoothstep(-2.45, -.45, p.x + .26 * sin(4. * p.y) + .08 * ripple);
        vec3 sea = mix(vec3(.008, .076, .12), vec3(.021, .34, .31), shelf);
        sea += vec3(.007, .017, .023) * ripple + vec3(.08, .13, .14) * crest;
        gl_FragColor = vec4(sea * (.47 + .53 * daylight), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 2.86).rotateX(-Math.PI / 2), water);
  sea.position.y = ground;
  scene.add(sea);
  const grove = [];
  for (let i = 0; i < 65; i++) {
    const x = -3.68 + (i * 0.2647) % 1;
    const z = -1.32 + ((i * 0.6327) % 1) * 2.65;
    if (x > -3.12 && Math.abs(z) < 0.68) continue;
    grove.push({ x, z, y: island(x, z) - 0.03, scale: 0.24 + 0.32 * ((i * 0.358) % 1) });
  }
  addForest(scene, grove);
  for (const z of [-0.38, 0.38]) {
    addMast(scene, source.x, ground, z, 0.55);
  }
  const curtain = blocks(scene, palette.copper);
  for (let i = 0; i < 4; i++) curtain.add(source.x, source.y + i * 0.099 + 0.081, 0, 0.018, 0.016, 0.76);
  curtain.draw();
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.047, 16, 12), palette.amberGlow);
  light.position.copy(source);
  scene.add(light);

  // The plane represents an *equivalent* reflection height. Fading the edges
  // and adding a soft vertical profile keeps it distinct from a hard mirror.
  const layerMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { tint: { value: new THREE.Color() } },
    vertexShader: `
      varying vec2 p;
      void main() {
        p = 2. * uv - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying vec2 p;
      void main() {
        float fade = (1.-smoothstep(.83, 1., abs(p.x))) * (1.-smoothstep(.54, 1., abs(p.y)));
        float stripe = .5 + .5 * sin(p.x * 12. + p.y * 2. + .5 * cos(7. * p.x));
        float line = exp(-3200. * p.y * p.y);
        gl_FragColor = vec4(tint, fade * (.23 + .13 * stripe + .48 * line));
        #include <colorspace_fragment>
      }`,
  });
  const layer = new THREE.Mesh(new THREE.PlaneGeometry(7.92, 3.6).rotateX(-Math.PI / 2), layerMat);
  scene.add(layer);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(7.92, 0.47), layerMat);
  scene.add(glow);

  const range = box(scene, palette.amberGlow, 0, ground + 0.021, 0.1, 1, 0.026, 0.035);
  const rx = box(scene, palette.ceramic, 0, ground + 0.015, 0, 0.058, 0.044, 0.56);
  const returns = [0, 0.33, 0.67, 1].map(t => ({
    t, up: pathSegment(scene, t ? 0.012 : 0.023),
    down: pathSegment(scene, t ? 0.012 : 0.023),
    apex: new V(), end: new V(),
  }));
  const escape = [0.08, 0.43, 0.83].map(t => ({ t, ray: pathSegment(scene), end: new V() }));
  const highRay = new V();

  return {
    anchor: (id: string) => id === 'skip' ? rx.position : id === 'escape' ? highRay : undefined,
    update(elapsed, _dt, param, mode, isLight) {
      const m = ch11IonoMetrics(param, mode);
      const level = source.y + 0.0072 * m.hmKm;
      layer.position.y = glow.position.y = level;
      layerMat.uniforms.tint.value.setHex(mode === 0 ? 0x29aa9b : 0x697ecc);
      water.uniforms.daylight.value = mode === 0 ? 1 : 0;
      water.uniforms.time.value = elapsed * 0.69;
      const d = 0.00272 * m.skipKm;
      range.visible = rx.visible = d > 0;
      range.position.x = source.x + d * 0.5;
      range.scale.x = d;
      rx.position.x = source.x + d;

      for (const { t, up, down, apex, end } of returns) {
        const x = THREE.MathUtils.lerp(source.x + d, 3.46, t);
        apex.set((x + source.x) / 2, level, 0);
        end.set(x, source.y, 0);
        const color = isLight ? 0x00655e : 0x59f7d6;
        const weight = t === 0 ? 1 : 0.69;
        const distance = up(source, apex, elapsed, color, weight);
        down(apex, end, elapsed, color, weight, distance);
      }
      for (const { t, ray, end } of escape) {
        // At the layer the critical ray has covered exactly half the skip distance.
        const top = 2.14;
        end.set(source.x + t * d * 0.5 * (top - source.y) / (level - source.y), top, 0);
        ray(source, end, elapsed, isLight ? 0xc2551f : 0xffac57, d > 0 ? 0.91 : 0);
      }
      highRay.lerpVectors(source, escape[1].end, 0.9);
    },
  };
};

export { buildCh12Scene } from './urban/urbanChannel.ts';
