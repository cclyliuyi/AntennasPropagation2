import { LINK_BUDGET_PRESETS, evaluateLinkBudget } from '../../kernel/metrics/index.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { BOOK_CHAPTERS, searchBookIndex } from '../../data/bookCatalog.ts';
import { CH03_SECTIONS, CH03_DATASHEET_ROWS } from '../../data/ch03Data.ts';
import { probeReading } from '../ch02/ProbeLesson.tsx';
import { resolveSectionDomIds } from '../../utils/sectionAnchorResolver.ts';
import { fieldAt, receiverAt, linkScale, FieldTrace, RadioProjection, FrequencyTrial } from './Measurements.tsx';
import { noiseReading, NoiseTrial } from './NoiseTrial.tsx';
import { S6ApertureNoise } from '../../components/ch03/S6ApertureNoise.tsx';

function near(x: number, y: number, tolerance = 1e-10) {
  assert.ok(Math.abs(x-y) < tolerance, x + ' vs ' + y);
}

test('3.1 starts with the same probe as chapter 2, then removes current and radius', () => {
  for (const theta of [0, 45, 80, 90, 135, 180]) {
    const one = fieldAt(theta);
    near(one.flux, probeReading(theta).flux);
    near(fieldAt(theta, 6).intensity, one.intensity);
    near(fieldAt(theta, 6, .5).field, one.field / 4);
    near(fieldAt(theta, 6, .5).pn, one.pn);
  }
  near(fieldAt(45).pn, .5);
  const output = renderToStaticMarkup(<FieldTrace/>);
  assert.match(output, /正侧面峰值.*完整场解.*1\.254.*只留辐射项.*1\.256.*0\.14/s);
  near(fieldAt(135).pn, .5);
});

test('3.4–3.6: two receive calculations and Friis give the same answer with projection and spreading', () => {
  const ideal = receiverAt(0);
  near(ideal.prByApertureW * 1000, .25, .0002);
  for (const angle of [0, 45, 90, 135, 180]) {
    const r = receiverAt(angle);
    near(r.prByVoltageW, r.prByApertureW);
    near(r.prByApertureW, probeReading(90).power * (1.5 / (12 * Math.PI)) ** 2 * r.projection ** 2);
    near(r.prByApertureW, receiverAt(angle, 6).prByApertureW * 4);
  }
  near(receiverAt(45).prByVoltageW / ideal.prByVoltageW, .5);
  near(receiverAt(180).projection, -1);
  assert.equal((4 * receiverAt(60).projection ** 2).toFixed(2), '1.00');
  assert.equal((4 * receiverAt(61).projection ** 2).toFixed(2), '0.94');
  for (const scale of [1, 2, 4]) {
    const oneArea = linkScale(scale, false, 1000, true);
    near(oneArea.gain, 100);
    near(oneArea.pr, linkScale(1, false, 1000).pr);
    near(oneArea.pr / linkScale(scale, false, 2000, true).pr, 4);
  }
  for (const area of [true, false]) {
    near(linkScale(2, area, 1000).pr / linkScale(1, area, 1000).pr, area ? 4 : .25);
  }
});

test('3.7: hot ground and wider noise bandwidth each erase the original margin', () => {
  const cold = noiseReading(90, 1, 1.5, .8);
  const warm = noiseReading(0, 1, 1.5, .8);
  const wide = noiseReading(90, 2, 1.5, .8);
  near(cold.taK, 10, .001);
  near(warm.taK, 150, .001);
  near(cold.margin, .91, .01);
  near(warm.margin, -1.14, .01);
  near(wide.margin, -2.10, .01);
  near(wide.margin - cold.margin, -10 * Math.log10(2));
});

test('Chapter 3 experiments render finite initial readings and open to the same section as the catalog', () => {
  const html = renderToStaticMarkup(<><FieldTrace/><RadioProjection/><S6ApertureNoise/><FrequencyTrial/><NoiseTrial/></>);
  assert.doesNotMatch(html, /NaN|Infinity|katex-error/);
  assert.match(html, /0\.2498 mW/);
  assert.deepEqual(BOOK_CHAPTERS[2].sections, CH03_SECTIONS.map(({num, title}) => ({num, title})));
  for (const section of CH03_SECTIONS) assert.equal(resolveSectionDomIds(3,section.num)[0],section.id);
  for (const row of CH03_DATASHEET_ROWS) assert.equal(resolveSectionDomIds(3,row.sectionNum)[0],row.sectionId);
  assert.equal(searchBookIndex('史密斯圆图').find(x=>x.id==='idx-3-smith')?.section, '3.3');
  assert.equal(searchBookIndex('极化椭圆').find(x=>x.id==='idx-3-pol')?.section, '3.4');
});


test('3.7: the link budget debits each loss once at its own reference plane', () => {
  const input = LINK_BUDGET_PRESETS.wifi.input;
  const baseline = evaluateLinkBudget(input);
  const withLoss = evaluateLinkBudget({
    ...input, txFeederLossDb: 1, txMismatchLossDb: .5, rxFeederLossDb: .2, rxMismatchLossDb: .4,
    polLossDb: 3, pointingLossDb: 1.2, pathLosses: [{ name: '穿墙', db: 3.5 }],
  });
  near(baseline.eirpDbm - withLoss.eirpDbm, 1.5);
  near(baseline.prDbm - withLoss.prDbm, 9.8);
  near(baseline.marginDb - withLoss.marginDb, 9.8);
  near(withLoss.conservationErrorDb, 0);
  assert.equal(withLoss.steps.find(s => s.label === '穿墙')?.deltaDb, -3.5);
});
