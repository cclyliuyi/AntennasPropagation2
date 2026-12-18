import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  adoptRoute,
  decodeDesign,
  defaults,
  editRoute,
  inspectStreet,
  exercises,
  fieldOf,
  profileOf,
  reception,
  relayBudget,
  ridgeTrial,
  roadBudget,
  testRoute,
  valleyTrial,
  worstEdge,
} from './design.ts';
import { observe } from './road.ts';
import { knifeEdgeLossDb, nuFromFreqKm } from '../../kernel/propGround/knifeedge.ts';
import { DesignProvider } from './SharedDesign.tsx';
import { TerrainProfile } from '../../components/ch09/TerrainProfile.tsx';
import { Ch09Workshop } from '../../components/ch09/Ch09Workshop.tsx';
import { S3FresnelProfile } from '../../components/ch09/S3FresnelProfile.tsx';
import { smoothPath, meetsLowestTowerGate, towerGateChecks, S2CurvatureHorizon } from '../../components/ch09/S2CurvatureHorizon.tsx';
import { rayArc, trueEarthRayHeightAboveGroundM } from '../../kernel/propGround/horizon.ts';
import { S6KnifeEdgeCornu } from '../../components/ch09/S6KnifeEdgeCornu.tsx';
import { S7GroundWave } from '../../components/ch09/S7GroundWave.tsx';
import { LinkBudgetWaterfall, INITIAL_GROUND_SLOT } from '../../components/ch09/LinkBudgetWaterfall.tsx';

import { surfaceReading } from '../../components/ch09/S1MechanismPanorama.tsx';

test('9.1 用同一台 1 kW 电台对照陆地与海面，9.6 只换功率时按平方根缩放', () => {
  assert.match(surfaceReading(1, 50, 'land'), /0\.755 mV/);
  assert.match(surfaceReading(1, 50, 'sea'), /5\.99 mV.*7\.93 倍/);
  assert.match(surfaceReading(1, 300, 'sea'), /超过/);
  for (const groundId of ['average', 'sea'] as const) {
    const a = { ...defaults.W3, groundId };
    assert.ok(Math.abs(fieldOf(a).field.eMvPerM / fieldOf({ ...a, pKw: 1 }).field.eMvPerM - Math.sqrt(10)) < 1e-10);
  }
});

test('9.7 中点山包三档采用同一标准大气设计，只在验收时改变曲率', () => {
  const plans = ([57, 67, 67.5] as const).map(valleyTrial);
  assert.deepEqual(plans.map(plan => profileOf({ ...plan, ke: 2/3, criterionFrac: 0 }).worst.hcM.toFixed(2)),
    ['-10.09', '-0.09', '0.41']);
  for (const plan of plans) {
    const model = profileOf(plan);
    assert.ok(model.passCriterion && reception(relayBudget, model.totalLossDb).margin > 0);
    assert.ok(!profileOf({ ...plan, ke: 2/3 }).passCriterion);
  }
});

test('9.2 中点未遮挡不代表通视。圆圈标出两种剖面共同的最低余隙', () => {
  const k = 4 / 3;
  const p = smoothPath(30, 30, 1.5, k);
  assert.equal(p.dLos.toFixed(2), '27.62');
  assert.equal(p.midClearance.toFixed(2), '2.51');
  assert.equal(p.clear, false);
  assert.equal(p.xKm.toFixed(2), '23.07');
  assert.equal(p.clearance.toFixed(2), '-1.33');
  assert.ok(smoothPath(20, 30, 1.5, k).clear);
  assert.equal(smoothPath(1, 30, 1.5, k).xKm, 1);
  assert.equal(smoothPath(1, 1.5, 30, k).xKm, 0);
  assert.equal(smoothPath(30, 30, 1.5, Infinity).clear, null);
  for (const [d, ht, hr, ke] of [[30, 30, 1.5, k], [30, 1.5, 30, k], [60, 53, 53, k],
    [120, 1, 180, 2/3], [1, 180, 0, 1], [120, 180, 180, Infinity]]) {
    const { xKm, clearance } = smoothPath(d, ht, hr, ke);
    const actual = trueEarthRayHeightAboveGroundM(xKm, d, ht, hr, ke);
    assert.ok(Math.abs(actual - clearance) < 1e-8);
    assert.ok(Math.min(...rayArc(d, ht, hr, ke).clearanceM) + 1e-9 >= clearance);
  }
  const html = renderToStaticMarkup(<S2CurvatureHorizon/>);
  assert.match(html, /最小余隙/);
  assert.doesNotMatch(html, /几何通视|NaN|katex-error/);
});

test('9.2 G1 只接受标准大气下能通视的最低半米档', () => {
  for (const h of [52.5, 53, 53.5]) assert.equal(meetsLowestTowerGate(60, h, h, 4/3), h === 53);
  assert.equal(meetsLowestTowerGate(60, 53, 53, 1), false);
  assert.equal(meetsLowestTowerGate(60, 53, 54, 4/3), false);
});

