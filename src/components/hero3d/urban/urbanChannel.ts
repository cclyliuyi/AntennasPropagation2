import * as THREE from 'three';
import { ch12ChannelMetrics } from '../../../utils/heroStagePhysics.ts';
import type { HeroSceneBuilder } from '../threeRuntime.ts';
import { openAir } from './atmosphere.ts';
import { district, GLASS_Z, roadPosition, STREET, TRACK } from './city.ts';
import { vehicle } from './vehicle.ts';
import {
  UP, anchor, batch, bead, box, fieldGroup, group, ink, ring, rod, trace, workshop,
} from './workshop.ts';

// Lengths in the miniature city are for visual comparison. Doppler and
// coherence time come from the book's physical model, not the scene units.
const displayK = 2 * Math.PI / .14;
const tx = new THREE.Vector3(-3.328, STREET + 3.156, .783);
const ris = new THREE.Vector3(1.515, STREET + 2.638, -1.32);

/** A route has fixed bends and one moving end. Packets travel at constant
 * speed over the whole polyline instead of jumping between buildings. */
function channel(parent: THREE.Object3D, via: THREE.Vector3[], dayColor: number, nightColor: number, emphasis = false) {
  const route = group(parent);
  const mat = ink(dayColor);
  const pulse = ink(dayColor);
  const width = emphasis ? .029 : .018;
  const path = [tx, ...via, new THREE.Vector3()];
  const links = path.slice(1).map(() => rod(route, mat, width, [0,0,0], [0,1,0], 8));
  const dots = Array.from({length: emphasis ? 4 : 2}, () => bead(route, pulse, emphasis ? .065 : .043, 0,0,0,12));
  const offset = new THREE.Vector3();
  const lengths = new Float32Array(links.length);
  return {
    route,
    update(receiver: THREE.Vector3, t: number, strength: number, day: boolean) {
      path[path.length-1].copy(receiver);
      let total = 0;
      links.forEach((m,i) => {
        const a = path[i], b = path[i+1];
        offset.subVectors(b,a);
        lengths[i] = offset.length();
        total += lengths[i];
        m.position.addVectors(a,b).multiplyScalar(.5);
        m.quaternion.setFromUnitVectors(UP,offset.normalize());
        m.scale.y = lengths[i];
      });
      mat.color.setHex(day ? dayColor : nightColor);
      mat.opacity = strength;
      pulse.color.setHex(day ? 0xfff5c7 : 0xffffff);
      pulse.opacity = Math.min(1, strength * 1.22);
      dots.forEach((p,i) => {
        let d = total * ((t + i / dots.length) % 1);
        for (let j=0; j<links.length; j++) {
          if (d <= lengths[j]) {
            p.position.lerpVectors(path[j],path[j+1],d / lengths[j]);
            break;
          }
          d -= lengths[j];
        }
      });
      return total;
    },
  };
}

