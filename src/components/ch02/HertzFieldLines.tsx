import { useEffect, useRef, useState } from 'react';
import { Play, Pause, SkipForward, RotateCcw } from 'lucide-react';
import {
  hertzFieldsPhasor,
  hertzFieldsInstant,
  hertzStreamFunction,
  hertzTerms,
  electricWaveImpedance,
  loopFieldsPhasor,
  loopFieldsInstant,
  magneticWaveImpedance,
  cAbs,
  cArgDeg,
} from '../../kernel/radiation/index.ts';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { MathProse } from '../RichText.tsx';
import { equalRadius } from '../lesson/phasorSum.ts';

type TermSelection = 'all' | 'rad' | 'ind' | 'qs';

const smallLoop = { currentA: 1, radiusM: 0.01 };
const baseline = { rLambda: 3, thetaDeg: 90, omegaT: 0 };
const terms = [
  ['all', '全部'], ['rad', '1/r 辐射'], ['ind', '1/r² 感应'], ['qs', '1/r³ 准静'],
] as const;
const stations = [[equalRadius, '等长处'], [Math.SQRT2 * equalRadius, 'kr = √2'], [3, '3 m']] as const;

function distanceText(r: number) {
  return Number(r.toFixed(6)).toString();
}

function instantLabel(value: number, zero: boolean, scale = 1) {
  const v = value * scale;
  if (zero || Math.abs(v) < 1e-12) return '0';
  return Math.abs(v) < 0.001 ? v.toExponential(2) : v.toFixed(3);
}

// Symmetry gives exact zeros. In particular, sin(π) in floating point must
// not give a physically meaningless phase angle on the negative z axis.
function phasorLabel(value: Parameters<typeof cAbs>[0], zero: boolean, scale = 1) {
  const amplitude = cAbs(value) * scale;
  if (zero || amplitude === 0) return '0';
  const magnitude = amplitude < 0.001 ? amplitude.toExponential(2) : amplitude.toFixed(3);
  return `${magnitude} ∠ ${cArgDeg(value).toFixed(1)}°`;
}

// Each single term is only a direction sketch, not a separately conserved
// electric flux. For induction and quasi-static terms Er/Eθ = 2 cot θ,
// hence dr/(r dθ) = 2 cot θ and r/sin²θ is constant on a line.
function lineContour(r: number, theta: number, wt: number, term: TermSelection) {
  if (term === 'all') return hertzStreamFunction(r, theta, wt);
  if (term === 'rad') return Math.sin(wt - 2 * Math.PI * r);
  return Math.sin(theta) ** 2 / (Math.PI * r);
}

export interface HertzProbeState {
  rLambda: number;
  thetaDeg: number;
  omegaT: number;
}

// A reading sent by the phasor diagram may be exactly 1/k or √2/k.
// Never pass it through the range control's 0.001 λ quantisation.
export function probeFromPreset(current: HertzProbeState, preset: Record<string, unknown>): HertzProbeState {
  return {
    rLambda: typeof preset.probeR === 'number' && Number.isFinite(preset.probeR) && preset.probeR > 0
      ? preset.probeR : current.rLambda,
    thetaDeg: typeof preset.probeThetaDeg === 'number' && Number.isFinite(preset.probeThetaDeg)
      ? Math.max(0, Math.min(180, preset.probeThetaDeg)) : current.thetaDeg,
    omegaT: current.omegaT,
  };
}

// Fit the whole measurement circle so switching to a pole doesn't zoom
// the drawing or move the reference radius. The canvas is not always square.
export function probeHalfWidth(r: number, aspect: number) {
  // Keep the two close-up stations (kr = 1, √2) at the same scale.
  return Math.max(.4, Math.ceil(10 * Math.max(.32, r) * Math.max(1, aspect) / .82) / 10);
}

// Each positive/negative flux level crosses a typical broadside wavelength
// twice. Budget roughly five CSS pixels per crossing, independent of DPR.
export function autoContourLevels(cssWidth: number, halfWidth: number, term: TermSelection = 'all') {
  if (term === 'ind' || term === 'qs') return 8;
  const pixelsPerWavelength = cssWidth / (2 * halfWidth);
  return Math.max(2, Math.min(8, 2 * Math.floor(pixelsPerWavelength / 20)));
}

export interface HertzFieldLinesProps {
  id?: string;
  title?: string;
  mode?: 'electric' | 'magnetic';
  compact?: boolean;
  externalPreset?: Record<string, unknown> | null;
  probe?: HertzProbeState;
  onProbeChange?: (next: HertzProbeState) => void;
}

