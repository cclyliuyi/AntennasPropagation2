import type { ActiveChapter } from '../data/bookCatalog.ts';
import { C0 } from '../kernel/constants.ts';
import { ruzeLossDb } from '../kernel/aperture/ruze.ts';
import { specificRain } from '../kernel/propAtmo/rain.ts';

export type FittingLabId = 'array-pattern' | 'ruze-dish' | 'rain-curve' | 'two-ray-tower';

export interface FittingParamSpec {
  key: string;
  label: string;
  symbol: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  initialValue: number;
}

export interface FittingSamplePoint {
  x: number;
  yMeasured: number;
  yTrue: number;
}

export interface FittingLabScenario {
  id: FittingLabId;
  chapter: ActiveChapter;
  section: string;
  title: string;
  instrumentTag: string;
  brief: string;
  xLabel: string;
  yLabel: string;
  yMin: number;
  yMax: number;
  targetRmse: number;
  rmseUnit: string;
  formulaTex: string;
  params: FittingParamSpec[];
  hiddenTrueParams: Record<string, number>;
  xGrid: number[];
  noiseStd: number;
  evaluateModel: (x: number, params: Record<string, number>) => number;
  buildPythonCode: (params: Record<string, number>, rmse: number) => string;
  buildMatlabCode: (params: Record<string, number>, rmse: number) => string;
}

/**
 * Deterministic seeded PRNG (Mulberry32) so noisy measured datasets are reproducible
 * in unit tests and can be refreshed cleanly with a new seed index.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussianNoise(rng: () => number, std: number): number {
  const u1 = Math.max(rng(), 1e-7);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * std;
}

/**
 * Normalized uniform linear array factor in dB (clamped at -30 dB floor) with d = 0.5 lambda.
 */
function ulaPatternDb(thetaDeg: number, nElements: number, scanDeg: number): number {
  const N = Math.max(2, Math.round(nElements));
  const psi = Math.PI * (Math.sin((thetaDeg * Math.PI) / 180) - Math.sin((scanDeg * Math.PI) / 180));
  const denom = N * Math.sin(psi / 2);
  const af = Math.abs(Math.sin(psi / 2)) < 1e-8 ? 1 : Math.abs(Math.sin((N * psi) / 2) / denom);
  return Math.max(-30, 20 * Math.log10(Math.max(af, 1e-4)));
}

/**
 * Two-ray flat-earth path loss relative to 1 W transmit with hr = 2 m, f = 900 MHz.
 */
function twoRayPathLossDb(distM: number, htM: number): number {
  const f = 900e6;
  const lam = C0 / f;
  const hr = 2.0;
  const d1 = Math.hypot(distM, htM - hr);
  const d2 = Math.hypot(distM, htM + hr);
  const dPhi = (2 * Math.PI * (d2 - d1)) / lam;
  // Ground reflection coefficient approx -1 at grazing incidence
  const eRe = 1 / d1 - Math.cos(dPhi) / d2;
  const eIm = Math.sin(dPhi) / d2;
  const fieldMag = Math.hypot(eRe, eIm);
  const prRatio = Math.pow((lam / (4 * Math.PI)) * fieldMag, 2);
  return Math.min(140, Math.max(40, -10 * Math.log10(Math.max(prRatio, 1e-16))));
}

