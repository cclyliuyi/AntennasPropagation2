import { simulateIsiWaveform, type DelayTap } from '../../kernel/channel/pdp.ts';
import { C0 } from '../../kernel/constants.ts';
import { createRng } from '../../kernel/core/prng.ts';

export type Ray = {
  id: number;
  amp: number;
  phaseDeg: number;
  angleDeg: number;
  delayNs: number;
  direct?: boolean;
};

export type Street = {
  rays: Ray[];
  freqGhz: number;
  speedKmh: number;
  xM: number;
  offsetMHz: number;
  seed: number;
  thresholdDb: number;
  bandwidthMHz: number;
  distanceM: number;
  shadowDb: number;
  edgeCoveragePct?: number;
};

export function scatterRays(count: number, seed: number): Ray[] {
  const rng = createRng(seed);
  const n = Math.max(1, Math.round(count));
  // Scatterers have independent random phases. Angles are stratified over the whole azimuth.
  return Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    amp: 1 / Math.sqrt(n),
    phaseDeg: 360 * rng.next(),
    angleDeg: (360 * (i + rng.next())) / n,
    delayNs: i === 0 ? 0 : Math.round(20 + 980 * rng.next()),
  }));
}

export function streetPreset(mode: 'one' | 'two' | 'three' | 'scatter' | 'echo' | 'los', seed = 12): Street {
  const direct: Ray = { id: 1, amp: 1, phaseDeg: 0, angleDeg: 0, delayNs: 0 };
  const rays = mode === 'scatter' || mode === 'los' ? scatterRays(16, seed) : [direct];
  if (mode === 'two' || mode === 'three' || mode === 'echo') {
    rays.push({ id: 2, amp: 1, phaseDeg: 0, angleDeg: 180, delayNs: mode === 'echo' ? 1000 : 0 });
  }
  if (mode === 'three') rays.push({ id: 3, amp: 1, phaseDeg: 0, angleDeg: 90, delayNs: 0 });
  if (mode === 'los') rays.unshift({ ...direct, id: 0, direct: true, amp: 10 ** (6 / 20) });
  return {
    rays,
    freqGhz: 3.5,
    speedKmh: 30,
    xM: 0,
    offsetMHz: 0,
    seed,
    thresholdDb: -10,
    bandwidthMHz: 20,
    distanceM: 200,
    shadowDb: 10.25,
  };
}

export function wavelengthM(s: Street): number {
  return C0 / (s.freqGhz * 1e9);
}

/** Arrival angles point toward the source, measured from the direction of travel.
 * Positive motion toward the source advances phase. Delays are constant over the
 * local route (narrow fractional bandwidth, no time scaling of the envelope). */
export function rayPhaseDeg(s: Street, ray: Ray, xM = s.xM, offsetMHz = s.offsetMHz): number {
  return (
    ray.phaseDeg +
    360 * (xM / wavelengthM(s)) * Math.cos((ray.angleDeg * Math.PI) / 180) -
    0.36 * offsetMHz * ray.delayNs
  );
}

export function fieldAt(s: Street, xM = s.xM, offsetMHz = s.offsetMHz) {
  let re = 0;
  let im = 0;
  let total = 0;
  for (const ray of s.rays) {
    const angle = (rayPhaseDeg(s, ray, xM, offsetMHz) * Math.PI) / 180;
    re += ray.amp * Math.cos(angle);
    im += ray.amp * Math.sin(angle);
    total += ray.amp * ray.amp;
  }
  const norm = Math.sqrt(total) || 1;
  re /= norm;
  im /= norm;
  const power = re * re + im * im;
  return power < 1e-24 ? { re: 0, im: 0, power: 0 } : { re, im, power };
}

// At a given receiver position delay is kept separate from the carrier phase.
// computeFreqResponse applies the -2π Δf τ term and normalizes the tap powers.
export function streetTaps(s: Street, xM = s.xM): DelayTap[] {
  const peak = Math.max(...s.rays.map((r) => Math.abs(r.amp))) || 1;
  return s.rays.map((ray) => ({
    tauNs: ray.delayNs,
    pDb: 20 * Math.log10(Math.abs(ray.amp) / peak),
    phaseRad: (rayPhaseDeg(s, ray, xM, 0) * Math.PI) / 180 + (ray.amp < 0 ? Math.PI : 0),
  }));
}

