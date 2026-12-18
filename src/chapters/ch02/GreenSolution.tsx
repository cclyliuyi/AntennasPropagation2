import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Formula } from '../../components/Formula.tsx';
import { MU0 } from '../../kernel/constants.ts';

function Proof({ title, children }: { title: string; children: ReactNode }) {
  return <details className="gs-proof">
    <summary>{title}<ChevronDown size={18} aria-hidden="true" /></summary>
    {children}
  </details>;
}

function Check({ prompt, choices, answer }: {
  prompt: string;
  choices: [string, string][];
  answer: number;
}) {
  const [choice, setChoice] = useState<number>();
  return <fieldset className="gs-check">
    <legend>停下来想一想</legend>
    <p>{prompt}</p>
    <div className="gs-buttons">
      {choices.map(([label], i) =>
        <button key={label} type="button" aria-pressed={choice === i} onClick={() => setChoice(i)}>{label}</button>)}
    </div>
    <div role="status">{choice !== undefined && <>
      <strong>{choice === answer ? '判断正确。' : '再想一步。'}</strong>{choices[choice][1]}
    </>}</div>
  </fieldset>;
}

export function GreenSolution() {
  return <>
    <p>把电流元移远一个波长，传播多用一个周期。上节末尾留下的问题是，方程里看不到时间，解里怎样找回这段延迟？回看式（2.1-7），在自由空间中取 <Formula tex="\mu=\mu_0" />，沿用洛伦茨规范和时间因子 <Formula tex="e^{j\omega t}" />，有</p>
    <Formula display tex="(\nabla^2+k^2)\mathbf A=-\mu_0\mathbf J,\qquad k=\omega/c" />
    <p>一根导线的两端即使流过同样的正弦电流，到观察点的路程也可能不同。各段的贡献还能直接按大小相加吗？现在已知电流密度相量 <Formula tex="\mathbf J" />，要求的是任意位置的 <Formula tex="\mathbf A" />。方程里的微分只涉及一个位置附近的变化，答案却要计入整副天线。连接两者的办法是<strong>先求一个点的贡献，再把所有点的贡献加起来</strong>。这样做可行，因为方程是线性的。</p>

    <h3>2.2.1　把一小块电流缩到一个点</h3>
    <p>在直角坐标系中，三个分量的方程形式相同。先看 <Formula tex="A_z" />。用 <Formula tex="\mathbf r'" /> 标记电流所在的<strong>源点</strong>，用 <Formula tex="\mathbf r" /> 标记探针所在的<strong>场点</strong>。两点的距离是 <Formula tex="R=|\mathbf r-\mathbf r'|" />。</p>
    <p>设想把源压缩到 <Formula tex="\mathbf r'" />，同时保持它的体积分为 1。用三维狄拉克函数 <Formula tex="\delta^{(3)}(\mathbf r-\mathbf r')" /> 表示这个理想的单位点源。把系数 <Formula tex="\mu_0" /> 暂时提出去，记单位点源的响应为 <Formula tex="G" />，即<strong>格林函数</strong>。</p>
    <Formula display tex="(\nabla_{\mathbf r}^2+k^2)G(\mathbf r,\mathbf r')=-\delta^{(3)}(\mathbf r-\mathbf r')" eqNum="2.2-1" />
    <p>右边的负号沿用了原方程的约定。这个点源用来求一个标量分量的响应。等把电流的方向和大小放回去，才得到矢量磁位。</p>
    <Proof title="怎样理解一个点的体积分等于 1？">
      <p>取以源点为中心、体积为 <Formula tex="\Delta V" /> 的小球。球内放一个值为 <Formula tex="1/\Delta V" /> 的均匀源，球外取零。无论球缩得多小，积分都等于 1。若再乘上连续函数 <Formula tex="f" />，积分就是它在球内的平均值。小球收缩到源点时，这个平均值趋于该点的函数值。</p>
      <Formula display tex="\int f(\mathbf x)\,\delta^{(3)}(\mathbf x-\mathbf r')\,\mathrm{d}^3 x=f(\mathbf r')" />
      <p>这就是后面要用的取样性质。它定义了点源怎样在积分中起作用，无须给它在源点指定一个普通的函数值。</p>
    </Proof>

    <h3>2.2.2　为什么会出现球面波？</h3>
    <p>先把源点固定。均匀、各向同性的无限自由空间里没有反射面，也没有从远方照来的波。标量单位点源没有偏爱的方向，离它同样远的点得到同样的响应，所以 <Formula tex="G" /> 只依赖于 <Formula tex="R" />。</p>
    <p>在 <Formula tex="R>0" /> 处，右端为零。球坐标的拉普拉斯算子只留下径向部分。把 <Formula tex="R" /> 乘进未知量，令 <Formula tex="u(R)=R G(R)" />，就把三维问题化成了熟悉的一维方程。</p>
    <Formula display tex="\frac{1}{R}\frac{\mathrm{d}^2(RG)}{\mathrm{d}R^2}+k^2G=0\quad\Longrightarrow\quad u''+k^2u=0" />
    <Formula display tex="G(R)=C_-\frac{e^{-jkR}}{R}+C_+\frac{e^{jkR}}{R}" eqNum="2.2-2" />
    <p>现在能看出 <Formula tex="1/R" /> 从哪里来了。沿半径变化的简谐量是 <Formula tex="RG" />，还原成 <Formula tex="G" /> 要除以半径。剩下的两个指数项都满足方程，该保留哪一个？</p>
    <Proof title="展开径向拉普拉斯算子，核对换元">
      <Formula display tex="\begin{aligned}\nabla^2G&=\frac{1}{R^2}\frac{\mathrm{d}}{\mathrm{d}R}\left(R^2\frac{\mathrm{d}G}{\mathrm{d}R}\right)\\&=G''+\frac{2}{R}G'\\&=\frac{1}{R}(RG)''\end{aligned}" />
      <p>把方程乘以 <Formula tex="R" />，得到 <Formula tex="u''+k^2u=0" />。试取 <Formula tex="u=e^{sR}" />，特征方程为 <Formula tex="s^2+k^2=0" />，两个根分别是 <Formula tex="-jk" /> 和 <Formula tex="+jk" />。这一步只在源点之外成立。</p>
    </Proof>
    <Check prompt="把时间因子乘回去。若相位为 ωt − kR，时间增加四分之一周期，同一个波峰会移到哪里？"
      choices={[
        ['向外移四分之一波长', '要保持相位不变，ωt 增加 π/2，kR 也要增加 π/2。'],
        ['向内移四分之一波长', '向内移动会让 R 减小，ωt − kR 随之增大。再令相位变化等于零试试。'],
        ['停在原处', '固定位置的相位会随时间改变。要追踪同一个波峰，就要跟着它移动。'],
      ]} answer={0} />
    <p>追踪第一项的一个波峰。令 <Formula tex="\omega t-kR" /> 保持不变，就有 <Formula tex="\mathrm{d}R/\mathrm{d}t=\omega/k=c" />，波峰向外走。第二项的波峰向内走。我们只求给定电流激起的场，远方没有入射波，因此取 <Formula tex="C_+=0" />。这就是<strong>向外辐射的边界条件</strong>。</p>

    <h3>2.2.3　系数为什么恰好是 1/(4π)？</h3>
    <p>向外传播确定了符号，单位点源的强度决定了系数。在源点外面包一个半径为 <Formula tex="a" /> 的小球，把式（2.2-1）在球内积分。右端总是 <Formula tex="-1" />。左端第一项用散度定理换成 <Formula tex="\nabla G" /> 穿过球面的通量，第二项随小球缩小而趋于零。</p>
    <Formula display tex="\lim_{a\to0}4\pi a^2 G'(a)=-1" />
    <p>小球上 <Formula tex="G" /> 的主导项是 <Formula tex="C_-/a" />，径向导数的主导项是 <Formula tex="-C_-/a^2" />。球面积中的 <Formula tex="a^2" /> 恰好将它抵消，留下 <Formula tex="-4\pi C_-=-1" />。于是</p>
    <Formula display tex="\boxed{G(R)=\frac{e^{-jkR}}{4\pi R}}" eqNum="2.2-3" />
    <Proof title="小球内的两项分别怎样取极限？">
      <p>令 <Formula tex="B_a" /> 表示这个小球。球面上法向导数处处等于 <Formula tex="G'(a)" />，所以</p>
      <Formula display tex="\begin{aligned}\int_{B_a}\nabla^2 G\,\mathrm{d}V&=\oint_{\partial B_a}\nabla G\cdot\mathrm{d}\mathbf S\\&=4\pi a^2G'(a)\\&=-4\pi C_-(1+jka)e^{-jka}.\end{aligned}" />
      <p>这里的拉普拉斯算子按包含点源的分布来理解，也可以先用前面的小球均匀源代替点源，再让源的半径缩到零。对其余一项，因为挨近球心时 <Formula tex="|G|=|C_-|/R" />，可用球壳求和估计</p>
      <Formula display tex="\begin{aligned}\left|k^2\int_{B_a}G\,\mathrm{d}V\right|&\le4\pi k^2|C_-|\int_0^a R\,\mathrm{d}R\\&=2\pi k^2|C_-|a^2.\end{aligned}" />
      <p>当 <Formula tex="a\to0" />，第一项趋于 <Formula tex="-4\pi C_-" />，第二项趋于零。即便换成向内传播的指数项，也会得到相同的归一化系数。只靠小球积分无法判断波向哪里传播。</p>
    </Proof>

    <h3>2.2.4　怎样从一个点回到整副天线？</h3>
    <p>把源区 <Formula tex="V'" /> 分成许多小块。第 <Formula tex="m" /> 块对 <Formula tex="A_z" /> 的贡献，近似等于它的源强 <Formula tex="\mu_0 J_z(\mathbf r'_m)\Delta V'_m" /> 乘以刚求得的 <Formula tex="G(R_m)" />。沿另外两个方向也这样做，便可以把三个分量一起写成矢量和。</p>
    <Formula display tex="\mathbf A(\mathbf r)\simeq\mu_0\sum_m\mathbf J(\mathbf r'_m)G(R_m)\,\Delta V'_m" />
    <p>把小块越分越细，求和就成为积分。记住微分是对场点 <Formula tex="\mathbf r" /> 做的，积分则让源点 <Formula tex="\mathbf r'" /> 遍历整个电流分布。</p>
    <Formula display tex="\boxed{\mathbf A(\mathbf r)=\frac{\mu_0}{4\pi}\int_{V'}\mathbf J(\mathbf r')\,\frac{e^{-jkR}}{R}\,\mathrm{d}V'}" eqNum="2.2-4" />
    <p>检验答案只需把原来的算子作用在积分上。它只作用于 <Formula tex="G" />，把 <Formula tex="G" /> 变回负的点源。点源的取样性质恰好留下 <Formula tex="-\mu_0\mathbf J(\mathbf r)" />，与原方程吻合。在源外，取样点没有电流，结果就是零。</p>
    <Proof title="逐行代回方程，并检查为什么解是唯一的">
      <Formula display tex="\begin{aligned}(\nabla_{\mathbf r}^2+k^2)\mathbf A&=\mu_0\int_{V'}\mathbf J(\mathbf r')(\nabla_{\mathbf r}^2+k^2)G\,\mathrm{d}V'\\&=-\mu_0\int_{V'}\mathbf J(\mathbf r')\delta^{(3)}(\mathbf r-\mathbf r')\,\mathrm{d}V'\\&=-\mu_0\mathbf J(\mathbf r).\end{aligned}" />
      <p>场点在源区内时，第二行须保留点源项。只用 <Formula tex="R>0" /> 的齐次方程会漏掉整项电流。这里约定源区外的电流密度为零。</p>
      <p>假如只要求满足微分方程，还可以任意叠加一个齐次解。对局限在有限区域内的源，我们要求全空间无额外奇点，并要求每个直角分量 <Formula tex="f" /> 在远处满足向外辐射条件。取一个固定的观察点为球心，用 <Formula tex="s" /> 表示距球心的距离，对各个方向一致地有</p>
      <Formula display tex="f=O(1/s),\qquad s\left(\frac{\partial f}{\partial s}+jkf\right)\to0" />
      <p>如果有两个这样的解，取它们某个分量的差 <Formula tex="w" />。它在全空间满足齐次方程。以刚选定的观察点为球心，在半径 <Formula tex="s" /> 的大球 <Formula tex="B_s" /> 上，对 <Formula tex="w" /> 和以该场点为源的 <Formula tex="G" /> 使用格林第二恒等式，得到</p>
      <Formula display tex="w(\mathbf r)=\oint_{\partial B_s}\left(G\,\partial_s w-w\,\partial_s G\right)\mathrm{d}S" />
      <p>将两个径向导数都换成 <Formula tex="\partial_s+jk" />，新增的两项相消。此时被积函数比 <Formula tex="1/s^2" /> 衰减得更快，乘以球面积后仍趋于零。故 <Formula tex="w" /> 处处为零。若附近有反射面，就必须重新考虑边界条件。</p>
    </Proof>
    <p>乘回时间因子以后，<Formula tex="e^{j\omega t}e^{-jkR}=e^{j\omega(t-R/c)}" />。因此，在真空中把各段电流的波形分别推迟 <Formula tex="R/c" /> 再叠加，就得到时域的<strong>推迟势</strong>。用小写 <Formula tex="\mathbf j" /> 表示实际电流密度，以区别于相量 <Formula tex="\mathbf J" />。</p>
    <Formula display tex="\mathbf A(\mathbf r,t)=\frac{\mu_0}{4\pi}\int_{V'}\frac{\mathbf j(\mathbf r',t-R/c)}{R}\,\mathrm{d}V'" eqNum="2.2-5" />
    <p>在 3 m 外，来自导线中心的贡献要晚约 10 ns 才到达。波长为 1 m 时，这恰好是三个周期，<Formula tex="e^{-jkR}=1" />。仅凭单频相位看不出这三个周期的延迟。沿导线换一个源点，路程未必再是整波长。</p>
    <Proof title="把频率降到零，能回到静磁学吗？">
      <p>对于固定的源区和场点，当 <Formula tex="k\to0" />，指数因子趋于 1。如果电流分布趋于满足 <Formula tex="\nabla\cdot\mathbf J_0=0" /> 的稳恒电流，例如闭合线圈中的直流，就得到静磁矢量位</p>
      <Formula display tex="\mathbf A_0(\mathbf r)=\frac{\mu_0}{4\pi}\int_{V'}\frac{\mathbf J_0(\mathbf r')}{R}\,\mathrm{d}V'" />
      <p>在源外取旋度，利用 <Formula tex="\nabla_{\mathbf r}(1/R)=-\hat{\mathbf R}/R^2" />，其中 <Formula tex="\hat{\mathbf R}" /> 从源点指向场点，便回到毕奥–萨伐尔定律。</p>
      <Formula display tex="\mathbf B_0=\frac{\mu_0}{4\pi}\int_{V'}\frac{\mathbf J_0(\mathbf r')\times\hat{\mathbf R}}{R^2}\,\mathrm{d}V'" />
      <p>这个极限描述的是稳恒源。若一截孤立的导线始终有电流流向开路端，端点电荷就会不断积累，它无法维持这种稳恒状态。</p>
    </Proof>

    <h3>2.2.5　一根细导线需要分成多少段？</h3>
    <p>如果电流沿细导线流动，且横截面上各点到探针的距离和传播相位差别可忽略，就能先对截面做积分。记弧长为 <Formula tex="s'" />，沿电流参考方向的单位切向量为 <Formula tex="\hat{\mathbf t}'" />。电流密度在截面上的通量就是电流相量 <Formula tex="I(s')" />，用 <Formula tex="\mathbf J\,\mathrm{d}V'" /> 对截面求和，就得到 <Formula tex="I(s')\hat{\mathbf t}'\,\mathrm{d}s'" />。式（2.2-4）由此简化为线积分。</p>
    <Formula display tex="\mathbf A(\mathbf r)\simeq\frac{\mu_0}{4\pi}\int_C I(s')\,\hat{\mathbf t}'\,\frac{e^{-jkR}}{R}\,\mathrm{d}s'" eqNum="2.2-6" />
    <p>现在让导线沿 <Formula tex="z" /> 轴放置，中点在原点。以正轴为电流参考方向，规定电流处处同相、峰值均为 1 A。这是为单独研究传播路程而设的理想电流分布。把导线等分成 <Formula tex="N" /> 段，每段长度 <Formula tex="\Delta z=\ell/N" />，用每段中点到探针的距离 <Formula tex="R_m" /> 计算</p>
    <Formula display tex="A_z^{(N)}=\frac{\mu_0 I}{4\pi}\sum_{m=1}^N\frac{e^{-jkR_m}}{R_m}\,\Delta z" />
    <Proof title="图上每支箭头的长度和转角怎样计算？">
      <p>探针距原点 <Formula tex="r" />，从原点指向探针的方向与正轴夹角为 <Formula tex="\theta" />。从导线的负坐标端开始编号，第 <Formula tex="m" /> 段的中点坐标和到探针的距离分别为</p>
      <Formula display tex="\begin{aligned}z'_m&=-\ell/2+(m-1/2)\Delta z\\R_m&=\sqrt{(r\sin\theta)^2+(r\cos\theta-z'_m)^2}\end{aligned}" />
      <p>用整根导线只取中心值时的结果 <Formula tex="A_z^{(1)}" /> 作参考。第 <Formula tex="m" /> 段的贡献除以这个参考值，公共因子消去，就得到图中的一支箭头。</p>
      <Formula display tex="\frac{\Delta A_{z,m}}{A_z^{(1)}}=\frac{r}{N R_m}e^{-jk(R_m-r)}" />
      <p>前面的实数决定长度，指数里的相位决定转角。若这一段离探针更近，转角便为正，箭头相对实轴正向逆时针旋转。</p>
    </Proof>
    <p>先取长 1 m 的导线，把探针放在与正轴成 60° 的方向。试着只算一段，再分成 8 段和 32 段。哪一次改变会让结果变得最多？</p>
    <WireSum />
    <p>只算一段时，把全部电流都放到了导线中心，各处路程的差异消失了。按图中的归一化方式，所得幅度恰为 1。分成 8 段时，合成幅度约为 0.646。继续细分到 32 段，结果约为 0.643。<strong>细分让数值逐渐稳定，路程差带来的相消却仍然存在。</strong></p>
    <Check prompt="若把每段再平分成两段，计算时除了更新两段中点的位置，还要改什么？"
      choices={[
        ['把每段电流减半', '这是同一根导线上的两段，规定的电流仍为 1 A。请看求和式里还有哪个量取决于段长。'],
        ['把每段长度减半', '每个新电流元的权重 IΔz 减半。整根导线的长度和电流分布都没有改变。'],
        ['把传播波长减半', '分段只改变积分取样的疏密，电流的频率和传播速度都没有变。'],
      ]} answer={1} />

    <h3>2.2.6　回到 3 m 外的探针</h3>
    <p>把导线缩短到章首的 2 cm，再把探针移到正侧面。导线端点到探针的距离比中心只多约 0.017 mm。在 1 m 波长下，相位差约为 0.006°。各段的相量几乎排成了一条直线，取一次中心值就很准。</p>
    <p>这个例子提醒我们，在整段导线上用 <Formula tex="r" /> 代替 <Formula tex="R" /> 要检查两件事。<Formula tex="|R-r|/r\ll1" /> 才能近似沿用中心的幅度，<Formula tex="k|R-r|\ll1" /> 才能近似沿用中心的相位。两者都满足，且电流均匀，就有</p>
    <Formula display tex="A_z\simeq\frac{\mu_0 I\ell}{4\pi r}e^{-jkr}" eqNum="2.2-7" />
    <p>取 <Formula tex="r=3\,\mathrm{m}" />，代入章首参数，得到 <Formula tex="|A_z|\simeq0.667\,\mathrm{nWb/m}" />。探针实际测量的是电场或磁场。下一节从这个电流元的矢量磁位出发，看看两次旋度运算怎样给出探针的读数。</p>
  </>;
}

