import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { evaluateChuLimit, kaFromMaxDim } from '../../kernel/wire/chu.ts';
import { bandTrial, diameterAtTarget, probeResonance, S8ChuLimitChart, type S8State } from './S8ChuLimitChart.tsx';

function render(state: S8State) {
  return renderToStaticMarkup(<S8ChuLimitChart state={state} onChange={()=>{}} />);
}

test('S8 三个算例保持同一目标频带，分别只改效率或包围球直径', () => {
  const baseline = bandTrial(0);
  assert.deepEqual(bandTrial(1), {...baseline, etaRad:.6});
  assert.deepEqual(bandTrial(2), {...baseline, calcDimCm:35, ka:kaFromMaxDim(.35,100)});
  for (const [i,expected] of ['2.00','3.33','3.08'].entries()) {
    const state = bandTrial(i);
    const { qEffective, fbwMaxWithEtaPct } = evaluateChuLimit(state);
    assert.equal(fbwMaxWithEtaPct.toFixed(2), expected);
    const centre = probeResonance(qEffective, state.etaRad, 0);
    assert.equal(centre.vswr, 1);
    assert.equal(centre.radiated, i === 1 ? .6 : 1);
    const edge = probeResonance(qEffective, state.etaRad, state.userFbwPct/200);
    assert.equal(edge.vswr <= 2, i !== 0);
    const html = render(state);
    assert.ok(html.includes(expected+' MHz'));
    assert.ok(html.includes(i === 0 ? '目标超过估计上限' : '目标未超过估计上限'));
  }
});

test('S8 扫频探针与 D8 的驻波比门限一致，入射功率等于反射、损耗和辐射之和', () => {
  for (const pol of ['linear','circular'] as const) {
    for (const etaRad of [.01,.6,1]) {
      const {qEffective, fbwMaxWithEtaPct:bw} = evaluateChuLimit({ka:.1, pol, etaRad});
      for (const side of [-1,1]) {
        const edge = probeResonance(qEffective, etaRad, side*bw/200);
        assert.ok(Math.abs(edge.vswr-2) < 1e-10);
        assert.ok(Math.abs(edge.reflected-1/9) < 1e-10);
        assert.ok(Math.abs(edge.heat + edge.reflected + edge.radiated - 1) < 1e-10);
      }
    }
  }
});

test('S8 反推球径时保持效率、频率和模态不变，带宽仍与原目标一致', () => {
  const baseline = bandTrial(0);
  assert.equal(diameterAtTarget(baseline).toFixed(2), '34.69');
  for (const pol of ['linear','circular'] as const) {
    for (const etaRad of [.01,.6,1]) {
      const state = {...baseline, etaRad, pol, calcFreqMhz:433.92};
      const ka = kaFromMaxDim(diameterAtTarget(state)/100, state.calcFreqMhz);
      const result = evaluateChuLimit({ka, etaRad, pol});
      assert.ok(Math.abs(result.fbwMaxWithEtaPct - state.userFbwPct) < 1e-8);
    }
  }
});

test('S8 保留旧算例、对数图和四个参考点，支持外部载入与超范围提示', () => {
  for (const yAxis of ['q','fbw','bw_eta'] as const) {
    const html = render({...bandTrial(0), ka:.5, yAxis});
    assert.equal((html.match(/role="button"/g)??[]).length,4);
    for (const token of ['S8 · 旗舰','433.92 MHz','433 MHz','2.45 GHz','ka = 0.50','带宽 × 效率','7.071%']) {
      assert.ok(html.includes(token), token);
    }
    assert.doesNotMatch(html,/Infinity|NaN/);
  }
  assert.match(render({...bandTrial(0),ka:1.4}), /仅看公式趋势/);
  const outside = render({...bandTrial(0),ka:3});
  assert.match(outside, /目标超出坐标范围/);
  assert.doesNotMatch(outside, /chu-probe/);
});
