import { useState, type ReactNode } from 'react';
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

// Worked examples are fixed so that changing an experiment never moves the reference.
const tex = String.raw;
const notes: Record<string, Note> = {
  D1: {
    question: '只改变一条路的相位，为什么会多出一路数据？',
    start: '两根发射天线各发一个复数。两个接收机都同时听到这两个数。要把它们分开，关键在于第二次观测有没有提供第一个方程里缺少的信息。',
    keyStep: 3,
    steps: [
      ['先约定信噪比是怎么分的', '取平坦窄带信道，接收端知道信道，两个接收机的噪声独立、方差归一为 1。两个输入独立，平分总功率。总信噪比 20 dB 换成线性数是 100，每个输入分到 50。',
        tex`\boldsymbol y=\boldsymbol H\boldsymbol x+\boldsymbol n`,
        tex`\mathbb E[\boldsymbol x\boldsymbol x^{\rm H}]=\frac{\rho}{2}\boldsymbol I,\quad \rho=10^{20/10}=100`],
      ['固定四条路径的强弱，只转右下角', '每列代表一根发射天线在两个接收端留下的复响应。除以根号二，让每列长度为 1。相位为零时两行相同，接收端只能看见两个输入的和。转过半周，第二行变成差，和与差给出两个独立方程。',
        tex`\boldsymbol H=\frac1{\sqrt 2}\begin{bmatrix}1&1\\1&e^{j\varphi}\end{bmatrix}`,
        tex`\det \boldsymbol H=\tfrac12(e^{j\varphi}-1),\quad \|\boldsymbol H\|_F^2=2`],
      ['用列内积量出第二条通道有多强', '只检查行列式是否为零，只能判断方程组有没有唯一解。两个方程几乎相同时，硬做相减也会放大噪声。把两列两两做共轭内积，得到下面的矩阵。它的两个特征值就是奇异值的平方，也就是两条正交通道的功率增益。',
        tex`q=\boldsymbol h_1^{\rm H}\boldsymbol h_2=\frac{1+e^{j\varphi}}2=e^{j\varphi/2}\cos\frac\varphi2`,
        tex`\boldsymbol H^{\rm H}\boldsymbol H=\begin{bmatrix}1&q\\q^*&1\end{bmatrix}`,
        tex`(1-\xi)^2-|q|^2=0\ \Rightarrow\ \sigma_{1,2}^2=1\pm |q|`],
      ['把混合观测换成两个互不干扰的坐标', '奇异值分解选出发射和接收的正交基。左乘接收基的共轭转置，白噪声的协方差保持不变。等功率高斯输入换到发射基后仍是等功率，所以每一路可以单独用香农公式。',
        tex`\boldsymbol H=\boldsymbol U\boldsymbol\Sigma\boldsymbol V^{\rm H},\quad \boldsymbol\Sigma=\operatorname{diag}(\sigma_1,\sigma_2)`,
        tex`\boldsymbol U^{\rm H}\boldsymbol y=\boldsymbol\Sigma(\boldsymbol V^{\rm H}\boldsymbol x)+\boldsymbol U^{\rm H}\boldsymbol n`,
        tex`C=\sum_{i=1}^2\log_2(1+50\sigma_i^2)`],
      ['把两项合成一个能直接代角度的式子', '把两个对数相加，相当于把括号内两项相乘。一般矩阵也能用行列式一次算完。这个值给出等功率、理想编码下的频谱效率，单位是 bit/s/Hz。',
        tex`C=\log_2\det(\boldsymbol I+50\boldsymbol H\boldsymbol H^{\rm H})`,
        tex`C=\log_2\!\left(51^2-50^2\cos^2\frac\varphi2\right)`,
        tex`C(0^\circ)=6.66,\quad C(90^\circ)=10.40,\quad C(180^\circ)=11.34`],
    ],
    verify: '到 S1 比较单位阵和全 1 矩阵。单位阵同样给出 11.34。全 1 矩阵没有除以根号二，唯一非零奇异值从根号二变为 2，结果是 7.65。比 6.66 多出的部分来自总接收功率的变化。',
  },

  D2: {
    question: '两个端口互相隔得很好，为什么仍可能收到相似的信号？',
    start: '第七章用一个端口的反射估计匹配。现在给另一个端口接上匹配负载，依次单独激励两个端口。记录每次包含互耦的完整复方向图，保留相位和两种极化。',
    keyStep: 3,
    steps: [
      ['先用一个方向解释相关性', '对同一条来波，两个端口的复响应相乘时要把一个取共轭，这样保留下来的是相位差。若不同方向的来波互不相关、均匀覆盖全空间且两极化等功率，平均后只剩下同方向、同极化的乘积。',
        tex`R_{ij}=\int_{4\pi}(F_{i\theta}^* F_{j\theta}+F_{i\phi}^*F_{j\phi})\,\mathrm{d}\Omega`,
        tex`\rho_c=\frac{R_{12}}{\sqrt{R_{11}R_{22}}},\qquad \rho_e=|\rho_c|^2`],
      ['只留空间相位，先做一道能手算的题', '把两个天线理想化成同极化的点接收器。沿间距方向的方向余弦 u 在三维均匀来波下均匀分布。若来波只在水平面均匀分布，改为对方位角取平均。四分之一波长时，两种环境给出不同结果。',
        tex`k=2\pi/\lambda,\quad \rho_c^{(3)}=\tfrac12\int_{-1}^{1}e^{jkdu}\,\mathrm{d}u=\frac{\sin kd}{kd}`,
        tex`\rho_c^{(2)}=\frac1{2\pi}\int_0^{2\pi}e^{jkd\cos\phi}\,\mathrm{d}\phi=J_0(kd)`,
        tex`d=\lambda/4:\quad \rho_e^{(3)}=0.4053,\qquad \rho_e^{(2)}=0.2228`],
      ['无耗时，用任意两端口激励做功率守恒', '取功率波归一化，入射向量为 a，出射向量为 Sa。把方向图的公共比例常数吸收到 R 中，使其二次型等于辐射功率。无导体和介质损耗时，流入网络而未从端口返回的功率全部辐射。对任意激励都相等，两个厄米矩阵便相同。',
        tex`P_{\rm rad}=\boldsymbol a^{\rm H}\boldsymbol R\boldsymbol a=\|\boldsymbol a\|^2-\|\boldsymbol S\boldsymbol a\|^2`,
        tex`\boldsymbol R=\boldsymbol I-\boldsymbol S^{\rm H}\boldsymbol S`,
        tex`R_{12}=-(S_{11}^*S_{12}+S_{21}^*S_{22})`,
        tex`R_{ii}=1-\sum_{k=1}^2|S_{ki}|^2,\quad \rho_e=\frac{|R_{12}|^2}{R_{11}R_{22}}`],
      ['把端口损失和材料发热分开', '只给端口 1 输入单位功率，负载吸收的耦合功率也要扣掉。存在材料损耗时，剩下的功率还要分给热损耗矩阵 L。只测 S 参数，无法从中单独取出 R。',
        tex`\boldsymbol I-\boldsymbol S^{\rm H}\boldsymbol S=\boldsymbol R+\boldsymbol L`,
        tex`\eta_{{\rm tot},1}=1-|S_{11}|^2-|S_{21}|^2-L_{11}`,
        tex`L_{11}=0:\quad 1-10^{-10/10}-10^{-6/10}\simeq64.9\%`],
      ['区分分集和复用可以各自买到什么', '独立、等平均信噪比的两支路遇到瑞利衰落时，单路瞬时信噪比除以均值后服从单位指数分布。选择合并要求两路同时低于门限才中断。最大比合并把两路信噪比相加，需把两个指数密度做卷积。',
        tex`x=\frac{\gamma_{\rm th}}{\bar\gamma},\quad P_{\rm SC}=(1-e^{-x})^2`,
        tex`P_{\rm MRC}=\int_0^x t e^{-t}\,\mathrm{d}t=1-(1+x)e^{-x}`,
        tex`P_{\rm out}=1\%:\quad x_{\rm SC}=0.1054,\quad x_{\rm MRC}\simeq0.1486`],
    ],
    verify: '在 S2 固定间距 0.1λ，从无耗改为串入 30 Ω。端口估计的 ECC 降到 0.011，方向图积分却得到 0.525，总效率只剩 44.8%。再回到无耗、共轭匹配的 G1 训练，0.20λ 时总效率约 80.1%，ECC 为 0.0234。',
  },

  D3: {
    question: '怎样压低干扰，又保证想听的方向不被削弱？',
    start: '八元均匀线阵，间距半波长，角度从阵面法线量起。把单阵元噪声功率取为 1。先用已知统计量求出目标权值，再看只有逐次采样时可以做什么。',
    keyStep: 3,
    steps: [
      ['把波达方向写成相位差', '第 m 个阵元相对第一个阵元多出一段投影距离。取接收相位为正，阵元编号从零开始。各阵元分别乘复权值的共轭，再加到一起。',
        tex`a_m(\theta)=e^{j2\pi m(d/\lambda)\sin\theta},\quad y=\boldsymbol w^{\rm H}\boldsymbol x`,
        tex`\boldsymbol x=\boldsymbol a_s s+\boldsymbol a_i i+\boldsymbol n`],
      ['把输出功率写成可以最小化的量', '期望信号、干扰和噪声互不相关，噪声空间白化。展开输出模平方，交叉项取平均后消失。若不要求保住期望方向，所有权值取零就能让输出最小。',
        tex`\boldsymbol R=\mathbb E[\boldsymbol x\boldsymbol x^{\rm H}]=P_s\boldsymbol a_s\boldsymbol a_s^{\rm H}+\boldsymbol R_{\rm in}`,
        tex`\boldsymbol R_{\rm in}=P_i\boldsymbol a_i\boldsymbol a_i^{\rm H}+\boldsymbol I`,
        tex`\min_{\boldsymbol w}\boldsymbol w^{\rm H}\boldsymbol R\boldsymbol w,\qquad \boldsymbol w^{\rm H}\boldsymbol a_s=1`],
      ['用一个乘子把约束带进求导', '在无失真约束下，期望信号的输出功率恒为原值。对权值的共轭求偏导，令它为零，可知最优权值沿着解向量 v 的方向。再除以响应，正好让期望方向的增益回到 1。',
        tex`\mathcal L=\boldsymbol w^{\rm H}\boldsymbol R\boldsymbol w-2\Re\{\alpha^*(\boldsymbol a_s^{\rm H}\boldsymbol w-1)\}`,
        tex`\frac{\partial\mathcal L}{\partial\boldsymbol w^*}=0\ \Rightarrow\ \boldsymbol R\boldsymbol w=\alpha\boldsymbol a_s`,
        tex`\boldsymbol R\boldsymbol v=\boldsymbol a_s,\quad \boldsymbol w_{\rm MVDR}=\frac{\boldsymbol v}{\boldsymbol a_s^{\rm H}\boldsymbol v}`],
      ['用输出信干噪比检查零点是否有用', '单阵元信噪比 0 dB，期望在 0°，干扰在 20° 且比噪声强 30 dB。常规阵列的副瓣幅度约 0.224，残余干扰功率仍约 50。自适应调权后还要核算噪声功率，因为过大的权值会放大噪声。',
        tex`\operatorname{SINR}=\frac{P_s|\boldsymbol w^{\rm H}\boldsymbol a_s|^2}{\boldsymbol w^{\rm H}\boldsymbol R_{\rm in}\boldsymbol w}`,
        tex`\boldsymbol w_0=\boldsymbol a_s/8,\quad \operatorname{SINR}_0\simeq\frac1{1000(0.224)^2+1/8}`],
      ['有训练序列时，每次只改一小步', '用参考信号减去当前输出得到误差。对瞬时误差模平方求共轭梯度，沿其反方向更新便得到 LMS。它追求均方误差最小，和带硬约束的 MVDR 有不同的目标。在参考准确且与干扰不相关时，理想维纳解与 MVDR 权值方向一致，幅度可不同。',
        tex`e_n=d_n-\boldsymbol w_n^{\rm H}\boldsymbol x_n,\quad \frac{\partial |e_n|^2}{\partial\boldsymbol w_n^*}=-\boldsymbol x_n e_n^*`,
        tex`\boldsymbol w_{n+1}=\boldsymbol w_n+\mu\boldsymbol x_n e_n^*`],
      ['看每个特征方向能否把误差缩小', '在常用的独立性近似下，第 i 个方向的平均权误差每步乘以下式中的因子。绝对值小于 1 才能衰减。这个均值条件无法保证每次随机迭代都稳定。快拍数不足时，样本协方差也会病态，可以给对角线加小正数再解方程。',
        tex`|1-\mu\lambda_i|<1\ \Rightarrow\ 0<\mu<2/\lambda_{\max}(\boldsymbol R)`,
        tex`\widehat{\boldsymbol R}=\frac1K\sum_{n=1}^K\boldsymbol x_n\boldsymbol x_n^{\rm H},\quad \widehat{\boldsymbol R}+\delta\boldsymbol I`],
    ],
    verify: '在 S3 用上述单干扰场景，已知协方差时输出信干噪比从 −17.00 dB 升到 8.81 dB。把干扰移到 30°，常规波束在那里已接近零点，还能多改善多少？',
  },

  D4: {
    question: '网格里的波能跑完，却为什么越来越落后？',
    start: '先把三维空间缩成一条均匀、无源、无耗的真空直线。让电场沿 y，磁场沿 z，波沿 x 传播。这样就能从第一章的麦克斯韦方程组出发，逐次算出两个场。',
    keyStep: 3,
    steps: [
      ['把两个旋度缩成一对空间斜率', '取场只随位置 x 和时间 t 变化。法拉第定律给出磁场怎样被电场的空间变化推动，安培定律给出电场的下一次变化。交错排放以后，每个待求点恰好处在另一个场的两个样点中间。',
        tex`\partial_t H_z=-\frac{\partial_x E_y}{\mu_0},\qquad \partial_t E_y=-\frac{\partial_x H_z}{\varepsilon_0}`],
      ['先走半步到磁场，再回来更新电场', '上标是时刻，下标是位置。把空间斜率换成相邻两点的差除以网格间距，再把时间斜率移到等号左边。两个差商都以待求导的位置和时刻为中心。',
        tex`H_{i+1/2}^{n+1/2}-H_{i+1/2}^{n-1/2}=-\frac{\Delta t}{\mu_0\Delta x}(E_{i+1}^n-E_i^n)`,
        tex`E_i^{n+1}-E_i^n=-\frac{\Delta t}{\varepsilon_0\Delta x}(H_{i+1/2}^{n+1/2}-H_{i-1/2}^{n+1/2})`],
      ['代入单频波，找出网格自己允许的传播速度', '设场按下式变化，磁场也在它自己的半格、半步位置取值。两个相差半步的指数相减，公共因子消去，余下正弦。两式联立再消掉场幅，就得到网格上的色散关系。',
        tex`E_i^n=E_0e^{j(\omega n\Delta t-\tilde k i\Delta x)}`,
        tex`a=\omega\Delta t/2,\quad b=\tilde k\Delta x/2`,
        tex`H_0\sin a=\frac{\Delta t}{\mu_0\Delta x}E_0\sin b`,
        tex`E_0\sin a=\frac{\Delta t}{\varepsilon_0\Delta x}H_0\sin b`,
        tex`\sin^2a=S^2\sin^2 b,\quad S=c\Delta t/\Delta x`],
      ['先问有没有增长的解', '对任意空间波数，右边都应不超过 1，否则时间频率会出现虚部，微小扰动可能逐步放大。一维的最坏情况是正弦的绝对值取 1。三维要累加三个方向的平方项，因此立方网格的限制更严。',
        tex`S\le1\quad\text{（一维）}`,
        tex`c\Delta t\sqrt{\Delta x^{-2}+\Delta y^{-2}+\Delta z^{-2}}\le1`,
        tex`\Delta x=\Delta y=\Delta z\quad\Rightarrow\quad S\le1/\sqrt3`],
      ['再问稳定的解走完十个波长会差多少', '对给定激励频率，用每波长网格数代替空间步长，反求正向传播分支的数值波数。相速偏慢时，同样的距离会多积累相位滞后。以下误差取滞后量的正值。',
        tex`N_\lambda=\lambda/\Delta x,\quad a=\pi S/N_\lambda`,
        tex`\frac{\tilde v_p}{c}=\frac{\pi/N_\lambda}{\arcsin[\sin(\pi S/N_\lambda)/S]}`,
        tex`\Delta\phi_{10\lambda}=3600^\circ(c/\tilde v_p-1)`],
      ['把改善精度的代价算出来', '固定三维计算域、激励频率和模拟时长，每个方向的网格数加倍，单元总数变成八倍。要保持相同的库朗数，时间步还得减半。对逐格显式更新的 FDTD，可据此预估资源，再用两级或三级网格核对真正关心的读数。',
        tex`N_{\rm cell}\propto N_\lambda^3,\qquad N_{\rm update}\propto N_\lambda^4`],
    ],
    verify: '在 S4 固定库朗数 0.5。每波长 10 格和 20 格时，传播 10λ 的滞后分别约 46.44° 和 11.22°。再试 1.01，区分相位逐渐落后与振幅失稳。只有理想一维均匀网格能用 S = 1 恰好消掉这项色散。',
  },

  D5: {
    question: '峰值只差 0.12 dB，为什么零点已经填到了 −22 dB？',
    start: '先拿走墙面反射，只留下有限测试距离。中心与边缘看见同一个源，但边缘的波多走了一小段。把这一段放进第六章的口径积分，就能分别估计峰值和零点的变化。',
    keyStep: 3,
    steps: [
      ['从几何距离求相位滞后', '源在口径中心法线上，距离 R。沿一条宽度为 D 的主切线，位置 x 相对中心的额外路程可用平方根展开。只保留二次项，需要口径相对距离足够小。',
        tex`\Delta r(x)=\sqrt{R^2+x^2}-R=\frac{x^2}{\sqrt{R^2+x^2}+R}\simeq\frac{x^2}{2R}`,
        tex`\beta=k\Delta r(D/2)\simeq\frac{\pi D^2}{4\lambda R}`],
      ['反求常用的远场距离', '容许边缘比中心落后八分之 π 弧度，代入上式解出距离。此处 D 取所分析的主切线全宽。若要求方口径每个角点也满足同一相位限值，应按对角线这样的最大跨距核算。',
        tex`\beta\le\pi/8\ \Rightarrow\ R\ge 2D^2/\lambda`,
        tex`D=0.30\ \mathrm m,\quad f=10\ \mathrm{GHz}\ \Rightarrow\ R\simeq6.00\ \mathrm m`],
      ['比较原本相加和原本相消的两个方向', '设均匀照明，忽略源波束锥削和沿口径的距离衰减。令 t 为归一化位置，q 为方向参数。正前方的场本来同相，小相位误差主要使整体相位旋转。第一零点却靠精确抵消形成，任何剩余量都直接露出来。',
        tex`t=2x/D,\quad q=\pi D\sin\theta/\lambda`,
        tex`F(q)=\tfrac12\int_{-1}^1e^{-j\beta t^2}e^{jqt}\,\mathrm{d}t`,
        tex`F(0)\simeq1-j\beta/3-\beta^2/10`,
        tex`F(\pi)\simeq-\tfrac{j\beta}{2}\int_{-1}^1t^2\cos(\pi t)\,\mathrm{d}t=\frac{2j\beta}{\pi^2}`],
      ['把场幅换成仪器上的相对读数', '正前方一维场幅的模平方约为 1 减去二次小量。均匀方口径的两个方向可以分开积分，因此场幅要再平方。主切面零点相对本次峰值归一化时，另一个方向的因子约掉了。',
        tex`|F(0)|^2\simeq1-4\beta^2/45`,
        tex`L_{\rm peak}=-40\log_{10}|F(0)|\simeq0.12\ \mathrm{dB}`,
        tex`20\log_{10}\frac{|F(\pi)|}{|F(0)|}\simeq-22\ \mathrm{dB}`],
      ['放回一条反射路径，同时检查相长和相消', '把直达场峰值归一为 1。待测副瓣的电平是负 L 分贝，杂散场相对峰值是 B 分贝。两者相除得到杂散场相对副瓣的幅度 r。要把两种极端相位下的偏差都压到 1 dB 以内，相消时的限制更严。',
        tex`r=10^{(B+L)/20},\quad \Delta_{\pm}=20\log_{10}(1\pm r)`,
        tex`r\le\min(10^{1/20}-1,\,1-10^{-1/20})`,
        tex`B\le -L+20\log_{10}(1-10^{-1/20})\simeq-L-19.27\ \mathrm{dB}`],
    ],
    verify: '回 S5 点“0.30 m 对照 · 10 GHz · 6 m”，将源波束宽度调到 180°，把反射降到最低。距离从 6 m 减到 3 m，原第一零点附近约为 −15.9 dB。再看 W3 的 −30 dB 副瓣，若只算相长得到 −48.27 dB，兼顾相消就要压到 −49.27 dB 以下。这里单独估计一条相干杂散路径。',
  },

  D6: {
    question: '扫描面要多大、采样点要多密，为什么得分开算？',
    start: '平面扫描把完整波前拆成逐点的复数读数。先假设探头已校准，扫描面前方均匀无源。采用时间因子 exp(jωt)，向正 z 传播的波随 z 增大积累负相位。',
    keyStep: 3,
    steps: [
      ['用一个方向的小波检验变换符号', '若沿 x 扫描时相位匀速减小，说明这束波具有正的横向波数。试着乘上相反斜率，只有猜中的方向会同相叠加。对每一个切向场分量重复此过程，就得到二维平面波谱。',
        tex`E(x,y,d)\propto e^{-j(k_xx+k_yy+k_zd)}`,
        tex`A_d(k_x,k_y)=\iint E(x,y,d)e^{j(k_xx+k_yy)}\,\mathrm{d}x\,\mathrm{d}y`],
      ['把波数读成角度，再补回传播相位', '把两个横向波数除以总波数，得到两个方向余弦。单位圆内的分量能够传播到远场。把相位推回口径参考面，再按方向投影。下式是 S6 的标量近似，实际双极化扫描还需探头方向图与极化修正。',
        tex`u=k_x/k,\quad v=k_y/k,\quad k_z=k\sqrt{1-u^2-v^2}`,
        tex`F(u,v)\propto\cos\theta\, A_d(ku,kv)e^{jk_zd},\quad u^2+v^2\le1`],
      ['用谱的重复周期决定点距', '间隔 Δ 采样时，横向波数相差整整一个采样周期的两束波，在每个采样点都有相同相位。若要覆盖整个可见区，且倏逝波已足够弱，谱副本之间至少要隔开可见区的全宽。',
        tex`e^{j(k_x+2\pi/\Delta)n\Delta}=e^{jk_xn\Delta}`,
        tex`\frac{2\pi}{\Delta}\ge 2k=\frac{4\pi}{\lambda}\ \Rightarrow\ \Delta\le\lambda/2`],
      ['用最外侧的射线决定扫描范围', '点距再小，也补不回扫描架外的场。要看见倾角 θ 的主切面方向，从口径边缘再向外留出一段横向投影。两侧都要留，得到扫描全宽 L。这条几何界线只给出有效角的估计。',
        tex`L\ge D_a+2d\tan\theta,\quad \theta_v\simeq\arctan\frac{L-D_a}{2d}`],
      ['最后数区间和端点', '直径 1.2 m 的天线工作在 12 GHz，扫描面离口径 0.15 m。要求覆盖正负 30°，半波长约 12.49 mm。用所需长度除以允许的最大间隔，向上取整得到区间数，端点还要多算一个。',
        tex`L=1.2+2(0.15)\tan30^\circ\simeq1.3732\ \mathrm m`,
        tex`N=\left\lceil L/(\lambda/2)\right\rceil+1=111,\qquad N^2=12\,321`],
    ],
    verify: '在 S6 的扫描规划中，把目标角从 30° 改为 45°，扫描全宽增到 1.50 m。再回到场变换，把点距从半波长放宽到一波长。两次改变分别影响可用角域和混叠风险。若只保留幅度，相反的相位斜率也很难区分。',
  },

  D7: {
    question: '接三件标准件，怎样从原始读数里解出反射系数？',
    start: '把矢量网络分析仪的参考面移到电缆末端。以下在一个固定频点做复数运算。扫频时，每个频点都要有自己的误差项。',
    keyStep: 3,
    steps: [
      ['先列出接收机能听见的每一项', '用 D 表示定向耦合器的直接泄漏，T 表示往返跟踪，S 表示源端的反射。第一次回波正比于待测反射系数，随后每多往返一次就多乘一个源反射和负载反射的乘积。收敛时把几何级数求和。',
        tex`D=e_{00},\quad T=e_{10}e_{01},\quad S=e_{11}`,
        tex`m=D+T\Gamma[1+S\Gamma+(S\Gamma)^2+\cdots]`,
        tex`m=D+\frac{T\Gamma}{1-S\Gamma}`],
      ['用匹配负载单独测泄漏', '理想匹配负载的反射系数为零，测量结果直接给出 D。再分别接上开路和短路，反射系数为正一和负一。两次读数先减掉 D，让分子里只留下同一个跟踪系数。',
        tex`D=m_{\rm L},\quad a=m_{\rm O}-D,\quad b=m_{\rm S}-D`,
        tex`a=\frac T{1-S},\qquad b=-\frac T{1+S}`],
      ['消去跟踪系数，先解源失配', '把两式的分母乘回去，两边都等于 T。合并 S 的系数后可以直接相除。若两个标准件在参考面上难以区分，分母太小会放大测量噪声。',
        tex`a(1-S)=-b(1+S)\ \Rightarrow\ a+b=(a-b)S`,
        tex`S=\frac{a+b}{a-b},\qquad T=a(1-S)=\frac{-2ab}{a-b}`],
      ['换回天线，反解未知量', '在相同参考面接上被测件，先扣掉泄漏，再乘开分母。所有包含未知反射系数的项合并后，就得到校正式。',
        tex`p=m-D,\qquad p(1-S\Gamma)=T\Gamma`,
        tex`p=(T+Sp)\Gamma\ \Rightarrow\ \Gamma=\frac p{T+Sp}`],
      ['检验一次仪器能否还原已知样件', '在 S7 的理想校准件算例中，下面三项是人为设置的仪器偏差。把已知样件代入正向公式得到原始读数。用三件标准件重建这些系数，再反代样件，检查幅度和相位能否同时恢复。',
        tex`D=0.05+j0.02,\qquad S=0.10-j0.05`,
        tex`T=0.90\angle(-34.38^\circ),\qquad \Gamma=0.20\angle40^\circ`,
        tex`m\simeq0.2330+j0.0390\simeq0.2363\angle9.5^\circ`],
    ],
    verify: '原始反射电平约 −12.53 dB，校准后约 −13.98 dB。再弯动电缆，原有跟踪系数已经改变。真实标准件若有寄生参数，应使用其已知复反射系数联立求解。单端口 SOL 只校正反射，两端口传输还需相应校准。',
  },

  D8: {
    question: '只测了正负 35°，凭什么估计看不见的角度？',
    start: '已知一条等间距线阵的阵元位置，未知每个阵元的复激励。先假设阵元相同、可用标量点源近似。第五章给定激励算方向图。现在把观测到的复场写在等号左边，试着倒推激励。',
    keyStep: 3,
    steps: [
      ['每测一个角度，就给未知量添一行方程', '把各阵元的位置用波长作单位，取阵列中心为原点。每一列记录一个阵元在不同方向上的传播相位。所有列放在一起就是阵列流形矩阵。每次观测需要相位基准一致的复数。',
        tex`p_n=\left(n-\frac{N-1}{2}\right)\frac d\lambda,\qquad u_m=\sin\theta_m`,
        tex`A_{mn}=e^{j2\pi p_nu_m},\qquad \boldsymbol y=\boldsymbol A\boldsymbol w+\boldsymbol\epsilon`],
      ['先试着只压低观测误差', '观测角域很窄时，不同阵元的响应可能十分接近。即使测了 12 个复数、只求 8 个复权值，也可能存在某种权值改动，在测得的角度里几乎互相抵消，在盲区却产生很大变化。',
        tex`\boldsymbol A\boldsymbol v\simeq\boldsymbol 0\ \Rightarrow\ \boldsymbol A(\boldsymbol w+t\boldsymbol v)\simeq\boldsymbol A\boldsymbol w`,
        tex`\theta\ \text{在盲区时，}\quad \sum_n v_n e^{j2\pi p_n\sin\theta}\ \text{可能很大}`],
      ['让大幅改变激励也付出代价', '把观测残差平方除以测点数 M，减少测点数变化对权衡尺度的影响。再加上权值模平方的惩罚。对复权值的共轭求导并令结果为零，得到可以直接求解的线性方程。这里用 α 表示实验中的正则化强度，以免与波长混淆。',
        tex`J=\|\boldsymbol A\boldsymbol w-\boldsymbol y\|^2/M+\alpha\|\boldsymbol w\|^2`,
        tex`\frac{\partial J}{\partial\boldsymbol w^*}=\frac{\boldsymbol A^{\rm H}(\boldsymbol A\boldsymbol w-\boldsymbol y)}{M}+\alpha\boldsymbol w`,
        tex`\left(\frac{\boldsymbol A^{\rm H}\boldsymbol A}{M}+\alpha\boldsymbol I\right)\widehat{\boldsymbol w}=\frac{\boldsymbol A^{\rm H}\boldsymbol y}{M}`],
      ['借 8.1 的奇异值看噪声会被放大多少', '把矩阵和数据都除以根号 M。设缩放后某个奇异值是 s。无正则化时，沿这个方向的噪声约放大到原来的 1/s 倍。加入 α 后，弱方向受到最强的抑制。若 α 太大，真实的细节也会被削掉。',
        tex`\boldsymbol B=\boldsymbol A/\sqrt M=\boldsymbol U\boldsymbol\Sigma\boldsymbol V^{\rm H},\quad \boldsymbol z=\boldsymbol y/\sqrt M`,
        tex`\boldsymbol v_i^{\rm H}\widehat{\boldsymbol w}=\frac{s_i}{s_i^2+\alpha}\,\boldsymbol u_i^{\rm H}\boldsymbol z`,
        tex`s_i=0.01,\ \alpha=0.01:\quad 100\ \longrightarrow\ 0.990`],
      ['用留出的角度核验外推', '把估计的权值代回阵因子，逐点比较未参与求解的方向。仿真实验知道无噪真值，可以算整个盲区的复场均方根误差。真实暗室只能用额外测点或独立测量复核。若阵元位置、互耦或单元方向图不准，模型本身也会偏。',
        tex`\widehat F(u)=\sum_n\widehat w_n e^{j2\pi p_nu}`,
        tex`\mathrm{RMSE}_{\rm out}=\sqrt{\frac1K\sum_{k\in\mathcal B}|\widehat F(u_k)-F(u_k)|^2}`],
      ['把异常峰值和总功率分开检查', '在本例的一维阵因子模型里，可对方向余弦积分比较相对功率。对半波长间距，交叉项的积分为零。正则化只惩罚过大的权值，不能保证功率恰好等于真值。一个高峰还要结合峰宽和全方向积分来判断。',
        tex`d=\lambda/2:\quad \int_{-1}^{1}|\widehat F(u)|^2\,\mathrm{d}u=2\sum_n|\widehat w_n|^2`],
    ],
    verify: '取 8 元、半波长间距、指向 15°、12 个观测点、正负 35°、20 dB、正则化强度 0.01。固定示例噪声后，阵列模型外推误差约 0.108，多项式约 28.245。试着只减小正则化，比较测量角域和盲区两条误差。这个算例只比较这两个模型。',
  },

  D9: {
    question: '换一副天线做比较，怎样把接收功率差换成有把握的增益？',
    start: '先把参考面移到天线端口，保证两天线远场互见、同极化、方向对准，扣除已知电缆损耗。以下用大写 G 表示以 dBi 计的增益，P 表示在同一接收机上读到的 dBm。',
    keyStep: 4,
    steps: [
      ['让共同的传播损耗在相减时消失', '保持发射天线、发射功率、距离和频率不变，用待测天线替换标准增益喇叭。把链路中的公共项记作 K。若接收机匹配，而两个接收天线的端口失配不同，接收到的功率还要各减去一项失配损耗。',
        tex`P_i=K+G_i-L_i,\quad L_i=-10\log_{10}(1-|\Gamma_i|^2)`,
        tex`G_{\rm AUT}=G_{\rm ref}+(P_{\rm AUT}-P_{\rm ref})+L_{\rm AUT}-L_{\rm ref}`],
      ['检查失配修正的正负号', '若待测件比标准件反射更多，仪器会把待测件读得更低。要求扣除失配后的天线增益，就要把多损失的部分加回。若报告的是含失配的实现增益，应从同一口径的参考增益出发，避免重复修正。',
        tex`|\Gamma_{\rm AUT}|=0.30,\quad |\Gamma_{\rm ref}|=0.08`,
        tex`G_{\rm AUT}=15.00-2.40+0.382\simeq12.98\ \mathrm{dBi}`],
      ['没有标准件时，让三副天线轮流互测', '对互易天线，把已校准、已修正失配的每对传输电平加上对应的自由空间路径损耗。由弗里斯公式，这个和就是两副天线的增益之和。若三次距离不同，路径损耗要逐次计算。',
        tex`L_{ij}=20\log_{10}\frac{4\pi R_{ij}}\lambda`,
        tex`b_{ij}=20\log_{10}|S_{21,ij}|+L_{ij}=G_i+G_j`],
      ['让要找的天线出现两次，其余各抵消一次', '先把含 A 的两式相加，再减去不含 A 的式子。B 和 C 的增益都消掉，留下两倍的 A。若只有两次测量，就不能把三个未知量分别确定。',
        tex`G_A=\tfrac12(b_{AB}+b_{AC}-b_{BC})`,
        tex`G_B=b_{AB}-G_A,\qquad G_C=b_{AC}-G_A`,
        tex`f=10\ \mathrm{GHz},\quad R=5\ \mathrm m,\quad L\simeq66.43\ \mathrm{dB}`,
        tex`(S_{AB},S_{AC},S_{BC})_{\rm dB}=(-32,-35,-38)`,
        tex`(G_A,G_B,G_C)\simeq(18.71,15.71,12.71)\ \mathrm{dBi}`],
      ['传播各项标准不确定度，说明覆盖因子', '对每个输入量，先乘以测量公式对它的偏导。各项不相关时，再把这些贡献平方相加。三天线法中各个独立传输电平的灵敏系数为正负二分之一。三次共用的测距偏差只能当作一个来源处理。',
        tex`c_i=\partial G/\partial x_i,\quad u_c^2=\sum_i c_i^2u_i^2\quad\text{（不相关）}`,
        tex`U=k u_c`],
      ['把比较法的预算写进结果', '回到比较法。标准喇叭定标、失配、距离、反射、对准、重复性这六项对结果的标准不确定度贡献依次如下，均以 dB 计。按不相关合成，保留到最后再舍入。',
        tex`u_c=\sqrt{0.25^2+0.12^2+0.10^2+0.09^2+0.08^2+0.07^2}`,
        tex`u_c\simeq0.326\ \mathrm{dB},\quad U\simeq0.65\ \mathrm{dB}\quad(k=2)`],
    ],
    verify: '在 S7 取标准喇叭 15.0 dBi、功率差 −2.4 dB，额外偏置置零。待测反射系数幅度为 0.30 时，关闭失配修正得到 12.60 dBi，开启后为 12.98 dBi。按这份预算，扩展不确定度为 0.65 dB，覆盖因子为 2，覆盖概率还取决于分布和自由度。到 8.7 把反射系数幅度调到 0.20 再回来，修正后增益应变为 12.75 dBi。',
  },

  D10: {
    question: '端口合格、增益高了 0.2 dB，就能证明手机能传两路吗？',
    start: '把验收分成三个可以单独复核的问题。整机装得下、辐射效率够高吗？第二条空间通道能可靠解调吗？两次测量差多少才足以支持改版？每个问题需要不同的证据。',
    keyStep: 3,
    steps: [
      ['用同一副手机的尺寸、相关性和效率做筛选', 'W1 工作在 3.5 GHz，中心距上限为 20 mm。总效率和 ECC 必须取自同一结构与工况。用两根并排半波振子做数量级估计，取共轭匹配、三维均匀来波，串入 30 Ω 损耗，按嵌入方向图算 ECC。此处手机的效率目标是 60%，G1 的 80% 只用于无耗双振子训练。',
        tex`\lambda_0=c/f\simeq85.65\ \mathrm{mm},\qquad d/\lambda_0\le0.2335`,
        tex`d=20\ \mathrm{mm}:\quad \rho_e\simeq0.0718,\quad \eta_{\rm tot}\simeq60.2\%`,
        tex`\rho_e\le0.1,\quad\min(\eta_{{\rm tot},1},\eta_{{\rm tot},2})\ge60\%`],
      ['把样机装回外壳再取证', '上一步的参照模型没有外壳、电池和手握。测整机时，给未激励端口接匹配负载，对两个端口分别测辐射功率和复方向图。按约定的来波环境加权计算 ECC。再在明确的传播环境中用两路可区分的导频估计信道，保持总发射功率和带宽相同。',
        tex`\eta_{{\rm tot},i}=P_{{\rm rad},i}/P_{{\rm inc},i},\qquad \boldsymbol Y=\boldsymbol H\boldsymbol X+\boldsymbol N`,
        tex`\boldsymbol X\boldsymbol X^{\rm H}=a\boldsymbol I\ \Rightarrow\ \widehat{\boldsymbol H}=\boldsymbol Y\boldsymbol X^{\rm H}/a`],
      ['对第二条流单独检查预算', '沿用 8.1 的归一化双通道，噪声白化后等分总功率。理想奇异向量收发时，第二路的信噪比由较小的奇异值决定。用相位差 5° 作反例，此时矩阵已经满秩，但第二路很弱。实际验收还要指定调制编码和允许的误块率。',
        tex`\gamma_2=(\rho/2)\sigma_2^2,\qquad C_2=\log_2(1+\gamma_2)`,
        tex`\varphi=5^\circ,\quad \gamma_2=50(1-\cos 2.5^\circ)\simeq0.0476`,
        tex`C_2\simeq0.067\ \mathrm{bit/s/Hz}`],
      ['把第二路的贡献和实际吞吐量对上', '若希望第二路达到每秒每赫兹 R₂ 比特，理想模型先给出一个必要的信噪比。再用相同频段、位置、姿态和总功率分别运行单流与双流，记录每路误块率和有效吞吐量，跨多次信道实现比较。只看信道秩或吞吐总和，无法确认两路都能稳定传输。',
        tex`\gamma_2\ge 2^{R_2}-1,\qquad R_2=1\ \Rightarrow\ \gamma_2\ge1`],
      ['对两次增益的差值单独合成不确定度', '设新版比旧版读高 0.20 dB。先把两次增益相减再求方差，展开平方会出现负的协方差项。沿用 8.6 的同一份预算，若两次测量相互独立，差值的标准不确定度要乘根号二。',
        tex`\Delta=G_{\rm new}-G_{\rm old}`,
        tex`u_\Delta^2=u_{\rm new}^2+u_{\rm old}^2-2\operatorname{cov}(G_{\rm new},G_{\rm old})`,
        tex`U_\Delta=2\sqrt{2}\,(0.326)\simeq0.92\ \mathrm{dB}`],
      ['只扣掉确实共用的那部分', '若两次共用同一只标准喇叭、同一频点与同一校准数据，并且该项以相同系数进入读数，定标偏差在差值中抵消。假设其余误差互不相关，再算一次。两种情形的差值区间都包含零，暂时无法凭这次测量断定增益提高。',
        tex`U_\Delta=2\sqrt{2(0.326^2-0.25^2)}\simeq0.59\ \mathrm{dB}`,
        tex`0.20\pm0.59\ \mathrm{dB}\quad(k=2)`],
    ],
    verify: '回到 W1，明确列出尚缺的整机方向图、效率和逐流链路记录。若要靠 0.20 dB 判优，按覆盖因子 2、差值区间下限大于零的判据，差值标准不确定度必须小于 0.10 dB。优先做同夹具、短间隔的交替测量，记录每一对差值。',
  },
};

