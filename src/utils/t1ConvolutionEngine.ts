/**
 * Pure Float64 physics engine for Methodology T1:
 *   "源与场的时空卷积：空间格林函数 × 时间因果积淀"
 *
 * Act 1 (Space):  A(r) = μ ∭ J(r') · G(r, r') dV'
 *   Same dipole current source J placed inside 4 distinct electromagnetic environments G:
 *   1. free-space          — G0 = e^{-jkR}/(4πR), omnidirectional broadside pattern (2.15 dBi)
 *   2. pec-mirror          — G = G0(r,r') - G0(r,r'_img), horizontal dipole at height h/λ over PEC ground
 *   3. parabolic-platform  — Focused reflector aperture (D = 8λ), Airy pattern 2J1(u)/u (~25.5 dBi)
 *   4. cutoff-shield       — Below-cutoff waveguide/enclosure (f < fc), evanescent e^{-αz} (-28 dB)
 *
 * Act 2 (Time):   y(t) = ∫_0^t x(τ) · h(t - τ) dτ   &   Retarded echo y(t - R/c)
 */

export type SpatialEnvId =
  | 'free-space'
  | 'pec-mirror'
  | 'parabolic-platform'
  | 'cutoff-shield';

export type TemporalInputId =
  | 'steady-growth'
  | 'burst-pulses'
  | 'resonant-rhythm';

export type TemporalKernelId =
  | 'short-memory'
  | 'long-accumulation'
  | 'resonant-platform';

export interface SpatialPatternPoint {
  /** Angle in radians measured from zenith (+y axis): [-π, π] */
  thetaRad: number;
  /** Normalized field magnitude [0, 1] for polar lobe plotting */
  normAmp: number;
  /** Physical field magnitude relative to free-space peak (= 1.0) */
  relAmp: number;
}

export interface SpatialEnvEvaluation {
  envId: SpatialEnvId;
  title: string;
  shortLabel: string;
  greenFormulaTex: string;
  peakGainDbi: number;
  relativePowerDb: number;
  zenithGainFactor: number;
  statusTag: string;
  statusTone: 'neutral' | 'boost' | 'cancel' | 'focus' | 'blocked';
  physicsSummary: string;
  reflectionNote: string;
  pattern: SpatialPatternPoint[];
  /** For pec-mirror mode: normalized height h/λ */
  heightLambda: number;
}

export interface TemporalSample {
  tau: number;
  x: number;
  hFlipped: number;
  integrand: number;
  y: number;
  yRetarded: number;
}

export interface TemporalConvolutionResult {
  samples: TemporalSample[];
  nowT: number;
  delayR: number;
  currentX: number;
  currentY: number;
  retardedY: number;
  /** Percentage [0, 100] of |y(t)| contributed by history τ < t - 0.5 */
  historySharePercent: number;
  peakY: number;
  kernelFormulaTex: string;
  physicsSummary: string;
  reflectionNote: string;
}

/** First-order Bessel function J1(x) via accurate series/asymptotic approximation */
function besselJ1(x: number): number {
  const ax = Math.abs(x);
  if (ax < 1e-8) return 0;
  if (ax < 8.0) {
    // Power series converges rapidly for |x| < 8
    const half = ax * 0.5;
    let term = half;
    let sum = term;
    const negHalfSq = -half * half;
    for (let k = 1; k <= 24; k++) {
      term *= negHalfSq / (k * (k + 1));
      sum += term;
      if (Math.abs(term) < 1e-13 * Math.abs(sum)) break;
    }
    return x < 0 ? -sum : sum;
  }
  // Hankel asymptotic expansion for |x| >= 8
  const z = 8.0 / ax;
  const z2 = z * z;
  const xx = ax - 2.356194490192345; // 3π/4
  const p1 = 1 + z2 * (0.183105e-2 + z2 * (-0.3516396496e-4 + z2 * 0.2457520174e-5));
  const q1 = z * (0.04687499995 + z2 * (-0.2002690873e-3 + z2 * 0.8449199096e-5));
  const ans = Math.sqrt(0.6366197723675814 / ax) * (Math.cos(xx) * p1 - q1 * Math.sin(xx));
  return x < 0 ? -ans : ans;
}

