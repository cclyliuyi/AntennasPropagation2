import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Fittings } from '../los/hardware';
import { urbanCarPos } from '../propagationGeometry';
import { createContactShadow } from '../specimenSceneUtils';
import type { Disposable } from '../propagationProps';

function buildSculptedSedan(
  resources: Disposable[],
  paintColor = '#c45420',
  scale = 1,
): THREE.Group {
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    roughness: 0.20,
    metalness: 0.52,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#122230',
    roughness: 0.08,
    metalness: 0.45,
    clearcoat: 1.0,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#262e36', roughness: 0.65, metalness: 0.2 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#1b2025', roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#d7dfe6', roughness: 0.22, metalness: 0.9 });
  const headMat = new THREE.MeshBasicMaterial({ color: '#fff8df' });
  const tailMat = new THREE.MeshBasicMaterial({ color: '#f03847' });

  // Lower sculpted body & tapered aerodynamic hood/trunk
  const lowerGeo = new RoundedBoxGeometry(0.68, 0.105, 0.305, 3, 0.036);
  const lower = new THREE.Mesh(lowerGeo, bodyMat);
  lower.position.set(0, 0.098, 0);
  lower.castShadow = true;
  car.add(lower);

  // Dark lower rocker skirt & front air intake grille
  const skirtGeo = new RoundedBoxGeometry(0.64, 0.032, 0.292, 2, 0.01);
  const skirt = new THREE.Mesh(skirtGeo, trimMat);
  skirt.position.set(0, 0.056, 0);
  car.add(skirt);

  // Fastback swept tinted greenhouse cabin (sloped front windshield & rear fastback glass)
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-0.22, 0);
  cabinShape.lineTo(-0.12, 0.095);
  cabinShape.lineTo(0.08, 0.098);
  cabinShape.lineTo(0.21, 0);
  cabinShape.closePath();
  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: 0.226,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.014,
    bevelThickness: 0.016,
  });
  cabinGeo.translate(0, 0, -0.113);
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(-0.025, 0.145, 0);
  cabin.castShadow = true;
  car.add(cabin);

  // Painted roof cap panel + 5G/C-V2X shark-fin antenna
  const roofGeo = new RoundedBoxGeometry(0.22, 0.016, 0.22, 2, 0.006);
  const roof = new THREE.Mesh(roofGeo, bodyMat);
  roof.position.set(-0.04, 0.246, 0);
  car.add(roof);

  const finGeo = new THREE.ConeGeometry(0.013, 0.036, 4);
  const fin = new THREE.Mesh(finGeo, trimMat);
  fin.position.set(-0.11, 0.268, 0);
  fin.rotation.z = 0.25;
  car.add(fin);

  // Side rear-view mirrors
  const mirrorGeo = new RoundedBoxGeometry(0.034, 0.02, 0.036, 1, 0.006);
  for (const mz of [-0.16, 0.16]) {
    const mir = new THREE.Mesh(mirrorGeo, bodyMat);
    mir.position.set(0.11, 0.155, mz);
    car.add(mir);
  }

  // 4 detailed wheels with tires, recessed alloy rims, and hub caps
  const wheelGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.042, 18);
  wheelGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.046, 12);
  rimGeo.rotateX(Math.PI / 2);
  for (const wx of [-0.205, 0.205]) {
    for (const wz of [-0.145, 0.145]) {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.056, wz);
      car.add(w);
      const r = new THREE.Mesh(rimGeo, rimMat);
      r.position.set(wx, 0.056, wz);
      car.add(r);
    }
  }

  // Crisp LED DRL headlights (+X) & continuous full-width taillight bar (-X)
  const headGeo = new THREE.BoxGeometry(0.014, 0.022, 0.068);
  for (const lz of [-0.095, 0.095]) {
    const hl = new THREE.Mesh(headGeo, headMat);
    hl.position.set(0.34, 0.112, lz);
    car.add(hl);
  }
  const tailGeo = new THREE.BoxGeometry(0.014, 0.018, 0.245);
  const tl = new THREE.Mesh(tailGeo, tailMat);
  tl.position.set(-0.34, 0.116, 0);
  car.add(tl);

  car.scale.setScalar(scale);
  resources.push(
    bodyMat, glassMat, trimMat, tireMat, rimMat, headMat, tailMat,
    lowerGeo, skirtGeo, cabinGeo, roofGeo, finGeo, mirrorGeo, wheelGeo, rimGeo, headGeo, tailGeo,
  );
  return car;
}

