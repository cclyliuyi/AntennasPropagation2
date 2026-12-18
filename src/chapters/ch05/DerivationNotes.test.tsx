import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DEG2RAD,
  RAD2DEG,
  dolphChebyshevWeights,
  evalComplexWeights,
  gratingLobeMaxSpacing,
  nullSteeredWeights,
  uniformUlaAf,
} from '../../kernel/array/arrayPhysics.ts';
import { DerivationNotes } from './DerivationNotes.tsx';

function render(id: string, initiallyOpen = true) {
  return renderToStaticMarkup(<DerivationNotes id={id} initiallyOpen={initiallyOpen} />);
}

describe('第五章详细推导', () => {
  it('十三组都能独立展开，默认不渲染长公式，不占用原推导或实验锚点', () => {
    for (let n = 1; n <= 13; n++) {
      const id = 'D' + n;
      const summary = render(id, false);
      assert.match(summary, /<summary>.*详细推导.*？<\/summary>/);
      assert.doesNotMatch(summary, /katex|<details [^>]*open=/);
      const body = render(id);
      assert.match(body, /<details [^>]*open=/);
      assert.doesNotMatch(body, /katex-error|data-(deriv|sb)=/);
      const formulas = body.match(/class="formula-display-fit"/g) ?? [];
      assert.ok(formulas.length >= 3, id);
      assert.equal(body.match(/class="katex-display"/g)?.length, formulas.length, id);
      const check = body.match(/<p class="ch05-derivation-check">([\s\S]*?)<\/p>/);
      assert.match(check?.[1] ?? '', /S\d/, id);
    }
    assert.equal(render('D14'), '');
    assert.equal(render('constructor'), '');
  });

  it('D1 两路非等幅时区分残余场和相对功率', () => {
    const a = .8;
    const db = 20 * Math.log10((1 - a) / (1 + a));
    assert.ok(render('D1').includes(db.toFixed(2)));
  });

  it('D7 栅瓣峰与端射残余场是两个不同条件', () => {
    const u0 = Math.sin(30 * DEG2RAD);
    const boundary = gratingLobeMaxSpacing(30);
    const left = (d: number, n = 10) => uniformUlaAf(n, 2 * Math.PI * d * (-1 - u0));
    assert.ok(Math.abs(u0 - 1 / boundary + 1) < 1e-12);
    assert.ok(left(.60) < 1e-12);
    assert.ok(.66 < boundary && boundary < .68);
    assert.ok(left(.66) > .98 && left(.66) < 1);
    const body = render('D7');
    assert.ok(body.includes(left(.66, 12).toFixed(3)));
    assert.ok(body.includes(left(.66).toFixed(3)));
    assert.ok(body.includes((Math.asin(u0 - 1 / .68) * RAD2DEG).toFixed(2)));
  });

  it('D9 以最大幅度归一的切比雪夫电流可由 8 点逆变换复算', () => {
    const body = render('D9');
    for (const a of dolphChebyshevWeights(8, 30).slice(0, 3)) {
      assert.ok(body.includes(a.toFixed(3)));
    }
  });

  it('D12 零陷逼近主瓣时，目标方向损失远大于峰值损失', () => {
    const body = render('D12');
    for (const angle of [20, 2]) {
      const ui = Math.sin(angle * DEG2RAD);
      const weights = nullSteeredWeights(16, .5, 0, ui);
      const energy = weights.reduce((sum, w) => sum + w.re ** 2 + w.im ** 2, 0);
      const ratio = (u: number) => {
        const { re, im } = evalComplexWeights(weights, .5, u);
        return (re ** 2 + im ** 2) / (energy * 16);
      };
      assert.ok(ratio(ui) < 1e-20);
      const gamma = uniformUlaAf(16, Math.PI * ui);
      assert.ok(Math.abs(ratio(0) - (1 - gamma ** 2)) < 1e-12);
      assert.ok(body.includes((10 * Math.log10(ratio(0))).toFixed(angle === 20 ? 3 : 2)));
      if (angle === 2) {
        const peak = ratio(Math.sin(-3.18 * DEG2RAD));
        assert.ok(peak > 3 * ratio(0));
        assert.ok(body.includes((-10 * Math.log10(peak)).toFixed(2)));
      }
    }
  });
});
