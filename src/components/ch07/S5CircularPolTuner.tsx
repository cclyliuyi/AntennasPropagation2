import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import {
  CpFeedScheme,
  CpSense,
  cpAxialRatio,
  cpArBandwidth,
  cpGeometryFromSplit,
  cpSweep,
} from '../../kernel/index.ts';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import { MathProse } from '../RichText.tsx';

export interface S5State {
  Q: number;
  splitPct: number; // Δ in %
  imbalanceDb: number; // 0-3 dB (A6)
  sense: CpSense;
  feedScheme: CpFeedScheme;
  fCursorNorm: number; // f / f0
  geomStyle: 'corner' | 'near-square';
}

interface S5CircularPolTunerProps {
  state: S5State;
  onChange: (next: S5State) => void;
  onGateG3Pass?: () => void;
  g3Passed?: boolean;
}

/**
 * S5: Circular Polarization Degenerate-Mode Perturbation Tuner (§7.4, D6, G3, G-08, P7).
 * - Left: Editable corner-truncated or near-square patch geometry
 * - Middle: Two-mode amplitude & phase curves
 * - Right: Live rotating E-field PolarizationViewer + Axial Ratio vs frequency curve (3 dB line)
 */
export function S5CircularPolTuner({
  state,
  onChange,
  onGateG3Pass,
  g3Passed = false,
}: S5CircularPolTunerProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const isVisible = useElementVisible(rootRef);
  const reducedMotion = usePrefersReducedMotion();
  const [playing, setPlaying] = useState(true);
  const [wt, setWt] = useState(0);

  useEffect(() => {
    if (!playing || !isVisible || reducedMotion) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setWt((t) => (t + dt * 2.8) % (Math.PI * 2));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, isVisible, reducedMotion]);

  const splitFrac = state.splitPct / 100;
  const geom = cpGeometryFromSplit(splitFrac, state.Q);

  const curPt = useMemo(
    () =>
      cpAxialRatio({
        fNorm: state.fCursorNorm,
        Q: state.Q,
        splitFrac,
        imbalanceDb: state.imbalanceDb,
        sense: state.sense,
        feedScheme: state.feedScheme,
      }),
    [state.fCursorNorm, state.Q, splitFrac, state.imbalanceDb, state.sense, state.feedScheme],
  );

  const bwInfo = useMemo(
    () =>
      cpArBandwidth({
        Q: state.Q,
        splitFrac,
        imbalanceDb: state.imbalanceDb,
        feedScheme: state.feedScheme,
      }),
    [state.Q, splitFrac, state.imbalanceDb, state.feedScheme],
  );

  const sweep = useMemo(
    () =>
      cpSweep({
        Q: state.Q,
        splitFrac,
        imbalanceDb: state.imbalanceDb,
        sense: state.sense,
        feedScheme: state.feedScheme,
        nPoints: 141,
      }),
    [state.Q, splitFrac, state.imbalanceDb, state.sense, state.feedScheme],
  );

  const impFbwPct = (1 / (Math.SQRT2 * state.Q)) * 100;

  // Check G3 gate: Q = 40, single feed, AR at f0 <= 1 dB (split in [2.2%, 2.8%])
  const g3Hit =
    state.feedScheme === 'single' &&
    Math.abs(state.Q - 40) < 1 &&
    bwInfo.arAtF0Db <= 1.0 &&
    state.splitPct >= 2.2 &&
    state.splitPct <= 2.8;
  useEffect(() => {
    if (g3Hit && !g3Passed && onGateG3Pass) {
      onGateG3Pass();
    }
  }, [g3Hit, g3Passed, onGateG3Pass]);

  // Polarization ellipse trace at current frequency cursor
  const ellipsePts = useMemo(() => {
    const rad = (curPt.phaseDiffDeg * Math.PI) / 180;
    const norm = Math.max(curPt.ampA, curPt.ampB, 1e-6);
    const a = (curPt.ampA / norm) * 44;
    const b = (curPt.ampB / norm) * 44;
    const pts: string[] = [];
    for (let i = 0; i <= 64; i++) {
      const t = (i / 64) * Math.PI * 2;
      const ex = a * Math.cos(t);
      const ey = b * Math.cos(t + rad);
      pts.push(`${i === 0 ? 'M' : 'L'} ${(68 + ex).toFixed(1)} ${(68 - ey).toFixed(1)}`);
    }
    return {
      path: pts.join(' '),
      tipX: 68 + a * Math.cos(wt),
      tipY: 68 - b * Math.cos(wt + rad),
    };
  }, [curPt, wt]);

  // Curves scaling
  const fMin = sweep[0].fNorm;
  const fMax = sweep[sweep.length - 1].fNorm;
  const mapFX = (f: number) => 28 + ((f - fMin) / Math.max(fMax - fMin, 1e-6)) * 220;

  const ampAPath = sweep.map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapFX(p.fNorm).toFixed(1)} ${(72 - p.ampA * 56).toFixed(1)}`).join(' ');
  const ampBPath = sweep.map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapFX(p.fNorm).toFixed(1)} ${(72 - p.ampB * 56).toFixed(1)}`).join(' ');
  const phAPath = sweep.map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapFX(p.fNorm).toFixed(1)} ${(132 - (p.phaseADeg / 90) * 34).toFixed(1)}`).join(' ');
  const phBPath = sweep.map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapFX(p.fNorm).toFixed(1)} ${(132 - (p.phaseBDeg / 90) * 34).toFixed(1)}`).join(' ');

  const arPath = sweep
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapFX(p.fNorm).toFixed(1)} ${(112 - (Math.min(12, p.arDb) / 12) * 94).toFixed(1)}`)
    .join(' ');

  // Visual corner cut size proportional to sqrt(ΔS/S)
  const cutPx = state.feedScheme === 'dual-hybrid' ? 0 : Math.min(34, Math.sqrt(Math.max(0, geom.cornerAreaPct) / 100) * 175);
  const aspectPx = state.feedScheme === 'dual-hybrid' ? 0 : Math.min(22, splitFrac * 240);

  return (
    <MathProse>
    <div ref={rootRef} className="sb wide" id="sb-S5">
      <div className="sb-head">
        <span className="sb-id">S5</span>
        <span className="sb-title">圆极化调谐器（简并模微扰 vs 双馈电桥）</span>
        <span className="sb-sub">Δ = 1/Q → 等幅、±45° → 90° 圆极化</span>
        <span className="sp" />
        <span className="model-badge">模型层：两模谐振器电路模型</span>
        <div className="seg" role="group" aria-label="圆极化馈电方案">
          <button
            type="button"
            aria-pressed={state.feedScheme === 'single'}
            onClick={() => onChange({ ...state, feedScheme: 'single' })}
          >
            单馈微扰
          </button>
          <button
            type="button"
            aria-pressed={state.feedScheme === 'dual-hybrid'}
            onClick={() => onChange({ ...state, feedScheme: 'dual-hybrid' })}
          >
            双馈 + 90° 电桥
          </button>
        </div>
        <button
          type="button"
          className="ibtn sm"
          onClick={() => onChange({ ...state, feedScheme: 'single', splitPct: Number((100 / state.Q).toFixed(2)), fCursorNorm: 1.0, imbalanceDb: 0 })}
        >
          设为最佳 Δ = 1/Q ({(100 / state.Q).toFixed(2)}%)
        </button>
        <button
          type="button"
          className="ibtn sm ghost"
          onClick={() =>
            onChange({
              Q: 40,
              splitPct: 0,
              imbalanceDb: 0,
              sense: 'RHCP',
              feedScheme: 'single',
              fCursorNorm: 1.0,
              geomStyle: 'corner',
            })
          }
        >
          <RotateCcw size={12} /> 复位 Δ=0
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(205px, 1fr))',
          borderBottom: '1px solid var(--c-rule)',
        }}
      >
        {/* Col 1: Editable Truncated / Near-Square Patch Geometry & Sliders */}
        <div style={{ padding: 14, borderRight: '1px solid var(--c-rule)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 500 }}>① 几何微扰结构</span>
            <div className="seg">
              <button
                type="button"
                aria-pressed={state.geomStyle === 'corner'}
                onClick={() => onChange({ ...state, geomStyle: 'corner' })}
              >
                切角方片
              </button>
              <button
                type="button"
                aria-pressed={state.geomStyle === 'near-square'}
                onClick={() => onChange({ ...state, geomStyle: 'near-square' })}
              >
                近方形
              </button>
            </div>
          </div>

          <svg viewBox="0 0 220 156" style={{ width: '100%', height: 152, background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
            {state.geomStyle === 'corner' ? (
              <polygon
                points={
                  state.sense === 'RHCP'
                    ? `${56 + cutPx},24 164,24 164,${132 - cutPx} ${164 - cutPx},132 56,132 56,${24 + cutPx}`
                    : `56,24 ${164 - cutPx},24 164,${24 + cutPx} 164,132 ${56 + cutPx},132 56,${132 - cutPx}`
                }
                fill="color-mix(in srgb, var(--c-geom) 22%, var(--c-panel))"
                stroke="var(--c-ink)"
                strokeWidth={1.6}
              />
            ) : (
              <rect
                x={56 - aspectPx / 2}
                y={24}
                width={108 + aspectPx}
                height={108}
                fill="color-mix(in srgb, var(--c-geom) 22%, var(--c-panel))"
                stroke="var(--c-ink)"
                strokeWidth={1.6}
              />
            )}

            {/* Orthogonal mode axes */}
            <line x1={74} y1={78} x2={146} y2={78} stroke="var(--c-beam)" strokeDasharray="3 2" />
            <line x1={110} y1={42} x2={110} y2={114} stroke="var(--c-phase)" strokeDasharray="3 2" />

            {/* Feed point(s) */}
            {state.feedScheme === 'single' ? (
              <circle cx={state.geomStyle === 'corner' ? 110 : 84} cy={state.geomStyle === 'corner' ? 108 : 104} r={5} fill="var(--c-current)" stroke="var(--c-panel)" strokeWidth={1.5} />
            ) : (
              <>
                <circle cx={110} cy={112} r={4.5} fill="var(--c-current)" />
                <circle cx={144} cy={78} r={4.5} fill="var(--c-current)" />
                <text x={152} y={81} fontSize={9.5} fill="var(--c-current)" fontFamily="var(--f-mono)">+90°</text>
              </>
            )}

            <text x={110} y={148} textAnchor="middle" fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
              {state.feedScheme === 'dual-hybrid'
                ? '双馈对称方片 + 外部 90° 电桥'
                : state.geomStyle === 'corner'
                  ? `切角面积比 ΔS/S = ${geom.cornerAreaPct.toFixed(2)}%`
                  : `长宽比 L/W = ${geom.aspectRatio.toFixed(4)}`}
            </text>
          </svg>

          <label className="sl" data-tok="phase">
            <span className="lb">
              <span>模式分裂量 Δ = (f_b − f_a)/f₀</span>
              <b className="num">{state.splitPct.toFixed(2)}%（最佳 {geom.optimalSplitPct.toFixed(2)}%）</b>
            </span>
            <input
              type="range"
              min={0}
              max={Number(((3 / state.Q) * 100).toFixed(2))}
              step={0.05}
              disabled={state.feedScheme === 'dual-hybrid'}
              value={state.splitPct}
              onChange={(e) => onChange({ ...state, splitPct: parseFloat(e.target.value) })}
            />
          </label>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label className="sl" data-tok="reactive">
              <span className="lb">
                <span>谐振器 Q</span>
                <b className="num">{state.Q}</b>
              </span>
              <input
                type="range"
                min={10}
                max={120}
                step={2}
                value={state.Q}
                onChange={(e) => onChange({ ...state, Q: parseInt(e.target.value, 10) })}
              />
            </label>
            <label className="sl" data-tok="warn">
              <span className="lb">
                <span>激励不平衡 (A6)</span>
                <b className="num">{state.imbalanceDb.toFixed(1)} dB</b>
              </span>
              <input
                type="range"
                min={0}
                max={3.0}
                step={0.1}
                value={state.imbalanceDb}
                onChange={(e) => onChange({ ...state, imbalanceDb: parseFloat(e.target.value) })}
              />
            </label>
          </div>

          <div className="row" style={{ fontSize: 12 }}>
            <span style={{ color: 'var(--c-ink2)' }}>旋向：</span>
            <div className="seg">
              <button type="button" aria-pressed={state.sense === 'RHCP'} onClick={() => onChange({ ...state, sense: 'RHCP' })}>
                右旋 RHCP
              </button>
              <button type="button" aria-pressed={state.sense === 'LHCP'} onClick={() => onChange({ ...state, sense: 'LHCP' })}>
                左旋 LHCP
              </button>
            </div>
          </div>
        </div>

        {/* Col 2: Two-Mode Amplitude & Phase Curves */}
        <div style={{ padding: 14, borderRight: '1px solid var(--c-rule)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 500 }}>② 两简并模幅度与相位随频率响应</div>
          <svg viewBox="0 0 264 184" style={{ width: '100%', height: 178, background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
            {/* Top half: amplitude */}
            <line x1={28} y1={72} x2={248} y2={72} stroke="var(--c-rule2)" />
            <text x={24} y={20} textAnchor="end" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">|A|</text>
            <path d={ampAPath} fill="none" stroke="var(--c-beam)" strokeWidth={2} />
            <path d={ampBPath} fill="none" stroke="var(--c-phase)" strokeWidth={2} />

            {/* Bottom half: phase */}
            <line x1={28} y1={132} x2={248} y2={132} stroke="var(--c-rule2)" />
            <line x1={28} y1={115} x2={248} y2={115} stroke="var(--c-rule)" strokeDasharray="2 2" />
            <line x1={28} y1={149} x2={248} y2={149} stroke="var(--c-rule)" strokeDasharray="2 2" />
            <text x={24} y={118} textAnchor="end" fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">+45°</text>
            <text x={24} y={152} textAnchor="end" fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">−45°</text>
            <path d={phAPath} fill="none" stroke="var(--c-beam)" strokeWidth={1.8} />
            <path d={phBPath} fill="none" stroke="var(--c-phase)" strokeWidth={1.8} />

            {/* Frequency cursor line */}
            <line
              x1={mapFX(state.fCursorNorm)}
              y1={12}
              x2={mapFX(state.fCursorNorm)}
              y2={170}
              stroke="var(--c-current)"
              strokeWidth={1.4}
              strokeDasharray="3 2"
            />
            <text x={138} y={178} textAnchor="middle" fontSize={9.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
              f / f₀ = {state.fCursorNorm.toFixed(4)}
            </text>
          </svg>

          <label className="sl" data-tok="current">
            <span className="lb">
              <span>频率游标 f / f₀</span>
              <b className="num">{((state.fCursorNorm - 1) * 100).toFixed(2)}%</b>
            </span>
            <input
              type="range"
              min={Number(fMin.toFixed(4))}
              max={Number(fMax.toFixed(4))}
              step={0.0005}
              value={state.fCursorNorm}
              onChange={(e) => onChange({ ...state, fCursorNorm: parseFloat(e.target.value) })}
            />
          </label>

          <div className="ro-list">
            <div className="ro">
              <span className="k">当前频点相位差 ∠B − ∠A</span>
              <span className="v">{curPt.phaseDiffDeg.toFixed(1)}°</span>
              <span className="s">圆极化理想条件：±90.0° 且等幅</span>
            </div>
            <div className="ro">
              <span className="k">当前频点轴比 AR</span>
              <span className={`v${curPt.arDb <= 3 ? ' c-ok' : ' bad'}`}>{curPt.arDb.toFixed(2)}<small>dB</small></span>
              <span className="s">旋向：{curPt.arDb > 18 ? '近似线极化' : curPt.sense}</span>
            </div>
          </div>
        </div>

        {/* Col 3: Live PolarizationViewer + AR vs f curve */}
        <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 500 }}>③ 实时极化椭圆与 3 dB 轴比带宽</span>
            <button type="button" className="ibtn sm ghost" onClick={() => setPlaying((v) => !v)}>
              {playing ? <Pause size={12} /> : <Play size={12} />}
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '104px 1fr', gap: 8, alignItems: 'center' }}>
            {/* PolarizationViewer */}
            <svg viewBox="0 0 136 136" style={{ width: 104, height: 104, background: 'var(--c-sunk)', borderRadius: '50%', border: '1px solid var(--c-rule2)' }}>
              <line x1={12} y1={68} x2={124} y2={68} stroke="var(--c-rule)" />
              <line x1={68} y1={12} x2={68} y2={124} stroke="var(--c-rule)" />
              <circle cx={68} cy={68} r={44} fill="none" stroke="var(--c-rule2)" strokeDasharray="3 2" />
              <path d={ellipsePts.path} fill="color-mix(in srgb, var(--c-phase) 12%, transparent)" stroke="var(--c-phase)" strokeWidth={2} />
              <line x1={68} y1={68} x2={ellipsePts.tipX} y2={ellipsePts.tipY} stroke="var(--c-efield)" strokeWidth={2.2} />
              <circle cx={ellipsePts.tipX} cy={ellipsePts.tipY} r={4} fill="var(--c-efield)" />
              <text x={68} y={128} textAnchor="middle" fontSize={9.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                {curPt.arDb <= 3 ? curPt.sense : '椭圆/线'}
              </text>
            </svg>

            {/* AR vs frequency curve */}
            <svg viewBox="0 0 264 128" style={{ width: '100%', height: 112, background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
              {/* 3 dB threshold */}
              <line x1={28} y1={112 - (3 / 12) * 94} x2={248} y2={112 - (3 / 12) * 94} stroke="var(--c-ok)" strokeDasharray="4 2" />
              <text x={244} y={112 - (3 / 12) * 94 - 4} textAnchor="end" fontSize={9} fill="var(--c-ok)" fontFamily="var(--f-mono)">AR = 3 dB</text>
              <line x1={28} y1={112} x2={248} y2={112} stroke="var(--c-rule2)" />
              <path d={arPath} fill="none" stroke="var(--c-phase)" strokeWidth={2.2} />
              <line x1={mapFX(state.fCursorNorm)} y1={14} x2={mapFX(state.fCursorNorm)} y2={112} stroke="var(--c-current)" strokeDasharray="2 2" />
              <text x={24} y={24} textAnchor="end" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">12</text>
              <text x={24} y={114} textAnchor="end" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">0</text>
              <text x={138} y={124} textAnchor="middle" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">AR (dB) vs f/f₀</text>
            </svg>
          </div>

          <div className="ro-list">
            <div className="ro">
              <span className="k">3 dB 轴比带宽（AR ≤ 3 dB）</span>
              <span className="v c-phase">{bwInfo.arBwPct.toFixed(3)}<small>%</small></span>
              <span className="s">
                {state.feedScheme === 'dual-hybrid'
                  ? '理想电桥受限于阻抗带宽（实际受电桥带宽与隔离度限制）'
                  : `= ${bwInfo.arBwTimesQ.toFixed(3)} / Q（理论 ≈ 0.347 / Q）`}
              </span>
            </div>
            <div className="ro">
              <span className="k">对照：同 Q 阻抗带宽（VSWR ≤ 2）</span>
              <span className="v">{impFbwPct.toFixed(2)}<small>%</small></span>
              <span className="s">单馈圆极化轴比带宽不到阻抗带宽的一半</span>
            </div>
          </div>
        </div>
      </div>

      <KernelPeek
        modelName="两模简并微扰谐振器模型（D6）"
        validity="两正交模式等幅激励、无强模间耦合；激励不平衡滑块（A6）可直观观察对称破坏对轴比的恶化。实际切角量须全波仿真精调。"
        formulas={[
          'A_{a,b}(f) = 1 / [1 + j Q (f/f_{a,b} − f_{a,b}/f)]',
          'Δ_opt = 1 / Q,   ΔS / S ≈ 1 / (2Q),   L / W ≈ 1 + 1 / Q',
          'AR ≤ 3 dB 带宽 ≈ 0.347 / Q',
        ]}
        metrics={[
          { label: 'Q / Δ', value: `${state.Q} / ${state.splitPct.toFixed(2)}%` },
          { label: 'AR(f₀)', value: `${bwInfo.arAtF0Db.toFixed(2)} dB` },
          { label: '3 dB AR BW', value: `${bwInfo.arBwPct.toFixed(3)}% (${bwInfo.arBwTimesQ.toFixed(3)}/Q)` },
        ]}
      />
    </div>
      </MathProse>
  );
}
