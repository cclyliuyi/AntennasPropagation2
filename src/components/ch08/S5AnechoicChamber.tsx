import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import {
  AutTaperType,
  finiteRangeAperturePattern,
  finiteRangeArrayPattern,
  measuredRangePattern,
  requiredReflectivityForSllDb,
  rssUncertaintyBudget,
} from '../../kernel/mimo/index.ts';
import { C0 } from '../../kernel/constants.ts';
import { ReconcileCard } from './ReconcileCard.tsx';
import { MathProse } from '../RichText.tsx';
import { HardwareSpecimenStrip } from '../HardwareSpecimenStrip.tsx';
import { SANDBOX_HARDWARE } from '../../data/hardwareRealismCatalog.ts';

export interface S5Preset {
  mode?: 'far_field' | 'catr';
  aut?: 'uniform' | 'horn20' | 'taylor40' | 'ula16';
  freqGhz?: number;
  daM?: number;
  rangeM?: number;
  reflDb?: number;
  sourceBwDeg?: number;
  _nonce?: number;
}

interface S5AnechoicChamberProps {
  preset?: S5Preset | null;
  onJumpNearField?: () => void;
}

const AUT_PRESETS: Array<{
  id: 'uniform' | 'horn20' | 'taylor40' | 'ula16';
  label: string;
  taper: AutTaperType;
  defaultDa: number;
  defaultFreq: number;
  nomGainDbi: number;
}> = [
  { id: 'uniform', label: '均匀方口径 (0.3 m)', taper: 'uniform', defaultDa: 0.3, defaultFreq: 10, nomGainDbi: 28.0 },
  { id: 'horn20', label: '最佳喇叭 (20 dBi)', taper: 'horn20', defaultDa: 0.16, defaultFreq: 10, nomGainDbi: 20.0 },
  { id: 'taylor40', label: '低副瓣 −40 dB 阵', taper: 'taylor40', defaultDa: 0.45, defaultFreq: 10, nomGainDbi: 29.5 },
  { id: 'ula16', label: '16 元线阵 (P10 核验)', taper: 'uniform', defaultDa: 0.24, defaultFreq: 10, nomGainDbi: 15.0 },
];

