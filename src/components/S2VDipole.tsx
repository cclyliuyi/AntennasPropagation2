import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause } from 'lucide-react';
import { computeVDipole, twoWireCancelFactor, vDipolePatternCut } from '../kernel/index.ts';
import { MathProse } from './RichText.tsx';
import { useElementVisible } from '../hooks/useElementVisible.ts';

export interface S2State {
  gamma: number; // 0..180 deg
  armLambda: number; // 0.05..0.75
  s: number; // 0.001..0.5 (active when gamma < 2)
  currentMode: 'arrows' | 'envelope' | 'off';
  animSpeed: number; // cycles/sec
  patternScale: 'linear' | 'db';
  showSamples: boolean;
}

interface S2VDipoleProps {
  state: S2State;
  onChange: (next: Partial<S2State>) => void;
}

export const S2VDipole = memo(function S2VDipole({ state, onChange }: S2VDipoleProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const isVisible = useElementVisible(rootRef);
  const [phase, setPhase] = useState(0);
  const [playing, setPlaying] = useState(true);
  const rafRef = useRef<number | null>(null);
  const lastTRef = useRef<number>(0);
  const phaseRef = useRef<number>(0);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!playing || !isVisible || reduced || state.animSpeed <= 0) return;

    let lastCommit = 0;
    const tick = (now: number) => {
      if (lastTRef.current) {
        const dt = Math.min(0.05, (now - lastTRef.current) / 1000);
        phaseRef.current = (phaseRef.current + dt * state.animSpeed * 2 * Math.PI) % (2 * Math.PI);
        if (now - lastCommit >= 33) {
          lastCommit = now;
          setPhase(phaseRef.current);
        }
      }
      lastTRef.current = now;
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTRef.current = 0;
    };
  }, [playing, isVisible, state.animSpeed]);

  const metrics = useMemo(
    () => computeVDipole(state.gamma, state.armLambda),
    [state.gamma, state.armLambda]
  );

  const cancel = useMemo(() => twoWireCancelFactor(state.s), [state.s]);

  const patternPts = useMemo(
    () => vDipolePatternCut(state.gamma, state.armLambda, state.s, 180),
    [state.gamma, state.armLambda, state.s]
  );

  const isClosed = state.gamma < 2;
  const sinTime = Math.sin(phase);

  // Geometry in left SVG (center feedpoint at (120, 195), z-axis is vertical UP, +x is RIGHT)
  const feedX = 140;
  const feedY = 195;
  const armPx = Math.min(150, Math.max(48, state.armLambda * 420));
  const halfRad = (state.gamma * Math.PI) / 360;
  const dx = Math.cos(halfRad);
  const dz = Math.sin(halfRad);
  const sepPx = isClosed ? Math.max(6, Math.min(46, state.s * 160)) : 0;

  // Arm 1 tip & Arm 2 tip
  const a1Start = { x: feedX, y: feedY - sepPx / 2 };
  const a1End = { x: feedX + dx * armPx, y: feedY - sepPx / 2 - dz * armPx };
  const a2Start = { x: feedX, y: feedY + sepPx / 2 };
  const a2End = { x: feedX + dx * armPx, y: feedY + sepPx / 2 + dz * armPx };

  // Build standing-wave arrows along both arms
  const currentArrows = useMemo(() => {
    const k = 2 * Math.PI;
    const nSegs = 9;
    const out: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      mag: number;
      arm: 1 | 2;
    }> = [];
    for (let i = 0; i < nSegs; i++) {
      const frac = (i + 0.5) / nSegs;
      const sPos = frac * state.armLambda;
      const env = Math.sin(k * (state.armLambda - sPos));
      const inst = state.currentMode === 'envelope' ? env : env * sinTime;

      // Arm 1: current along +a1 = (dx, -dz in SVG y-down)
      out.push({
        x: a1Start.x + frac * (a1End.x - a1Start.x),
        y: a1Start.y + frac * (a1End.y - a1Start.y),
        vx: dx * inst,
        vy: -dz * inst,
        mag: Math.abs(inst),
        arm: 1,
      });

      // Arm 2: current along -a2 = (-dx, -dz in SVG y-down)!
      // Notice at gamma=0 (dx=1, dz=0): Arm 1 is (+1,0), Arm 2 is (-1,0) -> OPPOSITE!
      // At gamma=180 (dx=0, dz=1): Arm 1 is (0,-1 = +z), Arm 2 is (0,-1 = +z) -> SAME DIRECTION!
      out.push({
        x: a2Start.x + frac * (a2End.x - a2Start.x),
        y: a2Start.y + frac * (a2End.y - a2Start.y),
        vx: -dx * inst,
        vy: -dz * inst,
        mag: Math.abs(inst),
        arm: 2,
      });
    }
    return out;
  }, [state.armLambda, state.currentMode, sinTime, dx, dz, a1Start.x, a1Start.y, a1End.x, a1End.y, a2Start.x, a2Start.y, a2End.x, a2End.y]);

  // Build polar radiation pattern SVG path (x-z plane: +z up, +x right)
  const polarSvg = useMemo(() => {
    const cx = 132;
    const cy = 128;
    const R = 98;
    const dParts: string[] = [];
    const samplePts: Array<{ x: number; y: number }> = [];

    for (let i = 0; i < patternPts.length; i++) {
      const p = patternPts[i];
      let rNorm = p.ampNorm;
      if (state.patternScale === 'db') {
        const db = rNorm > 1e-4 ? 20 * Math.log10(rNorm) : -30;
        rNorm = Math.max(0, (db + 30) / 30);
      }
      // angleRad=0 is +z (up), pi/2 is +x (right)
      const x = cx + rNorm * R * Math.sin(p.angleRad);
      const y = cy - rNorm * R * Math.cos(p.angleRad);
      dParts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
      if (i % 6 === 0) samplePts.push({ x, y });
    }
    dParts.push('Z');
    return { d: dParts.join(' '), cx, cy, R, samplePts };
  }, [patternPts, state.patternScale]);

  const sLogMin = Math.log10(0.001);
  const sLogMax = Math.log10(0.5);
  const sPct = ((Math.log10(state.s) - sLogMin) / (sLogMax - sLogMin)) * 100;

  return (
    <MathProse>
    <div className="sb" id="sb-S2" ref={rootRef}>
      <div className="sb-head">
        <span className="sb-id">S2</span>
        <span className="sb-title">双线展开演化器</span>
        <span className="sb-sub">逐步张开平行双线，观察远场相消干涉解除及辐射电阻增大的过程</span>
        <span className="sp" />
        <button
          type="button"
          className="ibtn sm ghost"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? '暂停电流动画' : '播放电流动画'}
        >
          {playing ? <Pause size={13} /> : <Play size={13} />}
          {playing ? '暂停' : '播放'}
        </button>
        <span className="fwd-tag">▶ 第 4 章：拉长、折叠与八木天线</span>
      </div>

      <div className="sb-body cols-2">
        {/* Left: Wire Geometry + Current Arrows & Right-top Polar Pattern */}
        <div className="sb-main" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.15fr) minmax(240px, 0.85fr)', borderBottom: '1px solid var(--c-rule)' }}>
          {/* Wire geometry & standing wave current */}
          <div style={{ padding: 12, borderRight: '1px solid var(--c-rule)' }}>
            <div style={{ fontSize: 12, color: 'var(--c-ink3)', marginBottom: 4 }}>
              导线几何与驻波电流（z 轴竖直向上）
            </div>
            <svg viewBox="0 0 380 390" style={{ width: '100%', height: 'auto', display: 'block' }}>
              {/* Feed twin-line stub from left */}
              <line x1={24} y1={feedY - 6} x2={feedX} y2={a1Start.y} stroke="var(--c-ink3)" strokeWidth="1.6" />
              <line x1={24} y1={feedY + 6} x2={feedX} y2={a2Start.y} stroke="var(--c-ink3)" strokeWidth="1.6" />
              <circle cx={24} cy={feedY} r={12} fill="var(--c-panel)" stroke="var(--c-ink2)" strokeWidth="1.4" />
              <text x={24} y={feedY + 4} textAnchor="middle" fontSize="11" fill="var(--c-ink2)" fontFamily="var(--f-mono)">~</text>

              {/* Coordinate axes */}
              <line x1={feedX} y1={22} x2={feedX} y2={368} stroke="var(--c-rule)" strokeDasharray="3 3" />
              <line x1={feedX} y1={feedY} x2={358} y2={feedY} stroke="var(--c-rule)" strokeDasharray="3 3" />
              <text x={feedX + 6} y={32} fontSize="11" fill="var(--c-ink3)" fontFamily="var(--f-mono)">+z</text>
              <text x={346} y={feedY - 6} fontSize="11" fill="var(--c-ink3)" fontFamily="var(--f-mono)">+x</text>

              {/* Opening angle arc */}
              {state.gamma >= 6 && (
                <g>
                  <path
                    d={`M ${feedX + 34 * Math.cos(halfRad)} ${feedY - 34 * Math.sin(halfRad)} A 34 34 0 0 1 ${feedX + 34 * Math.cos(halfRad)} ${feedY + 34 * Math.sin(halfRad)}`}
                    fill="none"
                    stroke="var(--c-geom)"
                    strokeWidth="1.4"
                  />
                  <text x={feedX + 42} y={feedY + 4} fontSize="12" fill="var(--c-geom)" fontFamily="var(--f-mono)">
                    γ = {state.gamma}°
                  </text>
                </g>
              )}

              {/* The two arms */}
              <line x1={a1Start.x} y1={a1Start.y} x2={a1End.x} y2={a1End.y} stroke="var(--c-ink)" strokeWidth="2.4" strokeLinecap="round" />
              <line x1={a2Start.x} y1={a2Start.y} x2={a2End.x} y2={a2End.y} stroke="var(--c-ink)" strokeWidth="2.4" strokeLinecap="round" />

              {/* Feedpoint markers */}
              <circle cx={a1Start.x} cy={a1Start.y} r="3" fill="var(--c-current)" />
              <circle cx={a2Start.x} cy={a2Start.y} r="3" fill="var(--c-current)" />

              {/* Standing-wave current arrows (--c-current) */}
              {state.currentMode !== 'off' &&
                currentArrows.map((ar, idx) => {
                  if (ar.mag < 0.04) return null;
                  const len = Math.max(6, ar.mag * 24);
                  const dirLen = Math.hypot(ar.vx, ar.vy);
                  if (dirLen < 1e-6) return null;
                  const ux = ar.vx / dirLen;
                  const uy = ar.vy / dirLen;
                  // Offset slightly off wire for clarity
                  const ox = ar.arm === 1 ? -dz * 10 : -dz * 10;
                  const oy = ar.arm === 1 ? -dx * 10 : dx * 10;
                  const sx = ar.x + ox - (ux * len) / 2;
                  const sy = ar.y + oy - (uy * len) / 2;
                  const ex = ar.x + ox + (ux * len) / 2;
                  const ey = ar.y + oy + (uy * len) / 2;
                  const px = -uy;
                  const py = ux;
                  return (
                    <g key={idx}>
                      <line x1={sx} y1={sy} x2={ex} y2={ey} stroke="var(--c-current)" strokeWidth="2" />
                      <polygon
                        points={`${ex + ux * 3},${ey + uy * 3} ${ex - ux * 5 + px * 3.5},${ey - uy * 5 + py * 3.5} ${ex - ux * 5 - px * 3.5},${ey - uy * 5 - py * 3.5}`}
                        fill="var(--c-current)"
                      />
                    </g>
                  );
                })}

              {/* Status annotation */}
              <text x={16} y={376} fontSize="11.5" fill="var(--c-ink2)" fontFamily="var(--f-ui)">
                {isClosed
                  ? '两臂电流方向相反 → 远场几乎抵消'
                  : state.gamma >= 170
                    ? '两臂电流在空间同向（+z）→ 相长辐射（半波振子）'
                    : '垂直分量同向叠加，水平分量仍部分抵消'}
              </text>
            </svg>
          </div>

          {/* Right-top: Computed Polar Pattern */}
          <div style={{ padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>x–z 切面归一化方向图</span>
                <div className="seg">
                  <button
                    type="button"
                    aria-pressed={state.patternScale === 'linear'}
                    onClick={() => onChange({ patternScale: 'linear' })}
                  >
                    线性
                  </button>
                  <button
                    type="button"
                    aria-pressed={state.patternScale === 'db'}
                    onClick={() => onChange({ patternScale: 'db' })}
                  >
                    dB
                  </button>
                </div>
              </div>

              <svg viewBox="0 0 264 256" style={{ width: '100%', height: 'auto', display: 'block' }}>
                {/* Polar rings */}
                {[0.33, 0.66, 1.0].map((r) => (
                  <circle
                    key={r}
                    cx={polarSvg.cx}
                    cy={polarSvg.cy}
                    r={polarSvg.R * r}
                    fill="none"
                    stroke="var(--c-rule)"
                    strokeDasharray={r < 1 ? '2 2' : undefined}
                  />
                ))}
                <line x1={polarSvg.cx - polarSvg.R - 10} y1={polarSvg.cy} x2={polarSvg.cx + polarSvg.R + 10} y2={polarSvg.cy} stroke="var(--c-rule)" />
                <line x1={polarSvg.cx} y1={polarSvg.cy - polarSvg.R - 10} x2={polarSvg.cx} y2={polarSvg.cy + polarSvg.R + 10} stroke="var(--c-rule)" />
                <text x={polarSvg.cx + 4} y={polarSvg.cy - polarSvg.R - 4} fontSize="10" fill="var(--c-ink3)" fontFamily="var(--f-mono)">+z (0°)</text>
                <text x={polarSvg.cx + polarSvg.R + 4} y={polarSvg.cy + 4} fontSize="10" fill="var(--c-ink3)" fontFamily="var(--f-mono)">+x</text>

                {/* Computed pattern curve */}
                <path
                  d={polarSvg.d}
                  fill="color-mix(in srgb, var(--c-beam) 14%, transparent)"
                  stroke="var(--c-beam)"
                  strokeWidth="2"
                />

                {/* Optional debug sample points (Spec §13.2) */}
                {state.showSamples &&
                  polarSvg.samplePts.map((pt, i) => (
                    <circle key={i} cx={pt.x} cy={pt.y} r="2.2" fill="var(--c-current)" />
                  ))}
              </svg>
            </div>

            <div style={{ fontSize: 11.5, color: 'var(--c-ink3)', lineHeight: '18px' }}>
              <label className="chk" style={{ fontSize: 11.5, marginBottom: 4 }}>
                <input
                  type="checkbox"
                  checked={state.showSamples}
                  onChange={(e) => onChange({ showSamples: e.target.checked })}
                />
                显示数值计算采样点
              </label>
              <div>注：电流分布采用正弦近似（细导线假设）；第 4 章讨论其适用范围。</div>
            </div>
          </div>
        </div>

        {/* Right Controls & Readouts */}
        <div className="sb-side">
          <div className="grp">
            <div className="grp-t">几何参数</div>
            <div className="sl" data-tok="geom">
              <label htmlFor="s2-gamma"><i>γ</i>张角</label>
              <input
                id="s2-gamma"
                type="range"
                min={0}
                max={180}
                step={1}
                value={state.gamma}
                style={{ ['--p' as string]: `${(state.gamma / 180) * 100}%` }}
                onChange={(e) => onChange({ gamma: parseInt(e.target.value, 10) })}
              />
              <output>{state.gamma}°</output>
            </div>

            <div className="row" style={{ gap: 6 }}>
              {[0, 30, 90, 107, 180].map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`ibtn sm${state.gamma === g ? ' pri' : ''}`}
                  onClick={() => onChange({ gamma: g })}
                >
                  {g}°
                </button>
              ))}
            </div>

            <div className="sl" data-tok="geom">
              <label htmlFor="s2-arm"><i>ℓ</i>a/λ</label>
              <input
                id="s2-arm"
                type="range"
                min={0.05}
                max={0.75}
                step={0.01}
                value={state.armLambda}
                style={{ ['--p' as string]: `${((state.armLambda - 0.05) / 0.7) * 100}%` }}
                onChange={(e) => onChange({ armLambda: parseFloat(e.target.value) })}
              />
              <output>{state.armLambda.toFixed(2)}λ</output>
            </div>

            {isClosed && (
              <div className="sl" data-tok="geom">
                <label htmlFor="s2-s"><i>s</i>/λ</label>
                <input
                  id="s2-s"
                  type="range"
                  min={sLogMin}
                  max={sLogMax}
                  step={0.01}
                  value={Math.log10(state.s)}
                  style={{ ['--p' as string]: `${sPct}%` }}
                  onChange={(e) => onChange({ s: Math.pow(10, parseFloat(e.target.value)) })}
                />
                <output>{state.s < 0.01 ? state.s.toFixed(3) : state.s.toFixed(2)}λ</output>
              </div>
            )}

            <div className="row">
              <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>电流：</span>
              <div className="seg">
                {([['arrows', '瞬时箭头'], ['envelope', '驻波包络'], ['off', '关']] as const).map(([k, lb]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={state.currentMode === k}
                    onClick={() => onChange({ currentMode: k })}
                  >
                    {lb}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grp">
            <div className="grp-t">辐射积分读数</div>
            <div className="ro-list">
              <div className={`ro${metrics.rRadOhm >= 48 && metrics.rRadOhm <= 52 ? ' good' : ''}`}>
                <span className="k">辐射电阻 R_rad</span>
                <span className="v c-beam">
                  {Number.isFinite(metrics.rRadOhm) ? `${metrics.rRadOhm.toFixed(2)} Ω` : '∞ (电流节点)'}
                </span>
                <span className="s">占半波直振子 {metrics.pctOfHalfWaveDipole.toFixed(1)}%</span>
              </div>
              <div className="ro">
                <span className="k">方向性系数 D</span>
                <span className="v">{isClosed ? '—' : metrics.directivity.toFixed(3)}</span>
              </div>
              {isClosed && (
                <div className="ro">
                  <span className="k">并拢抵消因子 (A2)</span>
                  <span className="v">{cancel.linear.toFixed(4)}</span>
                  <span className="s">
                    相对单线 {cancel.db.toFixed(2)} dB · 小角近似 ks = {cancel.smallAngleApprox.toFixed(4)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
});