export const PARAMETER_FITTING_SCENARIOS: FittingLabScenario[] = [
  {
    id: 'array-pattern',
    chapter: 5,
    section: '5.5',
    title: '暗室方向图切面辨识：反推相控阵单元数 N 与扫描角 θ₀',
    instrumentTag: '微波暗室方向图实测 · 含 ±0.8 dB 接收机噪声',
    brief:
      '某半波间距均匀相控阵在暗室测得一组带噪声的归一化方向图散点。请调节阵元数 N 与电扫角 θ₀，使理论阵因子曲线穿过实测主瓣与第一副瓣，将均方根误差压入 1.60 dB 以内。',
    xLabel: '观测方位角 θ (°)',
    yLabel: '归一化方向图 |AF| (dB)',
    yMin: -30,
    yMax: 2,
    targetRmse: 1.6,
    rmseUnit: 'dB',
    formulaTex: '|\\mathrm{AF}(\\theta)|_{\\mathrm{dB}} = 20\\lg\\left|\\frac{\\sin\\left(\\frac{N\\pi}{2}(\\sin\\theta - \\sin\\theta_0)\\right)}{N\\sin\\left(\\frac{\\pi}{2}(\\sin\\theta - \\sin\\theta_0)\\right)}\\right|',
    params: [
      { key: 'N', label: '阵元数量', symbol: 'N', unit: '元', min: 4, max: 16, step: 1, initialValue: 6 },
      { key: 'scanDeg', label: '主瓣电扫角', symbol: 'θ₀', unit: '°', min: -35, max: 35, step: 1, initialValue: 0 },
    ],
    hiddenTrueParams: { N: 10, scanDeg: 20 },
    xGrid: Array.from({ length: 49 }, (_, i) => -60 + i * 2.5),
    noiseStd: 0.75,
    evaluateModel: (x, p) => ulaPatternDb(x, p.N ?? 8, p.scanDeg ?? 0),
    buildPythonCode: (p, rmse) => `import numpy as np
N = ${Math.round(p.N)}
theta0_deg = ${p.scanDeg.toFixed(1)}
theta = np.linspace(-60, 60, 241)
psi = np.pi * (np.sin(np.deg2rad(theta)) - np.sin(np.deg2rad(theta0_deg)))
af = np.where(np.abs(np.sin(psi / 2)) < 1e-8, 1.0, np.abs(np.sin(N * psi / 2) / (N * np.sin(psi / 2))))
af_db = np.maximum(-30.0, 20.0 * np.log10(np.maximum(af, 1e-4)))
print(f"Fitted ULA: N={N}, theta0={theta0_deg:.1f} deg, RMSE={${rmse.toFixed(2)}:.2f} dB")`,
    buildMatlabCode: (p, rmse) => `N = ${Math.round(p.N)};
theta0_deg = ${p.scanDeg.toFixed(1)};
theta = linspace(-60, 60, 241);
psi = pi * (sind(theta) - sind(theta0_deg));
af = abs(sin(N * psi / 2) ./ (N * sin(psi / 2)));
af(abs(sin(psi / 2)) < 1e-8) = 1.0;
af_db = max(-30, 20 * log10(max(af, 1e-4)));
fprintf('Fitted ULA: N=%d, theta0=%.1f deg, RMSE=%.2f dB\\n', N, theta0_deg, ${rmse.toFixed(2)});`,
  },
  {
    id: 'ruze-dish',
    chapter: 6,
    section: '6.6',
    title: '射电望远镜高频增益退化辨识：反推 Ruze 面板精度 ε_rms',
    instrumentTag: '星体定标增益测试 · 1–20 GHz 频段实测',
    brief:
      '某 D = 12 m 抛物面反射天线在 1–20 GHz 测得实测增益曲线，在高频段出现明显的 Ruze 滚降。请调节面板均方根误差 ε_rms 与基准口径效率 η₀，使理论曲线吻合实测点（RMSE ≤ 0.65 dB）。',
    xLabel: '工作频率 f (GHz)',
    yLabel: '实测天线增益 G (dBi)',
    yMin: 35,
    yMax: 66,
    targetRmse: 0.65,
    rmseUnit: 'dB',
    formulaTex: 'G(f) = 10\\lg\\left[\\eta_0\\left(\\frac{\\pi D f}{c_0}\\right)^2\\right] - 685.8\\left(\\frac{\\varepsilon_{\\mathrm{rms}}}{\\lambda}\\right)^2',
    params: [
      { key: 'epsMm', label: '面板均方根误差', symbol: 'ε_rms', unit: 'mm', min: 0.2, max: 3.0, step: 0.05, initialValue: 0.4 },
      { key: 'eta0', label: '低频基准口径效率', symbol: 'η₀', unit: '', min: 0.45, max: 0.85, step: 0.01, initialValue: 0.72 },
    ],
    hiddenTrueParams: { epsMm: 1.45, eta0: 0.62 },
    xGrid: Array.from({ length: 20 }, (_, i) => 1 + i),
    noiseStd: 0.35,
    evaluateModel: (fGhz, p) => {
      const lam = C0 / (fGhz * 1e9);
      const idealG = 10 * Math.log10((p.eta0 ?? 0.62) * Math.pow((Math.PI * 12) / lam, 2));
      return idealG - ruzeLossDb(p.epsMm ?? 1.0, fGhz);
    },
    buildPythonCode: (p, rmse) => `import numpy as np
C0 = 299792458.0
D = 12.0
eps_mm = ${p.epsMm.toFixed(2)}
eta0 = ${p.eta0.toFixed(2)}
f_ghz = np.arange(1.0, 21.0, 1.0)
lam_mm = (C0 / (f_ghz * 1e9)) * 1e3
G_dbi = 10 * np.log10(eta0 * (np.pi * D / (lam_mm * 1e-3)) ** 2) - 685.8 * (eps_mm / lam_mm) ** 2
print(f"Fitted Ruze dish: eps={eps_mm:.2f} mm, eta0={eta0:.2f}, RMSE={${rmse.toFixed(2)}:.2f} dB")`,
    buildMatlabCode: (p, rmse) => `C0 = 299792458.0;
D = 12.0;
eps_mm = ${p.epsMm.toFixed(2)};
eta0 = ${p.eta0.toFixed(2)};
f_ghz = 1:20;
lam_mm = (C0 ./ (f_ghz * 1e9)) * 1e3;
G_dbi = 10 * log10(eta0 * (pi * D ./ (lam_mm * 1e-3)).^2) - 685.8 * (eps_mm ./ lam_mm).^2;
fprintf('Fitted Ruze dish: eps=%.2f mm, eta0=%.2f, RMSE=%.2f dB\\n', eps_mm, eta0, ${rmse.toFixed(2)});`,
  },
  {
    id: 'rain-curve',
    chapter: 10,
    section: '10.3',
    title: 'Ka/Ku 多频段降雨衰减拟合：反推实时降雨率 R',
    instrumentTag: '星地信标多频段雨衰监测 · ITU-R P.838-3',
    brief:
      '某地面站同时监测 10–35 GHz 多个频点的每公里水平极化雨衰散点。请拖动降雨率 R（mm/h），使 ITU-R P.838-3 模型曲线落入实测容差带（RMSE ≤ 0.65 dB/km）。',
    xLabel: '载波频率 f (GHz)',
    yLabel: '单位比雨衰 γ_R (dB/km)',
    yMin: 0,
    yMax: 16,
    targetRmse: 0.65,
    rmseUnit: 'dB/km',
    formulaTex: '\\gamma_R(f) = k_H(f)\\, R^{\\alpha_H(f)}',
    params: [
      { key: 'rainMmH', label: '降雨率', symbol: 'R', unit: 'mm/h', min: 5, max: 80, step: 1, initialValue: 15 },
    ],
    hiddenTrueParams: { rainMmH: 42 },
    xGrid: [10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 35],
    noiseStd: 0.35,
    evaluateModel: (fGhz, p) => specificRain(fGhz, p.rainMmH ?? 25, 'H'),
    buildPythonCode: (p, rmse) => `# ITU-R P.838-3 20 GHz H-pol spot check (k_H=0.09164, alpha_H=1.0568)
R = ${p.rainMmH.toFixed(1)}
gamma_20g = 0.09164 * (R ** 1.0568)
print(f"Fitted rain rate R={R:.1f} mm/h -> 20 GHz gamma={gamma_20g:.3f} dB/km (RMSE={${rmse.toFixed(2)}:.2f})")`,
    buildMatlabCode: (p, rmse) => `% ITU-R P.838-3 20 GHz H-pol spot check
R = ${p.rainMmH.toFixed(1)};
gamma_20g = 0.09164 * (R ^ 1.0568);
fprintf('Fitted rain rate R=%.1f mm/h -> 20 GHz gamma=%.3f dB/km (RMSE=%.2f)\\n', R, gamma_20g, ${rmse.toFixed(2)});`,
  },
  {
    id: 'two-ray-tower',
    chapter: 9,
    section: '9.5',
    title: '路测两径路损曲线辨识：反推 900 MHz 基站发射塔高 h_t',
    instrumentTag: '900 MHz 郊区平坦路面路测 · 接收端 h_r = 2.0 m',
    brief:
      '路测车在 150 m 至 3000 m 范围记录了 900 MHz 两径路损数据（含快衰落测量抖动）。请调节基站天线挂高 h_t，对准波峰波谷与 1/d⁴ 折转趋势，将误差压至 2.40 dB 以内。',
    xLabel: '收发水平距离 d (m)',
    yLabel: '两径路径损耗 PL (dB)',
    yMin: 70,
    yMax: 132,
    targetRmse: 2.4,
    rmseUnit: 'dB',
    formulaTex: 'P_{\\mathrm{r}}/P_{\\mathrm{t}} = \\left(\\frac{\\lambda}{4\\pi}\\right)^2\\left|\\frac{\\mathrm{e}^{-\\mathrm{j}kd_1}}{d_1} - \\frac{\\mathrm{e}^{-\\mathrm{j}kd_2}}{d_2}\\right|^2',
    params: [
      { key: 'htM', label: '基站挂高', symbol: 'h_t', unit: 'm', min: 10, max: 60, step: 1, initialValue: 18 },
    ],
    hiddenTrueParams: { htM: 36 },
    xGrid: [150, 220, 300, 400, 520, 680, 860, 1050, 1300, 1600, 1950, 2350, 2800],
    noiseStd: 1.4,
    evaluateModel: (dM, p) => twoRayPathLossDb(dM, p.htM ?? 30),
    buildPythonCode: (p, rmse) => `import numpy as np
C0 = 299792458.0
lam = C0 / 900e6
ht, hr = ${p.htM.toFixed(1)}, 2.0
d = np.array([150, 300, 600, 1200, 2400], dtype=float)
d1, d2 = np.hypot(d, ht - hr), np.hypot(d, ht + hr)
dphi = 2 * np.pi * (d2 - d1) / lam
pl_db = -10 * np.log10(((lam / (4 * np.pi)) ** 2) * (1/d1**2 + 1/d2**2 - 2*np.cos(dphi)/(d1*d2)))
print(f"Fitted tower ht={ht:.1f} m, RMSE={${rmse.toFixed(2)}:.2f} dB, PL(1.2km)={pl_db[3]:.2f} dB")`,
    buildMatlabCode: (p, rmse) => `C0 = 299792458.0;
lam = C0 / 900e6;
ht = ${p.htM.toFixed(1)}; hr = 2.0;
d = [150, 300, 600, 1200, 2400];
d1 = hypot(d, ht - hr); d2 = hypot(d, ht + hr);
dphi = 2 * pi * (d2 - d1) / lam;
pl_db = -10 * log10(((lam / (4 * pi))^2) * (1./d1.^2 + 1./d2.^2 - 2*cos(dphi)./(d1.*d2)));
fprintf('Fitted tower ht=%.1f m, RMSE=%.2f dB, PL(1.2km)=%.2f dB\\n', ht, ${rmse.toFixed(2)}, pl_db(4));`,
  },
];

