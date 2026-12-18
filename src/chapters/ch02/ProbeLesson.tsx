import { ProbeCheck } from './ProbeCheck.tsx';
import { useState } from 'react';
import { Formula as F } from '../../components/Formula.tsx';
import { cAbs, hertzFieldsPhasor, hertzComplexPower } from '../../kernel/radiation/index.ts';
import { SumDiagram } from '../../components/lesson/PhasorOpening.tsx';
import { equalRadius, sidePhasors } from '../../components/lesson/phasorSum.ts';

export function probeReading(thetaDeg: number, r = 3) {
  const { Etheta: e, Hphi: h, Er } = hertzFieldsPhasor(r, thetaDeg * Math.PI / 180);
  const flux = (e.re * h.re + e.im * h.im) / 2;
  const estimate = 4 * Math.PI * r * r * flux;
  const power = hertzComplexPower(r).pRadW;
  return { flux, estimate, power, ratio: estimate / power, radial: cAbs(Er) };
}

export function ProbeReview() {
  const [deg, set] = useState(90);
  const [distance, setDistance] = useState(3);
  const { flux, estimate, power, ratio, radial } = probeReading(deg, distance);
  const x = 152 + 111 * Math.sin(deg * Math.PI / 180);
  const y = 139 - 111 * Math.cos(deg * Math.PI / 180);
  return <article className="r2-reading">
    <h3>只测一点，能算出总功率吗？</h3>
    <p>即使测距已经满足误差要求，一个方向能代表整个球面吗？如果球面上每一点都和侧面探针读数相同，那么把读数乘以球面积就够了。先在正侧面把半径从 3 m 换到 6 m，看看估算值是否变化。再固定半径，把探针移到轴上。两次都是当地读数变小，估算值为什么只在后一次跟着变？</p>
    <figure className="r2-sphere">
      <svg viewBox="0 0 320 282" role="img" aria-label={distance + " 米观测球的子午面。圆周深浅表示各方向相对正侧面的能流密度。"}>
        <circle cx="152" cy="139" r="111" stroke="currentColor" strokeWidth="1" fill="none" opacity=".3"/>
        {Array.from({ length: 90 }, (_, i) => <path key={i} d="M152 28v-11" strokeWidth="6" stroke="var(--c-pine)"
          transform={'rotate(' + i * 4 + ' 152 139)'} opacity={0.06 + 0.94 * Math.sin(i * Math.PI / 45) ** 2}/>)}
        <path d="M152 14V265M35 139H272" stroke="currentColor" strokeDasharray="4 5" opacity=".4"/>
        <path d="M152 116V162" stroke="var(--c-pine)" strokeWidth="5"/>
        <path d="M145 122l7-13 7 13Z" fill="var(--c-pine)"/>
        <path d={'M152 139L' + x + ' ' + y} stroke="var(--c-copper)" strokeWidth="1.6"/>
        <circle cx={x} cy={y} r="7" fill="var(--c-copper)" stroke="var(--c-sheet)" strokeWidth="2"/>
        <g fill="currentColor" fontSize="14"><text x="162" y="16">轴向</text><text x="283" y="144">侧向</text>
          <text x="88" y="133">电流元</text><text x="94" y="154">{distance} m</text></g>
      </svg>
      <figcaption>
        <div className="gauge-choices">
          {[3, 6].map(r => <button key={r} type="button" className="ibtn sm" aria-pressed={r === distance} onClick={() => setDistance(r)}>半径 {r} m</button>)}
          <button type="button" className="ibtn sm" onClick={() => {set(90); setDistance(3);}}>复位到三米正侧面</button>
        </div>
        <label>探针与正 z 轴的夹角 <b>{deg}°</b>
          <input aria-label={distance === 3 ? '三米探针极角' : '六米探针极角'} type="range" min="0" max="180" value={deg} onChange={e => set(Number(e.target.value))}/>
        </label>
        <div className="gauge-choices">
          {[0, 45, 90].map((d, i) => <button type="button" className="ibtn sm" key={d} aria-pressed={deg === d}
            onClick={() => set(d)}>{['轴上', '斜向 45°', '正侧面'][i]}</button>)}
        </div>
        <dl aria-live="polite">
          <div><dt>当地平均径向能流密度</dt><dd>{(flux * 1000).toFixed(3)} mW/m²</dd></div>
          <div><dt>球面积</dt><dd>{(4*Math.PI*distance**2).toFixed(1)} m²</dd></div>
          <div><dt>假定处处相同的估算值</dt><dd>{estimate.toFixed(4)} W</dd></div>
          <div><dt>在整个球面上积分</dt><dd>{power.toFixed(4)} W</dd></div>
          <div><dt>当地读数 ÷ 球面平均值</dt><dd>{ratio.toFixed(3)}</dd></div>
        </dl>
      </figcaption>
    </figure>
    <p role="status">{deg === 0 || deg === 180
      ? '在轴上，径向平均能流为零。但这里仍有约 ' + radial.toFixed(3) + ' V/m 的径向电场峰值。轴向辐射零点不意味着所有场分量都为零。'
      : deg === 90 ? '在正侧面，按均匀辐射估算会得到约 0.237 W。球面积分只有约 0.158 W。多算的那一半从哪儿来的？'
      : ratio > 1 ? '这个方向的能流密度超过球面平均值。把它用到整个球面上，会高估辐射功率。' : '这个方向的能流密度低于球面平均值。用同一办法估算就会低估辐射功率。'}</p>
    <ProbeCheck ask="改在 45° 测量，仍把这一个点的读数乘整个球面积，会得到真实功率的几倍？" answer={1} choices={[
      ['0.50 倍', '45° 处的能流密度是正侧面的一半。先把正侧面的估算值与真实功率比较。'],
      ['0.75 倍', '正侧面的读数比球面平均值高 50%。45° 处再乘 sin²45°，正好得到 0.75。'],
      ['1.50 倍', '这是正侧面的比值。把测点换到斜向 45°，注意球面积保持不变，而读数已经减半。'],
    ]}/>
    <p>把侧面读数记作 <F tex="S_{\max}"/>。由 2.4 节，球面上的平均径向能流密度按 <F tex="\sin^2\theta"/> 分布。侧面读数与整个球面平均值之比为</p>
    <div className="r2-key">
      <F display tex="\frac{S_{\max}}{P_{\rm rad}/(4\pi r^2)}=\frac{4\pi r^2S_{\max}}{(8\pi/3)r^2S_{\max}}=\frac32"/>
      <p>知道了这种分布，就能用正侧面的读数乘球面积再除以 1.5，求出总功率。若未知方向分布，单点读数就不够。只在正侧面把三米改成六米，读数变成四分之一，球面积变成四倍，比值仍然是 <strong>1.5</strong>。第三章把这种比较推广到任意天线的远场，称为方向性系数。要量出它，能否只记录每个方向的相对场强，省去绝对功率的标定？</p>
    </div>
    <details className="r2-proof">
      <summary>合上公式，试着向同学解释完整的求场路线</summary>
      <p>从已知电流出发，为什么先求势？为什么积分中各段的相位不同？怎样恢复源外的两个场？算总功率时为什么还要做一次积分？</p>
      <p>洛伦茨规范让矢量位直接由电流驱动。各段到场点的路程不同，要先按推迟相位叠加势，再取旋度求磁场，在源外由磁场的旋度求电场。最后求平均能流，对包围源的整个曲面取通量。第一次积分遍历源，第二次积分遍历观测面。</p>
    </details>
  </article>;
}

