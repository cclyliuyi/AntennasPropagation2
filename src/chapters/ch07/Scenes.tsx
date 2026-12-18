import { PHONE_ANTENNAS } from '../../data/ch07Data.ts';
import { useState } from 'react';
import { StackupScene } from '../../components/ch07/StackupScene.tsx';
import { Formula } from '../../components/Formula.tsx';
import patch from '../../assets/images/hw_microstrip_patch_pcb_1797091510386.jpg';
import type { Board } from './design.ts';

function curve(b:number) {
  return Array.from({length:201},(_,i)=>{
    const v=(i-100)*Math.PI*b/100;
    return (i?'L':'M')+(26+i*1.26)+' '+(121-95*(v===0?1:(Math.sin(v)/v)**2));
  }).join(' ');
}
export function NarrowAperture(){
  const [b,set]=useState(2);
  return <figure className="p7-figure">
    <figcaption>固定长边和口面场，把短边从 2λ 收到 1λ。先看第一个零点移到哪里，再看正前方的功率密度。</figcaption>
    <div className="p7-grid">
      <div>
        <svg viewBox="0 0 300 158" role="img" aria-label="固定长边，只改变矩形开口的短边">
          <rect x="16" y="12" width="268" height="134" fill="var(--c-binding)" rx="4"/>
          <rect x="36" y={79-28.5*b} width="228" height={57*b} fill="var(--c-sheet)" stroke="var(--c-copper)" strokeWidth="1.6"/>
          {Array.from({length:9},(_,i)=><path key={i} transform={'translate('+(50+i*25)+' 79) scale(1 '+b/2+')'} d="M0 42V-42m-6 10 6-10 6 10" stroke="var(--c-beam)" strokeWidth="2.3" fill="none"/>)}
          <text x="150" y="157" textAnchor="middle">固定长边 4λ</text>
        </svg>
        <label>短边 b　<b>{b.toFixed(2)} λ</b>
          <input aria-label="短边与波长之比" type="range" min=".05" max="2" step=".05" value={b} onChange={e=>set(+e.target.value)}/>
        </label>
      </div>
      <div>
        <svg viewBox="0 0 300 158" role="img" aria-label="原口径和窄口径的归一化功率因子曲线">
          <path d="M26 26V121H278 M152 121V26" stroke="var(--c-binding)" fill="none"/>
          <path d={curve(2)} stroke="var(--c-caption)" strokeDasharray="4 4" fill="none"/>
          <path d={curve(b)} stroke="var(--c-copper)" strokeWidth="2.3" fill="none"/>
          <text x="26" y="16">短边方向 · 归一化功率因子</text>
          <text x="8" y="32">1</text><text x="10" y="124">0</text>
          <text x="26" y="140">−1</text><text x="148" y="140">0</text><text x="268" y="140">1</text>
          <text x="152" y="155" textAnchor="middle">方向余弦 u</text>
        </svg>
        <div className="p7-tools">{[2,1,0.25,0.05].map(v=><button key={v} type="button" aria-pressed={v===b} onClick={()=>set(v)}>{v}λ</button>)}</div>
      </div>
    </div>
    <p>虚线保留原口径。把每条曲线的最高点都定为 1，容易漏掉一个变化。若口面各点的场强和相位保持不变，当前正前方的功率密度只剩原来的 <b>{(25*b*b).toFixed(2)}%</b>。</p>
    <details><summary>为什么峰值不变，功率却变了？</summary>
      <p>正前方没有路程差，等幅场的积分正比于面积，功率密度比就是 <Formula tex="(b/(2\lambda))^2" />。图里画的是除去峰值后的 <Formula tex="|\sin v/v|^2,\ v=\pi bu/\lambda" />，只比较短边的空间叠加。这里尚未计算单元方向性、馈电或匹配。</p>
    </details>
  </figure>
}
export function TurnReceiver(){
  const [a,set]=useState(0);
  const p=Math.cos(a*Math.PI/180)**2;
  return <figure className="p7-figure">
    <figcaption>同一根接收振子，竖着放能同时收到两个最强信号吗？</figcaption>
    <div className="p7-grid">
      <svg viewBox="0 0 306 152" role="img" aria-label="竖直振子与竖直缝隙正前方的接收振子朝向对照">
        {[0,1].map(i=><g key={i} transform={'translate('+(76+i*154)+' 63)'}>
          {i?<><rect x="-45" y="-53" width="90" height="106" rx="3" fill="var(--c-binding)"/><path d="M0 -42V42" stroke="var(--c-sheet)" strokeWidth="9"/></>:<path d="M0 -42V-3M0 3V42" stroke="var(--c-caption)" strokeWidth="6"/>}
          <circle r="52" fill="none" stroke="var(--c-caption)" strokeDasharray="2 5"/>
          <path d="M0 -48V48" stroke="var(--c-copper)" strokeLinecap="round" strokeWidth="4" transform={'rotate('+a+')'}/>
          <text y="82" textAnchor="middle">{i?'竖直缝隙':'竖直振子'}　{Math.round(100*(i?1-p:p))}%</text>
        </g>)}
      </svg>
      <div><label>铜色接收振子相对竖直方向转过 <b>{a}°</b><input type="range" min="0" max="90" value={a} onChange={e=>set(+e.target.value)}/></label>
        <div className="p7-tools">{[0,45,90].map(v=><button type="button" key={v} aria-pressed={v===a} onClick={()=>set(v)}>{v}°</button>)}</div>
        <small>两次独立接收，分别以极化对准时为 100%。只看正前方的极化投影。</small></div>
    </div>
  </figure>
}
export function PhysicalPatch({board:b}:{board:Board}){
  return <figure className="p7-figure p7-hardware wide">
    <figcaption>先在实物上找铜片，再拉开模型中的三层，沿着铜片的边缘往下看。</figcaption>
    <div className="p7-grid">
      <div><img src={patch} loading="lazy" alt="印刷电路板上的微带贴片与馈电结构"/><small>贴片实物示例。尺寸以可拆解的教学模型为准。</small></div>
      <StackupScene WMm={b.WMm} LMm={b.LMm} epsR={b.epsR} hMm={b.hMm} x0Mm={b.x0Mm} feedType={b.feedType} defaultExplode={0.36}/>
    </div>
    <p>铜片和地板之间隔着薄介质。想象沿着铜片周围围一圈透明侧壁，电场能从边缘向外弯出。等效的“缝”就画在这些开放侧壁上。先找沿长度方向相对的两端。</p>
  </figure>
}
export function ShortWall(){
  const [step,set]=useState(0);
  const end=step<2?0:50;
  return <figure className="p7-figure">
    <figcaption>如果必须去掉一半铜片，先在哪里把铜片接地？</figcaption>
    <div className="p7-grid"><svg viewBox="0 0 320 174" role="img" aria-label="主模中部电压为零，插短路壁后保留四分之一波长的部分">
      <path d="M20 130H300" strokeWidth="4" stroke="var(--c-caption)"/>
      <path d="M20 64H300" strokeWidth="6" stroke="var(--c-binding)" strokeDasharray="4 4"/>
      <path d={step<2?'M20 64H300':'M160 64H300'} strokeWidth="6" stroke="var(--c-copper)"/>
      <path d={Array.from({length:101-end},(_,i)=>((i?'L':'M')+(20+2.8*(i+end))+' '+(34-23*Math.cos(Math.PI*(i+end)/100)))).join(' ')} fill="none" stroke="var(--c-beam)" strokeWidth="2"/>
      <path d="M20 34H300" strokeDasharray="3 3" stroke="var(--c-caption)"/>
      {step>0&&<path d="M160 64V130" stroke="var(--c-copper)" strokeWidth={step===3?4:12}/>}
      {step===3&&<><path d="M196 64V127" stroke="var(--c-beam)" strokeWidth="3"/><text x="202" y="103">馈电</text></>}
      <text x="160" y="19" textAnchor="middle">中点 V = 0</text>
      <text x={step<2?160:230} y="157" textAnchor="middle">{step<2?'开路 ↔ 开路　λg / 2':'短路 ↔ 开路　约 λg / 4'}</text>
    </svg>
    <div><div className="p7-tools">{['完整贴片','加短路壁','去掉左半','收窄短路片'].map((x,i)=><button type="button" key={i} aria-pressed={i===step} onClick={()=>set(i)}>{x}</button>)}</div>
      <p>{['沿长度读电压曲线。两端振幅大，正中却是节点。','把节点短接到地，理想主模的零电压条件仍然成立。','右半段一端短路、一端开路，最短驻波只需四分之一导波波长。','窄短路片和独立馈点形成倒 F 结构。电流还会绕行，实物要按地板、间距和净空重新调谐。'][step]}</p></div></div>
  </figure>
}
export function TransferCheck({ ask, answers, correct }: {
  ask: string;
  answers: [label: string, feedback: string][];
  correct: number;
}) {
  const [choice, setChoice] = useState<number>();
  return <div className="p7-bench" data-no-math="true">
    <strong>{ask}</strong>
    <div className="p7-tools" role="group" aria-label={ask}>
      {answers.map(([label], i) => <button key={label} type="button" aria-pressed={choice === i} onClick={() => setChoice(i)}>{label}</button>)}
    </div>
    <div role="status">{choice !== undefined && <p>{choice === correct && <b>对。　</b>}{answers[choice][1]}</p>}</div>
  </div>;
}

