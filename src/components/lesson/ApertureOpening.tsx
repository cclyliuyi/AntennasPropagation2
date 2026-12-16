import { ArrowRight, RotateCcw } from 'lucide-react';
import { Formula } from '../Formula.tsx';
import type { LessonOpeningProps } from './InquiryLesson.tsx';
import { OpeningPage } from './OpeningPage.tsx';
import { ApertureDiagram, ApertureSum } from './ApertureDiagram.tsx';
import { firstPair, pairReading, type ApertureState } from './aperture.ts';
import '../../styles/apertureOpening.css';

function describe(delta: number, state: ApertureState) {
  const { pairAmplitude, all } = pairReading(delta, state);
  if (!delta) return ['正前方，两处的波同相。', '把金点向右拖，或点“差 1 λ”。比较这两处的实线和虚线，哪一条的波峰对上了另一条的波谷？'];
  if (state.cosine && Math.abs(delta) === 1) return [
    '原来的零点有了读数。',
    pairAmplitude === 0
      ? '正好选中了左右对称的两处，波形仍然等幅反相。把色标移向一边，其他配对也能抵消吗？'
      : '两列波相差半个周期，振幅却不相等。拖动色标找一对仍能抵消的位置，再试着把路差调到 1.5 λ。',
  ];
  if (state.cosine && all < 1e-12) return ['整个口径又读零了。', '这两条波形没有抵消，所有位置合在一起却恰好为零。逐对抵消是找到零点的一种办法。'];
  if (!state.cosine && Math.abs(delta) % 2 === 1) return [
    '换哪一对都能抵消。',
    '拖动青色标记。橙色标记总跟它相隔半个口径。两条波形处处等幅反向。如果只让边缘暗一点，零点还在原处吗？',
  ];
  if (all < 1e-12) return ['这两处同相，全口径却相消。', '现在两端差两个波长。把口径分成四段，相隔四分之一口径的点，波形会差多少？'];
  return ['两处的波峰错开了。', '同时改变两个色标的位置，观察波峰的间隔。再保持色标不动，转动金点，比较哪一种操作会改变整个口径的场幅。'];
}

