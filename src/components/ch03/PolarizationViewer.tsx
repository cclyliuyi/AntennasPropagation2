import { useEffect, useMemo, useRef, useState } from 'react';
import { polarizationHint } from './readingConditions.ts';
import { usePreviousSetup } from './usePreviousSetup.ts';
import { Eye, Pause, Play, AlertTriangle } from 'lucide-react';
import {
  jonesFromParams,
  polarizationEllipse,
  polarizationLossFactor,
  type PolarizationEllipseResult,
  type PolarizationSense,
} from '../../kernel/metrics/index.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { MathProse } from '../RichText.tsx';
import { HardwareSpecimenStrip } from '../HardwareSpecimenStrip.tsx';
import { SANDBOX_HARDWARE } from '../../data/hardwareRealismCatalog.ts';

type ViewMode = 'iso' | 'along' | 'facing';
type RxType = 'linear' | 'RHCP' | 'LHCP' | 'elliptical';

interface PolarizationViewerProps {
  externalPreset?: Record<string, unknown> | null;
  onWaveChange?: (res: PolarizationEllipseResult) => void;
}

export function PolarizationViewer({ externalPreset, onWaveChange }: PolarizationViewerProps) {
  // Initialized near Gate G2 starting state: E2/E1 = 0.8, delta = -40°
  const [ratio, setRatio] = useState(0.8);
  const [onlyY, setOnlyY] = useState(false);
  const [deltaDeg, setDeltaDeg] = useState(-40);
  const [viewMode, setViewMode] = useState<ViewMode>('iso');
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(0.5);

  // Receiver panel
  const [showReceiver, setShowReceiver] = useState(true);
  const [rxType, setRxType] = useState<RxType>('linear');
  const [rxTiltDeg, setRxTiltDeg] = useState(0);
  const [rxArDb, setRxArDb] = useState(3);
  const [rxSense, setRxSense] = useState<PolarizationSense>('RH');
  const { previous, remember } = usePreviousSetup(externalPreset, {
    ratio, onlyY, deltaDeg, viewMode, speed, showReceiver, rxType, rxTiltDeg, rxArDb, rxSense,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef(0);

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.ratio === 'number') {
      setOnlyY(false);
      setRatio(externalPreset.ratio);
    }
    if (typeof externalPreset.deltaDeg === 'number') setDeltaDeg(externalPreset.deltaDeg);
    if (typeof externalPreset.showReceiver === 'boolean') setShowReceiver(externalPreset.showReceiver);
    if (typeof externalPreset.rxType === 'string') setRxType(externalPreset.rxType as RxType);
    if (typeof externalPreset.rxTiltDeg === 'number') setRxTiltDeg(externalPreset.rxTiltDeg);
    if (typeof externalPreset.viewMode === 'string') setViewMode(externalPreset.viewMode as ViewMode);
  }, [externalPreset]);

  const e1 = onlyY ? 0 : 1;
  const e2 = onlyY ? 1 : ratio;

  const wave = useMemo(() => polarizationEllipse(e1, e2, deltaDeg), [e1, e2, deltaDeg]);

  useEffect(() => {
    onWaveChange?.(wave);
  }, [wave, onWaveChange]);

  const rxJones = useMemo(() => {
    if (rxType === 'linear') return jonesFromParams(Infinity, rxTiltDeg, 'linear');
    if (rxType === 'RHCP') return jonesFromParams(0, 0, 'RH');
    if (rxType === 'LHCP') return jonesFromParams(0, 0, 'LH');
    return jonesFromParams(rxArDb, rxTiltDeg, rxSense);
  }, [rxType, rxTiltDeg, rxArDb, rxSense]);

  const plfRes = useMemo(() => polarizationLossFactor(rxJones, wave.jones), [rxJones, wave.jones]);

  // 3D Helix + Wall Sinusoids + Front Ellipse Screen animation loop (local phaseRef, auto-pauses offscreen)
  const isVisible = useElementVisible(canvasRef);
  const reducedMotion = usePrefersReducedMotion();
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let lastDraw = 0;
    const shouldAnimate = playing && isVisible && !reducedMotion;

    const draw = (ts: number) => {
      if (shouldAnimate) {
        rafId = requestAnimationFrame(draw);
      }
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      if (shouldAnimate) {
        phaseRef.current = (phaseRef.current + dt * speed * 2 * Math.PI) % (2 * Math.PI);
        if (ts - lastDraw < 34) return; // ~29fps smooth & low CPU
      }
      lastDraw = ts;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(320, Math.round(rect.width));
      const h = Math.max(280, Math.round(rect.height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const st = getComputedStyle(canvas);
      const cPanel = st.getPropertyValue('--c-panel').trim() || '#fff';
      const cSunk = st.getPropertyValue('--c-sunk').trim() || '#f4f2ec';
      const cRule = st.getPropertyValue('--c-rule').trim() || '#e4e2dc';
      const cRule2 = st.getPropertyValue('--c-rule2').trim() || '#cfcbc1';
      const cInk = st.getPropertyValue('--c-ink').trim() || '#1a1d23';
      const cInk2 = st.getPropertyValue('--c-ink2').trim() || '#555b68';
      const cInk3 = st.getPropertyValue('--c-ink3').trim() || '#8a8f9a';
      const cEf = st.getPropertyValue('--c-efield').trim() || '#0e8f80';
      const cBeam = st.getPropertyValue('--c-beam').trim() || '#1f5fd6';
      const cPhase = st.getPropertyValue('--c-phase').trim() || '#7148d1';
      const cHf = st.getPropertyValue('--c-hfield').trim() || '#d9731a';

      ctx.fillStyle = cPanel;
      ctx.fillRect(0, 0, w, h);

      const wt = phaseRef.current;
      const dRad = (deltaDeg * Math.PI) / 180;
      const normMax = Math.max(1, Math.hypot(e1, e2));
      const a1 = e1 / normMax;
      const a2 = e2 / normMax;

      if (viewMode === 'along' || viewMode === 'facing') {
        // Orthographic transverse view looking ALONG +z (away from observer) or FACING -z (wave coming toward you)
        // Right-handed xyz:
        // Looking ALONG +z (from behind wave): +x is RIGHT, +y is UP (Wait: if z goes INTO screen, x right, y down? Check right-hand rule: x × y = z.
        // If x = RIGHT (+1,0), y = UP (0,+1) on screen, then x × y points OUT OF screen (toward viewer)!
        // Therefore:
        //   FACING the wave (+z coming OUT toward viewer): +x = RIGHT, +y = UP.
        //   LOOKING ALONG +z (+z going INTO screen away from viewer): +x = LEFT (or +x = RIGHT and +y = DOWN).
        // Let's keep +y UP in both views so it's intuitive:
        //   Along +z (into screen): +x points LEFT, +y points UP (check: (-1,0,0) × (0,1,0) = (0,0,-1) wait screen-y is inverted, in 3D right-handed (+x left, +y up) => x × y points INTO screen = +z!).
        // Let's verify RHCP (delta = -90° => Ex = cos(wt), Ey = cos(wt - 90°) = sin(wt)):
        //   At wt=0: (Ex=1, Ey=0). At wt=90°: (Ex=0, Ey=1).
        //   In ALONG +z (+x LEFT, +y UP): wt=0 is LEFT (9 o'clock), wt=90° is UP (12 o'clock) => CLOCKWISE!! RHCP!!
        //   In FACING -z (+x RIGHT, +y UP): wt=0 is RIGHT (3 o'clock), wt=90° is UP (12 o'clock) => COUNTER-CLOCKWISE!
        // EXACTLY MATCHES IEEE STD 145!!
        const cx = w * 0.5;
        const cy = h * 0.52;
        const R = Math.min(w, h) * 0.34;
        const xSign = viewMode === 'along' ? -1 : 1; // +x is left when looking along +z, right when facing wave

        // Subtle grid
        ctx.strokeStyle = cRule;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - R * 1.18, cy);
        ctx.lineTo(cx + R * 1.18, cy);
        ctx.moveTo(cx, cy - R * 1.18);
        ctx.lineTo(cx, cy + R * 1.18);
        ctx.stroke();

        // Axis labels
        ctx.fillStyle = cInk2;
        ctx.font = '12px var(--f-mono), monospace';
        ctx.fillText(viewMode === 'along' ? '← +x' : '+x →', viewMode === 'along' ? cx - R * 1.16 : cx + R * 0.96, cy - 6);
        ctx.fillText('+y ↑', cx + 6, cy - R * 1.05);

        // +z propagation symbol (⊗ into screen for along, ⊙ out of screen for facing)
        ctx.strokeStyle = cBeam;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx + R * 1.05, cy + R * 0.92, 9, 0, Math.PI * 2);
        ctx.stroke();
        if (viewMode === 'along') {
          ctx.beginPath();
          ctx.moveTo(cx + R * 1.05 - 5, cy + R * 0.92 - 5);
          ctx.lineTo(cx + R * 1.05 + 5, cy + R * 0.92 + 5);
          ctx.moveTo(cx + R * 1.05 + 5, cy + R * 0.92 - 5);
          ctx.lineTo(cx + R * 1.05 - 5, cy + R * 0.92 + 5);
          ctx.stroke();
          ctx.fillStyle = cBeam;
          ctx.fillText('+z (远离你)', cx + R * 1.05 - 78, cy + R * 0.92 + 4);
        } else {
          ctx.fillStyle = cBeam;
          ctx.beginPath();
          ctx.arc(cx + R * 1.05, cy + R * 0.92, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillText('+z (迎面飞来)', cx + R * 1.05 - 92, cy + R * 0.92 + 4);
        }

        // Ellipse trace
        ctx.strokeStyle = cEf;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const ph = (i / 120) * 2 * Math.PI;
          const ex = a1 * Math.cos(ph);
          const ey = a2 * Math.cos(ph + dRad);
          const sx = cx + xSign * ex * R;
          const sy = cy - ey * R;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();

        // Instantaneous E(t) vector + component projections
        const curEx = a1 * Math.cos(wt);
        const curEy = a2 * Math.cos(wt + dRad);
        const tipX = cx + xSign * curEx * R;
        const tipY = cy - curEy * R;

        // Projection dashes
        ctx.strokeStyle = cRule2;
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(tipX, cy);
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(cx, tipY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Component bars
        ctx.strokeStyle = cPhase;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(tipX, cy);
        ctx.stroke();
        ctx.strokeStyle = cHf;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, tipY);
        ctx.stroke();

        // E arrow
        ctx.strokeStyle = cEf;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();
        ctx.fillStyle = cEf;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 4.5, 0, Math.PI * 2);
        ctx.fill();

        // Rotation sense arc on screen (matches physical apparent rotation!)
        if (wave.sense !== 'linear') {
          // On screen: RHCP is CW when 'along', CCW when 'facing'
          const screenCW = (wave.sense === 'RH') === (viewMode === 'along');
          ctx.strokeStyle = cBeam;
          ctx.lineWidth = 1.6;
          const ar = R * 0.36;
          ctx.beginPath();
          if (screenCW) {
            ctx.arc(cx, cy, ar, -Math.PI * 0.75, -Math.PI * 0.15, false);
          } else {
            ctx.arc(cx, cy, ar, -Math.PI * 0.15, -Math.PI * 0.75, true);
          }
          ctx.stroke();
          // Arrowhead at end
          const endAng = screenCW ? -Math.PI * 0.15 : -Math.PI * 0.75;
          const ax = cx + ar * Math.cos(endAng);
          const ay = cy + ar * Math.sin(endAng);
          ctx.fillStyle = cBeam;
          ctx.beginPath();
          ctx.arc(ax, ay, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Top badge text
        ctx.fillStyle = cInk;
        ctx.font = '600 12.5px var(--f-mono), monospace';
        const senseText =
          wave.sense === 'RH' ? '右旋 RHCP/RH' : wave.sense === 'LH' ? '左旋 LHCP/LH' : '线极化 Linear';
        ctx.fillText(
          `${senseText} · AR = ${Number.isFinite(wave.arDb) ? `${wave.arDb.toFixed(2)} dB` : '∞ (线极化)'}`,
          14,
          22,
        );
        return;
      }

      // === 3D OBLIQUE VIEW ('iso'): Wave propagating along +z (left-back -> right-front) ===
      // 3D coordinates: z in [0, 2*lambda] along propagation, x horizontal transverse, y vertical transverse
      const originX = w * 0.16;
      const originY = h * 0.62;
      const zSpanPx = w * 0.56;
      const ampPx = Math.min(w * 0.14, h * 0.27);

      // Projection: z goes right-and-slightly-up, x goes down-right-depth, y goes straight up
      const proj = (x: number, y: number, zNorm: number) => {
        const sx = originX + zNorm * zSpanPx + x * ampPx * 0.62;
        const sy = originY - zNorm * h * 0.14 - y * ampPx + x * ampPx * 0.34;
        return { sx, sy };
      };

      // Draw translucent xz floor (y = -1.05) and yz back wall (x = -1.05)
      const f00 = proj(-1.05, -1.05, 0);
      const f10 = proj(1.05, -1.05, 0);
      const f11 = proj(1.05, -1.05, 1);
      const f01 = proj(-1.05, -1.05, 1);
      ctx.fillStyle = cSunk;
      ctx.beginPath();
      ctx.moveTo(f00.sx, f00.sy);
      ctx.lineTo(f10.sx, f10.sy);
      ctx.lineTo(f11.sx, f11.sy);
      ctx.lineTo(f01.sx, f01.sy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = cRule;
      ctx.lineWidth = 1;
      ctx.stroke();

      const w00 = proj(-1.05, -1.05, 0);
      const w01 = proj(-1.05, 1.05, 0);
      const w11 = proj(-1.05, 1.05, 1);
      const w10 = proj(-1.05, -1.05, 1);
      ctx.fillStyle = 'rgba(138, 143, 154, 0.06)';
      ctx.beginPath();
      ctx.moveTo(w00.sx, w00.sy);
      ctx.lineTo(w01.sx, w01.sy);
      ctx.lineTo(w11.sx, w11.sy);
      ctx.lineTo(w10.sx, w10.sy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = cRule;
      ctx.stroke();

      // Draw z propagation axis
      const zStart = proj(0, 0, -0.05);
      const zEnd = proj(0, 0, 1.08);
      ctx.strokeStyle = cInk3;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(zStart.sx, zStart.sy);
      ctx.lineTo(zEnd.sx, zEnd.sy);
      ctx.stroke();
      ctx.fillStyle = cInk2;
      ctx.font = '11px var(--f-mono), monospace';
      ctx.fillText('+z 传播方向 →', zEnd.sx - 24, zEnd.sy + 18);

      // Draw Observer Eye icon behind z=0 looking ALONG +z (Iron Rule #4!)
      const eyePt = proj(0, 0, -0.14);
      ctx.save();
      ctx.translate(eyePt.sx, eyePt.sy);
      ctx.strokeStyle = cBeam;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.quadraticCurveTo(0, -9, 12, 0);
      ctx.quadraticCurveTo(0, 9, -12, 0);
      ctx.stroke();
      ctx.fillStyle = cBeam;
      ctx.beginPath();
      ctx.arc(2, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '10px var(--f-ui), sans-serif';
      ctx.fillText('观察者(顺+z看)', -30, 20);
      ctx.restore();

      // Plot projected sinusoids on floor (Ex) and back wall (Ey)
      const N = 120;
      const kCycles = 2; // 2 wavelengths along z
      ctx.strokeStyle = cPhase;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const zn = i / N;
        const ph = wt - kCycles * 2 * Math.PI * zn;
        const ex = a1 * Math.cos(ph);
        const p = proj(ex, -1.05, zn);
        if (i === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      }
      ctx.stroke();

      ctx.strokeStyle = cHf;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const zn = i / N;
        const ph = wt - kCycles * 2 * Math.PI * zn;
        const ey = a2 * Math.cos(ph + dRad);
        const p = proj(-1.05, ey, zn);
        if (i === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      }
      ctx.stroke();

      // Label the two walls
      const lblX = proj(0.7, -1.05, 0.35);
      ctx.fillStyle = cPhase;
      ctx.font = '10.5px var(--f-mono), monospace';
      ctx.fillText('Ex(z,t) 投影', lblX.sx, lblX.sy + 14);
      const lblY = proj(-1.05, 0.9, 0.2);
      ctx.fillStyle = cHf;
      ctx.fillText('Ey(z,t) 投影', lblY.sx + 4, lblY.sy);

      // Draw sparse E-field vectors along the helix + continuous 3D helix envelope
      for (let i = 0; i <= 24; i++) {
        const zn = i / 24;
        const ph = wt - kCycles * 2 * Math.PI * zn;
        const ex = a1 * Math.cos(ph);
        const ey = a2 * Math.cos(ph + dRad);
        const base = proj(0, 0, zn);
        const tip = proj(ex, ey, zn);
        ctx.strokeStyle = 'rgba(14, 143, 128, 0.35)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(base.sx, base.sy);
        ctx.lineTo(tip.sx, tip.sy);
        ctx.stroke();
      }

      ctx.strokeStyle = cEf;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const zn = i / N;
        const ph = wt - kCycles * 2 * Math.PI * zn;
        const ex = a1 * Math.cos(ph);
        const ey = a2 * Math.cos(ph + dRad);
        const tip = proj(ex, ey, zn);
        if (i === 0) ctx.moveTo(tip.sx, tip.sy);
        else ctx.lineTo(tip.sx, tip.sy);
      }
      ctx.stroke();

      // Front transverse ellipse screen at z = 1
      const s00 = proj(-1.05, -1.05, 1);
      const s10 = proj(1.05, -1.05, 1);
      const s11 = proj(1.05, 1.05, 1);
      const s01 = proj(-1.05, 1.05, 1);
      ctx.fillStyle = 'rgba(31, 95, 214, 0.05)';
      ctx.beginPath();
      ctx.moveTo(s00.sx, s00.sy);
      ctx.lineTo(s10.sx, s10.sy);
      ctx.lineTo(s11.sx, s11.sy);
      ctx.lineTo(s01.sx, s01.sy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = cBeam;
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Ellipse trajectory on z = 1 screen
      ctx.strokeStyle = cEf;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= 90; i++) {
        const ph = (i / 90) * 2 * Math.PI;
        const p = proj(a1 * Math.cos(ph), a2 * Math.cos(ph + dRad), 1);
        if (i === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      }
      ctx.stroke();

      // Instantaneous tip vector on z = 1 screen
      const phEnd = wt - kCycles * 2 * Math.PI;
      const oEnd = proj(0, 0, 1);
      const tipEnd = proj(a1 * Math.cos(phEnd), a2 * Math.cos(phEnd + dRad), 1);
      ctx.strokeStyle = cEf;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(oEnd.sx, oEnd.sy);
      ctx.lineTo(tipEnd.sx, tipEnd.sy);
      ctx.stroke();
      ctx.fillStyle = cEf;
      ctx.beginPath();
      ctx.arc(tipEnd.sx, tipEnd.sy, 4.2, 0, Math.PI * 2);
      ctx.fill();

      // Top-left sense label
      ctx.fillStyle = cInk;
      ctx.font = '600 12.5px var(--f-mono), monospace';
      const senseTag =
        wave.sense === 'RH' ? '右旋 RH（IEEE 顺+z 顺时针）' : wave.sense === 'LH' ? '左旋 LH（IEEE 顺+z 逆时针）' : '线极化 Linear';
      ctx.fillText(senseTag, 14, 22);
    };

    rafId = requestAnimationFrame(draw);
    // A paused frame also needs to be redrawn when switching between one and two columns.
    const redraw = () => {
      if (!shouldAnimate) {
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(draw);
      }
    };
    const observer = new ResizeObserver(redraw);
    const theme = new MutationObserver(redraw);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (canvasRef.current) observer.observe(canvasRef.current);
    return () => { theme.disconnect(); observer.disconnect(); cancelAnimationFrame(rafId); };
  }, [e1, e2, deltaDeg, viewMode, playing, speed, wave.sense, wave.arDb, isVisible, reducedMotion]);

  // Poincaré sphere projection (simple orthographic view: equator = linear, south = RHCP, north = LHCP)
  const poincareWave = wave.poincare;
  const rxEllipseLike = useMemo(() => {
    const arLin = rxType === 'linear' ? Infinity : rxType === 'RHCP' || rxType === 'LHCP' ? 1 : Math.pow(10, rxArDb / 20);
    const sense: PolarizationSense =
      rxType === 'linear' ? 'linear' : rxType === 'RHCP' ? 'RH' : rxType === 'LHCP' ? 'LH' : rxSense;
    const chi = sense === 'linear' ? 0 : (sense === 'RH' ? -1 : 1) * Math.atan(1 / arLin);
    const twoTau = (2 * rxTiltDeg * Math.PI) / 180;
    return {
      s1: Math.cos(2 * chi) * Math.cos(twoTau),
      s2: Math.cos(2 * chi) * Math.sin(twoTau),
      s3: Math.sin(2 * chi),
    };
  }, [rxType, rxTiltDeg, rxArDb, rxSense]);

  return (
    <MathProse>
    <div className="sbx" id="sbx-S4" data-testid="s4-polarization-viewer">
      <div className="sbx-h">
        <span className="sb-id">S4</span>
        <span className="sbx-t">从电场端点的轨迹判断接收功率</span>
        <span style={{ flex: 1 }} />
        <button type="button" className="ibtn sm" onClick={() => setPlaying((p) => !p)}>
          {playing ? <Pause size={12} /> : <Play size={12} />}
          {playing ? '暂停' : '播放'}
        </button>
        <button type="button" className="ibtn sm" onClick={() => {
          if (onlyY || ratio !== .8 || deltaDeg !== -40 || rxType !== 'linear' || rxTiltDeg !== 0) remember();
          setOnlyY(false); setRatio(.8); setDeltaDeg(-40); setViewMode('iso'); setSpeed(.5);
          setShowReceiver(true); setRxType('linear'); setRxTiltDeg(0); setRxArDb(3); setRxSense('RH');
          phaseRef.current = 0;
        }}>恢复 G2 初始条件</button>
        {previous && <button type="button" className="ibtn sm" onClick={() => {
          remember(); setRatio(previous.ratio); setOnlyY(previous.onlyY); setDeltaDeg(previous.deltaDeg);
          setViewMode(previous.viewMode); setSpeed(previous.speed); setShowReceiver(previous.showReceiver);
          setRxType(previous.rxType); setRxTiltDeg(previous.rxTiltDeg); setRxArDb(previous.rxArDb); setRxSense(previous.rxSense);
        }}>换回上一组 · 幅度比 {previous.onlyY ? '∞' : previous.ratio.toFixed(2)}，{previous.deltaDeg}°</button>}
      </div>
      <div className="m3-start" data-no-math="true">
        <div className="gauge-choices">
          <button type="button" className="ibtn sm" aria-pressed={deltaDeg === -90}
            onClick={() => setDeltaDeg(-90)}>只把相位调到 −90°</button>
          <button type="button" className="ibtn sm" aria-pressed={!onlyY && ratio === 1}
            onClick={() => { setOnlyY(false); setRatio(1); }}>只把幅度比调到 1</button>
        </div>
        {(onlyY || ratio !== .8) && <span>{polarizationHint(onlyY ? Infinity : ratio, deltaDeg)}</span>}
        <output>幅度比 {onlyY ? '∞' : ratio.toFixed(2)}　相位差 {deltaDeg}°　轴比 {Number.isFinite(wave.arDb) ? wave.arDb.toFixed(2) + ' dB' : '∞（线极化）'}</output>
        <div className="gauge-choices" role="group" aria-label="保持来波不变，只转线极化接收天线">
          {[0, 45, 90].map(angle => <button type="button" className="ibtn sm" key={angle}
            aria-pressed={showReceiver && rxType === 'linear' && rxTiltDeg === angle}
            onClick={() => { setShowReceiver(true); setRxType('linear'); setRxTiltDeg(angle); }}>线极化接收 {angle}°</button>)}
        </div>
        {showReceiver && <output>{rxType === 'linear' ? '线极化接收 ' + rxTiltDeg + '°' : rxType === 'elliptical' ? '椭圆极化接收' : rxType + ' 接收'}
         　相对极化匹配时，功率保留 {(plfRes.plf * 100).toFixed(1)}%（PLF）。</output>}
      </div>

      {/* Viewpoint notice when facing wave (Spec §8 S4 Visual Redline!) */}
      {viewMode === 'facing' && (
        <div
          role="status"
          style={{
            padding: '8px 16px',
            background: 'color-mix(in srgb, var(--c-warn) 10%, var(--c-panel))',
            borderBottom: '1px solid var(--c-warn)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 12.5,
            color: 'var(--c-ink)',
          }}
        >
          <AlertTriangle size={14} style={{ color: 'var(--c-warn)', flex: 'none' }} />
          <span>
            <strong>视角变了，旋向的名字不变：RHCP 永远按“顺传播方向看”定义。</strong>
            迎着波看时，右旋波在屏幕上看起来像逆时针旋转——切勿把视觉方向与 IEEE 旋向定义混淆。
          </span>
        </div>
      )}

      <HardwareSpecimenStrip
        specimen={SANDBOX_HARDWARE.PolarizationViewer}
        variant="sandbox"
        liveStatus={`幅度比 E₂/E₁ = ${onlyY ? '∞' : ratio.toFixed(2)} · 相位差 δ = ${deltaDeg}° · 轴比 AR = ${Number.isFinite(wave.arDb) ? `${wave.arDb.toFixed(2)} dB` : '∞ (线极化)'} · 旋向 ${wave.sense}`}
      />

      {/* Main 2-column grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 325px), 1fr))',
          gap: 1,
          background: 'var(--c-rule)',
        }}
      >
        {/* Left: 3D/2D Animation Canvas */}
        <div style={{ background: 'var(--c-panel)', display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--c-rule)', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, color: 'var(--c-ink2)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Eye size={13} style={{ color: 'var(--c-beam)' }} /> 观察视角：
            </span>
            <div className="seg" role="group" aria-label="极化观察视角">
              <button type="button" aria-pressed={viewMode === 'iso'} onClick={() => setViewMode('iso')}>
                斜 30° 立体
              </button>
              <button type="button" aria-pressed={viewMode === 'along'} onClick={() => setViewMode('along')}>
                顺传播方向看 (+z)
              </button>
              <button type="button" aria-pressed={viewMode === 'facing'} onClick={() => setViewMode('facing')}>
                迎着波看 (−z)
              </button>
            </div>
            <span style={{ flex: 1 }} />
            <label style={{ fontSize: 11.5, color: 'var(--c-ink3)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              速度
              <input
                type="range"
                min={0.1}
                max={1.5}
                step={0.1}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                style={{ width: 64 }}
              />
            </label>
          </div>
          <canvas ref={canvasRef} style={{ width: '100%', height: 340, minHeight: 290, flex: 1 }} />
        </div>

        {/* Right: Controls & Ellipse Readouts */}
        <div style={{ background: 'var(--c-panel)', padding: 14, display: 'grid', gap: 12, alignContent: 'start' }}>
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--c-ink3)', marginBottom: 6 }}>经典预设</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {[
                { label: '水平 H', r: 0, d: 0, yOnly: false },
                { label: '竖直 V', r: 1, d: 0, yOnly: true },
                { label: '+45° 线', r: 1, d: 0, yOnly: false },
                { label: '−45° 线', r: 1, d: 180, yOnly: false },
                { label: 'RHCP (δ=−90°)', r: 1, d: -90, yOnly: false },
                { label: 'LHCP (δ=+90°)', r: 1, d: 90, yOnly: false },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="ibtn sm"
                  onClick={() => {
                    setOnlyY(p.yOnly);
                    setRatio(p.r);
                    setDeltaDeg(p.d);
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <label className="sl" data-tok="efield">
            <span className="lb">
              <span>幅度比 E₂ / E₁</span>
              <b className="num">{onlyY ? '仅 y (E₁=0)' : ratio.toFixed(2)}</b>
            </span>
            <input
              type="range"
              min={0}
              max={2}
              step={0.01}
              value={ratio}
              onChange={(e) => {
                setOnlyY(false);
                setRatio(Number(e.target.value));
              }}
            />
          </label>

          <label className="sl" data-tok="phase">
            <span className="lb">
              <span>相位差 δ（y 超前 x）</span>
              <b className="num">{deltaDeg >= 0 ? `+${deltaDeg}°` : `${deltaDeg}°`}</b>
            </span>
            <input
              type="range"
              min={-180}
              max={180}
              step={1}
              value={deltaDeg}
              onChange={(e) => setDeltaDeg(Number(e.target.value))}
            />
          </label>

          {/* Readout grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, paddingTop: 6, borderTop: '1px solid var(--c-rule)' }}>
            <div style={{ padding: 8, background: 'var(--c-sunk)', borderRadius: 6 }}>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>轴比 AR</div>
              <div className="num" style={{ fontSize: 15, fontWeight: 600, color: 'var(--c-geom)' }}>
                {Number.isFinite(wave.arDb) ? `${wave.arDb.toFixed(2)} dB` : '∞ (线极化)'}
              </div>
              <div className="num" style={{ fontSize: 11, color: 'var(--c-ink2)' }}>
                {Number.isFinite(wave.arLinear) ? `线性 ${wave.arLinear.toFixed(3)}` : 'OB = 0'}
              </div>
            </div>
            <div style={{ padding: 8, background: 'var(--c-sunk)', borderRadius: 6 }}>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>旋向（IEEE 约定）</div>
              <div className="num" style={{ fontSize: 15, fontWeight: 600, color: wave.sense === 'RH' ? 'var(--c-beam)' : wave.sense === 'LH' ? 'var(--c-phase)' : 'var(--c-ink)' }}>
                {wave.sense === 'RH' ? '右旋 RH' : wave.sense === 'LH' ? '左旋 LH' : '线极化'}
              </div>
              <div className="num" style={{ fontSize: 11, color: 'var(--c-ink2)' }}>
                倾角 τ = {wave.tiltDeg.toFixed(1)}°
              </div>
            </div>
            <div style={{ padding: 8, background: 'var(--c-sunk)', borderRadius: 6, gridColumn: '1 / -1', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 11.5, color: 'var(--c-ink2)' }}>交叉极化鉴别度 XPD</span>
              <span className="num" style={{ fontSize: 14, fontWeight: 600, color: 'var(--c-amp)' }}>
                {!Number.isFinite(wave.xpdDb) ? '∞ dB（纯净圆极化）' : `${wave.xpdDb.toFixed(2)} dB`}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Receiver PLF & Poincare panel */}
      <div style={{ borderTop: '1px solid var(--c-rule)', background: 'var(--c-sunk)', padding: '10px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <strong style={{ fontSize: 13, color: 'var(--c-ink)' }}>接收天线极化失配（PLF = |ρ̂_a* · ρ̂_w|²）与庞加莱球</strong>
          <button type="button" className="ibtn sm ghost" onClick={() => setShowReceiver((v) => !v)}>
            {showReceiver ? '收起接收面板' : '展开接收面板'}
          </button>
        </div>

        {showReceiver && (
          <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14, alignItems: 'center' }}>
            <div style={{ display: 'grid', gap: 8 }}>
              <div className="seg" role="group" aria-label="接收天线极化类型">
                {[
                  ['linear', '线极化'],
                  ['RHCP', 'RHCP'],
                  ['LHCP', 'LHCP'],
                  ['elliptical', '椭圆极化'],
                ].map(([k, l]) => (
                  <button key={k} type="button" aria-pressed={rxType === k} onClick={() => setRxType(k as RxType)}>
                    {l}
                  </button>
                ))}
              </div>

              {(rxType === 'linear' || rxType === 'elliptical') && (
                <label className="sl" data-tok="geom">
                  <span className="lb">
                    <span>接收天线倾角 ψ</span>
                    <b className="num">{rxTiltDeg}°</b>
                  </span>
                  <input type="range" min={0} max={180} step={1} value={rxTiltDeg} onChange={(e) => setRxTiltDeg(Number(e.target.value))} />
                </label>
              )}

              {rxType === 'elliptical' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'center' }}>
                  <label className="sl" data-tok="geom">
                    <span className="lb">
                      <span>接收天线 AR</span>
                      <b className="num">{rxArDb.toFixed(1)} dB</b>
                    </span>
                    <input type="range" min={0} max={20} step={0.5} value={rxArDb} onChange={(e) => setRxArDb(Number(e.target.value))} />
                  </label>
                  <div className="seg">
                    <button type="button" aria-pressed={rxSense === 'RH'} onClick={() => setRxSense('RH')}>RH</button>
                    <button type="button" aria-pressed={rxSense === 'LH'} onClick={() => setRxSense('LH')}>LH</button>
                  </div>
                </div>
              )}

              <div style={{ fontSize: 11.5, color: 'var(--c-ink3)', lineHeight: 1.5 }}>
                约定说明：接收天线极化 ρ̂_a 用“它最匹配接收的来波极化态”在同一坐标系下描述，故直接做厄米内积，避免发收坐标翻转带来的共轭混乱。
              </div>
            </div>

            {/* PLF Meter */}
            <div style={{ padding: 12, background: 'var(--c-panel)', border: '1px solid var(--c-rule)', borderRadius: 8, display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>极化失配因子 PLF</span>
                <span className="num" style={{ fontSize: 18, fontWeight: 600, color: plfRes.plf < 0.1 ? 'var(--c-warn)' : 'var(--c-ok)' }}>
                  {(plfRes.plf * 100).toFixed(1)}% ({Number.isFinite(plfRes.plfDb) ? `${plfRes.plfDb.toFixed(2)} dB` : '−∞ dB'})
                </span>
              </div>
              <div style={{ height: 12, background: 'var(--c-rule)', borderRadius: 6, overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${Math.max(1, plfRes.plf * 100)}%`,
                    height: '100%',
                    background: plfRes.plf > 0.7 ? 'var(--c-ok)' : plfRes.plf > 0.35 ? 'var(--c-geom)' : 'var(--c-warn)',
                    transition: 'width 0.15s',
                  }}
                />
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="ibtn sm" onClick={() => { setOnlyY(false); setRatio(1); setDeltaDeg(-90); setRxType('linear'); setRxTiltDeg(0); }}>
                  线对圆 (−3.01 dB)
                </button>
                <button type="button" className="ibtn sm" onClick={() => { setOnlyY(false); setRatio(1); setDeltaDeg(-90); setRxType('LHCP'); }}>
                  右旋对左旋 (−∞)
                </button>
                <button type="button" className="ibtn sm" onClick={() => { setOnlyY(false); setRatio(1); setDeltaDeg(-90); setRxType('elliptical'); setRxArDb(3); setRxSense('RH'); }}>
                  AR 3dB 对理想圆 (−0.13 dB)
                </button>
              </div>
            </div>

            {/* Compact Poincare Sphere SVG */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <svg width={136} height={136} viewBox="-68 -68 136 136">
                <circle cx={0} cy={0} r={52} fill="var(--c-panel)" stroke="var(--c-rule2)" strokeWidth={1.1} />
                <ellipse cx={0} cy={0} rx={52} ry={16} fill="none" stroke="var(--c-rule)" strokeDasharray="3 2" />
                <line x1={0} y1={-54} x2={0} y2={54} stroke="var(--c-rule)" />
                <text x={0} y={-57} textAnchor="middle" fontSize={9} fill="var(--c-phase)" fontFamily="var(--f-mono)">LHCP (+S₃)</text>
                <text x={0} y={64} textAnchor="middle" fontSize={9} fill="var(--c-beam)" fontFamily="var(--f-mono)">RHCP (−S₃)</text>
                <text x={54} y={3} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">线</text>
                {/* Wave dot */}
                <circle
                  cx={poincareWave.s2 * 48 + poincareWave.s1 * 14}
                  cy={-poincareWave.s3 * 48 + poincareWave.s1 * 10}
                  r={5}
                  fill="var(--c-efield)"
                  stroke="var(--c-panel)"
                  strokeWidth={1.5}
                />
                {/* Receiver dot */}
                <circle
                  cx={rxEllipseLike.s2 * 48 + rxEllipseLike.s1 * 14}
                  cy={-rxEllipseLike.s3 * 48 + rxEllipseLike.s1 * 10}
                  r={4.5}
                  fill="none"
                  stroke="var(--c-warn)"
                  strokeWidth={2}
                />
              </svg>
              <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>庞加莱球 · 实心点为来波，空心圈为接收</span>
            </div>
          </div>
        )}
      </div>

      <KernelPeek
        modelName="metrics/polarization.ts"
        validity="IEEE Std 145-2013 旋向约定（顺 +z 方向看，顺时针为 RHCP）；满足 P3 完备性 PLF(ρ)+PLF(ρ⊥)=1 与 P4 旋转不变性。"
        formulas={[
          'AR = OA / OB,  tan(2τ) = 2E₁E₂cosδ / (E₁²−E₂²)',
          'PLF = |ρ̂_a* · ρ̂_w|²,  XPD = 20 log₁₀((AR+1)/(AR−1))',
        ]}
        metrics={[
          { label: 'AR', value: Number.isFinite(wave.arDb) ? `${wave.arDb.toFixed(2)} dB` : '∞' },
          { label: 'PLF', value: `${plfRes.plf.toFixed(4)} (${Number.isFinite(plfRes.plfDb) ? `${plfRes.plfDb.toFixed(2)} dB` : '−∞'})` },
          { label: 'Stokes S₃', value: wave.poincare.s3.toFixed(3) },
        ]}
      />
    </div>
      </MathProse>
  );
}
