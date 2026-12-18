import { useRef } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { Formula } from '../Formula.tsx';
import type { LessonOpeningProps } from './InquiryLesson.tsx';
import { OpeningPage } from './OpeningPage.tsx';
import { GratingDiagram, PhaseRecords } from './GratingDiagram.tsx';
import { beamAmplitude, gratingReading, signedAngle, spacingLabel } from './grating.ts';
import '../../styles/gratingOpening.css';

function feedback(angle: number, spacing: number) {
  const { copies, left, touches } = gratingReading(angle, spacing);
  if (angle === 0 && copies.length === 2) return ['三个方向的峰一样高。', '正前方和左右两端的相位都能逐个对齐。把间距缩小一点，看哪些峰先离开可见区。'];
  if (copies.length > 1) return ['三个方向同时对齐。', '两个复制峰都已进入可见区。'];
  if (touches) return ['第二个峰刚好到达 −90°。', '如果沿阵列方向也算，这时已经有了栅瓣。再把间距放大一点，看它从哪一侧转进来。'];
  if (copies.length) {
    const other = signedAngle(copies[0].angle);
    if (angle === 30 && spacing === 1) return ['两边的峰正好对称。', '两列波从 +30° 和 −30° 到达时，每一副天线都会留下相同的相位。把间距调回 0.70 λ，第二个峰会消失吗？'];
    if (angle === 30 && spacing === .7) return ['左边也出现了等高峰。', other + ' 在预定扫描范围外，却仍然是波能到达的方向。保持间距，试着把指向从 26° 改到 25°。'];
    return ['同时照亮了另一个方向。', '在 ' + other + '，十二副天线的波也能同相相加。把橙色峰拖回左侧虚线外，看这个方向怎样变化。'];
  }
  if (angle === 30 && spacing === .66) return ['左端很强，峰顶还在界外。', '对照下面两排来波相位。第一根对齐，越往右走差得越多。试试刚好触边。'];
  if (angle === 25 && spacing === .7) return ['峰顶刚刚移出可见区。', '靠近 −90° 仍然能收到强信号。只看峰顶的位置，能保证边缘的信号也很弱吗？'];
  return [left < -1.1 ? '现在只有一个最高峰。' : '另一个峰快进来了。', '上图是阵列前方的信号。下图把曲线向两侧延长，只有两条虚线之间的点能对应真实方向。把橙色峰往右拖，看看上图的左侧。'];
}

