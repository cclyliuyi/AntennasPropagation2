import { useMemo, type PointerEvent } from 'react';
import {
  analyzeSlotWaveguide, longitudinalSlotCoupling,
  type SlotWaveguideOptions, type SlotWaveguideResult,
} from '../../kernel/aperture/slotwg.ts';
import './S7SlotWaveguide.css';

export interface S7SlotState extends SlotWaveguideOptions {
  freqGhz: number;
  f0Ghz: number;
  nSlots: number;
  taper: 'uniform' | 'cosine';
  mode?: 'single' | 'pair' | 'array';
}

interface S7SlotWaveguideProps {
  state: S7SlotState;
  onChange: (next: Partial<S7SlotState>) => void;
  sandboxId?: string;
  badgeLabel?: string;
}

const widthMm = 22.86;
const defaults = {
  freqGhz: 10, f0Ghz: 10, nSlots: 16, taper: 'uniform', mode: 'single',
  offsetMm: 4, spacingRatio: 0.5, staggered: undefined,
} as const;
function signed(x: number, decimals = 1) {
  const rounded = Number(x.toFixed(decimals));
  return (rounded < 0 ? '−' : rounded > 0 ? '+' : '') + Math.abs(x).toFixed(decimals);
}
const angle = (deg: number) => signed(deg, 2) + '°';
const deg = (rad: number) => rad * 180 / Math.PI;

function Slider({ label, value, unit, min, max, step, onChange }: {
  label: string; value: number; unit: string; min: number; max: number; step: number;
  onChange: (value: number) => void;
}) {
  const text = value.toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0) + ' ' + unit;
  return <label className="wg-slider">
    <span>{label}<output>{text}</output></span>
    <input type="range" min={min} max={max} step={step} value={value} aria-label={label}
      aria-valuetext={text} onChange={event => onChange(event.currentTarget.valueAsNumber)} />
  </label>;
}

function Plate({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return <g>
    <rect x={x} y={y + 4} width={w} height={h} rx={5} fill="#cfa467"/>
    <rect x={x} y={y} width={w} height={h} rx={5} fill="#f7e6c6" stroke="#b48a51"/>
    <path d={`M${x + 5},${y + 3}h${w - 10}`} stroke="#fff7e9" strokeWidth="3"/>
    {[x + 9, x + w - 9].map(cx => [y + 10, y + h - 10].map(cy =>
      <circle key={cx + ':' + cy} cx={cx} cy={cy} r={3} fill="#cfa467" stroke="#9c7c49"/>))}
    <path d={`M${x},${y + h / 2}h${w}`} stroke="#967541" strokeDasharray="6 4"/>
  </g>;
}

function Slot({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return <g>
    <rect x={x - w / 2} y={y - h / 2 + 1.5} width={w} height={h} rx={h / 2} fill="#fffbf3"/>
    <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={h / 2} fill="#484432"/>
  </g>;
}

// In this view the current is a transverse profile, sampled at a single axial station.
const yAt = (x: number) => 125 - x * 184 / widthMm;
const fieldX = (offset: number) => 375 + 66 * longitudinalSlotCoupling(widthMm, offset).field;
const profile = Array.from({ length: 81 }, (_, i) => {
  const x = (i / 80 - 0.5) * widthMm;
  return `${fieldX(x)},${yAt(x)}`;
}).join(' ');

function SingleSlot({ offset, onDrag }: { offset: number; onDrag: (x: number) => void }) {
  const y = yAt(offset);
  const end = fieldX(offset);
  function drag(event: PointerEvent<SVGSVGElement>) {
    const svg = event.currentTarget;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const pt = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const value = Math.round((125 - pt.y) * widthMm / 184 * 10) / 10;
    onDrag(Math.abs(value) <= 0.2 ? 0 : Math.max(-8, Math.min(8, value)));
  }
  return <svg className="wg-drag" viewBox="0 0 474 252" role="img"
    aria-label="上下拖动纵缝，观察右图同一位置横向壁电流的符号。也可用偏移滑块。"
    onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drag(e); }}
    onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e); }}>
    <text x={28} y={20}>宽壁俯视</text>
    <text x={271} y={20} textAnchor="end">导波 →</text>
    <text x={375} y={20} textAnchor="middle">横向电流 Jₓ</text>
    <Plate x={28} y={33} w={243} h={184}/>
    <g textAnchor="middle"><text x={13} y={49}>+x</text><text x={13} y={130}>0</text><text x={13} y={212}>−x</text></g>
    <path d="M271,125H451 M375,33V217" stroke="#b0b9bb" strokeDasharray="4 4"/>
    <polyline points={profile} stroke="var(--p7-blue, #1f688f)" strokeWidth={3} fill="none"/>
    {[-9, -6, -3, 3, 6, 9].map(x =>
      <g key={x} transform={`translate(60,${yAt(x)}) rotate(${x > 0 ? 0 : 180})`} opacity=".55">
        <path d={`M0,7V${7 - Math.abs(fieldX(x) - 375) * 0.28}l-4,4m4,-4l4,4`} fill="none" stroke="#1f688f" strokeWidth="2"/>
      </g>)}
    <path d={`M206,${y}H${end}`} stroke="var(--p7-orange, #b64c1b)" strokeWidth="1.5" strokeDasharray="3 3"/>
    <path d={`M375,${y}H${end}`} stroke="var(--p7-orange, #b64c1b)" strokeWidth="3"/>
    <Slot x={149} y={y} w={137} h={11}/>
    <g transform={`translate(149,${y})`} fill="#b64c1b">
      <path d="M-7,-13L0,-20L7,-13 M-7,13L0,20L7,13"/>
    </g>
    <circle cx={end} cy={y} r={6} fill="var(--p7-orange, #b64c1b)" stroke="white" strokeWidth="2"/>
    <g textAnchor="middle"><text x={149} y={243}>沿虚线开缝会怎样？</text>
      <text x={309} y={243}>−1</text><text x={375} y={243}>0</text><text x={441} y={243}>+1</text></g>
  </svg>;
}

