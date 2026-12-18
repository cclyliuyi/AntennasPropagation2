import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { Formula } from '../../components/Formula.tsx';
import { CH07_DERIVATIONS, CH07_WORKSHOP_CASES } from '../../data/ch07Data.ts';
import { ETA0 } from '../../kernel/constants.ts';
import { analyzeSlotWaveguide } from '../../kernel/aperture/slotwg.ts';
import {
  analyzePatch, analyzePifa, cavityFarFieldRaw, cavityModeFrequency, cavityWallCurrents,
  computeQBudget, coupledZin, cpArBandwidth, cpGeometryFromSplit, feedPointForR, patchEdgeResistance,
  s11FromZ, snellDeflectionDeg, sweepCoupledResonators,
} from '../../kernel/patch/index.ts';
import { auditBand, feedResponse, initialBoard, resize } from './design.ts';
import { DerivationNotes } from './DerivationNotes.tsx';

const render = (id: string) => renderToStaticMarkup(
  <DerivationNotes id={id} initiallyOpen><div>原有演算</div></DerivationNotes>,
);
const examples = Array.from({ length: 10 }, (_, i) => render('D' + (i + 1)));
const check = (n: number) => examples[n - 1].split('动手核对')[1];
const { WMm: W, LMm: L } = initialBoard;

