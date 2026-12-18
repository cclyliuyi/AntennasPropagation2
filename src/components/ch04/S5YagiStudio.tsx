import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Maximize2, Minimize2, Play, Pause, Plus, Trash2, RotateCcw } from 'lucide-react';
import {
  solveYagi, YAGI_PRESETS, type YagiElement, type YagiElementCurrent, type YagiResult,
} from '../../kernel/wire/index.ts';
import { ModelValidityBadge } from './ModelValidityBadge.tsx';
import { WireScene, type WireSegment3D } from './WireScene.tsx';
import { useElementVisible } from '../../hooks/useElementVisible.ts';

export interface S5State {
  elements: YagiElement[];
  aLambda: number;
  foldedDriven: boolean;
  z0: 50 | 75 | 300;
}

interface S5YagiStudioProps {
  state: S5State;
  onChange: (next: Partial<S5State>) => void;
  onJumpToLineage?: () => void;
}

const presets = [
  ['single', '单振子 (0.47λ)'], ['with_reflector', '双杆 · 反射器'], ['with_director', '双杆 · 引向器'],
  ['yagi3', '三单元八木'], ['yagi6', '六单元八木'], ['gate_g3', '挑战 8 dB'],
] as const;
const directorCounts = [0, 1, 2, 3, 4, 5, 6];
const rad = Math.PI / 180;
const round = (v: number) => Math.round(v * 1000) / 1000;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, round(v)));
const signed = (v: number, digits = 2) => {
  const value = Math.abs(v).toFixed(digits);
  return (+value === 0 ? '' : v < 0 ? '−' : '+') + value;
};
const sameArray = (a: YagiElement[], b: YagiElement[]) => a.length === b.length && a.every((e, i) =>
  e.x === b[i].x && e.L === b[i].L && !!e.driven === !!b[i].driven);

// Fix the driven element and reflector. Only append equal directors at the chosen pitch.
// Do not use the six-element preset here: it changes both director lengths and spacing.
export function directorSeries(pitch: number, aLambda: number) {
  return directorCounts.map(count => {
    const elements: YagiElement[] = [
      ...YAGI_PRESETS.with_reflector.elements,
      ...Array.from({ length: count }, (_, i) => ({ L: .44, x: round(pitch * (i + 1)) })),
    ];
    const { dForwardDbi, boomLambda } = solveYagi(elements, { aLambda });
    return { elements, dForwardDbi, boomLambda };
  });
}

export function rodBounds(elements: YagiElement[], idx: number) {
  const left = elements[idx - 1], right = elements[idx + 1];
  // Keep the order on the boom when dragging. The feed stays at x = 0.
  return [left ? round(left.x + .05) : -1, right ? round(right.x - .05) : 2] as const;
}

function roleColor(e:YagiElementCurrent) {
  return e.driven ? 'var(--c-current)' : e.role === 'reflector' ? 'var(--w-blue)' : 'var(--yg-director)';
}

function rodName(e: YagiElementCurrent, feed: number) {
  if (e.driven) return '有源振子';
  if (e.role === 'reflector') return feed === 1 ? '后杆' : '后杆 ' + (feed - e.index);
  return '前杆 ' + (e.index - feed);
}

export function currentPhase(e: YagiElementCurrent) {
  const phi = e.iRelPhaseDeg;
  if (e.driven) return '相位参考 0°';
  if (e.iRelMag < 1e-6) return '电流接近零';
  if (Math.abs(phi) < .05) return '同相';
  if (Math.abs(phi) > 179.95) return '反相';
  return (phi > 0 ? '超前 ' : '滞后 ') + Math.abs(phi).toFixed(1) + '°';
}

// Relative current at u = z/(L/2). The solver returns centre currents, not maxima.
export function rodCurrent(e: YagiElementCurrent, u: number) {
  return e.iRelMag * Math.sin(Math.PI * e.L * (1 - Math.abs(u))) / Math.sin(Math.PI * e.L);
}

