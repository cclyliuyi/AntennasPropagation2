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

export function formatFrequencyMHz(freqMHz: number): string {
  const clean = (v: number) => `${parseFloat(v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 3))}`;
  if (freqMHz >= 1e6) return `${clean(freqMHz / 1e6)} THz`;
  if (freqMHz >= 1e3) return `${clean(freqMHz / 1e3)} GHz`;
  if (freqMHz < 1e-3) return `${clean(freqMHz * 1e6)} Hz`;
  if (freqMHz < 1) return `${clean(freqMHz * 1e3)} kHz`;
  return `${clean(freqMHz)} MHz`;
}

export function formatWavenumberRange(minMHz: number, maxMHz: number): string {
  const kMin = computeWavenumber(minMHz);
  const kMax = computeWavenumber(maxMHz);
  const fmtSingle = (k: number): string => {
    if (k >= 1e5) return `${formatNumberCompact(k / 1e6)} rad/μm`;
    if (k < 1e-5) return `${formatNumberCompact(k * 1e6)} μrad/m`;
    if (k < 0.01) return `${formatNumberCompact(k * 1000)} mrad/m`;
    return `${formatNumberCompact(k)} rad/m`;
  };
  if (minMHz === maxMHz) return fmtSingle(kMax);
  if (kMax / Math.max(kMin, 1e-18) > 1e5) {
    return `${fmtSingle(kMin)} – ${fmtSingle(kMax)}`;
  }
  if (kMax >= 1e5) {
    return `${formatNumberCompact(kMin / 1e6)} – ${formatNumberCompact(kMax / 1e6)} rad/μm`;
  }
  if (kMax < 1e-5) {
    return `${formatNumberCompact(kMin * 1e6)} – ${formatNumberCompact(kMax * 1e6)} μrad/m`;
  }
  if (kMax < 0.01) {
    return `${formatNumberCompact(kMin * 1000)} – ${formatNumberCompact(kMax * 1000)} mrad/m`;
  }
  return `${formatNumberCompact(kMin)} – ${formatNumberCompact(kMax)} rad/m`;
}

export function formatWavelengthRange(minMHz: number, maxMHz: number): string {
  const lMax = computeWavelengthMHzToM(minMHz);
  const lMin = computeWavelengthMHzToM(maxMHz);
  const fmt = (m: number): string => {
    if (m >= 1000) return `${formatNumberCompact(m / 1000)} km`;
    if (m >= 1) return `${formatNumberCompact(m)} m`;
    if (m >= 0.01) return `${formatNumberCompact(m * 100)} cm`;
    if (m >= 0.001) return `${formatNumberCompact(m * 1000)} mm`;
    if (m >= 1e-6) return `${formatNumberCompact(m * 1e6)} μm`;
    return `${formatNumberCompact(m * 1e9)} nm`;
  };
  return minMHz === maxMHz ? fmt(lMin) : `${fmt(lMin)} – ${fmt(lMax)}`;
}

