import { useState, type PointerEvent } from 'react';
import { ArrowRight, Hand, MoveHorizontal, RotateCcw } from 'lucide-react';
import { dialAngle, maxShiftCm, receiverReadings, stepCm, wavelengthCm } from './readerExperiment.ts';
import { withBaseUrl } from '../utils/assetUrl.ts';
import { usePublication } from './PublicationContext.tsx';
import { Formula } from '../components/Formula.tsx';

// The 640 × 560 dial starts at (190, 0) in the 1536 × 1024 print, with the hinge at (700, 475).
const hingeX = 510;
const hingeY = 475;

function AntennaDial({ angle, onTurn }: { angle: number; onTurn: (value: number) => void }) {
  function turn(e: PointerEvent<SVGSVGElement>) {
    const bounds = e.currentTarget.getBoundingClientRect();
    const left = hingeX - (e.clientX - bounds.left) * 640 / bounds.width;
    const up = hingeY - (e.clientY - bounds.top) * 560 / bounds.height;
    const next = dialAngle(left, up);
    if (next !== null) onTurn(next);
  }
  return (
    <svg className="receiver-dial" viewBox="0 0 640 560" fill="none" aria-hidden="true"
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        turn(e);
      }}
      onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) turn(e); }}>
      <defs>
        <linearGradient id="receiver-metal" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#204846" />
          <stop offset=".32" stopColor="#fff2c9" />
          <stop offset=".6" stopColor="#78958a" />
          <stop offset="1" stopColor="#133737" />
        </linearGradient>
      </defs>
      <g transform={`translate(${hingeX} ${hingeY})`}>
        <g stroke="currentColor" strokeWidth="2.5">
          <path d="M-410 0A410 410 0 0 1 0 -410" opacity=".55" />
          <path d="M-414 0H0V-414" strokeDasharray="8 9" opacity=".7" />
          {Array.from({ length: 19 }, (_, i) => (
            <path key={i} d={i % 3 ? 'M-410 0H-398' : 'M-410 0H-383'} transform={`rotate(${i * 5})`} />
          ))}
        </g>
        <g fill="currentColor" textAnchor="middle" fontFamily="Georgia, serif" fontSize="46">
          <text x="-464" y="15">0°</text>
          <text x="65" y="-395">90°</text>
        </g>
        <path d="M-410 0A410 410 0 0 1 0 -410" pathLength="90"
          stroke="var(--c-copper)" strokeWidth="6" strokeDasharray={`${angle} 90`} />
        <g stroke="#153f40" strokeWidth="3" fill="url(#receiver-metal)">
          <ellipse cy="40" rx="49" ry="10" />
          <path d="M-33 37L-25 1H25L33 37Q0 49 -33 37Z" />
          <g transform={`rotate(${angle})`}>
            <rect x="-379" y="-5" width="145" height="10" />
            <rect x="-265" y="-7" width="159" height="14" />
            <rect x="-145" y="-10" width="145" height="20" />
            <path strokeWidth="6" d="M-259 -9V9 M-138 -12V12 M-48 -12V12" />
            <circle cx="-380" r="33" fill="#d26c2d" stroke="var(--c-copper)" fillOpacity=".17" />
            <circle cx="-380" r="15" stroke="#fff1cf" strokeWidth="4" fill="#b4521f" />
          </g>
          <circle r="26" />
          <circle r="14" fill="#f2c691" />
          <path d="M-7 6L7 -6" />
        </g>
      </g>
    </svg>
  );
}

function response(angle: number, shift: number) {
  if (angle === 90) return shift
    ? '挪了位置，两处仍然读零。保持新位置，把天线放平再试。'
    : '把天线放平，哪个零会先消失？想好后拖动铜色圆点，或选 0°。';
  if (!shift) return '空地有了读数，墙边却没有。保持这个角度，把墙边的收音机挪远 25 cm，会怎样？';
  if (shift === maxShiftCm) return '墙边又读零了。两个零点相隔 1.50 m。换个角度重复刚才的移动，零点还在原处吗？';
  if (shift === maxShiftCm / 2) return '墙边读数达到空地的四倍。先猜下一个零点会在哪里，再往前挪一挪。';
  if (shift === stepCm) return '两处读数相同了。继续远离墙面，墙边的读数会一直增大吗？';
  if (shift === maxShiftCm - stepCm) return '两处的读数又相同了。再走 25 cm，墙边会怎样？';
  return '墙边读数是空地的三倍。试一试，在离墙 2.25 m 的两侧各走一步，读数有什么规律？';
}

// Like the atlas settings, this in-memory bookmark only lasts for this page visit.
let lastReading = { angle: 90, shift: 0 };
let modelOpen = false;

