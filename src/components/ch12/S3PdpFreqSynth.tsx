import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  PDP_PRESETS,
  computeDelayStats,
  computeFreqCorrelation,
  computeFreqResponse,
  cpCoversDelay,
  flatOrSelective,
  simulateIsiWaveform,
  type DelayTap,
  type PdpPresetId,
} from '../../kernel/channel/index.ts';
import { MathProse } from '../RichText.tsx';

export interface S3ExternalPreset {
  preset?: PdpPresetId;
  signalBwKhz?: number;
  fSpanMhz?: number;
  viewMode?: 'freq' | 'corr' | 'isi';
  txBoostDb?: number;
  extraDelayNs?: number;
  seed?: number;
  nonce?: number;
}

interface S3PdpFreqSynthProps {
  externalPreset?: S3ExternalPreset | null;
  onGateG3Pass?: () => void;
  onDelaySpreadChange?: (rmsNs: number) => void;
}

export function S3PdpFreqSynth({
  externalPreset,
  onGateG3Pass,
  onDelaySpreadChange,
}: S3PdpFreqSynthProps) {
  const [presetId, setPresetId] = useState<PdpPresetId>('ETU');
  const [taps, setTaps] = useState<DelayTap[]>(() => PDP_PRESETS.ETU.taps.map((t) => ({ ...t })));
  const [fSpanMhz, setFSpanMhz] = useState<number>(5);
  const [signalBwKhz, setSignalBwKhz] = useState<number>(2000);
  const [scsKhz, setScsKhz] = useState<15 | 30 | 60 | 120>(15);
  const [viewMode, setViewMode] = useState<'freq' | 'corr' | 'isi'>('freq');
  const [randomPhase, setRandomPhase] = useState<boolean>(false);
  const [txBoostDb, setTxBoostDb] = useState<number>(0);
  const [seed, setSeed] = useState<number>(1);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!externalPreset) return;
    if (externalPreset.preset) {
      setPresetId(externalPreset.preset);
      const base = PDP_PRESETS[externalPreset.preset].taps.map((t) => ({ ...t }));
      if (externalPreset.extraDelayNs && base.length >= 2) {
        base[1] = { ...base[1], tauNs: base[1].tauNs + externalPreset.extraDelayNs };
      }
      setTaps(base);
    }
    if (externalPreset.signalBwKhz !== undefined) setSignalBwKhz(externalPreset.signalBwKhz);
    if (externalPreset.fSpanMhz !== undefined) setFSpanMhz(externalPreset.fSpanMhz);
    if (externalPreset.viewMode !== undefined) setViewMode(externalPreset.viewMode);
    if (externalPreset.txBoostDb !== undefined) setTxBoostDb(externalPreset.txBoostDb);
    if (externalPreset.seed !== undefined) setSeed(externalPreset.seed);
  }, [externalPreset]);

  const stats = useMemo(() => computeDelayStats(taps), [taps]);

  useEffect(() => {
    onDelaySpreadChange?.(stats.rmsDelayNs);
  }, [stats.rmsDelayNs, onDelaySpreadChange]);

  // Gate G3: ETU channel (sigma_tau ~ 991 ns) & signalBw <= Bc (202 kHz)
  const g3Passed =
    Math.abs(stats.rmsDelayNs - 990.9) < 35 && signalBwKhz <= stats.bcHalfHz / 1000 + 0.5;
  useEffect(() => {
    if (g3Passed) onGateG3Pass?.();
  }, [g3Passed, onGateG3Pass]);

  // Exact Fourier pair H(f) (Iron Rule #2: exact same taps, 512 points for ultra-smooth 60fps drag)
  const freqResp = useMemo(() => {
    const nF = 512;
    const fSpanHz = fSpanMhz * 1e6;
    const fGrid = Array.from({ length: nF }, (_, i) => -0.5 * fSpanHz + (fSpanHz * i) / (nF - 1));
    return computeFreqResponse(taps, fGrid, { randomPhase, seed, normalizeTotalPower: true });
  }, [taps, fSpanMhz, randomPhase, seed]);

  // Sample vs Theory frequency correlation (200 random-phase runs)
  const freqCorr = useMemo(() => {
    const maxDf = Math.min(fSpanMhz * 1e6, Math.max(400e3, stats.bcHalfHz * 5));
    const dfGrid = Array.from({ length: 120 }, (_, i) => (maxDf * i) / 119);
    return computeFreqCorrelation(taps, dfGrid, 200, seed);
  }, [taps, fSpanMhz, stats.bcHalfHz, seed]);

  // Time-domain ISI waveform (for M5 demonstration)
  const isiData = useMemo(
    () => simulateIsiWaveform(taps, signalBwKhz * 1e3, txBoostDb, 8),
    [taps, signalBwKhz, txBoostDb],
  );

  // In-band ripple inside [-B_sig/2, +B_sig/2]
  const inBandRippleDb = useMemo(() => {
    const halfB = (signalBwKhz * 1e3) / 2;
    let hi = -Infinity;
    let lo = Infinity;
    for (let i = 0; i < freqResp.fHz.length; i++) {
      if (Math.abs(freqResp.fHz[i]) <= halfB) {
        const v = freqResp.magDb[i];
        if (v > hi) hi = v;
        if (v < lo) lo = v;
      }
    }
    return Number.isFinite(hi) && Number.isFinite(lo) ? hi - lo : 0;
  }, [freqResp, signalBwKhz]);

  const verdict = flatOrSelective(signalBwKhz * 1e3, stats.bcHalfHz);
  const cpStatus = cpCoversDelay(stats.maxDelayNs, scsKhz);

  const loadPreset = (id: PdpPresetId) => {
    setPresetId(id);
    setTaps(PDP_PRESETS[id].taps.map((t) => ({ ...t })));
  };

  // Interactive Pointer drag on PDP matchsticks (left plot)
  const maxTauAxisNs = Math.max(2000, Math.ceil((stats.maxDelayNs + 600) / 1000) * 1000);
  const pW = 360;
  const pH = 246;
  const pL = 40;
  const pR = 14;
  const pT = 18;
  const pB = 34;

  const tauToX = (tauNs: number) => pL + (Math.max(0, Math.min(maxTauAxisNs, tauNs)) / maxTauAxisNs) * (pW - pL - pR);
  const pDbToY = (pDb: number) => pT + ((0 - Math.max(-30, Math.min(0, pDb))) / 30) * (pH - pT - pB);

  const updateTapFromPointer = (clientX: number, clientY: number, idx: number, shiftKey: boolean) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * pW;
    const sy = ((clientY - rect.top) / rect.height) * pH;
    const rawTau = ((sx - pL) / (pW - pL - pR)) * maxTauAxisNs;
    const clampedTau = Math.max(0, Math.min(10000, shiftKey ? rawTau : Math.round(rawTau / 10) * 10));
    const rawDb = -((sy - pT) / (pH - pT - pB)) * 30;
    const clampedDb = Math.max(-30, Math.min(0, Math.round(rawDb * 2) / 2));
    setTaps((prev) => prev.map((t, i) => (i === idx ? { ...t, tauNs: clampedTau, pDb: clampedDb } : t)));
  };

  const fW = 460;
  const fH = 246;
  const fL = 44;
  const fR = 16;
  const fT = 18;
  const fB = 34;

  const twoRayNotchKhz =
    taps.length === 2 && Math.abs(taps[1].tauNs - taps[0].tauNs) > 1
      ? 1e6 / Math.abs(taps[1].tauNs - taps[0].tauNs)
      : null;

  return (
    <MathProse>
    <div id="sandbox-S3" className="sbx">
      <div className="sbx-head">
        <div>
          <div className="sbx-kicker">S3 · 多径脉冲响应 ⇄ 频率选择性衰落合成器 · ↩ 6.2 傅里叶对偶</div>
          <div className="sbx-title">拖动左侧任意一根回波火柴棒，实时观看右侧 |H(f)| 缺口同步变化</div>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="sbx-badge">抽头 {taps.length} 根 · 种子 #{seed}</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setRandomPhase(true);
              setSeed((s) => s + 1);
            }}
          >
            <RefreshCw size={13} /> 随机相位换一组
          </button>
        </div>
      </div>

      {/* Preset strip */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '10px 14px', borderBottom: '1px solid var(--c-line)', background: 'var(--c-surface-2)' }}>
        {(Object.keys(PDP_PRESETS) as PdpPresetId[]).map((id) => (
          <button key={id} type="button" className={`btn btn-sm ${presetId === id ? 'btn-primary' : ''}`} onClick={() => loadPreset(id)}>
            {PDP_PRESETS[id].label}
          </button>
        ))}
      </div>

      {/* Dual Domain Interactive Canvas */}
      <div className="ch12-s3-grid" style={{ padding: 14, alignItems: 'stretch' }}>
        {/* Left: Draggable PDP Matchsticks */}
        <div className="card" style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.79rem', fontWeight: 700 }}>时延域：功率时延谱 P(τ)（可拖拽圆点）</span>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={taps.length >= 12}
                onClick={() =>
                  setTaps((prev) => [
                    ...prev,
                    { tauNs: Math.min(9000, Math.round(stats.maxDelayNs + 400)), pDb: -6, phaseRad: 0 },
                  ])
                }
              >
                <Plus size={12} /> 加回波
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={taps.length <= 1}
                onClick={() => setTaps((prev) => prev.slice(0, -1))}
              >
                <Trash2 size={12} /> 删末根
              </button>
            </div>
          </div>

          <svg
            ref={svgRef}
            viewBox={`0 0 ${pW} ${pH}`}
            style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-surface-2)', borderRadius: 8, touchAction: 'none' }}
            onPointerMove={(e) => {
              if (dragIdx !== null) updateTapFromPointer(e.clientX, e.clientY, dragIdx, e.shiftKey);
            }}
            onPointerUp={() => setDragIdx(null)}
            onPointerLeave={() => setDragIdx(null)}
            role="img"
            aria-label="可拖拽功率时延谱火柴棒图"
          >
            {/* CP duration overlay bar */}
            <rect
              x={pL}
              y={pT}
              width={Math.min(pW - pL - pR, (cpStatus.cpUs * 1000 / maxTauAxisNs) * (pW - pL - pR))}
              height={pH - pT - pB}
              fill={cpStatus.covers ? 'var(--c-ok)' : 'var(--c-warn)'}
              fillOpacity="0.11"
            />
            <text
              x={Math.min(pW - pR - 6, tauToX(cpStatus.cpUs * 1000) - 4)}
              y={pT + 12}
              textAnchor="end"
              fontSize="9"
              fontFamily="var(--font-mono)"
              fill={cpStatus.covers ? 'var(--c-ok)' : 'var(--c-warn)'}
            >
              CP ({scsKhz} kHz) = {cpStatus.cpUs.toFixed(2)} μs
            </text>

            {/* Horizontal dB grid */}
            {[0, -10, -20, -30].map((db) => {
              const y = pDbToY(db);
              return (
                <g key={db}>
                  <line x1={pL} y1={y} x2={pW - pR} y2={y} stroke="var(--c-line)" strokeDasharray="3 4" />
                  <text x={pL - 6} y={y + 3} textAnchor="end" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">{db}</text>
                </g>
              );
            })}

            {/* Time ticks */}
            {[0, 0.25, 0.5, 0.75, 1].map((fr) => {
              const tNs = fr * maxTauAxisNs;
              const x = tauToX(tNs);
              return (
                <g key={fr}>
                  <line x1={x} y1={pT} x2={x} y2={pH - pB} stroke="var(--c-line)" strokeOpacity="0.5" />
                  <text x={x} y={pH - 12} textAnchor="middle" fontSize="9" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">
                    {tNs >= 1000 ? `${(tNs / 1000).toFixed(1)}μ` : `${tNs.toFixed(0)}n`}
                  </text>
                </g>
              );
            })}

            {/* Matchstick stems */}
            {taps.map((t, i) => {
              const x = tauToX(t.tauNs);
              const y = pDbToY(t.pDb);
              const yBase = pH - pB;
              return (
                <g key={i}>
                  <line x1={x} y1={yBase} x2={x} y2={y} stroke="var(--c-geom)" strokeWidth="2.4" />
                  <circle
                    cx={x}
                    cy={y}
                    r={dragIdx === i ? 7 : 5.5}
                    fill={dragIdx === i ? 'var(--c-amp)' : 'var(--c-geom)'}
                    stroke="var(--c-surface)"
                    strokeWidth="1.6"
                    style={{ cursor: 'grab' }}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setDragIdx(i);
                    }}
                  />
                </g>
              );
            })}

            <text x={pL + (pW - pL - pR) / 2} y={pH - 1} textAnchor="middle" fontSize="9.5" fill="var(--c-ink-3)">
              相对时延 τ (ns / μs) · 按住拖动抽头
            </text>
          </svg>

          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', fontSize: '0.74rem' }}>
            <span>OFDM 子载波间隔：</span>
            {([15, 30, 60, 120] as const).map((s) => (
              <button key={s} type="button" className={`btn btn-sm ${scsKhz === s ? 'btn-primary' : ''}`} onClick={() => setScsKhz(s)}>
                {s} kHz
              </button>
            ))}
          </div>
        </div>

        {/* Center Fourier Duality Glyph */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, color: 'var(--c-phase)' }}>
          <ArrowLeftRight size={20} />
          <span style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', fontWeight: 700, writingMode: 'horizontal-tb' }}>FFT</span>
        </div>

        {/* Right: Frequency Response / Freq Correlation / ISI Time View */}
        <div className="card" style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <span style={{ fontSize: '0.79rem', fontWeight: 700 }}>
              {viewMode === 'freq' ? '频率域：|H(f)| 响应与信号带宽条带' : viewMode === 'corr' ? '频率相关函数 ρ(Δf)（200 次随机相位平均 vs 理论）' : '时域码间干扰（ISI）波形验证（反证 M5）'}
            </span>
            <div style={{ display: 'flex', gap: 4 }}>
              <button type="button" className={`btn btn-sm ${viewMode === 'freq' ? 'btn-primary' : ''}`} onClick={() => setViewMode('freq')}>
                |H(f)| 频响
              </button>
              <button type="button" className={`btn btn-sm ${viewMode === 'corr' ? 'btn-primary' : ''}`} onClick={() => setViewMode('corr')}>
                200次相关函数
              </button>
              <button type="button" className={`btn btn-sm ${viewMode === 'isi' ? 'btn-primary' : ''}`} onClick={() => setViewMode('isi')}>
                时域 ISI
              </button>
            </div>
          </div>

          {viewMode === 'freq' && (
            <svg viewBox={`0 0 ${fW} ${fH}`} style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-surface-2)', borderRadius: 8 }} role="img" aria-label="频率响应曲线">
              {/* Signal bandwidth translucent overlay band */}
              {(() => {
                const bwFrac = Math.min(1, (signalBwKhz / 1000) / fSpanMhz);
                const bandW = Math.max(4, bwFrac * (fW - fL - fR));
                const cx = fL + (fW - fL - fR) / 2;
                return (
                  <g>
                    <rect x={cx - bandW / 2} y={fT} width={bandW} height={fH - fT - fB} fill="var(--c-phase)" fillOpacity="0.14" stroke="var(--c-phase)" strokeOpacity="0.5" strokeDasharray="3 3" />
                    <text x={cx} y={fT + 12} textAnchor="middle" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-phase)">
                      信号带宽 B = {signalBwKhz >= 1000 ? `${(signalBwKhz / 1000).toFixed(1)} MHz` : `${signalBwKhz.toFixed(0)} kHz`}
                    </text>
                  </g>
                );
              })()}

              {/* Y grid (+10 to -30 dB) */}
              {[10, 0, -10, -20, -30].map((db) => {
                const y = fT + ((10 - db) / 40) * (fH - fT - fB);
                return (
                  <g key={db}>
                    <line x1={fL} y1={y} x2={fW - fR} y2={y} stroke="var(--c-line)" strokeDasharray="3 4" />
                    <text x={fL - 6} y={y + 3} textAnchor="end" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">{db}</text>
                  </g>
                );
              })}

              {/* |H(f)| curve */}
              <path
                d={freqResp.fHz
                  .map((f, i) => {
                    const x = fL + ((f / (fSpanMhz * 1e6) + 0.5)) * (fW - fL - fR);
                    const v = Math.max(-30, Math.min(10, freqResp.magDb[i]));
                    const y = fT + ((10 - v) / 40) * (fH - fT - fB);
                    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="var(--c-beam)"
                strokeWidth="1.8"
              />

              {[-0.5, -0.25, 0, 0.25, 0.5].map((fr) => (
                <text key={fr} x={fL + (fr + 0.5) * (fW - fL - fR)} y={fH - 12} textAnchor="middle" fontSize="9" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">
                  {(fr * fSpanMhz).toFixed(1)} M
                </text>
              ))}
              <text x={fL + (fW - fL - fR) / 2} y={fH - 1} textAnchor="middle" fontSize="9.5" fill="var(--c-ink-3)">
                相对频率 Δf (MHz) · Parseval 平均功率 = {freqResp.avgPowerLin.toFixed(2)}
              </text>
            </svg>
          )}

          {viewMode === 'corr' && (
            <svg viewBox={`0 0 ${fW} ${fH}`} style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-surface-2)', borderRadius: 8 }} role="img" aria-label="频率相关函数样本与理论对比">
              {[1, 0.9, 0.5, 0].map((v) => {
                const y = fT + (1 - v) * (fH - fT - fB);
                return (
                  <g key={v}>
                    <line x1={fL} y1={y} x2={fW - fR} y2={y} stroke={v === 0.5 ? 'var(--c-geom)' : 'var(--c-line)'} strokeDasharray="3 4" />
                    <text x={fL - 6} y={y + 3} textAnchor="end" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">{v}</text>
                  </g>
                );
              })}
              <path
                d={freqCorr.sampleCorr
                  .map((c, i) => {
                    const x = fL + (i / (freqCorr.sampleCorr.length - 1)) * (fW - fL - fR);
                    const y = fT + (1 - Math.max(0, Math.min(1, c))) * (fH - fT - fB);
                    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="var(--c-beam)"
                strokeWidth="2.2"
              />
              <path
                d={freqCorr.theoryCorr
                  .map((c, i) => {
                    const x = fL + (i / (freqCorr.theoryCorr.length - 1)) * (fW - fL - fR);
                    const y = fT + (1 - Math.max(0, Math.min(1, c))) * (fH - fT - fB);
                    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="var(--c-ink)"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
              <text x={fW - fR - 6} y={fT + 14} textAnchor="end" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-ink-2)">
                样本量出 B_c(0.5) = {(freqCorr.bcHalfSampleHz / 1e3).toFixed(0)} kHz · 理论 {(freqCorr.bcHalfTheoryHz / 1e3).toFixed(0)} kHz（200 次, 种子 #{seed}）
              </text>
            </svg>
          )}

          {viewMode === 'isi' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <svg viewBox={`0 0 ${fW} 200`} style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-surface-2)', borderRadius: 8 }} role="img" aria-label="码间干扰时域波形">
                <line x1={fL} y1="100" x2={fW - fR} y2="100" stroke="var(--c-line)" />
                {/* TX ideal symbols */}
                <path
                  d={isiData.tUs
                    .map((t, i) => {
                      const x = fL + (t / (isiData.tUs[isiData.tUs.length - 1] || 1)) * (fW - fL - fR);
                      const maxAmp = Math.max(1.2, Math.pow(10, txBoostDb / 20) * 1.4);
                      const y = 100 - (isiData.txWave[i] / maxAmp) * 72;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="var(--c-ink-3)"
                  strokeWidth="1.3"
                  strokeDasharray="4 3"
                />
                {/* RX distorted waveform */}
                <path
                  d={isiData.tUs
                    .map((t, i) => {
                      const x = fL + (t / (isiData.tUs[isiData.tUs.length - 1] || 1)) * (fW - fL - fR);
                      const maxAmp = Math.max(1.2, Math.pow(10, txBoostDb / 20) * 1.4);
                      const y = 100 - (isiData.rxWave[i] / maxAmp) * 72;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="var(--c-warn)"
                  strokeWidth="2"
                />
                <text x={fW - fR - 6} y="20" textAnchor="end" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-warn)">
                  符号周期 {isiData.symbolUs.toFixed(2)} μs · 信号/码间干扰比 SIR = {isiData.sirDb >= 59 ? '>60' : isiData.sirDb.toFixed(1)} dB（加功率不变！）
                </text>
              </svg>
              <label style={{ fontSize: '0.74rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>发射功率增益测试（验证 M5：加大功率能消除码间干扰吗？）</span>
                  <strong style={{ fontFamily: 'var(--font-mono)' }}>+{txBoostDb} dB</strong>
                </div>
                <input type="range" min={0} max={20} step={1} value={txBoostDb} onChange={(e) => setTxBoostDb(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
            </div>
          )}

          {/* Bandwidth & Span Sliders */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label style={{ fontSize: '0.76rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span>信号带宽 B_信号（≤ B_c 达标 G3）</span>
                <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--c-phase)', whiteSpace: 'nowrap', flexShrink: 0 }}>
                  {signalBwKhz >= 1000 ? `${(signalBwKhz / 1000).toFixed(2)} MHz` : `${signalBwKhz.toFixed(0)} kHz`}
                </strong>
              </div>
              <input
                type="range"
                min={Math.log10(10)}
                max={Math.log10(25000)}
                step={0.02}
                value={Math.log10(signalBwKhz)}
                onChange={(e) => setSignalBwKhz(Math.round(Math.pow(10, Number(e.target.value))))}
                style={{ width: '100%' }}
              />
            </label>

            <label style={{ fontSize: '0.76rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>频率视窗跨度</span>
                <strong style={{ fontFamily: 'var(--font-mono)' }}>{fSpanMhz} MHz</strong>
              </div>
              <input type="range" min={1} max={30} step={1} value={fSpanMhz} onChange={(e) => setFSpanMhz(Number(e.target.value))} style={{ width: '100%' }} />
            </label>
          </div>
        </div>
      </div>

      {/* Bottom Readout Bar (explicitly stating B_c definitions per Redline #5) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: 8,
          padding: '10px 14px 14px',
          borderTop: '1px solid var(--c-line)',
          background: 'var(--c-surface-2)',
        }}
      >
        <div className="card" style={{ padding: '7px 10px' }}>
          <div style={{ fontSize: '0.68rem', color: 'var(--c-ink-3)' }}>平均 / RMS 时延扩展</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.88rem' }}>
            {stats.meanDelayNs.toFixed(1)} / {stats.rmsDelayNs.toFixed(1)} ns
          </div>
        </div>
        <div className="card" style={{ padding: '7px 10px' }}>
          <div style={{ fontSize: '0.68rem', color: 'var(--c-ink-3)' }}>相干带宽 B_c = 1/(5σ_τ)（相关 0.5）</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.88rem', color: 'var(--c-beam)' }}>
            {Number.isFinite(stats.bcHalfHz) ? (stats.bcHalfHz >= 1e6 ? `${(stats.bcHalfHz / 1e6).toFixed(2)} MHz` : `${(stats.bcHalfHz / 1e3).toFixed(1)} kHz`) : '∞'}
          </div>
          <div style={{ fontSize: '0.66rem', color: 'var(--c-ink-3)', fontFamily: 'var(--font-mono)' }}>
            相关 0.9（1/50σ_τ）：{Number.isFinite(stats.bc09Hz) ? `${(stats.bc09Hz / 1e3).toFixed(1)} kHz` : '∞'}
          </div>
        </div>
        <div className="card" style={{ padding: '7px 10px' }}>
          <div style={{ fontSize: '0.68rem', color: 'var(--c-ink-3)' }}>B_信号 / B_c 与衰落判定</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.88rem', color: verdict.regime === 'selective' ? 'var(--c-warn)' : 'var(--c-ok)' }}>
            {verdict.ratio.toFixed(2)} · {verdict.label}
          </div>
          <div style={{ fontSize: '0.66rem', color: 'var(--c-ink-3)' }}>带内起伏 {inBandRippleDb.toFixed(1)} dB{twoRayNotchKhz ? ` · 缺口 ${(twoRayNotchKhz / 1e3).toFixed(2)} MHz` : ''}</div>
        </div>
        <div className="card" style={{ padding: '7px 10px' }}>
          <div style={{ fontSize: '0.68rem', color: 'var(--c-ink-3)' }}>循环前缀校验 ({scsKhz} kHz)</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.88rem', color: cpStatus.covers ? 'var(--c-ok)' : 'var(--c-warn)' }}>
            {cpStatus.cpUs.toFixed(2)} μs {cpStatus.covers ? '≥' : '<'} {(stats.maxDelayNs / 1000).toFixed(2)} μs
          </div>
          <div style={{ fontSize: '0.66rem', color: 'var(--c-ink-3)' }}>
            {cpStatus.covers ? `已完全吸收多径时延扩展（容差 ${cpStatus.maxPathDiffM.toFixed(0)} m）` : 'CP 不足，将出现码间干扰'}
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
