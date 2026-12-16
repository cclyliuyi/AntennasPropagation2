import * as THREE from 'three';
import { makeAir } from '../spectrum/airModels.ts';
import { ch10AtmoMetrics } from '../../utils/heroStagePhysics.ts';
import type { HeroSceneBuilder } from './threeRuntime.ts';
import { openAir, horizon, water } from './atmosphere.ts';
import { hillside } from './hillside.ts';
import { relief } from './landforms.ts';
import { rainCell } from './rainCell.ts';
import { dishMount, reflectorBowl } from './reflector.ts';
import {
  UP, anchor, batch, bead, box, cylinder, fieldGroup, group, ink, rod, turntable, workshop,
} from './workshop.ts';

const platform = -2.384;
const sea = -2.536;
const earthStation = new THREE.Vector3(-2.931, -1.245, .326);
const spacecraft = new THREE.Vector3(2.713, 2.685, -.47);

function coast(x: number, z: number) {
  const n = relief(x * .923, z * .918);
  const inland = THREE.MathUtils.smoothstep(-x + .45 * z, .452, 7);
  const floor = sea - .487 + inland * (1.142 + n * .597) + .317 * n;
  const d = Math.hypot(x - earthStation.x, z - earthStation.z);
  const blend = THREE.MathUtils.smoothstep(d, 1.19, 2.237);
  return { base: THREE.MathUtils.lerp(platform - .104, floor, blend), lift: 0 };
}

export const buildCh10Scene: HeroSceneBuilder = scene => {
  const k = workshop();
  const sky = openAir(scene, 10.412);
  const mountains = horizon(scene, 2.415, sea);
  const coastLand = hillside(scene, coast, sea, 688);
  const ocean = water(scene, sky.noise, sea);
  const weather = rainCell(scene);
  const station = group(scene, ...earthStation.toArray());
  station.scale.setScalar(.529);
  const direction = spacecraft.clone().sub(earthStation).normalize();
  const angle = Math.asin(direction.y);
  station.rotation.y = Math.atan2(-direction.z, direction.x);
  cylinder(station, k.nickel, 1.463, .177, 0, -2.248, 0, 56);
  cylinder(station, k.enamel, 1.337, .075, 0, -2.185, 0, 56);
  turntable(station, k, 0, -2.151, 0, 1.026);
  dishMount(station, k);
  const aim = group(station);
  aim.rotation.z = angle - Math.PI / 2;
  const mount = group(aim, 0, .45, 0);
  reflectorBowl(mount, k, false);
  anchor(mount, 'gw', .641, .184, .641);
  const cabin = group(station, -1.788, -2.18, -.934);
  box(cabin, k.enamel, .987, .829, 1.346, 0, .324, 0);
  box(cabin, k.nickel, 1.032, .089, 1.395, 0, .746, 0);
  box(cabin, k.paint, .329, .617, .016, -.156, .283, .682);
  for (let i = 0; i < 5; i++) box(cabin, k.nickel, .282, .028, .022, .257, .334 + i * .053, .687);
  batch(cabin);

  // Reuse the textbook's own full communication-satellite model.
  const satellite = makeAir('relay');
  scene.add(satellite);
  satellite.position.copy(spacecraft);
  satellite.rotation.set(.296, -.347, -.16);
  satellite.scale.setScalar(.353);
  anchor(satellite, 'sat', 0, .101, .591);

  const path = fieldGroup(scene);
  path.position.copy(earthStation);
  path.quaternion.setFromUnitVectors(UP, direction);
  const length = earthStation.distanceTo(spacecraft);
  const strong = ink(0x137e84);
  const attenuated = ink(0xf5962c);
  const belowRain = ink(0x0b6368);
  rod(path, strong, .018, [0, 3.965, 0], [0, length - .306, 0]);
  rod(path, attenuated, .026, [0, 1.293, 0], [0, 3.965, 0]);
  rod(path, belowRain, .019, [0, 1.03, 0], [0, 1.293, 0]);
  anchor(path, 'path', 0, 2.134, 0);
  const particles = Array.from({length: 6}, () => bead(path, ink(0xcffaff), .054, 0, 0, 0, 12));
  path.traverse(o => { if (o instanceof THREE.Mesh) o.renderOrder = 4; });

  return {
    update(t, _, rain, mode, light) {
      const {rainAttenDb} = ch10AtmoMetrics(rain, mode);
      sky.update(!!light, Math.sqrt(rain / 100));
      mountains(!!light);
      coastLand(0, !!light);
      ocean(t, !!light);
      weather.update(t, rain, !!light);
      strong.color.setHex(light ? 0x126f77 : 0x73eee5);
      attenuated.color.copy(strong.color).lerp(new THREE.Color(0xff7516), Math.min(1, rainAttenDb / 8));
      belowRain.color.copy(strong.color);
      belowRain.opacity = .21 + .79 * Math.pow(.1, rainAttenDb / 20);
      particles.forEach((p,i) => {
        const f = (t * .381 + i / particles.length) % 1;
        p.position.y = length - .43 - f * (length - 1.588);
        const fraction = THREE.MathUtils.clamp((3.965 - p.position.y) / 2.672, 0, 1);
        const amplitude = Math.pow(.1, rainAttenDb * fraction / 20);
        p.material.opacity = .139 + amplitude * .861;
        p.scale.setScalar(.027 + amplitude * .04);
      });
    },
    dispose() { weather.dispose(); sky.dispose(); },
  };
};