export function DipoleSteps() {
  return <article className="r2-reading">
    <h3>2.3.1　先求环绕导线的磁场</h3>
    <p>一个电流，为什么在图上要画三支箭头？从 2.2 节的积分出发。把长 <F tex="\ell=2\,\mathrm{cm}"/> 的均匀电流元放在原点，沿 z 轴竖直放置。当 <F tex="\ell\ll\lambda"/> 且 <F tex="\ell\ll r"/> 时，可以近似把各段到探针的距离都取作 r，电流积分就变成 <F tex="I\ell"/>。</p>
    <F display tex="A_z=\frac{\mu_0 I\ell}{4\pi}\,\frac{e^{-jkr}}{r},\qquad k=\frac{2\pi}{\lambda}"/>
    <p>取时间因子 <F tex="e^{j\omega t}"/>，从正 z 轴量起极角 <F tex="\theta"/>。矢量磁位沿 z 轴，梯度沿径向。利用 <F tex="\nabla\times(A_z\hat{\mathbf z})=\nabla A_z\times\hat{\mathbf z}"/>，两个方向的叉积给出环绕导线的磁场。</p>
    <F display tex="H_\varphi=-\frac{\sin\theta}{\mu_0}\frac{\mathrm{d}A_z}{\mathrm{d}r}"/>
    <p>求导时要照顾两个同时变化的量。探针外移，传播相位变了，振幅也在衰减。用乘积法则把它们分开。</p>
    <div className="r2-key">
      <F display tex="\frac{\mathrm{d}}{\mathrm{d}r}\frac{e^{-jkr}}r=\underbrace{-jk\frac{e^{-jkr}}r}_{\text{相位变化}}-\underbrace{\frac{e^{-jkr}}{r^2}}_{\text{振幅变化}}"/>
      <F display tex="H_\varphi=\frac{I\ell\sin\theta}{4\pi}\left(\frac{jk}r+\frac1{r^2}\right)e^{-jkr}"/>
    </div>
    <h3>2.3.2　再求探针处的电场</h3>
    <p>源外由磁场的旋度求电场。在球坐标中算环量时，两条方位弧的长度是 <F tex="r\sin\theta\,\mathrm{d}\varphi"/>，会随半径改变。因此径向求导时要把 r 和磁场一起放进导数。对角度求导给出径向电场，对半径求导给出横向电场。</p>
    <F display tex="E_r=\frac{\partial_\theta(\sin\theta H_\varphi)}{j\omega\varepsilon r\sin\theta},\qquad E_\theta=-\frac{\partial_r(rH_\varphi)}{j\omega\varepsilon r}"/>
    <p>第一个式子里，<F tex="\partial_\theta\sin^2\theta=2\sin\theta\cos\theta"/>。先约去分母里的正弦，再取轴上极限，就能避开直接代入时出现的 0/0。</p>
    <p>在第二个式子里，<F tex="rH_\varphi"/> 中有 <F tex="1/r"/>。它的导数带来 <F tex="-1/r^2"/>，再除以外面的 r，就得到第三种距离幂次。提出公共因子，令 <F tex="\eta=\sqrt{\mu/\varepsilon}"/>。</p>
    <div className="r2-key">
      <F display tex="E_r=\frac{\eta I\ell\cos\theta}{2\pi r^2}\left(1-\frac{j}{kr}\right)e^{-jkr}"/>
      <F display tex="E_\theta=\frac{j\eta k I\ell\sin\theta}{4\pi r}e^{-jkr}\left[1-\frac j{kr}-\frac{1}{(kr)^2}\right]"/>
      <p>把方括号外的因子当作参照。括号里第一项向右，第二项向下，第三项向左。把公共的 <F tex="1/r"/> 乘回去，三项就分别按 <F tex="1/r"/>、<F tex="1/r^2"/>、<F tex="1/r^3"/> 衰减。</p>
    </div>
    <p>当 <F tex="kr=1"/> 时，三项变成 <F tex="1-j-1=-j"/>。这就解释了图上的等长处，也给出了它的位置 <F tex="r=\lambda/(2\pi)"/>。若探针非常靠近一根有实际长度的导线，先检查 <F tex="\ell\ll r"/> 是否仍成立。图中始终采用理想点电流元模型。</p>
  </article>;
}