export const buildCh12Scene: HeroSceneBuilder = scene => {
  const k = workshop();
  const sky = openAir(scene, 9.787);
  const lightCity = district(scene,k);
  const car = vehicle(scene,k,0xc3481c,false);
  car.scale.setScalar(.221);
  // Only the vehicle moves. Give it a local contact patch to keep the
  // static city shadow map reusable during playback.
  car.traverse(o => {o.castShadow = false;});
  const shadow = bead(car, ink(0x0c141d,.35), 1,0,.017,0);
  shadow.scale.set(2.248,.022,1.003);
  rod(car,k.black,.032,[-.738,1.559,0],[-.824,1.98,0],8);
  const antenna = anchor(car,'rx',-.824,1.98,0);
  const screen = group(scene, ...ris.toArray());
  box(screen,k.graphite,1.577,1.074,.129,0,0,-.057,.046);
  box(screen,k.nickel,1.536,1.021,.049,0,0,.009,.019);
  for (let i=0;i<12;i++) for (let j=0;j<8;j++) {
    box(screen,k.brass,.106,.106,.02,(i-5.5)*.123,(j-3.5)*.121,.039);
  }
  anchor(screen,'ris',.453,.32,.082);
  batch(screen);

  const overlay = fieldGroup(scene);
  // Individual cells use the two legs of the reflected path, as in
  // the original lesson. Instance colors allow a single draw for the panel.
  const cells = new THREE.InstancedMesh(new THREE.BoxGeometry(.11, .11, .013),
    ink(0xffffff), 12 * 8);
  const cellPositions: THREE.Vector3[] = [];
  const matrix = new THREE.Matrix4();
  const muted = new THREE.Color(0x17666d);
  const bright = new THREE.Color(0x74ffff);
  const tint = new THREE.Color();
  for (let i = 0; i < cells.count; i++) {
    const pos = new THREE.Vector3(ris.x + ((i % 12)-5.5)*.123,
      ris.y + (Math.floor(i / 12)-3.5)*.121, ris.z+.054);
    cellPositions.push(pos);
    cells.setMatrixAt(i, matrix.makeTranslation(pos.x, pos.y, pos.z));
  }
  overlay.add(cells);
  const wall = new THREE.Vector3();
  const glass = channel(overlay, [wall], 0xd85c18, 0xffdb8c);
  const main = channel(overlay,[ris],0x008f89,0x14cabb,true);
  const roof = channel(overlay,[new THREE.Vector3(-1.153,1.274,.897),
    new THREE.Vector3(.432,1.274,1.341)],0xe7770a,0xf5ac45);
  const corner = channel(overlay,[new THREE.Vector3(-1.192,-.104,2.424),
    new THREE.Vector3(.461,-.43,2.424)],0xd96213,0xffbc68);
  const cut = trace(overlay,[tx.toArray(),[0,0,0]],0xd4561c,.914,.103);
  cut.frustumCulled = false;
  const hit = bead(overlay,ink(0xe05c25),.053,0,0,0);
  const receiver = group(overlay);
  const halos = Array.from({length:3},() => {
    const inkRing = ink(0x38fff1,.693);
    const glow = ring(receiver,inkRing,1,.024,0,0,0,56);
    return {glow,inkRing};
  });
  const rx = new THREE.Vector3();
  // Start as the car exits the first bend. The tangential velocity is
  // continuous at every join, including when the distance wraps to zero.
  let distance = TRACK - .39;
  const anchors = new Map<string, THREE.Vector3>();
  for (const id of ['bs', 'city', 'ris']) {
    const target = scene.getObjectByName('h3d-anchor-' + id);
    if (target) anchors.set(id, target.getWorldPosition(new THREE.Vector3()));
  }
  anchors.set('rx', rx);
  return {
    anchor: id => anchors.get(id),
    update(t,dt,speed,mode,light) {
      const day = !!light;
      sky.update(day);
      lightCity(day);
      const { isRis } = ch12ChannelMetrics(speed,mode);
      // Integrate speed: a parameter change must not teleport the vehicle.
      distance = (distance + dt * speed * .016) % TRACK;
      const p = roadPosition(distance);
      car.position.set(p.x,STREET+.003,p.z);
      car.rotation.y = p.yaw;
      antenna.getWorldPosition(rx);
      receiver.position.copy(rx);
      main.route.visible = isRis;
      main.update(rx,.565 * t,.95,day);
      const roofLength = roof.update(rx,.522 * t,isRis ? .30 : .89, day);
      const edgeLength = corner.update(rx,.471 * t + .254,isRis ? .29 : .88, day);

      // Locate the glass reflection by mirroring the receiver. If the
      // central block occludes the outgoing ray, it cannot reach the car.
      wall.lerpVectors(tx,rx,(tx.z-GLASS_Z)/(tx.z+rx.z-2*GLASS_Z));
      wall.z = GLASS_Z;
      const clearance = wall.x + (rx.x-wall.x) * (.06-GLASS_Z)/(rx.z-GLASS_Z) - .39;
      const weight = THREE.MathUtils.smoothstep(clearance, 0, .17);
      glass.route.visible = weight > 0;
      const glassLength = glass.update(rx,.508*t+.15, weight*(isRis ? .34 : .90), day);
      const real = Math.cos(displayK*roofLength) + Math.cos(displayK*edgeLength)
        - weight*Math.cos(displayK*glassLength);
      const imag = Math.sin(displayK*roofLength) + Math.sin(displayK*edgeLength)
        - weight*Math.sin(displayK*glassLength);
      const strength = Math.hypot(real,imag) / 3;
      // Stop the dashed direct ray on the west wall of the occluding block.
      hit.position.lerpVectors(tx,rx,(-1.173 - tx.x)/(rx.x - tx.x));
      const v = cut.geometry.getAttribute('position');
      v.setXYZ(1,hit.position.x,hit.position.y,hit.position.z);
      v.needsUpdate = true;
      cut.computeLineDistances();
      cells.visible = isRis;
      if (isRis) {
        cellPositions.forEach((cell, i) => {
          const phase = displayK * (cell.distanceTo(tx) + cell.distanceTo(rx));
          cells.setColorAt(i, tint.copy(muted).lerp(bright, .57 + .41 * Math.cos(phase)));
        });
        if (cells.instanceColor) cells.instanceColor.needsUpdate = true;
      }
      halos.forEach(({glow,inkRing},i) => {
        const u = (.357*t + i/3) % 1;
        glow.scale.setScalar(.081 + u*.477);
        inkRing.color.setHex(isRis ? 0x21efde : 0xffae47);
        inkRing.opacity = (1-u)*(isRis ? .72 + .28*strength : .12 + .88*strength);
      });
    },
    dispose: sky.dispose,
  };
};
