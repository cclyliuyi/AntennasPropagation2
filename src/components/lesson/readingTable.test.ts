import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inquiries } from '../../data/inquiries.ts';
import { buildInquiryAiPrompt } from '../../utils/aiContextPack.ts';
import { compareReadings } from './readingTable.ts';
import { notebook, parseReading, readEntry, writeEntry, type Reading } from './record.ts';
import { firstScan } from './sampling.ts';

test('A held reading survives reload only with valid settings for that instrument', () => {
  for (const position of [-1, Infinity, NaN, '45', null, undefined])
    assert.equal(parseReading('5.3', { position }), undefined);
  assert.equal(parseReading('1.1', { position: 1 }), undefined);
  assert.equal(parseReading('1.5', { position: .2, observation: firstScan }), undefined);
  assert.equal(parseReading('5.3', { position: 45, observation: { kind: 'array', count: 10 } }), undefined);
  assert.deepEqual(parseReading('1.5', { position: .2, readings: ['stale'] }), { position: .2 });
  for (let step = 0; step <= 100; step++) {
    const ref = { position: 30, observation: { ...firstScan, extra: step / 20 } };
    assert.deepEqual(parseReading('8.4', ref), ref);
  }
});

test('The comparison reports physical changes separately from display choices', () => {
  const plate = { kind: 'reflection', plate: 'metal', magnetic: false, removed: false } as const;
  const a = { position: .5, observation: plate };
  const b = { position: .5, observation: { ...plate, magnetic: true } };
  const c = { position: .5, observation: { ...plate, removed: true } };
  assert.deepEqual(compareReadings('1.4', a, b).changed, []);
  const table = compareReadings('1.4', b, c);
  assert.deepEqual(table.changed, ['反射边界']);
  assert.deepEqual(table.result.map(row => [row.before, row.after]), [['0.000', '1.000'], ['2.000', '1.000']]);
  const at = (shared: boolean): Reading => ({ position: .2, observation: { kind: 'distance', shared } });
  const distance = compareReadings('1.5', at(false), at(true));
  assert.deepEqual(distance.changed, []);
  assert.ok(distance.result.every(row => !row.changed));
});

test('One frozen frame cannot substitute for a whole cycle in the evidence table', () => {
  const shot = (time: number, reveal = false) => ({ position: 30, observation: { ...firstScan, extra: .5, time, reveal } });
  assert.deepEqual(compareReadings('8.4', shot(.25), shot(.25, true)).changed, []);
  const table = compareReadings('8.4', shot(.25), shot(.5, true));
  assert.deepEqual(table.changed, ['定格时刻']);
  assert.deepEqual(table.result.slice(-2), [
    { label: '此刻相同', before: '6 / 6', after: '5 / 6', changed: true },
    { label: '整周期相同', before: '5 / 6', after: '5 / 6', changed: false },
  ]);
});

test('The live array, Markdown notebook and AI question all use the same two readings', () => {
  const array = (count: number): Reading => ({ position: 45, observation: { kind: 'array', count } });
  const comparison = array(8);
  const current = array(7);
  const table = compareReadings('5.3', comparison, current);
  assert.deepEqual(table.changed, ['接入阵元数']);
  assert.deepEqual(table.result.map(row => [row.before, row.after]),
    [['14.48°', '14.48°'], ['0.000 倍', '1.000 倍'], ['0.000', '0.143']]);
  const note = '少一副反而有了信号。';
  writeEntry('5.3', { ...current, comparison, note });
  const md = notebook();
  assert.ok(md.includes('| 图解对照 | 保留的读数 | 当前读数 |'));
  assert.ok(md.includes('| 相对单副 | 0.000 倍 | **1.000 倍** |'));
  assert.ok(md.includes('| 归一化场幅 | 0.000 | **0.143** |'));
  assert.ok(md.includes(note));
  const prompt = buildInquiryAiPrompt({ inquiry: inquiries.get('5.3')!, entry: readEntry('5.3'), x: 45 });
  assert.match(prompt, /保留的读数.*接入 8 副.*0\.000 倍/);
  assert.match(prompt, /当前读数.*接入 7 副.*1\.000 倍/);
  assert.match(prompt, /改变的条件　接入阵元数/);
  assert.match(prompt, /等我回答后/);
  assert.ok(prompt.includes(note));
  writeEntry('5.3', { ...current, note });
  assert.ok(!notebook().includes('图解对照'));
  assert.ok(notebook().includes(note));
});
