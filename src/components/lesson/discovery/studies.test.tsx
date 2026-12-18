import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import katex from 'katex';
import { HERO_STAGE_SPECS } from '../../../utils/heroStagePhysics.ts';
import { BOOK_CHAPTERS } from '../../../data/bookCatalog.ts';
import { inquiries } from '../../../data/inquiries.ts';
import { formatDisplayFormulaTex } from '../../../utils/formulaFit.ts';
import { expandAndAnnotateFormula } from '../../../utils/formulaSymbols.ts';
import { normalizeGbTex } from '../../../utils/gbMathNormalize.ts';
import { openingPositions } from '../radiation.ts';
import { compareReadings } from '../readingTable.ts';
import { parseReading, notebook, readingLines, writeEntry, type Reading } from '../record.ts';
import { readStudy, studies } from './registry.ts';
import { polarizationAt, positions, stepTo, studyClock, tabulate, type Positions } from './study.ts';

test('Every entry in the contents has exactly one working opening and a reachable next question', () => {
  const sections = BOOK_CHAPTERS.flatMap(ch => ch.sections.map(s => s.num));
  const existing = Object.keys(openingPositions);
  const heroes = Object.keys(HERO_STAGE_SPECS).filter(id => id !== 'cover').map(id => Number(id.slice(2)) + '.0');
  const all = [...heroes, ...existing, ...studies.keys()];
  assert.deepEqual(all.sort(), sections.sort());
  const body = sections.filter(id => inquiries.has(id));
  assert.equal(body.length, 92);
  assert.equal(sections.length - body.length, 2 * BOOK_CHAPTERS.length);
  for (const [id, s] of studies) {
    assert.ok(sections.includes(s.next[0]), id);
    assert.notEqual(s.next[0], id);
    assert.ok(s.axes[s.primary ?? 0], id);
    assert.ok(s.lead && s.test.every(Boolean) && s.caption && s.why[1] && s.why[3], id);
    const q = inquiries.get(id),
      axis = s.axes[0];
    if (q) assert.deepEqual([axis.min, axis.max, axis.step], [q.min, q.max, q.step], id);
    for (const a of s.axes) {
      assert.ok(a && a.min < a.max && a.step > 0, id);
      for (const v of [a.min, a.start, a.max, ...a.marks.map(m => m[0])]) assert.equal(stepTo(a, v), v, id);
    }
  }
});

test('Displayed derivations parse after the same typography conversion used by Formula', () => {
  for (const [id, study] of studies) {
    const tex = study.why[2];
    if (!tex) continue;
    const expr = expandAndAnnotateFormula(formatDisplayFormulaTex(normalizeGbTex(tex)), false);
    assert.doesNotThrow(
      () => katex.renderToString(expr, { displayMode: true, strict: false, throwOnError: true }),
      id + ' ' + expr,
    );
  }
});

test('Preset combinations keep stable comparison columns and finite evidence', () => {
  for (const [id, s] of studies) {
    const settings = (i: number) => {
      const a = s.axes[i];
      return a ? new Set([a.min, a.max, a.start, ...a.marks.map(m => m[0])]) : [0];
    };
    const names = s.readings(...positions(s)).map(r => r[0]);
    assert.equal(names.length, new Set(names).size, id);
    for (const x of settings(0))
      for (const y of settings(1))
        for (const z of settings(2)) {
          const r = tabulate(s, [x, y, z]);
          assert.deepEqual(
            r.readings.map(row => row[0]),
            names,
            id,
          );
          assert.doesNotMatch(JSON.stringify([r, s.notice(x, y, z)]), /NaN|Infinity|undefined|null/, id);
        }
  }
});