export function DerivationNotes({ id, initiallyOpen = false, children }: {
  id: string;
  initiallyOpen?: boolean;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  if (!Object.hasOwn(notes, id)) return null;
  const note = notes[id];

  return (
    <details className="ch08-derivation-notes" data-no-math="true" open={open}
      id={!open || !children ? `deriv-${id}` : undefined}
      onToggle={event => setOpen(event.currentTarget.open)}>
      <summary><span>详细推导</span>{note.question}</summary>
      {open && <>
        <div className="ch08-derivation-content">
          <p><RichText text={note.start} /></p>
          {note.steps.map(([reason, text, ...equations], index) => {
            const key = index + 1 === note.keyStep;
            return (
              <div key={reason} className={key ? 'ch08-derivation-key' : undefined}>
                <h4><span>{index + 1}</span>{key && <strong>关键一步</strong>}{reason}</h4>
                <p><RichText text={text} /></p>
                {equations.map(equation => <Formula key={equation} display copyable={false} tex={equation} />)}
              </div>
            );
          })}
          <p className="ch08-derivation-check"><strong>动手核对</strong><RichText text={note.verify} /></p>
          {id === 'D9' && <div className="ch08-derivation-reference">
            测量不确定度的定义可查阅美国国家标准与技术研究院的
            <a href="https://physics.nist.gov/cuu/Uncertainty/combination.html" target="_blank" rel="noreferrer">不确定度合成说明</a>和
            <a href="https://physics.nist.gov/cuu/Uncertainty/coverage.html" target="_blank" rel="noreferrer">覆盖因子说明</a>。
          </div>}
        </div>
        {children && <div className="ch08-derivation-practice">{children}</div>}
        <button type="button" onClick={event => {
          const summary = event.currentTarget.closest('details')?.querySelector('summary');
          setOpen(false);
          summary?.focus({ preventScroll: true });
          summary?.scrollIntoView({ block: 'nearest' });
        }}>收起详细推导</button>
      </>}
    </details>
  );
}
