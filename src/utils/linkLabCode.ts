import { P838_ALPHAH, P838_ALPHAV, P838_KH, P838_KV, type P838CoeffTable } from '../data/itu/index.ts';
import { DEFAULT_ISAC_PARAMS } from '../kernel/frontier6g/isacTradeoff.ts';

type Language = 'python' | 'matlab';
type Inputs = Record<string, number>;

// Both languages consume the same unrounded inputs, including the P.838-3 coefficient tables.
function assignments(lang: Language, p: Inputs, rows: [string, string, number, string][]) {
  return rows.map(([name, key, fallback, label]) => {
    const value = Number.isFinite(p[key]) ? p[key] : fallback;
    return name + ' = ' + value + (lang === 'python' ? '  # ' : ';  % ') + label;
  }).join('\n');
}

function fits(lang: Language) {
  const tables: Record<string, P838CoeffTable> = {
    log_kH: P838_KH, log_kV: P838_KV, alphaH: P838_ALPHAH, alphaV: P838_ALPHAV,
  };
  return Object.entries(tables).map(([name, { terms, m, cConst }]) => {
    const rows = terms.map(({ a, b, c }) => [a,b,c]);
    const array = lang === 'python' ? JSON.stringify(rows) : '[' + rows.map(r => r.join(', ')).join('; ') + ']';
    return `${name} = fit838(${m}, ${cConst}, ${array})${lang === 'python' ? '' : ';'}`;
  }).join('\n');
}

const numpyHeader = `import numpy as np

C0 = 299792458.0
ETA0 = 376.730313668`;

