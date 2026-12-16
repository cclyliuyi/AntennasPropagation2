import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  HERO_STAGE_SPECS, ch03PolarizationMetrics, ch04WireMetrics, ch05ArrayMetrics,
  ch08XlMimoMetrics, ch11IonoMetrics, computeHeroStageReadouts, wireGeometry,
} from '../../utils/heroStagePhysics.ts';
import { getHeroStageAnnotations } from './sceneAnnotations.ts';
import { createStudioPalette, disposeSceneSubtree } from './threeRuntime.ts';
import { bowlHeight, FOCUS, RADIUS } from './reflector.ts';
import { buildCh09Scene } from './fresnelValley.ts';
import { roadPosition, STREET, TRACK } from './city.ts';

test('electrical length labels follow log frequency and the chosen comparison object', () => {
  const instruments = ['发射塔', '铁塔', '鞭状天线', '手机', '毫米波阵列'];
  const references = ['珠穆朗玛峰', '高楼', '人高', '硬币', '硬币'];
  HERO_STAGE_SPECS.ch01.presets.forEach(({param}, i) => {
    const tags = getHeroStageAnnotations('ch01', param, 0);
    assert.ok(tags.find(t => t.id === 'ant')?.label.includes(instruments[i]));
    assert.ok(tags.find(t => t.id === 'ref')?.label.includes(references[i]));
  });
});

test('kr = 1 lies on the reference sphere and the probe moves outwards', () => {
  const [near, reference, far] = HERO_STAGE_SPECS.ch02.presets.map(p => {
    const tags = getHeroStageAnnotations('ch02', p.param, 0);
    const probe = tags.find(t => t.id === 'probe')!.pos;
    const centreX = tags.find(t => t.id === 'dipole')!.pos[0];
    const tag = tags.find(t => t.id === 'kr1')!.pos;
    const radius = Math.hypot(tag[0] - centreX, tag[1] - probe[1]);
    return (probe[0]-centreX) / radius;
  });
  assert.ok(near < reference && far > reference);
  assert.ok(Math.abs(reference - 1) < 1e-8);
});

test('the polarization trace, label and axial ratio agree even one degree from either limit', () => {
  for (const phase of [0, 1, 11, 45, 79, 89, 90]) {
    const m = ch03PolarizationMetrics(phase, 1);
    const reading = computeHeroStageReadouts('ch03', phase, 1);
    const marker = getHeroStageAnnotations('ch03', phase, 1).find(tag => tag.id === 'locus')!;
    const kind = phase === 0 ? '线' : phase === 90 ? '圆' : '椭圆';
    assert.ok(m.polLabel.startsWith(kind + '极化'));
    assert.ok(marker.sub?.startsWith(phase === 0 ? '直线' : kind));
    assert.equal(reading.readouts[0].value.includes('∞'), phase === 0);
    if (phase > 0) {
      const c = Math.cos(phase * Math.PI / 180);
      assert.ok(Math.abs(m.arLinear - Math.sqrt((1 + c) / (1 - c))) < 1e-9);
    }
  }
  for (const preset of HERO_STAGE_SPECS.ch03.presets) assert.equal(preset.mode, undefined);
  for (const mode of [0, 1, 2]) {
    const m = ch03PolarizationMetrics(45, mode);
    const power = (theta: number) => Math.cos(theta) ** (2 * m.order);
    const halfAngle = m.hpbwDeg * Math.PI / 360;
    assert.ok(Math.abs(power(halfAngle) - .5) < 1e-12);
    // Solid-angle integral of the field shape used in polarization.ts.
    const step = Math.PI / 8192;
    let integral = 0;
    for (let n = 0; n < 4096; n++) {
      const theta = (n + .5) * step;
      integral += power(theta) * Math.sin(theta) * step;
    }
    assert.ok(Math.abs(m.directivityDbi - 10 * Math.log10(2 / integral)) < 1e-5);
  }
});

test('both receiving rigs track distance and the Rayleigh boundary is exactly selectable', () => {
  const spec = HERO_STAGE_SPECS.ch08;
  const steps = (1 - spec.paramMin) / spec.paramStep;
  assert.ok(Math.abs(steps - Math.round(steps)) < 1e-9);
  for (const mode of [0, 1]) {
    let previousX = -Infinity;
    for (const r of [spec.paramMin, .42, 1, 1.5, spec.paramMax]) {
      const m = ch08XlMimoMetrics(r, mode);
      const tag = getHeroStageAnnotations('ch08', r, mode).find(t => t.id === (mode ? 'user1' : 'focus'))!;
      assert.equal(m.isNearField, r < 1);
      assert.ok(tag.sub?.includes(m.distM.toFixed(1) + ' m'));
      assert.ok(tag.pos[0] > previousX);
      previousX = tag.pos[0];
    }
  }
});

