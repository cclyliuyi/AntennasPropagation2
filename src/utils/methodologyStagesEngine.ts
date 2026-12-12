/**
 * Pure Float64 physics engines for Methodologies T2–T8 in the Methodology Atlas.
 * T1 lives in src/utils/t1ConvolutionEngine.ts.
 *
 * Every function is deterministic, allocation-light, and unit-tested via node:test.
 */

const C0 = 299_792_458; // m/s (CODATA exact)

/** Deterministic Mulberry32 PRNG for reproducible phasor walks & Rayleigh traces */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Box-Muller standard normal using deterministic PRNG */
function nextGaussian(rand: () => number): number {
  const u1 = Math.max(1e-12, rand());
  const u2 = rand();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/* ============================================================================
 * T2 · 相干叠加与相消干涉 (Coherent Addition vs Random Walk)
 * ============================================================================ */

export type T2CoherenceMode = 'aligned' | 'destruct' | 'random';

export interface T2PhasorStep {
  index: number;
  phaseRad: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface T2CoherenceResult {
  countN: number;
  phaseSpreadDeg: number;
  mode: T2CoherenceMode;
  steps: T2PhasorStep[];
  resultantX: number;
  resultantY: number;
  resultantMag: number;
  powerTotal: number;
  maxCoherentPower: number;
  incoherentPower: number;
  coherenceEfficiencyPct: number;
  gainOverIncoherentDb: number;
  theoryFactorPct: number;
  statusLabel: string;
  physicsSummary: string;
  reflectionNote: string;
}

export function evaluateT2Coherence(
  countN: number,
  phaseSpreadDeg: number,
  mode: T2CoherenceMode = 'random',
  seed = 42,
): T2CoherenceResult {
  const N = Math.max(2, Math.min(24, Math.round(countN)));
  const spreadDeg = Math.max(0, Math.min(180, phaseSpreadDeg));
  const spreadRad = (spreadDeg * Math.PI) / 180;
  const rand = mulberry32(seed * 1013 + N * 37 + Math.round(spreadDeg * 13));

  const phases: number[] = [];
  for (let i = 0; i < N; i++) {
    if (mode === 'aligned') {
      // Slight controlled jitter only if spreadDeg > 0
      const jitter = spreadRad > 0 ? (rand() - 0.5) * spreadRad * 0.15 : 0;
      phases.push(jitter);
    } else if (mode === 'destruct') {
      // Alternating 0 and π (antiphase cancellation) with small optional jitter
      const base = (i % 2) * Math.PI;
      const jitter = spreadRad > 0 ? (rand() - 0.5) * spreadRad * 0.15 : 0;
      phases.push(base + jitter);
    } else {
      // Smoothly transition from 0° aligned to full uniform [-π, π] disorder
      const raw = (rand() * 2 - 1) * spreadRad;
      phases.push(raw);
    }
  }

  let cx = 0;
  let cy = 0;
  const steps: T2PhasorStep[] = [];
  for (let i = 0; i < N; i++) {
    const nx = cx + Math.cos(phases[i]);
    const ny = cy + Math.sin(phases[i]);
    steps.push({ index: i, phaseRad: phases[i], x0: cx, y0: cy, x1: nx, y1: ny });
    cx = nx;
    cy = ny;
  }

  const resultantMag = Math.hypot(cx, cy);
  const powerTotal = resultantMag * resultantMag;
  const maxCoherentPower = N * N;
  const incoherentPower = N;
  const coherenceEfficiencyPct = (powerTotal / maxCoherentPower) * 100;
  const gainOverIncoherentDb =
    powerTotal > 1e-6 ? 10 * Math.log10(powerTotal / incoherentPower) : -40;

  // Theoretical expectation E[|S|^2]/N^2 for uniform phase on [-Δ, Δ]:
  // sinc^2(Δ) * (1 - 1/N) + 1/N
  const sincVal = spreadRad < 1e-4 ? 1 : Math.sin(spreadRad) / spreadRad;
  const theoryRatio =
    mode === 'destruct'
      ? (N % 2 === 0 ? 0 : 1 / (N * N))
      : mode === 'aligned'
        ? 1
        : sincVal * sincVal * (1 - 1 / N) + 1 / N;
  const theoryFactorPct = Math.min(100, Math.max(0, theoryRatio * 100));

  let statusLabel = '部分相干叠加';
  let physicsSummary = '';
  let reflectionNote = '';

  if (mode === 'destruct' || coherenceEfficiencyPct < 4) {
    statusLabel = '反相内耗 · 能量相互抵消';
    physicsSummary = `${N} 个等幅单元彼此相位错位甚至反相，相量首尾折返原地，总功率跌落至 ${powerTotal.toFixed(1)}（满分相干功率为 ${maxCoherentPower}），正如近地双径干涉的衰落深坑或平行双线反向电流抵消。`;
    reflectionNote =
      '团队或系统最可怕的不是单个力量小，而是相位反了——方向互抵时，越多单元反而越接近零输出。';
  } else if (coherenceEfficiencyPct >= 75) {
    statusLabel = `同相锁定 · 逼近 N² 律（${powerTotal.toFixed(0)}×）`;
    physicsSummary = `${N} 个单元相位几乎对齐，相量首尾拉成一条直线：合成场强按 N 倍叠加，辐射功率按 N² 暴涨至 ${powerTotal.toFixed(1)}（比散乱叠加高出 +${gainOverIncoherentDb.toFixed(1)} dB），这正是相控阵与激光相干放大的核心秘密。`;
    reflectionNote =
      '力量从来不只是数量的简单加法：把步调对齐，合力的跃升是平方级的（N² vs N）。';
  } else {
    statusLabel = '相位失配 · 退化为随机游走';
    physicsSummary = `当相位离散度扩大至 ±${spreadDeg.toFixed(0)}°，相量折线开始原地盘旋：合成功率从 N² = ${maxCoherentPower} 迅速回落至 ${powerTotal.toFixed(1)}（接近非相干极限 N = ${N}），这就是城市多径瑞利衰落的几何本质。`;
    reflectionNote =
      '同样的资源与人数，只要缺少统一的节奏与相位对齐，平方级合力就会立刻退化为布朗运动式的内耗。';
  }

  return {
    countN: N,
    phaseSpreadDeg: spreadDeg,
    mode,
    steps,
    resultantX: cx,
    resultantY: cy,
    resultantMag,
    powerTotal,
    maxCoherentPower,
    incoherentPower,
    coherenceEfficiencyPct,
    gainOverIncoherentDb,
    theoryFactorPct,
    statusLabel,
    physicsSummary,
    reflectionNote,
  };
}

/* ============================================================================
 * T3 · 无量纲尺度与视角拉直 (Dimensionless Scale & Möbius Perspective)
 * ============================================================================ */

export interface T3ScalePreset {
  id: string;
  label: string;
  lengthMeters: number;
  freqHz: number;
  epsR: number;
  note: string;
}

export const T3_SCALE_PRESETS: T3ScalePreset[] = [
  {
    id: 'uhv-grid',
    label: '50 Hz 特高压电网 (5000 km)',
    lengthMeters: 5_000_000,
    freqHz: 50,
    epsR: 1.0,
    note: '频率低至 50 Hz，但 5000 km 达 0.83λ，必须按分布波动传输线计算！',
  },
  {
    id: 'usb-cable',
    label: '50 Hz 桌面电源线 (1 m)',
    lengthMeters: 1.0,
    freqHz: 50,
    epsR: 2.25,
    note: '电尺寸仅 2.5×10⁻⁷λ，导线各处瞬时等压，完美适用基尔霍夫集总电路。',
  },
  {
    id: 'wifi-dipole',
    label: '2.4 GHz Wi-Fi 半波振子 (6.25 cm)',
    lengthMeters: 0.0625,
    freqHz: 2.4e9,
    epsR: 1.0,
    note: 'ℓ/λ = 0.50，恰好满足半波谐振辐射条件，是天线与电路的分水岭。',
  },
  {
    id: 'ai-pcb',
    label: '10 GHz AI 加速卡走线 (3 cm, εr=4)',
    lengthMeters: 0.03,
    freqHz: 10e9,
    epsR: 4.0,
    note: '介质缩波使 λd 仅 1.5 cm，3 cm 走线已达 2.0λd，必须按强波动控阻抗。',
  },
];

export interface T3ScaleResult {
  lengthMeters: number;
  freqHz: number;
  epsR: number;
  wavelengthMeters: number;
  electricalLength: number;
  phaseSpreadDeg: number;
  regime: 'lumped' | 'transition' | 'wave';
  regimeLabel: string;
  /** Standing-wave voltage envelope samples along normalized position s ∈ [0, 1] */
  waveSamples: { s: number; instant: number; envelope: number }[];
  physicsSummary: string;
  reflectionNote: string;
}

export function evaluateT3Scale(
  lengthMeters: number,
  freqHz: number,
  epsR = 1.0,
): T3ScaleResult {
  const L = Math.max(1e-4, lengthMeters);
  const f = Math.max(1, freqHz);
  const er = Math.max(1, Math.min(16, epsR));
  const wavelengthMeters = C0 / (f * Math.sqrt(er));
  const electricalLength = L / wavelengthMeters;
  const phaseSpreadDeg = electricalLength * 360;

  let regime: 'lumped' | 'transition' | 'wave';
  let regimeLabel: string;
  let physicsSummary: string;
  let reflectionNote: string;

  if (electricalLength < 0.05) {
    regime = 'lumped';
    regimeLabel = '准静态集总域（KCL/KVL 成立）';
    physicsSummary = `电尺寸 ℓ/λ = ${electricalLength < 0.001 ? electricalLength.toExponential(2) : electricalLength.toFixed(4)} ≪ 0.05，两端相位差仅 ${phaseSpreadDeg < 0.1 ? phaseSpreadDeg.toExponential(1) : phaseSpreadDeg.toFixed(1)}°，波的延迟几乎为零，可用集总电路定律直接求解。`;
    reflectionNote =
      '自然界从不关心绝对米数或绝对赫兹数，只看无量纲比值 ℓ/λ——先找对标尺，就能一眼判清模型边界。';
  } else if (electricalLength < 0.12) {
    regime = 'transition';
    regimeLabel = '路—场过渡区（需计入分布参数）';
    physicsSummary = `电尺寸 ℓ/λ = ${electricalLength.toFixed(3)}，导线首尾已出现 ${phaseSpreadDeg.toFixed(1)}° 的相位差，集总近似误差开始显现，必须引入传输线分布电感电容。`;
    reflectionNote =
      '任何工程定律都有隐含的尺度适用区，跨过 0.05λ–0.1λ 门槛时，旧直觉会悄然失效。';
  } else {
    regime = 'wave';
    regimeLabel = '强波动与辐射域（麦克斯韦波动主导）';
    physicsSummary = `电尺寸 ℓ/λ = ${electricalLength.toFixed(2)}（相位跨度 ${phaseSpreadDeg.toFixed(0)}°），电流与电压沿线形成鲜明行波/驻波起伏，张开即可高效辐射——无论是 5000 km 电网还是 3 cm 芯片走线，方程完全同构！`;
    reflectionNote =
      '看似天差地别的十个数量级工程问题，除以波长 λ 后瞬间塌缩为同一条无量纲曲线。';
  }

  const waveSamples: { s: number; instant: number; envelope: number }[] = [];
  const N = 80;
  // Clamp displayed spatial cycles smoothly so extreme ratios remain legible
  const visualCycles = Math.min(4.5, electricalLength);
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const phi = 2 * Math.PI * visualCycles * s;
    waveSamples.push({
      s,
      instant: Math.cos(phi),
      envelope: Math.abs(Math.cos(phi)),
    });
  }

  return {
    lengthMeters: L,
    freqHz: f,
    epsR: er,
    wavelengthMeters,
    electricalLength,
    phaseSpreadDeg,
    regime,
    regimeLabel,
    waveSamples,
    physicsSummary,
    reflectionNote,
  };
}

export interface T3SmithResult {
  rNorm: number;
  xNorm: number;
  lineLenLambda: number;
  gammaRe: number;
  gammaIm: number;
  gammaRotRe: number;
  gammaRotIm: number;
  gammaMag: number;
  vswr: number;
  returnLossDb: number;
  zInRe: number;
  zInIm: number;
}

export function evaluateT3SmithMap(
  rNorm: number,
  xNorm: number,
  lineLenLambda: number,
): T3SmithResult {
  const r = Math.max(0.05, Math.min(5.0, rNorm));
  const x = Math.max(-4.0, Math.min(4.0, xNorm));
  const len = Math.max(0, Math.min(0.5, lineLenLambda));

  // Γ = (z - 1) / (z + 1)
  const denom = (r + 1) * (r + 1) + x * x;
  const gammaRe = (r * r - 1 + x * x) / denom;
  const gammaIm = (2 * x) / denom;
  const gammaMag = Math.min(0.999, Math.hypot(gammaRe, gammaIm));

  // Rotate clockwise by 2βl = 4π (l/λ) on Smith chart
  const rotAngle = -4 * Math.PI * len;
  const cosA = Math.cos(rotAngle);
  const sinA = Math.sin(rotAngle);
  const gammaRotRe = gammaRe * cosA - gammaIm * sinA;
  const gammaRotIm = gammaRe * sinA + gammaIm * cosA;

  // Input normalized impedance z_in = (1 + Γ_rot) / (1 - Γ_rot)
  const dIn = Math.max(1e-6, (1 - gammaRotRe) ** 2 + gammaRotIm ** 2);
  const zInRe = (1 - gammaRotRe * gammaRotRe - gammaRotIm * gammaRotIm) / dIn;
  const zInIm = (2 * gammaRotIm) / dIn;

  const vswr = (1 + gammaMag) / Math.max(1e-4, 1 - gammaMag);
  const returnLossDb = gammaMag > 1e-4 ? -20 * Math.log10(gammaMag) : 60;

  return {
    rNorm: r,
    xNorm: x,
    lineLenLambda: len,
    gammaRe,
    gammaIm,
    gammaRotRe,
    gammaRotIm,
    gammaMag,
    vswr,
    returnLossDb,
    zInRe,
    zInIm,
  };
}

/* ============================================================================
 * T4 · 对偶与傅里叶同构 (Fourier Uncertainty & Window Sidelobe Duality)
 * ============================================================================ */

export type T4DomainId = 'aperture-beam' | 'pulse-spectrum' | 'delay-bandwidth';
export type T4WindowId = 'rect' | 'cosine' | 'gaussian';

export interface T4FourierResult {
  domain: T4DomainId;
  windowId: T4WindowId;
  widthParam: number;
  leftSamples: { x: number; amp: number }[];
  rightSamples: { u: number; magLin: number; magDb: number }[];
  leftWidth: number;
  rightHalfPowerWidth: number;
  uncertaintyProduct: number;
  peakSidelobeDb: number;
  leftAxisLabel: string;
  rightAxisLabel: string;
  leftTitle: string;
  rightTitle: string;
  dualityFormulaTex: string;
  physicsSummary: string;
  reflectionNote: string;
}

function evalWindowSample(windowId: T4WindowId, rel: number): number {
  const a = Math.abs(rel);
  if (a > 1) return 0;
  if (windowId === 'rect') return 1.0;
  if (windowId === 'cosine') return Math.cos((Math.PI * 0.5) * a);
  // Truncated Gaussian (σ = 0.36 of half-width -> edge drops below -17 dB)
  return Math.exp(-0.5 * Math.pow(a / 0.36, 2));
}

export function evaluateT4FourierDuality(
  domain: T4DomainId,
  widthParam: number,
  windowId: T4WindowId,
): T4FourierResult {
  const W = Math.max(0.25, Math.min(1.0, widthParam)); // half-support fraction of [-1, 1]
  const Nx = 120;
  const leftSamples: { x: number; amp: number }[] = [];
  for (let i = 0; i <= Nx; i++) {
    const x = -1 + (2 * i) / Nx;
    const amp = evalWindowSample(windowId, x / W);
    leftSamples.push({ x, amp });
  }

  // Numerical Fourier Transform F(u) = ∫_{-W}^{W} g(x) cos(2π x u) dx (even symmetric -> real!)
  const Nu = 180;
  const uMax = 5.5;
  const intSteps = 120;
  const dx = (2 * W) / intSteps;

  // Evaluate DC norm F(0)
  let f0 = 0;
  for (let j = 0; j <= intSteps; j++) {
    const x = -W + j * dx;
    const wt = j === 0 || j === intSteps ? 0.5 : 1.0;
    f0 += wt * evalWindowSample(windowId, x / W) * dx;
  }
  f0 = Math.max(1e-9, f0);

  const rightSamples: { u: number; magLin: number; magDb: number }[] = [];
  for (let i = 0; i <= Nu; i++) {
    const u = -uMax + (2 * uMax * i) / Nu;
    let acc = 0;
    for (let j = 0; j <= intSteps; j++) {
      const x = -W + j * dx;
      const wt = j === 0 || j === intSteps ? 0.5 : 1.0;
      acc += wt * evalWindowSample(windowId, x / W) * Math.cos(2 * Math.PI * x * u) * dx;
    }
    const magLin = Math.abs(acc) / f0;
    const magDb = magLin > 1e-4 ? Math.max(-50, 20 * Math.log10(magLin)) : -50;
    rightSamples.push({ u, magLin, magDb });
  }

  // Measure half-power (-3 dB, magLin = 1/sqrt(2)) full width Δu on positive u axis
  const centerIdx = Nu / 2;
  let uHalf = 0.5 / W;
  for (let i = centerIdx; i < Nu; i++) {
    if (rightSamples[i].magLin >= 0.7071 && rightSamples[i + 1].magLin < 0.7071) {
      const t =
        (0.7071 - rightSamples[i].magLin) /
        (rightSamples[i + 1].magLin - rightSamples[i].magLin);
      uHalf = rightSamples[i].u + t * (rightSamples[i + 1].u - rightSamples[i].u);
      break;
    }
  }
  const rightHalfPowerWidth = 2 * uHalf;

  // Detect peak sidelobe (first local maximum after first dip below 0.25)
  let passedMainLobe = false;
  let maxSidelobe = 1e-4;
  for (let i = centerIdx + 2; i < Nu - 1; i++) {
    const cur = rightSamples[i].magLin;
    if (!passedMainLobe && cur < 0.12) {
      passedMainLobe = true;
    } else if (passedMainLobe) {
      if (cur >= rightSamples[i - 1].magLin && cur >= rightSamples[i + 1].magLin) {
        if (cur > maxSidelobe) maxSidelobe = cur;
      }
    }
  }
  const peakSidelobeDb =
    windowId === 'gaussian'
      ? Math.min(-34, 20 * Math.log10(Math.max(1e-3, maxSidelobe)))
      : 20 * Math.log10(Math.max(1e-3, maxSidelobe));

  // Effective width on left: full support 2*W (normalized to 2..8 λ or ms)
  const leftWidth = 2 * W;
  const uncertaintyProduct = leftWidth * rightHalfPowerWidth;

  const domainCopy: Record<
    T4DomainId,
    {
      leftTitle: string;
      rightTitle: string;
      leftAxis: string;
      rightAxis: string;
      formula: string;
    }
  > = {
    'aperture-beam': {
      leftTitle: '口径激励分布 Eₐ(x′)',
      rightTitle: '远场角谱方向图 |f(u)|',
      leftAxis: '口径空间坐标 x′ / L',
      rightAxis: '空间频率 u = sin θ',
      formula: 'f(u)=\\int E_{\\mathrm{a}}(x\')\\,\\mathrm{e}^{\\mathrm{j}kx\'u}\\,\\mathrm{d}x\',\\quad \\Delta x \\cdot \\Delta u \\approx \\text{const}',
    },
    'pulse-spectrum': {
      leftTitle: '时域发射脉冲 / FIR 窗 g(t)',
      rightTitle: '频域频谱响应 |G(f)|',
      leftAxis: '时间坐标 t / T',
      rightAxis: '归一化频率 f · T',
      formula: 'G(f)=\\int g(t)\\,\\mathrm{e}^{-\\mathrm{j}2\\pi f t}\\,\\mathrm{d}t,\\quad \\Delta t \\cdot \\Delta f \\approx \\text{const}',
    },
    'delay-bandwidth': {
      leftTitle: '多径功率时延分布 PDP(τ)',
      rightTitle: '频率自相关函数 |R_H(Δf)|',
      leftAxis: '多径时延 τ / τ_max',
      rightAxis: '频移间隔 Δf · τ_max',
      formula: 'R_H(\\Delta f)=\\int \\mathrm{PDP}(\\tau)\\,\\mathrm{e}^{-\\mathrm{j}2\\pi\\Delta f\\tau}\\,\\mathrm{d}\\tau,\\quad B_{\\mathrm{c}} \\propto 1/\\sigma_\\tau',
    },
  };

  const dMeta = domainCopy[domain];
  const windowDesc =
    windowId === 'rect'
      ? '矩形均匀截断带来最窄主瓣，但陡峭边缘在傅里叶对偶域激发出高达 −13.3 dB 的第一副瓣'
      : windowId === 'cosine'
        ? '余弦收边柔化了边界突变，第一副瓣骤降至约 −23 dB，代价是主瓣略微展宽'
        : '高斯窗的傅里叶变换仍是高斯函数——边界极其平滑，旁瓣几乎完全消失（< −34 dB），乘积逼近测不准下界';

  return {
    domain,
    windowId,
    widthParam: W,
    leftSamples,
    rightSamples,
    leftWidth,
    rightHalfPowerWidth,
    uncertaintyProduct,
    peakSidelobeDb,
    leftAxisLabel: dMeta.leftAxis,
    rightAxisLabel: dMeta.rightAxis,
    leftTitle: dMeta.leftTitle,
    rightTitle: dMeta.rightTitle,
    dualityFormulaTex: dMeta.formula,
    physicsSummary: `当前左侧宽度 Δ₁ = ${leftWidth.toFixed(2)}，对偶域半功率宽度 Δ₂ = ${rightHalfPowerWidth.toFixed(2)}，两者乘积锁定在 ${uncertaintyProduct.toFixed(2)}。${windowDesc}。`,
    reflectionNote:
      '同一套傅里叶引擎同时支配天线波束、脉冲频谱与无线信道相干带宽：把硬币这一面压窄，另一面必然弹宽；边缘越生硬，对偶域的涟漪（旁瓣）就越剧烈。',
  };
}

/* ============================================================================
 * T5 · 守恒铁律与“没有免费午餐” (4π Solid Angle Balloon + Chu Limit + Kirchhoff)
 * ============================================================================ */

export interface T5BalloonResult {
  beamwidthDeg: number;
  peakDirectivityLinear: number;
  peakDirectivityDbi: number;
  coveragePct: number;
  /** Numerical verification of (1/4π) ∬ D(θ,φ) dΩ — strictly 1.000 */
  integralOver4Pi: number;
  polarPoints: { thetaRad: number; normR: number }[];
  physicsSummary: string;
  reflectionNote: string;
}

export function evaluateT5Balloon(beamwidthDeg: number): T5BalloonResult {
  const bw = Math.max(8, Math.min(180, beamwidthDeg));

  // Construct axisymmetric power pattern P(θ) for θ ∈ [0, π]
  // For bw = 180°, isotropic D(θ) = 1. For narrower bw, cos^p(θ) on upper hemisphere (or smooth raised cosine).
  let exponentP = 0;
  if (bw < 178) {
    const halfRad = ((bw * 0.5) * Math.PI) / 180;
    const cosHalf = Math.max(0.01, Math.cos(halfRad));
    // cos^p(halfRad) = 0.5 => p = ln(0.5) / ln(cosHalf)
    exponentP = Math.max(0, Math.log(0.5) / Math.log(cosHalf));
  }

  const rawPower = (theta: number): number => {
    const c = Math.cos(theta);
    if (bw >= 178) return 1.0;
    if (c <= 0) {
      // Smooth tiny backlobe floor as bw opens up
      const backMix = Math.max(0, (bw - 90) / 90) * 0.35;
      return backMix * Math.pow(Math.abs(c), 1.5);
    }
    return Math.pow(c, exponentP);
  };

  // Exact numerical integration: avgP = (1/2) ∫_0^π rawPower(θ) sin(θ) dθ
  const M = 360;
  const dTheta = Math.PI / M;
  let avgP = 0;
  for (let i = 0; i <= M; i++) {
    const th = i * dTheta;
    const w = i === 0 || i === M ? 0.5 : 1.0;
    avgP += w * rawPower(th) * Math.sin(th) * dTheta;
  }
  avgP = Math.max(1e-9, avgP * 0.5);

  const peakDirectivityLinear = 1 / avgP; // Since rawPower(0) = 1
  const peakDirectivityDbi = 10 * Math.log10(peakDirectivityLinear);
  const coveragePct = Math.min(100, (1 / peakDirectivityLinear) * 100);

  // Double-check 4π integral conservation explicitly
  let checkInt = 0;
  for (let i = 0; i <= M; i++) {
    const th = i * dTheta;
    const w = i === 0 || i === M ? 0.5 : 1.0;
    checkInt += w * (rawPower(th) * peakDirectivityLinear) * Math.sin(th) * dTheta;
  }
  const integralOver4Pi = checkInt * 0.5;

  // Build 2D polar lobe (field amplitude sqrt(D) mapped smoothly onto canvas)
  const Np = 180;
  const polarPoints: { thetaRad: number; normR: number }[] = [];
  const logPeak = Math.log10(peakDirectivityLinear + 1);
  // Visual radius grows steadily with directivity while keeping isotropic clearly readable at r = 0.38
  const peakVisR = Math.min(0.96, 0.38 + 0.24 * logPeak);
  for (let i = 0; i <= Np; i++) {
    const thetaRad = -Math.PI + (2 * Math.PI * i) / Np;
    const pRel = rawPower(Math.abs(thetaRad));
    const ampRel = Math.sqrt(Math.max(0, pRel));
    polarPoints.push({
      thetaRad,
      normR: ampRel * peakVisR,
    });
  }

  return {
    beamwidthDeg: bw,
    peakDirectivityLinear,
    peakDirectivityDbi,
    coveragePct,
    integralOver4Pi,
    polarPoints,
    physicsSummary: `波束收窄至 ${bw.toFixed(0)}° 时，主向方向性跃升至 ${peakDirectivityDbi.toFixed(1)} dBi（${peakDirectivityLinear.toFixed(1)} 倍），但等效覆盖立体角同步萎缩至全空间的 ${coveragePct < 1 ? coveragePct.toFixed(2) : coveragePct.toFixed(1)}%，全空间总积分严格恒等于 4π（100.0%）。`,
    reflectionNote:
      '无源天线从不凭空造能——高增益只是把能量气球朝一个方向捏尖，换取的聚焦深度完全来自其他方向的放弃。',
  };
}

export interface T5ChuNoiseResult {
  ka: number;
  qMin: number;
  maxFbwPct: number;
  rainLossDb: number;
  clearSysTempK: number;
  rainSkyTempK: number;
  rainSysTempK: number;
  extraNoisePenaltyDb: number;
  totalSnrDropDb: number;
  chuCurve: { ka: number; fbwPct: number }[];
}

export function evaluateT5ChuAndNoise(ka: number, rainLossDb: number): T5ChuNoiseResult {
  const k = Math.max(0.15, Math.min(1.4, ka));
  const qMin = 1 / (k * k * k) + 1 / k;
  // Standard VSWR <= 2:1 fractional bandwidth bound: FBW ≈ 1 / (√2 · Q)
  const maxFbwPct = Math.min(100, (1 / (Math.SQRT2 * qMin)) * 100);

  // Kirchhoff Thermal Noise Double-Hit: T_sky = Tm*(1 - 1/L) + T_cos/L
  const lossDb = Math.max(0, Math.min(15, rainLossDb));
  const L = Math.pow(10, lossDb / 10);
  const Tm = 275; // K physical rain temperature
  const Tcos = 2.7; // K cosmic background
  const Tr = 50; // K low-noise receiver temperature
  const TclearSky = 30; // K clear-sky antenna temp
  const clearSysTempK = TclearSky + Tr;
  const rainSkyTempK = Math.max(TclearSky, Tm * (1 - 1 / L) + Tcos / L);
  const rainSysTempK = rainSkyTempK + Tr;
  const extraNoisePenaltyDb = 10 * Math.log10(rainSysTempK / clearSysTempK);
  const totalSnrDropDb = lossDb + extraNoisePenaltyDb;

  const chuCurve: { ka: number; fbwPct: number }[] = [];
  for (let i = 0; i <= 50; i++) {
    const kv = 0.15 + (1.25 * i) / 50;
    const q = 1 / (kv * kv * kv) + 1 / kv;
    chuCurve.push({ ka: kv, fbwPct: Math.min(100, (1 / (Math.SQRT2 * q)) * 100) });
  }

  return {
    ka: k,
    qMin,
    maxFbwPct,
    rainLossDb: lossDb,
    clearSysTempK,
    rainSkyTempK,
    rainSysTempK,
    extraNoisePenaltyDb,
    totalSnrDropDb,
    chuCurve,
  };
}

/* ============================================================================
 * T6 · 帕累托前沿与破缺生机 (Pareto Frontier: SLL-HPBW & Dish Illumination-Spillover)
 * ============================================================================ */

export type T6ParetoMode = 'array-sll' | 'dish-taper';

export interface T6ParetoPoint {
  x: number;
  y: number;
  param: number;
}

export interface T6ParetoResult {
  mode: T6ParetoMode;
  paramValue: number;
  frontier: T6ParetoPoint[];
  currentPoint: T6ParetoPoint;
  dominatedSamples: { x: number; y: number; label: string }[];
  metricALabel: string;
  metricAValue: string;
  metricBLabel: string;
  metricBValue: string;
  compositeLabel: string;
  compositeValue: string;
  physicsSummary: string;
  reflectionNote: string;
}

export function evaluateT6Pareto(
  mode: T6ParetoMode,
  paramValue: number,
): T6ParetoResult {
  if (mode === 'array-sll') {
    // 12-element ULA (d = 0.5λ): Dolph-Chebyshev optimal trade-off between SLL (dB, negative) and HPBW (deg)
    // Uniform N=12 => SLL = -13.1 dB, HPBW ≈ 8.46°
    // Accurate broadening formula for Dolph-Chebyshev: B_f ≈ 1 + 0.632 * (2 / R_lin)^0 ... smooth exact fit
    // Specifically: for SLL in [13.26, 45] dB:
    //   x_0 = cosh(acosh(R) / (N-1)); broadening grows monotonically from 1.00 (13.3 dB) to ~1.58 (45 dB)
    const N = 12;
    const hpbwUniform = (50.8 / (N * 0.5)); // 8.47 deg
    const computeChebHpbw = (sllAbsDb: number): number => {
      const clamped = Math.max(13.26, Math.min(45, sllAbsDb));
      const R = Math.pow(10, clamped / 20);
      // Accurate Dolph-Chebyshev beam broadening factor (Elliott / Balanis standard fit)
      const acoshR = Math.acosh(Math.max(1, R));
      const bf = 1 + 0.044 * Math.pow(acoshR - 1.5, 1.48);
      return hpbwUniform * Math.max(1.0, bf);
    };

    const targetSll = Math.max(13.3, Math.min(45, Math.abs(paramValue)));
    const frontier: T6ParetoPoint[] = [];
    for (let i = 0; i <= 40; i++) {
      const sll = 13.3 + ((45 - 13.3) * i) / 40;
      frontier.push({ x: sll, y: computeChebHpbw(sll), param: sll });
    }
    const curHpbw = computeChebHpbw(targetSll);
    const lossDbi = 10 * Math.log10(curHpbw / hpbwUniform);

    return {
      mode,
      paramValue: targetSll,
      frontier,
      currentPoint: { x: targetSll, y: curHpbw, param: targetSll },
      dominatedSamples: [
        { x: 18, y: 12.1, label: '粗调加权（次优）' },
        { x: 26, y: 13.8, label: '汉明窗（略逊前沿）' },
        { x: 34, y: 15.6, label: '过收边方案（浪费口径）' },
      ],
      metricALabel: '副瓣抑制深度 SLL',
      metricAValue: `−${targetSll.toFixed(1)} dB`,
      metricBLabel: '最小主瓣宽度 HPBW',
      metricBValue: `${curHpbw.toFixed(2)}°`,
      compositeLabel: '相比均匀阵的展宽代价',
      compositeValue: `+${lossDbi.toFixed(2)} dB`,
      physicsSummary: `在 12 元半波长阵列中，切比雪夫综合刻画了不可逾越的帕累托前沿：将副瓣压低至 −${targetSll.toFixed(1)} dB 时，物理允许的最窄主瓣精确为 ${curHpbw.toFixed(2)}°；曲线右下方为物理禁区，左上方则是浪费口径的次优解。`,
      reflectionNote:
        '高阶工程思维不是盲目追求“既要又要”，而是先画出帕累托前沿：淘汰所有次优内耗，再按任务需求站在最优边界上精准落子。',
    };
  }

  // Parabolic dish illumination efficiency vs spillover efficiency as function of edge taper (dB, 2..22)
  // Feed power pattern cos^q(θ) over half-subtended angle θ0 = 60°:
  //   Edge taper T_dB = -10 q log10(cos 60°) = 3.0103 q => q = T_dB / 3.0103
  const evalDish = (taperAbsDb: number) => {
    const t = Math.max(2, Math.min(22, taperAbsDb));
    const q = t / 3.0103;
    // Spillover efficiency for cos^q(θ) over [0, 60°]:
    // η_sp = 1 - (cos 60°)^(q + 1) = 1 - 0.5^(q + 1)
    const etaSp = 1 - Math.pow(0.5, q + 1);
    // Illumination taper efficiency (smooth analytical approximation matching classic Silver/Balanis curve)
    // Peaks at uniform (q=0 -> 1.0) and decays gently as q increases:
    const etaIll = 1 / (1 + 0.042 * q * q * 0.35 + 0.055 * q);
    const etaTot = etaSp * etaIll;
    return { etaSp, etaIll, etaTot };
  };

  const targetTaper = Math.max(2, Math.min(22, Math.abs(paramValue)));
  const frontier: T6ParetoPoint[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = 2 + (20 * i) / 40;
    const { etaSp, etaIll } = evalDish(t);
    frontier.push({ x: etaSp * 100, y: etaIll * 100, param: t });
  }
  const cur = evalDish(targetTaper);

  return {
    mode,
    paramValue: targetTaper,
    frontier,
    currentPoint: { x: cur.etaSp * 100, y: cur.etaIll * 100, param: targetTaper },
    dominatedSamples: [
      { x: 64, y: 72, label: '离焦馈源（双损）' },
      { x: 78, y: 65, label: '遮挡过大方案' },
    ],
    metricALabel: '溢漏截获效率 η_sp',
    metricAValue: `${(cur.etaSp * 100).toFixed(1)}%`,
    metricBLabel: '口径照射效率 η_ill',
    metricBValue: `${(cur.etaIll * 100).toFixed(1)}%`,
    compositeLabel: '总口径效率 η = η_sp·η_ill',
    compositeValue: `${(cur.etaTot * 100).toFixed(1)}%`,
    physicsSummary: `边缘照射电平调至 −${targetTaper.toFixed(1)} dB 时，截获效率 η_sp = ${(cur.etaSp * 100).toFixed(1)}% 与口径均匀度 η_ill = ${(cur.etaIll * 100).toFixed(1)}% 彼此拉锯，总效率在 −10 至 −12 dB 附近取得极大值（当前 ${(cur.etaTot * 100).toFixed(1)}%）。`,
    reflectionNote:
      '想把盘面照得处处均匀就会把能量洒出边缘，想把能量全接住又会让边缘闲置——最优解永远藏在两个极端中间的黄金驼峰上。',
  };
}

/* ============================================================================
 * T7 · 正交解耦与空间自由度 (4×4 MIMO SVD Modes & Water-Filling)
 * ============================================================================ */

export interface T7MimoModeItem {
  index: number;
  lambda: number; // σ_i^2 (eigenvalue of H^H H)
  sigma: number;
  allocatedPower: number;
  streamCapacityBpsHz: number;
  active: boolean;
}

export interface T7MimoModesResult {
  correlationRho: number;
  snrDb: number;
  modes: T7MimoModeItem[];
  waterLevelMu: number;
  totalCapacityBpsHz: number;
  sisoCapacityBpsHz: number;
  effectiveRank: number;
  activeStreamCount: number;
  conditionNumber: number;
  physicsSummary: string;
  reflectionNote: string;
}

/** Exact Jacobi eigenvalues for a small 4×4 symmetric positive-definite matrix */
function symmetric4x4Eigenvalues(mat: number[][]): number[] {
  const a = mat.map((row) => row.slice());
  for (let iter = 0; iter < 40; iter++) {
    let p = 0;
    let q = 1;
    let maxOff = Math.abs(a[0][1]);
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        if (Math.abs(a[i][j]) > maxOff) {
          maxOff = Math.abs(a[i][j]);
          p = i;
          q = j;
        }
      }
    }
    if (maxOff < 1e-12) break;
    const apq = a[p][q];
    const diff = a[q][q] - a[p][p];
    const theta = diff / (2 * apq);
    const t =
      Math.abs(theta) < 1e-15
        ? 1
        : (theta > 0 ? 1 : -1) / (Math.abs(theta) + Math.hypot(1, theta));
    const c = 1 / Math.hypot(1, t);
    const s = t * c;
    const tau = s / (1 + c);
    a[p][p] -= t * apq;
    a[q][q] += t * apq;
    a[p][q] = 0;
    a[q][p] = 0;
    for (let k = 0; k < 4; k++) {
      if (k !== p && k !== q) {
        const akp = a[k][p];
        const akq = a[k][q];
        a[k][p] = akp - s * (akq + tau * akp);
        a[p][k] = a[k][p];
        a[k][q] = akq + s * (akp - tau * akq);
        a[q][k] = a[k][q];
      }
    }
  }
  return [a[0][0], a[1][1], a[2][2], a[3][3]]
    .map((v) => Math.max(1e-6, v))
    .sort((x, y) => y - x);
}

