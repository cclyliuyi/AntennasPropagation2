import { C0 } from '../constants.ts';
import { integrateGL } from '../core/special.ts';
import { hankelPattern } from './circular.ts';
import { extractCutMetrics } from './line.ts';

/**
 * Rim half-subtended angle theta0 (radians) for a prime-focus paraboloid with given F/Da.
 * tan(theta0 / 2) = Da / (4 F) = 1 / (4 * fOverD).
 */
export function theta0Rad(fOverD: number): number {
  return 2 * Math.atan(1 / (4 * fOverD));
}

export function theta0Deg(fOverD: number): number {
  return (theta0Rad(fOverD) * 180) / Math.PI;
}

/**
 * Edge space attenuation (path taper) in dB: 40 * log10(cos(theta0 / 2)).
 * Matches Golden Value G-07.
 */
export function edgeSpaceAttenDb(fOverD: number): number {
  const th0 = theta0Rad(fOverD);
  return 40 * Math.log10(Math.cos(0.5 * th0));
}

/**
 * Spillover efficiency for cos^n(theta') feed pattern (G_f = 2(n+1) cos^n(theta') for theta' <= pi/2).
 */
export function spillEfficiency(n: number, fOverD: number): number {
  const th0 = theta0Rad(fOverD);
  if (th0 >= Math.PI / 2) return 1.0;
  return 1 - Math.pow(Math.cos(th0), n + 1);
}

/**
 * Product eta_s * eta_t directly from Balanis Eq. (15-53) / Ch06 D7-s4 using 64-pt Gauss-Legendre.
 * G_f(theta') = 2(n+1) cos^n(theta') for theta' <= pi/2, 0 otherwise.
 * eta_s * eta_t = cot^2(theta0/2) * | int_0^{min(theta0, pi/2)} sqrt(G_f(theta')) * tan(theta'/2) dtheta' |^2.
 */
export function reflectorApertureProduct(n: number, fOverD: number): number {
  const th0 = theta0Rad(fOverD);
  const upper = Math.min(th0, Math.PI / 2);
  const coeff = Math.sqrt(2 * (n + 1));
  const integral = integrateGL(
    (th) => coeff * Math.pow(Math.max(0, Math.cos(th)), 0.5 * n) * Math.tan(0.5 * th),
    0,
    upper,
    4,
  );
  const cotHalf = 1 / Math.tan(0.5 * th0);
  return cotHalf * cotHalf * integral * integral;
}

/**
 * Illumination (taper) efficiency eta_t = (eta_s * eta_t) / eta_s.
 */
export function illumEfficiency(n: number, fOverD: number): number {
  const es = spillEfficiency(n, fOverD);
  if (es < 1e-12) return 0;
  return reflectorApertureProduct(n, fOverD) / es;
}

/**
 * Total edge taper (dB) = feed pattern edge taper + space attenuation.
 * Feed power taper = 10 * log10(cos^n(theta0)) (for theta0 < 90 deg).
 */
export function edgeTaperBreakdown(n: number, fOverD: number): {
  feedTaperDb: number;
  spaceAttenDb: number;
  totalEdgeTaperDb: number;
} {
  const th0 = theta0Rad(fOverD);
  const spaceAttenDb = 40 * Math.log10(Math.cos(0.5 * th0));
  const cosTh0 = Math.cos(th0);
  const feedTaperDb = cosTh0 <= 1e-9 ? -99 : 10 * n * Math.log10(cosTh0);
  return {
    feedTaperDb,
    spaceAttenDb,
    totalEdgeTaperDb: feedTaperDb + spaceAttenDb,
  };
}

/**
 * Closed-form aperture field amplitude E_a(rho) normalized to E_a(0) = 1.
 * rho = r' / (Da/2) in [0, 1].
 * Since r' = 2 F tan(theta'/2) and Da/2 = 2 F tan(theta0/2),
 * tan(theta'/2) = rho * tan(theta0/2).
 */
