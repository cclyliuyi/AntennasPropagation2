import { useEffect, useRef, useState } from 'react';
import { Play, Pause, SkipForward, RotateCcw } from 'lucide-react';
import {
  hertzFieldsPhasor,
  hertzFieldsInstant,
  hertzStreamFunction,
  electricWaveImpedance,
  loopFieldsPhasor,
  loopFieldsInstant,
  loopStreamFunction,
  magneticWaveImpedance,
  cAbs,
  cArgDeg,
} from '../../kernel/radiation/index.ts';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { MathProse } from '../RichText.tsx';

type TermSelection = 'all' | 'rad' | 'ind' | 'qs';

export interface HertzProbeState {
  rLambda: number;
  thetaDeg: number;
  omegaT: number;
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
  title = '赫兹偶极子子午面精确场线（通量函数 Ψ 等值线）',
  mode = 'electric',
  compact = false,
  externalPreset,
  probe,
  onProbeChange,
}: HertzFieldLinesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [halfWidth, setHalfWidth] = useState(1.6); // λ
  const [showE, setShowE] = useState(true);
  const [showH, setShowH] = useState(true);
  const [showPoynting, setShowPoynting] = useState(false);
  const [showARings, setShowARings] = useState(false);
  const [showKr1, setShowKr1] = useState(true);
  const [showAProj, setShowAProj] = useState(false);
  const [showPsiMap, setShowPsiMap] = useState(false);
  const [showSaddle, setShowSaddle] = useState(false);
  const [termShown, setTermShown] = useState<TermSelection>('all');
  const [levels, setLevels] = useState(12);
  const [playing, setPlaying] = useState(!compact);
  const [speed, setSpeed] = useState(0.2);
  const [localOmegaT, setLocalOmegaT] = useState(0.4);
  const [localR, setLocalR] = useState(0.6);
  const [localTheta, setLocalTheta] = useState(60);
  const [draggingProbe, setDraggingProbe] = useState(false);

  const probeR = probe?.rLambda ?? localR;
  const probeTheta = probe?.thetaDeg ?? localTheta;
  const omegaT = localOmegaT;

  const updateProbe = (r: number, theta: number, wt: number) => {
    setLocalR(r);
    setLocalTheta(theta);
    setLocalOmegaT(wt);
    onProbeChange?.({ rLambda: r, thetaDeg: theta, omegaT: wt });
  };

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.showE === 'boolean') setShowE(externalPreset.showE);
    if (typeof externalPreset.showH === 'boolean') setShowH(externalPreset.showH);
    if (typeof externalPreset.showARings === 'boolean') setShowARings(externalPreset.showARings);
    if (typeof externalPreset.showAProj === 'boolean') setShowAProj(externalPreset.showAProj);
    if (typeof externalPreset.showKr1 === 'boolean') setShowKr1(externalPreset.showKr1);
    if (typeof externalPreset.playing === 'boolean') setPlaying(externalPreset.playing);
    if (
      externalPreset.termShown === 'all' ||
      externalPreset.termShown === 'rad' ||
      externalPreset.termShown === 'ind' ||
      externalPreset.termShown === 'qs'
    ) {
      setTermShown(externalPreset.termShown);
    }
    if (typeof externalPreset.probeR === 'number' || typeof externalPreset.probeThetaDeg === 'number') {
      const nr = typeof externalPreset.probeR === 'number' ? externalPreset.probeR : probeR;
      const nt = typeof externalPreset.probeThetaDeg === 'number' ? externalPreset.probeThetaDeg : probeTheta;
      updateProbe(nr, nt, omegaT);
    }
  }, [externalPreset]);

  // Animation loop (~28fps, local omegaT only; auto-pauses offscreen or under prefers-reduced-motion)
  const isVisible = useElementVisible(canvasRef);
  const reducedMotion = usePrefersReducedMotion();
  useEffect(() => {
    if (!playing || !isVisible || reducedMotion) return;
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
  }, [playing, speed, isVisible, reducedMotion]);

  // Render canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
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

    const cPaper = getVar('--c-paper', '#FAFAF7');
    const cEfield = getVar('--c-efield', '#0D7A6F');
    const cHfield = getVar('--c-hfield', '#C85A17');
    const cBeam = getVar('--c-beam', '#1E7E6C');
    const cReactive = getVar('--c-reactive', '#7B5EA7');
    const cCurrent = getVar('--c-current', '#B85C00');
    const cPhase = getVar('--c-phase', '#2B5EA7');
    const cRule = getVar('--c-rule2', '#CFCBC0');
    const cInk = getVar('--c-ink', '#18181A');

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

    const stream = mode === 'electric' ? hertzStreamFunction : loopStreamFunction;
    // The dual field has the same shape with a +π/2 current-phase shift.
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
        grid[j * nx + i] = stream(r, theta, omegaT, termShown);
      }
    }

    // Optional debug Psi pseudocolor underlay (Spec §13.2 visual redline!)
    if (showPsiMap) {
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
      ctx.lineWidth = termShown === 'rad' ? 1.55 : 1.35;
      if (termShown === 'ind') ctx.setLineDash([8, 4]);
      else if (termShown === 'qs') ctx.setLineDash([2.5, 3]);

      const halfCount = Math.max(2, Math.round(levels / 2));
      if (termShown === 'qs') {
        // Follow the signed quasistatic flux through both half cycles.
        const polarity = Math.sign(Math.sin(psiWt));
        for (let k = 1; k <= levels; k++) {
          const lv = polarity * (k / (levels + 1)) * (1.3 / halfWidth);
          drawIsoContours(ctx, grid, nx, ny, lv, cellW, cellH);
        }
      } else {
        for (let k = 1; k <= halfCount; k++) {
          const lv = (k / (halfCount + 0.6)) * 1.15;
          drawIsoContours(ctx, grid, nx, ny, lv, cellW, cellH);
          drawIsoContours(ctx, grid, nx, ny, -lv, cellW, cellH);
        }
      }
      ctx.restore();
    }

    // Saddle point highlight (where E_theta = 0 on equator theta = 90 deg -> field-line pinch-off!)
    if (showSaddle && termShown === 'all') {
      ctx.save();
      ctx.strokeStyle = cCurrent;
      ctx.fillStyle = cCurrent;
      const samples = 240;
      let prevVal = NaN;
      let prevR = 0.06;
      for (let s = 1; s <= samples; s++) {
        const r = 0.06 + (s / samples) * (halfX - 0.06);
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
      const cols = compact ? 13 : 21;
      const rows = compact ? 9 : 13;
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
          const val =
            mode === 'electric'
              ? signX * hertzFieldsInstant(r, theta, omegaT).Hphi
              : signX * loopFieldsInstant(r, theta, omegaT, { currentA: 1, radiusM: 0.05 }).Ephi / 376.73;
          const mag = Math.abs(val);
          const rad = Math.min(7.5, Math.sqrt(mag * (mode === 'electric' ? 140 : 4000)) * 2.1);
          if (rad < 1.2) continue;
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
          const inst = hertzFieldsInstant(r, theta, psiWt);
          const sr = inst.Etheta * inst.Hphi;
          const st = -inst.Er * inst.Hphi;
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
          ctx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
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

      // Radius vector from origin
      ctx.save();
      ctx.strokeStyle = cRule;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.restore();

      if (showAProj && mode === 'electric') {
        const L = 44; // Az length upward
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
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.fillStyle = cCurrent;
        ctx.fillText('Az', ax + 4, ay);
        ctx.fillStyle = cBeam;
        ctx.fillText('Ar = Az cosθ', px + rux * arLen + 4, py + ruy * arLen - 2);
        ctx.fillStyle = cPhase;
        ctx.fillText('Aθ = −Az sinθ', px + tux * athLen - 64, py + tuy * athLen + 12);
        ctx.restore();
      }

      // Probe circle
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, 2 * Math.PI);
      ctx.fillStyle = cPaper;
      ctx.fill();
      ctx.strokeStyle = cInk;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, 2 * Math.PI);
      ctx.fillStyle = cCurrent;
      ctx.fill();
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillStyle = cInk;
      ctx.fillText(`P(${probeR.toFixed(2)}λ, ${probeTheta.toFixed(0)}°)`, px + 10, py - 8);
      ctx.restore();
    }

    // Bottom status note (omit in compact mode where header already describes the panel)
    if (!compact) {
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.fillStyle = getVar('--c-ink3', '#6E6D68');
      const modeNote =
        mode === 'electric'
          ? termShown === 'qs'
            ? '准静极限下，场线形状与静电偶极子 sin²θ/r = const 相同'
            : `电基本振子 · 通量函数 Ψ 等值线 + Hφ ⊙/⊗ · ωt = ${((omegaT * 180) / Math.PI).toFixed(0)}°`
          : `磁基本振子（小环对偶）· 磁场线 Ψ 等值线 + Eφ ⊙/⊗`;
      ctx.fillText(modeNote, 10, cssH - 10);
    }

    ctx.restore();
  }, [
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
    const r = Math.max(0.08, Math.min(halfWidth * 0.95, Math.hypot(dx, dz)));
    const theta = Math.max(2, Math.min(178, (Math.atan2(Math.abs(dx), dz) * 180) / Math.PI));
    updateProbe(Number(r.toFixed(3)), Math.round(theta), omegaT);
  };

  // Probe live values for readout drawer
  const thRad = (probeTheta * Math.PI) / 180;
  const kr = 2 * Math.PI * probeR;
  const elecPh = hertzFieldsPhasor(probeR, thRad);
  const elecInst = hertzFieldsInstant(probeR, thRad, omegaT);
  const loopPh = loopFieldsPhasor(probeR, thRad, { currentA: 1, radiusM: 0.05 });
  const zw = mode === 'electric' ? electricWaveImpedance(kr) : magneticWaveImpedance(kr);

  if (compact) {
    return (
      <MathProse>
      <div style={{ border: '1px solid var(--c-rule)', borderRadius: 8, overflow: 'hidden', background: 'var(--c-paper)' }}>
        <div style={{ padding: '7px 10px', borderBottom: '1px solid var(--c-rule)', fontSize: 12, fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{title}</span>
          <button type="button" className="ibtn sm ghost" onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause size={12} /> : <Play size={12} />}
          </button>
        </div>
        <canvas ref={canvasRef} style={{ width: '100%', height: 280, display: 'block' }} />
      </div>
      </MathProse>
    );
  }

  return (
    <MathProse>
    <div className="sbx" id={id}>
      <div className="sbx-h">
        <span className="sb-id">S2</span>
        <span className="sb-t">{title}</span>
        <span style={{ flex: 1 }} />
        <button type="button" className="ibtn sm" onClick={() => setPlaying((p) => !p)}>
          {playing ? <Pause size={13} /> : <Play size={13} />}
          {playing ? '暂停' : '播放'}
        </button>
        <button
          type="button"
          className="ibtn sm ghost"
          title="单步推进 π/12"
          onClick={() => {
            setPlaying(false);
            updateProbe(probeR, probeTheta, (omegaT + Math.PI / 12) % (2 * Math.PI));
          }}
        >
          <SkipForward size={13} /> +15°
        </button>
      </div>

      <div className="ch02-s2-grid">
        <div>
          <canvas
            ref={canvasRef}
            style={{ width: '100%', height: 430, display: 'block', cursor: draggingProbe ? 'grabbing' : 'crosshair', touchAction: 'none' }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDraggingProbe(true);
              handleCanvasPointer(e);
            }}
            onPointerMove={(e) => {
              if (draggingProbe) handleCanvasPointer(e);
            }}
            onPointerUp={() => setDraggingProbe(false)}
          />
        </div>

        {/* Right probe readout & layer drawer */}
        <div style={{ borderLeft: '1px solid var(--c-rule)', padding: 12, display: 'flex', flexDirection: 'column', gap: 10, background: 'var(--c-panel)', fontSize: 12.5 }}>
          <div style={{ fontWeight: 600, color: 'var(--c-ink)', display: 'flex', justifyContent: 'space-between' }}>
            <span>实时探针读数</span>
            <span className="num" style={{ color: 'var(--c-phase)' }}>kr = {kr.toFixed(2)}</span>
          </div>
          <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-sunk)', display: 'grid', gap: 4 }} className="num">
            <div>位置：r = {probeR.toFixed(2)}λ，θ = {probeTheta}°</div>
            {mode === 'electric' ? (
              <>
                <div style={{ color: 'var(--c-efield)' }}>
                  E_θ = {cAbs(elecPh.Etheta).toFixed(3)} ∠ {cArgDeg(elecPh.Etheta).toFixed(1)}° V/m
                </div>
                <div style={{ color: 'var(--c-efield)' }}>
                  E_r = {cAbs(elecPh.Er).toFixed(3)} ∠ {cArgDeg(elecPh.Er).toFixed(1)}° V/m
                </div>
                <div style={{ color: 'var(--c-hfield)' }}>
                  H_φ = {(cAbs(elecPh.Hphi) * 1e3).toFixed(3)} ∠ {cArgDeg(elecPh.Hphi).toFixed(1)}° mA/m
                </div>
                <div style={{ color: 'var(--c-ink2)', fontSize: 11.5 }}>
                  瞬时 E_θ(t) = {elecInst.Etheta.toFixed(3)} V/m
                </div>
              </>
            ) : (
              <>
                <div style={{ color: 'var(--c-efield)' }}>
                  E_φ = {cAbs(loopPh.Ephi).toFixed(3)} ∠ {cArgDeg(loopPh.Ephi).toFixed(1)}° V/m
                </div>
                <div style={{ color: 'var(--c-hfield)' }}>
                  H_θ = {(cAbs(loopPh.Htheta) * 1e3).toFixed(3)} ∠ {cArgDeg(loopPh.Htheta).toFixed(1)}° mA/m
                </div>
              </>
            )}
            <div style={{ color: 'var(--c-amp)' }}>
              Z_w = {zw.magOhm.toFixed(1)} Ω ∠ {zw.phaseDeg.toFixed(1)}°
            </div>
          </div>

          <div>
            <div style={{ fontSize: 11.5, color: 'var(--c-ink3)', marginBottom: 4 }}>通量函数分解（仅全场等值线代表精确场线）</div>
            <div className="seg" style={{ width: '100%' }}>
              {([
                { k: 'all', lb: '全部' },
                { k: 'rad', lb: '辐射项' },
                { k: 'ind', lb: '感应项' },
                { k: 'qs', lb: '准静极限' },
              ] as const).map((it) => (
                <button
                  key={it.k}
                  type="button"
                  aria-pressed={termShown === it.k}
                  onClick={() => setTermShown(it.k)}
                >
                  {it.lb}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
            <label className="chk"><input type="checkbox" checked={showE} onChange={(e) => setShowE(e.target.checked)} /> 电场线 Ψ</label>
            <label className="chk"><input type="checkbox" checked={showH} onChange={(e) => setShowH(e.target.checked)} /> 磁场 ⊙/⊗</label>
            <label className="chk"><input type="checkbox" checked={showPoynting} onChange={(e) => setShowPoynting(e.target.checked)} /> 坡印廷流</label>
            <label className="chk"><input type="checkbox" checked={showARings} onChange={(e) => setShowARings(e.target.checked)} /> A 等相位圆</label>
            <label className="chk"><input type="checkbox" checked={showKr1} onChange={(e) => setShowKr1(e.target.checked)} /> kr = 1 界</label>
            <label className="chk"><input type="checkbox" checked={showAProj} onChange={(e) => setShowAProj(e.target.checked)} /> Az 球投影</label>
            <label className="chk"><input type="checkbox" checked={showPsiMap} onChange={(e) => setShowPsiMap(e.target.checked)} /> Ψ 伪彩验线</label>
            <label className="chk"><input type="checkbox" checked={showSaddle} onChange={(e) => setShowSaddle(e.target.checked)} /> 高亮脱壳鞍点</label>
          </div>

          <label className="sl" data-tok="geom">
            <span className="lb">
              <span>视野半宽</span>
              <b className="num">{halfWidth.toFixed(1)} λ</b>
            </span>
            <input type="range" min={0.4} max={3.6} step={0.1} value={halfWidth} onChange={(e) => setHalfWidth(parseFloat(e.target.value))} />
          </label>

          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span style={{ fontSize: 11.5, color: 'var(--c-ink3)' }}>等值线条数</span>
            <div className="seg">
              {[8, 12, 16, 24].map((n) => (
                <button key={n} type="button" aria-pressed={levels === n} onClick={() => setLevels(n)}>{n}</button>
              ))}
            </div>
          </div>

          <div className="row" style={{ justifyContent: 'space-between' }}>
            <button
              type="button"
              className="ibtn sm ghost"
              onClick={() => {
                setHalfWidth(1.6);
                setTermShown('all');
                setShowE(true);
                setShowH(true);
                setShowPsiMap(false);
                setShowSaddle(false);
                updateProbe(0.6, 60, 0.4);
              }}
            >
              <RotateCcw size={12} /> 复位默认
            </button>
            <span className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>速度 {speed.toFixed(2)} T/s</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            aria-label="播放速度"
            value={speed}
            onChange={(e) => setSpeed(parseFloat(e.target.value))}
          />
        </div>
      </div>
    </div>
      </MathProse>
  );
}
