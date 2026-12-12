import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inquiries } from '../../data/inquiries.ts';
import { LESSON_SCENES, getLessonScene } from './lessonScenes.ts';

test('Every one of the 92 inquiries has an explicit topic-matched scene spec', () => {
  const ids = [...inquiries.keys()];
  assert.equal(ids.length, 92);
  for (const id of ids) {
    const spec = LESSON_SCENES[id];
    assert.ok(spec, `Missing scene spec for lesson ${id}`);
    assert.equal(spec.id, id);
    assert.equal(spec.chapter, Number(id.split('.')[0]));
    assert.ok(spec.device.trim().length >= 6, `Device label too short for ${id}`);
    assert.ok(spec.sceneHint.trim().length >= 12, `Scene hint too short for ${id}`);
  }
  assert.equal(Object.keys(LESSON_SCENES).length, ids.length);
});

test('Chapter 3 lessons each have distinct physical scene kinds matching their own topics', () => {
  const ch3 = [...inquiries.keys()].filter((id) => id.startsWith('3.'));
  assert.equal(ch3.length, 7);
  const kinds = new Set(ch3.map((id) => getLessonScene(id).kind));
  assert.equal(kinds.size, 7, 'All 7 sections of Chapter 3 must have distinct physical diagrams');
  assert.equal(getLessonScene('3.4').kind, 'txline-vswr');
  assert.equal(getLessonScene('3.3').kind, 'polarization-dipole');
  assert.equal(getLessonScene('3.1').kind, 'pattern-beamwidth');
  assert.equal(getLessonScene('3.2').kind, 'efficiency-power-split');
  assert.equal(getLessonScene('3.5').kind, 'effective-aperture');
  assert.equal(getLessonScene('3.6').kind, 'spherical-spreading');
  assert.equal(getLessonScene('3.7').kind, 'link-margin-range');
});

test('Every chapter uses distinct section-specific apparatus titles and diverse visual kinds', () => {
  for (let ch = 1; ch <= 12; ch++) {
    const ids = [...inquiries.keys()].filter((id) => Number(id.split('.')[0]) === ch);
    const devices = new Set(ids.map((id) => getLessonScene(id).device));
    const kinds = new Set(ids.map((id) => getLessonScene(id).kind));
    assert.equal(devices.size, ids.length, `Chapter ${ch} has duplicate apparatus device titles`);
    assert.ok(kinds.size >= Math.min(5, ids.length - 1), `Chapter ${ch} lacks scene diversity (${kinds.size}/${ids.length})`);
  }
});
