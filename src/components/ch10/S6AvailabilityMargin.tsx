import { useEffect, useMemo, useState } from 'react';
import { Database, Layers, AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import {
  marginAtExceedance,
  marginCurve,
  availabilityFromMargin,
  acmAverageEfficiency,
  outageFromPercent,
  totalRainMarginDb,
  type AvailabilityLinkSpec,
} from '../../kernel/propAtmo/index';
import { DesignBar, useDesign } from '../../chapters/ch10/design';
import { defaults, downlink, gasLoss, type LinkDesign } from '../../chapters/ch10/designModel';
import { MathProse } from '../RichText.tsx';
import { rainBudgetReport } from '../../utils/linkLabReports.ts';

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
  report?: ReturnType<typeof rainBudgetReport>;
  onlyAttenuationTrap: boolean;
  passed: boolean;
}

interface S6AvailabilityMarginProps {
  externalPreset?: S6ExternalPreset | null;
  onGate3Update?: (status: S6Gate3Status) => void;
  onWriteBudget?: (payload: {
    gasDb: number;
    detailGas: string;
    rainDb: number;
    noiseDb: number;
    detailRain: string;
    detailNoise: string;
  }) => void;
  onOpenProvenance?: () => void;
}

const exercise: LinkDesign = {...defaults.W1, elDeg:40, proposedMarginDb:3.3, gasMode:'p676'};
const pct = (n: number) => Number(n.toFixed(5));

function RainCompensation({d, change}: {d: LinkDesign; change:(patch:Partial<LinkDesign>)=>void}) {
  const attenuation = d.rainDb;
  const setAttenuation = (rainDb:number) => change({rainDb, rainMode:'fixed'});
  const [boost, setBoost] = useState<'off'|'carrier'|'all'>('off');
  const rain = totalRainMarginDb(attenuation,d.tClearK,d.tMediumK);
  const power = boost === 'off' ? 0 : boost === 'carrier' ? attenuation : rain.totalDb;
  const carrier = power - attenuation;
  const values: Array<[string,number]> = [['载波变化',carrier],['噪声变化',rain.gtDegDb],['载噪比变化',carrier-rain.gtDegDb]];
  return <div className="atm-inset">
    <strong>先看一场雨 · 下行接收机</strong>
    <div className="atm-row">
      <label htmlFor="atm-rain-single">载波衰减 {attenuation.toFixed(1)} dB</label>
      <input id="atm-rain-single" type="range" min={0} max={40} step={0.1} value={attenuation} onChange={e=>setAttenuation(Number(e.target.value))}/>
      <button type="button" className="ibtn sm" onClick={()=>{setAttenuation(3);setBoost('off')}}>回到 3 dB 雨衰</button>
    </div>
    <div className="atm-row">
      {([['off','不补偿'],['carrier','只补回载波'],['all','恢复载噪比']] as const).map(([key,label]) =>
        <button key={key} type="button" aria-pressed={boost===key} className={`ibtn sm${boost===key?' active':''}`} onClick={()=>setBoost(key)}>{label}</button>)}
      <span>发射功率增加 {power.toFixed(2)} dB</span>
    </div>
    <div className="atm-noise" aria-label="相对晴空的变化，向左减小，向右增大">
      {values.map(([key,n])=><div key={key} style={{display:'contents'}}>
        <span>{key}</span>
        <div style={{background:'linear-gradient(90deg,#f2f5f9 49.8%,#647580 49.8% 50.2%,#f2f5f9 50.2%)',paddingBlock:4}}>
          <i style={{marginLeft:(50+Math.min(0,n)*100/(2*Math.max(10,rain.totalDb)))+'%',width:Math.abs(n)*100/(2*Math.max(10,rain.totalDb))+'%',background:n < 0?'#b65426':'#226ba2'}}/>
        </div>
        <b>{n.toFixed(2)} dB</b>
      </div>)}
    </div>
    <div className="atm-readout">中线表示晴空。晴空 {d.tClearK} K，加上雨层贡献的 {(rain.tSysK-d.tClearK).toFixed(1)} K，系统噪温为 {rain.tSysK.toFixed(1)} K。
      {attenuation===0 ? '没有雨致衰减，也没有额外温升。' : boost==='off' ? '把载波补到中线，下面的载噪比能一起回去吗？' :
        boost==='carrier' ? '载波恢复了，但噪声仍高出 ' + rain.gtDegDb.toFixed(2) + ' dB。' :
        '抵消全部损失，需要把发射功率增至原来的 ' + (10 ** (power/10)).toFixed(2) + ' 倍。'}</div>
    <div className="atm-readout">调节载波衰减同步改变当前方案的固定雨衰，年统计仍按气候资料计算。</div>
    <strong>再看一年 · 这种衰减会出现多久？</strong>
    <div className="atm-readout">上面固定一场雨，只比较瞬时功率。下面沿用频段与气候资料，按 365.25 天折算年中断时间，曲线显示 0.001% 至 5% 的年超越概率。低轨按选定仰角作静态对照，不能替代星座覆盖率。</div>
  </div>;
}

