import test from 'node:test';
import assert from 'node:assert/strict';
import {
  airyPattern,
  evaluateSpatialEnvironment,
  evaluateTemporalConvolution,
  type SpatialEnvId,
} from './t1ConvolutionEngine.ts';

test('T1 spatial convolution: same source J yields distinct physical gains across 4 environments', () => {
  const free = evaluateSpatialEnvironment('free-space');
  const pecBoost = evaluateSpatialEnvironment('pec-mirror', 0.25);
  const pecCancel = evaluateSpatialEnvironment('pec-mirror', 0.5);
  const dish = evaluateSpatialEnvironment('parabolic-platform');
  const cutoff = evaluateSpatialEnvironment('cutoff-shield');

  assert.equal(free.peakGainDbi, 2.15);
  // At h = 0.25λ, image adds strictly in phase at zenith -> factor = 2.0 (+6.02 dB)
  assert.ok(Math.abs(pecBoost.zenithGainFactor - 2.0) < 0.01);
  assert.ok(pecBoost.relativePowerDb > 5.9 && pecBoost.relativePowerDb < 6.1);
  // At h = 0.50λ, image cancels at zenith -> factor ≈ 0
  assert.ok(pecCancel.zenithGainFactor < 0.05);
  assert.equal(pecCancel.statusTone, 'cancel');
  // Parabolic dish strongly outperforms free space; cutoff strongly attenuates
  assert.ok(dish.peakGainDbi > 22);
  assert.ok(cutoff.relativePowerDb < -20);

  const envs: SpatialEnvId[] = [
    'free-space',
    'pec-mirror',
    'parabolic-platform',
    'cutoff-shield',
  ];
  for (const id of envs) {
    const res = evaluateSpatialEnvironment(id, 0.25);
    assert.ok(res.pattern.length > 100);
    for (const pt of res.pattern) {
      assert.ok(Number.isFinite(pt.normAmp) && pt.normAmp >= 0 && pt.normAmp <= 1.0001);
    }
  }
  assert.equal(airyPattern(0), 1);
  assert.ok(Math.abs(airyPattern(3.8317)) < 0.01);
});

test('T1 temporal causal convolution: respects causality, long-memory history share, and retarded delay', () => {
  const shortMem = evaluateTemporalConvolution('steady-growth', 'short-memory', 6.0, 1.5);
  const longMem = evaluateTemporalConvolution('steady-growth', 'long-accumulation', 6.0, 1.5);

  assert.equal(shortMem.samples.length, 201);
  // Strict causality: future τ > nowT must have hFlipped === 0 and integrand === 0
  for (const s of longMem.samples) {
    if (s.tau > longMem.nowT + 1e-6) {
      assert.equal(s.hFlipped, 0);
      assert.equal(s.integrand, 0);
    }
  }
  // Long memory has significantly higher historical contribution share than short memory
  assert.ok(
    longMem.historySharePercent > shortMem.historySharePercent + 20,
    `expected longMem (${longMem.historySharePercent.toFixed(1)}%) > shortMem (${shortMem.historySharePercent.toFixed(1)}%) + 20%`,
  );
  // Retarded echo at t = 1.0 with delay R/c = 1.5 must still be 0 (wave hasn't arrived yet!)
  const early = evaluateTemporalConvolution('steady-growth', 'long-accumulation', 1.0, 1.5);
  assert.equal(early.retardedY, 0);
  // Extra user pulse increases currentY when placed in the past
  const withPulse = evaluateTemporalConvolution('steady-growth', 'long-accumulation', 6.0, 1.0, [4.0]);
  assert.ok(withPulse.currentY > longMem.currentY);
});
