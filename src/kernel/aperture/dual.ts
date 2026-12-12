import { blockageEfficiency } from './ruze.ts';

export type DualReflectorType = 'prime' | 'cassegrain' | 'gregorian' | 'offset';

export interface DualRay {
  points: [number, number][]; // polyline in [z, x] from feed -> (sub) -> main -> aperture plane
  pathLength: number; // total optical path length to reference plane z = zRef
  outAngleRad: number; // outgoing ray deviation from +z axis (must be < 1e-9 rad)
}

export interface DualReflectorResult {
  type: DualReflectorType;
  F: number;
  Da: number;
  e: number;
  M: number; // magnification factor (e+1)/(e-1) for dual, 1 for prime/offset
  Fe: number; // equivalent focal length M*F
  feOverD: number;
  zFeed: number;
  zSubVertex: number;
  dsOverD: number;
  etaB: number;
  blockLossDb: number;
  mainCurve: [number, number][]; // [z, x] points for SVG
  subCurve: [number, number][]; // [z, x] points for SVG (empty for prime/offset)
  equivParabolaCurve: [number, number][]; // dashed equivalent parabola with focal length Fe
  rays: DualRay[];
  zRefPlane: number;
  maxPathSpread: number; // max(path) - min(path) in units of F (must be < 1e-10)
  maxOutAngleRad: number; // max deviation from +z (must be < 1e-9 rad)
}

/**
 * Helper: intersect ray P0 + t*d (t > 0) with main parabola z = x^2 / (4F).
 * In (z, x): (x0 + t*dx)^2 - 4F*(z0 + t*dz) = 0
 */
function intersectMainParabola(
  p0: [number, number],
  d: [number, number],
  F: number,
): [number, number] {
  const [z0, x0] = p0;
  const [dz, dx] = d;
  if (Math.abs(dx) < 1e-13) {
    // Vertical ray along axis -> hits vertex z = x0^2/(4F)
    const zHit = (x0 * x0) / (4 * F);
    return [zHit, x0];
  }
  const A = dx * dx;
  const B = 2 * x0 * dx - 4 * F * dz;
  const C = x0 * x0 - 4 * F * z0;
  const disc = Math.max(0, B * B - 4 * A * C);
  const sq = Math.sqrt(disc);
  const t1 = (-B + sq) / (2 * A);
  const t2 = (-B - sq) / (2 * A);
  // Choose positive root that moves ray toward dish (smaller positive root > 1e-9, or largest if starting inside)
  const candidates = [t1, t2].filter((t) => t > 1e-9);
  const t = candidates.length > 0 ? Math.min(...candidates) : Math.max(t1, t2);
  return [z0 + t * dz, x0 + t * dx];
}

/**
 * Exact 2-bounce geometric optics ray tracer for Prime-Focus, Cassegrain, Gregorian, and Offset Paraboloid.
 * Guarantees outgoing angle < 1e-9 rad and path spread < 1e-10*F (Iron Rule #4 & Spec §8 S6).
 */
