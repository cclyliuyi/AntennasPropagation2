import { useMemo, useState } from 'react';
import { C0 } from '../../kernel/constants.ts';
import { dipoleZin, gammaFromZ } from '../../kernel/wire/dipole.ts';

export function roofReading(mhz: number, cm: number) {
  const wavelength = C0 / (mhz * 1e6);
  // Keep the wire and its 3 mm radius fixed in metres when the station changes.
  const equivalent = 2 * cm / (100 * wavelength);
  const z = dipoleZin(equivalent, .003 / wavelength);
  const r = z.rin / 2, x = z.xin / 2;
  const port = gammaFromZ(r, x, 50);
  return { wavelength, equivalent, r, x, vswr: port.vswr, returned: 100 * port.mag ** 2 };
}

// For a given prototype, sweep frequency without re-tuning the physical length or radius.
export function roofSweep(cm:number) {
  return Array.from({length:201},(_,i)=>{
    const frequency=88+i/10;
    return {frequency,...roofReading(frequency,cm)};
  });
}
function RoofSweep({cm,baseline,mhz,tune}:{cm:number;baseline?:number;mhz:number;tune:(v:number)=>void}) {
  const curve=useMemo(()=>roofSweep(cm),[cm]);
  const prior=useMemo(()=>baseline === undefined ? null : roofSweep(baseline),[baseline]);
  const x=(freq:number)=>40+(freq-88)*24;
  const y=(vswr:number)=>144-30*(Math.min(vswr,5)-1);
  const path=(points:ReturnType<typeof roofSweep>)=>points.map(v=>x(v.frequency)+','+y(v.vswr).toFixed(2)).join(' ');
  const item=curve[Math.round((mhz-88)*10)];
  const passed=curve.filter(v=>v.vswr<=2);
  const oldItem=prior?.[Math.round((mhz-88)*10)];
  const worst=curve.reduce((a,b)=>a.vswr>=b.vswr?a:b);
  const continuous=passed.length>0 && Math.round((passed[passed.length-1].frequency-passed[0].frequency)*10)+1===passed.length;
  function move(e:React.PointerEvent<SVGSVGElement>) {
    const svg=e.currentTarget, matrix=svg.getScreenCTM();
    if(!matrix || !svg.hasPointerCapture(e.pointerId)) return;
    const a=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
    tune(Math.max(880,Math.min(1080,880+Math.round((a.x-40)/2.4)))/10);
  }
  return <div className="wa-sweep">
    <svg viewBox="0 0 550 184" role="img" aria-label="88 至 108 MHz 的驻波比。拖动探针换台，虚线为留样杆。"
      onPointerDown={e=>{if(e.isPrimary&&e.button===0){e.currentTarget.setPointerCapture(e.pointerId);move(e)}}}
      onPointerMove={move} style={{touchAction:'none',cursor:'crosshair'}}>
      <rect x="40" y={y(2)} width="480" height="30" fill="var(--w-soft)"/>
      {[1,2,3,4,5].map(v=><g key={v}>
        <text x="31" y={y(v)+5} textAnchor="end" fill="var(--w-muted)">{v===5?'≥5':v}</text>
        <path d={'M40 '+y(v)+'h480'} stroke={v===2?'var(--w-orange)':'var(--w-line)'} strokeDasharray={v===2?'4 3':undefined}/>
      </g>)}
      {[88,92,96,100,104,108].map(f=><text key={f} x={x(f)} y="169" textAnchor="middle" fill="var(--w-muted)">{f}</text>)}
      {prior && <polyline points={path(prior)} stroke="var(--w-muted)" fill="none" strokeDasharray="5 4" strokeWidth="2.5"/>}
      <polyline points={path(curve)} fill="none" stroke="var(--w-blue)" strokeWidth="2.5"/>
      <path d={'M'+x(item.frequency)+' 14V144'} stroke="var(--w-orange)" strokeWidth="1.5"/>
      {oldItem && <circle cx={x(item.frequency)} cy={y(oldItem.vswr)} r="7" fill="none" stroke="var(--w-muted)" strokeWidth="2"/>}
      <circle cx={x(item.frequency)} cy={y(item.vswr)} r="5" fill="var(--w-orange)"/>
    </svg>
    <label>扫频探针 <b>{item.frequency.toFixed(1)} MHz</b>
      <input type="range" aria-label="车顶天线扫频探针" min="88" max="108" step=".1" value={mhz} onChange={e=>tune(e.target.valueAsNumber)}/>
    </label>
    <output aria-live="polite">
      {item.frequency.toFixed(1)} MHz　当前 {cm.toFixed(1)} cm 杆的驻波比为 {item.vswr.toFixed(2)}
      {oldItem && <>，留样 {baseline?.toFixed(1)} cm 杆为 {oldItem.vswr.toFixed(2)}</>}。
    </output>
    <p>蓝线为当前杆，{prior && '虚线为留样杆，'}色带内驻波比不超过 2。每隔 0.1 MHz 取样，201 个频点中有 <b>{passed.length}</b> 个达到要求。
      {continuous && <>合格的采样点从 {passed[0].frequency.toFixed(1)} 到 {passed[passed.length-1].frequency.toFixed(1)} MHz。</>}
      {passed.length===curve.length ? '还需实测确认整段覆盖。' : '只看 100 MHz 还不能验收全频段。'}</p>
    <div className="w4-stations">
      <button type="button" onClick={()=>tune(worst.frequency)}>找到当前杆驻波比最高的频点</button>
      <button type="button" onClick={()=>tune(100)}>回到 100 MHz</button>
      <button type="button" onClick={()=>tune(94)}>对照 94 MHz</button>
    </div>
  </div>;
}

