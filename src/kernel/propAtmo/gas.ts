/**
 * Atmospheric Gaseous Attenuation (Line-by-Line & Slant Path)
 * Reference: ITU-R P.676-13 Annex 1 (Line-by-Line) & Annex 2 (Equivalent Height / Layered)
 */

import { P676_OXYGEN_LINES, P676_WATER_LINES } from '../../data/itu/index';
import { standardAtmosphere, vaporPressureFromDensity } from './refractivity';

export interface GasSpecificResult {
  gammaO: number; // dB/km
  gammaW: number; // dB/km
  total: number;  // dB/km
}

/**
 * Specific attenuation of dry air / oxygen gamma_o (dB/km)
 * per ITU-R P.676-13 Annex 1 Eq. (1)–(9).
 * @param fGhz Frequency in GHz (1..1000)
 * @param pTotalHpa Total barometric pressure in hPa
 * @param tK Temperature in K
 * @param rhoGm3 Water vapour density in g/m^3
 */
export function specificOxygen(
  fGhz: number,
  pTotalHpa = 1013.25,
  tK = 288.15,
  rhoGm3 = 7.5,
): number {
  const f = Math.max(0.1, fGhz);
  const e = vaporPressureFromDensity(rhoGm3, tK);
  const p = Math.max(1e-4, pTotalHpa - e); // dry air partial pressure
  const theta = 300.0 / Math.max(150, tK);

  // Dry air continuum N''_D(f) (Eq. 8 & 9)
  const d = 5.6e-4 * (p + e) * Math.pow(theta, 0.8);
  const debye = (6.14e-5) / (d * (1 + (f / d) * (f / d)));
  const n2Continuum = (1.4e-12 * p * Math.pow(theta, 1.5)) / (1 + 1.9e-5 * Math.pow(f, 1.5));
  const nDoublePrimeD = f * p * theta * theta * (debye + n2Continuum);

  // Zeeman splitting broadening floor (~0.00025 GHz at high altitude)
  let sumSF = 0;
  for (let i = 0; i < P676_OXYGEN_LINES.length; i++) {
    const [f0, a1, a2, a3, a4, a5, a6] = P676_OXYGEN_LINES[i];
    const si = a1 * 1e-7 * p * theta * theta * theta * Math.exp(a2 * (1 - theta));
    let df = a3 * 1e-4 * (p * Math.pow(theta, 0.8 - a4) + 1.1 * e * theta);
    // Zeeman / Doppler floor for upper atmosphere (Eq. 6a)
    df = Math.sqrt(df * df + 2.25e-6);
    const delta = (a5 + a6 * theta) * 1e-4 * (p + e) * Math.pow(theta, 0.8);

    const dm = f0 - f;
    const dp = f0 + f;
    const fi =
      (f / f0) *
      ((df - delta * dm) / (dm * dm + df * df) + (df - delta * dp) / (dp * dp + df * df));
    sumSF += si * fi;
  }

  const nDoublePrime = Math.max(0, sumSF + nDoublePrimeD);
  return 0.1820 * f * nDoublePrime;
}

/**
 * Specific attenuation of water vapour gamma_w (dB/km)
 * per ITU-R P.676-13 Annex 1 Eq. (1)–(7).
 */
export function specificWater(
  fGhz: number,
  pTotalHpa = 1013.25,
  tK = 288.15,
  rhoGm3 = 7.5,
): number {
  if (rhoGm3 <= 0) return 0;
  const f = Math.max(0.1, fGhz);
  const e = vaporPressureFromDensity(rhoGm3, tK);
  const p = Math.max(1e-4, pTotalHpa - e);
  const theta = 300.0 / Math.max(150, tK);
  const theta35 = Math.pow(theta, 3.5);

  let sumSF = 0;
  for (let i = 0; i < P676_WATER_LINES.length; i++) {
    const [f0, b1, b2, b3, b4, b5, b6] = P676_WATER_LINES[i];
    const si = b1 * 1e-1 * e * theta35 * Math.exp(b2 * (1 - theta));
    let df = b3 * 1e-4 * (p * Math.pow(theta, b4) + b5 * e * Math.pow(theta, b6));
    // Doppler broadening floor (Eq. 6b)
    const dopplerTerm = 2.12e-6 * f0 * f0 / theta;
    df = 0.535 * df + Math.sqrt(0.217 * df * df + dopplerTerm);

    const dm = f0 - f;
    const dp = f0 + f;
    const fi = (f / f0) * (df / (dm * dm + df * df) + df / (dp * dp + df * df));
    sumSF += si * fi;
  }

  return 0.1820 * f * Math.max(0, sumSF);
}

