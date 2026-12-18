import assert from 'node:assert/strict';
import test from 'node:test';
import { HERO_STAGE_SPECS, computeHeroStageReadouts, roofAerial } from '../../utils/heroStagePhysics.ts';
import { getHeroStageAnnotations } from '../../components/hero3d/sceneAnnotations.ts';
import { overheadAmplitude, roofReading, roofSweep } from './RoofDesign.tsx';

function near(value: number, expected: number, tolerance = 1e-10) {
  assert.ok(Math.abs(value - expected) < tolerance, value + ' ≠ ' + expected);
}

test('4.0 车头转向后，电台位置、杆长与相对波长不变', () => {
  const spec = HERO_STAGE_SPECS.ch04;
  assert.equal(spec.defaultMode, 3);
  assert.equal(spec.defaultParam, .75);
  const tags = (mode: number) => getHeroStageAnnotations('ch04', .716, mode);
  const read = (mode: number) => computeHeroStageReadouts('ch04', .716, mode);
  assert.deepEqual(tags(3).find(t => t.id === 'incoming')?.pos, tags(4).find(t => t.id === 'incoming')?.pos);
  assert.deepEqual(read(3).readouts, read(4).readouts);
  assert.equal(roofAerial(.716, 4).heading - roofAerial(.716, 3).heading, 90);
  assert.equal(spec.paramFormat(.716, 4), '71.6 cm');
  assert.match(tags(4).find(t => t.id === 'whip')!.sub!, /71\.6 cm/);
  near(roofAerial(.716, 4).fraction * 2, roofReading(100, 71.6).equivalent);
});

test('4.8 四分之一波长、谐振、匹配是三件事，换台时保持杆长与半径', () => {
  const quarter = roofReading(100, 75);
  near(quarter.r, 36.6, .1);
  near(quarter.x, 21.6, .1);
  const tuned = roofReading(100, 71.6);
  near(tuned.x, 0, .2);
  near(tuned.r, 32, .1);
  near(tuned.vswr, 1.56, .01);
  near(tuned.returned, 100 * ((tuned.vswr - 1) / (tuned.vswr + 1)) ** 2);
  const retuned = roofReading(90, 71.6);
  near(retuned.equivalent, .9 * tuned.equivalent);
  near(retuned.x, -45, .1);
  near(retuned.vswr, 4, .01);
});

test('4.9 竖杆轴向零点不动，横杆的干涉零点随架高移动', () => {
  for (const h of [.25, .5, .75, 1]) near(overheadAmplitude(h, 90)[0], 0);
  near(overheadAmplitude(.5, 90)[1], 0);
  near(overheadAmplitude(.75, 90)[1], 2);
  near(overheadAmplitude(.5, 30)[1], 2);
  near(overheadAmplitude(1, 30)[1], 0);
});

test('4.8 中心频点都合格的两根杆，在 94 MHz 的结论不同', () => {
  const a=roofSweep(75), b=roofSweep(71.6);
  assert.ok(a[120].vswr<=2 && b[120].vswr<=2);
  assert.equal(a[60].frequency,94);
  assert.ok(a[60].vswr<=2 && b[60].vswr>2);
  assert.equal(roofSweep(25).filter(p=>p.vswr<=2).length,0);
});

