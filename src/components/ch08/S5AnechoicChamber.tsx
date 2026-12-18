import { useEffect, useMemo, useRef, useState } from 'react';
import { chamberExample, chamberEffectiveRange } from '../../chapters/ch08/design.ts';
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
import type { S6Preset } from './S6NearFieldTransform.tsx';
import './MeasurementLab.css';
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
  onSnapshot?: (p: S5Preset) => void;
  onTransfer?: (p: S6Preset) => void;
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

export function S5AnechoicChamber({ preset, onJumpNearField, onSnapshot, onTransfer }: S5AnechoicChamberProps) {
  const [mode, setMode] = useState<NonNullable<S5Preset['mode']>>(preset?.mode ?? chamberExample.mode);
  const [aut, setAut] = useState<NonNullable<S5Preset['aut']>>(preset?.aut ?? chamberExample.aut);
  const [freqGhz, setFreqGhz] = useState(preset?.freqGhz ?? chamberExample.freqGhz);
  const [daM, setDaM] = useState(preset?.daM ?? chamberExample.daM);
  const [logR, setLogR] = useState(Math.log10(Math.max(0.5, Math.min(150, preset?.rangeM ?? chamberExample.rangeM))));
  const [reflDb, setReflDb] = useState(preset?.reflDb ?? chamberExample.reflDb);
  const [sourceBwDeg, setSourceBwDeg] = useState(preset?.sourceBwDeg ?? chamberExample.sourceBwDeg);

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
  const rangeM = Number((10 ** logR).toPrecision(12));
  const report = useRef(onSnapshot);
  useEffect(() => { report.current = onSnapshot; }, [onSnapshot]);
  useEffect(() => {
    report.current?.({ mode, aut, freqGhz, daM, rangeM, reflDb, sourceBwDeg });
  }, [mode, aut, freqGhz, daM, rangeM, reflDb, sourceBwDeg]);
  const lambdaM = C0 / (freqGhz * 1e9);

  // In CATR mode, collimating reflector creates an effective plane wave (small residual quiet-zone phase ripple ~ 3 deg)
  const effectiveRangeM = chamberEffectiveRange(mode, daM, freqGhz, rangeM);

  const electricalD = daM / lambdaM;
  const angleStep = electricalD >= 24 ? 0.05 : 0.25;
  const pat = useMemo(
    () =>
      measuredRangePattern({
        daM,
        freqGhz,
        rangeM: effectiveRangeM,
        anglesDeg: Array.from({ length: 180 / angleStep + 1 }, (_, i) => i * angleStep - 90),
        reflDb,
        taper: autMeta.taper,
        sourceBeamwidthDeg: mode === 'catr' ? 180 : sourceBwDeg,
      }),
    [daM, freqGhz, effectiveRangeM, reflDb, autMeta.taper, mode, sourceBwDeg, angleStep],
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

  const reqReflFor30 = requiredReflectivityForSllDb(30, 1, 'both');
  const w3 = Math.abs(daM - 1.2) < 1e-6 && freqGhz === 12 && aut === 'uniform';
  const inExample = w3 && mode === chamberExample.mode && rangeM === chamberExample.rangeM
    && reflDb === chamberExample.reflDb && sourceBwDeg === chamberExample.sourceBwDeg;
  function resetExample() {
    setMode(chamberExample.mode);
    setAut(chamberExample.aut);
    setFreqGhz(chamberExample.freqGhz);
    setDaM(chamberExample.daM);
    setLogR(Math.log10(chamberExample.rangeM));
    setReflDb(chamberExample.reflDb);
    setSourceBwDeg(chamberExample.sourceBwDeg);
  }
  const nearDist = w3 ? 0.15 / lambdaM : 4;
  const transferable = electricalD >= 2 && electricalD <= 56;
  const sendToScan = () => {
    if (!onTransfer || !transferable) { onJumpNearField?.(); return; }
    onTransfer({
      autPreset: w3 ? 'circ_dish' : aut === 'uniform' || aut === 'ula16' ? 'uniform_sq' : 'cosine_sq',
      daLambda: electricalD, probeDistLambda: nearDist, spacingLambda: 0.5,
      scanLambda: Math.ceil((electricalD + 2 * nearDist * Math.tan(Math.PI / 6)) * 2) / 2,
      beamDeg: 0, phaseLost: false, edgeWindow: false, planAngleDeg:30,
    });
  };
  const setDistance = (r: number) => { setMode('far_field'); setLogR(Math.log10(Math.max(0.5, Math.min(150, r)))); };
  const refGain = autMeta.nomGainDbi + (aut === 'ula16' ? 10 : 20) * Math.log10(daM * freqGhz / (autMeta.defaultDa * autMeta.defaultFreq));
  const measuredGainDbi = refGain - (mode === 'catr' ? 0.05 : pat.gainBias2dSquareDb / (aut === 'ula16' ? 2 : 1));
  const ratio = rangeM / pat.ffDistM;

  return (
    <div className="sb wide measure8" id="sb-s5">
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">S5</span>
          <span className="sb-title">微波暗室与紧缩场 · 测距缩短后，零点还在吗？</span>
        </div>
        <div className="sb-h-r">
          <button
            type="button"
            className={`ibtn sm${mode === 'far_field' ? ' on' : ''}`}
            aria-pressed={mode === 'far_field'}
            onClick={() => setMode('far_field')}
          >
            远场暗室
          </button>
          <button
            type="button"
            className={`ibtn sm${mode === 'catr' ? ' on' : ''}`}
            aria-pressed={mode === 'catr'}
            onClick={() => setMode('catr')}
          >
            紧缩场 CATR
          </button>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={resetExample}
          >
            <RotateCcw size={13} /> 重置到 10 m
          </button>
        </div>
      </div>

      <HardwareSpecimenStrip
        specimen={SANDBOX_HARDWARE.S5AnechoicChamber}
        variant="sandbox"
        liveStatus={`${mode === 'catr' ? '紧缩场 CATR 准直静区' : `远场暗室 R = ${rangeM.toFixed(1)} m (${(ratio * 100).toFixed(0)}% Rff)`} · 频率 ${freqGhz.toFixed(1)} GHz · 壁面反射 ${reflDb} dB`}
      />

      <div className="m8-invite">
        <strong>{w3 ? '10 m 够用吗？' : '这个测距够用吗？'}看口径边缘的相位差。</strong>
        <span>先比较远场暗室的直接照射与紧缩场。再试下方的参考距离和半程，检查增益及零点。</span>
      </div>
      <div className="sb-ctrl" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        <span style={{ fontSize: 12, color: 'var(--c-ink2)', marginRight: 4 }}>待测天线 (AUT)</span>
        {AUT_PRESETS.map((a) => (
          <button
            key={a.id}
            aria-pressed={aut === a.id && !w3}
            type="button"
            className={`ibtn sm${aut === a.id && !w3 ? ' on' : ''}`}
            onClick={() => {
              setAut(a.id);
              setDaM(a.defaultDa);
              setFreqGhz(a.defaultFreq);
            }}
          >
            {a.label}
          </button>
        ))}
        <button type="button" className="ibtn sm" aria-pressed={inExample} onClick={resetExample}>
          1.2 m 大口径 · 12 GHz · 10 m
        </button>
        <button type="button" className="ibtn sm" onClick={() => {
          setAut('uniform'); setDaM(.30); setFreqGhz(10); setDistance(6);
          setReflDb(-40); setSourceBwDeg(60);
        }}>0.30 m 对照 · 10 GHz · 6 m</button>
      </div>

      <div
        className="sb-ctrl"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(170px, 100%), 1fr))',
          gap: 14,
          borderTop: 'none',
          paddingTop: 0,
        }}
      >
        <label className="ctrl-item">
          <div className="ctrl-top" data-no-math="true">
            <span>工作频率 f</span>
            <span className="num">{freqGhz} GHz (λ={(lambdaM * 1000).toFixed(1)} mm)</span>
          </div>
          <input type="range" min={1} max={40} step={0.5} value={freqGhz} onChange={(e) => setFreqGhz(Number(e.target.value))} />
        </label>

        <label className="ctrl-item">
          <div className="ctrl-top" data-no-math="true">
            <span>{aut === 'ula16' ? '等效取样长度 D' : '待测口径 D'}</span>
            <span className="num">{daM.toFixed(2)} m</span>
          </div>
          <input type="range" min={0.01} max={1.5} step={0.01} value={daM} onChange={(e) => setDaM(Number(e.target.value))} />
        </label>

        <label className="ctrl-item">
          <div className="ctrl-top" data-no-math="true">
            <span>{mode === 'catr' ? '原暗室测距（暂存）' : '暗室测距 R'}</span>
            <span className="num" style={{ color: mode === 'far_field' && ratio < 0.999 ? 'var(--c-warn)' : 'var(--c-ink)' }}>
              {rangeM.toFixed(1)} m ({ratio.toFixed(2)}×)
            </span>
          </div>
          <input
            type="range"
            min={Math.log10(0.5)}
            max={Math.log10(150)}
            disabled={mode === 'catr'}
            step="any"
            value={logR}
            onChange={(e) => setLogR(Number(e.target.value))}
          />
        </label>

        <label className="ctrl-item">
          <div className="ctrl-top" data-no-math="true">
            <span>静区反射电平</span>
            <span className="num" style={{ color: reflDb > reqReflFor30 ? 'var(--c-warn)' : 'var(--c-ink)' }}>
              {reflDb} dB
            </span>
          </div>
          <input type="range" min={-100} max={-20} step={1} value={reflDb} onChange={(e) => setReflDb(Number(e.target.value))} />
        </label>
        <label className="ctrl-item">
          <div className="ctrl-top" data-no-math="true">
            <span>源天线半功率波束宽度</span>
            <output>{mode === 'catr' ? '准直' : `${sourceBwDeg}°`}</output>
          </div>
          <input type="range" min={10} max={180} step={5} disabled={mode === 'catr'} value={sourceBwDeg}
            onChange={(e) => setSourceBwDeg(Number(e.target.value))} />
        </label>
      </div>
      <div className="m8-choices">
        <div className="m8-line">
          <b>远场参考距离 2D²/λ = {pat.ffDistM.toFixed(2)} m</b>
          {([1, 0.5] as const).map((q) => (
            <button key={q} type="button" className="ibtn sm"
              disabled={q * pat.ffDistM < 0.5 || q * pat.ffDistM > 150}
              aria-pressed={mode === 'far_field' && Math.abs(ratio - q) < 0.002}
              onClick={() => setDistance(pat.ffDistM * q)}>
              {q === 1 ? '取参考距离' : '距离减半'} · {(q * pat.ffDistM).toFixed(2)} m
            </button>
          ))}
        </div>
        <div className="m8-line">
          <button type="button" className="ibtn sm" aria-pressed={reflDb <= -95} onClick={() => setReflDb(-100)}>关闭反射</button>
          <button type="button" className="ibtn sm" aria-pressed={reflDb === -40} onClick={() => setReflDb(-40)}>恢复 −40 dB</button>
        </div>
      </div>
      <div className="m8-aside m8-bound">
        {mode === 'catr'
          ? `紧缩场用反射面准直波前。这里假设整面天线都在静区内，用约 ${pat.edgePhaseDeg.toFixed(1)}° 残余相位差估算。静区大小仍要实测。`
          : `按口径中心到边缘的路径差估计，边缘相位落后 ${pat.edgePhaseDeg.toFixed(1)}°，参考限为 22.5°。`}
        {rangeM < daM * 2 && mode === 'far_field' && ' 测距已接近口径尺寸，二次相位近似只能看趋势。'}
        {w3 && ' 本图用相同宽度的均匀口径估计测距影响，S6 可换用圆反射面。'}
        {aut==='ula16' && ' 主图按等效连续口径计算。下方另取 16 元半波间距线阵核对，改变频率时该阵的实际间距随波长重算。'}
      </div>

      {/* Visual Stage */}
      <div className="sb-b">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(290px, 100%), 1fr))',
            gap: 14,
          }}
        >
          {/* Left: Chamber / CATR Schematic + RSS Uncertainty Budget */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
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
                    {/* Sag is illustrative and tracks the edge phase. */}
                    {[109, 159, 209, 249].map((x) => {
                      const bend = Math.min(26, pat.edgePhaseDeg * 0.24);
                      return <path key={x} d={`M ${x - bend} 44 Q ${x + bend} 66 ${x - bend} 88`}
                        stroke="var(--c-geom)" fill="none" strokeWidth={1.3} opacity={0.6} />;
                    })}
                    {/* Direct ray */}
                    <line x1="46" y1="66" x2="270" y2="66" stroke="var(--c-beam)" strokeWidth="1.8" />
                    {/* Wall reflection ray */}
                    <polyline
                      points="46,66 158,20 270,66"
                      fill="none"
                      stroke="var(--c-warn)"
                      strokeWidth={reflDb > reqReflFor30 ? 1.8 : 1.1}
                      strokeDasharray="4 3"
                      opacity={reflDb <= -95 ? 0 : Math.min(1, Math.max(0.25, (reflDb + 80) / 55))}
                    />
                    <rect x="90" y="24" width="136" height="15" rx="3" fill="var(--c-panel)" />
                    <text className="m8-angle-label" x="158" y="35" textAnchor="middle" fontSize="10" fill="var(--c-warn)" fontFamily="var(--font-mono)">
                      {reflDb <= -95 ? '已关闭壁面反射' : `壁面反射 ${reflDb} dB`}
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
                <text className="m8-angle-label" x="282" y="109" textAnchor="middle" fontSize="9.5" fill="var(--c-ink2)" fontFamily="var(--font-mono)">
                  AUT (D={daM.toFixed(2)}m)
                </text>
              </svg>
            </div>

            {/* RSS Uncertainty Budget Card (Iron Rule #4) */}
            <div style={{ background: 'var(--c-bg2)', border: '1px solid var(--c-rule)', borderRadius: 10, padding: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)' }}>
                  合成标准不确定度（RSS 方和根）
                </span>
                <span className="num" style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-geom)' }}>
                  ±{budget.combinedDb.toFixed(2)} dB · k = 2 时 ±{budget.expandedK2Db.toFixed(2)} dB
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
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>
                  仿真测量（实线）与理想远场（虚线）· dB
                </span>
                <span className="num" style={{ fontSize: 11, color: mode === 'far_field' && pat.edgePhaseDeg > 23 ? 'var(--c-warn)' : 'var(--c-ok)' }}>
                  边缘相位差 {mode === 'catr' ? '≈ 3.0° (CATR)' : `${pat.edgePhaseDeg.toFixed(1)}°`}
                </span>
              </div>

              <svg viewBox="0 0 380 215" style={{ width: '100%', height: 'auto', display: 'block' }}>
                {(() => {
                  const halfSpan = electricalD > 24 ? 12 : 45;
                  const xOf = (deg: number) => 38 + ((deg + halfSpan) / (2 * halfSpan)) * 328;
                  const yOf = (db: number) => 16 + ((-Math.max(-55, Math.min(2, db))) / 57) * 174;
                  const subIdx = pat.anglesDeg
                    .map((d, i) => ({ d, i }))
                    .filter((o) => Math.abs(o.d) <= halfSpan);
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
                          <text x="33" y={yOf(db) + 3} textAnchor="end" fontSize="11" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
                            {db}
                          </text>
                        </g>
                      ))}
                      {[-3, -2, -1, 0, 1, 2, 3].map((i) => i * halfSpan / 3).map((deg) => (
                        <text key={deg} x={xOf(deg)} y="206" textAnchor="middle" fontSize="11" fill="var(--c-ink3)" fontFamily="var(--font-mono)">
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

            <div className="m8-aside">
              <b className={reflDb > reqReflFor30 ? 'm8-warn' : ''}>
                测 −30 dB 副瓣，若要把相长和相消的误差都限制在 ±1 dB 内，静区杂散需 ≤ {reqReflFor30.toFixed(2)} dB。
              </b>
              {reflDb > reqReflFor30 ? ' 试把反射降到 −50 dB。' : ' 当前满足这一项要求。'}
            </div>
            {/* Measurement Readouts — EVERY readout carries ± u_c dB & .unc-bar (Iron Rule #4) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(145px, 100%), 1fr))', gap: 8, marginTop: 10 }}>
              <div className="ro">
                <div className="ro-k">估计增益 ± 标准不确定度</div>
                <div className="ro-v num" style={{ fontSize: 14, color: 'var(--c-beam)' }}>
                  {measuredGainDbi.toFixed(2)} ± {budget.combinedDb.toFixed(2)} dBi
                </div>
                <div className="unc-bar" style={{ marginTop: 4 }}>
                  <div className="unc-bar-fill" style={{ width: `${Math.min(100, (budget.combinedDb / 1.5) * 100)}%` }} />
                </div>
              </div>

              <div className="ro">
                <div className="ro-k">均匀口径第一零点 / 副瓣参考角</div>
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

        <div className="m8-aside m8-range-note">
          主图为等效口径主切面。增益按预设标称值与电尺寸估算，预算采用示例标准不确定度。零点、旁瓣读数取均匀口径的两个固定参考角，未叠加反射。
        </div>
        {/* Iron Rule #1 ReconcileCard (P10) */}
        <div style={{ marginTop: 12 }}>
          <ReconcileCard
            title="另取 16 元半波间距点阵，首尾跨度 7.5λ。比较连续口径时取 Nd = 8λ"
            leftLabel="等效口径与二次相位近似"
            leftValue={`增益跌落 ${p10Reconcile.pathABias.toFixed(3)} dB`}
            leftSub={`${mode==='catr'?'等效测距':'测距'}为连续口径参考值的 ${p10Reconcile.rangeRatio.toFixed(2)} 倍`}
            rightLabel="16 元线阵逐元叠加球面波"
            rightValue={`增益跌落 ${p10Reconcile.pathBBias.toFixed(3)} dB`}
            rightSub="不作菲涅耳二次相位近似"
            matches={p10Reconcile.gainBiasDiff < 0.08}
            deltaText={`差值 ${p10Reconcile.gainBiasDiff.toFixed(3)} dB`}
            mismatchTitle="为什么测距太近时两种算法开始分歧？"
            mismatchReason="当距离 R 远小于远场阈值 2D²/λ（接近口径本身尺寸）时，球面波距离 r_n 展开的四次项与 1/r_n 幅度扩散项不再可忽略，口径二次相位近似开始偏离精确球面波叠加。"
            matchNote="在菲涅耳区与远场边界附近，口径 FFT 二次相位模型与离散阵元精确球面波和高度一致。"
          />
        </div>
        {(onTransfer || onJumpNearField) && (
          <div className="m8-callout m8-line">
            <div>
              <b>暗室装不下这段距离，能否把探头移到面前？</b>
              <div>当前口径 {electricalD.toFixed(2)}λ。{!transferable
                ? 'S6 适用口径为 2λ 至 56λ。换一个口径，或直接查看示例。'
                : w3 ? 'S6 将保留尺寸，改用圆反射面，探头距离 0.15 m。'
                : aut === 'uniform' ? '下一步保持口径电尺寸，按 ±30° 规划扫描。'
                : 'S6 只传递电尺寸，使用等效方口径演示扫描。'}</div>
            </div>
            <button type="button" className="ibtn sm" disabled={!transferable && !onJumpNearField} onClick={sendToScan}>
              {onTransfer && transferable ? '带入口径，去 S6 扫描' : '查看 S6 示例'} <ArrowRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
