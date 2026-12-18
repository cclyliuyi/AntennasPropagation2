import { useState, type ReactNode } from 'react';
import { Formula } from '../../components/Formula.tsx';
import { RichText } from '../../components/RichText.tsx';

type Note = {
  question: string;
  equation: string;
  meaning: string;
  steps: [reason: string, text: string, ...equations: string[]][];
  keyStep: number;
  verify: string;
  reference?: [label: string, url: string];
};

// These fixed calculations are references, independent of the student's editable designs.
// D1–D6 keep the original worked-step identifiers and their simulation presets.
const tex = String.raw;
const notes: Record<string, Note> = {
  D7: {
    question: '一份导频沿两条路到达，怎样写进第八章的矩阵？',
    equation: tex`h_{21}=\sum_\ell a_\ell e^{-j2\pi f_c\tau_\ell}`,
    meaning: '只让基站第一个端口发射，读取手机第二个端口。每条路径都送来同一份信号的副本。各条路径的复振幅相加，才得到矩阵中的这一个数。',
    keyStep: 3,
    steps: [
      ['先固定发送端与接收端', '在很短的一次测量中固定手机位置。略去噪声，令第二个发射端口静默。在第八章的矩阵里沿第二行读取，已知发出的非零导频，就能反算出这个通道。这里用复数表示幅度和相位。',
        tex`y_2=h_{21}x_1+h_{22}x_2`,
        tex`x_2=0\quad\Rightarrow\quad h_{21}=y_2/x_1`],
      ['把路程变成时间，再变成相位', '在空气中近似取光速。载频为 f_c 的正弦信号晚到一段时间，相当于同一时刻读到了更早的相位。用正的时间指数，传播项的相位就带负号。',
        tex`\tau_\ell=R_\ell/c,\quad \lambda=c/f_c`,
        tex`e^{j2\pi f_c(t-\tau_\ell)}=e^{j2\pi f_c t}e^{-j2\pi R_\ell/\lambda}`],
      ['检查各条路径是否携带相同的包络', '把天线响应、扩散和反射等因素装进复系数 a_ℓ。选最先到达的一路为钟表零点。若信号带宽 B 与最大相对时延的乘积远小于 1，可以忽略包络变化，提出公共的导频。即便包络几乎没变，载波仍可能多转好几圈。',
        tex`y_2(t)=\sum_\ell a_\ell x_1(t-\tau_\ell)e^{-j2\pi f_c\tau_\ell}`,
        tex`B(\tau_{\max}-\tau_{\min})\ll 1`,
        tex`y_2(t)\approx x_1(t-\tau_{\min})\,h_{21}`],
      ['用时差排除共同的发射时刻', '同次发射的两份副本相减，得到的时差只对应多走的路。要从两个峰直接读出时差，探测脉冲还得足够窄。在宽带接收机里，如果两路包络明显错开，上一行的近似就需要重新检查。',
        tex`\Delta\tau=\frac{R_2-R_1}{c},\quad \Delta\varphi_{\rm prop}=-2\pi f_c\Delta\tau`,
        tex`\Delta R=30\ \mathrm m\ \Rightarrow\ \Delta\tau\approx100\ \mathrm{ns}`],
    ],
    verify: '把第二条路多走的距离从 30 m 改到 60 m，时差应加倍。若只看到一路的读数变化，还不能断定手机能否把两路数据分开，仍需检查整张信道矩阵。',
  },
  D1: {
    question: '功率还够用，地球会不会先挡住直达波？',
    equation: tex`\frac{P_r}{P_t}=G_tG_r\left(\frac{\lambda}{4\pi R}\right)^2`,
    meaning: '先假设远区的收发天线极化一致、阻抗匹配，沿直达方向的增益固定。两端相距 R，距离加倍时，接收功率降到四分之一。还得检查直达路径能否越过地平线。',
    keyStep: 4,
    steps: [
      ['从发射端推到接收天线所在的球面', '发射天线接受功率 P_t。各向同性源在半径 R 的球面上均匀分配功率。沿接收机方向乘上线性增益 G_t，得到平均功率密度，单位为瓦每平方米。接收端能取得多少功率，还取决于第三章的有效面积。',
        tex`S=\frac{P_tG_t}{4\pi R^2},\qquad A_e=\frac{G_r\lambda^2}{4\pi}`,
        tex`P_r=SA_e=P_tG_tG_r\left(\frac{\lambda}{4\pi R}\right)^2`],
      ['把两副天线的增益分离出去', '把两端都换成单位增益天线，取发射功率与接收功率之比。取对数后，平方变成系数 2。换算成常用单位时，频率以 GHz 计，距离以 km 计。地形剖面用近水平的跨距近似 R。',
        tex`L_{\rm fs}=10\log_{10}\left(\frac{4\pi R}{\lambda}\right)^2`,
        tex`L_{\rm fs}\approx92.45+20\log_{10} f_{\rm GHz}+20\log_{10}R_{\rm km}`,
        tex`6\ \mathrm{GHz},\ 40\ \mathrm{km}\quad\Rightarrow\quad L_{\rm fs}\approx140.05\ \mathrm{dB}`],
      ['先找一座塔的切线', '设地球半径为 a，塔高为 h。地心到切点的半径与视线垂直，用勾股定理求切线段。塔高远小于地球半径，可忽略平方项。两端各画一条切线，恰好相接时就是光滑地球上的视距极限。',
        tex`d_h^2=(a+h)^2-a^2=2ah+h^2`,
        tex`d_h\simeq\sqrt{2ah},\qquad d_{\rm LoS}\simeq d_{h_t}+d_{h_r}`],
      ['把两条弯曲轨迹换成一条直线和一条圆弧', '地面向下弯，近水平射线在折射率随高度降低时也向下弯。短弧在水平距离 x 处下沉约为曲率乘 x² 的一半。将地面下沉量减去射线下沉量，就能拉直射线，用等效地球半径作图。取折射率接近 1、垂直梯度近似恒定。',
        tex`\frac{x^2}{2a_e}\simeq\frac{x^2}{2a}-\frac{x^2}{2\rho}`,
        tex`\frac{1}{\rho}\simeq-\frac{dn}{dh},\qquad n=1+10^{-6}N`,
        tex`k_e=\frac{a_e}{a}\simeq\frac{1}{1+a\,10^{-6}dN/dh}`],
      ['核实长度单位，再把地球凸起加到剖面', '取地球半径 6371 km，折射度梯度为每千米 −39 个 N 单位，得到 k_e 约 1.33。用 4/3 作标准情形。从发射端量起距离 x，把弧顶到弦的高度减去各点相对弧顶的下沉量。下式最后一行中长度须统一单位。',
        tex`d_{\rm LoS}(\mathrm{km})\simeq4.12\left(\sqrt{h_t(\mathrm m)}+\sqrt{h_r(\mathrm m)}\right)`,
        tex`b(x)\simeq\frac{(d/2)^2-(x-d/2)^2}{2a_e}=\frac{x(d-x)}{2a_e}`],
      ['为什么还要沿线找最小余隙', '光滑地表上，用塔顶连线的高度减去当地凸起。令 u 为到发射端的距离占全长的比例，余隙是 u 的二次函数。令导数为零，若极小点落在路径外，就取较矮一端。只有两塔等高时，最低点才在跨距中间。',
        tex`u=x/d,\quad b_{\max}=d^2/(8a_e)`,
        tex`h_c=h_t+(h_r-h_t)u-4b_{\max}u(1-u)`,
        tex`u_*=\frac12+\frac{h_t-h_r}{8b_{\max}}\quad(b_{\max}>0)`],
    ],
    verify: '在 S2 取 40 km、两端各高 45 m。标准条件下两端视距之和约 55.3 km，中点凸起约 23.54 m。把等效半径因子换成 2/3，中点凸起增至 47.09 m。哪怕平地也已高过直达线。',
    reference: ['ITU-R P.525 自由空间衰减计算', 'https://www.itu.int/rec/R-REC-P.525/en'],
  },
  D2: {
    question: '从半波长程差出发，怎样算出两座塔各要多高？',
    equation: tex`r_1\simeq\sqrt{\frac{\lambda d_1d_2}{d_1+d_2}}`,
    meaning: '在沿途每个截面，把直达线到障碍物顶部的净空与该处的第一菲涅耳区半径相比。全程最小的比值决定哪一处最需要处理。常用的 0.6 是净空设计判据。',
    keyStep: 3,
    steps: [
      ['沿用第六章的波面叠加', '在两塔之间放一张垂直于直达线的假想平面。平面中心到两端的距离分别为 d₁ 和 d₂。考察偏离中心 r 的小面元，发射端到面元、面元到接收端这两段路都变长了。',
        tex`d=d_1+d_2,\qquad R_i=\sqrt{d_i^2+r^2}`,
        tex`\Delta(r)=R_1+R_2-d`],
      ['用半个波长标出相位的分界', '面元的场相对中心多滞后半圈时，程差恰是半个波长。继续往外，每再滞后半圈就划出一个新带。第一区内相位连续变化了半圈，相邻两带的合成贡献趋向互相抵消。固定两焦点间的距离，经过面元的总路程为常数，这些点在空间中构成旋转椭球面。',
        tex`k\Delta(r_n)=n\pi\quad\Rightarrow\quad\Delta(r_n)=n\lambda/2`,
        tex`R_1+R_2=d+n\lambda/2,\quad n=1,2,\ldots`],
      ['给两个差式分别乘上共轭根式', '直接用数万米长的两段路相减，很难看出只有厘米量级的差从哪里来。用平方差把 r² 提到分子。偏离量远小于两段轴向距离时，分母中的根式可以近似为相应的轴向距离。',
        tex`R_i-d_i=\frac{R_i^2-d_i^2}{R_i+d_i}=\frac{r^2}{R_i+d_i}\simeq\frac{r^2}{2d_i}`,
        tex`\frac{n\lambda}{2}\simeq\frac{r_n^2}{2}\left(\frac1{d_1}+\frac1{d_2}\right)`,
        tex`r_n^2\simeq n\lambda\frac{d_1d_2}{d}`],
      ['先看中点，再沿全程找最差处', '总长一定时，两段距离的乘积在中点最大。对 6 GHz、40 km 链路，取波长约 0.04997 m，中点边缘的程差只有约 2.50 cm，横向半径却超过 22 m。山脊不在中点时，半径最大的地方未必最危险。',
        tex`d_1d_2=d^2/4-(d_1-d/2)^2`,
        tex`r_{1,\max}\simeq\frac{\sqrt{\lambda d}}{2}=22.35\ \mathrm m`,
        tex`r_1(\mathrm m)\simeq17.32\sqrt{\frac{d_{1,\mathrm{km}}d_{2,\mathrm{km}}}{f_{\rm GHz}\,d_{\rm km}}}`],
      ['把塔高、地形和地球凸起放在同一基准上', '取两端天线顶点的标高 H₁、H₂。在距起点 x 的截面线性插值得到视线标高，再减去地面标高和地球凸起。净空取正表示仍能看到对面。两端地面同高且塔均高 45 m，中点山丘高 20 m 时，这里只剩很窄的缝。',
        tex`z_{\rm LoS}=H_1+(H_2-H_1)x/d`,
        tex`h_c=z_{\rm LoS}-z_{\rm terrain}-b(x)`,
        tex`h_c=45-20-23.54\simeq1.46\ \mathrm m,\quad h_c/r_1\simeq0.065`],
      ['把净空判据反解成塔高', '用单个薄刃估算时，净空为半径的六成，对应的附加绕射损耗接近零，9.5 会解释原因。这里两塔等高，地形对称，最差处在中点。若只升高一座塔，中点视线只能升高一半，还要重新寻找全程最差位置。',
        tex`h_c\ge0.6r_1\quad\Rightarrow\quad \nu=-\sqrt{2}\,h_c/r_1\le-0.849`,
        tex`H_{\min}\simeq20+23.544+0.6\times22.353\simeq56.96\ \mathrm m`],
    ],
    verify: '在 S3 把两座塔同时升到 57 m，比较净空与 13.41 m 的目标。接着只改工作频率到 900 MHz。山脊没有动，第一菲涅耳区半径增至约 57.7 m，原方案还能通过吗？',
    reference: ['ITU-R P.526 菲涅耳区与绕射', 'https://www.itu.int/rec/R-REC-P.526/en'],
  },
  D3: {
    question: '从边界条件到反射系数，垂直极化为什么多出一个因子？',
    equation: tex`\Gamma=\frac{E_r}{E_i}=|\Gamma|e^{j\phi_\Gamma}`,
    meaning: '先在反射点比较入射场和反射场。反射系数的模给出振幅比，辐角给出反射额外引入的相移。离开地面后沿途积累的相位还要另算。',
    keyStep: 4,
    steps: [
      ['把电流写进介质参数', '取时间因子 e^{jωt}，空气和地面均为非磁性介质。把安培环路定律中的传导电流和位移电流相加，提取公共因子，得到复相对介电常数。电导率 σ 用 S/m，真空波长用 m。',
        tex`\boldsymbol J+j\omega\boldsymbol D=(\sigma+j\omega\varepsilon_0\varepsilon_r)\boldsymbol E`,
        tex`\sigma+j\omega\varepsilon_0\varepsilon_r=j\omega\varepsilon_0\varepsilon_c`,
        tex`\varepsilon_c=\varepsilon_r-j\frac{\sigma}{\omega\varepsilon_0}\simeq\varepsilon_r-j60\lambda\sigma`],
      ['找出决定边界匹配的法向波数', '地面为水平面，取 z 轴向上，x 轴沿地面指向接收机。入射面是 xz 面。掠射角 ψ 从地面量起。沿地面每个位置的相位都要匹配，所以三列波的切向波数相同。用地中波数的平方减去切向分量的平方，便得到法向分量的平方。',
        tex`s=\sin\psi,\quad k_x=k_0\cos\psi,\quad k_{z,i}=-k_0s`,
        tex`k_{z,t}^2=k_0^2\varepsilon_c-k_x^2,\quad k_{z,t}=-k_0 q`,
        tex`q=\sqrt{\varepsilon_c-\cos^2\psi},\quad \Re q\ge0,\quad \Im q\le0`],
      ['水平极化直接匹配切向电场', '选取上式的根，让波进入地面后衰减。水平极化的电场沿 y 轴。将入射电场归一为 1，透射电场记作 T。由平面波关系，传播方向翻转时，切向磁场的符号也翻转。边界上没有外加面电流，两侧切向场连续。消去 T 即可。',
        tex`\boldsymbol H=\frac{\boldsymbol k\times\boldsymbol E}{\omega\mu_0}`,
        tex`E_y:\quad 1+\Gamma_h=T`,
        tex`H_x:\quad s(1-\Gamma_h)=qT`,
        tex`s-q=(s+q)\Gamma_h\quad\Rightarrow\quad \Gamma_h=\frac{s-q}{s+q}`],
      ['垂直极化改用切向磁场消元', '现在电场在入射面内。入射与反射的电场基矢都取竖直分量向上，水平分量因而相反。两波在空气中沿同一方向的磁场振幅比也为 Γ_v。把透射磁场相对入射磁场的比记作 U。由磁场反求电场时，要除以介电常数，这就是额外因子的来历。',
        tex`\hat e_i=(s,0,\cos\psi),\quad\hat e_r=(-s,0,\cos\psi)`,
        tex`\boldsymbol E=-\frac{\boldsymbol k\times\boldsymbol H}{\omega\varepsilon}`,
        tex`H_y:\quad 1+\Gamma_v=U`,
        tex`E_x:\quad s(1-\Gamma_v)=\frac{q}{\varepsilon_c}U`,
        tex`(\varepsilon_c s+q)\Gamma_v=\varepsilon_c s-q`,
        tex`\Gamma_v=\frac{\varepsilon_c s-q}{\varepsilon_c s+q}`],
      ['用两个极端位置检查符号', '对这里的有限介电常数地面，贴近掠射时 s 趋于零，两种系数都趋于 −1。再考虑无损地面，令垂直极化分子为零，平方后可解出布儒斯特掠射角。此时振幅为零，相位没有定义。存在损耗时一般只能找到幅度最小的伪布儒斯特角，附近的相位连续变化。',
        tex`\varepsilon_r s_B=\sqrt{\varepsilon_r-1+s_B^2}`,
        tex`(\varepsilon_r^2-1)s_B^2=\varepsilon_r-1\quad\Rightarrow\quad s_B^2=\frac1{\varepsilon_r+1}`,
        tex`\tan\psi_B=\frac1{\sqrt{\varepsilon_r}}\quad(\varepsilon_r>1)`],
      ['让粗糙的地面只贡献相干的镜面部分', '反射点的高度偏差 z 会使来回两段路各改变约 z sinψ。取额外相差的绝对值达到 π/2 作为粗糙度尺度。若高度服从零均值高斯分布，对各点相量取平均，用高斯分布的特征函数得到镜面场折减系数。这里只计算镜面分量，散到其他方向的场未计入。',
        tex`|\delta\phi|\simeq 2k_0|z|\sin\psi,\qquad h_{\rm crit}=\frac{\lambda}{8\sin\psi}`,
        tex`\rho_s=\mathbb E\!\left[e^{j2k_0 z\sin\psi}\right]=e^{-2(k_0\sigma_h\sin\psi)^2}`,
        tex`\Gamma_{\rm eff}=\rho_s\Gamma`],
    ],
    verify: '在 S4 取 1 GHz、中等地面、粗糙度为零，掠射角调至 14.5°。两种极化的反射场幅度比约为 0.875 和 0.0016。再换海水，垂直极化的极小值约为 0.21，仍有反射。',
  },
  D4: {
    question: '手机在 B 点为什么会弱这么多？怎样从两条路径推到远区四次方律？',
    equation: tex`\frac{P_r}{P_{\rm dir}}=\left|1+a e^{j\phi}\right|^2=1+a^2+2a\cos\phi`,
    meaning: '把直达波的箭头定为长度 1、相位 0。反射波到达手机时，相对长度为 a，相对角度为 φ。最后一项可以为负。当两支箭头近乎反向且长度相近，合成场会很小。',
    keyStep: 3,
    steps: [
      ['用镜像把折线变成直线', '沿用 4.2 的镜像法。基站高 h_t，手机高 h_r，两者水平相距 d。把基站对平地作镜像后，反射路径的两段正好接成一条直线。对两段斜距作平方差，得到精确程差。分母没有近似成 2d，近距离街道尤其需要保留这一点。',
        tex`r_d=\sqrt{d^2+(h_t-h_r)^2},\qquad r_r=\sqrt{d^2+(h_t+h_r)^2}`,
        tex`\Delta r=r_r-r_d=\frac{4h_th_r}{r_r+r_d}`,
        tex`\tan\psi=(h_t+h_r)/d`],
      ['沿每条路径分别走一遍', '固定天线和导频，假定两路的收发增益相同，比较接收极化上的同一场分量。球面波振幅按路径长度的倒数变化，传播相位按每波长一整圈滞后。把共同的激励及方向因子写成 K。只有反射那一路还要乘一次复反射系数。',
        tex`k=2\pi/\lambda,\quad E_d=K\frac{e^{-jkr_d}}{r_d}`,
        tex`E_r=K\Gamma\frac{e^{-jkr_r}}{r_r}`,
        tex`E=E_d+E_r=E_d\left(1+\Gamma\frac{r_d}{r_r}e^{-jk\Delta r}\right)`],
      ['提出直达波，再把合成场乘以它的共轭', '用同一点关闭反射后的读数作基准，两路一起转过的公共相位在取模时消失。剩下的相位差包含两部分。反射相位加上多走这段路造成的滞后，注意滞后带负号。接收功率正比于沿接收极化的场幅平方。直接相加两份功率会漏掉交叉项。',
        tex`a=|\Gamma|\,\frac{r_d}{r_r},\qquad \phi=\arg\Gamma-k\Delta r`,
        tex`\frac{P_r}{P_{\rm dir}}=(1+ae^{j\phi})(1+ae^{-j\phi})`,
        tex`=1+a^2+a(e^{j\phi}+e^{-j\phi})=1+a^2+2a\cos\phi`,
        tex`\phi=0:\ (1+a)^2,\qquad \phi=\pi:\ (1-a)^2`],
      ['把 3.5 GHz 街道的 B 点代进去', '取水平极化、中等平地、粗糙度为零，基站高 10 m，手机高 1.5 m，水平距离 33.5 m。两路相差十圈多一点。忽略整圈后，传播只多滞后约 3.50°，而地面反射贡献了接近 180°。分贝换算对功率比取十倍常用对数。',
        tex`r_d=34.5615\ \mathrm m,\quad r_r=35.4189\ \mathrm m`,
        tex`\Delta r=0.85738\ \mathrm m\approx10.00972\lambda`,
        tex`\psi=18.95^\circ,\quad \Gamma_h\simeq0.84086\,e^{j179.99^\circ}`,
        tex`a\simeq0.8205,\quad\phi\simeq179.99^\circ-3.50^\circ=176.49^\circ`,
        tex`P_r/P_{\rm dir}\simeq0.0353,\quad 10\log_{10}(0.0353)\simeq-14.52\ \mathrm{dB}`],
      ['分清站在原地关反射和从 A 走到 B', '在 B 点关掉反射，损耗从 88.62 dB 回到直达斜距对应的 74.10 dB。若从 A 走来，两点都有反射。A 点两支箭头只差 22.55°，反射原本还帮了忙。由 A 到 B，多走的路程差仅改变约 3.66 cm，已经足以使两路的相对相位明显改变。',
        tex`\Delta r_B-\Delta r_A\simeq0.85738-0.89401=-0.03663\ \mathrm m`,
        tex`P_B(\mathrm{dBm})-P_A(\mathrm{dBm})=68.728-88.624\simeq-19.90\ \mathrm{dB}`],
      ['换到开阔平地，寻找最后一个相对峰值', '只在水平距离远大于天线高度时，把两路振幅中的斜距都近似为 d，程差用上面的精确式近似。另取光滑理想掠射 Γ = −1。用欧拉公式把两个相量之差写成正弦，令 x 表示半个传播相差。距离增加时 x 逐渐减小，最后一次达到相对峰值的位置就是本节使用的断点。',
        tex`\Delta r\simeq 2h_th_r/d,\qquad x=k\Delta r/2\simeq\frac{2\pi h_th_r}{\lambda d}`,
        tex`1-e^{-j2x}=e^{-jx}(e^{jx}-e^{-jx})=2j e^{-jx}\sin x`,
        tex`P_r/P_{\rm fs}(d)\simeq4\sin^2 x`,
        tex`x=\pi/2\quad\Rightarrow\quad d_{\rm bp}=4h_th_r/\lambda`,
        tex`x=\pi/6\quad\Rightarrow\quad P_r\simeq P_{\rm fs}(d),\quad d=3d_{\rm bp}`],
      ['再走远，才能把正弦换成自变量', '到达断点时 x 仍有 π/2，远不能用小角近似。继续走到 x 远小于 1，干涉因子才额外贡献一个距离平方的倒数。乘上自由空间功率，波长恰好消去。结论要求两端增益固定，且光滑平地、理想反射和视距假设都成立。',
        tex`4\sin^2 x\simeq4x^2=\left(\frac{4\pi h_th_r}{\lambda d}\right)^2`,
        tex`P_r\simeq P_tG_tG_r\left(\frac{\lambda}{4\pi d}\right)^2\left(\frac{4\pi h_th_r}{\lambda d}\right)^2`,
        tex`P_r\simeq P_tG_tG_r\frac{h_t^2h_r^2}{d^4}`],
    ],
    verify: '切到 S5 的 900 MHz 算例，取理想掠射、基站高 30 m、手机高 1.5 m。相对自由空间的最后一个峰约在 540 m，交回自由空间参考线约在 1.62 km。到 5 km 时，精确双径损耗约 114.94 dB，渐近式给出 114.89 dB。',
    reference: ['Tse 与 Viswanath《无线通信基础》第 2 章第 2.1.5 节', 'https://web.stanford.edu/~dntse/Chapters_PDF/Fundamentals_Wireless_Communication_chapter2.pdf'],
  },
  D5: {
    question: '只剩半个波面，为什么功率只剩四分之一？',
    equation: tex`\nu=\sqrt{2}\,\frac{h}{r_1},\qquad J=-20\log_{10}|F(\nu)|`,
    meaning: '用第一菲涅耳区半径衡量遮挡的严重程度。刃顶高出视线时 h 为正，正好等于 9.3 中净空的相反数。F 是剩余波面贡献的场与无遮挡场之比，J 是附加损耗，单位为 dB。',
    keyStep: 3,
    steps: [
      ['把无限薄的直边当成积分下限', '设一块不透波的半平面横向无限延伸，刃顶在视线上方 h 处。取横坐标 u、竖坐标 z，原点在视线上。沿用 9.3 的小偏移近似，在主要贡献区内把缓慢变化的振幅视为常量。对所有未被遮挡的面元求和。',
        tex`\Delta(u,z)\simeq \frac{u^2+z^2}{2}\left(\frac1{d_1}+\frac1{d_2}\right)`,
        tex`E(h)\propto\int_h^\infty\int_{-\infty}^{\infty} e^{-jk\Delta(u,z)}\,du\,dz`],
      ['与无遮挡的场相除，消去横向积分', '指数中的平方和可以拆成两个相乘的相位因子。横向的积分范围没有改变，相除后只剩竖直方向。再选择新的高度单位，让相位写成 πt²/2，分子与分母的换元系数也会消掉。',
        tex`k\Delta(0,z)\simeq\pi z^2/r_1^2=\pi t^2/2`,
        tex`t=\sqrt2\,z/r_1,\qquad \nu=\sqrt2\,h/r_1=-\sqrt2\,h_c/r_1`,
        tex`F(\nu)=\frac{\int_\nu^\infty e^{-j\pi t^2/2}\,dt}{\int_{-\infty}^\infty e^{-j\pi t^2/2}\,dt}`],
      ['先用对称性求擦边值', '被积函数只含 t 的平方，左右两半的复积分完全相同。刃顶刚好贴着视线时，分子保留右半边。无需先算复杂积分，就能知道场幅与功率各剩多少。',
        tex`F(0)=\frac12,\quad P_r/P_{\rm fs}=|F(0)|^2=\frac14`,
        tex`J(0)=-10\log_{10}(1/4)\simeq6.02\ \mathrm{dB}`],
      ['把任意刃高的计算变成量弦长', '利用菲涅耳积分的端点值 C(∞) = S(∞) = 1/2，分母等于 1 − j。分子从渐近点减去刃顶对应的坐标。科努螺线上量出的弦长要除以无遮挡全弦长 √2，才是归一化场幅。',
        tex`C(v)-jS(v)=\int_0^v e^{-j\pi t^2/2}\,dt`,
        tex`F(\nu)=\frac{1+j}{2}\left[\left(\tfrac12-C(\nu)\right)-j\left(\tfrac12-S(\nu)\right)\right]`,
        tex`|F(\nu)|=\frac{\sqrt{(1/2-C(\nu))^2+(1/2-S(\nu))^2}}{\sqrt2}`],
      ['回到 9.3 的山丘', '把中点山丘暂时等效成一片薄刃。两塔各高 45 m 时，刃顶在视线下，仍然会损失约 5.22 dB。按六成净空设计时，精确积分会给出轻微的相长，常用工程近似在这里按零附加损耗处理。宽山顶、多道山脊和地面反射都可能改变实际结果。',
        tex`h_c/r_1\simeq0.0651\quad\Rightarrow\quad\nu\simeq-0.0921,\quad J\simeq5.22\ \mathrm{dB}`,
        tex`h_c/r_1=0.6\quad\Rightarrow\quad\nu\simeq-0.8485,\quad J\simeq-0.37\ \mathrm{dB}`],
    ],
    verify: '在 S6 先让刃顶齐平，再升到 ν = 1。沿螺线找新的起点，弦长缩短，损耗增至约 13.86 dB。把刃顶退回视线下方，检查曲线是否始终单调。',
    reference: ['ITU-R P.526 单刃绕射与工程近似', 'https://www.itu.int/rec/R-REC-P.526/en'],
  },
  D6: {
    question: '同一座中波台，为什么海面与陆地的场强能相差这么多？',
    equation: tex`E=E_0 A,\qquad E_0=\frac{300\sqrt{P_{\rm kW}}}{d_{\rm km}}\ \mathrm{mV/m}`,
    meaning: '把短垂直单极子在理想导电地面上的参考场强记为 E₀。有限电导地面的影响由场幅衰减因子 A 描述。比较同频率、同辐射功率、同距离的两处接收点时，只需比较 A。',
    keyStep: 3,
    steps: [
      ['先划清双径近似的边界', '收发端都贴近有限电导地面时，直射与镜面反射几乎抵消。解有损半空间的边界问题还会出现沿界面传播的场。下面采用短垂直单极子、均匀平地的诺顿模型近似，用给定的经验式估算幅度。单靠两条几何射线无法推导这个经验式。',
        tex`E_{\rm total}=E_{\rm dir}+E_{\rm refl}+E_{\rm surf}`],
      ['先算理想地面的读数', '第四章的无损短单极子在理想地面以上半空间辐射，水平方向的线性增益为 3。由均方根场强与平均功率密度的关系，取自由空间波阻抗约 120π Ω。将瓦换成千瓦、米换成千米，再把 V/m 换成 mV/m。',
        tex`E_0^2\simeq120\pi\,\frac{3P}{4\pi d^2}=\frac{90P}{d^2}`,
        tex`E_0=\frac{\sqrt{90\times1000 P_{\rm kW}}}{1000d_{\rm km}}\ \mathrm{V/m}`],
      ['把路程换成与地质有关的数值距离', '在相同电场下，传导电流与真空位移电流之比为 x。沿用 9.4 的复相对介电常数，实际介质中的传导与位移之比为 x/ε_r。用模型给出的角 b 合并材料参数，数值距离 p 即为无量纲量。下式 d 和 λ 用相同的长度单位。',
        tex`x=\frac{\sigma}{2\pi f\varepsilon_0}\simeq\frac{18000\,\sigma}{f_{\rm MHz}},\qquad \tan b=\frac{\varepsilon_r+1}{x}`,
        tex`p=\frac{\pi d}{\lambda x}\cos b=\frac{\pi d}{\lambda\sqrt{x^2+(\varepsilon_r+1)^2}}`],
      ['代入平地衰减拟合式，检查两个极限', '数值距离很小时第一项趋近 1，第二项趋于零。很大时，指数项衰减快，留下有理式分子、分母的最高次项。固定频率与地面后 p 正比于路程，所以在平地模型仍适用的远段，场幅近似按距离平方的倒数下降。',
        tex`A\simeq\frac{2+0.3p}{2+p+0.6p^2}-\sqrt{\frac p2}\,e^{-0.6p}\sin b`,
        tex`p\gg1:\quad A\simeq\frac{0.3p}{0.6p^2}=\frac1{2p}`],
      ['把 1 MHz、1 kW 的场强落到 50 km 处', '参考场强为 6 mV/m。中等地面相对介电常数 15、电导率 0.005 S/m，海水取 80 和 5 S/m。海水使数值距离缩小近千倍。两地的场强都按同一个参考值换算。',
        tex`p_{\rm land}\simeq5.740,\qquad E_{\rm land}\simeq6\times0.12583=0.755\ \mathrm{mV/m}`,
        tex`p_{\rm sea}\simeq0.00583,\qquad E_{\rm sea}\simeq6\times0.99791=5.99\ \mathrm{mV/m}`],
    ],
    verify: '在 S7 改变电导率并查看适用范围。实验用 80 除以频率数值的立方根估算平地距离上限，频率取 MHz，距离取 km。超出后应改用包含地球曲率的地波预测方法。',
    reference: ['ITU-R P.368 地波传播预测方法', 'https://www.itu.int/rec/R-REC-P.368/en'],
  },
  D8: {
    question: '一份设计里，哪些读数能写入同一张链路预算？',
    equation: tex`P_r=P_t+G_t+G_r-L_{\rm fs}+\delta_{\rm env}`,
    meaning: '功率用 dBm，天线增益用 dBi，损耗和环境修正用 dB。先算一次自由空间基准，再加入同一条链路相对该基准的变化。附加损耗为正时，修正项取负。',
    keyStep: 2,
    steps: [
      ['W1 先算没有山丘时的接收功率', '用 6 GHz、40 km 微波链路做固定算例。发射端 27 dBm，两端各 35 dBi，不计馈线和其他损耗。弗里斯公式的线性乘法取对数后化为加减。',
        tex`P_{\rm fs}=27+35+35-140.05=-43.05\ \mathrm{dBm}`],
      ['同一座山丘只扣一次', '两塔各高 45 m，中点山丘高 20 m，取标准等效地球半径和单刃模型。S3 从最差净空换算出的损耗，与 S6 在同一位置按同一几何参数计算的是同一项。净空比本身没有分贝单位。若换成多刃估计，就用新结果替换原估计。',
        tex`\delta_{\rm env}=-J=-5.22\ \mathrm{dB}`,
        tex`P_r=-43.05-5.22=-48.27\ \mathrm{dBm}`,
        tex`M=P_r-P_{\min}=-48.27-(-75)=26.73\ \mathrm{dB}`],
      ['把功率余量和几何净空分开验收', '上例的接收功率高于门限，净空却只有第一菲涅耳区半径的 6.5%。若任务同时要求六成净空，功率余量再大也无法替代它。先改变塔高，再分别复查两个条件。',
        tex`M\ge0,\qquad \min_x\frac{h_c(x)}{r_1(x)}\ge0.6`],
      ['W2 核对距离基准，避免重复扣损耗', '双径总损耗已经包含扩散。预算采用水平距离 d 对应的自由空间损耗，所以只填两者之差。以 9.4 的 B 点为例，若改为原地关反射，参考距离就变成更长的直达斜距。两种基准得出的最终总损耗完全一致。',
        tex`\delta_{\rm env}=L_{\rm fs}(d)-L_{\rm 2ray}`,
        tex`73.83-88.62=-14.79\ \mathrm{dB}`,
        tex`L_{\rm fs}(r_d)-L_{\rm 2ray}=74.10-88.62=-14.52\ \mathrm{dB}`],
      ['W3 直接比较场强', '地波任务的 A 以理想导电地面上的短单极子场强为参考。先把场强与门限换成相同单位再取比。以 1 MHz、1 kW、中等地面、50 km 的固定算例为例，若门限取 1 mV/m，还差约 2.44 dB。给定接收天线及其负载后，才能进一步把场强换成端口功率。',
        tex`M_E=20\log_{10}\frac{E}{E_{\min}}=20\log_{10}\frac{0.755}{1}\simeq-2.44\ \mathrm{dB}`],
    ],
    verify: '把 W1 的两座塔同时升到 57 m。先检查标准条件，再用等效半径因子 2/3 复核。记录净空比与功率余量各自的变化，并在报告中注明选用的地形模型。',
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
    <div className="p9-proof" data-no-math="true">
      <Formula display copyable={false} tex={note.equation} />
      <p><RichText text={note.meaning} /></p>
      <details className="p9-notes" open={open} id={!open || !children ? 'deriv-' + id : undefined}
        onToggle={event => setOpen(event.currentTarget.open)}>
        <summary><span>详细推导</span>{note.question}</summary>
        {open && <>
          <div className="p9-content">
            {note.steps.map(([reason, text, ...equations], index) => {
              const key = index + 1 === note.keyStep;
              return (
                <div key={reason} className={key ? 'p9-key' : undefined}>
                  <h4><span>{index + 1}</span>{key && <strong>关键一步</strong>}{reason}</h4>
                  <p><RichText text={text} /></p>
                  {equations.map(equation => <Formula key={equation} display copyable={false} tex={equation} />)}
                </div>
              );
            })}
            <p className="p9-check"><strong>动手核对</strong><RichText text={note.verify} /></p>
            {note.reference && <p className="p9-ref">
              延伸阅读　<a href={note.reference[1]} target="_blank" rel="noreferrer">{note.reference[0]}</a>
            </p>}
          </div>
          {children && <div className="p9-practice">{children}</div>}
          <button type="button" onClick={event => {
            const summary = event.currentTarget.closest('details')?.querySelector('summary');
            setOpen(false);
            summary?.focus({ preventScroll: true });
            summary?.scrollIntoView({ block: 'nearest' });
          }}>收起详细推导</button>
        </>}
      </details>
    </div>
  );
}
