import test from 'node:test';
import assert from 'node:assert/strict';
import { BOOK_CHAPTERS } from '../data/bookCatalog.ts';
import {
  exportBenchmarksCsv,
  exportBenchmarksJson,
  runLiveGoldenBenchmarks,
} from './goldenBenchmarks.ts';

test('all 36 live golden benchmarks across 12 chapters pass within strict tolerances', () => {
  const suite = runLiveGoldenBenchmarks(true);
  assert.equal(suite.liveTotalCount, 36);

  const failed = suite.liveEntries.filter((e) => !e.passed);
  assert.deepEqual(
    failed.map((f) => `${f.id}: got ${f.computedText} vs ref ${f.referenceText}`),
    [],
  );
  assert.equal(suite.livePassedCount, suite.liveTotalCount);

  // Verify every chapter 1..12 has exactly 3 representative live benchmarks and valid section refs
  for (const ch of BOOK_CHAPTERS) {
    const chEntries = suite.liveEntries.filter((e) => e.chapter === ch.id);
    assert.equal(chEntries.length, 3, `Chapter ${ch.id} should have 3 benchmarks`);
    for (const entry of chEntries) {
      assert.ok(
        ch.sections.some((s) => s.num === entry.section),
        `Benchmark ${entry.id} section ${entry.section} missing from Chapter ${ch.id}`,
      );
    }
  }
});

test('benchmark CSV and JSON exports serialize cleanly', () => {
  const suite = runLiveGoldenBenchmarks();
  const csv = exportBenchmarksCsv(suite.liveEntries);
  assert.ok(csv.startsWith('\uFEFF基准编号,章节,小节'));
  assert.ok(csv.includes('CH01-G01'));
  assert.ok(csv.includes('CH12-G03'));

  const json = JSON.parse(exportBenchmarksJson(suite));
  assert.equal(json.liveVerifiedCount, 36);
  assert.equal(json.livePassedCount, 36);
  assert.equal(json.benchmarks.length, 36);
});