export function EfficiencyTest(){
  const [guess,pick]=useState(0);
  return <div className="p7-figure">
    <h3>第三块板，匹配很好，为什么接收端还是弱？</h3>
    <p>给端口送入 1 W，目标频点的反射系数为 −20 dB，辐射效率为 40%。忽略馈线损耗，实际辐射了多少？</p>
    <div className="p7-tools">{[0.99,0.396,0.4].map(x=><button type="button" key={x} aria-pressed={x===guess} onClick={()=>pick(x)}>{x} W</button>)}</div>
    {guess>0&&<p role="status">{guess===0.396?'对。':guess===0.99?'这是进入天线的功率，还没扣除热损耗。':'0.4 W 假定 1 W 全部进入天线。先扣掉反射功率。'}　反射 1%，天线接受 0.99 W，其中 40% 变成辐射，得到 0.396 W。</p>}
  </div>
}

const locations = [
  {x:241,y:134,label:'中框',why:'断口分开金属段，馈电和短路位置决定电流沿哪段机框流动。手握住这里会改变附近的场。'},
  {x:101,y:33,label:'印刷线',why:'沿着弯折的铜线找馈点和接地点。旁边留空，让电流路径和周围的地板共同参与辐射。'},
  {x:118,y:92,label:'陶瓷片',why:'看方片被切去的两个角。7.5 会让你亲手切角，观察电场端点怎样从描一条线变成画一个圆。'},
  {x:249,y:63,label:'封装阵',why:'放大来看，每个小方块都可以是一副贴片。第五章的逐元相位控制，在这块模组里又会用到。'},
  {x:185,y:77,label:'后盖线圈',why:'这里也有时变电流，设计目标却是让近处另一只线圈感应出电压。想一想第一章里近场和远场的区别。'},
];
export function TerminalMap(){
  const [index,set]=useState(0);
  const part=PHONE_ANTENNAS[index];
  const mark=(i:number)=>index===i?'var(--c-copper)':'var(--c-caption)';
  return <figure id="p7-map" className="p7-figure">
    <figcaption>在手持终端里找天线。哪些地方能看到缝？</figcaption>
    <div className="p7-grid">
      <svg viewBox="0 0 302 159" aria-label="示意机框、印刷线、陶瓷片、封装阵和后盖线圈的位置，选择数字查看" role="group">
        <rect x="8" y="12" width="286" height="135" rx="20" fill="var(--c-sunk)" stroke="var(--c-caption)" strokeWidth="3"/>
        <rect x="20" y="23" width="120" height="112" rx="7" fill="var(--c-efield)" opacity=".10"/>
        <rect x="144" y="23" width="107" height="111" rx="6" fill="var(--c-binding)" opacity=".52"/>
        {[0,1,2].map(i=><g key={i}><circle cx={i===1?67:41} cy={i===0?48:i===1?68:88} r="14" fill="var(--c-sheet)" stroke="var(--c-caption)"/><circle cx={i===1?67:41} cy={i===0?48:i===1?68:88} r="8" fill="var(--c-caption)" opacity=".6"/></g>)}
        <path d="M85 44V25H132V34H105" fill="none" stroke={mark(1)} strokeWidth="3"/>
        <path d="M91 69L100 60H130V92L121 101H91Z" fill={mark(2)} opacity=".13"/>
        <path d="M91 69L100 60H130V92L121 101H91Z" stroke={mark(2)} fill="none" strokeWidth="2"/>
        {Array.from({length:16},(_,i)=><rect key={i} x={238+i%4*10} y={36+Math.floor(i/4)*10} width="7" height="7" fill={mark(3)}/>)}
        {[30,34,38,42].map(r=><circle key={r} cx="186" cy="78" r={r} stroke={mark(4)} fill="none" strokeWidth="1.5"/>)}
        <path d="M208 146H272Q294 146 294 124V101" stroke={mark(0)} fill="none" strokeWidth="5"/>
        <path d="M204 140V152M287 98H299" stroke="var(--c-sheet)" strokeWidth="6"/>
        {locations.map(({x,y,label},i)=><g key={label} className="p7-map-dot" role="button" aria-label={label} aria-pressed={index===i}
          tabIndex={0} transform={'translate('+x+' '+y+')'} onClick={()=>set(i)}
          onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();set(i)}}}>
          <circle r="16" fill="transparent"/><circle r="10" fill="var(--c-sheet)" stroke={mark(i)} strokeWidth="2"/>
          <text y="4" textAnchor="middle" fill={mark(i)} fontWeight="bold">{i+1}</text>
        </g>)}
      </svg>
      <div><div className="p7-tools">{locations.map((a,i)=><button key={a.label} type="button" onClick={()=>set(i)} aria-pressed={index===i}>{i+1} {a.label}</button>)}</div>
        <div aria-live="polite"><b>{part.name}</b><small>{part.band}</small><p>{locations[index].why}</p></div>
      </div>
    </div>
    <small>把几种常见结构放在一起比较。位置与尺寸经过简化，不对应某一款手机的实际布局。</small>
  </figure>
}
