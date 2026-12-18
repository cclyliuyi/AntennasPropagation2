import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  computeFullPatternMetrics, computeEfficiencyChain, computeImpedanceBandwidth, directivityFromU,
  polarizationEllipse, polarizationLossFactor, jonesFromParams, reflectionFromImpedance, seriesRlcImpedance,
} from '../../kernel/metrics/index.ts';
import { ch03 } from '../lesson/discovery/ch03.tsx';
import { positions } from '../lesson/discovery/study.ts';
import { PatternReader, circularPoint } from './PatternReader.tsx';
import { S2SolidAngleIntegrator, comparisonPattern, integrateComparison } from './S2SolidAngleIntegrator.tsx';
import { SmithS11 } from './SmithS11.tsx';
import { PolarizationViewer } from './PolarizationViewer.tsx';
import { circularFarField, efficiencyTrial, isThreeMetreProbe, polarizationHint, probeField, probeMHz } from './readingConditions.ts';
import { CH03_DERIVATIONS } from '../../data/ch03Data.ts';
import { S3EfficiencyWaterfall } from './S3EfficiencyWaterfall.tsx';

test('3.2–3.4 constrained comparisons use the actual meter tolerances and first actions', () => {
  assert.deepEqual([.25,.10].map(p => directivityFromU(t => comparisonPattern(t,p),1,1,12).directivityDbi.toFixed(2)),
    ['8.46','9.84']);
  const passBand = (q: number) => computeImpedanceBandwidth(f => seriesRlcImpedance(f, 2.45e9, 50, q), 2.45e9, 2, 50, .3);
  assert.deepEqual([10,20].map(q => {
    const bw = passBand(q);
    return [bw.fLowHz, bw.fHighHz].map(f => Math.round(f! / 1e6));
  }), [[2365,2538],[2407,2494]]);
  assert.equal(reflectionFromImpedance({r:50,x:0},75).vswr.toFixed(2),'1.50');
  assert.deepEqual([.705,.71].map(ecdLinear =>
    computeEfficiencyChain({ pinDbm:30, gammaMag:1/3, ecdLinear, directivityDbi:8 }).eirpDbm >= 36
  ), [false,true]);
  assert.equal(polarizationEllipse(1,.8,-90).arDb.toFixed(2),'1.94');
  const html = renderToStaticMarkup(<><SmithS11/><S3EfficiencyWaterfall/><PolarizationViewer/></>);
  assert.match(html, /恢复初始阻抗.*Q = 10.*Q = 20.*恢复 G1 初始条件.*恢复 G2 初始条件.*只把相位调到 −90°/);
});

test('圆口径游标保留最高副瓣角度的小数，不能按最邻近的整度读数', () => {
  const spec = {id: 'uniformCircular', diamLambda: 10, placement: 'aperture'} as const;
  const metrics = computeFullPatternMetrics(spec).eCut;
  const atPeak = circularPoint(spec, Number(metrics.maxSllAngleDeg!.toFixed(2)), -40);
  assert.equal(atPeak.angleDeg, 9.45);
  assert.equal(atPeak.db.toFixed(2), '-17.57');
  assert.equal((100*atPeak.power).toFixed(2), '1.75');
  assert.equal(atPeak.db.toFixed(2), metrics.maxSllDb!.toFixed(2));
});

test('3.2 与 3.3 的相邻验收档分处门槛两侧', () => {
  const side = [.18, .19].map(p => integrateComparison(p));
  assert.deepEqual(side.map(s => s.directivityDbi.toFixed(2)), ['9.05', '8.96']);
  for (const s of side) assert.ok(Math.abs(1 / s.omegaA - s.directivity/(4*Math.PI)) < 1e-10);
  const lowEnd = [17,18].map(q => reflectionFromImpedance(seriesRlcImpedance(2.40e9, 2.45e9, 50, q), 50));
  assert.deepEqual(lowEnd.map(s => s.vswr.toFixed(3)), ['1.989','2.067']);
  const power = [.705,.71].map(ecdLinear =>
    computeEfficiencyChain({pinDbm:30, gammaMag:1/3, ecdLinear, directivityDbi:8}).eirpDbm.toFixed(3));
  assert.deepEqual(power, ['35.970', '36.001']);
});

test('相位调到 −90° 后，还需核对不同接收方向，电场等幅时三处均为一半', () => {
  const received = (ratio: number) => [0,45,90].map(angle =>
    Math.round(100 * polarizationLossFactor(jonesFromParams(Infinity, angle, 'linear'), polarizationEllipse(1,ratio,-90).jones).plf));
  assert.deepEqual(received(.8), [61,50,39]);
  assert.deepEqual(received(1), [50,50,50]);
});

