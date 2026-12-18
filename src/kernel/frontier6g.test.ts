import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateNearFieldFocusing,
  computeNearFieldGrid2D,
} from './frontier6g/nearFieldFocusing';
import { evaluateIsacTradeoff } from './frontier6g/isacTradeoff';

test('T2.2a Golden Benchmark: 28 GHz N=64 half-wavelength XL-MIMO Rayleigh boundary and plane-wave loss', () => {
  const res = evaluateNearFieldFocusing({
    freqGhz: 28,
    nElements: 64,
    dLambda: 0.5,
    focalRangeM: 2.0,
    focalAngleDeg: 0,
  });

  // R_ff = 2 D^2 / lambda = 21.2478 m +/- 0.01 m
  assert.ok(
    Math.abs(res.fraunhoferDistM - 21.25) <= 0.01,
    `Expected R_ff ≈ 21.25 m, got ${res.fraunhoferDistM.toFixed(4)} m`
  );
  // Fresnel lower bound 0.62 * sqrt(D^3 / lambda) ≈ 1.1736 m
  assert.ok(
    Math.abs(res.fresnelBoundM - 1.1736) <= 0.01,
    `Expected R_F ≈ 1.17 m, got ${res.fresnelBoundM.toFixed(4)} m`
  );
  // Spherical focusing achieves normalized gain 1.000 (0 dB)
  assert.ok(Math.abs(res.nfGainAtFocusLin - 1.0) < 1e-12);
  // Plane-wave steering suffers -7.70 dB +/- 0.05 dB loss at r_0 = 2.0 m
  assert.ok(
    Math.abs(res.farFieldLossDb - -7.7) <= 0.05,
    `Expected plane-wave loss ≈ -7.70 dB, got ${res.farFieldLossDb.toFixed(3)} dB`
  );
  // Near-field separates co-angle users at 2 m vs 8 m, beating plane-wave steering by > 10 dB SIR
  assert.ok(
    res.user2SirNfDb > 4.0,
    `Expected positive distance-division SIR > 4.0 dB, got ${res.user2SirNfDb.toFixed(2)} dB`
  );
  assert.ok(
    res.user2SirNfDb - res.user2SirFfDb > 10.0,
    `Expected > 10 dB SIR gain over plane-wave steering, got ${(res.user2SirNfDb - res.user2SirFfDb).toFixed(2)} dB`
  );
});

test('T2.2a Golden Benchmark: r_0 = 3.0 m loss (-3.33 dB) and far-field degeneration at 10*R_ff', () => {
  const at3m = evaluateNearFieldFocusing({
    freqGhz: 28,
    nElements: 64,
    dLambda: 0.5,
    focalRangeM: 3.0,
    focalAngleDeg: 0,
  });
  assert.ok(
    Math.abs(at3m.farFieldLossDb - -3.33) <= 0.05,
    `Expected loss ≈ -3.33 dB at 3 m, got ${at3m.farFieldLossDb.toFixed(3)} dB`
  );

  const far = evaluateNearFieldFocusing({
    freqGhz: 28,
    nElements: 64,
    dLambda: 0.5,
    focalRangeM: at3m.fraunhoferDistM * 10,
    focalAngleDeg: 0,
  });
  assert.ok(
    Math.abs(far.farFieldLossDb) < 0.01,
    `Expected far-field degeneration loss < 0.01 dB, got ${far.farFieldLossDb}`
  );

  const grid = computeNearFieldGrid2D({ freqGhz: 28, nElements: 32, focalRangeM: 2.0 }, 24, 20);
  assert.equal(grid.nfValues.length, 24 * 20);
  assert.ok(grid.nfValues.every((v) => Number.isFinite(v) && v >= 0 && v <= 1.0001));
});

test('T2.2b Golden Benchmark: ISAC monotonicity, 1/R^4 radar scaling, and Pareto dominance over TDMA', () => {
  const base = evaluateIsacTradeoff({
    freqGhz: 28,
    bandwidthMhz: 400,
    txPowerDbm: 30,
    txGainDbi: 24,
    commRangeM: 120,
    targetRangeM: 60,
    rcsM2: 10,
    powerSplitRho: 0.5,
  });

  // Strict monotonicity along frontier: C increases with rho, echo SNR decreases with rho
  for (let i = 1; i < base.isacFrontier.length; i++) {
    const prev = base.isacFrontier[i - 1];
    const cur = base.isacFrontier[i];
    assert.ok(cur.commRateGbps > prev.commRateGbps, 'Rate must strictly increase with rho');
    assert.ok(cur.echoSnrLin < prev.echoSnrLin, 'Echo SNR must strictly decrease with rho');
    assert.ok(cur.rangingCrlbM > prev.rangingCrlbM, 'Ranging CRLB must worsen as sensing power drops');
  }

  // Shared-waveform power split strictly beats orthogonal TDMA at rho = 0.5
  assert.ok(
    base.current.commRateGbps > base.tdmaAtSameSplit.commRateGbps,
    'ISAC shared-waveform rate must exceed TDMA at equal split due to log concavity'
  );

  // Exact 1/R_t^4 scaling: doubling targetRangeM drops echo SNR by 10*log10(16) = 12.0412 dB
  const doubled = evaluateIsacTradeoff({
    freqGhz: 28,
    bandwidthMhz: 400,
    txPowerDbm: 30,
    txGainDbi: 24,
    commRangeM: 120,
    targetRangeM: 120,
    rcsM2: 10,
    powerSplitRho: 0.5,
  });
  assert.equal(base.current.rangingCrlbM, base.tdmaAtSameSplit.rangingCrlbM);
  assert.equal(doubled.current.commRateGbps,base.current.commRateGbps);
  assert.equal(doubled.current.rangingCrlbM,4*base.current.rangingCrlbM);
  const snrDropDb = base.current.echoSnrDb - doubled.current.echoSnrDb;
  assert.ok(
    Math.abs(snrDropDb - 12.0412) < 0.01,
    `Expected exact 12.04 dB drop for 2x range, got ${snrDropDb.toFixed(4)} dB`
  );

  // Doubling bandwidth B reduces CRLB by more than 2x? Wait: noise power grows 2x (SNR drops 2x),
  // while B_rms grows 2x -> CRLB scales as 1 / (B * sqrt(1/B)) = 1 / sqrt(B) -> factor sqrt(2) = 1.4142!
  const wideBw = evaluateIsacTradeoff({
    freqGhz: 28,
    bandwidthMhz: 800,
    txPowerDbm: 30,
    txGainDbi: 24,
    commRangeM: 120,
    targetRangeM: 60,
    rcsM2: 10,
    powerSplitRho: 0.5,
  });
  const crlbRatio = base.current.rangingCrlbM / wideBw.current.rangingCrlbM;
  assert.ok(
    Math.abs(crlbRatio - Math.SQRT2) < 0.01,
    `Expected CRLB improvement ratio sqrt(2) for 2x B (fixed power, thermal noise), got ${crlbRatio.toFixed(4)}`
  );
});
