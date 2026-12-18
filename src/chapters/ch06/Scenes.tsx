import { useMemo, useState } from 'react';
import { C0 } from '../../kernel/constants.ts';
import { solveYagi, YAGI_PRESETS } from '../../kernel/wire/yagi.ts';
import { evaluateDesign, OFFICIAL_CASES, pressure } from './design.ts';

export function YagiQuestion() {
  const [end,setEnd]=useState(false);
  const [gap,move]=useState(.25);
  const antenna = useMemo(()=>solveYagi(YAGI_PRESETS.yagi3.elements.map(e=>e.x>0?{...e,x:gap}:e),
    {aLambda:.003,foldedDriven:false,z0:50}),[gap]);
  const area = (C0/1e8)**2 * 10**(antenna.dForwardDbi/10)/(4*Math.PI);
  return <figure className="ap6-scene wide" data-no-math="true">
    <div className="ap6-pair">
      <div>
        <svg viewBox="0 0 360 196" role="img" aria-label={end?'沿主轴看，三根振子投影重叠':'从侧面看，反射器、有源振子、引向器平行排列'}>
          <path d="M12 98 H346" stroke="currentColor" strokeDasharray="5 5" opacity=".4"/>
          {!end && <path d="M294 98h48l-9 -6m9 6l-9 6" stroke="var(--c-copper)" fill="none" strokeWidth="2"/>}
          {YAGI_PRESETS.yagi3.elements.map((el,i)=>{
            const x=end?180:145+400*(i===2?gap:el.x);
            return <g key={el.label} className="ap6-rod" style={{transform:'translateX('+x+'px)'}}>
              <line y1={98-118*el.L} y2={98+118*el.L} stroke={i===1?'var(--c-copper)':'var(--c-pine)'} strokeLinecap="round" strokeWidth={i===1?5:4}/>
              {!end && <text textAnchor="middle" y="182">{el.label}</text>}
            </g>;
          })}
          {!end && <><text x="320" y="81" textAnchor="middle">前向</text><path d={'M145 35v-8h'+gap*400+'v8'} fill="none" stroke="currentColor"/><text x={145+200*gap} y="19" textAnchor="middle">{gap.toFixed(2)} λ</text></>}
          {end && <><circle cx="180" cy="98" r="11" fill="none" stroke="currentColor"/><text x="180" y="182" textAnchor="middle">沿主轴看，三根杆几乎重合</text></>}
        </svg>
        <div className="ap6-actions">
          <button type="button" aria-pressed={!end} onClick={()=>setEnd(false)}>从侧面看</button>
          <button type="button" aria-pressed={end} onClick={()=>setEnd(true)}>沿主轴看</button>
          <button type="button" onClick={()=>{move(.25);setEnd(false)}}>恢复间距 0.25λ</button>
        </div>
      </div>
      <div>
        <small>第四章三单元八木　100 MHz</small>
        <h3>有效面积 {area.toFixed(2)} m²</h3>
        <p>假设天线无耗，前向增益等于方向性系数，折合 {antenna.dForwardDbi.toFixed(2)} dBi。来波功率密度为 1 μW/m²，极化与负载均匹配时可收到 {area.toFixed(2)} μW。</p>
        <label>有源振子到引向器　<b>{gap.toFixed(2)} λ</b>
          <input type="range" min=".15" max=".35" step=".01" value={gap} onChange={e=>move(+e.target.value)}/>
        </label>
        <button type="button" onClick={()=>move(.25)}>恢复 0.25 λ</button>
      </div>
    </div>
    <figcaption>切换视角只移动相机。保持端面视图，改变间距，金属投影不动，感应电流的幅相却变了。计算沿用 4.4 的细线模型，假设无耗、极化对准、共轭匹配。</figcaption>
  </figure>;
}

