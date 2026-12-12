import { diffractionF } from './knifeedge.ts';
import { epsC, gammaH, GROUND_PRESETS } from './groundrefl.ts';

/**
 * Shared Physical-Optics 2D wavefield pixel renderer for S0 (Hero) and S6 (Knife-Edge).
 * Uses the exact same Fresnel integral diffractionF(nu) and complex ground reflection gammaH(psi)
 * as the analytical kernel — ensuring CPU/canvas parity with zero WebGL software-stall risk.
 */

export interface S0FieldConfig {
  width: number;
  height: number;
  phaseRad: number; // advancing omega*t
  darkTheme: boolean;
}

/**
 * Render S0 Hero Scene:
 * Left source at (0.08*W, 0.50*H above ground), flat average ground at yGround,
 * knife-edge ridge at x = 0.60*W rising 0.42 of scene height, receiver at right.
 * Pre-edge: Direct + Ground Mirror Image (Gamma_h(psi)).
 * Post-edge: Direct * F(nu_direct) + Image * Gamma_h * F(nu_image).
 */
export function renderS0Wavefield(
  ctx: CanvasRenderingContext2D,
  cfg: S0FieldConfig,
) {
  const { width, height, phaseRad, darkTheme } = cfg;
  // Render onto an offscreen buffer at crisp half-res (e.g. ~380x140) for buttery 30fps without stalling
  const rw = Math.max(180, Math.min(360, Math.round(width * 0.42)));
  const rh = Math.max(90, Math.min(160, Math.round(height * 0.42)));

  const img = ctx.createImageData(rw, rh);
  const data = img.data;

  // Normalized scene coordinates: x in [0, 1], y in [0, 1] where y=0 is ground, y=1 is top
  const sx = 0.08;
  const sy = 0.52;
  const ex = 0.60;
  const eh = 0.42; // ridge height

  // Display wavelength = 1/38 of scene width (Spec S0: ~1/40 of scene width so wavefronts are clear)
  const lambda = 1 / 38;
  const k = (2 * Math.PI) / lambda;

  const avg = GROUND_PRESETS.average;
  const ec = epsC(avg.epsR, avg.sigma, 1e9);

  // Diverging palette matching Ch 1 S1/S4 aesthetic (teal + / amber - on paper or dark slate)
  const bgR = darkTheme ? 15 : 251;
  const bgG = darkTheme ? 17 : 250;
  const bgB = darkTheme ? 21 : 247;

  const posR = darkTheme ? 62 : 14;
  const posG = darkTheme ? 211 : 143;
  const posB = darkTheme ? 190 : 128;

  const negR = darkTheme ? 255 : 217;
  const negG = darkTheme ? 165 : 115;
  const negB = darkTheme ? 82 : 26;

  // Aspect ratio factor so circular wavefronts look physically circular
  const aspect = height / width;

  for (let py = 0; py < rh; py++) {
    // Map py=0 (top) -> y=1.0, py=rh-1 (bottom) -> y=-0.06 (ground strip)
    const y = 1.0 - (py / (rh - 1)) * 1.08;
    const yPhys = y * aspect;
    const syPhys = sy * aspect;
    const ehPhys = eh * aspect;

    for (let px = 0; px < rw; px++) {
      const idx = (py * rw + px) * 4;
      const x = px / (rw - 1);

      if (y < 0) {
        // Underground fill
        data[idx] = darkTheme ? 32 : 226;
        data[idx + 1] = darkTheme ? 36 : 222;
        data[idx + 2] = darkTheme ? 42 : 212;
        data[idx + 3] = 255;
        continue;
      }

      const dx = x - sx;
      const dy1 = yPhys - syPhys;
      const r1 = Math.max(0.015, Math.hypot(dx, dy1));

      const dy2 = yPhys + syPhys; // image at (sx, -sy)
      const r2 = Math.max(0.015, Math.hypot(dx, dy2));

      // Grazing angle for ground reflection at this pixel
      const psi = Math.atan2(syPhys + yPhys, Math.max(1e-4, Math.abs(dx)));
      const gh = gammaH(psi, ec);

      // Direct wave complex phasor: exp(j*(phaseRad - k*r1)) / sqrt(r1)
      const amp1 = 1 / Math.sqrt(r1 + 0.04);
      const ang1 = phaseRad - k * r1;
      let dRe = amp1 * Math.cos(ang1);
      let dIm = amp1 * Math.sin(ang1);

      // Reflected image wave complex phasor
      const amp2 = 1 / Math.sqrt(r2 + 0.04);
      const ang2 = phaseRad - k * r2;
      const iRe0 = amp2 * Math.cos(ang2);
      const iIm0 = amp2 * Math.sin(ang2);
      let iRe = iRe0 * gh.re - iIm0 * gh.im;
      let iIm = iRe0 * gh.im + iIm0 * gh.re;

      if (x > ex) {
        // Past the knife-edge: multiply each source by its Fresnel diffraction factor F(nu)
        const d1 = ex - sx;
        const d2 = Math.max(0.004, x - ex);
        const denomScale = Math.sqrt((2 * (d1 + d2)) / (lambda * d1 * d2));

        // Direct ray height at x = ex
        const yLosDirect = syPhys + ((yPhys - syPhys) * d1) / (d1 + d2);
        const nuDirect = (ehPhys - yLosDirect) * denomScale;
        const fDir = diffractionF(Math.max(-6, Math.min(8, nuDirect)));
        const ndRe = dRe * fDir.re - dIm * fDir.im;
        const ndIm = dRe * fDir.im + dIm * fDir.re;
        dRe = ndRe;
        dIm = ndIm;

        // Image ray height at x = ex (source at -syPhys)
        const yLosImg = -syPhys + ((yPhys + syPhys) * d1) / (d1 + d2);
        const nuImg = (ehPhys - yLosImg) * denomScale;
        const fImg = diffractionF(Math.max(-6, Math.min(8, nuImg)));
        const niRe = iRe * fImg.re - iIm * fImg.im;
        const niIm = iRe * fImg.im + iIm * fImg.re;
        iRe = niRe;
        iIm = niIm;
      }

      // Instantaneous field Re{E * exp(j*omega*t)}
      const eInst = (dRe + iRe) * 0.42;
      const val = Math.tanh(eInst * 1.15); // smooth [-1, 1] compression

      const mix = Math.abs(val) * (darkTheme ? 0.72 : 0.62);
      const tR = val >= 0 ? posR : negR;
      const tG = val >= 0 ? posG : negG;
      const tB = val >= 0 ? posB : negB;

      data[idx] = Math.round(bgR + (tR - bgR) * mix);
      data[idx + 1] = Math.round(bgG + (tG - bgG) * mix);
      data[idx + 2] = Math.round(bgB + (tB - bgB) * mix);
      data[idx + 3] = 255;
    }
  }

  // Blit offscreen buffer smoothly onto full canvas
  const off = document.createElement('canvas');
  off.width = rw;
  off.height = rh;
  const octx = off.getContext('2d');
  if (octx) {
    octx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(off, 0, 0, width, height);
  }
}

