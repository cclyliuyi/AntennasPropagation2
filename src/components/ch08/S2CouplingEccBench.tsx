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
  onSnapshot?: (value: S2Preset) => void;
  preset?: S2Preset | null;
}

const SEED = 20261202;
const FREQ_REF_GHZ = 3.5; // C0 / 3.5 GHz = 85.655 mm

export function S2CouplingEccBench({ preset, onSnapshot }: S2CouplingEccBenchProps) {
  const [dLambda, setDLambda] = useState(20 * FREQ_REF_GHZ / 299.792458);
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
    const ds = [0.04, 0.06, 0.08, 0.1, 0.12, 0.14, 0.145, 0.15, 0.18, 0.195, 0.2, 0.205, 0.25, 0.3, 0.35, 0.4, 0.5, 0.65, 0.8];
    return ds.map((d) => {
      const st = analyzeCoupledDipoles({ dLambda: d, lossOhm, matchMode });
      const ep = eccFromEmbeddedPatterns(st, { nTheta: 24, nPhi: 48, scattering });
      return { d, eta: st.etaTotalExact, ecc: ep.ecc };
    });
  }, [lossOhm, matchMode, scattering]);

  const eccDiff = Math.abs(analysis.eccS.ecc - analysis.eccPat.ecc);
  const eccMatches = eccDiff < 0.015;
  const spacingMm = dLambda * (299.792458 / FREQ_REF_GHZ);

  const reference = lossOhm === 0 && matchMode === 'conjugate' && scattering === '3d';

  const ledger = [
    ['反射', 10 ** (analysis.coupled.s11Db/10), 'var(--c-beam)'],
    ['流入另一端口', 10 ** (analysis.coupled.s21Db/10), 'var(--c-phase)'],
    ['材料发热', Math.max(0,analysis.coupled.etaTotalFromS - analysis.coupled.etaTotalExact), 'var(--c-copper)'],
    ['辐射', analysis.coupled.etaTotalExact, 'var(--c-ok)'],
  ] as const;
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

  useEffect(() => {
    onSnapshot?.({ dLambda, lossOhm, matchMode, scattering });
  }, [dLambda, lossOhm, matchMode, scattering, onSnapshot]);

  return (
    <MathProse>
    <div className="sb wide" id="sb-s2">
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">S2</span>
          <span className="sb-title">双振子互耦　间距、效率与 ECC</span>
        </div>
        <div className="sb-h-r">
          <span className="seed-badge">
            {analysis.mimoCap.nRealizations} 次实现 · 种子 {analysis.mimoCap.seed}
          </span>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setDLambda(20 * FREQ_REF_GHZ / 299.792458);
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

      <div className="e8-action e8-dipoles">
        <svg viewBox="0 0 280 176" role="img" aria-label={`双振子中心距 ${spacingMm.toFixed(2)} 毫米`}>
          <rect x={28} y={8} width={20*3.18} height={160} fill="var(--c-beam)" opacity=".09" rx="6"/>
          {[28,28+spacingMm*3.18].map((x,i)=><g key={i} stroke={i?'var(--c-phase)':'var(--c-beam)'} strokeWidth="5" strokeLinecap="round">
            <path d={`M${x} 20v60m0 16v60`}/><circle cx={x} cy={88} r="2" strokeWidth="2" fill="currentColor"/>
          </g>)}
          <g fill="currentColor" fontSize="12"><path d="M28 166v4h63.6v-4" fill="none" stroke="currentColor" />
            <text x="106" y="42">手机允许的间距</text><text x="106" y="61">阴影宽度 ≤ 20 mm</text>
            <text x="106" y="117">当前 {spacingMm.toFixed(2)} mm</text><text x="106" y="137">{spacingMm>20.0001?'超出边界':'在范围内'}</text></g>
        </svg>
        <div>
          <strong>端口 1 送入 100 份功率，最后有多少份辐射出去？</strong>
          <div className="e8-row">{[20,10,0.1*299.792458/FREQ_REF_GHZ].map((mm,i)=>
            <button type="button" key={i} aria-pressed={Math.abs(mm-spacingMm)<.001}
              onClick={()=>setDLambda(mm*FREQ_REF_GHZ/299.792458)}>{i===2?'固定在 0.10λ':mm+' mm'}</button>)}
            <button type="button" onClick={()=>setLossOhm(lossOhm?0:30)}>{lossOhm?'去掉电阻':'加 30 Ω 电阻'}</button>
          </div>
          <div style={{display:'flex', height:12, borderRadius:3, overflow:'hidden'}}>
            {ledger.map(([label,v,c])=><span key={label} style={{width:v*100+'%', background:c}}/>)}
          </div>
          <div className="e8-row">{ledger.map(([label,v,c])=><span key={label} style={{borderBottom:'2px solid '+c}}>{label} {(v*100).toFixed(1)}</span>)}</div>
          <output>两端口对称，S₁₁ = S₂₂ = {analysis.coupled.s11Db.toFixed(2)} dB。方向图 ECC 为 {analysis.eccPat.ecc.toFixed(3)}，S 参数估计为 {analysis.eccS.ecc.toFixed(3)}。{lossOhm?'对照上方功率分配，有多少损耗被误计为辐射？':'先把间距减半。再固定在 0.10λ，比较加电阻前后的反射和辐射。'}</output>
        </div>
      </div>

      {/* Controls */}
      <div
        className="sb-ctrl"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}
      >
        <label className="ctrl-item">
          <div className="ctrl-top" data-no-math="true">
            <span>天线间距（3.5 GHz 下 {spacingMm.toFixed(1)} mm）</span>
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
          <div className="ctrl-top" data-no-math="true">
            <span>串联欧姆损耗（每根振子）</span>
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
              这里只画水平面上的幅度。两个轮廓相似，也要比较各方向的相位和极化，才能判断复场重叠。
            </div>
          </div>

          {/* Right: Spacing sweep chart (Efficiency vs ECC) */}
          <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)' }}>
                随间距 d/λ 扫描：总效率 η_tot（青）vs ECC（橙）
              </span>
              <span className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                {reference ? 'G1 无耗基准' : '当前参数'}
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
                    {reference && (
                      <>
                        <line x1={xOf(0.14372)} y1="20" x2={xOf(0.14372)} y2="154" stroke="var(--c-geom)" strokeWidth="1" strokeDasharray="2 2" />
                        <line x1={xOf(0.19921)} y1="20" x2={xOf(0.19921)} y2="154" stroke="var(--c-ok)" strokeWidth="1" strokeDasharray="2 2" />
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
              <span>实线青 = 模型总效率 η_tot（门槛 80%）</span>
              <span>实线橙 = 方向图 ECC（门槛 0.10）</span>
            </div>
            <div className="e8-row" style={{marginTop:8}}>
              <button type="button" onClick={()=>{setLossOhm(0);setMatchMode('conjugate');setScattering('3d');setDLambda(.14)}}>G1 无耗三维基准 · 0.140λ</button>
              {[.145,.195,.2,.205].map(d=><button type="button" key={d} aria-pressed={dLambda===d} onClick={()=>setDLambda(d)}>{d.toFixed(3)}λ</button>)}
            </div>
            <output style={{fontSize:12}}>{reference?'':'已换条件。'}方向图 ECC {analysis.eccPat.ecc.toFixed(4)} {analysis.eccPat.ecc<=.1?'✓':'超过 0.10'}　总效率 {(analysis.coupled.etaTotalExact*100).toFixed(3)}% {analysis.coupled.etaTotalExact>=.8?'✓':'低于 80%'}</output>
          </div>
        </div>

        {/* Iron Rule #1 ReconcileCard for ECC: S-param vs 3D Pattern Integration */}
        <div style={{ marginTop: 14 }}>
          <ReconcileCard
            title="ECC 两种算法核验"
            leftLabel="S 参数法（假设无耗 A2）"
            leftValue={analysis.eccS.ecc.toFixed(4)}
            leftSub={`|S₁₁| = ${analysis.coupled.s11Db.toFixed(1)} dB · |S₂₁| = ${analysis.coupled.s21Db.toFixed(1)} dB`}
            rightLabel={`${scattering === '3d' ? '三维' : '二维'}嵌入式方向图重叠积分`}
            rightValue={analysis.eccPat.ecc.toFixed(4)}
            rightSub={`|ρ_c| = ${Math.hypot(analysis.eccPat.rhoC.re, analysis.eccPat.rhoC.im).toFixed(3)}`}
            matches={eccMatches}
            deltaText={eccMatches ? `差值 ${eccDiff.toFixed(4)}` : `${analysis.eccS.ecc < analysis.eccPat.ecc ? "低估" : "高估"} ${eccDiff.toFixed(3)}`}
            mismatchTitle="为什么 S 参数法错得离谱？（展开 A2 / M3 拆解）"
            mismatchReason={scattering === '2d' ? '现在只有水平面的来波。S 参数法隐含三维均匀入射，不能替代这个角度权重。切回三维再单独改变损耗。' : '有耗时，S 参数法把发热也算进了辐射功率。请核对上面的功率分配，再对照三维复方向图的重叠。'}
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
            <div className="ro-k">S₁₁ / S₂₁</div>
            <div className="ro-v num" style={{ fontSize: 14 }}>
              {analysis.coupled.s11Db.toFixed(1)} / {analysis.coupled.s21Db.toFixed(1)}{' '}
              <span style={{ fontSize: 11, fontWeight: 400 }}>dB</span>
            </div>
          </div>

          <div className="ro">
            <div className="ro-k">模型总效率 η_tot</div>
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