/**
 * Generate reproducible noisy measurement scatter points for a scenario & seed index.
 * Optionally perturbs the hidden true parameter slightly per seed so students can practice multiple rounds.
 */
export function generateNoisyDataset(
  scenario: FittingLabScenario,
  seedIdx = 0,
): { trueParams: Record<string, number>; points: FittingSamplePoint[] } {
  const baseSeed =
    scenario.id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17) +
    seedIdx * 7919;
  const rng = mulberry32(baseSeed);

  const trueParams: Record<string, number> = { ...scenario.hiddenTrueParams };
  if (seedIdx > 0) {
    for (const pSpec of scenario.params) {
      const span = pSpec.max - pSpec.min;
      const raw = pSpec.min + span * (0.2 + 0.65 * rng());
      const snapped = Math.round(raw / pSpec.step) * pSpec.step;
      trueParams[pSpec.key] = Number(Math.max(pSpec.min, Math.min(pSpec.max, snapped)).toFixed(4));
    }
  }

  const points: FittingSamplePoint[] = scenario.xGrid.map((x) => {
    const yTrue = scenario.evaluateModel(x, trueParams);
    const yMeasured = Math.max(
      scenario.yMin,
      Math.min(scenario.yMax, yTrue + gaussianNoise(rng, scenario.noiseStd)),
    );
    return { x, yMeasured, yTrue };
  });

  return { trueParams, points };
}