test('The first three views use the same broadside Hertzian source', () => {
  const intro = ch03.find(study => study.id === '3.1')!;
  const half = 10 * Math.log10(0.5);
  assert.deepEqual(intro.readings(half, 0, 0).map(row => row[1]), ['50%', '70.71%', '90°']);
  assert.deepEqual(intro.readings(-3, 1, 0), intro.readings(-3, 0, 0));
  const reader = renderToStaticMarkup(<PatternReader />);
  const sphere = renderToStaticMarkup(<S2SolidAngleIntegrator />);
  assert.match(reader, /<option value="hertz" selected/);
  assert.match(reader, /aria-pressed="true">正侧面 90°/);
  assert.match(reader, /90\.00°/);
  assert.match(sphere, /aria-pressed="true">基本振子/);
  assert.match(sphere, /aria-pressed="true">无副瓣/);
  assert.match(circularFarField(10), /200λ.*200 m.*三米处尚不满足/);
  assert.match(circularFarField(5), /50λ/);
  assert.doesNotMatch(circularFarField(1), /尚不满足/);
  assert.match(sphere, /8\.3776 sr/);
  assert.match(sphere, /1\.76 dBi/);
  assert.doesNotMatch(reader + sphere, /NaN|undefined|Infinity|katex-error/);
});

test('The comparison changes sidelobe energy while preserving the whole 60 degree main beam', () => {
  const rad = Math.PI / 180;
  const calc = (peak: number) => directivityFromU(theta => comparisonPattern(theta, peak), 1, 1, 12);
  const baseline = calc(0);
  assert.ok(Math.abs(baseline.directivity - 12.8) < 1e-9);
  let previous = baseline;
  for (const peak of [0.1, 0.15, 0.25, 0.4]) {
    for (let i = -60; i <= 60; i++) {
      assert.equal(comparisonPattern(i * rad, peak), comparisonPattern(i * rad, 0));
    }
    assert.ok(Math.abs(comparisonPattern(30 * rad, peak) - 0.5) < 1e-12);
    assert.equal(comparisonPattern(90 * rad, peak), peak);
    const result = calc(peak);
    assert.ok(result.omegaA > previous.omegaA);
    assert.ok(result.directivity < previous.directivity);
    previous = result;
  }
});

test('Following D2, D3 and D5 can change the fixed conditions of the next reading task', () => {
  const preset = (id: 'D2' | 'D3' | 'D5', label: string) => {
    const step = CH03_DERIVATIONS[id].steps.find(item => item.sandboxActionLabel?.includes(label));
    assert.ok(step?.sandboxPreset);
    return step.sandboxPreset;
  };
  const d2 = preset('D2', '典型效率链示例');
  const chain = computeEfficiencyChain({ pinDbm: Number(d2.pinDbm), gammaMag: Number(d2.gammaMag),
    ecdLinear: Number(d2.ecdLinear), directivityDbi: Number(d2.dDbi) });
  assert.equal(efficiencyTrial(chain).matches, false);
  assert.equal(efficiencyTrial(chain).maximumDbm.toFixed(2), '35.82');
  assert.ok(efficiencyTrial(computeEfficiencyChain({pinDbm:30, gammaMag:1/3, ecdLinear:.71, directivityDbi:8})).matches);
  const d3 = preset('D3', '等幅同相');
  assert.match(polarizationHint(Number(d3.ratio), Number(d3.deltaDeg)), /恢复 G2 初始条件/);
  assert.match(polarizationHint(Number(d3.ratio), -90), /已经等幅/);
  assert.equal(polarizationHint(.8, -90), '');
  const d5 = preset('D5', '抛物面');
  assert.equal(isThreeMetreProbe(String(d5.antenna), probeMHz, probeField, .02), false);
  assert.equal(isThreeMetreProbe('hertz', 300, 10, .02), false);
  assert.equal(isThreeMetreProbe('hertz', probeMHz, probeField, .02), true);
});

test('Each blind case has one restorative experiment and only a justified diagnosis passes', () => {
  const review = ch03.find(study => study.id === '3.8')!;
  const initial = positions(review);
  assert.deepEqual(initial, [0, 0, 0]);
  const causes = ['指向偏离', '端口失配', '极化偏转', '距离变远', '辐射效率低'];
  const original = review.readings(...initial);
  assert.equal(original[0][1], '0.125 mW');
  assert.match(original[1][1], /−3\.01 dB/);
  for (const [group, cause] of causes.entries()) {
    const answer = review.axes[2]!.choices!.indexOf(cause);
    assert.ok(answer > 0);
    assert.deepEqual(review.readings(group, 0, answer), original);
    for (let trial = 0; trial <= 5; trial++) {
      const reading = review.readings(group, trial, 0);
      assert.equal(reading[0][1], trial === answer ? '0.250 mW' : '0.125 mW');
      for (let guess = 0; guess <= 5; guess++) {
        assert.deepEqual(review.readings(group, trial, guess), reading);
        const [feedback] = review.notice(group, trial, guess);
        assert.equal(feedback.includes('判断正确'), trial === answer && guess === answer, group + '/' + trial + '/' + guess);
      }
      const svg = renderToStaticMarkup(<svg>{review.picture({
        x: group, y: trial, z: answer, t: 0, set: () => {}, setXY: () => {},
      })}</svg>);
      assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
      assert.ok(svg.includes(reading[0][1]));
    }
  }
  assert.deepEqual(review.readings(...positions(review)), original);
});
