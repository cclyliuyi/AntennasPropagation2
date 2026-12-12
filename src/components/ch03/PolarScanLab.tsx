import { memo, useMemo, useState } from 'react';
import { parseScanCsv, polarScan, type ScanPoint } from '../../kernel/metrics/polarScan.ts';
import { Formula } from '../Formula.tsx';
import '../../styles/polarScan.css';

const x = (degrees:number)=>54+degrees*2.6;
const y = (power:number)=>228-200*power;
const ideal = polarScan(0,0);
const line = (samples:ScanPoint[])=>samples.map(p=>[x(p.angle),y(p.power)].join(',')).join(' ');

export const PolarScanLab = memo(function PolarScanLab(){
  const [guess,setGuess] = useState<number|null>(null);
  const [ratio,setRatio] = useState(.4);
  const [phase,setPhase] = useState(90);
  const [samples,setSamples] = useState<ScanPoint[]>([]);
  const [error,setError] = useState('');
  const scan = useMemo(()=>polarScan(ratio,phase),[ratio,phase]);
  async function load(file:File) {
    setSamples([]);
    setError('');
    try {
      if (file.size>200000) throw new Error('文件过大，请选用小于 200 kB 的 CSV。');
      setSamples(parseScanCsv(await file.text()));
    } catch (e) {
      setError(e instanceof Error ? e.message : '无法读取此文件。');
    }
  }
  return <div className="scan-lab">
    <div className="scan-lead">
      <span>对照实验　/　从极化投影到测量</span>
      <h3>消失的零点</h3>
      <p>水平线极化波正入射。绕传播轴转动理想线极化接收天线，转过多少度时，接收功率第一次降到零？</p>
      <div className="scan-guess">{[45,90,180].map(a=><button type="button" key={a} aria-pressed={guess===a} onClick={()=>setGuess(a)}>{a}°</button>)}</div>
      {guess!==null && <p role="status">{guess===90?'正是 90°。':guess===45?'45° 时仍有一半功率。':'180° 时电压反相，功率回到峰值。'}理想曲线的零点在 90°。如果反射引入相干的竖直分量，那里还会是零吗？</p>}
    </div>
    {guess===null ? <div className="scan-preview">
      <svg viewBox="0 0 360 185" role="img" aria-label="入射电场水平，线天线以中心为轴旋转">
        {[0,15,30,45,60,75,90,105,120,135,150,165].map(a=><path key={a} transform={`rotate(${-a} 180 93)`} d="M100 93H260" stroke="var(--c-binding)" strokeDasharray="2 3"/>)}
        <circle cx="180" cy="93" r="80" fill="none" stroke="var(--c-binding)"/>
        <path d="M39 93H321 M48 87L39 93L48 99 M312 87L321 93L312 99" fill="none" stroke="var(--c-copper)" strokeWidth="2"/>
        <path transform="rotate(-35 180 93)" d="M104 93H173 M187 93H256" stroke="var(--c-pine)" strokeWidth="6" strokeLinecap="round"/>
        <path d="M219 93A39 39 0 0 0 212 70" fill="none" stroke="var(--c-pine)"/>
        <text x="226" y="80" fontSize="16" fill="var(--c-pine)">ψ</text>
      </svg>
      <span>橙线为电场方向，青线为接收天线。</span>
    </div> : <>
      <div className="scan-plot">
        <div><span>┄ 理想直达</span>　<b>━ 相干叠加</b>　{samples.length>0 && <span>○ 导入测点</span>}</div>
        <svg viewBox="0 0 554 280" role="img" aria-label={`90 度处叠加功率为自身峰值的 ${(scan[90].power*100).toFixed(1)}%`}>
          {[0,.25,.5,.75,1].map(v=><g key={v}>
            <path d={`M54 ${y(v)}H522 M${x(v*180)} 28V228`} stroke="var(--c-binding)" strokeDasharray="3 4"/>
            <text x="46" y={y(v)+5} textAnchor="end">{v*100}%</text>
            <text x={x(v*180)} y="254" textAnchor="middle">{v*180}°</text>
          </g>)}
          <polyline points={line(scan)} stroke="var(--c-pine)" fill="none" strokeWidth="4"/>
          <polyline points={line(ideal)} stroke="var(--c-copper)" strokeDasharray="6 5" fill="none" strokeWidth="2.5"/>
          <circle cx={x(90)} cy={y(scan[90].power)} r="6" fill="var(--c-pine)"/>
          {samples.map((p,i)=><circle key={i} cx={x(p.angle)} cy={y(p.power)} r="4.5" stroke="var(--c-ink)" strokeWidth="2" fill="var(--c-sheet)"><title>{p.angle}° · {(p.power*100).toFixed(2)}%</title></circle>)}
        </svg>
        <div>90° 处　<b>{(scan[90].power*100).toFixed(1)}%</b>　·　各组按自身峰值归一化</div>
      </div>
      <div className="scan-adjust">
        <label>正交场幅比 a　{ratio.toFixed(2)}<input type="range" min="0" max="1" step=".01" value={ratio} onChange={e=>setRatio(+e.target.value)}/></label>
        <label>相位差 δ　{phase}°<input type="range" min="-180" max="180" value={phase} onChange={e=>setPhase(+e.target.value)}/></label>
        <button type="button" onClick={()=>setPhase(-phase)}>反转相位差</button>
      </div>
      <div className="scan-explain">
        <Formula tex="P(\psi)\propto|\cos\psi+a\,\mathrm{e}^{\mathrm{j}\delta}\sin\psi|^2"/>
        <p>把室内反射简化为固定测点处的一个正交分量。试着在 +90° 和 −90° 之间切换相位差。两种旋向给出的整条功率曲线完全重合。想辨认旋向，你会增加哪一种测量？</p>
        <details>
          <summary>用自己的 CSV 测点对照</summary>
          <p>第一列为角度（0–180°），第二列为接收功率（dBm），以逗号分隔。可省略表头 <code>angle_deg,power_dBm</code>。数据仅在当前页面处理。请覆盖峰值附近的角度，避免归一化偏差。</p>
          <input type="file" accept=".csv,text/csv" aria-label="导入极化扫描测点" onChange={e=>{const file=e.target.files?.[0]; if(file) void load(file); e.target.value='';}}/>
          {error && <p role="alert">{error}</p>}
          {samples.length>0 && <button type="button" onClick={()=>setSamples([])}>清除 {samples.length} 个测点</button>}
        </details>
      </div>
    </>}
  </div>;
});
