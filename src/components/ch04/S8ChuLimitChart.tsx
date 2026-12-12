import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import {
  checkChuPoint,
  CHU_REFERENCE_ANTENNAS,
  chuFbwMax,
  chuQmin,
  evaluateChuLimit,
  kaFromMaxDim,
  type ChuPolarization,
} from '../../kernel/wire/index.ts';
import { MathProse } from '../RichText.tsx';

export interface S8State {
  ka: number;
  yAxis: 'fbw' | 'q' | 'bw_eta';
  pol: ChuPolarization;
  etaRad: number; // 0.01..1.0
  userFbwPct: number;
  calcDimCm: number;
  calcFreqMhz: number;
}

interface S8ChuLimitChartProps {
  state: S8State;
  onChange: (next: Partial<S8State>) => void;
}

const SIZE_PRESETS = [
  { label: '433.92 MHz · 5 cm (C4)', dimCm: 5, freqMhz: 433.92, fbwPct: 0.39 },
  { label: '433 MHz · 3 cm · 4.6% (超限)', dimCm: 3, freqMhz: 433, fbwPct: 4.6 },
  { label: '2.4 GHz · 1 cm 芯片', dimCm: 1.0, freqMhz: 2450, fbwPct: 3.5 },
  { label: 'ka = 0.50 (7.07%)', dimCm: 4.77, freqMhz: 1000, fbwPct: 7.0 },
];

/**
 * S8: Chu-McLean Fundamental Physical Limit Chart for Electrically Small Antennas (Spec §8 S8).
 * Log-log chart with hatched forbidden zone, linear/circular polarization toggle,
 * efficiency trade-off slider, size+frequency->ka calculator, and 4 reference antennas.
 */