test('Diagrams render real SVG geometry at default settings and both extremes', () => {
  for (const [id, s] of studies) {
    for (const mode of ['min', 'start', 'max'] as const) {
      const [x, y, z] = s.axes.map(a => a![mode]);
      const props = {
        x,
        y: y ?? 0,
        z: z ?? 0,
        t: mode === 'min' ? 0 : mode === 'max' ? 1 : 0.16,
        set: () => {},
        setXY: () => {},
      };
      const svg = renderToStaticMarkup(<svg>{s.picture(props)}</svg>);
      assert.match(svg, /<(?:line|path|polyline|rect|circle)\b/, id);
      assert.doesNotMatch(svg, /NaN|Infinity|undefined|(?:r|width|height)="-\d/, id + ' ' + mode);
    }
  }
});

const values = (id: string, ...p: Positions) =>
  studies
    .get(id)!
    .readings(...p)
    .map(row => row[1]);
test('The investigations distinguish field, power, measurement reference and geometry', () => {
  assert.deepEqual(values('1.6', 0.5, 1, 0), ['0.25 W', '0.75 W', '0.45 W']);
  assert.equal(values('2.5', 90, 0, 0)[1], '0 W/m²');
  assert.equal(values('3.5', 4, 1, 0)[2], values('3.5', 2, 0, 0)[2]);
  assert.deepEqual(values('4.9', 0.75, 90, 0), ['0', '2']);
  assert.equal(values('5.12', 12.5, 0, 0)[1], '23.58°');
  assert.equal(values('5.12', 12.5, 1, 0)[1], '30°');
  assert.equal(values('5.14', 30, 0.75, 0.1)[2], '2 个');
  assert.equal(values('5.14', 30, 0.5, 0.1)[2], '1 个');
  assert.equal(values('6.6', 0.25, 10, 0)[2], values('6.6', 0.5, 20, 0)[2]);
  assert.deepEqual(values('6.8', 100, 0, 0), ['0°', '100%', '56.25%']);
  assert.equal(values('7.7', 0.5, 0, 0)[2], '−49.18 MHz');
  assert.equal(values('7.7', 0.5, 0.5, 0)[2], '0 MHz');
  assert.equal(values('8.7', 2, 0, 0)[2], '14 dB');
  assert.equal(values('8.7', 2, 1, 0)[2], '10 dB');
  assert.equal(values('9.3', 2, 14, 0)[0], values('9.3', 8, 14, 0)[0]);
  assert.deepEqual(values('10.4', 99.99, 0, 0).slice(0, 1), ['52.56 min']);
  assert.equal(values('11.5', 50, 1, 0)[2], '0 m');
  assert.equal(values('12.4', 30, 0, 0)[2], '11.46 ms');
  assert.equal(values('12.4', 60, 1, 0)[2], '5.73 ms');
  assert.equal(values('12.4', 120, 1, 0)[2], '2.87 ms');
  assert.equal(values('12.7', 10, 60, 0)[2], '55.49 Mbit/s');
  for (let i = 0; i < 3; i++)
    for (let j = 0; j <= 3; j++) {
      assert.equal(values('12.8', i, j, 0)[1], j === i + 1 ? '100%' : '0.25%');
    }
});

test('The polarization diagrams agree on the sense of a positive phase lead', () => {
  for (const sign of [1, -1]) {
    const view = sign > 0 ? 0 : 1;
    const [x, y] = polarizationAt(0.25, (sign * Math.PI) / 2, 0.5);
    assert.ok(Math.abs(x) < 1e-12);
    assert.equal(y, -sign * 0.5);
    assert.deepEqual(values('3.3', 45, view, 0), [sign > 0 ? '+90°' : '−90°', '62.5%']);
    assert.equal(values('7.5', 90, view, 0)[2], sign > 0 ? '顺时针' : '逆时针');
  }
});

const held = (section: string, position: number, y = 0, z = 0): Reading => ({
  position,
  observation: { kind: 'instrument', section, y, z },
});
test('Every exercise can restore all its axes. Only actual physical changes count as such', () => {
  for (const [id, s] of studies) {
    if (!inquiries.has(id)) continue;
    const p: Positions = [s.axes[0].max, s.axes[1]?.max ?? 0, s.axes[2]?.max ?? 0];
    const reading = held(id, ...p);
    assert.deepEqual(parseReading(id, JSON.parse(JSON.stringify(reading))), reading, id);
    assert.deepEqual(readStudy(id, p[0], reading.observation), tabulate(s, p), id);
    assert.equal(parseReading(id, held('other', ...p)), undefined, id);
    assert.equal(parseReading(id, held(id, p[0], p[1] + 1, p[2])), undefined, id);
  }
  const graph = compareReadings('3.1', held('3.1', -3), held('3.1', -3, 1));
  assert.deepEqual(graph.changed, []);
  assert.deepEqual(graph.views, ['纵轴']);
  assert.ok(graph.result.every(row => !row.changed));
  const camera = compareReadings('5.9', held('5.9', 0.8, 0.6, 0), held('5.9', 0.8, 0.6, 90));
  assert.deepEqual(camera.views, ['镜头仰角']);
  assert.deepEqual(camera.changed, []);
  assert.ok(camera.result.every(row => !row.changed));
  assert.equal(values('5.9', 0.8, 0.8, 28)[1], '无实数值');
  assert.equal(values('5.9', 0.8, 0.6, 28)[1], '0');
  assert.equal(values('5.13', 0.5, 1, 0)[1], '0');
  assert.equal(values('5.13', 0.5, 2, 0)[1], '1');
});

test('The opening and exported notebook distinguish pinned readings from the fixed exercise', () => {
  const id = '5.12';
  const entry = { ...held(id, 12.5, 1), comparison: held(id, 12.5, 0), note: '只改变补偿方式' };
  const readings = readingLines(id, 12.5, entry).join(' ');
  assert.match(readings, /改变的条件　补偿方式/);
  assert.match(readings, /23.58°/);
  assert.match(readings, /30°/);
  writeEntry(id, entry);
  writeEntry('1.6', { ...held('1.6', 0.5), comparison: held('1.6', 0.2) });
  const md = notebook();
  for (const part of ['23.58°', '30°', '只改变补偿方式', '公式练习读数（按本节固定条件）']) assert.ok(md.includes(part), part);
  assert.match(md, /\\\|Γ\\\|/);
});

test('1.7 在不同频率下，单步和动画对应相同的物理时间', () => {
  for (const mhz of [100, 500, 1000, 2000]) {
    const { periodMs, step } = studyClock(studies.get('1.1')!, mhz);
    assert.equal(step * 1000 / mhz, .25);
    assert.equal(periodMs * step, 637.5);
  }
});

test('2.4 中 H 滞后 E 90° 时，八分之一周期流出，八分之三周期流入', () => {
  const s = studies.get('2.5')!;
  const picture = (t:number) => renderToStaticMarkup(<svg>
    {s.picture({x:90, y:0, z:0, t, set:()=>{}, setXY:()=>{}})}
  </svg>);
  assert.match(picture(.125), />1 W\/m²</);
  assert.match(picture(.375), />−1 W\/m²</);
});

test('10.1 的水平射线和参照线从同一高度起步，临界梯度两侧高度差对称', () => {
  const s=studies.get('10.1')!;
  function picture(x: number) {
    const args = { x, y:0, z:0, t:0, set:()=>{}, setXY:()=>{} };
    return renderToStaticMarkup(<svg>{s.picture(args)}</svg>);
  }
  const level=picture(-157);
  assert.match(level,/<line (?=[^>]*x1="249")(?=[^>]*x2="475")(?=[^>]*y1="192")(?=[^>]*y2="192")/);
  assert.match(level,/cx="475" cy="192"/);
  assert.match(level,/29 km 处离地 40.0 m/);
  assert.match(picture(-147),/44.2 m/);
  assert.match(picture(-167),/35.8 m/);
});
