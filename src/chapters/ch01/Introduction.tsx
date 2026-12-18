import { ChapterQuestionMap } from '../../publication/ChapterQuestionMap.tsx';
import { useRef, useState } from 'react';
import { CH01_SECTIONS } from '../../data/ch01Data.ts';
import { formatFreq, formatLength, wavelength } from '../../kernel/index.ts';

const examples = [
  { name: '车顶的细杆', role: '接收广播', src: new URL('../../assets/images/monopole_scene_vehicle_1796736403757.webp', import.meta.url).href,
    alt: '车顶外伸的鞭状天线', note: '以收听广播为例。远处电台发出的电磁波到达车顶，在金属杆与车身之间产生接收电压。车身也参与天线的工作。' },
  { name: '手机的边框', role: '发送语音', src: new URL('../../assets/images/mate70_frame_ifa_teardown_1796744800949.webp', import.meta.url).href,
    alt: '拆开后盖的手机及金属边框', note: '看一看金属边框上的断缝。在一些手机里，边框的一部分也用作天线。发送语音时，发射电路在这些金属结构上激起高频电流。' },
  { name: '基站的面板', role: '收发信号', src: new URL('../../assets/images/mimo_64t64r_compact_portrait_1796780121725.webp', import.meta.url).href,
    alt: '移动通信基站面板天线', note: '面板里可以排下许多小天线。手机发来消息时，它们一起接收。轮到基站发射时，调节各单元电流的相位，就能改变信号最强的方向。' },
  { name: '屋顶的碟面', role: '接收卫星信号', src: new URL('../../assets/images/offset_parabolic_dish_1796733940023.webp', import.meta.url).href,
    alt: '抛物面及其支架上的接收馈源', note: '找一找伸出碟面的支架。反射面把卫星来的电波集中到支架末端的馈源附近，馈源再把接收到的信号送入接收电路。' },
];

export function SignalPath() {
  return <figure className="ch1-path">
    <figcaption>一条语音的无线传输过程</figcaption>
    <ol>{['射频源', '馈线', '发射天线', '传播空间', '接收天线', '接收机'].map((part,i) =>
      <li key={part}><span>{part}</span><small>{['调制载波', '沿线传输', '电流激起场', '电波传播', '感应电压', '还原信息'][i]}</small></li>)}</ol>
  </figure>;
}

export function Introduction({ frequency, onTune }: { frequency: number; onTune?: (hz:number) => void }) {
  const [index, select] = useState(1);
  const [paired, compare] = useState(false);
  const fm = wavelength(100e6) / 4;
  const radio = wavelength(2.4e9) / 4;
  const dialog = useRef<HTMLDialogElement>(null);
  return <>
    <header className="ch1-head">
      <h2><span>1.0</span>{CH01_SECTIONS[0].title}</h2>
      <p>车顶那根细杆很容易认出来。你手里的手机也有天线，它藏在哪儿？</p>
    </header>
    <p>想象一下，你在车里给家人发了一条语音。车载收音机正播放着音乐，窗外楼顶上的白色面板从眼前掠过。短短几秒里，你已经遇到了好几种天线。</p>
    <figure className="wide ch1-sight">
      <figcaption>从四幅场景示意图中选一幅，找找信号从哪里进出</figcaption>
      <div>{examples.map(({name,role,src,alt}, i) => <button type="button" aria-pressed={i === index}
        key={name} onClick={() => select(i)}>
        <img src={src} alt={alt} loading="lazy" />
        <strong>{name}</strong><small>{role}</small>
      </button>)}</div>
      <p aria-live="polite"><b>{examples[index].name}</b>{examples[index].note}</p>
      <button type="button" onClick={()=>dialog.current?.showModal()} style={{padding:'7px 12px'}}>放大查看{examples[index].name}</button>
      <dialog aria-label={examples[index].name} ref={dialog} style={{margin:'auto',background:'var(--c-sheet)',color:'var(--c-pine)',border:'1px solid var(--c-binding)',padding:12}}
        onClick={e=>{if(e.target===e.currentTarget) dialog.current?.close()}}>
        <button type="button" onClick={()=>dialog.current?.close()} style={{padding:'7px 12px',marginBottom:8}}>关闭放大图</button>
        <img src={examples[index].src} alt={examples[index].alt} style={{display:'block',maxWidth:'85vw',maxHeight:'72svh',objectFit:'contain'}} loading="lazy"/>
      </dialog>
    </figure>
    <p>车顶的杆要伸出几十厘米，手机的天线却能藏进边框。先拿同一把尺比一比。章首的标尺现在停在 <strong>{formatFreq(frequency)}</strong>，四分之一自由空间波长约为 <strong>{formatLength(wavelength(frequency) / 4)}</strong>。</p>
    <figure className="fd-figure ch1-pair" data-no-math="true">
      <figcaption>同样取四分之一波长，哪根能直着放进 12 cm 的机身？</figcaption>
      <div className="fd-actions">
        {[[100e6,'广播 · 100 MHz'],[2.4e9,'无线局域网 · 2.4 GHz']].map(([hz,name]) =>
          <button type="button" key={name} aria-pressed={Math.abs(frequency - Number(hz)) < 1}
            onClick={() => onTune?.(Number(hz))}>{name}</button>)}
      </div>
      <div className="ch1-pair-ruler">
        <span style={{left: (0.12/fm*100)+'%'}}>12 cm</span>
        {[fm, radio].map((length, i) => <div key={length}>
          <b>{i === 0 ? '100 MHz' : '2.4 GHz'}</b>
          <strong>{(length*100).toFixed(2)} cm</strong>
          <i style={{width:length/fm*100+'%'}}/>
        </div>)}
      </div>
      <button type="button" aria-pressed={paired} onClick={()=>compare(!paired)}>
        {paired ? '收起对照' : '用短的那根量一量长杆'}
      </button>
      {paired && <div className="ch1-fit-count" role="status">
        <div aria-hidden="true">{Array.from({length:Math.round(fm/radio)},(_,i)=><i key={i}/>)}</div>
        短段首尾相接，正好排下 {Math.round(fm/radio)} 段。两个频率也相差这么多倍，为什么高频那根反而短？
      </div>}
      <small>按未取整的长度比较。这里只用直导线估算占用的空间，实际天线还会受车身、边框和周围材料的影响。到 1.7 再用这把尺反求频率。</small>
    </figure>
    <h3>从你按下发送键的那一刻说起</h3>
    <p>先跟着这条语音走完从手机到基站的一段路。手机把声音转成数字信息，再用它来调制高频信号。发射电路把信号送到天线，在金属结构上激起<strong>振荡电流</strong>。基站和手机之间没有连线，基站的接收天线却能把到达这里的电磁波变成电信号。</p>
    <SignalPath />
    <p>现在把目光移回手机。连接发射电路和天线的馈线里也流着高频电流。我们希望馈线沿途尽量少向外辐射，又希望天线能把能量有效地送往远方。<strong>同样有振荡电流，两者的差别究竟在哪里？</strong></p>
    <p>在《电磁场与电磁波》里，你曾经从已知的电场求磁场、判断波往哪里走。今天，我们把题目往前推一步。只告诉你电流怎样变化，这个电场又是怎样产生的？</p>
    <ChapterQuestionMap chapter={1} />
    <p>先从这条路的起点看起。把镜头移到手机内部，选定馈线上的一个截面，看看按下发送键之后，究竟有什么从这里通过。</p>
  </>;
}