test('wire dimensions, annotations and array-factor thresholds use the physical controls', () => {
  const spec = HERO_STAGE_SPECS.ch04;
  for (const val of [spec.paramMin, .65, .7, spec.paramMax]) {
    const { spacing, turns } = wireGeometry(val);
    assert.ok(spec.paramFormat(val, 1).includes(spacing.toFixed(2)));
    assert.ok(spec.paramFormat(val, 2).includes(String(turns)));
    assert.ok(ch04WireMetrics(val, 2).family.includes(String(turns)));
  }
  for (const angle of [-55, -10, 0, 10, 22, 55]) for (const mode of [0,1,2]) {
    const show = getHeroStageAnnotations('ch05', angle, mode).some(t => t.id === 'grating');
    assert.equal(show, ch05ArrayMetrics(angle, mode).hasGrating);
  }
});

test('paraboloid has constant focus-to-aperture optical length', () => {
  for (const fraction of [0, .18, .51, .93, 1]) {
    const r = RADIUS * fraction;
    const y = bowlHeight(r);
    const length = Math.hypot(r, FOCUS - y) + bowlHeight(RADIUS) - y;
    assert.ok(Math.abs(length - (FOCUS + bowlHeight(RADIUS))) < 1e-9);
  }
});

test('the actual terrain mesh clears, grazes and finally blocks the direct ray', () => {
  const scene = new THREE.Scene();
  const palette = createStudioPalette();
  const model = buildCh09Scene(scene, palette, () => {});
  const ground = scene.getObjectByName('h3d-terrain') as THREE.Mesh;
  const point = (name: string) => scene.getObjectByName('h3d-anchor-' + name)!.getWorldPosition(new THREE.Vector3());
  try {
    for (const ratio of [.6, 0, -.55]) {
      model.update(0, 0, ratio, 0, true);
      scene.updateMatrixWorld();
      const from = point('tx'), to = point('rx'), peak = point('ridge');
      const top = new THREE.Raycaster(new THREE.Vector3(0, 4, 0),new THREE.Vector3(0,-1,0)).intersectObject(ground)[0];
      assert.ok(Math.abs(top.point.y - peak.y) < 1e-6);
      assert.equal(Math.sign(from.y - peak.y), Math.sign(ratio));
      if (ratio !== 0) {
        const ray = new THREE.Raycaster(from, to.clone().sub(from).normalize(), 0, from.distanceTo(to));
        assert.equal(ray.intersectObject(ground).length > 0, ratio < 0);
      }
    }
  } finally {
    model.dispose?.();
    disposeSceneSubtree(scene);
    for (const mat of Object.values(palette)) mat.dispose();
  }
});

test('clear sky removes the rain label and the HF transmitter shows MHz rather than a ratio', () => {
  const hasRain = (v: number) => getHeroStageAnnotations('ch10',v,1).some(a => a.id === 'rain');
  assert.equal(hasRain(0),false);
  assert.equal(hasRain(35),true);
  for (const mode of [0,1]) for (const ratio of [.9,1,1.85,3.05]) {
    const tags = getHeroStageAnnotations('ch11',ratio,mode);
    const m = ch11IonoMetrics(ratio, mode);
    assert.equal(tags.find(a => a.id === 'tx')?.sub, m.freqMhz.toFixed(1) + ' MHz');
    assert.equal(tags.some(a => a.id === 'escape'),ratio > 1);
  }
});

test('the city route closes continuously and remains behind the obstructing facade', () => {
  const steps = 186, ds = TRACK / steps;
  assert.deepEqual(roadPosition(0),roadPosition(TRACK));
  for (let i=0; i<steps; i++) {
    const a = roadPosition(ds*i), b = roadPosition(ds*(i+1));
    assert.ok(Math.abs(Math.hypot(b.x-a.x, b.z-a.z)-ds) < .0001);
    const carX = a.x - .824 * .221 * Math.cos(a.yaw);
    const carZ = a.z + .824 * .221 * Math.sin(a.yaw);
    const t = (-1.173 + 3.328)/(carX + 3.328);
    const hitZ = .783 + t * (carZ - .783);
    const hitY = STREET + 3.156 + t * (.437 - 3.156);
    assert.ok(hitZ > .082 && hitZ < 2.32);
    assert.ok(hitY < STREET+2.851 && hitY > STREET);
  }
});
