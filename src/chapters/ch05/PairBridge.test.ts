import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pairField, pairTankSettings } from './PairBridge.tsx';

const close = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-10, actual + ' ≠ ' + expected);

describe('5.1 二元阵独立馈电', () => {
  it('在 λ/4 间距下只改馈电相位即可让左右端的零点和峰值对调', () => {
    for (const sign of [-1, 1]) {
      const beta = sign * 90;
      const nullSide = pairField(beta, 1, beta);
      assert.equal(nullSide.path, sign * .25);
      assert.equal(nullSide.phase, sign * 180);
      assert.equal(nullSide.magnitude, 0);
      const peakSide = pairField(beta, 1, -beta);
      assert.equal(peakSide.phase, 0);
      assert.equal(peakSide.magnitude, 2);
      close(pairField(beta, 1, 0).magnitude, Math.SQRT2);
    }
  });

  it('幅度失配使零点残留 0.20，保持 A 单独辐射为 1 的场幅标尺', () => {
    close(pairField(-90, .8, -90).magnitude, .20);
    close(pairField(-90, .8, 90).magnitude, 1.80);
    close(pairField(-90, .8, 0).magnitude, Math.hypot(1, .8));
    for (const angle of [-90, -30, 0, 49, 90]) {
      assert.equal(pairField(72, 0, angle).magnitude, 1);
    }
  });

  it('离开端射方向要投影间距，深谷不能当成真实零点', () => {
    const oblique = pairField(-45, 1, 30);
    close(oblique.path, .125);
    close(oblique.phase, 0);
    close(oblique.magnitude, 2);
    assert.ok(pairField(90, 1, 89).magnitude > 0);
    assert.equal(pairField(180, 1, 0).magnitude, 0);
  });

  it('保留 S1 的角度及符号约定，只传等幅情形，读数与居中两源的 |AF| / N 相符', () => {
    assert.equal(pairTankSettings(-90, .8, 0), null);
    assert.deepEqual(pairTankSettings(90, 1, -30), {
      N: 2, d: .25, beta: 90, probeTheta: -30, view: 'field', show_rays: true,
    });
    for (const beta of [-180, -90, 0, 40, 90, 180]) {
      for (const angle of [-90, -41, 0, 38, 90]) {
        const tank = pairTankSettings(beta, 1, angle)!;
        const u = Math.sin(tank.probeTheta * Math.PI / 180);
        const rightPhase = (tank.beta / 360 + tank.d * u) * Math.PI;
        close(pairField(beta, 1, angle).magnitude / tank.N, Math.abs(Math.cos(rightPhase)));
      }
    }
  });
});