// λ = 1 m, I = 1 A, r = 3 m. Divide every contribution by the common
// complex centre approximation μ₀ I ℓ exp(-jkr) / (4πr) before drawing.
const radius = 3;
const k = 2 * Math.PI;
export function wireSegments(length: number, thetaDeg: number, count: number) {
  const theta = thetaDeg * Math.PI / 180;
  const x = radius * Math.sin(theta);
  const z = radius * Math.cos(theta);
  let re = 0;
  let im = 0;
  const parts = Array.from({ length: count }, (_, i) => {
    const centre = ((i + 0.5) / count - 0.5) * length;
    const distance = Math.hypot(x, z - centre);
    const phase = -k * (distance - radius);
    const weight = radius / (distance * count);
    const start = { re, im };
    re += weight * Math.cos(phase);
    im += weight * Math.sin(phase);
    return { centre, distance, phase, start, re, im };
  });
  const relative = Math.hypot(re, im);
  const magnitude = relative * 1e9 * MU0 * length / (4 * Math.PI * radius);
  return { parts, re, im, relative, magnitude };
}

type Segment = ReturnType<typeof wireSegments>['parts'][number];

function Geometry({ length, angle, parts, selected }: {
  length: number; angle: number; parts: Segment[]; selected: number;
}) {
  const radians = angle * Math.PI / 180;
  const px = 128 + 132 * Math.cos(radians);
  const py = 155 - 132 * Math.sin(radians);
  const width = 256 / parts.length;
  return <svg viewBox="0 0 320 224" role="img" aria-label={
    '导线与观察点。观察点 P 距中心 3 米，与正轴夹角 ' + angle + ' 度，已选第 ' + (selected + 1) + ' 段。'
  }>
    <path d="M14 155H300l-7-4m0 8 7-4" stroke="currentColor" fill="none" opacity=".55"/>
    <text x="304" y="160">z</text>
    <path d="M128 23A132 132 0 0 1 260 155" stroke="currentColor" opacity=".25" fill="none" strokeDasharray="3 4"/>
    <path d={'M128 155L' + px + ' ' + py} stroke="currentColor" opacity=".75" strokeDasharray="4 3"/>
    {angle > 0 && <path d={'M176 155A48 48 0 0 0 ' + (128 + 48 * Math.cos(radians)) + ' ' + (155 - 48 * Math.sin(radians))}
      stroke="currentColor" fill="none" />}
    <g opacity=".36" stroke="currentColor">
      {parts.map((p, i) => <line key={i} x1={128 + p.centre * 44} y1="155" x2={px} y2={py} strokeWidth={1.3 / Math.sqrt(parts.length)} />)}
    </g>
    <line x1={128 - 22 * length} y1="155" x2={128 + 22 * length} y2="155" stroke="currentColor" strokeWidth="7" strokeLinecap="round"/>
    <path stroke="currentColor" opacity=".35" strokeDasharray="3 3" fill="none"
      d={'M' + (128 - 22 * length) + ' 159L32 191M' + (128 + 22 * length) + ' 159L288 191'}/>
    <line x1={128 + 44 * parts[selected].centre} y1="155" x2={px} y2={py} stroke="var(--c-copper)" strokeWidth="2"/>
    <circle cx={128 + 44 * parts[selected].centre} cy="155" r="4" fill="var(--c-copper)" />
    <circle cx={px} cy={py} r="5" fill="currentColor"/>
    <text x={px + 11} y={py + 3}>P</text>
    <text x="14" y="32">r = 3 m</text>
    <text x="14" y="55">θ = {angle}°</text>
    {parts.map((_, i) => <rect key={i} x={32 + i * width} y="191" width={width - 1} height="10"
      fill={i === selected ? 'var(--c-copper)' : 'currentColor'} opacity={i === selected ? 1 : 0.52} />)}
    <text x="32" y="219">−ℓ/2</text>
    <text x="160" y="219" textAnchor="middle">导线放大图</text>
    <text x="288" y="219" textAnchor="end">+ℓ/2</text>
  </svg>;
}