function computeWavelengthMHzToM(freqMHz: number): number {
  return computeWavelengthM(freqMHz);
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
      return Math.abs(sinT);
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
      const afU = evalUniformArrayFactor(Math.asin(du), 2, 0.52);
      const afV = evalUniformArrayFactor(Math.asin(dv), 4, 0.52);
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
      return evalUniformArrayFactor(Math.asin(du), 8, 0.5, steerRad) * Math.pow(db, 0.65);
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
      // Two of the four ideal input states are shown. With half-wave spacing,
      // phase steps ±π/4, ±3π/4 give sin θ = ±1/4, ±3/4.
      if (db <= 0) return 0.025 * Math.abs(db);
      const steer = steerRad || Math.asin(0.25);
      return evalUniformArrayFactor(Math.asin(du), 4, 0.5, steer) * Math.pow(Math.cos(vAngle), 1.5);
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
      // Bottom-centre feed, one-wavelength perimeter. Integrate a cosine current
      // around the four sides (half-side ka = π/4), then remove the radial field.
      const a = Math.PI / 4;
      const sinc = (x: number) => Math.abs(x) < 1e-8 ? 1 : Math.sin(x) / x;
      const scale = a / (2 * Math.sin(a));
      const fx = scale * Math.cos(a * dv) * (sinc(a * (1 - du)) + sinc(a * (1 + du)));
      const fy = scale * Math.sin(a * du) * (sinc(a * (1 - dv)) - sinc(a * (1 + dv)));
      return Math.sqrt(Math.max(0, fx * fx + fy * fy - (du * fx + dv * fy) ** 2));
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
      const af = evalUniformArrayFactor(Math.asin(Math.max(-1, Math.min(1, du))), 10, 0.52);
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
    case 'nfc_ferrite_coil':
      throw new RangeError('NFC coupling is represented by a near-field flux diagram, not a far-field lobe.');
    case 'ingestible_capsule': {
      // 403 MHz MICS conformal capsule endoscopy antenna: near-isotropic / quasi-omni coverage resilient to GI tumbling
      const quasiIso = 0.62 + 0.36 * Math.pow(Math.abs(sinT), 1.15) + 0.02 * Math.cos(2 * phi) * sinT;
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
      const af = evalUniformArrayFactor(Math.asin(du), 4, 0.5, steerRad);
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
      const azimMod = 1 - 0.24 * dv * dv;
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
      const modalClover = 1 - 0.24 * sinT * (1 - Math.abs(Math.cos(2 * phi)));
      return Math.min(1, env * modalClover);
    }
    case 'ferrite_rod_loopstick': {
      // High-permeability ferrite-core magnetic dipole along rod axis `b`:
      // Pure |sin(theta)| donut perpendicular to rod axis, strict deep direction-finding nulls at rod ends (theta = 0, pi).
      if (Math.abs(sinT) < 1e-5) return 0;
      return Math.abs(sinT);
    }
    case 'rydberg_atom_antenna': {
      // Metal-free Rydberg vapor cell E-field sensor: broadband non-resonant quasi-isotropic reception
      // with smooth optical-polarization dipole weighting along the laser polarization plane.
      return Math.min(1, Math.sqrt(0.36 + 0.64 * sinT * sinT));
    }
    case 'piezoelectric_me_antenna': {
      // Acoustically actuated magnetoelectric MEMS resonator (l ~ lambda_0/1000):
      // Electrically small dipole torus around resonator axis with subtle Rogers ground-plane upper bias.
      if (Math.abs(sinT) < 1e-5) return 0.04;
      const upperBias = 0.78 + 0.22 * Math.max(0, du);
      return Math.min(1, Math.abs(sinT) * upperBias);
    }
    case 'normal_mode_helix': {
      // Electrically small normal-mode helix (C << lambda) along `b`:
      // Classic |sin(theta)| omnidirectional horizontal donut, strict nulls along whip axis.
      if (Math.abs(sinT) < 1e-5) return 0;
      return Math.min(1, Math.abs(sinT));
    }
    case 'cloverleaf_cp': {
      // 3-lobe 45-deg tilted cloverleaf circularly polarized omni antenna along `b`:
      // Smooth 360-deg horizontal CP donut with subtle 3-lobe azimuthal ripple and strict axial nulls.
      if (Math.abs(sinT) < 1e-5) return 0;
      const triRipple = 0.95 + 0.05 * Math.cos(3 * phi);
      return Math.min(1, Math.pow(Math.abs(sinT), 1.12) * triRipple);
    }
    case 'plasma_column_antenna': {
      // Ionized plasma column monopole over circular aluminum ground disk along `b`:
      // Omnidirectional horizontal hemi-torus above ground disk, strict zenith null.
      if (Math.abs(sinT) < 1e-5) return 0;
      const base = Math.abs(Math.cos((Math.PI / 2) * cosT) / sinT);
      const aboveGround = cosT >= -0.08 ? 1.0 : 0.16 + 0.84 * Math.max(0, (cosT + 0.65) / 0.57);
      return Math.min(1, base * aboveGround);
    }
    case 'adcock_df_array': {
      // Paired vertical Adcock DF difference array: strict zenith null along vertical axis `b`,
      // sharp figure-8 azimuthal DF pattern |cos(phi)| * |sin(theta)| with razor-sharp orthogonal nulls.
      if (Math.abs(sinT) < 1e-5) return 0;
      const elev = Math.pow(Math.abs(sinT), 1.15);
      const azimDiff = Math.abs(Math.cos(phi));
      return Math.min(1, elev * azimDiff);
    }
    case 'transmitarray_lens': {
      // Unblocked planar microstrip transmitarray lens: sharp collimated Airy pencil beam emerging forward.
      if (db <= 0) return 0.015 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 13.0);
      return Math.min(1, airy * Math.pow(db, 0.58));
    }
    case 'inflatable_space_dish': {
      // Inflatable deployable spaceborne parabolic reflector dish: high-gain Airy pencil beam.
      if (db <= 0) return 0.016 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 13.8);
      return Math.min(1, airy * Math.pow(db, 0.56));
    }
    case 'fluid_movable_antenna': {
      // 6G Movable / Fluid Antenna patch element: broadside patch beam reconfigurable across spatial positions.
      if (db <= -0.1) return 0.025;
      const cosAng = Math.max(-1, Math.min(1, cosSteered));
      return Math.pow(0.5 * (1 + cosAng), 1.55) * Math.pow(Math.max(0, db), 0.35);
    }
    case 'graphene_thz_plasmonic': {
      // Gate-tunable THz bowtie-graphene plasmonic dipole on Si/SiO2 wafer:
      // Electrically compact dipole torus around bowtie axis with mild substrate directional bias.
      if (Math.abs(sinT) < 1e-5) return 0.03;
      const subBias = 0.80 + 0.20 * Math.max(0, du);
      return Math.min(1, Math.abs(sinT) * subBias);
    }
    case 'amc_metamaterial_antenna': {
      // Ultra-low-profile (lambda/30) meander dipole over 0-deg reflection-phase AMC mushroom metasurface:
      // Constructive in-phase reflection yields unidirectional upper-hemisphere broadside dome.
      if (db <= -0.06) return 0.018;
      return Math.pow(0.5 * (1 + Math.max(-1, db)), 1.65);
    }
    case 'babinet_halfwave_slot': {
      // Babinet complementary vertical half-wave slot in brass sheet:
      // Dual of vertical half-wave dipole — strict axial nulls along slot axis `b`,
      // bidirectional horizontal torus radiating equally front & back with horizontal E-field.
      if (Math.abs(sinT) < 1e-5) return 0;
      return Math.min(1, Math.abs(Math.cos((Math.PI / 2) * cosT) / sinT));
    }
    case 'goubau_leaky_cable': {
      // Periodic slotted leaky coaxial cable along axis `b`:
      // Cylindrical 360-deg radial leaky-wave sleeve tilted slightly forward by traveling-wave progression, strict axial nulls.
      if (Math.abs(sinT) < 1e-5) return 0;
      const leakyLobe = Math.pow(Math.max(0, Math.sin(theta + 0.14)), 1.55);
      return Math.min(1, leakyLobe * Math.min(1, Math.abs(sinT) * 2.0));
    }
    case 'fresnel_zone_plate': {
      // Grooved quarter-wave stepped dielectric Fresnel Zone Plate lens:
      // Unblocked flat-lens Airy pencil beam emerging forward along optical axis `b`.
      if (db <= 0) return 0.018 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 12.6);
      return Math.min(1, airy * Math.pow(db, 0.58));
    }
    case 'time_modulated_array': {
      // 8-element 4D Time-Modulated Array (TMA):
      // Time-switched pulse duration tapering synthesizes ultra-low-sidelobe fundamental beam along horizontal row `u`
      // while harmonic sideband steers a simultaneous agile beam (`steerRad`).
      if (db <= 0) return 0.018 * Math.abs(db);
      const afAz = evalUniformArrayFactor(Math.asin(Math.max(-1, Math.min(1, du))), 8, 0.5, steerRad);
      // Taper sidelobe envelope slightly to reflect time-modulation amplitude weighting
      const taperedAz = Math.pow(afAz, 1.15);
      const elevBroad = Math.pow(Math.max(0, Math.cos(vAngle * 0.78)), 1.15) * Math.pow(db, 0.35);
      return Math.min(1, taperedAz * elevBroad);
    }
    case 'transparent_glass_antenna': {
      // Optically transparent silver-micromesh / ITO coplanar glass antenna without opaque metal backplane:
      // Bidirectional broadside radiation normal to glass pane (stronger outward, mild inward cabin lobe).
      const sideWeight = db >= 0 ? 1.0 : 0.72;
      const lobe = Math.pow(Math.abs(db), 1.45) * sideWeight;
      return Math.min(1, Math.max(lobe, 0.14 * Math.pow(Math.abs(sinT), 1.2)));
    }
    case 'photoconductive_silicon_antenna': {
      // Laser-illuminated photoconductive silicon-switch reconfigurable patch over ground plane:
      // Unidirectional broadside lobe with pure optical pattern/frequency reconfigurability.
      if (db <= -0.08) return 0.02;
      const cosAng = Math.max(-1, Math.min(1, cosSteered));
      return Math.pow(0.5 * (1 + cosAng), 1.65) * Math.pow(Math.max(0, db), 0.35);
    }
    case 'elf_towed_buoy_wire': {
      // Submerged submarine ELF/VLF towed buoyant electrode wire receiving refracted TM seawater E-field:
      // Induced voltage V ~ |E_h · L| = |cos(theta)| -> figure-8 directional reception along tow cable axis `b`,
      // with strict broadside null when sailing perpendicular to the shore transmitter (theta = pi/2).
      return Math.min(1, Math.pow(Math.abs(cosT), 1.15));
    }
    case 'bioresorbable_transient_antenna': {
      // Subcutaneous bioresorbable Mg planar spiral-meander implantable medical antenna:
      // Outward-biased broadside radiation toward external skin reader with attenuated deep-tissue back lobe.
      const sideWeight = db >= 0 ? 1.0 : 0.42;
      const broadside = Math.pow(Math.abs(db), 1.25) * sideWeight;
      return Math.min(1, Math.max(broadside, 0.24 * Math.pow(Math.abs(sinT), 1.1)));
    }
    case 'airborne_blade_antenna': {
      // Swept aerodynamic VHF/UHF aviation blade monopole over metallic aircraft fuselage skin:
      // Zenith null along blade axis `b`, 360-deg azimuthal horizon coverage with fuselage shadowing below.
      if (Math.abs(sinT) < 1e-5) return 0;
      const mono = Math.abs(Math.sin(theta));
      const groundShield = cosT >= 0 ? 1.0 : Math.pow(Math.max(0, 1 + cosT), 1.35) * 0.28;
      return Math.min(1, mono * groundShield);
    }
    case 'collinear_coaxial_omni': {
      // 5-element half-wave Coaxial Collinear (CoCo) high-gain fiberglass omni array along axis `b`:
      // 360-deg uniform horizontal ring with strongly compressed vertical elevation pancake beam and minor vertical sidelobes.
      if (Math.abs(sinT) < 1e-5) return 0;
      const elem = Math.abs(Math.cos((Math.PI / 2) * cosT) / sinT);
      const af = evalUniformArrayFactor(Math.asin(Math.max(-1, Math.min(1, cosT))), 5, 0.52, 0);
      return Math.min(1, elem * af);
    }
    case 'short_backfire_antenna': {
      // Ehrenspeck Short Backfire Antenna (SBA): resonant open cavity between main dish (~2lambda) & sub-reflector (~0.5lambda)
      // High-efficiency compact directional beam (~14–16 dBi, ~32 deg HPBW) with deep rim-shielded backlobe suppression.
      if (db <= 0) return 0.018 * Math.abs(db);
      const airy = evalAiry(theta, 5.2);
      return Math.min(1, airy * Math.pow(db, 0.45));
    }
    case 'wullenweber_cdaa_array': {
      // Wullenweber CDAA ('Elephant Cage'): active ~120-deg circular sector backed by cylindrical lattice reflector screen
      // Forms sharp horizontally steered HF azimuth beam (`steerRad`) with strong back-screen rejection and moderate elevation width.
      if (db <= 0) return 0.025 * Math.abs(db);
      const azAng = Math.asin(Math.max(-1, Math.min(1, du)));
      const afAz = evalUniformArrayFactor(azAng, 10, 0.5, steerRad);
      const elevEnv = Math.pow(Math.max(0, Math.cos(vAngle * 1.15)), 1.35) * Math.pow(db, 0.42);
      return Math.min(1, Math.pow(afAz, 1.08) * elevEnv);
    }
    case 'hyperbolic_dielectric_lens': {
      // Solid plano-convex hyperbolic PTFE dielectric lens collimating conical horn spherical wave:
      // Clean unblocked high-gain Airy pencil beam along optical axis `b`.
      if (db <= 0) return 0.015 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 11.4);
      return Math.min(1, airy * Math.pow(db, 0.55));
    }
    case 'oewg_nearfield_probe': {
      // Open-Ended Rectangular Waveguide (OEWG, WR-90) TE10 near-field metrology probe with absorber collar:
      // Smooth wide predictable forward hemisphere lobe with deeply suppressed backlobe behind pyramidal absorber collar.
      if (db <= -0.05) return 0.015;
      const eFactor = Math.pow(0.5 * (1 + Math.max(-1, db)), 1.05);
      const hFactor = Math.pow(Math.max(0, Math.cos(uAngle * 0.72)), 1.15);
      const vFactor = Math.pow(Math.max(0, Math.cos(vAngle * 0.52)), 0.9);
      return Math.min(1, eFactor * hFactor * vFactor);
    }
    case 'microwave_rectenna': {
      // Microstrip patch + Schottky rectifier rectenna over full ground plane:
      // Clean unidirectional broadside reception hemisphere with zero rear pickup through ground plane.
      if (db <= -0.05) return 0.015;
      return Math.pow(0.5 * (1 + Math.max(-1, db)), 1.68);
    }
    case 'sierpinski_fractal': {
      // 3-iteration Sierpinski gasket self-similar vertical monopole over circular aluminum ground plane:
      // Strict zenith null along axis `b`, 360-deg omnidirectional horizon ring across multiple log-spaced bands.
      if (Math.abs(sinT) < 1e-5) return 0;
      const mono = Math.abs(Math.sin(theta));
      const groundShield = cosT >= 0 ? 1.0 : Math.pow(Math.max(0, 1 + cosT), 1.4) * 0.24;
      return Math.min(1, mono * groundShield);
    }
    case 'crlh_leaky_wave': {
      // 10-cell Composite Right/Left-Handed (CRLH) metamaterial continuous-scanning leaky-wave antenna:
      // Narrow frequency-scanned fan beam along longitudinal axis `u` scanning continuously from backfire (LH) through broadside (beta=0) to endfire (RH).
      if (db <= -0.04) return 0.018;
      const scanAng = Math.asin(Math.max(-1, Math.min(1, du)));
      const af = evalUniformArrayFactor(scanAng, 10, 0.48, steerRad);
      const transFan = Math.pow(Math.max(0, Math.cos(vAngle * 0.72)), 0.95) * Math.pow(Math.max(0, db), 0.28);
      return Math.min(1, af * transFan);
    }
    case 'triaxial_emc_probe': {
      // Triaxial isotropic E-field EMC probe (3 mutually orthogonal 54.7-deg dipoles combined via RSS):
      // Near-ideal 3D isotropic sphere (<= +/-0.4 dB ripple) with subtle 3-fold symmetry around probe shaft.
      const ripple = 0.96 + 0.03 * Math.cos(3 * phi) * sinT * sinT + 0.01 * cosT * cosT;
      return Math.min(1, Math.max(0.92, ripple));
    }
    case 'ameba_mechanical_antenna': {
      // DARPA AMEBA rotating diametrically-magnetized NdFeB permanent magnet (circularly rotating magnetic dipole):
      // Superposition of quadrature orthogonal dipoles in u-v plane -> F(theta) = sqrt((1 + cos^2(theta))/2):
      // Peak (1.0, circularly polarized) along spin shaft `b`, 0.707 (linearly polarized) in equatorial plane, zero blind nulls.
      return Math.sqrt(0.5 * (1 + cosT * cosT));
    }
    case 'stfp_coding_metasurface': {
      // Cui Tiejun group 8x8 Space-Time-Frequency-Polarization (STFP) digital coding metasurface:
      // High-gain agile pencil beam capable of simultaneous fundamental + harmonic sideband beam steering (`steerRad`)
      // across orthogonal X/Y polarizations with deep metallic-ground back shielding.
      if (db <= 0) return 0.018 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 9.8);
      return Math.min(1, airy * Math.pow(db, 0.58));
    }
    case 'cma_wideband_metasurface': {
      // Fenghan Lin & Zhi Ning Chen Characteristic Mode Analysis (CMA) 4x4 low-profile wideband metasurface antenna:
      // Co-excited quasi-TM10 and antiphase quasi-TM20/slot modes form a symmetric, stable ~9.5 dBi broadside beam
      // with deep full-ground-plane rear suppression.
      if (db <= -0.05) return 0.018;
      return Math.min(1, Math.pow(Math.max(0, db), 2.35));
    }
    case 'optical_nano_yagi': {
      // 5-element gold nanorod optical Yagi-Uda plasmonic nanoantenna on quartz (1 reflector + 1 QD feed + 3 directors):
      // Strong unidirectional optical end-fire beam toward directors (db > 0, F/B > 12 dB) with minimal reflector back lobe.
      if (db > 0) {
        const p = 4.6 * cosP * cosP + 3.6 * sinP * sinP;
        const main = Math.pow(db, p);
        const side = 0.14 * Math.abs(Math.sin(3.2 * theta)) * Math.pow(db, 1.0);
        return Math.min(1, Math.max(main, side));
      }
      return 0.08 * Math.pow(Math.abs(db), 2.2);
    }
    case 'hts_superconducting_antenna': {
      // 77 K YBCO high-temperature superconducting cryogenic electrically small spiral-meander in vacuum Dewar:
      // Cryogenic zero-loss radiation emerges upward through circular sapphire RF window with metallic cryostat shielding below.
      if (db <= -0.04) return 0.014;
      return Math.min(1, Math.pow(0.5 * (1 + Math.max(-1, db)), 1.62));
    }
    case 'seawater_column_antenna': {
      // Vertical saline seawater column liquid monopole over circular brushed aluminum ground disk:
      // Strict zenith null along water column axis `b`, 360-deg omnidirectional horizontal hemi-torus above ground disk.
      if (Math.abs(sinT) < 1e-5) return 0;
      const mono = Math.abs(Math.cos((Math.PI / 2) * cosT) / sinT);
      const groundShield = cosT >= 0 ? 1.0 : Math.pow(Math.max(0, 1 + cosT), 1.45) * 0.22;
      return Math.min(1, mono * groundShield);
    }
    case 'bec_matterwave_antenna': {
      // 5th-state-of-matter 87Rb Bose-Einstein Condensate (BEC) atom-chip quantum microwave/RF matter-wave antenna:
      // Coherent macroscopic hyperfine spin-projection reception (sigma+/- transverse peak 1.0, pi quantization axis 0.76),
      // zero metallic scatterers and zero blind nulls in 4-pi space.
      return Math.min(1, Math.sqrt(0.58 + 0.42 * sinT * sinT));
    }
    case 'dna_origami_nanoantenna': {
      // DNA origami gold-nanoparticle dimer optical nanoantenna:
      // Coupled plasmonic gap dipole moment oscillates along the inter-particle dimer axis `b`,
      // radiating a clean optical dipole torus |sin(theta)| perpendicular to the dimer axis with strict axial nulls.
      if (Math.abs(sinT) < 1e-5) return 0;
      return Math.abs(sinT);
    }
    case 'lh2_molecular_antenna': {
      // Photosynthetic Light-Harvesting Complex II (LH2) 9-fold B800/B850 molecular ring antenna:
      // Degenerate circularly symmetric k=+/-1 Frenkel exciton transition dipoles in the ring plane yield
      // F(theta) = sqrt((1 + cos^2(theta))/2) — peaking normal to the membrane ring to capture overhead photons with zero blind nulls.
      return Math.sqrt(0.5 * (1 + cosT * cosT));
    }
    case 'origami_reconfigurable_antenna': {
      // Kresling/accordion foldable paper-and-copper-tape origami helical spring over circular aluminum ground plane:
      // Circularly polarized axial-mode end-fire beam emerging upward along the origami tower axis `b`, deep ground back rejection.
      if (db <= 0) return 0.025 * Math.abs(db);
      const main = Math.pow(db, 5.8);
      const side = 0.14 * Math.abs(Math.sin(4.0 * theta)) * Math.pow(db, 1.25);
      return Math.min(1, Math.max(main, side));
    }
    case 'topological_valley_antenna': {
      // Microwave Valley Photonic Crystal (VPC) Z-bend topological edge-state waveguide feeding a flared end-fire aperture:
      // Backscattering-immune unidirectional end-fire beam emerging cleanly out of the flared aperture (db > 0, F/B > 18 dB).
      if (db <= 0) return 0.03 * Math.pow(Math.abs(db), 2.0);
      const eFac = Math.pow(Math.max(0, Math.cos(uAngle)), 5.0);
      const hFac = Math.pow(Math.max(0, Math.cos(vAngle)), 4.2);
      const side = 0.11 * Math.abs(Math.sin(3.6 * theta)) * Math.pow(db, 1.3);
      return Math.min(1, Math.max(eFac * hFac * Math.pow(db, 0.45), side));
    }
    case 'photonic_time_crystal': {
      // Wang & Tretyakov 2D varactor-modulated metasurface Photonic Time Crystal (f_m = 2 f_s):
      // Momentum-bandgap parametric amplification radiates both a forward amplified leaky wave (+32 deg when steerRad=0)
      // and a phase-conjugated time-reversed backward wave (when steerRad < 0) above the grounded PCB slab.
      if (db <= 0) return 0.016 * Math.abs(db);
      const targetRad = steerRad === 0 ? (32 * Math.PI) / 180 : steerRad;
      const cosTgt = db * Math.cos(targetRad) + du * Math.sin(targetRad);
      const ang = Math.acos(Math.max(-1, Math.min(1, cosTgt)));
      const main = evalAiry(ang, 7.6) * Math.pow(db, 0.52);
      const elevEnv = Math.pow(Math.max(0, Math.cos(vAngle * 0.85)), 1.2);
      return Math.min(1, main * elevEnv);
    }
    case 'dynamic_metasurface_aperture': {
      // David Smith / Duke Univ. K-band waveguide-fed cELC PIN-diode Dynamic Metasurface Aperture (DMA):
      // Electronic switching of cELC iris masks produces rich, diverse multi-lobe pseudo-random speckle radiation patterns
      // across the upper hemisphere for lensless single-port computational microwave imaging.
      if (db <= -0.02) return 0.015;
      const maskShift = steerRad === 0 ? 0 : 0.24;
      const peaks = [
        { ang: -0.78 + maskShift, w: 0.74, s: 0.14 },
        { ang: -0.34 + maskShift, w: 0.88, s: 0.13 },
        { ang: 0.08 + maskShift * 0.7, w: 1.0, s: 0.12 },
        { ang: 0.46 - maskShift * 0.6, w: 0.92, s: 0.13 },
        { ang: 0.84 - maskShift * 0.8, w: 0.72, s: 0.14 },
      ];
      let speckle = 0.16;
      for (const pk of peaks) {
        const d = (uAngle - pk.ang) / pk.s;
        speckle = Math.max(speckle, pk.w * Math.exp(-0.5 * d * d));
      }
      const transEnv = Math.pow(Math.max(0, Math.cos(vAngle * 0.75)), 1.05) * Math.pow(Math.max(0, db), 0.3);
      return Math.min(1, speckle * transEnv);
    }
    case 'levitated_nanoparticle_antenna': {
      // Zhejiang Univ. / Zhejiang Lab optically levitated charged silica nanoparticle LF receiving antenna (Fu & Hu, PhotoniX 2025):
      // 3-axis optical-trap mechanical resonator responds via F = qE to all 3 orthogonal E-field components (x, y perpendicular to vertical laser beam z
      // exhibit stronger transverse sensitivity, while z remains within an order of magnitude) -> omnidirectional 3D vector receiving shell with zero nulls.
      return Math.min(1, Math.sqrt(0.46 + 0.54 * sinT * sinT));
    }
    case 'sqif_superconducting_antenna': {
      // High-Tc YBCO Superconducting Quantum Interference Filter (SQIF) array (Thales / CNRS / ESPCI, arXiv:1901.08786):
      // 300-SQUID series meander of incommensurate loops acts as an electrically small (lambda/40 - lambda/1000) magnetic-flux sensor
      // sensitive to B_n perpendicular to the sapphire chip plane -> grazing/in-plane magnetic-loop hemi-torus (|sin(theta)|) shielded below by gold cryogenic carrier.
      if (Math.abs(sinT) < 1e-5) return 0;
      const carrierShield = cosT >= -0.05 ? 1.0 : 0.14 * Math.pow(Math.max(0, 1 + cosT), 1.4);
      return Math.min(1, Math.abs(sinT) * carrierShield);
    }
    case 'diamond_nv_microwave_antenna': {
      // Room-temperature CVD diamond NV-center solid-state quantum microwave antenna (TU Dortmund, arXiv:2301.03911):
      // Planar copper Omega-loop concentrates RF magnetic field onto 4 tetrahedral [111] NV spin axes inside the diamond chip,
      // yielding a broad, null-free upper-hemisphere quantum vector reception dome shielded underneath by the copper fixture.
      if (db <= -0.06) return 0.02;
      const dome = Math.pow(0.5 * (1 + Math.max(-1, db)), 1.25);
      const nv4Fold = 0.94 + 0.06 * Math.cos(4 * phi) * sinT;
      return Math.min(1, dome * nv4Fold);
    }
    case 'yig_magnonic_spinwave_antenna': {
      // YIG thin-film magnonic / spin-wave CPW micro-antenna in Damon-Eshbach geometry (k perp H):
      // Magnetostatic surface spin waves propagate strongly non-reciprocally toward +u above the YIG film while reverse excitation is suppressed;
      // metallic gold carrier shields the underside.
      if (db <= -0.05) return 0.02;
      const targetRad = steerRad === 0 ? (28 * Math.PI) / 180 : steerRad;
      const cosTgt = db * Math.cos(targetRad) + du * Math.sin(targetRad);
      const ang = Math.acos(Math.max(-1, Math.min(1, cosTgt)));
      const main = evalAiry(ang, 6.2) * Math.pow(Math.max(0, db), 0.42);
      const transEnv = Math.pow(Math.max(0, Math.cos(vAngle * 0.85)), 1.15);
      return Math.min(1, main * transEnv);
    }
    case 'nonreciprocal_spatiotemporal_antenna': {
      // Taravati & Caloz magnet-free space-time modulated leaky-wave mixer-duplexer-antenna (IEEE TAP 2017 / arXiv:1606.01879):
      // Traveling permittivity wave along 39 varactor-loaded strip breaks Lorentz reciprocity without magnets:
      // TX up-converted leaky wave radiates at -24 deg (steerRad=0) while non-reciprocal RX reception isolates toward +28 deg (secondary overlay).
      if (db <= 0) return 0.015 * Math.abs(db);
      const targetRad = steerRad === 0 ? (-24 * Math.PI) / 180 : steerRad;
      const cosTgt = db * Math.cos(targetRad) + du * Math.sin(targetRad);
      const ang = Math.acos(Math.max(-1, Math.min(1, cosTgt)));
      const main = evalAiry(ang, 8.2) * Math.pow(db, 0.45);
      const transEnv = Math.pow(Math.max(0, Math.cos(vAngle * 0.85)), 1.1);
      return Math.min(1, main * transEnv);
    }
    case 'diffractive_ai_metasurface_antenna': {
      // Ozcan / Cui 5-layer cascaded Diffractive Deep Neural Network (D2NN) & Programmable AI Metasurface computing antenna (Science 2018 / Nat. Electron. 2022):
      // Multi-layer phase/amplitude diffraction focuses incoming waves onto class-specific output focal pixels at the speed of light.
      if (db <= 0) return 0.014 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 10.6);
      return Math.min(1, airy * Math.pow(Math.max(0, db), 0.5));
    }
    case 'pinching_waveguide_antenna': {
      // NTT DOCOMO / Ding & Poor 6G Pinching-Antenna dielectric waveguide system (arXiv:2501.10753):
      // Clip-on dielectric pinching clamps perturb evanescent fields on the PTFE waveguide to leak localized LoS beams straight toward users;
      // sliding clamps along the dielectric rod dynamically relocates coverage (secondary overlay).
      if (db <= 0) return 0.02 * Math.abs(db);
      const targetRad = steerRad === 0 ? (-16 * Math.PI) / 180 : steerRad;
      const cosTgt = db * Math.cos(targetRad) + du * Math.sin(targetRad);
      const ang = Math.acos(Math.max(-1, Math.min(1, cosTgt)));
      const main = evalAiry(ang, 6.8) * Math.pow(db, 0.45);
      const transEnv = Math.pow(Math.max(0, Math.cos(vAngle * 0.85)), 1.1);
      return Math.min(1, main * transEnv);
    }
    case 'silicon_photonics_opa': {
      // Phare & Lipson (Columbia) / Sun & Watts (MIT) 64-channel lambda/2-pitch (775 nm at 1550 nm) Silicon Photonics Optical Phased Array:
      // Grating-lobe-free 180-deg solid-state optical beam steering with ultra-narrow 1.6-deg diffraction-limited pencil beam (evalAiry k=13.6).
      if (db <= 0) return 0.014 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 13.6);
      const elemEnv = Math.pow(Math.max(0, db), 0.55);
      return Math.min(1, airy * elemEnv);
    }
    case 'tfln_electro_optic_antenna': {
      // Gaier, Loncar & Benea-Chelmus (EPFL / Harvard 2025, arXiv:2505.04585) All-Optical TFLN Wireless Electro-Optic Receiver Antenna:
      // On-chip 400 um gold resonant dipole over hyper-hemispherical silicon dome lens collimates 82-380 GHz mmWave/THz reception normal to the chip.
      if (db <= 0) return 0.02 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 5.8);
      return Math.min(1, airy * Math.pow(db, 0.52));
    }
    case 'silicon_kerker_nanoantenna': {
      // Fu, Kuznetsov, Miroshnichenko & Luk'yanchuk (Nature Communications 2013) All-Dielectric Silicon Mie/Kerker Nanoantenna:
      // 1st Kerker condition (steerRad = 0, a1 = b1 at ~660 nm): zero backward scattering unidirectional Huygens cardioid ((1 + cosT)/2)^1.35.
      // 2nd Kerker condition (steerRad != 0, anti-phase ED/MD at ~564 nm): backward-scattering regime ((1 + cosSteered)/2)^1.35.
      const cosRef = steerRad === 0 ? cosT : cosSteered;
      return Math.pow(0.5 * (1 + Math.max(-1, Math.min(1, cosRef))), 1.35);
    }
    case 'hbn_hyperbolic_polariton_antenna': {
      // Giles, Dai, Caldwell & Basov (NRL/UCSD/Columbia, arXiv:1604.07251) hBN Hyperbolic Phonon Polariton Mid-IR Nanocone Array:
      // Type-II Reststrahlen hyperbolic dispersion confines volume polaritons along conical angle theta_H (~42 deg) above the dark silicon wafer.
      if (db <= 0) return 0.015 * Math.abs(db);
      const coneAngle = (42 * Math.PI) / 180;
      const coneLobe = Math.exp(-Math.pow((theta - coneAngle) / 0.32, 2));
      const axialDipole = 0.40 * Math.pow(db, 2.0);
      const azim4 = 0.96 + 0.04 * Math.cos(4 * phi) * sinT;
      return Math.min(1, Math.max(coneLobe, axialDipole) * Math.pow(db, 0.14) * azim4 * 1.045);
    }
    case 'laser_filament_plasma_antenna': {
      // Brelet, Houard & Mysyrowicz / Babusis & Shashurin (arXiv:2405.04643) Femtosecond Laser-Filamentation Virtual Air Plasma Antenna:
      // Linear atmospheric ionized plasma filament radiates an omnidirectional RF torus perpendicular to laser axis `b`, with strict axial nulls and subtle forward traveling-wave skew.
      if (Math.abs(sinT) < 1e-5) return 0;
      const dipoleBase = Math.abs(Math.cos((Math.PI / 2) * cosT) / sinT);
      const travelSkew = 0.92 + 0.08 * Math.max(0, cosT);
      return Math.min(1, dipoleBase * travelSkew * 1.04);
    }
    case 'mxene_spray_nanofilm_antenna': {
      // Sarycheva, Dandekar & Gogotsi (Drexel, Science Advances 2018) Spray-On 2D Ti3C2Tx MXene Ultrathin Nanofilm Half-Wave Dipole:
      // Classic half-wave dipole radiation torus around the spray-coated MXene strip axis `b`, strict axial nulls at strip ends.
      if (Math.abs(sinT) < 1e-5) return 0;
      return Math.min(1, Math.abs(Math.cos((Math.PI / 2) * cosT) / sinT));
    }
    case 'cu2o_rydberg_exciton_antenna': {
      // Gallagher, Jones et al. (Durham & Cardiff Univ., Phys. Rev. Research 2022, arXiv:2109.09614):
      // Solid-state natural Cu2O Rydberg exciton microwave quantum receiver (1-20 GHz, n = 5-12) mounted on CaF2 window inside 4 K copper cryostat cold-finger:
      // Broad null-free upper-hemisphere quantum microwave reception dome with subtle stripline azimuthal weighting; copper cold-finger shields underside.
      if (db <= -0.06) return 0.02;
      const dome = Math.pow(0.5 * (1 + Math.max(-1, db)), 1.32);
      const striplineWeight = 0.94 + 0.06 * Math.cos(2 * phi) * sinT;
      return Math.min(1, dome * striplineWeight);
    }
    case 'carbon_nanotube_radio_antenna': {
      // Jensen, Weldon, Garcia & Zettl (UC Berkeley / LBNL, Nano Letters 2007) Single Carbon Nanotube Electromechanical Radio:
      // Electrically ultra-small cantilevered nanotube (~10 nm x 700 nm, 40-400 MHz) oscillates mechanically under incident RF E-field ->
      // exact Hertzian/electrically-small dipole torus |sin(theta)| perpendicular to cantilevered nanotube axis `b`, strict axial nulls.
      if (Math.abs(sinT) < 1e-5) return 0;
      return Math.abs(sinT);
    }
    case 'superconducting_transmon_3d_cavity': {
      // Paik, Schuster, Bishop, Schoelkopf & Devoret (Yale, PRL 2011, arXiv:1105.4652) 3D Cavity Superconducting Transmon Artificial-Atom Antenna:
      // 1 mm twin-paddle superconducting Al dipole antenna on sapphire bridged by Al/AlOx/Al Josephson junction inside 6061-T6 Al 3D waveguide cavity (TE101 ~ 8 GHz):
      // Clean electric-dipole coupling torus |sin(theta)| around vertical paddle axis `b` coupling maximally to cavity TE101 vertical E-field.
      if (Math.abs(sinT) < 1e-5) return 0;
      return Math.min(1, Math.abs(sinT) * (0.95 + 0.05 * Math.cos(2 * phi)));
    }
    case 'nonhermitian_pt_ep_sensor': {
      // Chen, Sakhdari, Hajizadegan, El-Ganainy & Alù (Nature Electronics 2018, arXiv:1812.08296) Non-Hermitian PT-Symmetric EP Wireless Sensor:
      // Coaxially coupled active (-RLC Colpitts reader) and passive (+RLC flexible Parylene-C MEMS) planar spiral microcoils (100-350 MHz):
      // Far-field magnetic-dipole torus |sin(theta)| around common coil axis `b` (strict null along coil axis), with near-field mutual inductive coupling at Exceptional Point.
      if (Math.abs(sinT) < 1e-5) return 0;
      return Math.abs(sinT);
    }
    case 'haarp_ionospheric_elf_antenna': {
      // HAARP High-Frequency Active Auroral Research Program (Gakona, Alaska) 12x15 Crossed-Dipole Ionospheric Virtual ELF Antenna:
      // 3.6 MW ERP HF phased array (2.8-10 MHz) fires a sharp zenith heating pencil beam straight upward into the 80 km auroral electrojet
      // to modulate ionospheric currents and radiate virtual 0.1 Hz-20 kHz ELF/VLF waves; supports +/-30 deg electronic beam steering (`steerRad`).
      if (db <= 0) return 0.015 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 12.2);
      return Math.min(1, airy * Math.pow(db, 0.55));
    }
    case 'admx_axion_haloscope_cavity': {
      // ADMX Axion Dark Matter Experiment (Univ. of Washington / Fermilab / LLNL, arXiv:2010.00169) Superconducting Microwave Haloscope:
      // 136 L mirror-polished OFHC copper cylindrical cavity (580-890 MHz TM010, Q ~ 50,000-80,000) in 7.6 T vertical B0 solenoid with two movable copper tuning rods:
      // Inverse Primakoff conversion couples solely to E_z || B0 -> axially symmetric TM010 cylindrical mode envelope around vertical B0/cavity axis `b`.
      if (Math.abs(sinT) < 1e-5) return 0;
      return Math.min(1, Math.pow(Math.abs(sinT), 1.15));
    }
    case 'living_tree_hemac_antenna': {
      // US Army ECOM Fort Monmouth HEMAC Living Tree Antenna (Ikrath, Kennebeck & Hoverter, IEEE TAP 1975; Squier 1904/1919):
      // Toroidal inductive coupler drives RF currents through conductive ionic sapwood of a living oak trunk grounded in earth:
      // Classic grounded vertical monopole omnidirectional torus above earth plinth, strict axial null straight up the trunk, strong ground shielding below.
      if (Math.abs(sinT) < 1e-5) return 0;
      if (db < 0) return 0.14 * Math.abs(sinT) * Math.exp(-3.0 * Math.abs(db));
      return Math.min(1, Math.pow(Math.abs(sinT), 1.08));
    }
    case 'transformation_optics_cloak_antenna': {
      // Transformation-Optics Microwave Cloak & Mantle-Cloaked Monopole Antenna (Schurig, Pendry & Smith Science 2006; Soric, Monti & Alù IEEE TAP 2015):
      // 10-layer concentric radially graded copper SRR cylindrical cloak guides external scattering waves around the central cylinder at f_cloak,
      // while the central vertical copper monopole radiates an undisturbed 360-deg azimuthally omnidirectional torus above the aluminum ground disk.
      if (Math.abs(sinT) < 1e-5) return 0;
      if (db < 0) return 0.12 * Math.abs(sinT) * Math.exp(-3.2 * Math.abs(db));
      return Math.abs(sinT);
    }
    case 'hertz_1888_spark_gap_reflector': {
      // Heinrich Hertz 1888 Karlsruhe Parabolic Cylinder Spark-Gap Dipole (~450 MHz, 2 m x 1.2 m sheet-zinc reflector, f = 12.5 cm):
      // Parabolic cylinder collimates azimuthally (`vAngle` narrow) while keeping broader vertical elevation (`uAngle`), zinc sheet shields backward wave.
      if (db <= 0) return 0.03 * Math.abs(db);
      const azim = Math.pow(Math.max(0, Math.cos(vAngle)), 6.8);
      const elev = Math.pow(Math.max(0, Math.cos(uAngle)), 2.2);
      return Math.min(1, azim * elev * Math.pow(db, 0.35));
    }
    case 'voyager_stem_tubular_dipole': {
      // NASA JPL Voyager 1 & 2 PRA/PWS 10 m Beryllium-Copper STEM 90-deg V-Dipole:
      // Driven differentially (PWS balanced dipole), the vertical components cancel and the effective electric dipole axis runs horizontally across the V-tips (`b`):
      // Electrically short/resonant dipole torus |sin(theta)| with strict nulls along the horizontal V-chord axis and peak broadside to the V-plane.
      if (Math.abs(sinT) < 1e-5) return 0;
      return Math.min(1, Math.pow(Math.abs(sinT), 1.05));
    }
    case 'askap_paf_chequerboard_feed': {
      // CSIRO ASKAP Mk II 188-Element Chequerboard Phased Array Feed (0.7-1.8 GHz, 36 simultaneous dual-pol beams):
      // Broadside multi-beam focal-plane cluster illuminating the 12 m prime-focus dish; `steerRad` shows an off-axis simultaneous digital beam.
      if (db <= 0) return 0.02 * Math.abs(db);
      const airy = evalAiry(angleFromSteer, 6.4);
      return Math.min(1, airy * Math.pow(db, 0.55));
    }
    case 'solant_solar_cell_antenna': {
      // ESA / EPFL SOLANT Integrated Solar-Cell Patch & Slot Antenna (Vaccaro, Mosig & de Maagt, IEEE TAP 2003):
      // Unidirectional broadside hemispherical patch/slot beam radiating skyward off the solar-cell face; aluminum honeycomb ground shields rear.
      if (db <= -0.05) return 0.02;
      return Math.pow(0.5 * (1 + Math.max(-1, db)), 1.65);
    }
    case 'epidermal_tattoo_antenna': {
      // John A. Rogers (Science 2011) & Nanshu Lu Epidermal Electronic Tattoo Serpentine Gold-Film RF Antenna:
      // Outward air-side broad telemetry dome radiating off the curved skin surface, with realistic lossy biological tissue attenuation below the skin plane.
      if (db <= -0.1) return 0.24 * Math.exp(-1.4 * Math.abs(db));
      return Math.min(1, Math.pow(0.5 * (1 + Math.max(-1, db)), 1.38));
    }
    case 'ligo_gravitational_wave_antenna': {
      // LIGO L-Shaped Laser Interferometer Gravitational-Wave Antenna (Abbott et al., PRL 2016; Schutz 2011):
      // Exact spin-2 transverse-traceless quadrupole antenna pattern functions F_+(theta, phi) and F_x(theta, phi)
      // for perpendicular X/Y vacuum arms (phi = 0, pi/2) with zenith along b (theta = 0):
      //   F_+ = 0.5 * (1 + cos^2(theta)) * cos(2*phi),  F_x = cos(theta) * sin(2*phi)
      // Unpolarized RMS sensitivity F_rms = sqrt(F_+^2 + F_x^2):
      //   - Peak 1.0 straight overhead (zenith theta=0) and straight through Earth (nadir theta=pi)
      //   - Waist 0.5 along the horizontal X/Y arms (theta=pi/2, phi=0, pi/2)
      //   - Strict 0.0 blind spots along the four 45-degree horizontal bisectors (theta=pi/2, phi=+/-45°, +/-135°)
      const fp = 0.5 * (1 + cosT * cosT) * Math.cos(2 * phi);
      const fx = cosT * Math.sin(2 * phi);
      return Math.min(1, Math.hypot(fp, fx));
    }
    case 'universal_everything_antenna': {
      // Ultimate Easter Egg ("Everything Is an Antenna"):
      // Primary surface (steerRad === 0) shows the free-space isotropic Green's function spherical wave kernel e^{-jkR}/(4*pi*R)
      // radiating uniformly in 4*pi steradians; secondary overlay (steerRad !== 0) illustrates an arbitrary sculpted beam synthesized
      // via the magnetic vector potential integral A(r) = (mu_0 / 4*pi) \iiint J_eff(r') G(r, r') dV'.
      if (steerRad === 0) {
        return Math.min(1, 0.97 + 0.03 * Math.cos(3 * phi) * sinT * sinT);
      }
      if (cosSteered <= -0.15) return 0.05;
      const airy = evalAiry(angleFromSteer, 5.2);
      return Math.min(1, airy * Math.pow(0.5 * (1 + cosSteered), 0.65));
    }
  }
}

