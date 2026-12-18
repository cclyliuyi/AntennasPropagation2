import { useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  MimoChannelMode,
  losOptimalSpacingM,
  mimoCapacityFromH,
  simulateErgodicCapacity,
} from '../../kernel/mimo/index.ts';
import { cmatGet } from '../../kernel/core/linalg.ts';
import { ReconcileCard } from './ReconcileCard.tsx';
import { MathProse } from '../RichText.tsx';
import { HardwareSpecimenStrip } from '../HardwareSpecimenStrip.tsx';
import { SANDBOX_HARDWARE } from '../../data/hardwareRealismCatalog.ts';

export interface S1Preset {
  nt?: number;
  nr?: number;
  mode?: MimoChannelMode;
  kDb?: number;
  snrDb?: number;
  losSpacingM?: number;
  nRealizations?: number;
  phaseDeg?: number;
  _nonce?: number;
}

interface S1MimoPipesProps {
  preset?: S1Preset | null;
  onSnapshot?: (value: S1Preset) => void;
  phase?: number;
  onPhase?: (v: number) => void;
}

const MODE_LABELS: Array<{ id: MimoChannelMode; label: string; desc: string }> = [
  { id: 'phase', label: '接着交换消息', desc: '四条路径等幅，只改 B 到端口 2 的相位' },
  { id: 'identity', label: '单位阵 I', desc: '满秩等粗管道' },
  { id: 'ones', label: '全 1 矩阵', desc: '秩亏 · 仅 1 条管' },
  { id: 'rician', label: '瑞利 / 莱斯', desc: '散射随机信道' },
  { id: 'los_geom', label: '视距正交几何', desc: '60 GHz · 100 m' },
];

const SEED = 20261201;

