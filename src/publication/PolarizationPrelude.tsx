import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { jonesFromParams, polarizationLossFactor } from '../kernel/metrics/polarization.ts';
import { Formula } from '../components/Formula.tsx';

const wave = jonesFromParams(Infinity, 0, 'linear');

export function PolarizationPrelude({ onExplore }: { onExplore: () => void }) {
  const [angle, setAngle] = useState(45);
  const rx = jonesFromParams(Infinity, angle, 'linear');
  const { plf } = polarizationLossFactor(rx, wave);
  const percent = Math.round(plf * 10000) / 100;
  return (
    <figure className="polar-prelude">
      <figcaption>转动接收天线</figcaption>
      <p>一束水平线极化平面波正入射。保持来波不变，在垂直于传播方向的平面内转动理想线极化接收天线。</p>
      <div className="polar-figure">
        <svg viewBox="-90 -90 180 180" aria-label={`来波电场水平，接收天线与之夹角 ${angle} 度`} role="img">
          <circle r="72" fill="none" stroke="var(--c-binding)"/>
          {Array.from({length: 36}, (_, i) =>
            <path key={i} d={i % 3 ? 'M68 0H72' : 'M64 0H72'} transform={`rotate(${i*10})`} stroke="var(--c-caption)"/>)}
          <path d="M-83 0H83 M-75 -5L-83 0L-75 5 M75 -5L83 0L75 5" stroke="var(--c-copper)" strokeWidth="2.3" fill="none"/>
          <g transform={`rotate(${-angle})`} stroke="var(--c-pine)" strokeWidth="5" strokeLinecap="round">
            <path d="M-61 0H-6M6 0H61"/>
          </g>
          <circle r="3" fill="var(--c-copper)"/>
        </svg>
        <div>
          <span>相对接收功率</span>
          <output htmlFor="polar-angle">{percent}%</output>
          <Formula tex="P_r/P_{\max}=\cos^2\psi" />
        </div>
      </div>
      <label htmlFor="polar-angle">极化夹角 ψ <b>{angle}°</b></label>
      <input id="polar-angle" type="range" min="0" max="90" value={angle} aria-valuetext={`${angle} 度`}
        onChange={e => setAngle(Number(e.currentTarget.value))}/>
      <div className="polar-stops">
        {[0, 30, 45, 60, 90].map(a =>
          <button type="button" key={a} aria-pressed={angle === a} onClick={() => setAngle(a)}>{a}°</button>)}
      </div>
      <p>{angle === 90 ? '接收功率为零，来波仍在。这个端口只能测到电场沿天线方向的投影。'
        : angle === 0 ? '电场与接收天线平行，接收功率达到最大。试试转到 90°。'
        : '橙线表示电场方向，青线表示接收天线。转到 90°，来波本身发生了什么变化？'}</p>
      <button type="button" onClick={onExplore}>进入 3.3 节，寻找消失的零点 <ArrowRight size={15}/></button>
    </figure>
  );
}