export function S5AnechoicChamber({ preset, onJumpNearField }: S5AnechoicChamberProps) {
  const [mode, setMode] = useState<'far_field' | 'catr'>('far_field');
  const [aut, setAut] = useState<'uniform' | 'horn20' | 'taylor40' | 'ula16'>('uniform');
  const [freqGhz, setFreqGhz] = useState(10);
  const [daM, setDaM] = useState(0.3);
  const [logR, setLogR] = useState(Math.log10(6)); // R = 6 m (exact 2 D^2 / lambda for 0.3m @ 10GHz)
  const [reflDb, setReflDb] = useState(-40);
  const [sourceBwDeg, setSourceBwDeg] = useState(60);

  useEffect(() => {
    if (!preset) return;
    if (preset.mode) setMode(preset.mode);
    if (preset.aut) setAut(preset.aut);
    if (preset.freqGhz !== undefined) setFreqGhz(preset.freqGhz);
    if (preset.daM !== undefined) setDaM(preset.daM);
    if (preset.rangeM !== undefined) setLogR(Math.log10(Math.max(0.5, Math.min(150, preset.rangeM))));
    if (preset.reflDb !== undefined) setReflDb(preset.reflDb);
    if (preset.sourceBwDeg !== undefined) setSourceBwDeg(preset.sourceBwDeg);
  }, [preset]);

  const autMeta = AUT_PRESETS.find((a) => a.id === aut) ?? AUT_PRESETS[0];
  const rangeM = Math.pow(10, logR);
  const lambdaM = C0 / (freqGhz * 1e9);

  // In CATR mode, collimating reflector creates an effective plane wave (small residual quiet-zone phase ripple ~ 3 deg)
  const effectiveRangeM = mode === 'catr' ? Math.max(rangeM, (2 * daM * daM) / lambdaM * 7.5) : rangeM;

  const pat = useMemo(
    () =>
      measuredRangePattern({
        daM,
        freqGhz,
        rangeM: effectiveRangeM,
        reflDb,
        taper: autMeta.taper,
        sourceBeamwidthDeg: mode === 'catr' ? 180 : sourceBwDeg,
      }),
    [daM, freqGhz, effectiveRangeM, reflDb, autMeta.taper, mode, sourceBwDeg],
  );

  // Iron Rule #1 (P10): Reconcile 16-element ULA exact spherical-wave sum vs aperture FFT + quadratic phase
  const p10Reconcile = useMemo(() => {
    const nElem = 16;
    const dLam = 0.5;
    const effDa = nElem * dLam * lambdaM;
    const rLam = effectiveRangeM / lambdaM;
    const anglesCheck = Array.from({ length: 121 }, (_, i) => -30 + i * 0.5);

    const pathA = finiteRangeAperturePattern({
      daM: effDa,
      freqGhz,
      rangeM: effectiveRangeM,
      taper: 'uniform',
      sourceBeamwidthDeg: 180,
      anglesDeg: anglesCheck,
    });
    const pathB = finiteRangeArrayPattern({
      nElem,
      dLambda: dLam,
      rangeLambda: rLam,
      anglesDeg: anglesCheck,
    });

    const gainBiasDiff = Math.abs(pathA.gainBias1dDb - pathB.gainBiasDb);
    return {
      pathABias: pathA.gainBias1dDb,
      pathBBias: pathB.gainBiasDb,
      gainBiasDiff,
      rangeRatio: effectiveRangeM / ((2 * effDa * effDa) / lambdaM),
    };
  }, [effectiveRangeM, freqGhz, lambdaM]);

  // RSS Uncertainty Budget (Iron Rule #4)
  const budget = useMemo(() => {
    const rangeErr = mode === 'catr' ? 0.08 : Math.min(1.8, pat.gainBias2dSquareDb * 0.55);
    const reflErr = Math.max(0.02, pat.ripple.plusDb / Math.sqrt(2));
    const taperErr = mode === 'catr' ? 0.12 : sourceBwDeg < 35 ? 0.28 : 0.09;
    return rssUncertaintyBudget([
      { id: 'sgh', label: '标准增益喇叭定标', sigmaDb: 0.25 },
      { id: 'range', label: mode === 'catr' ? '紧缩场静区相位波纹' : '有限距离二次相位误差', sigmaDb: rangeErr },
      { id: 'refl', label: `暗室壁面反射波纹 (${reflDb} dB)`, sigmaDb: reflErr },
      { id: 'taper', label: mode === 'catr' ? '反射面边缘绕射锥削' : '源天线照射锥削 (A5)', sigmaDb: taperErr },
      { id: 'mismatch', label: '端口失配与连接重复性', sigmaDb: 0.14 },
    ]);
  }, [mode, pat.gainBias2dSquareDb, pat.ripple.plusDb, reflDb, sourceBwDeg]);

  const reqReflFor30 = requiredReflectivityForSllDb(30, 1.0);
  const measuredGainDbi = autMeta.nomGainDbi - (mode === 'catr' ? 0.05 : pat.gainBias2dSquareDb);
  const ratio = rangeM / pat.ffDistM;

  return (
    <MathProse>
    <div className="sb wide" id="sb-s5">
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">S5</span>
          <span className="sb-title">微波暗室与紧缩场仿真台（有限距离畸变 · 反射波纹 · RSS 不确定度）</span>
        </div>
        <div className="sb-h-r">
          <button
            type="button"
            className={`ibtn sm${mode === 'far_field' ? ' on' : ''}`}
            onClick={() => setMode('far_field')}
          >
            远场暗室
          </button>
          <button
            type="button"
            className={`ibtn sm${mode === 'catr' ? ' on' : ''}`}
            onClick={() => setMode('catr')}
          >
            紧缩场 CATR
          </button>
          {onJumpNearField && (
            <button type="button" className="ibtn sm ghost" onClick={onJumpNearField}>
              去近场 S6 <ArrowRight size={12} />
            </button>
          )}
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setMode('far_field');
              setAut('uniform');
              setFreqGhz(10);
              setDaM(0.3);
              setLogR(Math.log10(6));
              setReflDb(-40);
              setSourceBwDeg(60);
            }}
          >
            <RotateCcw size={13} />
          </button>
        </div>
      </div>

      <HardwareSpecimenStrip
        specimen={SANDBOX_HARDWARE.S5AnechoicChamber}
        variant="sandbox"
        liveStatus={`${mode === 'catr' ? '紧缩场 CATR 准直静区' : `远场暗室 R = ${rangeM.toFixed(1)} m (${(ratio * 100).toFixed(0)}% Rff)`} · 频率 ${freqGhz.toFixed(1)} GHz · 壁面反射 ${reflDb} dB`}
      />

      {/* AUT Selector + Sliders */}
      <div className="sb-ctrl" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        <span style={{ fontSize: 12, color: 'var(--c-ink2)', marginRight: 4 }}>待测天线 (AUT)</span>
        {AUT_PRESETS.map((a) => (
          <button
            key={a.id}
            type="button"
            className={`ibtn sm${aut === a.id ? ' on' : ''}`}
            onClick={() => {
              setAut(a.id);
              setDaM(a.defaultDa);
              setFreqGhz(a.defaultFreq);
            }}
          >
            {a.label}
          </button>
        ))}
        <button
          type="button"
          className="ibtn sm"
          style={{ marginLeft: 'auto' }}
          onClick={() => setLogR(Math.log10(Math.max(0.5, Math.min(150, pat.ffDistM))))}
        >
          设为 R = 2D²/λ ({pat.ffDistM.toFixed(1)} m)
        </button>
      </div>

      <div
        className="sb-ctrl"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 14,
          borderTop: 'none',
          paddingTop: 0,
        }}
      >
        <label className="ctrl-item">
          <div className="ctrl-top">
            <span>工作频率 f</span>
            <span className="num">{freqGhz} GHz (λ={(lambdaM * 1000).toFixed(1)} mm)</span>
          </div>
          <input type="range" min={1} max={40} step={1} value={freqGhz} onChange={(e) => setFreqGhz(Number(e.target.value))} />
        </label>

        <label className="ctrl-item">
          <div className="ctrl-top">
            <span>待测口径 D_a</span>
            <span className="num">{daM.toFixed(2)} m</span>
          </div>
          <input type="range" min={0.1} max={1.5} step={0.05} value={daM} onChange={(e) => setDaM(Number(e.target.value))} />
        </label>

        <label className="ctrl-item">
          <div className="ctrl-top">
            <span>暗室测距 R（2D²/λ = {pat.ffDistM.toFixed(1)} m）</span>
            <span className="num" style={{ color: mode === 'far_field' && ratio < 1 ? 'var(--c-warn)' : 'var(--c-ink)' }}>
              {rangeM.toFixed(1)} m ({ratio.toFixed(2)}×)
            </span>
          </div>
          <input
            type="range"
            min={Math.log10(0.5)}
            max={Math.log10(150)}
            step={0.02}
            value={logR}
            onChange={(e) => setLogR(Number(e.target.value))}
          />
        </label>

        <label className="ctrl-item">
          <div className="ctrl-top">
            <span>静区壁面反射电平（−30 dB 副瓣需 ≤ {reqReflFor30.toFixed(0)} dB）</span>
            <span className="num" style={{ color: reflDb > -35 ? 'var(--c-warn)' : 'var(--c-ink)' }}>
              {reflDb} dB
            </span>
          </div>
          <input type="range" min={-80} max={-20} step={2} value={reflDb} onChange={(e) => setReflDb(Number(e.target.value))} />
        </label>
      </div>

      {/* Visual Stage */}
      <div className="sb-b">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: 14,
          }}
        >
          {/* Left: Chamber / CATR Schematic + RSS Uncertainty Budget */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)' }}>
                  {mode === 'catr' ? '紧缩场 (CATR) 偏置抛物反射面侧视' : '远场微波暗室侧视与多径示意'}
                </span>
                <span className="raw-badge" style={{ color: 'var(--c-ink3)', borderColor: 'var(--c-rule)', background: 'var(--c-panel)' }}>
                  示意
                </span>
              </div>

              <svg viewBox="0 0 340 132" style={{ width: '100%', height: 'auto', display: 'block' }}>
                <rect x="6" y="6" width="328" height="120" rx="6" fill="var(--c-panel)" stroke="var(--c-rule)" />
                {/* Absorber teeth */}
                {Array.from({ length: 16 }, (_, i) => {
                  const x = 12 + i * 19.8;
                  return (
                    <g key={i} fill="var(--c-ink3)" opacity="0.22">
                      <polygon points={`${x},8 ${x + 9.5},19 ${x + 19},8`} />
                      <polygon points={`${x},124 ${x + 9.5},113 ${x + 19},124`} />
                    </g>
                  );
                })}

                {mode === 'far_field' ? (
                  <>
                    {/* Source horn */}
                    <polygon points="24,62 44,52 44,80 24,70" fill="none" stroke="var(--c-ink2)" strokeWidth="1.5" />
                    {/* Direct ray */}
                    <line x1="46" y1="66" x2="270" y2="66" stroke="var(--c-beam)" strokeWidth="1.8" />
                    {/* Wall reflection ray */}
                    <polyline
                      points="46,66 158,20 270,66"
                      fill="none"
                      stroke="var(--c-warn)"
                      strokeWidth={reflDb > -35 ? 1.8 : 1.1}
                      strokeDasharray="4 3"
                      opacity={Math.min(1, Math.max(0.25, (reflDb + 80) / 55))}
                    />
                    <text x="158" y="34" textAnchor="middle" fontSize="9" fill="var(--c-warn)" fontFamily="var(--font-mono)">
                      壁面反射 {reflDb} dB
                    </text>
                  </>
                ) : (
                  <>
                    {/* CATR feed + parabolic reflector */}
                    <circle cx="92" cy="96" r="4" fill="var(--c-geom)" />
                    <path d="M 48 26 Q 22 66 48 106" fill="none" stroke="var(--c-geom)" strokeWidth="3" />
                    <line x1="92" y1="96" x2="38" y2="42" stroke="var(--c-geom)" strokeWidth="1.2" strokeDasharray="3 2" />
                    <line x1="92" y1="96" x2="36" y2="66" stroke="var(--c-geom)" strokeWidth="1.2" strokeDasharray="3 2" />
                    <line x1="92" y1="96" x2="40" y2="90" stroke="var(--c-geom)" strokeWidth="1.2" strokeDasharray="3 2" />
                    {/* Collimated plane-wave rays */}
                    {[42, 66, 90].map((y) => (
                      <line key={y} x1="40" y1={y} x2="270" y2={y} stroke="var(--c-beam)" strokeWidth="1.6" />
                    ))}
                    <text x="155" y="34" textAnchor="middle" fontSize="9.5" fill="var(--c-beam)" fontFamily="var(--font-sans)">
                      抛物面准直为平面波（仅需数米）
                    </text>
                  </>
                )}

                {/* Quiet Zone & AUT */}
                <circle
                  cx="282"
                  cy="66"
                  r="30"
                  fill="color-mix(in srgb, var(--c-visible) 8%, transparent)"
                  stroke="var(--c-visible)"
                  strokeDasharray="3 2"
                />
                <rect x="278" y="48" width="8" height="36" rx="2" fill="var(--c-beam)" />
                <text x="282" y="109" textAnchor="middle" fontSize="9.5" fill="var(--c-ink2)" fontFamily="var(--font-mono)">
                  AUT (D={daM.toFixed(2)}m)
                </text>
              </svg>
            </div>

            {/* RSS Uncertainty Budget Card (Iron Rule #4) */}
            <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)' }}>
                  合成测量不确定度预算（RSS 均方根）
                </span>
                <span className="num" style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-geom)' }}>
                  u_c = ±{budget.combinedDb.toFixed(2)} dB (k=2: ±{budget.expandedK2Db.toFixed(2)} dB)
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {budget.contributions.map((c) => (
                  <div key={c.id} style={{ display: 'grid', gridTemplateColumns: '1fr 56px 52px', alignItems: 'center', gap: 8, fontSize: 11.5 }}>
                    <span style={{ color: 'var(--c-ink2)' }}>{c.label}</span>
                    <div style={{ height: 5, background: 'var(--c-rule)', borderRadius: 3, overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${Math.min(100, c.varianceSharePct)}%`,
                          height: '100%',
                          background: c.varianceSharePct > 45 ? 'var(--c-warn)' : 'var(--c-geom)',
                        }}
                      />
                    </div>
                    <span className="num" style={{ textAlign: 'right', color: 'var(--c-ink)' }}>
                      ±{c.sigmaDb.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Measured vs True Far-Field Pattern Chart */}
          <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>
                  暗室实测方向图（实线）vs 真实远场（虚线）
                </span>
                <span className="num" style={{ fontSize: 11, color: mode === 'far_field' && pat.edgePhaseDeg > 23 ? 'var(--c-warn)' : 'var(--c-ok)' }}>
                  边缘相位差 {mode === 'catr' ? '≈ 3.0° (CATR)' : `${pat.edgePhaseDeg.toFixed(1)}°`}
                </span>
              </div>

              <svg viewBox="0 0 380 215" style={{ width: '100%', height: 'auto', display: 'block' }}>
                {(() => {
                  const xOf = (deg: number) => 38 + ((deg + 45) / 90) * 328;
                  const yOf = (db: number) => 16 + ((-Math.max(-55, Math.min(2, db))) / 57) * 174;
                  const subIdx = pat.anglesDeg
                    .map((d, i) => ({ d, i }))
                    .filter((o) => o.d >= -45 && o.d <= 45);
                  const ffPath = subIdx
                    .map((o, k) => `${k === 0 ? 'M' : 'L'}${xOf(o.d).toFixed(1)},${yOf(pat.trueFarFieldDb[o.i]).toFixed(1)}`)
                    .join(' ');
                  const measPath = subIdx
                    .map((o, k) => `${k === 0 ? 'M' : 'L'}${xOf(o.d).toFixed(1)},${yOf(pat.measuredDb[o.i]).toFixed(1)}`)
                    .join(' ');
                  return (
                    <>
                      {[0, -10, -20, -30, -40, -50].map((db) => (
                        <g key={db}>
                          <line x1="38" y1={yOf(db)} x2="366" y2={yOf(db)} stroke="var(--c-rule)" strokeWidth="0.8" />
                          <text x="33" y={yOf(db) + 3} textAnchor="end" fontSize="9" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                            {db}
                          </text>
                        </g>
                      ))}
                      {[-45, -30, -15, 0, 15, 30, 45].map((deg) => (
                        <text key={deg} x={xOf(deg)} y="206" textAnchor="middle" fontSize="9" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                          {deg}°
                        </text>
                      ))}
                      <path d={ffPath} fill="none" stroke="var(--c-ink3)" strokeWidth="1.4" strokeDasharray="4 3" />
                      <path d={measPath} fill="none" stroke="var(--c-beam)" strokeWidth="2.1" />
                    </>
                  );
                })()}
              </svg>
            </div>

            {/* Measurement Readouts — EVERY readout carries ± u_c dB & .unc-bar (Iron Rule #4) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 8, marginTop: 10 }}>
              <div className="ro">
                <div className="ro-k">实测增益 (± u_c)</div>
                <div className="ro-v num" style={{ fontSize: 14, color: 'var(--c-beam)' }}>
                  {measuredGainDbi.toFixed(2)} ± {budget.combinedDb.toFixed(2)} dBi
                </div>
                <div className="unc-bar" style={{ marginTop: 4 }}>
                  <div className="unc-bar-fill" style={{ width: `${Math.min(100, (budget.combinedDb / 1.5) * 100)}%` }} />
                </div>
              </div>

              <div className="ro">
                <div className="ro-k">第一零点填充 / 副瓣</div>
                <div className="ro-v num" style={{ fontSize: 13.5 }}>
                  {pat.firstNullLevelDb.toFixed(1)} / {pat.firstSllLevelDb.toFixed(1)} dB
                </div>
                <div style={{ fontSize: 10.5, color: 'var(--c-ink3)' }}>
                  ±{budget.combinedDb.toFixed(2)} dB (k=1)
                </div>
              </div>

              <div className="ro">
                <div className="ro-k">反射波纹界 (±dB)</div>
                <div className="ro-v num" style={{ fontSize: 13.5 }}>
                  +{pat.ripple.plusDb.toFixed(2)} / {pat.ripple.minusDb.toFixed(2)} dB
                </div>
                <div style={{ fontSize: 10.5, color: 'var(--c-ink3)' }}>
                  峰峰值 {pat.ripple.peakToPeakDb.toFixed(2)} dB
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Iron Rule #1 ReconcileCard (P10) */}
        <div style={{ marginTop: 12 }}>
          <ReconcileCard
            title="有限距离方向图核验（P10：口径 FFT + 二次相位 vs 16 元阵精确球面波逐元叠加）"
            leftLabel="算法 A：口径 FFT + 二次相位近似"
            leftValue={`增益跌落 ${p10Reconcile.pathABias.toFixed(3)} dB`}
            leftSub={`R / (2D²/λ) = ${p10Reconcile.rangeRatio.toFixed(2)}`}
            rightLabel="算法 B：16 元线阵精确球面波 Σ e^(−jkrₙ)/rₙ"
            rightValue={`增益跌落 ${p10Reconcile.pathBBias.toFixed(3)} dB`}
            rightSub="不作菲涅耳二次相位近似"
            matches={p10Reconcile.gainBiasDiff < 0.08}
            deltaText={`|Δ| = ${p10Reconcile.gainBiasDiff.toFixed(3)} dB`}
            mismatchTitle="为什么测距太近时两种算法开始分歧？"
            mismatchReason="当距离 R 远小于远场阈值 2D²/λ（接近口径本身尺寸）时，球面波距离 r_n 展开的四次项与 1/r_n 幅度扩散项不再可忽略，口径二次相位近似开始偏离精确球面波叠加。"
            matchNote="在菲涅耳区与远场边界附近，口径 FFT 二次相位模型与离散阵元精确球面波和高度一致。"
          />
        </div>
      </div>
    </div>
      </MathProse>
  );
}