const shapes = ['平板','球面','抛物面'];
export function PathQuestion() {
  const [shape,setShape]=useState(1);
  const [radius,setRadius]=useState(.4);
  const z=(y:number)=>shape===0 ? 0 : shape===1 ? 2-Math.sqrt(4-y*y) : y*y/4;
  const a=z(radius), r=Math.hypot(radius,1-a), length=r+2.3-a;
  const px=80+a*76, py=130-radius*76;
  return <figure className="ap6-scene wide" data-no-math="true">
    <div className="ap6-actions">{shapes.map((s,i)=><button type="button" key={s} aria-pressed={shape===i} onClick={()=>setShape(i)}>{s}</button>)}</div>
    <div className="ap6-pair">
      <svg viewBox="0 0 354 275" role="img" aria-label="选中镜面上一点，比较馈源到该点的距离及沿轴方向的相位补偿">
        <polyline points={Array.from({length:81},(_,i)=>{ const y=1.4*(i-40)/40;return [80+76*z(y),130-76*y].join(','); }).join(' ')} fill="none" stroke="currentColor" strokeWidth="4"/>
        <path d="M254.8 10v235" stroke="currentColor" opacity=".6"/>
        <path d="M80 130h174.8" stroke="currentColor" strokeDasharray="5 4" opacity=".6"/>
        <path d={'M156 130 L'+px+' '+py} fill="none" stroke="var(--c-copper)" strokeWidth="2.8"/>
        <path d={'M'+px+' '+py+'H254.8'} stroke="var(--c-beam)" strokeDasharray="6 3" strokeWidth="2.4"/>
        <circle cx={px} cy={py} r="5" fill="var(--c-copper)"/>
        <circle cx="156" cy="130" r="5" fill="currentColor"/>
        <text x={px-19} y={py+(radius<.2?-8:6)}>P</text><text x="134" y="155">馈源 F</text>
        <text x="68" y="149">O</text><text x="255" y="264" textAnchor="middle">轴向参考面</text>
        <text x="245" y="115" textAnchor="end">主轴</text>
      </svg>
      <div>
        <label>取样点离轴距离　{radius.toFixed(2)} F
          <input type="range" value={radius} min={0} max={1.4} step={.01} onChange={e=>setRadius(+e.target.value)}/>
        </label>
        <div className="ap6-actions">
          <button type="button" onClick={()=>setRadius(0)}>中心</button>
          <button type="button" onClick={()=>setRadius(.4)}>靠近主轴</button>
          <button type="button" onClick={()=>setRadius(1.4)}>镜面边缘</button>
        </div>
        <p>馈源到 P　<b>{r.toFixed(3)} F</b><br/>到参考面的轴向距离　<b>{(2.3-a).toFixed(3)} F</b><br/>两段相加　<b>{length.toFixed(3)} F</b></p>
        <h3>{Math.abs(length-3.3)<1e-6?'与中心等光程':Math.abs(length-3.3)<.0005?'与中心相差不到 0.001 F':(length>3.3?'比中心多 ':'比中心少 ')+Math.abs(length-3.3).toFixed(3)+' F'}</h3>
        <p>{['平板的外圈离馈源更远，第二段没有补偿。',radius<1?'球面近轴时补得很好。把取样点移到边缘，看看差值。':'球面边缘向前弯得过多。保持取样点，换成抛物面再量一次。','第一段多走的距离，正好由第二段补回。'][shape]}</p>
      </div>
    </div>
    <figcaption>比较同一口径对轴向远场的相位贡献。以焦距 F 为单位，球面半径取 2F。虚线是沿观察方向计入的距离，下方 S4 可追迹抛物面的实际反射方向。</figcaption>
  </figure>;
}

