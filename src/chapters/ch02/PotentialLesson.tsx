import { memo, useState } from 'react';
import { Formula as F } from '../../components/Formula.tsx';
import { VectorLab } from './VectorLab.tsx';
import { GaugeLab } from './GaugeLab.tsx';

function StartWithCurrent() {
  const [guess, choose] = useState<number>();
  const hints = [
    '法拉第定律给出电场的旋度。稍后正好用它消去电场。',
    '找到了电流密度 J。留意它旁边的位移电流项，那里还有一个未知量。',
    '磁通连续性说明磁场无散。这个条件很快就能帮我们简化双旋度。',
  ];
  return <fieldset className="r2-guess">
    <legend>从先修课带来的问题</legend>
    <p>已知电流密度，先找哪条直接含有这个源的方程？</p>
    <div>{['法拉第定律', '安培–麦克斯韦方程', '磁通连续性方程'].map((label, i) =>
      <button type="button" className="ibtn" aria-pressed={guess === i} key={label} onClick={() => choose(i)}>{label}</button>)}</div>
    <output>{guess === undefined ? '先选一条，再对照下面四个式子。' : hints[guess]}</output>
  </fieldset>;
}

function ChooseAxes() {
  const [basis, setBasis] = useState(0);
  const equations = [
    String.raw`(\nabla^2+k^2) A_z=-\mu J`,
    String.raw`(\nabla^2+k^2) A_y=(\nabla^2+k^2) A_z=-\mu J/\sqrt{2}`,
    String.raw`(\nabla^2+k^2) A_{z'}=-\mu J`,
  ];
  return <fieldset className="r2-guess">
    <legend>把直导线往 +y 方向倾斜 45°，哪几个分量有源？</legend>
    <div>{['导线沿 z', '倾斜 45°', '让新轴 z′ 顺着斜导线'].map((label, i) =>
      <button type="button" className="ibtn" aria-pressed={basis === i} key={label} onClick={() => setBasis(i)}>{label}</button>)}</div>
    <F display tex={equations[basis]}/>
    <output>{[
      '用 J 表示沿导线的电流密度相量。沿 z 放置，只有 J_z = J，先求 A_z。',
      'J_y 和 J_z 各为 J/√2。两个分量有源，但方程和边界条件相同，求一次就能得到两者。',
      '斜导线没有再动。改用随导线转过的坐标轴，只剩 A_z′ 有源。旋回原坐标系，仍得到两个相等的分量。',
    ][basis]}</output>
  </fieldset>;
}