type ProbeTarget = { showProbe: (r: number, theta?: number) => void };

export function SideScale({ r }: { r: number }) {
  const field = (radius: number) => cAbs(hertzFieldsPhasor(radius, Math.PI / 2).Etheta);
  const ratio = sidePhasors(r).amplitude;
  const peak = field(r);
  const reference = field(equalRadius);
  return <article className="r2-reading" data-no-math="true">
    <p>图上读到的 {ratio.toFixed(3)}，分母是<strong>当地辐射项</strong>。按章首条件换回电场峰值，{ratio.toFixed(3)} × {(peak/ratio).toFixed(3)} ≈ {peak.toFixed(3)} V/m。
      {Math.abs(r - equalRadius) < 1e-8
        ? '再选“等长距离 × 2”，留意分母也在变。'
        : <>与<strong>等长处</strong>的 {reference.toFixed(3)} V/m 相比，当前读数为 {(100 * peak/reference).toFixed(1)}%。</>}
    </p>
  </article>;
}

export function SidePrediction({ showProbe }: ProbeTarget) {
  const [choice, pick] = useState<number>();
  const r = Math.SQRT2 * equalRadius;
  const field = cAbs(hertzFieldsPhasor(r, Math.PI / 2).Etheta);
  const local = field / sidePhasors(r).amplitude;
  const responses = [
    '感应项确实增加了向下的分量。还要算上向左的半步，它把水平分量缩短了一半。',
    '在等长处，左右两项刚好抵消。走远之后，向左的箭头缩得更快，两项不再等长。',
    '对。水平分量只剩一半，向下的分量也短于 1。两条直角边的平方和只有 3/4。',
  ];
  return <article className="r2-reading">
    <h3>2.3.3　只保留辐射项，读数会偏大还是偏小？</h3>
    <p>把探针沿正侧面从 15.92 cm 移到 {(100*r).toFixed(2)} cm。这时 <F tex="kr=\sqrt 2"/>。仍把新位置的辐射项画成 1，先在纸上画出另外两支箭头。</p>
    <fieldset className="r2-guess">
      <legend>合成场与当地辐射项相比，哪一个幅度大？</legend>
      <div>{['合成场更大', '两者相等', '合成场更小'].map((label, i) =>
        <button type="button" key={label} aria-pressed={choice === i} className="ibtn sm" onClick={() => pick(i)}>{label}</button>)}</div>
      <output>{choice !== undefined && responses[choice]}</output>
    </fieldset>
    {choice !== undefined && <>
      <figure className="probe-proof">
        <SumDiagram r={r} joined/>
        <figcaption>向右走 1，向下走 <F tex="1/\sqrt 2"/>，再向左走 1/2。合成箭头从原点连到最后的空心圆。</figcaption>
      </figure>
      <F display tex="\left|1-\frac{j}{\sqrt 2}-\frac{1}{2}\right|=\sqrt{\frac14+\frac12}=\frac{\sqrt 3}2\approx0.866"/>
      <p>这里的 0.866 是幅度比。当地辐射项的峰值约为 {local.toFixed(3)} V/m，合成峰值约为 <strong>{field.toFixed(3)} V/m</strong>。只保留辐射项会高估读数。2.6 节还会比较这种偏差随距离怎样变化。</p>
      <div className="r2-links"><button type="button" onClick={() => showProbe(r)}>在 S2 核对 {(100*r).toFixed(2)} cm 处的电场峰值 ↓</button></div>
    </>}
  </article>;
}

