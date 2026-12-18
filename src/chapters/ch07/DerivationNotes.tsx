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

// Worked examples are fixed so that editing the shared board never moves the reference.
const tex = String.raw;
const notes: Record<string, Note> = {
  D1: {
    question: '为什么纵缝要左右交替，间距又偏偏是半个导波波长？',
    start: '先在一张金属薄板上开一条窄缝。第六章已经教过我们怎样从开口上的场算辐射。这里多了一个问题。如果缝开在波导壁上，哪一处才有足够的场来激励它？',
    keyStep: 4,
    steps: [
      ['先看窄缝中的电场', '缝沿 y 延伸，跨缝电场沿 x。对无限大理想导体平板上方求场，法线取正 z。把缝中切向电场换成等效磁流，再计入同向镜像。磁流沿缝，沿法线观察时辐射电场又回到跨缝方向。',
        tex`\boldsymbol M_s=-2\hat{\boldsymbol z}\times E_a\hat{\boldsymbol x}`,
        tex`\boldsymbol M_s=-2E_a\hat{\boldsymbol y}`],
      ['互补结构给出一个阻抗参照', '把金属和空白互换，窄缝变成窄条。对无限薄、两侧同为自由空间的理想互补屏，采用对偶馈电，布克互补关系给出归一化阻抗互为倒数。取谐振振子电阻 73.08 Ω 作估计。若加背腔或接波导，边界变了，需重算端口。',
        tex`\frac{Z_{\rm slot}}{\eta_0/2}\frac{Z_{\rm d}}{\eta_0/2}=1`,
        tex`Z_{\rm slot}=\frac{\eta_0^2}{4Z_{\rm d}}\simeq485.5\ \Omega`],
      ['沿宽壁找会被缝截断的电流', '取宽边中心线为 x = 0，宽度为 a。TE₁₀ 模的纵向磁场在宽度上呈半周期余弦分布。把原点从侧壁移到中央，余弦就变成正弦，整体符号可并入参考相位。由表面电流等于法向与磁场的叉积，横穿纵缝的电流在中心恰为零，左右两侧符号相反。',
        tex`H_{\parallel}\propto\cos\frac{\pi(x+a/2)}a`,
        tex`J_x\propto\sin\frac{\pi x}a`],
      ['用一次换边抵消半周滞后', '波导宽度方向已占去波数 π/a，沿管传播的相位常数 β 要由总波数分解得到。取时间因子 exp(jωt)。沿管走 d，相位减少 βd。把下一条缝开到中心线另一侧，跨缝激励再翻转半周。要使两缝同相，取最短正间距。',
        tex`\beta^2=k_0^2-(\pi/a)^2,\quad f_c=\frac c{2a}`,
        tex`\lambda_g=\frac{2\pi}{\beta}=\frac{\lambda_0}{\sqrt{1-(f_c/f)^2}}`,
        tex`\pi-\beta_0 d=0\quad\Rightarrow\quad d=\frac{\lambda_{g0}}{2}`],
      ['偏多少决定各缝分到多少功率', '在设计频率，驻波阵的末缝离短路端四分之一导波波长，短路变换成开路。其余缝隔半波，折算到同一面时电压幅度相等。忽略互耦且各缝谐振，归一化并联电导之和取 1。场权重 w 要先平方才是功率权重。用纵缝近似式反解偏距，b 为波导窄边。',
        tex`g_n=\frac{w_n^2}{\sum_i w_i^2}=K\sin^2\frac{\pi x_n}{a}`,
        tex`K=2.09\frac{\lambda_g}{\lambda_0}\frac ab\cos^2\frac{\pi\lambda_0}{2\lambda_g}`,
        tex`x_n=(-1)^n\frac a\pi\arcsin\sqrt{g_n/K}`],
      ['换频时，金属上的缝距没有变', '改用前向行波来估计频扫。从宽侧法线朝前进方向量正角 θ。相邻缝到远处探针的路程差带来相位提前。令总相差为零，用设计时固定的 d 消去 π。这个估计描述行波的相位关系，驻波阵离开设计频率后还需检查反射与失配。',
        tex`k_0d\sin\theta_s+\pi-\beta d=0`,
        tex`\sin\theta_s=\frac{\lambda_0}{\lambda_g}-\frac{\lambda_0}{\lambda_{g0}}`],
    ],
    verify: '选 WR-90，宽边 22.86 mm。以 10 GHz 定下导波波长 39.707 mm、缝距 19.854 mm。保持缝距，在 9、10、11 GHz 比较行波主瓣，依次约为 −8.85°、0°、+6.69°。低于截止频率 6.557 GHz 时，上面的行波公式失效。',
  },
  D2: {
    question: '2.45 GHz 的半波长有 61 mm，为什么铜片只需约 29 mm？',
    start: '取相对介电常数 4.4、厚 1.60 mm 的 FR-4 板。贴片沿 x 的长度 L 决定半波驻波能否放得下。要算这段路的电长度，先得知道场有多少留在介质里，有多少伸到空气中。',
    keyStep: 4,
    steps: [
      ['先给缝长 W 一个起点', '两条开口边沿 y 延伸，长度就是贴片宽度 W。用空气和基片的平均相对介电常数粗估半波长，得到常用起始宽度。宽度也会改变辐射电导，所以这个选择留有调整余地。',
        tex`\lambda_0=\frac c{f_0}=122.364\ \mathrm{mm}`,
        tex`W=\frac{\lambda_0}{2}\sqrt{\frac{2}{\varepsilon_r+1}}\simeq37.234\ \mathrm{mm}`],
      ['用宽厚比估算波速', '铜片越宽，相对而言越少的场从两侧伸入空气。取 u = W/h，使用宽微带线的准静态近似。让 u 趋向无穷，第二项与第一项之和正好回到基片的介电常数。',
        tex`\varepsilon_{\rm eff}\simeq\frac{\varepsilon_r+1}2+\frac{\varepsilon_r-1}{2\sqrt{1+12/u}}`,
        tex`u\simeq23.27,\quad \varepsilon_{\rm eff}\simeq4.081`,
        tex`v_p\simeq c/\sqrt{\varepsilon_{\rm eff}}`],
      ['在两个开路端之间放下半个波', '开路端电流趋于零、电压接近极值。要使波往返一次回到同一相位，最低非零谐振要求往返恰好一周。用有效开路面之间的距离 Lₑ 来计路程。',
        tex`\beta=\frac{2\pi f_0}{v_p},\qquad 2\beta L_e=2\pi`,
        tex`L_e=\frac{v_p}{2f_0}\simeq30.286\ \mathrm{mm}`],
      ['只把真正需要的长度画成铜箔', '开路端的边缘场像一小段额外电容。把它等效成一截延长的传输线，用下式估计每一端的延伸量。左端向外伸一次，右端也伸一次。已知有效长度求铜片长度时，两次都要扣掉。',
        tex`\frac{\Delta L}{h}\simeq0.412\frac{\varepsilon_{\rm eff}+0.3}{\varepsilon_{\rm eff}-0.258}\frac{u+0.264}{u+0.8}`,
        tex`\Delta L\simeq0.739\ \mathrm{mm}`,
        tex`L=L_e-2\Delta L\simeq28.809\ \mathrm{mm}`],
      ['反过来，用尺子量出的尺寸预报频偏', '板材、厚度和宽度固定，延伸量近似不变。只把铜片加长 δL，每一周要走的路就更长。新旧谐振式相除，波速消去，留下两个有效长度的比值。',
        tex`f'=\frac{v_p}{2(L_e+\delta L)}`,
        tex`\frac{f'}{f_0}=\frac{L_e}{L_e+\delta L}`],
    ],
    verify: '在 S1 保持 W 和板材不变，给 L 增加 0.50 mm，谐振频率约从 2.450 GHz 降到 2.410 GHz。若让程序重新按目标频率设计，会同时改动 W。以上长度估算适用于 W/h > 1、h/λ₀ ≤ 0.05 的薄基片。',
  },
  D3: {
    question: '两端电场反向，等效磁流怎么会同向？',
    start: '对准贴片的正上方，先遮住右端。只用左端的电场和侧壁外法向，能判定磁流沿哪一边走吗？把右端放回去时，手里的坐标轴保持不动。长度 L 方向取 x，缝长方向取 y，地板朝向贴片取正 z。',
    keyStep: 3,
    steps: [
      ['在同一时刻读两个开路端', '沿长度只放得下半个波的 TM₁₀ 模，中点是电压节点。取左端竖直电场达到正峰值的瞬间，右端就处在负峰值。下面用实际边界 x = 0 和 x = L 标记这两个位置。',
        tex`E_z(x,t)\simeq E_0\cos\frac{\pi x}L\cos\omega t`,
        tex`E_z(0,0)=E_0,\quad E_z(L,0)=-E_0`],
      ['先画侧壁外法向，再做叉乘', '第六章的等效面现在绕着贴片四周。要跨过左端面走出腔体，得朝负 x 走。要跨过右端面，则朝正 x 走。两个开口都是竖直的。正 z 是观察方向，不能把它当成两个开口共同的法向。',
        tex`\hat{\boldsymbol n}_{\rm L}=-\hat{\boldsymbol x},\quad \hat{\boldsymbol n}_{\rm R}=+\hat{\boldsymbol x}`,
        tex`\boldsymbol M_s=-2\,\hat{\boldsymbol n}\times\boldsymbol E_t`],
      ['把两个负号分别放进叉乘', '先按右手定则算 x 叉乘 z，得到负 y。左边负号来自法向，右边负号来自电场，两个叉乘都指向正 y。最后乘共同的 −2，磁流就都沿负 y。系数 2 来自薄基片近似下的地板镜像，去掉它也不改变方向。',
        tex`\hat{\boldsymbol x}\times\hat{\boldsymbol z}=-\hat{\boldsymbol y}`,
        tex`\begin{aligned}\boldsymbol M_{\rm L}&=-2(-\hat{\boldsymbol x})\times(E_0\hat{\boldsymbol z})\\&=-2E_0\hat{\boldsymbol y}\end{aligned}`,
        tex`\begin{aligned}\boldsymbol M_{\rm R}&=-2(+\hat{\boldsymbol x})\times(-E_0\hat{\boldsymbol z})\\&=-2E_0\hat{\boldsymbol y}\end{aligned}`],
      ['把时间向前拨半周', '两端电场同时反向，外法向都留在原处。两条磁流于是同时转向正 y。四分之一周期处电场刚好过零，箭头都缩为零。所谓同相，是两条磁流在整个周期逐时相等。',
        tex`\boldsymbol M_{\rm L}(t)=\boldsymbol M_{\rm R}(t)`,
        tex`M_y(t)=-2E_0\cos\omega t`],
      ['探针正对板心时，两条缝的波同时到', '沿正 z，两缝等程、极化相同，场幅是只开一条缝的两倍。保持每缝场幅不变，该方向的功率密度就是四倍。把探针朝 x 轴转过 θ，右缝少走一段。以板心为相位参考。两端的场都向外延伸，方向图模型用稍长的有效长度 Lₑ 近似两缝间距。下一组推导会算出这段延伸量。',
        tex`\Delta r=L_e\sin\theta,\qquad u=k_0\Delta r/2`,
        tex`F_E(\theta)=\frac{e^{ju}+e^{-ju}}2=\cos u`],
      ['探针转向 y 轴时，沿一条缝积分', '两缝中心仍等程，但同一条缝的两端到探针不再等程。把沿宽度均匀的磁流分成小段，先除以总宽度归一化，再乘磁流元的投影因子。零角处的正弦比值按极限取 1。',
        tex`v=\frac{k_0W}2\sin\theta`,
        tex`\frac1W\int_{-W/2}^{W/2}e^{jk_0 y\sin\theta}\,\mathrm{d}y=\frac{\sin v}{v}`,
        tex`F_H(\theta)=\cos\theta\,\frac{\sin v}v`],
      ['从辐射功率算回边缘电阻', '以单缝峰值电压 V 为参考，令单缝辐射功率等于 G₁|V|²/2。从缝轴量角 α，均匀缝的场沿长度积分给出正弦比。磁流元方向因子的平方再乘立体角权重，给出 sin³α。把功率密度积遍上半空间，按本章单缝电导近似写成下式。',
        tex`a=\frac{k_0W}2,\quad B(\alpha)=\frac{\sin(a\cos\alpha)}{\cos\alpha}`,
        tex`g(\alpha)=\frac{B^2(\alpha)\sin^3\alpha}{120\pi^2}`,
        tex`G_1=\int_0^\pi g(\alpha)\,\mathrm{d}\alpha`],
      ['还有一项功率来自两场的交叉项', '两场相加再取模平方，除了两份单缝功率，还多出两倍交叉项。沿绕缝轴的方位角平均路程差引入的余弦，得到零阶贝塞尔函数。这里按互导模型用两铜边的实际距离 L。谐振时忽略损耗，并联电导的倒数给出边缘电阻。',
        tex`J_0(b)=\frac1\pi\int_0^\pi\cos(b\cos\phi)\,\mathrm{d}\phi`,
        tex`G_{12}=\int_0^\pi g(\alpha)J_0(k_0L\sin\alpha)\,\mathrm{d}\alpha`,
        tex`R_{\rm edge}=\frac1{2(G_1+G_{12})}\simeq321.4\ \Omega`],
    ],
    verify: '用 2.45 GHz、1.6 mm 的 FR-4 设计，单缝电导约 0.969 mS，互导约 0.586 mS。再到 S2 把 TM₁₀ 换成 TM₂₀。此时两端电场同向，外法向仍然相反，两端磁流反向，正上方出现零点。哪一个符号变了？',
  },
  D4: {
    question: '四条边都有场，为什么只选其中两条？方片又有什么不同？',
    start: '试着把馈点放在贴片宽度的中线上。即使有另一个模式频率更低，馈点也可能恰好压在它的电场节点上。要解释这个现象，得先知道各模式的节点在哪儿。',
    keyStep: 4,
    steps: [
      ['把扁腔化成一个平面问题', '上下两块金属是电壁，切向电场约为零。板很薄，保留竖直电场并忽略沿高度的变化。开口边缘切向磁场较弱，先以磁壁近似。由法拉第定律，切向磁场为零对应竖直电场沿外法线的导数为零。',
        tex`\partial_x^2 E_z+\partial_y^2 E_z+k^2E_z=0`,
        tex`k=\frac{2\pi f\sqrt{\varepsilon_r}}{c},\qquad \partial_n E_z=0`],
      ['把两个方向的驻波分开求', '沿宽度把原点移到一侧，令 v = y + W/2。试设电场为两函数的乘积，代入波动方程再除以乘积。两项只依赖各自坐标，和却处处恒定，因此每一项都必须是常数。',
        tex`E_z=X(x)Y(v),\quad \frac{X''}X+\frac{Y''}Y=-k^2`,
        tex`X''=-k_x^2X,\quad Y''=-k_y^2Y`,
        tex`k_x^2+k_y^2=k^2`],
      ['边界条件只允许整数个半波', 'X 的通解由正弦和余弦组成。左侧导数为零，正弦项系数消失。右侧导数也为零，要求 kₓL 为 π 的整数倍。沿宽度重复一遍。指标为零表示该方向场不变，两个指标同时为零只给出静态解。',
        tex`X=A\cos k_xx+B\sin k_xx`,
        tex`k_x=\frac{m\pi}L,\qquad k_y=\frac{n\pi}W`,
        tex`E_z=E_0\cos\frac{m\pi x}L\cos\frac{n\pi v}W`,
        tex`f_{mn}=\frac{c}{2\sqrt{\varepsilon_r}}\sqrt{\left(\frac mL\right)^2+\left(\frac nW\right)^2}`],
      ['用正上方探针逐边求和', 'TM₁₀ 在两条端边的磁流同向。每条侧边却从正值连续变到负值。正上方没有沿边的相位差，前后两半面积正好抵消。转到斜向，积分里多了传播相位，不能直接把所有方向的侧边贡献都删去。',
        tex`M_x(x,\pm W/2)=\mp2E_0\cos\frac{\pi x}{L}`,
        tex`\int_0^L\cos\frac{\pi x}L\,\mathrm{d}x=\frac L\pi[\sin\pi-\sin0]=0`],
      ['转过九十度检查方片', '把两轴交换，TM₁₀ 和 TM₀₁ 的场图互相变换。方片在各向同性、结构与边界对称时，旋转前后完全重合，两个正交模式也就同频。给一条轴加边缘延伸时，另一条轴要作对应的修正。只给 L 加长会人为制造频差。',
        tex`L=W\quad\Rightarrow\quad f_{10}=f_{01}`,
        tex`E_{z,01}(x,0)=E_0\cos(\pi/2)=0`],
    ],
    verify: '在 S2 先让 W = L，再切换 TM₁₀ 与 TM₀₁。频率相同，节点线转过 90°。沿宽度增大时，比较理想腔频率，TM₀₁ 会下降。矩形和方形的边缘近似不同，别把切换公式时的跳变当成物理突变。若探针仍在 y = 0，它与该模的耦合仍很弱。频率相近并不能保证两个模式都被激励。',
  },
  D5: {
    question: '找到了 50 Ω 的位置，为什么最深的谷还在目标频率右边？',
    start: '先让贴片本身在 2.45 GHz 谐振，再用半径 0.65 mm 的同轴探针接上 50 Ω 馈线。移动探针主要改变它取到的驻波电压。探针穿过基片这一小段，还会多带来一个电抗。',
    keyStep: 5,
    steps: [
      ['固定同一份场，换一个取电压的位置', '用峰值相量表示同一谐振模式。沿长度，电压从边缘极大降到中心为零。用这个模式的总实功率 P 定义各个取样位置所对应的等效并联电阻。两式相除时 P 消去，电压比自然要平方。',
        tex`V(x_0)\simeq V_{\rm edge}\cos(\pi x_0/L)`,
        tex`R(x_0)=\frac{|V(x_0)|^2}{2P}`,
        tex`R(x_0)=R_{\rm edge}\cos^2(\pi x_0/L)`],
      ['从靠近左端的半片中找解', '取 0 到 L/2，余弦单调且非负，开方可以直接取正根。用 7.2 的辐射边缘电阻作近似。若目标电阻超过边缘电阻，移动馈点就没有实数解。口径耦合和邻近耦合还得考虑耦合强度。',
        tex`x_0=\frac L\pi\arccos\sqrt{\frac{50}{R_{\rm edge}}}`,
        tex`R_{\rm edge}\simeq321.4\ \Omega,\quad x_0\simeq10.69\ \mathrm{mm}`],
      ['离开谐振点，先写并联导纳', '在单个谐振附近，用并联 RLC 代替贴片。电阻取刚才馈点处的 R。电容、电感的电纳在谐振时刚好抵消。利用谐振条件消去电感，再把频率写成比值 r。',
        tex`Y=\frac1R+j\left(\omega C-\frac1{\omega L_c}\right)`,
        tex`\omega_0^2 L_cC=1,\quad Q_t=\omega_0RC,\quad r=f/f_0`,
        tex`RY=1+ju,\qquad u=Q_t(r-1/r)`],
      ['把串联探针加到阻抗一侧', '探针像一小段串联电感。先将贴片导纳取倒数，才可以加探针电抗。用电短、细直探针的近似式在 f₀ 处估计 Xₚ，k 取介质中的波数，rₚ 是探针半径。附近频率按电感电抗正比于频率处理。',
        tex`k=k_0\sqrt{\varepsilon_r},\quad k_0=2\pi f_0/c`,
        tex`X_p\simeq\frac{\eta_0 k_0h}{2\pi}\left[\ln\frac{2}{kr_p}-0.5772\right]`,
        tex`Z_{\rm in}=\frac R{1+ju}+j rX_p`],
      ['找到哪一侧的虚部能补偿感抗', '分子分母同乘 1−ju。频率高于 f₀ 时，u 为正，贴片的虚部为负，能抵消一部分正的探针感抗。同时实部也在变，所以反射最小点要由整个复阻抗求出。',
        tex`\operatorname{Re}Z_{\rm in}=\frac R{1+u^2}`,
        tex`\operatorname{Im}Z_{\rm in}=rX_p-\frac{Ru}{1+u^2}`,
        tex`\Gamma=\frac{Z_{\rm in}-Z_0}{Z_{\rm in}+Z_0},\quad S_{11,\rm dB}=20\lg|\Gamma|`],
      ['最后才读目标频率和扫频谷底', '取 1.60 mm 的 FR-4、损耗角正切 0.02、总 Q 约 27.28。按 10.69 mm 代入。在 2.450 GHz，贴片本身电抗为零，探针的感抗仍完整保留。',
        tex`Z_{\rm in}(f_0)\simeq(49.92+j13.67)\ \Omega`,
        tex`|\Gamma(f_0)|\simeq0.1355`],
    ],
    verify: '沿用 10.69 mm 算例，2.450 GHz 处约 −17.36 dB，采样谷底却在约 2.462 GHz，约 −28.4 dB。若在 S3 直接把电阻调到 50 Ω，内部保留未取整的位置，读数会变成约 −17.37 dB 和 −28.6 dB。两次都没有达到目标点低于 −20 dB 的要求。换成理想内嵌馈电再试。',
  },
  D6: {
    question: '为什么换了低损耗板，效率提高，带宽反倒变窄？',
    start: '假设贴片里暂存了一份能量。下一小段时间里，有多少变成了向外的电磁波，又有多少变成了热？端口只能感受到总共流走了多少，接收机却只用得上辐射出去的那部分。',
    keyStep: 3,
    steps: [
      ['同一份储能，分开记录功率', '在谐振附近，把周期平均总储能记为 U。每个通道都用同一个 U 定义品质因数。把各通道功率相加，除以 ω₀U，因此相加的是 Q 的倒数。下标依次代表空间辐射、介质、导体和表面波。',
        tex`Q_i=\frac{\omega_0 U}{P_i},\qquad P_t=\sum_iP_i`,
        tex`\frac1{Q_t}=\frac1{Q_{\rm rad}}+\frac1{Q_d}+\frac1{Q_c}+\frac1{Q_{\rm sw}}`],
      ['用材料和几何尺寸估算三项', '薄基片先忽略表面波功率。介质项由损耗角正切给出，铜损项约为板厚除以趋肤深度。辐射项由薄矩形贴片的无耗带宽经验式反算，系数 3.77 是近似值。这里 h 和自由空间波长要用相同单位。',
        tex`Q_d\simeq\frac1{\tan\delta},\qquad Q_c\simeq h\sqrt{\pi f_0\mu_0\sigma}`,
        tex`\frac1{Q_{\rm rad}}\simeq\sqrt2\cdot3.77\frac{\varepsilon_r-1}{\varepsilon_r^2}\frac WL\frac h{\lambda_0}`],
      ['效率只取流向空间的份额', '用辐射功率除以天线接受的总有功功率。分子分母都有同一份储能，约去后得到两个 Q 的比。若只增加材料损耗，辐射 Q 近似不变，总 Q 下降，效率便随之下降。若从入射功率算起，还需扣除端口反射。',
        tex`\eta_{\rm rad}=\frac{P_{\rm rad}}{P_t}=\frac{1/Q_{\rm rad}}{1/Q_t}=\frac{Q_t}{Q_{\rm rad}}`,
        tex`\eta_{\rm total}=(1-|\Gamma|^2)\eta_{\rm rad}`],
      ['把驻波比门槛改写成失谐范围', '假定单谐振、中心匹配、无额外串联电抗。沿用上一组推导的失谐量 u，归一化阻抗是 1/(1+ju)。代入反射系数，取模，再用驻波比上限 s 解出允许的最大失谐量。',
        tex`\Gamma=\frac{-ju}{2+ju},\quad |\Gamma|^2=\frac{u^2}{4+u^2}`,
        tex`|\Gamma|\le\frac{s-1}{s+1}\quad\Rightarrow\quad |u|\le\frac{s-1}{\sqrt s}`],
      ['上下边界正好互为倒数', '记 r 为频率与谐振频率之比。将 r 换成 1/r，失谐量只换符号，因此在两个带边有 rₗ = 1/rₕ。两边界相减便得到相对带宽。此处 s 取 2，对应反射约 −9.54 dB。',
        tex`u=Q_t(r-1/r),\quad r_{\rm H}r_{\rm L}=1`,
        tex`\mathrm{FBW}=r_{\rm H}-r_{\rm L}=\frac{s-1}{Q_t\sqrt s}`,
        tex`s=2\quad\Rightarrow\quad\mathrm{FBW}=\frac1{\sqrt2 Q_t}`],
      ['用一块板核对功率和', '2.45 GHz、厚 1.6 mm 的 FR-4，损耗角正切 0.02，铜电导率取 5.8×10⁷ S/m。算得辐射、介质和导体 Q 约为 63.2、50、1198。若天线接受 1 W，约 0.432 W 辐射，0.546 W 耗在介质，0.023 W 耗在铜上，末位有舍入误差。',
        tex`Q_t\simeq\left(\frac1{63.2}+\frac1{50}+\frac1{1198}\right)^{-1}\simeq27.28`],
    ],
    verify: '在 S4 按同一频率分别重算尺寸。FR-4 从 1.60 mm 加厚到 3.20 mm，带宽约从 2.59% 增至 3.74%，效率从 43.2% 增至 61.4%。换成 1.575 mm、相对介电常数 2.2、损耗角正切 0.0009 的板，带宽约 1.56%，效率约 92.1%。厚板还要检查表面波和馈电电抗。',
  },
  D7: {
    question: '两个同频的正交模，为什么要故意把它们错开一点？',
    start: '在方片上同时激起两条互相垂直的场分量。若两者同相，合成场只沿一条斜线来回摆动。要让场尖端画圆，还需要两个分量等幅、相差四分之一周。只接一根馈线，怎样得到这段时间差？',
    keyStep: 3,
    steps: [
      ['让两个模式分居工作频率两侧', '轻微切角改变两种驻波看到的边界。把两谐振频率的算术平均值记为 f₀，相对间隔记为 Δ。选择能近似等强激励两模的馈点，先假设两模 Q 相同。',
        tex`\Delta=\frac{f_b-f_a}{f_0}`,
        tex`f_a=f_0(1-\Delta/2),\quad f_b=f_0(1+\Delta/2)`],
      ['同一频率下，一路在谐振点右边，另一路在左边', '采用 exp(jωt)。把每个模式写成单谐振的复响应。在 f₀ 处，低频模 a 的失谐量为正，相位滞后。高频模 b 正好相反。Δ 很小时，展开并只保留一阶项。',
        tex`u_i=Q(f/f_i-f_i/f),\quad A_i=\frac1{1+ju_i}`,
        tex`u_a(f_0)\simeq Q\Delta,\quad u_b(f_0)\simeq-Q\Delta`],
      ['两路各让出 45°', '两个分母近似互为共轭，所以模相等，相位一正一负。要使 b 相对 a 超前 90°，每一路只需偏离零相位 45°。由此倒推出频率间隔。交换两路会改变旋向，轴比不变。',
        tex`\arg A_b-\arg A_a\simeq2\arctan(Q\Delta)`,
        tex`2\arctan(Q\Delta)=90^\circ\Rightarrow\Delta\simeq1/Q`],
      ['将频差换成切角的起始面积', '小扰动模型用总切除面积占比的两倍估算频差。方形边长为 a，若两个对角各切掉一个等腰直角三角形，直角边为 b，两块合计面积为 b²。这个估算适合给出初值，实际还要用两模频率和轴比校准。',
        tex`\frac{\Delta S}{S}=\frac{b^2}{a^2}\simeq\frac1{2Q}`,
        tex`Q=40\quad\Rightarrow\quad b/a\simeq0.112`],
      ['用两个反向旋转的圆来量椭圆', '把两个正交场写成一对反向旋转的圆分量，其幅度正比于下式两个组合的模。两圆同向叠加时得到长半轴，相反时得到短半轴。以小圆和大圆的幅度比 ρ 求轴比，正圆对应 ρ = 0。',
        tex`C_\pm=|A_b\pm jA_a|,\quad \rho=\frac{\min(C_+,C_-)}{\max(C_+,C_-)}`,
        tex`\mathrm{AR}=\frac{1+\rho}{1-\rho},\quad \mathrm{AR}_{\rm dB}=20\lg\mathrm{AR}`],
      ['频率偏开多少，圆就会明显变扁', '在最佳分裂附近，令 t 表示相对中心的失谐量。把两路响应通分，两个圆分量的公共分母消去。要求轴比不超过 3 dB，就能算出左右带边。两端 t 之差再除以 2Q，便得到相对轴比带宽。',
        tex`t=2Q(f/f_0-1),\quad u_{a,b}\simeq t\pm1`,
        tex`\rho\simeq\frac{|t|}{\sqrt{4+t^2}}\le\frac{10^{3/20}-1}{10^{3/20}+1}`,
        tex`|t|\lesssim0.347,\qquad \mathrm{FBW}_{\rm AR}\simeq\frac{0.347}Q`],
    ],
    verify: '在 S5 选单馈、Q = 40、失衡 0 dB。把频率分裂调到 2.50%，对应总切角面积约 1.25%，3 dB 轴比带宽约 0.87%。完整响应在中心的轴比约 0.05 dB，一阶近似才恰好是零。改用理想双馈时，相差可以由馈电网络直接提供。',
  },
  D8: {
    question: '从一块贴片到手机天线和反射面，哪些长度仍由波长决定？',
    start: '把贴片缩进手机边框、排进毫米波封装，或者铺成反射面，图纸上的尺寸都在变。先问一句，眼下要控制的是一条路径上的驻波，还是相邻单元到观察点的相位差？',
    keyStep: 1,
    steps: [
      ['在电场节点处接上短路壁', '沿 TM₁₀ 贴片的长度走到一半，竖直电场本来就是零。在此放一面竖直金属壁，切向电场为零的条件已满足。保留一侧，沿短路到开路的方向量距离 s。短路处电压为零，开路处电流为零，最短路径只需四分之一波长。',
        tex`V(s)\propto\sin(\beta s),\quad I(s)\propto\cos(\beta s)`,
        tex`\cos(\beta\ell)=0\quad\Rightarrow\quad\ell_{\min}=\lambda_d/4`],
      ['将短路壁收成一个脚', '短路脚变窄，平面倒 F 天线的电流还要沿宽度绕行一段。用短路脚未覆盖的宽度近似这段绕行。若短路壁重新铺满全宽，第二项就消失。空气填充时用自由空间波速。',
        tex`\ell_{\rm est}=L_1+(L_2-W_s)`,
        tex`f_{\rm est}\simeq\frac c{4\ell_{\rm est}}`],
      ['缩小外形时，别漏算地板上的电流', '把主要辐射电流和回流区域一起包进半径为 a 的球。对电小、无耗、单一最低阶球模，楚氏下限给出辐射 Q 的尺度。按单谐振匹配估算可用带宽。实际手机的净空只能帮助估计电磁尺寸，不能直接量出这个球。',
        tex`ka=\frac{2\pi a}{\lambda_0},\qquad Q_{\min}=\frac1{(ka)^3}+\frac1{ka}`,
        tex`\mathrm{FBW}\lesssim\frac1{\sqrt2\,Q_{\min}}`],
      ['排进封装时，检查单元能否照到目标方向', '第五章的相控阵通过逐元延迟抵消传播路程差。相邻间距 d，扫描角从法线量起。即使阵因子在目标方向同相，贴片自己的功率方向图仍会随偏角衰减。将功率包络拟合为余弦的 q 次方，分贝换算用 10。',
        tex`\Delta\phi_{\rm feed}=-k_0d\sin\theta_s`,
        tex`\Delta G_{\rm elem}=10\lg(\cos^q\theta_s)`],
      ['换成无源反射面，先扣掉入射波已有的相位差', '采用 exp(jωt)。设周期为 p，相邻单元多给的相位滞后为 ΔΦ，实际反射系数相位步进就是 −ΔΦ。沿同一切向坐标给入射和反射方向定正负。令出射路程补回入射和单元两项滞后，得到所选反射波束的方向。',
        tex`k_0p\sin\theta_r-k_0p\sin\theta_i-\Delta\Phi=0`,
        tex`\sin\theta_r=\sin\theta_i+\frac{\lambda_0\Delta\Phi}{2\pi p}`],
    ],
    verify: '在 S7 分别检验三件事。空气中取 L₁、L₂、短路脚宽为 22、14、5.5 mm，估算谐振约 2.457 GHz，实物还受地板和外壳影响。取 q = 1.2，扫到 60° 时单元贡献约 −3.61 dB。正入射、周期 λ₀/4、相位滞后步进 60° 时，目标反射角约 41.8°。若正弦超出 ±1，这一级没有实传播方向。',
  },
  D9: {
    question: '两个反射谷越来越远，为什么可用的连续带宽反而缩小？',
    start: '在主贴片上方再放一块寄生贴片。两者都能储能，只有第一块直接连到馈线。要判断中间那段频率能不能用，先把第二块对端口的影响折算回第一块。',
    keyStep: 4,
    steps: [
      ['先让两块贴片各自谐振', '用两组并联谐振器描述两个模式。R 给出谐振时的实阻抗，Q 给出离开谐振点后电纳变化有多快。先把两谐振频率都设为 2.45 GHz，取 R₁ 为 100 Ω，R₂ 为 50 Ω，两个 Q 都为 40。',
        tex`u_i=Q_i(f/f_i-f_i/f)`,
        tex`Y_i=(1+ju_i)/R_i,\qquad i=1,2`],
      ['第二块没有独立馈线，令外加电流为零', '用理想导纳倒相器描述两块之间的耦合，互导纳写成 jJ，J 的单位是西门子。第二块没有外加电流，仍可由第一块感应出电压。先从第二个方程把它解出来。',
        tex`I_1=Y_1V_1+jJV_2`,
        tex`0=jJV_1+Y_2V_2`,
        tex`V_2=-\frac{jJ}{Y_2}V_1`],
      ['消去感应电压，回到一个端口', '把 V₂ 代回第一式。两个虚数相乘，j 与 −j 的乘积为正。把输入导纳取倒数得到阻抗。若 J 降为零，第二个谐振器就完全退出端口计算。',
        tex`Y_{\rm in}=\frac{I_1}{V_1}=Y_1+\frac{J^2}{Y_2}`,
        tex`Z_{\rm in}=\frac1{Y_{\rm in}}`],
      ['先算两个谷之间的中心点', '在共同谐振频率，两块的电纳虚部都为零。对 50 Ω 馈线，纯电阻的驻波比不超过 2，要求电阻在 25 到 100 Ω 之间。因此中心电导不能超过 0.040 S。代入两个电阻，可直接求出让中心刚好合格的最大耦合。',
        tex`Y_{\rm in}(f_1)=1/R_1+J^2R_2`,
        tex`0.010+50J^2\le0.040`,
        tex`J\le\sqrt{0.030/50}\simeq0.02449\ \mathrm S`],
      ['从低频往上扫，遇到不合格点就断开', '每当驻波比穿过 2，就在相邻采样点间插值估计一个边界。分别求出每段的宽度，取最长的一段。若有指定业务频段，还要检查同一段能否从头到尾覆盖它。',
        tex`s(f)=\frac{1+|\Gamma(f)|}{1-|\Gamma(f)|}`,
        tex`\mathrm{FBW}_{\max}=\frac{\max_i(f_{{\rm H},i}-f_{{\rm L},i})}{f_1}`],
    ],
    verify: '在 S6 用上述等频双谐振参数。J = 0.020 S 时中心驻波比为 1.50，连续带宽约 4.72%。调至 0.025 S，中心驻波比升到 2.0625，频带断成两段，最长一段只剩约 2.54%。J 是电路模型参数，要把它换成实际层距还需标定。',
  },
  D10: {
    question: '一块 40 mm 见方的 Wi-Fi 板，怎样才算覆盖了整个频带？',
    start: 'W1 要求线极化，工作范围是 2400 至 2483.5 MHz。以 50 Ω 为参考，整段驻波比都要不超过 2。先用理想内嵌馈电、单谐振和 FR-4 做一次验算，再故意换一处条件，看还有多少余量。',
    keyStep: 3,
    steps: [
      ['从两个端点重新确定设计中心', '这里要照顾两个带边。两端相加除以二，得到算术中心。用总跨度除以它，算出所需相对带宽。后面判断合格时仍用原始带边，避免百分比取整带来的误差。',
        tex`f_c=(2400+2483.5)/2=2441.75\ \mathrm{MHz}`,
        tex`\mathrm{FBW}_{\rm req}=\frac{83.5}{2441.75}\simeq3.42\%`],
      ['先核尺寸，再重新找馈点', '相对介电常数 4.4，损耗角正切 0.02。用 7.2 按新中心重算 W、L，再按 7.4 反求 50 Ω 位置。以下每行依次列宽、长、内嵌深度，单位均为毫米。宽度方向每侧只余约 1.32 mm，实际还要放下地板边距和馈线。',
        tex`h=1.60\quad(37.36,\ 28.91,\ 10.72)`,
        tex`h=3.20\quad(37.36,\ 28.20,\ 10.44)`],
      ['让同一个连续区间包住两个带边', '从扫频中取出每一段驻波比不超过 2 的连续区间。左端要早于或等于 2400，右端要晚于或等于 2483.5。用带边与合格区间端点的差定义两侧余量，负数表示缺口。双谐振时尤其要防止两个端点分属两段。',
        tex`[2400,2483.5]\subseteq[f_{\rm L},f_{\rm H}]`,
        tex`m_{\rm L}=2400-f_{\rm L},\quad m_{\rm H}=f_{\rm H}-2483.5`,
        tex`\min(m_{\rm L},m_{\rm H})\ge0`],
      ['把厚板的余量直接写成 MHz', '薄板的合格区间约为 2410.3 至 2473.6 MHz，两头都缺。加厚后重新设计长度和馈点，合格区间约为 2396.6 至 2487.7 MHz。两侧余量都只有几兆赫，估算辐射效率也只有约 61%。',
        tex`m_{\rm L}\simeq3.4\ \mathrm{MHz},\quad m_{\rm H}\simeq4.2\ \mathrm{MHz}`],
      ['固定已经蚀刻好的铜片，再换板材参数', '制造之后，W、L 和厚度不会随介电常数重新设计。对同一块 3.20 mm 板，分别以 4.2 和 4.6 重算有效介电常数与边缘延伸，再反算谐振。频偏远大于刚才的余量，标称样件合格还不足以保证批量交付。',
        tex`f_r=\frac{c}{2(L+2\Delta L)\sqrt{\varepsilon_{\rm eff}}}`,
        tex`f_r(4.2)\simeq2495.4\ \mathrm{MHz}`,
        tex`f_r(4.6)\simeq2391.4\ \mathrm{MHz}`],
    ],
    verify: '在 W1 用 3.20 mm 板，内嵌深度 10.44 mm。两端驻波比约为 1.90、1.88。只换成同位置、半径 0.65 mm 的同轴探针，低端驻波比升到约 3.23。回查 7.4，哪一项串联电抗又出现了？实板还应复测整个频带的反射、效率和方向图。',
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
    <details className="ch07-derivation-notes" data-no-math="true" open={open}
      id={!open || !children ? `deriv-${id}` : undefined}
      onToggle={event => setOpen(event.currentTarget.open)}>
      <summary><span>详细推导</span>{note.question}</summary>
      {open && <>
        <div className="ch07-derivation-content">
          <p><RichText text={note.start} /></p>
          {note.steps.map(([reason, text, ...equations], index) => {
            const key = index + 1 === note.keyStep;
            return (
              <div key={reason} className={key ? 'ch07-derivation-key' : undefined}>
                <h4><span>{index + 1}</span>{key && <strong>关键一步</strong>}{reason}</h4>
                <p><RichText text={text} /></p>
                {equations.map(equation => <Formula key={equation} display copyable={false} tex={equation} />)}
              </div>
            );
          })}
          <p className="ch07-derivation-check"><strong>动手核对</strong><RichText text={note.verify} /></p>
        </div>
        {children && <div className="ch07-derivation-practice">{children}</div>}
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
