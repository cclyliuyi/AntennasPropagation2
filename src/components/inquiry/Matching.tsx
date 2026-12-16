import { useState } from 'react';
import { Formula } from '../Formula.tsx';

// Eight available real input samples. h[k] = decay^k for k >= 0, zero otherwise.
// A separate propagation delay d shifts the arrival, leaving the memory law unchanged.
export function weights(delay: number, decay: number) {
  return Array.from({length:8},(_,i)=>i>7-delay?0:decay**(7-delay-i));
}
export function unitEnergy(x: number[]) {
  const norm=Math.hypot(...x);
  return x.map(v=>v/norm);
}
const uniform=unitEnergy(Array(8).fill(1));
const last=weights(0,0);

export function Matching() {
  const [delay,setDelay]=useState(2);
  const [decay,setDecay]=useState(.6);
  const [input,setInput]=useState(uniform);
  const w=weights(delay,decay);
  const bound=Math.hypot(...w);
  const output=input.reduce((s,x,i)=>s+x*w[i],0);
  const matched=Math.abs(output-bound)<1e-9;
  return <details className="th-fold">
    <summary>再问一步　总能量不变，怎样使指定时刻的响应最大？</summary>
    <div className="th-scene">
      <p>从第 0 拍到第 7 拍，输入的平方和固定为 1。只看第 7 拍的输出。信号经过 d 拍抵达，抵达后每过一拍，贡献按固定比例保留。</p>
      <div className="th-formula"><Formula display tex={String.raw`y[7]=\sum_{n=0}^7 x[n]\,h[7-n-d]`}/></div>
      <div className="iq-lab">
        <div className="th-row th-small"><b style={{color:'var(--iq-accent)'}}>实柱　输入 x</b><b style={{color:'var(--iq-alt)'}}>斜纹　此刻的权重</b>横轴为输入时刻 n</div>
        <div className="th-bars">{input.map((x,i)=>
          <div key={i} aria-label={'第 '+i+' 拍，输入 '+x.toFixed(2)+'，权重 '+w[i].toFixed(2)}>
            <div><i style={{height:x*100+'%'}}/><i style={{height:w[i]*100+'%'}}/></div>{i}
          </div>)}</div>
        <div className="iq-reading" aria-live="polite">
          <span>当前输出 <b>{output.toFixed(3)}</b></span>
          <span>可达上限 <b>{bound.toFixed(3)}</b></span>
          <span>{matched?'已达到上限':delay?'最后 '+delay+' 拍尚未到达':'所有输入均已到达'}</span>
        </div>
        <div className="iq-controls">
          <button className="iq-choice" type="button" aria-pressed={input===uniform} onClick={()=>setInput(uniform)}>均匀分配</button>
          <button className="iq-choice" type="button" aria-pressed={input===last} onClick={()=>setInput(last)}>全放在最后一拍</button>
          <button className="iq-choice" type="button" aria-pressed={matched} onClick={()=>setInput(unitEnergy(w))}>按当前权重匹配</button>
        </div>
        <label className="iq-slider"><span>传播延迟 d　{delay} 拍</span>
          <input type="range" aria-label="传播延迟拍数" min="0" max="5" value={delay} onChange={e=>setDelay(e.currentTarget.valueAsNumber)}/>
        </label>
        <label className="iq-slider"><span>每拍保留　{Math.round(decay*100)}%</span>
          <input type="range" aria-label="每拍保留比例" min=".1" max="1" step=".1" value={decay} onChange={e=>setDecay(e.currentTarget.valueAsNumber)}/>
        </label>
        <div className="iq-hint">先按当前权重匹配，再改变延迟。输入保持不动时，最有贡献的是哪一拍？</div>
      </div>
      <p>在这个线性模型中，输出是输入与权重的内积。由柯西–施瓦茨不等式，固定能量时，让输入与倒序、平移后的实数响应核成正比，就能达到上限。传播延迟决定哪些贡献来得及抵达，记忆决定抵达后还能留下多少。</p>
    </div>
  </details>;
}
