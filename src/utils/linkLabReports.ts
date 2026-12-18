import type { LabReportInput } from './labReportGenerator.ts';
import type { AvailabilityPoint } from '../kernel/propAtmo/availability.ts';
import type { LinkDesign } from '../chapters/ch10/designModel.ts';
import type { IsacResult } from '../kernel/frontier6g/isacTradeoff.ts';

// Keep the displayed report, CSV, and both scripts on the same sandbox snapshot.
export function rainBudgetReport(
  d: LinkDesign, required: AvailabilityPoint, achievedAvailPct: number,
): LabReportInput {
  const down = d.direction === 'downlink';
  const direction = down ? '下行' : '上行';
  const tilt = { H: 0, V: 90, C: 45 }[d.pol];
  const target = Number(required.availabilityPct.toFixed(5));
  const margin = d.proposedMarginDb;
  return {
    labId: 'ch10',
    chapterNum: 10,
    sectionLabel: '§10.6',
    labTitle: 'S6 记录 · 卫星降雨衰减与可用度预算',
    scenarioName: `${d.fGhz} GHz 卫星${direction} · ${d.pol} 极化 · 仰角 ${d.elDeg}° · R₀.₀₁ = ${d.r001} mm/h · 目标可用度 ${target}% · 余量 ${margin} dB`,
    objective: '由年可用度得到超越概率，用 P.838 和 P.618 计算斜程雨衰，再核对' + direction + '链路余量。',
    formulaTex: 'p = 100 - U_{\\%},\\quad \\gamma_R = k R_{0.01}^{\\alpha},\\quad M_{\\rm req} = A_p' +
      (down ? '+10\\lg\\left(1+\\frac{T_m(1-10^{-A_p/10})}{T_{\\rm clear}}\\right)' : ''),
    parameters: [
      { name: '工作频率', symbolTex: 'f', value: String(d.fGhz), unit: 'GHz' },
      { name: '地面站仰角', symbolTex: '\\theta', value: String(d.elDeg), unit: '°' },
      { name: '极化倾角（圆极化取等效值）', symbolTex: '\\tau', value: String(tilt), unit: '°' },
      { name: '站点纬度', symbolTex: '\\varphi', value: String(d.latDeg), unit: '°' },
      { name: '站点海拔', symbolTex: 'h_s', value: String(d.hsKm), unit: 'km' },
      { name: '零度层高度', symbolTex: 'h_0', value: String(d.h0Km), unit: 'km' },
      { name: '年超越概率为 0.01% 的雨强', symbolTex: 'R_{0.01}', value: String(d.r001), unit: 'mm/h' },
      { name: '晴空系统噪声温度', symbolTex: 'T_{\\rm clear}', value: String(d.tClearK), unit: 'K' },
      { name: '雨介质温度', symbolTex: 'T_m', value: String(d.tMediumK), unit: 'K' },
      { name: '目标年可用度', symbolTex: 'U', value: String(target), unit: '%' },
      { name: '年超越概率', symbolTex: 'p', value: String(Number(required.p.toFixed(6))), unit: '%' },
    ],
    metrics: [
      { name: '目标所需总余量', symbolTex: 'M_{\\rm req}', value: required.totalMarginDb.toFixed(2), unit: 'dB',
        note: '雨衰 ' + required.apDb.toFixed(2) + ' dB' + (down ? ' + 噪声恶化 ' + required.gtDegDb.toFixed(2) + ' dB' : '，上行只计雨衰') },
      { name: '当前设定余量', symbolTex: 'M_{\\rm rain}', value: String(margin), unit: 'dB',
        status: margin >= required.totalMarginDb ? 'pass' : 'warn', note: '估算可用度 ' + achievedAvailPct.toFixed(3) + '%' },
    ],
    numericParams: {
      freqGhz: d.fGhz, elevDeg: d.elDeg, rainRateMmH: d.r001, tClearK: d.tClearK, tMediumK: d.tMediumK,
      latDeg: d.latDeg, hsKm: d.hsKm, h0Km: d.h0Km, tauDeg: tilt, downlink: Number(down),
      targetAvail: target, marginDb: margin,
    },
    conclusionNotes: [
      down ? '下行接收机同时受到载波衰减和雨致噪声温升的影响。' : '本实验的上行模型只计信号雨衰，不另加地面接收机的噪声代价。',
      '年统计按站点气候资料计算。比较余量时用未舍入的结果，按 0.1 dB 选档时向上取整。',
    ],
  };
}

