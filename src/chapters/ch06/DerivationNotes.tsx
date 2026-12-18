import { useState } from 'react';
import { Formula } from '../../components/Formula.tsx';
import { RichText } from '../../components/RichText.tsx';

if (typeof document !== 'undefined') void import('./derivationNotes.css');

type Note = {
  question: string;
  start: string;
  steps: [reason: string, text: string, ...equations: string[]][];
  keyStep: number;
  verify: string;
};

// Fixed worked examples let readers check a prediction without editing their shared design.
const tex = String.raw;
const notes: Record<string, Note> = {
  D1: {
    question: '只知道开口上的电场，为什么就能算出前方的波？',
    start: '先想一个具体任务。在无限大理想导体平板上开一个窗口，电磁波从下方照来。已知开口处的切向电场，能否撤去平板和后面的装置，仍让上半空间的接收天线读到原来的信号？',
    keyStep: 3,
    steps: [
      ['先决定保留哪一侧的场', '用闭合面 S 围住所有真实源，法线从内部指向外部。保留原来的外场，把内场指定为零。这样做会让切向场在面上突然跳变。面电流和面磁流恰好维持这种跳变，外部的场就仍满足原来的方程、边界条件和向外辐射条件。由唯一性定理，外场保持不变。',
        tex`\hat{\boldsymbol n}\colon\ \text{内}\ \longrightarrow\ \text{外}`,
        tex`\boldsymbol E_{\rm in}=\boldsymbol H_{\rm in}=0`],
      ['用一个小回路量出跳变', '让矩形回路跨过 S，沿面两条长边方向相反。把短边压到零，穿过小回路的有限体电流和位移电流都趋于零，面电流仍有贡献。由安培环路定律得到第一式。按法拉第定律把等效磁流记在负号一侧，得到第二式。',
        tex`\boldsymbol J_s=\hat{\boldsymbol n}\times(\boldsymbol H_{\rm out}-\boldsymbol H_{\rm in})`,
        tex`\boldsymbol M_s=-\hat{\boldsymbol n}\times(\boldsymbol E_{\rm out}-\boldsymbol E_{\rm in})`],
      ['让镜像替我们处理整块金属板', '内侧已是零场，可以填入理想导体。对平面上方求解时，用镜像去掉导体。切向电流与反向镜像抵消，切向磁流与同向镜像叠加。金属表面切向电场为零，所以只剩窗口上的两倍磁流。这里的磁流是等效量。',
        tex`\boldsymbol J_{\rm eq}=\boldsymbol J_s-\boldsymbol J_s=0`,
        tex`\boldsymbol M_{\rm eq}=-2\hat{\boldsymbol n}\times\boldsymbol E_a`],
      ['先用右手判断极化，再算大小', '若法线向上取 z，开口电场沿 y，叉乘先得到负 x，再乘负号。沿正 z 观察，磁流的远区电场方向由观察方向叉乘磁流给出，又回到 y 方向。',
        tex`\boldsymbol M_{\rm eq}=2E_a\hat{\boldsymbol x}`,
        tex`\hat{\boldsymbol z}\times\boldsymbol M_{\rm eq}=2E_a\hat{\boldsymbol y}`],
      ['把每一小块的贡献加起来', '采用时间因子 exp(jωt)。第二章电流元的远场作电磁对偶后，每块磁流都带有相同形式的传播因子。沿轴向且在远区时，各块到观察点的路程近似相等，可将该因子提出积分。镜像的 2 就这样把分母的 4π 变成了 2π。',
        tex`\mathrm{d}\boldsymbol E\simeq\frac{jk\,e^{-jkR}}{4\pi R}\hat{\boldsymbol R}\times\boldsymbol M_{\rm eq}\,\mathrm{d}S`,
        tex`E_y(0)\simeq\frac{jk\,e^{-jkr}}{2\pi r}\iint_A E_a\,\mathrm{d}S`],
    ],
    verify: '回到 S1 的“全部同相”，沿法线追踪一排波峰。波峰同时到达，对应最后一式中的同相叠加。若换成有限金属板，边缘还会绕射，不能把“两倍”直接套在任意闭合面上。',
  },
  D2: {
    question: '阵列求和怎样变成口面积分，又怎样给出有效面积？',
    start: '把第五章的一排振子换成一列列连续辐射的窄条。条带变窄、条数加倍，整个开口的面积和照明都没变，轴向电场也应保持不变。这个要求决定了求和式里少不了哪一项。',
    keyStep: 3,
    steps: [
      ['每块先乘自己的面积', '在平面上划小格，格内的复电场同时记录幅度和相位。等效磁流密度要乘面积才是这一格的贡献。把一格平分，两份权重之和恰好等于原权重。',
        tex`w_m\simeq E_a(x_m,y_m)\,\Delta S_m`],
      ['路程差决定指数的正负号', '从口面法线量 θ，方位角 φ 从 x 轴量起。观察点到口心的距离为 r。记小格沿观察方向的投影为 q，到口心的距离为 ρ。把距离公式按 1/r 展开，朝观察者靠近的一格少走了 q。',
        tex`u=\sin\theta\cos\varphi,\quad v=\sin\theta\sin\varphi`,
        tex`q=xu+yv,\qquad \rho^2=x^2+y^2`,
        tex`\begin{aligned}R&=\sqrt{r^2-2rq+\rho^2}\\&\simeq r-q+\frac{\rho^2-q^2}{2r}\end{aligned}`,
        tex`\frac{e^{-jkR}}{R}\simeq\frac{e^{-jkr}}r\,e^{+jkq}`],
      ['保留相对相位，令网格趋于零', '远区内二次路差引起的相位很小，分母可用 r 代替。去掉共同传播因子与极化方向因子，只有每格提前的相位留在求和号内。令最大网格尺寸趋于零，得到取正指数的二维傅里叶积分。',
        tex`f_N=\sum_m E_a(x_m,y_m)e^{jkq_m}\Delta S_m`,
        tex`f(u,v)=\iint_A E_a(x,y)e^{jk(xu+yv)}\,\mathrm{d}S`,
        tex`u^2+v^2=\sin^2\theta\le 1`],
      ['看出第五章的两个操作', '沿 x 加入线性相位，就把两个指数里的 x 项合并。若把口径沿 x 拉宽 α 倍，用 x 除以 α 作新积分变量。前者平移图样，后者让相同的零点出现在更小的方向余弦处。圆外的谱点没有对应的实传播方向。',
        tex`E_a\,e^{-jkxu_0}\ \longrightarrow\ f(u-u_0,v)`,
        tex`E_a(x/\alpha,y)\ \longrightarrow\ \alpha f(\alpha u,v)`],
      ['把场的和与功率的和分开', '回到正前方，指数为 1。用峰值相量计算时间平均功率，轴向辐射强度是远区功率密度乘距离平方。对于电尺寸大、向前辐射、口面上近似为局部平面波的开口，把口面上各格流过的功率相加，得到总辐射功率。',
        tex`U(0)=\frac{r^2|E_y(0)|^2}{2\eta_0}\simeq\frac{|f(0,0)|^2}{2\eta_0\lambda^2}`,
        tex`P_{\rm rad}\simeq\frac{1}{2\eta_0}\iint_A |E_a|^2\,\mathrm{d}S`],
      ['从方向性读出一块面积', '用第三章的定义，轴向强度除以全向平均强度，波阻抗和常数 2 同时消去。右端的分式量纲是平方米。用柯西不等式比较口径场和常数 1，只有等幅、同相时这块面积才达到几何面积 A。',
        tex`D(0)=\frac{4\pi U(0)}{P_{\rm rad}}\simeq\frac{4\pi}{\lambda^2}\frac{|\iint_A E_a\,\mathrm{d}S|^2}{\iint_A|E_a|^2\,\mathrm{d}S}`,
        tex`\left|\iint_A E_a\,\mathrm{d}S\right|^2\le A\iint_A|E_a|^2\,\mathrm{d}S`],
      ['再把增益换成接收能力', '把电场写成幅度 B 乘相位因子。在分式中同乘同除幅度积分的平方，分出照射不均与相位不齐两项。极化对准、共轭匹配时，用增益求有效面积。这里先忽略溢漏和遮挡，有损耗时还要乘辐射效率。若把复场直接代入照射效率式，就已计入相位，不能再乘一次相位效率。',
        tex`\eta_t=\frac{(\iint_A B\,\mathrm{d}S)^2}{A\iint_A B^2\,\mathrm{d}S},\quad
             \eta_{\rm ph}=\frac{|f(0,0)|^2}{(\iint_A B\,\mathrm{d}S)^2}`,
        tex`G(0)=\eta_{\rm rad}D(0)`,
        tex`A_e(0)=\frac{\lambda^2G(0)}{4\pi}\simeq A\,\eta_t\eta_{\rm ph}\eta_{\rm rad}`],
    ],
    verify: '在 S2 把均匀口面的右半边转过 180°。总功率近似不变，轴向两半恰好抵消。看正前方的读数，别把移到别处的峰值当成轴向值。第四章八木天线也可由增益求有效面积，但它没有这里假设的连续开口，不能拿金属杆的投影代入 A。',
  },
  D3: {
    question: '为什么只有宽度决定这一刀的零点？压低边缘又会怎样？',
    start: '沿用宽 4λ、高 2λ 的矩形口径。先沿水平方向看，口面上同一竖列的点没有额外路程差。于是整列可以合成一个相量，只需追踪不同列之间的转角。',
    keyStep: 3,
    steps: [
      ['把矩形拆成两条线', '设宽 a 沿 x，高 b 沿 y，原点放在口心。均匀照明时，积分区域和复指数都能按两个坐标分开。每个一维积分除以本边长度，使轴向值为 1。',
        tex`I_a(u)=\frac1a\int_{-a/2}^{a/2} e^{jkxu}\,\mathrm{d}x`,
        tex`\frac{f(u,v)}{E_0 ab}=I_a(u)I_b(v)`],
      ['相反位置的虚部抵消', '将上下限代入原函数。正负指数之差变成两倍虚数单位乘正弦。这里 sinc 的自变量直接用弧度表示。令 u 趋于零，分子和分母同阶趋零，比值趋于 1。',
        tex`X=\frac{kau}{2}=\frac{\pi au}{\lambda}`,
        tex`I_a=\frac{e^{jX}-e^{-jX}}{2jX}=\frac{\sin X}{X}`,
        tex`\frac{f}{E_0ab}=\operatorname{sinc}X\,\operatorname{sinc}\!\left(\frac{\pi bv}{\lambda}\right)`],
      ['找到相量恰好绕一圈的位置', '水平切面上 v 为零，竖直方向只贡献公因子。第一处完全相消对应 X 等于 π，此时两边的路程差恰好一个波长。只要换成竖直切面，决定零点的就变成高度 b。',
        tex`u_1=\lambda/a,\qquad \theta_1=\arcsin(\lambda/a)`,
        tex`a=4\lambda\ \Rightarrow\ \theta_1\simeq14.48^\circ`],
      ['区分单侧零点和半功率全宽', '功率与场幅平方成正比，所以解主瓣内场幅降到峰值的 1/√2 的位置。再把两侧夹角相加。只有小角度时才可以把反正弦换成自变量。若第一零点超出可见区，就不会出现对应的实角度。',
        tex`\frac{\sin X_h}{X_h}=\frac1{\sqrt2}\ \Rightarrow\ X_h\simeq1.39156`,
        tex`\begin{aligned}\mathrm{HPBW}&=2\arcsin\!\left(\frac{X_h\lambda}{\pi a}\right)\\&\simeq0.886\,\frac{\lambda}{a}\ \mathrm{rad}\end{aligned}`],
      ['用两次平移求出余弦照明的图样', '把 TE₁₀ 主模的横向余弦拆成两个复指数，各自给均匀口径加上相反的线性相位。记 p 为横向总路差的波长数，记 S 为均匀图样。两项相加后除以它们在正前方 u = 0 时的和。',
        tex`\cos\frac{\pi x}a=\frac{e^{j\pi x/a}+e^{-j\pi x/a}}2`,
        tex`p=au/\lambda,\quad S(p)=\frac{\sin(\pi p)}{\pi p}`,
        tex`\begin{aligned}C(p)&=\frac{S(p+\tfrac12)+S(p-\tfrac12)}{2S(\tfrac12)}\\&=\frac{\cos(\pi p)}{1-4p^2}\end{aligned}`],
      ['别把分母为零的位置当作零点', '回到两项相加的式子，p 为 1/2 时仍有一项完整保留。第一个正零点移到 p 为 3/2。主瓣变宽还伴随轴向效率下降。由余弦及其平方在全宽上的平均值，可直接算出照射效率。',
        tex`C(\tfrac12)=\frac\pi4,\quad C(1)=\frac13,\quad C(\tfrac32)=0`,
        tex`\eta_t=\frac{(2/\pi)^2}{1/2}=\frac8{\pi^2}\simeq0.811`],
      ['用同一基准量第一副瓣', '均匀口径对 sinc 求导，首个副瓣极值满足下面的方程。在余弦图样上同样找第一、第二零点之间的极大幅值。各自相对本图主瓣，场幅比取 20 倍常用对数。',
        tex`X\cos X-\sin X=0,\quad X\simeq4.4934`,
        tex`20\lg|I_a|\simeq-13.26\ \mathrm{dB}`,
        tex`20\lg|C(1.889)|\simeq-23.0\ \mathrm{dB}`],
    ],
    verify: '在 S2 固定宽度 4λ，将均匀照明换成余弦照明。原先 14.48° 处的零点现在还剩主瓣场幅的 1/3，新的零点约在 22.02°。再只改高度，看水平归一化切面是否保持原样。',
  },
  D4: {
    question: '圆口径为什么会出现一圈圈暗环？边缘变暗的代价有多大？',
    start: '把矩形口径剪成圆，竖条就有长有短了。若照明只随半径变化，沿圆环分组更方便。这里先对一个环求和，再把不同半径的环相加。',
    keyStep: 2,
    steps: [
      ['把每一圈的面积算对', '设半径为 R，直径为 Dₐ。利用旋转对称性，令观察方位为零。环上点的半径为 r、方位为 α。一小段弧的长度是 r 乘角增量，乘上环宽才是小块面积。',
        tex`q=r\sin\theta\cos\alpha,\qquad \mathrm{d}S=r\,\mathrm{d}r\,\mathrm{d}\alpha`],
      ['把一圈相量的平均值记为零阶贝塞尔函数', '同一圈两侧的点相位相反，虚部相消。把一圈单位相量的和除以 2π，这个实函数正是 J₀ 的积分表示。沿轴向时所有相量指向一致，平均值为 1。偏离轴向时，外圈先出现明显抵消。',
        tex`J_0(z)=\frac1{2\pi}\int_0^{2\pi}e^{jz\cos\alpha}\,\mathrm{d}\alpha`,
        tex`f=2\pi\int_0^R E_a(r)J_0(kr\sin\theta)\,r\,\mathrm{d}r`],
      ['再沿半径相加，得到一阶函数', '均匀照明时把场提出积分。换元后，环面积中的半径恰好给出 z 因子，利用贝塞尔递推恒等式就能直接取上下限。最后除以轴向的圆面积乘电场，得到归一化场。',
        tex`z=kr\sin\theta,\qquad X=\frac{\pi D_a}{\lambda}\sin\theta`,
        tex`\frac{\mathrm{d}}{\mathrm{d}z}\left[zJ_1(z)\right]=zJ_0(z)`,
        tex`\frac{f}{E_0\pi R^2}=\frac{2}{X^2}\int_0^X zJ_0(z)\,\mathrm{d}z=\frac{2J_1(X)}X`],
      ['分别找黑环和半功率点', '原点附近 J₁ 约等于 X/2，所以中心最亮。第一个正根对应暗环半径，半功率点则来自归一化场的平方。不同方位上的角度相同，于是零点连成了环。',
        tex`J_1(3.8317)\simeq0,\quad\sin\theta_1\simeq1.220\,\lambda/D_a`,
        tex`X_h\simeq1.6163,\quad\mathrm{HPBW}\simeq1.029\,\lambda/D_a\ \mathrm{rad}`],
      ['让外圈暗下来，先算损失的效率', '令 ρ 为归一化半径，取口径场幅 B 为抛物线的 n 次方。由环面积可知等面积变量是半径的平方 t。幅度与幅度平方的平均值都化成幂函数积分，代回照射效率定义。',
        tex`B=(1-\rho^2)^n,\quad t=\rho^2,\quad n\ge0`,
        tex`\langle B\rangle=\int_0^1(1-t)^n\,\mathrm{d}t=\frac1{n+1}`,
        tex`\eta_t=\frac{\langle B\rangle^2}{\langle B^2\rangle}=\frac{2n+1}{(n+1)^2}`],
      ['由同一递推式求加权方向图', '令 Iₙ 为去掉公共因子的径向积分。对正整数 n，先积分带贝塞尔函数的部分，再对权重求导，端点项为零。每次分部积分让权重的次数降 1、贝塞尔函数的阶数升 1。做满 n 次后只剩末端取值。',
        tex`\frac{\mathrm{d}}{\mathrm{d}z}[z^{m+1}J_{m+1}(z)]=z^{m+1}J_m(z)`,
        tex`I_n=\int_0^1(1-\rho^2)^n J_0(X\rho)\rho\,\mathrm{d}\rho`,
        tex`I_n=\frac{2n}X\int_0^1(1-\rho^2)^{n-1}J_1(X\rho)\rho^2\,\mathrm{d}\rho`,
        tex`\frac{I_n(X)}{I_n(0)}=\frac{2^{n+1}(n+1)!\,J_{n+1}(X)}{X^{n+1}}`],
      ['若边缘还留一点亮度', '实验中带基座的抛物线把边缘场幅保留为中心的 c 倍。将分贝换回场幅比后，分别积分一次多项式和它的平方。取边缘电平 −11 dB，照射效率比边缘降到零时高。',
        tex`B=1-(1-c)t,\quad c=10^{-11/20}`,
        tex`\eta_t=\frac{[(1+c)/2]^2}{(1+c+c^2)/3}\simeq0.905`],
    ],
    verify: '在 S2 取直径 10λ 的圆口径，从均匀切到 −11 dB 基座。第一副瓣约从 −17.6 dB 降至 −22.6 dB，暗环向外移。它们各自都把峰值归一为 0 dB，要判断轴向功率付出了多少代价，还得看照射效率。',
  },
  D5: {
    question: '喇叭长度固定，再把口张大，为什么增益反而会降？',
    start: '看一只从矩形波导张开的角锥喇叭。喉部宽 a、高 b，开口宽 a₁、高 b₁，轴长 p。把两对喇叭壁分别向后延长，两组直线通常交在不同位置，所以要分开计算两个面的波前曲率。',
    keyStep: 2,
    steps: [
      ['用相似三角形找出两个虚顶点', '从虚顶点到开口中心的轴向距离分别记为 $R_E$、$R_H$。以 E 面为例，沿轴前进 p，高度增加了 b₁ − b。保持相同斜率，若从高度为零开始长到 b₁，就需要更长的距离。H 面照此计算。',
        tex`\frac{b_1-b}{p}=\frac{b_1}{R_E},\qquad \frac{a_1-a}{p}=\frac{a_1}{R_H}`,
        tex`R_E=\frac{pb_1}{b_1-b},\qquad R_H=\frac{pa_1}{a_1-a}`],
      ['边缘多走的距离变成相位滞后', '取其中一个面，离轴距离为 ξ。用平方差消去根式之差。当横向距离远小于曲率半径时，分母近似为 2R。乘波数得到相位差，路程长的一侧滞后，指数中取负号。',
        tex`\begin{aligned}\Delta&=\sqrt{R^2+\xi^2}-R\\&=\frac{\xi^2}{\sqrt{R^2+\xi^2}+R}\simeq\frac{\xi^2}{2R}\end{aligned}`,
        tex`E_a\propto\cos\frac{\pi x}{a_1}\,e^{-j\frac{\pi}{\lambda}(x^2/R_H+y^2/R_E)}`],
      ['先读懂设计表上的两个数', '用半宽、半高代入路差，再除以波长，就是两个面的边缘延迟周期数。经典尺寸初估用斜长 $\\rho_e$、$\\rho_h$ 代替轴向距离，取 s 约 1/4、t 约 3/8。H 面边缘场本来就小，相同的相位转角造成的抵消较少。',
        tex`\rho_e=\sqrt{R_E^2+b_1^2/4},\quad \rho_h=\sqrt{R_H^2+a_1^2/4}`,
        tex`s=\frac{b_1^2}{8\lambda\rho_e},\quad t=\frac{a_1^2}{8\lambda\rho_h}`,
        tex`b_1\simeq\sqrt{2\lambda\rho_e},\quad a_1\simeq\sqrt{3\lambda\rho_h}`],
      ['复算时回到轴向曲率，先积 E 面', '为算清相抵程度，沿 y 对相量积分。令新变量等于 y 乘下式中的比例，就能把不同尺寸的积分统一到同一个菲涅耳积分 K。利用偶对称，仅需算正半边再乘 2。',
        tex`K(q)=\int_0^q e^{-j\pi z^2/2}\,\mathrm{d}z`,
        tex`z=y\sqrt{\frac{2}{\lambda R_E}},\quad q=\frac{b_1}{\sqrt{2\lambda R_E}}`,
        tex`I_E=\sqrt{2\lambda R_E}\,K(q)`],
      ['再积带余弦的 H 面', '记 L 为波长与 H 面曲率半径乘积的平方根。把余弦拆成两项，它们在对称区间上的积分相等。选负指数的一项配方，常数相位不改变模。用平移后的变量换元，上下限分别化成 u 和 v。',
        tex`L=\sqrt{\lambda R_H}`,
        tex`\frac{x^2}{L^2}+\frac{x}{a_1}=\left(\frac{x}{L}+\frac{L}{2a_1}\right)^2-\frac{L^2}{4a_1^2}`,
        tex`u,v=\frac1{\sqrt2}\left(\frac{L}{a_1}\pm\frac{a_1}{L}\right)`,
        tex`|I_H|=\frac{L}{\sqrt2}|K(u)-K(v)|`],
      ['面积和相位放回同一条公式', '轴向场积分的模为两项模的乘积。相位不改变口面各点的功率，余弦平方的平均值是 1/2。代入 6.2 的方向性公式，就能比较面积变大与相量抵消这两个作用。忽略欧姆损耗时，增益等于方向性系数。',
        tex`D\simeq\frac{8\pi|I_E I_H|^2}{\lambda^2 a_1 b_1}`],
      ['设计时怎样把两个面合成一只喇叭', '在经典设计点附近，余弦照明效率约为 0.81，两个面的相位效率约为 0.80 和 0.79，乘积约为 0.51。先用目标增益估算面积，再试选高度求出宽度。根据两面各自的斜长还原轴长，反复调整高度，直到两个轴长相同。最后用上一步的积分复算。',
        tex`a_1 b_1\simeq\frac{G_*\lambda^2}{4\pi\times0.51}`,
        tex`p_E=(b_1-b)\sqrt{(\rho_e/b_1)^2-1/4}`,
        tex`p_H=(a_1-a)\sqrt{(\rho_h/a_1)^2-1/4}`,
        tex`p_E=p_H=p`],
    ],
    verify: '在 S3 定长扫描中取 WR-90、10 GHz、轴长 156.5 mm，宽高比 1.288。将高度从 104 mm 增至 130 mm，菲涅耳模型给出的增益约从 19.81 dBi 降至 18.41 dBi。0.51 只适合接近经典设计点时初估，不能用它预言整段扫描。',
  },
  D6: {
    question: '抛物面怎样让路程都相等，却仍让口面边缘变暗？',
    start: '让馈源同时发出两条射线，一条打到锅底，一条打到边缘。去程显然不等。要判断它们能否同相叠加，得把终点也定好，让两条反射线都走到同一个参考平面。',
    keyStep: 2,
    steps: [
      ['把焦点、锅面和终点放进同一张图', '取锅底为原点，焦点在轴线上方 F 处，开口朝正 z。反射点 P 距轴 r，距锅底高度 z。希望反射线沿正 z 抵达口面前方的平面。记焦点到 P 的距离为 R，参考平面高度为 h。',
        tex`R=\sqrt{r^2+(F-z)^2}`,
        tex`L(r)=R+(h-z),\qquad L(0)=F+h`],
      ['反过来问，什么曲面才能补齐路程', '令每一条路的总长等于中间那条。外圈反射点抬高 z，反射后少走了 z，入射段就恰好多走 z。将等式两边平方并消去相同项，得到抛物面。若取过焦点的参考平面且它不低于边缘，总路程就是 2F。',
        tex`R+h-z=F+h\ \Rightarrow\ R=F+z`,
        tex`r^2+(F-z)^2=(F+z)^2`,
        tex`r^2=4Fz`],
      ['核对反射定律，避免把出射方向当成假设', '在含轴的截面内，把入射与期望出射的单位方向相减。所得向量平行于曲线的法线，说明两边的切向分量相同，法向分量反号。这样就验证了反射线确实沿轴向离开。',
        tex`\hat{\boldsymbol i}=\frac{(r,z-F)}R,\quad \hat{\boldsymbol o}=(0,1)`,
        tex`\hat{\boldsymbol i}-\hat{\boldsymbol o}=\frac{(r,-2F)}R\parallel\nabla(r^2-4Fz)`],
      ['从馈源看出去，锅沿在哪个角度', '用 α 表示馈源射线偏离指向锅底的轴线的角度，即图中的 θ′。用半角公式把正弦除以 1 加余弦，分母中的 R 和 z 恰好合成 2F。把半径换成直径的一半，就得到边缘半张角。',
        tex`\sin\alpha=\frac rR,\qquad\cos\alpha=\frac{F-z}R`,
        tex`\tan\frac\alpha2=\frac r{R+F-z}=\frac r{2F}`,
        tex`\tan\frac{\theta_0}2=\frac{D_a}{4F},\quad R=F\sec^2\frac\alpha2`],
      ['用一个细环追踪能量', '设馈源功率方向图为 $G_f$。一个很窄的角带把功率送进口面上对应的圆环。对半角关系求导得到环宽。用立体角除以投影环面积，再开平方，就把功率密度变化换成了场幅变化。',
        tex`\mathrm{d}\Omega=2\pi\sin\alpha\,\mathrm{d}\alpha,\quad \mathrm{d}S=2\pi r\,\mathrm{d}r`,
        tex`\mathrm{d}r=F\sec^2(\alpha/2)\,\mathrm{d}\alpha`,
        tex`\sqrt{\frac{\mathrm{d}\Omega}{\mathrm{d}S}}=\frac1F\cos^2\frac\alpha2=\frac1R`,
        tex`\frac{E_a(r)}{E_a(0)}=\sqrt{\frac{G_f(\alpha)}{G_f(0)}}\cos^2\frac\alpha2`],
      ['把馈源挪开，哪一项先变', '在原焦点基础上横移 Δx、轴移 Δz。先算新的入射路程，再减去原路程和中心点的共同变化。小位移时，这给出原轴方向上各点的残余相位。轴移保持左右对称，横移则会让左右两边的相位一前一后。',
        tex`R'=\sqrt{(x-\Delta x)^2+y^2+(F+\Delta z-z)^2}`,
        tex`\delta L=(R'-R)-(R'_0-F),\quad\delta\phi=-k\delta L`],
    ],
    verify: '在 S4 取直径 1 m、焦距 0.5 m，以通过焦点的平面为参考。锅底的两段各走 0.50 m，边缘先走 0.625 m 再走 0.375 m。两条路一样长，边缘的空间衰减因子却只有 0.8，约 −1.94 dB。回到实验只改轴向位置，再只改横向位置，看波束展宽和偏转有什么区别。',
  },
  D7: {
    question: '馈源照得越集中越好吗？为什么常在边缘约 −11 dB 附近折中？',
    start: '把手电筒对着一张圆桌。光束宽，桌面各处差不多亮，却有光落在桌外。光束窄，几乎全落在桌上，桌边却暗了。天线还要把口面上各点的场相干相加，怎样才能比较这两种损失？',
    keyStep: 5,
    steps: [
      ['先统一总功率，才好比较不同的馈源', '设馈源在前半球内的功率方向图与 cosⁿα 成正比，后半球为零。沿方位角积分给出 2π。令整个球面上的方向图平均值为 1。用余弦作积分变量，便得到归一化系数。',
        tex`2\pi\int_0^{\pi/2}G_f(\alpha)\sin\alpha\,\mathrm{d}\alpha=4\pi`,
        tex`\int_0^{\pi/2}\cos^n\alpha\sin\alpha\,\mathrm{d}\alpha=\frac1{n+1}`,
        tex`G_f(\alpha)=2(n+1)\cos^n\alpha`],
      ['算有多少功率打在锅里', '将积分上限从 90° 换成锅沿与 90° 中较小的角 β，再除以总功率，得到溢漏效率。它表示截获的比例，漏掉的那部分是 1 减去它。',
        tex`\beta=\min(\theta_0,\pi/2)`,
        tex`\begin{aligned}\eta_s&=\frac12\int_0^{\beta}G_f(\alpha)\sin\alpha\,\mathrm{d}\alpha\\&=1-\cos^{n+1}\beta\end{aligned}`],
      ['给截获的功率安排位置', '按上一个推导，口面场幅 B 与馈源方向图的平方根、空间衰减因子成正比。照射效率只依赖幅度分布的形状，可略去共同常数。用细环换元把面积积分统一写成对馈源角的积分。焦径比小于 0.25 时，锅面包到了 90° 之外，外圈没有照明，却仍要计入总投影面积。',
        tex`B=\sqrt{G_f(\alpha)}\cos^2(\alpha/2)`,
        tex`\mathrm{d}S=4\pi F^2\tan(\alpha/2)\sec^2(\alpha/2)\,\mathrm{d}\alpha`,
        tex`A=4\pi F^2\tan^2(\theta_0/2)`],
      ['分别积分幅度和幅度平方', '第一项里余弦平方与正割平方约掉。第二项还剩正切乘余弦平方，化成正弦的一半。后一个积分正好是前面算过的截获功率，因而不必再算一次。',
        tex`I=\int_0^{\beta}\sqrt{G_f(\alpha)}\tan(\alpha/2)\,\mathrm{d}\alpha`,
        tex`\iint_A B\,\mathrm{d}S=4\pi F^2 I`,
        tex`\iint_A B^2\,\mathrm{d}S=4\pi F^2\eta_s`],
      ['两种效率必须相乘', '把刚得到的两项与面积一起代入 6.2 的照射效率。分母已经按截获的功率归一化。再乘溢漏效率，才是相对于馈源总功率的利用程度。固定口径、频率和其他损耗时，最大化这个乘积就能最大化轴向增益。',
        tex`\eta_t=\frac{|\iint_A B\,\mathrm{d}S|^2}{A\iint_A B^2\,\mathrm{d}S}=\frac{|I|^2}{\eta_s\tan^2(\theta_0/2)}`,
        tex`\eta_s\eta_t=\cot^2(\theta_0/2)\,|I|^2`],
      ['把乘积的峰值读成边缘电平', '固定焦径比为 0.5，边缘余弦为 0.6。逐个代入 n 比较乘积。取 n 为 4 时，馈源方向图给出 −8.87 dB，空间扩散另减 1.94 dB。两者相加才是口面边缘相对中心的电平。',
        tex`\eta_s=1-0.6^5=0.92224,\quad\eta_t\simeq0.8887`,
        tex`\begin{aligned}T_{\rm edge}&=10n\lg(\cos\theta_0)\\&\quad+40\lg\left(\cos\frac{\theta_0}2\right)\\&\simeq-10.81\ \mathrm{dB}\end{aligned}`],
    ],
    verify: '在 S4 保持焦径比 0.5，把 n 依次设为 1.5、4、8。两项乘积约为 0.700、0.820、0.712。最后一组截获了约 99% 的功率，却输在边缘太暗。−11 dB 是这类馈源追求高增益时的近似折中，若要更低的副瓣，取舍还会变。',
  },
  D8: {
    question: '同一面锅换到更高频，为什么表面误差会抵消尺寸优势？',
    start: '先把焦点调准，再看两种局部变化。一块口面被副面挡住，一块口面仍能反射但略有凹凸。前者使一些相量消失，后者让相量转过不同角度。两者都要从场的叠加算起。',
    keyStep: 4,
    steps: [
      ['用消失的面积估算遮挡', '设原口面均匀同相，中心被直径 d 的圆挡住。在相同馈源输入下，轴向场按未遮挡的面积缩小，功率再取平方。若中央原本特别亮，同样大小的遮挡可能更严重。',
        tex`\frac{E}{E_0}\simeq1-\frac{\pi d^2/4}{\pi D_a^2/4}`,
        tex`\eta_b\simeq[1-(d/D_a)^2]^2`],
      ['将表面高度误差换成相位误差', '近法向反射时，局部凹下 h，入射与反射两段各多走约 h。设高度误差均值为零，均方根为 ε，乘以两倍波数就得到相位的标准差 σ。整体平移只改变公共相位，不能当成随机粗糙度。',
        tex`\delta\phi\simeq-2kh,\qquad\sigma=\frac{4\pi\varepsilon}{\lambda}`],
      ['算大量小块相量的平均值', '假设有许多近似独立的误差区，相位服从零均值高斯分布，密度记作 p。为求相量平均值，引入辅助变量 t，最后让 t 等于 1。对高斯密度求导，可把积分里的相位乘子换成密度的导数。',
        tex`m(t)=\int_{-\infty}^{\infty} e^{jt\phi}p(\phi)\,\mathrm{d}\phi`,
        tex`p'(\phi)=-\frac{\phi}{\sigma^2}p(\phi)`],
      ['分部积分后，场幅损失还要平方', '对 t 求导，把上式代入。分部积分的端点项因高斯密度趋于零而消失。再用 m(0) 等于 1 解出微分方程。所得平均相量的模平方给出相干主束的功率比，即 Ruze 近似。',
        tex`\begin{aligned}m'(t)&=-j\sigma^2\int_{-\infty}^{\infty} e^{jt\phi}p'(\phi)\,\mathrm{d}\phi\\&=-\sigma^2 t\,m(t)\end{aligned}`,
        tex`m(t)=e^{-\sigma^2t^2/2}`,
        tex`\eta_R=|m(1)|^2=e^{-(4\pi\varepsilon/\lambda)^2}`],
      ['用分贝和频率找转折点', '把功率比换成正的损失分贝数。若几何面积与其余效率都固定，理想增益随频率平方上升，表面效率按指数下降。对增益的自然对数求导，令导数为零即可找到最高点。',
        tex`L_R=-10\lg\eta_R\simeq685.8(\varepsilon/\lambda)^2\ \mathrm{dB}`,
        tex`G(f)\propto f^2 e^{-(4\pi\varepsilon f/c)^2}`,
        tex`\frac{\mathrm{d}\ln G}{\mathrm{d}f}=\frac2f-2f(4\pi\varepsilon/c)^2`,
        tex`f_{\max}=\frac{c}{4\pi\varepsilon}`],
    ],
    verify: '在 S5 取表面均方根误差 0.5 mm，从 30 GHz 升到 60 GHz，表面损失约从 1.72 dB 增至 6.87 dB。峰值约在 47.7 GHz，60 GHz 虽已越过峰值，仍略胜 30 GHz。若误差是整面离焦，应回到 6.4 按实际路程差计算。',
  },
  D9: {
    question: '不把板弯成抛物面，怎样靠每个单元把相位补齐？',
    start: '6.4 用曲面补齐路程。现在把反射面压平，馈源仍在板前。问一个单元需要补多少相位，先得说明希望哪一个方向上的接收者听到所有单元同相到达。',
    keyStep: 3,
    steps: [
      ['第一段路，从馈源到各单元', '令口面为 z = 0，馈源坐标为 $(x_f,y_f,F)$。沿用时间因子 exp(jωt)。第 n 个单元收到的波因传播而滞后，离馈源越远，滞后越多。',
        tex`R_n=\sqrt{(x_n-x_f)^2+(y_n-y_f)^2+F^2}`,
        tex`\phi_{{\rm in},n}=-k R_n`],
      ['第二段路，从单元到观察者', '用方向余弦 u₀、v₀ 指定远区观察方向。与口心相比，朝观察者靠近的单元少走一段路。减去口心到观察点的公共相位，再加上单元反射相位 ψ，便是每个相量到达时的相位。',
        tex`q_n=x_nu_0+y_nv_0`,
        tex`\Phi_n=-kR_n+\psi_n+kq_n`],
      ['让每条路径只差整周', '以口心为参考，令各单元到达相位减去口心到达相位后等于整周。移项后，第一项抵消球面波的滞后，第二项就是第五章用来转动波束的线性相位。所有单元同时加一个常数，不改变方向图。',
        tex`\Phi_n-\Phi_0=2\pi m,\qquad m\in\mathbb Z`,
        tex`\psi_n-\psi_0\equiv k(R_n-R_0)-kq_n\pmod{2\pi}`],
      ['拿一个单元验算正负号', '馈源正对口心，相距 2λ。考察 x 为 1.5λ、y 为零的单元，到馈源的斜距为 2.5λ。指向正前方时须补半周。若改指向 x 侧 30°，出射路程又节省了 0.75λ，所以只需补负四分之一周。',
        tex`\Delta\psi(0^\circ)=2\pi(2.5-2)=\pi`,
        tex`\Delta\psi(30^\circ)=2\pi(0.5-1.5\sin30^\circ)=-\pi/2`],
      ['将单元的实际误差加回去', '反射相位若只能取离散值，把实际值与理想值之差记作 δ。设单元贡献的幅度为 B，目标方向上相量的模平方除以理想同相时的值，就得到相位效率。即使相位完全补齐，馈源造成的边缘衰减仍然存在。',
        tex`\eta_{\rm ph}=\frac{\left|\sum_n B_ne^{j\delta_n}\right|^2}{(\sum_n B_n)^2}`],
    ],
    verify: '把刚才的 −90° 换成 270°，到达相位不变。再回到 17 单元平板，馈源高度为 4λ，间距为半个波长。将补偿量从 0% 调到 50%、100%，轴向功率约为 3.0%、5.2%、100.0%。补一半相位，并不等于找回一半功率。换频后，单元反射相位还需重新检查。',
  },
  D10: {
    question: '屋顶只装得下 65 cm 的锅，36 dBi 能做到吗？',
    start: '以下用 W1 的起始值手算一次，不改动你的设计。工作频率 12 GHz，要求在目标方向达到 36 dBi，选用偏置反射面。这里的直径指沿波束方向看过去，与口面投影等面积的圆直径。',
    keyStep: 3,
    steps: [
      ['先算接收端必须有多大的有效面积', '功率增益的分贝值先除以 10 再取 10 的幂。波长用米，面积就得到平方米。把 6.2 的增益关系反过来用，先求目标对接收能力的要求，暂时不猜任何效率。',
        tex`\lambda=c/f\simeq0.02498\ \mathrm{m}`,
        tex`G_* =10^{36/10}\simeq3981`,
        tex`A_{e,*}=\frac{\lambda^2G_*}{4\pi}\simeq0.1977\ \mathrm{m^2}`],
      ['如果只能先报一个直径', '先按经验假设总效率为 65%。让投影面积乘这个估计值等于所需有效面积，就得到估计的最小直径。它用于选尺寸，待会有了各环节的效率就将它换掉。',
        tex`\eta_{\rm est}\frac{\pi D_{\min}^2}4=A_{e,*}`,
        tex`D_{\min}=2\sqrt{\frac{A_{e,*}}{\pi\eta_{\rm est}}}\simeq0.622\ \mathrm{m}`],
      ['直径一旦定下，立刻反求效率门槛', '屋顶能放下 0.65 m。由此算出投影面积，再用所需有效面积除以投影面积。若商超过 1，这个口径模型下即使理想同相均匀照明也无法达标。小于 1 只说明值得继续算。',
        tex`A=\frac{\pi(0.65)^2}4\simeq0.3318\ \mathrm{m^2}`,
        tex`\eta_{\rm req}=\frac{A_{e,*}}{A}\simeq0.5959`],
      ['把每个实验得到的结果只用一次', '焦径比 0.60、馈源指数 6.2，对应溢漏效率约 0.920、照射效率约 0.888。按偏置无遮挡、对焦准确估算，剩余相位效率和欧姆效率各取 0.96。先留出表面误差，其他各项乘积记为 B。这里不再乘刚才猜的 65%。',
        tex`B=\eta_s\eta_t\eta_{\rm ph}\eta_b\eta_{\rm ohm}`,
        tex`B\simeq0.920\times0.888\times0.96^2\simeq0.753`,
        tex`\eta_{\rm ap}=B\,e^{-(4\pi\varepsilon/\lambda)^2}`],
      ['由门槛倒推出可容许的表面误差', '令总效率至少等于门槛。先除以 B，再取自然对数。去掉指数前的负号时，不等号方向要翻转。若 B 已小于门槛，即使把表面磨到完全理想也不够，须先改其他环节。',
        tex`B\,e^{-(4\pi\varepsilon/\lambda)^2}\ge\eta_{\rm req}`,
        tex`(4\pi\varepsilon/\lambda)^2\le\ln(B/\eta_{\rm req})`,
        tex`\varepsilon_{\max}=\frac{\lambda}{4\pi}\sqrt{\ln\frac B{\eta_{\rm req}}}\simeq0.962\ \mathrm{mm}`],
      ['用实际误差复算，留意余量', '若表面均方根误差为 0.40 mm，表面效率约 0.960，总效率约 0.723。将它与门槛相除，几何面积与波长都消掉了，所以这个比值直接给出实得增益相对目标的倍数。',
        tex`\frac{G}{G_*}=\frac{\eta_{\rm ap}}{\eta_{\rm req}}`,
        tex`\Delta G=10\lg\frac{0.723}{0.5959}\simeq+0.84\ \mathrm{dB}`,
        tex`G_{\rm dBi}\simeq36.84\ \mathrm{dBi}`],
    ],
    verify: '保持 W1 其他参数不变，将误差从 0.80 mm 改到 1.00 mm。增益约从 36.31 dBi 降到 35.92 dBi，刚好跨过门槛。再试同频、直径 0.60 m、目标 38 dBi 的受限任务。所需效率约 110.8%，这一次只调整表面精度就无济于事了。',
  },
};