/** Airy pattern 2 J1(u) / u, normalized to 1 at u = 0 */
export function airyPattern(u: number): number {
  if (Math.abs(u) < 1e-6) return 1.0;
  return (2 * besselJ1(u)) / u;
}

/**
 * Evaluate Act 1 (Spatial Convolution A = μ ∭ J · G dV') for a given electromagnetic environment.
 * The source J is strictly identical across all 4 environments (unit half-wave / Hertzian horizontal current).
 */
export function evaluateSpatialEnvironment(
  envId: SpatialEnvId,
  heightLambda = 0.25,
): SpatialEnvEvaluation {
  const hLam = Math.max(0.1, Math.min(0.75, heightLambda));
  const N = 240;
  const raw: { thetaRad: number; relAmp: number }[] = [];

  for (let i = 0; i <= N; i++) {
    const thetaRad = -Math.PI + (2 * Math.PI * i) / N;
    const cosT = Math.cos(thetaRad); // +1 at zenith (upward), -1 at nadir
    const sinT = Math.sin(thetaRad);
    let relAmp = 0;

    if (envId === 'free-space') {
      // Horizontal dipole in E-plane: sin(angle from x-axis) = |cos(theta)| -> figure-8 with peaks at zenith/nadir
      // Softly blended with isotropic H-plane floor (0.28) to read clearly as a 3D cross-section
      relAmp = Math.hypot(0.88 * cosT, 0.34 * sinT);
    } else if (envId === 'pec-mirror') {
      // Upper half-space (cosT >= 0): horizontal dipole over PEC ground plane at height h
      // Image factor: 2 |sin(k h cos θ)| = 2 |sin(2π (h/λ) cos θ)|
      if (cosT >= 0) {
        const elem = Math.hypot(0.92 * cosT, 0.28 * sinT);
        const arrayFactor = 2 * Math.abs(Math.sin(2 * Math.PI * hLam * cosT));
        relAmp = elem * arrayFactor;
      } else {
        // Below PEC ground plane: completely shielded
        relAmp = 0;
      }
    } else if (envId === 'parabolic-platform') {
      // Same feed J placed at focus of D = 8λ parabolic reflector (efficiency ~0.65)
      if (cosT >= -0.05) {
        const u = Math.PI * 8.0 * Math.abs(sinT);
        const main = Math.abs(airyPattern(u)) * Math.max(0, cosT) ** 0.35;
        // Scale field relative to free-space so peak is ~14.7x in field (~+23.3 dB over dipole)
        relAmp = main * 14.7;
      } else {
        // Tiny backlobe spillover behind dish
        relAmp = 0.08 * Math.abs(cosT);
      }
    } else {
      // cutoff-shield: evanescent attenuation e^{-α z} with αL ≈ 3.25 -> ~0.039 field (-28.2 dB)
      relAmp = 0.039 * (0.85 + 0.15 * Math.abs(cosT));
    }
    raw.push({ thetaRad, relAmp });
  }

  let peakRel = 1e-6;
  for (const p of raw) {
    if (p.relAmp > peakRel) peakRel = p.relAmp;
  }

  // Visual normalization: keep relative visual punch honest!
  // Free space peak draws at 0.56 radius; PEC boost reaches 0.92; parabolic dish reaches 0.98; cutoff shrinks to 0.14
  const visualScale =
    envId === 'free-space'
      ? 0.56 / peakRel
      : envId === 'pec-mirror'
        ? Math.min(0.94, 0.48 * peakRel) / peakRel
        : envId === 'parabolic-platform'
          ? 0.98 / peakRel
          : 0.15 / peakRel;

  const pattern: SpatialPatternPoint[] = raw.map((p) => ({
    thetaRad: p.thetaRad,
    relAmp: p.relAmp,
    normAmp: Math.min(1, p.relAmp * visualScale),
  }));

  if (envId === 'free-space') {
    return {
      envId,
      title: '自由真空环境（孤立辐射源）',
      shortLabel: '自由真空',
      greenFormulaTex: 'G_0(\\boldsymbol{r},\\boldsymbol{r}\') = \\frac{\\mathrm{e}^{-\\mathrm{j}k|\\boldsymbol{r}-\\boldsymbol{r}\'|}}{4\\pi|\\boldsymbol{r}-\\boldsymbol{r}\'|}',
      peakGainDbi: 2.15,
      relativePowerDb: 0.0,
      zenithGainFactor: 1.0,
      statusTag: '基准态 · 孤身散逸',
      statusTone: 'neutral',
      physicsSummary:
        '真空格林函数对各个方向一视同仁，能量沿球面按 1/r² 均匀散开，半波振子最大方向性仅 2.15 dBi。',
      reflectionNote:
        '没有任何外部平台加持时，你的影响完全按平方反比自然扩散。',
      pattern,
      heightLambda: hLam,
    };
  }

  if (envId === 'pec-mirror') {
    const zenithFactor = 2 * Math.abs(Math.sin(2 * Math.PI * hLam));
    const zenithPowerDb =
      zenithFactor > 1e-3 ? 20 * Math.log10(zenithFactor) : -36;
    const peakGainDbi = 2.15 + 20 * Math.log10(Math.max(0.05, peakRel));
    const isCancel = zenithFactor < 0.45;
    const isOptimal = Math.abs(hLam - 0.25) <= 0.04 || Math.abs(hLam - 0.75) <= 0.04;

    return {
      envId,
      title: '理想导体反射面（镜像格林函数）',
      shortLabel: '镜像反射面',
      greenFormulaTex:
        'G = G_0 - G_{\\text{img}},\\quad |\\mathrm{AF}| = 2|\\sin(kh\\cos\\theta)|',
      peakGainDbi: Number(peakGainDbi.toFixed(2)),
      relativePowerDb: Number(zenithPowerDb.toFixed(2)),
      zenithGainFactor: Number(zenithFactor.toFixed(2)),
      statusTag: isCancel
        ? '错位反相 · 天顶零陷抵消'
        : isOptimal
          ? '节拍契合 · 天顶功率 ×4 (+6.0 dB)'
          : '镜像干涉 · 方向重塑',
      statusTone: isCancel ? 'cancel' : 'boost',
      physicsSummary: isCancel
        ? `当前离地高度 h = ${hLam.toFixed(2)}λ，往返波程差 2h ≈ λ 与导体反射 π 相移叠加，镜像波在天顶与源波反相抵消，能量被迫向两侧劈裂。`
        : `当前离地高度 h = ${hLam.toFixed(2)}λ，导体镜像 −J 与原源 J 在天顶方向相长干涉，场强放大至 ${zenithFactor.toFixed(2)} 倍（${zenithPowerDb >= 0 ? '+' : ''}${zenithPowerDb.toFixed(1)} dB）。`,
      reflectionNote:
        '同样的源遇到同样的反射面，站错节拍会被环境回声抵消，站对位置环境会为你托起一个“孪生镜像”。',
      pattern,
      heightLambda: hLam,
    };
  }

  if (envId === 'parabolic-platform') {
    return {
      envId,
      title: '抛物面反射器平台（口径相干聚焦）',
      shortLabel: '抛物面平台',
      greenFormulaTex:
        'G_{\\text{dish}} \\implies E(\\theta) \\propto \\frac{2J_1(ka\\sin\\theta)}{ka\\sin\\theta}\\quad (D = 8\\lambda)',
      peakGainDbi: 25.52,
      relativePowerDb: 23.37,
      zenithGainFactor: 14.7,
      statusTag: '平台汇聚 · 能量集中 217 倍',
      statusTone: 'focus',
      physicsSummary:
        '同一个微小馈源电流 J，只需置于抛物面焦点，几何等程面把所有散射球面波拉平为同相平面波，主瓣增益跃升至 25.52 dBi。',
      reflectionNote:
        '改变 J 是修己，改变 G 是择境；对的平台把你散逸的光校准为指向远方的光束。',
      pattern,
      heightLambda: hLam,
    };
  }

  return {
    envId: 'cutoff-shield',
    title: '截止波导 / 金属屏蔽腔（失配衰减环境）',
    shortLabel: '截止屏蔽腔',
    greenFormulaTex:
      'G_{\\text{cutoff}}(z) \\propto \\mathrm{e}^{-\\alpha z},\\quad \\alpha = k_0\\sqrt{(f_{\\mathrm{c}}/f)^2 - 1}',
    peakGainDbi: -26.05,
    relativePowerDb: -28.2,
    zenithGainFactor: 0.04,
    statusTag: '环境截止 · 指数衰减封锁',
    statusTone: 'blocked',
    physicsSummary:
      '当工作频率低于波导截止频率 f < fc，环境格林函数从行波振荡变为纯实数指数衰减 e^{-αz}，源的激励全被憋在近场无功区，外界几乎收不到信号。',
    reflectionNote:
      '如果环境与你的频率根本不匹配，再拼命的电流也传不出那道截止之墙。',
    pattern,
    heightLambda: hLam,
  };
}

