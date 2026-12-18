import { useMemo, useState, type PointerEvent } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  checkChuPoint,
  CHU_REFERENCE_ANTENNAS,
  chuFbwMax,
  chuQmin,
  evaluateChuLimit,
  kaFromMaxDim,
  type ChuPolarization,
} from '../../kernel/wire/index.ts';
import { LabExpand } from './LabExpand.tsx';

export interface S8State {
  ka: number;
  yAxis: 'fbw' | 'q' | 'bw_eta';
  pol: ChuPolarization;
  etaRad: number; // 0.01..1.0
  userFbwPct: number;
  calcDimCm: number;
  calcFreqMhz: number;
}

interface S8ChuLimitChartProps {
  state: S8State;
  onChange: (next: Partial<S8State>) => void;
}

const SIZE_PRESETS = [
  { label: '433.92 MHz · 5 cm (C4)', dimCm: 5, freqMhz: 433.92, fbwPct: 0.39 },
  { label: '433 MHz · 3 cm · 4.6%', dimCm: 3, freqMhz: 433, fbwPct: 4.6 },
  { label: '2.45 GHz · 1 cm 芯片', dimCm: 1.0, freqMhz: 2450, fbwPct: 3.5 },
  { label: 'ka = 0.50 · 目标 7%', dimCm: .50 / kaFromMaxDim(.01, 1000), freqMhz: 1000, fbwPct: 7.0 },
];


const BAND_TRIALS = [
  { label: '30 cm · 无耗', dimCm: 30, etaRad: 1 },
  { label: '30 cm · 效率 60%', dimCm: 30, etaRad: .6 },
  { label: '35 cm · 无耗', dimCm: 35, etaRad: 1 },
];

export function bandTrial(index: number): S8State {
  const { dimCm, etaRad } = BAND_TRIALS[index];
  return {
    ka: kaFromMaxDim(dimCm / 100, 100), calcDimCm: dimCm, calcFreqMhz: 100,
    etaRad, pol: 'linear', userFbwPct: 3, yAxis: 'fbw',
  };
}

// D8, steps 6c–7. Assume a matched centre and frequency-independent efficiency
// across a single narrow resonance. One watt is incident at the feedline.
export function probeResonance(q: number, eta: number, delta: number) {
  const x = Math.abs(q * delta);
  const accepted = 1 / (1 + x*x);
  const vswr = (Math.hypot(1, x) + x) ** 2;
  return {
    vswr, reflected: 1 - accepted, radiated: accepted * eta, heat: accepted * (1 - eta),
  };
}

const number = (x: number, digits = 5) => Number(x.toPrecision(digits));
const mhz = (x:number) => x < .01 ? number(x, 3) : x.toFixed(2);

// The estimate is monotone in ka. Invert the same relation used by the plot;
// the upper endpoint brackets even 40% at full efficiency in the single mode.
export function diameterAtTarget({calcFreqMhz, etaRad, pol, userFbwPct}: S8State) {
  let lo = 0, hi = 2;
  for (let i = 0; i < 42; i++) {
    const mid = (lo + hi) / 2;
    if (chuFbwMax(mid, etaRad, 2, pol) * 100 >= userFbwPct) hi = mid;
    else lo = mid;
  }
  return hi / kaFromMaxDim(.01, calcFreqMhz);
}

