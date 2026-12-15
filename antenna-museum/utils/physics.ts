import type { AntennaSpecimen, CategoryId, PatternKind } from '../data/catalog.ts';

export const SPEED_OF_LIGHT = 299_792_458; // m/s

export function computeWavelengthM(freqMHz: number): number {
  if (freqMHz <= 0) {
    throw new RangeError('Frequency must be positive');
  }
  return SPEED_OF_LIGHT / (freqMHz * 1e6);
}

export function computeWavenumber(freqMHz: number): number {
  const lambda = computeWavelengthM(freqMHz);
  return (2 * Math.PI) / lambda;
}

export function formatNumberCompact(val: number): string {
  if (val >= 1000) return val.toFixed(0);
  if (val >= 100) return val.toFixed(0);
  if (val >= 10) return val.toFixed(1);
  if (val >= 1) return val.toFixed(2);
  return val.toFixed(3);
}

export function formatWavenumberRange(minMHz: number, maxMHz: number): string {
  const kMin = computeWavenumber(minMHz);
  const kMax = computeWavenumber(maxMHz);
  if (kMax < 0.01) {
    return `${formatNumberCompact(kMin * 1000)} – ${formatNumberCompact(kMax * 1000)} mrad/m`;
  }
  return `${formatNumberCompact(kMin)} – ${formatNumberCompact(kMax)} rad/m`;
}

export function formatWavelengthRange(minMHz: number, maxMHz: number): string {
  const lMax = computeWavelengthM(minMHz);
  const lMin = computeWavelengthM(maxMHz);
  const fmt = (m: number): string => {
    if (m >= 1000) return `${formatNumberCompact(m / 1000)} km`;
    if (m >= 1) return `${formatNumberCompact(m)} m`;
    if (m >= 0.01) return `${formatNumberCompact(m * 100)} cm`;
    if (m >= 0.001) return `${formatNumberCompact(m * 1000)} mm`;
    return `${formatNumberCompact(m * 1e6)} μm`;
  };
  return `${fmt(lMin)} – ${fmt(lMax)}`;
}

/**
 * First-order Bessel function J1(x) approximation (Abramowitz & Stegun)
 * for accurate Airy-disk circular aperture and OAM vortex radiation patterns.
 */
export function besselJ1(x: number): number {
  const ax = Math.abs(x);
  if (ax < 1e-8) return 0;
  if (ax < 8.0) {
    const y = x * x;
    const ans1 =
      x *
      (72362614232.0 +
        y *
          (-7895059235.0 +
            y *
              (242396853.1 +
                y * (-2972611.439 + y * (15704.4826 + y * -30.16036606)))));
    const ans2 =
      144725228442.0 +
      y *
        (2300535178.0 +
          y *
            (18583304.74 +
              y * (99447.43394 + y * (376.9991397 + y * 1.0))));
    return ans1 / ans2;
  }
  const z = 8.0 / ax;
  const y = z * z;
  const xx = ax - 2.356194491;
  const ans1 =
    1.0 +
    y *
      (0.183105e-2 +
        y * (-0.3516396496e-4 + y * (0.2457520174e-5 + y * -0.240337019e-6)));
  const ans2 =
    0.04687499995 +
    y *
      (-0.2002690873e-3 +
        y * (0.8449199096e-5 + y * (-0.88228987e-6 + y * 0.105787412e-6)));
  const ans = Math.sqrt(0.636619772 / ax) * (Math.cos(xx) * ans1 - z * Math.sin(xx) * ans2);
  return x < 0 ? -ans : ans;
}

export interface PolarSample {
  angleDeg: number;
  normGain: number;
}