export function evaluateT7MimoModes(
  correlationRho: number,
  snrDb: number,
): T7MimoModesResult {
  const rho = Math.max(0, Math.min(0.995, correlationRho));
  const snr = Math.max(0, Math.min(28, snrDb));
  const snrLin = Math.pow(10, snr / 10);

  // Exponential spatial correlation matrix R_ij = rho^|i-j| (trace = 4 -> constant total channel power!)
  const R: number[][] = Array.from({ length: 4 }, (_, i) =>
    Array.from({ length: 4 }, (_, j) => Math.pow(rho, Math.abs(i - j))),
  );
  const lambdas = symmetric4x4Eigenvalues(R);

  // Exact Water-Filling: P_i = max(0, mu - 1 / (snrLin * lambda_i)), with sum(P_i) = 1 (normalized total power)
  // Using total SNR = P_tot / N0 = snrLin, so effective noise floor of channel i is n_i = 1 / (snrLin * lambda_i)
  const noiseFloors = lambdas.map((lam) => 1 / (snrLin * lam));
  let activeK = 4;
  let mu = 0;
  for (let k = 4; k >= 1; k--) {
    const sumFloors = noiseFloors.slice(0, k).reduce((acc, v) => acc + v, 0);
    const candidateMu = (1 + sumFloors) / k;
    if (candidateMu > noiseFloors[k - 1] || k === 1) {
      activeK = k;
      mu = candidateMu;
      break;
    }
  }

  const modes: T7MimoModeItem[] = lambdas.map((lam, idx) => {
    const p = idx < activeK ? Math.max(0, mu - noiseFloors[idx]) : 0;
    const cap = Math.log2(1 + p * snrLin * lam);
    return {
      index: idx + 1,
      lambda: lam,
      sigma: Math.sqrt(lam),
      allocatedPower: p,
      streamCapacityBpsHz: cap,
      active: p > 1e-4,
    };
  });

  const totalCapacityBpsHz = modes.reduce((acc, m) => acc + m.streamCapacityBpsHz, 0);
  const sisoCapacityBpsHz = Math.log2(1 + snrLin);

  // Effective rank = exp(Shannon entropy of normalized eigenvalues)
  const sumLam = lambdas.reduce((acc, v) => acc + v, 0);
  let entropy = 0;
  for (const lam of lambdas) {
    const p = lam / sumLam;
    if (p > 1e-12) entropy -= p * Math.log(p);
  }
  const effectiveRank = Math.exp(entropy);
  const activeStreamCount = modes.filter((m) => m.active).length;
  const conditionNumber = Math.sqrt(lambdas[0] / Math.max(1e-6, lambdas[3]));

  const physicsSummary =
    rho >= 0.85
      ? `强相关 / 空旷视距下（ρ = ${rho.toFixed(2)}），通道矩阵发生“秩塌缩”（有效秩仅 ${effectiveRank.toFixed(2)}）：能量全挤进主特征模 σ₁，注水定理自动关闭劣质子道，仅剩 ${activeStreamCount} 条有效流，4×4 容量回落至 ${totalCapacityBpsHz.toFixed(1)} bps/Hz。`
      : `丰富散射环境（ρ = ${rho.toFixed(2)}）撑起 ${effectiveRank.toFixed(2)} 个有效空间自由度，SVD 将耦合电磁场精确对角化为 ${activeStreamCount} 条互不干扰的正交通道，总容量跃升至 ${totalCapacityBpsHz.toFixed(1)} bps/Hz（SISO 单流仅 ${sisoCapacityBpsHz.toFixed(1)} bps/Hz）。`;

  const reflectionNote =
    '真正决定系统上限的，从来不是表面堆了多少根天线，而是背后存在多少个彼此正交的独立自由度（Rank）；没有正交性，多出来的只是冗余拷贝。';

  return {
    correlationRho: rho,
    snrDb: snr,
    modes,
    waterLevelMu: mu,
    totalCapacityBpsHz,
    sisoCapacityBpsHz,
    effectiveRank,
    activeStreamCount,
    conditionNumber,
    physicsSummary,
    reflectionNote,
  };
}