export function rainScript(p: Inputs, lang: Language): string {
  const setup = assignments(lang, p, [
    ['f_GHz', 'freqGhz', 20, '载频 (GHz)'],
    ['elev_deg', 'elevDeg', 40, '仰角 (°)'],
    ['R_001', 'rainRateMmH', 50, '年超越概率 0.01% 对应的雨强 (mm/h)'],
    ['lat_deg', 'latDeg', 31, '纬度 (°)'],
    ['hs_km', 'hsKm', 0, '站点海拔 (km)'],
    ['h0_km', 'h0Km', 4.5, '零度层高度 (km)'],
    ['tau_deg', 'tauDeg', 45, '极化倾角，水平 0°、垂直 90°、圆极化等效 45°'],
    ['T_clear_K', 'tClearK', 120, '晴空系统噪声温度 (K)'],
    ['T_m_K', 'tMediumK', 275, '雨介质温度 (K)'],
    ['downlink', 'downlink', 1, '下行取 1，上行只计雨衰，取 0'],
    ['target_pct', 'targetAvail', 99.9, '目标年可用度 (%)'],
    ['margin_dB', 'marginDb', 10, '实际预留余量 (dB)'],
  ]);
  if (lang === 'python') return `"""10.6 卫星降雨衰减与可用度预算 · S6 年统计"""
${numpyHeader}

${setup}

# P.838-3 先求水平和垂直极化的系数，再按仰角与极化倾角合成
def fit838(m, c0, terms):
    x = np.log10(np.clip(f_GHz, 1, 1000))
    return m*x + c0 + sum(a*np.exp(-((x-b)/c)**2) for a,b,c in terms)

${fits(lang)}
kH, kV = 10**log_kH, 10**log_kV
el = np.deg2rad(np.clip(elev_deg, 5, 90))
s, c = np.sin(el), np.cos(el)
q = c**2 * np.cos(np.deg2rad(2*tau_deg))
k = (kH + kV + (kH-kV)*q)/2
alpha = (kH*alphaH + kV*alphaV + (kH*alphaH-kV*alphaV)*q)/(2*k)

# P.618 计算雨区有效路径和 0.01% 超越衰减
dh = h0_km + 0.36 - hs_km
chi = max(0, 36 - abs(lat_deg))
gamma_R = L_eff_km = 0.0
if dh > 0 and R_001 > 0:
    gamma_R = k * R_001**alpha
    Ls = dh / s
    LG = Ls * c
    r = 1/(1 + 0.78*np.sqrt(LG*gamma_R/f_GHz) - 0.38*(1-np.exp(-2*LG)))
    zeta = np.arctan(dh/max(1e-9, LG*r))
    LR = LG*r/max(1e-9, c) if zeta > el else Ls
    v = 1/(1 + np.sqrt(s)*(31*(1-np.exp(-elev_deg/(1+chi)))*np.sqrt(LR*gamma_R)/f_GHz**2 - 0.45))
    L_eff_km = LR * v
A001 = gamma_R * L_eff_km

# p 保留百分数单位，例如 99.9% 可用度对应 p = 0.1
def demand(p):
    beta = 0.0
    if p < 1 and abs(lat_deg) < 36:
        beta = 0.005*chi + (1.8 - 4.25*s if elev_deg < 25 else 0)
    exponent = -(0.655 + 0.033*np.log(p) - 0.045*np.log(max(1e-6,A001)) - beta*(1-p)*s)
    A = A001 * (p/0.01)**exponent
    dT = T_m_K*(1-10**(-A/10)) if downlink else 0.0
    noise = 10*np.log10(1 + dT/max(1,T_clear_K))
    return A + noise, A, dT, noise

p = np.clip(100-target_pct, 0.001, 5)
total_cnr_deg_dB, A_rain_dB, T_rain_add, D_noise_dB = demand(p)

# 从当前余量反推可用度，沿用 S6 的对数搜索区间
lo, hi = np.log10(0.0005), np.log10(10)
for _ in range(60):
    mid = (lo+hi)/2
    if demand(10**mid)[0] > margin_dB:
        lo = mid
    else:
        hi = mid
achieved_pct = 100 - 10**((lo+hi)/2)

print(f"比衰减 {gamma_R:.3f} dB/km，有效路径 {L_eff_km:.2f} km，A_0.01 = {A001:.2f} dB")
print(f"目标 {target_pct}% · 雨衰 {A_rain_dB:.2f} dB，计入温升 {T_rain_add:.1f} K，噪声代价 {D_noise_dB:.2f} dB")
print(f"所需总余量 {total_cnr_deg_dB:.2f} dB，按 0.1 dB 向上取整为 {np.ceil(10*total_cnr_deg_dB)/10:.1f} dB")
print(f"预留 {margin_dB} dB 时估算可用度 {achieved_pct:.3f}%")
`;

  return `% 10.6 卫星降雨衰减与可用度预算 · S6 年统计
${setup}

% P.838-3 水平和垂直极化的系数合成，矩阵每行为 [a, b, c]
x = log10(min(1000,max(1,f_GHz)));
fit838 = @(m,c0,t) m*x + c0 + sum(t(:,1).*exp(-((x-t(:,2))./t(:,3)).^2));
${fits(lang)}
kH = 10^log_kH;
kV = 10^log_kV;
el = deg2rad(min(90,max(5,elev_deg)));
s = sin(el);
c = cos(el);
q = c^2 * cos(deg2rad(2*tau_deg));
k = (kH + kV + (kH-kV)*q)/2;
alpha = (kH*alphaH + kV*alphaV + (kH*alphaH-kV*alphaV)*q)/(2*k);

% P.618 计算雨区有效路径和 0.01% 超越衰减
dh = h0_km + 0.36 - hs_km;
chi = max(0, 36 - abs(lat_deg));
gamma_R = 0;
L_eff_km = 0;
if dh > 0 && R_001 > 0
    gamma_R = k * R_001^alpha;
    Ls = dh/s;
    LG = Ls*c;
    r = 1/(1 + 0.78*sqrt(LG*gamma_R/f_GHz) - 0.38*(1-exp(-2*LG)));
    LR = Ls;
    if atan(dh/max(1e-9, LG*r)) > el
        LR = LG*r/max(1e-9,c);
    end
    v = 1/(1 + sqrt(s)*(31*(1-exp(-elev_deg/(1+chi)))*sqrt(LR*gamma_R)/f_GHz^2 - 0.45));
    L_eff_km = LR*v;
end
A001 = gamma_R * L_eff_km;

% p 保留百分数单位，例如 99.9% 可用度对应 p = 0.1
beta = @(p) (p < 1 && abs(lat_deg) < 36)*(0.005*chi + (elev_deg < 25)*(1.8-4.25*s));
exponent = @(p) -(0.655 + 0.033*log(p) - 0.045*log(max(1e-6,A001)) - beta(p)*(1-p)*s);
rain = @(p) A001*(p/0.01)^exponent(p);
deltaT = @(A) downlink*T_m_K*(1-10^(-A/10));
noise = @(A) 10*log10(1+deltaT(A)/max(1,T_clear_K));
demand = @(p) rain(p)+noise(rain(p));
p = min(5,max(0.001,100-target_pct));
A_rain_dB = rain(p);
T_rain_add = deltaT(A_rain_dB);
D_noise_dB = noise(A_rain_dB);
total_cnr_deg_dB = demand(p);

% 从当前余量反推可用度，沿用 S6 的对数搜索区间
lo = log10(0.0005);
hi = log10(10);
for n = 1:60
    mid = (lo+hi)/2;
    if demand(10^mid) > margin_dB
        lo = mid;
    else
        hi = mid;
    end
end
achieved_pct = 100 - 10^((lo+hi)/2);

fprintf('比衰减 %.3f dB/km，有效路径 %.2f km，A_0.01 = %.2f dB\\n', gamma_R, L_eff_km, A001);
fprintf('目标 %g%% · 雨衰 %.2f dB，计入温升 %.1f K，噪声代价 %.2f dB\\n', target_pct, A_rain_dB, T_rain_add, D_noise_dB);
fprintf('所需总余量 %.2f dB，按 0.1 dB 向上取整为 %.1f dB\\n', total_cnr_deg_dB, ceil(10*total_cnr_deg_dB)/10);
fprintf('预留 %g dB 时估算可用度 %.3f%%\\n', margin_dB, achieved_pct);
`;
}