export const PotentialLesson = memo(function PotentialLesson() {
  return <article className="r2-reading" id="potential-steps">
    <h3 id="r2-source">2.1.1　先把已知量放进方程</h3>
    <p>在《电磁场与电磁波》中，给出一列均匀平面波的电场和传播方向，就能用 <F tex="\mathbf H=\hat{\mathbf k}\times\mathbf E/\eta"/> 求出磁场。现在把电场从题目中拿掉。手里只有导线上的电流，连探针附近的波能否看作平面波都还不知道。</p>
    <p>这里的<strong>已知电流</strong>包括源区每一点电流密度 <F tex="\mathbf J(\mathbf r')"/> 的方向、幅度和相位。只给真实天线的端口电流还不够。章首的理想电流元已经规定了沿线的分布，第四章再研究实际导线上的电流。</p>
    <StartWithCurrent/>
    <p>在无限均匀自由空间中，考虑局域的单频源，取 <F tex="\omega>0"/>。以下用峰值相量，默认乘 <F tex="e^{j\omega t}"/> 再取实部。这样每一次时间微分都变成乘 <F tex="j\omega"/>，空间微分仍然保留。记 <F tex="\mu=\mu_0"/>、<F tex="\varepsilon=\varepsilon_0"/>。</p>
    <F display tex="\begin{aligned}\nabla\times\mathbf H&=\mathbf J+j\omega\varepsilon\mathbf E\\ \nabla\times\mathbf E&=-j\omega\mu\mathbf H\\ \nabla\cdot\mathbf B&=0\\ \nabla\cdot(\varepsilon\mathbf E)&=\rho\end{aligned}"/>
    <details className="r2-proof">
      <summary>已知电流，还要另外给出电荷密度吗？</summary>
      <p>回想第一章导线末端的电荷。流入一个小体积的电流多于流出的，里面的电荷就会增加。对第一式两边取散度，左边是旋度的散度，恒为零。再用第四式换掉电场的散度。</p>
      <F display tex="0=\nabla\cdot\mathbf J+j\omega\nabla\cdot(\varepsilon\mathbf E)=\nabla\cdot\mathbf J+j\omega\rho"/>
      <F display tex="\rho=-\frac{\nabla\cdot\mathbf J}{j\omega}"/>
      <p>这是电荷守恒的频域形式。只要给定完整且守恒的源，振荡电荷就已包含在这个问题中。静态电荷要另行考虑，因为在零频率下不能除以 <F tex="j\omega"/>。</p>
    </details>

    <h3 id="r2-direct">2.1.2　直接求磁场，能走多远？</h3>
    <p>第一式左边有磁场，右边还有未知的电场。第二式恰好能把<strong>电场的旋度</strong>换成磁场。要让这个条件派上用场，先对第一式两边取旋度。</p>
    <F display tex="\begin{aligned}\nabla\times(\nabla\times\mathbf H)&=\nabla\times\mathbf J+j\omega\varepsilon\nabla\times\mathbf E\\ &=\nabla\times\mathbf J+\omega^2\mu\varepsilon\mathbf H.\end{aligned}"/>
    <p>第二行的正号来自 <F tex="j(-j)=1"/>。现在只剩磁场，但左边嵌着两次旋度。为了化成熟悉的波动方程，用恒等式把它分成两项。</p>
    <F display tex="\nabla\times(\nabla\times\mathbf H)=\nabla(\nabla\cdot\mathbf H)-\nabla^2\mathbf H"/>
    <details className="r2-proof">
      <summary>逐项展开双旋度，为什么有一个负号？</summary>
      <p>只算 x 分量就能看出规律。用 <F tex="\partial_x"/> 简记对 x 求偏导，先按旋度定义代入 y、z 分量。</p>
      <F display tex="\begin{aligned}[\nabla\times(\nabla\times\mathbf H)]_x &amp;=\partial_y(\partial_xH_y-\partial_yH_x)\\ &amp;\quad-\partial_z(\partial_zH_x-\partial_xH_z).\end{aligned}"/>
      <p>在场足够光滑处交换混合偏导的次序。为凑出散度，补入再减去 <F tex="\partial_x^2H_x"/>。</p>
      <F display tex="\begin{aligned}&amp;\partial_x(\partial_yH_y+\partial_zH_z)-(\partial_y^2+\partial_z^2)H_x\\ &amp;=\partial_x(\nabla\cdot\mathbf H)-(\partial_x^2+\partial_y^2+\partial_z^2)H_x.\end{aligned}"/>
      <p>循环交换 x、y、z 就得到其余两个分量。最后那个括号是拉普拉斯算子，在直角坐标中逐分量作用。</p>
    </details>
    <p>均匀介质中 <F tex="\mathbf B=\mu\mathbf H"/>，所以磁通连续性给出 <F tex="\nabla\cdot\mathbf H=0"/>。第一项消失。把余下各项移到两边，记 <F tex="k=\omega\sqrt{\mu\varepsilon}"/>，得到</p>
    <F display tex="(\nabla^2+k^2)\mathbf H=-\nabla\times\mathbf J" eqNum="2.1-1"/>
    <p>直接求磁场走得通。困难在右端。细线里的电流集中在很小的截面内，跨过截面边缘就迅速降为零。直接处理这种分布的空间导数，比处理电流本身麻烦得多。</p>
    <div className="r2-key"><strong>试着把求导留到最后</strong>
      <p>能否先求一个由 <F tex="\mathbf J"/> 直接驱动的量，把各段贡献加好，再在光滑的源外空间取旋度？</p>
    </div>

    <h3 id="r2-curl">2.1.3　怎样让磁场自动满足无散条件？</h3>
    <p>先把视线缩到空间中的一个点。散度问的是，围住它的小盒子每单位体积净流出多少。旋度问的是，绕它的小环每单位面积有多少环量，沿哪个法向最强。一个给出标量，另一个给出矢量。</p>
    <p>回忆恒等式 <F tex="\nabla\cdot(\nabla\times\mathbf A)\equiv0"/>。把一个闭合面分成许多小面，每条公共边都被相邻的两个面沿相反方向走过。按斯托克斯定理把各面上的旋度通量换成环量，这些边逐对抵消。</p>
    <p>反过来，在这里的全空间中，无散的磁感应强度可以表示成某个矢量场的旋度。把这个场叫作<strong>矢量磁位</strong>，也称磁矢势。</p>
    <div className="r2-key">
      <F display tex="\mathbf B=\nabla\times\mathbf A,\qquad\mathbf H=\frac{1}{\mu}\nabla\times\mathbf A" eqNum="2.1-2"/>
      <p>现在只要找到合适的 <F tex="\mathbf A"/>，由它算出的磁场就自动满足磁通连续性。</p>
    </div>
    <VectorLab/>
    <p>选择“矢量磁位”，图会转到 zx 面量旋度。先看环的上、下两侧哪一边的箭头长，再点“反转场方向”。旋度的哪个分量会变号？即使箭头全都平行，只要相邻箭头的长度不同，小环两侧的贡献就可能抵消不尽。令 <F tex="\mathbf A=\hat{\mathbf z} A_z"/>，直接按分量展开就有</p>
    <F display tex="\mathbf B=(\partial_y A_z)\hat{\mathbf x}-(\partial_x A_z)\hat{\mathbf y}"/>
    <p>例如在正 x 轴上，若 <F tex="A_z"/> 向外递减且沿 y 的斜率为零，磁场就指向正 y。这正是直导线周围环向磁场在该点的方向。</p>

    <details className="r2-proof">
      <summary>换一个角度，从直接求场的方程反推为什么选旋度</summary>
      <p>式（2.1-1）的右端恰好有一个旋度。均匀空间里，对足够光滑的场，拉普拉斯算子和旋度可以交换次序。把式（2.1-2）代入式（2.1-1），两边乘以常量 <F tex="\mu"/>。</p>
      <F display tex="\nabla\times\big[(\nabla^2+k^2)\mathbf A+\mu\mathbf J\big]=0"/>
      <p>这提示我们，如果能让括号为零，就能用原始电流驱动矢量位。可别把两边的旋度直接约掉，括号也可能是一个非零的梯度。下面就来找出这个梯度，看看能不能利用势的自由度把它消掉。</p>
    </details>
    <h3 id="r2-scalar">2.1.4　为什么还需要一个标量电位？</h3>
    <p>已经有了磁场的表示，接下来借法拉第定律找电场。把 <F tex="\mathbf B"/> 换成刚才的旋度，两边出现相同的运算，可以合并。</p>
    <F display tex="\begin{aligned}\nabla\times\mathbf E&amp;=-j\omega\nabla\times\mathbf A\\ \nabla\times(\mathbf E+j\omega\mathbf A)&amp;=0.\end{aligned}"/>
    <p>能直接把括号设成零吗？想想静电场。它的旋度为零，场本身却可以很强。在单连通区域，无旋场可以写成标量函数的梯度。沿用静电位的负号约定，记括号里的量为 <F tex="-\nabla\Phi"/>。</p>
    <F display tex="\mathbf E=-j\omega\mathbf A-\nabla\Phi" eqNum="2.1-3"/>
    <p>法拉第定律只规定了电场的旋度，单独用它无法确定这个梯度项。在选定规范之前应保留这个梯度项。若以后选择了 <F tex="\Phi=0"/>，电荷对电场散度的影响就由矢量磁位承担。</p>

    <h3 id="r2-gauge">2.1.5　为什么有权选择规范？</h3>
    <p>刚才有电场和磁场两个未知量，现在又引入了两个势。这样做真的省事吗？先把势放回带电流的那条方程，看看它们究竟在哪里相互牵连。</p>
    <F display tex="\frac1\mu\nabla\times(\nabla\times\mathbf A)=\mathbf J+j\omega\varepsilon(-j\omega\mathbf A-\nabla\Phi)"/>
    <p>两边乘 <F tex="\mu"/>，用刚才的双旋度恒等式。注意，<F tex="\mathbf B"/> 无散并不能推出 <F tex="\mathbf A"/> 也无散。此时必须把第一项留下。</p>
    <F display tex="\nabla(\nabla\cdot\mathbf A)-\nabla^2\mathbf A=\mu\mathbf J+k^2\mathbf A-j\omega\mu\varepsilon\nabla\Phi"/>
    <p>把两个梯度收在一起。由于 <F tex="\mu,\varepsilon"/> 为常数，可以移到梯度符号里面。</p>
    <div className="r2-key">
      <strong>两个势只在右端的括号里耦合</strong>
      <F display tex="(\nabla^2+k^2)\mathbf A=-\mu\mathbf J+\nabla\underbrace{(\nabla\cdot\mathbf A+j\omega\mu\varepsilon\Phi)}_{C}" eqNum="2.1-4"/>
      <p>如果能选一组势让 <F tex="C=0"/>，方程右边就只剩下已知电流。这样选会改变探针的读数吗？</p>
    </div>
    <p>先从磁场试起。给 <F tex="\mathbf A"/> 加上任意足够光滑的标量函数 <F tex="\chi"/> 的梯度，梯度的旋度恒为零，磁场不变。但电场的第一项多了 <F tex="-j\omega\nabla\chi"/>。为了抵消它，标量电位就要同时减去 <F tex="j\omega\chi"/>。</p>
    <F display tex="\mathbf A'=\mathbf A+\nabla\chi,\qquad\Phi'=\Phi-j\omega\chi" eqNum="2.1-5"/>
    <details className="r2-proof">
      <summary>把新势代回去，逐行验证两个场都不变</summary>
      <F display tex="\begin{aligned}\mathbf B'&amp;=\nabla\times(\mathbf A+\nabla\chi)\\ &amp;=\mathbf B+\underbrace{\nabla\times\nabla\chi}_{0}=\mathbf B.\end{aligned}"/>
      <p>混合偏导的次序可以交换，所以每个旋度分量都恰好抵消。再检查电场，空间梯度和常量 <F tex="j\omega"/> 也可交换。</p>
      <F display tex="\begin{aligned}\mathbf E'&amp;=-j\omega(\mathbf A+\nabla\chi)-\nabla(\Phi-j\omega\chi)\\ &amp;=\mathbf E-j\omega\nabla\chi+j\omega\nabla\chi=\mathbf E.\end{aligned}"/>
      <p>若只改矢量磁位而忘记改标量电位，第二行最后一项就缺了。那样通常会改变电场。</p>
    </details>
    <GaugeLab/>
    <p>同一组物理场允许多组势来表示。这份冗余叫作<strong>规范自由度</strong>。我们可以对势的表示附加一个条件，称为选取规范。这样做仍然要满足原来的物理场方程以及相应的边界条件。</p>

    <h3 id="r2-lorenz">2.1.6　有了自由度，为什么这样选？</h3>
    <p>回看式（2.1-4）。我们想消掉整个括号，于是要求选好后的势满足<strong>洛伦茨规范</strong>（Lorenz gauge）。下面省去新势的撇号。</p>
    <div className="r2-key">
      <F display tex="\nabla\cdot\mathbf A+j\omega\mu\varepsilon\Phi=0" eqNum="2.1-6"/>
      <F display tex="(\nabla^2+k^2)\mathbf A=-\mu\mathbf J" eqNum="2.1-7"/>
      <p>与式（2.1-1）并排看，左边是同样的算子，右边从电流的旋度变成了电流本身。求导这一步终于可以留到求出势之后。</p>
    </div>
    <details className="r2-proof">
      <summary>想让括号为零，真的能找到这样的规范函数吗？</summary>
      <p>设原先两势给出 <F tex="C=\nabla\cdot\mathbf A+j\omega\mu\varepsilon\Phi"/>。对变换后的矢量位取散度，多出 <F tex="\nabla^2\chi"/>。代入变换后的标量位，多出 <F tex="k^2\chi"/>。</p>
      <F display tex="\begin{aligned} C'&amp;=\nabla\cdot(\mathbf A+\nabla\chi)+j\omega\mu\varepsilon(\Phi-j\omega\chi)\\ &amp;=C+(\nabla^2+k^2)\chi.\end{aligned}"/>
      <p>只需在相容的边界条件下解 <F tex="(\nabla^2+k^2)\chi=-C"/>。这正是下一节要解的标量方程。条件 <F tex="C'=0"/> 本身还允许加上齐次方程的解。边界和初始条件会进一步限制这种剩余自由度。</p>
    </details>
    <details className="r2-proof">
      <summary>标量电位去哪了？从高斯定律求出它的方程</summary>
      <p>对电场表达式取散度。用高斯定律指定左端，再把洛伦茨规范中的散度代入右端。</p>
      <F display tex="\begin{aligned}\rho/\varepsilon&amp;=-j\omega\nabla\cdot\mathbf A-\nabla^2\Phi\\ &amp;=-k^2\Phi-\nabla^2\Phi.\end{aligned}"/>
      <F display tex="(\nabla^2+k^2)\Phi=-\rho/\varepsilon"/>
      <p>电荷驱动标量位，电流驱动矢量位。两者使用同一个波动算子。也可以由规范条件求 <F tex="\Phi=-(\nabla\cdot\mathbf A)/(j\omega\mu\varepsilon)"/>，电荷的作用仍包含在场中。</p>
    </details>
    <h4>换成库仑规范会怎样？</h4>
    <p>如果首先关心电荷与电位的关系，可以选<strong>库仑规范</strong> <F tex="\nabla\cdot\mathbf A=0"/>。高斯定律立即给出 <F tex="\nabla^2\Phi=-\rho/\varepsilon"/>，形式同静电学一样简洁。代价是矢量位方程中通常还留有 <F tex="j\omega\mu\varepsilon\nabla\Phi"/>。</p>
    <p>在时变问题中，库仑规范依然可用。它的标量位由同一时刻的电荷确定，矢量位的贡献会补偿这种表面上的瞬时效应。两种规范算出的可测场相同，信号仍以有限速度传播。还有其他选择，例如令标量位为零的时间规范。</p>
    <aside className="r2-aside">
      <b>选读　换一个惯性参考系，条件还成立吗？</b>
      <p>回到真空中的时域，洛伦茨规范为 <F tex="\nabla\cdot\mathbf A+c^{-2}\partial_t\Phi=0"/>。狭义相对论把 <F tex="(\Phi/c,\mathbf A)"/> 合成四维势。取 <F tex="x^0=ct"/>，这个条件就是四维散度 <F tex="\partial_\mu A^\mu=0"/>。换到另一个惯性系，按四矢量变换后的势仍满足同样形式的条件，这叫<strong>洛伦兹协变性</strong>。库仑规范只取空间散度，换系后一般需要再作规范变换。</p>
      <p>规范名称中的 Lorenz 与参考系变换中的 Lorentz 是两个人。这里先掌握解耦的好处即可。</p>
      <details><summary>想继续研究？可以这样问老师或大模型</summary>
        <p>请在真空中沿 x 轴做一次洛伦兹变换，把时间导数和空间导数都写出来。哪些交叉项在四维散度里抵消？只取三维散度时还剩什么？请区分换参考系与在同一参考系中换规范。</p>
        <p>核对答案时，留意四维坐标和四维势中各有一个光速因子。还可以对照 <a href="https://web.mit.edu/6.013_book/www/chapter12/12.1.html" target="_blank" rel="noopener noreferrer">MIT《电磁场与能量》第 12.1 节</a>的时域推导，或查阅<a href="https://www.damtp.cam.ac.uk/user/tong/qft/qfthtml/S6.html" target="_blank" rel="noopener noreferrer">剑桥大学 David Tong 讲义</a>中关于规范选择的讨论。</p>
      </details>
    </aside>
    <h4>回到短导线，我们现在只需先求一个分量</h4>
    <p>对于沿 z 的电流，洛伦茨规范下的三个直角坐标分量各自服从独立方程。若没有入射波，取自由空间出射解，只有 z 分量有源，先求出它就够了。导线换一个朝向，还能这样做吗？</p>
      <ChooseAxes/>
    <p>求出它之后，先用式（2.1-2）恢复磁场。探针在源外，那里 <F tex="\mathbf J=0"/>，再由安培–麦克斯韦方程得到 <F tex="\mathbf E=(\nabla\times\mathbf H)/(j\omega\varepsilon)"/>。若在源内使用这条路线，分子还要减去电流密度。</p>
      <p>三米外没有传导电流，探针却能测到场。别把最后一步用的“探针处没有电流”，误读成第一步的“整根导线上没有电流”。</p>
  </article>;
});