/** Deterministic base input trajectory x(τ) on τ ∈ [0, 10] */
export function evaluateInputTrajectory(
  inputId: TemporalInputId,
  tau: number,
  extraPulses: number[] = [],
): number {
  let base = 0;
  if (inputId === 'steady-growth') {
    // Sustained steady effort with a brief dip around τ = 4.6 and gentle ramp-up
    const ramp = 0.45 + 0.35 * (1 - Math.exp(-tau / 3.2));
    const dip = -0.42 * Math.exp(-Math.pow((tau - 4.6) / 0.55, 2));
    const milestone = 0.55 * Math.exp(-Math.pow((tau - 7.4) / 0.45, 2));
    base = Math.max(0.05, ramp + dip + milestone);
  } else if (inputId === 'burst-pulses') {
    // Three isolated bursts with quiet intervals in between
    const b1 = 1.15 * Math.exp(-Math.pow((tau - 1.6) / 0.32, 2));
    const b2 = 1.05 * Math.exp(-Math.pow((tau - 5.0) / 0.32, 2));
    const b3 = 1.2 * Math.exp(-Math.pow((tau - 8.2) / 0.32, 2));
    base = 0.06 + b1 + b2 + b3;
  } else {
    // Resonant periodic effort matching ω0 = 2.2 rad/unit (period ≈ 2.86)
    base = Math.max(0, 0.55 + 0.52 * Math.cos(2.2 * tau));
  }

  for (const t0 of extraPulses) {
    base += 0.9 * Math.exp(-Math.pow((tau - t0) / 0.28, 2));
  }
  return base;
}