export function ApertureOpening({ position: delta, setPosition, observation, go, onTransfer }: LessonOpeningProps) {
  const state = observation?.kind === 'aperture' ? observation : firstPair;
  const { pair, cosine } = state;
  const { all, pairAmplitude, uniform } = pairReading(delta, state);
  const [headline, hint] = describe(delta, state);
  const change = (patch: Partial<ApertureState>, value = delta) => setPosition(value, { ...state, ...patch });
  const point = (value: number) => change({}, value);
  return <OpeningPage id="6.2" go={go}
    lead="一整面开口都在辐射。转动金色观察线，能让远处的探针读零吗？">
    <div className="story-pair aperture-experiment">
      <div className="story-stage">
        <ApertureDiagram delta={delta} state={state} choose={s => change({ pair: s })} point={point}/>
        <div className="story-control">
          <label>两端路差 <output>{delta.toFixed(2)} λ</output>
            <input type="range" aria-label="口径两端路差" min="-3" max="3" step=".01" value={delta}
              aria-valuetext={delta + ' λ'} onChange={e => point(+e.target.value)}/>
          </label>
          <div>
            {[0,.5,1,1.5].map(d => <button key={d} type="button" aria-pressed={delta === d} onClick={() => point(d)}>{d ? '差 ' + d + ' λ' : '正前方'}</button>)}
          </div>
        </div>
      </div>
      <div className="story-copy">
        <div className="story-choices">
          <button type="button" aria-pressed={!cosine} onClick={() => change({ cosine: false })}>均匀照明</button>
          <button type="button" aria-pressed={cosine} onClick={() => change({ cosine: true })}>压低边缘</button>
          <button type="button" className="story-repeat" onClick={() => change(firstPair, 0)}><RotateCcw size={14}/>复位</button>
        </div>
        <label className="aperture-pair">换一对位置
          <input type="range" min="0" max=".5" step=".005" value={pair} aria-label="左边色标的位置"
            aria-valuetext={'从左边缘起 ' + (pair * 100).toFixed(1) + '%'} onChange={e => change({ pair: +e.target.value })}/>
        </label>
        <div className="aperture-readout">
          <div className="story-meter alt">选中两处的合成幅度<b>{pairAmplitude.toFixed(3)}</b>
            <div><i style={{ width: pairAmplitude * 50 + '%' }}/></div>
          </div>
          <div className="story-meter">全口径归一化场幅<b>{all.toFixed(3)}</b>
            <div><i style={{ width: all * 100 + '%' }}/></div>
          </div>
          {cosine && <small>同一方向，均匀照明时为 {uniform.toFixed(3)}。</small>}
        </div>
        <div aria-live="polite">
          <strong className="story-result">{headline}</strong>
          <p>{hint}</p>
        </div>
      </div>
    </div>
    <p className="story-caption">在宽 4λ 的矩形口径主平面内观察远场。青色实线、橙色虚线分别来自相距半个口径的两个等宽小条，以中心一条的幅度为 1。全口径的场幅以同种照明下正前方的场幅为 1。压低边缘时，幅度从中心向两端按余弦减小。</p>
    <details>
      <summary>只要找到一对相反的波，探针就会读零吗？</summary>
      <p>这只能说明这一对的和为零。如果想靠配对来证明总和为零，就得把整个口径配齐，每一处只能用一次。也可以直接检查所有相量首尾相接后能否回到起点。</p>
      <p>设开口宽度为 a，观察方向与法线的夹角为 θ。左边缘到远处的路程减去右边缘的路程，得到 Δ。相隔半个口径的两处，路差刚好是它的一半。</p>
      <Formula display tex="\Delta=a\sin\theta,\qquad \Delta\phi_{\rm pair}=\frac{2\pi}{\lambda}\frac{\Delta}{2}" />
      <p>当 Δ = λ 时，把左半面的每个小条和右半面相同位置的小条配在一起，恰好相差 π。均匀照明下两条一样亮，每一对都相消。对 4λ 宽的口径，这个方向只偏离法线约 14.48°。</p>
      <p>试着压低边缘。两端的路差没变，可每个小条的权重变了。余弦照明时，原来那个方向的归一化场幅变为 1/3，第一零点移到路差 1.5λ 处。</p>
    </details>
    <details>
      <summary>八支箭头怎样变成一个积分？</summary>
      <p>选择均匀照明，把口径切成八条。每条的贡献取中心点的相位，长度为 1/8。两端差 1 λ，相邻两条就差 45°。这正是 5.3 里的八边形。继续细分，看看多边形怎样变成圆弧。再压低边缘，观察终点。</p>
      <ApertureSum delta={delta} state={state} change={change} />
      <p>用 s 表示距左边缘的距离占口径宽度的比例，记 p = Δ/λ。把每条的宽度缩到 ds，在同一方向累加。均匀照明时，相位随位置匀速转动，每小步的长度相同。</p>
      <Formula display tex="A(p)=\int_0^1 e^{j2\pi ps}\,\mathrm ds=\frac{e^{j2\pi p}-1}{j2\pi p}\quad(p\ne0)" />
      <Formula display tex="|A(p)|=\left|\frac{\sin(\pi p)}{\pi p}\right|,\qquad A(0)=1" />
      <p>p 是非零整数时，轨迹回到起点。p = 0 时没有转角，各条同向。若再沿口径高度累加，得到的就是二维傅里叶积分。</p>
      <details>
        <summary>压低边缘后，原来的零点为什么变成了 1/3？</summary>
        <p>从左边缘量起，余弦照明的权重写成 sin(πs)。每一小步的长度乘以这个权重，再除以正前方的总贡献 2/π。</p>
        <Formula display tex="A_c(p)=\frac{\pi}{2}\int_0^1 \sin(\pi s)\,e^{j2\pi ps}\,\mathrm ds" />
        <p>把正弦拆成两个复指数，得到两次均匀照明的积分。一次把路差增加半个波长，另一次减去半个波长。</p>
        <Formula display tex="A_c(p)=\frac{\pi}{4j}\left[A(p+\tfrac12)-A(p-\tfrac12)\right]" />
        <Formula display tex="|A_c(p)|=\left|\frac{\cos(\pi p)}{1-4p^2}\right|\quad (p\ne\pm\tfrac12)" />
        <p>代入 p = 1，分子和分母分别是 −1 和 −3。取 p = 1.5，只有分子为零。取 p = 0.5 却得到 0/0，这时回到上一步，用 A(1) = 0、A(0) = 1 得到 π/4。p = −0.5 时幅度相同。</p>
      </details>
    </details>
    {onTransfer && <button className="story-repeat transfer-link" type="button" onClick={() => onTransfer(delta, state)}>
      去 S2 看 4λ × 2λ 口径的{cosine ? '余弦' : '均匀'}照明 <ArrowRight size={15}/></button>}
  </OpeningPage>;
}
