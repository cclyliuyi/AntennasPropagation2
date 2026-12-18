import { useMemo } from 'react';
import {
  analyzePifa,
  aipArrayAnalysis,
  designPatch,
  patchDirectivity,
  metasurfacePattern,
} from '../../kernel/index.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import { MathProse } from '../RichText.tsx';

export interface S7State {
  tab: 'pifa' | 'aip' | 'metasurface';
  // Tab 1: PIFA
  L1Mm: number;
  L2Mm: number;
  WsMm: number;
  HMm: number;
  clearanceMm: number;
  // Tab 2: AiP
  aipBandGhz: 28 | 39 | 60;
  aipN: 4 | 8;
  aipScanDeg: number;
  // Tab 3: Metasurface
  pLambda: number;
  stepDeg: number;
  thetaIDeg: number;
  bits: number; // Infinity | 3 | 2 | 1
}

export const initialTerminal: S7State = {
  tab: 'pifa', L1Mm: 22, L2Mm: 14, WsMm: 5.5, HMm: 6, clearanceMm: 8,
  aipBandGhz: 28, aipN: 4, aipScanDeg: 0,
  pLambda: .25, stepDeg: 60, thetaIDeg: 0, bits: Infinity,
};

interface S7TerminalFrontierProps {
  state: S7State;
  onChange: (next: S7State) => void;
}

/**
 * S7: Terminal & Frontier Planar Antennas (§7.5, D7, G-10, G-11, P9):
 * Tab 1: PIFA / IFA & Smartphone Keep-out Zone (with Chu ka bound & A7 ±15% badge)
 * Tab 2: 28 / 39 / 60 GHz Antenna-in-Package (AiP) 4×4 / 8×8 Array
 * Tab 3: Reflecting Metasurface & Generalized Snell's Law with ∞/3/2/1-bit phase quantization
 */
