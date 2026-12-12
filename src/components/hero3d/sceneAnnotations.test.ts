import test from 'node:test';
import assert from 'node:assert/strict';
import { HERO_STAGE_SPECS, type HeroStageId } from '../../utils/heroStagePhysics.ts';
import { getHeroStageAnnotations } from './sceneAnnotations.ts';

const CHAPTER_STAGE_IDS: HeroStageId[] = [
  'ch01',
  'ch02',
  'ch03',
  'ch04',
  'ch05',
  'ch06',
  'ch07',
  'ch08',
  'ch09',
  'ch10',
  'ch11',
  'ch12',
];

test('every chapter ch01..ch12 exposes 3..6 well-formed finite 3D callout annotations', () => {
  for (const id of CHAPTER_STAGE_IDS) {
    const spec = HERO_STAGE_SPECS[id];
    const items = getHeroStageAnnotations(id, spec.defaultParam, spec.defaultMode);
    assert.ok(items.length >= 3 && items.length <= 6, `${id} should have 3..6 annotations, got ${items.length}`);
    const seenIds = new Set<string>();
    for (const item of items) {
      assert.ok(item.id.length > 0 && !seenIds.has(item.id), `${id} duplicate annotation id ${item.id}`);
      seenIds.add(item.id);
      assert.ok(item.label.trim().length > 0, `${id}.${item.id} must have non-empty label`);
      assert.equal(item.pos.length, 3);
      for (const coord of item.pos) {
        assert.ok(Number.isFinite(coord), `${id}.${item.id} coordinate must be finite`);
      }
    }
  }
});

test('ch04 switches annotations cleanly across Dipole, Yagi, and Helix modes', () => {
  const dipole = getHeroStageAnnotations('ch04', 0.5, 0);
  const yagi = getHeroStageAnnotations('ch04', 0.5, 1);
  const helix = getHeroStageAnnotations('ch04', 0.5, 2);
  assert.ok(dipole.some((a) => a.label.includes('振子')));
  assert.ok(yagi.some((a) => a.label.includes('引向器')));
  assert.ok(helix.some((a) => a.label.includes('螺旋')));
});

test('ch05 raises grating-lobe annotation only when array spacing & scan trigger grating', () => {
  const clean = getHeroStageAnnotations('ch05', 25, 0); // d = 0.5λ -> no grating
  const grating = getHeroStageAnnotations('ch05', 35, 1); // d = 0.85λ, 35° -> grating!
  assert.equal(clean.some((a) => a.id === 'grating'), false);
  assert.equal(grating.some((a) => a.id === 'grating'), true);
});

test('ch08 and ch12 adapt callouts to operating mode', () => {
  const nf = getHeroStageAnnotations('ch08', 0.4, 0);
  const mu = getHeroStageAnnotations('ch08', 0.4, 1);
  assert.ok(nf.some((a) => a.id === 'rayleigh'));
  assert.ok(mu.some((a) => a.id === 'beams'));

  const risOff = getHeroStageAnnotations('ch12', 45, 0);
  const risOn = getHeroStageAnnotations('ch12', 45, 1);
  assert.notEqual(
    risOff.find((a) => a.id === 'ris')?.label,
    risOn.find((a) => a.id === 'ris')?.label,
  );
});