export function reflectorApertureField(rho: number, n: number, fOverD: number): number {
  const tanHalf0 = 1 / (4 * fOverD);
  const tanHalf = rho * tanHalf0;
  const th = 2 * Math.atan(tanHalf);
  if (th >= Math.PI / 2) return 0;
  const cosHalf = Math.cos(0.5 * th);
  return Math.pow(Math.max(0, Math.cos(th)), 0.5 * n) * cosHalf * cosHalf;
}

export interface ReflectorMetrics {
  fOverD: number;
  n: number;
  theta0Deg: number;
  etaS: number;
  etaT: number;
  etaProduct: number;
  feedTaperDb: number;
  spaceAttenDb: number;
  edgeTaperDb: number;
  diameterM: number;
  freqGhz: number;
  lambdaM: number;
  gainIdealDbi: number; // eta_s * eta_t * (pi Da / lambda)^2
  areaLimitDbi: number; // (pi Da / lambda)^2
  hpbwDeg: number;
  sllDb: number;
  patternAnglesDeg: number[];
  patternDb: number[];
}

export function analyzeReflector(
  fOverD: number,
  n: number,
  diameterM = 1.0,
  freqGhz = 12.0,
  computePattern = true,
): ReflectorMetrics {
  const lambdaM = C0 / (freqGhz * 1e9);
  const daLambda = diameterM / lambdaM;
  const th0Deg = theta0Deg(fOverD);
  const etaS = spillEfficiency(n, fOverD);
  const etaProduct = reflectorApertureProduct(n, fOverD);
  const etaT = etaS > 1e-12 ? etaProduct / etaS : 0;
  const { feedTaperDb, spaceAttenDb, totalEdgeTaperDb } = edgeTaperBreakdown(n, fOverD);

  const areaLimitLin = Math.pow((Math.PI * diameterM) / lambdaM, 2);
  const areaLimitDbi = 10 * Math.log10(areaLimitLin);
  const gainIdealDbi = 10 * Math.log10(Math.max(1e-9, etaProduct * areaLimitLin));

  let hpbwDeg = (70 * lambdaM) / diameterM;
  let sllDb = -22.6;
  let patternAnglesDeg: number[] = [];
  let patternDb: number[] = [];

  if (computePattern) {
    // Evaluate Hankel transform over +/- 6 * (lambda/Da) radians (clamped to +/- 1 in u)
    const uMax = Math.min(1, 6 / Math.max(1, daLambda));
    const nPts = 241;
    const uGrid: number[] = [];
    for (let i = 0; i < nPts; i++) {
      const u = -uMax + (2 * uMax * i) / (nPts - 1);
      uGrid.push(u);
      patternAnglesDeg.push((Math.asin(u) * 180) / Math.PI);
    }
    const hk = hankelPattern((rho) => reflectorApertureField(rho, n, fOverD), daLambda, uGrid, 4);
    patternDb = hk.db;
    const m = extractCutMetrics(uGrid, hk.mag);
    hpbwDeg = m.hpbwDeg;
    sllDb = m.maxSllDb;
  }

  return {
    fOverD,
    n,
    theta0Deg: th0Deg,
    etaS,
    etaT,
    etaProduct,
    feedTaperDb,
    spaceAttenDb,
    edgeTaperDb: totalEdgeTaperDb,
    diameterM,
    freqGhz,
    lambdaM,
    gainIdealDbi,
    areaLimitDbi,
    hpbwDeg,
    sllDb,
    patternAnglesDeg,
    patternDb,
  };
}

/**
 * Finds the optimum F/Da maximizing eta_s * eta_t for a given feed exponent n.
 * Matches Golden Value G-08 (n=2/4/6/8 -> F/D = 0.385/0.498/0.590/0.669).
 */
