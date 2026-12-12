import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause } from 'lucide-react';
import {
  hertzFieldsInstant,
  hertzPoyntingComplex,
  hertzComplexPower,
  hertzInstPowerEnvelope,
  hertzInstPower,
  solveHertzInwardThreshold,
} from '../../kernel/radiation/index.ts';
import { GateCard } from '../PedagogyCards.tsx';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { MathProse } from '../RichText.tsx';

type FlowView = 'instantaneous' | 'average' | 'oscillating';

interface S3PoyntingFlowProps {
  externalPreset?: Record<string, unknown> | null;
  g3Passed: boolean;
  onG3Pass: () => void;
}

function getVar(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

export function S3PoyntingFlow({ externalPreset, g3Passed, onG3Pass }: S3PoyntingFlowProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [view, setView] = useState<FlowView>('instantaneous');
  const [rLambda, setRLambda] = useState(0.5);
  const [showThetaFlow, setShowThetaFlow] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [omegaT, setOmegaT] = useState(0.3);

  useEffect(() => {
    if (!externalPreset) return;
    if (
      externalPreset.view === 'instantaneous' ||
      externalPreset.view === 'average' ||
      externalPreset.view === 'oscillating'
    ) {
      setView(externalPreset.view);
    }
    if (typeof externalPreset.rLambda === 'number') setRLambda(externalPreset.rLambda);
    if (typeof externalPreset.showThetaFlow === 'boolean') setShowThetaFlow(externalPreset.showThetaFlow);
  }, [externalPreset]);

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
        setOmegaT((p) => (p + dt * 0.25 * 2 * Math.PI) % (2 * Math.PI));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, isVisible, reducedMotion]);

  const cpow = hertzComplexPower(rLambda);
  const env = hertzInstPowerEnvelope(rLambda);
  const g3Threshold = useMemo(() => solveHertzInwardThreshold(0.01), []);

  // Auto-check Gate G3: min_t p(t) >= -0.01 P_rad
  const g3NowOk = env.minOverP >= -0.01;
  useEffect(() => {
    if (g3NowOk && !g3Passed && rLambda !== 0.5) {
      onG3Pass();
    }
  }, [g3NowOk, g3Passed, rLambda, onG3Pass]);

  // Draw left meridional energy flow canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 540;
    const cssH = canvas.clientHeight || 360;
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    ctx.save();
    ctx.scale(dpr, dpr);

    const cPaper = getVar('--c-paper', '#FAFAF7');
    const cBeam = getVar('--c-beam', '#1E7E6C');
    const cReactive = getVar('--c-reactive', '#7B5EA7');
    const cCurrent = getVar('--c-current', '#B85C00');
    const cRule = getVar('--c-rule2', '#CFCBC0');
    const cInk = getVar('--c-ink', '#18181A');

    ctx.fillStyle = cPaper;
    ctx.fillRect(0, 0, cssW, cssH);

    const halfX = Math.max(0.8, Math.min(3.2, rLambda * 1.8));
    const halfY = halfX * (cssH / cssW);
    const scale = cssW / (2 * halfX);
    const cx = cssW / 2;
    const cy = cssH / 2;

    // kr < 1 circle
    const rKr1 = 1 / (2 * Math.PI);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rKr1 * scale, 0, 2 * Math.PI);
    ctx.fillStyle = cReactive;
    ctx.globalAlpha = 0.08;
    ctx.fill();
    ctx.restore();

    // Axes
    ctx.strokeStyle = cRule;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(cssW, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, cssH);
    ctx.stroke();

    const cols = 25;
    const rows = 17;
    for (let j = 0; j < rows; j++) {
      const z = -halfY + ((j + 0.5) / rows) * 2 * halfY;
      for (let i = 0; i < cols; i++) {
        const x = -halfX + ((i + 0.5) / cols) * 2 * halfX;
        const r = Math.hypot(x, z);
        if (r < halfX * 0.06) continue;
        const theta = Math.atan2(Math.abs(x), z);
        const inst = hertzFieldsInstant(r, theta, omegaT);
        const avg = hertzPoyntingComplex(r, theta);

        let sr = 0;
        let st = 0;
        if (view === 'instantaneous') {
          sr = inst.Etheta * inst.Hphi;
          st = showThetaFlow ? -inst.Er * inst.Hphi : 0;
        } else if (view === 'average') {
          sr = avg.Sr.re;
          st = 0; // Re(S_theta) = 0 identically!
        } else {
          // Pure oscillating component = S(t) - Re(S)
          sr = inst.Etheta * inst.Hphi - avg.Sr.re;
          st = showThetaFlow ? -inst.Er * inst.Hphi : 0;
        }

        const mag = Math.hypot(sr, st);
        if (mag < 1e-13) continue;
        const signX = x >= 0 ? 1 : -1;
        const sx = signX * (sr * Math.sin(theta) + st * Math.cos(theta));
        const sz = sr * Math.cos(theta) - st * Math.sin(theta);
        const ang = Math.atan2(-sz, sx);
        const len = Math.max(4, Math.min(16, Math.pow(mag * 180, 0.4) * 8));

        const px = cx + x * scale;
        const py = cy - z * scale;
        const x2 = px + Math.cos(ang) * len;
        const y2 = py + Math.sin(ang) * len;

        const isOut = view === 'average' ? true : sr >= 0;
        ctx.strokeStyle = view === 'oscillating' ? cReactive : isOut ? cBeam : cReactive;
        ctx.fillStyle = ctx.strokeStyle;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        const hd = 3.2;
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - hd * Math.cos(ang - 0.55), y2 - hd * Math.sin(ang - 0.55));
        ctx.lineTo(x2 - hd * Math.cos(ang + 0.55), y2 - hd * Math.sin(ang + 0.55));
        ctx.closePath();
        ctx.fill();
      }
    }

    // Observation sphere
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rLambda * scale, 0, 2 * Math.PI);
    ctx.strokeStyle = cInk;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    // Central dipole
    ctx.strokeStyle = cCurrent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 11);
    ctx.lineTo(cx, cy + 11);
    ctx.stroke();

    ctx.restore();
  }, [view, rLambda, showThetaFlow, omegaT]);

  // Build p(t) / P_rad SVG curve over one full cycle [0, 2pi]
  const pCurve = useMemo(() => {
    const W = 320;
    const H = 148;
    const padL = 34;
    const padR = 12;
    const padT = 16;
    const padB = 22;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const maxAbs = Math.max(2.6, Math.abs(env.maxOverP), Math.abs(env.minOverP)) * 1.08;
    const yMin = Math.min(-0.6, -maxAbs * 0.75);
    const yMax = Math.max(2.6, maxAbs);

    const toX = (wt: number) => padL + (wt / (2 * Math.PI)) * plotW;
    const toY = (v: number) => padT + ((yMax - v) / (yMax - yMin)) * plotH;
    const zeroY = toY(0);
    const avgY = toY(1);

    const pts: Array<[number, number, number]> = [];
    const N = 120;
    for (let i = 0; i <= N; i++) {
      const wt = (i / N) * 2 * Math.PI;
      const ratio = hertzInstPower(rLambda, wt) / cpow.pRadW;
      pts.push([toX(wt), toY(ratio), ratio]);
    }

    const lineD = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

    // Negative shading path (below zero)
    const negSegs: string[] = [];
    let inNeg = false;
    let seg = '';
    for (let i = 0; i < pts.length; i++) {
      const [x, y, val] = pts[i];
      if (val < 0) {
        if (!inNeg) {
          seg = `M${x.toFixed(1)},${zeroY.toFixed(1)} L${x.toFixed(1)},${y.toFixed(1)}`;
          inNeg = true;
        } else {
          seg += ` L${x.toFixed(1)},${y.toFixed(1)}`;
        }
      } else if (inNeg) {
        seg += ` L${x.toFixed(1)},${zeroY.toFixed(1)} Z`;
        negSegs.push(seg);
        inNeg = false;
      }
    }
    if (inNeg) {
      seg += ` L${pts[pts.length - 1][0].toFixed(1)},${zeroY.toFixed(1)} Z`;
      negSegs.push(seg);
    }

    const curX = toX(omegaT);
    const curRatio = hertzInstPower(rLambda, omegaT) / cpow.pRadW;
    const curY = toY(curRatio);

    return { W, H, padL, padT, plotW, plotH, zeroY, avgY, lineD, negSegs, curX, curY, yMax, yMin };
  }, [rLambda, cpow.pRadW, env.maxOverP, env.minOverP, omegaT]);

  // Logarithmic slider mapping for rLambda in [0.03, 3.0]
  const rToSlider = (r: number) => (Math.log10(r) - Math.log10(0.03)) / (Math.log10(3.0) - Math.log10(0.03));
  const sliderToR = (u: number) => 0.03 * Math.pow(3.0 / 0.03, u);

  return (
    <MathProse>
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="sbx" id="sbx-S3">
        <div className="sbx-h">
          <span className="sb-id">S3</span>
          <span className="sb-t">坡印廷能量流与瞬时总功率 p(t)</span>
          <span style={{ flex: 1 }} />
          <div className="seg">
            <button type="button" aria-pressed={view === 'instantaneous'} onClick={() => setView('instantaneous')}>瞬时 S(t)</button>
            <button type="button" aria-pressed={view === 'average'} onClick={() => setView('average')}>时间平均 Re(S)</button>
            <button type="button" aria-pressed={view === 'oscillating'} onClick={() => setView('oscillating')}>纯振荡分量</button>
          </div>
          <button type="button" className="ibtn sm" onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause size={13} /> : <Play size={13} />}
          </button>
        </div>

        <div className="ch02-s3-grid">
          <div style={{ position: 'relative' }}>
            <canvas ref={canvasRef} style={{ width: '100%', height: 360, display: 'block' }} />
            <div style={{ padding: '8px 12px', borderTop: '1px solid var(--c-rule)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <label className="sl" data-tok="geom" style={{ flex: 1, minWidth: 200 }}>
                <span className="lb">
                  <span>观察球面半径 r / λ（对数）</span>
                  <b className="num">{rLambda.toFixed(3)} λ（kr = {(2 * Math.PI * rLambda).toFixed(2)}）</b>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.002}
                  value={rToSlider(rLambda)}
                  onChange={(e) => setRLambda(Number(sliderToR(parseFloat(e.target.value)).toFixed(4)))}
                />
              </label>
              <label className="chk" style={{ fontSize: 12 }}>
                <input type="checkbox" checked={showThetaFlow} onChange={(e) => setShowThetaFlow(e.target.checked)} />
                显示 S_θ 极向环流
              </label>
            </div>
          </div>

          {/* Right column: top p(t) curve + bottom readouts */}
          <div style={{ borderLeft: '1px solid var(--c-rule)', padding: 12, display: 'flex', flexDirection: 'column', gap: 10, background: 'var(--c-panel)' }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                穿过球面的瞬时总功率 p(t) / P_rad（一个周期）
              </div>
              <svg viewBox={`0 0 ${pCurve.W} ${pCurve.H}`} style={{ width: '100%', height: 155, border: '1px solid var(--c-rule)', borderRadius: 6, background: 'var(--c-paper)' }}>
                {/* Negative shaded regions */}
                {pCurve.negSegs.map((d, idx) => (
                  <path key={idx} d={d} fill="var(--c-reactive)" opacity={0.28} />
                ))}
                {/* Zero line */}
                <line x1={pCurve.padL} y1={pCurve.zeroY} x2={pCurve.W - 12} y2={pCurve.zeroY} stroke="var(--c-ink3)" strokeWidth={1} />
                {/* Average P_rad = 1 line */}
                <line x1={pCurve.padL} y1={pCurve.avgY} x2={pCurve.W - 12} y2={pCurve.avgY} stroke="var(--c-beam)" strokeDasharray="4 3" strokeWidth={1.1} />
                <text x={pCurve.padL + 4} y={pCurve.avgY - 4} fontSize={9.5} fill="var(--c-beam)" fontFamily="var(--f-mono)">P_rad = 1</text>
                <text x={4} y={pCurve.zeroY + 3} fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">0</text>
                {/* Waveform */}
                <path d={pCurve.lineD} fill="none" stroke="var(--c-ink)" strokeWidth={1.8} />
                {/* Current time marker */}
                <circle cx={pCurve.curX} cy={pCurve.curY} r={4} fill="var(--c-current)" />
                <text x={pCurve.padL} y={pCurve.H - 6} fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">ωt = 0</text>
                <text x={pCurve.W - 36} y={pCurve.H - 6} fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">2π</text>
              </svg>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-sunk)' }}>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>有功辐射功率 P_rad（与 r 无关）</div>
                <div className="num" style={{ fontSize: 15, fontWeight: 700, color: 'var(--c-beam)' }}>
                  {cpow.pRadW.toFixed(4)} W
                </div>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-sunk)' }}>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>无功功率 |Q| 与 |Q|/P</div>
                <div className="num" style={{ fontSize: 15, fontWeight: 700, color: 'var(--c-reactive)' }}>
                  {Math.abs(cpow.qOverP) >= 100 ? Math.abs(cpow.qOverP).toFixed(0) : Math.abs(cpow.qOverP).toFixed(2)}×P
                </div>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-sunk)' }}>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>谷值 min p(t) / P_rad</div>
                <div className="num" style={{ fontSize: 15, fontWeight: 700, color: env.minOverP < -0.01 ? 'var(--c-reactive)' : 'var(--c-ok)' }}>
                  {env.minOverP.toFixed(4)}
                </div>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-sunk)' }}>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>单周期回流时间占比</div>
                <div className="num" style={{ fontSize: 15, fontWeight: 700, color: 'var(--c-ink)' }}>
                  {(env.inwardFraction * 100).toFixed(1)}%
                </div>
              </div>
            </div>

            <div className="row" style={{ gap: 6 }}>
              {[
                { lb: '0.05λ', r: 0.05 },
                { lb: 'kr=1 (0.159λ)', r: 1 / (2 * Math.PI) },
                { lb: '0.30λ', r: 0.3 },
                { lb: '0.31λ (G3)', r: 0.31 },
              ].map((p) => (
                <button
                  key={p.lb}
                  type="button"
                  className="ibtn sm"
                  onClick={() => {
                    setRLambda(p.r);
                    if (hertzInstPowerEnvelope(p.r).minOverP >= -0.01) onG3Pass();
                  }}
                >
                  {p.lb}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <GateCard
        id="G3"
        title="让能量只出不进"
        task="拖动 S3 的观察球面滑块，先往里看能量回流，再往外找到使任意时刻回流功率都不超过平均辐射功率 1%（min p(t) ≥ −0.01 P_rad）的距离。"
        passed={g3Passed}
        statusChips={[
          { label: `当前 r = ${rLambda.toFixed(3)}λ`, ok: g3NowOk },
          { label: `min p / P = ${env.minOverP.toFixed(4)}`, ok: g3NowOk, warn: !g3NowOk },
          { label: `理论门限 ≥ ${g3Threshold.toFixed(3)}λ`, ok: g3Passed },
        ]}
        hintText="r = 0.30λ 时 min p = −0.0111 P_rad（仍差一点点），再往外拉到约 0.31λ 即可。"
        passMessage="已达标！在 r ≥ 0.305λ 以外，瞬时能量回流基本消失。无功功率并非热损耗，而是在馈源与近场之间每半个周期往返交换一次。"
      />
    </div>
      </MathProse>
  );
}
