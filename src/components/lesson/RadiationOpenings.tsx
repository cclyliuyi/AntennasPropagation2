import { useMemo, useState, type ReactNode } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { usePublication } from '../../publication/PublicationContext.tsx';
import { dipoleReading } from '../../kernel/dipolePlate.ts';
import { ElectronMotion, ReflectionMotion } from './MovingFields.tsx';
import { plateX, probeDistance, probeX, railSpan } from './probeRail.ts';
import { mirrorPhasors, reflectionSign, type Boundary } from './radiation.ts';
import { transverse, rad } from '../field/models.ts';
import { CurrentSketch } from '../DipolePlate.tsx';
import { DipoleSurface } from '../DipoleSurface.tsx';
import { Formula } from '../Formula.tsx';
import type { LessonOpeningProps } from './InquiryLesson.tsx';
import '../../styles/radiationOpenings.css';

const pct = (n: number) => (100 * n).toFixed(1) + '%';

const route = {
  '1.2': ['只有一颗电子，也有辐射盲区吗？', '1.3', '旋转远场图，比较曲线'],
  '1.3': ['不移动探针，也能让它读零吗？', '1.4', '看电场线怎样弯折'],
  '1.4': ['场很强，能量就传得远吗？', '1.5', '画出整条磁场曲线'],
};

function Page({ id, title, lead, children, go }: {
  id: keyof typeof route;
  title: string;
  lead: string;
  children: ReactNode;
  go: LessonOpeningProps['go'];
}) {
  const { onSelectChapter } = usePublication();
  const [next, target, explore] = route[id];
  return <div className="opening-story">
    <h2><span>{id}</span>{title}</h2>
    <p className="story-lead">{lead}</p>
    {children}
    <div className="story-path">
      <button type="button" onClick={() => go(0)}>预测练习</button>
      <button type="button" onClick={() => go(2)}>{explore}</button>
      <button type="button" onClick={() => go(3)}>逐步看公式</button>
      <button type="button" className="story-next" onClick={() => onSelectChapter(1, target)}>
        {target}　{next} <ArrowRight size={16} />
      </button>
    </div>
  </div>;
}

function Controls({ name, x, max, unit, presets, set }: {
  name: string; x: number; max: number; unit: string;
  presets: [number, string][]; set: (x: number) => void;
}) {
  const value = (max === 1 ? x.toFixed(2) : x) + unit;
  return <div className="story-control">
    <label>{name} <output>{value}</output>
      <input aria-label={name} aria-valuetext={value} type="range" min={0} max={max}
        step={max === 1 ? .01 : 1} value={x} onChange={e => set(+e.target.value)} />
    </label>
    <div>{presets.map(([v, label]) => <button key={v} type="button" aria-pressed={v === x}
      onClick={() => set(v)}>{label}</button>)}</div>
  </div>;
}

function Meter({ label, value, max = 1, alt = false }: {
  label: string; value: number; max?: number; alt?: boolean;
}) {
  return <div className={'story-meter' + (alt ? ' alt' : '')}>
    {label}<b>{max === 1 ? pct(value) : value.toFixed(2) + ' 倍'}</b>
    <div><i style={{ width: pct(value / max) }} /></div>
  </div>;
}

