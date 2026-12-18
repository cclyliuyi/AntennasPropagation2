import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, SkipForward, SkipBack } from 'lucide-react';
import {
  MotionPreset,
  ManualSample,
  createTrajectory,
  fieldLW,
  tsienFieldLine,
  fieldLineAngles,
} from '../kernel/index.ts';
import { MathProse } from './RichText.tsx';
import { useCanvasTheme } from '../chapters/ch01/useCanvasTheme.ts';
import { useElementVisible, usePrefersReducedMotion } from '../hooks/useElementVisible.ts';

export interface S3State {
  preset: MotionPreset;
  vOverC: number;
  tau: number;
  lineCount: 12 | 24 | 36;
  spacing: 'equiangular' | 'equiflux';
  showWavefront: boolean;
  showGhost: boolean;
  highlightTransverse: boolean;
  showSamples: boolean;
  probeX: number;
  probeY: number;
  t: number;
}

interface S3AcceleratingChargeProps {
  state: S3State;
  onChange: (next: Partial<S3State>) => void;
  onGateG3Pulse?: (peakRatio: number) => void;
}

const PRESET_LIST: Array<{ id: MotionPreset; label: string }> = [
  { id: 'stationary', label: '静止' },
  { id: 'uniform', label: '匀速' },
  { id: 'kick', label: '猛推' },
  { id: 'brake', label: '急刹' },
  { id: 'oscillate', label: '简谐振荡' },
  { id: 'pulse', label: '单次抖动' },
  { id: 'manual', label: '手动拖拽' },
];

