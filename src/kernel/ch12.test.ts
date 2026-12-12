import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { C0 } from './constants.ts';
import { propFsplDb } from './propGround/fspl.ts';
import { fresnelRadiusM } from './propGround/fresnelzone.ts';
import { specificRain } from './propAtmo/rain.ts';
import {
  E2E_PRESETS,
  PDP_PRESETS,
  apertureGainDbi,
  areaCoverageProb,
  avgFadeDurationS,
  bodyBlockageKnifeEdge,
  bpskAwgn,
  bpskMrc,
  bpskRayleigh,
  bpskRician,
  buildTapsForRmsNs,
  cellRadiusM,
  clarkeAutocorr,
  coherenceTimeS,
  computeDelayStats,
  computeFreqResponse,
  cost231PathLoss,
  edgeCoverageProb,
  evaluateMmwaveScaling,
  evaluatePathLoss,
  evaluateRisLink,
  fadeMarginDb,
  generateShadowScatter,
  generateSosSeries,
  generateTimeFreqChannel,
  halfWaveTravelTimeS,
  hataPathLoss,
  levelCrossingRate,
  maxDopplerHz,
  measure2dCoherenceHalfWidths,
  monteCarloBer,
  normalCpUs,
  rayleighCdf,
  rayleighPowerCdfDb,
  ricianCdf,
  ricianPowerCdfDb,
  risBreakEvenAreaM2,
  risCascadedGainDb,
  risDirectGainDb,
  risQuantLossDb,
  runE2ELink,
  runShuffleFading,
  sampleAutocorr,
  sampleLcrAfd,
  shadowAutocorr,
  shadowMarginDb,
  snrForTargetBerDb,
  spatialCorrDistanceM,
  tr38901PathLoss,
  welchDopplerSpectrum,
} from './channel/index.ts';