export function WireOpening({ position, setPosition, go }: LessonOpeningProps) {
  const angle = position;
  const [guess, setGuess] = useState<string>();
  const { normal, total } = useMemo(() => dipoleReading(angle), [angle]);
  function predict(choice: string) {
    setGuess(choice);
    setPosition(90);
  }
  return <Page id="1.2" go={go} title="电流与三维远场"
    lead="把拉直的振子折成直角。只盯住一个方向，能猜出整副天线还向外辐射多少功率吗？">
    <div className="story-pair">
      <div className="story-stage">
        <div className="story-wires">
          <div><span>两臂上的电流</span><CurrentSketch gamma={angle} /></div>
          <div><span>远场幅度 · 可旋转</span><DipoleSurface gamma={angle} /></div>
        </div>
        <Controls name="张角" x={angle} max={180} unit="°" set={x=>{setGuess(undefined);setPosition(x)}}
          presets={[[0, '并拢'], [90, '直角'], [180, '拉直']]} />
      </div>
      <div className="story-copy">
        <div aria-live="polite">
          <Meter label="垂直于两臂平面的辐射强度" value={normal} />
          <Meter label="所有方向的总辐射功率" value={total} alt />
        </div>
        {angle === 180 ? <>
          <strong className="story-result">折成直角，总功率还剩多少？</strong>
          <div className="story-choices">
            {['不到一半', '正好一半', '超过一半'].map(v =>
              <button type="button" key={v} onClick={() => predict(v)}>{v}</button>)}
          </div>
          <p>选一个估计值，或直接拖动张角。两条读数都以拉直时为 100%。</p>
        </> : <div aria-live="polite">
          <strong className="story-result">{angle === 90 ? '多出的 '+((total-normal)*100).toFixed(1)+' 个百分点从哪来？'
            : angle === 0 ? '两臂上还有电流，远场却消失了。' : '这两条读数同步缩短吗？'}</strong>
          <p>{angle === 90 && guess && '你估计总功率还剩“'+guess+'”。'}{angle === 0 ? '在两臂完全重合的理想极限下，两股电流处处反向，远场相消。真实双线有间距，仍会留下微弱的辐射。'
            : angle === 90 ? '沿垂直于两臂平面的方向测，强度恰好减半。转一转曲面，有些方向保留得更多。把所有方向的强度加权求和，才能得到总功率。'
            : '转动右侧曲面，找找收缩最快的方向。再点“直角”，比较两条读数。'}</p>
          <button className="story-repeat" type="button" onClick={() => { setGuess(undefined); setPosition(180); }}>
            <RotateCcw size={14} /> 重新预测
          </button>
        </div>}
      </div>
    </div>
    <p className="story-caption">右图半径表示远区场幅。每臂长四分之一波长，馈点电流峰值固定为 1 A，读数以拉直时为基准。辐射效率还要看天线接受的功率，单靠曲面大小无法判断。</p>
    <details><summary>折成直角，为什么法向强度只剩一半？</summary>
      <p>沿垂直于两臂平面的方向看，两臂对应位置发出的波走一样远。看左图的电流箭头，它们左右相反，上下同向。折成直角后，每支箭头在竖直方向都只剩原长的 sin 45°。</p>
      <Formula display tex="\frac{E(90^\circ)}{E(180^\circ)}=\sin45^\circ=\frac{1}{\sqrt{2}}" />
      <p>远处同一点的辐射强度正比于场幅的平方，平方之后恰好剩一半。换到另一个方向，两臂的波还可能有路程差。用 U 表示每单位立体角的辐射功率，把球面分成许多小块，每一块贡献 U ΔΩ。</p>
      <Formula display tex="P_{\rm rad}=\int_{4\pi} U(\theta,\varphi)\,d\Omega" />
      <p>把曲面转一圈，屏幕上看到的是场幅。要得到右边第二项读数，先求各方向的强度，再按上式积分，最后除以拉直时的总功率。</p>
    </details>
  </Page>;
}