function wireSegments(res: YagiResult): WireSegment3D[] {
  const minX = res.elements[0].x - .08, maxX = res.elements[res.elements.length - 1].x + .08;
  const scale = Math.min(2.65, 2.1 / (maxX - minX));
  const x = (v: number) => (v - (minX + maxX) / 2) * scale;
  const segments: WireSegment3D[] = [
    { points: [[x(minX), 0, 0], [x(maxX), 0, 0]], radius: .016, color: '#738493' },
  ];
  for (const e of res.elements) {
    const h = scale * e.L / 2;
    segments.push({
      points: [[x(e.x), 0, -h], [x(e.x), 0, h]],
      radius: e.driven ? .023 : .017, color: e.driven ? '#c85c21' : e.role === 'reflector' ? '#3871ab' : '#2e7d5b',
      feedAt: e.driven ? 'center' : 'none', shortedCenter: !e.driven,
      currentProfile: Array.from({ length: 19 }, (_, k) => rodCurrent(e, k / 9 - 1)),
    });
  }
  return segments;
}

interface RodProps {
  result: YagiResult;
  selected: number;
  select: (n: number) => void;
  update: (n: number, patch: Partial<YagiElement>) => void;
  visible: boolean;
}

function Boom({ result: res, selected, select, update, visible }: RodProps) {
  const [playing, play] = useState(false);
  const [phase, setPhase] = useState(0);
  const drag = useRef<{
    mode: 'x' | 'L'; pointer: number; index: number; start: DOMPoint;
    original: YagiElement; pxPerWave: number; left: number;
  } | null>(null);
  const elements = res.elements;
  const left = elements[0].x;
  const scale = 334 / Math.max(.8, res.boomLambda);
  const offset = 204 - (left + res.boomLambda / 2) * scale;
  const px = (x: number) => x * (drag.current?.pxPerWave ?? scale) + (drag.current?.left ?? offset);
  const cell = 394 / elements.length;
  const imax = Math.max(...elements.map(e => e.iRelMag));
  const showLengths = elements.every((el,j) => el.L <= .55 && (!j || px(el.x)-px(elements[j-1].x)>62));

  useEffect(() => {
    if (!playing || !visible) return;
    const timer = window.setInterval(() => setPhase(t => (t + 4) % 360), 50);
    return () => window.clearInterval(timer);
  }, [playing, visible]);

  function local(e: PointerEvent<SVGElement>) {
    const svg = e.currentTarget.ownerSVGElement ?? e.currentTarget as SVGSVGElement;
    const transform = svg.getScreenCTM();
    return transform && new DOMPoint(e.clientX, e.clientY).matrixTransform(transform.inverse());
  }
  function startDrag(e: PointerEvent<SVGElement>, index: number, mode: 'x' | 'L') {
    if (!e.isPrimary || e.button !== 0) return;
    const start = local(e);
    if (!start) return;
    select(index);
    if (mode === 'x' && elements[index].driven) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { mode, pointer: e.pointerId, index, start, original: elements[index], pxPerWave: scale, left: offset };
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId || !elements[d.index]) return;
    const p = local(e);
    if (!p) return;
    if (d.mode === 'x') {
      update(d.index, { x: d.original.x + (p.x - d.start.x) / d.pxPerWave });
    } else {
      const direction = d.start.y < 111 ? -1 : 1;
      update(d.index, { L: d.original.L + direction * (p.y - d.start.y) / 125 });
    }
  }
  function endDrag() {
    if (!drag.current) return;
    const i = drag.current.index;
    drag.current = null;
    if (elements[i]) update(i, {});
  }

  return <>
    <svg className="yg-boom" viewBox="0 0 408 297" aria-label="天线结构和各杆相对于有源振子的中心电流相量"
      onPointerMove={move} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}>
      <g className="yg-label">
        <text x="7" y="15">← 后方</text><text x="401" y="15" textAnchor="end">前方 →</text>
        <text x="204" y="15" textAnchor="middle">主梁跨度 {res.boomLambda.toFixed(3)} λ</text>
      </g>
      {elements.length > 1 && <g>
        <path d={'M' + (px(left) - 17) + ' 111h' + (px(left + res.boomLambda) - px(left) + 34)}
          stroke="var(--w-muted)" strokeWidth="6" opacity=".64" />
        <path d={'M' + (px(left) - 17) + ' 110h' + (px(left + res.boomLambda) - px(left) + 34)}
          stroke="var(--w-paper)" strokeWidth="1.4" opacity=".8" />
      </g>}
      {elements.map((e, i) => {
        const sx = px(e.x);
        const h = e.L * 125;
        const cx = 7 + (i + .5) * cell;
        const color = roleColor(e);
        const amplitude = e.iRelMag / imax;
        const angle = e.iRelPhaseDeg * rad;
        const current = amplitude * Math.cos(angle + phase * rad);
        const envelope = Array.from({ length: 25 }, (_, k) => {
          const u = k / 12 - 1;
          return (sx + 26 * rodCurrent(e, u) / imax).toFixed(1) + ',' + (111 - u * h).toFixed(1);
        }).join(' ');
        return <g key={i}>
          <path d={'M' + sx + ' ' + (121 + h) + 'V203L' + cx + ' 217'} fill="none" stroke="var(--w-line)" />
          <rect x={sx-Math.max(3,amplitude*10)} y={111-h} width={Math.max(6,amplitude*20)}
            height={2*h} fill={color} opacity=".12" rx="6"/>
          {showLengths && <text x={sx} y={111-h-13} fill={color} textAnchor="middle" fontSize="12" fontWeight="650">
            {e.driven?'源':e.role==='reflector'?'反':'引'} {e.L.toFixed(3)}
          </text>}
          <polygon points={envelope} stroke={color} fill={color} strokeWidth="1.25" fillOpacity=".15" />
          <line x1={sx} y1={111 - h} x2={sx} y2={111 + h} stroke={color} strokeWidth={i === selected ? 6 : 4} />
          {e.driven
            ? <g><circle cx={sx} cy="111" r="8" fill="var(--w-paper)" stroke={color} strokeWidth="2"/>
              <path d={'M'+(sx-5)+' 111q2.5 -6 5 0t5 0'} stroke={color} fill="none" strokeWidth="1.8"/></g>
            : <rect x={sx - 4} y="107" width="8" height="8" fill={color} />}
          {Math.abs(current) > .075 && <g transform={'translate('+(sx-13)+' 111) scale(1 '+(current > 0 ? 1 : -1)+')'} fill={color}>
            <line y1={34 * Math.abs(current)} y2={-34 * Math.abs(current)} stroke={color} strokeWidth="2.6" />
            <path transform={'translate(0 '+(-34 * Math.abs(current))+')'} d="M0 -6L-5 3H5Z" />
          </g>}
          <line x1={sx} y1={111-h} x2={sx} y2={111+h} stroke="transparent" strokeWidth="32"
            style={{cursor:e.driven ? 'pointer' : 'ew-resize'}} onPointerDown={event => startDrag(event,i,'x')} />
          {[-h,h].map(dy => <g key={Math.sign(dy)} transform={'translate('+sx+' '+(111+dy)+')'} style={{cursor:'ns-resize'}}
            onPointerDown={event => startDrag(event,i,'L')}>
            <circle r="6" fill="var(--w-paper)" stroke={color} strokeWidth="2" /><circle r="15" fill="transparent" />
          </g>)}
          <g transform={'translate('+cx+' 241)'} style={{cursor:'pointer'}} onClick={() => select(i)}>
            <rect x={-cell/2+1} y="-24" width={cell-2} height="79" rx="6" fill={selected===i ? 'var(--w-soft)' : 'transparent'} />
            <circle r="18" fill="var(--w-paper)" stroke="var(--w-line)" />
            <path d="M-18 0H18M0 -18V18" stroke="var(--w-line)" />
            <g transform={'rotate('+(-e.iRelPhaseDeg)+')'} stroke={color} strokeWidth="2.5">
              <line x2={17*amplitude} /><circle cx={17*amplitude} r="1.3" fill={color} />
            </g>
            <g fill={color} textAnchor="middle" fontSize={elements.length > 6 ? 12 : 14} fontWeight={selected===i ? 700 : 500}>
              <text y="35">{e.driven ? '有源' : rodName(e,res.drivenIndex)}</text>
              <text y="50">{signed(e.iRelPhaseDeg,0)}°</text>
            </g>
          </g>
        </g>;
      })}
    </svg>
    <div className="yg-tools yg-slow">
      <button type="button" aria-pressed={playing} onClick={() => play(!playing)}>
        {playing ? <Pause size={14}/> : <Play size={14}/>} {playing ? '暂停电流' : '慢放电流'}
      </button>
      <span className="yg-note">箭头指示瞬时电流，表盘显示相对相位。</span>
    </div>
  </>;
}

