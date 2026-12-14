import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Fittings } from '../los/hardware';
import {
  skywaveEarthR,
  skywaveHeadlandHeight,
  skywaveShipX,
  skywaveSurfaceY,
  skywaveTxX,
} from '../propagationGeometry';
import { buildContainerShip, buildPatrolAircraft, type Disposable } from '../propagationProps';

type XYZ = [number, number, number];

function createOpsBuildingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#dcdad2';
  c.fillRect(0, 0, 512, 256);
  c.fillStyle = '#485966';
  c.fillRect(0, 204, 512, 52);
  c.fillStyle = '#2d3b46';
  c.fillRect(0, 0, 512, 18);

  // Clean horizontal ribbon of tinted control-room windows
  const winGrad = c.createLinearGradient(0, 62, 0, 140);
  winGrad.addColorStop(0, '#5a839c');
  winGrad.addColorStop(0.5, '#1d394c');
  winGrad.addColorStop(1, '#0e1d29');
  for (let i = 0; i < 6; i++) {
    c.fillStyle = '#53626c';
    c.fillRect(36 + i * 76, 56, 58, 86);
    c.fillStyle = winGrad;
    c.fillRect(40 + i * 76, 60, 50, 78);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function addGuyedLatticeTower(
  parts: Fittings,
  x: number,
  baseY: number,
  z: number,
  height: number,
) {
  const metal = '#8b99a3';
  const graphite = '#2e3b48';
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const tiers = 9;
  const stepH = height / tiers;
  const corner = (i: number, tier: number): XYZ => {
    const width = 0.095 - 0.0066 * tier;
    const [dx, dz] = corners[i % 4];
    return [x + dx * width, baseY + 0.03 + tier * stepH, z + dz * width];
  };

  // Reinforced concrete foundation block
  parts.box('#9d9a91', [x, baseY + 0.015, z], [0.28, 0.06, 0.28]);
  for (let i = 0; i < 4; i++) {
    parts.box('#6b747a', corner(i, 0), [0.044, 0.04, 0.044]);
    for (let k = 0; k < tiers; k++) {
      const paint = [0, 1, 4, 5, 8].includes(k) ? '#c23c24' : '#eceee9';
      const a = corner(i, k), b = corner(i + 1, k);
      const c = corner(i, k + 1), d = corner(i + 1, k + 1);
      parts.rod(paint, a, c, 0.0075);
      parts.rod(paint, c, d, 0.0044);
      parts.rod(paint, a, d, 0.0038);
      parts.rod(paint, b, c, 0.0038);
    }
  }

  // Internal climbing ladder + coaxial trunk + two railed service decks
  for (const dx of [-0.014, 0.014]) parts.rod(metal, [x + dx, baseY + 0.03, z], [x + dx, baseY + height, z], 0.0025);
  for (let r = 0; r < 26; r++) parts.box(graphite, [x, baseY + 0.05 + r * (height / 28), z], [0.032, 0.0035, 0.004]);
  for (const frac of [0.58, 0.96]) {
    const h = baseY + height * frac;
    const rad = frac > 0.8 ? 0.08 : 0.11;
    parts.box(graphite, [x, h, z], [rad * 2, 0.014, rad * 2]);
    for (let i = 0; i < 4; i++) {
      const [a, b] = corners[i], [c, d] = corners[(i + 1) % 4];
      const top: XYZ = [x + a * rad, h + 0.046, z + b * rad];
      parts.rod(metal, [top[0], h, top[2]], top, 0.0025);
      parts.rod(metal, top, [x + c * rad, top[1], z + d * rad], 0.0025);
    }
  }
  // Lightning rod & red aviation obstruction beacon
  parts.rod(metal, [x, baseY + height, z], [x, baseY + height + 0.16, z], 0.0042);
  parts.rod('#e32d1c', [x, baseY + height + 0.13, z], [x, baseY + height + 0.165, z], 0.013);
}

export function buildSkywaveHardware(scene: THREE.Scene, resources: Disposable[]) {
  const hardware = new Fittings();
  const txX = skywaveTxX;
  const towerZ = 0.56;
  const towerH = 1.12;
  const baseY = skywaveHeadlandHeight(txX, 0);

  // Twin high-detail red/white guyed steel lattice HF curtain towers
  for (const tz of [-towerZ, towerZ]) {
    const ty = skywaveHeadlandHeight(txX, tz);
    addGuyedLatticeTower(hardware, txX, ty, tz, towerH);

    // 4 tensioned steel guy wires anchored into concrete hillside anchor blocks
    const anchorOffsets: Array<[number, number]> = [
      [-0.58, Math.sign(tz) * 0.42],
      [0.24, Math.sign(tz) * 0.48],
    ];
    for (const [ax, az] of anchorOffsets) {
      const gx = txX + ax;
      const gz = tz + az;
      const gy = Math.max(skywaveSurfaceY(gx, gz) + 0.02, skywaveHeadlandHeight(gx, gz));
      hardware.box('#929088', [gx, gy + 0.015, gz], [0.08, 0.04, 0.08]);
      hardware.rod('#465664', [txX, ty + towerH * 0.92, tz], [gx, gy + 0.03, gz], 0.0028);
      hardware.rod('#465664', [txX, ty + towerH * 0.56, tz], [gx, gy + 0.03, gz], 0.0024);
    }
  }

  // Suspended 3-tier horizontal active copper dipole curtain + ceramic strain insulators + reflector wires
  const copper = '#dc813b';
  const insulator = '#eef2f5';
  for (const frac of [0.88, 0.72, 0.56]) {
    const hy = baseY + towerH * frac;
    // Active horizontal copper dipole radiator
    hardware.rod(copper, [txX, hy, -towerZ + 0.06], [txX, hy, towerZ - 0.06], 0.0055);
    // Porcelain strain insulators at tower ends and center feed gap
    for (const iz of [-towerZ + 0.12, -0.025, 0.025, towerZ - 0.12]) {
      hardware.rod(insulator, [txX, hy, iz - 0.015], [txX, hy, iz + 0.015], 0.011);
    }
    // Rear parasitic reflector curtain slightly behind the active curtain
    hardware.rod('#788794', [txX - 0.12, hy - 0.02, -towerZ + 0.08], [txX - 0.12, hy - 0.02, towerZ - 0.08], 0.003);
  }
  // Vertical open-wire balanced ladder feedline descending to the Antenna Tuning Unit (ATU)
  for (const fz of [-0.025, 0.025]) {
    hardware.rod(copper, [txX, baseY + towerH * 0.88, fz], [txX, baseY + 0.18, fz], 0.0042);
    hardware.rod(copper, [txX, baseY + 0.18, fz], [-2.42, skywaveHeadlandHeight(-2.42, 0) + 0.18, fz], 0.004);
  }

  // HF Transmitter Operations Building + ATU Shed + Coastal Geodesic Radome
  const opsTex = createOpsBuildingTexture();
  const opsMat = new THREE.MeshStandardMaterial({ map: opsTex, roughness: 0.52, metalness: 0.18 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#9ca6ad', roughness: 0.72 });
  const radomeMat = new THREE.MeshPhysicalMaterial({
    color: '#eef2f5',
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.32,
  });

  const opsX = -2.62;
  const opsY = skywaveHeadlandHeight(opsX, 0);
  const opsGeo = new RoundedBoxGeometry(0.46, 0.21, 0.62, 2, 0.014);
  const ops = new THREE.Mesh(opsGeo, opsMat);
  ops.position.set(opsX, opsY + 0.105, 0);
  ops.rotation.z = 0.14;
  ops.castShadow = true;
  ops.receiveShadow = true;
  scene.add(ops);

  // Rooftop chiller units & ATU feed cabin
  hardware.box('#8e979e', [opsX - 0.04, opsY + 0.23, -0.14], [0.16, 0.05, 0.16]);
  hardware.box('#8e979e', [opsX - 0.04, opsY + 0.23, 0.14], [0.16, 0.05, 0.16]);
  hardware.box('#cdd1cb', [-2.26, skywaveHeadlandHeight(-2.26, 0) + 0.075, 0], [0.18, 0.14, 0.22]);

  // Coastal tracking radome on northern knoll
  const domeX = -2.44, domeZ = -0.68;
  const domeY = skywaveHeadlandHeight(domeX, domeZ);
  hardware.rod('#9ea5ab', [domeX, domeY - 0.02, domeZ], [domeX, domeY + 0.14, domeZ], 0.085);
  const domeGeo = new THREE.SphereGeometry(0.115, 24, 16);
  const dome = new THREE.Mesh(domeGeo, radomeMat);
  dome.position.set(domeX, domeY + 0.20, domeZ);
  dome.castShadow = true;
  scene.add(dome);

  // OTH Maritime Container Vessel beyond the skip zone (tilted tangentially onto curved Earth)
  const rxX = skywaveShipX;
  const ship = buildContainerShip(resources);
  ship.position.set(rxX, skywaveSurfaceY(rxX, 0.06) - 0.008, 0.06);
  ship.rotation.z = -Math.atan2(rxX, skywaveEarthR);
  ship.scale.setScalar(1.12);
  scene.add(ship);

  // High-altitude OTH patrol aircraft with subtle translucent white contrail ribbons
  const jet = buildPatrolAircraft(resources, false);
  const jetPos = new THREE.Vector3(1.56, skywaveSurfaceY(1.56, -0.44) + 0.88, -0.44);
  jet.position.copy(jetPos);
  jet.scale.setScalar(1.15);
  scene.add(jet);

  const trailGeo = new THREE.PlaneGeometry(0.95, 0.022);
  trailGeo.rotateX(-Math.PI / 2);
  const trailMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        float fade = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.28, 1.0, vUv.x));
        float cross = 1.0 - smoothstep(0.0, 0.5, abs(vUv.y - 0.5));
        gl_FragColor = vec4(0.92, 0.96, 1.0, fade * cross * 0.42);
      }`,
  });
  for (const dz of [-0.11, 0.11]) {
    const trail = new THREE.Mesh(trailGeo, trailMat);
    trail.position.set(jetPos.x + 0.56, jetPos.y - 0.02, jetPos.z + dz);
    trail.renderOrder = 3;
    scene.add(trail);
  }

  hardware.mount(scene, resources);
  resources.push(opsTex, opsMat, roofMat, radomeMat, opsGeo, domeGeo, trailGeo, trailMat);

  return {
    txFeed: new THREE.Vector3(txX, baseY + towerH * 0.84, 0),
    shipTarget: new THREE.Vector3(rxX, skywaveSurfaceY(rxX, 0.06) + 0.14, 0.06),
    jetTarget: jetPos.clone(),
  };
}
