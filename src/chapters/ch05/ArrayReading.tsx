import { useState } from 'react';
import { Formula } from '../../components/Formula.tsx';
import { gratingReading, signedAngle, spacingLabel } from '../../components/lesson/grating.ts';
import terminal from '../../../antenna-museum/images/076_leo_phased_array.webp';
import { stripField, stripWidth } from './aperture.ts';
import { PairBridge } from './PairBridge.tsx';

type SetLab = (section: string, lab: string, state: Record<string, unknown>) => void;
const tests: Record<string, [string, ...[string, boolean, string][]]> = {
  test1: ['如果两路电流同时再超前 45°，左边的零点会怎样？',
    ['还在原处', true, '两路同时转过 45°，相对相位和幅度比都没变。合场只多一个单位模的公共因子。'],
    ['向右转 45°', false, '在水槽把探针固定在左端。两路到达时仍相差半周。要转动方向图，应改两路之间的相位差。'],
    ['消失', false, '相消需要等幅、反相，这两个条件都保留了。试把 B 的幅度减到 0.80，才能看到零点被填起。']],
  test5: ['从 +60° 扫到 −60°，同一副理想等幅线阵的主瓣会怎样？',
    ['继续变宽', false, '比较两侧相同的离轴角。两处的 cos θ 相等，把两条曲线左右翻转再看。'],
    ['宽度相同', true, '方向余弦改变符号，角度映射左右对称。只要单元和激励也保持对称，两个主瓣互为镜像。']],
  test6: ['间距 0.54 λ，正前方没有栅瓣。现在要扫到 ±60°，怎样保证阵因子没有第二个同相峰？',
    ['把阵元数翻倍', false, '这会让每个峰变窄。把 +60° 代入复制峰位置，u 仍约为 −0.986，峰心还在可见区。'],
    ['加重幅度渐变', false, '到这两个方向，每一项的相位都相同。切到 S5 加权后，比较小副瓣和等高峰。'],
    ['改为 0.50 λ', true, '临界值约为 0.5359 λ。取 0.50 λ 时，扫到 +60° 的左侧复制峰在 u ≈ −1.134，已越过左边界。']],
  test8: ['只允许用这三组现成权值，副瓣上限仍为 −25 dB。若半功率宽度上限收紧到 7.9°，交哪一组？',
    ['等幅', false, '6.36° 足够窄，最高副瓣约 −13.15 dB，超出上限。'],
    ['切比雪夫 −30 dB', false, '7.98° 原先能过 8°，现在宽了约 0.08°。'],
    ['泰勒 −30 dB', false, '远副瓣低，但用圆点量出的半功率宽度约为 8.07°。'],
    ['三组都退回', true, '可试着放宽切比雪夫的设计副瓣，例如改成 −26 dB，重新量两个圆点的间距。']],
  test11: ['设计频率不变，平板只能保留一半的阵元。把阵元间距翻倍到 1 λ，能保住原来 ±60° 的扫描要求吗？',
    ['能，口径差不多', false, '主瓣可能仍很窄。但间距为 1 λ 时，即使指向 0°，两个端射方向也能同相叠加。回到 S5 检查间距。'],
    ['不能，要重新取舍', true, '有效长度相近只能解释主瓣宽度。阵元间距还控制空间采样。保留原间距就得重新评估波束宽度和副瓣。']],
  test12: ['设计间距为 0.5 λ₀，频率升至 1.5 倍。真时延保持指向 30°，还能排除栅瓣吗？',
    ['能，指向没变', false, '物理距离没动，波长缩短了。把 0.75 λ 和 30° 带回 5.6 检查左侧复制峰。'],
    ['不能，间距变成 0.75 λ', true, '此时 d/λ 超过 2/3。补偿时延消除了主分支的斜视，左侧却又有一个同相方向。']],
};

function Check({ id }: { id: string }) {
  const [pick, choose] = useState<number>();
  const [question, ...answers] = tests[id];
  return <div className="ar-check" role="group" aria-label={question}>
    <strong>{question}</strong>
    <div className="ar-buttons">{answers.map(([label], i) =>
      <button type="button" key={label} aria-pressed={pick === i} onClick={() => choose(i)}>{label}</button>)}</div>
    <div aria-live="polite">{pick !== undefined && <p><b>{answers[pick][1] ? '判断正确。' : '再想一步。'}</b>{answers[pick][2]}</p>}</div>
  </div>;
}