export function S7TerminalFrontier({ state, onChange }: S7TerminalFrontierProps) {
  // Tab 1 computations
  const pifa = useMemo(
    () =>
      analyzePifa({
        L1Mm: state.L1Mm,
        L2Mm: state.L2Mm,
        WsMm: state.WsMm,
        HMm: state.HMm,
        clearanceMm: state.clearanceMm,
      }),
    [state.L1Mm, state.L2Mm, state.WsMm, state.HMm, state.clearanceMm],
  );

  // Tab 2 computations: design real mm patch on AiP substrate (er=3.0, h=0.127mm) and fit cos^q
  const aipPatch = useMemo(
    () => designPatch(state.aipBandGhz * 1e9, 3.0, 0.127),
    [state.aipBandGhz],
  );
  const aipElemDir = useMemo(
    () => patchDirectivity(aipPatch.WMm, aipPatch.LeMm, state.aipBandGhz * 1e9),
    [aipPatch.WMm, aipPatch.LeMm, state.aipBandGhz],
  );
  const aip = useMemo(
    () =>
      aipArrayAnalysis({
        fGhz: state.aipBandGhz,
        nPerSide: state.aipN,
        spacingLambda: 0.5,
        scanDeg: state.aipScanDeg,
        cosQ: 1.2,
      }),
    [state.aipBandGhz, state.aipN, state.aipScanDeg],
  );

  // Tab 3 computations
  const meta = useMemo(
    () =>
      metasurfacePattern({
        pLambda: state.pLambda,
        stepDeg: state.stepDeg,
        thetaIDeg: state.thetaIDeg,
        bits: state.bits,
        nCells: 48,
      }),
    [state.pLambda, state.stepDeg, state.thetaIDeg, state.bits],
  );
  const continuous = !Number.isFinite(state.bits) || state.bits <= 0;
  const angle = (v:number|null) => v === null ? '无可见峰' : v.toFixed(2) + '°';
  const showPair = state.bits === 1 && meta.targetPeakDeg !== null && meta.mirrorPeakDeg !== null;
  const dominant = showPair ? meta.targetPeakDeg : meta.peakNumericDeg;

  return (
    <MathProse>
    <div className="sb wide" id="sb-S7">
      <div className="sb-head">
        <span className="sb-id">S7</span>
        <span className="sb-title">终端与前沿平面天线实验台</span>
        <button type="button" className="ibtn sm" onClick={() => onChange(initialTerminal)}>恢复终端</button>
        <span className="sp" />
        <span className="model-badge">
          {state.tab === 'pifa'
            ? '经验谐振式 (±15% A7) + Chu 极限'
            : state.tab === 'aip'
              ? '贴片单元 + 平面相控阵模型'
              : '广义斯涅尔定律 + 相位量化阵列'}
        </span>
      </div>

      {/* 3 Sub-tabs */}
      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={state.tab === 'pifa'}
          onClick={() => onChange({ ...state, tab: 'pifa' })}
        >
          ① PIFA / IFA 与手机净空区
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={state.tab === 'aip'}
          onClick={() => onChange({ ...state, tab: 'aip' })}
        >
          ② 毫米波封装天线（AiP）阵列
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={state.tab === 'metasurface'}
          onClick={() => onChange({ ...state, tab: 'metasurface' })}
        >
          ③ 反射超表面与广义斯涅尔定律
        </button>
      </div>

      {/* TAB 1: PIFA & Keep-out Zone */}
      {state.tab === 'pifa' && (
        <div className="sb-body cols-2">
          <div style={{ padding: 16, display: 'grid', gap: 12 }}>
            <svg viewBox="0 0 380 206" style={{ width: '100%', height: 204, background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
              {/* Mainboard ground plane */}
              <rect x={22} y={136} width={236 - state.clearanceMm * 4} height={46} fill="color-mix(in srgb, var(--c-ink) 18%, var(--c-panel))" stroke="var(--c-ink)" strokeWidth={1.3} />
              <text x={32} y={164} fontSize={11} fill="var(--c-ink)" fontFamily="var(--f-ui)">手机主板地板 (GND)</text>

              {/* Keep-out clearance region */}
              <rect
                x={258 - state.clearanceMm * 4}
                y={136}
                width={96 + state.clearanceMm * 4}
                height={46}
                fill="color-mix(in srgb, var(--c-efield) 10%, transparent)"
                stroke="var(--c-efield)"
                strokeDasharray="4 2"
              />
              <text x={306} y={162} textAnchor="middle" fontSize={10.5} fill="var(--c-efield)" fontFamily="var(--f-mono)">
                净空区 {state.clearanceMm.toFixed(1)} mm
              </text>

              {/* PIFA elevated radiator ("F" horizontal arm + shorting pin + feed pin) */}
              <rect
                x={190}
                y={136 - state.HMm * 8 - 10}
                width={Math.min(156, state.L1Mm * 4.2)}
                height={10}
                fill="color-mix(in srgb, var(--c-geom) 32%, var(--c-panel))"
                stroke="var(--c-ink)"
                strokeWidth={1.4}
              />
              {/* Shorting pin */}
              <rect x={194} y={136 - state.HMm * 8} width={Math.max(4, state.WsMm * 1.6)} height={state.HMm * 8} fill="var(--c-ink)" />
              <text x={188} y={136 - state.HMm * 4} textAnchor="end" fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-ui)">短路脚</text>

              {/* Feed pin */}
              <line x1={222} y1={136 - state.HMm * 8} x2={222} y2={136} stroke="var(--c-current)" strokeWidth={3} />
              <circle cx={222} cy={136} r={4} fill="var(--c-current)" />
              <text x={230} y={136 - state.HMm * 4} fontSize={10} fill="var(--c-current)" fontFamily="var(--f-ui)">馈电脚</text>

              {/* Enclosing Chu sphere dashed arc */}
              <circle
                cx={260}
                cy={132}
                r={Math.min(92, pifa.enclosingRadiusMm * 3.2)}
                fill="none"
                stroke="var(--c-phase)"
                strokeDasharray="5 3"
                strokeWidth={1.2}
              />
              <text x={190} y={20} textAnchor="middle" fontSize={10} fill="var(--c-phase)" fontFamily="var(--f-mono)">
                有效包围球 ka = {pifa.ka.toFixed(3)}（净空越窄，Chu 上限越低）
              </text>
            </svg>
            <div style={{ fontSize: 12.5, color: 'var(--c-ink2)', lineHeight: '20px' }}>
              净空缩小时，模型用较小的球包住有效辐射区域。读出电尺寸 ka，再看它给带宽留下多大余量。估算谐振频率只用到了金属路径长度。
            </div>
          </div>

          <div className="sb-side">
            <div className="grp">
              <div className="grp-t">PIFA 尺寸与净空调节（mm）</div>
              <div className="p7-tools">
                {[8, 2].map(clearanceMm => <button type="button" key={clearanceMm} aria-pressed={state.clearanceMm === clearanceMm}
                  onClick={() => onChange({ ...state, clearanceMm })}>净空 {clearanceMm} mm</button>)}
              </div>
              <label className="sl" data-tok="geom">
                <span className="lb"><span>辐射臂长 L₁</span><b className="num">{state.L1Mm.toFixed(1)} mm</b></span>
                <input type="range" min={10} max={50} step={0.5} value={state.L1Mm} onChange={(e) => onChange({ ...state, L1Mm: parseFloat(e.target.value) })} />
              </label>
              <label className="sl" data-tok="geom">
                <span className="lb"><span>辐射臂宽 L₂</span><b className="num">{state.L2Mm.toFixed(1)} mm</b></span>
                <input type="range" min={4} max={24} step={0.5} value={state.L2Mm} onChange={(e) => onChange({ ...state, L2Mm: parseFloat(e.target.value) })} />
              </label>
              <label className="sl" data-tok="geom">
                <span className="lb"><span>短路脚宽 W_s</span><b className="num">{state.WsMm.toFixed(1)} mm</b></span>
                <input type="range" min={1} max={12} step={0.5} value={state.WsMm} onChange={(e) => onChange({ ...state, WsMm: parseFloat(e.target.value) })} />
              </label>
              <label className="sl" data-tok="efield">
                <span className="lb"><span>净空区长度（Keep-out）</span><b className="num">{state.clearanceMm.toFixed(1)} mm</b></span>
                <input type="range" min={1.5} max={12} step={0.5} value={state.clearanceMm} onChange={(e) => onChange({ ...state, clearanceMm: parseFloat(e.target.value) })} />
              </label>
            </div>
            <div className="ro-list">
              <div className="ro">
                <span className="k">估算谐振频率 f₀（A7 估算 ±15%）</span>
                <span className="v c-phase">{pifa.f0EstGhz.toFixed(2)}<small>GHz</small></span>
                <span className="s">有效路径 L₁+L₂−W_s = {pifa.effectivePathMm.toFixed(1)} mm（空气 λ/4 = {pifa.quarterWaveAirMm.toFixed(1)} mm）</span>
              </div>
              <div className="ro">
                <span className="k">电尺寸 ka（含净空体积）</span>
                <span className="v">{pifa.ka.toFixed(3)}</span>
                <span className="s">Chu 极限 Q_min = {pifa.chuMinQ.toFixed(2)}</span>
              </div>
              <div className={`ro${pifa.chuMaxFbwPct < 8 ? ' bad' : ''}`}>
                <span className="k">Chu 理论带宽上限（VSWR ≤ 2）</span>
                <span className="v">{pifa.chuMaxFbwPct.toFixed(1)}<small>%</small></span>
                <span className="s">{pifa.chuMaxFbwPct < 8 ? '上限已低于本例要求的 8%。' : '上限达到 8%，实际带宽和效率仍需装机测试。'}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: AiP 28/39/60 GHz Array */}
      {state.tab === 'aip' && (
        <div className="sb-body cols-2">
          <div style={{ padding: 16, display: 'grid', gap: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '168px 1fr', gap: 14, alignItems: 'center' }}>
              {/* Real-proportion N×N AiP patch package footprint */}
              <svg viewBox="0 0 160 160" style={{ width: 160, height: 160, background: 'var(--c-sunk)', borderRadius: 8, border: '1px solid var(--c-rule2)' }}>
                <rect x={14} y={14} width={132} height={132} rx={4} fill="var(--c-medium-3)" fillOpacity={0.45} stroke="var(--c-ink)" strokeWidth={1.3} />
                {Array.from({ length: state.aipN }, (_, r) =>
                  Array.from({ length: state.aipN }, (_, c) => {
                    const step = 116 / state.aipN;
                    const pw = step * 0.62;
                    return (
                      <rect
                        key={`${r}-${c}`}
                        x={22 + c * step + (step - pw) / 2}
                        y={22 + r * step + (step - pw) / 2}
                        width={pw}
                        height={pw}
                        fill="color-mix(in srgb, var(--c-geom) 34%, var(--c-panel))"
                        stroke="var(--c-ink)"
                        strokeWidth={0.8}
                      />
                    );
                  }),
                )}
                <text x={80} y={156} textAnchor="middle" fontSize={9.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                  {aip.apertureSideMm.toFixed(1)} × {aip.apertureSideMm.toFixed(1)} mm
                </text>
              </svg>

              {/* Scan pattern plot */}
              <svg viewBox="0 0 300 164" style={{ width: '100%', height: 160, background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
                {[0, -10, -20, -30].map((db) => {
                  const y = 16 + (db / -40) * 124;
                  return (
                    <g key={db}>
                      <line x1={32} y1={y} x2={284} y2={y} stroke="var(--c-rule)" />
                      <text x={28} y={y + 3} textAnchor="end" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{db}</text>
                    </g>
                  );
                })}
                {/* cos^q element envelope */}
                <path
                  d={aip.anglesDeg
                    .map((deg, i) => {
                      const x = 32 + ((deg + 90) / 180) * 252;
                      const envDb = Math.max(-40, 10 * Math.log10(Math.max(1e-6, Math.pow(Math.max(0, Math.cos((deg * Math.PI) / 180)), aip.cosQ))));
                      const y = 16 + (envDb / -40) * 124;
                      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="var(--c-geom)"
                  strokeWidth={1.3}
                  strokeDasharray="4 2"
                />
                {/* Total scanned array pattern */}
                <path
                  d={aip.anglesDeg
                    .map((deg, i) => {
                      const x = 32 + ((deg + 90) / 180) * 252;
                      const y = 16 + (aip.patternDb[i] / -40) * 124;
                      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="var(--c-beam)"
                  strokeWidth={2}
                />
                <text x={32} y={156} fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">−90°</text>
                <text x={158} y={156} textAnchor="middle" fontSize={9.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">扫描波束方向图（虚线：贴片 cos^1.2θ 包络）</text>
                <text x={284} y={156} textAnchor="end" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">+90°</text>
              </svg>
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--c-ink2)' }}>
              参见 5.0 节：第 5 章阵列分析中常用的单元方向图 <span className="num">cos^q(θ)</span> 就来自本章微带贴片（当前 28 GHz 封装贴片 S2 拟合得 <span className="num">q ≈ {aipElemDir.cosQFit.toFixed(2)}</span>，工程典型取 1.2）。
            </div>
          </div>

          <div className="sb-side">
            <div className="grp">
              <div className="grp-t">毫米波封装阵列参数</div>
              <div className="row">
                <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>频段：</span>
                <div className="seg">
                  {([28, 39, 60] as const).map((f) => (
                    <button key={f} type="button" aria-pressed={state.aipBandGhz === f} onClick={() => onChange({ ...state, aipBandGhz: f })}>
                      {f} GHz
                    </button>
                  ))}
                </div>
              </div>
              <div className="row">
                <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>阵列规模：</span>
                <div className="seg">
                  {([4, 8] as const).map((n) => (
                    <button key={n} type="button" aria-pressed={state.aipN === n} onClick={() => onChange({ ...state, aipN: n })}>
                      {n}×{n} ({n * n} 元)
                    </button>
                  ))}
                </div>
              </div>
              <label className="sl" data-tok="phase">
                <span className="lb"><span>电子扫描角 θ₀</span><b className="num">{state.aipScanDeg}°</b></span>
                <input type="range" min={-60} max={60} step={2} value={state.aipScanDeg} onChange={(e) => onChange({ ...state, aipScanDeg: parseInt(e.target.value, 10) })} />
              </label>
              <div className="p7-tools">
                {[0, 60].map(aipScanDeg => <button type="button" key={aipScanDeg} aria-pressed={state.aipScanDeg === aipScanDeg}
                  onClick={() => onChange({ ...state, aipScanDeg })}>扫描 {aipScanDeg}°</button>)}
              </div>
            </div>
            <div className="ro-list">
              <div className="ro">
                <span className="k">单片贴片尺寸（εr=3.0, 0.127mm）</span>
                <span className="v">{aipPatch.LMm.toFixed(2)} × {aipPatch.WMm.toFixed(2)}<small>mm</small></span>
                <span className="s">半波长间距 d = {aip.halfLambdaMm.toFixed(3)} mm</span>
              </div>
              <div className="ro">
                <span className="k">{state.aipN}×{state.aipN} 封装总边长 / 口径上限</span>
                <span className="v c-beam">{aip.apertureSideMm.toFixed(1)} mm / {aip.apertureLimitDbi.toFixed(2)}<small>dBi</small></span>
              </div>
              <div className="ro">
                <span className="k">当前扫描损失（cos^1.2θ）</span>
                <span className="v">{aip.scanLossDb.toFixed(2)}<small>dB</small></span>
                <span className="s">60° 极限扫描损失为 −3.61 dB</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Reflecting Metasurface & Generalized Snell's Law */}
      {state.tab === 'metasurface' && (
        <div className="sb-body cols-2">
          <div style={{ padding: 16, display: 'grid', gap: 12 }}>
            {/* Top: Ray deflection diagram */}
            <svg viewBox="0 0 380 132" style={{ width: '100%', height: 128, background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
              {/* Metasurface unit cells along bottom */}
              {Array.from({ length: 16 }, (_, i) => {
                const ph = meta.unitPhasesDeg[i] ?? 0;
                const x = 36 + i * 19;
                return (
                  <g key={i}>
                    <rect
                      x={x}
                      y={104}
                      width={15}
                      height={14}
                      rx={2}
                      fill={`color-mix(in srgb, var(--c-phase) ${Math.round(14 + (ph / 360) * 78)}%, var(--c-panel))`}
                      stroke="var(--c-ink2)"
                      strokeWidth={0.9}
                    />
                    <text x={x + 7.5} y={128} textAnchor="middle" fontSize={7.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                      {Math.round(ph)}°
                    </text>
                  </g>
                );
              })}
              {/* Normal line */}
              <line x1={190} y1={14} x2={190} y2={104} stroke="var(--c-rule2)" strokeDasharray="3 3" />

              {/* Incident ray */}
              {(() => {
                const tiRad = (state.thetaIDeg * Math.PI) / 180;
                const ix = 190 - 82 * Math.sin(tiRad);
                const iy = 104 - 82 * Math.cos(tiRad);
                return (
                  <g>
                    <line x1={ix} y1={iy} x2={190} y2={102} stroke="var(--c-ink2)" strokeWidth={2} />
                    <text x={ix - 6} y={iy + 10} textAnchor="end" fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                      入射 θ_i={state.thetaIDeg}°
                    </text>
                  </g>
                );
              })()}

              {/* Deflected ray */}
              {meta.thetaRDeg !== null ? (
                (() => {
                  const trRad = (meta.thetaRDeg * Math.PI) / 180;
                  const rx = 190 + 86 * Math.sin(trRad);
                  const ry = 104 - 86 * Math.cos(trRad);
                  return (
                    <g>
                      <line x1={190} y1={102} x2={rx} y2={ry} stroke="var(--c-beam)" strokeWidth={2.6} />
                      <circle cx={rx} cy={ry} r={3.5} fill="var(--c-beam)" />
                      <text x={rx + 6} y={ry + 6} fontSize={10.5} fontWeight={600} fill="var(--c-beam)" fontFamily="var(--f-mono)">
                        理想 {meta.thetaRDeg.toFixed(1)}°
                      </text>
                    </g>
                  );
                })()
              ) : (
                <text x={224} y={48} fontSize={11} fill="var(--c-warn)" fontFamily="var(--f-ui)">
                  理想主级次无传播解
                </text>
              )}
            </svg>

            {/* Bottom: Quantized vs Ideal Reflection Pattern */}
            <svg viewBox="0 0 380 148" style={{ width: '100%', height: 144, background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
              {[0, -10, -20, -30].map((db) => {
                const y = 14 + (db / -45) * 110;
                return (
                  <g key={db}>
                    <line x1={32} y1={y} x2={364} y2={y} stroke="var(--c-rule)" />
                    <text x={28} y={y + 3} textAnchor="end" fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{db}</text>
                  </g>
                );
              })}
              {/* Ideal dashed curve */}
              <path
                d={meta.anglesDeg
                  .map((deg, i) => `${i === 0 ? 'M' : 'L'} ${(32 + ((deg + 90) / 180) * 332).toFixed(1)} ${(14 + (meta.idealPatternDb[i] / -45) * 110).toFixed(1)}`)
                  .join(' ')}
                fill="none"
                stroke="var(--c-approx)"
                strokeWidth={1.3}
                strokeDasharray="3 2"
              />
              {/* Quantized curve */}
              <path
                d={meta.anglesDeg
                  .map((deg, i) => `${i === 0 ? 'M' : 'L'} ${(32 + ((deg + 90) / 180) * 332).toFixed(1)} ${(14 + (meta.patternDb[i] / -45) * 110).toFixed(1)}`)
                  .join(' ')}
                fill="none"
                stroke="var(--c-phase)"
                strokeWidth={2}
              />
              {[dominant, showPair ? meta.mirrorPeakDeg : null].map((deg,i) => {
                if (deg === null) return null;
                const x = 32 + (deg+90)*332/180;
                return <line key={i} x1={x} x2={x} y1={14} y2={124} stroke={i?'var(--c-copper)':'var(--c-beam)'} strokeDasharray="3 3" strokeWidth={1.4}/>;
              })}
              <text x={32} y={140} fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">−90°</text>
              <text x={198} y={140} textAnchor="middle" fontSize={9.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">48 单元 · 实线为当前值，虚线为连续相位</text>
              <text x={364} y={140} textAnchor="end" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">+90°</text>
            </svg>
          </div>

          <div className="sb-side">
            <div className="grp">
              <div className="grp-t">超表面相位梯度与量化</div>
              <label className="sl" data-tok="geom">
                <span className="lb"><span>单元周期 p / λ</span><b className="num">{state.pLambda.toFixed(2)} λ</b></span>
                <input type="range" min={0.15} max={0.5} step={0.05} value={state.pLambda} onChange={(e) => onChange({ ...state, pLambda: parseFloat(e.target.value) })} />
              </label>
              <label className="sl" data-tok="phase">
                <span className="lb"><span>相邻单元相位台阶 ΔΦ</span><b className="num">{state.stepDeg}°</b></span>
                <input type="range" min={0} max={120} step={5} value={state.stepDeg} onChange={(e) => onChange({ ...state, stepDeg: parseInt(e.target.value, 10) })} />
              </label>
              <label className="sl" data-tok="beam">
                <span className="lb"><span>入射角 θ_i</span><b className="num">{state.thetaIDeg}°</b></span>
                <input type="range" min={-30} max={30} step={5} value={state.thetaIDeg} onChange={(e) => onChange({ ...state, thetaIDeg: parseInt(e.target.value, 10) })} />
              </label>
              <div className="row" style={{ fontSize: 12 }}>
                <span style={{ color: 'var(--c-ink2)' }}>相位量化：</span>
                <div className="seg">
                  {[
                    { label: '连续 ∞', val: Infinity },
                    { label: '3-bit', val: 3 },
                    { label: '2-bit', val: 2 },
                    { label: '1-bit', val: 1 },
                  ].map((b) => (
                    <button key={b.label} type="button" aria-pressed={state.bits === b.val} onClick={() => onChange({ ...state, bits: b.val })}>
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="ro-list">
              <div className="ro">
                <span className="k">连续相位的理想方向 θ_r</span>
                <span className="v c-beam">{meta.thetaRDeg === null ? '无传播解' : angle(meta.thetaRDeg)}</span>
                <span className="s">相位斜坡周期 {meta.supercellLambda === null ? '∞' : meta.supercellLambda.toFixed(3)+' λ'}</span>
              </div>
              <div className="ro">
                <span className="k">{showPair ? '目标附近峰' : '可见范围内的最强峰'}</span>
                <span className="v">{angle(dominant)}</span>
                <span className="s">{meta.thetaRDeg === null ? '理想主级次超出可见区。剩下的峰不能用该级次的偏转角验算。'
                  : continuous ? `与公式相差 ${Math.abs(meta.thetaRDeg-meta.peakNumericDeg).toFixed(3)}°`
                  : !showPair ? `目标附近局部峰为 ${angle(meta.targetPeakDeg)}。量化后应检查整幅方向图。` : '图中青色竖线标出该峰。'}</span>
              </div>
              <div className="ro">
                <span className="k">{showPair ? '镜像峰' : '次强峰相对最强峰'}</span>
                <span className="v">{showPair ? angle(meta.mirrorPeakDeg) : `${Number(meta.quantLobeDb.toFixed(1))} dB`}</span>
                <span className="s">{showPair
                  ? state.thetaIDeg === 0 ? '正入射时，两个峰关于法线对称，峰值相同。'
                    : '橙色竖线标出镜像峰。一比特的两峰在 sin θ 轴上关于 sin θᵢ 对称，角度通常不互为相反数。'
                  : '这里的 0 dB 表示两峰等高。方向图另以 48 个单元同相相加的场幅为基准。见 12.6。'}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <KernelPeek
        modelName={
          state.tab === 'pifa'
            ? 'PIFA 经验谐振式 + Chu 包围球下界'
            : state.tab === 'aip'
              ? '贴片单元 + 均匀平面阵方向图乘积'
              : '广义斯涅尔定律 + 离散反射相控阵量化模型'
        }
        validity={
          state.tab === 'pifa'
            ? 'A7：PIFA 估算式误差可达 ±15%，实机受主板尺寸、电池与中框强烈影响，须全波仿真与实测匹配。'
            : state.tab === 'aip'
              ? '未计入阵元互耦与厚封装基板 TM₀ 表面波引起的扫描盲点。'
              : '48 个单元等幅、无互耦。仅连续相位且理想主级次在可见区内时核对偏转角。图中 0 dB 对应 48 个单元同相相加。'
        }
        formulas={
          state.tab === 'pifa'
            ? ['f₀ ≈ c / [4(L₁ + L₂ − W_s)]', 'Q_min = 1/(ka)³ + 1/(ka)', 'FBW_max = 1/(√2 Q_min)']
            : state.tab === 'aip'
              ? ['D_limit = 4π (N d / λ)²', 'Scan Loss = 10 log₁₀(cos^q θ₀)']
              : ['sin θ_r − sin θ_i = (λ / 2π) (dΦ / dx)', 'Γ = λ / |sin θ_r − sin θ_i|']
        }
        metrics={
          state.tab === 'pifa'
            ? [
                { label: 'f₀_est', value: `${pifa.f0EstGhz.toFixed(2)} GHz (±15%)` },
                { label: 'ka', value: pifa.ka.toFixed(3) },
                { label: 'Chu FBW_max', value: `${pifa.chuMaxFbwPct.toFixed(1)}%` },
              ]
            : state.tab === 'aip'
              ? [
                  { label: '单元', value: `${aipPatch.LMm.toFixed(2)}×${aipPatch.WMm.toFixed(2)} mm` },
                  { label: '口径上限', value: `${aip.apertureLimitDbi.toFixed(2)} dBi` },
                  { label: '扫描损失', value: `${aip.scanLossDb.toFixed(2)} dB` },
                ]
              : [
                  { label: '理想方向 / 最强峰之一', value: `${meta.thetaRDeg?.toFixed(2) ?? '—'}° / ${meta.peakNumericDeg.toFixed(2)}°` },
                  { label: '超胞', value: meta.supercellLambda ? `${meta.supercellLambda.toFixed(3)} λ` : '∞' },
                  { label: '次强峰相对最强峰', value: `${Number(meta.quantLobeDb.toFixed(1))} dB` },
                ]
        }
      />
    </div>
      </MathProse>
  );
}