export function optimumFOverD(n: number): {
  fOverD: number;
  theta0Deg: number;
  etaProduct: number;
  etaS: number;
  etaT: number;
  edgeTaperDb: number;
} {
  let a = 0.25;
  let b = 1.5;
  const gr = (Math.sqrt(5) - 1) / 2;
  for (let iter = 0; iter < 65; iter++) {
    const c = b - gr * (b - a);
    const d = a + gr * (b - a);
    if (reflectorApertureProduct(n, c) > reflectorApertureProduct(n, d)) b = d;
    else a = c;
  }
  const fd = 0.5 * (a + b);
  const etaS = spillEfficiency(n, fd);
  const etaProduct = reflectorApertureProduct(n, fd);
  const etaT = etaProduct / etaS;
  const { totalEdgeTaperDb } = edgeTaperBreakdown(n, fd);
  return { fOverD: fd, theta0Deg: theta0Deg(fd), etaProduct, etaS, etaT, edgeTaperDb: totalEdgeTaperDb };
}

/**
 * Finds the optimum feed exponent n maximizing eta_s * eta_t for a given F/Da.
 */
export function optimumNForFD(fOverD: number): {
  n: number;
  etaProduct: number;
  etaS: number;
  etaT: number;
  edgeTaperDb: number;
} {
  let a = 0.2;
  let b = 25.0;
  const gr = (Math.sqrt(5) - 1) / 2;
  for (let iter = 0; iter < 65; iter++) {
    const c = b - gr * (b - a);
    const d = a + gr * (b - a);
    if (reflectorApertureProduct(c, fOverD) > reflectorApertureProduct(d, fOverD)) b = d;
    else a = c;
  }
  const nOpt = 0.5 * (a + b);
  const etaS = spillEfficiency(nOpt, fOverD);
  const etaProduct = reflectorApertureProduct(nOpt, fOverD);
  const etaT = etaProduct / etaS;
  const { totalEdgeTaperDb } = edgeTaperBreakdown(nOpt, fOverD);
  return { n: nOpt, etaProduct, etaS, etaT, edgeTaperDb: totalEdgeTaperDb };
}

export interface ParabolaRay {
  angleDeg: number; // angle from -z axis (pointing to vertex), signed (- = lower half, + = upper half)
  captured: boolean;
  feedPt: [number, number]; // [z, x] with vertex at (0, 0), focus at (F, 0)
  hitPt: [number, number]; // reflection point on parabola (or spillover end)
  aperturePt?: [number, number]; // point on focal plane z = F (or aperture reference plane z = zRef)
  outDir?: [number, number]; // [dz, dx] unit vector computed from exact reflection law
  outAngleRad?: number; // deviation from +z axis (should be < 1e-12 rad)
  pathLength?: number; // |FP| + |PA| to plane z = F (should equal 2*F to < 1e-12*F)
  pathError?: number; // |pathLength - 2*F| / F
}

/**
 * Exact geometric-optics ray tracing for a prime-focus paraboloid z = x^2 / (4F).
 * Vertex at (z=0, x=0), focus at (z=F, x=0), aperture diameter Da = 1 (normalized) -> F = fOverD.
 * Computes exact intersection and reflection via surface normal, verifying equal path length = 2F
 * and outgoing parallelism (< 1e-12 rad). Satisfies Iron Rule #4 & Property Test P6.
 */