function PairLaw() {
  return <div className="ar-prose">
    <p>先假设能直接指定振子电流。左边 A 的电流作基准，右边 B 的幅度是它的 a 倍，B 相对 A 的相位为 β。两杆沿 x 轴排列，观察角从阵列法线向右量为正。第四章沿主梁的前方，在这里是 +90°。</p>
    <p>沿右前方看，B 少走了 d sin θ，所以传播多给它一段正相位。除去两路共有的距离衰减和单元场，在同一极化方向上相加。</p>
    <Formula display tex="\psi=\beta+kd\sin\theta,\quad k=2\pi/\lambda" />
    <Formula display tex="\begin{aligned}F&=1+a\,e^{j\psi}\\ |F|^2&=1+a^2+2a\cos\psi\end{aligned}" />
    <p><b>相位差决定在哪儿同相，幅度比决定反相时能抵消多少。</b> 取 d = λ/4，B 滞后 90°。右端传播补回 90°，左端再晚 90°。若 a = 0.8，左端还剩单路 A 的 0.2 倍场幅，功率是单路的 4%。</p>
    <details><summary>有独立的馈线，就能直接指定每根杆的电流吗？</summary>
      <Formula display tex="\begin{aligned}\mathbf V&=\mathbf Z\mathbf I\\ V_B&=Z_{BA}I_A+Z_{BB}I_B\end{aligned}"/>
      <p>把连续的寄生杆等效为馈隙短接，外加电压为零。于是 I<sub>B</sub>/I<sub>A</sub> = −Z<sub>BA</sub>/Z<sub>BB</sub>。给 B 加上第二路激励，才有条件改变这个比值。互阻抗仍在，端口电压比通常不等于电流比。到 5.10 再检查这种差别。</p>
      <p>八木天线两杆长度不同，单元场也可能不同。此处换成相同、平行的振子，在垂直于振子轴的切面比较远场。经典等幅二元阵是 a = 1 的特例。</p>
    </details>
  </div>;
}

const settings = (N: number, d: number, theta0: number, weight: string, P = 0) => ({
  mode: 'linear', N, d, theta0, weight, sll: 30, nbar: 4, P, nulls: [], f_ratio: 1, element: 'isotropic',
  x_axis: 'theta', view3d: false, dual: 0, ttd: false, sigma_a_db: 0, sigma_phi_deg: 0, fail_pct: 0, failed: [],
});

export function CompareTaper({ angle, spacing, show }: { angle: number; spacing: number; show: SetLab }) {
  const { copies } = gratingReading(angle, spacing);
  const load = (weight: string) => show('s5-6', 'S5', settings(12, spacing, angle, weight));
  return <div className="ar-sheet ar-taper">
    <strong>另可沿用节首的 12 元阵　{spacingLabel(spacing)}　{signedAngle(angle)}</strong>
    <p>{copies.length ? '复制峰在 ' + copies.map(p => signedAngle(p.angle)).join('、') + '。记下它相对主峰的高度，再换一次加权。' : '当前没有可见的复制峰。用反例比较两种加权，或先回节首把橙色峰拖进可见区。'}</p>
    <div className="ar-buttons">
      <button type="button" onClick={() => show('s5-6','S5',settings(12,.68,30,'uniform'))}>接上 S4 · 0.68 λ、30° 等幅</button>
      <button type="button" onClick={() => load('uniform')}>节首参数 · 等幅</button>
      <button type="button" onClick={() => load('cheb')}>节首参数 · 切比雪夫 −30 dB</button>
      <button type="button" onClick={() => show('s5-6', 'S5', settings(12, .68, 30, 'cheb'))}>反例 · 0.68 λ、30° 加权</button>
    </div>
  </div>;
}

function Brief() {
  return <div className="ar-sheet ar-brief">
    <div><strong>屋顶终端的一行阵元</strong>
      <p>频率 10 GHz，波长约 30 mm。先把单元看作各向同性，只验收等间距线阵的阵因子。在满足三项要求的方案中，尽量少用通道。</p></div>
    <dl><div><dt>全程无栅瓣</dt><dd>−60° 至 +60°</dd></div>
      <div><dt>正侧向半功率宽度</dt><dd>≤ 8°</dd></div>
      <div><dt>正侧向最高副瓣</dt><dd>≤ −25 dB</dd></div></dl>
  </div>;
}