function SumPlot({ parts, selected }: { parts: Segment[]; selected: number }) {
  const end = parts[parts.length - 1];
  const x = (n: number) => 72 + 200 * n;
  const y = (n: number) => 84 - 200 * n;
  return <svg viewBox="0 0 320 224" role="img" aria-label={
    parts.length + ' 段相量依次首尾相接，合成实部为 ' + end.re.toFixed(3) + '，虚部为 ' + end.im.toFixed(3)
  }>
    <path d="M22 34H272V184H22ZM22 134H272M122 34V184M172 34V184M222 34V184"
      strokeDasharray="2 3" stroke="currentColor" opacity=".24" fill="none" />
    <path d="M72 189V15l-4 7m4-7 4 7M14 84H305l-7-4m7 4-7 4" stroke="currentColor" fill="none" opacity=".5"/>
    <text x="34" y="22">虚部</text><text x="280" y="72">实部</text>
    <text x="55" y="78">0</text><text x="272" y="103" textAnchor="middle">1</text>
    <line x1={x(0)} y1={y(0)} x2={x(end.re)} y2={y(end.im)} stroke="currentColor" strokeWidth="2" strokeDasharray="6 4" />
    {parts.map((p, i) => {
      const size = Math.min(6, Math.hypot(x(p.re) - x(p.start.re), y(p.im) - y(p.start.im)) * .53);
      return <g key={i} stroke={i === selected ? 'var(--c-copper)' : 'currentColor'}
        strokeWidth={i === selected ? 3 : 1.8} strokeLinejoin="round" fill="none">
        <line x1={x(p.start.re)} y1={y(p.start.im)} x2={x(p.re)} y2={y(p.im)} />
        <path transform={'translate(' + x(p.re) + ' ' + y(p.im) + ') rotate(' + (-p.phase * 180 / Math.PI) + ')'}
          d={'M-' + size + ' ' + (-size * .62) + 'L0 0L-' + size + ' ' + (size * .62)}/>
      </g>;
    })}
    <circle cx={x(0)} cy={y(0)} r="3" fill="currentColor" />
    <circle cx={x(end.re)} cy={y(end.im)} r="5" fill="none" stroke="var(--c-copper)" strokeWidth="2.5" />
    <text x="160" y="219" textAnchor="middle">虚线为合成相量，圆环为终点</text>
  </svg>;
}

