import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ArrowRight, Pause, Play } from 'lucide-react';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { Formula } from '../Formula.tsx';
import type { LessonOpeningProps } from './InquiryLesson.tsx';
import { OpeningPage } from './OpeningPage.tsx';
import { ArrayDiagram } from './ArrayDiagram.tsx';
import { ArrayPath } from './ArrayPath.tsx';
import { SeriesProof } from './SeriesProof.tsx';
import { arrayChain, lookFromPhase } from './arrayExperiment.ts';
import '../../styles/arrayOpening.css';

function explanation(psi: number, count: number) {
  const { closed } = arrayChain(psi, count);
  if (count === 1) return ['只接入了一副。', '一支箭头没有别的箭头可以抵消。接入下一副，看金色终点向哪里走。'];
  if (psi === 0) return ['每多接一副，读数都会变大吗？', '从正前方看，各阵元的波同相到达。点“扫到 45°”，看金色终点怎样往回走。上图的观察角转过了多少？'];
  if (psi === 45 && count === 8) return ['八副都在发射，这里却读零。', '最后一支箭头把终点送回了起点。试着关掉第八副，接收机的读数会怎样变？'];
  if (psi === 45 && count === 7) return ['少开一副，反而有了信号。', '虚线箭头是移到一旁的第八支。七支相加得到的金色箭头，与它等长反向。接回去，读数会变成多少？'];
  if (psi === 90 && count === 8) return ['相邻转过直角。', '四支箭头走完一圈，下一组沿同样的路再走一次。'];
  if (closed) return ['终点又回到了起点。', psi === 180
    ? '每相邻两支都反向，来回抵消。把相位差减小一点，零读数还能保持吗？'
    : '相邻转过 ' + psi + '°，走完 ' + count + ' 支共转过 ' + Math.round(count * psi / 360) + ' 整圈。试着少接一支。'];
  if (count === 6) return ['六支也能围成一圈吗？', '把一整圈平均分给六支箭头。先估计相邻要转多少度，再拖动相位差检验。'];
  if (count < 8) return ['终点离起点还有一段距离。', '青色箭头是已接入的阵元，虚线留给余下的阵元。再接一支，看终点靠近还是远离起点。'];

  return ['八支箭头一样长，合成场却变了。', '哪一个相位差能让金色终点第一次回到白色起点？可以拖动金点，也可以调节相位差。'];
}