function Phasor({ x, y, radius, phase, amplitude = 1, color }: {
  x: number; y: number; radius: number; phase: number; amplitude?: number; color: string;
}) {
  const len = radius * amplitude;
  const head = Math.min(7, len * .45);
  return <g transform={`translate(${x},${y})`}>
    <circle r={radius} fill="var(--p7-disc, #fff)" stroke="#bdcbd0" strokeWidth={radius > 20 ? 1.5 : 1}/>
    {radius > 20 && <path d={`M${-radius},0H${radius}M0,${-radius}V${radius}`} stroke="var(--p7-rule, #d5dedf)" strokeDasharray="3 3"/>}
    {amplitude > 1e-6
      ? <g transform={`rotate(${-deg(phase)})`}>
        <path d={`M0,0H${len - head * .45}`} stroke={color} strokeWidth={Math.max(1.4, radius / 10)}/>
        <path d={`M${len},0l${-head},${head * .7}v${-1.4 * head}Z`} fill={color}/>
      </g>
      : <circle r={3} fill={color}/>}
  </g>;
}

function Pair({ data }: { data: SlotWaveguideResult }) {
  const dx = 45 + 3.6 * data.spacingMm;
  const p1 = 148 - dx / 2;
  const p2 = 148 + dx / 2;
  const phi = -data.progressivePhaseRad;
  const sumPhase = Math.atan2(Math.sin(phi), 1 + Math.cos(phi));
  return <svg viewBox="0 0 450 244" role="img" aria-label="双缝俯视图及正前方两路场相量。第一缝取零相位，右边为两路场的矢量和。">
    <text x={20} y={20}>导波 →</text>
    <text textAnchor="middle" x={148} y={20}>d = {data.spacingMm.toFixed(2)} mm</text>
    <Plate x={20} y={33} w={256} h={112}/>
    <path d={`M${p1},36V25H${p2}V36`} stroke="#836942" fill="none"/>
    {[p1,p2].map((x,i) => <g key={i}>
      <Slot x={x} y={89 - data.slotOffsetsMm[i] * 112 / widthMm} w={58} h={8}/>
      <path d={`M${x},149V160`} stroke="#a6aaad" strokeDasharray="3 3"/>
      <Phasor x={x} y={190} radius={27} phase={i * phi} color={i ? 'var(--p7-orange, #ad441b)' : 'var(--p7-blue, #1f688f)'}/>
      <text textAnchor="middle" x={x} y={237}>缝 {i + 1}</text>
    </g>)}
    <text x={148} y={197} textAnchor="middle" fontSize={19}>+</text>
    <text x={291} y={197} textAnchor="middle" fontSize={19}>=</text>
    <g textAnchor="middle">
      <text x={372} y={73}>正前方合成场</text>
      <text x={372} y={107} fontSize={25} fontWeight="bold" fill="var(--p7-blue, #145984)">{(data.broadsideField * 100).toFixed(1)}%</text>
      <Phasor x={372} y={180} radius={54} phase={sumPhase} amplitude={data.broadsideField} color="var(--p7-blue, #145984)"/>
    </g>
  </svg>;
}

