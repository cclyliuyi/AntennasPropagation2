import { buildScatterAmps, ksStat, ricianCdf, type AmpDistMode } from '../../kernel/channel/fading.ts';
import { createRng } from '../../kernel/core/prng.ts';
import { fieldAt, rayPhaseDeg, wavelengthM, type Ray, type Street } from '../../chapters/ch12/channel.ts';

export const rad = Math.PI / 180;
export const toDb = (p: number) => (p > 0 ? 10 * Math.log10(p) : -Infinity);
export const dbLabel = (db: number) => (Number.isFinite(db) ? db.toFixed(2) + ' dB' : '−∞ dB');
export const magnitude2 = (rays: Ray[]) => rays.reduce((p, r) => p + r.amp ** 2, 0);

export function parts(rays: Ray[]) {
  const scatter = rays.filter((r) => !r.direct);
  const direct = rays.find((r) => r.direct);
  const kDb = direct ? toDb(direct.amp ** 2 / magnitude2(scatter)) : -Infinity;
  return { scatter, direct, kDb };
}

export function withK(rays: Ray[], kDb: number, previous?: Ray) {
  const { scatter, direct } = parts(rays);
  if (!Number.isFinite(kDb) || kDb <= -20) return scatter;
  const los = direct ?? previous ?? { id: 0, direct: true, angleDeg: 0, phaseDeg: 0, delayNs: 0 };
  return [{ ...los, amp: Math.sqrt(magnitude2(scatter)) * 10 ** (kDb / 20) }, ...scatter];
}

export function distribute(rays: Ray[], mode: AmpDistMode, seed: number) {
  const { scatter } = parts(rays);
  const scale = Math.sqrt(magnitude2(scatter));
  const amps = buildScatterAmps(scatter.length, mode, seed);
  let i = 0;
  return rays.map((r) => (r.direct ? r : { ...r, amp: scale * amps[i++] }));
}

export function compareKey(s: Street) {
  const { scatter } = parts(s.rays);
  return JSON.stringify([s.seed, scatter]);
}

// Teaching guard for the budget transfer, not a distribution fit test.
export function scatterBudgetWarning(rays: Ray[]) {
  const scatter = parts(rays).scatter.filter(r => r.amp > 0);
  if (scatter.length < 8) return '散射径不足 8 路。保留理论值作对照，请先换用多路散射再写入预算。';
  const power = magnitude2(scatter);
  if (scatter.some(r => r.amp ** 2 >= power / 2)) return '有一路占了至少一半的散射功率。请先比较等幅散射，暂不把理论值写入预算。';
  return '';
}

export function readyToWrite(s: Street, baseline: string) {
  const { kDb } = parts(s.rays);
  return !scatterBudgetWarning(s.rays) && kDb >= 6 - 1e-9 && baseline === compareKey(s);
}

export type Segment = { x0: number; y0: number; x: number; y: number; ray: Ray };
function chain(rays: Ray[], phase: (r: Ray, i: number) => number) {
  let x = 0,
    y = 0;
  const scale = Math.sqrt(magnitude2(rays)) || 1;
  return rays.map((ray, i): Segment => {
    const x0 = x,
      y0 = y,
      th = phase(ray, i);
    x += (ray.amp * Math.cos(th)) / scale;
    y += (ray.amp * Math.sin(th)) / scale;
    return { x0, y0, x, y, ray };
  });
}

export function streetChain(s: Street) {
  const { scatter, direct } = parts(s.rays);
  return chain(direct ? [...scatter, direct] : scatter, (r) => rayPhaseDeg(s, r) * rad);
}

// Keep both endpoints and an integer number of samples per wavelength.
// A true zero is preserved as −∞. Only the plot applies a display floor.
export function scanStreet(s: Street, length = 16, perLambda = 48) {
  const lambda = wavelengthM(s);
  const last = Math.round(length * perLambda);
  const dots = Array.from({ length: last + 1 }, (_, i) => {
    const u = i / perLambda;
    return { u, db: toDb(fieldAt(s, u * lambda).power) };
  });
  const dips = dots.filter(
    ({ db }, i) => i > 0 && i < last && db < -10 && db <= dots[i - 1].db && db < dots[i + 1].db,
  );
  const spacing = dips.length < 2 ? null : (dips[dips.length - 1].u - dips[0].u) / (dips.length - 1);
  return { dots, dips, spacing };
}

// The same seeded draws as runShuffleFading, extended to hand-edited amplitudes.
// Store the phases so a paused frame can show the actual last chain. The fixed
// direct path defines the real axis. This experiment redraws phases, not angles.
export function drawBatch(rays: Ray[], seed: number, count: number) {
  const { scatter, direct, kDb } = parts(rays);
  const ordered = direct ? [...scatter, direct] : scatter;
  const rng = createRng(seed);
  const norm = Math.sqrt(magnitude2(rays)) || 1;
  const phases = new Float64Array(scatter.length * count);
  const cloud = Array.from({ length: count }, (_, i) => {
    let x = direct ? direct.amp / norm : 0,
      y = 0;
    for (let j = 0; j < scatter.length; j++) {
      const th = rng.next() * 2 * Math.PI;
      phases[i * scatter.length + j] = th;
      const amp = scatter[j].amp / norm;
      x += amp * Math.cos(th);
      y += amp * Math.sin(th);
    }
    const p = x * x + y * y;
    const power = Math.abs(p - 1) < 1e-14 ? 1 : p;
    return { x, y, env: Math.sqrt(power), db: toDb(power) };
  });
  const at = (i: number) =>
    chain(ordered, (r, j) => (r.direct ? 0 : phases[i * scatter.length + j]));
  return { cloud, at, kDb };
}

// Same draws with LOS removed. Uniform re-scaling keeps E[|h|²] = 1 on both sides.
export function withoutDirect(pt: { x: number; y: number }, kDb: number) {
  const k = Number.isFinite(kDb) ? 10 ** (kDb / 10) : 0;
  const x = pt.x * Math.sqrt(1 + k) - Math.sqrt(k);
  const y = pt.y * Math.sqrt(1 + k);
  return { x, y, db: toDb(x * x + y * y) };
}

export function batchStats(batch: ReturnType<typeof drawBatch>, n: number) {
  const cloud = batch.cloud.slice(0, n);
  const powers = cloud.map((p) => p.db).sort((a, b) => a - b);
  const envelopes = cloud.map((p) => p.env);
  const ks = ksStat(envelopes, (r) => ricianCdf(r, batch.kDb));
  const mean = envelopes.reduce((acc, r) => acc + r, 0) / n;
  const rms = Math.sqrt(envelopes.reduce((acc, r) => acc + r * r, 0) / n);
  const median = powers[Math.floor(n / 2)];
  const cdf = (db: number) => {
    let a = 0,
      b = n;
    while (a < b) {
      const i = (a + b) >> 1;
      if (powers[i] < db) a = i + 1;
      else b = i;
    }
    return a / n;
  };
  return { cloud, ks, median, cdf, meanRms: rms > 0 ? mean / rms : 0 };
}