export function S1MimoPipes({ preset, phase = 0, onPhase, onSnapshot }: S1MimoPipesProps) {
  const [nt, setNt] = useState(2);
  const [nr, setNr] = useState(2);
  const [mode, setMode] = useState<MimoChannelMode>('phase');
  const [kDb, setKDb] = useState(-50); // <= -50 => pure Rayleigh
  const [snrDb, setSnrDb] = useState(20);
  const [nRealizations, setNRealizations] = useState(500);
  const [losSpacingM, setLosSpacingM] = useState(0.5);

  useEffect(() => {
    if (!preset) return;
    if (preset.losSpacingM !== undefined) setLosSpacingM(preset.losSpacingM);
    if (preset.nRealizations !== undefined) setNRealizations(preset.nRealizations);
    if (preset.mode && preset.mode === 'phase') { setNt(2); setNr(2); }
    if (preset.nt !== undefined) setNt(preset.nt);
    if (preset.nr !== undefined) setNr(preset.nr);
    if (preset.mode !== undefined) setMode(preset.mode);
    if (preset.kDb !== undefined) setKDb(preset.kDb);
    if (preset.snrDb !== undefined) setSnrDb(preset.snrDb);
  }, [preset]);

  useEffect(() => {
    onSnapshot?.({ nt, nr, mode, kDb, snrDb, losSpacingM, nRealizations, phaseDeg: phase });
  }, [nt, nr, mode, kDb, snrDb, losSpacingM, nRealizations, phase, onSnapshot]);

  const optimalLosD = useMemo(() => losOptimalSpacingM(0.005, 100, Math.min(nt, nr)), [nt, nr]);

  const ergodic = useMemo(
    () =>
      simulateErgodicCapacity({
        nt,
        nr,
        snrDb,
        mode,
        phaseDeg: phase,
        kDb,
        nRealizations,
        seed: SEED,
        dtM: losSpacingM,
        drM: losSpacingM,
        rangeM: 100,
        lambdaM: 0.005,
      }),
    [nt, nr, snrDb, mode, kDb, nRealizations, losSpacingM, phase],
  );

  // Run dual SVD + Determinant calculation on the representative channel sample H
  const sampleDiag = useMemo(() => mimoCapacityFromH(ergodic.sampleH, snrDb), [ergodic.sampleH, snrDb]);

  // Capacity-vs-SNR curve (0..35 dB) for active config vs SISO 1x1 reference
  const snrCurve = useMemo(() => {
    const snrs = [-10, -5, 0, 5, 10, 15, 20, 25, 30, 35];
    return snrs.map((s) => {
      const rho = Math.pow(10, s / 10);
      const siso = Math.log2(1 + rho);
      // Use sample H eigen-channels (or exact ergodic for small sample) for smooth slope comparison
      const cur = mimoCapacityFromH(ergodic.sampleH, s).capacityBpsHz;
      return { snr: s, siso, cur };
    });
  }, [ergodic.sampleH]);

  const sMax = sampleDiag.singularValues[0] || 1;
  const detDiff = Math.abs(sampleDiag.capacityBpsHz - sampleDiag.capacityDetBpsHz);
  const isDeterministic = mode === 'phase' || mode === 'identity' || mode === 'ones' || mode === 'los_geom';

  return (
    <MathProse>
    <div className="sb wide" id="sb-s1">
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">S1</span>
          <span className="sb-title">MIMO 信道实验　每个模态能传多少信息？</span>
        </div>
        <div className="sb-h-r">
          {!isDeterministic && (
            <span className="seed-badge">
              {ergodic.nRealizations} 次实现 · 种子 {ergodic.seed}
            </span>
          )}
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setNt(2);
              setNr(2);
              setMode('phase'); onPhase?.(0); setNRealizations(500);
              setKDb(-50);
              setSnrDb(20);
              setLosSpacingM(0.5);
            }}
          >
            <RotateCcw size={13} />
            重置
          </button>
        </div>
      </div>

      <HardwareSpecimenStrip
        specimen={SANDBOX_HARDWARE.S1MimoPipes}
        variant="sandbox"
        liveStatus={`${nt}×${nr} MIMO 端口配置 · 平均信噪比 ${snrDb} dB · ${mode === 'rician' ? `莱斯 K = ${kDb} dB` : MODE_LABELS.find(m => m.id === mode)?.desc}`}
      />

      <div className="e8-action">
        {mode === 'phase' ? <>
          <strong>还是刚才那两条消息。把信噪比从 20 dB 调低，弱的一路还能贡献多少？</strong>
          <div className="e8-row">
            {[0,5,90,180].map(d => <button type="button" key={d} aria-pressed={phase === d}
              onClick={() => onPhase?.(d)}>{d}°</button>)}
            <input type="range" min={0} max={180} value={phase} aria-label="信道相位" onChange={e=>onPhase?.(+e.target.value)}/>
            <b>φ = {phase}°</b>
          </div>
          <output>第二路 σ₂ = {sampleDiag.singularValues[1].toFixed(4)}，贡献 {sampleDiag.pipeCapacities[1].toFixed(3)} bit/s/Hz。在 {snrDb} dB 下，{sampleDiag.singularValues[1] < 1e-7
            ? '两路输入只能读到同一个和。'
            : sampleDiag.pipeCapacities[1] < 1 ? '能列出两个独立方程，第二路仍达不到 1 bit/s/Hz。'
            : '第二路也达到 1 bit/s/Hz。'}四格幅度都没变，观察下方方格内的相位箭头。</output>
        </> : <span>留意归一化。单位阵和全 1 阵的总能量不同。要单独比较相位，请切回「接着交换消息」。视距几何模式可试最优间距，直达波也能带来可分辨的相位差。</span>}
      </div>

      {/* Controls */}
      <div className="sb-ctrl" style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>发射 Nₜ</span>
          {[1, 2, 3, 4].map((v) => (
            <button
              key={v}
              type="button"
              className={`ibtn sm${nt === v ? ' on' : ''}`}
              style={{ minWidth: 28, padding: '0 8px' }}
              onClick={() => { if (mode === 'phase' && v !== 2) setMode('rician'); setNt(v); }}
            >
              {v}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>接收 Nᵣ</span>
          {[1, 2, 3, 4].map((v) => (
            <button
              key={v}
              type="button"
              className={`ibtn sm${nr === v ? ' on' : ''}`}
              style={{ minWidth: 28, padding: '0 8px' }}
              onClick={() => { if (mode === 'phase' && v !== 2) setMode('rician'); setNr(v); }}
            >
              {v}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
          {MODE_LABELS.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`ibtn sm${mode === m.id ? ' on' : ''}`}
              onClick={() => { if (m.id === 'phase') { setNt(2); setNr(2); } setMode(m.id); }}
              title={m.desc}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div
        className="sb-ctrl"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: 14,
          borderTop: 'none',
          paddingTop: 0,
        }}
      >
        <label className="ctrl-item">
          <div className="ctrl-top" data-no-math="true">
            <span>信噪比 ρ (SNR)</span>
            <span className="num">{snrDb} dB</span>
          </div>
          <input
            type="range"
            min={-10}
            max={35}
            step={1}
            value={snrDb}
            onChange={(e) => setSnrDb(Number(e.target.value))}
          />
        </label>

        {mode === 'rician' && (
          <label className="ctrl-item">
            <div className="ctrl-top" data-no-math="true">
              <span>莱斯 K 因子（−50 dB = 纯瑞利）</span>
              <span className="num">{kDb <= -50 ? '纯瑞利 (K=0)' : `${kDb} dB`}</span>
            </div>
            <input
              type="range"
              min={-50}
              max={30}
              step={2}
              value={kDb}
              onChange={(e) => setKDb(Number(e.target.value))}
            />
          </label>
        )}

        {mode === 'los_geom' && (
          <label className="ctrl-item">
            <div className="ctrl-top" data-no-math="true">
              <span>视距天线间距 d (最优 {optimalLosD.toFixed(2)} m)</span>
              <span className="num">{losSpacingM.toFixed(2)} m</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={1.0}
              step={0.02}
              value={losSpacingM}
              onChange={(e) => setLosSpacingM(Number(e.target.value))}
            />
          </label>
        )}

        {mode === 'rician' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>蒙特卡洛抽样</span>
            {[400, 500, 1000].map((n) => (
              <button
                key={n}
                type="button"
                className={`ibtn sm${nRealizations === n ? ' on' : ''}`}
                onClick={() => setNRealizations(n)}
              >
                {n} 次
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Visual Grid */}
      <div className="sb-b">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: 16,
          }}
        >
          {/* Left: Parallel Eigen-Channel Pipes SVG */}
          <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>
                各路相对强度（按 σᵢ² 示意）
              </span>
              <span className="num" style={{ fontSize: 11.5, color: 'var(--c-ink3)' }}>
                相对阈值 10⁻³ 下的秩 {sampleDiag.rank} / {Math.min(nt, nr)}
              </span>
            </div>

            <svg viewBox="0 0 360 190" style={{ width: '100%', height: 'auto', display: 'block' }}>
              {/* Left Tx array */}
              <text x="20" y="16" fontSize="10.5" fill="var(--c-ink3)" fontFamily="var(--font-sans)">
                发射端 V ({nt})
              </text>
              {Array.from({ length: nt }, (_, i) => {
                const y = 34 + ((i + 0.5) * 140) / nt;
                return (
                  <g key={`tx-${i}`}>
                    <line x1="26" y1={y - 10} x2="26" y2={y + 10} stroke="var(--c-ink2)" strokeWidth="2.4" strokeLinecap="round" />
                    <circle cx="26" cy={y} r="3" fill="var(--c-beam)" />
                    <text x="10" y={y + 4} fontSize="9.5" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                      T{i + 1}
                    </text>
                  </g>
                );
              })}

              {/* Right Rx array */}
              <text x="292" y="16" fontSize="10.5" fill="var(--c-ink3)" fontFamily="var(--font-sans)">
                接收端 Uᴴ ({nr})
              </text>
              {Array.from({ length: nr }, (_, i) => {
                const y = 34 + ((i + 0.5) * 140) / nr;
                return (
                  <g key={`rx-${i}`}>
                    <line x1="332" y1={y - 10} x2="332" y2={y + 10} stroke="var(--c-ink2)" strokeWidth="2.4" strokeLinecap="round" />
                    <circle cx="332" cy={y} r="3" fill="var(--c-beam)" />
                    <text x="340" y={y + 4} fontSize="9.5" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                      R{i + 1}
                    </text>
                  </g>
                );
              })}

              {/* SVD mixing boxes */}
              <rect x="46" y="28" width="26" height="148" rx="4" fill="var(--c-panel)" stroke="var(--c-rule)" />
              <text x="59" y="106" textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--c-ink2)" fontFamily="var(--font-serif)">
                V
              </text>
              <rect x="288" y="28" width="26" height="148" rx="4" fill="var(--c-panel)" stroke="var(--c-rule)" />
              <text x="301" y="106" textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--c-ink2)" fontFamily="var(--font-serif)">
                Uᴴ
              </text>

              {/* Eigen-channel pipes */}
              {sampleDiag.singularValues.map((sv, idx) => {
                const m = sampleDiag.singularValues.length;
                const y = 38 + ((idx + 0.5) * 130) / m;
                const choked = sv / Math.max(sMax, 1e-12) < 0.05;
                const hPipe = choked ? 2 : Math.max(4, Math.min(26, (sv * sv / Math.max(sMax * sMax, 1e-12)) * 22));
                const capI = sampleDiag.pipeCapacities[idx] ?? 0;
                return (
                  <g key={`pipe-${idx}`}>
                    {choked ? (
                      <line
                        x1="74"
                        y1={y}
                        x2="286"
                        y2={y}
                        stroke="var(--c-approx)"
                        strokeWidth="1.8"
                        strokeDasharray="5 4"
                      />
                    ) : (
                      <rect
                        x="74"
                        y={y - hPipe / 2}
                        width="212"
                        height={hPipe}
                        rx={hPipe / 2}
                        fill="color-mix(in srgb, var(--c-beam) 24%, var(--c-panel))"
                        stroke="var(--c-beam)"
                        strokeWidth="1.4"
                      />
                    )}
                    <text
                      x="180"
                      y={y - hPipe / 2 - 4}
                      textAnchor="middle"
                      fontSize="10"
                      fill={choked ? 'var(--c-approx)' : 'var(--c-ink)'}
                      fontFamily="var(--font-mono)"
                    >
                      {choked
                        ? `σ${idx + 1} = ${sv.toFixed(3)} · ${capI.toFixed(3)} bit/s/Hz`
                        : `σ${idx + 1} = ${sv.toFixed(2)} · ${capI.toFixed(2)} bit/s/Hz`}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Right: |H| heatmap + Capacity vs SNR slope chart */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* |H| matrix + phase arrows */}
            <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)' }}>
                  信道矩阵 H 幅度与相位（样本）
                </span>
                <span className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                  {nr} × {nt} 复矩阵
                </span>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${nt}, minmax(0, 1fr))`,
                  gap: 6,
                }}
              >
                {Array.from({ length: nr * nt }, (_, flat) => {
                  const r = Math.floor(flat / nt);
                  const c = flat % nt;
                  const [re, im] = cmatGet(ergodic.sampleH, r, c);
                  const mag = Math.hypot(re, im);
                  const phDeg = (Math.atan2(im, re) * 180) / Math.PI;
                  const shade = Math.min(0.45, mag * 0.22);
                  return (
                    <div
                      key={`${r}-${c}`}
                      style={{
                        background: `color-mix(in srgb, var(--c-beam) ${Math.round(shade * 100)}%, var(--c-panel))`,
                        border: '1px solid var(--c-rule)',
                        borderRadius: 6,
                        padding: '6px 8px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 4,
                      }}
                    >
                      <span className="num" style={{ fontSize: 11.5, color: 'var(--c-ink)', fontWeight: 500 }}>
                        {mag.toFixed(2)}
                      </span>
                      <svg width="16" height="16" viewBox="-10 -10 20 20" aria-hidden="true">
                        <g transform={`rotate(${-phDeg})`}>
                          <line x1="-6" y1="0" x2="6" y2="0" stroke="var(--c-beam)" strokeWidth="1.6" />
                          <polygon points="7,0 2,-3 2,3" fill="var(--c-beam)" />
                        </g>
                      </svg>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Capacity vs SNR slope chart */}
            <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)' }}>
                  样本容量与信噪比
                </span>
                <span className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                  虚线为单天线
                </span>
              </div>
              <svg viewBox="0 0 320 120" style={{ width: '100%', height: 'auto', display: 'block' }}>
                {(() => {
                  const maxC = Math.max(18, ...snrCurve.map((p) => p.cur)) * 1.08;
                  const xOf = (s: number) => 34 + ((s + 10) / 45) * 272;
                  const yOf = (c: number) => 98 - (c / maxC) * 84;
                  const curPts = snrCurve.map((p) => `${xOf(p.snr).toFixed(1)},${yOf(p.cur).toFixed(1)}`).join(' ');
                  const sisoPts = snrCurve.map((p) => `${xOf(p.snr).toFixed(1)},${yOf(p.siso).toFixed(1)}`).join(' ');
                  const curAtSnr = mimoCapacityFromH(ergodic.sampleH, snrDb).capacityBpsHz;
                  return (
                    <>
                      {[0, 0.5, 1].map((f) => {
                        const y = 98 - f * 84;
                        return (
                          <g key={f}>
                            <line x1="34" y1={y} x2="306" y2={y} stroke="var(--c-rule)" strokeWidth="0.8" />
                            <text x="30" y={y + 3} textAnchor="end" fontSize="9" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                              {(f * maxC).toFixed(0)}
                            </text>
                          </g>
                        );
                      })}
                      {[-10, 0, 10, 20, 30].map((s) => (
                        <text key={s} x={xOf(s)} y="112" textAnchor="middle" fontSize="9" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                          {s} dB
                        </text>
                      ))}
                      <polyline fill="none" stroke="var(--c-ink3)" strokeWidth="1.4" strokeDasharray="4 3" points={sisoPts} />
                      <polyline fill="none" stroke="var(--c-beam)" strokeWidth="2.2" points={curPts} />
                      <circle cx={xOf(Math.max(-5, Math.min(35, snrDb)))} cy={yOf(curAtSnr)} r="4" fill="var(--c-beam)" stroke="var(--c-panel)" strokeWidth="1.5" />
                    </>
                  );
                })()}
              </svg>
            </div>
          </div>
        </div>

        {/* Readout strip + Iron Rule #1 ReconcileCard */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 10,
            marginTop: 14,
          }}
        >
          <div className="ro">
            <div className="ro-k">{isDeterministic ? '信道容量 C' : '各态历经均值容量'}</div>
            <div className="ro-v num" style={{ color: 'var(--c-beam)' }}>
              {ergodic.meanBpsHz.toFixed(2)} <span style={{ fontSize: 11, fontWeight: 400 }}>bit/s/Hz</span>
            </div>
          </div>
          <div className="ro">
            <div className="ro-k">10% 中断容量</div>
            <div className="ro-v num">
              {ergodic.outage10BpsHz.toFixed(2)} <span style={{ fontSize: 11, fontWeight: 400 }}>bit/s/Hz</span>
            </div>
          </div>
          <div className="ro">
            <div className="ro-k">数值秩 / 最大秩</div>
            <div className="ro-v num">
              {sampleDiag.rank} <span style={{ fontSize: 11, fontWeight: 400 }}>/ {Math.min(nt, nr)}</span>
            </div>
          </div>
          <div className="ro">
            <div className="ro-k">条件数 σ₁ / σₘᵢₙ</div>
            <div className="ro-v num">
              {Number.isFinite(sampleDiag.conditionNumber) ? sampleDiag.conditionNumber.toFixed(2) : '∞（秩亏）'}
            </div>
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          <ReconcileCard
            title="容量算法核验（P2：SVD 求和 vs 行列式公式）"
            leftLabel="SVD 本征管道求和 Σ log₂(1 + ρσᵢ²/Nₜ)"
            leftValue={`${sampleDiag.capacityBpsHz.toFixed(6)} bit/s/Hz`}
            leftSub={`奇异值: [${sampleDiag.singularValues.map((v) => v.toFixed(2)).join(', ')}]`}
            rightLabel="行列式闭式 log₂det(I + ρ/Nₜ HHᴴ)"
            rightValue={`${sampleDiag.capacityDetBpsHz.toFixed(6)} bit/s/Hz`}
            rightSub={`样本 H @ ρ = ${snrDb} dB`}
            matches={detDiff < 1e-6}
            deltaText={`|ΔC| = ${detDiff.toExponential(1)}`}
            matchNote="两种完全独立的矩阵算法（单边复 Jacobi SVD 与 LU 高斯消元行列式）在双精度下严丝合缝。"
          />
        </div>
      </div>
    </div>
      </MathProse>
  );
}
