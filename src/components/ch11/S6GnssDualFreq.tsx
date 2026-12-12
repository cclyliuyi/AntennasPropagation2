import { memo, useEffect, useMemo, useState } from 'react';
import { GNSS_FREQS_MHZ, evalGnssLink } from '../../kernel/propIono/index.ts';
import { MathProse } from '../RichText.tsx';

export type GnssBandPair = 'L1L2' | 'L1L5' | 'B1CB2a';

interface S6GnssDualFreqProps {
  globalVtecTecu: number;
  externalPreset?: {
    vtecTecu?: number;
    elevDeg?: number;
    bandPair?: GnssBandPair;
    showNoise?: boolean;
    applyIf?: boolean;
    seq?: number;
  } | null;
}

export const S6GnssDualFreq = memo(function S6GnssDualFreq({ globalVtecTecu, externalPreset }: S6GnssDualFreqProps) {
  const [vtecTecu, setVtecTecu] = useState(50);
  const [useGlobalVtec, setUseGlobalVtec] = useState(false);
  const [elevDeg, setElevDeg] = useState(90);
  const [bandPair, setBandPair] = useState<GnssBandPair>('L1L2');
  const [sigmaCodeM, setSigmaCodeM] = useState(0.3);
  const [applyIf, setApplyIf] = useState(true);
  const [showNoise, setShowNoise] = useState(false);

  useEffect(() => {
    if (!externalPreset) return;
    if (externalPreset.vtecTecu !== undefined) {
      setUseGlobalVtec(false);
      setVtecTecu(externalPreset.vtecTecu);
    }
    if (externalPreset.elevDeg !== undefined) setElevDeg(externalPreset.elevDeg);
    if (externalPreset.bandPair !== undefined) setBandPair(externalPreset.bandPair);
    if (externalPreset.showNoise !== undefined) setShowNoise(externalPreset.showNoise);
    if (externalPreset.applyIf !== undefined) setApplyIf(externalPreset.applyIf);
  }, [externalPreset]);

  const activeVtec = useGlobalVtec ? globalVtecTecu : vtecTecu;
  const f1Mhz = GNSS_FREQS_MHZ.L1;
  const f2Mhz = bandPair === 'L1L2' ? GNSS_FREQS_MHZ.L2 : GNSS_FREQS_MHZ.L5;
  const f1Short = bandPair === 'B1CB2a' ? 'B1C' : 'L1';
  const f2Label =
    bandPair === 'L1L2'
      ? 'L2 (1227.60 MHz)'
      : bandPair === 'B1CB2a'
        ? 'B2a (1176.45 MHz)'
        : 'L5 (1176.45 MHz)';

  const evalRes = useMemo(
    () =>
      evalGnssLink({
        vtecTecu: activeVtec,
        elevDeg,
        hShellKm: 350,
        f1Mhz,
        f2Mhz,
        sigmaCodeM,
        seed: 202611,
        numSamples: 32,
      }),
    [activeVtec, elevDeg, f1Mhz, f2Mhz, sigmaCodeM],
  );

  // Ruler scale (symmetrical ±maxRangeM around true distance 0)
  const maxRulerM = Math.max(16, Math.ceil(evalRes.f2.codeDelayM * 1.15));
  const mapRulerX = (errM: number) => 165 + (Math.max(-maxRulerM, Math.min(maxRulerM, errM)) / maxRulerM) * 102;

  // Satellite geometry coordinates
  const elRad = (elevDeg * Math.PI) / 180;
  const rxX = 140;
  const rxY = 200;
  const satLen = 152;
  const satX = rxX + satLen * Math.cos(elRad);
  const satY = rxY - satLen * Math.sin(elRad);
  // Thin shell arc intersect approximation for clean diagram
  const ippT = 0.48;
  const ippX = rxX + (satX - rxX) * ippT;
  const ippY = rxY + (satY - rxY) * ippT;

  return (
    <MathProse>
    <div className="sbx" id="sandbox-S6">
      <div className="sbx-h">
        <span className="tag-badge">S6 · GNSS 双频无电离层校正台</span>
        <span className="tag-badge warn">模型剖面 · 薄壳 350 km</span>
        <span style={{ flex: 1 }} />
        <div className="seg">
          <button type="button" aria-pressed={bandPair === 'L1L2'} onClick={() => setBandPair('L1L2')}>
            L1 / L2
          </button>
          <button type="button" aria-pressed={bandPair === 'L1L5'} onClick={() => setBandPair('L1L5')}>
            L1 / L5
          </button>
          <button type="button" aria-pressed={bandPair === 'B1CB2a'} onClick={() => setBandPair('B1CB2a')}>
            北斗 B1C / B2a
          </button>
        </div>
      </div>

      {/* Controls */}
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--c-rule)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 }}>
        <label className="sl">
          <span className="lb">
            <span>垂直 VTEC</span>
            <b className="num">{activeVtec.toFixed(1)} TECU</b>
          </span>
          <input
            type="range"
            min={5}
            max={150}
            step={1}
            value={activeVtec}
            onChange={(e) => {
              setUseGlobalVtec(false);
              setVtecTecu(parseFloat(e.target.value));
            }}
          />
        </label>
        <label className="sl" data-tok="geom">
          <span className="lb">
            <span>卫星仰角 θ_e</span>
            <b className="num">{elevDeg}°（映射 ×{evalRes.mappingFactor.toFixed(2)}）</b>
          </span>
          <input type="range" min={5} max={90} step={5} value={elevDeg} onChange={(e) => setElevDeg(parseInt(e.target.value, 10))} />
        </label>
        <label className="sl">
          <span className="lb">
            <span>单频测距噪声 σ</span>
            <b className="num">{sigmaCodeM.toFixed(2)} m</b>
          </span>
          <input type="range" min={0.05} max={2.0} step={0.05} value={sigmaCodeM} onChange={(e) => setSigmaCodeM(parseFloat(e.target.value))} />
        </label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className={`ibtn sm${applyIf ? ' pri' : ''}`} onClick={() => setApplyIf((v) => !v)}>
            {applyIf ? '已启用双频组合' : '点击执行双频组合'}
          </button>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={showNoise} onChange={(e) => setShowNoise(e.target.checked)} />
            <span>噪声样本</span>
          </label>
        </div>
      </div>

      {/* Three-column stage */}
      <div className="ch11-s6-grid" style={{ padding: 14 }}>
        {/* Left: Thin-shell 350 km Geometry */}
        <div style={{ background: 'var(--c-sunk)', borderRadius: 8, padding: 10, border: '1px solid var(--c-rule)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
            <strong>① 350 km 薄壳穿刺几何</strong>
            <button
              type="button"
              className="ibtn sm ghost"
              style={{ height: 22, padding: '0 6px', fontSize: 11 }}
              onClick={() => setUseGlobalVtec((v) => !v)}
            >
              {useGlobalVtec ? '切回手动 VTEC' : '取全局剖面 VTEC'}
            </button>
          </div>
          <svg viewBox="0 0 320 230" style={{ width: '100%', height: 'auto' }} role="img" aria-label="卫星经过350千米电离层薄壳到达地面接收机几何图">
            {/* Curved Earth */}
            <path d="M 16,222 Q 140,180 304,222 L 304,230 L 16,230 Z" fill="var(--c-panel)" stroke="var(--c-ink2)" strokeWidth={1.5} />
            {/* 350 km Ionosphere thin shell */}
            <path d="M 16,144 Q 140,100 304,144" fill="none" stroke="var(--c-medium-3)" strokeWidth={10} strokeOpacity={0.28} />
            <path d="M 16,144 Q 140,100 304,144" fill="none" stroke="var(--c-beam)" strokeWidth={1.3} strokeDasharray="5 3" />
            <text x={24} y={132} fontSize={10} fill="var(--c-beam)" fontFamily="var(--f-mono)">350 km 薄壳</text>

            {/* Horizon line & elevation arc */}
            <line x1={rxX} y1={rxY} x2={292} y2={rxY} stroke="var(--c-rule2)" strokeDasharray="3 3" />

            {/* Slant ray */}
            <line x1={rxX} y1={rxY} x2={satX} y2={satY} stroke="var(--c-amp)" strokeWidth={2} />
            {/* Pierce point */}
            <circle cx={ippX} cy={ippY} r={4.5} fill="var(--c-warn)" stroke="var(--c-panel)" strokeWidth={1.4} />
            <text x={ippX + 8} y={ippY + 4} fontSize={10} fill="var(--c-warn)" fontFamily="var(--f-mono)">穿刺点 IPP</text>

            {/* Satellite */}
            <circle cx={satX} cy={satY} r={6} fill="var(--c-beam)" />
            <text x={Math.min(276, satX + 10)} y={Math.max(18, satY + 4)} fontSize={10.5} fontWeight={600} fill="var(--c-ink)" fontFamily="var(--f-mono)">
              GNSS 卫星 ({elevDeg}°)
            </text>

            {/* Receiver */}
            <circle cx={rxX} cy={rxY} r={4.5} fill="var(--c-ok)" />
            <text x={rxX} y={rxY + 18} textAnchor="middle" fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-mono)">接收机</text>
          </svg>
          <div style={{ fontSize: 12, color: 'var(--c-ink2)', display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
            <span>斜路径 STEC：<strong className="num">{evalRes.stecTecu.toFixed(1)} TECU</strong></span>
            <span>映射 M(θ_e) = <strong className="num">{evalRes.mappingFactor.toFixed(3)}</strong></span>
          </div>
        </div>

        {/* Center: Code Delay vs Carrier Phase Advance Rulers ("码相分歧") */}
        <div style={{ background: 'var(--c-sunk)', borderRadius: 8, padding: 10, border: '1px solid var(--c-rule)', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 600 }}>② 测距“尺子”与码相分歧（左超前 / 右滞后）</div>
          <svg viewBox="0 0 330 206" style={{ width: '100%', height: 'auto' }} role="img" aria-label="GNSS测距码群时延与载波相位超前标尺对比">
            {/* Zero true-range center line */}
            <line x1={165} y1={16} x2={165} y2={182} stroke="var(--c-ink)" strokeWidth={1.5} strokeDasharray="4 3" />
            <text x={165} y={12} textAnchor="middle" fontSize={10} fontWeight={600} fill="var(--c-ink)" fontFamily="var(--f-mono)">
              真实距离 ρ (0 m)
            </text>

            {/* L1/B1C Code (+right) and Phase (-left) */}
            <text x={8} y={40} fontSize={10.5} fontWeight={600} fill="var(--c-ink2)">{f1Short} 码 / 相位</text>
            <line x1={165} y1={48} x2={mapRulerX(evalRes.f1.codeDelayM)} y2={48} stroke="var(--c-amp)" strokeWidth={5} strokeLinecap="round" />
            <text x={mapRulerX(evalRes.f1.codeDelayM) + 4} y={52} fontSize={10} fill="var(--c-amp)" fontFamily="var(--f-mono)">
              +{evalRes.f1.codeDelayM.toFixed(2)}m
            </text>
            <line x1={165} y1={62} x2={mapRulerX(evalRes.f1.phaseAdvanceM)} y2={62} stroke="var(--c-phase)" strokeWidth={5} strokeLinecap="round" />
            <text x={mapRulerX(evalRes.f1.phaseAdvanceM) - 4} y={66} textAnchor="end" fontSize={10} fill="var(--c-phase)" fontFamily="var(--f-mono)">
              {evalRes.f1.phaseAdvanceM.toFixed(2)}m
            </text>

            {/* L2/L5 Code (+right) and Phase (-left) */}
            <text x={8} y={96} fontSize={10.5} fontWeight={600} fill="var(--c-ink2)">{f2Label.split(' ')[0]} 码 / 相位</text>
            <line x1={165} y1={104} x2={mapRulerX(evalRes.f2.codeDelayM)} y2={104} stroke="var(--c-amp)" strokeWidth={5} strokeLinecap="round" />
            <text x={Math.min(324, mapRulerX(evalRes.f2.codeDelayM) + 5)} y={108} textAnchor="start" fontSize={9.5} fill="var(--c-amp)" fontFamily="var(--f-mono)">
              +{evalRes.f2.codeDelayM.toFixed(2)}m
            </text>
            <line x1={165} y1={118} x2={mapRulerX(evalRes.f2.phaseAdvanceM)} y2={118} stroke="var(--c-phase)" strokeWidth={5} strokeLinecap="round" />
            <text x={Math.max(6, mapRulerX(evalRes.f2.phaseAdvanceM) - 5)} y={122} textAnchor="end" fontSize={9.5} fill="var(--c-phase)" fontFamily="var(--f-mono)">
              {evalRes.f2.phaseAdvanceM.toFixed(2)}m
            </text>

            {/* Dual-Frequency IF Result */}
            <text x={8} y={154} fontSize={10.5} fontWeight={600} fill="var(--c-ok)">双频组合 ρ_IF</text>
            {applyIf ? (
              <g>
                <circle cx={165} cy={162} r={5.5} fill="var(--c-ok)" />
                <text x={174} y={166} fontSize={9.5} fontWeight={600} fill="var(--c-ok)" fontFamily="var(--f-mono)">
                  一阶残差 0.000 m (±{evalRes.sigmaIfM.toFixed(2)} m)
                </text>
              </g>
            ) : (
              <text x={176} y={166} fontSize={10.5} fill="var(--c-ink3)">未启用组合（保留单频偏差）</text>
            )}

            {/* Seeded Noise Scatter when toggled (M9 visual counterexample) */}
            {showNoise && (
              <g>
                {evalRes.samples.map((s) => (
                  <g key={s.idx}>
                    <circle cx={mapRulerX(s.err1M)} cy={48 + ((s.idx % 5) - 2) * 1.8} r={2} fill="var(--c-ink)" fillOpacity={0.55} />
                    {applyIf && (
                      <circle cx={mapRulerX(s.errIfM)} cy={162 + ((s.idx % 5) - 2) * 2.2} r={2.2} fill="var(--c-warn)" fillOpacity={0.75} />
                    )}
                  </g>
                ))}
              </g>
            )}

            <text x={165} y={198} textAnchor="middle" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
              ← 相位超前（偏短）　|　群时延（伪距偏长） →
            </text>
          </svg>
          <div style={{ fontSize: 11.5, color: 'var(--c-ink2)' }}>
            {f1Short} 码相分歧：<strong className="num">{evalRes.f1.codePhaseDivergenceM.toFixed(2)} m</strong>（群时延 <strong className="num">{evalRes.f1.codeDelayNs.toFixed(1)} ns</strong>，相位超前 <strong className="num">{evalRes.f1.phaseCycles.toFixed(1)} 周</strong>）
          </div>
        </div>

        {/* Right: IF Combination & TEC Inversion Card */}
        <div style={{ background: 'var(--c-sunk)', borderRadius: 8, padding: 10, border: '1px solid var(--c-rule)', fontSize: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <strong>③ 无电离层组合与 TEC 反演</strong>
          <div style={{ padding: '6px 8px', borderRadius: 6, background: 'var(--c-panel)', border: '1px solid var(--c-rule)', fontFamily: 'var(--f-mono)', fontSize: 12 }}>
            ρ_IF = {evalRes.combo.a1.toFixed(3)} ρ₁ − {Math.abs(evalRes.combo.a2).toFixed(3)} ρ₂
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>双频伪距差 ρ₂ − ρ₁</span>
            <strong className="num">{evalRes.codeDiffM.toFixed(3)} m</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>噪声放大系数</span>
            <strong className="num" style={{ color: 'var(--c-warn)' }}>×{evalRes.combo.noiseAmp.toFixed(2)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>组合后噪声 σ_IF</span>
            <strong className="num">{evalRes.sigmaIfM.toFixed(2)} m</strong>
          </div>
          <div style={{ borderTop: '1px solid var(--c-rule)', paddingTop: 6, display: 'grid', gap: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>反演灵敏度</span>
              <strong className="num">{evalRes.combo.tecuPerMeterDiff.toFixed(2)} TECU/m</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>由码差反演 STEC / VTEC</span>
              <strong className="num" style={{ color: 'var(--c-beam)' }}>
                {evalRes.invertedStecTecu.toFixed(1)} / {evalRes.invertedVtecTecu.toFixed(1)}
              </strong>
            </div>
          </div>
          <div style={{ marginTop: 'auto', padding: '6px 8px', borderRadius: 6, background: 'var(--c-panel)', fontSize: 11.5, color: 'var(--c-ink3)', lineHeight: '17px' }}>
            A8 高阶项提示：本组合消去 1/f² 一阶项；被忽略的 1/f³（地磁）与射线弯曲残差为厘米量级。单频用户可用导航电文经验模型消除约 50%。
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
});