export function isacScript(p: Inputs, lang: Language): string {
  const d = DEFAULT_ISAC_PARAMS;
  const setup = assignments(lang, p, [
    ['f_GHz','freqGhz',d.freqGhz,'载频 (GHz)'],
    ['B_MHz','bandwidthMhz',d.bandwidthMhz,'带宽 (MHz)'],
    ['Pt_dBm','txPowerDbm',d.txPowerDbm,'总发射功率 (dBm)'],
    ['rho','powerSplitRho',d.powerSplitRho,'通信功率配比，余下 1-rho 用于感知'],
    ['Gt_dBi','txGainDbi',d.txGainDbi,'基站阵列收发增益 (dBi)'],
    ['Gr_dBi','commRxGainDbi',d.commRxGainDbi,'通信接收增益 (dBi)'],
    ['R_m','commRangeM',d.commRangeM,'用户距离 (m)'],
    ['Rt_m','targetRangeM',d.targetRangeM,'感知目标距离 (m)'],
    ['RCS_m2','rcsM2',d.rcsM2,'雷达散射截面 (m²)'],
    ['NF_dB','noiseFigureDb',d.noiseFigureDb,'接收机噪声系数 (dB)'],
    ['Gint_dB','integrationGainDb',d.integrationGainDb,'相干积累增益 (dB)'],
  ]);
  if (lang === 'python') return `"""12.5 通感一体化 · 通信与测距共用总发射功率"""
${numpyHeader}
KB = 1.380649e-23
${setup}

B = B_MHz * 1e6
lam = C0 / (f_GHz * 1e9)
N_W = KB * 290 * B * 10**(NF_dB/10)
Pt_W = 10**((Pt_dBm-30)/10)
Gt, Gr = 10**(Gt_dBi/10), 10**(Gr_dBi/10)

# 通信单程传播，分时基准只在 rho 比例的时间使用全部功率
FSPL_dB = 20*np.log10(4*np.pi*R_m/lam)
P_full_W = Pt_W * Gt * Gr * (lam/(4*np.pi*R_m))**2
Pr_dBm = 10*np.log10(rho*P_full_W) + 30
SNR_c = rho * P_full_W / N_W
C_Gbps = B*np.log2(1+SNR_c)/1e9
C_TDMA = rho*B*np.log2(1+P_full_W/N_W)/1e9
gain_pct = 100*(C_Gbps-C_TDMA)/C_TDMA

# 单站雷达双程传播，收发共用同一副阵列
P_echo_W = (1-rho)*Pt_W*Gt**2*lam**2*RCS_m2 / ((4*np.pi)**3 * Rt_m**4)
SNR_echo = P_echo_W * 10**(Gint_dB/10) / N_W
B_rms_Hz = B/np.sqrt(12)
sigma_cm = 100*C0/(4*np.pi*B_rms_Hz*np.sqrt(2*max(1e-12,SNR_echo)))

print(f"通信功率占比 {rho:.1%}，FSPL = {FSPL_dB:.2f} dB，接收功率 {Pr_dBm:.2f} dBm")
print(f"通信信噪比 {10*np.log10(SNR_c):.1f} dB，通信速率 {C_Gbps:.2f} Gbit/s")
print(f"分时速率 {C_TDMA:.2f} Gbit/s，共享波形速率增益 {gain_pct:.1f}%")
print(f"回波信噪比 {10*np.log10(SNR_echo):.1f} dB，均方根带宽 {B_rms_Hz/1e6:.1f} MHz，测距标准差下界 {sigma_cm:.2f} cm")
`;
  return `% 12.5 通感一体化 · 通信与测距共用总发射功率
C0 = 299792458.0;
KB = 1.380649e-23;
${setup}

B = B_MHz * 1e6;
lam = C0 / (f_GHz * 1e9);
N_W = KB * 290 * B * 10^(NF_dB/10);
Pt_W = 10^((Pt_dBm-30)/10);
Gt = 10^(Gt_dBi/10);
Gr = 10^(Gr_dBi/10);

% 通信单程传播，分时基准只在 rho 比例的时间使用全部功率
FSPL_dB = 20*log10(4*pi*R_m/lam);
P_full_W = Pt_W * Gt * Gr * (lam/(4*pi*R_m))^2;
Pr_dBm = 10*log10(rho*P_full_W) + 30;
SNR_c = rho * P_full_W / N_W;
C_Gbps = B*log2(1+SNR_c)/1e9;
C_TDMA = rho*B*log2(1+P_full_W/N_W)/1e9;
gain_pct = 100*(C_Gbps-C_TDMA)/C_TDMA;

% 单站雷达双程传播，收发共用同一副阵列
P_echo_W = (1-rho)*Pt_W*Gt^2*lam^2*RCS_m2 / ((4*pi)^3 * Rt_m^4);
SNR_echo = P_echo_W * 10^(Gint_dB/10) / N_W;
B_rms_Hz = B/sqrt(12);
sigma_cm = 100*C0/(4*pi*B_rms_Hz*sqrt(2*max(1e-12,SNR_echo)));

fprintf('通信功率占比 %.1f%%，FSPL = %.2f dB，接收功率 %.2f dBm\\n', 100*rho, FSPL_dB, Pr_dBm);
fprintf('通信信噪比 %.1f dB，通信速率 %.2f Gbit/s\\n', 10*log10(SNR_c), C_Gbps);
fprintf('分时速率 %.2f Gbit/s，共享波形速率增益 %.1f%%\\n', C_TDMA, gain_pct);
fprintf('回波信噪比 %.1f dB，均方根带宽 %.1f MHz，测距标准差下界 %.2f cm\\n', 10*log10(SNR_echo), B_rms_Hz/1e6, sigma_cm);
`;
}