// Window axes use physical distance rather than elapsed time. Replaying the very
// same path at twice the velocity changes the tags on the clock, not the samples.
export function streetSeries(s: Street, startM: number, nSamples: number, lengthLambda: number) {
  const v = s.speedKmh / 3.6;
  const spanM = lengthLambda * wavelengthM(s);
  const durationS = v > 0 ? spanM / v : 0.08;
  const dtS = durationS / nSamples;
  const hRe = new Float64Array(nSamples);
  const hIm = new Float64Array(nSamples);
  const env = new Float64Array(nSamples);
  const powerDb = new Float64Array(nSamples);
  for (let i = 0; i < nSamples; i++) {
    const h = fieldAt(s, v === 0 ? s.xM : startM + (i * spanM) / nSamples);
    hRe[i] = h.re;
    hIm[i] = h.im;
    env[i] = Math.sqrt(h.power);
    powerDb[i] = 10 * Math.log10(h.power);
  }
  // Same 0 dB reference as S2 and S3: sum of individual path powers.
  return { hRe, hIm, env, powerDb, dtS, fsHz: 1 / dtS, rmsEnv: 1 };
}

// Separable sum H(x, Δf). The inner loop uses precomputed frequency rotations
// so moving a cursor or editing a large set of scatterers stays responsive.
export function streetGrid(
  s: Street,
  startM: number,
  spanM: number,
  centerMHz: number,
  spanMHz: number,
  nT = 193,
  nF = 193,
) {
  const x = Float64Array.from({ length: nT }, (_, i) => startM + (spanM * i) / (nT - 1));
  const f = Float64Array.from({ length: nF }, (_, i) => centerMHz + spanMHz * (i / (nF - 1) - 0.5));
  const re = new Float64Array(nT * nF);
  const im = new Float64Array(nT * nF);
  const power = new Float64Array(nT * nF);
  const norm = Math.sqrt(s.rays.reduce((v, r) => v + r.amp ** 2, 0)) || 1;
  for (const ray of s.rays) {
    const fr = f.map((mhz) => Math.cos(-2 * Math.PI * 0.001 * mhz * ray.delayNs));
    const fi = f.map((mhz) => Math.sin(-2 * Math.PI * 0.001 * mhz * ray.delayNs));
    for (let i = 0; i < nT; i++) {
      const phi = (rayPhaseDeg(s, ray, x[i], 0) * Math.PI) / 180;
      const a = (ray.amp * Math.cos(phi)) / norm;
      const b = (ray.amp * Math.sin(phi)) / norm;
      for (let j = 0; j < nF; j++) {
        const k = i * nF + j;
        re[k] += a * fr[j] - b * fi[j];
        im[k] += b * fr[j] + a * fi[j];
      }
    }
  }
  for (let i = 0; i < power.length; i++) {
    const p = re[i] * re[i] + im[i] * im[i];
    power[i] = p < 1e-24 ? 0 : p;
  }
  return { x, f, power, nT, nF };
}

export function lowestStreetSample(grid: ReturnType<typeof streetGrid>) {
  const { x, f, nF, power } = grid;
  let lowest = 0;
  for (let i = 1; i < power.length; i++) {
    if (power[i] < power[lowest]) lowest = i;
  }
  return { xM: x[Math.floor(lowest / nF)], offsetMHz: f[lowest % nF] };
}

export type Combiner = 'SC' | 'EGC' | 'MRC';

// Equal receiver noises, independent between branches. Perfect phase alignment.
// Returns instantaneous output SNR divided by mean SNR of one branch.
export function combineBranches(a: number, b: number, method: Combiner): number {
  if (method === 'SC') return Math.max(a, b);
  if (method === 'EGC') return (Math.sqrt(a) + Math.sqrt(b)) ** 2 / 2;
  return a + b;
}

// The eight displayed BPSK symbols belong to an ongoing transmission. The
// kernel's isolated burst has silence before t=0. Add delayed previous symbols
// in just that part, so delays longer than the whole viewport remain visible.
export function ongoingIsi(taps: DelayTap[], symbolRateHz: number, boostDb: number) {
  const active = taps.filter((t) => Number.isFinite(t.pDb));
  const burst = simulateIsiWaveform(active, symbolRateHz, boostDb, 8);
  const first = Math.min(...active.map((t) => t.tauNs));
  const norm = Math.sqrt(active.reduce((p, t) => p + 10 ** (t.pDb / 10), 0));
  const { tUs, symbolUs, rxWave, txWave } = burst;
  const scale = 10 ** (boostDb / 20);
  for (const t of active) {
    const a = (scale * 10 ** (t.pDb / 20) * Math.cos(t.phaseRad ?? 0)) / norm;
    const lag = (t.tauNs - first) / 1000;
    for (let i = 0; i < tUs.length && tUs[i] < lag; i++) {
      const u = (tUs[i] - lag) / symbolUs;
      const k = Math.floor(u);
      const frac = u - k;
      const sign = Math.imul(k, 0x9e3779b9) < 0 ? -1 : 1;
      rxWave[i] += sign * a * Math.min(1, frac / 0.12, (1 - frac) / 0.12);
    }
  }
  const peak = Math.max(...txWave.map(Math.abs), ...rxWave.map(Math.abs));
  return { ...burst, peak };
}