function wrapAngleRad(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

function evalAiry(angleRad: number, ka: number): number {
  const u = ka * Math.sin(angleRad);
  if (Math.abs(u) < 1e-6) return 1;
  return Math.abs((2 * besselJ1(u)) / u);
}

function evalUniformArrayFactor(angleRad: number, n: number, dLambda: number, steerRad = 0): number {
  const psi = Math.PI * dLambda * (Math.sin(angleRad) - Math.sin(steerRad));
  if (Math.abs(Math.sin(psi)) < 1e-6) return 1;
  return Math.abs(Math.sin(n * psi) / (n * Math.sin(psi)));
}

/**
 * Evaluates normalized 3D far-field radiation magnitude E(theta, phi) in [0, 1]
 * in the antenna's local spherical frame:
 *   theta in [0, pi]: polar angle measured from primary axis `b` (boresight or symmetry axis)
 *   phi   in [0, 2pi]: azimuth around `b` where phi = 0 is `u` (E-plane / narrow cut) and phi = pi/2 is `v` (H-plane / wide cut)
 */
export function eval3DRadiationGain(
  kind: PatternKind,
  theta: number,
  phi: number,
  steerRad = 0
): number {
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);

  // Direction components in local (b, u, v) basis
  const db = cosT;
  const du = sinT * cosP;
  const dv = sinT * sinP;

  // Steered direction dot product when steering along u (phi=0 plane)
  const cosSteered = db * Math.cos(steerRad) + du * Math.sin(steerRad);
  const angleFromSteer = Math.acos(Math.max(-1, Math.min(1, cosSteered)));
  const uAngle = Math.atan2(du, Math.max(0.0001, db));
  const vAngle = Math.atan2(dv, Math.max(0.0001, db));

  switch (kind) {
    case 'dipole':
    case 'folded_dipole': {
      // Standard & folded half-wave dipole along `b`: null at theta=0,pi; max torus at theta=pi/2
      if (Math.abs(sinT) < 1e-5) return 0;
      return Math.min(1, Math.abs(Math.cos((Math.PI / 2) * cosT) / sinT));
    }
    case 'vlf_umbrella': {
      // Electrically short top-loaded vertical VLF monopole: sin(theta) ground-wave hemi-torus, strict zenith null
      if (Math.abs(sinT) < 1e-5) return 0;
      const aboveGround = cosT >= -0.06 ? 1.0 : 0.14;
      return Math.min(1, Math.pow(Math.abs(sinT), 1.25) * aboveGround);
    }
    case 'gp_monopole': {
      // Quarter-wave GP monopole along `b`: omni horizontally around whip, zenith null, slight ground-radial downtilt suppression
      if (Math.abs(sinT) < 1e-5) return 0;
      const base = Math.abs(Math.cos((Math.PI / 2) * cosT) / sinT);
      const lowerSuppress = cosT >= -0.25 ? 1.0 : 0.25 + 0.75 * Math.max(0, (cosT + 0.85) / 0.6);
      return Math.min(1, base * lowerSuppress);
    }
    case 'discone': {
      // UWB Discone along `b`: broad omni torus slightly tilted above horizon by conical skirt
      if (Math.abs(sinT) < 1e-5) return 0;
      const elev = Math.PI / 2 - theta; // 0 at horizon, +pi/2 at zenith
      const lobe = Math.pow(Math.max(0, Math.cos(elev - 0.14)), 1.35);
      const belowCone = elev < -0.55 ? 0.35 : 1.0;
      return Math.min(1, lobe * belowCone * Math.min(1, Math.abs(sinT) * 2.2));
    }
    case 'magnetic_loop': {
      // Electrically small shielded magnetic loop: symmetry/null axis is `b` (loop normal),
      // radiating a clean 3D torus in the loop plane (theta = pi/2) with strict deep null along `b` (theta = 0, pi).
      if (Math.abs(sinT) < 1e-5) return 0;
      return Math.pow(Math.abs(sinT), 1.35);
    }
    case 'hfswr': {
      // Vertical sea-surface monopole along `b` (vertical): strong low-elevation coastal torus hugging horizon, zenith null
      if (Math.abs(sinT) < 1e-5) return 0;
      const base = Math.pow(Math.abs(sinT), 1.45);
      const aboveSea = cosT >= -0.06 ? 1.0 : 0.22;
      return Math.min(1, base * aboveSea);
    }
    case 'slotted_waveguide': {
      // TRUE 3D FAN BLADE:
      // Narrow along `u` (waveguide propagation axis, 8-slot array factor with sidelobes)
      // Very wide along `v` (perpendicular to propagation / across the broad wall)
      if (db <= 0) return 0.025 * Math.abs(db);
      const sinThetaProp = Math.max(-1, Math.min(1, du));
      const psi = Math.PI * 0.54 * sinThetaProp;
      const afProp = Math.abs(Math.sin(psi)) < 1e-5 ? 1 : Math.abs(Math.sin(8 * psi) / (8 * Math.sin(psi)));
      // Broad fan perpendicular to waveguide propagation axis (~130 deg wide fan blade)
      const broadFan = Math.pow(Math.max(0, Math.cos(vAngle * 0.62)), 0.85) * Math.pow(db, 0.22);
      return Math.min(1, afProp * broadFan);
    }
    case 'radar_77g': {
      // 77 GHz automotive series-fed Chebyshev columns:
      // Narrow along `u` (vertical elevation along Chebyshev-tapered series columns, ultra-low sidelobes)
      // Wide along `v` (horizontal azimuth ±60 deg MIMO FOV)
      if (db <= 0) return 0.02 * Math.abs(db);
      const cosU = Math.max(0, Math.cos(uAngle));
      const mainElev = Math.pow(cosU, 13.5);
      const chebSide = 0.075 * Math.abs(Math.sin(6.2 * uAngle)) * Math.pow(cosU, 1.6);
      const elevFactor = Math.max(mainElev, chebSide);
      const azimFactor = Math.pow(Math.max(0, Math.cos(vAngle * 0.85)), 1.15) * Math.pow(db, 0.25);
      return Math.min(1, elevFactor * azimFactor);
    }
    case 'oam_vortex': {
      // Mode l=±1 OAM hollow-core vortex cone: strict 0 along boresight (theta=0), glowing hollow ring at theta ~ 24 deg!
      if (db <= 0) return 0.02 * Math.abs(db);
      const u = 4.65 * sinT;
      const val = Math.abs(besselJ1(u)) * Math.pow(db, 0.85) / 0.56;
      return Math.min(1, val);
    }
    case 'cassegrain': {
      if (db <= 0) return 0.025 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 13.5);
      return Math.min(1, airy * Math.pow(db, 0.55));
    }
    case 'fast_telescope': {
      if (db <= 0) return 0.015 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 16.5);
      return Math.min(1, airy * Math.pow(db, 0.5));
    }
    case 'luneburg_lens': {
      if (db <= 0) return 0.025 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 10.5);
      return Math.min(1, airy * Math.pow(Math.max(0, cosSteered), 0.65));
    }
    case 'thz_lens': {
      if (db <= 0) return 0.02 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 12.0);
      return Math.min(1, airy * Math.pow(db, 0.65));
    }
    case 'corrugated_horn': {
      if (db <= 0) return 0.025 * Math.abs(db);
      return Math.pow(db, 5.4);
    }
    case 'pyramidal_horn': {
      if (db <= 0) return 0.03 * Math.abs(db);
      const eFac = Math.pow(Math.max(0, Math.cos(uAngle)), 4.6);
      const hFac = Math.pow(Math.max(0, Math.cos(vAngle)), 3.6);
      return Math.min(1, eFac * hFac * Math.pow(db, 0.5));
    }
    case 'drgh': {
      if (db <= 0) return 0.04 * Math.abs(db);
      const eFac = Math.pow(Math.max(0, Math.cos(uAngle)), 3.6);
      const hFac = Math.pow(Math.max(0, Math.cos(vAngle)), 2.8);
      return Math.min(1, eFac * hFac * Math.pow(db, 0.45));
    }
    case 'yagi': {
      if (db > 0) {
        const p = 4.5 * cosP * cosP + 3.5 * sinP * sinP;
        const main = Math.pow(db, p);
        const side = 0.17 * Math.abs(Math.sin(3.2 * theta)) * Math.pow(db, 0.9);
        return Math.min(1, Math.max(main, side));
      }
      return 0.11 * Math.pow(Math.abs(db), 2.2);
    }
    case 'helix': {
      if (db > 0) {
        const main = Math.pow(db, 6.6);
        const side = 0.15 * Math.abs(Math.sin(4.4 * theta)) * Math.pow(db, 1.3);
        return Math.min(1, Math.max(main, side));
      }
      return 0.05 * Math.pow(Math.abs(db), 2);
    }
    case 'rhombic': {
      if (db > -0.1) {
        const main = Math.pow(Math.max(0, Math.cos(theta / 1.15)), 10.5);
        const side = 0.22 * Math.abs(Math.sin(4.0 * theta)) * Math.pow(Math.max(0, db), 1.8);
        return Math.min(1, Math.max(main, side));
      }
      return 0.05 * Math.abs(db);
    }
    case 'hrs_curtain': {
      if (db <= 0) return 0.04 * Math.abs(db);
      const afU = evalUniformArrayFactor(uAngle, 4, 0.52, 0);
      const afV = evalUniformArrayFactor(vAngle, 4, 0.52, 0);
      return Math.min(1, afU * afV * Math.pow(db, 0.6));
    }
    case 'archimedean_spiral': {
      return Math.pow(0.5 * (1 + db), 1.85);
    }
    case 'vivaldi': {
      const card = 0.5 * (1 + db);
      const p = 3.1 * cosP * cosP + 2.3 * sinP * sinP;
      return Math.min(1, Math.pow(card, p) + 0.07 * Math.pow(0.5 * (1 - db), 2));
    }
    case 'othr_lpda': {
      const card = 0.5 * (1 + db);
      const p = 4.0 * cosP * cosP + 3.0 * sinP * sinP;
      return Math.min(1, Math.pow(card, p) + 0.07 * Math.pow(0.5 * (1 - db), 2));
    }
    case 'vhf_radar': {
      if (db <= 0) return 0.05 * Math.pow(Math.abs(db), 2);
      const afU = evalUniformArrayFactor(uAngle, 4, 0.55, 0);
      const afV = evalUniformArrayFactor(vAngle, 4, 0.55, 0);
      return Math.min(1, afU * afV * Math.pow(db, 0.8));
    }
    case 'me_dipole': {
      return Math.pow(0.5 * (1 + db), 1.5);
    }
    case 'gnss_patch': {
      if (db <= -0.15) return 0.03;
      return Math.pow(0.5 * (1 + db), 1.35);
    }
    case 'leo_phased': {
      if (db <= 0) return 0.02 * Math.abs(db);
      const af = evalAiry(angleFromSteer, 11.2);
      return Math.min(1, af * Math.pow(db, 0.7));
    }
    case 'naval_aesa': {
      if (db <= 0) return 0.02 * Math.abs(db);
      const af = evalAiry(angleFromSteer, 12.8);
      return Math.min(1, af * Math.pow(db, 0.65));
    }
    case 'massive_mimo': {
      if (db <= 0) return 0.03 * Math.abs(db);
      const af = evalAiry(angleFromSteer, 8.8);
      return Math.min(1, af * Math.pow(db, 0.75));
    }
    case 'smartphone_mimo': {
      const mod = 0.74 + 0.16 * Math.cos(2 * theta) + 0.1 * Math.sin(2 * phi) * sinT;
      return Math.max(0.25, Math.min(1, mod));
    }
    case 'ris_metasurface': {
      if (db <= 0) return 0.02;
      const targetRad = steerRad === 0 ? (34 * Math.PI) / 180 : steerRad;
      const cosTgt = db * Math.cos(targetRad) + du * Math.sin(targetRad);
      const ang = Math.acos(Math.max(-1, Math.min(1, cosTgt)));
      const af = evalAiry(ang, 9.4) * Math.pow(db, 0.65);
      const specCos = db * Math.cos((24 * Math.PI) / 180) - du * Math.sin((24 * Math.PI) / 180);
      const spec = 0.14 * Math.pow(Math.max(0, specCos), 16);
      return Math.min(1, Math.max(af, spec));
    }
    case 'lpda_vhf': {
      const card = 0.5 * (1 + db);
      const p = 4.2 * cosP * cosP + 3.2 * sinP * sinP;
      const side = db > 0 ? 0.12 * Math.abs(Math.sin(3.4 * theta)) * Math.pow(db, 1.1) : 0;
      return Math.min(1, Math.max(Math.pow(card, p), side) + 0.05 * Math.pow(0.5 * (1 - db), 2.2));
    }
    case 'hog_horn': {
      if (db <= 0) return 0.012 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 11.8);
      return Math.min(1, airy * Math.pow(db, 0.72));
    }
    case 'cosecant_reflector': {
      // Asymmetric radar search fan: narrow pencil in azimuth (vAngle), razor-sharp below-horizon cutoff (uAngle < 0),
      // pointed horizon nose near +3 deg, and unmistakable upward csc^2(theta) shark-fin sky coverage up to +58 deg.
      if (db <= -0.05) return 0.015 * Math.abs(db);
      const azim = Math.pow(Math.max(0, Math.cos(vAngle)), 14.0);
      let elev = 0;
      if (uAngle < -0.02) {
        elev = Math.exp(-Math.pow((uAngle + 0.02) / 0.065, 2));
      } else {
        const peakShift = Math.max(0, uAngle - 0.04);
        const horizonPeak = Math.exp(-Math.pow(peakShift / 0.13, 2));
        const sinEl = Math.sin(Math.max(0.16, uAngle));
        const cscWing = 0.88 * Math.min(1, 0.28 / sinEl);
        const zenithTaper = uAngle > 1.22 ? 0 : Math.pow(Math.max(0, Math.cos((uAngle / 1.22) * (Math.PI / 2))), 0.45);
        elev = Math.max(horizonPeak, cscWing) * zenithTaper;
      }
      return Math.min(1, azim * elev * Math.pow(Math.max(0, db), 0.12));
    }
    case 'space_mesh_dish': {
      if (db <= 0) return 0.018 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 14.5);
      return Math.min(1, airy * Math.pow(db, 0.55));
    }
    case 'sar_deployable': {
      // Spaceborne SAR deployable wing: ultra-narrow along-track azimuth along long wing (`u`),
      // broad across-track elevation swath fan perpendicular to wing (`v`).
      if (db <= 0) return 0.018 * Math.abs(db);
      const sinAlong = Math.max(-1, Math.min(1, du));
      const psi = Math.PI * 0.52 * sinAlong;
      const afAlong = Math.abs(Math.sin(psi)) < 1e-5 ? 1 : Math.abs(Math.sin(9 * psi) / (9 * Math.sin(psi)));
      const swathBroad = Math.pow(Math.max(0, Math.cos(vAngle * 0.64)), 0.85) * Math.pow(db, 0.2);
      return Math.min(1, afAlong * swathBroad);
    }
    case 'dielectric_resonator': {
      if (db <= -0.1) return 0.025;
      return Math.pow(0.5 * (1 + Math.max(-1, db)), 1.65);
    }
    case 'tcda_array': {
      if (db <= 0) return 0.025 * Math.abs(db);
      const af = evalAiry(angleFromSteer, 8.6);
      return Math.min(1, af * Math.pow(db, 0.55));
    }
    case 'rotman_lens': {
      if (db <= 0) return 0.02 * Math.abs(db);
      const af = evalAiry(angleFromSteer, 10.2);
      return Math.min(1, af * Math.pow(db, 0.65));
    }
    case 'choke_ring_gnss': {
      // Geodetic choke-ring anti-multipath GNSS: smooth upper-hemisphere RHCP coverage,
      // steep horizon roll-off and extreme below-horizon ground-reflection suppression (< 0.02).
      if (db <= 0) return 0.012 * Math.exp(-3.0 * Math.abs(db));
      const upper = Math.pow(db, 0.55) * (0.35 + 0.65 * Math.pow(db, 0.85));
      return Math.min(1, upper);
    }
    case 'holographic_metasurface': {
      if (db <= 0) return 0.018 * Math.abs(db);
      const af = evalAiry(angleFromSteer, 11.4);
      return Math.min(1, af * Math.pow(db, 0.6));
    }
    case 'sleeve_monopole':
    case 'bowtie_uwb': {
      if (Math.abs(sinT) < 1e-5) return 0;
      return Math.min(1, Math.pow(Math.abs(sinT), 1.15));
    }
    case 'batwing_turnstile': {
      // Superturnstile horizontal-pol omni torus with subtle 4-blade cloverleaf ripple
      if (Math.abs(sinT) < 1e-5) return 0;
      const clover = 0.94 + 0.06 * Math.cos(4 * phi);
      return Math.min(1, Math.pow(Math.abs(sinT), 1.65) * clover);
    }
    case 'nvis_dipole': {
      // Low-height HF dipole (~0.18 lambda above ground reflector): in-phase skyward zenith dome,
      // minimal ground-hugging horizon radiation (zero skip-zone regional skywave).
      if (db <= 0) return 0.015 * Math.abs(db);
      return Math.pow(db, 1.45);
    }
    case 'rlsa_slot': {
      if (db <= 0) return 0.018 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 13.2);
      return Math.min(1, airy * Math.pow(db, 0.58));
    }
    case 'corner_reflector': {
      // 90-deg dihedral corner reflector image-theory synthesis: strong forward main beam, >22 dB F/B
      if (db <= 0) return 0.025 * Math.abs(db);
      const eFac = Math.pow(Math.max(0, Math.cos(uAngle)), 5.4);
      const hFac = Math.pow(Math.max(0, Math.cos(vAngle)), 4.0);
      return Math.min(1, eFac * hFac * Math.pow(db, 0.55));
    }
    case 'reflectarray': {
      if (db <= 0) return 0.018 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 13.0);
      return Math.min(1, airy * Math.pow(db, 0.6));
    }
    case 'airborne_slotted': {
      // Circular 4-quadrant monopulse fighter fire-control planar array: sharp ultra-low-sidelobe pencil beam
      if (db <= 0) return 0.012 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 14.8);
      return Math.min(1, airy * Math.pow(db, 0.55));
    }
    case 'pifa_planar': {
      if (db <= -0.15) return 0.05;
      return Math.pow(0.5 * (1 + Math.max(-1, db)), 1.42);
    }
    case 'butler_matrix': {
      // 4x4 Butler Matrix passive multibeam array: 4-element uniform array factor steered in azimuth
      if (db <= 0) return 0.025 * Math.abs(db);
      const af = evalUniformArrayFactor(uAngle, 4, 0.5, steerRad);
      const elem = Math.pow(db, 0.72) * Math.pow(Math.max(0, Math.cos(vAngle)), 0.9);
      return Math.min(1, af * elem);
    }
    case 'quadrifilar_helix': {
      // QHA shaped wide-hemisphere RHCP dome for low-elevation satellite tracking with deep nadir null
      if (db <= -0.05) return 0.02 * Math.exp(-2.5 * Math.abs(db));
      const shaped = Math.pow(Math.max(0, db), 0.38) * (0.72 + 0.28 * Math.sin(theta * 1.35));
      return Math.min(1, shaped);
    }
    case 'fabry_perot_prs': {
      // Single-feed Fabry-Perot PRS resonant cavity: multiple reflections yield high-gain pencil beam
      if (db <= 0) return 0.02 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 10.6);
      return Math.min(1, airy * Math.pow(db, 0.62));
    }
    case 'fullwave_quad_loop': {
      // Full-wave (1 lambda perimeter) square loop: bidirectional broadside maxima PERPENDICULAR to loop plane (theta=0, pi),
      // deep nulls in the loop plane (theta = pi/2) — opposite of electrically small magnetic loop!
      return Math.pow(Math.abs(cosT), 1.65);
    }
    case 'hf_cage_dipole':
    case 'biconical_emc':
    case 'liquid_metal_dipole': {
      // Broadband fat-wire cage, EMC biconical, and center-fed liquid-metal EGaIn half-wave dipole along `b`
      if (Math.abs(sinT) < 1e-5) return 0;
      return Math.min(1, Math.abs(Math.cos((Math.PI / 2) * cosT) / sinT));
    }
    case 'dielectric_polyrod': {
      // Tapered PTFE slow-wave end-fire dielectric rod (HE11 Hansen-Woodyard condition): symmetric narrow end-fire pencil beam
      if (db <= 0) return 0.025 * Math.abs(db);
      const main = Math.pow(db, 7.2);
      const side = 0.12 * Math.abs(Math.sin(4.6 * theta)) * Math.pow(db, 1.4);
      return Math.min(1, Math.max(main, side));
    }
    case 'offset_parabolic': {
      // Unblocked offset single parabolic dish: high-gain Airy pencil beam with reduced blockage sidelobes
      if (db <= 0) return 0.015 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 13.8);
      return Math.min(1, airy * Math.pow(db, 0.58));
    }
    case 'monopulse_four_horn': {
      // 2x2 four-horn monopulse tracking feed sum beam (Sigma = A+B+C+D)
      if (db <= 0) return 0.02 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 9.4);
      return Math.min(1, airy * Math.pow(db, 0.65));
    }
    case 'rectangular_patch': {
      // Classic inset-fed rectangular microstrip patch: broad single-sided upper-hemisphere broadside beam (~7 dBi)
      if (db <= -0.1) return 0.025;
      return Math.pow(0.5 * (1 + Math.max(-1, db)), 1.55);
    }
    case 'uslot_patch': {
      // Huynh-Lee thick air-substrate U-slot wideband microstrip patch: stable broadside beam (~8.5 dBi)
      if (db <= -0.08) return 0.02;
      return Math.pow(0.5 * (1 + Math.max(-1, db)), 1.85);
    }
    case 'cylindrical_conformal': {
      // 360-deg cylindrical conformal phased array active sector arc: sharp scan-invariant azimuth/elevation beam
      if (db <= 0) return 0.02 * Math.abs(db);
      const af = evalAiry(angleFromSteer, 9.6);
      return Math.min(1, af * Math.pow(db, 0.6));
    }
    case 'serpentine_waveguide': {
      // Frequency-scanned serpentine waveguide slot column: narrow frequency-steered elevation beam, wide azimuth
      if (db <= 0) return 0.02 * Math.abs(db);
      const af = evalUniformArrayFactor(uAngle, 7, 0.54, steerRad);
      const elem = Math.pow(db, 0.68) * Math.pow(Math.max(0, Math.cos(vAngle)), 1.1);
      return Math.min(1, af * elem);
    }
    case 'crossed_dipole_45': {
      // Cellular base-station +/-45 deg dual-slant crossed dipole over reflector: ~65 deg HPBW symmetric sector beam
      if (db <= 0) return 0.02 * Math.abs(db);
      return Math.pow(db, 2.25);
    }
    case 'hertzian_dipole': {
      // Theoretical infinitesimal / capacitive end-loaded Hertzian dipole: exact |sin(theta)| torus (HPBW = 90 deg, D = 1.5)
      return Math.abs(sinT);
    }
    case 'inverted_v_dipole': {
      // Center-fed HF Inverted-V dipole (~110 deg apex): drooping legs fill the axial dipole nulls for quasi-omni azimuth
      const base = Math.abs(sinT) < 1e-5 ? 0 : Math.abs(Math.cos((Math.PI / 2) * cosT) / sinT);
      return Math.min(1, Math.max(base, 0.28 * Math.pow(Math.abs(cosT), 0.9)));
    }
    case 'sinuous_dual_pol': {
      // Cavity-backed DuHamel 4-arm self-complementary sinuous dual-pol antenna: rotationally symmetric broadside UWB beam
      if (db <= -0.1) return 0.02;
      return Math.pow(0.5 * (1 + Math.max(-1, db)), 1.85);
    }
    case 'tem_pulsed_horn': {
      // Open twin-plate flared UWB TEM pulsed horn: clean non-dispersive traveling-wave end-fire lobe
      if (db <= 0) return 0.04 * Math.abs(db);
      const eFac = Math.pow(Math.max(0, Math.cos(uAngle)), 3.8);
      const hFac = Math.pow(Math.max(0, Math.cos(vAngle)), 2.9);
      return Math.min(1, eFac * hFac * Math.pow(db, 0.45));
    }
    case 'potter_dual_mode_horn': {
      // Philip Potter TE11 + TM11 dual-mode conical horn: equalized E/H beamwidth & deep sidelobe cancellation
      if (db <= 0) return 0.018 * Math.abs(db);
      return Math.pow(db, 6.2);
    }
    case 'siw_slotted_array': {
      // Millimeter-wave SIW staggered longitudinal slot array:
      // TRUE 3D FAN BLADE — narrow along waveguide propagation axis `u`, wide fan across narrow PCB `v`
      if (db <= 0) return 0.02 * Math.abs(db);
      const sinProp = Math.max(-1, Math.min(1, du));
      const psi = Math.PI * 0.52 * sinProp;
      const af = Math.abs(Math.sin(psi)) < 1e-5 ? 1 : Math.abs(Math.sin(7 * psi) / (7 * Math.sin(psi)));
      const broadFan = Math.pow(Math.max(0, Math.cos(vAngle * 0.65)), 0.85) * Math.pow(db, 0.22);
      return Math.min(1, af * broadFan);
    }
    case 'prime_focus_parabolic': {
      // Classic symmetric prime-focus circular parabolic reflector: high-gain Airy pencil beam
      if (db <= 0) return 0.02 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 13.4);
      return Math.min(1, airy * Math.pow(db, 0.55));
    }
    case 'awacs_slotted_beam': {
      // AWACS AN/APY-1 long horizontal slotted-waveguide planar array: ultra-narrow azimuth + electronically steered elevation
      if (db <= 0) return 0.012 * Math.abs(db);
      const azim = evalUniformArrayFactor(uAngle, 12, 0.52, 0);
      const elev = Math.pow(Math.max(0, Math.cos(vAngle)), 4.2) * Math.pow(db, 0.4);
      return Math.min(1, azim * elev);
    }
    case 'microstrip_quasi_yagi': {
      // Qian-Itoh printed planar microstrip quasi-Yagi: strong end-fire unidirectional beam backed by truncated ground reflector
      if (db > 0) {
        const p = 3.8 * cosP * cosP + 2.8 * sinP * sinP;
        const main = Math.pow(db, p);
        const side = 0.14 * Math.abs(Math.sin(3.0 * theta)) * Math.pow(db, 1.0);
        return Math.min(1, Math.max(main, side));
      }
      return 0.08 * Math.pow(Math.abs(db), 2.0);
    }
    case 'brick_aesa_subarray': {
      // X-band brick-architecture Vivaldi T/R AESA subarray: agile wide-angle 2D electronically scanned pencil beam
      if (db <= 0) return 0.02 * Math.abs(db);
      const af = evalAiry(angleFromSteer, 10.6);
      return Math.min(1, af * Math.pow(db, 0.65));
    }
    case 'uhf_rfid_antimetal': {
      // On-metal 915 MHz UHF RFID PIFA folded-patch tag: broad single-sided hemispherical lobe away from metal backing
      if (db <= -0.05) return 0.018;
      return Math.pow(0.5 * (1 + Math.max(-1, db)), 1.45);
    }
    case 'textile_embroidered_patch': {
      // Wearable 2.45 GHz embroidered conductive-thread textile patch: broad off-body broadside dome (low SAR)
      if (db <= -0.08) return 0.025;
      return Math.pow(0.5 * (1 + Math.max(-1, db)), 1.48);
    }
    case 'fishbone_array': {
      // HF traveling-wave fishbone receiving array: slow-wave end-fire beam toward terminated end with >20 dB F/B
      if (db > 0) {
        const p = 6.2 * cosP * cosP + 4.8 * sinP * sinP;
        const main = Math.pow(db, p);
        const side = 0.16 * Math.abs(Math.sin(4.2 * theta)) * Math.pow(db, 1.3);
        return Math.min(1, Math.max(main, side));
      }
      return 0.04 * Math.pow(Math.abs(db), 2.0);
    }
    case 'mf_mast_radiator': {
      // Sectionalized 0.53-0.625 lambda MF anti-fading mast: tight low-angle ground-wave torus suppressing high-angle skywave
      if (Math.abs(sinT) < 1e-5) return 0;
      const aboveGround = cosT >= -0.05 ? 1.0 : 0.12;
      const groundWave = Math.pow(Math.abs(sinT), 2.45);
      const minorHighAngle = cosT > 0.45 ? 0.11 * Math.pow(Math.sin(Math.PI * (cosT - 0.45) / 0.55), 2) : 0;
      return Math.min(1, Math.max(groundWave, minorHighAngle) * aboveGround);
    }
    case 'conical_log_spiral': {
      // 4-arm conical log-spiral: backward end-fire unidirectional circular-polarized beam emerging out of the narrow apex
      if (db <= -0.15) return 0.03;
      return Math.pow(0.5 * (1 + Math.max(-1, db)), 2.25);
    }
    case 'sectoral_horn': {
      // H-plane sectoral waveguide horn: wide vertical E-plane fan (u) and narrow horizontal H-plane beam (v)
      if (db <= 0) return 0.025 * Math.abs(db);
      const eFan = Math.pow(Math.max(0, Math.cos(uAngle * 0.72)), 1.05);
      const hNarrow = Math.pow(Math.max(0, Math.cos(vAngle)), 7.4);
      return Math.min(1, eFan * hNarrow * Math.pow(db, 0.35));
    }
    case 'offset_gregorian': {
      // Unblocked offset Gregorian dual reflector: ultra-low-sidelobe high-gain Airy pencil beam
      if (db <= 0) return 0.012 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 15.2);
      return Math.min(1, airy * Math.pow(db, 0.55));
    }
    case 'othr_rx_array': {
      // km-scale HF OTHR linear twin-monopole receiving array: ultra-narrow DBF-steered azimuth (u), broad ionospheric elevation (v)
      if (db <= 0) return 0.02 * Math.abs(db);
      const afAz = evalUniformArrayFactor(uAngle, 12, 0.52, steerRad);
      const elevBroad = Math.pow(Math.max(0, Math.cos(vAngle * 0.62)), 0.85) * Math.pow(db, 0.2);
      return Math.min(1, afAz * elevBroad);
    }
    case 'stacked_patch': {
      // Dual-layer air/foam stacked parasitic microstrip patch: broadside ~9 dBi dome with clean front-to-back ratio
      if (db <= -0.08) return 0.02;
      return Math.pow(0.5 * (1 + Math.max(-1, db)), 1.95);
    }
    case 'tile_aesa_array': {
      // Ultra-thin 2D planar tile-architecture 8x8 LTCC AESA: agile wide-angle electronically scanned pencil beam
      if (db <= 0) return 0.018 * Math.abs(db);
      const af = evalAiry(angleFromSteer, 11.4);
      return Math.min(1, af * Math.pow(db, 0.62));
    }
    case 'sharkfin_multiband': {
      // Integrated shark-fin RF module: horizontal omni LTE/V2X monopole torus blended with overhead GNSS zenith coverage
      const aboveRoof = cosT >= -0.06 ? 1.0 : 0.1;
      const omniRing = Math.pow(Math.abs(sinT), 1.25);
      const gnssDome = cosT > 0 ? 0.62 * Math.pow(cosT, 1.35) : 0;
      return Math.min(1, Math.max(omniRing, gnssDome) * aboveRoof);
    }
    case 'nfc_ferrite_coil': {
      // 13.56 MHz ferrite-backed NFC coil: unidirectional upper-hemisphere magnetic flux lobe, sharp rear ferrite shielding
      if (db <= 0) return 0.015 * Math.exp(-3.0 * Math.abs(db));
      return Math.pow(db, 1.65);
    }
    case 'ingestible_capsule': {
      // 403 MHz MICS conformal capsule endoscopy antenna: near-isotropic / quasi-omni coverage resilient to GI tumbling
      const quasiIso = 0.62 + 0.36 * Math.pow(Math.abs(sinT), 1.15) + 0.02 * Math.cos(2 * phi);
      return Math.max(0.55, Math.min(1, quasiIso));
    }
    case 'beverage_wire': {
      // Low-height traveling-wave Beverage receiving wire: sharp unidirectional end-fire lobe toward terminated end with >18 dB F/B
      if (db > 0) {
        const main = Math.pow(db, 7.6);
        const side = 0.16 * Math.abs(Math.sin(4.4 * theta)) * Math.pow(db, 1.45);
        return Math.min(1, Math.max(main, side));
      }
      return 0.04 * Math.pow(Math.abs(db), 2.2);
    }
    case 'vlf_valley_catenary': {
      // Jim Creek valley-span top-loaded VLF array: electrically short vertical downleads radiate ground-wave hemi-torus, strict zenith null
      if (Math.abs(sinT) < 1e-5) return 0;
      const aboveGround = cosT >= -0.05 ? 1.0 : 0.12;
      return Math.min(1, Math.pow(Math.abs(sinT), 1.32) * aboveGround);
    }
    case 'cavity_backed_slot': {
      // Flush-mounted quarter-wave cavity-backed rectangular slot: unidirectional upper-hemisphere broadside lobe, zero rear leakage
      if (db <= -0.05) return 0.015;
      const eWide = Math.pow(Math.max(0, Math.cos(uAngle * 0.85)), 1.35);
      const hMod = Math.pow(Math.max(0, Math.cos(vAngle)), 2.25);
      return Math.min(1, eWide * hMod * Math.pow(Math.max(0, db), 0.35));
    }
    case 'cpw_printed_monopole': {
      // Single-layer CPW-fed circular disc UWB monopole: broadband omnidirectional torus around feed axis
      if (Math.abs(sinT) < 1e-5) return 0.06;
      return Math.min(1, Math.pow(Math.abs(sinT), 1.18));
    }
    case 'microstrip_grid_array': {
      // Kraus 24/60 GHz rectangular copper microstrip grid array: high-gain broadside pencil beam (~16 dBi)
      if (db <= 0) return 0.018 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 10.4);
      return Math.min(1, airy * Math.pow(db, 0.58));
    }
    case 'sparse_aperiodic_array': {
      // SKA-Low Vogel-spiral sparse aperiodic array: razor-sharp grating-lobe-free Airy pencil beam with wide electronic scan
      if (db <= 0) return 0.015 * Math.abs(db);
      const af = evalAiry(angleFromSteer, 13.6);
      return Math.min(1, af * Math.pow(db, 0.6));
    }
    case 'mmwave_aip_module': {
      // 28 GHz smartphone 1x4 linear AiP module: narrow electronically steered beam along 1x4 row (u), wide orthogonal fan (v)
      if (db <= 0) return 0.02 * Math.abs(db);
      const af = evalUniformArrayFactor(uAngle, 4, 0.5, steerRad);
      const broadV = Math.pow(Math.max(0, Math.cos(vAngle * 0.78)), 1.05) * Math.pow(db, 0.35);
      return Math.min(1, af * broadV);
    }
    case 'wifi7_ceiling_mimo': {
      // Enterprise tri-band Wi-Fi 7 ceiling AP radial dipole ring: 360-deg horizontal indoor omni torus with subtle multi-band ripple
      if (Math.abs(sinT) < 1e-5) return 0.08;
      const ripple = 0.94 + 0.06 * Math.cos(6 * phi);
      const lowerBias = cosT <= 0.1 ? 1.0 : 0.72 + 0.28 * Math.max(0, 1 - cosT);
      return Math.min(1, Math.pow(Math.abs(sinT), 1.38) * ripple * lowerBias);
    }
    case 'smartwatch_bezel_lds': {
      // Wrist-worn 3D LDS bezel loop/slot antenna: upward/off-wrist biased dome suppressing wrist tissue absorption
      if (db <= -0.15) return 0.08;
      const dome = Math.pow(0.5 * (1 + Math.max(-1, db)), 1.15);
      const azimMod = 0.88 + 0.12 * Math.cos(2 * phi);
      return Math.min(1, dome * azimMod);
    }
    case 'lc_metasurface_satcom': {
      // Liquid-crystal continuous-tuning holographic metasurface satcom: narrow high-gain agile pencil beam
      if (db <= 0) return 0.015 * Math.abs(db);
      const af = evalAiry(angleFromSteer, 12.6);
      return Math.min(1, af * Math.pow(db, 0.62));
    }
    case 'tcm_multiport_mimo': {
      // Characteristic-mode (TCM/CMA) 4-port single-plate MIMO: orthogonal modal pattern diversity over upper hemisphere
      if (db <= -0.08) return 0.03;
      const env = Math.pow(0.5 * (1 + Math.max(-1, db)), 1.35);
      const modalClover = 0.76 + 0.24 * Math.abs(Math.cos(2 * phi));
      return Math.min(1, env * modalClover);
    }
  }
}

