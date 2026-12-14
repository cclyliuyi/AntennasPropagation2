import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Fittings } from '../los/hardware';
import {
  groundwaveArrayX,
  groundwaveEarthR,
  groundwaveHeadlandHeight,
  groundwaveShipX,
  groundwaveSurfaceY,
} from '../propagationGeometry';
import {
  buildContainerShip,
  buildPatrolAircraft,
  type Disposable,
} from '../propagationProps';

function createOpsShelterTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#e7e5de';
  c.fillRect(0, 0, 512, 256);
  // Subtle corrugated panel seams
  for (let x = 0; x < 512; x += 16) {
    c.fillStyle = x % 32 === 0 ? 'rgba(60,72,82,0.11)' : 'rgba(255,255,255,0.22)';
    c.fillRect(x, 0, 4, 256);
  }
  // Coastal radar blue identification stripe
  c.fillStyle = '#1d5d82';
  c.fillRect(0, 178, 512, 18);
  c.fillStyle = '#c84b28';
  c.fillRect(0, 196, 512, 6);
  // Glazed ops windows & weatherproof door
  c.fillStyle = '#253c4d';
  c.fillRect(46, 62, 108, 70);
  c.fillRect(190, 62, 108, 70);
  c.fillStyle = '#5c91b2';
  c.fillRect(52, 68, 96, 58);
  c.fillRect(196, 68, 96, 58);
  c.fillStyle = '#c4c7c4';
  c.fillRect(360, 56, 72, 160);
  c.strokeStyle = '#4e5862';
  c.lineWidth = 4;
  c.strokeRect(360, 56, 72, 160);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function buildGroundwaveHardware(scene: THREE.Scene, resources: Disposable[]) {
  const hardware = new Fittings();
  const opsTex = createOpsShelterTexture();
  const opsMat = new THREE.MeshStandardMaterial({ map: opsTex, roughness: 0.56, metalness: 0.18 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f3f2ec', roughness: 0.44, metalness: 0.08 });
  const redMat = new THREE.MeshStandardMaterial({ color: '#c44225', roughness: 0.48, metalness: 0.12 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#2b3640', roughness: 0.42, metalness: 0.72 });
  const lanternGlowMat = new THREE.MeshBasicMaterial({ color: '#ffca57', toneMapped: false });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#b8e3f5',
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.62,
  });
  resources.push(opsTex, opsMat, whiteMat, redMat, darkMetalMat, lanternGlowMat, glassMat);

  // 1. 10-Element Coastal HFSWR Vertical Monopole Phased Array + Saltwater Copper Radials
  const copper = '#d87d3e';
  const whipSteel = '#2c3d4d';
  const insulatorWhite = '#f1efe8';
  const atuRed = '#c64628';
  const concrete = '#98948b';

  const arrayCount = 10;
  const zMin = -1.08;
  const zMax = 1.08;
  const mx = groundwaveArrayX;
  const busPoints: [number, number, number][] = [];

  for (let i = 0; i < arrayCount; i++) {
    const mz = zMin + (i / (arrayCount - 1)) * (zMax - zMin);
    const groundY = groundwaveHeadlandHeight(mx, mz);

    // Concrete foundation pad + red weatherproof ATU impedance-matching housing
    hardware.box(concrete, [mx, groundY - 0.01, mz], [0.09, 0.06, 0.09]);
    hardware.box(atuRed, [mx - 0.035, groundY + 0.045, mz], [0.055, 0.055, 0.058]);
    // White glazed ceramic base insulator pedestal
    hardware.rod(insulatorWhite, [mx, groundY + 0.02, mz], [mx, groundY + 0.08, mz], 0.019);
    // Tapered vertical monopole whip + capacitive top-loading cross hat
    const topY = groundY + 0.84;
    hardware.rod(whipSteel, [mx, groundY + 0.08, mz], [mx, groundY + 0.48, mz], 0.015);
    hardware.rod(whipSteel, [mx, groundY + 0.48, mz], [mx, topY, mz], 0.009);
    hardware.rod(copper, [mx - 0.045, topY - 0.01, mz], [mx + 0.045, topY - 0.01, mz], 0.005);
    hardware.rod(copper, [mx, topY - 0.01, mz - 0.045], [mx, topY - 0.01, mz + 0.045], 0.005);

    // Copper radial ground screen counterpoise wires plunging into the conductive saltwater surf
    for (const spreadZ of [-0.07, 0, 0.07]) {
      const tipX = mx + 0.48;
      const tipZ = mz + spreadZ;
      const tipY = groundwaveSurfaceY(tipX, tipZ) + 0.004;
      hardware.rod(copper, [mx + 0.02, groundY + 0.022, mz], [tipX, tipY, tipZ], 0.0042);
    }

    // Short jumper from ATU to main phase-calibrated coaxial feed busbar behind the array
    const busX = mx - 0.12;
    const busY = groundwaveHeadlandHeight(busX, mz) + 0.042;
    hardware.rod(copper, [mx - 0.055, groundY + 0.042, mz], [busX, busY, mz], 0.006);
    busPoints.push([busX, busY, mz]);
  }
  // Connect coaxial feed busbar across all 10 elements
  for (let i = 0; i < busPoints.length - 1; i++) {
    hardware.rod(copper, busPoints[i], busPoints[i + 1], 0.009);
    hardware.rod('#54606b', [busPoints[i][0], busPoints[i][1] - 0.06, busPoints[i][2]], busPoints[i], 0.006);
  }

  // 2. Coastal Radar Operations Shelter Compound on Northern Bluff
  const ox = -2.48;
  const oz = -0.42;
  const oy = groundwaveHeadlandHeight(ox, oz);
  const opsPadGeo = new RoundedBoxGeometry(0.56, 0.08, 0.64, 2, 0.012);
  const opsPad = new THREE.Mesh(opsPadGeo, darkMetalMat);
  opsPad.position.set(ox, oy - 0.01, oz);
  opsPad.receiveShadow = true;
  scene.add(opsPad);

  const opsBodyGeo = new RoundedBoxGeometry(0.42, 0.24, 0.50, 2, 0.014);
  const opsBody = new THREE.Mesh(opsBodyGeo, opsMat);
  opsBody.position.set(ox, oy + 0.145, oz);
  opsBody.castShadow = true;
  opsBody.receiveShadow = true;
  scene.add(opsBody);

  // Rooftop HVAC + VHF/microwave link mast & backhaul drum
  hardware.box('#9ca4ab', [ox - 0.08, oy + 0.295, oz - 0.12], [0.14, 0.07, 0.16]);
  hardware.rod('#7a8792', [ox + 0.12, oy + 0.26, oz + 0.16], [ox + 0.12, oy + 0.62, oz + 0.16], 0.011);
  hardware.rod('#d6dbe0', [ox + 0.12, oy + 0.50, oz + 0.16], [ox + 0.18, oy + 0.50, oz + 0.16], 0.055);
  // Feeder cable conduit running from ops shelter to the HFSWR busbar
  const midBusY = groundwaveHeadlandHeight(mx - 0.12, oz) + 0.042;
  hardware.rod('#252d35', [ox + 0.20, oy + 0.05, oz], [mx - 0.12, midBusY, oz], 0.013);
  resources.push(opsPadGeo, opsBodyGeo);

  // 3. Detailed Striped Coastal Lighthouse on Southern Bluff
  const lx = -2.42;
  const lz = 0.56;
  const ly = groundwaveHeadlandHeight(lx, lz);
  const lhBaseGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.08, 20);
  const lhBase = new THREE.Mesh(lhBaseGeo, darkMetalMat);
  lhBase.position.set(lx, ly + 0.02, lz);
  scene.add(lhBase);

  const lhTowerGeo = new THREE.CylinderGeometry(0.068, 0.098, 0.44, 24);
  const lhTower = new THREE.Mesh(lhTowerGeo, whiteMat);
  lhTower.position.set(lx, ly + 0.26, lz);
  lhTower.castShadow = true;
  scene.add(lhTower);

  // Two crisp maritime red stripes around the tapered shaft
  const band1Geo = new THREE.CylinderGeometry(0.082, 0.090, 0.085, 24);
  const band1 = new THREE.Mesh(band1Geo, redMat);
  band1.position.set(lx, ly + 0.19, lz);
  const band2Geo = new THREE.CylinderGeometry(0.072, 0.078, 0.085, 24);
  const band2 = new THREE.Mesh(band2Geo, redMat);
  band2.position.set(lx, ly + 0.36, lz);
  scene.add(band1, band2);

  // Gallery deck, perimeter railing, glass lantern room, glowing Fresnel core & red dome cupola
  const galleryGeo = new THREE.CylinderGeometry(0.105, 0.082, 0.032, 24);
  const gallery = new THREE.Mesh(galleryGeo, darkMetalMat);
  gallery.position.set(lx, ly + 0.485, lz);
  const lanternGlassGeo = new THREE.CylinderGeometry(0.064, 0.064, 0.095, 20);
  const lanternGlass = new THREE.Mesh(lanternGlassGeo, glassMat);
  lanternGlass.position.set(lx, ly + 0.545, lz);
  const beaconCoreGeo = new THREE.SphereGeometry(0.032, 14, 12);
  const beaconCore = new THREE.Mesh(beaconCoreGeo, lanternGlowMat);
  beaconCore.position.set(lx, ly + 0.548, lz);
  const domeGeo = new THREE.ConeGeometry(0.076, 0.105, 20);
  const dome = new THREE.Mesh(domeGeo, redMat);
  dome.position.set(lx, ly + 0.64, lz);
  scene.add(gallery, lanternGlass, beaconCore, dome);

  // Gallery railing posts & lightning finial
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const rx = lx + Math.cos(a) * 0.098;
    const rz = lz + Math.sin(a) * 0.098;
    hardware.rod('#e5e8ec', [rx, ly + 0.50, rz], [rx, ly + 0.545, rz], 0.004);
  }
  hardware.rod('#cfd6dc', [lx, ly + 0.69, lz], [lx, ly + 0.77, lz], 0.004);
  resources.push(lhBaseGeo, lhTowerGeo, band1Geo, band2Geo, galleryGeo, lanternGlassGeo, beaconCoreGeo, domeGeo);

  // 4. Beyond-the-Horizon Container Ship + Animated V-Wake + Patrol Aircraft
  const ship = buildContainerShip(resources);
  const shipY = groundwaveSurfaceY(groundwaveShipX, 0.06);
  ship.position.set(groundwaveShipX, shipY - 0.008, 0.06);
  ship.rotation.z = -Math.atan2(groundwaveShipX, groundwaveEarthR);
  scene.add(ship);

  // Subtle curved white ship wake trailing astern
  const wakeGeo = new THREE.PlaneGeometry(0.86, 0.34, 14, 6);
  wakeGeo.rotateX(-Math.PI / 2);
  const wakePos = wakeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < wakePos.count; i++) {
    const wx = groundwaveShipX + 0.56 + wakePos.getX(i);
    const wz = 0.06 + wakePos.getZ(i);
    wakePos.setXYZ(i, wx, groundwaveSurfaceY(wx, wz) + 0.012, wz);
  }
  wakeGeo.computeVertexNormals();
  const wakeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { phase: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float phase;
      void main() {
        float u = vUv.x;
        float v = abs(vUv.y - 0.5) * 2.0;
        float spread = 0.14 + u * 0.72;
        float edge = exp(-pow((v - spread) * 8.5, 2.0));
        float fill = (1.0 - smoothstep(0.0, spread, v)) * 0.38;
        float ripple = 0.72 + 0.28 * sin(u * 26.0 - phase * 12.566);
        float fade = smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.45, 1.0, u));
        float alpha = (edge * 0.65 + fill) * ripple * fade * 0.68;
        gl_FragColor = vec4(0.92, 0.97, 1.0, alpha);
        #include <colorspace_fragment>
      }`,
  });
  const wake = new THREE.Mesh(wakeGeo, wakeMat);
  wake.renderOrder = 2;
  scene.add(wake);
  resources.push(wakeGeo, wakeMat);

  // Swept-wing Maritime Patrol Aircraft beyond the optical horizon
  const aircraft = buildPatrolAircraft(resources);
  aircraft.position.set(1.88, groundwaveSurfaceY(1.88, -0.58) + 0.58, -0.58);
  aircraft.rotation.y = Math.PI + 0.12;
  scene.add(aircraft);

  hardware.mount(scene, resources);

  const txCenter = new THREE.Vector3(mx + 0.04, groundwaveHeadlandHeight(mx, 0) + 0.42, 0);
  const shipEchoAnchor = new THREE.Vector3(groundwaveShipX, shipY + 0.14, 0.06);

  return {
    txCenter,
    shipEchoAnchor,
    updateActors: (phase: number) => {
      wakeMat.uniforms.phase.value = phase;
      aircraft.position.x = 1.88 - Math.sin(phase * Math.PI * 2) * 0.34;
    },
  };
}