export function specificGas(
  fGhz: number,
  pTotalHpa = 1013.25,
  tK = 288.15,
  rhoGm3 = 7.5,
): GasSpecificResult {
  const gammaO = specificOxygen(fGhz, pTotalHpa, tK, rhoGm3);
  const gammaW = specificWater(fGhz, pTotalHpa, tK, rhoGm3);
  return { gammaO, gammaW, total: gammaO + gammaW };
}

/**
 * ITU-R P.676 Annex 2 Equivalent Scale Heights h_o and h_w (km)
 * for fast slant-path attenuation estimation (valid for theta_e >= 5 deg).
 */
export function equivalentHeights(
  fGhz: number,
  pTotalHpa = 1013.25,
  rhoGm3 = 7.5,
): { hoKm: number; hwKm: number } {
  const f = Math.max(1, Math.min(350, fGhz));
  const rp = pTotalHpa / 1013.25;

  // Oxygen equivalent height (ITU-R P.676 Annex 2)
  const t1 =
    4.64 / (1 + 0.066 * Math.pow(rp, -2.3)) *
    Math.exp(-Math.pow((f - 59.7) / (2.87 + 12.4 * Math.exp(-7.9 * rp)), 2));
  const t2 =
    (0.14 * Math.exp(2.12 * rp)) /
    (Math.pow(f - 118.75, 2) + 0.031 * Math.exp(2.2 * rp));
  const t3 =
    (0.0114 / (1 + 0.14 * Math.pow(rp, -2.6))) *
    f *
    ((-0.0247 + 0.0001 * f + 1.61e-6 * f * f) / (1 - 0.0169 * f + 4.1e-5 * f * f + 3.2e-7 * f * f * f));
  const hoRaw = (6.1 / (1 + 0.17 * Math.pow(rp, -1.1))) * (1 + t1 + t2 + t3);
  const hoKm = Math.max(2.0, Math.min(25.0, hoRaw));

  // Water vapour equivalent height (ITU-R P.676 Annex 2)
  const sw = 1.013 / (1 + Math.exp(-8.6 * (rp - 0.57)));
  const hwKm =
    rhoGm3 <= 0
      ? 0
      : 1.66 *
        (1 +
          (1.39 * sw) / (Math.pow(f - 22.235, 2) + 2.56 * sw) +
          (3.37 * sw) / (Math.pow(f - 183.31, 2) + 4.69 * sw) +
          (1.58 * sw) / (Math.pow(f - 325.1, 2) + 2.89 * sw));

  return { hoKm, hwKm };
}

/**
 * Slant-path gaseous attenuation via Equivalent Height Method (ITU-R P.676 Annex 2):
 * A_gas = (gamma_o * h_o + gamma_w * h_w) / sin(theta_e)
 */
export function slantGasEquivalent(
  fGhz: number,
  elDeg: number,
  pTotalHpa = 1013.25,
  tK = 288.15,
  rhoGm3 = 7.5,
): {
  aoDb: number;
  awDb: number;
  totalDb: number;
  hoKm: number;
  hwKm: number;
} {
  const sinEl = Math.sin((Math.max(5, Math.min(90, elDeg)) * Math.PI) / 180);
  const { gammaO, gammaW } = specificGas(fGhz, pTotalHpa, tK, rhoGm3);
  const { hoKm, hwKm } = equivalentHeights(fGhz, pTotalHpa, rhoGm3);
  const aoDb = (gammaO * hoKm) / sinEl;
  const awDb = (gammaW * hwKm) / sinEl;
  return { aoDb, awDb, totalDb: aoDb + awDb, hoKm, hwKm };
}

/**
 * Slant-path gaseous attenuation via Layered Numerical Integration (0..40 km, 80 layers)
 * using spherical geometry path length per layer for P5 reconciliation against Annex 2.
 */