export function ChargeOpening({ position, setPosition, go }: LessonOpeningProps) {
  const angle = position;
  const { amplitude, power } = transverse(angle);
  return <Page id="1.3" go={go} title="加速度的投影与辐射方向"
    lead="电子一直在振荡。沿半圆拖动金色探针，能找到一个完全测不到辐射场的方向吗？">
    <div className="story-pair">
      <div className="story-stage">
        <ElectronMotion angle={angle} move={setPosition} />
        <Controls name="观测角" x={angle} max={180} unit="°" set={setPosition}
          presets={[[90, '侧面'], [30, '斜上方'], [0, '正上方'], [150, '斜下方']]} />
      </div>
      <div className="story-copy" aria-live="polite">
        <Meter label="远区电场幅度 · 相对侧面" value={amplitude} />
        <Meter label="相对辐射强度" value={power} alt />
        <strong className="story-result">{angle === 90 ? '先记住侧面的波形。' : angle % 180 === 0 ? '探针读零，电荷还在振动。' :
          angle === 30 || angle === 150 ? '场幅剩一半，强度只剩四分之一。' : '只有横向分量决定远区辐射。'}</strong>
        <p>{angle === 90 ? '点“斜上方”，看青色波形和侧面的虚线分开。再点“定格分解”，哪支箭头跟着波形一起缩短？'
          : angle % 180 === 0 ? '电子仍在上下加速，但加速度完全沿视线。青色分量消失，远区辐射场也消失。换到侧面，波形会恢复吗？'
          : '点“定格分解”，看橙色加速度怎样分成沿视线的紫色分量和垂直视线的青色分量。切换“斜上方”和“斜下方”，分量的方向变了，场幅也变了吗？'}</p>
      </div>
    </div>
    <p className="story-caption">电子做低速简谐振荡，位移放大显示。观测角从竖直向上量起。分量百分数比较峰值。青色实线沿观测方向展开，白色虚线保留同一时刻的侧面波形。两者均略去距离衰减。</p>
    <details><summary>为什么场幅减半，强度会降到四分之一？</summary>
      <p>取竖直向上为正，设加速度沿竖直轴的有符号分量为 a。沿视线投影得到 a cos θ，垂直视线的分量大小为 |a sin θ|。远处探针只接收后一部分产生的辐射场，还要等它传播过来。</p>
      <Formula display tex="a_\parallel=a\cos\theta,\qquad |a_\perp|=|a\sin\theta|" />
      <p>保持观察距离不变，场幅正比于横向加速度的峰值，辐射强度正比于场幅的平方。</p>
      <Formula display tex="\frac{U(\theta)}{U(90^\circ)}=\sin^2\theta" />
      <p>在 30° 和 150°，正弦都等于 1/2。只拿到四分之一这个读数，你还不能分辨探针在斜上方还是斜下方。</p>
    </details>
  </Page>;
}

function PhaseArrows({ x, magnetic, boundary, move }: { x: number; magnetic: boolean; boundary: Boundary; move: (x: number) => void }) {
  const plate=boundary!=='open';
  const [incident, reflected, sum] = mirrorPhasors(x, magnetic, boundary);
  function place(e: React.PointerEvent<SVGGElement>) {
    const frame = e.currentTarget.getScreenCTM();
    if (frame) move(probeDistance(new DOMPoint(e.clientX, e.clientY).matrixTransform(frame.inverse()).x));
  }
  const waves = [
    ['入射波', ...incident, '#99ffe1'],
    [plate ? '反射波' : '无反射波', ...reflected, '#ffca86'],
    ['合成场', ...sum, '#e4f1ff'],
  ] as const;
  return <svg className="story-diagram" viewBox="0 0 460 307" role="img"
    aria-label={`距原板面 ${x} 个波长，${magnetic ? '磁' : '电'}场相量图，${plate ? '入射波与反射波相加' : '已移走反射板，只有入射波'}`}>
    {waves.map(([label, u, v, color], i) => {
      const r = Math.hypot(u, v) * 38;
      return <g key={label} transform={`translate(${68 + i * 151} 126)`}>
        <circle r="38" fill="none" stroke="#b0dfd666" strokeDasharray="3 4"/>
        {i === 2 && <circle r="76" fill="#97dbca09" stroke="#b0dfd644" strokeDasharray="3 4"/>}
        <path d="M-51 0H51M0 -51V51" stroke="#b0dfd635"/>
        <g transform={`rotate(${-Math.atan2(v, u) / rad})`}>
          {r > 1 && <path d={`M0 0H${r} m-7 -5 l7 5 -7 5`} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round"/>}
          <circle r="3.5" fill={color} />
        </g>
        <text textAnchor="middle" fill={color} y="105" fontSize="16">{label}</text>
      </g>;
    })}
    <g fontSize="23" fill="#bedcd6" textAnchor="middle"><text x="144" y="133">+</text><text x="284" y="133">=</text></g>
    <text x="20" y="31" fontSize="15" fill="#eefaf6">{magnetic ? '磁场' : '电场'} · {plate?'两列波在探针处的相位':'只剩入射波'}</text>
    <g fontSize="14" fill="#c0dfd9" style={{cursor:'ew-resize',touchAction:'pan-y'}}
       onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);place(e);}}
       onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))place(e);}}>
      <path d={`M${plateX-railSpan} 265H${plateX}`} stroke="#a5c7c5"/>
      {[1,.75,.5,.25,0].map(d=><g key={d} transform={`translate(${probeX(d)} 265)`}>
        <path d="M0 -4V5" stroke="#a5c7c5"/>
        <text textAnchor="middle" y="24">{d === 0 ? (plate?'板面':'原板面') : d+' λ'}</text>
      </g>)}
      <path d={`M${plateX} 246v25`} stroke="#e4f1ff" strokeWidth="4" strokeDasharray={plate?'none':'3 3'}/>
      <circle cx={probeX(x)} cy="265" r="6" fill="#ffc178" stroke="#09272d"/>
      <rect x="42" y="241" width="370" height="64" fill="transparent"/>
    </g>
  </svg>;
}