export interface S6FieldConfig {
  width: number;
  height: number;
  d1Km: number;
  d2Km: number;
  freqHz: number;
  obstacleHM: number; // height of knife-edge relative to Tx-Rx horizontal reference (m)
  mode: 'amplitude' | 'instantaneous';
  phaseRad: number;
  darkTheme: boolean;
}

/**
 * Render S6 Knife-Edge Diffraction 2D cross-section field map.
 * Left edge = point source at y=0, knife-edge at xFrac = d1/(d1+d2), top of edge at y=obstacleHM,
 * right edge = Rx plane at y in [-120, +120] m.
 */
export function renderS6DiffractionMap(
  ctx: CanvasRenderingContext2D,
  cfg: S6FieldConfig,
) {
  const { width, height, d1Km, d2Km, freqHz, obstacleHM, mode, phaseRad, darkTheme } = cfg;
  const rw = Math.max(160, Math.min(300, Math.round(width * 0.55)));
  const rh = Math.max(100, Math.min(200, Math.round(height * 0.55)));

  const img = ctx.createImageData(rw, rh);
  const data = img.data;

  const dTotalKm = d1Km + d2Km;
  const edgeFrac = d1Km / dTotalKm;
  const yMinM = -110;
  const yMaxM = 110;
  const lambdaM = 299792458 / freqHz;
  // Visual wave number for instantaneous mode (scaled so wavefronts are visible)
  const kVis = (2 * Math.PI) / (dTotalKm / 26);

  const bgR = darkTheme ? 15 : 251;
  const bgG = darkTheme ? 17 : 250;
  const bgB = darkTheme ? 21 : 247;

  for (let py = 0; py < rh; py++) {
    const yM = yMaxM - (py / (rh - 1)) * (yMaxM - yMinM);
    for (let px = 0; px < rw; px++) {
      const idx = (py * rw + px) * 4;
      const u = px / (rw - 1);
      const xKm = u * dTotalKm;

      // Amplitude relative to free space: 1 before edge, |F(nu)| after edge
      let fRe = 1;
      let fIm = 0;
      if (u > edgeFrac + 0.004) {
        const d2LocalKm = xKm - d1Km;
        const yLosAtEdge = (yM * d1Km) / xKm;
        const hExc = obstacleHM - yLosAtEdge;
        const nu = hExc * Math.sqrt((2 * xKm * 1000) / (lambdaM * d1Km * 1000 * d2LocalKm * 1000));
        const F = diffractionF(Math.max(-6, Math.min(8, nu)));
        fRe = F.re;
        fIm = F.im;
      }

      if (mode === 'amplitude') {
        const mag = Math.hypot(fRe, fIm);
        const relDb = 20 * Math.log10(Math.max(1e-3, mag)); // roughly [-30, +2] dB
        // Map [-28 dB, +2 dB] -> [0, 1] using --c-amp green/teal luminance ramp (no pure black in shadow!)
        const t = Math.max(0, Math.min(1, (relDb + 28) / 30));
        if (darkTheme) {
          // Dark theme: shadow = #1A202A, lit = #4F9A5F -> #9AD25C
          data[idx] = Math.round(24 + t * 110);
          data[idx + 1] = Math.round(30 + t * 165);
          data[idx + 2] = Math.round(40 + t * 65);
        } else {
          // Light theme: shadow = soft warm mist (#ECE9E1), lit = sage green (#4F7F24)
          data[idx] = Math.round(238 - t * 145);
          data[idx + 1] = Math.round(236 - t * 92);
          data[idx + 2] = Math.round(229 - t * 168);
        }
        data[idx + 3] = 255;
      } else {
        // Instantaneous wavefront Re{ F * exp(j*(phaseRad - kVis * r)) }
        const rVis = Math.hypot(xKm, (yM / 1000) * 14);
        const ang = phaseRad - kVis * rVis;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        const eVal = Math.tanh((fRe * c - fIm * s) * 1.15);
        const mix = Math.abs(eVal) * (darkTheme ? 0.78 : 0.66);
        const tR = eVal >= 0 ? (darkTheme ? 62 : 14) : darkTheme ? 255 : 217;
        const tG = eVal >= 0 ? (darkTheme ? 211 : 143) : darkTheme ? 165 : 115;
        const tB = eVal >= 0 ? (darkTheme ? 190 : 128) : darkTheme ? 82 : 26;
        data[idx] = Math.round(bgR + (tR - bgR) * mix);
        data[idx + 1] = Math.round(bgG + (tG - bgG) * mix);
        data[idx + 2] = Math.round(bgB + (tB - bgB) * mix);
        data[idx + 3] = 255;
      }
    }
  }

  const off = document.createElement('canvas');
  off.width = rw;
  off.height = rh;
  const octx = off.getContext('2d');
  if (octx) {
    octx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(off, 0, 0, width, height);
  }
}
