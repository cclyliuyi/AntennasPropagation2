import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import {
  fadeMarginDb,
  ricianPdf,
  ricianPowerCdfDb,
  runShuffleFading,
  runSpatialScan,
  type AmpDistMode,
} from '../../kernel/channel/index.ts';
import { C0 } from '../../kernel/constants.ts';
import { MathProse } from '../RichText.tsx';

export interface S2ExternalPreset {
  nPaths?: number;
  kDb?: number;
  nSamples?: number;
  thresholdDb?: number;
  seed?: number;
  mode?: 'shuffle' | 'spatial';
  nonce?: number;
}

interface S2RandomPhasorFadingProps {
  externalPreset?: S2ExternalPreset | null;
  onGateG2Pass?: () => void;
  onWriteFadeMargin?: (marginDb: number, label: string, source: string) => void;
}

export function S2RandomPhasorFading({
  externalPreset,
  onGateG2Pass,
  onWriteFadeMargin,
}: S2RandomPhasorFadingProps) {
  const [nPaths, setNPaths] = useState<number>(8);
  const [ampMode, setAmpMode] = useState<AmpDistMode>('equal');
  const [kDb, setKDb] = useState<number>(-100); // <= -60 => Rayleigh (-Infinity)
  const [mode, setMode] = useState<'shuffle' | 'spatial'>('shuffle');
  const [nSamples, setNSamples] = useState<number>(2000);
  const [thresholdDb, setThresholdDb] = useState<number>(-10);
  const [freqMhz, setFreqMhz] = useState<number>(900);
  const [seed, setSeed] = useState<number>(3);
  const [wroteFlash, setWroteFlash] = useState<boolean>(false);

  useEffect(() => {
    if (!externalPreset) return;
    if (externalPreset.nPaths !== undefined) setNPaths(externalPreset.nPaths);
    if (externalPreset.kDb !== undefined) setKDb(externalPreset.kDb);
    if (externalPreset.nSamples !== undefined) setNSamples(externalPreset.nSamples);
    if (externalPreset.thresholdDb !== undefined) setThresholdDb(externalPreset.thresholdDb);
    if (externalPreset.seed !== undefined) setSeed(externalPreset.seed);
    if (externalPreset.mode !== undefined) setMode(externalPreset.mode);
  }, [externalPreset]);

  const effectiveK = kDb <= -20 ? -Infinity : kDb;
  const isRayleigh = !Number.isFinite(effectiveK);

  // Gate G2 check: Rayleigh mode & threshold read at [-20.5, -19.5] dB (~1% outage => 20 dB fade margin)
  const g2Passed = isRayleigh && thresholdDb <= -19.5 && thresholdDb >= -20.5;
  useEffect(() => {
    if (g2Passed) onGateG2Pass?.();
  }, [g2Passed, onGateG2Pass]);

  const shuffle = useMemo(
    () =>
      runShuffleFading({
        seed,
        nPaths,
        ampMode,
        kDb: effectiveK,
        nSamples,
        thresholdDb,
      }),
    [seed, nPaths, ampMode, effectiveK, nSamples, thresholdDb],
  );

  const spatial = useMemo(
    () =>
      runSpatialScan({
        seed,
        nPaths,
        ampMode,
        kDb: effectiveK,
        lengthLambda: 16,
        samplesPerLambda: 24,
        dipThresholdDb: -10,
      }),
    [seed, nPaths, ampMode, effectiveK],
  );

  const margin1Pct = useMemo(() => fadeMarginDb(0.01, effectiveK), [effectiveK]);
  const margin10Pct = useMemo(() => fadeMarginDb(0.10, effectiveK), [effectiveK]);
  const lambdaM = C0 / (freqMhz * 1e6);

  // Histogram bins for envelope r in [0, 3.0]
  const hist = useMemo(() => {
    const nBins = 24;
    const rMax = 3.0;
    const dr = rMax / nBins;
    const counts = new Array<number>(nBins).fill(0);
    for (const r of shuffle.envelopes) {
      const idx = Math.floor(r / dr);
      if (idx >= 0 && idx < nBins) counts[idx]++;
    }
    const dens = counts.map((c) => c / (shuffle.envelopes.length * dr));
    const theoryPts: Array<{ r: number; p: number }> = [];
    let maxP = 0.01;
    for (let i = 0; i <= 120; i++) {
      const r = (rMax * i) / 120;
      const p = ricianPdf(r, effectiveK, 1);
      theoryPts.push({ r, p });
      if (p > maxP) maxP = p;
    }
    for (const d of dens) if (d > maxP) maxP = d;
    return { dens, dr, rMax, theoryPts, maxP };
  }, [shuffle.envelopes, effectiveK]);

  // Empirical power CDF on [-40, +10] dB
  const cdfCurve = useMemo(() => {
    const sorted = [...shuffle.powersDb].sort((a, b) => a - b);
    const n = sorted.length;
    const empPts: Array<{ db: number; p: number }> = [];
    const thPts: Array<{ db: number; p: number }> = [];
    for (let db = -40; db <= 10; db += 1) {
      // binary search count < db
      let lo = 0;
      let hi = n;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (sorted[mid] < db) lo = mid + 1;
        else hi = mid;
      }
      empPts.push({ db, p: Math.max(1e-4, lo / n) });
      thPts.push({ db, p: Math.max(1e-4, ricianPowerCdfDb(db, effectiveK)) });
    }
    return { empPts, thPts };
  }, [shuffle.powersDb, effectiveK]);

  // Phasor chain SVG coordinates (range [-2.2, 2.2])
  const pSize = 276;
  const pMid = pSize / 2;
  const pScale = 56;

  return (
    <MathProse>
    <div id="sandbox-S2" className="sbx">
      <div className="sbx-head">
        <div>
          <div className="sbx-kicker">S2 · 随机相量链与小尺度衰落统计 · ↩ 5.3 相量的舞蹈</div>
          <div className="sbx-title">中心极限定理如何从随机箭头长出瑞利 / 莱斯曲线</div>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="sbx-badge">样本 {nSamples} 次 · 种子 #{seed} · K-S = {shuffle.ksEnvelope.toFixed(3)}</span>
          <button type="button" className="btn btn-sm" onClick={() => setSeed((s) => s + 1)}>
            <RefreshCw size={13} /> 重新洗牌 / 换一组
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => {
              onWriteFadeMargin?.(
                margin1Pct,
                `多径衰落余量（1% 中断, ${isRayleigh ? '瑞利' : `莱斯 K=${kDb} dB`}）`,
                'ch12.S2 (channel/fading)',
              );
              setWroteFlash(true);
              setTimeout(() => setWroteFlash(false), 1800);
            }}
          >
            {wroteFlash ? <><CheckCircle2 size={13} /> 已写入瀑布图</> : '1% 衰落余量写入瀑布图'}
          </button>
        </div>
      </div>

      <div className="ch12-s2-grid" style={{ padding: 14 }}>
        {/* Left: Phasor Chain & Complex Endpoint Cloud */}
        <div className="card" style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>复平面随机相量链 & 端点散点云</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--c-amp)' }}>
              |h| = {shuffle.lastChain.env.toFixed(2)} ({shuffle.lastChain.powerDb.toFixed(1)} dB)
            </span>
          </div>

          <svg viewBox={`0 0 ${pSize} ${pSize}`} style={{ width: '100%', maxWidth: 310, margin: '0 auto', display: 'block', background: 'var(--c-surface-2)', borderRadius: 8, border: '1px solid var(--c-line)' }} role="img" aria-label="随机相量链与复平面高斯云">
            {/* Axes & unit circle */}
            <line x1="12" y1={pMid} x2={pSize - 12} y2={pMid} stroke="var(--c-line)" />
            <line x1={pMid} y1="12" x2={pMid} y2={pSize - 12} stroke="var(--c-line)" />
            <circle cx={pMid} cy={pMid} r={pScale} fill="none" stroke="var(--c-line)" strokeDasharray="4 4" />
            <circle cx={pMid} cy={pMid} r={pScale * 0.316} fill="none" stroke="var(--c-warn)" strokeOpacity="0.45" strokeDasharray="2 3" />
            <text x={pMid + pScale * 0.316 + 3} y={pMid + 11} fontSize="8.5" fontFamily="var(--font-mono)" fill="var(--c-warn)">−10 dB 圈</text>

            {/* Endpoint cloud (2D Gaussian) */}
            {shuffle.cloudRe.map((re, i) => (
              <circle
                key={i}
                cx={pMid + re * pScale}
                cy={pMid - shuffle.cloudIm[i] * pScale}
                r="1.7"
                fill="var(--c-beam)"
                fillOpacity="0.28"
              />
            ))}

            {/* Last phasor chain steps */}
            {shuffle.lastChain.steps.map((st, idx) => {
              const prevX = idx === 0 ? pMid : pMid + shuffle.lastChain.steps[idx - 1].re * pScale;
              const prevY = idx === 0 ? pMid : pMid - shuffle.lastChain.steps[idx - 1].im * pScale;
              const curX = pMid + st.re * pScale;
              const curY = pMid - st.im * pScale;
              return (
                <line
                  key={idx}
                  x1={prevX}
                  y1={prevY}
                  x2={curX}
                  y2={curY}
                  stroke={st.isLos ? 'var(--c-geom)' : 'var(--c-phase)'}
                  strokeWidth={st.isLos ? 3 : 1.5}
                />
              );
            })}

            {/* Resultant vector (--c-amp thick arrow) */}
            <line
              x1={pMid}
              y1={pMid}
              x2={pMid + shuffle.lastChain.hRe * pScale}
              y2={pMid - shuffle.lastChain.hIm * pScale}
              stroke="var(--c-amp)"
              strokeWidth="2.8"
            />
            <circle
              cx={pMid + shuffle.lastChain.hRe * pScale}
              cy={pMid - shuffle.lastChain.hIm * pScale}
              r="4.2"
              fill="var(--c-amp)"
              stroke="var(--c-surface)"
              strokeWidth="1.4"
            />
          </svg>

          {/* Controls */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ fontSize: '0.76rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>多径数 N</span>
                <strong style={{ fontFamily: 'var(--font-mono)' }}>{nPaths} 条路径</strong>
              </div>
              <input type="range" min={1} max={64} step={1} value={nPaths} onChange={(e) => setNPaths(Number(e.target.value))} style={{ width: '100%' }} />
              <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                {[1, 2, 4, 8, 32].map((n) => (
                  <button key={n} type="button" className={`btn btn-sm ${nPaths === n ? 'btn-primary' : ''}`} onClick={() => setNPaths(n)}>
                    N={n}
                  </button>
                ))}
              </div>
            </label>

            <label style={{ fontSize: '0.76rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>莱斯因子 K（直射 / 散射功率比）</span>
                <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--c-geom)' }}>
                  {isRayleigh ? '−∞ dB（纯瑞利）' : `${kDb} dB`}
                </strong>
              </div>
              <input type="range" min={-20} max={20} step={1} value={kDb <= -20 ? -20 : kDb} onChange={(e) => setKDb(Number(e.target.value) <= -20 ? -100 : Number(e.target.value))} style={{ width: '100%' }} />
              <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                {[
                  { label: '瑞利 (−∞)', val: -100 },
                  { label: '0 dB', val: 0 },
                  { label: '6 dB', val: 6 },
                  { label: '10 dB', val: 10 },
                ].map((opt) => (
                  <button key={opt.label} type="button" className={`btn btn-sm ${(isRayleigh && opt.val < -50) || kDb === opt.val ? 'btn-primary' : ''}`} onClick={() => setKDb(opt.val)}>
                    {opt.label}
                  </button>
                ))}
              </div>
            </label>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 4 }}>
                {(['equal', 'exponential', 'random'] as AmpDistMode[]).map((m) => (
                  <button key={m} type="button" className={`btn btn-sm ${ampMode === m ? 'btn-primary' : ''}`} onClick={() => setAmpMode(m)}>
                    {m === 'equal' ? '等幅' : m === 'exponential' ? '指数衰减' : '随机幅度'}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button type="button" className={`btn btn-sm ${mode === 'shuffle' ? 'btn-primary' : ''}`} onClick={() => setMode('shuffle')}>
                  洗牌统计
                </button>
                <button type="button" className={`btn btn-sm ${mode === 'spatial' ? 'btn-primary' : ''}`} onClick={() => setMode('spatial')}>
                  空间扫描
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Envelope Histogram + Log-Y Power CDF */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Top-right: Envelope Histogram + Theory PDF */}
          <div className="card" style={{ padding: '10px 12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                包络 |h| 样本直方图 vs {isRayleigh ? '瑞利理论密度' : `莱斯理论密度 (K=${kDb} dB)`}
              </span>
              <span style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: 'var(--c-ink-3)' }}>
                均值/RMS = {shuffle.meanEnvOverRms.toFixed(3)}（瑞利 0.886）
              </span>
            </div>
            <svg viewBox="0 0 420 142" style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="包络直方图与理论密度">
              <line x1="36" y1="118" x2="404" y2="118" stroke="var(--c-line)" />
              <line x1="36" y1="12" x2="36" y2="118" stroke="var(--c-line)" />
              {hist.dens.map((d, i) => {
                const bw = 368 / hist.dens.length;
                const h = (d / hist.maxP) * 100;
                return (
                  <rect
                    key={i}
                    x={36 + i * bw + 1}
                    y={118 - h}
                    width={bw - 2}
                    height={h}
                    fill="var(--c-beam)"
                    fillOpacity="0.32"
                    stroke="var(--c-beam)"
                    strokeWidth="0.6"
                  />
                );
              })}
              {/* Theory PDF overlay */}
              <path
                d={hist.theoryPts
                  .map((pt, i) => {
                    const x = 36 + (pt.r / hist.rMax) * 368;
                    const y = 118 - (pt.p / hist.maxP) * 100;
                    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="var(--c-ink)"
                strokeWidth="1.9"
              />
              {[0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0].map((r) => (
                <text key={r} x={36 + (r / 3) * 368} y="132" textAnchor="middle" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">
                  {r.toFixed(1)}
                </text>
              ))}
              <text x="404" y="22" textAnchor="end" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-ink-2)">
                样本 {nSamples} · K-S = {shuffle.ksEnvelope.toFixed(3)}
              </text>
            </svg>
          </div>

          {/* Bottom-right: Power CDF (Log-Y) with draggable threshold */}
          <div className="card" style={{ padding: '10px 12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                功率累积分布 P(γ &lt; γ₀)（对数纵轴 · 拖动门限读衰落余量）
              </span>
              <span style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: 'var(--c-warn)' }}>
                门限 {thresholdDb.toFixed(1)} dB → 样本 {(shuffle.sampleProbBelow * 100).toFixed(2)}% / 理论 {(shuffle.theoryProbBelow * 100).toFixed(2)}%
              </span>
            </div>

            <svg viewBox="0 0 420 156" style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="功率累积分布曲线与门限读数">
              {/* Log Y grid: 1e-4 to 1 */}
              {[1, 0.1, 0.01, 0.001, 0.0001].map((p) => {
                const y = 14 + ((-Math.log10(p)) / 4) * 116;
                return (
                  <g key={p}>
                    <line x1="42" y1={y} x2="404" y2={y} stroke="var(--c-line)" strokeDasharray="3 4" />
                    <text x="37" y={y + 3.5} textAnchor="end" fontSize="9" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">
                      {p === 1 ? '100%' : p === 0.1 ? '10%' : p === 0.01 ? '1%' : p === 0.001 ? '0.1%' : '0.01%'}
                    </text>
                  </g>
                );
              })}

              {/* X grid: -40 to +10 dB */}
              {[-40, -30, -20, -10, 0, 10].map((db) => {
                const x = 42 + ((db + 40) / 50) * 362;
                return (
                  <g key={db}>
                    <line x1={x} y1="14" x2={x} y2="130" stroke="var(--c-line)" strokeOpacity="0.6" />
                    <text x={x} y="145" textAnchor="middle" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">
                      {db} dB
                    </text>
                  </g>
                );
              })}

              {/* Sample empirical CDF (--c-beam) */}
              <path
                d={cdfCurve.empPts
                  .map((pt, i) => {
                    const x = 42 + ((pt.db + 40) / 50) * 362;
                    const y = 14 + ((-Math.log10(Math.max(1e-4, pt.p))) / 4) * 116;
                    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="var(--c-beam)"
                strokeWidth="2.2"
              />

              {/* Theoretical CDF (--c-ink) */}
              <path
                d={cdfCurve.thPts
                  .map((pt, i) => {
                    const x = 42 + ((pt.db + 40) / 50) * 362;
                    const y = 14 + ((-Math.log10(Math.max(1e-4, pt.p))) / 4) * 116;
                    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="var(--c-ink)"
                strokeWidth="1.4"
                strokeDasharray="4 3"
              />

              {/* Threshold vertical line */}
              {(() => {
                const tx = 42 + ((thresholdDb + 40) / 50) * 362;
                const ty = 14 + ((-Math.log10(Math.max(1e-4, shuffle.theoryProbBelow))) / 4) * 116;
                return (
                  <g>
                    <line x1={tx} y1="14" x2={tx} y2="130" stroke="var(--c-warn)" strokeWidth="1.8" />
                    <circle cx={tx} cy={ty} r="4.5" fill="var(--c-warn)" stroke="var(--c-surface)" strokeWidth="1.5" />
                  </g>
                );
              })()}
            </svg>

            <label style={{ display: 'block', fontSize: '0.76rem', marginTop: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>衰落门限（相对平均功率，拖动至 −20 dB 完成交互预测 G2）</span>
                <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--c-warn)' }}>{thresholdDb.toFixed(1)} dB</strong>
              </div>
              <input type="range" min={-35} max={0} step={0.5} value={thresholdDb} onChange={(e) => setThresholdDb(Number(e.target.value))} style={{ width: '100%' }} />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginTop: 6 }}>
              <div style={{ padding: '6px 8px', background: 'var(--c-surface-2)', borderRadius: 6 }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--c-ink-3)' }}>衰落余量（10% 中断）</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.88rem' }}>{margin10Pct.toFixed(2)} dB</div>
              </div>
              <div style={{ padding: '6px 8px', background: 'var(--c-surface-2)', borderRadius: 6 }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--c-ink-3)' }}>衰落余量（1% 中断）</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.88rem', color: 'var(--c-warn)' }}>{margin1Pct.toFixed(2)} dB</div>
              </div>
              <div style={{ padding: '6px 8px', background: 'var(--c-surface-2)', borderRadius: 6 }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--c-ink-3)' }}>功率中位数（相对均值）</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.88rem' }}>{shuffle.medianPowerDb.toFixed(2)} dB</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom: Spatial Scan Strip (shows ~lambda/2 deep fades in cm/mm) */}
      <div style={{ padding: '0 14px 14px' }}>
        <div className="card" style={{ padding: '10px 12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>
              空间扫描（接收机沿直线移动 16 λ）：深谷平均间距 ≈{' '}
              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--c-beam)' }}>
                {spatial.avgDipSpacingLambda > 0 ? `${spatial.avgDipSpacingLambda.toFixed(2)} λ（${(spatial.avgDipSpacingLambda * lambdaM * 100).toFixed(1)} cm）` : '无 −10 dB 深谷'}
              </span>
            </span>
            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <span style={{ fontSize: '0.73rem', color: 'var(--c-ink-3)' }}>物理尺度换算：</span>
              {[900, 3500, 28000].map((f) => (
                <button key={f} type="button" className={`btn btn-sm ${freqMhz === f ? 'btn-primary' : ''}`} onClick={() => setFreqMhz(f)}>
                  {f >= 1000 ? `${f / 1000} GHz (λ/2=${((C0 / (f * 1e6)) * 50).toFixed(1)} cm)` : `900 MHz (λ/2=16.7 cm)`}
                </button>
              ))}
            </div>
          </div>

          <svg viewBox="0 0 780 96" style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="空间扫描快衰落曲线">
            {[-30, -20, -10, 0].map((db) => {
              const y = 10 + ((8 - db) / 42) * 70;
              return (
                <g key={db}>
                  <line x1="36" y1={y} x2="768" y2={y} stroke={db === -10 ? 'var(--c-warn)' : 'var(--c-line)'} strokeDasharray="3 4" strokeOpacity={db === -10 ? 0.65 : 0.8} />
                  <text x="32" y={y + 3} textAnchor="end" fontSize="8.5" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">{db}</text>
                </g>
              );
            })}
            <path
              d={spatial.xLambda
                .map((xL, i) => {
                  const x = 36 + (xL / 16) * 732;
                  const y = 10 + ((8 - Math.max(-34, Math.min(8, spatial.powerDb[i]))) / 42) * 70;
                  return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ')}
              fill="none"
              stroke="var(--c-beam)"
              strokeWidth="1.5"
            />
            <text x="402" y="92" textAnchor="middle" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">
              位置 x（0 – 16 λ = {(16 * lambdaM).toFixed(2)} m，种子 #{seed}）
            </text>
          </svg>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