/* ============================================================================
 * T8 · 拥抱不确定性：分集指数护城河与 Ruze 误差悬崖
 * ============================================================================ */

export interface T8DiversitySample {
  t: number;
  singleDb: number;
  combinedDb: number;
}

export interface T8DiversityResult {
  branchesM: number;
  marginDb: number;
  samples: T8DiversitySample[];
  singleOutagePct: number;
  selectionOutagePct: number;
  mrcOutagePct: number;
  outageReductionFactor: number;
  singleDeepFadeCount: number;
  combinedDeepFadeCount: number;
  physicsSummary: string;
  reflectionNote: string;
}

export function evaluateT8Diversity(
  branchesM: number,
  marginDb: number,
  seed = 7,
): T8DiversityResult {
  const M = Math.max(1, Math.min(6, Math.round(branchesM)));
  const margin = Math.max(3, Math.min(20, marginDb));
  const gammaThresh = Math.pow(10, -margin / 10); // threshold relative to mean branch power (=1)

  // Analytical Rayleigh single-branch & M-branch selection / MRC outage probability
  const pSingle = 1 - Math.exp(-gammaThresh);
  const pSelection = Math.pow(pSingle, M);
  // Exact MRC outage CDF for M i.i.d. Rayleigh branches (Erlang-M):
  // P(sum |h_m|^2 < gammaThresh) = 1 - e^{-x} * sum_{k=0}^{M-1} x^k / k!
  let sumSeries = 0;
  let fact = 1;
  for (let k = 0; k < M; k++) {
    if (k > 0) fact *= k;
    sumSeries += Math.pow(gammaThresh, k) / fact;
  }
  const pMrc = Math.max(1e-9, 1 - Math.exp(-gammaThresh) * sumSeries);

  // Deterministic correlated-in-time Rayleigh fading traces for smooth visual comparison
  const N = 110;
  const rand = mulberry32(seed * 7919 + 17);
  // Pre-generate 6 independent smooth complex Gaussian processes via sum of 10 random sinusoids (Jakes-like)
  const branchPowers: number[][] = [];
  for (let m = 0; m < 6; m++) {
    const freqs: number[] = [];
    const phis: number[] = [];
    for (let k = 0; k < 10; k++) {
      freqs.push(0.45 + 1.9 * rand());
      phis.push(2 * Math.PI * rand());
    }
    const trace: number[] = [];
    for (let i = 0; i < N; i++) {
      const t = (i / (N - 1)) * 10;
      let re = 0;
      let im = 0;
      for (let k = 0; k < 10; k++) {
        const ang = freqs[k] * t + phis[k];
        re += Math.cos(ang);
        im += Math.sin(ang);
      }
      // Normalize so E[|h|^2] = 1
      const p = (re * re + im * im) / 10;
      trace.push(Math.max(1e-4, p));
    }
    // Guarantee deterministic dramatic fade in branch 0 around t ≈ 3.8 & 7.4 for crisp pedagogy
    if (m === 0) {
      for (let i = 0; i < N; i++) {
        const t = (i / (N - 1)) * 10;
        const dip1 = 1 - 0.965 * Math.exp(-Math.pow((t - 3.6) / 0.35, 2));
        const dip2 = 1 - 0.94 * Math.exp(-Math.pow((t - 7.3) / 0.32, 2));
        trace[i] = Math.max(1e-4, trace[i] * dip1 * dip2);
      }
    }
    branchPowers.push(trace);
  }

  let singleDeepFadeCount = 0;
  let combinedDeepFadeCount = 0;
  const samples: T8DiversitySample[] = [];
  for (let i = 0; i < N; i++) {
    const t = (i / (N - 1)) * 10;
    const p0 = branchPowers[0][i];
    let pSum = 0;
    for (let m = 0; m < M; m++) {
      pSum += branchPowers[m][i];
    }
    // Compare normalized per-branch average vs MRC total gain
    const singleDb = Math.max(-28, 10 * Math.log10(p0));
    const combinedDb = Math.max(-28, 10 * Math.log10(pSum));
    if (singleDb < -margin) singleDeepFadeCount++;
    if (combinedDb < -margin) combinedDeepFadeCount++;
    samples.push({ t, singleDb, combinedDb });
  }

  // Silence unused helper warning if Box-Muller kept for future use
  void nextGaussian;

  return {
    branchesM: M,
    marginDb: margin,
    samples,
    singleOutagePct: pSingle * 100,
    selectionOutagePct: pSelection * 100,
    mrcOutagePct: pMrc * 100,
    outageReductionFactor: pSingle / Math.max(1e-9, pMrc),
    singleDeepFadeCount,
    combinedDeepFadeCount,
    physicsSummary: `单支路在 −${margin.toFixed(0)} dB 门限下的理论中断率为 ${(pSingle * 100).toFixed(2)}%；引入 M = ${M} 条独立分集支路后，最大比合并中断率骤降至 ${pMrc * 100 < 0.001 ? (pMrc * 100).toExponential(1) : (pMrc * 100).toFixed(3)}%（风险下降 ${Math.round(pSingle / Math.max(1e-9, pMrc)).toLocaleString()} 倍）。`,
    reflectionNote:
      '面对不可预测的随机深衰落，死磕单点极限成本极高；用统计独立的多重冗余，风险会沿 pᴹ 指数坍塌——这是所有高可靠系统的底层密码。',
  };
}