export function traceParabolaRays(
  fOverD: number,
  rayCount = 15,
  da = 1.0,
): {
  F: number;
  Da: number;
  zRim: number;
  rays: ParabolaRay[];
  maxPathError: number;
  maxAngleErrorRad: number;
} {
  const F = fOverD * da;
  const halfD = 0.5 * da;
  const zRim = (halfD * halfD) / (4 * F);
  const th0 = theta0Rad(fOverD);
  // Span feed rays from -maxAngle to +maxAngle so spillover rays are also visibly traced
  const maxAngle = Math.min(Math.PI * 0.48, Math.max(th0 * 1.28, (35 * Math.PI) / 180));
  const rays: ParabolaRay[] = [];
  let maxPathError = 0;
  let maxAngleErrorRad = 0;

  for (let i = 0; i < rayCount; i++) {
    const frac = rayCount === 1 ? 0 : -1 + (2 * i) / (rayCount - 1);
    const alpha = frac * maxAngle; // signed angle from -z axis
    const absAlpha = Math.abs(alpha);
    const captured = absAlpha <= th0 + 1e-9;

    // Unit incident ray vector from focus (F, 0): d = (-cos(alpha), sin(alpha)) in (z, x)
    const dzIn = -Math.cos(alpha);
    const dxIn = Math.sin(alpha);

    if (captured) {
      // Exact polar intersection with z = x^2/(4F): rho = 2F / (1 + cos(alpha))
      const rho = (2 * F) / (1 + Math.cos(alpha));
      const pz = F + rho * dzIn;
      const px = rho * dxIn;

      // Exact inward normal of parabola g(z, x) = x^2/(4F) - z = 0 -> grad = (-1, x/(2F))
      // Inward (toward +z focus side) normal is n_raw = (1, -px/(2F))
      const nzRaw = 1;
      const nxRaw = -px / (2 * F);
      const nLen = Math.hypot(nzRaw, nxRaw);
      const nz = nzRaw / nLen;
      const nx = nxRaw / nLen;

      // Law of reflection: d_out = d_in - 2*(d_in . n)*n
      const dot = dzIn * nz + dxIn * nx;
      const dzOut = dzIn - 2 * dot * nz;
      const dxOut = dxIn - 2 * dot * nx;
      const outAngleRad = Math.atan2(Math.abs(dxOut), dzOut);

      // Intersect reflected ray with reference aperture plane z = zPlane (use zPlane = F for 2F check!)
      // Wait: if F < zRim (deep dish F/D < 0.25), focal plane is inside dish, still algebraically FP + (F - pz)/dzOut = 2F,
      // and for drawing we can extend to zDraw = max(F, zRim) + 0.25*da.
      const tToFocalPlane = (F - pz) / dzOut;
      const az = F;
      const ax = px + tToFocalPlane * dxOut;

      const fp = Math.hypot(pz - F, px);
      const pa = tToFocalPlane; // signed distance along +z ray to plane z = F
      const pathLength = fp + pa;
      const pathError = Math.abs(pathLength - 2 * F) / F;

      if (pathError > maxPathError) maxPathError = pathError;
      if (outAngleRad > maxAngleErrorRad) maxAngleErrorRad = outAngleRad;

      rays.push({
        angleDeg: (alpha * 180) / Math.PI,
        captured: true,
        feedPt: [F, 0],
        hitPt: [pz, px],
        aperturePt: [az, ax],
        outDir: [dzOut, dxOut],
        outAngleRad,
        pathLength,
        pathError,
      });
    } else {
      // Spillover ray: misses dish rim, extends past dish plane
      const spillLen = Math.hypot(F - zRim, halfD) * 1.18;
      rays.push({
        angleDeg: (alpha * 180) / Math.PI,
        captured: false,
        feedPt: [F, 0],
        hitPt: [F + spillLen * dzIn, spillLen * dxIn],
      });
    }
  }

  return { F, Da: da, zRim, rays, maxPathError, maxAngleErrorRad };
}

/**
 * Quick dish gain calculator G = eta_ap * (pi * Da / lambda)^2.
 * Matches Golden Value G-12 and G-13.
 */
export function dishGainSummary(diameterM: number, freqGhz: number, etaAp: number): {
  lambdaM: number;
  daLambda: number;
  areaLimitDbi: number;
  gainDbi: number;
  hpbwEstDeg: number;
  farFieldM: number;
} {
  const lambdaM = C0 / (freqGhz * 1e9);
  const daLambda = diameterM / lambdaM;
  const areaLimitLin = Math.pow(Math.PI * daLambda, 2);
  const areaLimitDbi = 10 * Math.log10(areaLimitLin);
  const gainDbi = 10 * Math.log10(Math.max(1e-9, etaAp * areaLimitLin));
  const hpbwEstDeg = 70 / daLambda;
  const farFieldM = (2 * diameterM * diameterM) / lambdaM;
  return { lambdaM, daLambda, areaLimitDbi, gainDbi, hpbwEstDeg, farFieldM };
}
