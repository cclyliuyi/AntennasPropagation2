import * as THREE from 'three';
import { ch12ChannelMetrics } from '../../utils/heroStagePhysics.ts';
import type { HeroSceneBuilder } from './threeRuntime.ts';
import { openAir } from './atmosphere.ts';
import { district, roadPosition, STREET, TRACK } from './city.ts';
import { vehicle } from './vehicle.ts';
import {
  UP, anchor, batch, bead, box, fieldGroup, group, ink, ring, rod, trace, workshop,
} from './workshop.ts';

const tx = new THREE.Vector3(-3.328, STREET + 3.156, .783);
const ris = new THREE.Vector3(1.515, STREET + 2.638, -1.32);

/** A route has fixed bends and one moving end. Packets travel at constant
 * speed over the whole polyline instead of jumping between buildings. */
function channel(parent: THREE.Object3D, via: THREE.Vector3[], color: number, emphasis = false) {
  const route = group(parent);
  const mat = ink(color, emphasis ? .98 : .72);
  const width = emphasis ? .027 : .012;
  const path = [tx, ...via, new THREE.Vector3()];
  const links = path.slice(1).map(() => rod(route, mat, width, [0,0,0], [0,1,0], 8));
  const dots = Array.from({length: emphasis ? 4 : 2}, () => bead(route, ink(color), emphasis ? .061 : .036, 0,0,0,12));
  const offset = new THREE.Vector3();
  const lengths = new Float32Array(links.length);
  return {
    route,
    update(receiver: THREE.Vector3, t: number, strength: number) {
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
      mat.opacity = strength;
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
  const gradients = Array.from({length: 12}, (_,i) => {
    const tint = ink(0x66edeb,.672);
    box(overlay,tint,.11,.963,.013,ris.x+(i-5.5)*.123,ris.y,ris.z+.054);
    return tint;
  });
  const main = channel(overlay,[ris],0x14cabb,true);
  const roof = channel(overlay,[new THREE.Vector3(-1.153,1.274,.897),
    new THREE.Vector3(.432,1.274,1.341)],0xf5ac45);
  const corner = channel(overlay,[new THREE.Vector3(-1.192,-.104,2.424),
    new THREE.Vector3(.461,-.43,2.424)],0xffbc68);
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
  let distance = .673;
  let phase = 0;
  return {
    update(t,dt,speed,mode,light) {
      sky.update(!!light);
      lightCity(!!light);
      const { isRis } = ch12ChannelMetrics(speed,mode);
      // Integrate speed: a parameter change must not teleport the vehicle.
      distance = (distance + dt * speed * .016) % TRACK;
      phase += dt * (1.064 + speed * .094);
      const p = roadPosition(distance);
      car.position.set(p.x,STREET+.003,p.z);
      car.rotation.y = p.yaw;
      antenna.getWorldPosition(rx);
      receiver.position.copy(rx);
      main.route.visible = isRis;
      const strength = .584 + .258 * Math.sin(phase) + .143 * Math.cos(1.79 * phase);
      main.update(rx,.565 * t,.931);
      roof.update(rx,.522 * t,isRis ? .277 : .79);
      corner.update(rx,.471 * t + .254, isRis ? .264 : strength);
      // Stop the dashed direct ray on the west wall of the occluding block.
      hit.position.lerpVectors(tx,rx,(-1.173 - tx.x)/(rx.x - tx.x));
      const v = cut.geometry.getAttribute('position');
      v.setXYZ(1,hit.position.x,hit.position.y,hit.position.z);
      v.needsUpdate = true;
      cut.computeLineDistances();
      gradients.forEach((m,i) => { m.opacity = isRis ? .653 + .31 * Math.sin(3.5*t-i*.69) : 0; });
      halos.forEach(({glow,inkRing},i) => {
        const u = (.357*t + i/3) % 1;
        glow.scale.setScalar(.081 + u*.477);
        inkRing.color.setHex(isRis ? 0x21efde : 0xffae47);
        inkRing.opacity = (1-u)*(isRis ? .996 : strength);
      });
    },
    dispose: sky.dispose,
  };
};