/**
 * Generates normalized linear field pattern E(theta) in [0, 1] over 0..360 deg
 * in the antenna's LOCAL coordinate frame where angle = 0 deg is the antenna's primary boresight axis.
 */
export function samplePolarPattern(
  kind: PatternKind,
  plane: 'E' | 'H',
  samples = 360,
  steerAngleDeg = 0
): PolarSample[] {
  const raw: PolarSample[] = [];
  const steerRad = (steerAngleDeg * Math.PI) / 180;

  for (let i = 0; i < samples; i++) {
    const angleDeg = (i * 360) / samples;
    const rad = (angleDeg * Math.PI) / 180;
    const d = wrapAngleRad(rad - steerRad);
    let val = 0;

    switch (kind) {
      case 'dipole':
      case 'folded_dipole': {
        if (plane === 'H') {
          val = 0.88;
        } else {
          const sinT = Math.sin(rad);
          val = Math.abs(sinT) < 1e-5 ? 0 : Math.abs(Math.cos((Math.PI / 2) * Math.cos(rad)) / sinT);
        }
        break;
      }
      case 'vlf_umbrella': {
        if (plane === 'H') {
          val = 0.9;
        } else {
          const cosT = Math.abs(Math.cos(rad));
          const above = Math.sin(rad) >= -0.06 ? 1.0 : 0.14;
          val = Math.pow(cosT, 1.25) * above;
        }
        break;
      }
      case 'gp_monopole': {
        if (plane === 'H') {
          val = 0.88;
        } else {
          const sinT = Math.sin(rad);
          const base = Math.abs(sinT) < 1e-5 ? 0 : Math.abs(Math.cos((Math.PI / 2) * Math.cos(rad)) / sinT);
          const upper = Math.cos(rad) >= -0.25 ? 1.0 : 0.35;
          val = base * upper;
        }
        break;
      }
      case 'magnetic_loop': {
        if (plane === 'E') {
          // Null along 90/270 (loop axis), figure-8 maxima along loop plane 0/180
          val = Math.abs(Math.cos(rad));
        } else {
          val = 0.85;
        }
        break;
      }
      case 'discone': {
        if (plane === 'H') {
          val = 0.9;
        } else {
          const elev = Math.PI / 2 - Math.abs(wrapAngleRad(rad));
          val = Math.pow(Math.max(0, Math.cos(elev - 0.12)), 1.3) * Math.min(1, Math.abs(Math.sin(rad)) * 2.2);
        }
        break;
      }
      case 'yagi': {
        const cosD = Math.cos(d);
        if (cosD > 0) {
          const p = plane === 'E' ? 4.8 : 3.6;
          const main = Math.pow(cosD, p);
          const side = 0.19 * Math.abs(Math.sin(3.2 * d)) * Math.pow(cosD, 0.8);
          val = Math.max(main, side);
        } else {
          val = 0.12 * Math.pow(Math.abs(cosD), 2.2);
        }
        break;
      }
      case 'helix': {
        const cosD = Math.cos(d);
        if (cosD > 0) {
          const p = plane === 'E' ? 6.8 : 6.4;
          const main = Math.pow(cosD, p);
          const side = 0.16 * Math.abs(Math.sin(4.4 * d)) * Math.pow(cosD, 1.3);
          val = Math.max(main, side);
        } else {
          val = 0.05 * Math.pow(Math.abs(cosD), 2);
        }
        break;
      }
      case 'rhombic': {
        if (plane === 'E') {
          const forward = Math.cos(d);
          if (forward > -0.15) {
            const main = Math.pow(Math.max(0, Math.cos(d / 1.15)), 11);
            const side = 0.24 * Math.abs(Math.sin(4.2 * d)) * Math.pow(Math.max(0, Math.cos(d / 1.6)), 2.5);
            val = Math.max(main, side);
          } else {
            val = 0.06 * Math.abs(Math.cos(d));
          }
        } else {
          const elev = wrapAngleRad(rad - (16 * Math.PI) / 180);
          const main = Math.cos(elev) > 0 ? Math.pow(Math.max(0, Math.cos(elev)), 9) : 0.04;
          const secondary =
            Math.cos(rad - (44 * Math.PI) / 180) > 0
              ? 0.25 * Math.pow(Math.max(0, Math.cos(rad - (44 * Math.PI) / 180)), 12)
              : 0;
          val = Math.max(main, secondary);
        }
        break;
      }
      case 'hrs_curtain': {
        const cosD = Math.cos(d);
        if (cosD > 0) {
          const n = plane === 'E' ? 4 : 4;
          val = evalUniformArrayFactor(d, n, 0.52, 0) * Math.pow(cosD, 0.85);
        } else {
          val = 0.04 * Math.abs(cosD);
        }
        break;
      }
      case 'archimedean_spiral': {
        const card = 0.5 * (1 + Math.cos(d));
        val = Math.pow(card, plane === 'E' ? 1.85 : 1.78);
        break;
      }
      case 'vivaldi': {
        const cardioid = 0.5 * (1 + Math.cos(d));
        const expPower = plane === 'E' ? 3.2 : 2.3;
        val = Math.pow(cardioid, expPower) + 0.08 * Math.pow(0.5 * (1 - Math.cos(d)), 2);
        break;
      }
      case 'drgh': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? Math.pow(cosD, plane === 'E' ? 3.8 : 3.0) : 0.04 * Math.abs(cosD);
        break;
      }
      case 'pyramidal_horn': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? Math.pow(cosD, plane === 'E' ? 4.8 : 3.8) : 0.03 * Math.abs(cosD);
        break;
      }
      case 'corrugated_horn': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? Math.pow(cosD, plane === 'E' ? 5.6 : 5.3) : 0.03 * Math.pow(Math.abs(cosD), 2);
        break;
      }
      case 'slotted_waveguide': {
        const cosD = Math.cos(d);
        if (cosD > 0) {
          if (plane === 'E') {
            val = evalUniformArrayFactor(d, 10, 0.54, 0) * Math.pow(cosD, 0.6);
          } else {
            val = Math.pow(cosD, 1.15);
          }
        } else {
          val = 0.03 * Math.abs(cosD);
        }
        break;
      }
      case 'cassegrain': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? evalAiry(d, plane === 'E' ? 14.5 : 14.0) * Math.pow(cosD, 0.6) : 0.025 * Math.abs(cosD);
        break;
      }
      case 'fast_telescope': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? evalAiry(d, plane === 'E' ? 17.0 : 16.5) * Math.pow(cosD, 0.5) : 0.015 * Math.abs(cosD);
        break;
      }
      case 'luneburg_lens': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? evalAiry(d, plane === 'E' ? 11.5 : 11.0) * Math.pow(cosD, 0.7) : 0.03 * Math.abs(cosD);
        break;
      }
      case 'othr_lpda': {
        const card = 0.5 * (1 + Math.cos(d));
        val = Math.pow(card, plane === 'E' ? 4.2 : 3.1) + 0.08 * Math.pow(0.5 * (1 - Math.cos(d)), 2);
        break;
      }
      case 'hfswr': {
        if (plane === 'E') {
          const cosT = Math.abs(Math.cos(rad));
          const aboveSea = Math.sin(rad) >= -0.08 ? 1.0 : 0.28;
          val = Math.pow(cosT, 1.35) * aboveSea;
        } else {
          val = Math.abs(Math.cos(rad - Math.PI / 4)) * 0.85;
        }
        break;
      }
      case 'vhf_radar': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? evalUniformArrayFactor(d, plane === 'E' ? 4 : 5, 0.55, 0) * Math.pow(cosD, 1.1) : 0.05 * Math.pow(Math.abs(cosD), 2);
        break;
      }
      case 'naval_aesa': {
        const forward = Math.cos(rad);
        val = forward > 0 ? evalUniformArrayFactor(rad, 12, 0.5, steerRad) * Math.pow(forward, 0.7) : 0.02 * Math.abs(forward);
        break;
      }
      case 'radar_77g': {
        const cosD = Math.cos(d);
        if (cosD > 0) {
          if (plane === 'E') {
            const main = Math.pow(cosD, 13.5);
            const chebSide = 0.08 * Math.abs(Math.sin(6.0 * d)) * Math.pow(cosD, 1.5);
            val = Math.max(main, chebSide);
          } else {
            val = Math.pow(cosD, 1.2);
          }
        } else {
          val = 0.02 * Math.abs(cosD);
        }
        break;
      }
      case 'gnss_patch': {
        const card = 0.5 * (1 + Math.cos(d));
        val = Math.pow(card, plane === 'E' ? 1.4 : 1.35);
        break;
      }
      case 'me_dipole': {
        const huygens = 0.5 * (1 + Math.cos(d));
        val = Math.pow(huygens, plane === 'E' ? 1.55 : 1.45);
        break;
      }
      case 'leo_phased': {
        const forward = Math.cos(rad);
        val = forward > 0 ? evalUniformArrayFactor(rad, 10, 0.52, steerRad) * Math.pow(forward, 0.75) : 0.02 * Math.abs(forward);
        break;
      }
      case 'massive_mimo': {
        const forward = Math.cos(rad);
        val = forward > 0 ? evalUniformArrayFactor(rad, 8, 0.5, steerRad) * Math.pow(forward, 0.85) : 0.03 * Math.abs(forward);
        break;
      }
      case 'smartphone_mimo': {
        if (plane === 'E') {
          val = 0.76 + 0.2 * Math.cos(2 * rad) + 0.08 * Math.sin(3 * rad);
        } else {
          val = 0.72 + 0.22 * Math.sin(2 * rad) - 0.06 * Math.cos(4 * rad);
        }
        break;
      }
      case 'ris_metasurface': {
        const forward = Math.cos(rad);
        const target = steerAngleDeg === 0 ? (34 * Math.PI) / 180 : steerRad;
        if (forward > 0) {
          const af = evalUniformArrayFactor(rad, 8, 0.45, target);
          const specularResidue = 0.14 * Math.pow(Math.max(0, Math.cos(rad - (24 * Math.PI) / 180)), 18);
          val = Math.max(af * Math.pow(forward, 0.65), specularResidue);
        } else {
          val = 0.02;
        }
        break;
      }
      case 'oam_vortex': {
        const forward = Math.cos(d);
        if (forward > 0) {
          if (plane === 'E') {
            const u = 4.65 * Math.sin(d);
            val = Math.abs(besselJ1(u)) * Math.pow(forward, 0.85);
          } else {
            val = Math.pow(forward, 5.2) * 0.82;
          }
        } else {
          val = 0.02 * Math.abs(forward);
        }
        break;
      }
      case 'lpda_vhf': {
        const card = 0.5 * (1 + Math.cos(d));
        val = Math.pow(card, plane === 'E' ? 3.8 : 2.8) + 0.06 * Math.pow(0.5 * (1 - Math.cos(d)), 2);
        break;
      }
      case 'hog_horn': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? Math.pow(cosD, 11.0) : 0.01 * Math.abs(cosD);
        break;
      }
      case 'cosecant_reflector': {
        const cosD = Math.cos(d);
        if (cosD > 0) {
          if (plane === 'E') {
            const deg = (d * 180) / Math.PI;
            if (deg < -6) val = 0.02;
            else if (deg < 7) val = Math.pow((deg + 6) / 13, 1.4);
            else if (deg <= 56) val = Math.min(1, Math.pow(Math.sin((7 * Math.PI) / 180) / Math.sin((deg * Math.PI) / 180), 0.72));
            else val = 0.03;
          } else {
            val = Math.pow(cosD, 16);
          }
        } else {
          val = 0.02 * Math.abs(cosD);
        }
        break;
      }
      case 'space_mesh_dish': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? evalAiry(d, plane === 'E' ? 14.0 : 13.5) * Math.pow(cosD, 0.55) : 0.02 * Math.abs(cosD);
        break;
      }
      case 'sar_deployable': {
        const cosD = Math.cos(d);
        if (cosD > 0) {
          val = plane === 'E' ? evalUniformArrayFactor(d, 10, 0.52, 0) * Math.pow(cosD, 0.5) : Math.pow(cosD, 1.25);
        } else {
          val = 0.02 * Math.abs(cosD);
        }
        break;
      }
      case 'dielectric_resonator': {
        val = Math.pow(0.5 * (1 + Math.cos(d)), plane === 'E' ? 1.7 : 1.55);
        break;
      }
      case 'tcda_array': {
        const forward = Math.cos(rad);
        val = forward > 0 ? evalUniformArrayFactor(rad, 8, 0.48, steerRad) * Math.pow(forward, 0.6) : 0.02 * Math.abs(forward);
        break;
      }
      case 'rotman_lens': {
        const forward = Math.cos(rad);
        val = forward > 0 ? evalUniformArrayFactor(rad, 8, 0.5, steerRad) * Math.pow(forward, 0.65) : 0.02 * Math.abs(forward);
        break;
      }
      case 'choke_ring_gnss': {
        const cosD = Math.cos(d);
        val = cosD > 0.08 ? Math.pow(cosD, 1.35) : 0.012;
        break;
      }
      case 'holographic_metasurface': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? evalAiry(d, plane === 'E' ? 12.2 : 11.8) * Math.pow(cosD, 0.6) : 0.02 * Math.abs(cosD);
        break;
      }
      case 'thz_lens': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? evalAiry(d, plane === 'E' ? 12.5 : 12.0) * Math.pow(cosD, 0.65) : 0.02 * Math.abs(cosD);
        break;
      }
      case 'sleeve_monopole':
      case 'bowtie_uwb': {
        val = plane === 'H' ? 0.88 : Math.pow(Math.abs(Math.sin(rad)), 1.15);
        break;
      }
      case 'batwing_turnstile': {
        val = plane === 'H' ? 0.86 + 0.05 * Math.cos(4 * rad) : Math.pow(Math.abs(Math.sin(rad)), 1.65);
        break;
      }
      case 'nvis_dipole': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? Math.pow(cosD, 1.45) : 0.015 * Math.abs(cosD);
        break;
      }
      case 'rlsa_slot': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? evalAiry(d, 13.2) * Math.pow(cosD, 0.58) : 0.018 * Math.abs(cosD);
        break;
      }
      case 'corner_reflector': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? Math.pow(cosD, plane === 'E' ? 5.6 : 4.2) : 0.025 * Math.abs(cosD);
        break;
      }
      case 'reflectarray': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? evalAiry(d, 13.0) * Math.pow(cosD, 0.6) : 0.018 * Math.abs(cosD);
        break;
      }
      case 'airborne_slotted': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? evalAiry(d, 14.8) * Math.pow(cosD, 0.55) : 0.012 * Math.abs(cosD);
        break;
      }
      case 'pifa_planar': {
        val = Math.pow(0.5 * (1 + Math.cos(d)), 1.42);
        break;
      }
      case 'butler_matrix': {
        const cosD = Math.cos(rad);
        val =
          cosD > 0
            ? (plane === 'E'
                ? evalUniformArrayFactor(rad, 4, 0.5, steerRad) * Math.pow(cosD, 0.7)
                : Math.pow(cosD, 1.3))
            : 0.025 * Math.abs(cosD);
        break;
      }
      case 'quadrifilar_helix': {
        const cosD = Math.cos(d);
        val = cosD > -0.05 ? Math.min(1, Math.pow(Math.max(0, cosD), 0.38) * (0.76 + 0.24 * Math.abs(Math.sin(d * 1.3)))) : 0.02;
        break;
      }
      case 'fabry_perot_prs': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? evalAiry(d, 10.6) * Math.pow(cosD, 0.62) : 0.02 * Math.abs(cosD);
        break;
      }
      case 'fullwave_quad_loop': {
        val = Math.pow(Math.abs(Math.cos(rad)), 1.65);
        break;
      }
      case 'hf_cage_dipole':
      case 'biconical_emc':
      case 'liquid_metal_dipole': {
        if (plane === 'H') {
          val = 0.88;
        } else {
          const sinT = Math.sin(rad);
          val = Math.abs(sinT) < 1e-5 ? 0 : Math.abs(Math.cos((Math.PI / 2) * Math.cos(rad)) / sinT);
        }
        break;
      }
      case 'dielectric_polyrod': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? Math.max(Math.pow(cosD, 7.2), 0.12 * Math.abs(Math.sin(4.6 * d)) * Math.pow(cosD, 1.4)) : 0.025 * Math.abs(cosD);
        break;
      }
      case 'offset_parabolic': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? evalAiry(d, 13.8) * Math.pow(cosD, 0.58) : 0.015 * Math.abs(cosD);
        break;
      }
      case 'monopulse_four_horn': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? evalAiry(d, 9.4) * Math.pow(cosD, 0.65) : 0.02 * Math.abs(cosD);
        break;
      }
      case 'rectangular_patch': {
        val = Math.pow(0.5 * (1 + Math.cos(d)), plane === 'E' ? 1.55 : 1.48);
        break;
      }
      case 'uslot_patch': {
        val = Math.pow(0.5 * (1 + Math.cos(d)), plane === 'E' ? 1.85 : 1.75);
        break;
      }
      case 'cylindrical_conformal': {
        const forward = Math.cos(rad);
        val = forward > 0 ? evalUniformArrayFactor(rad, 8, 0.5, steerRad) * Math.pow(forward, 0.65) : 0.02 * Math.abs(forward);
        break;
      }
      case 'serpentine_waveguide': {
        const forward = Math.cos(rad);
        val =
          forward > 0
            ? (plane === 'E'
                ? evalUniformArrayFactor(rad, 7, 0.54, steerRad) * Math.pow(forward, 0.65)
                : Math.pow(forward, 1.2))
            : 0.02 * Math.abs(forward);
        break;
      }
      case 'crossed_dipole_45': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? Math.pow(cosD, 2.25) : 0.02 * Math.abs(cosD);
        break;
      }
      case 'hertzian_dipole': {
        val = plane === 'H' ? 0.88 : Math.abs(Math.sin(rad));
        break;
      }
      case 'inverted_v_dipole': {
        if (plane === 'H') {
          val = 0.86;
        } else {
          const sinT = Math.sin(rad);
          const base = Math.abs(sinT) < 1e-5 ? 0 : Math.abs(Math.cos((Math.PI / 2) * Math.cos(rad)) / sinT);
          val = Math.max(base, 0.28 * Math.pow(Math.abs(Math.cos(rad)), 0.9));
        }
        break;
      }
      case 'sinuous_dual_pol': {
        val = Math.pow(0.5 * (1 + Math.cos(d)), 1.85);
        break;
      }
      case 'tem_pulsed_horn': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? Math.pow(cosD, plane === 'E' ? 4.0 : 3.0) : 0.04 * Math.abs(cosD);
        break;
      }
      case 'potter_dual_mode_horn': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? Math.pow(cosD, 6.2) : 0.018 * Math.abs(cosD);
        break;
      }
      case 'siw_slotted_array': {
        const cosD = Math.cos(d);
        val =
          cosD > 0
            ? (plane === 'E' ? evalUniformArrayFactor(d, 6, 0.52, 0) * Math.pow(cosD, 0.55) : Math.pow(cosD, 1.65))
            : 0.02 * Math.abs(cosD);
        break;
      }
      case 'prime_focus_parabolic': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? evalAiry(d, 13.4) * Math.pow(cosD, 0.55) : 0.02 * Math.abs(cosD);
        break;
      }
      case 'awacs_slotted_beam': {
        const cosD = Math.cos(d);
        val =
          cosD > 0
            ? (plane === 'E' ? evalUniformArrayFactor(d, 12, 0.52, 0) * Math.pow(cosD, 0.5) : Math.pow(cosD, 4.2))
            : 0.012 * Math.abs(cosD);
        break;
      }
      case 'microstrip_quasi_yagi': {
        const cosD = Math.cos(d);
        val =
          cosD > 0
            ? Math.max(Math.pow(cosD, plane === 'E' ? 3.8 : 2.8), 0.14 * Math.abs(Math.sin(3.0 * d)) * Math.pow(cosD, 1.0))
            : 0.08 * Math.pow(Math.abs(cosD), 2.0);
        break;
      }
      case 'brick_aesa_subarray': {
        const forward = Math.cos(rad);
        val = forward > 0 ? evalUniformArrayFactor(rad, 8, 0.5, steerRad) * Math.pow(forward, 0.7) : 0.02 * Math.abs(forward);
        break;
      }
      case 'uhf_rfid_antimetal': {
        val = Math.pow(0.5 * (1 + Math.cos(d)), 1.45);
        break;
      }
      case 'textile_embroidered_patch': {
        val = Math.pow(0.5 * (1 + Math.cos(d)), 1.48);
        break;
      }
      case 'fishbone_array': {
        const cosD = Math.cos(d);
        val =
          cosD > 0
            ? Math.max(Math.pow(cosD, plane === 'E' ? 6.2 : 4.8), 0.16 * Math.abs(Math.sin(4.2 * d)) * Math.pow(cosD, 1.3))
            : 0.04 * Math.pow(Math.abs(cosD), 2.0);
        break;
      }
      case 'mf_mast_radiator': {
        if (plane === 'H') {
          val = 0.9;
        } else {
          const sinT = Math.abs(Math.sin(rad));
          const cosT = Math.cos(rad);
          const above = cosT >= -0.05 ? 1.0 : 0.12;
          val = Math.pow(sinT, 2.45) * above;
        }
        break;
      }
      case 'conical_log_spiral': {
        val = Math.pow(0.5 * (1 + Math.cos(d)), 2.25);
        break;
      }
      case 'sectoral_horn': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? Math.pow(cosD, plane === 'E' ? 1.25 : 7.4) : 0.025 * Math.abs(cosD);
        break;
      }
      case 'offset_gregorian': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? evalAiry(d, 15.2) * Math.pow(cosD, 0.55) : 0.012 * Math.abs(cosD);
        break;
      }
      case 'othr_rx_array': {
        const cosD = Math.cos(rad);
        val =
          cosD > 0
            ? (plane === 'E' ? evalUniformArrayFactor(rad, 12, 0.52, steerRad) * Math.pow(cosD, 0.45) : Math.pow(cosD, 1.15))
            : 0.02 * Math.abs(cosD);
        break;
      }
      case 'stacked_patch': {
        val = Math.pow(0.5 * (1 + Math.cos(d)), 1.95);
        break;
      }
      case 'tile_aesa_array': {
        const forward = Math.cos(rad);
        val = forward > 0 ? evalUniformArrayFactor(rad, 8, 0.5, steerRad) * Math.pow(forward, 0.62) : 0.018 * Math.abs(forward);
        break;
      }
      case 'sharkfin_multiband': {
        if (plane === 'H') {
          val = 0.88;
        } else {
          const cosT = Math.cos(rad);
          const above = cosT >= -0.06 ? 1.0 : 0.1;
          val = Math.max(Math.pow(Math.abs(Math.sin(rad)), 1.25), cosT > 0 ? 0.62 * Math.pow(cosT, 1.35) : 0) * above;
        }
        break;
      }
      case 'nfc_ferrite_coil': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? Math.pow(cosD, 1.65) : 0.015 * Math.exp(-3.0 * Math.abs(cosD));
        break;
      }
      case 'ingestible_capsule': {
        val = plane === 'H' ? 0.92 : 0.62 + 0.36 * Math.pow(Math.abs(Math.sin(rad)), 1.15);
        break;
      }
      case 'beverage_wire': {
        const cosD = Math.cos(d);
        val =
          cosD > 0
            ? Math.max(Math.pow(cosD, 7.6), 0.16 * Math.abs(Math.sin(4.4 * d)) * Math.pow(cosD, 1.45))
            : 0.04 * Math.pow(Math.abs(cosD), 2.2);
        break;
      }
      case 'vlf_valley_catenary': {
        if (plane === 'H') {
          val = 0.9;
        } else {
          const sinT = Math.abs(Math.sin(rad));
          const above = Math.cos(rad) >= -0.05 ? 1.0 : 0.12;
          val = Math.pow(sinT, 1.32) * above;
        }
        break;
      }
      case 'cavity_backed_slot': {
        const cosD = Math.cos(d);
        val = cosD > -0.05 ? Math.pow(Math.max(0, cosD), plane === 'E' ? 1.45 : 2.35) : 0.015;
        break;
      }
      case 'cpw_printed_monopole': {
        val = plane === 'H' ? 0.88 : Math.max(0.06, Math.pow(Math.abs(Math.sin(rad)), 1.18));
        break;
      }
      case 'microstrip_grid_array': {
        const cosD = Math.cos(d);
        val = cosD > 0 ? evalAiry(d, 10.4) * Math.pow(cosD, 0.58) : 0.018 * Math.abs(cosD);
        break;
      }
      case 'sparse_aperiodic_array': {
        const forward = Math.cos(rad);
        val = forward > 0 ? evalAiry(d, 13.6) * Math.pow(forward, 0.6) : 0.015 * Math.abs(forward);
        break;
      }
      case 'mmwave_aip_module': {
        const forward = Math.cos(rad);
        val =
          forward > 0
            ? (plane === 'E'
                ? evalUniformArrayFactor(rad, 4, 0.5, steerRad) * Math.pow(forward, 0.55)
                : Math.pow(forward, 1.15))
            : 0.02 * Math.abs(forward);
        break;
      }
      case 'wifi7_ceiling_mimo': {
        val = plane === 'H' ? 0.88 + 0.05 * Math.cos(6 * rad) : Math.max(0.08, Math.pow(Math.abs(Math.sin(rad)), 1.38));
        break;
      }
      case 'smartwatch_bezel_lds': {
        val = Math.pow(0.5 * (1 + Math.cos(d)), 1.15);
        break;
      }
      case 'lc_metasurface_satcom': {
        const forward = Math.cos(rad);
        val = forward > 0 ? evalAiry(d, 12.6) * Math.pow(forward, 0.62) : 0.015 * Math.abs(forward);
        break;
      }
      case 'tcm_multiport_mimo': {
        const env = Math.pow(0.5 * (1 + Math.cos(d)), 1.35);
        val = env * (plane === 'E' ? 0.88 + 0.12 * Math.abs(Math.cos(2 * d)) : 0.82 + 0.18 * Math.abs(Math.sin(2 * d)));
        break;
      }
    }

    raw.push({ angleDeg, normGain: Math.max(0, val) });
  }

  const maxVal = raw.reduce((m, s) => (s.normGain > m ? s.normGain : m), 1e-6);
  if (
    ((kind === 'dipole' ||
      kind === 'hertzian_dipole' ||
      kind === 'inverted_v_dipole' ||
      kind === 'folded_dipole' ||
      kind === 'hf_cage_dipole' ||
      kind === 'biconical_emc' ||
      kind === 'liquid_metal_dipole' ||
      kind === 'gp_monopole' ||
      kind === 'sleeve_monopole' ||
      kind === 'cpw_printed_monopole' ||
      kind === 'batwing_turnstile' ||
      kind === 'bowtie_uwb' ||
      kind === 'vlf_umbrella' ||
      kind === 'vlf_valley_catenary' ||
      kind === 'mf_mast_radiator' ||
      kind === 'sharkfin_multiband' ||
      kind === 'wifi7_ceiling_mimo' ||
      kind === 'discone' ||
      kind === 'magnetic_loop') &&
      plane === 'H') ||
    kind === 'smartphone_mimo' ||
    kind === 'ingestible_capsule'
  ) {
    return raw;
  }
  return raw.map((s) => ({
    angleDeg: s.angleDeg,
    normGain: Math.min(1, s.normGain / maxVal),
  }));
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export interface ProjectedQuad3D {
  points: string;
  fill: string;
  fillOpacity: number;
  stroke: string;
  strokeOpacity: number;
  avgZ: number;
}

