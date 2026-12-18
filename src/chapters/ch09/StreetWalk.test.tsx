import { renderToStaticMarkup } from 'react-dom/server';
import test from 'node:test';
import assert from 'node:assert/strict';
import { DesignProvider } from './SharedDesign.tsx';
import { PhaseQuestion, StreetOpening, WalkProvider } from './StreetWalk.tsx';
import { S5TwoRayCliff } from '../../components/ch09/S5TwoRayCliff.tsx';
import { sampleHeightGain, sampleTwoRayCurve, evaluateTwoRay } from '../../kernel/propGround/tworay.ts';
import { street } from './road.ts';

test('第九章首次打开把沿街预测和反射相移的解释分开，保留 S5 扫描与方案入口', () => {
  const view = renderToStaticMarkup(
    <WalkProvider>
      <StreetOpening />
    </WalkProvider>,
  );
  assert.match(view, /h₂₁/);
  assert.match(view, /沿街走三米/);
  assert.match(view, /A · 32 m/);
  assert.doesNotMatch(view, /19\.90 dB|176\.5°|14\.52 dB/);
  const why = renderToStaticMarkup(<PhaseQuestion />);
  assert.match(why, /逐步加入地面反射相移/);
  assert.match(why, /\+5\.20 dB/);
  const s5 = renderToStaticMarkup(
    <DesignProvider>
      <WalkProvider>
        <S5TwoRayCliff onWriteBudget={() => {}} />
      </WalkProvider>
    </DesignProvider>,
  );
  for (const text of [
    '距离扫描',
    '高度扫描',
    '重置 900 MHz',
    '还原 B 点',
    '10.010 λ',
    '+176.5°',
    '−19.90 dB', '−14.52 dB',
    '去 9.7 验收',
    '采用这次设计',
  ])
    assert.ok(s5.includes(text), text);
});

test('自定义材料与球面修正同时作用于扫描和当前点，幅度包络覆盖精确双径结果', () => {
  const common = {
    freqHz: street.freqMhz * 1e6,
    htM: street.ht,
    pol: street.pol,
    groundId: street.groundId,
    epsR: 4,
    sigma: 0.07,
    sphericalCorrection: true,
  };
  const heights = sampleHeightGain({ ...common, dM: 3000, points: 7 });
  heights.hrArr.forEach((hrM, i) =>
    assert.equal(heights.lossDb[i], evaluateTwoRay({ ...common, dM: 3000, hrM }).pathLossDb),
  );
  const curve = sampleTwoRayCurve({ ...common, hrM: 1.5, dMinM: 10, dMaxM: 5000, points: 121 });
  curve.lossDb.forEach((loss, i) => {
    assert.ok(curve.upperEnvDb[i] <= loss + 1e-10 && curve.lowerEnvDb[i] >= loss - 1e-10);
  });
});
