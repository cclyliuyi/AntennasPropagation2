import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause } from 'lucide-react';
import {
  hertzTerms,
  hertzComplexPower,
  hertzFieldLineSegments,
  hertzInstantaneousPoyntingR,
  wavelength,
  formatLength,
} from '../kernel/index.ts';
import { C0 } from '../kernel/constants.ts';
import { MathProse } from './RichText.tsx';
import { useCanvasTheme } from '../chapters/ch01/useCanvasTheme.ts';
import { useElementVisible } from '../hooks/useElementVisible.ts';

export interface S5State {
  rLambda: number; // 0.01..10
  chartMode: 'terms' | 'power';
  freqRefHz: number; // for physical distance readout (e.g. 1 MHz / 13.56 MHz / 2.4 GHz)
  showSamples: boolean;
}

interface S5ThreeTermsProps {
  state: S5State;
  onChange: (next: Partial<S5State>) => void;
}

const R_LOG_MIN = Math.log10(0.01);
const R_LOG_MAX = Math.log10(10);
const TRIAL_HZ = C0 / 5;

// Use the amplitude at kr = 1 for the entire plot. The local ratios in the
// instrument panel use the radiation term at the probe instead.
export function fixedScaleTerms(rLambda: number) {
  const { kr, term2, term3 } = hertzTerms(rLambda);
  return { radiation: 1 / kr, induction: term2 / kr, staticField: term3 / kr,
    total: Math.hypot(1 - term3, term2) / kr };
}
const initialField = fixedScaleTerms(0.1).total;