describe('第七章详细推导', () => {
  it('按需展开，保留原演算入口，逐式检查新旧公式', () => {
    for (const [i, html] of examples.entries()) {
      const id = 'D' + (i + 1);
      const summary = renderToStaticMarkup(<DerivationNotes id={id}><p>原有演算</p></DerivationNotes>);
      assert.match(summary, /<summary>.*详细推导.*？<\/summary>/);
      assert.doesNotMatch(summary, /katex|原有演算|<h4>/);
      assert.ok(summary.includes('id="deriv-' + id + '"'));
      assert.equal(html.match(/关键一步/g)?.length, 1, id);
      assert.match(html, /动手核对.*原有演算.*收起详细推导/s);
      assert.doesNotMatch(html, /katex-error/);
      const blocks = html.match(/class="formula-display-fit"/g) ?? [];
      assert.ok(blocks.length >= 5, id);
      assert.equal(html.match(/class="katex-display"/g)?.length, blocks.length, id);
    }
    for (const derivation of Object.values(CH07_DERIVATIONS)) {
      for (const step of derivation.steps) {
        const html = renderToStaticMarkup(<Formula display tex={step.tex} />);
        assert.match(html, /class="katex-display"/, derivation.id + step.id);
        assert.doesNotMatch(html, /katex-error/);
      }
    }
    assert.equal(render('D11'), '');
    assert.equal(render('constructor'), '');
  });

  it('互补阻抗积带平方单位，行波扫频固定设计间距，贴片调长固定宽度', () => {
    assert.ok(examples[0].includes((ETA0 ** 2 / (4 * 73.08)).toFixed(1)));
    assert.match(CH07_DERIVATIONS.D1.recap.join(''), /Ω²/);
    for (const f of [9, 11]) {
      const result = analyzeSlotWaveguide(22.86, f, 10);
      assert.ok(check(1).includes(result.squintDeg.toFixed(2).replace('-', '−') + '°'));
    }
    assert.ok(check(2).includes(analyzePatch(W, L + .5, 4.4, 1.6).f0Ghz.toFixed(3) + ' GHz'));
  });

  it('两端同时核对叉乘符号与正前方叠加，更换模式时只有一侧磁流改变', () => {
    const d = feedResponse(initialBoard).d;
    const edge = patchEdgeResistance(W, L, d.lambda0Mm);
    for (const g of [edge.g1mS, edge.g12mS]) assert.ok(check(3).includes(g.toFixed(3) + ' mS'));
    assert.ok(examples[2].includes(edge.rEdgeOhm.toFixed(1)));
    assert.match(examples[2], /磁流就都沿负 y/);
    for (const m of [1, 2]) {
      const walls = cavityWallCurrents(m, 0, W, d.LeMm);
      assert.equal(walls.find(v => v.wall === 'x0')?.my, -2);
      assert.equal(walls.find(v => v.wall === 'xL')?.my, m === 1 ? -2 : 2);
      const field = cavityFarFieldRaw(walls, 0, 0, d.lambda0Mm);
      assert.ok(Math.abs(field.mag - (m === 1 ? 4 * W : 0)) < 1e-9);
    }
    const square = (m: number, n: number) => cavityModeFrequency(m, n, L, L, 4.4, 1.6).fCorrGhz;
    assert.equal(square(1, 0), square(0, 1));
    assert.match(check(4), /频率相同/);
  });

  it('目标点和谷底读数分别核验，效率和带宽同时复算', () => {
    const exact = feedPointForR(feedResponse(initialBoard).slot.rEdgeOhm, L);
    for (const x0Mm of [10.69, exact]) {
      const { sw, target } = feedResponse({ ...initialBoard, x0Mm, feedType: 'probe' });
      assert.ok(sw.s11MinDb < -20 && target.s11Db > -20);
      assert.ok(check(5).includes('−' + Math.abs(target.s11Db).toFixed(2) + ' dB'));
      assert.ok(check(5).includes('−' + Math.abs(sw.s11MinDb).toFixed(1) + ' dB'));
      assert.ok(check(5).includes(sw.fMinGhz.toFixed(3) + ' GHz'));
    }
    for (const [eps, h, loss] of [[4.4, 1.6, .02], [4.4, 3.2, .02], [2.2, 1.575, .0009]]) {
      const q = computeQBudget(2.45e9, eps, h, loss);
      assert.ok(check(6).includes(q.etaRadPct.toFixed(1) + '%'));
      assert.ok(check(6).includes(q.fbwPct.toFixed(2) + '%'));
    }
  });

  it('从双馈或近方片返回 D7 的三个切角实验，使用同一套单馈基准，仅改变分裂量', () => {
    const presets = CH07_DERIVATIONS.D7.steps.flatMap(step => step.sandboxPreset ? [step.sandboxPreset] : []);
    assert.deepEqual(presets.map(p => p.splitPct), [0, 1.25, 2.5]);
    for (const preset of presets) {
      const state = { feedScheme: 'dual-hybrid', geomStyle: 'near-square', fCursorNorm: 1.01, imbalanceDb: 3, ...preset };
      assert.equal(state.feedScheme, 'single');
      assert.equal(state.geomStyle, 'corner');
      assert.equal(state.fCursorNorm, 1);
      assert.equal(state.imbalanceDb, 0);
    }
  });

  it('单馈分裂、面积、轴比带宽和终端示例符合相应模型', () => {
    const cp = cpArBandwidth({ Q: 40, splitFrac: .025 });
    const geo = cpGeometryFromSplit(.025, 40);
    for (const p of [cp.arBwPct, geo.cornerAreaPct, geo.optimalSplitPct]) {
      assert.ok(check(7).includes(p.toFixed(2) + '%'));
    }
    assert.ok(check(7).includes(cp.arAtF0Db.toFixed(2) + ' dB'));
    const pifa = analyzePifa({ L1Mm: 22, L2Mm: 14, WsMm: 5.5, HMm: 4, clearanceMm: 6 });
    assert.ok(check(8).includes(pifa.f0EstGhz.toFixed(3) + ' GHz'));
    assert.ok(check(8).includes(snellDeflectionDeg(.25, 60).thetaRDeg!.toFixed(1) + '°'));
    assert.ok(check(8).includes('−' + Math.abs(10 * Math.log10(.5 ** 1.2)).toFixed(2) + ' dB'));
  });

  it('中间超出驻波比门槛时只取最长连续段', () => {
    for (const J of [.02, .025]) {
      const p = { J, r1: 100, q1: 40, f1Ghz: 2.45, r2: 50, q2: 40, f2Ghz: 2.45 };
      const mid = s11FromZ(coupledZin(p.f1Ghz, p)).vswr;
      const sw = sweepCoupledResonators(p, 1601);
      assert.equal(sw.isSplitBand, mid > 2);
      assert.ok(check(9).includes(mid.toFixed(mid > 2 ? 4 : 2)));
      assert.ok(check(9).includes(sw.fbwPct.toFixed(2) + '%'));
    }
  });

  it('W1 同板重查频带两端、馈线和介电常数公差', () => {
    const w = CH07_WORKSHOP_CASES.find(c => c.id === 'W1')!;
    for (const hMm of [1.6, 3.2]) {
      const b = resize(initialBoard, { f0Ghz: w.f0Ghz, hMm });
      const x0Mm = hMm === 1.6 ? 10.72 : 10.44;
      const inset = auditBand({ ...b, x0Mm, feedType: 'inset' }, w.f0Ghz, w.reqFbwPct);
      assert.equal(inset.covered, hMm === 3.2);
      for (const edge of [inset.segments[0].fLowGhz, inset.segments[0].fHighGhz]) {
        assert.ok(examples[9].includes((edge * 1000).toFixed(1)));
      }
      if (!inset.covered) continue;
      const probe = auditBand({ ...b, x0Mm, feedType: 'probe' }, w.f0Ghz, w.reqFbwPct);
      assert.equal(probe.covered, false);
      for (const r of [inset.left, inset.right, probe.left]) assert.ok(check(10).includes(r.vswr.toFixed(2)));
      for (const epsR of [4.2, 4.6]) {
        const d = analyzePatch(b.WMm, b.LMm, epsR, hMm);
        assert.ok(examples[9].includes((d.f0Ghz * 1000).toFixed(1)));
      }
    }
  });
});
