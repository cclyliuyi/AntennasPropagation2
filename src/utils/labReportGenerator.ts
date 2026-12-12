/**
 * T2.3: Structured Lab Report Export (.md) & Runnable Python (NumPy) Reproduction Code
 *
 * Covers the 6 core Capstone design labs:
 *   - ch04: §4.W Wire Antenna & Chu-McLean Limit Design
 *   - ch05: §5.11 Phased Array Beamforming & Grating-Lobe Avoidance
 *   - ch07: §7.W Microstrip Patch & Planar Circuit-Board Antenna Design
 *   - ch08: §8.W MIMO Coupling, Adaptive Beamforming & Chamber Measurement
 *   - ch10: §10.W Ka/Ku-Band Satcom Rain Attenuation & Availability Budget
 *   - ch12: §12.5/12.W End-to-End Wireless Link & ISAC/RIS System Design
 *
 * Every Python snippet strictly uses CODATA exact constants:
 *   C0 = 299792458.0
 *   ETA0 = 376.730313668
 */

export type CoreLabId = 'ch04' | 'ch05' | 'ch07' | 'ch08' | 'ch10' | 'ch12';

export interface LabMetricRow {
  name: string;
  symbolTex: string;
  value: string;
  unit: string;
  status?: 'pass' | 'warn' | 'info';
  note?: string;
}

export interface LabParameterRow {
  name: string;
  symbolTex: string;
  value: string;
  unit: string;
}

export interface LabReportInput {
  labId: CoreLabId;
  chapterNum: number;
  sectionLabel: string;
  labTitle: string;
  scenarioName: string;
  objective: string;
  formulaTex: string;
  parameters: LabParameterRow[];
  metrics: LabMetricRow[];
  /** Raw numeric snapshot injected into the runnable NumPy script */
  numericParams: Record<string, number>;
  /** Optional local-only student metadata */
  studentName?: string;
  studentId?: string;
  /** Optional date override for deterministic tests (YYYY-MM-DD) */
  dateStr?: string;
  /** Engineering commentary / physical audit takeaways */
  conclusionNotes: string[];
}

export interface GeneratedLabBundle {
  filename: string;
  markdown: string;
  pythonCode: string;
  matlabCode: string;
}

function formatTodayDate(override?: string): { iso: string; compact: string } {
  if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) {
    return { iso: override, compact: override.replace(/-/g, '') };
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return { iso: `${y}-${m}-${d}`, compact: `${y}${m}${d}` };
}

