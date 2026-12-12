import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import {
  analyzeCoupledDipoles,
  diversityGainSummary,
  eccFromEmbeddedPatterns,
  eccFromSParams,
  evalEmbeddedPattern,
  kronecker2x2,
  simulateErgodicCapacity,
} from '../../kernel/mimo/index.ts';
import { ReconcileCard } from './ReconcileCard.tsx';
import { MathProse } from '../RichText.tsx';

export interface S2Preset {
  dLambda?: number;
  lossOhm?: number;
  matchMode?: 'conjugate' | '50ohm';
  scattering?: '3d' | '2d';
  _nonce?: number;
}

interface S2CouplingEccBenchProps {
  preset?: S2Preset | null;
  onGateG1Pass?: () => void;
}

const SEED = 20261202;
const FREQ_REF_GHZ = 3.5; // C0 / 3.5 GHz = 85.655 mm

export function S2CouplingEccBench({ preset, onGateG1Pass }: S2CouplingEccBenchProps) {
  const [dLambda, setDLambda] = useState(0.5);
  const [lossOhm, setLossOhm] = useState(0);
  const [matchMode, setMatchMode] = useState<'conjugate' | '50ohm'>('conjugate');
  const [scattering, setScattering] = useState<'3d' | '2d'>('3d');

  useEffect(() => {
    if (!preset) return;
    if (preset.dLambda !== undefined) setDLambda(preset.dLambda);
    if (preset.lossOhm !== undefined) setLossOhm(preset.lossOhm);
    if (preset.matchMode !== undefined) setMatchMode(preset.matchMode);
    if (preset.scattering !== undefined) setScattering(preset.scattering);
  }, [preset]);

  // Gate G1 verification inside useEffect (NEVER during render)
  useEffect(() => {
    if (
      onGateG1Pass &&
      lossOhm === 0 &&
      matchMode === 'conjugate' &&
      dLambda >= 0.195 &&
      dLambda <= 0.215
    ) {
      onGateG1Pass();
    }
  }, [dLambda, lossOhm, matchMode, onGateG1Pass]);

  // Core physics evaluation for current spacing & loss
  const analysis = useMemo(() => {
    const coupled = analyzeCoupledDipoles({ dLambda, lossOhm, matchMode });
    const eccPat = eccFromEmbeddedPatterns(coupled, { nTheta: 40, nPhi: 90, scattering });
    const eccS = eccFromSParams(coupled.s11, coupled.s21, coupled.s21, coupled.s11);

    // 2x2 Kronecker correlated ergodic capacity at SNR = 20 dB (seeded)
    const rr = kronecker2x2(eccPat.rhoC);
    const mimoCap = simulateErgodicCapacity({
      nt: 2,
      nr: 2,
      snrDb: 20,
      mode: 'rician',
      kDb: -50,
      nRealizations: 300,
      seed: SEED,
      rr,
      efficiencyScale: coupled.etaTotalExact,
    });

    const divSc = diversityGainSummary({
      pOut: 0.01,
      scheme: 'sc',
      rhoE: eccPat.ecc,
      efficiency: coupled.etaTotalExact,
    });
    const divMrc = diversityGainSummary({
      pOut: 0.01,
      scheme: 'mrc',
      rhoE: eccPat.ecc,
      efficiency: coupled.etaTotalExact,
    });

    // Embedded 2D H-plane patterns (theta = 90 deg, phi in 0..360) for both ports
    const polarPts: Array<{ deg: number; f1: number; f2: number }> = [];
    let maxF = 1e-12;
    const raw1: number[] = [];
    const raw2: number[] = [];
    for (let deg = 0; deg < 360; deg += 4) {
      const phi = (deg * Math.PI) / 180;
      const p1 = evalEmbeddedPattern(coupled.embeddedCurrentsPort1, dLambda, Math.PI / 2, phi);
      const p2 = evalEmbeddedPattern(coupled.embeddedCurrentsPort2, dLambda, Math.PI / 2, phi);
      const m1 = Math.hypot(p1.re, p1.im);
      const m2 = Math.hypot(p2.re, p2.im);
      raw1.push(m1);
      raw2.push(m2);
      if (m1 > maxF) maxF = m1;
      if (m2 > maxF) maxF = m2;
    }
    for (let i = 0; i < raw1.length; i++) {
      polarPts.push({ deg: i * 4, f1: raw1[i] / maxF, f2: raw2[i] / maxF });
    }

    return { coupled, eccPat, eccS, mimoCap, divSc, divMrc, polarPts };
  }, [dLambda, lossOhm, matchMode, scattering]);

  // Precomputed sweep curve over d/lambda in [0.04, 0.80] for current lossOhm & matchMode
  const sweepData = useMemo(() => {
    const ds = [0.04, 0.06, 0.08, 0.1, 0.12, 0.15, 0.18, 0.2, 0.25, 0.3, 0.35, 0.4, 0.5, 0.65, 0.8];
    return ds.map((d) => {
      const st = analyzeCoupledDipoles({ dLambda: d, lossOhm, matchMode });
      const ep = eccFromEmbeddedPatterns(st, { nTheta: 24, nPhi: 48, scattering });
      return { d, eta: st.etaTotalExact, ecc: ep.ecc };
    });
  }, [lossOhm, matchMode, scattering]);

  const eccDiff = Math.abs(analysis.eccS.ecc - analysis.eccPat.ecc);
  const eccMatches = eccDiff < 0.015;
  const spacingMm = dLambda * (299.792458 / FREQ_REF_GHZ);

  const cx = 104;
  const cy = 96;
  const pRad = 70;
  const buildPath = (key: 'f1' | 'f2') =>
    analysis.polarPts
      .map((p, i) => {
        const rad = ((p.deg - 90) * Math.PI) / 180;
        const x = cx + pRad * p[key] * Math.cos(rad);
        const y = cy + pRad * p[key] * Math.sin(rad);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ') + ' Z';

  return (
    <MathProse>
    <div className="sb wide" id="sb-s2">
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">S2</span>
          <span className="sb-title">双振子互耦、效率与 ECC 实验台（Carter 感应电动势 · 核验 M3）</span>
        </div>
        <div className="sb-h-r">
          <span className="seed-badge">
            {analysis.mimoCap.nRealizations} 次实现 · 种子 {analysis.mimoCap.seed}
          </span>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setDLambda(0.5);
              setLossOhm(0);
              setMatchMode('conjugate');
              setScattering('3d');
            }}
          >
            <RotateCcw size={13} />
            重置
          </button>
        </div>
      </div>

      {/* Controls */}
      <div
        className="sb-ctrl"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}
      >
        <label className="ctrl-item">
          <div className="ctrl-top">
            <span>天线间距 d / λ（3.5 GHz 下 {spacingMm.toFixed(1)} mm）</span>
            <span className="num">{dLambda.toFixed(3)}λ</span>
          </div>
          <input
            type="range"
            min={0.03}
            max={0.8}
            step={0.005}
            value={dLambda}
            onChange={(e) => setDLambda(Number(e.target.value))}
          />
        </label>

        <label className="ctrl-item">
          <div className="ctrl-top">
            <span>串联欧姆损耗 R_loss（A2 / M3 开关）</span>
            <span className="num" style={{ color: lossOhm > 0 ? 'var(--c-warn)' : 'var(--c-ink)' }}>
              {lossOhm} Ω
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={60}
            step={5}
            value={lossOhm}
            onChange={(e) => setLossOhm(Number(e.target.value))}
          />
        </label>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <button
            type="button"
            className={`ibtn sm${lossOhm === 30 && Math.abs(dLambda - 0.1) < 0.01 ? ' on' : ''}`}
            style={{ borderColor: 'var(--c-warn)', color: lossOhm === 30 ? '#fff' : 'var(--c-warn)', background: lossOhm === 30 ? 'var(--c-warn)' : 'transparent' }}
            onClick={() => {
              setDLambda(0.1);
              setLossOhm(30);
              setMatchMode('conjugate');
              setScattering('3d');
            }}
          >
            <AlertTriangle size={12} />
            一键复现 M3（0.1λ + 30 Ω）
          </button>
          <button
            type="button"
            className={`ibtn sm${matchMode === 'conjugate' ? ' on' : ''}`}
            onClick={() => setMatchMode('conjugate')}
          >
            共轭匹配
          </button>
          <button
            type="button"
            className={`ibtn sm${matchMode === '50ohm' ? ' on' : ''}`}
            onClick={() => setMatchMode('50ohm')}
          >
            50 Ω 直连
          </button>
          <button
            type="button"
            className={`ibtn sm${scattering === '3d' ? ' on' : ''}`}
            onClick={() => setScattering('3d')}
          >
            3D 来波
          </button>
          <button
            type="button"
            className={`ibtn sm${scattering === '2d' ? ' on' : ''}`}
            onClick={() => setScattering('2d')}
          >
            2D 水平面
          </button>
        </div>
      </div>

      {/* Main Visual Area */}
      <div className="sb-b">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 14,
          }}
        >
          {/* Left: Embedded Patterns Polar Plot */}
          <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)' }}>
                嵌入式 H 面方向图（端口 1 蓝 · 端口 2 紫）
              </span>
              <span className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                |F₁|, |F₂|
              </span>
            </div>
            <svg viewBox="0 0 208 192" style={{ width: '100%', maxHeight: 205, display: 'block', margin: '0 auto' }}>
              {[0.33, 0.66, 1].map((f) => (
                <circle
                  key={f}
                  cx={cx}
                  cy={cy}
                  r={pRad * f}
                  fill="none"
                  stroke="var(--c-rule)"
                  strokeWidth="0.9"
                  strokeDasharray={f < 1 ? '2 3' : undefined}
                />
              ))}
              <line x1={cx - pRad - 8} y1={cy} x2={cx + pRad + 8} y2={cy} stroke="var(--c-rule)" strokeWidth="0.8" />
              <line x1={cx} y1={cy - pRad - 8} x2={cx} y2={cy + pRad + 8} stroke="var(--c-rule)" strokeWidth="0.8" />
              <path
                d={buildPath('f2')}
                fill="color-mix(in srgb, var(--c-phase) 12%, transparent)"
                stroke="var(--c-phase)"
                strokeWidth="1.8"
                strokeDasharray="4 2"
              />
              <path
                d={buildPath('f1')}
                fill="color-mix(in srgb, var(--c-beam) 14%, transparent)"
                stroke="var(--c-beam)"
                strokeWidth="2.1"
              />
              {/* Two dipoles at center separated horizontally */}
              <circle cx={cx - Math.max(4, dLambda * 16)} cy={cy} r="3.2" fill="var(--c-beam)" />
              <circle cx={cx + Math.max(4, dLambda * 16)} cy={cy} r="3.2" fill="var(--c-phase)" />
            </svg>
            <div style={{ fontSize: 11.5, color: 'var(--c-ink3)', textAlign: 'center', marginTop: 2 }}>
              靠近时两主瓣互相排斥向外偏转——所以相关系数没有像点天线那样大幅增加，但效率先垮掉。
            </div>
          </div>

          {/* Right: Spacing sweep chart (Efficiency vs ECC) */}
          <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)' }}>
                随间距 d/λ 扫描：总效率 η_tot（青）vs ECC（橙）
              </span>
              <span className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                G1 门槛：0.144λ / 0.199λ
              </span>
            </div>

            <svg viewBox="0 0 340 185" style={{ width: '100%', height: 'auto', display: 'block' }}>
              {(() => {
                const xOf = (d: number) => 38 + ((d - 0.03) / 0.77) * 288;
                const yOf = (v: number) => 154 - v * 134;
                const etaPath = sweepData
                  .map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.d).toFixed(1)},${yOf(p.eta).toFixed(1)}`)
                  .join(' ');
                const eccPath = sweepData
                  .map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.d).toFixed(1)},${yOf(p.ecc).toFixed(1)}`)
                  .join(' ');
                return (
                  <>
                    {[0, 0.2, 0.4, 0.6, 0.8, 1.0].map((v) => (
                      <g key={v}>
                        <line x1="38" y1={yOf(v)} x2="326" y2={yOf(v)} stroke="var(--c-rule)" strokeWidth="0.8" />
                        <text x="34" y={yOf(v) + 3} textAnchor="end" fontSize="9.5" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                          {Math.round(v * 100)}%
                        </text>
                      </g>
                    ))}
                    {[0.05, 0.2, 0.35, 0.5, 0.65, 0.8].map((d) => (
                      <text key={d} x={xOf(d)} y="170" textAnchor="middle" fontSize="9.5" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                        {d.toFixed(2)}λ
                      </text>
                    ))}

                    {/* Threshold horizontal lines */}
                    <line x1="38" y1={yOf(0.8)} x2="326" y2={yOf(0.8)} stroke="var(--c-ok)" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />
                    <line x1="38" y1={yOf(0.1)} x2="326" y2={yOf(0.1)} stroke="var(--c-geom)" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />

                    {/* G1 critical vertical markers */}
                    {lossOhm === 0 && matchMode === 'conjugate' && (
                      <>
                        <line x1={xOf(0.144)} y1="20" x2={xOf(0.144)} y2="154" stroke="var(--c-geom)" strokeWidth="1" strokeDasharray="2 2" />
                        <line x1={xOf(0.199)} y1="20" x2={xOf(0.199)} y2="154" stroke="var(--c-ok)" strokeWidth="1" strokeDasharray="2 2" />
                      </>
                    )}

                    {/* Curves */}
                    <path d={etaPath} fill="none" stroke="var(--c-ok)" strokeWidth="2.2" />
                    <path d={eccPath} fill="none" stroke="var(--c-geom)" strokeWidth="2.2" />

                    {/* Active d/lambda cursor */}
                    <line x1={xOf(dLambda)} y1="20" x2={xOf(dLambda)} y2="154" stroke="var(--c-beam)" strokeWidth="1.4" />
                    <circle cx={xOf(dLambda)} cy={yOf(analysis.coupled.etaTotalExact)} r="4.2" fill="var(--c-ok)" stroke="var(--c-panel)" strokeWidth="1.4" />
                    <circle cx={xOf(dLambda)} cy={yOf(analysis.eccPat.ecc)} r="4.2" fill="var(--c-geom)" stroke="var(--c-panel)" strokeWidth="1.4" />
                  </>
                );
              })()}
            </svg>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--c-ink3)', marginTop: 2 }}>
              <span>实线青 = 真实总效率 η_tot（门槛 80%）</span>
              <span>实线橙 = 方向图 ECC（门槛 0.10）</span>
            </div>
          </div>
        </div>

        {/* Iron Rule #1 ReconcileCard for ECC: S-param vs 3D Pattern Integration */}
        <div style={{ marginTop: 14 }}>
          <ReconcileCard
            title="ECC 两种算法核验（D2-s3 S 参数法 vs D2-s1 三维方向图积分）"
            leftLabel="S 参数法（假设无耗 A2）"
            leftValue={analysis.eccS.ecc.toFixed(4)}
            leftSub={`|S₁₁| = ${analysis.coupled.s11Db.toFixed(1)} dB · |S₂₁| = ${analysis.coupled.s21Db.toFixed(1)} dB`}
            rightLabel={`${scattering === '3d' ? '三维' : '二维'}嵌入式方向图重叠积分（真值）`}
            rightValue={analysis.eccPat.ecc.toFixed(4)}
            rightSub={`|ρ_c| = ${Math.hypot(analysis.eccPat.rhoC.re, analysis.eccPat.rhoC.im).toFixed(3)}`}
            matches={eccMatches}
            deltaText={eccMatches ? `差值 ${eccDiff.toFixed(4)}` : `严重低估 ${eccDiff.toFixed(3)}`}
            mismatchTitle="为什么 S 参数法错得离谱？（展开 A2 / M3 拆解）"
            mismatchReason={`串入 ${lossOhm} Ω 欧姆损耗后，真实总辐射效率已跌至 ${(analysis.coupled.etaTotalExact * 100).toFixed(1)}%，但电阻把端口间的耦合能量烧成热量，造成 |S₂₁| 虚降（${analysis.coupled.s21Db.toFixed(1)} dB）。S 参数法把“烧掉的损耗”错当成“辐射掉的能量”，从而给出虚假的极低 ECC（${analysis.eccS.ecc.toFixed(3)}），而真实方向图重叠 ECC 高达 ${analysis.eccPat.ecc.toFixed(3)}！有耗手机天线绝不能单靠 S 参数算 ECC。`}
            matchNote={
              lossOhm === 0 && scattering === '3d'
                ? '无耗且三维各向同性来波下，能量守恒把端口 S 参数与方向图积分精确绑定为同一个数。'
                : '当前近似一致；切换到 3D 来波并加入 30 Ω 损耗可立即观察 A2 失效。'
            }
          />
        </div>

        {/* 4-Way Telemetry Readouts */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))',
            gap: 10,
            marginTop: 12,
          }}
        >
          <div className="ro">
            <div className="ro-k">端口反射 / 隔离度</div>
            <div className="ro-v num" style={{ fontSize: 14 }}>
              {analysis.coupled.s11Db.toFixed(1)} / {analysis.coupled.s21Db.toFixed(1)}{' '}
              <span style={{ fontSize: 11, fontWeight: 400 }}>dB</span>
            </div>
          </div>

          <div className="ro">
            <div className="ro-k">真实总效率 η_tot</div>
            <div
              className="ro-v num"
              style={{
                color: analysis.coupled.etaTotalExact >= 0.8 ? 'var(--c-ok)' : 'var(--c-warn)',
              }}
            >
              {(analysis.coupled.etaTotalExact * 100).toFixed(1)}%
              {lossOhm > 0 && (
                <span style={{ display: 'block', fontSize: 10.5, fontWeight: 400, color: 'var(--c-ink3)' }}>
                  S 参数假值 {(analysis.coupled.etaTotalFromS * 100).toFixed(1)}%
                </span>
              )}
            </div>
          </div>

          <div className="ro">
            <div className="ro-k">2×2 Kronecker 容量 (20 dB)</div>
            <div className="ro-v num" style={{ color: 'var(--c-beam)' }}>
              {analysis.mimoCap.meanBpsHz.toFixed(2)}{' '}
              <span style={{ fontSize: 11, fontWeight: 400 }}>bit/s/Hz</span>
            </div>
          </div>

          <div className="ro">
            <div className="ro-k">1% 中断分集增益 (SC / MRC)</div>
            <div className="ro-v num" style={{ fontSize: 14 }}>
              {analysis.divSc.effectiveGainDb.toFixed(1)} / {analysis.divMrc.effectiveGainDb.toFixed(1)}{' '}
              <span style={{ fontSize: 11, fontWeight: 400 }}>dB</span>
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
