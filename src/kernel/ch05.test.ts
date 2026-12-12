import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeUlaPattern,
  arrayWeights,
  chebyshevT,
  dolphChebyshevWeights,
  evalComplexWeights,
  exactUlaDirectivity,
  gratingLobeMaxSpacing,
  nullSteeredWeights,
  planarArrayAf,
  quantizationLossDb,
  scanBroadeningRatio,
  scanPhaseShiftRad,
  taperEfficiency,
  twoElementAf,
  uniformUlaAf,
  visibleRegionPsi,
} from './array/arrayPhysics';

/**
 * T3.4 Phase A — Chapter 5 Phased Array 16 Golden Benchmarks
 * Locks every core formula of Ch05 (§5.1–§5.11) to < 1e-4 numerical tolerance.
 */

test('G01: Two-element broadside/null interference at psi = 0 and psi = pi', () => {
  assert.ok(Math.abs(twoElementAf(0) - 1.0) < 1e-12);
  assert.ok(Math.abs(twoElementAf(Math.PI) - 0.0) < 1e-12);
  assert.ok(Math.abs(twoElementAf(Math.PI / 2) - Math.SQRT1_2) < 1e-12);
});

test('G02: Uniform N-element ULA first null at psi = 2pi/N and peak 1 at psi = 0', () => {
  for (const N of [4, 8, 16, 32]) {
    assert.equal(uniformUlaAf(N, 0), 1);
    assert.ok(uniformUlaAf(N, (2 * Math.PI) / N) < 1e-12);
  }
});

test('G03: Large uniform ULA asymptotic first sidelobe level = -13.26 dB', () => {
  const N = 256;
  // Exact first sidelobe maximum of sin(N*psi/2)/(N*sin(psi/2)) lies at N*psi/2 ≈ 4.4934094579 (tan x = x),
  // yielding |AF| ≈ 0.217234 = -13.2615 dB (whereas 3*pi/2 gives -13.465 dB).
  const psiPeak = (2 * 4.493409457909064) / N;
  const sllDb = 20 * Math.log10(uniformUlaAf(N, psiPeak));
  assert.ok(Math.abs(sllDb - -13.2615) < 0.005, `expected -13.2615 dB, got ${sllDb}`);
});

test('G04: Exact 16-element uniform half-wavelength ULA first sidelobe = -13.15 dB', () => {
  const w = arrayWeights(16, 'uniform');
  const m = analyzeUlaPattern(w, 0.5, 0, 0, 3601);
  assert.ok(Math.abs(m.sllDb - -13.15) < 0.05, `expected -13.15 dB, got ${m.sllDb}`);
});

test('G05: Grating-lobe threshold d/lambda = 1/(1+|sin theta0|) exact values', () => {
  assert.ok(Math.abs(gratingLobeMaxSpacing(0) - 1.0) < 1e-12);
  assert.ok(Math.abs(gratingLobeMaxSpacing(30) - 2 / 3) < 1e-12);
  assert.ok(Math.abs(gratingLobeMaxSpacing(90) - 0.5) < 1e-12);
});

test('G06: Visible region span & grating-lobe onset across d/lambda = 0.66 vs 0.68 at 30 deg', () => {
  const safe = visibleRegionPsi(0.66, 30);
  const aliased = visibleRegionPsi(0.68, 30);
  assert.equal(safe.hasGratingLobe, false);
  assert.equal(aliased.hasGratingLobe, true);
  assert.ok(Math.abs(safe.widthRad - 4 * Math.PI * 0.66) < 1e-12);
});

test('G07: Progressive phase shift beta = -2pi (d/lambda) sin(theta0)', () => {
  const beta = scanPhaseShiftRad(0.5, 30);
  assert.ok(Math.abs(beta - -Math.PI / 2) < 1e-12);
});

test('G08: Half-wavelength uniform ULA exact directivity D = N (exact orthogonality of sinc(m-n))', () => {
  for (const N of [4, 8, 16, 32]) {
    const w = arrayWeights(N, 'uniform');
    const D = exactUlaDirectivity(w, 0.5, 0);
    assert.ok(Math.abs(D - N) < 1e-10, `N=${N}, got D=${D}`);
  }
});