export function slantGasLayered(
  fGhz: number,
  elDeg: number,
  rhoSurface = 7.5,
  hStartKm = 0,
): {
  aoDb: number;
  awDb: number;
  totalDb: number;
} {
  const aKm = 6371.0;
  const elRad = (Math.max(5, Math.min(90, elDeg)) * Math.PI) / 180;
  const cosEl = Math.cos(elRad);
  const r0 = aKm + hStartKm;

  let aoDb = 0;
  let awDb = 0;
  const hMax = 40.0;
  const layers = 80;
  const dh = (hMax - hStartKm) / layers;

  for (let i = 0; i < layers; i++) {
    const hMid = hStartKm + (i + 0.5) * dh;
    const st = standardAtmosphere(hMid, rhoSurface);
    const { gammaO, gammaW } = specificGas(fGhz, st.pHpa, st.tK, st.rhoGm3);
    // Spherical shell slant length ds ≈ dh / sqrt(1 - (r0 * cosEl / (a + hMid))^2)
    const ratio = (r0 * cosEl) / (aKm + hMid);
    const sinLocal = Math.sqrt(Math.max(1e-4, 1 - ratio * ratio));
    const ds = dh / sinLocal;
    aoDb += gammaO * ds;
    awDb += gammaW * ds;
  }

  return { aoDb, awDb, totalDb: aoDb + awDb };
}

/**
 * Build adaptive frequency grid (1..300 GHz) with extra line-center resolution
 * so high-altitude spectral line splitting (50–70 GHz) resolves >= 20 crisp peaks.
 */
export function buildAdaptiveFreqGrid(fMin = 1, fMax = 300, baseCount = 450): number[] {
  const pts: number[] = [];
  const logMin = Math.log10(fMin);
  const logMax = Math.log10(fMax);
  for (let i = 0; i <= baseCount; i++) {
    pts.push(Math.pow(10, logMin + ((logMax - logMin) * i) / baseCount));
  }
  // Refine around every oxygen and water line inside [fMin, fMax]
  for (const [f0] of P676_OXYGEN_LINES) {
    if (f0 >= fMin && f0 <= fMax) {
      for (const offset of [-0.15, -0.06, -0.02, 0, 0.02, 0.06, 0.15]) {
        const f = f0 + offset;
        if (f >= fMin && f <= fMax) pts.push(f);
      }
    }
  }
  for (const [f0] of P676_WATER_LINES) {
    if (f0 >= fMin && f0 <= fMax) {
      for (const offset of [-0.8, -0.2, -0.05, 0, 0.05, 0.2, 0.8]) {
        const f = f0 + offset;
        if (f >= fMin && f <= fMax) pts.push(f);
      }
    }
  }
  pts.sort((a, b) => a - b);
  // Deduplicate very close points
  const out: number[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    if (pts[i] - out[out.length - 1] > 1e-4) out.push(pts[i]);
  }
  return out;
}

/**
 * Utility: identify radio band name & nearest absorption peak / atmospheric window.
 */
export function describeFrequencyBand(fGhz: number): {
  band: string;
  nearestPeak: string;
  inWindow: boolean;
} {
  let band = '微波';
  if (fGhz < 2) band = 'L 频段 (1–2 GHz)';
  else if (fGhz < 4) band = 'S 频段 (2–4 GHz)';
  else if (fGhz < 8) band = 'C 频段 (4–8 GHz)';
  else if (fGhz < 12) band = 'X 频段 (8–12 GHz)';
  else if (fGhz < 18) band = 'Ku 频段 (12–18 GHz)';
  else if (fGhz < 27) band = 'K 频段 (18–27 GHz)';
  else if (fGhz < 40) band = 'Ka 频段 (27–40 GHz)';
  else if (fGhz < 75) band = 'V / Q 频段 (40–75 GHz)';
  else if (fGhz < 110) band = fGhz >= 71 && fGhz <= 86 ? 'E 频段回传窗口 (71–86 GHz)' : 'W 频段 (75–110 GHz)';
  else if (fGhz < 170) band = 'D 频段 (110–170 GHz)';
  else band = '亚太赫兹频段 (170–300 GHz)';

  const peaks = [
    { f: 22.235, name: '22.2 GHz 水汽弱峰 (H₂O)' },
    { f: 60.0, name: '60 GHz 氧气吸收带 (O₂)' },
    { f: 118.75, name: '118.75 GHz 氧气孤立峰 (O₂)' },
    { f: 183.31, name: '183.3 GHz 水汽强峰 (H₂O)' },
  ];
  let best = peaks[0];
  let bestDist = Math.abs(fGhz - peaks[0].f);
  for (const pk of peaks) {
    const d = Math.abs(fGhz - pk.f);
    if (d < bestDist) {
      bestDist = d;
      best = pk;
    }
  }

  const inWindow =
    (fGhz >= 28 && fGhz <= 45) ||
    (fGhz >= 71 && fGhz <= 105) ||
    (fGhz >= 125 && fGhz <= 165) ||
    (fGhz >= 205 && fGhz <= 280);

  return { band, nearestPeak: best.name, inWindow };
}