export function AxisDecision({ showProbe }: ProbeTarget) {
  const [choice, pick] = useState<number>();
  const responses = [
    '这样能测到。探针的敏感方向与径向电场平行。',
    '横放只能测到横向投影。在轴线上，横向分量正好为零。',
    '再看径向电场中的余弦。它在负 z 轴上等于 −1，变号不改变峰值。',
  ];
  return <fieldset className="r2-guess">
    <legend>换到导线下方，单轴电场探针怎样放？</legend>
    <p>测点在负 z 轴上，距中心仍为 3 m。探针只能测一个方向，能检出的最小峰值为 0.10 V/m。怎样放才能检出信号？</p>
    <div>{['沿导线竖放', '垂直导线横放', '怎样都测不到'].map((label, i) =>
      <button type="button" key={label} className="ibtn sm" aria-pressed={choice === i} onClick={() => pick(i)}>{label}</button>)}</div>
    <output>{choice !== undefined && <>{responses[choice]}此处径向电场峰值约为 {probeReading(180).radial.toFixed(3)} V/m，超过门限。竖放可以检出，横放读零。轴线上没有辐射场，仍可测到随距离衰减更快的径向电场。</>}</output>
    {choice !== undefined && <div className="r2-links"><button type="button" onClick={() => showProbe(3, 180)}>在 S2 查看导线下方的三个读数 ↑</button></div>}
  </fieldset>;
}