function polarPoints(data: YagiResult['ePlane']) {
  return data.map(s => {
    const a = s.angleDeg * rad, r = 77 * s.mag;
    return (r * Math.cos(a)).toFixed(1) + ',' + (-r * Math.sin(a)).toFixed(1);
  }).join(' ');
}

function Pattern({ label, data, width, reference, color }: {
  label: string; color: string; data: YagiResult['ePlane']; width: number; reference?: YagiResult['ePlane'];
}) {
  // A constant cut has no pair of −3 dB crossings.
  const allAround = data.every(s => s.mag >= data[0].mag - 1e-9 && s.mag <= data[0].mag + 1e-9);
  return <div className="yg-pattern">
    <div className="yg-cut-label"><b>{label}</b>
      <span>{allAround ? '面内全向' : width === 0 ? '未降到半功率' : 'HPBW '+width.toFixed(1)+'°'}</span>
    </div>
    <svg viewBox="-104 -88 208 176" role="img" aria-label={label + '归一化场幅方向图，右为正前方'}>
      <g fill="none" stroke="var(--w-line)">
        <circle r="77" />
        <circle r={77*Math.SQRT1_2} strokeDasharray="4 3"/>
        <circle r="27" strokeDasharray="2 3"/>
        <path d="M-80 0H80 M0 -80V80 M-54 -54L54 54 M-54 54L54 -54"/>
      </g>
      <polygon points={polarPoints(data)} fill={color} fillOpacity=".20" stroke={color} strokeWidth="2" />
      {reference && <polygon points={polarPoints(reference)} fill="none" stroke="var(--w-muted)" strokeWidth="1.75" strokeDasharray="4 3" />}
      <circle cx={77*data[0].mag} r="3.7" fill="var(--w-orange)" />
      <g className="yg-label" textAnchor="middle"><text x="93" y="5">前</text><text x="-93" y="5">后</text></g>
    </svg>
  </div>;
}

