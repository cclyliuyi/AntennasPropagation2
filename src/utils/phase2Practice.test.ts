import test from 'node:test';
import assert from 'node:assert/strict';
import type { DerivationSpec } from '../data/ch01Data.ts';
import { buildDerivationClozeMap } from './derivationCloze.ts';
import { COUNTERFACTUAL_BANK } from './counterfactualLab.ts';
import { ALL_FERMI_CHALLENGES, evaluateFermiEstimate } from './fermiEstimation.ts';
import {
  PARAMETER_FITTING_SCENARIOS,
  buildFittingMarkdownReport,
  computeFitRmse,
  generateNoisyDataset,
} from './paramFittingLab.ts';
import { generateLabReportBundle, type CoreLabId } from './labReportGenerator.ts';

test('buildDerivationClozeMap produces 1-2 deterministic 3-option challenges with exactly one correct answer', () => {
  const sampleSpec: DerivationSpec = {
    id: 'D-TEST',
    title: '测试推导',
    section: '2.2',
    sandbox: 'S2',
    lo: 'LO-TEST',
    gist: '测试概要',
    steps: [
      { id: 's1', depth: 'core', tex: 'E_\\theta = \\frac{\\mathrm{j}k\\eta_0 I l}{4\\pi r}\\mathrm{e}^{-\\mathrm{j}kr}\\sin\\theta', narration: '起点表达式' },
      { id: 's2', depth: 'core', tex: 'S_r = \\frac{1}{2\\eta_0}|E_\\theta|^2 = \\frac{\\eta_0 k^2 I^2 l^2}{32\\pi^2 r^2}\\sin^2\\theta', narration: '远场平均坡印廷矢量', approx: { id: 'A1', drop: '1/r² 感应项', condition: 'kr >> 1', meter: 'S4' } },
      { id: 's3', depth: 'core', tex: 'U(\\theta,\\varphi) = r^2 S_r = \\frac{\\eta_0 k^2 I^2 l^2}{32\\pi^2}\\sin^2\\theta', narration: '辐射强度与距离无关', why: '球面面积按 r² 增长抵消 1/r² 衰减' },
      { id: 's4', depth: 'core', tex: 'D_0 = \\frac{4\\pi U_{\\max}}{P_{\\mathrm{rad}}} = 1.5', narration: '基本振子最大方向性系数' },
    ],
    recap: ['总结'],
  };

  const mapA = buildDerivationClozeMap(sampleSpec, sampleSpec.steps);
  const mapB = buildDerivationClozeMap(sampleSpec, sampleSpec.steps);
  const keys = Object.keys(mapA);

  assert.equal(keys.length, 2);
  assert.deepEqual(mapA, mapB, 'option ordering must be deterministic across renders');

  for (const key of keys) {
    const ch = mapA[key];
    assert.equal(ch.options.length, 3);
    assert.equal(ch.options.filter((o) => o.isCorrect).length, 1);
    const uniqueTex = new Set(ch.options.map((o) => o.tex.replace(/\s+/g, '')));
    assert.equal(uniqueTex.size, 3, 'all 3 candidate formulas must be distinct');
  }
});

test('all 12 counterfactual What-If items cover chapters 1-12 and evaluate cleanly with live kernels', () => {
  assert.equal(COUNTERFACTUAL_BANK.length, 12);
  const chapters = new Set(COUNTERFACTUAL_BANK.map((c) => c.chapter));
  assert.equal(chapters.size, 12, 'counterfactual bank must cover all 12 chapters');

  for (const item of COUNTERFACTUAL_BANK) {
    const res = item.evaluate();
    assert.ok(res.baselineValue.length > 0, `${item.id} baselineValue`);
    assert.ok(res.perturbedValue.length > 0, `${item.id} perturbedValue`);
    assert.ok(!res.baselineValue.includes('NaN'), `${item.id} baseline must not be NaN`);
    assert.ok(!res.perturbedValue.includes('NaN'), `${item.id} perturbed must not be NaN`);
    assert.ok(
      item.choices.some((c) => c.id === item.correctChoice),
      `${item.id} correctChoice must exist in choices`,
    );
  }
});

test('all 9 Fermi estimation challenges compute finite CODATA values and grade accurately', () => {
  assert.equal(ALL_FERMI_CHALLENGES.length, 9);
  for (const ch of ALL_FERMI_CHALLENGES) {
    const exact = ch.computeExact();
    assert.ok(Number.isFinite(exact) && exact > 0, `${ch.id} exact=${exact}`);

    const bullseye = evaluateFermiEstimate(ch, exact);
    assert.equal(bullseye.tier, 'bullseye');

    const off = evaluateFermiEstimate(ch, ch.scaleMode === 'db' ? exact + 25 : exact * 10);
    assert.equal(off.tier, 'off-order');
  }
});

test('all 4 parameter fitting scenarios generate reproducible noisy data and pass tolerance at true params', () => {
  assert.equal(PARAMETER_FITTING_SCENARIOS.length, 4);
  for (const scenario of PARAMETER_FITTING_SCENARIOS) {
    const dsA = generateNoisyDataset(scenario, 0);
    const dsB = generateNoisyDataset(scenario, 0);
    assert.deepEqual(dsA, dsB, `${scenario.id} seeded dataset must be reproducible`);

    const atTrue = computeFitRmse(scenario, dsA.points, dsA.trueParams);
    assert.equal(
      atTrue.passed,
      true,
      `${scenario.id} true params RMSE (${atTrue.rmse.toFixed(3)}) must be within target ${scenario.targetRmse}`,
    );

    const md = buildFittingMarkdownReport(scenario, dsA.trueParams, atTrue.rmse, atTrue.passed);
    assert.ok(md.includes('Python 复现代码'));
    assert.ok(md.includes('MATLAB 复现代码'));
    assert.ok(md.includes('本科生实验结论填空框架'));
  }
});

test('labReportGenerator generates runnable MATLAB (.m) scripts and reflection template for all 6 core labs', () => {
  const labs: Array<{ labId: CoreLabId; chapterNum: number }> = [
    { labId: 'ch04', chapterNum: 4 },
    { labId: 'ch05', chapterNum: 5 },
    { labId: 'ch07', chapterNum: 7 },
    { labId: 'ch08', chapterNum: 8 },
    { labId: 'ch10', chapterNum: 10 },
    { labId: 'ch12', chapterNum: 12 },
  ];

  for (const lab of labs) {
    const bundle = generateLabReportBundle({
      labId: lab.labId,
      chapterNum: lab.chapterNum,
      sectionLabel: `§${lab.chapterNum}.W`,
      labTitle: '测试实验',
      scenarioName: '默认工况',
      objective: '验证 MATLAB 桥接',
      formulaTex: 'c_0 = 299792458',
      parameters: [{ name: '测试参数', symbolTex: 'x', value: '1', unit: 'm' }],
      metrics: [{ name: '测试指标', symbolTex: 'y', value: '2', unit: 'dB', status: 'pass' }],
      numericParams: { freqGhz: 20, freqMhz: 300, ka: 0.4, nElements: 16 },
      conclusionNotes: ['测试结论'],
      dateStr: '2026-12-10',
    });
    assert.ok(bundle.matlabCode.includes('fprintf('), `${lab.labId} matlabCode`);
    assert.ok(bundle.markdown.includes('MATLAB (.m)'), `${lab.labId} markdown includes MATLAB`);
    assert.ok(bundle.markdown.includes('本科实验反思与误差分析填空框架'), `${lab.labId} markdown includes fill-in template`);
  }
});