export function buildUrbanStreetAndSite(scene: THREE.Scene, resources: Disposable[]) {
  const detail = new Fittings();
  const darkSteel = '#34414c';
  const galvSteel = '#86949f';
  const whiteRadome = '#f2f4f7';

  /* --- 1. Hyper-Detailed Rooftop 5G Massive MIMO Macro Site on Left Mid-Rise --- */
  const roofY = 0.045 + 1.66 + 0.04; // 1.745
  const mx = -1.48, mz = -0.96;

  // Monopole steel mast, base plate, stabilizer tripod, and climbing rungs
  detail.box('#92999e', [mx, roofY + 0.018, mz], [0.22, 0.036, 0.22]);
  detail.rod(darkSteel, [mx, roofY + 0.035, mz], [mx, roofY + 0.56, mz], 0.032);
  detail.rod(galvSteel, [mx, roofY + 0.56, mz], [mx, roofY + 0.68, mz], 0.008);
  for (const [dx, dz] of [[-0.12, -0.09], [-0.12, 0.09], [0.09, 0]]) {
    detail.rod(galvSteel, [mx + dx, roofY + 0.03, mz + dz], [mx, roofY + 0.28, mz], 0.008);
  }
  // 3 Tilted 5G AAU Sector Panels + mounting standoff arms + RF jumper feeds
  const secGeo = new RoundedBoxGeometry(0.115, 0.34, 0.056, 2, 0.01);
  const secMat = new THREE.MeshStandardMaterial({ color: whiteRadome, roughness: 0.28, metalness: 0.12 });
  for (let s = 0; s < 3; s++) {
    const ang = (s / 3) * Math.PI * 2 + 0.55;
    const px = mx + Math.cos(ang) * 0.088;
    const pz = mz + Math.sin(ang) * 0.088;
    const panel = new THREE.Mesh(secGeo, secMat);
    panel.position.set(px, roofY + 0.38, pz);
    panel.rotation.y = -ang + Math.PI / 2;
    panel.rotation.x = 0.14;
    panel.castShadow = true;
    scene.add(panel);
    detail.rod(galvSteel, [mx, roofY + 0.44, mz], [px, roofY + 0.44, pz], 0.007);
    detail.rod(galvSteel, [mx, roofY + 0.30, mz], [px, roofY + 0.30, pz], 0.007);
    detail.rod(darkSteel, [px, roofY + 0.21, pz], [mx, roofY + 0.17, mz], 0.006);
  }
  // Side microwave backhaul drum + white protective radome
  const drumGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.048, 22);
  drumGeo.rotateZ(Math.PI / 2);
  const drum = new THREE.Mesh(drumGeo, secMat);
  drum.position.set(mx - 0.095, roofY + 0.22, mz);
  scene.add(drum);
  detail.rod(darkSteel, [mx, roofY + 0.22, mz], [mx - 0.07, roofY + 0.22, mz], 0.014);

  // Rooftop RRU cabinet rack + horizontal cable tray + safety parapet rail
  detail.box('#c7ccd0', [mx - 0.34, roofY + 0.12, mz + 0.22], [0.22, 0.22, 0.15]);
  detail.box('#45525e', [mx - 0.34, roofY + 0.14, mz + 0.298], [0.16, 0.14, 0.012]);
  detail.rod(darkSteel, [mx - 0.26, roofY + 0.05, mz + 0.16], [mx, roofY + 0.05, mz], 0.012);
  for (const rx of [-2.56, -1.44]) {
    detail.rod(galvSteel, [rx, roofY + 0.08, -1.36], [rx, roofY + 0.08, -0.26], 0.005);
  }
  detail.rod(galvSteel, [-2.56, roofY + 0.08, -0.26], [-1.44, roofY + 0.08, -0.26], 0.005);

  /* --- 2. Boulevard Street Furniture: Arched LED Streetlamps, Traffic Gantry, Bus Shelter --- */
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: '#fff6da' });
  const lampHeadGeo = new THREE.BoxGeometry(0.11, 0.018, 0.045);

  for (const lx of [-3.4, -1.9, -0.4, 1.1, 2.6, 4.1]) {
    // South sidewalk arched LED streetlamps facing into avenue
    detail.rod(darkSteel, [lx, 0.045, 1.24], [lx, 0.62, 1.24], 0.013);
    detail.rod(darkSteel, [lx, 0.61, 1.24], [lx, 0.64, 1.08], 0.01);
    const lh = new THREE.Mesh(lampHeadGeo, lampGlowMat);
    lh.position.set(lx, 0.635, 1.05);
    scene.add(lh);

    // North curb sleek architectural bollards
    detail.rod('#6d7882', [lx + 0.45, 0.045, -0.10], [lx + 0.45, 0.135, -0.10], 0.014);
  }

  // Overhead Traffic Signal Gantry at west crosswalk (x = -1.62)
  const gx = -1.62;
  detail.rod(darkSteel, [gx, 0.045, 1.24], [gx, 0.72, 1.24], 0.022);
  detail.rod(darkSteel, [gx, 0.68, 1.24], [gx, 0.68, 0.22], 0.018);
  for (const sz of [0.85, 0.38]) {
    detail.box('#212a31', [gx, 0.64, sz], [0.052, 0.13, 0.055]);
    detail.box('#28d17c', [gx + 0.028, 0.61, sz], [0.008, 0.022, 0.022]);
  }

  // Glass-and-steel bus shelter on south sidewalk near x = 0.55
  const bx = 0.62, bz = 1.48;
  detail.box(darkSteel, [bx, 0.28, bz], [0.46, 0.018, 0.20]);
  for (const dx of [-0.21, 0.21]) {
    detail.rod(darkSteel, [bx + dx, 0.045, bz + 0.08], [bx + dx, 0.28, bz + 0.08], 0.009);
  }
  detail.box('#b8743b', [bx, 0.11, bz + 0.05], [0.34, 0.018, 0.07]);
  const shelterGlassGeo = new THREE.PlaneGeometry(0.42, 0.22);
  const shelterGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#a8d4ea',
    transparent: true,
    opacity: 0.34,
    roughness: 0.1,
    metalness: 0.2,
    side: THREE.DoubleSide,
  });
  const sGlass = new THREE.Mesh(shelterGlassGeo, shelterGlassMat);
  sGlass.position.set(bx, 0.165, bz + 0.08);
  scene.add(sGlass);

  /* --- 3. Hero Sculpted 5G/C-V2X Metallic Sedan + Gentle Distant Background Traffic --- */
  const heroCarY = 0.052;
  const sedan = buildSculptedSedan(resources, '#c65420', 1.0);
  sedan.position.set(urbanCarPos.x, heroCarY, urbanCarPos.z);
  scene.add(sedan);

  const carShadow = createContactShadow(0.54, 0.30);
  carShadow.mesh.position.set(urbanCarPos.x, heroCarY + 0.004, urbanCarPos.z);
  scene.add(carShadow.mesh);

  // Two subtle background commuter vehicles cruising smoothly in the opposite lane (z = 0.88)
  const bgCar1 = buildSculptedSedan(resources, '#d8dde2', 0.94);
  const bgCar2 = buildSculptedSedan(resources, '#3e5466', 0.94);
  bgCar1.rotation.y = Math.PI;
  bgCar2.rotation.y = Math.PI;
  scene.add(bgCar1, bgCar2);

  detail.mount(scene, resources);
  resources.push(secGeo, secMat, drumGeo, lampGlowMat, lampHeadGeo, shelterGlassGeo, shelterGlassMat, carShadow);

  let travel = 0;
  return (dt: number) => {
    travel = (travel + dt * 0.72) % 14;
    const x1 = 7 - ((travel + 1.5) % 14);
    const x2 = 7 - ((travel + 8.2) % 14);
    bgCar1.position.set(x1, heroCarY, 0.88);
    bgCar2.position.set(x2, heroCarY, 0.88);
  };
}