function DirectorPlot({ state, load, pitch, setPitch }: {
  state: S5State; load: (elements: YagiElement[]) => void;
  pitch: number; setPitch: (pitch:number) => void;
}) {
  const series = useMemo(() => directorSeries(pitch, state.aLambda), [pitch, state.aLambda]);
  const active = series.findIndex(row => sameArray(row.elements, state.elements));
  const point = series[active];
  const available = series.filter(row => row.boomLambda <= 1.25 + 1e-9);
  const strongest = available.reduce((a,b) => a.dForwardDbi >= b.dForwardDbi ? a : b);
  const diff = (n: number) => series[n].dForwardDbi - series[n-1].dForwardDbi;
  const maxD = Math.ceil(Math.max(...series.map(row => row.dForwardDbi)) + 1);
  const x = (i: number) => (i+.5)/series.length * 700;
  const y = (d: number) => 115 - d / maxD * 95;
  function setSpacing(value: number) {
    setPitch(value);
    if (active > 0) {
      load(point.elements.map(e => e.x > 0 ? {...e,x:round(e.x / pitch * value)} : e));
    }
  }
  return <div className="yg-series">
    <div className="yg-tools">
      <strong>再添一根引向器，能多得多少？</strong>
      <div className="yg-tools" role="group" aria-label="引向器统一间距">
        <span>间距</span>
        {[.20,.25,.30].map(s => <button type="button" key={s} aria-pressed={pitch===s}
          onClick={() => setSpacing(s)}>{s.toFixed(2)} λ</button>)}
      </div>
    </div>
    <p>后杆和有源振子不动，向前等距加装 0.44 λ 的短杆。主梁可用跨度只有 1.25 λ。点选下图试装，哪一种能放得下，正前方又最强？</p>
    <div className="yg-chart-label"><b>正向方向性 / dBi</b><span>下排为每添一根带来的变化 / dB</span></div>
    <div className="yg-chart" role="group" aria-label="选择引向器根数并装入仿真">
      <svg viewBox="0 0 700 120" preserveAspectRatio="none" aria-hidden="true">
        {[0, .33, .67].map(t => <line key={t} x1="0" y1={y(t*maxD)} x2="700" y2={y(t*maxD)}
          stroke="var(--w-line)" strokeDasharray={t ? '4 3' : undefined}/>)}
        <polyline points={series.map((row,i) => x(i)+','+y(row.dForwardDbi)).join(' ')}
          fill="none" stroke="var(--w-blue)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      {series.map((row,i) => <button type="button" key={i} aria-pressed={i===active}
        aria-label={'装入 '+i+' 根引向器，正向方向性 '+row.dForwardDbi.toFixed(2)+' dBi，主梁跨度 '+row.boomLambda.toFixed(2)+' 波长'}
        onClick={() => load(row.elements)}>
        <span style={{top:y(row.dForwardDbi)}}>{row.dForwardDbi.toFixed(2)}</span>
        <b>{i} 根</b>
        <small className={i && diff(i)<0 ? 'yg-drop' : undefined}>{i ? signed(diff(i)) : '基准'}</small>
      </button>)}
    </div>
    <p role="status">{point ? <>
      <b>{active} 根引向器，主梁跨度 {point.boomLambda.toFixed(2)} λ。</b>
      {active > 0 ? '多占 '+pitch.toFixed(2)+' λ，正向方向性比少一根时'+(diff(active)<0 ? '降低 ' : '提高 ')+Math.abs(diff(active)).toFixed(2)+' dB。' : '这是只装后杆的基准。'}
    </> : '当前天线与这组对照的尺寸不同。点上方任一列，换成同一系列中的方案。'}
      {point && (point.boomLambda > 1.25+1e-9
        ? '超过可用跨度 '+(point.boomLambda-1.25).toFixed(2)+' λ。试试减小间距或少装一根。'
        : point !== strongest ? '装得下。保持这一间距，还有正向方向性更高且能装下的方案。'
        : '这是当前间距下能装入的方案中正向方向性最高的。再换一个间距试试。')}
    </p>
  </div>;
}

