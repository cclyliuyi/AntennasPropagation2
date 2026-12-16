import { useState, type PointerEvent, type ReactNode } from 'react';
import {
  friisRatio, l2Coordinate, pairSums, readDualFrequency, tryGains,
  type FriisLock, type ThirdPair,
} from './modelsB.ts';
import { DelaySetup, FriisSetup, MeasureSetup } from './SetupB.tsx';

type LabProps = { onExplore: () => void; prediction?: ReactNode };

const ink = 'var(--c-ink)';
const muted = 'var(--c-ink2)';
const accent = 'var(--iq-accent)';
const alt = 'var(--iq-alt)';
const rule = 'var(--iq-rule)';
const paper = 'var(--iq-paper)';

function Lab({ setup, prediction, children }: { setup: ReactNode; prediction?: ReactNode; children: ReactNode }) {
  return <>
    {setup}
    {prediction}
    <div className="iq-lab inq-b">
      <style>{`
        .inq-b .iq-chart {
          display: block; max-width: 530px; justify-self: center;
          font: 14px/1.3 var(--f-ui, sans-serif); font-variant-numeric: tabular-nums;
          fill: var(--c-ink2);
        }
        .inq-b .iq-reading { font-variant-numeric: tabular-nums; }
        .inq-b .iq-reading span { white-space: nowrap; }
        .inq-b .iq-controls { padding-top: 0; }
        .inq-b .inq-b-drag { cursor: ew-resize; touch-action: pan-y; user-select: none; }
        .inq-b .inq-b-pair { display: grid; gap: 6px 20px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 195px), 1fr)); }
        @media (prefers-reduced-motion: no-preference) {
          @keyframes inq-b-flow { to { stroke-dashoffset: -32; } }
          @keyframes inq-b-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
          .inq-b .inq-b-flow { animation: inq-b-flow .65s linear 4; }
          .inq-b .inq-b-draw { stroke-dasharray: 1; animation: inq-b-draw .38s ease-out; }
        }
      `}</style>
      {children}
    </div>
  </>;
}

function Range({ title, unit, value, min, max, step, digits = 0, onChange }: {
  title: string; unit: string; value: number; min: number; max: number; step: number;
  digits?: number; onChange: (value: number) => void;
}) {
  const label = value.toFixed(digits) + ' ' + unit;
  return (
    <label className="iq-slider">
      <span>{title} <b>{label}</b></span>
      <input type="range" min={min} max={max} step={step} value={value}
        aria-label={title} aria-valuetext={label} onChange={e => onChange(e.currentTarget.valueAsNumber)} />
    </label>
  );
}

function Choices<T extends string>({ label, items, value, choose }: {
  label: string; items: readonly (readonly [T, string])[]; value: T | null; choose: (key: T) => void;
}) {
  return (
    <div className="iq-controls" role="group" aria-label={label}>
      {items.map(([key, text]) =>
        <button key={key} className="iq-choice" type="button" aria-pressed={key === value}
          onClick={() => { if (key !== value) choose(key); }}>{text}</button>
      )}
    </div>
  );
}

function marker(x: number, y: number, color: string) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <circle r={10} fill={color} opacity={0.14} />
      <circle r={5} fill={color} stroke={paper} strokeWidth={1.8} />
    </g>
  );
}

const locks = [
  ['gains', '两端增益'],
  ['mixed', '发射增益与接收有效口径'],
  ['areas', '两端有效口径'],
] as const;
const shortLocks = { gains: '两端增益', mixed: '发增益·收口径', areas: '两端口径' };

const fx = (f: number) => 42 + 238 * (f - 1);
const fy = (db: number) => 102 - db * 9.8;

function powerTrace(lock: FriisLock, end: number) {
  return Array.from({ length: 41 }, (_, i) => {
    const f = 1 + (end - 1) * i / 40;
    return (i ? 'L' : 'M') + fx(f) + ' ' + fy(friisRatio(f, lock).db);
  }).join(' ');
}