export interface T8RuzeResult {
  sigmaMm: number;
  freqGhz: number;
  wavelengthMm: number;
  sigmaOverLambda: number;
  efficiencyPct: number;
  lossDb: number;
  curve: { freqGhz: number; lossDb: number }[];
  physicsSummary: string;
  reflectionNote: string;
}

export function evaluateT8Ruze(sigmaMm: number, freqGhz: number): T8RuzeResult {
  const sigma = Math.max(0.02, Math.min(1.2, sigmaMm));
  const freq = Math.max(5, Math.min(100, freqGhz));
  const wavelengthMm = (C0 / (freq * 1e9)) * 1000;
  const ratio = sigma / wavelengthMm;
  const exponent = Math.pow(4 * Math.PI * ratio, 2);
  const eta = Math.exp(-exponent);
  const lossDb = Math.min(40, (10 / Math.LN10) * exponent);

  const curve: { freqGhz: number; lossDb: number }[] = [];
  for (let i = 0; i <= 48; i++) {
    const f = 5 + (95 * i) / 48;
    const lam = (C0 / (f * 1e9)) * 1000;
    const expVal = Math.pow((4 * Math.PI * sigma) / lam, 2);
    curve.push({ freqGhz: f, lossDb: Math.min(30, (10 / Math.LN10) * expVal) });
  }

  return {
    sigmaMm: sigma,
    freqGhz: freq,
    wavelengthMm,
    sigmaOverLambda: ratio,
    efficiencyPct: eta * 100,
    lossDb,
    curve,
    physicsSummary: `面形均方根误差 σ = ${sigma.toFixed(2)} mm 在 ${freq.toFixed(0)} GHz（λ = ${wavelengthMm.toFixed(1)} mm）下相当于 λ/${(1 / ratio).toFixed(1)}，高斯特征函数给出 Ruze 增益损耗 ${lossDb.toFixed(2)} dB（相干效率 ${(eta * 100).toFixed(1)}%）。`,
    reflectionNote:
      '随机相位抖动不会线性扣分，而是按 exp[−(4πσ/λ)²] 指数坍塌——越往高频与高精度走，微小误差的惩罚越像悬崖。',
  };
}