// A cut through the symmetry axis and a cut around it are different planes.
// Both the polar plot and the projected shell sample these same directions.
type Cut = 'bu' | 'bv' | 'uv';
type Plane = 'E' | 'H';

const axialKinds = new Set<PatternKind>([
  'dipole', 'hertzian_dipole', 'inverted_v_dipole', 'folded_dipole', 'hf_cage_dipole',
  'biconical_emc', 'liquid_metal_dipole', 'gp_monopole', 'sleeve_monopole',
  'cpw_printed_monopole', 'bowtie_uwb', 'vlf_umbrella', 'vlf_valley_catenary',
  'mf_mast_radiator', 'sharkfin_multiband', 'wifi7_ceiling_mimo', 'discone', 'hfswr',
  'normal_mode_helix', 'cloverleaf_cp', 'plasma_column_antenna', 'goubau_leaky_cable',
  'airborne_blade_antenna', 'collinear_coaxial_omni', 'sierpinski_fractal', 'seawater_column_antenna',
  'dna_origami_nanoantenna', 'laser_filament_plasma_antenna', 'mxene_spray_nanofilm_antenna',
  'carbon_nanotube_radio_antenna', 'superconducting_transmon_3d_cavity', 'admx_axion_haloscope_cavity',
  'living_tree_hemac_antenna', 'transformation_optics_cloak_antenna', 'voyager_stem_tubular_dipole',
  'ligo_gravitational_wave_antenna',
]);

