import { useEffect, useMemo, useState } from 'react';
import { Database, Layers, AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import {
  marginAtExceedance,
  marginCurve,
  availabilityFromMargin,
  acmAverageEfficiency,
  outageFromPercent,
  type AvailabilityLinkSpec,
} from '../../kernel/propAtmo/index';
import { MathProse } from '../RichText.tsx';

export interface S6ExternalPreset {
  seq: number;
  fGhz?: number;
  elDeg?: number;
  r001?: number;
  tClearK?: number;
  direction?: 'downlink' | 'uplink';
  availableMarginDb?: number;
  targetAvail?: number;
}

export interface S6Gate3Status {
  marginDb: number;
  direction: 'downlink' | 'uplink';
  fGhz: number;
  elDeg?: number;
  r001?: number;
  tClearK?: number;
  targetAvail?: number;
  reqTotalDb?: number;
  reqRainDb?: number;
  reqNoiseDb?: number;
  achievedAvailPct?: number;
  onlyAttenuationTrap: boolean;
  passed: boolean;
}

interface S6AvailabilityMarginProps {
  externalPreset?: S6ExternalPreset | null;
  onGate3Update?: (status: S6Gate3Status) => void;
  onWriteBudget?: (payload: {
    rainDb: number;
    noiseDb: number;
    detailRain: string;
    detailNoise: string;
  }) => void;
  onOpenProvenance?: () => void;
}

export function S6AvailabilityMargin({
  externalPreset,
  onGate3Update,
  onWriteBudget,
  onOpenProvenance,
}: S6AvailabilityMarginProps) {
  const [fGhz, setFGhz] = useState(12);
  const [r001, setR001] = useState(50);
  const [elDeg, setElDeg] = useState(40);
  const [tClearK, setTClearK] = useState(120);
  const [tMediumK, setTMediumK] = useState(275);
  const [direction, setDirection] = useState<'downlink' | 'uplink'>('downlink');
  const [targetAvail, setTargetAvail] = useState(99.9);
  const [availableMarginDb, setAvailableMarginDb] = useState(3.3);
  const [enableDiversity, setEnableDiversity] = useState(false);
  const [enableAcm, setEnableAcm] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.fGhz === 'number') setFGhz(externalPreset.fGhz);
    if (typeof externalPreset.elDeg === 'number') setElDeg(externalPreset.elDeg);
    if (typeof externalPreset.r001 === 'number') setR001(externalPreset.r001);
    if (typeof externalPreset.tClearK === 'number') setTClearK(externalPreset.tClearK);
    if (externalPreset.direction) setDirection(externalPreset.direction);
    if (typeof externalPreset.availableMarginDb === 'number') setAvailableMarginDb(externalPreset.availableMarginDb);
    if (typeof externalPreset.targetAvail === 'number') setTargetAvail(externalPreset.targetAvail);
  }, [externalPreset]);

  const spec: AvailabilityLinkSpec = useMemo(
    () => ({
      fGhz,
      r001,
      elDeg,
      latDeg: 31,
      hsKm: 0,
      h0Km: 4.5,
      pol: 'C',
      tClearK,
      tMediumK,
      direction,
    }),
    [fGhz, r001, elDeg, tClearK, tMediumK, direction],
  );

  // Target exceedance p = 100 - targetAvail (%)
  const targetP = Math.max(0.001, Math.min(5, 100 - targetAvail));
  const targetReq = useMemo(() => marginAtExceedance(spec, targetP), [spec, targetP]);
  const targetOutage = useMemo(() => outageFromPercent(targetP), [targetP]);

  // Achieved availability from current availableMarginDb (real two-account vs attenuation-only)
  const achieved = useMemo(() => availabilityFromMargin(spec, availableMarginDb), [spec, availableMarginDb]);
  const achievedAttenOnly = useMemo(
    () => availabilityFromMargin({ ...spec, direction: 'uplink' }, availableMarginDb),
    [spec, availableMarginDb],
  );

  // Site diversity illustrative gain (two stations ~30 km apart typically cut deep rain fades significantly)
  const effectiveMarginWithDiv = enableDiversity ? availableMarginDb * 1.45 + 2.5 : availableMarginDb;
  const achievedWithDiv = useMemo(
    () => (enableDiversity ? availabilityFromMargin(spec, effectiveMarginWithDiv) : null),
    [enableDiversity, spec, effectiveMarginWithDiv],
  );

  // ACM Shannon-gap spectral efficiency
  const acmStats = useMemo(
    () => (enableAcm ? acmAverageEfficiency(spec, 14 + availableMarginDb * 0.4, 3.0, 0.0) : null),
    [enableAcm, spec, availableMarginDb],
  );

  // Curve points across p ∈ [0.001%, 5%]
  const curvePts = useMemo(() => {
    const pList: number[] = [];
    for (let i = 0; i <= 40; i++) {
      const lp = -3 + ((Math.log10(5) - -3) * i) / 40;
      pList.push(Math.pow(10, lp));
    }
    return marginCurve(spec, pList);
  }, [spec]);

  // Gate G3 live status (Ku 12 GHz, 40°, R_0.01=50, downlink, 99.9% -> margin ∈ [6.7, 7.5] dB)
  useEffect(() => {
    if (!onGate3Update) return;
    const isKuDownlink = fGhz === 12 && direction === 'downlink';
    const onlyAttenuationTrap = isKuDownlink && availableMarginDb >= 2.8 && availableMarginDb <= 4.0;
    const passed = isKuDownlink && availableMarginDb >= 6.7 && availableMarginDb <= 7.5;
    onGate3Update({
      marginDb: availableMarginDb,
      direction,
      fGhz,
      elDeg,
      r001,
      tClearK,
      targetAvail,
      reqTotalDb: targetReq.totalMarginDb,
      reqRainDb: targetReq.apDb,
      reqNoiseDb: targetReq.gtDegDb,
      achievedAvailPct: achieved.availabilityPct,
      onlyAttenuationTrap,
      passed,
    });
  }, [
    availableMarginDb,
    direction,
    fGhz,
    elDeg,
    r001,
    tClearK,
    targetAvail,
    targetReq.totalMarginDb,
    targetReq.apDb,
    targetReq.gtDegDb,
    achieved.availabilityPct,
    onGate3Update,
  ]);

  // SVG plot geometry
  const W = 580;
  const H = 310;
  const padL = 52;
  const padR = 30;
  const padT = 22;
  const padB = 46;
  const yMax = Math.max(18, Math.min(60, (curvePts[0]?.totalMarginDb ?? 20) * 1.08));

  const mapX = (p: number) => {
    const frac = (Math.log10(5) - Math.log10(Math.max(0.001, Math.min(5, p)))) / (Math.log10(5) - -3);
    return padL + frac * (W - padL - padR);
  };
  const mapY = (db: number) => H - padB - (Math.min(yMax, Math.max(0, db)) / yMax) * (H - padT - padB);

  const attenPath = curvePts
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mapX(pt.p).toFixed(1)} ${mapY(pt.apDb).toFixed(1)}`)
    .join(' ');
  const totalPath = curvePts
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mapX(pt.p).toFixed(1)} ${mapY(pt.totalMarginDb).toFixed(1)}`)
    .join(' ');

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ySvg = ((e.clientY - rect.top) / rect.height) * H;
    const frac = Math.max(0, Math.min(1, (H - padB - ySvg) / (H - padT - padB)));
    setAvailableMarginDb(Number((frac * yMax).toFixed(1)));
  };

  return (
    <MathProse>
    <div className="sandbox" id="sandbox-S6">
      <div className="sb-h">
        <div className="sb-title">
          <span className="tag">S6</span>
          <span>可用度与雨衰余量设计台（综合计入衰减与噪声温升）</span>
        </div>
        <div className="sb-acts">
          <span className="tag-badge" style={{ fontSize: 11, color: 'var(--c-approx)' }}>
            气候：示意预设 R₀.₀₁={r001} mm/h · θ_e={elDeg}°
          </span>
          {onOpenProvenance && (
            <button type="button" className="ibtn sm" onClick={onOpenProvenance}>
              <Database size={12} /> 数据来源
            </button>
          )}
          <button
            type="button"
            className="ibtn sm"
            onClick={() => {
              setFGhz(12);
              setR001(50);
              setElDeg(40);
              setTClearK(120);
              setTMediumK(275);
              setDirection('downlink');
              setTargetAvail(99.9);
              setAvailableMarginDb(3.3);
              setEnableDiversity(false);
              setEnableAcm(false);
            }}
          >
            <RotateCcw size={12} /> 复位
          </button>
        </div>
      </div>

      {/* Main 60% Exceedance Curves | 40% Target & Countermeasures */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.4fr) minmax(260px, 1fr)',
          gap: 0,
        }}
        className="ch10-s6-grid"
      >
        {/* Left: Exceedance Curves */}
        <div style={{ padding: '10px 12px 6px', borderRight: '1px solid var(--c-rule)', background: 'var(--c-paper)' }}>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            style={{ width: '100%', height: 'auto', display: 'block', cursor: 'ns-resize' }}
            onClick={handleSvgClick}
            role="img"
            aria-label="仅衰减 Ap 与总雨衰恶化 M_rain 超越概率曲线对比"
          >
            {/* Grid */}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const v = yMax * f;
              return (
                <g key={f}>
                  <line x1={padL} y1={mapY(v)} x2={W - padR} y2={mapY(v)} stroke="var(--c-rule)" strokeWidth="1" />
                  <text x={padL - 7} y={mapY(v) + 3.5} textAnchor="end" fontSize="10" fill="var(--c-ink3)" className="num">
                    {v.toFixed(0)}
                  </text>
                </g>
              );
            })}
            {[5, 1, 0.1, 0.01, 0.001].map((p) => (
              <g key={p}>
                <line x1={mapX(p)} y1={padT} x2={mapX(p)} y2={H - padB} stroke="var(--c-rule)" strokeWidth="1" strokeDasharray="2 3" />
                <text x={mapX(p)} y={H - padB + 14} textAnchor="middle" fontSize="9.5" fill="var(--c-ink3)" className="num">
                  {p}%
                </text>
                <text x={mapX(p)} y={H - padB + 26} textAnchor="middle" fontSize="8.5" fill="var(--c-ink3)" className="num">
                  {p === 0.001 ? '99.999%' : p === 0.01 ? '99.99%' : p === 0.1 ? '99.9%' : p === 1 ? '99%' : '95%'}
                </text>
              </g>
            ))}

            {/* Axes */}
            <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="var(--c-ink2)" strokeWidth="1.2" />
            <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="var(--c-ink2)" strokeWidth="1.2" />

            {/* Curve 1: Attenuation only (dashed, explicitly labeled "仅衰减") */}
            <path d={attenPath} fill="none" stroke="var(--c-phase)" strokeWidth="2" strokeDasharray="6 4" />
            {/* Curve 2: Total rain degradation (Attenuation + Noise) */}
            <path d={totalPath} fill="none" stroke="var(--c-warn)" strokeWidth="2.8" />

            {/* Horizontal Available Margin line */}
            <line
              x1={padL}
              y1={mapY(availableMarginDb)}
              x2={W - padR}
              y2={mapY(availableMarginDb)}
              stroke="var(--c-geom)"
              strokeWidth="2"
            />
            <rect
              x={padL + 6}
              y={Math.max(padT + 2, mapY(availableMarginDb) - 21)}
              width="148"
              height="18"
              rx="4"
              fill="var(--c-geom)"
            />
            <text
              x={padL + 12}
              y={Math.max(padT + 14, mapY(availableMarginDb) - 9)}
              fontSize="10.5"
              fill="var(--c-paper)"
              fontWeight="600"
              className="num"
            >
              当前可用余量 {availableMarginDb.toFixed(1)} dB
            </text>

            {/* Target p vertical line */}
            <line
              x1={mapX(targetP)}
              y1={padT}
              x2={mapX(targetP)}
              y2={H - padB}
              stroke="var(--c-beam)"
              strokeWidth="1.2"
              strokeDasharray="4 3"
            />

            {/* Intersection dots */}
            <circle
              cx={mapX(achieved.p)}
              cy={mapY(availableMarginDb)}
              r="5"
              fill="var(--c-warn)"
              stroke="var(--c-paper)"
              strokeWidth="1.5"
            />
            {direction === 'downlink' && (
              <circle
                cx={mapX(achievedAttenOnly.p)}
                cy={mapY(availableMarginDb)}
                r="4.2"
                fill="var(--c-phase)"
                stroke="var(--c-paper)"
                strokeWidth="1.2"
              />
            )}

            {/* Legend inside chart */}
            <g transform={`translate(${padL + 10}, ${padT + 6})`}>
              <line x1="0" y1="6" x2="22" y2="6" stroke="var(--c-warn)" strokeWidth="2.8" />
              <text x="27" y="10" fontSize="10.5" fill="var(--c-ink)" fontWeight="600">
                {direction === 'downlink' ? '总恶化 M_雨(p)：衰减 + 噪声温升' : '上行总恶化 (= A_p)'}
              </text>
              <line x1="0" y1="22" x2="22" y2="22" stroke="var(--c-phase)" strokeWidth="2" strokeDasharray="5 3" />
              <text x="27" y="26" fontSize="10.5" fill="var(--c-ink2)">
                仅衰减 A_p（忽略噪声温升）
              </text>
            </g>

            <text x={(padL + W - padR) / 2} y={H - 3} textAnchor="middle" fontSize="10.5" fill="var(--c-ink2)">
              时间百分比 p / 对应可用度（点击图内可设定余量高度）
            </text>
            <text
              x={14}
              y={(padT + H - padB) / 2}
              textAnchor="middle"
              fontSize="10.5"
              fill="var(--c-ink2)"
              transform={`rotate(-90 14 ${(padT + H - padB) / 2})`}
            >
              所需余量 / 衰减 (dB)
            </text>
          </svg>
        </div>

        {/* Right: Controls & Two-Account Breakdown */}
        <div style={{ padding: '12px 14px', background: 'var(--c-sunk)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Direction + Frequency quick switch */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`ibtn sm${direction === 'downlink' ? ' active' : ''}`}
                onClick={() => setDirection('downlink')}
              >
                下行（含噪声温升）
              </button>
              <button
                type="button"
                className={`ibtn sm${direction === 'uplink' ? ' active' : ''}`}
                onClick={() => setDirection('uplink')}
              >
                上行（仅衰减）
              </button>
            </div>
            <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
              <span style={{ fontSize: 11.5, color: 'var(--c-ink3)', marginRight: 2 }}>频段：</span>
              {[12, 20, 30].map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`ibtn sm${fGhz === f ? ' active' : ''}`}
                  onClick={() => setFGhz(f)}
                >
                  {f} GHz
                </button>
              ))}
            </div>
          </div>

          {/* Target Availability presets */}
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--c-ink2)', marginBottom: 4 }}>
              目标可用度：<strong className="num">{targetAvail}%</strong>（p = {targetP.toFixed(targetP < 0.05 ? 3 : 2)}%，年断{' '}
              {targetOutage.minutes >= 120 ? `${targetOutage.hours.toFixed(2)} h` : `${targetOutage.minutes.toFixed(1)} min`}）
            </div>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {[99, 99.9, 99.95, 99.99].map((av) => (
                <button
                  key={av}
                  type="button"
                  className={`ibtn sm${Math.abs(targetAvail - av) < 1e-4 ? ' active' : ''}`}
                  onClick={() => setTargetAvail(av)}
                >
                  {av}%
                </button>
              ))}
            </div>
          </div>

          {/* Two-Account Requirement Card */}
          <div
            style={{
              background: 'var(--c-paper)',
              border: '1px solid var(--c-rule)',
              borderRadius: 8,
              padding: '10px 12px',
              fontSize: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
            }}
          >
            <div style={{ fontWeight: 600, color: 'var(--c-ink)' }}>
              达到 {targetAvail}% 所需的衰减与噪声总余量（{fGhz} GHz, θ_e={elDeg}°, R₀.₀₁={r001} 示意）
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>① 雨致信号衰减 A_p：</span>
              <strong className="num" style={{ color: 'var(--c-phase)' }}>{targetReq.apDb.toFixed(2)} dB</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>② 噪声温升 ΔT → G/T 恶化：</span>
              <strong className="num" style={{ color: 'var(--c-warn)' }}>
                {direction === 'downlink'
                  ? `+${targetReq.deltaTK.toFixed(1)} K → +${targetReq.gtDegDb.toFixed(2)} dB`
                  : '0 K（上行卫星看热地球，不计）'}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--c-rule)', paddingTop: 5 }}>
              <span style={{ fontWeight: 600 }}>所需总雨衰余量 M_雨：</span>
              <strong className="num" style={{ fontSize: 15, color: 'var(--c-warn)' }}>
                {targetReq.totalMarginDb.toFixed(2)} dB
              </strong>
            </div>
          </div>

          {/* M6 Trap Callout */}
          {direction === 'downlink' && (
            <div
              style={{
                padding: '8px 10px',
                borderRadius: 6,
                background: 'color-mix(in srgb, var(--c-warn) 10%, var(--c-paper))',
                border: '1px solid color-mix(in srgb, var(--c-warn) 32%, var(--c-rule))',
                fontSize: 11.5,
                lineHeight: '17px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 600, color: 'var(--c-warn)' }}>
                <AlertTriangle size={13} /> M6 对照：若漏算噪声温升会高估多少？
              </div>
              <div style={{ color: 'var(--c-ink2)', marginTop: 3 }}>
                当前 <strong className="num">{availableMarginDb.toFixed(2)} dB</strong> 余量：
                仅按衰减算以为能达 <strong className="num">{achievedAttenOnly.availabilityPct.toFixed(3)}%</strong>（年断 {achievedAttenOnly.outageHours.toFixed(1)} h）；
                计入噪声后真实仅 <strong className="num" style={{ color: 'var(--c-warn)' }}>{achieved.availabilityPct.toFixed(3)}%</strong>（年断{' '}
                <strong className="num">{achieved.outageHours >= 2 ? `${achieved.outageHours.toFixed(1)} h` : `${achieved.outageMin.toFixed(0)} min`}</strong>）！
              </div>
            </div>
          )}

          {/* Countermeasures toggles */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11.5 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--c-ink2)' }}>
              <input type="checkbox" checked={enableDiversity} onChange={(e) => setEnableDiversity(e.target.checked)} />
              启用站点分集（双站 ~30 km 示意增益）
            </label>
            {achievedWithDiv && (
              <div style={{ fontSize: 11, color: 'var(--c-ok)', paddingLeft: 20 }}>
                分集后等效可用度提升至 <strong className="num">{achievedWithDiv.availabilityPct.toFixed(3)}%</strong>（年断 {achievedWithDiv.outageMin.toFixed(1)} min）
              </div>
            )}
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--c-ink2)' }}>
              <input type="checkbox" checked={enableAcm} onChange={(e) => setEnableAcm(e.target.checked)} />
              启用 ACM 自适应编码调制（教学香农间隙 Γ=3 dB）
            </label>
            {acmStats && (
              <div style={{ fontSize: 11, color: 'var(--c-beam)', paddingLeft: 20 }}>
                年均频谱效率 <strong className="num">{acmStats.avgBpsHz.toFixed(2)} bit/s/Hz</strong> · 极端暴雨仍断{' '}
                <strong className="num">{acmStats.lowestModeOutageMin.toFixed(1)} min/年</strong>
              </div>
            )}
          </div>

          {onWriteBudget && (
            <button
              type="button"
              className="ibtn sm"
              style={{ justifyContent: 'center' }}
              onClick={() => {
                onWriteBudget({
                  rainDb: targetReq.apDb,
                  noiseDb: targetReq.gtDegDb,
                  detailRain: `A_${targetP.toFixed(targetP < 0.05 ? 3 : 2)}% = ${targetReq.apDb.toFixed(2)} dB (${fGhz} GHz, R₀.₀₁=${r001} 示意, θ_e=${elDeg}°)`,
                  detailNoise: `ΔT = +${targetReq.deltaTK.toFixed(1)} K → G/T −${targetReq.gtDegDb.toFixed(2)} dB (T_晴=${tClearK} K, T_m=${tMediumK} K)`,
                });
                setToast(`已写入瀑布图：雨衰 ${targetReq.apDb.toFixed(2)} + 噪声 ${targetReq.gtDegDb.toFixed(2)} = ${targetReq.totalMarginDb.toFixed(2)} dB`);
                setTimeout(() => setToast(null), 3200);
              }}
            >
              <Layers size={12} /> 将衰减与噪声温升写入链路预算「大气与雨」
            </button>
          )}
          {toast && (
            <div style={{ fontSize: 11, color: 'var(--c-ok)', display: 'flex', alignItems: 'center', gap: 4 }}>
              <CheckCircle2 size={12} /> {toast}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Sliders */}
      <div className="ctrl-grid" style={{ padding: '12px 16px', borderTop: '1px solid var(--c-rule)' }}>
        <label className="ctrl">
          <span>
            设定链路可用雨衰余量 <strong className="num">{availableMarginDb.toFixed(2)} dB</strong>
          </span>
          <input
            type="range"
            min={0.5}
            max={35}
            step={0.1}
            value={availableMarginDb}
            onChange={(e) => setAvailableMarginDb(Number(e.target.value))}
          />
        </label>
        <label className="ctrl">
          <span>
            晴空系统噪声 T_晴 <strong className="num">{tClearK} K</strong>
          </span>
          <input type="range" min={50} max={400} step={5} value={tClearK} onChange={(e) => setTClearK(Number(e.target.value))} />
        </label>
        <label className="ctrl">
          <span>
            雨强 R₀.₀₁ (示意) <strong className="num">{r001} mm/h</strong>
          </span>
          <input type="range" min={10} max={120} step={5} value={r001} onChange={(e) => setR001(Number(e.target.value))} />
        </label>
        <label className="ctrl">
          <span>
            仰角 θ_e <strong className="num">{elDeg}°</strong>
          </span>
          <input type="range" min={10} max={85} step={1} value={elDeg} onChange={(e) => setElDeg(Number(e.target.value))} />
        </label>
      </div>
    </div>
      </MathProse>
  );
}