function safeNum(map: Record<string, number>, key: string, fallback: number): number {
  const v = map[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function fmtPy(v: number, digits = 4): string {
  if (!Number.isFinite(v)) return '0.0';
  const s = Number(v.toFixed(digits)).toString();
  return s.includes('.') || s.includes('e') ? s : `${s}.0`;
}

/**
 * Generate a minimal, self-contained runnable NumPy reproduction script
 * whose parameter variables are directly bound to the live sandbox state.
 */
export function generateLabPythonCode(input: LabReportInput): string {
  const p = input.numericParams;

  switch (input.labId) {
    case 'ch04': {
      const freqMhz = safeNum(p, 'freqMhz', 300);
      const ka = safeNum(p, 'ka', 0.45);
      const etaRad = safeNum(p, 'etaRad', 0.85);
      const vswrMax = safeNum(p, 'vswrMax', 2.0);
      return `"""
《天线与电波传播》第 4 章实验复现脚本：线天线与电小天线 Chu–McLean 物理极限
依赖：numpy（纯标准数值库，可直接运行）
"""
import numpy as np

# CODATA 精确物理常数
C0 = 299792458.0          # m/s
ETA0 = 376.730313668      # Ohm

# === 1. 实验台当前参数 ===
f_MHz = ${fmtPy(freqMhz, 2)}             # 工作频率 (MHz)
ka = ${fmtPy(ka, 3)}                 # 电尺寸 ka = 2*pi*a/lambda
eta_rad = ${fmtPy(etaRad, 3)}            # 辐射效率 (0~1)
vswr_max = ${fmtPy(vswrMax, 2)}            # 目标驻波比上限

# === 2. 核心物理计算 ===
lam = C0 / (f_MHz * 1e6)
a_m = ka * lam / (2.0 * np.pi)
Q_chu = 1.0 / (ka ** 3) + 1.0 / ka        # 单模 Chu–McLean 最小品质因数
Q_eff = eta_rad * Q_chu                   # 考虑欧姆损耗后的有效 Q
fbw_pct = 100.0 * (vswr_max - 1.0) / (Q_eff * np.sqrt(vswr_max))

# 半波对称振子标准基准（精确值 73.08 Ohm）
theta = np.linspace(1e-6, np.pi - 1e-6, 1001)
F_half = np.cos(0.5 * np.pi * np.cos(theta)) / np.sin(theta)
R_rad_half = (ETA0 / (2.0 * np.pi)) * np.trapezoid((F_half ** 2) * np.sin(theta), theta)

print(f"波长 lambda       = {lam:.4f} m, 最小包围球半径 a = {a_m * 1e3:.2f} mm")
print(f"Chu 最小 Q        = {Q_chu:.2f}, 有耗有效 Q_eff = {Q_eff:.2f}")
print(f"相对带宽上限 FBW  = {fbw_pct:.2f}% (VSWR <= {vswr_max:.1f})")
print(f"半波振子辐射电阻  = {R_rad_half:.2f} Ohm (CODATA 精确基准)")
`;
    }

    case 'ch05': {
      const nElements = Math.max(2, Math.round(safeNum(p, 'nElements', 16)));
      const dLambda = safeNum(p, 'dLambda', 0.5);
      const scanDeg = safeNum(p, 'scanDeg', 30);
      const freqGhz = safeNum(p, 'freqGhz', 10);
      return `"""
《天线与电波传播》第 5 章实验复现脚本：均匀线阵相控扫描与栅瓣检验
依赖：numpy
"""
import numpy as np

# CODATA 精确物理常数
C0 = 299792458.0          # m/s
ETA0 = 376.730313668      # Ohm

# === 1. 实验台当前参数 ===
N = ${nElements}                       # 阵元数
d_lam = ${fmtPy(dLambda, 3)}              # 归一化阵元间距 d/lambda
theta0_deg = ${fmtPy(scanDeg, 1)}         # 主波束扫描角 (deg)
f_GHz = ${fmtPy(freqGhz, 2)}              # 工作频率 (GHz)

# === 2. 阵因子与栅瓣判据 ===
lam = C0 / (f_GHz * 1e9)
u0 = np.sin(np.deg2rad(theta0_deg))
d_max_lam = 1.0 / (1.0 + abs(u0))          # 无栅瓣最大间距判据
theta = np.linspace(-np.pi / 2.0, np.pi / 2.0, 1801)
u = np.sin(theta)

n = np.arange(N) - (N - 1) / 2.0
# 汉宁窗加权与均匀加权对比
w_uni = np.ones(N) / N
AF = np.abs(np.exp(1j * 2.0 * np.pi * d_lam * np.outer(u - u0, n)) @ w_uni)
AF_dB = 20.0 * np.log10(np.maximum(AF, 1e-6))

# 估计 3 dB 波束宽度
mask_main = (AF_dB >= -3.0) & (np.abs(u - u0) < 0.3)
hpbw_deg = np.rad2deg(theta[mask_main][-1] - theta[mask_main][0]) if np.any(mask_main) else float("nan")

print(f"波长 lambda       = {lam * 1e3:.2f} mm, 物理口径 D = {(N - 1) * d_lam * lam * 1e3:.1f} mm")
print(f"无栅瓣间距上限    = {d_max_lam:.3f} lambda (当前 {d_lam:.3f} lambda -> {'无栅瓣' if d_lam <= d_max_lam else '出现栅瓣'})")
print(f"近似 3 dB 波束宽度 = {hpbw_deg:.2f} deg")
`;
    }

    case 'ch07': {
      const freqGhz = safeNum(p, 'freqGhz', 2.45);
      const er = safeNum(p, 'er', 4.4);
      const hMm = safeNum(p, 'hMm', 1.6);
      const z0 = safeNum(p, 'z0', 50);
      return `"""
《天线与电波传播》第 7 章实验复现脚本：矩形微带贴片天线 Hammerstad 综合计算
依赖：numpy
"""
import numpy as np

# CODATA 精确物理常数
C0 = 299792458.0          # m/s
ETA0 = 376.730313668      # Ohm

# === 1. 实验台当前参数 ===
f_GHz = ${fmtPy(freqGhz, 3)}              # 谐振频率 (GHz)
eps_r = ${fmtPy(er, 2)}              # 介质基板相对介电常数
h_mm = ${fmtPy(hMm, 3)}              # 基板厚度 (mm)
Z0 = ${fmtPy(z0, 1)}                 # 目标馈电特征阻抗 (Ohm)

# === 2. 传输线腔模模型综合 ===
f = f_GHz * 1e9
h = h_mm * 1e-3
W = (C0 / (2.0 * f)) * np.sqrt(2.0 / (eps_r + 1.0))
eps_eff = 0.5 * (eps_r + 1.0) + 0.5 * (eps_r - 1.0) / np.sqrt(1.0 + 12.0 * h / W)
delta_L = h * 0.412 * ((eps_eff + 0.3) * (W / h + 0.264)) / ((eps_eff - 0.258) * (W / h + 0.8))
L_eff = C0 / (2.0 * f * np.sqrt(eps_eff))
L = L_eff - 2.0 * delta_L

# 边缘输入电阻近似与凹槽馈电深度 y0
R_edge = 90.0 * (eps_r ** 2) / (eps_r - 1.0) * (L / W) ** 2
y0 = (L / np.pi) * np.arccos(np.sqrt(min(1.0, Z0 / R_edge)))

print(f"贴片宽度 W        = {W * 1e3:.2f} mm")
print(f"有效介电常数      = {eps_eff:.3f}, 边缘延伸 dL = {delta_L * 1e3:.2f} mm")
print(f"贴片物理长度 L    = {L * 1e3:.2f} mm")
print(f"边缘电阻 R_edge   = {R_edge:.1f} Ohm, 50 Ohm 馈电点 y0 = {y0 * 1e3:.2f} mm ({y0 / L:.3f} L)")
`;
    }

    case 'ch08': {
      const freqGhz = safeNum(p, 'freqGhz', 28);
      const apertureM = safeNum(p, 'apertureM', 0.337);
      const snrDb = safeNum(p, 'snrDb', 20);
      const lambdaReg = safeNum(p, 'lambdaReg', 0.01);
      return `"""
《天线与电波传播》第 8 章实验复现脚本：物理引导阵流反演与远场暗室距离校验
依赖：numpy
"""
import numpy as np

# CODATA 精确物理常数
C0 = 299792458.0          # m/s
ETA0 = 376.730313668      # Ohm

# === 1. 实验台当前参数 ===
f_GHz = ${fmtPy(freqGhz, 2)}              # 工作频率 (GHz)
D_m = ${fmtPy(apertureM, 3)}                # 待测天线最大口径 (m)
snr_dB = ${fmtPy(snrDb, 1)}             # 观测信噪比 (dB)
lam_reg = ${fmtPy(lambdaReg, 5)}           # Tikhonov 正则化系数

# === 2. 暗室远场边界与物理引导反演 ===
lam = C0 / (f_GHz * 1e9)
R_ff = 2.0 * (D_m ** 2) / lam
R_fresnel = 0.62 * np.sqrt((D_m ** 3) / lam)

# 8 元 ULA 物理引导矩阵反演 (A^H A + lam_reg * I)^{-1} A^H y
N, M = 8, 12
pos = (np.arange(N) - (N - 1) / 2.0) * 0.5
u_obs = np.sin(np.deg2rad(np.linspace(-35.0, 35.0, M)))
A = np.exp(1j * 2.0 * np.pi * np.outer(u_obs, pos))
w_true = np.exp(-1j * 2.0 * np.pi * pos * np.sin(np.deg2rad(15.0))) / N

rng = np.random.default_rng(20260408)
y_clean = A @ w_true
noise_std = np.sqrt(np.mean(np.abs(y_clean) ** 2) * 10.0 ** (-snr_dB / 10.0) / 2.0)
y = y_clean + noise_std * (rng.standard_normal(M) + 1j * rng.standard_normal(M))
w_hat = np.linalg.solve(A.conj().T @ A + lam_reg * np.eye(N), A.conj().T @ y)

print(f"波长 lambda       = {lam * 1e3:.2f} mm")
print(f"菲涅耳边界 R_F    = {R_fresnel:.2f} m, 夫琅禾费远场 R_ff = {R_ff:.2f} m")
print(f"物理引导权重相对误差 = {np.linalg.norm(w_hat - w_true) / np.linalg.norm(w_true):.4f}")
`;
    }

    case 'ch10': {
      const freqGhz = safeNum(p, 'freqGhz', 20);
      const elevDeg = safeNum(p, 'elevDeg', 40);
      const rainRate = safeNum(p, 'rainRateMmH', 50);
      const tClearK = safeNum(p, 'tClearK', 120);
      return `"""
《天线与电波传播》第 10 章实验复现脚本：ITU-R P.838 降雨衰减与热噪声温升预算
依赖：numpy
"""
import numpy as np

# CODATA 精确物理常数
C0 = 299792458.0          # m/s
ETA0 = 376.730313668      # Ohm

# === 1. 实验台当前参数 ===
f_GHz = ${fmtPy(freqGhz, 2)}              # 卫星下行频率 (GHz)
elev_deg = ${fmtPy(elevDeg, 1)}           # 地面站仰角 (deg)
R_001 = ${fmtPy(rainRate, 1)}              # 0.01% 年降雨率 (mm/h)
T_clear_K = ${fmtPy(tClearK, 1)}          # 晴空系统等效噪声温度 (K)
T_m_K = 275.0              # 雨介质等效物理温度 (K)

# === 2. 简化 ITU-R P.838 幂律衰减与噪声温升计算 ===
# 水平极化 12~30 GHz 典型拟合系数示例（20 GHz 精确参考 k=0.0916, alpha=1.057）
k_coef = 0.0916 * (f_GHz / 20.0) ** 2.15
alpha_exp = 1.057
gamma_R = k_coef * (R_001 ** alpha_exp)          # dB/km
h_rain_km = 4.2                                  # 典型降雨冻结层高度 (km)
L_eff_km = h_rain_km / np.sin(np.deg2rad(elev_deg)) * 0.65
A_rain_dB = gamma_R * L_eff_km

# 降雨同时产生信号衰减与黑体热辐射噪声抬升
L_lin = 10.0 ** (A_rain_dB / 10.0)
T_rain_add = T_m_K * (1.0 - 1.0 / L_lin)
D_noise_dB = 10.0 * np.log10((T_clear_K + T_rain_add) / T_clear_K)
total_cnr_deg_dB = A_rain_dB + D_noise_dB

print(f"降雨比衰减 gamma_R = {gamma_R:.3f} dB/km, 有效斜距 L_eff = {L_eff_km:.2f} km")
print(f"雨致信号衰减 A_rain = {A_rain_dB:.2f} dB")
print(f"雨致噪声温升 deltaT = {T_rain_add:.1f} K (噪声恶化 {D_noise_dB:.2f} dB)")
print(f"下行 C/N 总劣化     = {total_cnr_deg_dB:.2f} dB")
`;
    }

    case 'ch12': {
      const freqGhz = safeNum(p, 'freqGhz', 28);
      const bwMhz = safeNum(p, 'bandwidthMhz', 400);
      const txDbm = safeNum(p, 'txPowerDbm', 30);
      const distM = safeNum(p, 'commRangeM', 120);
      const gtDbi = safeNum(p, 'txGainDbi', 24);
      return `"""
《天线与电波传播》第 12 章实验复现脚本：端到端无线链路预算与通感一体化（ISAC）校验
依赖：numpy
"""
import numpy as np

# CODATA 精确物理常数
C0 = 299792458.0          # m/s
ETA0 = 376.730313668      # Ohm
KB = 1.380649e-23         # J/K

# === 1. 实验台当前参数 ===
f_GHz = ${fmtPy(freqGhz, 2)}              # 载频 (GHz)
B_MHz = ${fmtPy(bwMhz, 1)}             # 系统带宽 (MHz)
Pt_dBm = ${fmtPy(txDbm, 1)}            # 发射功率 (dBm)
Gt_dBi = ${fmtPy(gtDbi, 1)}            # 发射天线增益 (dBi)
Gr_dBi = 6.0               # 接收天线增益 (dBi)
R_m = ${fmtPy(distM, 1)}               # 通信距离 (m)
NF_dB = 7.0                # 接收机噪声系数 (dB)

# === 2. Friis 链路预算与香农容量 ===
lam = C0 / (f_GHz * 1e9)
FSPL_dB = 20.0 * np.log10(4.0 * np.pi * R_m / lam)
Pr_dBm = Pt_dBm + Gt_dBi + Gr_dBi - FSPL_dB
N0B_dBm = 10.0 * np.log10(KB * 290.0 * (B_MHz * 1e6) * 1e3) + NF_dB
SNR_dB = Pr_dBm - N0B_dBm
C_Gbps = (B_MHz * 1e6) * np.log2(1.0 + 10.0 ** (SNR_dB / 10.0)) / 1e9

# 对应通感一体化平谱 Gabor 有效带宽
B_rms_Hz = (B_MHz * 1e6) / np.sqrt(12.0)

print(f"波长 lambda       = {lam * 1e3:.2f} mm, 自由空间损耗 FSPL = {FSPL_dB:.2f} dB")
print(f"接收功率 Pr       = {Pr_dBm:.2f} dBm, 噪底 = {N0B_dBm:.2f} dBm")
print(f"接收信噪比 SNR    = {SNR_dB:.2f} dB, 香农容量 C = {C_Gbps:.3f} Gbps")
print(f"Gabor 均方根带宽  = {B_rms_Hz / 1e6:.2f} MHz")
`;
    }
  }
}

/**
 * Generate a minimal, self-contained runnable MATLAB (.m) reproduction script
 * whose parameter variables are directly bound to the live sandbox state and CODATA constants.
 */
export function generateLabMatlabCode(input: LabReportInput): string {
  const p = input.numericParams;

  switch (input.labId) {
    case 'ch04': {
      const freqMhz = safeNum(p, 'freqMhz', 300);
      const ka = safeNum(p, 'ka', 0.45);
      const etaRad = safeNum(p, 'etaRad', 0.85);
      const vswrMax = safeNum(p, 'vswrMax', 2.0);
      return `% 《天线与电波传播》第 4 章 MATLAB 复现脚本：线天线与 Chu-McLean 物理极限
clear; clc;

% CODATA 精确物理常数
C0 = 299792458.0;       % m/s
ETA0 = 376.730313668;   % Ohm

% === 1. 实验台当前参数 ===
f_MHz = ${fmtPy(freqMhz, 2)};
ka = ${fmtPy(ka, 3)};
eta_rad = ${fmtPy(etaRad, 3)};
vswr_max = ${fmtPy(vswrMax, 2)};

% === 2. 核心物理计算 ===
lam = C0 / (f_MHz * 1e6);
a_m = ka * lam / (2 * pi);
Q_chu = 1 / (ka^3) + 1 / ka;
Q_eff = eta_rad * Q_chu;
fbw_pct = 100 * (vswr_max - 1) / (Q_eff * sqrt(vswr_max));

theta = linspace(1e-6, pi - 1e-6, 1001);
F_half = cos(0.5 * pi * cos(theta)) ./ sin(theta);
R_rad_half = (ETA0 / (2 * pi)) * trapz(theta, (F_half.^2) .* sin(theta));

fprintf('波长 lambda = %.4f m, 最小包围球半径 a = %.2f mm\\n', lam, a_m * 1e3);
fprintf('Chu 最小 Q = %.2f, 有效 Q_eff = %.2f, 相对带宽上限 = %.2f%%\\n', Q_chu, Q_eff, fbw_pct);
fprintf('半波振子辐射电阻 = %.2f Ohm (CODATA 精确基准)\\n', R_rad_half);
`;
    }

    case 'ch05': {
      const nElements = Math.max(2, Math.round(safeNum(p, 'nElements', 16)));
      const dLambda = safeNum(p, 'dLambda', 0.5);
      const scanDeg = safeNum(p, 'scanDeg', 30);
      const freqGhz = safeNum(p, 'freqGhz', 10);
      return `% 《天线与电波传播》第 5 章 MATLAB 复现脚本：均匀线阵相控扫描与栅瓣检验
clear; clc;

C0 = 299792458.0;
ETA0 = 376.730313668;

N = ${nElements};
d_lam = ${fmtPy(dLambda, 3)};
theta0_deg = ${fmtPy(scanDeg, 1)};
f_GHz = ${fmtPy(freqGhz, 2)};

lam = C0 / (f_GHz * 1e9);
u0 = sind(theta0_deg);
d_max_lam = 1 / (1 + abs(u0));
theta = linspace(-90, 90, 1801);
u = sind(theta);
n = (0:N-1) - (N - 1) / 2;
w_uni = ones(N, 1) / N;

AF = abs(exp(1j * 2 * pi * d_lam * ((u(:) - u0) * n)) * w_uni);
AF_dB = 20 * log10(max(AF, 1e-6));

fprintf('波长 lambda = %.2f mm, 物理口径 D = %.1f mm\\n', lam * 1e3, (N - 1) * d_lam * lam * 1e3);
fprintf('无栅瓣间距上限 = %.3f lambda (当前 %.3f lambda)\\n', d_max_lam, d_lam);
fprintf('最大副瓣/归一化峰检查: max(AF_dB) = %.2f dB\\n', max(AF_dB));
`;
    }

    case 'ch07': {
      const freqGhz = safeNum(p, 'freqGhz', 2.45);
      const er = safeNum(p, 'er', 4.4);
      const hMm = safeNum(p, 'hMm', 1.6);
      const z0 = safeNum(p, 'z0', 50);
      return `% 《天线与电波传播》第 7 章 MATLAB 复现脚本：矩形微带贴片 Hammerstad 综合
clear; clc;

C0 = 299792458.0;
ETA0 = 376.730313668;

f_GHz = ${fmtPy(freqGhz, 3)};
eps_r = ${fmtPy(er, 2)};
h_mm = ${fmtPy(hMm, 3)};
Z0 = ${fmtPy(z0, 1)};

f = f_GHz * 1e9;
h = h_mm * 1e-3;
W = (C0 / (2 * f)) * sqrt(2 / (eps_r + 1));
eps_eff = 0.5 * (eps_r + 1) + 0.5 * (eps_r - 1) / sqrt(1 + 12 * h / W);
delta_L = h * 0.412 * ((eps_eff + 0.3) * (W / h + 0.264)) / ((eps_eff - 0.258) * (W / h + 0.8));
L_eff = C0 / (2 * f * sqrt(eps_eff));
L = L_eff - 2 * delta_L;
R_edge = 90 * (eps_r^2) / (eps_r - 1) * (L / W)^2;
y0 = (L / pi) * acos(sqrt(min(1, Z0 / R_edge)));

fprintf('贴片宽度 W = %.2f mm, 有效介电常数 = %.3f\\n', W * 1e3, eps_eff);
fprintf('贴片物理长度 L = %.2f mm, 边缘延伸 dL = %.2f mm\\n', L * 1e3, delta_L * 1e3);
fprintf('边缘电阻 R_edge = %.1f Ohm, 50 Ohm 馈电点 y0 = %.2f mm\\n', R_edge, y0 * 1e3);
`;
    }

    case 'ch08': {
      const freqGhz = safeNum(p, 'freqGhz', 28);
      const apertureM = safeNum(p, 'apertureM', 0.337);
      const snrDb = safeNum(p, 'snrDb', 20);
      const lambdaReg = safeNum(p, 'lambdaReg', 0.01);
      return `% 《天线与电波传播》第 8 章 MATLAB 复现脚本：物理引导阵流反演与远场暗室距离
clear; clc;

C0 = 299792458.0;
f_GHz = ${fmtPy(freqGhz, 2)};
D_m = ${fmtPy(apertureM, 3)};
snr_dB = ${fmtPy(snrDb, 1)};
lam_reg = ${fmtPy(lambdaReg, 5)};

lam = C0 / (f_GHz * 1e9);
R_ff = 2 * (D_m^2) / lam;
R_fresnel = 0.62 * sqrt((D_m^3) / lam);

N = 8; M = 12;
pos = ((0:N-1) - (N - 1) / 2) * 0.5;
u_obs = sind(linspace(-35, 35, M)).';
A = exp(1j * 2 * pi * (u_obs * pos));
w_true = (exp(-1j * 2 * pi * pos * sind(15)) / N).';

rng(20260408);
y_clean = A * w_true;
noise_std = sqrt(mean(abs(y_clean).^2) * 10^(-snr_dB / 10) / 2);
y = y_clean + noise_std * (randn(M, 1) + 1j * randn(M, 1));
w_hat = (A' * A + lam_reg * eye(N)) \\ (A' * y);

fprintf('波长 lambda = %.2f mm, 菲涅耳 R_F = %.2f m, 远场 R_ff = %.2f m\\n', lam * 1e3, R_fresnel, R_ff);
fprintf('物理引导权重相对误差 = %.4f\\n', norm(w_hat - w_true) / norm(w_true));
`;
    }

    case 'ch10': {
      const freqGhz = safeNum(p, 'freqGhz', 20);
      const elevDeg = safeNum(p, 'elevDeg', 40);
      const rainRate = safeNum(p, 'rainRateMmH', 50);
      const tClearK = safeNum(p, 'tClearK', 120);
      return `% 《天线与电波传播》第 10 章 MATLAB 复现脚本：ITU-R P.838 降雨衰减与天空噪声温升
clear; clc;

f_GHz = ${fmtPy(freqGhz, 2)};
elev_deg = ${fmtPy(elevDeg, 1)};
R_001 = ${fmtPy(rainRate, 1)};
T_clear_K = ${fmtPy(tClearK, 1)};
T_m_K = 275.0;

k_coef = 0.0916 * (f_GHz / 20.0)^2.15;
alpha_exp = 1.057;
gamma_R = k_coef * (R_001^alpha_exp);
L_eff_km = (4.2 / sind(elev_deg)) * 0.65;
A_rain_dB = gamma_R * L_eff_km;

L_lin = 10^(A_rain_dB / 10);
T_rain_add = T_m_K * (1 - 1 / L_lin);
D_noise_dB = 10 * log10((T_clear_K + T_rain_add) / T_clear_K);
total_cnr_deg_dB = A_rain_dB + D_noise_dB;

fprintf('降雨比衰减 gamma_R = %.3f dB/km, 有效斜距 = %.2f km\\n', gamma_R, L_eff_km);
fprintf('信号雨衰 = %.2f dB, 噪声温升 = %.1f K (%.2f dB), 总 C/N 劣化 = %.2f dB\\n', ...
    A_rain_dB, T_rain_add, D_noise_dB, total_cnr_deg_dB);
`;
    }

    case 'ch12': {
      const freqGhz = safeNum(p, 'freqGhz', 28);
      const bwMhz = safeNum(p, 'bandwidthMhz', 400);
      const txDbm = safeNum(p, 'txPowerDbm', 30);
      const distM = safeNum(p, 'commRangeM', 120);
      const gtDbi = safeNum(p, 'txGainDbi', 24);
      return `% 《天线与电波传播》第 12 章 MATLAB 复现脚本：端到端无线链路预算与 ISAC 校验
clear; clc;

C0 = 299792458.0;
KB = 1.380649e-23;

f_GHz = ${fmtPy(freqGhz, 2)};
B_MHz = ${fmtPy(bwMhz, 1)};
Pt_dBm = ${fmtPy(txDbm, 1)};
Gt_dBi = ${fmtPy(gtDbi, 1)};
Gr_dBi = 6.0;
R_m = ${fmtPy(distM, 1)};
NF_dB = 7.0;

lam = C0 / (f_GHz * 1e9);
FSPL_dB = 20 * log10(4 * pi * R_m / lam);
Pr_dBm = Pt_dBm + Gt_dBi + Gr_dBi - FSPL_dB;
N0B_dBm = 10 * log10(KB * 290 * (B_MHz * 1e6) * 1e3) + NF_dB;
SNR_dB = Pr_dBm - N0B_dBm;
C_Gbps = (B_MHz * 1e6) * log2(1 + 10^(SNR_dB / 10)) / 1e9;
B_rms_MHz = B_MHz / sqrt(12);

fprintf('FSPL = %.2f dB, Pr = %.2f dBm, SNR = %.2f dB\\n', FSPL_dB, Pr_dBm, SNR_dB);
fprintf('香农容量 C = %.3f Gbps, Gabor 均方根带宽 = %.2f MHz\\n', C_Gbps, B_rms_MHz);
`;
    }
  }
}

/**
 * Generate a complete structured Markdown lab report + paired runnable Python & MATLAB scripts.
 */
export function generateLabReportBundle(input: LabReportInput): GeneratedLabBundle {
  const { iso, compact } = formatTodayDate(input.dateStr);
  const chTag = String(input.chapterNum).padStart(2, '0');
  const filename = `EM-Lab-Ch${chTag}-${compact}.md`;
  const pythonCode = generateLabPythonCode(input);
  const matlabCode = generateLabMatlabCode(input);

  const studentLine =
    input.studentName?.trim() || input.studentId?.trim()
      ? `- **实验者**：${input.studentName?.trim() || '未填写'}　｜　**学号**：${input.studentId?.trim() || '未填写'}\n`
      : '';

  const paramTableRows = input.parameters
    .map(
      (row) =>
        `| ${row.name} | $${row.symbolTex}$ | ${row.value} | ${row.unit || '—'} |`
    )
    .join('\n');

  const metricTableRows = input.metrics
    .map((row) => {
      const flag =
        row.status === 'pass'
          ? '达标'
          : row.status === 'warn'
            ? '需关注'
            : '参考';
      return `| ${row.name} | $${row.symbolTex}$ | ${row.value} | ${row.unit || '—'} | ${flag} | ${row.note ?? '—'} |`;
    })
    .join('\n');

  const conclusions = input.conclusionNotes
    .map((line, i) => `${i + 1}. ${line}`)
    .join('\n');

  const markdown = `# 《天线与电波传播》数字化实验报告

- **所属章节**：第 ${input.chapterNum} 章 · ${input.sectionLabel}（${input.labTitle}）
- **选定工程场景**：${input.scenarioName}
${studentLine}- **导出日期**：${iso}
- **物理常数基准**：CODATA 精确值 $c_0 = 299\\,792\\,458\\ \\mathrm{m/s}$，$\\eta_0 = 376.730\\,313\\,668\\ \\Omega$

---

## 一、实验目的与核心物理模型

${input.objective}

$$
${input.formulaTex}
$$

## 二、实验输入参数配置

| 参数名称 | 数学符号 | 设定值 | 单位 |
| :--- | :---: | :---: | :---: |
${paramTableRows}

## 三、核心仿真结果与物理约束核验

| 评价指标 | 数学符号 | 仿真结果 | 单位 | 核验状态 | 工程说明 |
| :--- | :---: | :---: | :---: | :---: | :--- |
${metricTableRows}

## 四、工程权衡分析与参考结论

${conclusions}

## 五、本科实验反思与误差分析填空框架（交作业即用）

1. **调参前预测与实测对比**：在调节核心参数前，我的定性预测是 \`[请填写]\`；实际仿真结果与预测 \`[一致 / 存在偏差]\`，原因是 \`[请结合物理方程说明]\`。
2. **模型边界与主要误差源**：本实验采用的核心近似假设为 \`[如远场/无耗/传输线腔模/ITU-R 经验律]\`，在 \`[何种极端参数下]\` 会开始失效。
3. **跨环境脚本复现核验**：已在本地 \`[Python / MATLAB]\` 中运行下方脚本，关键指标数值与网页内核一致（偏差 < \`[请填写]\`）。

## 六、最小可运行复现脚本（Python / MATLAB 双语桥接）

### Python (NumPy)

\`\`\`python
${pythonCode.trimEnd()}
\`\`\`

### MATLAB (.m)

\`\`\`matlab
${matlabCode.trimEnd()}
\`\`\`
`;

  return { filename, markdown, pythonCode, matlabCode };
}
