import { useImperativeHandle } from 'react';
import { ArrowRight, Pause, Play, RotateCcw } from 'lucide-react';
import { Formula } from '../Formula.tsx';
import type { LessonOpeningProps } from './InquiryLesson.tsx';
import { OpeningPage } from './OpeningPage.tsx';
import { SamplingDiagram } from './SamplingDiagram.tsx';
import { firstScan, sampleLabel, sampleScan, samplingLimit, type SamplingState } from './sampling.ts';
import { useCycle } from './useCycle.ts';
import '../../styles/samplingOpening.css';

function interpret(theta: number, scan: ReturnType<typeof sampleScan>) {
  const { added, count, sameCycle, sameNow } = scan;
  if (scan.repeat) return [
    '这处已经测过了。',
    '第六支和原来的探头重合，仍然只有五处不同的位置。把菱形挪进两支探头之间，看哪儿的差别最大。',
  ];
  if (sameCycle < count && sameNow === count) return [
    '这一刻，所有读数都相同。',
    added && Math.abs(added.a) < 1e-9 && !added.sameCycle
      ? '新增点恰好同时过零。前进四分之一周期，再看这个点。'
      : '两次实验刚好在这一刻读数相同。前进四分之一周期再看，哪一支探头会先露出差别？',
  ];
  if (!added) {
    if (sameCycle === count) return [
      '再给你一支探头，放在哪里？',
      '播放一个周期。点图中最右边的空位，再把菱形拖到前两支探头之间。哪一次能看出差别？',
    ];
    return ['原来的探头已经能区分。', '来向改变后，波峰沿探头列的间距也变了。回到 ±30° 再试一次。'];
  }
  if (sameCycle === count) {
    if (theta === 90 && added.x % 1 === .5) return [
      '这次连中点也分不清。',
      '波沿扫描线掠过。试着把新增探头移到 λ/4，或者打开连续场，找两条曲线差别最大的地方。',
    ];
    return [
      '多测了一处，仍然分不清。',
      '再按一个波长的间隔向后排，新增的读数仍会逐一重合。把第六支移到前两支的中间试试。',
    ];
  }
  if (scan.base.every(s => s.sameCycle) && !added.sameNow) return [
    '第六支看出了差别。',
    added.x === .5 && theta === 30
      ? '原来五处的记录仍然重合，中点的两次读数却符号相反。点“定格 ¼ T”，只看那个瞬间还能分辨吗？'
      : '原来五处的记录仍然重合。改变补测位置，找找哪一处的读数差别最大。',
  ];
  return ['改变来向后，原来的记录也变了。', '比较上下对应的点。只要有一处不同，就能区分这两次实验。再把来向调到 ±30°。'];
}

function ScanReadout({ angle, t, extra, running }: {
  angle: number; t: number; extra: number | null; running: boolean;
}) {
  const scan = sampleScan(angle, t, extra);
  const { added, count, sameNow, sameCycle } = scan;
  const [title, description] = interpret(angle, scan);
  const precision = added && !added.sameNow && sampleLabel(added.a) === sampleLabel(added.b) ? 5 : 2;
  return <div className="scan-reading" aria-live={running ? 'off' : 'polite'}>
    <div className="scan-counts">
      <span>此刻相同 <b>{sameNow} / {count}</b></span>
      <span>整周期相同 <b>{sameCycle} / {count}</b></span>
    </div>
    {added && <div className="scan-pair">
      <span>补测 {added.x} λ</span>
      <b>A {sampleLabel(added.a, precision)}</b>
      <b>B {sampleLabel(added.b, precision)}</b>
    </div>}
    <strong className="story-result">{title}</strong>
    <p>{description}</p>
  </div>;
}