/**
 * Compute RMSE between current user slider parameters and the noisy measured scatter points.
 */
export function computeFitRmse(
  scenario: FittingLabScenario,
  points: FittingSamplePoint[],
  userParams: Record<string, number>,
): { rmse: number; passed: boolean; maxAbsErr: number } {
  if (points.length === 0) return { rmse: 0, passed: true, maxAbsErr: 0 };
  let sumSq = 0;
  let maxAbsErr = 0;
  for (const pt of points) {
    const pred = scenario.evaluateModel(pt.x, userParams);
    const err = Math.abs(pred - pt.yMeasured);
    sumSq += err * err;
    if (err > maxAbsErr) maxAbsErr = err;
  }
  const rmse = Math.sqrt(sumSq / points.length);
  return { rmse, passed: rmse <= scenario.targetRmse, maxAbsErr };
}

export function buildFittingMarkdownReport(
  scenario: FittingLabScenario,
  userParams: Record<string, number>,
  rmse: number,
  passed: boolean,
): string {
  const paramRows = scenario.params
    .map(
      (spec) =>
        `| ${spec.label} | ${spec.symbol} | ${userParams[spec.key]} | ${spec.unit || '—'} |`,
    )
    .join('\n');

  return `# 《天线与电波传播》参数辨识拟合实验报告

- **实验项目**：${scenario.title}（第 ${scenario.chapter} 章 §${scenario.section}）
- **测量仪器模拟**：${scenario.instrumentTag}
- **拟合均方根误差 (RMSE)**：${rmse.toFixed(3)} ${scenario.rmseUnit}（容差目标 ≤ ${scenario.targetRmse} ${scenario.rmseUnit}，状态：${passed ? '达标' : '待继续逼近'}）

## 一、辨识得到的物理参数快照

| 物理量 | 符号 | 拟合估计值 | 单位 |
| :--- | :---: | :---: | :---: |
${paramRows}

## 二、物理模型与分析

$$
${scenario.formulaTex}
$$

## 三、本科生实验结论填空框架（交作业即用）

1. **主要敏感参数观察**：拖动参数时，对曲线形态影响最显著的是 \`[请填写]\`，其物理原因为 \`[请结合上方公式说明]\`。
2. **噪声与残差来源**：当模型参数已贴近真值时，RMSE 仍存在约 ${scenario.noiseStd} ${scenario.rmseUnit} 的本底残差，这对应于 \`[暗室接收机噪声 / 测量抖动 / 模型近似]\`。
3. **工程启示**：在真实工程测试中，欲提高该参数辨识精度，可采取 \`[增加频点或角度采样 / 多次平均降噪 / 校准链路]\`。

## 四、Python 复现代码

\`\`\`python
${scenario.buildPythonCode(userParams, rmse)}
\`\`\`

## 五、MATLAB 复现代码

\`\`\`matlab
${scenario.buildMatlabCode(userParams, rmse)}
\`\`\`
`;
}
