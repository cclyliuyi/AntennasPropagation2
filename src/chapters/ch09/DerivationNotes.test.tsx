import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { Formula } from '../../components/Formula.tsx';
import {
  evaluateProfile, evaluateTwoRay, evaluateGroundReflection, evaluateGroundWave,
  GROUND_PRESETS, propFsplDb, knifeEdgeLossDb, propFresnelCS, diffractionF,
  losDistanceKm, earthBulgeM,
} from '../../kernel/propGround/index.ts';
import { CH09_DERIVATIONS, CH09_WHAT_IF } from '../../data/ch09Data.ts';
import { DerivationNotes } from './DerivationNotes.tsx';

const render = (id: string, open = true) => renderToStaticMarkup(
  <DerivationNotes id={id} initiallyOpen={open}>
    {Object.hasOwn(CH09_DERIVATIONS, id) && <div id={'deriv-' + id}>原有演算</div>}
  </DerivationNotes>,
);

test('各节先给主式，展开后可读中间变形和算例，旧推导锚点保持唯一', () => {
  for (let index = 1; index <= 8; index++) {
    const id = 'D' + index;
    const folded = render(id, false);
    assert.equal(folded.match(/class="katex-display"/g)?.length, 1);
    assert.ok(folded.includes('id="deriv-' + id + '"'));
    assert.doesNotMatch(folded, /原有演算|<h4>/);
    const html = render(id);
    assert.equal(html.split('id="deriv-' + id + '"').length, 2);
    assert.equal(html.includes('原有演算'), index <= 6);
    assert.equal(html.match(/关键一步/g)?.length, 1);
    assert.match(html, /动手核对/);
    assert.match(html, /收起详细推导/);
    assert.ok(!html.includes('katex-error'), id);
    const equations = html.match(/class="formula-display-fit"/g)?.length ?? 0;
    assert.ok(equations >= 6, id);
    assert.equal(html.match(/class="katex-display"/g)?.length, equations, id);
  }
  for (const item of Object.values(CH09_DERIVATIONS)) {
    for (const step of item.steps) {
      const html = renderToStaticMarkup(<Formula display tex={step.tex} />);
      assert.ok(html.includes('class="katex-display"') && !html.includes('katex-error'), item.id + step.id);
    }
  }
  assert.equal(render('D9'), '');
  assert.equal(render('constructor'), '');
});

test('9.2–9.5 和 9.7 用同一条微波链路对照单刃净空与接收余量', () => {
  const link = (height: number) => evaluateProfile({
    freqHz: 6e9, preset: 'hill_mid_20m', dKm: 40, h1M: height, h2M: height, ke: 4 / 3,
  });
  const a = link(45);
  assert.equal(losDistanceKm(45,45).toFixed(1), '55.3');
  assert.equal(earthBulgeM(20,20,2/3).toFixed(2), '47.09');
  assert.equal(a.worst.hcM.toFixed(2), '1.46');
  const height = a.worst.effectiveM + 0.6 * a.worst.r1M;
  assert.equal(height.toFixed(2), '56.96');
  assert.ok(!a.passCriterion && link(57).passCriterion);
  assert.equal(a.diffLossDb, knifeEdgeLossDb(a.nu));
  assert.equal(a.diffLossDb.toFixed(2), '5.22');
  const margin = 27 + 35 + 35 - a.totalLossDb + 75;
  assert.equal(margin.toFixed(2), '26.73');
  assert.ok(render('D8').includes(margin.toFixed(2)));
  for (const nu of [-Math.SQRT2 * 0.6, 0, 1]) {
    const { C, S } = propFresnelCS(nu);
    const chord = Math.hypot(0.5 - C, 0.5 - S);
    assert.ok(Math.abs(diffractionF(nu).mag - chord / Math.SQRT2) < 1e-12);
  }
});

test('9.4 反射场与传播相移以同一时间约定叠加，B 点对照和预算各自按所选基准还原总损耗', () => {
  const ground = GROUND_PRESETS.average;
  const refl = evaluateGroundReflection(1e9,14.5,ground.epsR,ground.sigma);
  assert.equal(refl.gammaHMag.toFixed(3), '0.875');
  assert.equal(refl.gammaVMag.toFixed(4), '0.0016');
  const q = evaluateTwoRay({
    freqHz: 3.5e9, htM: 10, hrM: 1.5, dM: 33.5, pol: 'h', groundId: ground.id,
  });
  const a = q.gammaMag * q.r1M / q.r2M;
  const phi = q.gammaPhaseDeg * Math.PI / 180 - q.phaseDiffRad;
  const ratio = 1 + a * a + 2 * a * Math.cos(phi);
  const dirLoss = propFsplDb(3.5e9,q.r1M);
  assert.ok(Math.abs(q.pathLossDb - (dirLoss - 10 * Math.log10(ratio))) < 1e-10);
  assert.equal((q.pathLossDb - dirLoss).toFixed(2), '14.52');
  assert.equal(q.excessLossDb.toFixed(2), '14.79');
  assert.equal((q.fsplDb + q.excessLossDb).toFixed(2), '88.62');
  const far = evaluateTwoRay({ freqHz: 9e8, htM: 30, hrM: 1.5, dM: 5000 });
  assert.ok(render('D4').includes(far.pathLossDb.toFixed(2)));
  assert.ok(render('D4').includes(far.d4LawDb.toFixed(2)));
});

test('9.6 地波算例换地面时保持频率、功率和距离不变', () => {
  for (const [ground, target, digits] of [['average', '0.755', 3], ['sea', '5.99', 2]] as const) {
    const model = evaluateGroundWave({ ...GROUND_PRESETS[ground], freqMhz: 1, dKm: 50, pKw: 1 });
    assert.ok(model.inValidRange);
    assert.equal(model.eMvPerM.toFixed(digits), target);
    assert.ok(render('D6').includes(target));
  }
});

test('9.4 可从街道实验直接定位到原有的理想双径例题，地波比较保持 1 kW', () => {
  const { D3, D4, D6 } = CH09_DERIVATIONS;
  const preset = (item: typeof D3, id: string) => item.steps.find(s => s.id === id)?.sandboxPreset;
  assert.equal(preset(D3, 's2')?.pol, 'h');
  assert.equal(preset(D3, 's3')?.pol, 'v');
  const jumps = D4.steps.flatMap(step => step.sandboxPreset ? [step.sandboxPreset] : []);
  assert.deepEqual(jumps.map(p => p.dM), [200, 270, 540, 5000]);
  for (const p of jumps) {
    assert.deepEqual([p.freqMhz, p.ht, p.hr, p.ground, p.sigmaHM], [900, 30, 1.5, 'ideal_grazing', 0]);
  }
  for (const p of [preset(D6,'s1'), preset(D6,'s6'), CH09_WHAT_IF.find(w => w.id === 'wi6')?.preset]) {
    assert.deepEqual([p?.pKw, p?.dKm, p?.freqMhz], [1, 50, 1]);
  }
});
