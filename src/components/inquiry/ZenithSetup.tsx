import { ZENITH_CASES, zenithPattern, type ZenithChange } from './modelsC.ts';

const wire='var(--iq-accent)', current='var(--iq-alt)', paper='var(--iq-paper)';
const guide='var(--c-ink2)', rule='var(--iq-rule)';

type Props = {
  group:number | null;
  third:boolean;
  choose:(index:number|null)=>void;
  change:ZenithChange;
  progress:number;
};

// In the H plane the two parallel dipoles are seen end-on.
export function ZenithSetup({group,third,choose,change,progress}:Props) {
  const setup=group===null?null:ZENITH_CASES[group];
  const state=setup && zenithPattern(setup,change,progress);
  const height=state?.height ?? .375;
  const y=216*height;
  const phase=state?.phase ?? 0;
  const phaseLabel=Math.round(phase*180/Math.PI)+'°';
  const distance=height===.25?'λ/4':height===.5?'λ/2':height.toFixed(2)+'λ';
  const scale=change==='current'?1+.25*progress:1;
  const label=setup?setup.name+'组 · '+(change==='initial'?'原始状态':'调整后'):'共用布置';
  return <figure className="th-setup th-zenith" aria-label="双阵元与反射板实验布置">
    <div className="th-row" role="group" aria-label="查看阵元布置">
      <button type="button" className="iq-choice" aria-pressed={!state} onClick={()=>choose(null)}>共用布置</button>
      {(third?[2]:[0,1]).map(i=><button type="button" key={i} className="iq-choice" aria-pressed={group===i}
        onClick={()=>choose(i)}>看{ZENITH_CASES[i].name}组</button>)}
      <span className="th-small">{state?label:'先看位置，再按组查看板距与电流'}</span>
    </div>
    <div className="th-views">
      <svg viewBox="0 0 276 201" role="img" aria-label="斜视，两根短偶极子等高并排，均平行于板面">
        <g transform="translate(138 45)">
          <text y="-28">斜视 · 振子平行于板面</text>
          <g transform={'translate(0 '+y+')'} strokeLinejoin="round" stroke={guide} strokeWidth=".85">
            <path d="M-130 23H58L130 -23V-19L58 27H-130Z" fill={rule}/>
            <path d="M-130 23H58L130 -23H-58Z" fill="var(--iq-soft)"/>
            <path d="M-76 -11.5H112M-94 0H94M-112 11.5H76M-100 23l72 -46M-68 23l72 -46M-36 23l72 -46M-4 23l72 -46M28 23l72 -46" stroke={rule}/>
            <text stroke="none" x="-34" y="43">理想导体反射板</text>
          </g>
          {[-1,1].map((sign,i)=>{
            // Snapshot when element 1 is at its positive current maximum.
            const amp=scale*(i===0?1:Math.cos(phase));
            return <g key={i} transform={'translate('+sign*36+' 0)'}>
              <path d={'M0 0V'+y} stroke={guide} strokeDasharray="3 4"/>
              <circle cy={y} r="2.2" fill={guide}/>
              <text x={sign*41} y="-6">阵元 {i+1}</text>
              <g transform="rotate(-32.57)">
                <path d="M-21 0H-4M4 0H21" stroke={wire} strokeWidth="6" strokeLinecap="round"/>
                <circle r="2.8" fill={paper} stroke={wire} strokeWidth="1.5"/>
                {state&&Math.abs(amp)>.08&&<path transform={'translate(0 10) scale('+amp+' 1)'}
                  d="M16 0H-16l6 -4M-16 0l6 4" fill="none" stroke={current} strokeWidth="2"/>}
              </g>
            </g>;
          })}
        </g>
      </svg>
      <svg viewBox="0 0 276 201" role="img" aria-label={'沿振子看，阵元间距为三分之一波长，天顶垂直于板面。'+(state?label+'，板距 '+distance+'，相位差 '+phaseLabel:'板距待判断')}>
        <g transform="translate(138 63)">
          <text y="-46">沿振子看 · H 面</text>
          <path d="M0 0V-31m-4 7l4 -7 4 7" fill="none" stroke="currentColor" strokeWidth="1.6"/>
          <text x="12" y="-28" textAnchor="start">天顶 0°</text>
          {[-1,1].map((v,i)=>{
            const amp=i===0?1:Math.cos(phase);
            return <g transform={'translate('+v*36+' 0)'} key={i}>
              <text x={v*18} y="-12">阵元 {i+1}</text>
              <circle r="7.4" fill={paper} stroke={wire} strokeWidth="2.3"/>
              {state&&(amp>0?<circle r={3*scale*amp} fill={current}/>:
                <path d="M-3 -3L3 3M-3 3L3 -3" stroke={current} strokeWidth="2" transform={'scale('+(-amp*scale)+')'}/>)}
            </g>;
          })}
          <path d="M-36 12v16M36 12v16M-36 20H36M-31 17l-5 3 5 3M31 17l5 3 -5 3M48 0H77" fill="none" stroke={guide}/>
          <text y="38">d = λ/3</text>
          <path d={'M69 0V'+y+'M66 6l3 -6 3 6M66 '+(y-6)+'l3 6 3 -6'} fill="none" stroke={guide}/>
          <text x="77" y={y/2+5} textAnchor="start">{state?distance:'板距 h'}</text>
          <path d={'M-117 '+y+'h234'} stroke={guide} strokeWidth="2"/>
          <path d={Array.from({length:25},(_,i)=>'M'+(i*9-106)+' '+(y+1)+'l-5 6').join('')} stroke={guide}/>
          <text y={y+24}>反射板</text>
        </g>
      </svg>
    </div>
    <figcaption>{state?<><b>相位差 {phaseLabel}　板距 {distance}</b><span>瞬时电流　⊙ 朝向你　⊗ 背向你</span></>:
      '两根振子等高并排。虚线标出各自到板面的垂直距离，图中高度仅作示意。'}</figcaption>
  </figure>;
}