function Design({ show }: { show: SetLab }) {
  const cases = [
    ['16 元 · 等幅', settings(16, .5, 0, 'uniform')],
    ['只换成 −30 dB 加权', settings(16, .5, 0, 'cheb')],
    ['14 元 · 间距 0.60 λ', settings(14, .6, 0, 'cheb')],
    ['14 元 · 仍为 0.60 λ，扫到 60°', settings(14, .6, 60, 'cheb')],
    ['16 元 · 偏扫 37° · 3 位', settings(16, .5, 37, 'cheb', 3)],
    ['只提高到 6 位', settings(16, .5, 37, 'cheb', 6)],
  ] as const;
  return <div className="ar-sheet ar-design">
    <details><summary>从哪一组数试起？展开估算间距、口径和通道数</summary>
      <p>① 扫到 60° 还要把复制峰留在可见区外。临界间距约为 16.1 mm，先取 0.5 λ，约 15 mm。</p>
      <Formula display tex="\frac{d}{\lambda} < \frac{1}{1+\sin60^\circ} \approx 0.5359" />
      <p>② 把 8° 换成弧度，先用正侧向等幅窄波束近似求一个起点。这里的 Nd 是等效取样长度，首尾阵元中心相距 (N−1)d。</p>
      <Formula display tex="N\gtrsim\frac{0.886}{0.5(8\pi/180)}\approx12.7"/>
      <p>③ 等幅约需 13 路，但等幅的第一副瓣只有约 −13 dB。查 5.8 表，16 元换成 −30 dB 切比雪夫加权时，宽度增至原来的约 1.25 倍。按 12.7 × 1.25 估计，从 16 元试起，再用实际峰值和半功率点检验。</p>
    </details>
    <p><b>先载入等幅，点“留作对照”。</b> 再试第二个方案。第三个方案少了两路，靠增大间距保持波束宽度。即使正前方的两项指标都合格，扫到边缘还会只有一个峰吗？</p>
    <div className="ar-buttons">{cases.map(([name, config]) =>
      <button key={name} type="button" onClick={() => show('s5-11','S5', config)}>{name}</button>)}</div>
    <p>两组 14 元用 0.60λ，16 元用半波间距。除第一组外均为 −30 dB 切比雪夫加权。14 元正侧向约 7.64°，扫到 60° 时再找 −53.2°。每次载入会重设逐元修改、零陷和误差。最后两组只比较量化。切到“到达相位”，点“探针对准 θ₀”，看空心点能否排成一条线，再比较副瓣。正侧向合格并不保证偏扫时副瓣也合格。</p>
    <details><summary>自由设计时，怎样判断哪个旋钮起了作用？</summary>
      <p>在第二组的基础上，逐个调低两端的幅度，观察主瓣和副瓣。恢复方案后只改一个阵元的相位，看看左右是否仍对称。最后把某个阵元移开，等间距判据失效时就要回到实际位置逐方向求和。</p>
      <p>报告中写明阵元数、物理跨度、间距、加权和位数，给出三项判断，并说明再少一路或少一位会怎样。单排的结果不能代替整块面板的二维扫描、实际增益和匹配测量。</p>
    </details>
  </div>;
}