function Resonance({ state, q, fbw, cursor, setCursor }: {
  state: S8State; q: number; fbw: number; cursor: number; setCursor: (value: number) => void;
}) {
  const { calcFreqMhz: f0, userFbwPct, etaRad } = state;
  const halfSpan = userFbwPct / 200;
  const freq = (pos:number) => f0 * (1 + pos * halfSpan);
  const point = probeResonance(q, etaRad, cursor * halfSpan);
  const fields = [
    ['辐射', point.radiated, 'var(--w-blue)'],
    ['损耗', point.heat, 'var(--w-orange)'],
    ['反射', point.reflected, 'var(--w-muted)'],
  ] as const;
  const x = (pos:number) => 190 + 154 * pos;
  const y = (value:number) => 146 - 44 * (Math.min(value, 4.5) - 1);
  function trace(effectiveQ: number) {
    return Array.from({length:161}, (_,i) => {
      const pos = i/80 - 1;
      return x(pos).toFixed(1) + ',' + y(probeResonance(effectiveQ, etaRad, pos * halfSpan).vswr).toFixed(1);
    }).join(' ');
  }
  const span = Math.min(1, fbw / userFbwPct);
  const digits = Math.max(2, 2 - Math.floor(Math.log10(2*f0*halfSpan)));
  const markerFreq = freq(cursor).toFixed(digits);
  function probeAt(event: PointerEvent<SVGSVGElement>) {
    const transform = event.currentTarget.getScreenCTM();
    if (!transform) return;
    const xy = new DOMPoint(event.clientX,event.clientY).matrixTransform(transform.inverse());
    setCursor(Math.max(-1,Math.min(1,Math.round(100*(xy.x-190)/154)/100)));
  }
  return <div className="chu-pane chu-sweep">
    <strong>目标频带内，驻波比能否保持在 2 以内？</strong>
    <div className="chu-small">
      需要 {mhz(2*f0*halfSpan)} MHz，估计上限 <b>{mhz(f0*fbw/100)} MHz</b>
    </div>
    <svg viewBox="0 0 368 182" role="img" aria-label={'目标频带内的驻波比，蓝色区为不超过 2 的频率范围，覆盖目标的 '+(100*span).toFixed(1)+'%'}
      onPointerDown={event=>{
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        probeAt(event);
      }}
      onPointerMove={event=>{
        if (event.currentTarget.hasPointerCapture(event.pointerId)) probeAt(event);
      }}>
      <defs><clipPath id="s8-sweep-window"><rect x="36" y="12" width="308" height="137"/></clipPath></defs>
      <rect x={x(-span)} y="12" width={308*span} height="134" fill="var(--w-blue)" opacity=".11"/>
      {[1,2,3,4].map(t => <g key={t}>
        <line x1="36" x2="344" y1={y(t)} y2={y(t)} stroke={t===2?'var(--w-orange)':'var(--w-line)'} strokeDasharray={t===2?'5 3':undefined}/>
        <text x="26" y={y(t)+5} textAnchor="end" fill={t===2?'var(--w-orange)':'var(--w-muted)'}>{t}</text>
      </g>)}
      <g clipPath="url(#s8-sweep-window)" fill="none">
        {etaRad<1 && <polyline stroke="var(--w-muted)" points={trace(q/etaRad)} strokeWidth="1.8" strokeDasharray="4 4"/>}
        <polyline stroke="var(--w-blue)" points={trace(q)} strokeWidth="2.8"/>
        <line x1={x(cursor)} x2={x(cursor)} y1="12" y2="146" stroke="var(--w-orange)" strokeWidth="1.5"/>
      </g>
      {y(point.vswr)>=12 ? <circle cx={x(cursor)} cy={y(point.vswr)} r="5" fill="var(--w-orange)"/>
        : <path d={'M'+x(cursor)+' 7l-6 10h12Z'} fill="var(--w-orange)"/>}
      <g fill="var(--w-muted)">
        <text x="36" y="171">{number(freq(-1),7)}</text>
        <text x="190" y="171" textAnchor="middle">{number(f0,7)} MHz</text>
        <text x="344" y="171" textAnchor="end">{number(freq(1),7)}</text>
      </g>
    </svg>
    <label className="chu-probe">
      <span>拖动探针　<b>{markerFreq} MHz</b></span>
      <span>驻波比 <b>{number(point.vswr,4)}</b></span>
      <input aria-label="在目标频带内移动探针" aria-valuetext={markerFreq+' MHz'} type="range" min="-1" max="1" step=".01"
        value={cursor} onChange={e=>setCursor(e.target.valueAsNumber)}/>
    </label>
    <div className="chu-small">蓝色区满足驻波比要求。{etaRad<1 && '灰虚线为同尺寸无耗情况。'}</div>
    <div className="chu-tools">
      <strong>馈线上有 1 W 入射，去了哪里？</strong>
      <button type="button" onClick={()=>setCursor(0)} disabled={cursor===0}>回到中心</button>
    </div>
    <div className="chu-power" role="img" aria-label={fields.map(([key,p])=>key+p.toFixed(3)+' W').join('，')}>
      {fields.map(([key,p,color]) => <span key={key} style={{width:100*p+'%',background:color}}/>)}
    </div>
    <div className="chu-values">
      {fields.map(([key,p,color]) => <span key={key} style={{color}}>{key}<b>{p.toFixed(3)} W</b></span>)}
    </div>
  </div>;
}

