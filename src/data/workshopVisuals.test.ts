import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { WORKSHOP_VISUALS, getWorkshopVisual, type WorkshopCaseKey } from './workshopVisuals.ts';

test('all 12 chapters have complete capstone workshop visual specifications', () => {
  for (let ch = 1; ch <= 12; ch++) {
    const expectedCases: WorkshopCaseKey[] = ch === 5 ? ['W1'] : ['W1', 'W2', 'W3'];
    for (const cid of expectedCases) {
      const spec = getWorkshopVisual(ch, cid);
      assert.ok(spec, `Missing visual spec for Chapter ${ch} ${cid}`);
      assert.equal(spec.chapter, ch);
      assert.equal(spec.caseId, cid);
      assert.ok(spec.title.length >= 6, `Title too short for ${ch}:${cid}`);
      assert.ok(spec.hardwareType.length >= 4, `hardwareType missing for ${ch}:${cid}`);
      assert.ok(spec.typicalScale.length >= 4, `typicalScale missing for ${ch}:${cid}`);
      assert.ok(spec.visualTakeaway.length >= 12, `visualTakeaway missing for ${ch}:${cid}`);
    }
  }
  assert.equal(Object.keys(WORKSHOP_VISUALS).length, 34);
});

test('every workshop visual image path resolves to an existing file in src/assets/images', () => {
  const rootDir = process.cwd();
  for (const [key, spec] of Object.entries(WORKSHOP_VISUALS)) {
    const paths = [spec.primaryImage, ...(spec.secondaryImage ? [spec.secondaryImage] : [])];
    for (const imgUrl of paths) {
      assert.ok(
        imgUrl.startsWith('/src/assets/images/'),
        `${key} image URL must start with /src/assets/images/: ${imgUrl}`,
      );
      const absPath = path.join(rootDir, imgUrl.slice(1));
      assert.ok(
        fs.existsSync(absPath),
        `${key} references missing image file on disk: ${absPath}`,
      );
      const stat = fs.statSync(absPath);
      assert.ok(stat.size > 10_000, `${key} image file unexpectedly small (${stat.size} B): ${absPath}`);
    }
  }
});