function ArrayView({ data }: { data: SlotWaveguideResult }) {
  const { nSlots, slotOffsetsMm, weights, peakAnglesDeg, broadsideDb } = data;
  const step = 392 / (nSlots - 1);
  const x = (theta: number) => 45 + (theta + 90) * 400 / 180;
  const y = (db: number) => 151 - 3.4 * Math.max(-40, Math.min(0, db));
  const path = data.anglesDeg.map((theta, i) => `${x(theta).toFixed(2)},${y(data.patternDb[i]).toFixed(2)}`).join(' ');
  return <>
    <div className="wg-line"><b>{nSlots} 缝 · 导波 →</b><span>首末缝跨距 {((nSlots - 1) * data.spacingMm).toFixed(1)} mm</span></div>
    <svg viewBox="0 0 466 319" role="img" aria-label="宽壁纵缝结构示意，下方小圆表示各缝对正前方的贡献，曲线为沿波导轴切面的归一化阵因子">
      <Plate x={33} y={4} w={424} h={67}/>
      {slotOffsetsMm.map((off, i) => {
        const cx = 49 + i * step;
        return <g key={i}>
          <Slot x={cx} y={37.5 - 67 * off / widthMm} w={Math.min(step * .73, 45)} h={Math.min(5, step * .36)}/>
          <Phasor x={cx} y={98} radius={Math.min(16, step * .48)} phase={-i * data.progressivePhaseRad}
            amplitude={weights[i]} color={i % 2 ? 'var(--p7-orange, #ad441b)' : 'var(--p7-blue, #1f688f)'}/>
        </g>;
      })}
      <text x={45} y={135}>各缝正前方场相量</text>
      <text x={445} textAnchor="end" y={135}>阵因子 / dB</text>
      {[0,-10,-20,-30,-40].map(db => <g key={db}>
        <path d={`M45,${y(db)}H445`} stroke="var(--p7-rule, #dbe2e4)"/>
        <text x={37} textAnchor="end" y={y(db) + 5}>{db}</text>
      </g>)}
      {[-90,-60,-30,0,30,60,90].map(theta => <g key={theta}>
        <path d={`M${x(theta)},151V287`} stroke={theta === 0 ? 'var(--p7-orange, #b64c1b)' : 'var(--p7-rule, #dbe2e4)'} strokeDasharray="4 3"/>
        <text x={x(theta)} y={310} textAnchor="middle">{theta}°</text>
      </g>)}
      <polyline points={path} stroke="var(--p7-blue, #1f688f)" strokeWidth="2" fill="none" strokeLinejoin="round"/>
      {peakAnglesDeg.map(theta => <g key={theta}>
        <path d={`M${x(theta)},151V287`} stroke="var(--p7-blue, #1f688f)" strokeDasharray="3 5"/>
        <circle cx={x(theta)} cy={151} r={5} fill="var(--p7-blue, #1f688f)"/>
      </g>)}
      <circle cx={x(0)} cy={y(broadsideDb)} r={7} fill="none" stroke="var(--p7-orange, #b64c1b)" strokeWidth="2.6"/>
    </svg>
    <div className="wg-line">
      <b className="wg-peak">● {peakAnglesDeg.length > 1 ? '等高峰' : '峰值'} {peakAnglesDeg.map(angle).join('、')}</b>
      <b className="wg-probe">○ 正前方 {broadsideDb === -Infinity ? '零点' : broadsideDb.toFixed(2) + ' dB'}</b>
    </div>
    <div className="wg-line">
      <span>半功率宽度 {data.hpbwDeg === null ? '超出切面' : data.hpbwDeg.toFixed(2) + '°'}</span>
      <span>第一副瓣 {data.firstSllDb === null ? '未见峰' : data.firstSllDb.toFixed(1) + ' dB'}</span>
    </div>
  </>;
}