test('9.3 与 9.5 共用最差点，9.7 按标准与不利曲率分别校核', () => {
  const a = defaults.W1;
  const p = profileOf(a);
  const received = reception(relayBudget, p.totalLossDb);
  assert.equal(p.diffLossDb.toFixed(2), '5.22');
  assert.equal(received.power.toFixed(2), '-48.27');
  assert.ok(!p.passCriterion && received.margin > 0);
  const b = { ...a, h1: 57, h2: 57 };
  assert.ok(profileOf(b).passCriterion);
  assert.equal(profileOf({ ...b, ke: 2 / 3, criterionFrac: 0 }).worst.hcM.toFixed(2), '-10.09');
  assert.ok(profileOf({ ...b, h1: 67.5, h2: 67.5, ke: 2 / 3, criterionFrac: 0 }).worst.hcM >= 0);
  const custom = {
    ...b,
    preset: 'custom' as const,
    customPts: a.customPts.map((p, i) => (i === 2 ? { ...p, hM: 60 } : p)),
  };
  for (const link of [a, b, custom]) {
    const { freqGhz, d1Km, d2Km, hExcM } = worstEdge(link);
    const simulation = profileOf(link);
    assert.equal(d1Km + d2Km, link.dKm);
    assert.equal(hExcM, -simulation.worst.hcM);
    const nu = nuFromFreqKm(hExcM, d1Km, d2Km, freqGhz * 1e9);
    assert.ok(Math.abs(simulation.diffLossDb - knifeEdgeLossDb(nu)) < 1e-9);
  }
  assert.ok(worstEdge(custom).hExcM > 0);
});

test('9.3 同样十五米塔材给不同塔，山脊处只升高相应的加权高度', () => {
  const a = profileOf(ridgeTrial('neither')).worst;
  const b = profileOf(ridgeTrial('left'));
  const c = profileOf(ridgeTrial('right'));
  assert.equal(a.xKm, 12);
  assert.equal((b.worst.losM - a.losM).toFixed(1), '10.5');
  assert.equal((c.worst.losM - a.losM).toFixed(1), '4.5');
  assert.equal(b.worst.hcM.toFixed(2), '12.72');
  assert.equal(c.worst.hcM.toFixed(2), '6.72');
  assert.ok(b.passCriterion && !c.passCriterion);
  assert.equal(defaults.W1.h1, 45);
});

test('9.6 干地覆盖门限由场强比平方换成功率，功率按 0.1 kW 向上取整', () => {
  const dry = { ...defaults.W3, groundId: 'dry' as const };
  const start = fieldOf(dry);
  assert.equal(start.field.eMvPerM.toFixed(3), '0.393');
  assert.equal(Math.ceil(start.requiredKw * 10) / 10, 16.2);
  assert.ok(fieldOf({...dry, pKw: 16.2}).margin > 0 && fieldOf({...dry, pKw: 16.1}).margin < 0);
});

test('W2 只救回 B 点不足以验收整段路。低 10 cm 后 C 失效，高 10 cm 后三个选点都达标', () => {
  const b = defaults.W2;
  assert.deepEqual(
    testRoute(b).map((p) => p.margin >= 0),
    [true, false, true],
  );
  assert.deepEqual(
    testRoute({ ...b, hr: 1.4 }).map((p) => p.margin >= 0),
    [true, true, false],
  );
  assert.deepEqual(
    testRoute({ ...b, hr: 1.6 }).map((p) => p.margin >= 0),
    [true, true, true],
  );
  for (const d of [b, exercises.W2, { ...b, reflection: false }]) {
    const m = observe(d),
      budget = roadBudget(d);
    const level = reception(budget, m.ray.fsplDb).power + m.deltaDb;
    assert.ok(Math.abs(testRoute(d)[1].power - level) < 1e-10);
    const html = renderToStaticMarkup(
      <LinkBudgetWaterfall
        slot={{
          ...INITIAL_GROUND_SLOT,
          sourceAnchor: '#ch09-w',
          sourceSandbox: 'W',
          snapshotParams: { route: 'W2', draft: d },
          fsplDb: m.ray.fsplDb,
          deltaDb: m.deltaDb,
        }}
      />,
    );
    assert.ok(html.includes(level.toFixed(2) + ' dBm'));
  }
});