export function cutPlane(kind: PatternKind, plane: Plane): Cut {
  if (axialKinds.has(kind)) return plane === 'E' ? 'bu' : 'uv';
  if (
    kind === 'magnetic_loop' ||
    kind === 'ferrite_rod_loopstick' ||
    kind === 'batwing_turnstile' ||
    kind === 'adcock_df_array' ||
    kind === 'babinet_halfwave_slot' ||
    kind === 'sqif_superconducting_antenna' ||
    kind === 'nonhermitian_pt_ep_sensor'
  ) {
    return plane === 'E' ? 'uv' : 'bu';
  }
  if (kind === 'rydberg_atom_antenna' || kind === 'piezoelectric_me_antenna' || kind === 'graphene_thz_plasmonic') {
    return plane === 'E' ? 'bu' : 'uv';
  }
  // The electric field across a longitudinal slot is transverse to the array.
  if (kind === 'slotted_waveguide' || kind === 'siw_slotted_array') return plane === 'E' ? 'bv' : 'bu';
  return plane === 'E' ? 'bu' : 'bv';
}

function cutDirection(cut: Cut, rad: number): [number, number] {
  if (cut === 'uv') return [Math.PI / 2, rad];
  const phi0 = cut === 'bu' ? 0 : Math.PI / 2;
  return rad <= Math.PI ? [rad, phi0] : [2 * Math.PI - rad, phi0 + Math.PI];
}