export const S5ThreeTerms = memo(function S5ThreeTerms({ state, onChange }: S5ThreeTermsProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const isVisible = useElementVisible(rootRef);
  const theme = useCanvasTheme();
  const [phase, setPhase] = useState(0.4);
  const [playing, setPlaying] = useState(false);
  const [dragSpan, setDragSpan] = useState<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef<number>(0.4);

  useEffect(() => {
    if (!playing || !isVisible) return;
    let raf = 0;
    let last = performance.now();
    let lastCommit = last;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      phaseRef.current = (phaseRef.current + dt * 2.2) % (2 * Math.PI);
      if (now - lastCommit >= 33) {
        lastCommit = now;
        setPhase(phaseRef.current);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, isVisible]);

  const terms = useMemo(() => hertzTerms(state.rLambda), [state.rLambda]);
  const power = useMemo(() => hertzComplexPower(state.rLambda, 1, 0.02), [state.rLambda]);
  const physDistM = state.rLambda * wavelength(state.freqRefHz, 1);
  const physBoundaryM = wavelength(state.freqRefHz, 1) / (2 * Math.PI);
  const amplitudes = fixedScaleTerms(state.rLambda);


  // Viewport span adapts smoothly so the observation sphere stays visible when dragged
  const halfSpanLambda = dragSpan ?? Math.max(0.35, state.rLambda * 1.35);

  // Render exact <HertzFieldLines> contours + draggable observation sphere + breathing Poynting arrows
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = 420;
    const H = 380;
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cs = getComputedStyle(document.documentElement);
    const cPaper = cs.getPropertyValue('--c-paper').trim() || '#FBFAF7';
    const cEfield = cs.getPropertyValue('--c-efield').trim() || '#0E8F80';
    const cCurrent = cs.getPropertyValue('--c-current').trim() || '#C2337A';
    const cBeam = cs.getPropertyValue('--c-beam').trim() || '#1F5FD6';
    const cReactive = cs.getPropertyValue('--c-reactive').trim() || '#8C6A4F';
    const cGeom = cs.getPropertyValue('--c-geom').trim() || '#A87B0A';
    const cInk3 = cs.getPropertyValue('--c-ink3').trim() || '#8A8F9A';
    const cRule = cs.getPropertyValue('--c-rule').trim() || '#E4E2DC';

    const cx = W / 2;
    const cy = H / 2;
    const pxPerLam = (Math.min(W, H) * 0.46) / halfSpanLambda;

    ctx.fillStyle = cPaper;
    ctx.fillRect(0, 0, W, H);

    // Boundary circle r = lambda / (2*pi)
    const rBoundPx = (1 / (2 * Math.PI)) * pxPerLam;
    ctx.save();
    ctx.strokeStyle = cReactive;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, rBoundPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = cReactive;
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText('kr=1 (0.159λ)', cx + rBoundPx * 0.72, cy - rBoundPx * 0.72);
    ctx.restore();

    // Exact marching-squares contours of Psi(x, z, phase)
    const segs = hertzFieldLineSegments(phase, halfSpanLambda, Math.max(76, Math.ceil(halfSpanLambda * 12)));
    ctx.strokeStyle = cEfield;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      ctx.moveTo(cx + s.x1 * pxPerLam, cy - s.z1 * pxPerLam);
      ctx.lineTo(cx + s.x2 * pxPerLam, cy - s.z2 * pxPerLam);
    }
    ctx.stroke();

    if (state.showSamples) {
      ctx.fillStyle = cCurrent;
      for (let i = 0; i < segs.length; i += 8) {
        const s = segs[i];
        ctx.fillRect(cx + s.x1 * pxPerLam - 1.2, cy - s.z1 * pxPerLam - 1.2, 2.4, 2.4);
      }
    }

    // Center Hertzian dipole symbol (z-axis vertical)
    ctx.strokeStyle = cCurrent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 10);
    ctx.lineTo(cx, cy + 10);
    ctx.stroke();
    ctx.fillStyle = cCurrent;
    ctx.beginPath();
    ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Draggable observation sphere circle (clamped to canvas frame if rLambda > halfSpanLambda)
    const rVisPx = Math.min(Math.min(W, H) * 0.45, state.rLambda * pxPerLam);
    ctx.strokeStyle = cGeom;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, rVisPx, 0, Math.PI * 2);
    ctx.stroke();

    // Instantaneous radial Poynting energy-flow arrows around the observation sphere!
    const nFlow = 12;
    for (let i = 0; i < nFlow; i++) {
      const th = (i / nFlow) * Math.PI * 2;
      const sinTh = Math.abs(Math.sin(th));
      if (sinTh < 0.2) continue;
      const sr = hertzInstantaneousPoyntingR(state.rLambda, Math.acos(Math.cos(th)), phase);
      const isOutward = sr >= 0;
      const mag = Math.min(1, Math.log10(1 + Math.abs(sr) * 4) / 2.2);
      const len = 6 + mag * 18;
      const ux = Math.sin(th);
      const uz = -Math.cos(th);
      const bx = cx + ux * rVisPx;
      const by = cy + uz * rVisPx;
      const dir = isOutward ? 1 : -1;
      const ex = bx + ux * len * dir;
      const ey = by + uz * len * dir;

      ctx.strokeStyle = isOutward ? cBeam : cReactive;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      const ang = Math.atan2(ey - by, ex - bx);
      ctx.fillStyle = isOutward ? cBeam : cReactive;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - Math.cos(ang - 0.5) * 5, ey - Math.sin(ang - 0.5) * 5);
      ctx.lineTo(ex - Math.cos(ang + 0.5) * 5, ey - Math.sin(ang + 0.5) * 5);
      ctx.closePath();
      ctx.fill();
    }

    // Sphere label with crisp backing pill so contour lines never cut across text
    const sphereLabel = `观察球面 r = ${state.rLambda.toFixed(3)}λ (可拖动半径)`;
    ctx.font = '11px "JetBrains Mono", monospace';
    const sw = ctx.measureText(sphereLabel).width;
    ctx.fillStyle = cPaper;
    ctx.globalAlpha = 0.86;
    ctx.fillRect(8, H - 25, sw + 10, 18);
    ctx.globalAlpha = 1;
    ctx.fillStyle = cInk3;
    ctx.fillText(sphereLabel, 13, H - 12);
  }, [phase, halfSpanLambda, state.rLambda, state.showSamples, theme]);

  // Right log-log chart for r/lambda in [0.01, 10]
  const chart = useMemo(() => {
    const W = 320;
    const H = 260;
    const pad = { l: 42, r: 16, t: 18, b: 34 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    const xOfR = (r: number) =>
      pad.l + ((Math.log10(r) - R_LOG_MIN) / (R_LOG_MAX - R_LOG_MIN)) * pw;

    const yMin = state.chartMode === 'terms' ? -6 : -7;
    const yMax = state.chartMode === 'terms' ? 4 : 3;
    const yOfVal = (v: number) => {
      const lv = Math.max(yMin, Math.min(yMax, Math.log10(Math.max(1e-12, v))));
      return pad.t + ((yMax - lv) / (yMax - yMin)) * ph;
    };

    const rs: number[] = [];
    for (let i = 0; i <= 80; i++) {
      rs.push(Math.pow(10, R_LOG_MIN + (i / 80) * (R_LOG_MAX - R_LOG_MIN)));
    }

    const mkPath = (fn: (r: number) => number) =>
      rs.map((r, i) => `${i === 0 ? 'M' : 'L'} ${xOfR(r).toFixed(1)} ${yOfVal(fn(r)).toFixed(1)}`).join(' ');

    const pConst = hertzComplexPower(1, 1, 0.02).pRealW;

    return {
      W,
      H,
      pad,
      xOfR,
      yOfVal,
      yMin,
      yMax,
      p1: mkPath((r) => fixedScaleTerms(r).radiation),
      p2: mkPath((r) => fixedScaleTerms(r).induction),
      p3: mkPath((r) => fixedScaleTerms(r).staticField),
      pReal: mkPath(() => pConst),
      pReact: mkPath((r) => pConst / Math.pow(2 * Math.PI * r, 3)),
    };
  }, [state.chartMode]);

  const rLog = Math.max(R_LOG_MIN, Math.min(R_LOG_MAX, Math.log10(state.rLambda)));
  const rPct = ((rLog - R_LOG_MIN) / (R_LOG_MAX - R_LOG_MIN)) * 100;

  const updateRadiusFromPointer = (clientX: number, clientY: number) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const distPx = Math.hypot(dx, dy);
    const pxPerLam = (Math.min(rect.width, rect.height) * 0.46) / halfSpanLambda;
    const rNew = Math.max(0.01, Math.min(10, distPx / pxPerLam));
    onChange({ rLambda: rNew });
  };

  return (
    <MathProse>
    <div className="sb" id="sb-S5" ref={rootRef}>
      <div className="sb-head">
        <span className="sb-id">S5</span>
        <span className="sb-title">移动探针，比较场幅和功率</span>
        <span className="sb-sub">理想电流元 · 电流峰值 1 A，长度 0.02λ</span>
        <button type="button" className="ibtn sm" onClick={()=>{
          setPlaying(false); setPhase(0.4); phaseRef.current = 0.4;
          onChange({rLambda:0.1, chartMode:'terms', freqRefHz:2.4e9, showSamples:false});
        }}>复位到 0.10λ</button>
        <span className="sp" />
        <button type="button" className="ibtn sm ghost" onClick={() => setPlaying((p) => !p)}>
          {playing ? <Pause size={13} /> : <Play size={13} />}
          {playing ? '暂停' : '播放'}
        </button>
        <span className="fwd-tag">▶ 第 2 章：从麦克斯韦方程逐项推出</span>
      </div>

      <div className="sb-body cols-2">
        <div className="sb-main ch1-sphere-plots">
          {/* Left: Exact <HertzFieldLines> Canvas */}
          <div style={{ padding: 10, borderRight: '1px solid var(--c-rule)' }}>
            <div style={{ fontSize: 12, color: 'var(--c-ink3)', marginBottom: 4 }}>
              瞬时电场线 · 视野随球面缩放
            </div>
            <canvas
              ref={canvasRef}
              style={{ width: '100%', height: 'auto', touchAction: 'none', cursor: dragSpan !== null ? 'grabbing' : 'ew-resize', borderRadius: 6, border: '1px solid var(--c-rule)' }}
              onPointerDown={(e) => {
                setDragSpan(halfSpanLambda);
                e.currentTarget.setPointerCapture(e.pointerId);
                updateRadiusFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (dragSpan !== null) updateRadiusFromPointer(e.clientX, e.clientY);
              }}
              aria-label="电流元的瞬时电场线和观察球。拖动球面或用观察距离滑块改变半径。"
              onLostPointerCapture={() => setDragSpan(null)}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, fontSize: 11.5, color: 'var(--c-ink3)' }}>
              <span>箭头：<span className="c-beam">青向外</span> / <span className="c-reactive">棕向内</span></span>
              <label className="chk" style={{ fontSize: 11.5 }}>
                <input
                  type="checkbox"
                  checked={state.showSamples}
                  onChange={(e) => onChange({ showSamples: e.target.checked })}
                />
                采样点
              </label>
            </div>
          </div>

          {/* Right: Log-Log Chart (3 Terms or Complex Power P & |Q|) */}
          <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="row">
              <div className="seg">
                <button
                  type="button"
                  aria-pressed={state.chartMode === 'terms'}
                  onClick={() => onChange({ chartMode: 'terms' })}
                >
                  场幅三项
                </button>
                <button
                  type="button"
                  aria-pressed={state.chartMode === 'power'}
                  onClick={() => onChange({ chartMode: 'power' })}
                >
                  整球功率 P 与 |Q|
                </button>
              </div>
            </div>

            <svg viewBox={`0 0 ${chart.W} ${chart.H}`} style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-paper)', border: '1px solid var(--c-rule)', borderRadius: 6 }}>
              {/* Grid lines */}
              {[4,2,0,-2,-4,-6].filter(e => e <= chart.yMax).map(e => (
                <g key={e}>
                  <line x1={chart.pad.l} x2={chart.W-chart.pad.r} y1={chart.yOfVal(10 ** e)} y2={chart.yOfVal(10 ** e)} stroke="var(--c-rule)" />
                  <text x={chart.pad.l - 6} y={chart.yOfVal(10 ** e)+4} fontSize="11" fill="var(--c-ink2)" textAnchor="end">
                    {e === 0 ? '1' : <>10<tspan dy="-4" fontSize="9">{e}</tspan></>}
                  </text>
                </g>
              ))}
              {[0.01, 0.1, 1, 10].map((r) => (
                <g key={r}>
                  <line x1={chart.xOfR(r)} y1={chart.pad.t} x2={chart.xOfR(r)} y2={chart.H - chart.pad.b} stroke="var(--c-rule)" />
                  <text x={chart.xOfR(r)} y={chart.H - 12} textAnchor="middle" fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                    {r}λ
                  </text>
                </g>
              ))}
              {/* kr = 1 vertical boundary */}
              <line
                x1={chart.xOfR(1 / (2 * Math.PI))}
                y1={chart.pad.t}
                x2={chart.xOfR(1 / (2 * Math.PI))}
                y2={chart.H - chart.pad.b}
                stroke="var(--c-reactive)"
                strokeDasharray="3 3"
              />
              <text
                x={chart.xOfR(1 / (2 * Math.PI)) + 3}
                y={chart.pad.t + 10}
                fontSize="9.5"
                fontFamily="var(--f-mono)"
                fill="var(--c-reactive)"
              >
                λ/2π
              </text>

              {state.chartMode === 'terms' ? (
                <>
                  <path d={chart.p3} fill="none" stroke="var(--c-reactive)" strokeWidth="1.8" strokeDasharray="4 3" />
                  <path d={chart.p2} fill="none" stroke="var(--c-hfield)" strokeWidth="1.8" strokeDasharray="7 3" />
                  <path d={chart.p1} fill="none" stroke="var(--c-beam)" strokeWidth="2.2" />
                  <text x={chart.xOfR(0.022)} y={chart.yOfVal(5000)} fontSize="12" fill="var(--c-reactive)">准静态 1/r³</text>
                  <text x={chart.xOfR(0.015)} y={chart.yOfVal(12) + 25} fontSize="12" fill="var(--c-hfield)">感应 1/r²</text>
                  <text x={chart.xOfR(0.65)} y={chart.yOfVal(0.24) - 8} fontSize="12" fill="var(--c-beam)">辐射 1/r</text>
                </>
              ) : (
                <>
                  <path d={chart.pReact} fill="none" stroke="var(--c-reactive)" strokeWidth="2" strokeDasharray="4 3" />
                  <path d={chart.pReal} fill="none" stroke="var(--c-beam)" strokeWidth="2.2" />
                  <text x={chart.xOfR(0.016)} y={chart.yOfVal(300) + 12} fontSize="10" fill="var(--c-reactive)" fontFamily="var(--f-mono)">|Q| 无功 (∝ 1/r³)</text>
                  <text x={chart.xOfR(0.55)} y={chart.yOfVal(0.1578) - 7} fontSize="10" fill="var(--c-beam)" fontFamily="var(--f-mono)">P = 0.1578 W (守恒)</text>
                </>
              )}

              {/* Current r cursor */}
              <line
                x1={chart.xOfR(state.rLambda)}
                y1={chart.pad.t}
                x2={chart.xOfR(state.rLambda)}
                y2={chart.H - chart.pad.b}
                stroke="var(--c-geom)"
                strokeWidth="2"
              />
              {state.chartMode === 'terms' ? (
                <>
                  <circle cx={chart.xOfR(state.rLambda)} cy={chart.yOfVal(amplitudes.radiation)} r="3.5" fill="var(--c-beam)" />
                  <circle cx={chart.xOfR(state.rLambda)} cy={chart.yOfVal(amplitudes.induction)} r="3.5" fill="var(--c-hfield)" />
                  <circle cx={chart.xOfR(state.rLambda)} cy={chart.yOfVal(amplitudes.staticField)} r="3.5" fill="var(--c-reactive)" />
                </>
              ) : (
                <>
                  <circle cx={chart.xOfR(state.rLambda)} cy={chart.yOfVal(power.pRealW)} r="3.5" fill="var(--c-beam)" />
                  <circle cx={chart.xOfR(state.rLambda)} cy={chart.yOfVal(Math.abs(power.qReactiveVar))} r="3.5" fill="var(--c-reactive)" />
                </>
              )}
            </svg>

            <div style={{ fontSize: 12, color: 'var(--c-ink2)', lineHeight: '20px' }}>
              {state.chartMode === 'terms'
                ? <>三条曲线用同一把尺，取交点处的场幅为 1。<br/>此处合成场是 0.10λ 处的 <b>{(amplitudes.total / initialField * 100).toFixed(1)}%</b>。</>
                : <>水平实线表示每秒净穿过整个球面的能量。棕线表示无功功率的大小，反映场与源之间的能量交换。</>}
            </div>
          </div>
        </div>

        {/* Right Controls & Readout */}
        <div className="sb-side">
          <div className="grp">
            <div className="grp-t">观察距离</div>
            <div className="sl" data-tok="geom">
              <label htmlFor="s5-r"><i>r</i>/λ</label>
              <input
                id="s5-r"
                type="range"
                min={R_LOG_MIN}
                max={R_LOG_MAX}
                step={0.005}
                value={rLog}
                style={{ ['--p' as string]: `${rPct}%` }}
                onChange={(e) => onChange({ rLambda: Math.pow(10, parseFloat(e.target.value)) })}
              />
              <output>{state.rLambda < 1 ? state.rLambda.toFixed(3) : state.rLambda.toFixed(2)}λ</output>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {[
                { label: '0.05λ 近场', r: 0.05 },
                { label: '0.10λ', r: 0.1 },
                { label: '0.159λ 等幅', r: 1 / (2 * Math.PI) },
                { label: '0.20λ', r: 0.2 },
                { label: '2.0λ', r: 2.0 },
                { label: '5.0λ', r: 5.0 },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className={`ibtn sm${Math.abs(state.rLambda - p.r) < 0.01 ? ' pri' : ''}`}
                  onClick={() => onChange({ rLambda: p.r })}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>换算频点：</span>
              <div className="seg" style={{flexWrap: 'wrap'}}>
                {[
                  { label: '1 MHz', f: 1e6 },
                  { label: '13.56 MHz', f: 13.56e6 },
                  { label: '2.4 GHz', f: 2.4e9 },
                  { label: 'λ=5 m', f: TRIAL_HZ },
                ].map((fr) => (
                  <button
                    key={fr.label}
                    type="button"
                    aria-pressed={state.freqRefHz === fr.f}
                    onClick={() => onChange({ freqRefHz: fr.f })}
                  >
                    {fr.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grp">
            <div className="grp-t">三项与复功率读数</div>
            <div className="ro-list">
              <div className={`ro${Math.abs(terms.kr - 1) <= 0.05 ? ' good' : ''}`}>
                <span className="k">电距离 kr = 2πr/λ</span>
                <span className="v">{terms.kr.toFixed(3)}</span>
                <span className="s">
                  对应物理距离 {formatLength(physDistM, 4)}（等幅处 {formatLength(physBoundaryM, 4)}）
                </span>
              </div>
              <div className="ro">
                <span className="k">当地幅度比 · 辐射∶感应∶准静态</span>
                <span className="v" style={{ fontSize: 12.5 }}>
                  1 : {terms.term2 < 0.01 ? terms.term2.toExponential(1) : terms.term2.toFixed(2)} : {terms.term3 < 0.01 ? terms.term3.toExponential(1) : terms.term3.toFixed(2)}
                </span>
                <span className="s">
                  {terms.kr === 1 ? '三项等幅，相位不同' : terms.dominant === 'boundary' ? '三项接近等幅' : terms.dominant === 'radiation' ? '辐射项最大，仍需检查近场项' : '准静态项最大'}
                </span>
              </div>
              <div className="ro">
                <span className="k">有功辐射功率 P</span>
                <span className="v c-beam">{power.pRealW.toFixed(6)} W</span>
              </div>
              <div className="ro">
                <span className="k">无功储能功率 |Q|</span>
                <span className="v c-reactive">
                  {Math.abs(power.qReactiveVar) < 1e-3
                    ? Math.abs(power.qReactiveVar).toExponential(2)
                    : Math.abs(power.qReactiveVar).toFixed(4)} var
                </span>
                <span className="s">
                  |Q| / P = {power.qOverP < 1e-3 ? power.qOverP.toExponential(2) : power.qOverP.toFixed(3)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    </MathProse>
  );
});

// The second measurement belongs beside the power-density question. It keeps
// the same probe, current and radius as the field and complex-power views.
export function S5PowerTrial({ state, onChange }: S5ThreeTermsProps) {
  const power = hertzComplexPower(state.rLambda, 1, 0.02);
  const physDistM = state.rLambda * wavelength(state.freqRefHz, 1);
  // The dipole's mean radial flux varies as sin²θ, whose sphere average is 2/3.
  const broadsideFlux = 1.5 * power.pRealW / (4 * Math.PI * physDistM ** 2);
  const comparison = (10 / physDistM) ** 2;
  return (
    <div className="wide ch1-flux" data-no-math="true">
      <div>
        <strong>S5　沿电流元侧面测量</strong>
        <div className="ch1-rad-buttons">
          {[10, 20, 30].map(m => <button type="button" key={m}
            aria-pressed={state.freqRefHz === TRIAL_HZ && state.rLambda === m / 5}
            onClick={() => onChange({ freqRefHz: TRIAL_HZ, rLambda: m / 5, chartMode: 'power' })}>{m} m</button>)}
        </div>
        <small>三个测点都用 λ = 5 m</small>
      </div>
      {state.freqRefHz === TRIAL_HZ ? <div role="status" className="ch1-flux-meter">
        <span>整球平均有功功率<b>{power.pRealW.toFixed(4)} W</b>
          <i style={{ width: '100%' }}/>与 10 m 处相同</span>
        <span>侧向平均功率密度 · {formatLength(physDistM, 4)}
          <b>{(broadsideFlux * 1e6).toPrecision(4)} μW/m²</b>
          <i style={{ width: Math.min(100, comparison * 100) + '%' }}/>
          {physDistM < 10 ? '超过 10 m 处的读数' :
            '为 10 m 处的 ' + (comparison * 100).toPrecision(3) + '%'}</span>
      </div> : <div className="ch1-flux-start">点 <b>10 m</b> 记录起始读数。切换测点时，上方的观察球和整球功率曲线会一起更新。</div>}
      <small>以 10 m 处为满格。理想电流元向侧面辐射最强，侧向平均功率密度为球面平均值 P/(4πr²) 的 1.5 倍。</small>
    </div>
  );
}