/** Causal memory kernel h(u) for u = t - τ >= 0 */
export function evaluateMemoryKernel(kernelId: TemporalKernelId, u: number): number {
  if (u < 0) return 0;
  if (kernelId === 'short-memory') {
    // Fast-decaying exponential (normalized integral ≈ 1)
    const tau1 = 0.45;
    return (1 / tau1) * Math.exp(-u / tau1);
  }
  if (kernelId === 'long-accumulation') {
    // Long low-pass integration memory (smooths dips, accumulates area)
    const tau2 = 2.6;
    return (1.25 / tau2) * Math.exp(-u / tau2);
  }
  // Resonant underdamped platform matching ω0 = 2.2
  return 1.15 * Math.exp(-0.26 * u) * Math.cos(2.2 * u);
}

/**
 * Compute Act 2 (Temporal Causal Convolution y(t) = ∫_0^t x(τ) h(t - τ) dτ
 * + Retarded observation y(t - R/c)) across [0, 10].
 */
export function evaluateTemporalConvolution(
  inputId: TemporalInputId,
  kernelId: TemporalKernelId,
  nowT: number,
  delayR = 1.2,
  extraPulses: number[] = [],
): TemporalConvolutionResult {
  const T_MAX = 10.0;
  const N = 200;
  const dt = T_MAX / N;
  const clampedNow = Math.max(0.2, Math.min(T_MAX, nowT));
  const clampedDelay = Math.max(0, Math.min(3.0, delayR));

  const taus = new Float64Array(N + 1);
  const xs = new Float64Array(N + 1);
  const ys = new Float64Array(N + 1);

  for (let i = 0; i <= N; i++) {
    taus[i] = i * dt;
    xs[i] = evaluateInputTrajectory(inputId, taus[i], extraPulses);
  }

  // Causal Riemann/trapezoidal convolution for all t' ∈ [0, 10]
  let peakY = 1e-6;
  for (let i = 0; i <= N; i++) {
    let acc = 0;
    for (let j = 0; j <= i; j++) {
      const u = (i - j) * dt;
      const w = j === 0 || j === i ? 0.5 : 1.0;
      acc += w * xs[j] * evaluateMemoryKernel(kernelId, u) * dt;
    }
    ys[i] = acc;
    if (Math.abs(acc) > peakY) peakY = Math.abs(acc);
  }

  const nowIdx = Math.min(N, Math.max(0, Math.round(clampedNow / dt)));
  const currentX = xs[nowIdx];
  const currentY = ys[nowIdx];

  // Calculate historical share: contribution from τ < nowT - 0.5 relative to total |integrand|
  let totalAbsArea = 0;
  let historyAbsArea = 0;
  const samples: TemporalSample[] = [];

  for (let i = 0; i <= N; i++) {
    const tau = taus[i];
    const isPast = tau <= clampedNow + 1e-9;
    const hFlipped = isPast ? evaluateMemoryKernel(kernelId, clampedNow - tau) : 0;
    const integrand = isPast ? xs[i] * hFlipped : 0;
    if (isPast) {
      const mag = Math.abs(integrand) * dt;
      totalAbsArea += mag;
      if (tau < clampedNow - 0.5) {
        historyAbsArea += mag;
      }
    }
    // Retarded signal observed at distance R: y(t' - R/c)
    const retardedT = tau - clampedDelay;
    let yRet = 0;
    if (retardedT >= 0) {
      const fIdx = retardedT / dt;
      const i0 = Math.min(N, Math.floor(fIdx));
      const i1 = Math.min(N, i0 + 1);
      const frac = fIdx - i0;
      yRet = ys[i0] * (1 - frac) + ys[i1] * frac;
    }
    samples.push({
      tau,
      x: xs[i],
      hFlipped,
      integrand,
      y: ys[i],
      yRetarded: yRet,
    });
  }

  const retardedY = samples[nowIdx]?.yRetarded ?? 0;
  const historySharePercent =
    totalAbsArea > 1e-6 ? Math.min(100, Math.max(0, (historyAbsArea / totalAbsArea) * 100)) : 0;

  const kernelMeta: Record<
    TemporalKernelId,
    { formula: string; physics: string; reflection: string }
  > = {
    'short-memory': {
      formula: 'h(t) = \\frac{1}{\\tau_1}\\mathrm{e}^{-t/\\tau_1}u(t),\\quad \\tau_1 = 0.45',
      physics:
        '短时间常数系统对近期输入极敏感、遗忘极快，输出 y(t) 紧贴瞬时起伏 x(t)，难以平滑短暂波动。',
      reflection:
        '只看瞬时反馈的短记忆环境里，一次暂停就会迅速清零，但一次爆发也来得快去得快。',
    },
    'long-accumulation': {
      formula: 'h(t) = \\frac{1.25}{\\tau_2}\\mathrm{e}^{-t/\\tau_2}u(t),\\quad \\tau_2 = 2.60',
      physics:
        '长记忆低通核把 [0, t] 内全部历史加权积分：t ≈ 4.6 处的短暂低谷被平滑吸收，持续投入让 y(t) 稳步抬升。',
      reflection:
        '此刻的你并非此刻一瞬间 x(t) 的投影，而是从 t=0 到今天全部经历经记忆核沉淀出的积分。',
    },
    'resonant-platform': {
      formula: 'h(t) = 1.15\\,\\mathrm{e}^{-0.26t}\\cos(\\omega_0 t)\\,u(t)',
      physics:
        '欠阻尼共振系统具有固有节拍 ω0：当外部投入周期与系统本征频率对齐时，历史每一周期的贡献同相叠加激发共振峰。',
      reflection:
        '当你长期的节奏恰好踩中时代与平台的本征频率，过去每一次看似微小的积累都会在此刻同相放大。',
    },
  };

  const meta = kernelMeta[kernelId];
  return {
    samples,
    nowT: clampedNow,
    delayR: clampedDelay,
    currentX,
    currentY,
    retardedY,
    historySharePercent,
    peakY,
    kernelFormulaTex: meta.formula,
    physicsSummary: meta.physics,
    reflectionNote: meta.reflection,
  };
}
