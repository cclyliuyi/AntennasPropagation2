import {
  dryWet,
  saturationVaporPressure,
  EARTH_RADIUS_KM,
  keFromGradient,
} from '../../kernel/propAtmo/refractivity.ts';
import { defaults, profileOf, type RelayDesign } from '../ch09/design.ts';
import { earthBulgeM } from '../../kernel/propGround/horizon.ts';
import { sampleProfile, type ProfileKnot } from '../../kernel/propAtmo/raytraceTropo.ts';

// The lower edge of a decreasing M segment need not coincide with the base of
// the wider trapping layer. In particular, a thin duct can end below 10 m.
export function nearGroundGradient(knots: ProfileKnot[]) {
  const index = knots.findIndex((p, i) => p.hM <= 50 && knots[i + 1]?.M < p.M);
  const height = index < 0 ? 0 : (knots[index].hM + knots[index + 1].hM) / 2;
  return { ...sampleProfile(knots, height), hasInversionIn50m: index >= 0 };
}

export type Probe = { p: number; t: number; e: number };
export type Sounding = { bottom: Probe; top: Probe };
export const sample: Sounding = {
  bottom: { p: 1013.25, t: 15, e: 10.2 },
  top: { p: 1001.25, t: 14.35, e: 9.8 },
};
export const relay: RelayDesign = { ...defaults.W1, h1: 57, h2: 57 };
export const flatG = -1e6 / EARTH_RADIUS_KM;
export const standardG = flatG / 4;
export const N = ({ p, t, e }: Probe) => dryWet(p, t + 273.15, e).N;
export const relative = ({ t, e }: Probe) => (100 * e) / saturationVaporPressure(t);
export function sounding(s: Sounding) {
  const b = N(s.bottom),
    p = N({ ...s.bottom, p: s.top.p }),
    t = N({ ...s.top, e: s.bottom.e }),
    u = N(s.top);
  return { b, u, pressure: p - b, temperature: t - p, vapour: u - t, gradient: 10 * (u - b) };
}
export function validAir(s?: Sounding) {
  return (
    !!s &&
    [s.bottom, s.top].every(
      (p) =>
        !!p &&
        [p.p, p.t, p.e].every(Number.isFinite) &&
        p.p >= 500 &&
        p.p <= 1050 &&
        p.t >= -30 &&
        p.t <= 45 &&
        p.e >= 0 &&
        p.e <= saturationVaporPressure(p.t) + 1e-6,
    )
  );
}
export function changeProbe(prev: Probe, change: Partial<Probe>, fixedRh: boolean): Probe {
  const next = { ...prev, ...change };
  const sat = saturationVaporPressure(next.t);
  next.e = fixedRh && change.t !== undefined ? (sat * relative(prev)) / 100 : Math.min(next.e, sat);
  return next;
}
// Invert the same classroom approximation used by dryWet. Avoid rounding
// the gradient before the 60% clearance check (the example has 44 mm spare).
export function atmosphereFor(g: number): Sounding {
  const top = sample.top,
    T = top.t + 273.15;
  const e = ((N(sample.bottom) + g / 10 - (77.6 * top.p) / T) * T * T) / 3.73e5;
  return { bottom: sample.bottom, top: { ...top, e } };
}
export function inspectPath(d: RelayDesign, gradient: number) {
  if (!Number.isFinite(gradient) || gradient <= flatG + 0.05) return null;
  const ke = keFromGradient(gradient);
  const profile = profileOf({ ...d, ke });
  const w = profile.worst;
  const min = w.r1M * d.criterionFrac;
  // Increasing BOTH tower tops by the same amount translates the entire ray.
  let extra = 0;
  for (let i = Math.ceil(0.005 * profile.samples); i <= Math.floor(0.995 * profile.samples); i++)
    extra = Math.max(extra, profile.r1M[i] * d.criterionFrac - profile.hcM[i]);
  return {
    d,
    ke,
    profile,
    min,
    extra,
    verdict: w.hcM < 0 ? '直射线受阻' : w.hcM < min ? '通视，净空不足' : '净空合格',
  };
}
export type Path = NonNullable<ReturnType<typeof inspectPath>>;

export function constructionHeights(line: RelayDesign, extra: number): RelayDesign {
  return { ...line, h1: Math.ceil(line.h1 + extra), h2: Math.ceil(line.h2 + extra) };
}
// Translate each vertical slice by the SAME amount for the terrain, both
// Fresnel boundaries, and the ray. This preserves clearance even off-centre.
export function slice(path: Path, i: number, straighten: number) {
  const { profile: p, d } = path;
  const x = p.xKm[i],
    bulge = earthBulgeM(x, d.dKm - x, 1);
  const arch = bulge - p.bulgeM[i];
  const shift = (1 - straighten) * arch;
  return {
    x,
    bulge,
    arch,
    surface: p.bulgeM[i] + shift,
    ground: p.effectiveTerrainM[i] + shift,
    ray: p.losM[i] + shift,
    r: p.r1M[i],
    hc: p.hcM[i],
  };
}