export function S6AvailabilityMargin({
  externalPreset,
  onGate3Update,
  onWriteBudget,
  onOpenProvenance,
}: S6AvailabilityMarginProps) {
  const shared = useDesign('sat');
  const [local, setLocal] = useState<LinkDesign | null>(null);
  const d = local ?? shared.d;
  function edit(changes: Partial<LinkDesign>) {
    if (local) setLocal(v => v && ({...v,...changes}));
    else shared.edit(changes);
  }
  const {fGhz, r001, elDeg, tClearK, tMediumK, direction, targetAvailPct: targetAvail, proposedMarginDb: availableMarginDb} = d;
  const clearMargin = downlink(d,'none').marginDb;
  const setAvailableMarginDb = (proposedMarginDb: number) => edit({proposedMarginDb});
  const [practiceRound, setPracticeRound] = useState(0);
  function resetPractice() {
    setPracticeRound(v => v + 1);
    setLocal(exercise);
    setEnableDiversity(false);
    setEnableAcm(false);
  }
  const [enableDiversity, setEnableDiversity] = useState(false);
  const [enableAcm, setEnableAcm] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!externalPreset) return;
    const p = externalPreset;
    setPracticeRound(v => v + 1);
    setLocal({...exercise, fGhz:p.fGhz ?? exercise.fGhz, r001:p.r001 ?? exercise.r001,
      elDeg:p.elDeg ?? exercise.elDeg,tClearK:p.tClearK ?? exercise.tClearK,
      direction:p.direction ?? exercise.direction, proposedMarginDb:p.availableMarginDb ?? exercise.proposedMarginDb,
      targetAvailPct:p.targetAvail ?? exercise.targetAvailPct});
  }, [externalPreset]);

  const spec: AvailabilityLinkSpec = d;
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
    () => (enableAcm ? acmAverageEfficiency(spec, 14 + availableMarginDb * 0.4, 0.0, 3.0) : null),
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

  // Gate G3 live status (Ku 12 GHz, 40°, R_0.01=50, downlink, 99.9% -> margin ∈ [6.71016, 7.5] dB)
  useEffect(() => {
    if (!onGate3Update) return;
    const isKuDownlink = fGhz === 12 && direction === 'downlink' && elDeg === 40 && r001 === 50 && tClearK === 120 &&
      tMediumK === 275 && targetAvail === 99.9 && d.latDeg === 31 && d.hsKm === 0 && d.h0Km === 4.5 && d.pol === 'C';
    const onlyAttenuationTrap = isKuDownlink && availableMarginDb >= 2.8 && availableMarginDb <= 4.0;
    const passed = isKuDownlink && availableMarginDb >= targetReq.totalMarginDb && availableMarginDb <= 7.5;
    onGate3Update({
      marginDb: availableMarginDb,
      direction,
      fGhz,
      report: rainBudgetReport(d, targetReq, achieved.availabilityPct),
      onlyAttenuationTrap,
      passed,
    });
  }, [
    d, availableMarginDb,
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
  const yMax = Math.max(18, availableMarginDb, (curvePts[0]?.totalMarginDb ?? 20) * 1.08);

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
    setAvailableMarginDb(Math.min(5000,Number((frac * yMax).toFixed(1))));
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
            onClick={resetPractice}
          >
            <RotateCcw size={12} /> 载入 G3 · 12 GHz 下行
          </button>
        </div>
      </div>

      {local ? <div className="atm-design atm-row">
        <strong>独立练习 · 保留原来的 {shared.id} 设计</strong>
        <button type="button" className="ibtn sm" onClick={()=>setLocal(null)}>返回共享设计</button>
      </div> : <DesignBar scope="sat"/>}
      <RainCompensation key={local?'G3-'+practiceRound:shared.id} d={d} change={edit}/>
      {!local && direction === 'downlink' && <div className="atm-inset atm-row">
        <span>{shared.id==='W2'?'10.4 固定站':'10.5 工作仰角边缘'}的晴空余量为 {clearMargin.toFixed(2)} dB。</span>
        {clearMargin>0 ? <button className="ibtn sm" type="button" onClick={()=>setAvailableMarginDb(Number(clearMargin.toFixed(3)))}>用这份余量校核全年</button>
        : <span className="atm-warn">晴空已低于门限。先调整接收增益，再校核降雨。</span>}
      </div>}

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
          <div className="atm-inset">
            <label>设定链路可用雨衰余量　<strong>{availableMarginDb.toFixed(2)} dB</strong>
              <input type="range" min={0} max={Math.ceil(Math.max(35, targetReq.totalMarginDb*1.15, availableMarginDb))} step={.1}
                value={availableMarginDb} onChange={e=>setAvailableMarginDb(Number(e.target.value))}/></label>
            <div className="atm-row">
              <button type="button" className="ibtn sm" onClick={()=>setAvailableMarginDb(Math.ceil(targetReq.apDb*10)/10)}>只留载波衰减</button>
              {local && <button type="button" className="ibtn sm" onClick={()=>setAvailableMarginDb(7.5)}>按上限 7.5 dB</button>}
              <button type="button" className="ibtn sm" onClick={()=>setAvailableMarginDb(Math.ceil(targetReq.totalMarginDb*10)/10)}>按目标向上取整至 0.1 dB</button>
            </div>
            <div className="atm-amounts">
              <div>目标 {targetAvail}% · 需预留<b>{targetReq.totalMarginDb.toFixed(2)} dB</b></div>
              <div>年允许中断<b>{targetOutage.minutes.toFixed(1)} min</b></div>
              <div>按余量估计<b>{achieved.p<.001?'≤ 5.3':achieved.p>5?'≥ 26298':achieved.outageMin.toFixed(1)} min</b></div>
            </div>
            {local && <div className="atm-readout">G3 最多可留 7.5 dB，{targetReq.totalMarginDb > 7.5 ? `即使用满仍差 ${(targetReq.totalMarginDb - 7.5).toFixed(2)} dB。` : '可在预算内达标。'}{availableMarginDb > 7.5 && '这项设计已超出题设预算。'}</div>}
            <div className="atm-readout">{availableMarginDb>=targetReq.totalMarginDb ? '达到目标。余量多出 ' + (availableMarginDb-targetReq.totalMarginDb).toFixed(2) : '尚未达标。余量缺口为 ' + (targetReq.totalMarginDb-availableMarginDb).toFixed(2)} dB。{(achieved.p<.001 || achieved.p>5) && '交点超出图示范围，只读界限。'}</div>
          </div>
        </div>

        {/* Right: Controls & Two-Account Breakdown */}
        <div style={{ padding: '12px 14px', background: 'var(--c-sunk)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Direction + Frequency quick switch */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`ibtn sm${direction === 'downlink' ? ' active' : ''}`}
                onClick={() => edit({direction:'downlink'})}
              >
                下行（含噪声温升）
              </button>
              <button
                type="button"
                className={`ibtn sm${direction === 'uplink' ? ' active' : ''}`}
                onClick={() => edit({direction:'uplink'})}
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
                  onClick={() => edit({fGhz:f})}
                >
                  {f} GHz
                </button>
              ))}
            </div>
          </div>

          {/* Target Availability presets */}
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--c-ink2)', marginBottom: 4 }}>
              目标可用度：<strong className="num">{pct(targetAvail)}%</strong>（p = {targetP.toFixed(targetP < 0.05 ? 3 : 2)}%，年断{' '}
              {targetOutage.minutes >= 120 ? `${targetOutage.hours.toFixed(2)} h` : `${targetOutage.minutes.toFixed(1)} min`}）
            </div>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {[99, 99.9, 99.95, 99.99, 99.999].map((av) => (
                <button
                  key={av}
                  type="button"
                  className={`ibtn sm${Math.abs(targetAvail - av) < 1e-4 ? ' active' : ''}`}
                  onClick={() => edit({targetAvailPct:av})}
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
              达到 {pct(targetAvail)}% 所需的衰减与噪声总余量（{fGhz} GHz, θ_e={elDeg}°, R₀.₀₁={r001} 示意）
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
                仅按衰减估计为 <strong className="num">{achievedAttenOnly.availabilityPct.toFixed(3)}%</strong>（年断 {achievedAttenOnly.outageHours.toFixed(1)} h）；
                计入噪声后约为 <strong className="num" style={{ color: 'var(--c-warn)' }}>{achieved.availabilityPct.toFixed(3)}%</strong>（年断{' '}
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
                  gasDb: gasLoss(d), detailGas: fGhz + ' GHz · ' + elDeg + '° · ' + (d.gasMode==='manual'?'天顶 0.10 dB / sin θₑ':'P.676'),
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
          <span>等效雨层温度 <strong className="num">{tMediumK} K</strong></span>
          <input type="range" min={240} max={310} step={1} value={tMediumK} onChange={e=>edit({tMediumK:Number(e.target.value)})}/>
        </label>
        <label className="ctrl">
          <span>
            晴空系统噪声 T_晴 <strong className="num">{tClearK} K</strong>
          </span>
          <input type="range" min={50} max={400} step={5} value={tClearK} onChange={(e) => edit({tClearK:Number(e.target.value)})} />
        </label>
        <label className="ctrl">
          <span>
            雨强 R₀.₀₁ (示意) <strong className="num">{r001} mm/h</strong>
          </span>
          <input type="range" min={5} max={150} step={1} value={r001} onChange={(e) => edit({r001:Number(e.target.value)})} />
        </label>
        <label className="ctrl">
          <span>
            仰角 θ_e <strong className="num">{elDeg}°</strong>
          </span>
          <input type="range" min={5} max={!local && shared.id==='W1'?85:90} step={.1} value={elDeg} onChange={(e) => edit({elDeg:Number(e.target.value)})} />
        </label>
      </div>
    </div>
      </MathProse>
  );
}