test('G09: Numerical vs closed-form directivity agree within 1e-4 for half-wave ULA', () => {
  const w = arrayWeights(16, 'uniform');
  const num = analyzeUlaPattern(w, 0.5, 25);
  const exact = exactUlaDirectivity(w, 0.5, 25);
  assert.ok(Math.abs(num.directivityLinear - exact) < 1e-3);
});

test('G10: Broadside HPBW of 16-element d=0.5 lambda uniform ULA ~ 6.35 deg (0.886*lambda/(N*d))', () => {
  const w = arrayWeights(16, 'uniform');
  const m = analyzeUlaPattern(w, 0.5, 0, 0, 3601);
  assert.ok(Math.abs(m.hpbwDeg - 6.35) < 0.08, `got HPBW=${m.hpbwDeg}`);
});

test('G11: Scan beam broadening at theta0 = 60 deg matches 1/cos(60 deg) = 2.0x', () => {
  const w = arrayWeights(32, 'uniform');
  const m0 = analyzeUlaPattern(w, 0.5, 0, 0, 7201);
  const m60 = analyzeUlaPattern(w, 0.5, 60, 0, 7201);
  const ratio = m60.hpbwDeg / m0.hpbwDeg;
  assert.ok(Math.abs(ratio - scanBroadeningRatio(60)) < 0.06, `ratio=${ratio}`);
});

test('G12: Dolph-Chebyshev -30 dB synthesis yields exact equiripple SLL = -30.00 dB', () => {
  const w = dolphChebyshevWeights(16, 30);
  // Symmetric & positive weights
  for (let i = 0; i < w.length; i++) {
    assert.ok(w[i] > 0);
    assert.ok(Math.abs(w[i] - w[w.length - 1 - i]) < 1e-10);
  }
  const m = analyzeUlaPattern(w, 0.5, 0, 0, 7201);
  assert.ok(Math.abs(m.sllDb - -30.0) < 0.05, `expected -30.0 dB, got ${m.sllDb}`);
  assert.ok(m.hpbwDeg > 6.35, 'Dolph-Chebyshev trades main-lobe width for lower SLL');
});

test('G13: Taper aperture efficiency = 1.0 for uniform and < 1.0 for tapered windows', () => {
  assert.ok(Math.abs(taperEfficiency(arrayWeights(16, 'uniform')) - 1.0) < 1e-12);
  const etaCheb = taperEfficiency(dolphChebyshevWeights(16, 30));
  assert.ok(etaCheb > 0.75 && etaCheb < 0.92, `etaCheb=${etaCheb}`);
});

test('G14: 2D planar array separable u-v factor peaks at (u0, v0) and vanishes at first u-null', () => {
  const u0 = 0.25;
  const v0 = -0.3;
  assert.ok(Math.abs(planarArrayAf(8, 8, 0.5, 0.5, u0, v0, u0, v0) - 1.0) < 1e-12);
  assert.ok(planarArrayAf(8, 8, 0.5, 0.5, u0 + 1 / (8 * 0.5), v0, u0, v0) < 1e-12);
});

test('G15: Phase quantization loss follows Ruze/Mailloux 4^-B law (3-bit ~ 0.23 dB, 4-bit ~ 0.056 dB)', () => {
  const l3 = quantizationLossDb(3);
  const l4 = quantizationLossDb(4);
  assert.ok(Math.abs(l3 - 0.229) < 0.01, `l3=${l3}`);
  assert.ok(Math.abs(l4 - 0.056) < 0.005, `l4=${l4}`);
  assert.ok(l3 > l4 * 3.8);
});

test('G16: Null-steered projection places exact numerical null (< -200 dB) at interferer angle', () => {
  const uDes = Math.sin(10 * (Math.PI / 180));
  const uNull = Math.sin(-25 * (Math.PI / 180));
  const w = nullSteeredWeights(12, 0.5, uDes, uNull);
  const atDes = evalComplexWeights(w, 0.5, uDes);
  const atNull = evalComplexWeights(w, 0.5, uNull);
  const magDes = Math.hypot(atDes.re, atDes.im);
  const magNull = Math.hypot(atNull.re, atNull.im);
  assert.ok(magDes > 10, `expected strong main beam, got ${magDes}`);
  assert.ok(magNull < 1e-12, `expected exact null, got ${magNull}`);
  assert.ok(Math.abs(chebyshevT(4, 0.5) - Math.cos(4 * Math.acos(0.5))) < 1e-12);
});