export function DerivationNotes({ id, initiallyOpen = false, children }: { id: string; initiallyOpen?: boolean; children?: React.ReactNode }) {
  const [open, setOpen] = useState(initiallyOpen);
  if (!Object.hasOwn(notes, id)) return null;
  const note = notes[id];

  return (
    <details
      className="ch06-derivation-notes"
      data-no-math="true"
      open={open}
      onToggle={event => setOpen(event.currentTarget.open)}
    >
      <summary><span>详细推导</span>{note.question}</summary>
      {open && (
        <div className="ch06-derivation-content">
          <p><RichText text={note.start} /></p>
          {note.steps.map(([reason, text, ...equations], index) => (
            <div key={reason} className={index + 1 === note.keyStep ? 'ch06-derivation-key' : undefined}>
              <h4>
                <span>{index + 1}</span>
                {index + 1 === note.keyStep && <strong>关键一步</strong>}
                {reason}
              </h4>
              <p><RichText text={text} /></p>
              {equations.map(equation => (
                <Formula key={equation} display copyable={false} tex={equation} />
              ))}
            </div>
          ))}
          <p className="ch06-derivation-check"><strong>动手核对</strong><RichText text={note.verify} /></p>
          {children && <div className="ap6-steps"><p>想逐步演算、填空，或把这一步带回实验？</p>{children}</div>}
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