// Keep incomplete entries (e.g. "0.") editable. The model only sees valid values.
function Measure({ name, value, min, max, onChange }: {
  name: string; value: number; min:number; max:number; onChange: (value:number)=>void;
}) {
  const [draft, edit] = useState<string>();
  return <label>{name}
    <input type="number" min={min} max={max} step="any" value={draft ?? number(value,8)}
      onChange={e=>{
        edit(e.target.value);
        const v = e.target.valueAsNumber;
        if (v >= min && v <= max) onChange(v);
      }}
      onBlur={()=>edit(undefined)}
      onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}
    />
  </label>;
}

function Boundary({state, onChange}: S8ChuLimitChartProps) {
  const {ka, pol, etaRad, userFbwPct, yAxis} = state;
  const userCheck = checkChuPoint({ ka, targetFbwPct:userFbwPct, pol, etaRad });
  const [selectedRef, setSelectedRef] = useState<string | null>(null);

  // Log-log chart geometry
  const xMin = 0.05;
  const xMax = 2.0;
  const plotL = 62;
  const plotR = 448;
  const plotT = 14;
  const plotB = 246;

  const mapX = (kVal: number) => {
    const t = (Math.log10(Math.max(xMin, Math.min(xMax, kVal))) - Math.log10(xMin)) / (Math.log10(xMax) - Math.log10(xMin));
    return plotL + t * (plotR - plotL);
  };

  const yRange = useMemo(() => {
    if (yAxis === 'q') return { min: 0.5, max: 20000, ticks: [1, 10, 100, 1000, 10000], label: '含损耗 Q 下限' };
    if (yAxis === 'bw_eta') return { min: 0.0004, max: 200, ticks: [0.001, 0.01, 0.1, 1, 10, 100], label: '带宽 × 效率（%）' };
    return { min: 0.01, max: 200, ticks: [0.01, 0.1, 1, 10, 100], label: 'VSWR≤2 带宽上限 FBW (%)' };
  }, [yAxis]);

  const mapY = (v: number) => {
    const t = (Math.log10(v) - Math.log10(yRange.min)) / (Math.log10(yRange.max) - Math.log10(yRange.min));
    return plotB - t * (plotB - plotT);
  };

  // Sample Chu curves (lossless & current eta)
  const curveData = useMemo(() => {
    const n = 90;
    const losslessPts: Array<{ x: number; y: number }> = [];
    const activePts: Array<{ x: number; y: number }> = [];

    for (let i = 0; i <= n; i++) {
      const kVal = xMin * Math.pow(xMax / xMin, i / n);
      const sx = mapX(kVal);
      if (yAxis === 'q') {
        const qLossless = chuQmin(kVal, pol);
        const qEta = qLossless * etaRad;
        losslessPts.push({ x: sx, y: mapY(qLossless) });
        activePts.push({ x: sx, y: mapY(qEta) });
      } else if (yAxis === 'bw_eta') {
        const prod = chuFbwMax(kVal, 1, 2, pol) * 100;
        losslessPts.push({ x: sx, y: mapY(prod) });
        activePts.push({ x: sx, y: mapY(prod) });
      } else {
        const fLossless = chuFbwMax(kVal, 1, 2, pol) * 100;
        const fEta = chuFbwMax(kVal, etaRad, 2, pol) * 100;
        losslessPts.push({ x: sx, y: mapY(fLossless) });
        activePts.push({ x: sx, y: mapY(fEta) });
      }
    }

    const toLine = (pts: Array<{ x: number; y: number }>) =>
      pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

    // Forbidden zone polygon:
    // For 'q': below active curve (Q < eta*Q_min is impossible)
    // For 'fbw' / 'bw_eta': above active curve (FBW > FBW_max is impossible)
    const forbidPoly =
      yAxis === 'q'
        ? `${plotL},${plotB} ${toLine(activePts)} ${plotR},${plotB}`
        : `${plotL},${plotT} ${toLine(activePts)} ${plotR},${plotT}`;

    return {
      losslessLine: toLine(losslessPts),
      activeLine: toLine(activePts),
      forbidPoly,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yAxis, pol, etaRad]);

  // User point Y coordinate
  const userPointYVal =
    yAxis === 'q'
      ? userCheck.qRequired
      : yAxis === 'bw_eta'
        ? userFbwPct * etaRad
        : userFbwPct;

  const withinKaRange = ka >= xMin && ka <= xMax;
  const pointInView = withinKaRange && userPointYVal >= yRange.min && userPointYVal <= yRange.max;
  const activeRefObj = CHU_REFERENCE_ANTENNAS.find((r) => r.id === selectedRef) ?? null;

  return <div className="chu-pane chu-boundary">
    <strong>目标落在界线的哪一侧？</strong>
    <div className="chu-tools" role="group" aria-label="纵轴切换">
      <button type="button" aria-pressed={yAxis==='fbw'} onClick={()=>onChange({yAxis:'fbw'})}>带宽上限</button>
      <button type="button" aria-pressed={yAxis==='q'} onClick={()=>onChange({yAxis:'q'})}>Q 下限</button>
      <button type="button" aria-pressed={yAxis==='bw_eta'} onClick={()=>onChange({yAxis:'bw_eta'})}>带宽 × 效率</button>
    </div>
    <div className="chu-small">{yRange.label} · 双对数坐标</div>
    <svg width="100%" viewBox="0 0 472 294" role="group" aria-label="Chu–McLean 界线和四个可选天线示例">
       <defs>
         <pattern id="s8-forbid-hatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
           <line x1="0" y1="0" x2="0" y2="8" stroke="var(--w-orange)" strokeWidth="2.2" opacity="0.28" />
         </pattern>
         <clipPath id="s8-plot-clip">
           <rect x={plotL} y={plotT} width={plotR - plotL} height={plotB - plotT} />
         </clipPath>
       </defs>

       <rect x={plotL} y={plotT} width={plotR - plotL} height={plotB - plotT} fill="var(--w-paper)" stroke="var(--c-rule2)" />

       {/* Gridlines */}
       {[0.05, 0.1, 0.2, 0.3, 0.5, 1.0, 2.0].map((tick) => {
         const tx = mapX(tick);
         return (
           <g key={`x-${tick}`}>
             <line x1={tx} y1={plotT} x2={tx} y2={plotB} stroke={tick === 1.0 ? 'var(--w-muted)' : 'var(--c-rule)'} strokeDasharray={tick === 1.0 ? '4 2' : '2 2'} />
             <text x={tx} y={plotB + 19} textAnchor="middle" fontSize={16} fill="var(--w-muted)" fontFamily="var(--f-mono)">{tick}</text>
           </g>
         );
       })}
       {yRange.ticks.map((tick) => {
         const ty = mapY(tick);
         return (
           <g key={`y-${tick}`}>
             <line x1={plotL} y1={ty} x2={plotR} y2={ty} stroke="var(--c-rule)" strokeDasharray="2 2" />
             <text x={plotL - 6} y={ty + 5} textAnchor="end" fontSize={16} fill="var(--w-muted)" fontFamily="var(--f-mono)">{tick}</text>
           </g>
         );
       })}

       {/* Clipped curves & hatched forbidden zone */}
       <g clipPath="url(#s8-plot-clip)">
         <polygon points={curveData.forbidPoly} fill="url(#s8-forbid-hatch)" />
         {/* Lossless reference curve (dashed when eta < 1) */}
         {etaRad < 1 && yAxis !== 'bw_eta' && (
           <polyline
             points={curveData.losslessLine}
             fill="none"
             stroke="var(--w-muted)"
             strokeWidth={1.5}
             strokeDasharray="5 3"
           />
         )}
         {/* Active limit curve */}
         <polyline
           points={curveData.activeLine}
           fill="none"
           stroke="var(--w-orange)"
           strokeWidth={3}
         />

         <text x={mapX(1)-5} y={plotT+19} textAnchor="end" fill="var(--w-muted)" fontSize="16">← 电小范围</text>
        {/* 4 Reference Antennas ("典型量级，示意") */}
        {CHU_REFERENCE_ANTENNAS.map((ref) => {
          const rx = mapX(ref.ka);
          const ryVal =
            yAxis === 'q'
              ? 1 / ((ref.fbwPct / 100) * Math.SQRT2)
              : yAxis === 'bw_eta'
                ? ref.fbwPct * ref.etaTypical
                : ref.fbwPct;
          const ry = mapY(ryVal);
          const isSel = selectedRef === ref.id;
          return (
            <g
              key={ref.id}
              style={{ cursor: 'pointer' }} role="button" tabIndex={0} aria-label={ref.name} aria-pressed={isSel}
              onKeyDown={e=>{if (e.key===' ' || e.key==='Enter') {
                e.preventDefault();setSelectedRef(isSel ? null : ref.id);
              }}}
              onClick={() => setSelectedRef(isSel ? null : ref.id)}
            >
              <circle cx={rx} cy={ry} r="17" fill="transparent"/>
              <circle
                cx={rx}
                cy={ry}
                r={isSel ? 10 : 7}
                fill="var(--w-blue)"
                stroke="var(--c-panel)"
                strokeWidth={1.5}
              />
              <text
                x={rx + (ref.ka > 1.2 ? -10 : 10)}
                y={ry + (ref.id === 'am_ferrite' ? -8 : ref.id==='qwave_mono' ? -14 : ref.id==='ceramic_chip' ? 30 : 5)}
                textAnchor={ref.ka > 1.2 ? 'end' : 'start'}
                fontSize={15}
                fill="var(--c-ink2)"
                fontFamily="var(--f-ui)"
              >
                {ref.id==='phone_pifa'?'PIFA':ref.name.split(' ')[0]}
              </text>
            </g>
          );
        })}

        {/* Do not pin off-scale targets to a misleading axis value. */}
        {pointInView && <circle
          cx={mapX(ka)}
          cy={mapY(userPointYVal)}
          r={9} pointerEvents="none"
          fill="var(--w-orange)"
          stroke="var(--c-panel)"
          strokeWidth={2}
        />}
      </g>

      <text x="255" y="289" textAnchor="middle" fill="var(--w-muted)" fontSize="17">电尺寸 ka</text>
    </svg>
    <div className="chu-small">
      <b>{pointInView ? '橙点为当前目标。' : '目标超出坐标范围，图中暂不显示。'}</b>
      斜线区超出模型估计范围。{etaRad<1 && yAxis !== 'bw_eta' ? '虚线是无耗界线。' : null}
      {yAxis==='q' ? '橙点纵坐标由目标带宽反推。' : yAxis==='bw_eta' ? '只改效率，估计界线不动。' : null}
    </div>
    <div className="chu-ref" role="status">
      {activeRefObj ? <>
        <strong>{activeRefObj.name}</strong> · 示意<br/>
        ka ≈ {activeRefObj.ka}，带宽 {activeRefObj.fbwPct}%，效率 {number(activeRefObj.etaTypical * 100)}%。{activeRefObj.note}。
      </> : <>点蓝点查看示例。各点采用各自的效率，只供比较量级。试降低效率，再切到“带宽 × 效率”，观察橙点和界线。</>}
    </div>
  </div>;
}

export function S8ChuLimitChart({ state, onChange }: S8ChuLimitChartProps) {
  const { ka, pol, etaRad, userFbwPct, calcFreqMhz } = state;
  const [cursor, setCursor] = useState(0);
  // A proof or exercise may set ka alone. Recover diameter at the same frequency.
  const dimForKa = (v: number) => v / kaFromMaxDim(.01, calcFreqMhz);
  const calcDimCm = Math.abs(kaFromMaxDim(state.calcDimCm / 100, calcFreqMhz) - ka) < 1e-10
    ? state.calcDimCm : dimForKa(ka);
  const limit = evaluateChuLimit({ka, pol, etaRad});
  const check = checkChuPoint({ka, targetFbwPct:userFbwPct, pol, etaRad});
  const withinKaRange = ka >= .05 && ka <= 2;
  const trendOnly = ka >= 1 || limit.fbwMaxWithEtaPct > 30 || userFbwPct > 30;
  const example = SIZE_PRESETS.findIndex(sp=>Math.abs(sp.dimCm-calcDimCm)<1e-8 &&
    sp.freqMhz===calcFreqMhz && userFbwPct===sp.fbwPct);
  const label = !withinKaRange ? '电尺寸超出图示范围' : trendOnly ? '仅看公式趋势' :
    check.violatesCurrentEta ? '目标超过估计上限' : '目标未超过估计上限';
  function setKa(value: number) {
    onChange({ ka:value, calcDimCm:dimForKa(value) });
  }

  return <div className="sbx chu-lab" id="S8" data-no-math="true">
    <div className="sbx-h">
      <span className="tag">S8 · 旗舰</span>
      <strong>电小天线设计台 · Chu–McLean 下界与单谐振带宽</strong>
      <span className="chu-flag">{label}</span>
      <LabExpand />
    </div>
    <div className="sbx-b">
      <div className="chu-tools chu-presets" role="group" aria-label="装入电小天线对照方案">
        {BAND_TRIALS.map(({label,dimCm,etaRad:eta},i)=>
          <button key={label} type="button" aria-pressed={calcFreqMhz===100 && Math.abs(calcDimCm-dimCm)<1e-8 &&
            userFbwPct===3 && pol==='linear' && eta===etaRad}
            onClick={()=>onChange({...bandTrial(i),yAxis:state.yAxis})}>{label}</button>)}
        <select aria-label="其他尺寸与频率算例" value={example} onChange={e=>{
          const sp=SIZE_PRESETS[+e.target.value];
          if (sp) onChange({ calcDimCm: sp.dimCm, calcFreqMhz: sp.freqMhz,
            ka: kaFromMaxDim(sp.dimCm/100, sp.freqMhz), userFbwPct:sp.fbwPct });
        }}>
          <option disabled value={-1}>其他尺寸与频率算例</option>
          {SIZE_PRESETS.map((sp,i)=><option key={sp.label} value={i}>{sp.label}</option>)}
        </select>
        <button type="button" onClick={()=>{onChange(bandTrial(0));setCursor(0)}}><RotateCcw size={13}/>重置</button>
      </div>

      <div className="chu-grid">
        <div className="chu-pane chu-entry">
          <strong>改变尺寸、带宽和效率</strong>
          <div className="chu-dimensions">
            <Measure name="球径 2a / cm" min={.01} max={50000} value={calcDimCm}
              onChange={d=>onChange({calcDimCm:d,ka:kaFromMaxDim(d/100,calcFreqMhz)})}/>
            <Measure name="中心频率 / MHz" min={.5} max={10000} value={calcFreqMhz}
              onChange={f=>onChange({calcFreqMhz:f,calcDimCm,ka:kaFromMaxDim(calcDimCm/100,f)})}/>
          </div>
          <label className="chu-control">
            <span>电尺寸 ka</span><b>{number(ka)}</b>
            <input type="range" min={.05} max={2} step={.0001} aria-label="电尺寸 ka" value={ka}
              onChange={e=>setKa(e.target.valueAsNumber)}/>
          </label>
          <label className="chu-control">
            <span>目标相对带宽</span><b>{userFbwPct.toFixed(2)}%</b>
            <input type="range" min={.05} max={40} step={.01} aria-label="目标相对带宽百分数" value={userFbwPct}
              onChange={e=>onChange({userFbwPct:e.target.valueAsNumber})}/>
          </label>
          <label className="chu-control">
            <span>辐射效率</span><b>{number(100*etaRad)}%</b>
            <input type="range" min={.01} max={1} step={.01} aria-label="辐射效率" aria-valuetext={number(100*etaRad)+'%'} value={etaRad}
              onChange={e=>onChange({etaRad:e.target.valueAsNumber})}/>
          </label>
          <div className="chu-tools" role="group" aria-label="极化模式">
            <button type="button" aria-pressed={pol==='linear'} onClick={()=>onChange({pol:'linear'})}>线极化单模</button>
            <button type="button" aria-pressed={pol==='circular'} onClick={()=>onChange({pol:'circular'})}>理想双模</button>
          </div>
          <div className="chu-small">{pol==='linear'
            ? '只考虑最低阶电型或磁型球面模。球内要包含参与辐射的全部结构。'
            : '假设电型、磁型最低阶模各辐射一半功率。仅有圆极化特性，不能保证满足此条件。'}</div>
        </div>

        {withinKaRange ? <Resonance state={state} q={limit.qEffective} fbw={limit.fbwMaxWithEtaPct}
          cursor={cursor} setCursor={setCursor}/> :
        <div className="chu-pane chu-off" role="status">
          电尺寸 ka = {number(ka)}，超出图中 0.05 到 2 的范围。调节球径或频率，或用电尺寸滑块回到图内。
        </div>}
        <Boundary state={state} onChange={onChange}/>
      </div>

      {withinKaRange && <>
        <div className="chu-note" role="status">
          {trendOnly ? <b>已偏离电小或窄带条件，结果只展示公式趋势。</b> :
            check.violatesLossless ? <>
              {check.violatesCurrentEta ? '频带两端的驻波比超过 2。' :
                '目标频带落进蓝色区。回到中心看有多少功率用来发热。'}
              要覆盖 {userFbwPct.toFixed(2)}%，固定球径时效率至多约
              <b> {number(100 * check.maxFeasibleEta,3)}%</b>。固定当前效率时，球径至少约
              <b> {number(diameterAtTarget(state),4)} cm</b>。
            </> : '这组尺寸在无耗估计下已覆盖目标。把探针移至频带两端，比较功率有多少返回了馈线。'}
        </div>
        <div className="ro-grid">
          {[
            ['无耗 Q 下界',limit.qMinLossless.toFixed(2)],
            ['含损耗等效 Q',limit.qEffective.toFixed(2)],
            ['无耗带宽上限',limit.fbwMaxLosslessPct.toFixed(3)+'%'],
            ['当前带宽上限',limit.fbwMaxWithEtaPct.toFixed(3)+'%'],
            ['带宽 × 效率上限',limit.bwEffProductPct.toFixed(3)+'%'],
          ].map(([name,reading])=><div className="ro" key={name}>
            <div className="k">{name}</div><div className="v num">{reading}</div>
          </div>)}
        </div>
      </>}
      <div className="chu-small">取辐射品质因数的理论下界，假设单谐振、中心匹配、带内效率近似不变。估计曲线以驻波比不超过 2 为准，实物还要检验储能、损耗和匹配。</div>
    </div>
  </div>;
}