test('W3 理想地场强只乘一次 A，平地模型不外推到不支持的极化或远处', () => {
  const am = defaults.W3;
  const { field, requiredKw } = fieldOf(am);
  assert.ok(Math.abs(fieldOf({ ...am, pKw: requiredKw }).margin) < 1e-8);
  assert.ok(!fieldOf({ ...am, pol: 'h' }).valid);
  assert.ok(!fieldOf({ ...am, dKm: 150 }).valid);
  const html = renderToStaticMarkup(
    <LinkBudgetWaterfall
      slot={{
        ...INITIAL_GROUND_SLOT,
        sourceAnchor: '#ch09-w',
        sourceSandbox: 'W',
        snapshotParams: { route: 'W3', draft: am },
        deltaDb: field.ADb,
      }}
    />,
  );
  assert.ok(html.includes(field.eMvPerM.toFixed(3) + ' mV/m'));
  assert.ok(!html.includes('dBm'));
});

test('各条链路的试调、采用与上一版相互隔离，刷新保留并独立校验', () => {
  let book = adoptRoute(decodeDesign(null), 'W1');
  book = adoptRoute(editRoute(book, 'W1', { h1: 57, h2: 57 }), 'W1');
  book = editRoute(book, 'W1', {
    preset: 'custom',
    customPts: book.draft.W1.customPts.map((p, i) => (i === 2 ? { ...p, hM: 65 } : p)),
  });
  book = adoptRoute(editRoute(book, 'W2', { epsR: 4, sigma: 0.012, hr: 1.4 }), 'W2');
  book = editRoute(book, 'W2', { epsR: undefined, sigma: undefined });
  book = editRoute(book, 'W3', { groundId: 'dry' });
  const copy = decodeDesign(JSON.stringify(book));
  assert.equal(copy.previous.W1?.h1, 45);
  assert.equal(copy.saved.W1?.h1, 57);
  assert.equal(copy.draft.W1.customPts[2].hM, 65);
  assert.equal(copy.draft.W2.sigma, undefined);
  assert.equal(copy.saved.W2?.sigma, 0.012);
  assert.equal(copy.draft.W3.groundId, 'dry');
  const broken = decodeDesign(
    JSON.stringify({ ...book, draft: { ...book.draft, W2: { groundId: 'invalid' } } }),
  );
  assert.equal(broken.draft.W2.hr, 1.5);
  assert.equal(broken.saved.W2?.hr, 1.4);
  assert.equal(broken.draft.W3.groundId, 'dry');
  assert.deepEqual(decodeDesign('}'), decodeDesign(null));
});

test('9.7 仍提供原有场景、四个挑战和报告，S3 与 W1 不交叉引用 SVG 裁剪区', () => {
  const write = () => {};
  const initial = defaults.W1;
  const html = renderToStaticMarkup(
    <DesignProvider>
      <TerrainProfile evalData={profileOf(initial)} dKm={initial.dKm} h1M={initial.h1} h2M={initial.h2} />
      <S3FresnelProfile onWriteBudget={write} />
      <S6KnifeEdgeCornu onWriteBudget={write} />
      <S7GroundWave />
      <Ch09Workshop onWriteBudget={write} />
    </DesignProvider>,
  );
  for (const key of [
    'ch09-s3',
    'ch09-s6',
    'ch09-s7',
    'ch09-w',
    'C1 ·',
    'C2 ·',
    'C3 ·',
    'C4 ·',
    '复制报告',
    '下载 .md',
    '最差点送至 S6',
    '复位到 45 m 双塔',
    '左塔加到 72 m',
    '右塔加到 72 m',
    '恢复街道算例',
    'B · 33.50 m',
  ])
    assert.ok(html.includes(key), key);
  const clips = Array.from(html.matchAll(/clipPath id="([^"]+)"/g), (m) => m[1]);
  assert.equal(new Set(clips).size, 2);
  assert.doesNotMatch(html, /NaN|Infinity|katex-error/);
});

test('三点均通过仍可能漏掉深谷，加密取样使用相同参考和同一段路', () => {
  const d = { ...defaults.W2, hr: 1.6 };
  const { samples, worst } = inspectStreet(d)!;
  assert.equal(samples.length, 301);
  assert.deepEqual(
    samples.filter((_, i) => i % 150 === 0),
    testRoute(d),
  );
  assert.equal(worst.dM.toFixed(2), '32.42');
  assert.equal(worst.margin.toFixed(2), '-3.37');
  assert.ok(inspectStreet({ ...d, pol: 'v' })!.worst.margin > 0);
  assert.equal(inspectStreet({ ...d, dM: 10 }), null);
  assert.equal(inspectStreet({ ...d, suburban: true }), null);
});

test('9.2 复位后重新检查各条件，曾经完成不等于当前通过', () => {
  assert.deepEqual(towerGateChecks(60, 53, 53, 4/3), [true,true,true]);
  assert.deepEqual(towerGateChecks(20, 10, 10, 4/3), [false,true,false]);
  assert.deepEqual(towerGateChecks(60, 53, 53, 1), [true,false,false]);
  assert.deepEqual(towerGateChecks(60, 52.5, 52.5, 4/3), [true,true,false]);
});