export function RoofDesign({ initialCm = 75, note, saveNote, saved: stored }: {
  initialCm?: number;
  note: string;
  saveNote: (text: string) => void;
  saved: boolean;
}) {
  const [mhz, tune] = useState(100);
  const [cm, set] = useState(75);
  const [baseline, keep] = useState<number>();
  const v = roofReading(mhz, cm);
  const h0 = v.wavelength * 25;
  const matched = v.vswr <= 2;
  const resonant = Math.abs(v.x) < 1;
  const scale = (length: number) => (length - 20) * 10 / 3 + 35;
  const x = scale(cm);
  const saved = baseline === undefined ? null : roofReading(100, baseline);
  const row = (freq: number, length: number, result: ReturnType<typeof roofReading>) =>
    freq + ' MHz，杆长 ' + length.toFixed(1) + ' cm，电阻 ' + result.r.toFixed(1)
    + ' Ω，电抗 ' + result.x.toFixed(1) + ' Ω，驻波比 ' + result.vswr.toFixed(2) + '。';
  const rows = baseline === undefined ? [row(mhz, cm, v)] :
    [100,mhz].flatMap(freq=>[baseline,cm].map(length=>row(freq, length, roofReading(freq, length))));
  const fresh = [...new Set(rows)].filter(line => !note.includes(line));
  function dragTo(event: React.PointerEvent<SVGSVGElement>) {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const x = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()).x;
    set(Math.min(125, Math.max(20, Math.round((x - 35) * 3 + 200) / 10)));
  }
  return <figure className="w4-lab" data-no-math="true">
    <figcaption>综合设计实验 · 同一根杆，换台以后还能用吗？</figcaption>
    <p>车顶先当作理想导电平面，杆半径 3 mm，馈线 50 Ω。要求驻波比不超过 2。先在 100 MHz 留下 75 cm 的杆作参照，换成 71.6 cm。两根杆都能通过吗？把电台换到 94 MHz，再决定选哪根。</p>
    <div className="w4-stations" role="group" aria-label="两根杆换台对照">
      <button type="button" onClick={()=>{tune(100);set(75);keep(75);}}>100 MHz 留样 75 cm</button>
      <button type="button" onClick={()=>set(71.6)}>换成 71.6 cm 杆</button>
      <button type="button" onClick={()=>tune(94)}>只换台到 94 MHz</button>
    </div>
    {baseline !== undefined && <div className="wt-compare" role="status">
      {(mhz===100 ? [100] : [100,mhz]).map(f=>{
        const describe = (length:number) => {
          const vswr = roofReading(f,length).vswr;
          return length.toFixed(1)+' cm　'+vswr.toFixed(2)+(vswr<=2?'　合格':'　超限');
        };
        return <div key={f}>
          <strong>{f} MHz · 驻波比{mhz===f?'（当前台）':''}</strong>
          <span>留样 {describe(baseline)}</span>
          <span>当前 {describe(cm)}</span>
        </div>;
      })}
    </div>}
    <p>试试自己选的杆。拖动杆端，找出电抗变号的位置。点“回到 100 MHz 并留样”，就能用这根杆作新的参照。</p>
    <div className="w4-stations" role="group" aria-label="选择电台频率">
      <button type="button" onClick={() => {tune(100);set(initialCm);}}>试装章首的 {initialCm} cm 杆</button>
      {[90, 94, 100, 105].map(f => <button key={f} type="button" aria-pressed={f === mhz} onClick={() => tune(f)}>{f} MHz</button>)}
    </div>
    <svg className="w4-ruler" viewBox="0 0 420 88" role="img"
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        dragTo(e);
      }}
      onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) dragTo(e); }} aria-label={'实长 ' + cm.toFixed(1) + ' 厘米，四分之一波长 ' + h0.toFixed(1) + ' 厘米'}>
      <line x1="35" x2="385" y1="46" y2="46" stroke="var(--w-line)" />
      {Array.from({length:22}, (_, i) => <g key={i}>
        <line x1={35 + i*50/3} x2={35 + i*50/3} y1="46" y2={i%3 ? 52 : 58} stroke="var(--w-muted)" />
        {i%3 === 0 && <text x={35+i*50/3} y="75" textAnchor="middle" fontSize="16" fill="var(--w-muted)">{20 + i * 5}</text>}
      </g>)}
      <text x="418" y="47" fontSize="14" textAnchor="end" fill="var(--w-muted)">cm</text>
      <path d={'M35 38 H'+x} stroke="var(--w-blue)" strokeWidth="5" strokeLinecap="round" />
      <circle cx={x} cy="38" r="5" fill="var(--w-blue)" />
      <path d={'M'+scale(h0)+' 24 v35'} stroke="var(--w-orange)" strokeWidth="2" strokeDasharray="4 3" />
      <text x={scale(h0)} y="17" textAnchor="middle" fontSize="16" fill="var(--w-orange)">λ/4 · {h0.toFixed(1)} cm</text>
    </svg>
    <label>车顶外露长度 <b>{cm.toFixed(1)} cm</b>
      <input type="range" min={20} max={125} step={.1} value={cm} aria-label="车顶外露长度（厘米）" onChange={e => set(e.target.valueAsNumber)} />
    </label>
    <div className="w4-reads">
      <span>输入阻抗 <b>{v.r.toFixed(1)} {v.x < 0 ? '−' : '+'} j{Math.abs(v.x).toFixed(1)} Ω</b></span>
      <span>驻波比 <b>{v.vswr.toFixed(2)}</b></span>
      <span>反射功率占比 <b>{v.returned.toFixed(1)}%</b></span>
    </div>
    <p role="status">{resonant ? '电抗已接近零。再看电阻，它离 50 Ω 还有多远？' :
      v.x > 0 ? '电抗为正。试着把杆缩短，找出电抗第一次变号的位置。' :
      '电抗为负。把杆伸长，看看电抗能不能回到零附近。'}
      {matched ? ' 当前频点的驻波比合格。' : ' 当前频点的驻波比超过 2。'}</p>
    <div className="w4-stations" role="group" aria-label="保持电台频率，只换外露长度">
      {[75,71.6,25].map(length=><button type="button" key={length} aria-pressed={cm===length}
        onClick={()=>set(length)}>换成 {length} cm</button>)}
    </div>
    <button type="button" onClick={() => {tune(100);keep(cm);}}>回到 100 MHz 并留样</button>
    {saved && baseline !== undefined && <p>留样　100 MHz 时，{baseline.toFixed(1)} cm 的杆，驻波比 {saved.vswr.toFixed(2)}。
      {cm !== baseline ? <button type="button" onClick={() => set(baseline)}>装回留样杆</button>
        : mhz === 100 ? ' 现在只换电台，别动杆长。' : ' 杆长没有变，变的是它相对于波长的长度。'}</p>}
    <RoofSweep cm={cm} baseline={baseline} mhz={mhz} tune={tune}/>
    <details><summary>用计算结果复核，再安排实车测量</summary>
      <p>100 MHz 的四分之一波长约为 75 cm。这里用两倍杆长作为等效对称振子总长，再把它的输入阻抗减半。把杆缩至约 71.6 cm 时，电抗接近零，输入电阻约为 32 Ω，仍与 50 Ω 有差异。</p>
      <p>在实车上，先在天线端口扫频，记录工作频带内的反射。再固定电台、距离和极化，让车辆缓慢转一圈，记录各方位的接收功率。前一项查失配，后一项查覆盖。还应在相同条件下与已知性能的天线对照，排除效率过低的情形。</p>
    </details>
    <div className="w4-reflection">
      <label htmlFor="w4-decision">我的车顶天线方案</label>
      <button type="button" disabled={!fresh.length} onClick={() => saveNote(
        [note, ...fresh].filter(Boolean).join('\n')
      )}>{fresh.length ? '把读数写进笔记' : '读数已记下'}</button>
    </div>
    <textarea id="w4-decision" value={note} rows={4}
      placeholder="写下你选择这个长度的依据。装到车上以后，还要测什么？"
      onChange={event => saveNote(event.target.value)} />
    <small role="status">{stored ? '与本节探究笔记同步，在本机保存。' : '本机存储不可用，笔记只保留到本次会话结束。'}</small>
  </figure>;
}