export function GratingOpening({ position: angle, observation, setPosition, onTransfer }: LessonOpeningProps) {
  const spacing = observation?.kind === 'grating' ? observation.spacing : .5;
  const { main, left, limit, touches } = gratingReading(angle, spacing);
  const edge = beamAmplitude(-1, main, spacing);
  const phase = -360 * spacing * main;
  const [title, hint] = feedback(angle, spacing);
  const set = (d: number, a = angle) => setPosition(a, { kind: 'grating', spacing: d });
  const stage = useRef<HTMLDivElement>(null);
  const compare = (d: number, a: number) => {
    set(d, a);
    stage.current?.scrollIntoView({ block: 'center', behavior: 'instant' });
  };
  return <OpeningPage id="5.6" lead="让平板始终瞄准右前方 30°。依次试 0.66 λ、刚好触边和 0.68 λ。左边早就有了信号，哪一次才有第二个等高峰？">
    <div className="story-pair grating-experiment">
      <div className="story-stage" ref={stage}>
        <GratingDiagram angle={angle} spacing={spacing} setSpacing={set}/>
        <div className="story-control">
          <div className="grating-cross">
            <button type="button" aria-pressed={spacing === .66} onClick={() => set(.66)}>0.66 λ</button>
            <button type="button" aria-pressed={touches} onClick={() => set(limit)}>刚好触边</button>
            <button type="button" aria-pressed={spacing === .68} onClick={() => set(.68)}>0.68 λ</button>
          </div>
          <label>阵元间距 <output>{spacingLabel(spacing)}</output>
            <input type="range" aria-label="阵元间距" min="0.5" max="1" step="0.001" value={spacing}
              aria-valuetext={spacingLabel(spacing)} onChange={e => set(+e.target.value)} />
          </label>
          <div>
            <button type="button" aria-pressed={spacing === .5} onClick={() => set(.5)}>0.50 λ</button>
            <button type="button" aria-pressed={spacing === .7} onClick={() => set(.7)}>0.70 λ</button>
            <button type="button" aria-pressed={spacing === 1} onClick={() => set(1)}>1 λ</button>
          </div>
        </div>
      </div>
      <div className="story-copy">
        <label className="grating-aim">指向 <b>{signedAngle(angle)}</b>
          <input type="range" min="0" max="90" step="1" value={angle} aria-label="扫描指向角"
            aria-valuetext={angle + '°'} onChange={e => set(spacing, +e.target.value)}/>
        </label>
        <div className="story-choices">
          {[25, 26, 30, 60].map(a => <button key={a} type="button" aria-pressed={a === angle} onClick={() => set(spacing, a)}>{a}°</button>)}
          <button type="button" onClick={() => set(.5, 30)}><RotateCcw size={14}/>复位</button>
        </div>
        <div className="grating-read" role="status">
          <p>左侧复制峰的中心 <b>u = {left.toFixed(4)}</b></p>
          <p>刚好触边时的间距 <b>{spacingLabel(limit)}</b></p>
          <div className="grating-edge">
            <span>相邻激励相位差 <b>{signedAngle(phase)}</b></span>
            <span>左端场幅 / 峰值 <b>{(100 * edge).toFixed(1)}%</b></span>
          </div>
          <strong className="story-result">{title}</strong>
          <p>{hint}</p>
          <PhaseRecords angle={angle} spacing={spacing}/>
        </div>
      </div>
    </div>
    <p className="story-caption">12 元等幅理想线阵。调间距时同步调整馈电相位，保持指向不变。半圆半径表示归一化场幅，外圈为 1，角度从阵列法线量起。下图把同一场幅画在 u = sin θ 轴上，包含两端的掠射方向。暂不计单元方向性和互耦。</p>
    <details>
      <summary>为什么同一组相位会指向两处？</summary>
      <p>把发射阵列换作接收阵列。上图两排指针分别给出两束来波在前六个阵元上的相位，以第一副为起点。比较角选左侧复制峰，峰在可见区外时只比到 −90°。</p>
      <p>相邻天线相距 d，向 θ 方向看去，路程相差 d sin θ。把指向 θ₀ 的相位补偿掉，只要剩下的路差是整波长，所有阵元就会再次同相叠加。</p>
      <Formula display tex="d(\sin\theta-\sin\theta_0)=m\lambda,\qquad m=0,\pm1,\ldots" />
      <p>取 m = 0 得到原来的峰。指向右边时，左侧最近的复制峰对应 m = −1。要让它留在 −90° 以外，就要让它的 u 小于 −1。</p>
      <Formula display tex="\sin\theta_0-\lambda/d<-1" />
      <p>向左右两边最多各扫 θₘ。取最靠近边界的情形，得到排除整片可见区内栅瓣的间距条件。</p>
      <Formula display tex="\frac d\lambda<\frac{1}{1+\sin\theta_m}" />
      <p>单元方向图可以削弱某个方向的辐射，却没有改变这些位置上的相位重复。无等高峰也不保证边缘信号足够小。</p>
    </details>
    <details>
      <summary>同样写着 ±30°，为什么有时要小于 λ，有时要小于 ⅔ λ？</summary>
      <p>关键是要和哪些方向比较。若已知所有来波都在 ±30° 内，u 的范围只有 [−0.5, 0.5]。使两个端点刚好重合的重复间隔 λ/d 是 1。</p>
      <p>若向 +30° 发射，想排除所有别的方向，就得从 u = 0.5 一直比到另一端的 −1，相距 1.5。重复间隔必须大于 1.5，因而 d 要小于 ⅔ λ。</p>
      <p>取 d = 0.70 λ。在指定扇区内，两个不同来向的相位记录可以区分。可是在扇区外，−68.21° 和 +30° 的相位记录完全相同。</p>
      <div className="story-choices">
        <button type="button" onClick={() => compare(.7, 30)}>验证扇区外的峰</button>
        <button type="button" onClick={() => compare(1, 30)}>让两个端点重合</button>
      </div>
    </details>
    {onTransfer && <button type="button" className="story-repeat transfer-link"
      onClick={() => onTransfer(angle, { kind: 'grating', spacing })}>
      把 {spacingLabel(spacing)}、{signedAngle(angle)} 带入 S4，换到相位轴看 <ArrowRight size={15}/>
    </button>}
  </OpeningPage>;
}