export function FlatPlate(){
  const [percent,set]=useState(0);
  const phases=Array.from({length:17},(_,i)=>-2*Math.PI*(Math.hypot(4,(i-8)*.5)-4)*(1-percent/100));
  const power=(phases.reduce((s,p)=>s+Math.cos(p),0)**2+phases.reduce((s,p)=>s+Math.sin(p),0)**2)/phases.length**2;
  return <figure className="ap6-scene wide" data-no-math="true">
    <div className="ap6-flex"><b>保留平板，每个单元能否自己补相？</b><strong>轴向功率　{(power*100).toFixed(1)}%</strong></div>
    <svg viewBox="0 0 588 68" role="img" aria-label="补相时各单元的相位指针逐渐对齐">
      {phases.map((p,i)=><g key={i} transform={'translate('+(22+34*i)+' 36)'}>
        <circle r="15" stroke="currentColor" opacity=".4" fill="none"/>
        <path d="M0 0V-13l-3 4m3-4l3 4" stroke={i===8?'var(--c-copper)':'var(--c-beam)'} fill="none" strokeWidth="2.3" transform={'rotate('+(-p*180/Math.PI)+')'}/>
      </g>)}
    </svg>
    <label>补回各点相对于中心的路程差　{percent}%<input type="range" value={percent} onChange={e=>set(+e.target.value)}/></label>
    <figcaption>取一排 17 个等幅单元，间距 λ/2，馈源在中心上方 4λ。每根指针表示该单元对轴向场的相位，以全部同相时的功率为 100%。</figcaption>
  </figure>;
}

export function Predict({question,choices,why,answer}:{question:string;choices:string[];why:string[];answer:number}) {
  const [choice,pick]=useState<number>();
  return <div className="ap6-predict" data-no-math="true"><b>{question}</b>
    <div className="ap6-actions">{choices.map((c,i)=><button key={c} type="button" aria-pressed={i===choice} onClick={()=>pick(i)}>{c}</button>)}</div>
    <div aria-live="polite">{choice!=null && <p><strong>{choice===answer?'判断正确。':'再想一步。'}</strong>{why[choice]}</p>}</div>
  </div>;
}

export function AcceptanceOpening(){
  const [tight,change]=useState(false);
  const [eta,setEta]=useState(65);
  const s=tight?pressure:OFFICIAL_CASES.W1;
  const r=evaluateDesign(s);
  const db=r.areaLimitDbi+10*Math.log10(eta/100);
  return <figure className="ap6-scene wide" data-no-math="true">
    <div className="ap6-actions">
      <button type="button" aria-pressed={!tight} onClick={()=>change(false)}>65 cm · 36 dBi</button>
      <button type="button" aria-pressed={tight} onClick={()=>change(true)}>60 cm · 38 dBi</button>
    </div>
    <div className="ap6-pair">
      <svg viewBox="0 0 320 232" role="img" aria-label="同心圆面积依次代表物理口径、目标与试算有效面积">
        <circle cx="160" cy="115" r="88" fill="none" stroke="currentColor" strokeWidth="2"/>
        <circle cx="160" cy="115" r={88*Math.sqrt(eta/100)} fill="var(--c-beam)" fillOpacity=".22"/>
        <circle cx="160" cy="115" r={88*Math.sqrt(r.reqEta)} fill="none" stroke="var(--c-copper)" strokeDasharray="5 3" strokeWidth="2.5"/>
      </svg>
      <div>
        <label>试估口径效率　{eta}%<input type="range" min={10} max={100} value={eta} onChange={e=>setEta(+e.target.value)}/></label>
        <h3>{db.toFixed(2)} dBi　{db>=s.targetGainDbi?'达到目标':'还差 '+(s.targetGainDbi-db).toFixed(2)+' dB'}</h3>
        <p>{tight && eta===100?'效率已到上限。此时再换馈源也补不回缺口。':'先拖到刚好达标，再换另一份要求，试试同样的办法。'}</p>
      </div>
    </div>
    <figcaption>12 GHz · 实线是圆形投影，虚线是目标所需的有效面积，填色表示试算值。这是面积比例示意，有效面积并不集中在镜面中央。试估不会改动已保存的设计。</figcaption>
  </figure>;
}