// Both dipoles have the same prescribed current and the same height above a PEC.
export function overheadAmplitude(height: number, elevation: number) {
  const a = Math.PI * elevation / 180;
  const phase = 2 * Math.PI * height * Math.sin(a);
  return [2*Math.abs(Math.cos(a)*Math.cos(phase)), 2*Math.abs(Math.sin(phase))];
}

export function NullTrial() {
  const [height, move] = useState(.5);
  const [guess, choose] = useState<number>();
  const [angle, aim] = useState(90);
  const [vertical, horizontal] = overheadAmplitude(height, angle);
  return <figure className="w4-lab" data-no-math="true">
    <figcaption>两台仪器都读零，能分辨哪根杆是竖直的吗？</figcaption>
    <p>理想导体上方，一根短振子竖放，一根横放，两者电流相同。观察垂直于横杆的切面，读数以孤立短振子的最大远场幅度为 1。先不动探针，只把两根杆升高到 0.75λ。</p>
    <svg viewBox="0 0 404 155" role="img" aria-label="理想导电平面上方两种振子的仰角方向图">
      {[vertical, horizontal].map((amp, i) => {
        const d = Math.PI/180;
        const reach = (deg: number, r:number) => [r*Math.cos(deg*d), -r*Math.sin(deg*d)].join(',');
        const path = Array.from({length:181}, (_,a) => reach(a,40*overheadAmplitude(height,a)[i])).join(' L');
        return <g key={i} transform={'translate(' + (101 + i*202) + ' 96)'}>
          <path d="M-80 0A80 80 0 0 1 80 0 M-40 0A40 40 0 0 1 40 0" fill="none" stroke="var(--w-line)" strokeDasharray="3 4" />
          <path d={'M'+path+'Z'} fill="var(--w-soft)" stroke="var(--w-blue)" strokeWidth="1.8" />
          <path d="M-88 0H88" stroke="var(--w-muted)" />
          <path d={'M0 0L'+reach(angle,84)} stroke="var(--w-orange)" strokeDasharray="5 3" />
          <circle cx={40*amp*Math.cos(angle*d)} cy={-40*amp*Math.sin(angle*d)} r="4" fill="var(--w-orange)" />
          <text x="0" y="26" fontSize="16" textAnchor="middle" fill="var(--w-ink)">{i ? '乙' : '甲'}　{amp.toFixed(2)}</text>
          <text x="0" y="47" fontSize="14" textAnchor="middle" fill="var(--w-muted)">{guess===undefined || guess===2 ? '场幅' : i ? '横放 · 镜像反向' : '竖放 · 镜像同向'}</text>
        </g>;
      })}
    </svg>
    <label>共同架高 <b>{height.toFixed(2)} λ</b>
      <input type="range" min={.25} max={1} step={.01} value={height} aria-label="共同架高" onChange={e=>move(e.target.valueAsNumber)} />
    </label>
    <label>探针仰角 <b>{angle}°</b>
      <input type="range" min={0} max={90} step={1} value={angle} aria-label="探针仰角" onChange={e=>aim(e.target.valueAsNumber)} />
    </label>
    <div className="w4-stations" role="group" aria-label="判断哪一根竖直">
      {['甲是竖杆','乙是竖杆','凭初始零读数无法判断'].map((t,i)=><button key={t} type="button" aria-pressed={guess===i} onClick={()=>choose(i)}>{t}</button>)}
    </div>
    <p role="status">{guess===undefined ? '把仰角保持在 90°，找出那个对高度不敏感的零点。' :
      guess===2 ? '单看初始零读数确实不够。把高度改到 0.75λ，再根据改变后的读数判断。' :
      (guess===0?'判断正确。':'乙的零点会移动。')+'甲的轴向投影始终为零。乙最初的零点来自两路场相消，改变架高可以让它消失。'}</p>
    {guess!==undefined && <button type="button" onClick={()=>{aim(90);move(.5);choose(undefined)}}>恢复初始条件</button>}
  </figure>;
}