export function MirrorOpening({ position:x, setPosition, go }: LessonOpeningProps) {
  const [magnetic,selectH]=useState(false);
  const [boundary,change]=useState<Boundary>('metal');
  const [lastPlate,remember]=useState<Boundary>('metal');
  const plate=boundary!=='open';
  const sign=reflectionSign(boundary,magnetic);
  const amplitude=Math.hypot(...mirrorPhasors(x,magnetic,boundary)[2]);
  const field=magnetic?'磁场':'电场';
  const other=magnetic?'电场':'磁场';
  const node=amplitude<1e-8, peak=amplitude>2-1e-8;
  const { onSelectChapter }=usePublication();
  function choose(type:Boundary){
    if(type!=='open')remember(type);
    change(type);
  }
  const result=!plate?'只剩一列行波。':node?field+'波节，振幅为零。':peak?field+'波腹，振幅加倍。':'探针在波节和波腹之间。';
  return <Page id="1.4" go={go} title="入射波与反射波的叠加"
    lead="跟着白圈看，电场波峰碰到金属板后怎样返回？探针不动，换一块板试试。">
    <div className="story-pair">
      <div className="story-stage">
        <ReflectionMotion x={x} magnetic={magnetic} boundary={boundary} move={setPosition}/>
        <Controls name={plate?'离板距离':'距原板面'} x={x} max={1} unit=" λ" set={setPosition}
          presets={[[0,plate?'板面':'原板面'],[.25,'四分之一波长'],[.5,'半波长']]} />
      </div>
      <div className="story-copy mirror-readings">
        <div className="story-choices" role="group" aria-label="反射边界">
          <button type="button" aria-pressed={boundary==='metal'} onClick={()=>choose('metal')}>金属板</button>
          <button type="button" aria-pressed={boundary==='inPhase'} onClick={()=>choose('inPhase')}>同相反射面</button>
          <button type="button" className="plate-toggle" onClick={()=>choose(plate?'open':lastPlate)}>
            {plate?'移走反射板':'放回反射板'}
          </button>
        </div>
        <div className="story-choices" role="group" aria-label="探针类型">
          <button type="button" aria-pressed={!magnetic} onClick={()=>selectH(false)}>测电场</button>
          <button type="button" aria-pressed={magnetic} onClick={()=>selectH(true)}>测磁场</button>
        </div>
        <div aria-live="polite" className="mirror-pair">
          <Meter label="电场幅度 · 稳态" value={Math.hypot(...mirrorPhasors(x,false,boundary)[2])} max={2}/>
          <Meter label="磁场幅度 · 稳态" value={Math.hypot(...mirrorPhasors(x,true,boundary)[2])} max={2} alt/>
          <strong className="story-result">{result}</strong>
          <p>{!plate?'没有反射，波峰一路向右。沿标尺拖动探针，每个位置的峰值都相同。放回板，再找一个始终不动的点。':
            (sign===1?'反射'+field+'在板面同相，波峰叠上波峰。':'反射'+field+'在板面反相，波峰遇上波谷。')+
            (node||peak?'切到“测'+other+'”，看看同一位置的两列波怎样相加。':'把探针拖到合成波上的橙点，观察它是否始终为零。')}</p>
        </div>
        <p>{boundary==='inPhase'?'橙点移动了四分之一波长。这里把同相反射面理想化为磁导体，实际高阻抗表面在设计频率附近可近似实现电场同相反射。':
          boundary==='metal'?'试着移走反射板。原先的波节位置还能一直读零吗？':'移走反射板时，虚线标出原来的板面。'}</p>
      </div>
    </div>
    <p className="story-caption">平面波正入射。图右为瞬时值，读数条为稳态幅度，均以对应入射场幅度为 1。虚线为驻波包络，橙点为波节。后续练习采用理想金属板。</p>
    <details><summary>同样测不到电场，和 1.3 的原因一样吗？</summary>
      <p>把电场探针放在距金属板半个波长处，移走金属板，再放回去。读数从零恢复到 1 倍，又回到零。入射波一直都在，反射波回来才使两列波的电场互相抵消。</p>
      <p>在 1.3，沿电子振动轴看，产生远区辐射的横向加速度本来就为零。要让那支探针重新读到辐射场，你会改变什么？</p>
      <button className="story-repeat" type="button" onClick={()=>onSelectChapter(1,'1.3')}>回 1.3 移动探针验证 <ArrowRight size={14}/></button>
    </details>
    <details><summary>从反射相位推到波节位置</summary>
      <div className="phasor-inset"><PhaseArrows x={x} magnetic={magnetic} boundary={boundary} move={setPosition}/></div>
      <p>理想金属板表面的切向电场必须为零。入射电场朝上时，反射电场就得朝下，两者在板面处处相消。</p>
      <p>设 x 为探针到板面的距离，k = 2π/λ。用 Γ 表示板面反射电场与入射电场的复振幅之比。返回的波传播方向变了，磁场的反射系数就和电场差一个负号。</p>
      <Formula display tex="\frac{E}{E_0}=e^{jkx}+\Gamma e^{-jkx},\qquad \frac{H}{H_0}=e^{jkx}-\Gamma e^{-jkx}" />
      <p>{!plate?'移走反射板，Γ = 0。两个式子里都只剩入射项，幅度不随位置变化。':sign<0?
        '当前反射项带负号。在板面和距板半波长处，两支相量恰好抵消。':
        '当前测量的两支相量相加。在板面和距板半波长处，它们同向，在四分之一波长处恰好抵消。'}</p>
      <p>理想金属板取 Γ = −1。代入上式，用欧拉公式拆开指数，得到</p>
      <Formula display tex="\frac{E}{E_0}=2j\sin(kx),\qquad \frac{H}{H_0}=2\cos(kx)" />
      <p>换成理想同相反射面，Γ = +1，正弦与余弦互换，波节移动四分之一波长。实际地面的反射系数还与入射角和极化有关。</p>
      <button className="story-repeat" type="button" onClick={()=>onSelectChapter(9,'9.4')}>去 9.4 看地面反射与双径干涉 <ArrowRight size={14}/></button>
    </details>
  </Page>;
}