export function ArrayOpening({ position: psi, observation, setPosition, go, onTransfer, pauseForReading }: LessonOpeningProps) {
  const count = observation?.kind === 'array' ? observation.count : 8;
  const { length, normalized, closed } = arrayChain(psi, count);
  const [title, copy] = explanation(psi, count);
  const [play, run] = useState<'sweep' | 'add' | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const visible = useElementVisible(stage, '0px');
  const reduced = usePrefersReducedMotion();

  useImperativeHandle(pauseForReading, () => () => run(null), []);

  function set(angle: number, n = count) {
    run(null);
    setPosition(angle, { kind: 'array', count: n });
  }
  function sweep() {
    if (reduced) return set(45);
    setPosition(0, { kind: 'array', count });
    run('sweep');
  }
  function connect() {
    setPosition(psi, { kind: 'array', count: 1 });
    run('add');
  }
  useEffect(() => {
    if (!play || !visible) return;
    if (play === 'add' ? count === 8 : psi >= 45) {
      run(null);
      return;
    }
    const timer = window.setTimeout(() => {
      if (play === 'add') setPosition(psi, { kind: 'array', count: count + 1 });
      else setPosition(Math.min(45, psi + 1));
    }, play === 'add' ? 680 : 40);
    return () => window.clearTimeout(timer);
  }, [play, visible, psi, count, setPosition]);

  return <OpeningPage id="5.3" go={go}
    lead="八副天线一起发射。沿圆弧拖动金点，能找到一个完全收不到信号的方向吗？">
    <div className="story-pair array-experiment">
      <div className="story-stage" ref={stage}>
        <ArrayDiagram psi={psi} count={count} set={angle => set(angle)}/>
      </div>
      <div className="story-copy">
        <div className="story-control">
          <label>相位差 ψ <output>{psi}°</output>
            <input type="range" min="0" max="180" step="1" value={psi}
              aria-label="相邻相位差" aria-valuetext={psi + '°'} onChange={e => set(+e.target.value)} />
          </label>
          <div>
            <button type="button" onClick={() => set(0, 8)}>回到正前方</button>
            <button type="button" aria-pressed={psi === 45} onClick={sweep}>扫到 45°</button>
            {play ? <button type="button" onClick={() => run(null)}><Pause size={14}/>暂停</button> :
              <button type="button" onClick={connect}><Play size={14}/>逐支接入</button>}
          </div>
        </div>
        <div className="array-active">
          <label>接入阵元　<b>{count} / 8</b>
            <input aria-label="接入阵元数" type="range" min="1" max="8" step="1" value={count}
              onChange={e => set(psi, +e.target.value)} />
          </label>
          <div className="story-choices">
            <button type="button" onClick={() => set(psi, count === 8 ? 7 : 8)}>{count === 8 ? '关掉第八副' : count === 7 ? '接回第八副' : '接满八副'}</button>
            <button type="button" onClick={() => set(psi, 6)} aria-pressed={count === 6}>只留六副</button>
          </div>
        </div>
        <div className="array-reading" aria-live={play ? 'off' : 'polite'}>
          <div className="story-meter">
            场幅 · 相对单副<b>{closed ? '0' : Number(length.toFixed(3))} 倍</b>
            <div><i style={{ width: length * 12.5 + '%' }}/></div>
          </div>
          <div className="array-norm">除以当前阵元数　|S| / {count} = {normalized.toFixed(3)}</div>
          <strong className="story-result">{title}</strong>
          <p>{copy}</p>
        </div>
        {count === 6 && <div className="story-choices" role="group" aria-label="检验六元阵的第一零点">
          {[30,45,60].map(a => <button key={a} type="button" aria-pressed={psi === a} onClick={() => set(a)}>{a}°</button>)}
        </div>}
      </div>
    </div>
    <p className="story-caption">俯视间距 λ/2 的同相等幅阵列。青色轮廓表示远场幅度，外圆以八副同向相加为准。小圆中的箭头表示各阵元在观察点的场相量。虚线保留未接入的贡献。忽略互耦，假设各阵元在此平面内全向。</p>
    <details>
      <summary>{psi === 0 ? '相位相差 45°，探针也要转过 45° 吗？' :
        '观察方向转了 ' + lookFromPhase(psi).toFixed(2) + '°，相量为什么转了 ' + psi + '°？'}</summary>
      <p>先看相邻的两个位置 A、B。探针很远，两条射线近似平行。从 B 向 A 发出的射线作垂线。把 B 和垂足到远方探针的相同路程扣掉，A 多走了多远？</p>
      <p>拖动右图的金点。两幅图的长度比例相同，右边一整波分成八格。</p>
      <ArrayPath psi={psi} set={angle => set(angle)} />
      <p>金线是间距 d 在传播方向上的投影。把这段长度除以波长，就得到相差多少圈。</p>
      <Formula display tex="\Delta r=d\sin\theta,\qquad \psi=2\pi\frac{d}{\lambda}\sin\theta" />
      <p>以八副天线的第一个零点为例。相邻两支箭头相差 45°（π/4 弧度），路程就相差 λ/8。除以两副天线的间距 λ/2，得到 sin θ = 1/4。探针只需偏离正前方约 14.48°。</p>
      <button className="story-repeat" type="button" onClick={() => {
        run(null);
        stage.current?.scrollIntoView({ block: 'center', behavior: reduced ? 'instant' : 'smooth' });
      }}>回到上图看 ψ = {psi}° 时的合成场 <ArrowRight size={15}/></button>
    </details>
    <SeriesProof psi={psi} count={count} set={angle => set(angle)} />
    {onTransfer && count > 1 && <button type="button" className="story-repeat transfer-link" onClick={() => {
      run(null); onTransfer(psi, observation);
    }}>把 {count} 副、ψ = {psi}° 带到 S3 看整条曲线 <ArrowRight size={15}/></button>}
  </OpeningPage>;
}