function WireSum() {
  const [length, setLength] = useState(1);
  const [angle, setAngle] = useState(60);
  const [count, setCount] = useState(8);
  const [fraction, setFraction] = useState(0.1875);
  const selected = Math.min(count - 1, Math.floor(fraction * count));
  const result = useMemo(() => wireSegments(length, angle, count), [length, angle, count]);
  const current = result.parts[selected];
  const reference = useMemo(() => wireSegments(length, angle, 2048), [length, angle]);
  const difference = Math.hypot(reference.re - result.re, reference.im - result.im);
  const phaseDeg = current.phase * 180 / Math.PI;
  const controls = [
    { name: '导线长度', value: length, options: [1, 0.02], label: (v: number) => v === 1 ? '1 m' : '2 cm', change: setLength },
    { name: '观察方向', value: angle, options: [90, 60, 30, 0], label: (v: number) => v + '°', change: setAngle },
    { name: '分段数', value: count, options: [1, 4, 8, 16, 32], label: (v: number) => String(v), change: setCount },
  ];
  return <figure className="gs-wire" data-no-math="true">
    <figcaption>同一根导线，逐段加出矢量磁位</figcaption>
    <div className="gs-choices">
      {controls.map(({ name, value, options, label, change }) =>
        <div className="gs-buttons" key={name} role="group" aria-label={name}>
          <b>{name}</b>
          {options.map(option => <button type="button" key={option} aria-pressed={option === value}
            onClick={() => change(option)}>{label(option)}</button>)}
        </div>)}
    </div>
    <div className="gs-diagrams">
      <Geometry length={length} angle={angle} parts={result.parts} selected={selected}/>
      <SumPlot parts={result.parts} selected={selected}/>
    </div>
    <label className="gs-trace">
      <span>第 {selected + 1} / {count} 段</span>
      <input aria-label="选择一段电流" type="range" min={1} max={count} step={1} disabled={count === 1}
        value={selected + 1} onChange={e => setFraction((Number(e.target.value) - .5) / count)} />
    </label>
    <div className="gs-selected">
      <span>中点到 P 为 {current.distance.toFixed(6)} m</span>
      <span>相对中心的相位 {Math.abs(phaseDeg) < .0005 ? '0.000' : phaseDeg.toFixed(3)}°</span>
    </div>
    <dl aria-live="polite">
      <div><dt>合成幅度（归一化）</dt><dd>{result.relative.toFixed(4)}</dd></div>
      <div><dt>与 2048 段之差</dt><dd>{difference < .00005 ? '< 0.00005' : difference.toFixed(5)}</dd></div>
      <div><dt>本次计算的 |A<sub>z</sub>|</dt><dd>{result.magnitude.toFixed(3)} <small>nWb/m</small></dd></div>
    </dl>
    <p>观察点距中心 3 m，波长 1 m。拖动滑块，橙色线段对应同一段电流的路径和相量。按 z 坐标从小到大依次相加，所有相量都除以只取中心值时的复数结果。差值为本次与 2048 段两条合成相量之差的模。</p>
    <p className="gs-observation">{count === 1
      ? '只取中点时看不出路程差。保持长度和方向不变，把导线分成 8 段。'
      : length === 0.02
        ? '导线很短，箭头几乎排在同一条直线上。换到 90°，比较第一段和最后一段的路程。'
        : angle === 90
          ? '关于中心对称的两段到 P 等远。试着从第一段拖到最后一段，再改为 60°。'
          : angle === 0
            ? '沿导线从一端到另一端，传播路程恰差一个波长。较近的贡献略大，相量未完全抵消。这里计算的是矢量磁位，轴向辐射场仍为零。'
            : '靠近 P 的一端路程较短，相位更超前。把分段数从 8 增到 32，留意圆环的位置是否还在明显变化。'}</p>
  </figure>;
}