export function FriisLab({ onExplore, prediction }: LabProps) {
  const [lock, setLock] = useState<FriisLock>('gains');
  const [freq, setFreq] = useState(1);
  const [ends, setEnds] = useState({ gains: 1, mixed: 1, areas: 1 });
  const result = friisRatio(freq, lock);
  const dB = (result.db > 0 ? '+' : '') + result.db.toFixed(2) + ' dB';

  function update(next: FriisLock, f: number) {
    if (next === lock && f === freq) return;
    setLock(next);
    setFreq(f);
    setEnds(prev => ({ ...prev, [next]: Math.max(prev[next], f) }));
    onExplore();
  }

  function dragFrequency(e: PointerEvent<SVGSVGElement>) {
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return;
    const x = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse()).x;
    const offset = Math.round(100 * (x - fx(1)) / (fx(2) - fx(1)));
    update(lock, 1 + Math.min(100, Math.max(0, offset)) / 100);
  }

  return (
    <Lab setup={<FriisSetup lock={lock} freq={freq} />} prediction={prediction}>
      <Choices label="固定的量" items={locks} value={lock} choose={key => update(key, freq)} />
      <svg className="iq-chart inq-b-drag" viewBox="0 0 384 199" role="img"
        aria-label={'相对 1 GHz，接收功率变化 ' + dB}
        onPointerDown={e => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragFrequency(e);
        }}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) dragFrequency(e); }}>
        <text x={8} y={17} fill={ink}>接收功率变化 / dB</text>
        <text x={376} y={17} textAnchor="end">以 1 GHz 为基准</text>
        {[-6, -3, 0, 3, 6].map(db =>
          <g key={db}>
            <path d={'M42 ' + fy(db) + 'H280'} stroke={db ? rule : muted} strokeDasharray={db ? '3 4' : undefined} />
            <text x={31} y={fy(db) + 5} textAnchor="end">{db > 0 ? '+' + db : db}</text>
          </g>
        )}
        {[1, 1.25, 1.5, 1.75, 2].map(f =>
          <g key={f}>
            <path d={'M' + fx(f) + ' 37V166'} stroke={rule} />
            <text x={fx(f)} y={189} textAnchor="middle">{f}</text>
          </g>
        )}
        <text x={376} y={189} textAnchor="end">频率 / GHz</text>
        {locks.map(([key]) => {
          if (ends[key] === 1) return null;
          const active = key === lock;
          const color = active ? accent : muted;
          return (
            <g key={key} opacity={active ? 1 : 0.7}>
              <path d={powerTrace(key, ends[key])} stroke={color} strokeWidth={active ? 3 : 1.7}
                strokeDasharray={active ? undefined : '5 4'} fill="none" strokeLinecap="round" />
              <text x={291} y={fy(friisRatio(ends[key], key).db) + 5} fill={color}
                visibility={ends[key] >= 1.4 ? 'visible' : 'hidden'}>{shortLocks[key]}</text>
            </g>
          );
        })}
        <path d={'M' + fx(freq) + ' 36V168'} stroke={alt} strokeDasharray="4 4" />
        {marker(fx(freq), fy(result.db), alt)}
        {Object.values(ends).every(f => f === 1) &&
          <text x={58} y={92} fill={accent}>向右拖动圆点，画出第一条曲线</text>}
      </svg>
      <Range title="工作频率" value={freq} min={1} max={2} step={0.01} digits={2} unit="GHz"
        onChange={f => update(lock, f)} />
      <div className="iq-reading" aria-live="polite">
        <span>发射增益 ×{result.txGain.toFixed(2)}</span>
        <span>接收有效口径 ×{result.rxArea.toFixed(2)}</span>
        <span>接收功率 <b>{dB}</b></span>
      </div>
      <div className="iq-hint">
        {freq === 1 ? '发射功率与距离不变。试着把频率升到 2 GHz。'
          : lock === 'gains' ? '两端增益不变，接收有效口径缩小了。换一个固定条件，再看曲线。'
          : lock === 'areas' ? '两端有效口径不变，发射增益随频率升高。'
          : '发射增益和接收有效口径都不变。拖回起点，看看接收功率。'}
      </div>
    </Lab>
  );
}

const pairChoices = [['AB', '重复 A → B'], ['BA', '反测 B → A'], ['BC', '测量 B → C']] as const;
const routes = { AB: 'M192 41L68 161', BA: 'M68 161L192 41', BC: 'M68 161H316' };