// Commit on blur or Enter so intermediate input such as “−” and “0.” is allowed.
function Dimension({ value, label, min, max, apply, disabled }: {
  value: number; label: string; min: number; max: number; apply: (v: number) => void; disabled?: boolean;
}) {
  const [draft, edit] = useState<string>();
  return <input type="number" value={draft ?? value.toFixed(3)} min={min} max={max}
    step={.001} aria-label={label} disabled={disabled} onChange={e => edit(e.target.value)}
    onBlur={e => {
      if (draft !== undefined && Number.isFinite(e.target.valueAsNumber)) apply(e.target.valueAsNumber);
      edit(undefined);
    }}
    onKeyDown={e => {
      if (e.key === 'Enter') e.currentTarget.blur();
      if (e.key === 'Escape') edit(undefined);
    }} />;
}

function Details({ state, res, update, remove, change, select, selected }: {
  state: S5State; res: YagiResult; update: RodProps['update']; remove: (idx:number) => void;
  change: S5YagiStudioProps['onChange']; select: (idx: number) => void; selected: number;
}) {
  return <div className="yg-more">
    <div className="yg-tools yg-feed">
      <label>全体导线半径 a <b>{state.aLambda.toFixed(4)} λ</b>
        <input type="range" min={-4} max={-2} step={.001} aria-label="导线半径" aria-valuetext={state.aLambda.toFixed(5)+" λ"}
          value={Math.log10(state.aLambda)} onChange={e => change({aLambda:10**e.target.valueAsNumber})} /></label>
      <div className="yg-tools" role="group" aria-label="馈线特性阻抗">馈线
        {([50,75,300] as const).map(z => <button type="button" key={z} aria-pressed={state.z0===z}
          onClick={() => change({z0:z})}>Z₀={z}Ω</button>)}
      </div>
      <button type="button" aria-pressed={state.foldedDriven} onClick={() => change({foldedDriven:!state.foldedDriven})}>
        有源折合 ×4 {state.foldedDriven ? '已开' : ''}
      </button>
    </div>
    {state.foldedDriven && <p>按理想等径折合振子估算端口阻抗 ×4，电流与方向图仍按直杆求解。</p>}
    <div className="yg-table">
      <table className="tbl" aria-label="单元尺寸与电流相量表">
        <thead><tr><th>#</th><th>角色</th><th>长度 L / λ</th><th>位置 x / λ</th><th>电流幅度 |Iₙ/I源|</th><th>相对相位 ∠Iₙ</th><th>移除</th></tr></thead>
        <tbody>{res.elements.map((e,i) => {
          const [lo,hi] = rodBounds(state.elements, i);
          return <tr key={i} className={selected===i ? 'yg-chosen' : undefined}>
            <td>{i+1}</td>
            <td><button type="button" style={{color:roleColor(e)}} onClick={() => select(i)} aria-pressed={selected===i}>
              {e.driven ? '有源振子' : e.role==='reflector' ? '反射器' : '引向器 '+(i-res.drivenIndex)}
            </button></td>
            <td data-field="总长 / λ"><Dimension value={e.L} label={'单元 '+(i+1)+' 长度'} min={.3} max={.6} apply={L => update(i,{L})}/></td>
            <td data-field="位置 / λ"><Dimension value={e.x} label={'单元 '+(i+1)+' 位置'} min={lo} max={hi} disabled={e.driven} apply={x => update(i,{x})}/></td>
            <td data-field="相对电流幅度">{e.iRelMag.toFixed(4)}</td>
            <td data-field="相对相位">{signed(e.iRelPhaseDeg,1)}°</td>
            <td>{!e.driven && <button type="button" aria-label={'删除单元 '+(i+1)} onClick={() => remove(i)}><Trash2 size={15}/></button>}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
  </div>;
}

export function S5YagiStudio({ state, onChange, onJumpToLineage }: S5YagiStudioProps) {
  const { elements, aLambda, foldedDriven, z0 } = state;
  const [three, showThree] = useState(false);
  const [compare, setCompare] = useState(false);
  const [pitch, setPitch] = useState(.25);
  const reference = useMemo(() => compare ? solveYagi(YAGI_PRESETS.with_reflector.elements, { aLambda }) : undefined,
    [compare, aLambda]);
  const [fullscreen, enlarge] = useState(false);
  const [index, setIndex] = useState(0);
  const [scanning, scan] = useState(false);
  const visual = useRef<HTMLDivElement>(null);
  const visible = useElementVisible(visual);
  const res = useMemo(() => solveYagi(elements, { aLambda, foldedDriven, z0 }), [elements,aLambda,foldedDriven,z0]);
  const segments = useMemo(() => wireSegments(res), [res]);
  const selected = elements[index] ? index : 0;
  const rod = res.elements[selected];
  const [lo, hi] = rodBounds(elements, selected);
  const end = elements[elements.length - 1].x;
  const task = !scanning && elements.length === 2 && res.drivenIndex === 1 && elements[0].x === -.2
    && elements[1].L === .47 && aLambda === .003 && !foldedDriven;
  const canScan = res.drivenIndex === 1;
  const passive = !rod.driven;
  const behind = rod.role === 'reflector';

  useEffect(() => {
    if (!fullscreen) return;
    const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') enlarge(false); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [fullscreen]);

  // Move only the rear rod and preserve every other setting. Stop on manual edits,
  // removal of the lone rear rod or leaving the experiment.
  useEffect(() => {
    if (!scanning) return;
    if (!visible || !canScan) { scan(false); return; }
    const timer = window.setTimeout(() => {
      const d = -elements[0].x;
      const x = d < .1 || d >= .3 ? -.1 : -Math.min(.3, round(d+.002));
      onChange({elements: [{...elements[0],x}, ...elements.slice(1)]});
    },55);
    return () => window.clearTimeout(timer);
  },[scanning, visible, canScan, elements, onChange]);

  function select(i:number) {
    scan(false);
    setIndex(i);
  }
  function change(patch: Partial<S5State>, i = selected) {
    select(i);
    onChange(patch);
  }
  function update(i:number, patch:Partial<YagiElement>) {
    const next = elements.map((e,j) => {
      if (j !== i) return e;
      const x = e.driven || patch.x === undefined ? e.x : clamp(patch.x,...rodBounds(elements,i));
      return {...e, x, L:clamp(patch.L ?? e.L,.3,.6)};
    });
    change({elements:next}, i);
  }
  function load(key: keyof typeof YAGI_PRESETS, reset = false) {
    const p = YAGI_PRESETS[key];
    change({ elements:p.elements.map(e=>({...e})), aLambda:p.aLambda, foldedDriven:false,
      ...(reset || key === 'gate_g3' ? {z0:50} : {}) }, key==='with_director' || key==='yagi3' ? p.elements.length-1 : 0);
    showThree(false);
    if (key === 'yagi3') setPitch(.25);
    if (reset) setCompare(false);
  }
  function remove(i:number) {
    if (elements[i].driven) return;
    change({elements:elements.filter((_,j) => i!==j)}, Math.max(0,i-1));
  }
  function add(rear:boolean) {
    const next = rear
      ? [{ L:.5, x:round(elements[0].x-.25) }, ...elements]
      : [...elements, { L:.44, x:round(end+.25) }];
    change({elements:next},rear ? 0 : next.length-1);
  }
  return <div id="S5" className={'sbx yg-lab'+(fullscreen?' yg-full':'')} data-no-math="true">
      <div className="sbx-h yg-head">
        <span className="tag">S5 · 旗舰</span>
        <strong>八木-宇田寄生阵设计台（[Z][I] = [V] 互耦实时求解）</strong>
        <span style={{ flex: 1 }} />
        <ModelValidityBadge
          modelValid={res.modelValid}
          shapeLabel="实物与结构" jumpTitle="回到本节的八木天线工程图谱"
          onJumpToLineage={fullscreen ? undefined : onJumpToLineage}
        />
        <button
          type="button"
          className="ibtn sm ghost yg-expand"
          onClick={() => enlarge((f) => !f)}
          aria-label={fullscreen ? '退出全屏' : '全屏展开设计台'}
        >
          {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}{fullscreen ? "退出全屏" : "全屏"}
        </button>
      </div>

      <div className="sbx-b">
        <div className="row yg-presets" role="group" aria-label="装入实验结构">
          {presets.map(([key,label]) => <button type="button" key={key} className="ibtn sm"
            title={YAGI_PRESETS[key].desc} aria-pressed={key==='gate_g3' ? task : sameArray(elements,YAGI_PRESETS[key].elements)}
            onClick={() => load(key)}>{label}</button>)}
          <button type="button" className="ibtn sm" onClick={() => load('yagi3',true)} aria-label="重置为三单元八木">
            <RotateCcw size={13}/> 重置
          </button>
        </div>
        <div className="yg-tools yg-switches">
          <div className="seg" role="group" aria-label="结构视图">
            <button type="button" aria-pressed={!three} onClick={()=>showThree(false)}>交互拖杆 + 相量</button>
            <button type="button" aria-pressed={three} onClick={()=>showThree(true)} aria-label="3D 结构">3D 立体结构</button>
          </div>
          <button type="button" aria-pressed={scanning} onClick={()=>{
            if (!canScan) {
              const model = YAGI_PRESETS.with_reflector;
              onChange({aLambda:model.aLambda,foldedDriven:false,elements:model.elements.map((e,i)=>i?{...e}:{...e,x:-.10})});
            } else if (!scanning) {
              onChange({elements:[{...elements[0],x:-.10},...elements.slice(1)]});
            }
            setIndex(0);
            scan(!scanning);
          }}>
            {scanning ? <Pause size={13}/> : <Play size={13}/>}
            {scanning ? '停止间距扫描' : canScan ? '反射器间距扫描 0.10→0.30λ' : '载入双杆并扫描间距'}
          </button>
          <button type="button" aria-pressed={compare} onClick={()=>setCompare(!compare)}>与双杆反射器对照</button>
        </div>
        {task && <p role="status"><b>两杆相距 0.20 λ。只调左杆长度，让前后比达到 8 dB。</b>
          {res.fbDb>=8 ? ' 已达标。再看输入阻抗，接到 '+z0+' Ω 馈线上匹配吗？' :
            res.fbDb<0 ? ' 后方更强，试着把左杆拉长一些。' : ' 继续微调杆长，观察后瓣。'}</p>}

        <div className="yg-main" ref={visual}>
          <div className="yg-boombox">
            <div className="yg-guide">
              <span>{three ? '3D 八木阵列与感应电流分布' : '拖杆身改位置 x/λ · 拖端点改长度 L/λ'}</span>
              {!three && <b>正前方 +x →</b>}
            </div>
            {three ? <>
              <WireScene segments={segments} height={265} cameraPos={[1.9,1.35,2.3]} svgFallbackTitle="八木-宇田阵列三维视图"/>
              <span className="yg-note">橙色振子接馈线，蓝色为后杆，绿色为前杆。主梁仅作支撑示意。</span>
            </> : <Boom result={res} selected={selected} select={select} update={update} visible={visible}/>}
            <div className="yg-tools">
              <button type="button" disabled={elements.length>=8 || elements[0].x<-.75} onClick={()=>add(true)}><Plus size={13}/>加反射器</button>
              <button type="button" disabled={elements.length>=8 || end>1.75} onClick={()=>add(false)}><Plus size={13}/>加引向器</button>
              <span className="yg-note">{elements.length} / 8 单元</span>
            </div>
          </div>

          <div className="yg-cuts">
            <Pattern label="E 面方向图 (xz 平面)" color="var(--c-beam)" data={res.ePlane} width={res.hpbwEDeg} reference={reference?.ePlane}/>
            <Pattern label="H 面方向图 (xy 平面)" color="var(--c-current)" data={res.hPlane} width={res.hpbwHDeg} reference={reference?.hPlane}/>
          </div>

          <div className="yg-stats" aria-label="实时读数">
            <div className="ro">
              <div className="k">最大方向性 D</div>
              <div className="v num">{res.directivityDbi.toFixed(2)} dBi <small>({res.directivity.toFixed(2)})</small></div>
            </div>
            <div className="ro">
              <div className="k">正向方向性 D(+x)</div>
              <div className="v num">{res.dForwardDbi.toFixed(2)} dBi</div>
              {reference && <div className="yg-delta">比双杆 {signed(res.dForwardDbi-reference.dForwardDbi)} dB</div>}
            </div>
            <div className="ro">
              <div className="k">前后比 F/B · H 面后方 ±30° 最差值</div>
              <div className="v num">{res.fbDb.toFixed(2)} dB <small>({res.fbWorst30Db.toFixed(1)} dB)</small></div>
              {reference && <div className="yg-delta">比双杆 {signed(res.fbDb-reference.fbDb)} dB</div>}
            </div>
            <div className="ro">
              <div className="k">输入阻抗 Z<sub>in</sub> ({foldedDriven ? '折合×4' : '普通'})</div>
              <div className="v num" style={{ fontSize: 13 }}>
                {res.zin.re.toFixed(1)} {res.zin.im >= 0 ? '+' : '−'} j{Math.abs(res.zin.im).toFixed(1)} Ω
              </div>
            </div>
            <div className="ro">
              <div className="k">VSWR ({z0} Ω) · 主梁跨度</div>
              <div className="v num">
                {res.vswr < 99 ? res.vswr.toFixed(2) : '>99'} · {res.boomLambda.toFixed(2)}λ
              </div>
            </div>
            <div
              className="ro"
              style={{
                borderColor: res.powerBalanceErrPct < 0.5 ? 'var(--c-ok)' : 'var(--c-warn)',
                background: 'var(--c-sunk)',
              }}
            >
              <div className="k">P6 功率守恒核验 · 直杆端口 1 V 峰值</div>
              <div className="k">输入 {(res.pInW*1e3).toFixed(3)} / 辐射 {(res.pRadW*1e3).toFixed(3)} mW</div>
              <div className="v num" style={{ fontSize: 12, color: res.powerBalanceErrPct < 0.5 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                误差 {res.powerBalanceErrPct.toFixed(3)}% {res.powerBalanceErrPct < 0.5 ? '✔' : '!'}
              </div>
            </div>
          </div>
        </div>
        <div className="yg-edit">
        <div className="yg-current">
          <select value={selected} onChange={e=>select(+e.target.value)} aria-label="选择待调的振子">
            {res.elements.map((e,i)=><option value={i} key={i}>{rodName(e,res.drivenIndex)}</option>)}
          </select>
          <span>{passive ? <>中心电流幅度为有源杆的 <b>{rod.iRelMag.toFixed(2)}</b> 倍，相位<b>{currentPhase(rod)}</b>。</>
            : '有源振子接馈线。以它的中心电流为参考，幅度为 1，相位为 0°。'}</span>
        </div>
        <div className="yg-sliders">
          <label>杆长 <b>{rod.L.toFixed(3)} λ</b>
            <input type="range" min={.3} max={.6} step={.001} value={rod.L} aria-label="选中振子的总长" onChange={e=>update(selected,{L:e.target.valueAsNumber})}/></label>
          {passive && <label>距有源杆 <b>{Math.abs(rod.x).toFixed(3)} λ</b>
            <input type="range" min={behind?-hi:lo} max={behind?-lo:hi} step={.001}
              value={Math.abs(rod.x)} aria-label="选中振子与有源杆的距离" onChange={e=>update(selected,{x:(behind?-1:1)*e.target.valueAsNumber})}/></label>}
        </div>
        </div>
        {reference && <div className="yg-note">虚线是双杆基准（后杆长 0.50 λ、间距 0.25 λ）。两幅方向图都按各自的峰值归一，比较正前方的强弱请看 D(+x) 的读数。</div>}
        {res.dForwardDbi < res.directivityDbi-.02 && <div className="yg-note">最强方向偏离正前方，峰值为 {res.directivityDbi.toFixed(2)} dBi。</div>}
        <Details state={state} res={res} update={update} remove={remove} change={change} select={select} selected={selected}/>
        <DirectorPlot state={state} pitch={pitch} setPitch={setPitch} load={rows => change({elements:rows.map(e=>({...e}))}, rows.length===2 ? 0 : rows.length-1)}/>
      </div>
    </div>;
}
