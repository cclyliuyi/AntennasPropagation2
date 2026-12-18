import { useMemo, useRef, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { getAntennaById } from '../../data/antennaGalleryData.ts';
import { withBaseUrl } from '../../utils/assetUrl.ts';
import { AntennaSceneSvg } from '../../components/AntennaSceneSvg.tsx';
import { Formula } from '../../components/Formula.tsx';
import type { S5State } from '../../components/ch04/S5YagiStudio.tsx';
import { solveYagi } from '../../kernel/wire/yagi.ts';
import { C0 } from '../../kernel/constants.ts';
import { usePublication } from '../../publication/PublicationContext.tsx';
import { blue, ink, muted, orange } from './TrialFigure.tsx';

const [hardware, application] = getAntennaById('yagi-dipole')!.plates;
const parts = [
  {
    label: '反射器', x: 20, y: 48,
    trace: 'M97 563L580 154',
    text: '后面这根长杆没有接线。它与另外几根杆共同作用，可以减弱来自后方的信号。它能像一堵墙那样把电波挡住吗？',
  },
  {
    label: '有源振子', x: 33, y: 55,
    trace: 'M455 391L337 501C301 533 365 561 396 529L642 285C678 251 634 229 598 264L506 352',
    text: '沿黑色馈线找到接线盒。铜色的环就是上一节的折合振子。五个单元中，只有它连着接收机。',
  },
  {
    label: '引向器', x: 73, y: 54,
    trace: 'M481 625L795 300 M726 663L948 395 M944 726L1104 485',
    text: '主梁前端有三根较短的杆，这一端朝着发射塔。试想只拆下第一根引向器，其余杆上的电流会保持原样吗？',
  },
];

export function YagiAtlas({ photo }: { photo: string }) {
  const [selected, select] = useState(-1);
  const [scene, setScene] = useState(false);
  const [enlarged, setEnlarged] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const part = parts[selected];
  const source = <a href="https://commons.wikimedia.org/wiki/File:YagiAntenna.jpg" target="_blank" rel="noreferrer">Raysonho · CC0</a>;
  function open(isDrawing: boolean) {
    setEnlarged(isDrawing);
    dialog.current?.showModal();
  }
  const left = scene
    ? <AntennaSceneSvg sceneId={application.svgId} />
    : <img loading="lazy" src={photo} width="960" height="636" alt="架设在立杆上的八木天线，六根平行横杆沿水平主梁排开" />;
  const right = <img loading="lazy" src={withBaseUrl(hardware.imageSrc!)} width="1200" height="896" alt={hardware.alt} />;
  const controls = <div className="ya-choices" role="group" aria-label="识别五单元八木的部件">
    {parts.map((p, i) => <button type="button" key={p.label} aria-pressed={i === selected} onClick={() => select(i)}>{p.label}</button>)}
  </div>;
  function annotated(large: boolean) {
    return <div className="ya-hardware">
      {right}
      {part && <svg viewBox="0 0 1200 896" aria-hidden="true">
        <path d={part.trace} stroke="#fff" strokeWidth="29" strokeLinecap="round" fill="none" opacity=".75"/>
        <path d={part.trace} stroke={selected === 1 ? '#af450d' : '#175c9b'} strokeWidth="14" strokeLinecap="round" fill="none"/>
      </svg>}
      {parts.map((p, i) => <button key={p.label} type="button" className="ya-pin" aria-label={'在图上查看' + p.label}
        style={{left:p.x+'%', top:p.y+'%'}} aria-pressed={selected === i} onClick={() => select(i)}>{i+1}</button>)}
      {!large && <button type="button" onClick={() => open(true)} className="ya-zoom" aria-label="放大结构图"><Maximize2 size={16}/></button>}
    </div>;
  }
  return <figure className="ya-atlas" data-no-math="true" aria-label="八木天线工程图谱">
    <div className="ya-twins">
      <div>
        <div className="ya-top"><b>工程图谱</b>
          <div className="ya-choices">
            <button type="button" aria-pressed={!scene} onClick={() => setScene(false)}>现场实拍</button>
            <button type="button" aria-pressed={scene} onClick={() => setScene(true)}>应用场景</button>
          </div>
        </div>
        <button type="button" className="ya-photo" aria-label={scene ? '放大山顶与屋顶接收站示意图' : '放大八木天线实拍照片'} onClick={() => open(false)}>
          {left}<span className="ya-zoom"><Maximize2 size={16}/></span>
        </button>
        <div className="ya-small">{scene ? '图 4.D　两端的引向器相向，振子彼此平行。' : <>八木天线实拍　{source}</>}</div>
      </div>
      <div>
        <div className="ya-top"><b>五单元结构</b>{controls}</div>
        {annotated(false)}
        <div className="ya-small">图 4.C　结构渲染图 · 点选数字，辨认各组横杆</div>
      </div>
    </div>
    <figcaption aria-live="polite">{part ? <><strong>{selected+1}　{part.label}</strong>{part.text}</> :
      '在五单元结构图里，顺着黑色馈线找到接线盒。点一组横杆，看看它在整副天线中起什么作用。'}</figcaption>
    <dialog ref={dialog} aria-label="放大查看八木天线图版" onClick={e=>{if (e.target === dialog.current) dialog.current.close()}}>
      <div className="ya-top">
        {enlarged ? controls : <b>{scene ? application.title : '现场实拍'}</b>}
        <button type="button" aria-label="关闭放大图" className="ya-close" onClick={()=>dialog.current?.close()}><X size={20}/></button>
      </div>
      {enlarged ? annotated(true) : left}
      <div className="ya-small">{enlarged ? (part?.text ?? hardware.caption) : scene ? application.caption : <>八木天线实拍　{source}</>}</div>
    </dialog>
  </figure>;
}

// The camera moves, the direction used for the effective area always remains +x.
export function apertureReading(state: S5State) {
  const solution = solveYagi(state.elements, state);
  const gain = 10 ** (solution.dForwardDbi / 10);
  const wavelength = C0 / 100e6;
  return { gain, dB: solution.dForwardDbi, wavelength, area: gain * wavelength ** 2 / (4*Math.PI) };
}

export function YagiAperture({ state }: { state: S5State }) {
  const [view, rotate] = useState(0);
  const { onSelectChapter } = usePublication();
  const v = useMemo(() => apertureReading(state), [state]);
  const xs = state.elements.map(e => e.x);
  const mid = (Math.min(...xs)+Math.max(...xs))/2;
  const scale = Math.min(210, 315/Math.max(.01,Math.max(...xs)-Math.min(...xs)));
  const x = (pos: number) => 182 + scale*(pos-mid)*Math.cos(view*Math.PI/180);
  return <div className="ya-end" data-no-math="true">
    <div>
      <svg role="img" aria-label={'观察角度转过 '+view+' 度，越接近端面，越多振子重叠'} viewBox="0 0 364 160">
        <path d={'M'+x(Math.min(...xs))+' 80 H'+x(Math.max(...xs))} stroke={muted} strokeWidth="6" strokeLinecap="round" />
        {[...state.elements].sort((a,b)=>a.x-b.x).map((e,i)=><g key={i}>
          <line x1={x(e.x)} x2={x(e.x)} y1={80-scale*e.L/2} y2={80+scale*e.L/2} stroke={e.driven ? orange : blue} strokeWidth="3.6" strokeLinecap="round" />
          <circle cx={x(e.x)} cy="80" r="4" fill={e.driven ? orange : ink}/>
        </g>)}
      </svg>
      <div className="ya-camera">
        <button type="button" onClick={()=>rotate(0)}>侧面</button>
        <input aria-label="转到主梁正前方观察" aria-valuetext={view+'°'} type="range" min="0" max="90" step="1" value={view} onChange={e=>rotate(e.target.valueAsNumber)} />
        <button type="button" onClick={()=>rotate(90)}>端面</button>
      </div>
    </div>
    <div>
      <strong>从正前方看，金属杆还剩多大？</strong>
      <p>{state.elements.length === 1 ? '目前只装了一根振子。试着在 S5 中加装引向器，再回来看端面。' :
        view >= 88 ? '横杆几乎叠成了一条线。观察角度变了，天线和来波都没动。' : '把视角转到端面，沿主梁望过去。横杆逐渐重叠，有效面积会跟着变小吗？'}</p>
      <p>将 S5 的 {state.elements.length} 个单元按比例缩放到章首的 100 MHz。若无耗、极化对准且共轭匹配，正前方增益为 <b>{v.dB.toFixed(2)} dBi</b>，有效面积约 <b>{v.area.toFixed(2)} m²</b>。</p>
      <Formula display tex="A_{\rm e}(+x)=\frac{\lambda^2 G(+x)}{4\pi}" />
    </div>
    <div className="ya-end-question">
      有效面积是可用接收功率与入射功率密度的比值。沿主梁望去，几根杆的投影几乎重叠了。看不见的那段间距，怎样影响了我们能收到的功率？
      <div className="r2-links">
        <button type="button" onClick={()=>onSelectChapter(3,'3.5')}>3.5　回看有效面积</button>
        <button type="button" onClick={()=>onSelectChapter(5,'5.7')}>5.7　从全空间的功率分布找答案 →</button>
      </div>
    </div>
  </div>;
}