export function SamplingOpening({ position: angle, setPosition, observation, go, onTransfer, pauseForReading }: LessonOpeningProps) {
  const state = observation?.kind === 'sampling' ? observation : firstScan;
  const { extra, reveal } = state;
  const { ref, time, running, play, seek } = useCycle(6600, state.time, false);
  const t = Math.round(time * 200) / 200;
  const middle = extra === .5 && angle === 30 ? sampleScan(angle, t, extra).added : null;

  function freeze(patch: Partial<SamplingState>, theta = angle) {
    const next = { ...state, time: t, ...patch };
    seek(next.time);
    setPosition(theta, next);
  }
  useImperativeHandle(pauseForReading, () => () => {
    if (running) freeze({});
  });

  function changeAngle(theta: number) {
    freeze({}, theta);
  }

  return <OpeningPage id="8.4" go={go}
    lead="两次实验，电波分别从法线两侧入射。只看五支探头的记录，你能把两个来向分开吗？">
    <div className="story-pair sampling-experiment" ref={ref}>
      <div className="story-stage">
        <SamplingDiagram theta={angle} t={t} extra={extra} reveal={reveal} move={x => freeze({ extra: x })}/>
        <div className="story-control">
          <label>时刻 <output>{t.toFixed(3)} T</output>
            <input type="range" aria-label="周期内时刻" min="0" max="1" step=".005" value={t}
              aria-valuetext={t.toFixed(3) + ' T'} onChange={e => freeze({ time: +e.target.value })} />
          </label>
          <div>
            <button type="button" onClick={() => running ? freeze({}) : play(true)}>
              {running ? <Pause size={14}/> : <Play size={14}/>}{running ? '暂停' : '播放'}
            </button>
            <button type="button" onClick={() => freeze({ time: .25 })}>定格 ¼ T</button>
            <button type="button" onClick={() => freeze({ time: (t + .25) % 1 })}>前进 ¼ T</button>
            <button type="button" aria-pressed={reveal} onClick={() => freeze({ reveal: !reveal })}>
              {reveal ? '只看采样点' : '显示连续场'}
            </button>
          </div>
        </div>
      </div>
      <div className="story-copy">
        <div className="story-choices scan-choices" role="group" aria-label="放置第六支探头">
          <button type="button" aria-pressed={extra === 5} onClick={() => freeze({ extra: 5 })}>队尾 5λ</button>
          <button type="button" aria-pressed={extra === .5} onClick={() => freeze({ extra: .5 })}>中点 λ/2</button>
          <button type="button" aria-pressed={extra === .25} onClick={() => freeze({ extra: .25 })}>移到 λ/4</button>
          {extra !== null && <button type="button" onClick={() => freeze({ extra: null })}>移除</button>}
        </div>
        {extra !== null && <label className="scan-shift">补测位置
          <input type="range" min="0" max="5" step=".05" value={extra} aria-label="补测位置"
            aria-valuetext={extra + ' λ'} onChange={e => freeze({ extra: +e.target.value })}/>
          <output>{extra.toFixed(2)} λ</output>
        </label>}
        <ScanReadout angle={angle} t={t} extra={extra} running={running}/>
        <div className="scan-switch">
          <label className="scan-shift">两次来向
            <input type="range" min="10" max="90" step="1" value={angle} aria-label="两次来向的偏角"
              aria-valuetext={'正负' + angle + '度'} onChange={e => changeAngle(+e.target.value)}/>
            <output>±{angle}°</output>
          </label>
          <div className="story-choices">
            <button type="button" aria-pressed={angle === 30} onClick={() => changeAngle(30)}>±30°</button>
            <button type="button" aria-pressed={angle === 90} onClick={() => changeAngle(90)}>掠入射 ±90°</button>
            <button type="button" className="story-repeat" onClick={() => freeze(firstScan, 30)}><RotateCcw size={14}/>复位</button>
          </div>
        </div>
      </div>
    </div>
    <p className="story-caption">两列同频、等幅、同极化的平面波分两次测量，在原点同相。左端箭头指传播方向，圆点是瞬时电场与峰值之比。沿横轴拖动可每隔 0.05 λ 补测，重合点只计一次。实线是模型给出的连续场。整周期比较使用同一个时间基准。</p>
    <details>
      <summary>为什么一直读不出差别，换个位置却可以？</summary>
      <p>回到 ±30°，让探头从原点沿 x 轴走一个波长。沿其中一列波的传播方向，路程多出半个波长。对另一列波，恰好少走半个波长。两次测量的相位差凑满了整整一圈。</p>
      <Formula display tex="\frac{E_{A,B}(x,t)}{E_0}=\sin\left(2\pi\frac{t}{T}\pm\pi\frac{x}{\lambda}\right)" />
      <p>在 x = nλ 处，两项相差 2nπ，记录再久也一样。换成 x = λ/2，两次读数变成一正一负的余弦。在四分之一周期时，两者又刚好同时过零。</p>
      <div className="story-choices">
        <button type="button" onClick={() => freeze({ extra: .5, time: .25, reveal: true }, 30)}>看中点同时过零</button>
        <button type="button" onClick={() => freeze({ extra: .5, time: .5, reveal: true }, 30)}>再过四分之一周期</button>
      </div>
      {middle && !running && <p role="status">中点在 {t.toFixed(3)} T 的读数为 <b>A {sampleLabel(middle.a)}</b> 和 <b>B {sampleLabel(middle.b)}</b>。{middle.sameNow ? '这张快照还分不出方向。' : '现在两次读数符号相反。'}</p>}
      <p>两种不同的波在原来的采样点上留下了完全相同的记录。这就是空间混叠。补一个点可以排除这里的一个候选来向。要从未知场重建整张方向图，还要知道场里可能有哪些方向、扫描面有多大，以及探头怎样响应。</p>
    </details>
    <details>
      <summary>从这一对来向，怎样推到采样间距？</summary>
      <p>先把前提说清楚。假设沿扫描线的场只含传播平面波，所有来向都在 ±θₘ 内。若还有较强的倏逝场或范围外的波，下面的带宽估计就不够。</p>
      <p>相邻探头间距为 Δx。横向波数 kₓ 相差 2π/Δx 的两列波，每前进一个采样间隔，相位差就多出一整圈。它们在每个采样点上都可能留下相同记录。</p>
      <Formula display tex="|k_x|\le k\sin\theta_m,\qquad k=2\pi/\lambda" />
      <p>从最左到最右，横向波数的跨度是 2k sin θₘ。让它恰好等于采样导致的重复间隔，就得到临界值。</p>
      <Formula display tex="\frac{2\pi}{\Delta x_c}=2k\sin\theta_m\quad\Rightarrow\quad\frac{\Delta x_c}{\lambda}=\frac{1}{2\sin\theta_m}" />
      <label className="scan-shift scan-limit">最大偏角
        <input aria-label="最大偏角" type="range" min="10" max="90" step="1" value={angle} onChange={e => changeAngle(+e.target.value)}/>
        <output>{angle}°</output>
      </label>
      <p role="status">若已知波谱限制在 ±{angle}°，临界间距是 <b>{Number(samplingLimit(angle).toFixed(4))} λ</b>。在临界值处，两个端点方向仍可能给出同一记录。要区分含端点的全部来向，均匀间距应严格小于它。</p>
      <p>把波谱放宽到整个传播半空间，临界值降为 λ/2。先猜一猜，原来的中点能否分开 ±90° 这两个极端方向。回到图中试一下，再把新增探头往左挪四分之一个波长。</p>
      <p>第 5.6 节的阵列也会“认错方向”。这里假定只会从 ±θₘ 内来波，只需在这个区间里分辨。发射阵列扫描到 θₘ 时，还要检查整个可见半空间是否出现另一个同样高的阵因子峰。两种间距条件会相同吗？</p>
    </details>
    {onTransfer && <button type="button" className="story-repeat transfer-link" onClick={() => {
      freeze({}); onTransfer(1);
    }}>去 S6，把整张扫描网格的间距设成 λ <ArrowRight size={15}/></button>}
  </OpeningPage>;
}
