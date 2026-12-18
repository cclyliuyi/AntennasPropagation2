import { useState } from 'react';
import type { auditBand } from './design.ts';
import './bandRuler.css';

type Band = ReturnType<typeof auditBand>;
type Interval = [number, number];
const ranges = (band: Band): Interval[] => band.segments.map(s => [s.fLowGhz,s.fHighGhz]);

// Take the complement inside the requested band, keeping any hole between resonances.
function gaps({ low, high, segments }: Band) {
  const missing: Interval[] = [];
  let cursor = low;
  for (const { fLowGhz, fHighGhz } of segments) {
    if (fHighGhz <= cursor) continue;
    if (fLowGhz >= high) break;
    if (cursor < fLowGhz) missing.push([cursor, fLowGhz]);
    cursor = Math.min(fHighGhz, high);
    if (cursor >= high) break;
  }
  if (cursor < high) missing.push([cursor, high]);
  return missing;
}

const mhz = (f: number) => (f * 1000).toFixed(2);
const describe = (pieces: Interval[]) => pieces.map(([a,b],i) =>
  <span key={i} className="br7-range">{mhz(a)}–{mhz(b)}{i+1<pieces.length?'、':''}</span>);

export function BandRuler({ band, previous, limits }: {
  band: Band;
  previous?: Band;
  limits?: { epsR: number; band: Band; result: string }[];
}) {
  const [corners, setCorners] = useState(false);
  const [compare, setCompare] = useState(false);
  const [focus, setFocus] = useState(false);
  const target: Interval = [band.low, band.high];
  const rows = [{ name:'本次', data:band }];
  if (compare && previous) rows.push({ name:'上一版', data:previous });
  if (corners && limits) {
    for (const limit of limits) rows.push({ name: 'εr ' + limit.epsR.toFixed(2), data: limit.band });
  }
  const endpoints = rows.flatMap(row => ranges(row.data).flat());
  const first = Math.min(...target,...endpoints);
  const last = Math.max(...target,...endpoints);
  const canFocus = first < band.low || last > band.high;
  const zoom = focus && canFocus;
  const min = zoom ? band.low : first, max = zoom ? band.high : last;
  const span = Math.max(1e-9,max - min);
  const position = ([start,end]:Interval) => ({
    left: (100 * (Math.max(start,min) - min)/span)+'%',
    width: (100 * Math.max(0,Math.min(end,max) - Math.max(start,min))/span)+'%',
  });
  return <figure className="br7" data-no-math="true" aria-label="目标频段与驻波比合格区间对照">
    <div className="br7-head">
      <strong>频率 / MHz</strong>
      <span><i className="br7-pass"/>驻波比 ≤ 2</span>
      <span><i className="br7-gap"/>目标内缺口</span>
      {previous && <button type="button" aria-pressed={compare} onClick={()=>setCompare(!compare)}>
        {compare ? '收起上一版' : '对比上一版'}
      </button>}
      {limits && <button type="button" aria-pressed={corners} onClick={() => setCorners(!corners)}>
        {corners ? '收起材料公差' : '叠看材料公差'}
      </button>}
      {canFocus && <button type="button" aria-pressed={zoom} onClick={()=>setFocus(!zoom)}>
        {zoom ? '看全部区间' : '放大目标'}
      </button>}
    </div>
    {corners && limits && <div className="br7-note" aria-live="polite">
      保持铜片和馈点不变，只改介电常数。下方两行是试算，本次设计仍按标称值验收。
      {limits.map(({epsR,result}) => ' εr = ' + epsR.toFixed(2) + ' 时' + result + '。')}
    </div>}
    <div className="br7-line"><b>目标</b><span>{describe([target])}</span></div>
    <div className="br7-rail" aria-hidden="true">
      <i className="br7-target" style={position(target)}/>
    </div>
    {rows.map(({name,data}) => {
      const missing = gaps(data), good = ranges(data);
      return <div key={name}>
        <div className="br7-line">
          <b>{name}</b>
          <span>{good.length ? describe(good) : '扫频内没有合格区间'}</span>
          {data.covered && <b className="br7-ok">连续覆盖</b>}
        </div>
        <div className="br7-rail" aria-hidden="true">
          {good.map((s,i)=><i className="br7-pass" style={position(s)} key={i}/>)}
          {missing.map((s,i)=><i className="br7-gap" style={position(s)} key={i}/>)}
        </div>
        {!data.covered && <div className="br7-note">{missing.length ?
          <>目标内缺口　{describe(missing)}</> : '目标边界的驻波比仍需复核。'}</div>}
      </div>;
    })}
    <div className="br7-ticks" aria-hidden="true">
      {[0, .25, .5, .75, 1].map(f => <span key={f}>{mhz(min+span*f)}</span>)}
    </div>
  </figure>;
}
