import { useState } from 'react';
import { Formula } from '../../components/Formula.tsx';
import { RichText } from '../../components/RichText.tsx';

type Note = {
  question: string;
  start: string;
  steps: [reason: string, text: string, ...equations: string[]][];
  verify: string;
};

// Keep the live presets in the original derivation theater. These calculations
// use fixed examples so revisiting them never overwrites the reader's array.
const tex = String.raw;
const notes: Record<string, Note> = {
  D1: {
    question: '两根杆都能馈电了，为什么还要分别调幅和调相？',
    start: '4.4 的后杆没有接电源，电流比由自阻抗与互阻抗决定。现在把右杆接到第二路馈电上。把两杆实际电流的比值写成幅度比 a 和相位差 β，看看能否让右边最强、左边刚好为零。',
    steps: [
      ['先认清哪一路少走了路', '取左杆为 0 号，右杆为 1 号，间距 d。观察角从阵面法线向右为正，记 u = sin θ。观察点到左杆的距离为 r。用两段直角边算出右杆的距离，再用平方差消去根号。',
        tex`r_1^2=(ru-d)^2+r^2(1-u^2)`,
        tex`r-r_1=\frac{2rdu-d^2}{r+r_1}\simeq d\,u`],
      ['被略去的路程有多长', '把右杆距离与刚才的一阶估计分别平方再相减。右边只剩横向偏移的平方。再除以两者之和，就能估计误差。接近法线时误差最大，沿着阵轴看时误差为零。',
        tex`r_1^2-(r-d\,u)^2=d^2(1-u^2)`,
        tex`r_1-(r-d\,u)\simeq\frac{d^2\cos^2\theta}{2r}`],
      ['为什么相位前面是加号', '取时间因子 exp(jωt)，向外传播的波每走一段路就减去相应的相位。用右杆的场除以左杆的场，共同的传播相位消去。两杆同向、单元方向图相同，远场中距离比接近 1，且忽略的二阶程差远小于波长。',
        tex`\frac{E_1}{E_0}=a\,\mathrm{e}^{\mathrm{j}\beta}\frac{r}{r_1}\mathrm{e}^{\mathrm{j}k(r-r_1)}`,
        tex`\simeq a\,\mathrm{e}^{\mathrm{j}\psi},\qquad\psi=\beta+\frac{2\pi d}{\lambda}u`],
      ['先对齐右边的波峰', '让右杆在馈点处滞后四分之一周期。沿右方它少走四分之一波长，恰好追回这段时间。沿左方它还要多走这么远，两路相差半个周期。下面以左杆单独产生的场幅为 1。',
        tex`d=\lambda/4,\qquad\beta=-90^\circ`,
        tex`\begin{aligned}u=+1:\quad &\psi=0^\circ,& |AF|&=1+a\\u=-1:\quad &\psi=-180^\circ,& |AF|&=|1-a|\end{aligned}`],
      ['再查左边能不能彻底抵消', '把合场乘以自己的共轭，得到相对功率。相位可以让两支箭头反向，只有长度也相等，箭头才会回到起点。式子中的两项恰好分开了幅度不等和相位偏离反相的影响。',
        tex`\begin{aligned}|1+a\mathrm{e}^{\mathrm{j}\psi}|^2&=1+a^2+2a\cos\psi\\&=(1-a)^2+4a\cos^2(\psi/2)\end{aligned}`],
      ['把结果换成实验里的读数', '若右杆电流只有左杆的 80%，右侧场幅是 1.8，左侧还剩 0.2。把左侧功率与此时的右侧功率相比，就能消掉共同的参考场。用功率比取 10 倍常用对数，用场幅比取 20 倍。',
        tex`\frac{P_-}{P_+}=\left(\frac{0.2}{1.8}\right)^2=\frac{1}{81}`,
        tex`10\lg(1/81)\simeq-19.08\,\mathrm{dB}`],
    ],
    verify: '在 S1 先用两路等幅、间距 0.25λ，把 β 从 −90° 改到 +90°。归一化场幅 1 和 0 应当左右互换。若两路不等幅，再怎么调相，较长的箭头总会多出一截。实际馈电还要校准互耦引起的电流偏差。',
  },
  D2: {
    question: '阵因子已达到最大，为什么沿杆轴仍然收不到信号？',
    start: '把相同的半波振子沿 x 轴排成一列。每根杆在某一方向上能送来多少场，既取决于它的朝向，也取决于它到观察点的路程。',
    steps: [
      ['分清两个投影', '观察方向单位矢量在阵轴上的投影 u 决定程差。它在振子轴上的投影决定观察方向与杆轴的夹角 α。在 xz 面观察，沿 y 摆的振子始终横对观察者，沿 x 摆的振子会逐渐露出端面。',
        tex`u=\hat{\mathbf x}\cdot\hat{\mathbf r},\qquad \cos\alpha=\hat{\boldsymbol\ell}\cdot\hat{\mathbf r}`],
      ['把每根杆共有的部分提出去', '各杆同向、极化一致，忽略互耦对单元方向图的改变。按同一电流基准定义单元场，远场中还有共同的球面波因子。去掉这一因子后，先写分项，再提出相同的单元场。',
        tex`F=\sum_n I_n f_\mathrm{e}(\alpha)\,\mathrm{e}^{\mathrm{j}kx_nu}`,
        tex`=f_\mathrm{e}(\alpha)\underbrace{\sum_n I_n\,\mathrm{e}^{\mathrm{j}kx_nu}}_{AF(u)}`],
      ['处理杆端的 0 除以 0', '4.1 的细半波振子场幅在轴线上要取极限。α 很小时，用弧度展开余弦，分子按角度的平方变小，分母按一次方变小。',
        tex`\cos\!\left(\tfrac{\pi}{2}\cos\alpha\right)\simeq\sin\!\left(\tfrac{\pi\alpha^2}{4}\right)\simeq\tfrac{\pi\alpha^2}{4}`,
        tex`f_\mathrm{e}=\frac{\cos[(\pi/2)\cos\alpha]}{\sin\alpha}\simeq\frac{\pi\alpha}{4}\to0`],
    ],
    verify: '在 S2 选“单元零点抑制演示”，用线性刻度看 +90°。阵因子归一值为 1，单元场为 0。只把振子由沿 x 改成沿 y，保持 xz 切面，单元场和总场都回到 1。',
  },
  D3: {
    question: '分式的分子和分母同时为零，箭头究竟会指向哪里？',
    start: '看 S3 里首尾相接的 8 支箭头。把第一支放在实轴上，后面每支比前一支多转 ψ。先求合成箭头，再读它的长度。',
    steps: [
      ['让中间各项两两相消', '记 q 为相邻箭头的复数比。整条链乘 q 后，第一项恰好对上原来的第二项。相减只剩一头一尾。这时还没有做除法。',
        tex`\begin{aligned}S&=1+q+\cdots+q^{N-1}\\qS&=q+q^2+\cdots+q^N\\(1-q)S&=1-q^N\end{aligned}`],
      ['先把不能除的情形挑出来', '当 ψ 是整圈时，q 等于 1。直接看原式，N 个 1 相加得到 N。其余情况可以相除，把分子、分母分别写成两个相反角度的指数之差。',
        tex`1-\mathrm{e}^{\mathrm{j}t}=-2\mathrm{j}\,\mathrm{e}^{\mathrm{j}t/2}\sin(t/2)`,
        tex`S=\mathrm{e}^{\mathrm{j}(N-1)\psi/2}\frac{\sin(N\psi/2)}{\sin(\psi/2)}`],
      ['换参考只会旋转整条链', '把每一支箭头都反转同一个角度，使首尾两支关于实轴对称。共同的相位因子消去，剩下的实数可以为负，取模再除以 N 才得到图上的高度。',
        tex`\frac{|S|}{N}=\frac{|\sin(N\psi/2)|}{N|\sin(\psi/2)|}`],
    ],
    verify: '在 S3 选均匀加权、8 元。ψ = π/4 时，8 支箭头刚好合成正八边形，场幅为零。只改参考点，正八边形转动但仍闭合。再将 ψ 调回 0，归一化场幅应回到 1。',
  },
  D4: {
    question: '半功率宽度里的 0.886 从哪里来？',
    start: '取均匀等相位线阵。用 L = Nd 表示计算波束宽度的等效口径，相邻首末阵元中心之间的实际跨度是 (N−1)d。两者在小阵列中差别明显。',
    steps: [
      ['先找第一对零点', '令 x = Nψ/2。边射时 ψ = kd sin θ，所以 x 与观察方向的正弦成正比。离开主峰后分子第一次归零在 x = ±π。若相应角度在可见区，两个角度之差才是零点波束宽度。',
        tex`x=\pi(L/\lambda)\sin\theta`,
        tex`\mathrm{FNBW}=2\arcsin(\lambda/L)`],
      ['把功率减半换成场幅', '主瓣内 x 有限，N 足够大时分母近似为 x。由功率正比于场幅平方，半功率点的场幅还保留约 70.7%。在 0 与 π 之间求根。',
        tex`\frac{|AF|}{N}=\frac{|\sin x|}{N|\sin(x/N)|}\simeq\left|\frac{\sin x}{x}\right|`,
        tex`\sin x_h=x_h/\sqrt{2},\qquad x_h\simeq1.39156`],
      ['把单侧半宽换为双侧全宽', '两个半功率点分居法线两侧，要乘 2。口径远大于波长时，反正弦可以用自变量近似，结果以弧度计。',
        tex`\mathrm{HPBW}\simeq2\arcsin\!\frac{x_h\lambda}{\pi L}`,
        tex`\simeq\frac{2\times1.39156}{\pi}\frac{\lambda}{L}=0.886\,\frac{\lambda}{L}`],
      ['顺便查第一副瓣有多高', '在第一、第二零点之间求极值。对近似场求导后令分子为零，得到第一副瓣峰的位置。峰高换成分贝，得到大阵列的极限。',
        tex`\left(\frac{\sin x}{x}\right)'=\frac{x\cos x-\sin x}{x^2}`,
        tex`\tan x_1=x_1,\qquad x_1\simeq4.4934`,
        tex`20\lg|\sin(x_1)/x_1|\simeq-13.26\,\mathrm{dB}`],
    ],
    verify: '16 元、间距 0.5λ、均匀边射时，S3 上第一零点是 ψ = π/8，半功率点约在 ψ = 0.174 rad。换回观察角，用精确阵因子得到零点全宽约 14.36°、半功率全宽约 6.36°。两者不能混用。',
  },
  D5: {
    question: '主峰移到可见区外，端射方向性怎么反而提高了？',
    start: '把 S4 的普通端射和汉森–伍德亚德端射摆在一起。两种馈法都用 10 元、间距 0.25λ。先按相同的阵元电流算场，再按总辐射功率比较方向性。',
    steps: [
      ['用反算排除不存在的角度', '真实方向的 u 在 −1 到 1 之间。把相邻到达相位差反解为 u，只有落在这个范围内的峰才找得到对应的观察方向。这里 m 是任意整数。',
        tex`u=\frac{\psi-\beta}{kd},\qquad\beta-kd\le\psi\le\beta+kd`,
        tex`\psi=2\pi m\ \Rightarrow\ u_m=\frac{2\pi m-\beta}{kd}`],
      ['把普通端射往外再推一点', '普通端射选 β = −kd，窗口右端正好是 ψ = 0。再加一小段滞后 δ，右端变为 −δ。此时第零级峰需要 u 大于 1，沿 +90° 只能取到峰的侧面。',
        tex`\beta=-kd-\delta,\qquad u_0=1+\frac{\delta}{kd}`,
        tex`\frac{|AF(+90^\circ)|}{N}=\frac{|\sin(N\delta/2)|}{N|\sin(\delta/2)|}`],
      ['用球面平均值检查得失', '各向同性阵元的线阵绕阵轴对称，球面平均可以化为沿 u 的平均，详见 5.7。相同阵元电流下，端射场虽变弱，但只要平均功率下降得更多，方向性就会上升。',
        tex`D(+90^\circ)=\frac{2|AF(1)|^2}{\int_{-1}^1 |AF(u)|^2\,\mathrm{d}u}`],
      ['2.92 这个数怎样选', '令 t = −Nψ/2，右端对应 b = Nδ/2。长阵且另一端远离邻近副本时，主瓣功率近似为 g(t)。把积分上限延伸到无穷，按 b 搜索使下面比值最大的点，得 b 约为 1.46。有限阵仍应复算原积分。',
        tex`g(t)=\left(\frac{\sin t}{t}\right)^2,\qquad D\propto\frac{g(b)}{\int_b^\infty g(t)\,\mathrm{d}t}`,
        tex`\delta=2b/N\simeq2.92/N\quad(\mathrm{rad})`],
    ],
    verify: '在 S4 交替选“普通端射”和“汉森–伍德亚德”。后者的端射归一化场幅约为 0.683，按球面平均功率折算的方向性系数却由 10 增至约 17.96。若辐射效率也变了，还须另外比较增益。',
  },
  D6: {
    question: '为什么扫到 60°，同一条波束会变宽？',
    start: '用均匀线阵跟踪同一个目标。第一问是中心频率上该给多少相移，第二问是频率变了以后，目标还在不在半功率波束内。',
    steps: [
      ['用馈电滞后抵消路程优势', '向正角度扫描时，右边阵元的波少走一段路。在同一目标方向上让相邻两路到达时同相，便能求出所需相移。把它代回任意方向，剩下的只有两个方向正弦之差。',
        tex`u_0=\sin\theta_0,\quad kdu_0+\beta=0`,
        tex`\psi=kdu-kdu_0=kd(u-u_0)`],
      ['先在 u 轴找两边，再换回角度', '由 5.3 的半功率条件，令 h 为 u 轴上的半宽。平移不改变 h。只有两个端点都在可见区内，才能用反正弦求出完整的角宽。',
        tex`h\simeq0.443\,\lambda/(Nd),\qquad u_\pm=u_0\pm h`,
        tex`\mathrm{HPBW}\simeq\arcsin u_+-\arcsin u_-`],
      ['何时可以直接除以余弦', '窄波束内用切线近似正弦函数，左右两侧各占 h。靠近端射，余弦接近零，切线近似会失效，应回到两端点逐个判断。',
        tex`\Delta u\simeq\cos\theta_0\,\Delta\theta`,
        tex`\mathrm{HPBW}\simeq\frac{0.886\lambda}{Nd\cos\theta_0}`],
      ['固定相移与固定时延有什么区别', '相移器把馈电相位固定在中心频率对应的值。改频后，把新的波数代入同相条件，求新峰的位置。真时延则让相移随频率成比例变化，恰好抵消传播相位的变化。',
        tex`\frac{2\pi d}{c}(f\sin\theta-f_0\sin\theta_0)=0`,
        tex`\sin\theta=\frac{f_0}{f}\sin\theta_0,\qquad \tau=\frac{d\sin\theta_0}{c}`],
      ['直接算目标偏离峰顶有多远', '仍看原目标，令频率偏差为 Δf。固定移相时有残余相位。把它的绝对值限制在 5.3 算出的半功率相位内，即得单边相对带宽。法向扫描没有这种斜视限制。',
        tex`|\psi|=\frac{2\pi d}{c}|\Delta f\sin\theta_0|\lesssim\frac{2.783}{N}`,
        tex`\frac{|\Delta f|}{f_0}\lesssim\frac{0.443\lambda_0}{Nd\,|\sin\theta_0|}`],
    ],
    verify: '在 S5 选 16 元、半波长间距、均匀线阵。由法向扫到 60°，先看 u 轴，再看角度轴。精确阵因子给出的角宽约从 6.36° 变到 12.99°。直接除以余弦所得的两倍是窄波束估计。',
  },
  D7: {
    question: '间距只差 0.02λ，为什么会多出一个同样高的峰？',
    start: '让均匀线阵始终指向 +30°。每改一次间距，都要重新设置递进相位让目标保持同相。现在只问一件事，别的方向能否把每一对相邻阵元的波也同时对齐？',
    steps: [
      ['把“相同”放宽到可以相差整圈', '以第 0 个阵元为参考，记 ρ = d/λ。导向相位已经抵消了目标方向的传播相位。另一方向只要每相邻两路多出整数圈，第 n 路就多出 n 倍的整数圈，所有箭头仍然同向。',
        tex`\psi=2\pi\rho(u-u_0)=2\pi m,\qquad m\in\mathbb Z`,
        tex`u_m=u_0+\frac{m}{\rho},\qquad\mathrm{e}^{\mathrm{j}n2\pi m}=1`],
      ['先检查离可见区最近的副本', '从正角度向右扫描，最靠近可见区的是左边的第 −1 级。要连 −90° 端点都避开，它的 u 必须严格小于 −1。由于 ρ 为正，移项后再取倒数，不等号方向要翻转。',
        tex`u_0-1/\rho<-1\ \Rightarrow\ 1/\rho>1+u_0`,
        tex`\rho<\frac{1}{1+u_0}\quad(u_0\ge0)`],
      ['把一个角度的判断推广到整段扫描', '换到负角度，改查右边的第 +1 级。两种结果合起来取绝对值。若要覆盖对称扇区，最紧的条件出现在最大扫描角。跨频带还要用最短工作波长校核。',
        tex`\frac{d}{\lambda_{\min}}<\frac{1}{1+\sin\theta_{\max}}`,
        tex`\theta_{\max}=30^\circ\ \Rightarrow\ \rho<\tfrac23`],
      ['先算位置，再换回观察角', '目标的 u 为 0.5。第一种间距算出一个小于 −1 的数，没有对应角度。临界值恰好指向 −90°，第二种间距已能找到真实方向。用 0.667 替代精确边界会把它推到界内。',
        tex`\begin{aligned}\rho=0.66:\ &u_{-1}\simeq-1.0152\\\rho=2/3:\ &u_{-1}=-1\\\rho=0.68:\ &u_{-1}\simeq-0.9706\end{aligned}`,
        tex`\arcsin(-0.970588\ldots)\simeq-76.07^\circ`],
      ['为什么还没越界，左端已经很亮', '均匀加权的副本也有宽度。从副本峰走到靠近可见区的第一个零点，相邻相位要改变 2π/N。把这一步折算到 u 轴，要求连这个零点也不越过左边界。',
        tex`\Delta u=\frac{1}{N\rho},\qquad u_{-1}+\Delta u\le-1`,
        tex`\rho\le\frac{1-1/N}{1+u_0}\quad(u_0\ge0)`],
      ['为什么压副瓣的加权救不了栅瓣', '对等间距阵，任意一组复权值都要乘同样的整圈因子。把观察方向移动一个副本间距，每一项都保持原值。以阵心作参考时只差共同相位，幅度仍相等。真实单元方向图会进一步改变总场。',
        tex`\sum_n w_n\mathrm{e}^{\mathrm{j}2\pi n\rho(u+1/\rho)}=\sum_n w_n\mathrm{e}^{\mathrm{j}2\pi n\rho u}`],
    ],
    verify: '在 S4 设 12 元、+30°。间距 0.66λ 时，−90° 处归一化场幅约为 0.977。只将阵元数改为 10，场幅升至约 0.984，副本峰仍在同一位置。保持 10 元，把间距减至 0.60λ，−90° 刚好成为零点。再增至 0.68λ，约 −76.07° 处就能看到副本峰。',
  },
  D8: {
    question: '16 路场同相叠加，为什么方向性系数只有 16？',
    start: '先固定每个阵元的电流。等幅同相时，目标方向场幅变成单元的 16 倍，功率密度变成 256 倍。方向性还要把这个数除以全空间的平均功率密度倍数。',
    steps: [
      ['把球面分成一圈圈', '取阵轴为极轴，记与它的夹角为 α。各向同性阵元排在一条线上，绕轴转动不改变阵因子。令 u = cos α，与本章切面内的 sin θ 相同。先积完方位角，再将 α 换为 u，负号与积分上下限同时翻转。',
        tex`\mathrm{d}\Omega=2\pi\sin\alpha\,\mathrm{d}\alpha=-2\pi\,\mathrm{d}u`,
        tex`\overline P=\frac{1}{4\pi}\oint|AF|^2\,\mathrm{d}\Omega=\frac12\int_{-1}^1|AF(u)|^2\,\mathrm{d}u`],
      ['让每一对阵元单独参加平均', '复场乘上共轭场，指数中留下两阵元的位置差。令 q = k(xₘ − xₙ)。正负 u 的虚部互相抵消，实部的余弦积分可以直接求出。',
        tex`|AF|^2=\sum_{m,n}w_m w_n^*\,\mathrm{e}^{\mathrm{j}k(x_m-x_n)u}`,
        tex`\frac12\int_{-1}^1\mathrm{e}^{\mathrm{j}qu}\,\mathrm{d}u=\int_0^1\cos(qu)\,\mathrm{d}u=\frac{\sin q}{q}`],
      ['半波长间距为何特别简单', '同一阵元与自身配对时，q 为零，积分为 1。半波长间距使其他项的 q 都是 π 的非零整数倍，积分为零。于是平均功率只剩各项模方之和。这个结果并不排除某一方向上的干涉。',
        tex`\overline P=\sum_n|w_n|^2=\sum_n a_n^2`,
        tex`D(u_0)=\frac{(\sum_n a_n)^2}{\sum_n a_n^2}=N\eta_\mathrm{t}`],
      ['为什么幅度不等要付代价', '最后一式要求目标方向已经同相。把每一路幅度拆成平均值与偏差。固定幅度之和时，偏差的平方都要计入分母，只有各路等幅时才能达到上限 N。',
        tex`\sum_n a_n^2=N\bar a^2+\sum_n(a_n-\bar a)^2`,
        tex`D=\frac{N}{1+\sum_n(a_n-\bar a)^2/(N\bar a^2)}`],
    ],
    verify: 'S5 取 16 元、半波长、各向同性、均匀线阵。等幅时 D = 256/16 = 16，即 12.04 dBi。由 0° 扫至 60°，角宽增加而 D 不变。换为定向单元或改变间距后，需要重新做功率积分。',
  },
  D9: {
    question: '给定 −30 dB 的副瓣要求，怎样算出每一路电流？',
    start: '取 8 元均匀间距线阵，按阵心对称分配实幅度。希望在主瓣两侧把最高副瓣都压到 −30 dB，先规定想要的曲线，再倒推 8 路幅度。',
    steps: [
      ['把对称阵元配成对', '阵心两侧等距的两路相位互为相反数。把指数相加得到余弦。令 t = ψ/2，8 元时恰好只含 1、3、5、7 倍角，7 次奇多项式可以表示这种组合。',
        tex`S=2\sum_{r=0}^3 a_{3-r}\cos[(2r+1)t]`,
        tex`\cos(mt)=T_m(\cos t)`],
      ['把分贝指标换成正的场幅比', '副瓣电平记为负数。要求主瓣与副瓣的场幅比为 R，就把指定电平取负后除以 20 作指数。令主瓣中心对应 x₀，副瓣区限制在切比雪夫多项式的等波纹区间。',
        tex`R=10^{-(-30)/20}\simeq31.623`,
        tex`S(\psi)=T_7(x_0\cos(\psi/2)),\qquad T_7(x_0)=R`],
      ['把峰值条件解成横轴缩放量', 'x₀ 大于 1 时，用双曲余弦表达多项式。先求反双曲余弦，再除以次数 7，就能反解 x₀。若要把副瓣压得更低，x₀ 会更大，第一个零点也会离中心更远。',
        tex`7\operatorname{arcosh}x_0=\operatorname{arcosh}R`,
        tex`x_0=\cosh\!\left(\frac{\operatorname{arcosh}R}{7}\right)\simeq1.18066`,
        tex`\cos(\psi_1/2)=\frac{\cos(\pi/14)}{x_0}`],
      ['从曲线反解电流', '沿一个周期等间隔取 8 点。要取出第 n 路，就给各点补上该路的反相位再平均。其余各路的相位差是整圈的非零整数倍均分成 8 份，按 5.3 的求和恰好抵消。对称性使结果为实数。',
        tex`\psi_k=\frac{2\pi k}{8},\qquad m_n=n-\frac72`,
        tex`a_n=\frac18\sum_{k=0}^7 S(\psi_k)\cos(m_n\psi_k)`],
    ],
    verify: '在 S6 将阵元数调为 8，选择道尔夫–切比雪夫加权，目标副瓣为 −30 dB。按最高幅度为 1，从左端到中间应读到约 0.262、0.519、0.812、1。改为两端归一，只需把这四个数同除以 0.262。',
  },
  D10: {
    question: '同样扫到 60°，错开半行为什么能少装一些阵元？',
    start: '现在观察方向有两个投影。记 u = sin θ cos φ、v = sin θ sin φ。两个投影的平方和是观察角正弦的平方，所以所有可见方向都落在单位圆盘内。',
    steps: [
      ['先认出两个线阵', '平面上每个阵元的程差来自 x、y 两个投影。若矩形阵权值能分为列权与行权的乘积，先对列、再对行求和，便得到两个线阵因子。若各点权值独立，仍要做二重求和。',
        tex`AF=\sum_{m,n}a_m b_n\,\mathrm{e}^{\mathrm{j}k(x_m u+y_n v)}`,
        tex`=\left(\sum_m a_m\mathrm{e}^{\mathrm{j}kx_m u}\right)\left(\sum_n b_n\mathrm{e}^{\mathrm{j}ky_n v}\right)`],
      ['沿相邻两条边各走一步', '设最近邻距离为 s。副本与主瓣之间相差 Δu、Δv，沿每条栅格边多走的投影必须都是整波长。正方形的两条边互相垂直，最近副本离中心 λ/s。等边三角形的第二条边与第一条成 60°。',
        tex`s\Delta u=p\lambda,\qquad p,q\in\mathbb Z`,
        tex`\tfrac{s}{2}\Delta u+\tfrac{\sqrt3 s}{2}\Delta v=q\lambda`,
        tex`(\Delta u,\Delta v)=\frac{\lambda}{s}\left(p,\frac{2q-p}{\sqrt3}\right)`],
      ['找最近的一个副本', '排除原点。上式取整数对 (1,0)、(0,1)、(1,1) 及其相反数，得到六个等距近邻。若主瓣可以向任何方位扫描，副本中心也会在同样大小的圆盘内移动。两圆要始终分开，圆心距离必须大于半径之和。',
        tex`r_\mathrm{tri}=\frac{2\lambda}{\sqrt3\,s},\qquad r_\mathrm{min}>1+\sin\theta_{\max}`],
      ['把间距换成阵元数', '按各自的间距上限估算，大阵面上每点所占面积等于相邻两条边围成的平行四边形面积。三角栅格的行距还要乘 sin 60°。忽略边缘截断，阵元数之比等于面积之比的倒数。',
        tex`\frac{N_\mathrm{tri}}{N_\mathrm{sq}}\simeq\frac{s_\mathrm{sq}^2}{s_\mathrm{tri}^2\sin60^\circ}=\frac{\sqrt3}{2}`],
    ],
    verify: '在 S7 取最大扫描角 60°，近邻间距统一设成 0.58λ。正方栅格的临界间距约为 0.536λ，等边三角栅格约为 0.619λ。只有后者能覆盖整个扫描锥。约省 13.4% 的估计要在两种排法各自接近上限时比较。',
  },
  D11: {
    question: '为什么 5° 的小误差足以淹没很深的零点？',
    start: '先看理想阵列恰好相消的方向。原场为零，任何剩余场都来自误差。为了估算多次试验的平均结果，假设各路误差彼此独立，均值为零，且各路的误差方差相同。',
    steps: [
      ['把分贝和度换成可以相加的量', '线性幅度乘上 1 + δ 后，对应的分贝变化为 20 lg(1 + δ)。在零附近取切线，得到小幅度偏差的换算式。相位参与指数展开，要先化为弧度。',
        tex`\sigma_a\simeq0.5\frac{\ln 10}{20}=0.0576`,
        tex`\sigma_\phi=5\pi/180\simeq0.0873`],
      ['保留一阶误差场', '把每一路理想电流和传播相位合记为 bₙ。相位误差很小时，忽略幅相误差的乘积和更高次项。余下两项互相正交，一项沿原箭头，一项与它垂直。',
        tex`(1+\delta_n)\mathrm{e}^{\mathrm{j}\phi_n}\simeq1+\delta_n+\mathrm{j}\phi_n`,
        tex`\Delta AF\simeq\sum_n b_n(\delta_n+\mathrm{j}\phi_n)`],
      ['先平方再求平均', '若先平均复场，正负误差会相消。求平均功率要把误差场乘以它的共轭。不同路之间的交叉项均值为零，同一路留下幅度与相位方差之和，传播相位也随之消去。',
        tex`\mathbb E|\Delta AF|^2\simeq(\sigma_a^2+\sigma_\phi^2)\sum_n a_n^2`],
      ['除以理想主瓣功率', '用 5.7 的锥削效率代换平方和。以 64 元、−40 dB 泰勒加权、近等高副瓣参数为 6 的例子计算，得到单独由随机误差产生的平均功率底。',
        tex`B=\frac{\mathbb E|\Delta AF|^2}{(\sum_n a_n)^2}\simeq\frac{\sigma_a^2+\sigma_\phi^2}{N\eta_\mathrm{t}}`,
        tex`10\lg\frac{0.0576^2+0.0873^2}{64\times0.767}\simeq-36.5\,\mathrm{dB}`],
    ],
    verify: '在 S8 的“随机误差与失效”页点几次“换一组”。单条曲线的最高副瓣会起伏，−36.5 dB 描述的是多次试验的平均误差功率。理想副瓣不为零时还要在线性功率上加回它。若误差呈周期性，交叉项可能保留下来。',
  },
  D12: {
    question: '怎样只减掉干扰方向的场？目标方向要损失多少？',
    start: '从一副已经对准目标的阵列出发。若想让某个方向安静下来，最直接的办法是另外产生一组场，恰好抵消那里的原场。要避免扰动整个方向图，先试着让各路电流的改动尽可能小。',
    steps: [
      ['先算干扰方向还剩多少场', '原来的 N 个复电流排成列向量 w_q。对第 i 个干扰方向，把各路的传播相位排成一行。行乘列，正好就是把各阵元的场相加。这里沿用发射场的正指数，行向量只转置，不再取共轭。',
        tex`u_i=\sin\theta_i,\qquad s_{i,n}=\mathrm{e}^{\mathrm{j}kx_nu_i}`,
        tex`b_i=\mathbf s_i^\mathsf{T}\mathbf w_q=\sum_n w_{q,n}\mathrm{e}^{\mathrm{j}kx_nu_i}`],
      ['只有一个方向时，怎样最高效地抵消', '设原场为 b。为了让 N 路修正电流到达那里后同相，每路先乘上传播相位的共轭。到达时正负相位相消，每路分担 b/N。从原电流里减去这组电流即可。',
        tex`\Delta w_n=\frac{b}{N}\,\mathrm{e}^{-\mathrm{j}kx_nu_i}`,
        tex`AF_{\mathrm{new}}(u_i)=b-\sum_n\Delta w_n\mathrm{e}^{\mathrm{j}kx_nu_i}=b-b=0`],
      ['为什么多个方向要一起解', '按上一步消去第二个方向时，那组修正电流通常也会向第一个方向辐射。把 K 个传播行叠成矩阵 A。若从原权值减去 Δw，要同时抵消 K 个原场，修正量必须满足下面的方程。',
        tex`\mathbf b=A\mathbf w_q,\qquad A\Delta\mathbf w=\mathbf b`],
      ['为何修正量要用共轭转置', '把每一个方向的反相传播列作为基底，试令修正量为这些列的线性组合。上标 H 表示转置并取共轭。代入约束，未知数就从 N 路电流缩减为 K 个组合系数。若这些行线性无关，便可解出系数。',
        tex`\Delta\mathbf w=A^\mathsf{H}\mathbf y,\qquad (AA^\mathsf{H})\mathbf y=A\mathbf w_q`,
        tex`\mathbf w=\mathbf w_q-A^\mathsf{H}(AA^\mathsf{H})^{-1}A\mathbf w_q`],
      ['怎样证明这次改动最小', '另一种可行修正与它相差 z。两种修正都产生同一个场，所以差值在所有受约束方向的场都为零。下面的内积因此为零，按勾股关系，多加这一部分只会增大改动量。',
        tex`Az=0,\qquad (A^\mathsf{H}\mathbf y)^\mathsf{H}z=\mathbf y^\mathsf{H}Az=0`,
        tex`\|\Delta\mathbf w+z\|^2=\|\Delta\mathbf w\|^2+\|z\|^2`],
      ['还剩几个可用的自由度', 'K 个独立零点留下 N−K 个复自由度。还要保留非零目标响应，至少要留一个，且目标传播行不能由这 K 行合成。目标与干扰若互为栅瓣副本，两个方向就分不开。把零点挤得过近还会让求解对误差格外敏感。'],
      ['把改动换算成目标方向的代价', '取半波长等幅线阵，目标为 0°，原权值全为 1。记干扰方向原有的归一化场幅为 γ。投影扣掉的电流模方之和为 Nγ²。目标原来有 N 路同相，同样要减去 Nγ²。用 5.7 的半波长公式，场幅平方除以电流模方和得到目标方向性。',
        tex`\gamma=\frac{|b|}{N}=\frac{|\sin(N\pi u_i/2)|}{N|\sin(\pi u_i/2)|}`,
        tex`\|\Delta\mathbf w\|^2=N\gamma^2,\qquad\|\mathbf w\|^2=N(1-\gamma^2)`,
        tex`AF_{\mathrm{new}}(0)=N-\frac{b\,b^*}{N}=N(1-\gamma^2)`,
        tex`\frac{D_{\mathrm{new}}(0)}{D_{\mathrm{old}}(0)}=1-\gamma^2\quad(\gamma<1)`],
      ['把零点从 20° 移到 2°', '用 16 个理想阵元。20° 处原本就很弱，只需扣掉少量电流。2° 处原本属于主瓣，扣掉的部分也正是向目标贡献很大的那一部分。下列数值都按相同总辐射功率比较。',
        tex`\begin{aligned}20^\circ:\ \gamma&\simeq0.0900,&\Delta D(0)&\simeq-0.035\,\mathrm{dB}\\2^\circ:\ \gamma&\simeq0.8771,&\Delta D(0)&\simeq-6.37\,\mathrm{dB}\end{aligned}`],
    ],
    verify: '在 S5 按上面的条件先关掉误差，放一个 20° 零陷，再把它移到 2°。第二次峰位偏到约 −3.18°，峰值方向性只降约 1.36 dB。回到 0° 读相对峰值的电平，再与峰值方向性相加，才得到目标方向性。理想零点处的有限图线深度还会受采样和显示下限影响。',
  },
  D13: {
    question: '一个零点，在天线、滤波器和光栅上各读成什么？',
    start: '取三个系数 1、−√2、1。先不用任何单位找出它们恰好相消的条件，再把这个条件放回三个实验，分别读方向、频率和衍射角。',
    steps: [
      ['把中间一项作为相位参考', '先提取共同相位。两端的相量互为共轭，只留下实部之和。要让结果为零，解一个余弦方程就够了。',
        tex`\begin{aligned}S(\psi)&=1-\sqrt2\,\mathrm{e}^{\mathrm{j}\psi}+\mathrm{e}^{2\mathrm{j}\psi}\\&=\mathrm{e}^{\mathrm{j}\psi}(2\cos\psi-\sqrt2)\end{aligned}`,
        tex`S=0\ \Rightarrow\ \psi=2\pi m\pm\pi/4`],
      ['阵列沿空间走一步', '取半波长间距，附加递进相位为零。阵元中间那项的负号由反相馈电实现。把一个周期内的两个零点换成方向，检查它们是否在可见区。',
        tex`\psi=\pi\sin\theta\ \Rightarrow\ \sin\theta=\pm1/4`,
        tex`\theta\simeq\pm14.48^\circ`],
      ['滤波器沿时间退一个样本', '输入一个复正弦，采样周期为 T。过去第 n 个样本比现在少转了 n 个相位步长。提出共同的当前输入后，留下同一个求和，但相位步长是负的。',
        tex`\frac{x[m-n]}{x[m]}=\mathrm{e}^{-\mathrm{j}2\pi f nT}`,
        tex`\psi=-2\pi fT\ \Rightarrow\ f=\pm f_\mathrm{s}/8,\quad f_\mathrm{s}=1/T`],
      ['光栅还要扣掉入射相位', '用正负号一致的入射角与出射角，相邻缝的入射相位差和出射相位差相减。要复现这组三项系数，中央缝需要额外的 π 相移和相应的幅度比。普通等透过率光栅可用整圈条件找衍射级次。',
        tex`\psi=\frac{2\pi d}{\lambda}(\sin\theta-\sin\theta_\mathrm{i})`,
        tex`\psi=2\pi m\ \Rightarrow\ d(\sin\theta_m-\sin\theta_\mathrm{i})=m\lambda`],
    ],
    verify: '在 S10 选择“三项陷波”，让 d/λ = 0.5、线性相位为 0、波长比为 1。标出 ±14.48° 和 ±0.125 倍采样频率。只增大间距比，观察哪个零点仍留在原来的横坐标上。',
  },
};

export function DerivationNotes({ id, initiallyOpen = false }: { id: string; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  if (!Object.hasOwn(notes, id)) return null;
  const note = notes[id];

  return (
    <details
      className="ch05-derivation-notes"
      data-no-math="true"
      open={open}
      onToggle={event => setOpen(event.currentTarget.open)}
    >
      <summary><span>详细推导</span>{note.question}</summary>
      {open && (
        <div className="ch05-derivation-content">
          <p><RichText text={note.start} /></p>
          {note.steps.map(([reason, text, ...equations]) => (
            <div key={reason}>
              <h4>{reason}</h4>
              <p><RichText text={text} /></p>
              {equations.map(equation => (
                <Formula key={equation} display copyable={false} tex={equation} />
              ))}
            </div>
          ))}
          <p className="ch05-derivation-check"><RichText text={note.verify} /></p>
          <button
            type="button"
            onClick={event => {
              const summary = event.currentTarget.closest('details')?.querySelector('summary');
              setOpen(false);
              summary?.focus({ preventScroll: true });
              summary?.scrollIntoView({ block: 'nearest' });
            }}
          >收起详细推导</button>
        </div>
      )}
    </details>
  );
}