function station(x: number, y: number, name: string, gain: number) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'} textAnchor="middle">
      <circle r={35} fill={paper} stroke={rule} strokeWidth={3} />
      <circle r={35} fill="none" stroke={accent} strokeWidth={3.5} transform="rotate(-90)"
        strokeLinecap="round" pathLength={18} strokeDasharray={gain + ' 18'} />
      <text y={-5} fontWeight={700} fill={accent}>{name}</text>
      <text y={17} fontSize={19} fontWeight={600} fill={ink}>{gain.toFixed(1)}</text>
    </g>
  );
}

export function MeasureLab({ onExplore, prediction }: LabProps) {
  const [a, setA] = useState(8);
  const [pair, setPair] = useState<ThirdPair | null>(null);
  const trial = tryGains(a, pair);
  const linked = pair === 'BC';
  return (
    <Lab setup={<MeasureSetup pair={pair} />} prediction={prediction}>
      <svg className="iq-chart" viewBox="0 0 384 206" role="img"
        aria-label={'试解增益 A、B、C 分别为 ' + [a, trial.b, trial.c].join('、') + ' dBi，已知 A+B 为 16，A+C 为 18 dB'}>
        <text x={8} y={19} fill={ink}>试解 / dBi</text>
        <text x={376} y={19} textAnchor="end">校正后测量值</text>
        <path d="M68 161L192 41L316 161" stroke={accent} strokeWidth={2} fill="none" />
        <path d="M68 161H316" stroke={linked ? accent : muted} strokeWidth={1.7} strokeDasharray={linked ? undefined : '5 6'} />
        {pair && <path key={pair} d={routes[pair]} className="inq-b-flow" stroke={alt}
          strokeWidth={4} strokeDasharray="8 8" fill="none" strokeLinecap="round" />}
        <g textAnchor="middle" fontWeight={600} fill={ink}>
          <text x={83} y={81}>{pairSums.AB} dB</text>
          <text x={301} y={81}>{pairSums.AC} dB</text>
          <text x={192} y={149} fill={linked ? alt : muted}>{linked ? trial.measured + ' dB' : '待测'}</text>
        </g>
        {station(192, 41, 'A', trial.a)}
        {station(68, 161, 'B', trial.b)}
        {station(316, 161, 'C', trial.c)}
      </svg>
      <Range title="试设 A 的增益" value={a} min={2} max={14} step={0.5} digits={1} unit="dBi"
        onChange={value => { setA(value); onExplore(); }} />
      <Choices label="第三次测量" items={pairChoices} value={pair} choose={key => { setPair(key); onExplore(); }} />
      <div className="iq-reading" aria-live="polite">
        {pair ? <>
          <span>{pair} 预计 {trial.predicted} dB</span>
          <span>实测 {trial.measured} dB</span>
          <b>{trial.unique ? '唯一解' : linked ? '试解与实测不符' : '仍有多组解'}</b>
        </> : <>
          <span>A + B = {pairSums.AB} dB</span><span>A + C = {pairSums.AC} dB</span>
        </>}
      </div>
      <div className="iq-hint">
        {!pair ? '改变 A，观察 B、C 如何随动。再选一次测量，检验你的试解。'
          : trial.unique ? '三个和都对上了。把 A 向任一侧挪半格，看哪次测量先出现矛盾。'
          : linked ? '调整 A，让 B + C 与新读数相等。'
          : pair === 'BA' ? '收发互易，换向读数仍是 A + B。拖动 A，能排除哪组试解？'
          : '重复测量能减小随机误差，但这次仍只知道 A + B。换一对试试。'}
      </div>
    </Lab>
  );
}

const delayChoices = [['raw', '看双频伪距'], ['distance', '消去电离层'], ['tec', '反推电子含量']] as const;
type DelayView = (typeof delayChoices)[number][0];
const rangeY = (m: number) => 171 - 3.45 * m;
const x0 = 41;
const x2 = 332;
const x1 = x0 + (x2 - x0) / l2Coordinate;

