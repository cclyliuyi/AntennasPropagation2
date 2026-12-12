import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getLessonHardware,
  LESSON_HARDWARE_OVERRIDES,
  SANDBOX_HARDWARE,
} from './hardwareRealismCatalog.ts';
import { inquiries } from './inquiries.ts';

test('every image referenced in hardwareRealismCatalog exists on disk under src/assets/images', () => {
  const allSpecimens = [
    ...Object.entries(SANDBOX_HARDWARE),
    ...Object.entries(LESSON_HARDWARE_OVERRIDES),
  ];
  for (const [key, spec] of allSpecimens) {
    assert.ok(spec.image.startsWith('/src/assets/images/'), `${key} must use local asset path`);
    const rel = spec.image.replace(/^\//, '');
    const abs = path.resolve(process.cwd(), rel);
    assert.ok(fs.existsSync(abs), `Missing hardware image for ${key}: ${rel}`);
    assert.ok(spec.componentName.length >= 4, `${key} needs descriptive componentName`);
    assert.ok(spec.engineeringContext.length >= 12, `${key} needs engineeringContext`);
  }
});

test('every lesson in inquiries resolves to a realistic hardware specimen', () => {
  for (const id of inquiries.keys()) {
    const spec = getLessonHardware(id);
    assert.ok(spec, `Missing hardware specimen for lesson ${id}`);
    const rel = spec.image.replace(/^\//, '');
    assert.ok(fs.existsSync(path.resolve(process.cwd(), rel)), `Missing file for lesson ${id}: ${rel}`);
  }
});