function Aperture() {
  const [cells, change] = useState(8);
  const path = (n?: number) => Array.from({ length: 641 }, (_, i) =>
    (i ? 'L' : 'M') + (36 + i * .6).toFixed(1) + ' ' + (194 - 113 * stripField(i / 320 - 1, n)).toFixed(2)).join('');
  return <div className="ar-sheet ar-aperture">
    <h3>板子只有这么长，再加阵元，波束还会一直变窄吗？</h3>
    <p>把长度固定为 4 λ。每格中心放一个样本，宽度减半时每个样本的贡献也减半。试着从 4 格加到 64 格，看哪段曲线最先重合。</p>
    <div className="ar-columns">
      <svg viewBox="0 0 452 227" role="img" aria-label={'固定长度 4 个波长，' + cells + ' 格取样与连续口径的归一化场幅'}>
        <g fill="currentColor"><text x="36" y="20">每格 {4 / cells} λ</text><text x="420" y="20" textAnchor="end">总长 4 λ</text></g>
        {Array.from({ length: cells }, (_, i) => <g key={i}>
          <rect x={36 + 384 * i / cells} y={29} width={384 / cells} height={22} fill="var(--c-beam)" opacity={i % 2 ? .14 : .06} />
          <circle cx={36 + 384 * (i + .5) / cells} cy={40} r={2.5} fill="var(--c-beam)"/>
        </g>)}
        <path d="M36 81H420 M36 194H420 M228 81V194" stroke="var(--c-binding)" strokeWidth="1.5" fill="none"/>
        <path d={path(cells)} stroke="var(--c-beam)" strokeWidth="2.8" fill="none"/>
        <path d={path()} stroke="var(--c-copper)" strokeWidth="2.1" strokeDasharray="6 4" fill="none"/>
        <g fill="currentColor" textAnchor="middle">
          <text x="18" y="87">1</text><text x="18" y="199">0</text>
          <text x="36" y="218">−1</text><text x="228" y="218">u = sin θ</text><text x="420" y="218">1</text>
        </g>
      </svg>
      <div>
        <div className="ar-buttons">{[4,8,16,32,64].map(n => <button type="button" key={n} aria-pressed={cells===n} onClick={() => change(n)}>{n} 格</button>)}</div>
        <p aria-live="polite"><b>半功率宽度</b><br/>实线 · 离散求和　{stripWidth(cells).toFixed(3)}°<br/>虚线 · 连续积分　{stripWidth().toFixed(3)}°</p>
        <p>{cells===4 ? '间距是一个波长。看两端，那里还有两个等高峰。' : '取样变密，离散曲线逐渐贴近连续曲线。口径总长没变，第一零点都在 |u| = 0.25。'}</p>
      </div>
    </div>
    <details><summary>把 5.3 的求和一步步写成第六章的口径积分</summary>
      <p>长为 L 的均匀线口径分成 N 格，Δx = L/N。用每格中心的相位代表这一格，把格宽作为权重。除以总长，使正前方的场幅为 1。</p>
      <Formula display tex="F_N(u)=\frac1L\sum_{n=0}^{N-1} e^{jk x_n u}\,\Delta x" />
      <p>固定 L，让格宽趋于零。把两端的指数之差写成正弦，在 u = 0 处取极限。</p>
      <Formula display tex="F(u)=\frac1L\int_{-L/2}^{L/2}e^{jkxu}\,\mathrm{d}x" />
      <Formula display tex="=\frac{\sin(\pi L u/\lambda)}{\pi L u/\lambda}" />
      <p>换成面口径，每小格需乘面积 ΔS 和该处的复场分布。这里比较给定照明的归一化远场，没把无限多根强耦合的实际导线当成独立电源。</p>
    </details>
    <p>回到 4.4 的疑问。端面几乎看不见金属，八木天线为什么仍能接收很多能量？匹配、极化对准时，有效面积由增益给出 Aₑ = λ²G/(4π)。它描述从入射波中取得功率的能力。换成喇叭和反射面，实际开口有多大、开口上各处的场怎样分布，又会怎样限制增益？</p>
  </div>;
}

export function ArrayReading({ name, show }: {name: string; show: SetLab}) {
  if (name in tests) return <Check id={name}/>;
  switch (name) {
    case 'roof': return <figure className="ar-roof">
      <img src={terminal} width={1000} height={750} alt="平板终端外罩剖开，可见规则排布的辐射单元" />
      <figcaption><b>低轨卫星用户终端 · 结构示意</b>
        <p>从绿色基板上找一行金色单元。假设卫星在平板的右前方。接收时哪一侧先收到波峰？向它发射时，又该让哪一侧先发出波峰？</p>
        <small>图中单元数仅示意结构。章首动画采用 8 × 8 的简化阵面。</small></figcaption>
    </figure>;
    case 'pair': return <PairBridge onTransfer={state => show('s5-1', 'S1', state)}/>;
    case 'pairLaw': return <PairLaw/>;
    case 'brief': return <Brief/>;
    case 'design': return <Design show={show}/>;
    case 'nulls': return <div className="ar-sheet">
      <strong>保住 0°，同时在别处放一个零点</strong>
      <p>三次都从 16 元、半波长、等幅、理想相移出发，不保留逐元修改。先记下原阵的 12.04 dBi，再看核验栏里的“目标方向”和“峰值”。</p>
      <div className="ar-buttons">{[0, 20, 2].map(angle =>
        <button key={angle} type="button" onClick={() => show('s5-11', 'S5', {
          ...settings(16, .5, 0, 'uniform'), nulls: angle ? [angle] : [], probeTheta: 0,
        })}>{angle ? '零陷移到 ' + angle + '°' : '原阵 · 不加约束'}</button>)}</div>
      <p>沿零陷方向减去原来权值的一部分，保证该方向相消。这也会改变别处的场。把零陷移近目标时，两个方向的相位记录越来越像，想让一处为零，另一处就更难保持。</p>
    </div>;
    case 'aperture': return <Aperture/>;
    case 'wideband': return <div className="ar-prose"><details><summary>为什么频率升高，波束会靠近法线？</summary>
      <p>几何相位与频率成正比。固定相移在设计频率 f₀ 只补偿一次，令两路总相位差为零，选取同相条件的零阶分支。</p>
      <Formula display tex="f\sin\theta=f_0\sin\theta_0" />
      <p>代入 10 GHz、30° 与 12.5 GHz，得到 sin θ = 0.4。若补偿的是时间 d sin θ₀ / c，则补偿相位也随频率变动，两边的频率可约掉。仍需逐频检查间距与波长之比。</p>
    </details></div>;
    default: return null;
  }
}