export function isacReport(result: IsacResult): LabReportInput {
  const { params: d, current, rateGainOverTdmaPct } = result;
  const fsplDb = 20 * Math.log10((4 * Math.PI * d.commRangeM) / result.lambdaM);
  return {
    labId: 'ch12',
    chapterNum: 12,
    sectionLabel: '§12.5',
    labTitle: '通感一体化（ISAC）资源分配',
    scenarioName: `${d.freqGhz} GHz · ${d.bandwidthMhz} MHz · 用户 ${d.commRangeM} m · 目标 ${d.targetRangeM} m · 通信功率占比 ${Number((d.powerSplitRho * 100).toFixed(2))}%`,
    objective: '在总功率与带宽固定时，比较两种功率配比下的通信速率和测距误差下界。',
    formulaTex: 'C(\\rho) = B\\log_2\\!\\left(1+\\mathrm{SNR}_{\\mathrm{c}}(\\rho)\\right),\\qquad \\sigma_R(\\rho) \\ge \\frac{c_0}{4\\pi B_{\\mathrm{rms}}\\sqrt{2\\,\\mathrm{SNR}_{\\mathrm{echo}}(\\rho)}}',
    parameters: [
      { name: '系统载频', symbolTex: 'f', value: String(d.freqGhz), unit: 'GHz' },
      { name: '系统带宽', symbolTex: 'B', value: String(d.bandwidthMhz), unit: 'MHz' },
      { name: '总发射功率', symbolTex: 'P_t', value: String(d.txPowerDbm), unit: 'dBm' },
      { name: '通信功率配比', symbolTex: '\\rho', value: String(d.powerSplitRho), unit: '—' },
      { name: '基站阵列收发增益', symbolTex: 'G_t', value: String(d.txGainDbi), unit: 'dBi' },
      { name: '通信接收增益', symbolTex: 'G_r', value: String(d.commRxGainDbi), unit: 'dBi' },
      { name: '通信用户距离', symbolTex: 'R_c', value: String(d.commRangeM), unit: 'm' },
      { name: '感知目标距离', symbolTex: 'R_t', value: String(d.targetRangeM), unit: 'm' },
      { name: '目标雷达散射截面', symbolTex: '\\sigma_{\\rm RCS}', value: String(d.rcsM2), unit: 'm²' },
      { name: '接收机噪声系数', symbolTex: 'NF', value: String(d.noiseFigureDb), unit: 'dB' },
      { name: '相干积累增益', symbolTex: 'G_{\\rm int}', value: String(d.integrationGainDb), unit: 'dB' },
    ],
    metrics: [
      { name: 'Gabor 有效均方根带宽', symbolTex: 'B_{\\rm rms}', value: (result.gaborBrmsHz / 1e6).toFixed(1), unit: 'MHz', note: '平谱信号 B/√12' },
      { name: '自由空间传输损耗', symbolTex: '\\mathrm{FSPL}', value: fsplDb.toFixed(1), unit: 'dB', note: '单程 1/R² 扩散' },
      { name: '下行通信速率', symbolTex: 'C(\\rho)', value: current.commRateGbps.toFixed(2), unit: 'Gbit/s', note: '通信信噪比 ' + current.commSnrDb.toFixed(1) + ' dB' },
      { name: '测距标准差下界', symbolTex: '\\sigma_{R,\\min}', value: current.rangingCrlbCm.toFixed(2), unit: 'cm', note: '回波信噪比 ' + current.echoSnrDb.toFixed(1) + ' dB' },
      { name: '共享波形相对 TDMA 速率增益', symbolTex: '\\Delta C', value: '+' + rateGainOverTdmaPct.toFixed(1), unit: '%',
        status: rateGainOverTdmaPct > 10 ? 'pass' : 'info', note: '分时通信速率 ' + result.tdmaAtSameSplit.commRateGbps.toFixed(2) + ' Gbit/s' },
    ],
    numericParams: { ...d },
    conclusionNotes: [
      '目标距离翻倍，单站雷达回波功率降约 12.04 dB。比较两组功率配比时，先确认目标距离相同。',
      '在当前波形、噪声和资源假设下比较共享与分时方案。检查通信速率改善时的测距精度代价。',
      '误差下界已超过要求时，可以排除这套方案。下界低于要求时，还需用实际估计误差验证。',
    ],
  };
}
