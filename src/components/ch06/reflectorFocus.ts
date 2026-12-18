import { C0 } from '../../kernel/constants.ts';
import { extractCutMetrics } from '../../kernel/aperture/line.ts';
import { reflectorApertureField, traceParabolaRays, type ParabolaRay } from '../../kernel/aperture/reflector.ts';

export interface FocusSettings {
  fOverD: number;
  n: number;
  diameterM: number;
  freqGhz: number;
  axialLambda?: number;
  lateralLambda?: number;
}

const tau = 2 * Math.PI;
const degrees = 360 / tau;
export function focusGeometry(s: FocusSettings) {
  const lambdaM = C0 / (s.freqGhz * 1e9);
  const electricalD = s.diameterM / lambdaM;
  // Keep the phase centre well inside the ray-tracing model even at the shortest D/λ.
  const limit = Math.floor(100 * Math.min(1, electricalD / 10)) / 100;
  const clamp = (x = 0) => Math.max(-limit, Math.min(limit, x));
  const ax = clamp(s.axialLambda), lat = clamp(s.lateralLambda);
  const f = s.fOverD, dz = ax / electricalD, dx = lat / electricalD;
  const feedZ = f + dz;
  const ref = Math.hypot(feedZ, dx);
  const centered = ax === 0 && lat === 0;

  // A point (x,y,z) on the mirror projects to (x,y) on the aperture. All lengths
  // inside this geometry, including the feed coordinates, are in dish diameters.
  // Focus-to-mirror distance is f+z. Subtract the central path before applying k.
  const pathInWaves = (x: number, y: number) => {
    if (centered) return 0;
    const r2 = x * x + y * y;
    const z = r2 / (4 * f);
    return (Math.sqrt((feedZ - z) ** 2 + r2 - 2 * dx * x + dx * dx) - z - ref) * electricalD;
  };
  return { f, feedZ, dx, ax, lat, centered, lambdaM, electricalD, limit, pathInWaves };
}

// Collapse the disk into complex strips before taking a cut in the xz plane.
// x=a sin(t), y=a cos(t) sin(p), dS=a² cos²(t) cos(p) dt dp. Symmetric in y.
// When f/D < .25 the feed illuminates only the inner disk (θ' <= π/2).
function projectedStrips(s: FocusSettings) {
  const g = focusGeometry(s);
  const a = Math.min(.5, 2 * g.f);
  const strips: { x: number; re: number; im: number }[] = [];
  let total = 0;
  for (let i = 0; i < 72; i++) {
    const t = Math.PI * ((i + .5) / 72 - .5);
    const x = a * Math.sin(t), ct = Math.cos(t);
    let re = 0, im = 0;
    for (let j = 0; j < 32; j++) {
      const p = (j + .5) * Math.PI / 64;
      const y = a * ct * Math.sin(p);
      const weight = ct * ct * Math.cos(p) * reflectorApertureField(2 * Math.hypot(x, y), s.n, g.f);
      const phase = -tau * g.pathInWaves(x, y);
      total += weight;
      re += weight * Math.cos(phase);
      im += weight * Math.sin(phase);
    }
    strips.push({ x, re, im });
  }
  // The reference is the same feed at the focus, not the perturbed pattern maximum.
  const power = (u: number) => {
    let real = 0, imag = 0;
    const k = tau * g.electricalD * u;
    for (const p of strips) {
      const c = Math.cos(k * p.x), d = Math.sin(k * p.x);
      real += p.re * c - p.im * d;
      imag += p.re * d + p.im * c;
    }
    return Math.min(1, (real * real + imag * imag) / (total * total));
  };
  return { g, power };
}

/** Coherent power fraction in the fixed broadside direction, for the shared design. */
export function reflectorPhaseEfficiency(s: FocusSettings): number {
  if (!s.axialLambda && !s.lateralLambda) return 1;
  return projectedStrips(s).power(0);
}

export function reflectorFocusCut(s: FocusSettings) {
  const { g, power } = projectedStrips(s);
  const uMax = Math.min(1, 6 / g.electricalD);
  const n = 240;
  const uGrid = Array.from({ length: 2 * n + 1 }, (_, i) => (i - n) * uMax / n);
  const powers = uGrid.map(power);
  const metrics = extractCutMetrics(uGrid, powers.map(Math.sqrt));
  let peakU = metrics.peakU;
  if (g.centered || metrics.peakU === 0 && !g.lat) peakU = 0;
  else {
    // Refine the sampled local maximum for narrow beams before reading off gain.
    let lo = Math.max(-uMax, peakU - uMax / n), hi = Math.min(uMax, peakU + uMax / n);
    for (let i = 0; i < 26; i++) {
      const p = (2 * lo + hi) / 3, q = (lo + 2 * hi) / 3;
      if (power(p) < power(q)) lo = p;
      else hi = q;
    }
    peakU = (lo + hi) / 2;
  }
  const peakPower = g.centered ? 1 : power(peakU);
  const symmetricSplit = !g.lat && Math.abs(peakU) > 1e-6 && peakPower > powers[n] + 1e-7;
  // extractCutMetrics returns a span out to the plot boundary if a crossing
  // falls outside it. Don't present that span as a measured width.
  const peakIdx = n + Math.round(metrics.peakU / uMax * n);
  const crossedBothSides = powers.slice(0, peakIdx).some(p => p < peakPower / 2)
    && powers.slice(peakIdx + 1).some(p => p < peakPower / 2);
  return {
    axisPower: g.centered ? 1 : powers[n],
    peakPower, peakAngleDeg: degrees * Math.asin(peakU), symmetricSplit,
    maxAngleDeg: degrees * Math.asin(uMax),
    points: powers.map((p, i) => ({ angle: degrees * Math.asin(uGrid[i]), db: 10 * Math.log10(Math.max(1e-12, p)) })),
    hpbwDeg: crossedBothSides ? metrics.hpbwDeg : null, sllDb: metrics.maxSllDb,
  };
}

/** Keep the original focused trace. Away from focus solve |x|≤D/2 and z=x²/(4f)
 * for each incident ray, then reflect around the local normal at its actual hit point.
 */
export function traceMovingFeed(s: FocusSettings, count: number) {
  const baseline = traceParabolaRays(s.fOverD, count);
  const g = focusGeometry(s);
  if (g.centered) return baseline;
  const feedPt: [number, number] = [g.feedZ, g.dx];
  const rays = baseline.rays.map(({ angleDeg }): ParabolaRay => {
    const alpha = angleDeg / degrees, z = -Math.cos(alpha), x = Math.sin(alpha);
    const b = 2 * g.dx * x - 4 * g.f * z, c = g.dx ** 2 - 4 * g.f * g.feedZ;
    const t = -2 * c / (b + Math.sqrt(b * b - 4 * x * x * c));
    const px = g.dx + x * t, pz = g.feedZ + z * t;
    if (Math.abs(px) > .5 + 1e-10) {
      const h = Math.hypot(g.feedZ - baseline.zRim, .5) * 1.18;
      return { angleDeg, captured: false, feedPt, hitPt: [g.feedZ + h * z, g.dx + h * x] };
    }
    const normalX = -px / (2 * g.f);
    const scale = 2 * (z + normalX * x) / (1 + normalX ** 2);
    const outDir: [number, number] = [z - scale, x - scale * normalX];
    return { angleDeg, captured: true, feedPt, hitPt: [pz, px], outDir,
      outAngleRad: Math.atan2(Math.abs(outDir[1]), outDir[0]) };
  });
  return { ...baseline, rays, maxAngleErrorRad: Math.max(...rays.map(r => r.outAngleRad ?? 0)) };
}
