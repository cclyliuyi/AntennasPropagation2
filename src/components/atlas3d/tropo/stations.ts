import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Fittings } from '../los/hardware';
import { buildDetailedDish, type Disposable } from '../propagationProps';
import {
  tropoDishOffsetsZ,
  tropoDishPoint,
  tropoPadY,
  tropoScatterCenter,
  tropoStationX,
} from '../propagationGeometry';

function createShelterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#c8c4b8';
  c.fillRect(0, 0, 512, 256);

  // Subtle vertical corrugated ISO container ribs
  for (let x = 0; x < 512; x += 14) {
    c.fillStyle = 'rgba(72, 82, 90, 0.14)';
    c.fillRect(x, 0, 4, 256);
    c.fillStyle = 'rgba(255, 255, 255, 0.22)';
    c.fillRect(x + 4, 0, 2, 256);
  }
  // Olive-slate lower service skirting & dark steel corner trim
  c.fillStyle = '#48565d';
  c.fillRect(0, 212, 512, 44);
  c.fillStyle = '#334047';
  c.fillRect(0, 0, 18, 256);
  c.fillRect(494, 0, 18, 256);
  c.fillRect(0, 0, 512, 16);

  // Recessed steel access door
  c.fillStyle = '#aeb5b3';
  c.strokeStyle = '#3c484f';
  c.lineWidth = 4;
  c.fillRect(62, 54, 78, 158);
  c.strokeRect(62, 54, 78, 158);
  c.fillStyle = '#2d3940';
  c.fillRect(124, 128, 8, 18);

  // Dark louvered cooling vents & RF waveguide bulkhead plate
  for (const vx of [190, 326]) {
    c.fillStyle = '#35434c';
    c.fillRect(vx, 74, 92, 62);
    c.fillStyle = '#60707b';
    for (let ly = 80; ly < 130; ly += 8) {
      c.fillRect(vx + 6, ly, 80, 3);
    }
  }
  // Subtle tactical safety stripe
  c.fillStyle = '#c97828';
  c.fillRect(18, 204, 476, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function buildTropoStations(scene: THREE.Scene, resources: Disposable[]) {
  const hardware = new Fittings();
  const shelterTex = createShelterTexture();
  const shelterMat = new THREE.MeshStandardMaterial({ map: shelterTex, roughness: 0.56, metalness: 0.24 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#9ca3a6', roughness: 0.62, metalness: 0.35 });
  const padMat = new THREE.MeshStandardMaterial({ color: '#8f8a80', roughness: 0.92 });
  const retainMat = new THREE.MeshStandardMaterial({ color: '#5c5b58', roughness: 0.96 });
  const darkSteel = '#333f4a';
  const galvSteel = '#86939d';
  const waveguideBrass = '#b78a42';

  const shelterGeo = new RoundedBoxGeometry(0.46, 0.27, 0.72, 2, 0.016);
  const padGeo = new RoundedBoxGeometry(1.06, 0.06, 1.38, 2, 0.014);
  const retainGeo = new THREE.BoxGeometry(1.12, 0.28, 1.44);
  const genGeo = new RoundedBoxGeometry(0.24, 0.16, 0.36, 2, 0.012);
  const hvacGeo = new RoundedBoxGeometry(0.18, 0.09, 0.22, 2, 0.01);
  resources.push(retainMat, retainGeo);

  for (const side of [-1, 1] as const) {
    const baseX = side * tropoStationX;
    const py = tropoPadY;

    // Stepped concrete foundation apron + sunken stone retaining skirt grounding the compound
    const retain = new THREE.Mesh(retainGeo, retainMat);
    retain.position.set(baseX + side * 0.1, py - 0.145, 0);
    retain.receiveShadow = true;
    scene.add(retain);

    const apron = new THREE.Mesh(padGeo, padMat);
    apron.position.set(baseX + side * 0.1, py + 0.01, 0);
    apron.receiveShadow = true;
    apron.castShadow = true;
    scene.add(apron);

    // Tactical ISO communications shelter behind the dual dishes
    const sx = baseX + side * 0.36;
    const shelter = new THREE.Mesh(shelterGeo, shelterMat);
    shelter.position.set(sx, py + 0.185, -0.04);
    shelter.castShadow = true;
    shelter.receiveShadow = true;
    scene.add(shelter);

    // Dual rooftop HVAC condenser units + exhaust grille details
    for (const hz of [-0.22, 0.14]) {
      const hvac = new THREE.Mesh(hvacGeo, roofMat);
      hvac.position.set(sx, py + 0.36, hz);
      hvac.castShadow = true;
      scene.add(hvac);
      hardware.box(darkSteel, [sx, py + 0.408, hz], [0.12, 0.008, 0.14]);
    }

    // Auxiliary diesel power generator skid + vertical muffler stack
    const gx = sx + side * 0.04;
    const gz = 0.50;
    const gen = new THREE.Mesh(genGeo, roofMat);
    gen.position.set(gx, py + 0.12, gz);
    gen.castShadow = true;
    scene.add(gen);
    hardware.box(darkSteel, [gx, py + 0.15, gz], [0.25, 0.05, 0.12]);
    hardware.rod(darkSteel, [gx + side * 0.06, py + 0.20, gz + 0.12], [gx + side * 0.06, py + 0.36, gz + 0.12], 0.011);

    // Slender meteorological / telemetry whip mast with aviation beacon
    const mx = sx + side * 0.18;
    const mz = -0.34;
    hardware.rod(galvSteel, [mx, py + 0.05, mz], [mx, py + 0.92, mz], 0.012);
    hardware.rod(galvSteel, [mx - 0.07, py + 0.78, mz], [mx + 0.07, py + 0.78, mz], 0.004);
    hardware.rod('#cc3222', [mx, py + 0.91, mz], [mx, py + 0.95, mz], 0.015);

    // Perimeter compound safety fence posts & top rails
    const fx0 = baseX - 0.44 + side * 0.1;
    const fx1 = baseX + 0.44 + side * 0.1;
    for (const fz of [-0.66, 0.66]) {
      hardware.rod(galvSteel, [fx0, py + 0.16, fz], [fx1, py + 0.16, fz], 0.005);
      for (let p = 0; p <= 4; p++) {
        const px = fx0 + (fx1 - fx0) * (p / 4);
        hardware.rod(galvSteel, [px, py + 0.04, fz], [px, py + 0.17, fz], 0.007);
      }
    }

    // Dual 3m C-Band Spatial-Diversity Parabolic Dishes + Az-El Pedestals + Waveguide Bridges
    for (let bi = 0; bi < 2; bi++) {
      const dz = tropoDishOffsetsZ[bi];
      const dishPos = tropoDishPoint(side, bi as 0 | 1);
      const dx = dishPos.x;

      // Reinforced octagonal concrete plinth + steel mounting ring + anchor bolts
      hardware.box('#9d988c', [dx, py + 0.08, dz], [0.32, 0.11, 0.32]);
      hardware.rod(darkSteel, [dx, py + 0.13, dz], [dx, py + 0.44, dz], 0.056);
      hardware.rod(galvSteel, [dx, py + 0.14, dz], [dx, py + 0.17, dz], 0.088);
      for (let b = 0; b < 6; b++) {
        const a = (b / 6) * Math.PI * 2;
        hardware.box(galvSteel, [dx + 0.074 * Math.cos(a), py + 0.16, dz + 0.074 * Math.sin(a)], [0.012, 0.02, 0.012]);
      }
      // Elevation yoke cradle & diagonal stabilizer struts
      hardware.box(darkSteel, [dx, py + 0.46, dz], [0.14, 0.06, 0.18]);
      hardware.rod(galvSteel, [dx + side * 0.11, py + 0.15, dz], [dx + side * 0.04, py + 0.45, dz], 0.014);
      hardware.rod(galvSteel, [dx - side * 0.09, py + 0.15, dz], [dx - side * 0.03, py + 0.44, dz], 0.012);

      // Maintenance service catwalk & railing behind each dish
      const catX = dx + side * 0.14;
      hardware.box(darkSteel, [catX, py + 0.25, dz], [0.12, 0.016, 0.26]);
      hardware.rod(galvSteel, [catX + side * 0.05, py + 0.06, dz - 0.11], [catX + side * 0.05, py + 0.37, dz - 0.11], 0.006);
      hardware.rod(galvSteel, [catX + side * 0.05, py + 0.06, dz + 0.11], [catX + side * 0.05, py + 0.37, dz + 0.11], 0.006);
      hardware.rod(galvSteel, [catX + side * 0.05, py + 0.37, dz - 0.11], [catX + side * 0.05, py + 0.37, dz + 0.11], 0.005);

      // Overhead brass/copper WR-187 waveguide feeder run from dish hub into shelter roof
      hardware.rod(waveguideBrass, [dx + side * 0.06, py + 0.44, dz], [dx + side * 0.14, py + 0.30, dz], 0.012);
      hardware.rod(waveguideBrass, [dx + side * 0.14, py + 0.30, dz], [sx - side * 0.20, py + 0.30, dz * 0.72], 0.011);

      buildDetailedDish(
        scene,
        dishPos,
        tropoScatterCenter,
        1.24,
        resources,
        { dish: '#f4f3ee', rim: '#c7d0d6', frame: '#3b4854' },
      );
    }
  }

  hardware.mount(scene, resources);
  resources.push(shelterTex, shelterMat, roofMat, padMat, shelterGeo, padGeo, genGeo, hvacGeo);
}