export function DelayLab({ onExplore, prediction }: LabProps) {
  const [stec, setStec] = useState(50);
  const [distance, setDistance] = useState(6);
  const [view, setView] = useState<DelayView>('raw');
  const result = readDualFrequency(stec, distance);
  const recovered = (Math.round(result.recoveredM * 100) / 100).toFixed(2) + ' m';
  const y0 = rangeY(result.recoveredM);
  const y1 = rangeY(result.l1);
  const y2 = rangeY(result.l2);
  const delta = result.differenceM.toFixed(2) + ' m';
  return (
    <Lab setup={<DelaySetup stec={stec} l1={result.l1} l2={result.l2} />} prediction={prediction}>
      <Choices label="选择读法" items={delayChoices} value={view} choose={key => { setView(key); onExplore(); }} />
      <svg className="iq-chart" viewBox="0 0 384 203" role="img"
        aria-label={'同一条路径。L1 伪距偏移 ' + result.l1.toFixed(2) + ' 米，L2 伪距偏移 ' + result.l2.toFixed(2) + ' 米'}>
        <text x={8} y={17} fill={ink}>相对参考距离的伪距偏移 / m</text>
        <text x={376} y={17} textAnchor="end">横轴 (f₁/f)²</text>
        {[0, 10, 20, 30, 40].map(m =>
          <g key={m}>
            <path d={'M41 ' + rangeY(m) + 'H350'} stroke={rule} strokeDasharray={m ? '4 4' : undefined} />
            <text x={30} y={rangeY(m) + 5} textAnchor="end">{m}</text>
          </g>
        )}
        {[x0, x1, x2].map((x, i) =>
          <g key={x}>
            <path d={'M' + x + ' 33V171'} stroke={i ? rule : muted} />
            <text x={x} y={194} textAnchor="middle">{['0', '1 · L1', '1.647 · L2'][i]}</text>
          </g>
        )}
        <path d={'M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2} stroke={accent} strokeWidth={2.8} />
        {view === 'distance' &&
          <g>
            <path d={'M' + x1 + ' ' + y1 + 'L' + x0 + ' ' + y0} pathLength={1}
              className="inq-b-draw" stroke={alt} strokeWidth={2.8} />
            {marker(x0, y0, alt)}
            <text x={55} y={y0 - 38} fill={alt} fontWeight={600}>截距 {recovered}</text>
          </g>}
        {view === 'tec' &&
          <g>
            <path d={'M' + x1 + ' ' + y1 + 'H' + x2 + 'V' + y2 + 'Z'} fill={alt} fillOpacity={0.12} />
            <path d={'M' + x1 + ' ' + y1 + 'H' + x2} stroke={alt} strokeDasharray="4 3" />
            <path d={'M' + x2 + ' ' + y1 + 'V' + y2} pathLength={1} className="inq-b-draw" stroke={alt} strokeWidth={3} />
            <text x={54} y={55} fill={alt} fontWeight={600}>高差 {delta}</text>
          </g>}
        {marker(x1, y1, accent)}
        {marker(x2, y2, accent)}
      </svg>
      <div className="inq-b-pair">
        <Range title="斜向电子含量" value={stec} min={0} max={100} step={1} unit="TECU"
          onChange={v => { setStec(v); onExplore(); }} />
        <Range title="真实距离偏移" value={distance} min={0} max={12} step={0.5} digits={1} unit="m"
          onChange={v => { setDistance(v); onExplore(); }} />
      </div>
      <div className="iq-reading" aria-live="polite">
        <span>L1 {result.l1.toFixed(2)} m</span>
        <span>L2 {result.l2.toFixed(2)} m</span>
        <b>{view === 'raw' ? '相差 ' + delta : view === 'distance' ? '距离偏移 ' + recovered
          : '反演 ' + result.recoveredTecu.toFixed(1) + ' TECU'}</b>
      </div>
      <div className="iq-hint">
        {view === 'raw' ? 'L1 为 1575.42 MHz，L2 为 1227.60 MHz。分别改变两个量，哪次操作会让直线平移？'
          : view === 'distance' ? '改变电子含量，截距不动。若两路码噪声独立且等强，组合后噪声标准差放大至 ' + result.noiseFactor.toFixed(2) + ' 倍。'
          : '改变真实距离，两点一起移动。高差仍只取决于路径上的电子含量。'}
      </div>
    </Lab>
  );
}