function assertNear(actual: number, expected: number, tol: number, label: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected} ± ${tol}, got ${actual} (diff ${Math.abs(actual - expected).toExponential(3)})`,
  );
}

function assertRel(actual: number, expected: number, relTol: number, label: string) {
  const denom = Math.max(Math.abs(expected), 1e-12);
  const rel = Math.abs(actual - expected) / denom;
  assert.ok(
    rel <= relTol,
    `${label}: expected ${expected} (relTol ${relTol}), got ${actual} (relErr ${rel.toExponential(3)})`,
  );
}

describe('Chapter 12 Golden Benchmarks (G-01 .. G-14)', () => {
  it('G-01: Okumura-Hata urban/suburban/open & slope vs hb', () => {
    const f = 900e6;
    assertNear(propFsplDb(f, 1000), 91.53, 0.02, 'FSPL 1 km');
    assertNear(hataPathLoss(f, 30, 1.5, 1000, 'urban').lossDb, 126.40, 0.02, 'Hata urban 1 km');
    assertNear(hataPathLoss(f, 30, 1.5, 1000, 'suburban').lossDb, 116.46, 0.02, 'Hata suburban 1 km');
    assertNear(hataPathLoss(f, 30, 1.5, 1000, 'open').lossDb, 97.90, 0.02, 'Hata open 1 km');

    assertNear(hataPathLoss(f, 30, 1.5, 5000, 'urban').lossDb, 151.02, 0.02, 'Hata urban 5 km');
    assertNear(hataPathLoss(f, 30, 1.5, 5000, 'suburban').lossDb, 141.08, 0.02, 'Hata suburban 5 km');
    assertNear(hataPathLoss(f, 30, 1.5, 5000, 'open').lossDb, 122.52, 0.02, 'Hata open 5 km');
    assertNear(propFsplDb(f, 5000), 105.51, 0.02, 'FSPL 5 km');

    assertNear(hataPathLoss(f, 30, 1.5, 10000, 'urban').lossDb, 161.63, 0.02, 'Hata urban 10 km');
    assertNear(hataPathLoss(f, 30, 1.5, 10000, 'suburban').lossDb, 151.69, 0.02, 'Hata suburban 10 km');
    assertNear(hataPathLoss(f, 30, 1.5, 10000, 'open').lossDb, 133.12, 0.02, 'Hata open 10 km');

    assertNear(hataPathLoss(f, 30, 1.5, 1000, 'urban').slopeDbPerDec, 35.22, 0.02, 'Hata slope hb=30');
    assertNear(hataPathLoss(f, 100, 1.5, 1000, 'urban').nL, 3.180, 0.002, 'Hata nL hb=100');
  });

  it('G-02: COST-231 Hata & 3GPP TR 38.901 UMa/UMi', () => {
    assertNear(cost231PathLoss(1800e6, 30, 1.5, 2000, 0).lossDb, 146.80, 0.02, 'COST-231 C=0');
    assertNear(cost231PathLoss(1800e6, 30, 1.5, 2000, 3).lossDb, 149.80, 0.02, 'COST-231 C=3');

    const umaLos200 = tr38901PathLoss({ scenario: 'UMa', los: true, fcGhz: 3.5, d2DM: 200 });
    assertNear(umaLos200.plDb, 89.50, 0.02, 'UMa LOS 200 m');
    assertNear(umaLos200.breakpointM, 560, 1, 'UMa 3.5 GHz breakpoint');

    const umaNlosTargets: Array<[number, number]> = [
      [200, 114.35],
      [500, 129.90],
      [1000, 141.66],
      [2000, 153.43],
    ];
    for (const [d, exp] of umaNlosTargets) {
      assertNear(
        tr38901PathLoss({ scenario: 'UMa', los: false, fcGhz: 3.5, d2DM: d }).plDb,
        exp,
        0.02,
        `UMa NLOS ${d} m`,
      );
    }

    const umiLosTargets: Array<[number, number]> = [
      [50, 97.02],
      [100, 103.34],
      [200, 109.66],
      [300, 113.36],
    ];
    for (const [d, exp] of umiLosTargets) {
      assertNear(
        tr38901PathLoss({ scenario: 'UMi', los: true, fcGhz: 28, d2DM: d }).plDb,
        exp,
        0.02,
        `UMi LOS ${d} m`,
      );
    }

    const umiNlosTargets: Array<[number, number]> = [
      [50, 113.20],
      [100, 123.82],
      [200, 134.45],
      [300, 140.67],
    ];
    for (const [d, exp] of umiNlosTargets) {
      assertNear(
        tr38901PathLoss({ scenario: 'UMi', los: false, fcGhz: 28, d2DM: d }).plDb,
        exp,
        0.02,
        `UMi NLOS ${d} m`,
      );
    }

    assertNear(tr38901PathLoss({ scenario: 'UMi', los: true, fcGhz: 28, d2DM: 50 }).breakpointM, 1681, 1, 'UMi 28 GHz bp');
    assertNear(tr38901PathLoss({ scenario: 'UMi', los: true, fcGhz: 3.5, d2DM: 50 }).breakpointM, 210, 1, 'UMi 3.5 GHz bp');
  });

  it('G-03: Shadow margin, Jakes area coverage, cell radius & correlation', () => {
    assertNear(shadowMarginDb(4, 0.90), 5.13, 0.02, 'M_sh sigma=4 90%');
    assertNear(shadowMarginDb(4, 0.95), 6.58, 0.02, 'M_sh sigma=4 95%');
    assertNear(shadowMarginDb(4, 0.99), 9.31, 0.02, 'M_sh sigma=4 99%');
    assertNear(shadowMarginDb(6, 0.90), 7.69, 0.02, 'M_sh sigma=6 90%');
    assertNear(shadowMarginDb(6, 0.95), 9.87, 0.02, 'M_sh sigma=6 95%');
    assertNear(shadowMarginDb(6, 0.99), 13.96, 0.02, 'M_sh sigma=6 99%');
    assertNear(shadowMarginDb(7.82, 0.90), 10.02, 0.02, 'M_sh sigma=7.82 90%');
    assertNear(shadowMarginDb(8, 0.90), 10.25, 0.02, 'M_sh sigma=8 90%');
    assertNear(shadowMarginDb(8, 0.95), 13.16, 0.02, 'M_sh sigma=8 95%');
    assertNear(shadowMarginDb(8, 0.99), 18.61, 0.02, 'M_sh sigma=8 99%');

    assertNear(areaCoverageProb(8, 3.5, 0.75) * 100, 89.89, 0.05, 'Area cov edge 75%');
    assertNear(areaCoverageProb(8, 3.5, 0.90) * 100, 96.57, 0.05, 'Area cov edge 90%');

    const base = { model: 'tr38901_uma_nlos' as const, freqHz: 3.5e9, hbM: 25, hmM: 1.5 };
    assertNear(cellRadiusM(base, 120, 0), 279, 1, 'Cell radius MAPL 120');
    assertNear(cellRadiusM(base, 130, 0), 503, 1, 'Cell radius MAPL 130');
    assertNear(cellRadiusM(base, 140, 0), 907, 1, 'Cell radius MAPL 140');
    assertNear(cellRadiusM(base, 130, 7.69), 320, 1, 'Cell radius MAPL 130 M=7.69');
    assertNear(cellRadiusM(base, 130, 9.87), 281, 1, 'Cell radius MAPL 130 M=9.87');

    assertNear(shadowAutocorr(10, 50), 0.819, 0.002, 'Shadow corr 10m/50m');
    assertNear(shadowAutocorr(50, 50), 0.368, 0.002, 'Shadow corr 50m/50m');
    assertNear(shadowAutocorr(100, 50), 0.135, 0.002, 'Shadow corr 100m/50m');
  });

  it('G-04 & G-05: Rayleigh & Rician fading theory and fade margins', () => {
    assertRel(rayleighPowerCdfDb(-10), 0.09516, 1e-3, 'Rayleigh -10 dB');
    assertRel(rayleighPowerCdfDb(-20), 0.00995, 1e-3, 'Rayleigh -20 dB');
    assertRel(rayleighPowerCdfDb(-30), 0.00100, 1e-3, 'Rayleigh -30 dB');
    assertRel(rayleighCdf(1, 1), 0.6321, 1e-3, 'Rayleigh P(r<r_rms)');
    assertNear(fadeMarginDb(0.10, -Infinity), 9.77, 0.02, 'Rayleigh 10% margin');
    assertNear(fadeMarginDb(0.01, -Infinity), 19.98, 0.02, 'Rayleigh 1% margin');
    assertNear(fadeMarginDb(0.001, -Infinity), 30.00, 0.02, 'Rayleigh 0.1% margin');

    assertRel(ricianPowerCdfDb(-10, 0), 7.335e-2, 5e-3, 'Rician K=0 -10 dB');
    assertRel(ricianPowerCdfDb(-20, 0), 7.357e-3, 5e-3, 'Rician K=0 -20 dB');
    assertRel(ricianPowerCdfDb(-10, 6), 1.646e-2, 5e-3, 'Rician K=6 -10 dB');
    assertRel(ricianPowerCdfDb(-20, 6), 9.991e-4, 5e-3, 'Rician K=6 -20 dB');
    assertRel(ricianPowerCdfDb(-10, 10), 7.387e-4, 5e-3, 'Rician K=10 -10 dB');
    assertRel(ricianPowerCdfDb(-20, 10), 7.791e-6, 5e-3, 'Rician K=10 -20 dB');

    assertNear(fadeMarginDb(0.01, 0), 18.67, 0.03, 'Rician K=0 1% margin');
    assertNear(fadeMarginDb(0.01, 6), 11.55, 0.03, 'Rician K=6 1% margin');
    assertNear(fadeMarginDb(0.01, 10), 6.18, 0.03, 'Rician K=10 1% margin');
  });

  it('G-06 & G-07: Standard PDP models, two-ray & cyclic prefix', () => {
    const epa = computeDelayStats(PDP_PRESETS.EPA.taps);
    assertRel(epa.meanDelayNs, 44.2, 5e-3, 'EPA mean delay');
    assertRel(epa.rmsDelayNs, 43.1, 5e-3, 'EPA rms delay');
    assertRel(epa.bcHalfHz / 1e3, 4637, 5e-3, 'EPA Bc(0.5)');
    assertNear(epa.maxDelayNs, 410, 0.1, 'EPA max delay');

    const eva = computeDelayStats(PDP_PRESETS.EVA.taps);
    assertRel(eva.meanDelayNs, 253.9, 5e-3, 'EVA mean delay');
    assertRel(eva.rmsDelayNs, 356.7, 5e-3, 'EVA rms delay');
    assertRel(eva.bcHalfHz / 1e3, 560.8, 5e-3, 'EVA Bc(0.5)');

    const etu = computeDelayStats(PDP_PRESETS.ETU.taps);
    assertRel(etu.meanDelayNs, 561.2, 5e-3, 'ETU mean delay');
    assertRel(etu.rmsDelayNs, 990.9, 5e-3, 'ETU rms delay');
    assertRel(etu.bcHalfHz / 1e3, 201.8, 5e-3, 'ETU Bc(0.5)');

    const c2 = computeDelayStats(PDP_PRESETS.c2_three_tap.taps);
    assertRel(c2.meanDelayNs, 358.0, 5e-3, 'C2 mean delay');
    assertRel(c2.rmsDelayNs, 515.6, 5e-3, 'C2 rms delay');
    assertRel(c2.bcHalfHz / 1e3, 387.9, 5e-3, 'C2 Bc(0.5)');

    const twoEq = computeDelayStats(PDP_PRESETS.two_ray_1us.taps);
    assertRel(twoEq.rmsDelayNs, 500.0, 1e-3, '2-ray eq rms');
    assertRel(twoEq.bcHalfHz / 1e3, 400.0, 1e-3, '2-ray eq Bc');

    const two10 = computeDelayStats(PDP_PRESETS.two_ray_10db.taps);
    assertRel(two10.rmsDelayNs, 287.5, 2e-3, '2-ray -10dB rms');

    const fGrid = [0, 500e3];
    const r10 = computeFreqResponse(PDP_PRESETS.two_ray_10db.taps, fGrid);
    assertNear(r10.magDb[0], 2.39, 0.02, '2-ray -10dB peak');
    assertNear(r10.magDb[1], -3.30, 0.02, '2-ray -10dB notch');

    assertNear(normalCpUs(15).cpUs, 4.69, 0.02, 'CP 15 kHz');
    assertNear(normalCpUs(30).cpUs, 2.34, 0.02, 'CP 30 kHz');
    assertNear(normalCpUs(120).cpUs, 0.59, 0.02, 'CP 120 kHz');
    assertNear(normalCpUs(15).maxPathDiffM, 1406, 2, 'CP 15 kHz path diff');
  });

  it('G-08 & G-09: Doppler shift, coherence time, LCR & AFD', () => {
    const cases: Array<[number, number, number, number, number]> = [
      [3, 2.4e9, 6.7, 63.4, 26.8],
      [60, 0.9e9, 50.0, 8.45, 3.58],
      [120, 3.5e9, 389.2, 1.087, 0.460],
      [350, 3.5e9, 1135.0, 0.373, 0.158],
      [120, 28e9, 3113.3, 0.136, 0.058],
    ];
    for (const [v, f, fmExp, tcExp, tc05Exp] of cases) {
      const fm = maxDopplerHz(v, f);
      assertRel(fm, fmExp, 5e-3, `fm (${v} km/h, ${f / 1e9} GHz)`);
      assertRel(coherenceTimeS(fm, 'geom') * 1000, tcExp, 5e-3, `Tc geom (${v})`);
      assertNear(coherenceTimeS(fm, 'corr05') * 1000, tc05Exp, Math.max(0.001, tc05Exp * 0.005), `Tc 0.5 (${v})`);
    }
    assertRel(spatialCorrDistanceM(0.9e9) * 1000, 127.5, 5e-3, 'dCorr 0.9 GHz');
    assertRel(spatialCorrDistanceM(3.5e9) * 1000, 32.8, 5e-3, 'dCorr 3.5 GHz');
    assertRel(spatialCorrDistanceM(28e9) * 1000, 4.10, 5e-3, 'dCorr 28 GHz');
    assertRel(halfWaveTravelTimeS(350, 3.5e9) * 1000, 0.441, 5e-3, 'Half-wave time HSR');

    const lcrCases: Array<[number, number, number]> = [
      [0, 92.21, 6.855],
      [-10, 71.72, 1.327],
      [-20, 24.82, 0.401],
      [-30, 7.92, 0.126],
    ];
    for (const [rhoDb, nrExp, afdMsExp] of lcrCases) {
      const rho = Math.pow(10, rhoDb / 20);
      assertRel(levelCrossingRate(100, rho), nrExp, 2e-3, `LCR ${rhoDb} dB`);
      assertRel(avgFadeDurationS(100, rho) * 1000, afdMsExp, 2e-3, `AFD ${rhoDb} dB`);
    }
    assertRel(levelCrossingRate(100, Math.SQRT1_2), 107.50, 2e-3, 'LCR peak at -3.01 dB');
  });

  it('G-10: BPSK BER in AWGN, Rayleigh & MRC L=2,4', () => {
    const g10 = 10; // 10 dB
    const g20 = 100; // 20 dB
    const g30 = 1000; // 30 dB
    assertRel(bpskAwgn(g10), 3.872e-6, 5e-3, 'AWGN 10 dB');
    assertRel(bpskRayleigh(g10), 2.327e-2, 5e-3, 'Rayleigh 10 dB');
    assertRel(bpskMrc(g10, 2), 1.599e-3, 5e-3, 'MRC2 10 dB');
    assertRel(bpskMrc(g10, 4), 9.698e-6, 5e-3, 'MRC4 10 dB');

    assertRel(bpskRayleigh(g20), 2.481e-3, 5e-3, 'Rayleigh 20 dB');
    assertRel(bpskMrc(g20, 2), 1.844e-5, 5e-3, 'MRC2 20 dB');
    assertRel(bpskMrc(g20, 4), 1.319e-9, 5e-3, 'MRC4 20 dB');

    assertRel(bpskRayleigh(g30), 2.498e-4, 5e-3, 'Rayleigh 30 dB');
    assertRel(bpskMrc(g30, 2), 1.872e-7, 5e-3, 'MRC2 30 dB');
    assertRel(bpskMrc(g30, 4), 1.362e-13, 5e-3, 'MRC4 30 dB');

    assertNear(snrForTargetBerDb({ targetBer: 1e-3, curve: 'awgn' }), 6.79, 0.02, 'SNR 1e-3 AWGN');
    assertNear(snrForTargetBerDb({ targetBer: 1e-3, curve: 'rayleigh' }), 23.97, 0.02, 'SNR 1e-3 Rayleigh');
    assertNear(snrForTargetBerDb({ targetBer: 1e-3, curve: 'mrc', L: 2 }), 11.09, 0.02, 'SNR 1e-3 MRC2');
    assertNear(snrForTargetBerDb({ targetBer: 1e-3, curve: 'mrc', L: 4 }), 4.03, 0.02, 'SNR 1e-3 MRC4');
  });

  it('G-11 & G-12: mmWave equal-aperture scaling, body blockage & RIS', () => {
    const area = 0.01; // 10 cm x 10 cm
    const mmCases: Array<[number, number, number, number]> = [
      [3.5, 83.33, 12.34, 58.66],
      [28, 101.39, 30.40, 40.59],
      [140, 115.37, 44.38, 26.61],
      [300, 121.99, 51.00, 19.99],
    ];
    for (const [fGhz, fsplExp, gainExp, bothExp] of mmCases) {
      const one = evaluateMmwaveScaling({ freqGhz: fGhz, distM: 100, mode: 'one_fixed', apertureAreaM2: area });
      const both = evaluateMmwaveScaling({ freqGhz: fGhz, distM: 100, mode: 'both_fixed', apertureAreaM2: area });
      assertNear(one.fsplDb, fsplExp, 0.02, `FSPL ${fGhz} GHz`);
      assertNear(apertureGainDbi(area, fGhz * 1e9).gainDbi, gainExp, 0.02, `Gain ${fGhz} GHz`);
      assertNear(one.netLossDb, 70.99, 0.02, `One-fixed ${fGhz} GHz`);
      assertNear(both.netLossDb, bothExp, 0.02, `Both-fixed ${fGhz} GHz`);
    }

    const b3p5 = bodyBlockageKnifeEdge(3.5, 95, 5, 0.25);
    assertNear(b3p5.nu, 0.554, 0.005, 'Body nu 3.5 GHz');
    assertNear(b3p5.lossDb, 10.66, 0.05, 'Body loss 3.5 GHz');
    assertNear(b3p5.r1M, 0.638, 0.005, 'Body r1 3.5 GHz');
    const b28 = bodyBlockageKnifeEdge(28, 95, 5, 0.25);
    assertNear(b28.nu, 1.568, 0.005, 'Body nu 28 GHz');
    assertNear(b28.lossDb, 17.12, 0.05, 'Body loss 28 GHz');
    const b140 = bodyBlockageKnifeEdge(140, 95, 5, 0.25);
    assertNear(b140.lossDb, 23.86, 0.05, 'Body loss 140 GHz');

    const ris256 = evaluateRisLink({ freqGhz: 28, d1M: 20, d2M: 50, nElements: 256 });
    const ris1024 = evaluateRisLink({ freqGhz: 28, d1M: 20, d2M: 50, nElements: 1024 });
    const ris4096 = evaluateRisLink({ freqGhz: 28, d1M: 20, d2M: 50, nElements: 4096 });
    const ris16384 = evaluateRisLink({ freqGhz: 28, d1M: 20, d2M: 50, nElements: 16384 });
    assertNear(ris256.cascadedGainDb, -124.67, 0.02, 'RIS 256');
    assertNear(ris1024.cascadedGainDb, -112.63, 0.02, 'RIS 1024');
    assertNear(ris4096.cascadedGainDb, -100.59, 0.02, 'RIS 4096');
    assertNear(ris16384.cascadedGainDb, -88.55, 0.02, 'RIS 16384');
    assertNear(ris256.directGainDb, -98.29, 0.02, 'RIS direct 70 m');
    assertRel(ris256.breakEvenAreaM2, 0.1530, 2e-3, 'RIS break-even area');
    assertNear(ris256.breakEvenN, 5337, 2, 'RIS break-even N');
    assertNear(ris16384.farFieldM, 175.4, 0.5, 'RIS 16384 far-field');
    assertNear(risQuantLossDb(1), 3.92, 0.02, 'RIS 1-bit quant');
    assertNear(risQuantLossDb(2), 0.91, 0.02, 'RIS 2-bit quant');

    const risBlocked = evaluateRisLink({ freqGhz: 28, d1M: 20, d2M: 50, nElements: 961, directBlockDb: 25 });
    assertNear(risBlocked.blockedBreakEvenN, 300, 1, 'RIS blocked 25 dB break-even N');
    assert.ok(risBlocked.diffDb >= 10.0, 'C4: 31x31=961 exceeds blocked direct by >= 10 dB');
  });

  it('G-13 & G-14: Capstone End-to-End presets W1, W2, W3', () => {
    const w1Los = runE2ELink(E2E_PRESETS.w1_mmwave_los);
    assertNear(w1Los.txAntGainDbi, 23.06, 0.03, 'W1 BS gain');
    assertNear(w1Los.eirpDbm, 51.06, 0.03, 'W1 EIRP');
    assertNear(w1Los.rxAntGainDbi, 11.02, 0.03, 'W1 UE gain');
    assertNear(w1Los.noiseDbm, -80.96, 0.03, 'W1 Noise');
    assertNear(w1Los.prMedianDbm, -47.58, 0.03, 'W1 LOS Pr');
    assertNear(w1Los.snrMedianDb, 33.38, 0.03, 'W1 LOS SNR median');
    assertNear(w1Los.snrEdgeDb, 28.25, 0.03, 'W1 LOS SNR edge');
    assertRel(w1Los.rateEdgeBps / 1e9, 3.75, 0.01, 'W1 LOS rate');

    const w1Nlos = runE2ELink(E2E_PRESETS.w1_mmwave_nlos);
    assertNear(w1Nlos.prMedianDbm, -72.37, 0.03, 'W1 NLOS Pr');
    assertNear(w1Nlos.snrMedianDb, 8.59, 0.03, 'W1 NLOS SNR median');
    assertNear(w1Nlos.snrEdgeDb, -1.43, 0.03, 'W1 NLOS SNR edge');
    assertRel(w1Nlos.rateEdgeBps / 1e9, 0.31, 0.03, 'W1 NLOS rate');

    // W1 fixes: 100 m & 16x16 + 8-el
    const w1Fix100 = runE2ELink({ ...E2E_PRESETS.w1_mmwave_nlos, distM: 100 });
    assertNear(w1Fix100.snrEdgeDb, 9.20, 0.03, 'W1 NLOS 100m edge SNR');
    assertRel(w1Fix100.rateEdgeBps / 1e9, 1.29, 0.02, 'W1 NLOS 100m rate');

    const w1FixArr = runE2ELink({ ...E2E_PRESETS.w1_mmwave_nlos, txElements: 256, rxElements: 8 });
    assertNear(w1FixArr.snrEdgeDb, 7.60, 0.03, 'W1 NLOS 16x16+8 edge SNR');

    // W1 rain check via Ch10 kernel
    assertNear(specificRain(28, 25, 'H', 0) * 0.2, 0.92, 0.03, 'W1 25 mm/h 200m rain');
    assertNear(specificRain(28, 50, 'H', 0) * 0.2, 1.81, 0.03, 'W1 50 mm/h 200m rain');

    // 3.5 GHz fallback
    const uma35 = runE2ELink(E2E_PRESETS.uma_3p5);
    assertNear(uma35.noiseDbm, -86.98, 0.03, '3.5 GHz Noise');
    assertNear(uma35.snrMedianDb, 23.70, 0.03, '3.5 GHz SNR median');
    assertNear(uma35.snrEdgeDb, 16.01, 0.03, '3.5 GHz SNR edge');
    assertRel(uma35.rateEdgeBps / 1e9, 0.535, 0.02, '3.5 GHz rate');

    // W3 LEO D2C
    const w3 = runE2ELink(E2E_PRESETS.w3_leo_d2c);
    assertNear(w3.effectiveDistM / 1000, 992.8, 0.3, 'W3 slant range 30 deg');
    assertNear(w3.fsplDb, 158.41, 0.03, 'W3 FSPL 30 deg');
    assertNear(w3.noiseDbm, -100.01, 0.03, 'W3 Noise');
    assertNear(w3.faradayDeg, 6.77, 0.05, 'W3 Faraday 50 TECU');
    assertNear(w3.dopplerHz / 1e3, 40.4, 0.3, 'W3 Doppler 30 deg');
  });
});

describe('Chapter 12 Property Invariants (P1 .. P10)', () => {
  it('P1: Path loss models monotonic in d, 3GPP LOS continuous at breakpoint (< 0.01 dB), NLOS >= LOS', () => {
    const models = ['hata_urban', 'cost231_med', 'tr38901_uma_los', 'tr38901_uma_nlos', 'tr38901_umi_los', 'tr38901_umi_nlos'] as const;
    for (const model of models) {
      let prev = -Infinity;
      for (const d of [50, 150, 400, 1000, 2500, 4500]) {
        const cur = evaluatePathLoss({ model, freqHz: model.includes('hata') ? 900e6 : model.includes('cost') ? 1800e6 : 3.5e9, distM: d }).lossDb;
        assert.ok(cur > prev, `${model} monotonic at d=${d}`);
        prev = cur;
      }
    }
    const umaBp = tr38901PathLoss({ scenario: 'UMa', los: true, fcGhz: 3.5, d2DM: 100 }).breakpointM;
    const before = tr38901PathLoss({ scenario: 'UMa', los: true, fcGhz: 3.5, d2DM: umaBp - 1e-4 }).plDb;
    const after = tr38901PathLoss({ scenario: 'UMa', los: true, fcGhz: 3.5, d2DM: umaBp + 1e-4 }).plDb;
    assert.ok(Math.abs(after - before) < 0.01, `3GPP UMa LOS continuous at breakpoint: diff=${Math.abs(after - before)}`);
  });

  it('P2: Shadow statistics (1e5 samples) & edgeProb(sigma, margin(sigma, p)) = p', () => {
    const scat = generateShadowScatter(42, 100_000, 8.0);
    assert.ok(Math.abs(scat.sampleMeanDb) < 0.1, `mean=${scat.sampleMeanDb}`);
    assertRel(scat.sampleStdDb, 8.0, 0.01, 'sample std');
    for (const p of [0.5, 0.75, 0.9, 0.95, 0.99]) {
      assertNear(edgeCoverageProb(8.0, shadowMarginDb(8.0, p)), p, 1e-10, `edgeProb inverse p=${p}`);
    }
  });

  it('P3: Rayleigh limit (N=64, 50k samples) & Rician K->-Inf equals Rayleigh (<1e-9)', () => {
    const res = runShuffleFading({
      seed: 19,
      nPaths: 64,
      ampMode: 'equal',
      kDb: -Infinity,
      nSamples: 50_000,
      thresholdDb: -10,
    });
    assertNear(res.meanEnvOverRms, 0.8862, 0.005, 'Mean/RMS Rayleigh limit');
    assertNear(res.sampleProbBelow, 0.09516, 0.004, 'Sample P(<-10 dB)');
    for (const r of [0.1, 0.5, 1.0, 2.0]) {
      assertNear(ricianCdf(r, -80, 1), rayleighCdf(r, 1), 1e-9, `Rician->Rayleigh r=${r}`);
    }
  });

  it('P4 & P5: Parseval identity & two-ray exact analytic consistency', () => {
    const taps = PDP_PRESETS.EVA.taps;
    const nF = 4096;
    // All EVA tap delays are multiples of 10 ns -> 100 MHz is an exact common multiple of 1/tau_k (Spec P4)
    const fSpan = 100e6;
    const fGrid = Array.from({ length: nF }, (_, i) => -0.5 * fSpan + (fSpan * i) / nF);
    const resp = computeFreqResponse(taps, fGrid, { randomPhase: true, seed: 7 });
    assertRel(resp.avgPowerLin, resp.tapsPowerLin, 1e-9, 'Parseval exact on common-multiple span');

    // P5: exact two-ray analytic |H(f)|^2 = 1 + b^2 + 2b cos(2*pi*f*dt)
    const twoTaps = PDP_PRESETS.two_ray_10db.taps;
    const b = Math.pow(10, -10 / 20);
    const dt = 1e-6;
    const testF = [0, 125e3, 250e3, 500e3, 750e3, 1000e3];
    const r2 = computeFreqResponse(twoTaps, testF);
    for (let i = 0; i < testF.length; i++) {
      const analyticP = 1 + b * b + 2 * b * Math.cos(2 * Math.PI * testF[i] * dt);
      assertNear(r2.magLin[i] * r2.magLin[i], analyticP, 1e-12, `2-ray analytic at f=${testF[i]}`);
    }
  });

  it('P6 & P7: Wiener-Khinchin, J0 first zero & LCR*AFD = 1 - exp(-rho^2)', () => {
    const fm = 100;
    const ser = generateSosSeries({
      seed: 11,
      nSin: 64,
      fmHz: fm,
      durationS: 8.0, // ~1890 Tc
      nSamples: 32768,
    });
    const spec = welchDopplerSpectrum(ser.hRe, ser.hIm, ser.fsHz, 1024);
    const avgP = ser.rmsEnv * ser.rmsEnv;
    assertRel(spec.integratedPower, avgP, 0.03, 'Welch integrated power matches time power');

    const ac = sampleAutocorr(ser.hRe, ser.hIm, ser.dtS, 40);
    // Find first zero crossing of sample autocorrelation
    let firstZeroS = 0;
    for (let i = 1; i < ac.corrRe.length; i++) {
      if (ac.corrRe[i] <= 0) {
        const frac = -ac.corrRe[i - 1] / (ac.corrRe[i] - ac.corrRe[i - 1]);
        firstZeroS = ac.lagsS[i - 1] + frac * (ac.lagsS[i] - ac.lagsS[i - 1]);
        break;
      }
    }
    assertRel(firstZeroS, 0.3827 / fm, 0.05, 'Autocorr first zero at 0.383/fm');
    // Check agreement with J0 at dt = 0.25/fm
    const lagIdx = Math.round((0.25 / fm) / ser.dtS);
    assertNear(ac.corrRe[lagIdx], clarkeAutocorr(ac.lagsS[lagIdx], fm), 0.1, 'Autocorr vs J0');

    // P7: LCR * AFD exact identity and sample agreement
    for (const rhoDb of [0, -10, -20]) {
      const rho = Math.pow(10, rhoDb / 20);
      const prod = levelCrossingRate(fm, rho) * avgFadeDurationS(fm, rho);
      const exact = 1 - Math.exp(-rho * rho);
      assertNear(prod, exact, 1e-12, `LCR*AFD identity at ${rhoDb} dB`);
    }
    const rho10 = Math.pow(10, -10 / 20);
    const emp = sampleLcrAfd(ser.env, ser.dtS, rho10, ser.rmsEnv);
    assertRel(emp.lcrPerS, levelCrossingRate(fm, rho10), 0.12, 'Sample LCR within 12%');
    assertRel(emp.afdS, avgFadeDurationS(fm, rho10), 0.12, 'Sample AFD within 12%');
  });

  it('P8: BER limits, high-SNR diversity slope & Monte Carlo consistency', () => {
    assertNear(bpskMrc(10, 1), bpskRayleigh(10), 1e-14, 'MRC(1) == Rayleigh');
    assertRel(bpskRician(10, 55), bpskAwgn(10), 1e-3, 'Rician K->inf -> AWGN');
    for (const L of [1, 2, 4]) {
      const p35 = bpskMrc(Math.pow(10, 3.5), L);
      const p45 = bpskMrc(Math.pow(10, 4.5), L);
      const slope = Math.log10(p45 / p35); // per 10 dB
      assertNear(slope, -L, 0.05, `MRC L=${L} high-SNR slope`);
    }
    const mc = monteCarloBer({ seed: 23, curve: 'rayleigh', snrDb: 10, nBits: 40_000 });
    const th = bpskRayleigh(10);
    assert.ok(Math.abs(mc.ber - th) <= 1.5 * mc.ci95Half, `MC BER ${mc.ber} vs theory ${th}`);
  });

  it('P9: RIS break-even area == Ch9 Fresnel r_1^2 & cascadedGain(A_be) == directGain', () => {
    const lambda = C0 / 28e9;
    const d1 = 20;
    const d2 = 50;
    const aBe = risBreakEvenAreaM2(lambda, d1, d2);
    const r1 = fresnelRadiusM(1, lambda, d1, d2);
    assertRel(aBe, r1 * r1, 1e-12, 'RIS A_be == r1^2');
    assertNear(risCascadedGainDb(aBe, d1, d2), risDirectGainDb(lambda, d1 + d2), 1e-9, 'RIS gain at A_be == direct');
  });

  it('P10 & S5 2D coherence: E2E stage additivity, Friis degradation & 2D TDL scaling', () => {
    for (const key of Object.keys(E2E_PRESETS) as Array<keyof typeof E2E_PRESETS>) {
      const res = runE2ELink(E2E_PRESETS[key]);
      const sumDeltas = res.stages.slice(1).reduce((s, st) => s + st.deltaDb, 0);
      assertNear(res.stages[0].deltaDb + sumDeltas, res.prEdgeDbm, 1e-9, `Additivity for ${key}`);
    }
    // Strip all environment losses and margins -> exact Friis!
    const pureFriis = runE2ELink({
      ...E2E_PRESETS.w1_mmwave_los,
      envMode: 'fspl_only',
      includeGas: false,
      rainRateMmH: 0,
      includeFaraday: false,
      shadowSigmaDb: 0,
      includeSmallFadeMargin: false,
      txFeederLossDb: 0,
      rxFeederLossDb: 0,
    });
    const expectedFriisPr =
      pureFriis.config.txPowerDbm +
      pureFriis.txAntGainDbi +
      pureFriis.rxAntGainDbi -
      propFsplDb(pureFriis.config.freqGhz * 1e9, pureFriis.config.distM);
    assertNear(pureFriis.prEdgeDbm, expectedFriisPr, 1e-9, 'Pure Friis degradation');

    // S5 2D coherence scaling: doubling sigma_tau halves freq coherence width; doubling fm halves time width
    const g1 = generateTimeFreqChannel({
      taps: buildTapsForRmsNs(200),
      fmHz: 100,
      tSpanS: 0.08,
      fSpanHz: 12e6,
      nT: 64,
      nF: 64,
      seed: 5,
    });
    const g2 = generateTimeFreqChannel({
      taps: buildTapsForRmsNs(400),
      fmHz: 200,
      tSpanS: 0.08,
      fSpanHz: 12e6,
      nT: 64,
      nF: 64,
      seed: 5,
    });
    const w1 = measure2dCoherenceHalfWidths(g1);
    const w2 = measure2dCoherenceHalfWidths(g2);
    assertRel(w1.timeHalfWidthS / w2.timeHalfWidthS, 2.0, 0.25, '2D time coherence scales as 1/fm');
    assertRel(w1.freqHalfWidthHz / w2.freqHalfWidthHz, 2.0, 0.25, '2D freq coherence scales as 1/sigma_tau');
  });
});