export interface ProjectedCurve3D {
  d: string;
  avgZ: number;
}

export interface RadiationMesh3D {
  quads: ProjectedQuad3D[];
  latCurves: ProjectedCurve3D[];
  lonCurves: ProjectedCurve3D[];
  eCutPath: string;
  hCutPath: string;
  boresightTip: { x: number; y: number };
  uAxisTip: { x: number; y: number };
  vAxisTip: { x: number; y: number };
  secondaryWireCurves: string[];
}

export interface RadiationMesh3DOptions {
  cx: number;
  cy: number;
  radius: number;
  boresightAngleDeg: number;
  boresightTiltDeg?: number;
  rollDeg?: number;
  secondaryScanDeg?: number;
  isOverlay?: boolean;
}

/**
 * Projects a true 3D volumetric radiation surface G(theta, phi) onto SVG 2D space
 * with perspective foreshortening, painter-sorted translucent Lambertian shading,
 * 3D latitude/longitude wireframe ribs, and exact E/H principal cuts.
 */
export function sample3DRadiationMesh(
  kind: PatternKind,
  opts: RadiationMesh3DOptions
): RadiationMesh3D {
  const {
    cx,
    cy,
    radius,
    boresightAngleDeg,
    boresightTiltDeg = 20,
    rollDeg = 0,
    secondaryScanDeg,
    isOverlay = true,
  } = opts;

  const alpha = (boresightAngleDeg * Math.PI) / 180;
  const gamma = (boresightTiltDeg * Math.PI) / 180;
  const roll = (rollDeg * Math.PI) / 180;

  // Orthonormal 3D basis (b, u, v) in camera space (+X right, +Y up, +Z toward viewer)
  const b: Vec3 = normalize3({
    x: Math.cos(gamma) * Math.cos(alpha),
    y: Math.cos(gamma) * Math.sin(alpha),
    z: Math.sin(gamma),
  });

  // Reference vector chooses a stable screen-aligned u0 orthogonal to b
  const ref: Vec3 = Math.abs(b.z) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 1, z: 0 };
  const u0 = normalize3(cross3(ref, b));
  const v0 = normalize3(cross3(b, u0));

  const u: Vec3 = {
    x: Math.cos(roll) * u0.x + Math.sin(roll) * v0.x,
    y: Math.cos(roll) * u0.y + Math.sin(roll) * v0.y,
    z: Math.cos(roll) * u0.z + Math.sin(roll) * v0.z,
  };
  const v: Vec3 = {
    x: -Math.sin(roll) * u0.x + Math.cos(roll) * v0.x,
    y: -Math.sin(roll) * u0.y + Math.cos(roll) * v0.y,
    z: -Math.sin(roll) * u0.z + Math.cos(roll) * v0.z,
  };

  const camDist = 520;
  const project = (p: Vec3): { x: number; y: number; z: number } => {
    const scale = camDist / (camDist - p.z);
    return {
      x: cx + p.x * scale,
      y: cy - p.y * scale,
      z: p.z,
    };
  };

  const evalPoint = (theta: number, phi: number, steerRad = 0): Vec3 => {
    const g = eval3DRadiationGain(kind, theta, phi, steerRad);
    const r = g * radius;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const cosP = Math.cos(phi);
    const sinP = Math.sin(phi);
    return {
      x: r * (cosT * b.x + sinT * cosP * u.x + sinT * sinP * v.x),
      y: r * (cosT * b.y + sinT * cosP * u.y + sinT * sinP * v.y),
      z: r * (cosT * b.z + sinT * cosP * u.z + sinT * sinP * v.z),
    };
  };

  // Adaptive resolution: higher resolution for sharp fan blades & Airy pencil shells
  const isFan =
    kind === 'slotted_waveguide' ||
    kind === 'siw_slotted_array' ||
    kind === 'sectoral_horn' ||
    kind === 'othr_rx_array' ||
    kind === 'awacs_slotted_beam' ||
    kind === 'mmwave_aip_module' ||
    kind === 'radar_77g' ||
    kind === 'cosecant_reflector' ||
    kind === 'sar_deployable';
  const isTorus =
    kind === 'dipole' ||
    kind === 'hertzian_dipole' ||
    kind === 'inverted_v_dipole' ||
    kind === 'folded_dipole' ||
    kind === 'fullwave_quad_loop' ||
    kind === 'hf_cage_dipole' ||
    kind === 'biconical_emc' ||
    kind === 'liquid_metal_dipole' ||
    kind === 'gp_monopole' ||
    kind === 'sleeve_monopole' ||
    kind === 'cpw_printed_monopole' ||
    kind === 'batwing_turnstile' ||
    kind === 'bowtie_uwb' ||
    kind === 'vlf_umbrella' ||
    kind === 'vlf_valley_catenary' ||
    kind === 'mf_mast_radiator' ||
    kind === 'sharkfin_multiband' ||
    kind === 'wifi7_ceiling_mimo' ||
    kind === 'ingestible_capsule' ||
    kind === 'discone' ||
    kind === 'hfswr' ||
    kind === 'magnetic_loop' ||
    kind === 'smartphone_mimo';
  const thetaMax = isTorus ? Math.PI : Math.PI * 0.62;
  const nTheta = isFan ? 22 : isTorus ? 18 : 18;
  const nPhi = isFan ? 32 : 24;

  // Build vertex grid in 3D & 2D
  const grid3D: Vec3[][] = [];
  const grid2D: Array<Array<{ x: number; y: number; z: number }>> = [];
  const gainGrid: number[][] = [];

  for (let i = 0; i <= nTheta; i++) {
    // Non-linear theta sampling concentrates detail near the main lobe for pencil/fan beams
    const tNorm = i / nTheta;
    const theta = isTorus ? tNorm * thetaMax : Math.pow(tNorm, isFan ? 1.2 : 1.35) * thetaMax;
    const row3: Vec3[] = [];
    const row2: Array<{ x: number; y: number; z: number }> = [];
    const rowG: number[] = [];
    for (let j = 0; j <= nPhi; j++) {
      const phi = (j / nPhi) * Math.PI * 2;
      const g = eval3DRadiationGain(kind, theta, phi, 0);
      const r = g * radius;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      const p3: Vec3 = {
        x: r * (cosT * b.x + sinT * cosP * u.x + sinT * sinP * v.x),
        y: r * (cosT * b.y + sinT * cosP * u.y + sinT * sinP * v.y),
        z: r * (cosT * b.z + sinT * cosP * u.z + sinT * sinP * v.z),
      };
      row3.push(p3);
      row2.push(project(p3));
      rowG.push(g);
    }
    grid3D.push(row3);
    grid2D.push(row2);
    gainGrid.push(rowG);
  }

  const lightDir = normalize3({ x: -0.35, y: 0.65, z: 0.67 });
  const quads: ProjectedQuad3D[] = [];

  for (let i = 0; i < nTheta; i++) {
    for (let j = 0; j < nPhi; j++) {
      const gAvg =
        (gainGrid[i][j] + gainGrid[i + 1][j] + gainGrid[i + 1][j + 1] + gainGrid[i][j + 1]) * 0.25;
      if (gAvg < 0.035) continue;

      const p00 = grid3D[i][j];
      const p10 = grid3D[i + 1][j];
      const p11 = grid3D[i + 1][j + 1];
      const p01 = grid3D[i][j + 1];

      const nVec = normalize3(cross3(sub3(p10, p00), sub3(p01, p00)));
      const ndotl = Math.abs(dot3(nVec, lightDir));
      const facing = Math.abs(nVec.z); // 1 when facing camera, 0 at glancing silhouette rim

      const q00 = grid2D[i][j];
      const q10 = grid2D[i + 1][j];
      const q11 = grid2D[i + 1][j + 1];
      const q01 = grid2D[i][j + 1];
      const avgZ = (q00.z + q10.z + q11.z + q01.z) * 0.25;

      // Translucent glass-like volumetric shading: brighter luminous cyan on lit crests, deeper archival teal near silhouette edges
      const rim = 1 - facing;
      const baseAlpha = isOverlay ? 0.09 + 0.14 * gAvg + 0.08 * rim : 0.07 + 0.11 * gAvg + 0.06 * rim;
      const fillOpacity = Math.min(isOverlay ? 0.30 : 0.24, baseAlpha);

      const fill =
        ndotl > 0.72
          ? '#38BDF8'
          : ndotl > 0.44
            ? '#0284C7'
            : '#0E5A6D';

      quads.push({
        points: `${q00.x.toFixed(1)},${q00.y.toFixed(1)} ${q10.x.toFixed(1)},${q10.y.toFixed(1)} ${q11.x.toFixed(1)},${q11.y.toFixed(1)} ${q01.x.toFixed(1)},${q01.y.toFixed(1)}`,
        fill,
        fillOpacity: Number(fillOpacity.toFixed(3)),
        stroke: '#0E5A6D',
        strokeOpacity: Number((0.08 + 0.12 * rim).toFixed(3)),
        avgZ,
      });
    }
  }

  // Painter's sort back-to-front
  quads.sort((a, c) => a.avgZ - c.avgZ);

  // Selected 3D latitude & longitude wireframe ribs to convey unmistakable 3D volume
  const latCurves: ProjectedCurve3D[] = [];
  const latStep = Math.max(2, Math.floor(nTheta / 6));
  for (let i = latStep; i < nTheta; i += latStep) {
    let maxG = 0;
    let sumZ = 0;
    const parts: string[] = [];
    for (let j = 0; j <= nPhi; j++) {
      if (gainGrid[i][j] > maxG) maxG = gainGrid[i][j];
      const q = grid2D[i][j];
      sumZ += q.z;
      parts.push(`${j === 0 ? 'M' : 'L'}${q.x.toFixed(1)},${q.y.toFixed(1)}`);
    }
    if (maxG > 0.08) {
      parts.push('Z');
      latCurves.push({ d: parts.join(' '), avgZ: sumZ / (nPhi + 1) });
    }
  }

  const lonCurves: ProjectedCurve3D[] = [];
  const lonStep = Math.max(2, Math.floor(nPhi / 8));
  for (let j = 0; j < nPhi; j += lonStep) {
    let sumZ = 0;
    const parts: string[] = [];
    for (let i = 0; i <= nTheta; i++) {
      const q = grid2D[i][j];
      sumZ += q.z;
      parts.push(`${i === 0 ? 'M' : 'L'}${q.x.toFixed(1)},${q.y.toFixed(1)}`);
    }
    lonCurves.push({ d: parts.join(' '), avgZ: sumZ / (nTheta + 1) });
  }

  // Exact principal E-plane cut (in b-u plane: phi = 0 and phi = pi) & H-plane cut (in b-v plane: phi = pi/2 and 3pi/2)
  const buildPrincipalCut = (phiPos: number, phiNeg: number): string => {
    const steps = 64;
    const cmds: string[] = [];
    for (let k = 0; k < steps * 2; k++) {
      const frac = k / (steps * 2);
      const ang = frac * Math.PI * 2; // 0..2pi around the cut plane
      const theta = ang <= Math.PI ? ang : 2 * Math.PI - ang;
      const phi = ang <= Math.PI ? phiPos : phiNeg;
      const q = project(evalPoint(theta, phi, 0));
      cmds.push(`${k === 0 ? 'M' : 'L'}${q.x.toFixed(1)},${q.y.toFixed(1)}`);
    }
    cmds.push('Z');
    return cmds.join(' ');
  };

  const eCutPath = buildPrincipalCut(0, Math.PI);
  const hCutPath = buildPrincipalCut(Math.PI / 2, (3 * Math.PI) / 2);

  // Optional secondary electronically scanned / multi-feed 3D wireframe beam
  const secondaryWireCurves: string[] = [];
  if (secondaryScanDeg !== undefined) {
    const steerRad = (secondaryScanDeg * Math.PI) / 180;
    // Build 4 longitude ribs + 2 latitude rings for the steered beam
    const sThetaMax = Math.PI * 0.55;
    for (let m = 0; m < 4; m++) {
      const phi = (m * Math.PI) / 2;
      const cmds: string[] = [];
      for (let k = 0; k <= 28; k++) {
        const th = (k / 28) * sThetaMax;
        const q = project(evalPoint(th, phi, steerRad));
        cmds.push(`${k === 0 ? 'M' : 'L'}${q.x.toFixed(1)},${q.y.toFixed(1)}`);
      }
      secondaryWireCurves.push(cmds.join(' '));
    }
    // Outer contour in the steering plane
    const cmds: string[] = [];
    for (let k = 0; k < 72; k++) {
      const ang = (k / 72) * Math.PI * 2;
      const th = ang <= Math.PI ? ang : 2 * Math.PI - ang;
      const phi = ang <= Math.PI ? 0 : Math.PI;
      const q = project(evalPoint(th, phi, steerRad));
      cmds.push(`${k === 0 ? 'M' : 'L'}${q.x.toFixed(1)},${q.y.toFixed(1)}`);
    }
    cmds.push('Z');
    secondaryWireCurves.push(cmds.join(' '));
  }

  const boresightTip = project({
    x: (radius + 14) * b.x,
    y: (radius + 14) * b.y,
    z: (radius + 14) * b.z,
  });
  const uAxisTip = project({
    x: radius * 0.58 * u.x,
    y: radius * 0.58 * u.y,
    z: radius * 0.58 * u.z,
  });
  const vAxisTip = project({
    x: radius * 0.58 * v.x,
    y: radius * 0.58 * v.y,
    z: radius * 0.58 * v.z,
  });

  return {
    quads,
    latCurves,
    lonCurves,
    eCutPath,
    hCutPath,
    boresightTip: { x: boresightTip.x, y: boresightTip.y },
    uAxisTip: { x: uAxisTip.x, y: uAxisTip.y },
    vAxisTip: { x: vAxisTip.x, y: vAxisTip.y },
    secondaryWireCurves,
  };
}

export interface FilterCriteria {
  categoryId: CategoryId | 'all';
  activeTags: string[];
  query: string;
}

export function filterSpecimens(
  specimens: AntennaSpecimen[],
  criteria: FilterCriteria
): AntennaSpecimen[] {
  const q = criteria.query.trim().toLowerCase();

  return specimens.filter((item) => {
    if (criteria.categoryId !== 'all' && item.categoryId !== criteria.categoryId) {
      return false;
    }

    if (criteria.activeTags.length > 0) {
      const hasAll = criteria.activeTags.every((tag) => item.tags.includes(tag));
      if (!hasAll) return false;
    }

    if (q.length > 0) {
      const haystack = [
        item.id,
        item.nameZh,
        item.nameEn,
        item.freqBand,
        item.polarization,
        item.patternShape,
        item.radiationMechanism,
        item.curatorialNote,
        ...item.platforms,
        ...item.tags,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function countSpecimensByTag(specimens: AntennaSpecimen[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const s of specimens) {
    for (const tag of s.tags) {
      counts[tag] = (counts[tag] ?? 0) + 1;
    }
  }
  return counts;
}
