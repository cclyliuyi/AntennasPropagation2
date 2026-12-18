import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { jincAnalyticMetrics, pedestalParabolicMetrics } from '../../kernel/aperture/circular.ts';
import { lineAnalyticMetrics, linePatternClosedForm } from '../../kernel/aperture/line.ts';
import { analyzePyramidalHorn } from '../../kernel/aperture/horn.ts';
import { analyzeReflector } from '../../kernel/aperture/reflector.ts';
import { ruzeLossDb } from '../../kernel/aperture/ruze.ts';
import { C0 } from '../../kernel/constants.ts';
import { evaluateDesign, OFFICIAL_CASES, pressure } from './design.ts';
import { DerivationNotes } from './DerivationNotes.tsx';

function render(id: string) {
  return renderToStaticMarkup(<DerivationNotes id={id} initiallyOpen />);
}

function verifyText(id: string) {
  const html = render(id);
  return html.match(/<p class="ch06-derivation-check">([\s\S]*?)<\/p>/)?.[1] ?? '';
}

describe('第六章详细推导', () => {
  it('十组推导按需渲染，每组只有一个关键步骤，含实验核对和收起入口', () => {
    for (let i = 1; i <= 10; i++) {
      const id = 'D' + i;
      const summary = renderToStaticMarkup(<DerivationNotes id={id} />);
      assert.match(summary, /<summary>.*详细推导.*？<\/summary>/);
      assert.doesNotMatch(summary, /katex|<details [^>]*open=|<h4>/);
      const body = render(id);
      assert.match(body, /<details [^>]*open=/);
      assert.doesNotMatch(body, /katex-error|data-(deriv|sb)=/);
      assert.equal(body.match(/关键一步/g)?.length, 1, id);
      assert.match(body, /动手核对.*收起详细推导/s);
      const displays = body.match(/class="formula-display-fit"/g) ?? [];
      assert.ok(displays.length >= 3, id);
      assert.equal(body.match(/class="katex-display"/g)?.length, displays.length, id);
    }
    assert.equal(render('D11'), '');
    assert.equal(render('constructor'), '');
  });

  it('6.2 比较均匀与余弦的第一零点，避免把半周处的可去奇点当零点', () => {
    const note = verifyText('D3');
    for (const taper of ['uniform', 'cosine'] as const) {
      const firstNull = lineAnalyticMetrics(taper).firstNullFactor;
      const theta = Math.asin(firstNull / 4) * 180 / Math.PI;
      assert.ok(note.includes(theta.toFixed(2) + '°'));
    }
    assert.ok(Math.abs(linePatternClosedForm('cosine', .5) - Math.PI / 4) < 1e-8);
    assert.ok(Math.abs(linePatternClosedForm('cosine', 1) - 1 / 3) < 1e-8);
  });

  it('6.2 圆口径暗环、副瓣、边缘基座与解析计算一致', () => {
    const uniform = jincAnalyticMetrics(0);
    const tapered = pedestalParabolicMetrics(-11);
    assert.ok(tapered.firstNullFactor > uniform.firstNullFactor);
    for (const cut of [uniform, tapered]) {
      assert.ok(verifyText('D4').includes('−' + Math.abs(cut.sllDb).toFixed(1)));
    }
    assert.ok(render('D4').includes(tapered.etaT.toFixed(3)));
  });

  it('6.3 定长喇叭复算用菲涅耳模型而非固定效率', () => {
    for (const b of [104, 130]) {
      const horn = analyzePyramidalHorn(22.86, 10.16, 1.288 * b, b, 156.5, 10);
      assert.ok(verifyText('D5').includes(horn.gainExactDbi.toFixed(2) + ' dBi'));
    }
  });

  it('6.4 将几何衰减与馈源锥削严格分开，两个效率的乘积在中间一组最高', () => {
    const deep = analyzeReflector(.2, 4, 1, 12, false);
    assert.ok(deep.theta0Deg > 90 && deep.etaS === 1 && deep.etaT < 1);
    assert.match(render('D7'), /外圈没有照明/);
    const rows = [1.5, 4, 8].map(n => analyzeReflector(.5, n, 1, 12, false));
    const [wide, middle, narrow] = rows;
    assert.ok(verifyText('D6').includes('−' + Math.abs(middle.spaceAttenDb).toFixed(2)));
    assert.ok(verifyText('D7').includes(rows.map(r => r.etaProduct.toFixed(3)).join('、')));
    assert.ok(middle.etaProduct > Math.max(narrow.etaProduct, wide.etaProduct));
    assert.ok(middle.etaS < narrow.etaS && middle.etaT < wide.etaT);
    assert.ok(render('D7').includes(Math.abs(middle.edgeTaperDb).toFixed(2)));
  });

  it('6.5 偏转后反射单元与口心在目标方向上的相位相同', () => {
    const k = 2 * Math.PI;
    const measurements = [0, .5, 1].map(fraction => {
      const angles = Array.from({ length: 17 }, (_, i) => {
        const range = Math.hypot(4, (i - 8) * .5);
        return -k * (range - 4) * (1 - fraction);
      });
      const inPhase = angles.reduce((sum, a) => sum + Math.cos(a), 0);
      const inQuad = angles.reduce((sum, a) => sum + Math.sin(a), 0);
      return (100 * (inPhase ** 2 + inQuad ** 2) / angles.length ** 2).toFixed(1) + '%';
    });
    assert.ok(verifyText('D9').includes(measurements.join('、')));
    const delayed = -k * (2.5 - 2);
    const projected = k * 1.5 * Math.sin(Math.PI / 6);
    for (const phase of [-Math.PI / 2, 3 * Math.PI / 2]) {
      assert.ok(Math.abs(1 - Math.cos(delayed + projected + phase)) < 1e-12);
      assert.ok(verifyText('D9').includes((phase * 180 / Math.PI).toString().replace('-', '−') + '°'));
    }
  });

  it('6.6 同一表面误差下的损失及峰值频率与实验相符', () => {
    const note = verifyText('D8');
    for (const f of [30, 60]) assert.ok(note.includes(ruzeLossDb(.5, f).toFixed(2) + ' dB'));
    assert.ok(note.includes((C0 / (4 * Math.PI * .0005 * 1e9)).toFixed(1) + ' GHz'));
  });

  it('6.7 W1 反算公差能正算回目标，受限任务即便表面理想也达不到目标', () => {
    const spec = OFFICIAL_CASES.W1;
    const d = evaluateDesign(spec);
    const markup = render('D10');
    for (const value of [d.required, d.reqEta, d.area]) assert.ok(markup.includes(value.toFixed(4)));
    assert.ok(d.maxEps && markup.includes(d.maxEps.toFixed(3)));
    const boundary = evaluateDesign({ ...spec, epsMm: d.maxEps });
    assert.ok(Math.abs(boundary.marginDb) < 1e-8);
    for (const epsMm of [.8, 1]) {
      const gain = evaluateDesign({ ...spec, epsMm }).finalGainDbi;
      assert.ok(verifyText('D10').includes(gain.toFixed(2) + ' dBi'));
    }
    const impossible = evaluateDesign(pressure);
    assert.equal(impossible.maxEps, null);
    assert.ok(verifyText('D10').includes((100 * impossible.reqEta).toFixed(1) + '%'));
  });
});