export function PolarizationPrelude() {
  const { onSelectChapter } = usePublication();
  const [{ angle, shift }, setReading] = useState(lastReading);
  const reading = receiverReadings(angle, shift);
  function adjust(angle: number, shift: number) {
    lastReading = { angle, shift };
    setReading(lastReading);
  }
  const setAngle = (value: number) => adjust(value, shift);

  return (
    <>
      <figure className="receiver-print" data-no-math="true">
        <img src={withBaseUrl('/frontispieces/preface-radio.webp')} alt="窗边的拉杆收音机，天线可绕底座转动"
          width="1536" height="1024" loading="lazy" draggable={false} />
        <AntennaDial angle={angle} onTurn={setAngle} />
        <figcaption className="receiver-meter">
          相对接收功率
          <output htmlFor="polar-angle polar-shift">
            <span>空地 <b>{reading.open}<small>%</small></b></span>
            <span>墙边 <b>{reading.wall}<small>%</small></b></span>
          </output>
        </figcaption>
      </figure>

      <div className="polar-prelude" data-no-math="true">
        <div className="polar-tuner">
          <label htmlFor="polar-angle">
            <Hand size={17} aria-hidden="true" />同步转动天线
            <span>与水平夹角 <b>{angle}°</b></span>
          </label>
          <input id="polar-angle" type="range" min="0" max="90" value={angle}
            aria-label="两次实验中天线与水平面的夹角" aria-valuetext={`${angle} 度`}
            onChange={e => setAngle(e.currentTarget.valueAsNumber)} />
          <div className="polar-stops">
            {[0, 30, 45, 60, 90].map(a =>
              <button type="button" key={a} style={{ left: `${100 * a / 90}%` }}
                aria-pressed={angle === a} onClick={() => setAngle(a)}>{a}°</button>)}
          </div>
        </div>
        <div className="polar-tuner">
          <label htmlFor="polar-shift">
            <MoveHorizontal size={17} aria-hidden="true" />远离墙面
            <span>离墙 <b>{(reading.distanceCm / 100).toFixed(2)} m</b></span>
          </label>
          <input id="polar-shift" type="range" min={0} max={maxShiftCm} step={stepCm} value={shift}
            aria-label="墙边的收音机从起点向外移动的距离"
            aria-valuetext={`向外移动 ${shift} 厘米，距墙 ${reading.distanceCm} 厘米`}
            onChange={e => adjust(angle, e.currentTarget.valueAsNumber)} />
          <div className="polar-stops">
            {[0, stepCm, maxShiftCm / 2, maxShiftCm].map(d =>
              <button type="button" key={d} style={{ left: `${100 * d / maxShiftCm}%` }}
                aria-label={d ? `从起点移出 ${d} 厘米` : '移回墙边起点'}
                aria-pressed={shift === d} onClick={() => adjust(angle, d)}>
                {d ? (d === maxShiftCm ? d + ' cm' : d) : '原处'}
              </button>)}
          </div>
        </div>
        <div className="polar-reading">
          <p aria-live="polite">{response(angle, shift)}</p>
          <small>模拟读数以空地水平接收为 100%</small>
          <button type="button" onClick={() => adjust(90, 0)} aria-label="重做接收实验">
            <RotateCcw size={15} aria-hidden="true" />重做
          </button>
        </div>
        <details className="polar-model" open={modelOpen} onToggle={e => { modelOpen = e.currentTarget.open; }}>
          <summary>这两个零从哪里来？<span>查看模型与推导</span></summary>
          <p>这是一组理想实验。两处入射的都是波长 {wavelengthCm / 100} m 的水平线极化平面波，场幅相同。
            用同一根理想线探针绕传播轴转动，取感应电压幅度的平方作为相对功率读数。空地上天线水平时记为 100%。</p>
          <div className="polar-derivation">
            <div>
              <h4>空地上的零，随天线转动而消失</h4>
              <p>探针只响应沿杆方向的电场。天线转过 ψ 角，感应电压的幅度变为水平时的 cos ψ 倍，功率随之变为 cos² ψ 倍。天线竖直时，这个投影为零，电场本身还在。</p>
              <Formula tex="P_{\rm A}/P_0=\cos^2\psi" />
              <button type="button" onClick={() => onSelectChapter(3, '3.4')}>§ 3.4　换一种极化，再找零点 <ArrowRight size={14} /></button>
            </div>
            <div>
              <h4>墙边的零，每隔半个波长又会出现</h4>
              <p>波垂直射向无限大的理想导体板。电场反射时反号，反射波又多走了 2d。在离板 1.50 m 和 3.00 m 处，路程差恰为整波长，两个电场相消。两处正中，场幅加倍，功率读数变成空地的四倍。</p>
              <Formula tex="P_{\rm B}/P_0=4\sin^2(2\pi d/\lambda)\cos^2\psi" />
              <button type="button" onClick={() => onSelectChapter(1, '1.3')}>§ 1.3 选读　回到原处，换磁场探针 <ArrowRight size={14} /></button>
            </div>
          </div>
          <p>ψ 是天线与水平电场的夹角，d 是离墙距离。A、B 分别表示空地和墙边，P₀ 是空地上天线水平时的读数。读数反映探针的响应，不能当作穿过墙面的净功率。模型忽略噪声、其他反射和天线对场的扰动。真实收音机的音量还受接收电路影响。</p>
        </details>
      </div>
    </>
  );
}