export function S8ChuLimitChart({ state, onChange }: S8ChuLimitChartProps) {
  const { ka, yAxis, pol, etaRad, userFbwPct, calcDimCm, calcFreqMhz } = state;
  const [selectedRef, setSelectedRef] = useState<string | null>(null);

  const evalRes = useMemo(
    () => evaluateChuLimit({ ka, pol, etaRad, vswr: 2.0 }),
    [ka, pol, etaRad],
  );
  const userCheck = useMemo(
    () => checkChuPoint({ ka, targetFbwPct: userFbwPct, etaRad, vswr: 2.0, pol }),
    [ka, userFbwPct, etaRad, pol],
  );

  // Log-log chart geometry
  const xMin = 0.05;
  const xMax = 2.0;
  const plotL = 56;
  const plotR = 452;
  const plotT = 18;
  const plotB = 258;

  const mapX = (kVal: number) => {
    const t = (Math.log10(Math.max(xMin, Math.min(xMax, kVal))) - Math.log10(xMin)) / (Math.log10(xMax) - Math.log10(xMin));
    return plotL + t * (plotR - plotL);
  };

  const yRange = useMemo(() => {
    if (yAxis === 'q') return { min: 0.5, max: 20000, ticks: [1, 10, 100, 1000, 10000], label: '品质因数 Q' };
    if (yAxis === 'bw_eta') return { min: 0.01, max: 200, ticks: [0.01, 0.1, 1, 10, 100], label: '带宽×效率 FBW·η (%)' };
    return { min: 0.01, max: 200, ticks: [0.01, 0.1, 1, 10, 100], label: 'VSWR≤2 带宽上限 FBW (%)' };
  }, [yAxis]);

  const mapY = (v: number) => {
    const clamped = Math.max(yRange.min, Math.min(yRange.max, v));
    const t = (Math.log10(clamped) - Math.log10(yRange.min)) / (Math.log10(yRange.max) - Math.log10(yRange.min));
    return plotB - t * (plotB - plotT);
  };

  // Sample Chu curves (lossless & current eta)
  const curveData = useMemo(() => {
    const n = 90;
    const losslessPts: Array<{ x: number; y: number }> = [];
    const activePts: Array<{ x: number; y: number }> = [];

    for (let i = 0; i <= n; i++) {
      const kVal = xMin * Math.pow(xMax / xMin, i / n);
      const sx = mapX(kVal);
      if (yAxis === 'q') {
        const qLossless = chuQmin(kVal, pol);
        const qEta = qLossless * etaRad;
        losslessPts.push({ x: sx, y: mapY(qLossless) });
        activePts.push({ x: sx, y: mapY(qEta) });
      } else if (yAxis === 'bw_eta') {
        const prod = chuFbwMax(kVal, 1, 2, pol) * 100;
        losslessPts.push({ x: sx, y: mapY(prod) });
        activePts.push({ x: sx, y: mapY(prod) });
      } else {
        const fLossless = chuFbwMax(kVal, 1, 2, pol) * 100;
        const fEta = chuFbwMax(kVal, etaRad, 2, pol) * 100;
        losslessPts.push({ x: sx, y: mapY(fLossless) });
        activePts.push({ x: sx, y: mapY(fEta) });
      }
    }

    const toLine = (pts: Array<{ x: number; y: number }>) =>
      pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

    // Forbidden zone polygon:
    // For 'q': below active curve (Q < eta*Q_min is impossible)
    // For 'fbw' / 'bw_eta': above active curve (FBW > FBW_max is impossible)
    const forbidPoly =
      yAxis === 'q'
        ? `${plotL},${plotB} ${toLine(activePts)} ${plotR},${plotB}`
        : `${plotL},${plotT} ${toLine(activePts)} ${plotR},${plotT}`;

    return {
      losslessLine: toLine(losslessPts),
      activeLine: toLine(activePts),
      forbidPoly,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yAxis, pol, etaRad]);

  // User point Y coordinate
  const userPointYVal =
    yAxis === 'q'
      ? userCheck.qRequired
      : yAxis === 'bw_eta'
        ? userFbwPct * etaRad
        : userFbwPct;

  const activeRefObj = CHU_REFERENCE_ANTENNAS.find((r) => r.id === selectedRef) ?? null;

  return (
    <MathProse>
    <div className="sbx" id="S8">
      <div className="sbx-h">
        <span className="tag">S8</span>
        <strong>Chu–McLean 物理极限图（尺寸 · 带宽 · 效率的不可能三角）</strong>
        <span style={{ flex: 1 }} />
        <span
          style={{
            fontSize: 11,
            fontFamily: 'var(--f-mono)',
            padding: '2px 8px',
            borderRadius: 6,
            border: `1.5px solid ${userCheck.violatesCurrentEta ? 'var(--c-warn)' : 'var(--c-geom)'}`,
            color: userCheck.violatesCurrentEta ? 'var(--c-warn)' : 'var(--c-geom)',
            background: userCheck.violatesCurrentEta
              ? 'color-mix(in srgb, var(--c-warn) 16%, var(--c-panel))'
              : 'color-mix(in srgb, var(--c-geom) 12%, var(--c-panel))',
            fontWeight: 600,
          }}
        >
          {userCheck.violatesCurrentEta ? '⚠ 当前目标落入物理禁区' : '✔ 当前目标在物理可行区内'}
        </span>
      </div>

      <div className="sbx-b" style={{ display: 'grid', gap: 12 }}>
        {/* Top presets + y-axis + pol */}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {SIZE_PRESETS.map((sp) => (
            <button
              key={sp.label}
              type="button"
              className="ibtn sm"
              onClick={() => {
                const kVal = Math.max(0.05, Math.min(2.0, kaFromMaxDim(sp.dimCm / 100, sp.freqMhz)));
                onChange({
                  calcDimCm: sp.dimCm,
                  calcFreqMhz: sp.freqMhz,
                  ka: Math.round(kVal * 10000) / 10000,
                  userFbwPct: sp.fbwPct,
                });
              }}
            >
              {sp.label}
            </button>
          ))}
          <span style={{ flex: 1 }} />
          <div className="seg" role="group" aria-label="纵轴切换">
            <button type="button" aria-pressed={yAxis === 'fbw'} onClick={() => onChange({ yAxis: 'fbw' })}>带宽上限 %</button>
            <button type="button" aria-pressed={yAxis === 'q'} onClick={() => onChange({ yAxis: 'q' })}>Q_min</button>
            <button type="button" aria-pressed={yAxis === 'bw_eta'} onClick={() => onChange({ yAxis: 'bw_eta' })}>带宽×效率</button>
          </div>
          <div className="seg" role="group" aria-label="极化模式">
            <button type="button" aria-pressed={pol === 'linear'} onClick={() => onChange({ pol: 'linear' })}>线极化 (单模)</button>
            <button type="button" aria-pressed={pol === 'circular'} onClick={() => onChange({ pol: 'circular' })}>圆极化 (双模)</button>
          </div>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() =>
              onChange({
                ka: 0.3,
                yAxis: 'fbw',
                pol: 'linear',
                etaRad: 1.0,
                userFbwPct: 1.75,
                calcDimCm: 5,
                calcFreqMhz: 433.92,
              })
            }
          >
            <RotateCcw size={12} /> 重置
          </button>
        </div>

        {/* Main 2-column stage: Left Log-Log Chu Chart | Right Size Calculator & Violation Card */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(300px, 1.45fr) minmax(240px, 1fr)',
            gap: 12,
            alignItems: 'stretch',
          }}
        >
          {/* Left: Log-Log Chu Chart */}
          <div
            style={{
              background: 'var(--c-panel)',
              border: '1px solid var(--c-rule)',
              borderRadius: 8,
              padding: 10,
            }}
          >
            <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span>双对数图：{yRange.label} vs 电尺寸 ka_s</span>
              <span style={{ color: 'var(--c-warn)' }}>斜线区 = 物理禁区</span>
            </div>
            <svg width="100%" height={286} viewBox="0 0 472 286">
              <defs>
                <pattern id="s8-forbid-hatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                  <line x1="0" y1="0" x2="0" y2="8" stroke="var(--c-warn)" strokeWidth="2.2" opacity="0.28" />
                </pattern>
                <clipPath id="s8-plot-clip">
                  <rect x={plotL} y={plotT} width={plotR - plotL} height={plotB - plotT} />
                </clipPath>
              </defs>

              <rect x={plotL} y={plotT} width={plotR - plotL} height={plotB - plotT} fill="var(--c-sunk)" stroke="var(--c-rule2)" />

              {/* Gridlines */}
              {[0.05, 0.1, 0.2, 0.3, 0.5, 1.0, 2.0].map((tick) => {
                const tx = mapX(tick);
                return (
                  <g key={`x-${tick}`}>
                    <line x1={tx} y1={plotT} x2={tx} y2={plotB} stroke={tick === 1.0 ? 'var(--c-ink3)' : 'var(--c-rule)'} strokeDasharray={tick === 1.0 ? '4 2' : '2 2'} />
                    <text x={tx} y={plotB + 14} textAnchor="middle" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{tick}</text>
                  </g>
                );
              })}
              {yRange.ticks.map((tick) => {
                const ty = mapY(tick);
                return (
                  <g key={`y-${tick}`}>
                    <line x1={plotL} y1={ty} x2={plotR} y2={ty} stroke="var(--c-rule)" strokeDasharray="2 2" />
                    <text x={plotL - 6} y={ty + 3} textAnchor="end" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{tick}</text>
                  </g>
                );
              })}

              {/* Clipped curves & hatched forbidden zone */}
              <g clipPath="url(#s8-plot-clip)">
                <polygon points={curveData.forbidPoly} fill="url(#s8-forbid-hatch)" />
                {/* Lossless reference curve (dashed when eta < 1) */}
                {etaRad < 0.99 && yAxis !== 'bw_eta' && (
                  <polyline
                    points={curveData.losslessLine}
                    fill="none"
                    stroke="var(--c-ink3)"
                    strokeWidth={1.5}
                    strokeDasharray="5 3"
                  />
                )}
                {/* Active limit curve */}
                <polyline
                  points={curveData.activeLine}
                  fill="none"
                  stroke="var(--c-warn)"
                  strokeWidth={2.5}
                />

                {/* Electrically small boundary ka = 1 label */}
                <text x={mapX(1.0) - 5} y={plotT + 14} textAnchor="end" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">← 电小边界 ka=1</text>

                {/* 4 Reference Antennas ("典型量级，示意") */}
                {CHU_REFERENCE_ANTENNAS.map((ref) => {
                  const rx = mapX(ref.ka);
                  const ryVal =
                    yAxis === 'q'
                      ? 1 / ((ref.fbwPct / 100) * Math.SQRT2)
                      : yAxis === 'bw_eta'
                        ? ref.fbwPct * ref.etaTypical
                        : ref.fbwPct;
                  const ry = mapY(ryVal);
                  const isSel = selectedRef === ref.id;
                  return (
                    <g
                      key={ref.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setSelectedRef(isSel ? null : ref.id)}
                    >
                      <circle
                        cx={rx}
                        cy={ry}
                        r={isSel ? 6 : 4.5}
                        fill="var(--c-beam)"
                        stroke="var(--c-panel)"
                        strokeWidth={1.5}
                      />
                      <text
                        x={rx + (ref.ka > 1.2 ? -6 : 7)}
                        y={ry + (ref.id === 'am_ferrite' ? -7 : 3)}
                        textAnchor={ref.ka > 1.2 ? 'end' : 'start'}
                        fontSize={8.5}
                        fill="var(--c-ink2)"
                        fontFamily="var(--f-ui)"
                      >
                        {ref.name.split(' ')[0]}
                      </text>
                    </g>
                  );
                })}

                {/* User Target Antenna Point */}
                <circle
                  cx={mapX(ka)}
                  cy={mapY(userPointYVal)}
                  r={7}
                  fill={userCheck.violatesCurrentEta ? 'var(--c-warn)' : 'var(--c-current)'}
                  stroke="var(--c-panel)"
                  strokeWidth={2}
                />
              </g>

              <text x={(plotL + plotR) / 2} y={282} textAnchor="middle" fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                电尺寸 ka_s = (2π / λ) · a_s （对数轴）
              </text>
            </svg>
            <div style={{ fontSize: 10.5, color: 'var(--c-ink3)', display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
              <span>蓝点：4 个典型天线（典型量级，示意；点击查看详情）</span>
              <span>红/琥珀大点：你的设计目标</span>
            </div>
          </div>

          {/* Right: Size->ka Calculator + Violation Diagnostic Card */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* Violation / Feasibility Verdict Card */}
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                border: `1.5px solid ${userCheck.violatesLossless ? 'var(--c-warn)' : 'var(--c-geom)'}`,
                background: userCheck.violatesLossless
                  ? 'color-mix(in srgb, var(--c-warn) 12%, var(--c-panel))'
                  : 'color-mix(in srgb, var(--c-geom) 10%, var(--c-panel))',
                display: 'grid',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, color: userCheck.violatesLossless ? 'var(--c-warn)' : 'var(--c-geom)' }}>
                {userCheck.violatesLossless ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
                <span>
                  {userCheck.violatesLossless
                    ? etaRad >= 0.99
                      ? '违反无耗 Chu 极限！'
                      : userCheck.violatesCurrentEta
                        ? '即便降效后仍超出极限！'
                        : '靠牺牲辐射效率换来了带宽'
                    : '无耗条件下完全可行 ✔'}
                </span>
              </div>
              <div style={{ fontSize: 12, lineHeight: '18px', color: 'var(--c-ink2)' }}>
                在 <b>ka = {ka.toFixed(3)}</b>（{pol === 'linear' ? '线极化' : '圆极化双模'}）下：
                无耗上限为 <b>{userCheck.losslessMaxFbwPct.toFixed(3)}%</b>（Q_min = {userCheck.qMinLossless.toFixed(1)}）。
                {userCheck.violatesLossless ? (
                  <>
                    {' '}要硬凑 <b>{userFbwPct.toFixed(2)}%</b> 带宽，辐射效率最高只能有{' '}
                    <b style={{ color: 'var(--c-warn)' }}>{(userCheck.maxFeasibleEta * 100).toFixed(1)}%</b>
                    （其余能量全部变成热量）。
                  </>
                ) : (
                  <> 你的目标带宽 <b>{userFbwPct.toFixed(2)}%</b> 低于无耗上限，无需靠损耗换带宽！</>
                )}
              </div>
            </div>

            {/* Size + Frequency -> ka Calculator */}
            <div
              style={{
                background: 'var(--c-sunk)',
                border: '1px solid var(--c-rule)',
                borderRadius: 8,
                padding: '10px 12px',
                display: 'grid',
                gap: 8,
              }}
            >
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--c-ink)' }}>
                尺寸 + 频率 → 电尺寸 ka 换算器
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <label style={{ fontSize: 11, color: 'var(--c-ink2)', display: 'grid', gap: 3 }}>
                  <span>最大尺寸 2a_s (cm)</span>
                  <input
                    type="number"
                    min={0.2}
                    max={500}
                    step={0.1}
                    value={calcDimCm}
                    onChange={(e) => {
                      const d = Math.max(0.1, parseFloat(e.target.value) || 0.1);
                      const nextKa = Math.max(0.05, Math.min(2.0, kaFromMaxDim(d / 100, calcFreqMhz)));
                      onChange({ calcDimCm: d, ka: Math.round(nextKa * 10000) / 10000 });
                    }}
                    style={{ fontFamily: 'var(--f-mono)', padding: '4px 6px', borderRadius: 5, border: '1px solid var(--c-rule2)', background: 'var(--c-panel)', color: 'var(--c-ink)' }}
                  />
                </label>
                <label style={{ fontSize: 11, color: 'var(--c-ink2)', display: 'grid', gap: 3 }}>
                  <span>频率 f (MHz)</span>
                  <input
                    type="number"
                    min={0.5}
                    max={10000}
                    step={1}
                    value={calcFreqMhz}
                    onChange={(e) => {
                      const f = Math.max(0.5, parseFloat(e.target.value) || 1);
                      const nextKa = Math.max(0.05, Math.min(2.0, kaFromMaxDim(calcDimCm / 100, f)));
                      onChange({ calcFreqMhz: f, ka: Math.round(nextKa * 10000) / 10000 });
                    }}
                    style={{ fontFamily: 'var(--f-mono)', padding: '4px 6px', borderRadius: 5, border: '1px solid var(--c-rule2)', background: 'var(--c-panel)', color: 'var(--c-ink)' }}
                  />
                </label>
              </div>
              <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink3)' }}>
                包围球半径 a_s = {(calcDimCm / 2).toFixed(2)} cm → 换算 ka = {kaFromMaxDim(calcDimCm / 100, calcFreqMhz).toFixed(4)}
              </div>
            </div>

            {/* Selected Reference Card */}
            <div
              style={{
                background: 'var(--c-panel)',
                border: '1px solid var(--c-rule)',
                borderRadius: 8,
                padding: '9px 11px',
                fontSize: 11.5,
                color: 'var(--c-ink2)',
                lineHeight: '18px',
              }}
            >
              {activeRefObj ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ color: 'var(--c-beam)' }}>{activeRefObj.name}</strong>
                    <span style={{ fontSize: 10, fontFamily: 'var(--f-mono)', color: 'var(--c-ink3)' }}>典型量级，示意</span>
                  </div>
                  <div className="num" style={{ marginTop: 3 }}>
                    ka ≈ {activeRefObj.ka} · FBW ≈ {activeRefObj.fbwPct}% · η ≈ {(activeRefObj.etaTypical * 100).toFixed(1)}%
                  </div>
                  <div style={{ marginTop: 3 }}>{activeRefObj.note}</div>
                </>
              ) : (
                <div>
                  <b>电小铁律：</b>当尺寸缩小一半（ka ÷ 2），Q_min 约暴增 <b>8 倍</b>（∝ 1/(ka)³）。“小尺寸、宽带宽、高效率”三者不可兼得。点击左图蓝点可查看 4 类常见天线的典型位置。
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sliders */}
        <div className="ctrls" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
          <label className="sl" data-tok="geom">
            <span className="lb"><span>电尺寸 ka_s</span><b className="num">{ka.toFixed(3)}</b></span>
            <input
              type="range"
              min={0.05}
              max={2.0}
              step={0.005}
              value={ka}
              onChange={(e) => onChange({ ka: parseFloat(e.target.value) })}
            />
          </label>
          <label className="sl" data-tok="current">
            <span className="lb"><span>目标相对带宽 FBW (%)</span><b className="num">{userFbwPct.toFixed(2)}%</b></span>
            <input
              type="range"
              min={0.05}
              max={40}
              step={0.05}
              value={userFbwPct}
              onChange={(e) => onChange({ userFbwPct: parseFloat(e.target.value) })}
            />
          </label>
          <label className="sl" data-tok="beam">
            <span className="lb"><span>辐射效率 η_rad</span><b className="num">{(etaRad * 100).toFixed(0)}%</b></span>
            <input
              type="range"
              min={0.01}
              max={1.0}
              step={0.01}
              value={etaRad}
              onChange={(e) => onChange({ etaRad: parseFloat(e.target.value) })}
            />
          </label>
        </div>

        {/* Readout cards */}
        <div className="readouts">
          <div className="ro">
            <div className="k">无耗品质因数下限 Q_min</div>
            <div className="v num">{evalRes.qMinLossless.toFixed(2)}</div>
          </div>
          <div className="ro">
            <div className="k">含损耗等效 Q (η·Q_min)</div>
            <div className="v num">{evalRes.qEffective.toFixed(2)}</div>
          </div>
          <div className="ro">
            <div className="k">无耗 VSWR≤2 带宽上限</div>
            <div className="v num">{evalRes.fbwMaxLosslessPct.toFixed(3)}%</div>
          </div>
          <div className="ro">
            <div className="k">当前效率 ({(etaRad * 100).toFixed(0)}%) 带宽上限</div>
            <div className="v num">{evalRes.fbwMaxWithEtaPct.toFixed(3)}%</div>
          </div>
          <div className="ro">
            <div className="k">带宽 × 效率守恒积</div>
            <div className="v num">{evalRes.bwEffProductPct.toFixed(3)}%</div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