function getVar(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

// Marching-squares single cell edge interpolation
function drawIsoContours(
  ctx: CanvasRenderingContext2D,
  grid: Float32Array,
  nx: number,
  ny: number,
  level: number,
  cellW: number,
  cellH: number,
) {
  const interp = (v1: number, v2: number) => {
    const d = v2 - v1;
    if (Math.abs(d) < 1e-12) return 0.5;
    return Math.max(0, Math.min(1, (level - v1) / d));
  };

  ctx.beginPath();
  for (let j = 0; j < ny - 1; j++) {
    const row0 = j * nx;
    const row1 = (j + 1) * nx;
    const y0 = j * cellH;
    const y1 = y0 + cellH;
    for (let i = 0; i < nx - 1; i++) {
      const v00 = grid[row0 + i];
      const v10 = grid[row0 + i + 1];
      const v11 = grid[row1 + i + 1];
      const v01 = grid[row1 + i];
      if (Number.isNaN(v00) || Number.isNaN(v10) || Number.isNaN(v11) || Number.isNaN(v01)) continue;

      const idx =
        (v00 >= level ? 1 : 0) |
        (v10 >= level ? 2 : 0) |
        (v11 >= level ? 4 : 0) |
        (v01 >= level ? 8 : 0);
      if (idx === 0 || idx === 15) continue;

      const x0 = i * cellW;
      const x1 = x0 + cellW;

      const pts: Array<[number, number]> = [];
      // bottom (v00-v10), right (v10-v11), top (v01-v11), left (v00-v01)
      if ((idx & 1) !== ((idx >> 1) & 1)) pts.push([x0 + interp(v00, v10) * cellW, y0]);
      if (((idx >> 1) & 1) !== ((idx >> 2) & 1)) pts.push([x1, y0 + interp(v10, v11) * cellH]);
      if (((idx >> 2) & 1) !== ((idx >> 3) & 1)) pts.push([x0 + interp(v01, v11) * cellW, y1]);
      if (((idx >> 3) & 1) !== (idx & 1)) pts.push([x0, y0 + interp(v00, v01) * cellH]);

      if (pts.length >= 2) {
        ctx.moveTo(pts[0][0], pts[0][1]);
        ctx.lineTo(pts[1][0], pts[1][1]);
        if (pts.length === 4) {
          ctx.moveTo(pts[2][0], pts[2][1]);
          ctx.lineTo(pts[3][0], pts[3][1]);
        }
      }
    }
  }
  ctx.stroke();
}

export function HertzFieldLines({
  id = 'sbx-S2',
  title = '一支探针看三个场分量',
  mode = 'electric',
  compact = false,
  externalPreset,
  probe,
  onProbeChange,
}: HertzFieldLinesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRadius = useRef(0);
  const [viewport, setViewport] = useState({width: 420, aspect: 1});
  const {aspect} = viewport;
  const [manualWidth, setManualWidth] = useState<number | null>(null);
  const [showE, setShowE] = useState(true);
  const [showH, setShowH] = useState(true);
  const [showPoynting, setShowPoynting] = useState(false);
  const [showARings, setShowARings] = useState(false);
  const [showKr1, setShowKr1] = useState(true);
  const [showAProj, setShowAProj] = useState(false);
  const [showPsiMap, setShowPsiMap] = useState(false);
  const [showSaddle, setShowSaddle] = useState(false);
  const [termShown, setTermShown] = useState<TermSelection>('all');
  const [manualLevels, setManualLevels] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(0.2);
  const [localOmegaT, setLocalOmegaT] = useState(probe?.omegaT ?? baseline.omegaT);
  const [localR, setLocalR] = useState(baseline.rLambda);
  const [localTheta, setLocalTheta] = useState(baseline.thetaDeg);
  const [draggingProbe, setDraggingProbe] = useState(false);

  const probeR = probe?.rLambda ?? localR;
  const probeTheta = probe?.thetaDeg ?? localTheta;
  const omegaT = localOmegaT;
  const fitWidth = probeHalfWidth(probeR, aspect);
  const halfWidth = compact ? 1.6 : manualWidth ?? fitWidth;
  const autoLevels = autoContourLevels(viewport.width, halfWidth, termShown);
  const levels = compact ? 12 : manualLevels ?? autoLevels;
  const isVisible = useElementVisible(canvasRef, '0px');
  const reducedMotion = usePrefersReducedMotion();

  const updateProbe = (r: number, theta: number, wt: number) => {
    setLocalR(r);
    setLocalTheta(theta);
    setLocalOmegaT(wt);
    onProbeChange?.({ rLambda: r, thetaDeg: theta, omegaT: wt });
  };

  // Paused drawings must also follow resizes and the book's theme switch.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const measure = () => {
      if (!canvas.clientHeight) return;
      setViewport({width: canvas.clientWidth, aspect: canvas.clientWidth / canvas.clientHeight});
    };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(canvas);
    const theme = new MutationObserver(measure);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => { observer?.disconnect(); theme.disconnect(); };
  }, []);

  useEffect(() => {
    if (reducedMotion) setPlaying(false);
  }, [reducedMotion]);

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.showE === 'boolean') setShowE(externalPreset.showE);
    if (typeof externalPreset.showH === 'boolean') setShowH(externalPreset.showH);
    if (typeof externalPreset.showARings === 'boolean') setShowARings(externalPreset.showARings);
    if (typeof externalPreset.showAProj === 'boolean') setShowAProj(externalPreset.showAProj);
    if (typeof externalPreset.showKr1 === 'boolean') setShowKr1(externalPreset.showKr1);
    if (typeof externalPreset.playing === 'boolean') {
      setPlaying(externalPreset.playing && !reducedMotion);
      if (externalPreset.playing && speed === 0) setSpeed(.2);
    }
    if (
      externalPreset.termShown === 'all' ||
      externalPreset.termShown === 'rad' ||
      externalPreset.termShown === 'ind' ||
      externalPreset.termShown === 'qs'
    ) {
      setTermShown(externalPreset.termShown);
    }
    if (typeof externalPreset.probeR === 'number' || typeof externalPreset.probeThetaDeg === 'number') {
      if (externalPreset.playing === undefined) setPlaying(false);
      const next = probeFromPreset({ rLambda: probeR, thetaDeg: probeTheta, omegaT }, externalPreset);
      setManualWidth(null);
      updateProbe(next.rLambda, next.thetaDeg, next.omegaT);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPreset]);

  // Playback is local, off by default and suspended outside the viewport.
  useEffect(() => {
    if (!playing || !isVisible || !speed) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const elapsed = now - last;
      if (elapsed >= 35) {
        const dt = Math.min(0.06, elapsed / 1000);
        last = now;
        setLocalOmegaT((prev) => (prev + dt * speed * 2 * Math.PI) % (2 * Math.PI));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, isVisible]);

  // Render canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !isVisible) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || (compact ? 420 : 720);
    const cssH = canvas.clientHeight || (compact ? 300 : 460);
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const palette = getComputedStyle(canvas);
    const ink = (name: string, fallback: string) => palette.getPropertyValue('--hz-' + name).trim() || fallback;
    const cPaper = ink('plot', getVar('--c-paper', '#FAFAF7'));
    const cEfield = ink('blue', getVar('--c-efield', '#0D7A6F'));
    const cHfield = ink('copper', getVar('--c-hfield', '#C85A17'));
    const cBeam = ink('blue', getVar('--c-beam', '#1E7E6C'));
    const cReactive = ink('violet', getVar('--c-reactive', '#7B5EA7'));
    const cCurrent = ink('copper', getVar('--c-current', '#B85C00'));
    const cPhase = ink('phase', getVar('--c-phase', '#2B5EA7'));
    const cRule = ink('rule', getVar('--c-rule2', '#CFCBC0'));
    const cInk = ink('ink', getVar('--c-ink', '#18181A'));

    // Primary line color & dot color flip under duality!
    const lineColor =
      termShown === 'rad'
        ? cBeam
        : termShown === 'ind' || termShown === 'qs'
          ? cReactive
          : mode === 'electric'
            ? cEfield
            : cHfield;
    const dotColor = mode === 'electric' ? cHfield : cEfield;

    ctx.fillStyle = cPaper;
    ctx.fillRect(0, 0, cssW, cssH);

    const aspect = cssH / cssW;
    const halfX = halfWidth;
    const halfY = halfWidth * aspect;
    const scale = cssW / (2 * halfX);
    const cx = cssW / 2;
    const cy = cssH / 2;
    const toX = (x: number) => cx + x * scale;
    const toY = (z: number) => cy - z * scale;

    // kr < 1 disk
    if (showKr1) {
      const rKr1 = 1 / (2 * Math.PI);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rKr1 * scale, 0, 2 * Math.PI);
      ctx.fillStyle = cReactive;
      ctx.globalAlpha = 0.08;
      ctx.fill();
      ctx.globalAlpha = 0.55;
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = cReactive;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }

    // A phase rings (D2-s2)
    if (showARings) {
      ctx.save();
      ctx.strokeStyle = cPhase;
      ctx.lineWidth = 1.1;
      ctx.globalAlpha = 0.45;
      const maxR = Math.hypot(halfX, halfY);
      const frac = ((omegaT / (2 * Math.PI)) % 1 + 1) % 1;
      for (let m = 0; m < Math.ceil(maxR) + 1; m++) {
        const rr = m + frac;
        if (rr < 0.08 || rr > maxR) continue;
        ctx.beginPath();
        ctx.arc(cx, cy, rr * scale, 0, 2 * Math.PI);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Coordinate axes
    ctx.strokeStyle = cRule;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(cssW, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, cssH);
    ctx.stroke();

    // Compute exact Psi grid (160 x 104 for crisp marching squares)
    const nx = compact ? 104 : 156;
    const ny = compact ? 74 : 104;
    const cellW = cssW / (nx - 1);
    const cellH = cssH / (ny - 1);
    const grid = new Float32Array(nx * ny);
    const rCut = Math.max(0.08 / (2 * Math.PI), 0.03 * halfWidth);

    // The loop H field is proportional to j times the dipole E field.
    const psiWt = mode === 'electric' ? omegaT : omegaT + Math.PI / 2;

    for (let j = 0; j < ny; j++) {
      const z = halfY - (j / (ny - 1)) * 2 * halfY;
      for (let i = 0; i < nx; i++) {
        const x = -halfX + (i / (nx - 1)) * 2 * halfX;
        const r = Math.hypot(x, z);
        if (r < rCut) {
          grid[j * nx + i] = NaN;
          continue;
        }
        const theta = Math.atan2(Math.abs(x), z);
        grid[j * nx + i] = lineContour(r, theta, psiWt, termShown);
      }
    }

    // Optional debug Psi pseudocolor underlay (Spec §13.2 visual redline!)
    if (showPsiMap && termShown === 'all') {
      for (let j = 0; j < ny - 1; j++) {
        for (let i = 0; i < nx - 1; i++) {
          const v = grid[j * nx + i];
          if (Number.isNaN(v)) continue;
          const clamped = Math.tanh(v * 0.7);
          ctx.fillStyle = clamped >= 0 ? cBeam : cReactive;
          ctx.globalAlpha = Math.abs(clamped) * 0.22;
          ctx.fillRect(i * cellW, j * cellH, cellW + 0.5, cellH + 0.5);
        }
      }
      ctx.globalAlpha = 1;
    }

    // Exact flux contours (E-lines in electric mode, H-lines in magnetic mode)
    if (showE) {
      ctx.save();
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = compact ? 1.35 : 1.2;
      ctx.globalAlpha = compact ? 1 : .67;
      if (termShown === 'ind') ctx.setLineDash([8, 4]);
      else if (termShown === 'qs') ctx.setLineDash([2.5, 3]);

      const halfCount = levels / 2;
      if (termShown === 'qs' || termShown === 'ind') {
        for (let k = 1; k <= levels; k++) {
          const lv = (k / (levels + 1)) * (2.6 / halfWidth);
          drawIsoContours(ctx, grid, nx, ny, lv, cellW, cellH);
        }
      } else {
        for (let k = 1; k <= halfCount; k++) {
          // A single pair should still show the angular extent of the field.
          const lv = halfCount === 1 ? .42 : (k / (halfCount + 0.6)) * 1.15;
          drawIsoContours(ctx, grid, nx, ny, lv, cellW, cellH);
          drawIsoContours(ctx, grid, nx, ny, -lv, cellW, cellH);
        }
      }
      ctx.restore();
    }

    // At a stationary equatorial point of Ψ, the radial and angular
    // curvatures have opposite signs only for kr < √2. Other zeros are centers.
    if (showSaddle && termShown === 'all') {
      ctx.save();
      ctx.strokeStyle = cCurrent;
      ctx.fillStyle = cCurrent;
      const samples = 240;
      let prevVal = NaN;
      const endR = Math.min(halfX, Math.SQRT2 / (2 * Math.PI));
      let prevR = rCut;
      for (let s = 1; s <= samples; s++) {
        const r = rCut + (s / samples) * (endR - rCut);
        const f = hertzFieldsInstant(r, Math.PI / 2, psiWt);
        const cur = f.Etheta;
        if (!Number.isNaN(prevVal) && prevVal * cur <= 0) {
          const rZero = prevR + (r - prevR) * (Math.abs(prevVal) / (Math.abs(prevVal) + Math.abs(cur) + 1e-12));
          for (const sign of [-1, 1]) {
            const sx = toX(sign * rZero);
            ctx.beginPath();
            ctx.arc(sx, cy, 5.5, 0, 2 * Math.PI);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(sx, cy, 2.2, 0, 2 * Math.PI);
            ctx.fill();
          }
        }
        prevVal = cur;
        prevR = r;
      }
      ctx.restore();
    }

    // Out-of-plane dot lattice (H_phi for electric, E_phi for magnetic)
    if (showH) {
      const cols = compact ? 13 : Math.min(17, Math.max(9, Math.floor(cssW / 64) * 2 + 1));
      const rows = compact ? 9 : 11;
      ctx.save();
      ctx.strokeStyle = dotColor;
      ctx.fillStyle = dotColor;
      for (let j = 0; j < rows; j++) {
        const z = -halfY + ((j + 0.5) / rows) * 2 * halfY;
        for (let i = 0; i < cols; i++) {
          const x = -halfX + ((i + 0.5) / cols) * 2 * halfX;
          const r = Math.hypot(x, z);
          if (r < 0.09) continue;
          const theta = Math.atan2(Math.abs(x), z);
          const signX = x >= 0 ? 1 : -1;
          // x points right and z points up. Positive y is into the paper.
          const val = -signX * (mode === 'electric'
            ? hertzFieldsInstant(r, theta, omegaT).Hphi
            : loopFieldsInstant(r, theta, omegaT, smallLoop).Ephi / 376.73);
          const mag = Math.abs(val);
          const rad = Math.min(compact ? 7.5 : 5, Math.sqrt(mag * (mode === 'electric' ? 140 : 1400)) * (compact ? 2.1 : 6));
          if (rad < (compact ? 1.2 : 2.4)) continue;
          const px = toX(x);
          const py = toY(z);
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, 2 * Math.PI);
          ctx.stroke();
          if (val >= 0) {
            // Dot out of page ⊙
            ctx.beginPath();
            ctx.arc(px, py, Math.max(1.3, rad * 0.34), 0, 2 * Math.PI);
            ctx.fill();
          } else {
            // Cross into page ⊗
            const d = rad * 0.62;
            ctx.beginPath();
            ctx.moveTo(px - d, py - d);
            ctx.lineTo(px + d, py + d);
            ctx.moveTo(px - d, py + d);
            ctx.lineTo(px + d, py - d);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    // Optional Poynting arrows overlay
    if (showPoynting) {
      const cols = 17;
      const rows = 11;
      for (let j = 0; j < rows; j++) {
        const z = -halfY + ((j + 0.5) / rows) * 2 * halfY;
        for (let i = 0; i < cols; i++) {
          const x = -halfX + ((i + 0.5) / cols) * 2 * halfX;
          const r = Math.hypot(x, z);
          if (r < 0.1) continue;
          const theta = Math.atan2(Math.abs(x), z);
          const inst = mode === 'electric'
            ? hertzFieldsInstant(r, theta, omegaT)
            : loopFieldsInstant(r, theta, omegaT, smallLoop);
          const sr = 'Sr' in inst ? inst.Sr : -inst.Ephi * inst.Htheta;
          const st = 'Stheta' in inst ? inst.Stheta : inst.Ephi * inst.Hr;
          const mag = Math.hypot(sr, st);
          if (mag < 1e-12) continue;
          const signX = x >= 0 ? 1 : -1;
          const sx = signX * (sr * Math.sin(theta) + st * Math.cos(theta));
          const sz = sr * Math.cos(theta) - st * Math.sin(theta);
          const ang = Math.atan2(-sz, sx);
          const len = Math.max(5, Math.min(14, Math.pow(mag * 120, 0.4) * 7));
          const px = toX(x);
          const py = toY(z);
          ctx.strokeStyle = sr >= 0 ? cBeam : cReactive;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(px, py);
          const tx = px + Math.cos(ang) * len;
          const ty = py + Math.sin(ang) * len;
          ctx.lineTo(tx, ty);
          ctx.lineTo(tx - 3.5 * Math.cos(ang - 0.55), ty - 3.5 * Math.sin(ang - 0.55));
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx - 3.5 * Math.cos(ang + 0.55), ty - 3.5 * Math.sin(ang + 0.55));
          ctx.stroke();
        }
      }
    }

    // Source symbol at origin
    ctx.save();
    if (mode === 'electric') {
      ctx.strokeStyle = cCurrent;
      ctx.fillStyle = cCurrent;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 14);
      ctx.lineTo(cx, cy - 14);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - 19);
      ctx.lineTo(cx - 4.5, cy - 11);
      ctx.lineTo(cx + 4.5, cy - 11);
      ctx.closePath();
      ctx.fill();
    } else {
      // Horizontal small current loop seen edge-on
      ctx.strokeStyle = cHfield;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 16, 5.5, 0, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = cCurrent;
      ctx.beginPath();
      ctx.arc(cx + 16, cy, 3, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.restore();

    // Probe marker & D2-s3 A_z -> (A_r, A_theta) projection overlay
    if (!compact) {
      const thRad = (probeTheta * Math.PI) / 180;
      const px = toX(probeR * Math.sin(thRad));
      const py = toY(probeR * Math.cos(thRad));

      const label = (text: string, x: number, y: number, color = cInk) => {
        ctx.save();
        ctx.font = '600 13px system-ui, sans-serif';
        const left = Math.max(6, Math.min(cssW - ctx.measureText(text).width - 6, x));
        const bottom = Math.min(cssH - 6, Math.max(16, y));
        ctx.lineJoin = 'round';
        ctx.strokeStyle = cPaper;
        ctx.lineWidth = 5;
        ctx.strokeText(text, left, bottom);
        ctx.fillStyle = color;
        ctx.fillText(text, left, bottom);
        ctx.restore();
      };
      label('+z', cx - 26, 18);
      label('x', cssW - 17, cy + 18);
      const unit = halfX < 1 ? .1 : halfX < 2.5 ? .5 : 1;
      const y = cssH - 11;
      ctx.save();
      ctx.strokeStyle = cInk;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(13, y - 5);
      ctx.lineTo(13, y);
      ctx.lineTo(13 + scale * unit, y);
      ctx.lineTo(13 + scale * unit, y - 5);
      ctx.stroke();
      ctx.restore();
      label(unit + ' λ', 13, y - 9);

      // The arc joins all available probe positions at a fixed radius.
      ctx.save();
      ctx.strokeStyle = cInk;
      ctx.setLineDash([4, 4]);
      ctx.globalAlpha = .48;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(cx, cy, probeR * scale, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = .78;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.stroke();
      if (probeTheta > 10 && probeR * scale > 62) {
        ctx.beginPath();
        ctx.arc(cx, cy, 30, -Math.PI / 2, thRad - Math.PI / 2);
        ctx.stroke();
        label('θ', cx + 40 * Math.sin(thRad / 2) - 4, cy - 40 * Math.cos(thRad / 2) + 4);
      }
      ctx.restore();

      if (showAProj && mode === 'electric') {
        const L = Math.max(10, Math.min(44, py - 12));
        const ax = px;
        const ay = py - L;
        // r_hat unit vector on screen: (sin th, -cos th)
        const rux = Math.sin(thRad);
        const ruy = -Math.cos(thRad);
        // theta_hat unit vector on screen: (cos th, sin th)
        const tux = Math.cos(thRad);
        const tuy = Math.sin(thRad);
        const arLen = L * Math.cos(thRad);
        const athLen = -L * Math.sin(thRad);

        ctx.save();
        // Az vector
        ctx.strokeStyle = cCurrent;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(ax, ay);
        ctx.stroke();
        // Ar component
        ctx.strokeStyle = cBeam;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + rux * arLen, py + ruy * arLen);
        ctx.stroke();
        // Atheta component
        ctx.strokeStyle = cPhase;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + tux * athLen, py + tuy * athLen);
        ctx.stroke();
        // Dashed rectangle completion
        ctx.strokeStyle = cInk;
        ctx.globalAlpha = 0.35;
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px + rux * arLen, py + ruy * arLen);
        ctx.lineTo(ax, ay);
        ctx.lineTo(px + tux * athLen, py + tuy * athLen);
        ctx.stroke();
        ctx.globalAlpha = 1;
        label('Az', ax + 7, ay - 2, cCurrent);
        if (Math.abs(arLen) > 5 && Math.abs(athLen) > 5) {
          label('Ar', px + rux * arLen + (arLen > 0 ? 7 : -24), py + ruy * arLen, cBeam);
          label('Aθ', px + tux * athLen + (arLen > 0 ? -26 : 7), py + tuy * athLen, cPhase);
        }
        ctx.restore();
      }

      // Probe circle
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, 2 * Math.PI);
      ctx.fillStyle = cPaper;
      ctx.fill();
      ctx.strokeStyle = cInk;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, 2 * Math.PI);
      ctx.fillStyle = cCurrent;
      ctx.fill();
      label('P', px + 11, py + (showAProj ? 18 : -9));
      ctx.restore();
    }

    ctx.restore();
  }, [
    isVisible,
    viewport,
    halfWidth,
    showE,
    showH,
    showPoynting,
    showARings,
    showKr1,
    showAProj,
    showPsiMap,
    showSaddle,
    termShown,
    levels,
    omegaT,
    probeR,
    probeTheta,
    mode,
    compact,
  ]);

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (compact) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scale = rect.width / (2 * halfWidth);
    const dx = (e.clientX - (rect.left + rect.width / 2)) / scale;
    const dz = -(e.clientY - (rect.top + rect.height / 2)) / scale;
    const r = Math.hypot(dx, dz);
    const theta = Math.abs(dx) * scale <= 4
      ? (dz >= 0 ? 0 : 180)
      : Math.abs(dz) * scale <= 4 ? 90 : (Math.atan2(Math.abs(dx), dz) * 180) / Math.PI;
    const angle = Math.round(theta);
    const radians = angle * Math.PI / 180;
    const limit = .95 * halfWidth / Math.max(Math.sin(radians), aspect * Math.abs(Math.cos(radians)));
    const selected = Math.abs(r - dragRadius.current) * scale <= 4 && dragRadius.current <= limit
      ? dragRadius.current
      : Number(Math.max(.08, Math.min(limit, r)).toFixed(3));
    updateProbe(selected, angle, omegaT);
  };

  function togglePlayback() {
    if (speed === 0) setSpeed(.2);
    setPlaying(!playing);
  }

  if (compact) {
    return (
      <MathProse>
        <div style={{ border: '1px solid var(--c-rule)', borderRadius: 8, overflow: 'hidden', background: 'var(--c-paper)' }}>
          <div style={{ padding: '7px 10px', borderBottom: '1px solid var(--c-rule)', fontSize: 12, fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{title}</span>
            <button type="button" className="ibtn sm ghost" aria-label={(playing ? '暂停' : '播放') + title} onClick={togglePlayback}>
              {playing ? <Pause size={12} /> : <Play size={12} />}
            </button>
          </div>
          <canvas ref={canvasRef} role="img" aria-label={title} style={{ width: '100%', height: 280, display: 'block' }} />
        </div>
      </MathProse>
    );
  }

  const theta = probeTheta * Math.PI / 180;
  const kr = 2 * Math.PI * probeR;
  const onAxis = probeTheta === 0 || probeTheta === 180;
  const broadside = probeTheta === 90;
  const electric = mode === 'electric';
  const zw = electric ? electricWaveImpedance(kr) : magneticWaveImpedance(kr);
  const { sumOverFar, bracketPhaseDeg } = hertzTerms(kr);
  const outOfView = probeR * Math.max(Math.abs(Math.sin(theta)), aspect * Math.abs(Math.cos(theta))) > halfWidth * .95;
  const displayRadius = distanceText(probeR);

  function move(r: number, angle: number, wt = omegaT) {
    setManualWidth(null);
    updateProbe(r, angle, wt);
  }

  function turn(angle: number) {
    if (manualWidth !== null && manualWidth < fitWidth) setManualWidth(null);
    updateProbe(probeR, angle, omegaT);
  }

  function slideDistance(r: number) {
    // Move across a fixed drawing until the probe gets too close to an edge or the source.
    const required = probeHalfWidth(r, aspect);
    setManualWidth(required > halfWidth || required < halfWidth * .32 ? required : halfWidth);
    updateProbe(r, probeTheta, omegaT);
  }

  function reset() {
    setPlaying(false);
    setSpeed(.2);
    setTermShown('all');
    setShowE(true);
    setShowH(true);
    setShowPoynting(false);
    setShowARings(false);
    setShowAProj(false);
    setShowKr1(true);
    setShowPsiMap(false);
    setShowSaddle(false);
    setManualLevels(null);
    move(baseline.rLambda, baseline.thetaDeg, baseline.omegaT);
  }

  function reading(field: 'E' | 'H', component: string, phasor: Parameters<typeof cAbs>[0], instant: number, zero: boolean) {
    const factor = field === 'E' ? 1 : 1e3;
    return (
      <div className="hz-value" data-field={field + component}>
        <span><b>{field}<sub>{component}</sub></b> = {phasorLabel(phasor, zero, factor)} {field === 'E' ? 'V/m' : 'mA/m'}</span>
        <span>{instantLabel(instant, zero, factor)}</span>
      </div>
    );
  }

  function fields() {
    if (electric) {
      const ph = hertzFieldsPhasor(probeR, theta);
      const inst = hertzFieldsInstant(probeR, theta, omegaT);
      return <>
        {reading('E', 'θ', ph.Etheta, inst.Etheta, onAxis)}
        {reading('E', 'r', ph.Er, inst.Er, broadside)}
        {reading('H', 'φ', ph.Hphi, inst.Hphi, onAxis)}
      </>;
    }
    const ph = loopFieldsPhasor(probeR, theta, smallLoop);
    const inst = loopFieldsInstant(probeR, theta, omegaT, smallLoop);
    return <>
      {reading('E', 'φ', ph.Ephi, inst.Ephi, onAxis)}
      {reading('H', 'r', ph.Hr, inst.Hr, broadside)}
      {reading('H', 'θ', ph.Htheta, inst.Htheta, onAxis)}
    </>;
  }

  return (
    <div className="sbx hz-probe" id={id} data-no-math="true">
      <div className="hz-top">
        <strong><span>S2</span> {title}</strong>
        <span>λ = 1 m　{electric ? '电流元长 2 cm' : '小环半径 1 cm'}　电流峰值 1 A</span>
        <button type="button" onClick={reset}><RotateCcw size={15} />复位</button>
      </div>

      <div className="hz-grid">
        <div className="hz-map">
          <div className="hz-key">
            <span>在右半图拖动探针 P</span>
            {showE && <span className="hz-contour">{electric ? '电场线' : '磁场线'}</span>}
            {showH && <span className="hz-marks">{electric ? '磁场' : '电场'} ⊙ 出纸面　⊗ 入纸面</span>}
          </div>
          <canvas ref={canvasRef} role="img"
            aria-label={`子午面瞬时场图。探针 P 距源 ${displayRadius} λ，与正 z 轴夹角 ${probeTheta}°。可用距离和角度滑块移动。`}
            style={{ cursor: draggingProbe ? 'grabbing' : 'crosshair' }}
            onPointerDown={e => {
              e.currentTarget.setPointerCapture(e.pointerId);
              dragRadius.current = probeR;
              setDraggingProbe(true);
              setManualWidth(halfWidth);
              handleCanvasPointer(e);
            }}
            onPointerMove={e => {
              if (draggingProbe && e.currentTarget.hasPointerCapture(e.pointerId)) handleCanvasPointer(e);
            }}
            onLostPointerCapture={() => setDraggingProbe(false)}
            onPointerCancel={() => setDraggingProbe(false)}
          />
          <div className="hz-play">
            <button type="button" onClick={togglePlayback}>
              {playing ? <Pause size={15} /> : <Play size={15} />}
              {playing ? '暂停' : '播放'}
            </button>
            <button type="button" title="单步推进 π/12" onClick={() => {
              setPlaying(false);
              updateProbe(probeR, probeTheta, (omegaT + Math.PI / 12) % (2 * Math.PI));
            }}><SkipForward size={15} />+15°</button>
            <input type="range" min={0} max={360} step={1} aria-label="瞬时相位 ωt（度）"
              value={Math.round(omegaT * 180 / Math.PI)} onChange={e => {
                setPlaying(false);
                updateProbe(probeR, probeTheta, Number(e.target.value) * Math.PI / 180);
              }} />
            <span>ωt = {Math.round(omegaT * 180 / Math.PI)}°</span>
          </div>
        </div>

        <div className="hz-panel">
          <div className="hz-choice" role="group" aria-label="固定距离切换探针方向">
            {[0, 90, 180].map(angle => (
              <button type="button" key={angle} aria-pressed={probeTheta === angle}
                onClick={() => turn(angle)}>{angle === 90 ? '侧面' : '轴上'} {angle}°</button>
            ))}
          </div>
          <div className="hz-readings">
            <div className="hz-point">
              <strong>P 点全场</strong>
              <span>r = {displayRadius} λ　θ = {probeTheta}°　kr = {kr.toFixed(3)}</span>
            </div>
            <div className="hz-value hz-label"><span>峰值 ∠ 初相（相对源电流）</span><span>瞬时值（同单位）</span></div>
            {fields()}
            <div className="hz-explain" role="status">
              {onAxis
                ? <>轴线上仍有径向{electric ? '电' : '磁'}场。两个横向分量均为零，波阻抗无定义。</>
                : <>
                    <span>{broadside && '正侧面径向分量为零。'}Z<sub>w</sub> = {zw.magOhm.toFixed(1)} Ω ∠ {zw.phaseDeg.toFixed(2)}°</span>
                    <span>{electric ? 'E' : 'H'}<sub>θ</sub> 相对当地辐射项为 {sumOverFar.toFixed(3)} 倍，落后 {Math.abs(bracketPhaseDeg).toFixed(1)}°。</span>
                  </>}
            </div>
          </div>
          <div className="hz-controls">
            <label>距源 r
              <input type="range" aria-label="探针距离 r（波长）" min={Math.min(.08, probeR)} step={.001}
                max={Math.max(4, Math.ceil(probeR))} value={probeR} aria-valuetext={displayRadius + ' λ'}
                onChange={e => slideDistance(Number(e.target.value))} />
              <b>{displayRadius} λ</b>
            </label>
            <div className="hz-choice" role="group" aria-label="固定角度切换探针距离">
              {stations.map(([r, name]) => (
                <button type="button" key={name} aria-pressed={Math.abs(probeR - r) < 1e-10}
                  onClick={() => move(r, probeTheta)}>{name}</button>
              ))}
            </div>
            <label>与 +z 轴夹角 θ
              <input type="range" aria-label="探针角度 θ（度）" min={0} max={180} step={1}
                value={probeTheta} onChange={e => turn(Number(e.target.value))} />
              <b>{probeTheta}°</b>
            </label>
            <div className="hz-near">
              <button type="button" onClick={() => move(.6, 60)} aria-pressed={probeR === .6 && probeTheta === 60}>近处对照</button>
              <span>同时改为 0.60 λ、60°</span>
            </div>
          </div>
        </div>
      </div>
      {outOfView && <div className="hz-alert">探针在视野边缘或图外。
        <button type="button" onClick={() => setManualWidth(null)}>适配探针</button>
      </div>}
      <div className="hz-terms">
        <div className="hz-choice" role="group" aria-label="选择场线示意">
          {terms.map(([key, name]) => (
            <button key={key} type="button" aria-pressed={showE && termShown === key}
              onClick={() => { setShowE(true); setTermShown(key); }}>{name}</button>
          ))}
        </div>
        <span>只切换场线，读数保持全场</span>
      </div>
      {termShown !== 'all' && showE && <div className="hz-note">{termShown === 'rad'
        ? '辐射项只有极向分量，场线沿圆弧分布。'
        : '感应项与准静态项的场线形状相同，幅度和相位不同。'}</div>}
      {showAProj && electric && <div className="hz-note">沿 +z 方向的 A<sub>z</sub> 在球坐标中的投影为 A<sub>r</sub> = A<sub>z</sub> cos θ，A<sub>θ</sub> = −A<sub>z</sub> sin θ。</div>}
      <details className="hz-layers">
        <summary>图层、视野与播放速度</summary>
        <div className="hz-options">
          <label><input type="checkbox" checked={showE} onChange={e => setShowE(e.target.checked)} />{electric ? '电场线' : '磁场线'} Ψ</label>
          <label><input type="checkbox" checked={showH} onChange={e => setShowH(e.target.checked)} />{electric ? '磁场' : '电场'} ⊙/⊗</label>
          <label><input type="checkbox" checked={showPoynting} onChange={e => setShowPoynting(e.target.checked)} />坡印廷流</label>
          <label><input type="checkbox" checked={showKr1} onChange={e => setShowKr1(e.target.checked)} />kr = 1 参考圈</label>
          {electric && <>
            <label><input type="checkbox" checked={showARings} onChange={e => setShowARings(e.target.checked)} />A 等相位圆</label>
            <label><input type="checkbox" checked={showAProj} onChange={e => setShowAProj(e.target.checked)} />A<sub>z</sub> 球投影</label>
          </>}
          <label><input type="checkbox" checked={showPsiMap && termShown === 'all'} disabled={termShown !== 'all'} onChange={e => setShowPsiMap(e.target.checked)} />通量函数色图</label>
          <label><input type="checkbox" checked={showSaddle && termShown === 'all'} disabled={termShown !== 'all'} onChange={e => setShowSaddle(e.target.checked)} />高亮脱壳鞍点</label>
        </div>
        <div className="hz-settings">
          <label>视野半宽
            <input type="range" min={.4} max={Math.max(6, halfWidth, fitWidth)} step={.1}
              value={halfWidth} onChange={e => setManualWidth(Number(e.target.value))} />
            <b>{halfWidth.toFixed(1)} λ</b>
          </label>
          <label>播放速度
            <input type="range" min={0} max={1} step={.05} aria-label="播放速度" value={speed} onChange={e => {
              setSpeed(Number(e.target.value));
              if (Number(e.target.value) === 0) setPlaying(false);
            }} />
            <b>{speed.toFixed(2)} T/s</b>
          </label>
          <div className="hz-choice" role="group" aria-label="等值线级数">
            <span>等值线级数</span>
            <button type="button" aria-pressed={manualLevels === null} onClick={() => setManualLevels(null)}>自动 · {autoLevels}</button>
            {[8, 12, 16, 24].map(n => (
              <button key={n} type="button" aria-pressed={manualLevels === n} onClick={() => setManualLevels(n)}>{n}</button>
            ))}
          </div>
        </div>
        <div className="hz-note">取电流正峰为相位零点，瞬时值等于峰值乘以 cos(ωt + 初相)。图中源符号标示方向，尺寸经过放大。虚线半圆表示等距位置。{showKr1 && '紫色虚线圈标出 kr = 1。'}</div>
      </details>
    </div>
  );
}