export function samplePolarPattern(
  kind: PatternKind,
  plane: Plane,
  samples = 360,
  steerAngleDeg = 0
): PolarSample[] {
  const cut = cutPlane(kind, plane);
  const steer = steerAngleDeg * Math.PI / 180;
  return Array.from({ length: samples }, (_, i) => {
    const angleDeg = i * 360 / samples;
    const [theta, phi] = cutDirection(cut, angleDeg * Math.PI / 180);
    return { angleDeg, normGain: eval3DRadiationGain(kind, theta, phi, steer) };
  });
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

  // Define roll even when b points straight at the camera.
  const u0: Vec3 = { x: -Math.sin(alpha), y: Math.cos(alpha), z: 0 };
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
    kind === 'rotman_lens' ||
    kind === 'butler_matrix' ||
    kind === 'slotted_waveguide' ||
    kind === 'siw_slotted_array' ||
    kind === 'sectoral_horn' ||
    kind === 'othr_rx_array' ||
    kind === 'awacs_slotted_beam' ||
    kind === 'mmwave_aip_module' ||
    kind === 'radar_77g' ||
    kind === 'cosecant_reflector' ||
    kind === 'sar_deployable' ||
    kind === 'time_modulated_array' ||
    kind === 'wullenweber_cdaa_array' ||
    kind === 'crlh_leaky_wave' ||
    kind === 'dynamic_metasurface_aperture' ||
    kind === 'nonreciprocal_spatiotemporal_antenna' ||
    kind === 'pinching_waveguide_antenna' ||
    kind === 'silicon_photonics_opa' ||
    kind === 'hertz_1888_spark_gap_reflector';
  const isTorus = axialKinds.has(kind) || kind === 'batwing_turnstile' || kind === 'magnetic_loop'
    || kind === 'ferrite_rod_loopstick' || kind === 'rydberg_atom_antenna' || kind === 'piezoelectric_me_antenna'
    || kind === 'adcock_df_array' || kind === 'graphene_thz_plasmonic'
    || kind === 'babinet_halfwave_slot' || kind === 'transparent_glass_antenna'
    || kind === 'elf_towed_buoy_wire' || kind === 'bioresorbable_transient_antenna'
    || kind === 'epidermal_tattoo_antenna'
    || kind === 'triaxial_emc_probe' || kind === 'ameba_mechanical_antenna' || kind === 'bec_matterwave_antenna'
    || kind === 'lh2_molecular_antenna' || kind === 'levitated_nanoparticle_antenna'
    || kind === 'sqif_superconducting_antenna' || kind === 'silicon_kerker_nanoantenna'
    || kind === 'nonhermitian_pt_ep_sensor'
    || kind === 'universal_everything_antenna'
    || kind === 'fullwave_quad_loop' || kind === 'ingestible_capsule' || kind === 'smartphone_mimo';
  const thetaMax = isTorus ? Math.PI : Math.PI * 0.62;
  const nTheta = isFan ? 32 : isTorus ? 24 : 26;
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

  const buildPrincipalCut = (plane: Plane): string => {
    const cut = cutPlane(kind, plane);
    const cmds: string[] = [];
    for (let k = 0; k < 360; k++) {
      const [theta, phi] = cutDirection(cut, k * Math.PI / 180);
      const q = project(evalPoint(theta, phi));
      cmds.push(`${k === 0 ? 'M' : 'L'}${q.x.toFixed(1)},${q.y.toFixed(1)}`);
    }
    return cmds.join(' ') + ' Z';
  };

  const eCutPath = buildPrincipalCut('E');
  const hCutPath = buildPrincipalCut('H');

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