export const S3AcceleratingCharge = memo(function S3AcceleratingCharge({ state: settings, onChange: commit, onGateG3Pulse }: S3AcceleratingChargeProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const isVisible = useElementVisible(rootRef);
  const theme = useCanvasTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reduced = usePrefersReducedMotion();
  const [playing, setPlaying] = useState(!reduced && settings.preset !== 'stationary');
  useEffect(() => { if (reduced) setPlaying(false); }, [reduced]);
  const [reverse, setReverse] = useState(false);
  const [speed, setSpeed] = useState(1.0);
  const [draggingProbe, setDraggingProbe] = useState(false);
  const [draggingCharge, setDraggingCharge] = useState(false);
  const [manualSamples, setManualSamples] = useState<ManualSample[]>([
    { t: -10, x: 0 },
    { t: 0, x: 0 },
  ]);

  // Keep playback local so each animation frame does not re-render the entire chapter.
  const [time, setTime] = useState(settings.t);
  // A preset from the text can replace the source and the clock together.
  // Do not sample the new source at the preceding animation's time.
  const lastInput = useRef(settings);
  const resetClock = lastInput.current.t !== settings.t || lastInput.current.preset !== settings.preset;
  const displayedTime = resetClock ? settings.t : time;
  useEffect(() => {
    lastInput.current = settings;
    if (resetClock) setTime(settings.t);
  }, [settings, resetClock]);
  const state = useMemo(() => ({ ...settings, t: displayedTime }), [settings, displayedTime]);
  const transient = state.preset === 'kick' || state.preset === 'brake' || state.preset === 'pulse';
  const minTime = transient ? -0.5 : state.preset === 'uniform' ? -4 : 0;
  const maxTime = transient ? 9.5 : state.preset === 'uniform' ? 8 : 20;
  const sliderTime = Math.max(minTime, Math.min(maxTime, state.t));
  function onChange(next: Partial<S3State>) {
    if (next.t !== undefined) setTime(next.t);
    commit(next);
  }

  const timeRef = useRef(state.t);
  timeRef.current = state.t;

  const traj = useMemo(
    () =>
      createTrajectory({
        preset: state.preset,
        vOverC: state.vOverC,
        tau: state.tau,
        manualSamples,
      }),
    [state.preset, state.vOverC, state.tau, manualSamples]
  );

  // Animation loop (dt-clamped, throttled ~30fps so 120Hz/144Hz monitors stay crisp and light)
  useEffect(() => {
    if (!playing || !isVisible) return;
    let raf = 0;
    let last = performance.now();
    let lastCommit = last;

    const tick = (now: number) => {
      const dt = Math.min(0.04, Math.max(0, (now - last) / 1000)) * speed * (reverse ? -1 : 1);
      last = now;
      let nextT = timeRef.current + dt;
      if (nextT > maxTime) nextT = minTime;
      if (nextT < minTime) nextT = maxTime;
      timeRef.current = nextT;
      if (now - lastCommit >= 33) {
        lastCommit = now;
        if (state.preset === 'manual') {
          setManualSamples((prev) => {
            const lastS = prev[prev.length - 1] ?? { t: 0, x: 0 };
            if (nextT > lastS.t + 0.03) {
              const trimmed = prev.length > 260 ? prev.slice(prev.length - 260) : prev;
              return [...trimmed, { t: nextT, x: lastS.x }];
            }
            return prev;
          });
        }
        setTime(nextT);
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, isVisible, reverse, speed, state.preset, minTime, maxTime]);

  // Evaluate exact LW field at probe
  const probeLW = useMemo(
    () => fieldLW(traj, state.probeX, state.probeY, state.t),
    [traj, state.probeX, state.probeY, state.t]
  );

  // A transverse projection of the velocity field must not trigger the pulse task.
  useEffect(() => {
    onGateG3Pulse?.(probeLW.radiationRatioAbs);
  }, [probeLW.radiationRatioAbs, onGateG3Pulse, settings]);

  // World <-> Canvas coordinate helpers (world range: x in [-9, 9], y in [-6, 6] in units of c*T0)
  const WORLD_X = 9.0;
  const WORLD_Y = 5.6;

  // Render exact Tsien field lines onto Canvas 2D
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = 740;
    const H = 460;
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cs = getComputedStyle(document.documentElement);
    const cPaper = cs.getPropertyValue('--c-paper').trim() || '#FBFAF7';
    const cRule = cs.getPropertyValue('--c-rule').trim() || '#E4E2DC';
    const cInk2 = cs.getPropertyValue('--c-ink2').trim() || '#555B68';
    const cInk3 = cs.getPropertyValue('--c-ink3').trim() || '#8A8F9A';
    const cEfield = cs.getPropertyValue('--c-efield').trim() || '#0E8F80';
    const cCurrent = cs.getPropertyValue('--c-current').trim() || '#C2337A';
    const cApprox = cs.getPropertyValue('--c-approx').trim() || '#9AA0AA';
    const cBeam = cs.getPropertyValue('--c-beam').trim() || '#1F5FD6';
    const cGeom = cs.getPropertyValue('--c-geom').trim() || '#A87B0A';

    const toX = (wx: number) => ((wx + WORLD_X) / (2 * WORLD_X)) * W;
    const toY = (wy: number) => ((WORLD_Y - wy) / (2 * WORLD_Y)) * H;
    const scaleX = W / (2 * WORLD_X);

    ctx.fillStyle = cPaper;
    ctx.fillRect(0, 0, W, H);

    // Subtle axes
    ctx.strokeStyle = cRule;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, toY(0));
    ctx.lineTo(W, toY(0));
    ctx.moveTo(toX(0), 0);
    ctx.lineTo(toX(0), H);
    ctx.stroke();

    const t = state.t;
    const xqNow = traj.pos(t);
    const accNow = traj.acc(t);

    // A Gaussian pulse has no sharp onset. Only kick/brake have these two boundaries.
    if (state.showWavefront && (state.preset === 'kick' || state.preset === 'brake') && t > 0) {
      const rOuter = t;
      const rInner = Math.max(0, t - state.tau);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = cApprox;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(toX(0), toY(0), rOuter * scaleX, 0, Math.PI * 2);
      ctx.stroke();
      if (rInner > 0.1) {
        ctx.beginPath();
        ctx.arc(toX(traj.pos(state.tau)), toY(0), rInner * scaleX, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.fillStyle = cInk3;
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(`r = ct = ${rOuter.toFixed(2)}`, toX(0) + rOuter * scaleX * 0.72 + 4, toY(0) - rOuter * scaleX * 0.72);
      ctx.restore();
    }

    // Old position ghost marker
    if (state.showGhost && (state.preset === 'kick' || state.preset === 'brake')) {
      ctx.save();
      ctx.strokeStyle = cInk3;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.arc(toX(0), toY(0), 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = cInk3;
      ctx.font = '11px "Inter", sans-serif';
      ctx.fillText('旧位置', toX(0) - 16, toY(0) + 18);
      ctx.restore();
    }

    // Exact Tsien (1972) field lines!
    const angles = fieldLineAngles(state.lineCount, state.spacing);
    const tHist = 14.0;
    const nPts = state.lineCount >= 36 ? 220 : 280;

    for (let li = 0; li < angles.length; li++) {
      const pts = tsienFieldLine(traj, angles[li], t, tHist, nPts);

      if (!state.highlightTransverse) {
        ctx.strokeStyle = cEfield;
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const px = toX(pts[i].x);
          const py = toY(pts[i].y);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      } else {
        // Use the same acceleration-field ratio as the detector.
        for (let i = 1; i < pts.length; i++) {
          const tr = pts[i].radiationRatioAbs;
          const isKink = tr >= 0.05;
          ctx.strokeStyle = isKink ? cBeam : cEfield;
          ctx.globalAlpha = isKink ? Math.min(1, 0.5 + tr) : 0.28;
          ctx.lineWidth = isKink ? 2.6 : 1.1;
          ctx.beginPath();
          ctx.moveTo(toX(pts[i - 1].x), toY(pts[i - 1].y));
          ctx.lineTo(toX(pts[i].x), toY(pts[i].y));
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // Direction small arrow midway along each line
      const midIdx = Math.floor(pts.length * 0.28);
      if (midIdx > 1 && midIdx < pts.length - 1) {
        const p0 = pts[midIdx - 1];
        const p1 = pts[midIdx + 1];
        const sx = toX(pts[midIdx].x);
        const sy = toY(pts[midIdx].y);
        if (sx > 12 && sx < W - 12 && sy > 12 && sy < H - 12) {
          const ang = Math.atan2(toY(p1.y) - toY(p0.y), toX(p1.x) - toX(p0.x));
          ctx.fillStyle = cEfield;
          ctx.beginPath();
          ctx.moveTo(sx + Math.cos(ang) * 4, sy + Math.sin(ang) * 4);
          ctx.lineTo(sx - Math.cos(ang - 0.5) * 5, sy - Math.sin(ang - 0.5) * 5);
          ctx.lineTo(sx - Math.cos(ang + 0.5) * 5, sy - Math.sin(ang + 0.5) * 5);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Optional kernel sample points debug overlay (Spec §13.2)
      if (state.showSamples) {
        ctx.fillStyle = cCurrent;
        for (let i = 0; i < pts.length; i += 14) {
          ctx.fillRect(toX(pts[i].x) - 1.5, toY(pts[i].y) - 1.5, 3, 3);
        }
      }
    }

    // Draw charge (+q) with acceleration pulse ring
    const cx = toX(xqNow);
    const cy = toY(0);
    if (Math.abs(accNow) > 0.01) {
      ctx.strokeStyle = cCurrent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = cCurrent;
    ctx.beginPath();
    ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', cx, cy + 0.5);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // Draw total and radiation field vectors at the same scale.
    const px = toX(state.probeX);
    const py = toY(state.probeY);
    ctx.strokeStyle = cGeom;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(px, py, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = cGeom;
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.fill();

    const eMag = Math.hypot(probeLW.ex, probeLW.ey);
    const scale = 58 / Math.max(eMag, probeLW.radiationMagnitude, 1e-9);
    const vector = (x: number, y: number, color: string, dashed: boolean) => {
      const length = Math.hypot(x, y) * scale;
      if (length < 0.5) return;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.atan2(-y, x));
      ctx.lineWidth = dashed ? 3 : 2.3;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      if (dashed) ctx.setLineDash([4, 2]);
      const head = Math.min(7, length / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(length - head * 0.7, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(length, 0);
      ctx.lineTo(length - head, head * 0.56);
      ctx.lineTo(length - head, -head * 0.56);
      ctx.fill();
      ctx.restore();
    };
    vector(probeLW.ex, probeLW.ey, cEfield, false);
    vector(probeLW.exAcc, probeLW.eyAcc, cBeam, true);

    ctx.font = '13px "Inter", sans-serif';
    const probeLabel = '探针（可拖）';
    const tw = ctx.measureText(probeLabel).width;
    const textX = px + tw + 22 < W ? px + 14 : px - tw - 14;
    ctx.fillStyle = cPaper;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(textX - 4, py - 21, tw + 8, 18);
    ctx.globalAlpha = 1;
    ctx.fillStyle = cInk2;
    ctx.fillText(probeLabel, textX, py - 7);
  }, [traj, state, probeLW, theme]);

  const toWorld = (clientX: number, clientY: number) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const wx = ((clientX - rect.left) / rect.width) * (2 * WORLD_X) - WORLD_X;
    const wy = WORLD_Y - ((clientY - rect.top) / rect.height) * (2 * WORLD_Y);
    return { wx, wy };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { wx, wy } = toWorld(e.clientX, e.clientY);
    const distProbe = Math.hypot(wx - state.probeX, wy - state.probeY);
    const xqNow = traj.pos(state.t);
    const distCharge = Math.hypot(wx - xqNow, wy);

    if (distProbe < 1.1) {
      setDraggingProbe(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    } else if (distCharge < 1.2 || state.preset === 'manual') {
      if (state.preset !== 'manual') {
        setManualSamples([
          { t: -10, x: 0 },
          { t: state.t, x: 0 },
        ]);
        onChange({ preset: 'manual' });
      }
      setDraggingCharge(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingProbe && !draggingCharge) return;
    const { wx, wy } = toWorld(e.clientX, e.clientY);
    if (draggingProbe) {
      onChange({
        probeX: Math.max(-8.2, Math.min(8.2, wx)),
        probeY: Math.max(-5.0, Math.min(5.0, wy)),
      });
    } else if (draggingCharge) {
      const clampedX = Math.max(-5.5, Math.min(5.5, wx));
      setManualSamples((prev) => {
        const last = prev[prev.length - 1] ?? { t: state.t - 0.05, x: 0 };
        const nextT = Math.max(last.t + 0.03, state.t + 0.03);
        const dt = nextT - last.t;
        const maxDx = 0.9 * dt;
        const xNew = last.x + Math.max(-maxDx, Math.min(maxDx, clampedX - last.x));
        const trimmed = prev.length > 260 ? prev.slice(prev.length - 260) : prev;
        return [...trimmed, { t: nextT, x: xNew }];
      });
    }
  };

  function freeze(preset: 'uniform' | 'kick', axis = false) {
    setPlaying(false);
    setReverse(false);
    onChange({ preset, t: 3.3, tau: 0.6, vOverC: 0.05,
      probeX: axis ? 3 : 0, probeY: axis ? 0 : 3, showWavefront: true, showGhost: true });
  }
  const snapshot = state.t === 3.3 && state.vOverC === 0.05 && state.tau === 0.6;
  const side = snapshot && state.probeX === 0 && state.probeY === 3;
  const thomsonRelErr =
    probeLW.radiationRatioAbs > 1e-4 && probeLW.thomsonRatioAbs > 1e-4
      ? (Math.abs(probeLW.radiationRatioAbs - probeLW.thomsonRatioAbs) / probeLW.radiationRatioAbs) * 100
      : null;

  return (
    <MathProse>
    <div className="sb" id="sb-S3" ref={rootRef}>
      <div className="sb-head">
        <span className="sb-id">S3</span>
        <span className="sb-title">电荷经过探针</span>
        <span className="sb-sub">两次定格的末速度相同，均为 0.05 c。</span>
        <button type="button" className="ibtn sm" onClick={()=>{
          setPlaying(false); setSpeed(1); setReverse(false);
          onChange({ preset:'stationary', t:2.8, vOverC:.3, tau:.5, lineCount:24, spacing:'equiangular',
            showWavefront:true, showGhost:true, highlightTransverse:true, showSamples:false, probeX:2.2, probeY:1.6 });
        }}>复位到静止</button>
        <span className="sp" />
      </div>

      <div className="sb-body cols-2">
        <div className="sb-main">
          <div className="grp ch1-probe" data-no-math="true">
            <div className="ch1-rad-buttons">
              <button type="button" aria-pressed={side && state.preset === 'uniform'} onClick={() => freeze('uniform')}>定格匀速经过</button>
              <button type="button" aria-pressed={side && state.preset === 'kick'} onClick={() => freeze('kick')}>定格加速脉冲</button>
              <button type="button" aria-pressed={snapshot && state.preset === 'kick' && state.probeX === 3 && state.probeY === 0} onClick={() => freeze('kick', true)}>加速时看轴线</button>
            </div>
            <div className="ch1-probe-values">
              <span>总场大小 |E|<b>{Math.hypot(probeLW.ex, probeLW.ey).toFixed(4)}</b></span>
              <span>总横向场 |Eθ|<b>{Math.abs(probeLW.eTransverse).toFixed(4)}</b></span>
              <span>辐射项 |E辐|<b>{probeLW.radiationMagnitude.toFixed(4)}</b></span>
            </div>
            <div>
              {probeLW.R === 0 ? '探针与点电荷重合，请移开探针。' :
                probeLW.radiationMagnitude > 1e-6 ? '探针正收到辐射。探针处的虚线箭头表示辐射项，实线箭头表示总场。' :
                state.preset === 'stationary' ? '静止时只有径向场。点「定格匀速经过」，留意中间和右边两列。' :
                state.preset === 'uniform' ? '匀速直线运动时，总场可以变化，辐射项始终为零。' :
                state.probeY === 0 ? '探针在运动轴上，横向加速度为零。换回侧面，比较同一时刻的读数。' :
                '此刻探针没有测到辐射项。试试「定格加速脉冲」。'}
            </div>
          </div>
          <canvas
            ref={canvasRef}
            aria-label="运动电荷的电场线。可以拖动探针，也可用下方按钮将探针放到侧面或轴线上。"
            style={{ width: '100%', height: 'auto', touchAction: 'none', cursor: draggingProbe || draggingCharge ? 'grabbing' : 'crosshair' }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerCancel={() => { setDraggingProbe(false); setDraggingCharge(false); }}
            onPointerUp={() => {
              setDraggingProbe(false);
              setDraggingCharge(false);
            }}
          />

          {/* Bottom Timeline Scrubber */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 14px',
              borderTop: '1px solid var(--c-rule)',
              background: 'var(--c-sunk)',
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              className="ibtn sq"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? '暂停' : '播放'}
            >
              {playing ? <Pause size={13} /> : <Play size={13} />}
            </button>
            <button
              type="button"
              className="ibtn sq"
              title="后退一步"
              onClick={() => {
                setPlaying(false);
                onChange({ t: Math.max(minTime, state.t - 0.15) });
              }}
            >
              <SkipBack size={13} />
            </button>
            <button
              type="button"
              className="ibtn sq"
              title="前进一步"
              onClick={() => {
                setPlaying(false);
                onChange({ t: Math.min(maxTime, state.t + 0.15) });
              }}
            >
              <SkipForward size={13} />
            </button>
            <button
              type="button"
              className="ibtn sm"
              onClick={() => setReverse((r) => !r)}
            >
              {reverse ? '倒放中' : '正放'}
            </button>
            <button
              type="button"
              className="ibtn sm ghost"
              onClick={() => onChange({ t: state.preset === 'kick' || state.preset === 'brake' ? 0 : 0.2 })}
            >
              <RotateCcw size={12} /> 复位 t
            </button>

            <div className="sl" data-tok="phase" style={{ flex: 1, minWidth: 140 }}>
              <label htmlFor="s3-time"><i>t</i></label>
              <input
                id="s3-time"
                type="range"
                min={minTime}
                max={maxTime}
                step={0.05}
                value={sliderTime}
                style={{ ['--p' as string]: `${((sliderTime - minTime) / (maxTime - minTime)) * 100}%` }}
                onChange={(e) => {
                  setPlaying(false);
                  onChange({ t: parseFloat(e.target.value) });
                }}
              />
              <output>{state.t.toFixed(2)} T₀</output>
            </div>
          </div>
          <div className="row ch1-position" data-no-math="true">
            <span>只移动探针</span>
            <button type="button" className="ibtn sm" onClick={() => onChange({ probeX: 0, probeY: 3 })}>侧面</button>
            <button type="button" className="ibtn sm" onClick={() => onChange({ probeX: 3, probeY: 0 })}>轴线上</button>
            <span>接收 {state.t.toFixed(2)} T₀　对应源时刻 {probeLW.tr.toFixed(2)} T₀</span>
          </div>
        </div>

        {/* Right Controls & Probe Readout */}
        <div className="sb-side">
          <div className="grp">
            <div className="grp-t">电荷运动预设</div>
            <div className="row" style={{ gap: 6 }}>
              {PRESET_LIST.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`ibtn sm${state.preset === p.id ? ' pri' : ''}`}
                  aria-pressed={state.preset === p.id}
                  onClick={() => {
                    if (p.id === 'manual') {
                      setManualSamples([
                        { t: -10, x: 0 },
                        { t: 0, x: 0 },
                      ]);
                      onChange({ preset: 'manual', t: 0.1 });
                    } else {
                      onChange({
                        preset: p.id,
                        t: p.id === 'kick' || p.id === 'brake' || p.id === 'pulse' ? 2 : 0,
                      });
                    }
                    setReverse(false);
                    setPlaying(!reduced && p.id !== 'stationary');
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {state.preset === 'manual' && (
              <div style={{ fontSize: 12, color: 'var(--c-current)' }}>
                左右拖动电荷（速度上限钳制为 0.9c），观察加速运动激发的横向场线扭折脉冲。
              </div>
            )}

            <div className="sl" data-tok="current">
              <label htmlFor="s3-v"><i>v</i>/c</label>
              <input
                id="s3-v"
                disabled={state.preset === 'stationary' || state.preset === 'manual'}
                type="range"
                min={0.05}
                max={0.85}
                step={0.01}
                value={state.vOverC}
                style={{ ['--p' as string]: `${((state.vOverC - 0.05) / 0.8) * 100}%` }}
                onChange={(e) => onChange({ vOverC: parseFloat(e.target.value) })}
              />
              <output>{state.preset === 'stationary' ? '0' : state.preset === 'manual' ? '手动' : state.vOverC.toFixed(2) + ' c'}</output>
            </div>

            <div className="sl" data-tok="phase">
              <label htmlFor="s3-tau"><i>τ</i>{state.preset === 'oscillate' || state.preset === 'pulse' ? '时间尺度' : '加速时长'}</label>
              <input
                id="s3-tau"
                disabled={!transient && state.preset !== 'oscillate'}
                type="range"
                min={0.1}
                max={3.0}
                step={0.05}
                value={state.tau}
                style={{ ['--p' as string]: `${((state.tau - 0.1) / 2.9) * 100}%` }}
                onChange={(e) => onChange({ tau: parseFloat(e.target.value) })}
              />
              <output>{transient || state.preset === 'oscillate' ? state.tau.toFixed(2) + ' T₀' : '—'}</output>
            </div>

            <div className="sl" data-tok="geom">
              <label htmlFor="s3-spd">播放倍速</label>
              <input
                id="s3-spd"
                type="range"
                min={0.2}
                max={2.0}
                step={0.1}
                value={speed}
                style={{ ['--p' as string]: `${((speed - 0.2) / 1.8) * 100}%` }}
                onChange={(e) => setSpeed(parseFloat(e.target.value))}
              />
              <output>{speed.toFixed(1)}×</output>
            </div>
          </div>

          <div className="grp">
            <div className="grp-t">场线与叠加</div>
            <div className="row">
              <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>场线数：</span>
              <div className="seg">
                {([12, 24, 36] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={state.lineCount === n}
                    onClick={() => onChange({ lineCount: n })}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="seg">
                <button
                  type="button"
                  aria-pressed={state.spacing === 'equiangular'}
                  onClick={() => onChange({ spacing: 'equiangular' })}
                >
                  等角
                </button>
                <button
                  type="button"
                  aria-pressed={state.spacing === 'equiflux'}
                  onClick={() => onChange({ spacing: 'equiflux' })}
                >
                  等通量
                </button>
              </div>
            </div>
            <label className="chk">
              <input
                type="checkbox"
                checked={state.highlightTransverse}
                onChange={(e) => onChange({ highlightTransverse: e.target.checked })}
              />
              高亮辐射项明显处（|E辐|/|Er| ≥ 5%）
            </label>
            <label className="chk">
              <input
                type="checkbox"
                checked={state.showWavefront}
                onChange={(e) => onChange({ showWavefront: e.target.checked, showGhost: e.target.checked })}
              />
              猛推与急刹时标出波前和起点
            </label>
            <label className="chk">
              <input
                type="checkbox"
                checked={state.showSamples}
                onChange={(e) => onChange({ showSamples: e.target.checked })}
              />
              显示 Tsien 构造采样点
            </label>
          </div>

          <div className="grp">
            <div className="grp-t">探测器实时读数（位置可拖）</div>
            <div className="ro-list">
              <div className="ro">
                <span className="k">探测器坐标 / 夹角 θ</span>
                <span className="v">
                  ({state.probeX.toFixed(1)}, {state.probeY.toFixed(1)})
                </span>
                <span className="s">
                  θ = {((Math.atan2(Math.abs(probeLW.ny), probeLW.nx) * 180) / Math.PI).toFixed(1)}° · 推迟距离 R = {probeLW.R.toFixed(2)}
                  <br/>对应源时刻 {probeLW.tr.toFixed(2)} T₀
                </span>
              </div>
              <div className="ro">
                <span className="k">总场的径向分量 Er</span>
                <span className="v c-efield">{probeLW.eRadial.toFixed(4)}</span>
              </div>
              <div className="ro">
                <span className="k">总横向场比 |Eθ| / |Er|</span>
                <span className="v">{probeLW.ratioAbs.toFixed(4)}</span>
              </div>
              <div className={`ro${probeLW.radiationRatioAbs >= 0.05 ? ' good' : ''}`}>
                <span className="k">辐射项比 |E辐| / |Er|</span>
                <span className="v">{probeLW.radiationRatioAbs.toFixed(4)}</span>
                <span className="s">
                  低速近似值 {probeLW.thomsonRatioAbs.toFixed(4)}
                  {thomsonRelErr !== null ? `（相对偏差 ${thomsonRelErr.toFixed(1)}%）` : ''}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="sb-foot">
        <span>箭头随总场大小自动缩放，同一时刻共用标尺。探针按李纳–维谢尔场计算。以 T₀ 为时间单位、cT₀ 为长度单位，电场以 |q| / [4πε₀(cT₀)²] 为单位。θ 从水平正向量至电荷发出信号时指向探针的方向。</span>
      </div>
    </div>
      </MathProse>
  );
});