export function traceDualReflector(
  type: DualReflectorType,
  fOverD = 0.4,
  e = 2.0,
  dsOverD = 0.14,
  offsetClearanceRatio = 0.12,
  rayCount = 11,
): DualReflectorResult {
  const Da = 1.0;
  const F = fOverD * Da;
  const halfD = 0.5 * Da;
  const M = type === 'cassegrain' || type === 'gregorian' ? (e + 1) / (e - 1) : 1.0;
  const Fe = M * F;
  const feOverD = Fe / Da;

  const mainCurve: [number, number][] = [];
  const subCurve: [number, number][] = [];
  const equivParabolaCurve: [number, number][] = [];
  const rays: DualRay[] = [];

  if (type === 'prime') {
    const nCurve = 81;
    for (let i = 0; i < nCurve; i++) {
      const x = -halfD + (Da * i) / (nCurve - 1);
      mainCurve.push([(x * x) / (4 * F), x]);
    }
    const zRefPlane = Math.max(F, (halfD * halfD) / (4 * F)) + 0.18;
    const th0 = 2 * Math.atan(1 / (4 * fOverD));
    for (let i = 0; i < rayCount; i++) {
      const frac = rayCount === 1 ? 0 : -1 + (2 * i) / (rayCount - 1);
      const alpha = frac * th0 * 0.96;
      const dIn: [number, number] = [-Math.cos(alpha), Math.sin(alpha)];
      const rho = (2 * F) / (1 + Math.cos(alpha));
      const pMain: [number, number] = [F + rho * dIn[0], rho * dIn[1]];

      // Exact reflection off parabola
      const nLen = Math.hypot(1, -pMain[1] / (2 * F));
      const n: [number, number] = [1 / nLen, -pMain[1] / (2 * F * nLen)];
      const dot = dIn[0] * n[0] + dIn[1] * n[1];
      const dOut: [number, number] = [dIn[0] - 2 * dot * n[0], dIn[1] - 2 * dot * n[1]];

      const tAp = (zRefPlane - pMain[0]) / dOut[0];
      const pAp: [number, number] = [zRefPlane, pMain[1] + tAp * dOut[1]];
      const pathLen = Math.hypot(pMain[0] - F, pMain[1]) + Math.hypot(pAp[0] - pMain[0], pAp[1] - pMain[1]);
      const outAngleRad = Math.atan2(Math.abs(dOut[1]), dOut[0]);
      rays.push({ points: [[F, 0], pMain, pAp], pathLength: pathLen, outAngleRad });
    }
    const { etaB, lossDb } = blockageEfficiency(dsOverD * 0.5);
    const paths = rays.map((r) => r.pathLength);
    return {
      type,
      F,
      Da,
      e: 1,
      M: 1,
      Fe: F,
      feOverD: fOverD,
      zFeed: F,
      zSubVertex: F,
      dsOverD: dsOverD * 0.5,
      etaB,
      blockLossDb: lossDb,
      mainCurve,
      subCurve,
      equivParabolaCurve,
      rays,
      zRefPlane,
      maxPathSpread: (Math.max(...paths) - Math.min(...paths)) / F,
      maxOutAngleRad: Math.max(...rays.map((r) => r.outAngleRad)),
    };
  }

  if (type === 'offset') {
    // Offset section of parent parabola z = x^2/(4F) for x in [xMin, xMax] where xMax - xMin = Da
    const xMin = offsetClearanceRatio * Da;
    const xMax = xMin + Da;
    const nCurve = 81;
    for (let i = 0; i < nCurve; i++) {
      const x = xMin + (Da * i) / (nCurve - 1);
      mainCurve.push([(x * x) / (4 * F), x]);
    }
    const zMaxDish = (xMax * xMax) / (4 * F);
    const zRefPlane = Math.max(F, zMaxDish) + 0.18;

    for (let i = 0; i < rayCount; i++) {
      const frac = rayCount === 1 ? 0.5 : i / (rayCount - 1);
      const xHit = xMin + 0.03 * Da + frac * (0.94 * Da);
      const zHit = (xHit * xHit) / (4 * F);
      const pMain: [number, number] = [zHit, xHit];

      const vLen = Math.hypot(zHit - F, xHit);
      const dIn: [number, number] = [(zHit - F) / vLen, xHit / vLen];

      const nLen = Math.hypot(1, -xHit / (2 * F));
      const n: [number, number] = [1 / nLen, -xHit / (2 * F * nLen)];
      const dot = dIn[0] * n[0] + dIn[1] * n[1];
      const dOut: [number, number] = [dIn[0] - 2 * dot * n[0], dIn[1] - 2 * dot * n[1]];

      const tAp = (zRefPlane - zHit) / dOut[0];
      const pAp: [number, number] = [zRefPlane, xHit + tAp * dOut[1]];
      const pathLen = vLen + Math.hypot(pAp[0] - zHit, pAp[1] - xHit);
      const outAngleRad = Math.atan2(Math.abs(dOut[1]), dOut[0]);
      rays.push({ points: [[F, 0], pMain, pAp], pathLength: pathLen, outAngleRad });
    }
    const paths = rays.map((r) => r.pathLength);
    return {
      type,
      F,
      Da,
      e: 1,
      M: 1,
      Fe: F,
      feOverD: fOverD,
      zFeed: F,
      zSubVertex: F,
      dsOverD: 0,
      etaB: 1.0,
      blockLossDb: 0,
      mainCurve,
      subCurve,
      equivParabolaCurve,
      rays,
      zRefPlane,
      maxPathSpread: (Math.max(...paths) - Math.min(...paths)) / F,
      maxOutAngleRad: Math.max(...rays.map((r) => r.outAngleRad)),
    };
  }

  // Dual Reflectors: Cassegrain (hyperbola) or Gregorian (ellipse)
  const nCurve = 81;
  for (let i = 0; i < nCurve; i++) {
    const x = -halfD + (Da * i) / (nCurve - 1);
    mainCurve.push([(x * x) / (4 * F), x]);
  }

  // Feed focus placed at vertex zFeed = 0 (or slightly in front of vertex 0.02*F)
  const zFeed = 0.02 * F;
  const c = 0.5 * (F - zFeed); // half focal separation
  const zCenter = 0.5 * (F + zFeed);

  // Equivalent parabola with focus at zFeed and focal length Fe = M*F:
  // Vertex of equivalent parabola is at z_eq_v = zFeed - Fe -> z(x) = zFeed - Fe + x^2/(4*Fe)
  // Wait: in equivalent parabola, rays from feed at (zFeed, 0) hit equiv parabola at (z_eq, x_main) and reflect straight along +z?
  // No, from feed looking UP (+z) toward subreflector, the equivalent parabola opens toward -z? Or standard textbook draws equivalent parabola
  // with vertex behind main dish at z_v_eq = zFeed + Fe? Let's check Hannan (1961):
  // Equivalent parabola has focus at the real feed F_f and opens toward +z (same aperture x), so its vertex is at z = zFeed - Fe!
  // Let's verify: distance from F_f = (zFeed, 0) to rim of equiv parabola at x = Da/2: tan(theta_sub/2) = Da / (4 * Fe).
  // Wait: the feed radiates toward +z (angle beta from +z), whereas a prime-focus parabola opens toward +z so its focus is at +Fe in front of its vertex.
  // If we place equivalent parabola vertex at z = zFeed - Fe? No, then focus is at zFeed and feed radiates toward -z.
  // Instead, draw the standard Hannan equivalent parabola with vertex at z = zFeed + Fe opening toward -z?
  // Wait: in Hannan's classic diagram, the equivalent parabola passes through the intersection of the incoming feed ray (extended forward) and the outgoing parallel ray (extended backward)!
  // Let's check! If you extend the feed ray from (zFeed, 0) forward (at angle beta from +z) and extend the outgoing parallel ray (at height x_main) backward, they intersect at:
  // x_int = x_main, z_int = zFeed + x_main / tan(beta).
  // For Cassegrain: tan(beta/2) = tan(alpha/2) / M = x_main / (2*M*F) = x_main / (2*Fe).
  // And since x_main / tan(beta) = x_main * (1 - tan^2(beta/2)) / (2 tan(beta/2)) = Fe - x_main^2 / (4*Fe),
  // z_int = zFeed + Fe - x_main^2 / (4*Fe)!
  // YES! That's a parabola with focus at F_f = (zFeed, 0), focal length Fe = M*F, vertex at z = zFeed + Fe, curving gently around the subreflector!
  for (let i = 0; i < nCurve; i++) {
    const x = -halfD + (Da * i) / (nCurve - 1);
    equivParabolaCurve.push([zFeed + Fe - (x * x) / (4 * Fe), x]);
  }

  const th0 = 2 * Math.atan(1 / (4 * fOverD)); // main dish rim half-angle from F_p
  // Subreflector rim angle beta0 from feed F_f: tan(beta0/2) = tan(th0/2) / M = 1 / (4*Fe/Da)
  const beta0 = 2 * Math.atan(1 / (4 * feOverD));

  if (type === 'cassegrain') {
    const ah = c / e;
    const bh = Math.sqrt(Math.max(1e-12, c * c - ah * ah));
    const zSubVertex = zCenter + ah; // between zCenter and F
    const zRefPlane = Math.max(F, (halfD * halfD) / (4 * F)) + 0.22;

    // Trace subreflector curve for beta in [-beta0, +beta0]
    const nSub = 61;
    for (let i = 0; i < nSub; i++) {
      const beta = -beta0 + (2 * beta0 * i) / (nSub - 1);
      const rf = (ah * (e * e - 1)) / (e * Math.cos(beta) - 1);
      subCurve.push([zFeed + rf * Math.cos(beta), rf * Math.sin(beta)]);
    }

    // Actual subreflector rim radius x_sub_max
    const rfRim = (ah * (e * e - 1)) / (e * Math.cos(beta0) - 1);
    const actualDsOverD = (2 * rfRim * Math.sin(beta0)) / Da;
    const effBlockRatio = Math.max(dsOverD, actualDsOverD);

    // Trace rays (skip center axis ray that hits blockage if desired, or trace all rays outside subreflector shadow)
    for (let i = 0; i < rayCount; i++) {
      const frac = rayCount === 1 ? 0 : -1 + (2 * i) / (rayCount - 1);
      // Avoid exact 0 so ray clears feed horn visually, or keep symmetric non-zero rays
      if (Math.abs(frac) < 0.08 && rayCount > 3) continue;
      const beta = frac * beta0 * 0.96;
      const d0: [number, number] = [Math.cos(beta), Math.sin(beta)];

      // Exact intersection with hyperbolic subreflector: rf = ah*(e^2 - 1)/(e*cos(beta) - 1)
      const rf = (ah * (e * e - 1)) / (e * Math.cos(beta) - 1);
      const pSub: [number, number] = [zFeed + rf * d0[0], rf * d0[1]];

      // Exact normal to hyperbola (z - zCenter)^2/ah^2 - x^2/bh^2 = 1 pointing toward feed (-z side)
      const nzRaw = -(pSub[0] - zCenter) / (ah * ah);
      const nxRaw = pSub[1] / (bh * bh);
      const nLen1 = Math.hypot(nzRaw, nxRaw);
      const n1: [number, number] = [nzRaw / nLen1, nxRaw / nLen1];

      // Bounce 1: reflect off subreflector
      const dot1 = d0[0] * n1[0] + d0[1] * n1[1];
      const d1: [number, number] = [d0[0] - 2 * dot1 * n1[0], d0[1] - 2 * dot1 * n1[1]];

      // Intersect Bounce 1 ray with main paraboloid
      const pMain = intersectMainParabola(pSub, d1, F);

      // Bounce 2: reflect off main paraboloid
      const nLen2 = Math.hypot(1, -pMain[1] / (2 * F));
      const n2: [number, number] = [1 / nLen2, -pMain[1] / (2 * F * nLen2)];
      const dot2 = d1[0] * n2[0] + d1[1] * n2[1];
      const dOut: [number, number] = [d1[0] - 2 * dot2 * n2[0], d1[1] - 2 * dot2 * n2[1]];

      const tAp = (zRefPlane - pMain[0]) / dOut[0];
      const pAp: [number, number] = [zRefPlane, pMain[1] + tAp * dOut[1]];

      const pathLen =
        rf +
        Math.hypot(pMain[0] - pSub[0], pMain[1] - pSub[1]) +
        Math.hypot(pAp[0] - pMain[0], pAp[1] - pMain[1]);
      const outAngleRad = Math.atan2(Math.abs(dOut[1]), dOut[0]);

      rays.push({ points: [[zFeed, 0], pSub, pMain, pAp], pathLength: pathLen, outAngleRad });
    }

    const { etaB, lossDb } = blockageEfficiency(Math.min(0.6, effBlockRatio));
    const paths = rays.map((r) => r.pathLength);
    return {
      type,
      F,
      Da,
      e,
      M,
      Fe,
      feOverD,
      zFeed,
      zSubVertex,
      dsOverD: effBlockRatio,
      etaB,
      blockLossDb: lossDb,
      mainCurve,
      subCurve,
      equivParabolaCurve,
      rays,
      zRefPlane,
      maxPathSpread: paths.length > 0 ? (Math.max(...paths) - Math.min(...paths)) / F : 0,
      maxOutAngleRad: paths.length > 0 ? Math.max(...rays.map((r) => r.outAngleRad)) : 0,
    };
  }

  // Gregorian (concave ellipsoidal subreflector beyond primary focus F_p)
  // Parameterized with ellipse eccentricity eEll = 1 / e (< 1) so M = (1 + eEll)/(1 - eEll) = (e + 1)/(e - 1)!
  const eEll = 1 / e;
  const ae = c / eEll; // ae = c * e > c
  const be = Math.sqrt(Math.max(1e-12, ae * ae - c * c));
  const zSubVertex = zCenter + ae; // strictly > F!
  const zRefPlane = Math.max(zSubVertex, (halfD * halfD) / (4 * F)) + 0.16;

  // Subreflector curve for beta in [-beta0, +beta0]
  const nSub = 61;
  for (let i = 0; i < nSub; i++) {
    const beta = -beta0 + (2 * beta0 * i) / (nSub - 1);
    const rf = (ae * ae - c * c) / (ae - c * Math.cos(beta));
    subCurve.push([zFeed + rf * Math.cos(beta), rf * Math.sin(beta)]);
  }

  const rfRim = (ae * ae - c * c) / (ae - c * Math.cos(beta0));
  const actualDsOverD = (2 * rfRim * Math.sin(beta0)) / Da;
  const effBlockRatio = Math.max(dsOverD, actualDsOverD);

  for (let i = 0; i < rayCount; i++) {
    const frac = rayCount === 1 ? 0 : -1 + (2 * i) / (rayCount - 1);
    if (Math.abs(frac) < 0.08 && rayCount > 3) continue;
    const beta = frac * beta0 * 0.96;
    const d0: [number, number] = [Math.cos(beta), Math.sin(beta)];

    // Exact intersection with ellipsoidal subreflector: rf = (ae^2 - c^2) / (ae - c*cos(beta))
    const rf = (ae * ae - c * c) / (ae - c * Math.cos(beta));
    const pSub: [number, number] = [zFeed + rf * d0[0], rf * d0[1]];

    // Inward normal to ellipse (z - zCenter)^2/ae^2 + x^2/be^2 = 1 pointing toward center/feed
    const nzRaw = -(pSub[0] - zCenter) / (ae * ae);
    const nxRaw = -pSub[1] / (be * be);
    const nLen1 = Math.hypot(nzRaw, nxRaw);
    const n1: [number, number] = [nzRaw / nLen1, nxRaw / nLen1];

    // Bounce 1: reflects through F_p to opposite side of main dish
    const dot1 = d0[0] * n1[0] + d0[1] * n1[1];
    const d1: [number, number] = [d0[0] - 2 * dot1 * n1[0], d0[1] - 2 * dot1 * n1[1]];

    // Intersect main paraboloid
    const pMain = intersectMainParabola(pSub, d1, F);

    // Bounce 2: reflect off main paraboloid
    const nLen2 = Math.hypot(1, -pMain[1] / (2 * F));
    const n2: [number, number] = [1 / nLen2, -pMain[1] / (2 * F * nLen2)];
    const dot2 = d1[0] * n2[0] + d1[1] * n2[1];
    const dOut: [number, number] = [d1[0] - 2 * dot2 * n2[0], d1[1] - 2 * dot2 * n2[1]];

    const tAp = (zRefPlane - pMain[0]) / dOut[0];
    const pAp: [number, number] = [zRefPlane, pMain[1] + tAp * dOut[1]];

    const pathLen =
      rf +
      Math.hypot(pMain[0] - pSub[0], pMain[1] - pSub[1]) +
      Math.hypot(pAp[0] - pMain[0], pAp[1] - pMain[1]);
    const outAngleRad = Math.atan2(Math.abs(dOut[1]), dOut[0]);

    rays.push({ points: [[zFeed, 0], pSub, pMain, pAp], pathLength: pathLen, outAngleRad });
  }

  const { etaB, lossDb } = blockageEfficiency(Math.min(0.6, effBlockRatio));
  const paths = rays.map((r) => r.pathLength);
  return {
    type,
    F,
    Da,
    e,
    M,
    Fe,
    feOverD,
    zFeed,
    zSubVertex,
    dsOverD: effBlockRatio,
    etaB,
    blockLossDb: lossDb,
    mainCurve,
    subCurve,
    equivParabolaCurve,
    rays,
    zRefPlane,
    maxPathSpread: paths.length > 0 ? (Math.max(...paths) - Math.min(...paths)) / F : 0,
    maxOutAngleRad: paths.length > 0 ? Math.max(...rays.map((r) => r.outAngleRad)) : 0,
  };
}