export function S7SlotWaveguide({ state, onChange, sandboxId = 'S8', badgeLabel }: S7SlotWaveguideProps) {
  const { mode = 'single', offsetMm = 4, spacingRatio = .5, staggered = true,
    nSlots, taper, freqGhz, f0Ghz } = state;
  const pair = mode === 'pair';
  const data = useMemo(() => analyzeSlotWaveguide(widthMm, freqGhz, f0Ghz, pair ? 2 : nSlots,
    pair ? 'uniform' : taper, { staggered, spacingRatio, offsetMm }),
  [pair, nSlots, taper, freqGhz, f0Ghz, staggered, spacingRatio, offsetMm]);
  const { field, conductanceFactor } = longitudinalSlotCoupling(widthMm, offsetMm);
  const drag = (offsetMm: number) => onChange({ offsetMm });
  const lag = 360 * data.spacingMm / data.lambdaGMm;
  const residual = -deg(data.progressivePhaseRad);
  const wrapped = deg(Math.atan2(Math.sin(-data.progressivePhaseRad), Math.cos(-data.progressivePhaseRad)));
  const modes = { single: '单缝', pair: '双缝', array: '整阵' };
  const moveOffsets = <div className="wg-buttons" role="group" aria-label="把纵缝移到">
    {[4, 0, -4].map(x => <button type="button" key={x} onClick={() => drag(x)}
      aria-pressed={offsetMm === x}>{x ? signed(x, 0) + ' mm' : '中线'}</button>)}
  </div>;
  return <div id={`sb-${sandboxId}`} className="sb wg-lab" data-no-math="true">
    <div className="sb-head">
      <span className="sb-id">{badgeLabel ?? sandboxId}</span>
      <span className="sb-title">WR-90 波导宽边纵缝阵</span>
      <span className="sp"/>
      <button type="button" onClick={() => onChange(defaults)}>复位</button>
    </div>
    <div className="wg-pad">
      <div className="wg-row">
        <div className="wg-buttons" role="group" aria-label="选择观察对象">
          {(Object.keys(modes) as (keyof typeof modes)[]).map(key =>
            <button type="button" className="wg-tab" key={key} aria-pressed={key === mode}
              onClick={() => onChange({ mode: key, staggered: state.staggered ?? (key === 'single' ? undefined : key === 'array') })}>{modes[key]}</button>)}
        </div>
        <strong>{mode === 'single' ? '把缝拖过中线。哪一个量变号了？'
          : pair ? '只给第二缝换边。哪一支箭头会掉头？'
          : '只改工作频率，比较峰值与正前方的读数。'}</strong>
      </div>
      {mode === 'single' ? <div className="wg-grid">
        <div>
          <SingleSlot offset={offsetMm} onDrag={drag}/>
          <div className="wg-note">蓝箭头画出开缝前，同一截面上横向壁电流的相对方向。沿导波方向的电流没有画出。</div>
        </div>
        <div className="wg-tools">
          {moveOffsets}
          <Slider label="偏移 x" value={offsetMm} unit="mm" min={-8} max={8} step={.1} onChange={drag}/>
          <div className="wg-line">相对场激励 sin(πx/a)<b className="wg-peak">{signed(field, 3)}</b></div>
          <div className="wg-line">电导因子 sin²(πx/a)<b>{conductanceFactor.toFixed(3)}</b></div>
          <div className="wg-result">{offsetMm === 0
            ? '中线上的横向电流为零。纵缝平行于纵向电流，也截不断它，理想模型下缝没有激励。'
            : `把缝镜像移到 ${signed(-offsetMm)} mm，截断的横向电流反向。场变号，相位就差了半周，电导因子仍为 ${conductanceFactor.toFixed(3)}。`}</div>
          {offsetMm !== 0 && <button type="button" onClick={() => drag(-offsetMm)}>镜像换边</button>}
        </div>
      </div> : offsetMm === 0 ? <div className="wg-result">
        各缝都在中线上，没有场可以叠加，也无法归一化。将第一缝移出中线，再看相位。
        {moveOffsets}
      </div> : <div className="wg-grid">
        <div>
          {pair ? <>
            <Pair data={data}/>
            <div className="wg-note">小圆半径代表单缝场幅，大圆半径是两缝同相时的场幅。箭头相对第一缝逆时针为正。</div>
          </> : <>
            <ArrayView data={data}/>
            <div className="wg-note">0° 垂直宽壁，正角偏向导波前进方向。0 dB 取全阵同相时的场幅，曲线下限 −40 dB。结构按跨距缩放。</div>
          </>}
        </div>
        <div className="wg-tools">
          <div className="wg-row">
            <div className="wg-buttons" role="group" aria-label="相邻缝偏置">
              <button type="button" aria-pressed={!staggered} onClick={() => onChange({ staggered: false })}>同侧</button>
              <button type="button" aria-pressed={staggered} onClick={() => onChange({ staggered: true })}>交错</button>
            </div>
            {!pair && <div className="wg-buttons" role="group" aria-label="缝隙幅度锥削">
              <button type="button" aria-pressed={taper === 'uniform'} onClick={() => onChange({ taper: 'uniform' })}>均匀分布</button>
              <button type="button" aria-pressed={taper === 'cosine'} onClick={() => onChange({ taper: 'cosine' })}>余弦锥削</button>
            </div>}
          </div>
          <div className="wg-result">
            <b>正前方相邻场相差 {signed(residual)}°{Math.abs(residual) > 180.05 && `（等效 ${signed(wrapped)}°）`}</b>
            <div>传播 −{lag.toFixed(1)}°　{staggered ? '换边 +180°' : '同侧 +0°'}</div>
            {pair
              ? data.broadsideField === 0 ? '两路等幅反相，正前方相消。试着把第二缝移到另一侧。'
              : Math.abs(data.broadsideField - 1) < 1e-10 ? '两支箭头同向，正前方相长。改动缝距，换边还够吗？'
              : '两支箭头已有夹角。试着恢复设计频率和半波导波长间距，再比较两种排布。'
              : data.peakAnglesDeg.length > 1 ? '不止一个方向能同相叠加，图中的等高峰是阵因子的栅瓣现象。'
              : taper === 'cosine' ? '两端缝靠近中线，场幅变小。改为均匀分布，比较第一副瓣和主瓣宽度。'
              : '各缝偏移量的绝对值相同。换成余弦锥削，降低副瓣要付出什么代价？'}
          </div>
          <div className="wg-buttons" role="group" aria-label="固定结构扫频">
            {[9,10,11].map(f => <button type="button" key={f} aria-pressed={freqGhz === f}
              onClick={() => onChange({ freqGhz: f })}>{f} GHz</button>)}
          </div>
          <Slider label="工作频率 f" unit="GHz" value={freqGhz} min={8.2} max={12.4} step={.05}
            onChange={freqGhz => onChange({ freqGhz })}/>
          <div className="wg-line"><span>λg {data.lambdaGMm.toFixed(2)} mm</span><b>d {data.spacingMm.toFixed(2)} mm</b></div>
          <Slider label="缝距 d" unit="λg₀" value={spacingRatio} min={.4} max={.75} step={.01}
            onChange={spacingRatio => onChange({ spacingRatio })}/>
          {pair && (freqGhz !== f0Ghz || spacingRatio !== .5) && <button type="button" onClick={() => onChange({ freqGhz: f0Ghz, spacingRatio: .5 })}>恢复 f = f₀、d = λg₀/2</button>}
          {!pair && <>
            <Slider label="缝隙数 N" unit="缝" value={nSlots} min={4} max={40} step={2}
              onChange={nSlots => onChange({ nSlots })}/>
            <Slider label="设计中心频率 f₀" unit="GHz" value={f0Ghz} min={8.5} max={12} step={.1}
              onChange={f0Ghz => onChange({ f0Ghz })}/>
          </>}
          <div className="wg-note">设计频率 {f0Ghz.toFixed(1)} GHz 对应 λg₀ = {data.lambdaG0Mm.toFixed(2)} mm。改 f₀ 会重排缝距，只改 f 则保留结构。当前 d = {data.dOverLambda.toFixed(3)} λ₀。</div>
        </div>
      </div>}
      <div className="wg-note">WR-90 宽边 a = 22.86 mm，TE₁₀ 截止频率 {data.cutoffFreqGhz.toFixed(3)} GHz。
        {mode !== 'single' && '按行波相移和指定幅度计算，忽略缝单元方向图、互耦、反射和馈电衰减。阵因子只比较方向，不能据此读出实际增益。'}</div>
    </div>
  </div>;
}
