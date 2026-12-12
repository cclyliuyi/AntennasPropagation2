import type { ActiveChapter } from '../data/bookCatalog.ts';
import { C0 } from '../kernel/constants.ts';
import { fsplDb } from '../kernel/metrics/budget.ts';
import { ruzeLossDb } from '../kernel/aperture/ruze.ts';
import { gratingLobeMaxSpacing } from '../kernel/array/arrayPhysics.ts';
import { farFieldDistanceM } from '../kernel/mimo/range.ts';
import { specificRain } from '../kernel/propAtmo/rain.ts';
import { rainNoiseTempK } from '../kernel/propAtmo/skynoise.ts';

export type ChallengeId = 'ku-sat-broadcast' | 'mmwave-backhaul-array' | 'hf-gnss-emergency';

export interface ChallengeParamSpec {
  key: string;
  label: string;
  symbol: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  initialValue: number;
}

export interface ChallengeConstraintCheck {
  label: string;
  actualText: string;
  targetText: string;
  passed: boolean;
}

export interface ChallengeRubricScore {
  performanceScore: number; // 0..40
  feasibilityScore: number; // 0..30
  marginCostScore: number;  // 0..30
  totalScore: number;       // 0..100
  grade: 'S' | 'A' | 'B' | 'C';
  gradeLabel: string;
  kpis: Array<{ label: string; value: string }>;
  constraints: ChallengeConstraintCheck[];
  suggestions: string[];
}

export interface DesignChallengeSpec {
  id: ChallengeId;
  title: string;
  chapters: ActiveChapter[];
  missionBrief: string;
  params: ChallengeParamSpec[];
  referenceGoodParams: Record<string, number>;
  grade: (params: Record<string, number>) => ChallengeRubricScore;
}

function gradeLetter(total: number): { grade: 'S' | 'A' | 'B' | 'C'; label: string } {
  if (total >= 90) return { grade: 'S', label: '优秀方案 (S)' };
  if (total >= 78) return { grade: 'A', label: '良好方案 (A)' };
  if (total >= 62) return { grade: 'B', label: '合格方案 (B)' };
  return { grade: 'C', label: '需继续迭代 (C)' };
}

export const DESIGN_CHALLENGES: DesignChallengeSpec[] = [
  {
    id: 'ku-sat-broadcast',
    title: '跨篇 Capstone 1 · 某省 Ku 频段（12.25 GHz）直播卫星接收网终端设计',
    chapters: [3, 6, 10, 12],
    missionBrief:
      '为江南多雨省份设计一款可批量部署的 12.25 GHz 同步卫星接收终端：须满足品质因数 G/T ≥ 16.0 dB/K、年 99.9% 暴雨（R = 45 mm/h，有效雨径随仰角缩放）下链路雨衰余量 ≥ 4.5 dB，且单套天线 + LNB 硬件 BOM 成本控制在 ≤ 1800 元（严禁盲目堆大口径浪费预算）。',
    params: [
      { key: 'dishM', label: '抛物面口径直径', symbol: 'D', unit: 'm', min: 0.45, max: 2.4, step: 0.05, initialValue: 0.6 },
      { key: 'epsMm', label: '面板加工精度', symbol: 'ε_rms', unit: 'mm', min: 0.2, max: 2.5, step: 0.1, initialValue: 1.4 },
      { key: 'lnbNfDb', label: '高频头噪声系数', symbol: 'NF', unit: 'dB', min: 0.5, max: 2.5, step: 0.1, initialValue: 1.6 },
      { key: 'elevDeg', label: '站址天线仰角', symbol: 'θ_el', unit: '°', min: 15, max: 65, step: 5, initialValue: 30 },
    ],
    referenceGoodParams: { dishM: 1.25, epsMm: 0.6, lnbNfDb: 0.7, elevDeg: 45 },
    grade: (p) => {
      const D = p.dishM ?? 0.9;
      const eps = p.epsMm ?? 0.8;
      const nf = p.lnbNfDb ?? 1.0;
      const el = p.elevDeg ?? 40;
      const fGhz = 12.25;
      const lam = C0 / (fGhz * 1e9);

      // Ch 6: Aperture gain minus Ruze surface tolerance loss
      const idealG = 10 * Math.log10(0.62 * Math.pow((Math.PI * D) / lam, 2));
      const lRuze = ruzeLossDb(eps, fGhz);
      const gainDbi = idealG - lRuze;

      // Ch 10: Rain attenuation & sky noise temperature at 99.9% rain (R=45 mm/h, 3.2 km rain height)
      const gammaR = specificRain(fGhz, 45, 'H');
      const slantPathKm = Math.min(8.0, 2.2 / Math.sin((el * Math.PI) / 180));
      const aRainDb = gammaR * slantPathKm * 0.62; // effective path reduction
      const tRain = rainNoiseTempK(aRainDb, 275);

      // Ch 3: System noise temp T_sys & G/T (clear sky + rain degradation)
      const tRx = 290 * (Math.pow(10, nf / 10) - 1);
      const tSysClear = 35 + tRx;
      const tSysRain = 35 + tRain + tRx;
      const gOverTClear = gainDbi - 10 * Math.log10(tSysClear);

      // Ch 12: Link margin (Sat EIRP 53 dBW, FSPL ~205.8 dB, req C/N0 = 76 dB-Hz -> B=27 MHz)
      const fspl = fsplDb(fGhz * 1e9, 37_500_000);
      const cn0Rain = 53 - fspl - aRainDb + (gainDbi - 10 * Math.log10(tSysRain)) + 228.6;
      const reqCn0 = 83.0; // DVB-S2 27 MHz threshold
      const rainMarginDb = cn0Rain - reqCn0;

      // Engineering BOM cost model (CNY): dish scales as D^2.1, precision as 1/eps, LNB as 1/NF
      const costCny = Math.round(
        320 * Math.pow(D, 2.1) + 180 / Math.max(0.25, eps) + 260 / Math.max(0.45, nf) + 180,
      );

      const c1 = gOverTClear >= 16.0;
      const c2 = rainMarginDb >= 4.5;
      const c3 = costCny <= 1800;
      const c4 = lRuze <= 0.6;

      // Performance (40): G/T (20) + Rain Margin (20)
      const perfGT = Math.max(0, Math.min(20, 20 * ((gOverTClear - 10) / 6.5)));
      const perfMargin = Math.max(0, Math.min(20, 20 * ((rainMarginDb + 1) / 5.8)));
      const performanceScore = Math.round(perfGT + perfMargin);

      // Feasibility (30): 4 hard checks
      const feasibilityScore = Math.round(
        (c1 ? 9 : 2) + (c2 ? 9 : 2) + (c3 ? 8 : 1) + (c4 ? 4 : 1),
      );

      // Margin & Cost Reasonableness (30): reward staying inside cost budget without wasteful over-design
      const overMarginPenalty = rainMarginDb > 12 ? Math.min(8, (rainMarginDb - 12) * 1.4) : 0;
      const costScore = c3
        ? Math.min(20, 14 + ((1800 - costCny) / 1800) * 10)
        : Math.max(0, 12 - (costCny - 1800) / 120);
      const ruzeEfficiency = Math.max(0, 10 - lRuze * 6);
      const marginCostScore = Math.round(
        Math.max(0, Math.min(30, costScore + ruzeEfficiency - overMarginPenalty)),
      );

      const totalScore = Math.min(100, performanceScore + feasibilityScore + marginCostScore);
      const { grade, label } = gradeLetter(totalScore);

      const suggestions: string[] = [];
      if (!c1) suggestions.push('G/T 偏低：适度增大口径 D 或降低 LNB 噪声系数 NF（比盲目追求超高面板精度性价比更高）。');
      if (!c2) suggestions.push('暴雨余量不足 4.5 dB：请抬升有效口径或选择更高仰角以缩短对流层斜雨径。');
      if (!c3) suggestions.push(`单站 BOM 成本 ¥${costCny} 超出 ¥1800 红线：避免同时选过大口径与过苛刻的 ε_rms/NF 指标。`);
      if (!c4) suggestions.push(`Ruze 表面公差损耗达 ${lRuze.toFixed(2)} dB，建议将 ε_rms 压缩至 ≤ 0.8 mm。`);
      if (suggestions.length === 0) {
        suggestions.push('方案在性能、成本与暴雨可用度三者间取得优良平衡，可直接导出评审报告！');
      }

      return {
        performanceScore,
        feasibilityScore,
        marginCostScore,
        totalScore,
        grade,
        gradeLabel: label,
        kpis: [
          { label: '晴空 G/T', value: `${gOverTClear.toFixed(2)} dB/K` },
          { label: '有效增益 / Ruze 损耗', value: `${gainDbi.toFixed(2)} dBi (−${lRuze.toFixed(2)} dB)` },
          { label: '99.9% 暴雨链路余量', value: `${rainMarginDb.toFixed(2)} dB` },
          { label: '单站预估 BOM 成本', value: `¥ ${costCny}` },
        ],
        constraints: [
          { label: '晴空品质因数 G/T', actualText: `${gOverTClear.toFixed(2)} dB/K`, targetText: '≥ 16.0 dB/K', passed: c1 },
          { label: '99.9% 暴雨链路余量', actualText: `${rainMarginDb.toFixed(2)} dB`, targetText: '≥ 4.5 dB', passed: c2 },
          { label: '单站硬件 BOM 成本', actualText: `¥ ${costCny}`, targetText: '≤ ¥ 1800', passed: c3 },
          { label: 'Ruze 表面精度损耗', actualText: `${lRuze.toFixed(2)} dB`, targetText: '≤ 0.60 dB', passed: c4 },
        ],
        suggestions,
      };
    },
  },
  {
    id: 'mmwave-backhaul-array',
    title: '跨篇 Capstone 2 · 28 GHz 城市毫米波 5G 相控阵与回传链路设计',
    chapters: [5, 8, 10, 12],
    missionBrief:
      '设计一座 28 GHz 城市毫米波相控阵回传站点：需支持 ±θ_max 宽角扫描且严禁出现寄生栅瓣，阵列总 EIRP ≥ 58 dBm，在 50 mm/h 暴雨下维持 ≥ 3.0 dB 链路余量，同时将有源阵元通道数控制在 ≤ 64 元以内并校核远场边界。',
    params: [
      { key: 'nElem', label: '相控阵通道数', symbol: 'N', unit: '元', min: 8, max: 128, step: 8, initialValue: 16 },
      { key: 'dLam', label: '归一化阵元间距', symbol: 'd/λ', unit: 'λ', min: 0.45, max: 0.85, step: 0.02, initialValue: 0.72 },
      { key: 'scanMaxDeg', label: '要求最大扫描角', symbol: 'θ_max', unit: '°', min: 20, max: 60, step: 5, initialValue: 45 },
      { key: 'ptDbm', label: '总发射射频功率', symbol: 'P_t', unit: 'dBm', min: 20, max: 40, step: 1, initialValue: 26 },
      { key: 'hopKm', label: '毫米波单跳距离', symbol: 'd', unit: 'km', min: 0.3, max: 2.5, step: 0.1, initialValue: 1.5 },
    ],
    referenceGoodParams: { nElem: 64, dLam: 0.54, scanMaxDeg: 45, ptDbm: 38, hopKm: 1.1 },
    grade: (p) => {
      const N = p.nElem ?? 32;
      const dLam = p.dLam ?? 0.55;
      const scanDeg = p.scanMaxDeg ?? 45;
      const ptDbm = p.ptDbm ?? 32;
      const hopKm = p.hopKm ?? 1.0;

      const fHz = 28e9;
      const lam = C0 / fHz;
      const dMax = gratingLobeMaxSpacing(scanDeg);
      const noGrating = dLam <= dMax;

      // Array gain: element 5 dBi + 10*log10(N) + scan cos(theta) roll-off at max angle
      const gArrayDbi = 5.0 + 10 * Math.log10(N) + 10 * Math.log10(Math.cos((scanDeg * Math.PI) / 180));
      const eirpDbm = ptDbm + gArrayDbi;

      // Aperture length & Rayleigh distance
      const apertureM = (N - 1) * dLam * lam;
      const rFfM = farFieldDistanceM(apertureM, 28);

      // 28 GHz path loss + 50 mm/h rain + O2/H2O (~0.12 dB/km)
      const fspl = fsplDb(fHz, hopKm * 1000);
      const rainLoss = specificRain(28, 50, 'H') * hopKm;
      const rxGainDbi = 24.0;
      const prDbm = eirpDbm - fspl - rainLoss - 0.12 * hopKm + rxGainDbi;
      const rxSensDbm = -72.0; // 400 MHz 64QAM sensitivity
      const rainMarginDb = prDbm - rxSensDbm;

      const c1 = noGrating;
      const c2 = eirpDbm >= 58.0;
      const c3 = rainMarginDb >= 3.0;
      const c4 = N <= 64;

      const perfScore = Math.round(
        Math.max(0, Math.min(20, 20 * ((eirpDbm - 48) / 11))) +
          Math.max(0, Math.min(20, 20 * ((rainMarginDb + 4) / 8))),
      );
      const feasScore = Math.round(
        (c1 ? 10 : 0) + (c2 ? 7 : 1) + (c3 ? 7 : 1) + (c4 ? 6 : 1),
      );
      const overChannelPenalty = N > 64 ? 10 : 0;
      const overMarginPenalty = rainMarginDb > 18 ? 6 : 0;
      const spacingQuality = noGrating ? 15 - Math.abs(dMax - dLam) * 20 : 2;
      const marginCostScore = Math.round(
        Math.max(0, Math.min(30, 15 + Math.max(0, spacingQuality) - overChannelPenalty - overMarginPenalty)),
      );

      const totalScore = Math.min(100, perfScore + feasScore + marginCostScore);
      const { grade, label } = gradeLetter(totalScore);

      const suggestions: string[] = [];
      if (!c1) suggestions.push(`间距 ${dLam.toFixed(2)}λ 越过 ±${scanDeg}° 无栅瓣临界 ${dMax.toFixed(3)}λ，请缩窄阵元间距！`);
      if (!c2) suggestions.push(`当前扫描边界 EIRP = ${eirpDbm.toFixed(1)} dBm < 58 dBm，请提高发射功率或增至 32–64 单元。`);
      if (!c3) suggestions.push(`暴雨余量 ${rainMarginDb.toFixed(1)} dB 不足：28 GHz 暴雨比衰近 9 dB/km，建议将单跳控制在 ≤ 1.2 km。`);
      if (!c4) suggestions.push(`通道数 N = ${N} 超过 64 通道成本上限，应通过合理缩距与功放配比达标。`);
      if (suggestions.length === 0) {
        suggestions.push('无栅瓣约束、毫米波暴雨余量与有源通道成本全面达标！');
      }

      return {
        performanceScore: perfScore,
        feasibilityScore: feasScore,
        marginCostScore,
        totalScore,
        grade,
        gradeLabel: label,
        kpis: [
          { label: '扫描边界 EIRP', value: `${eirpDbm.toFixed(2)} dBm` },
          { label: '50 mm/h 暴雨余量', value: `${rainMarginDb.toFixed(2)} dB（雨衰 ${rainLoss.toFixed(1)} dB）` },
          { label: '无栅瓣临界上限', value: `${dMax.toFixed(3)} λ` },
          { label: '远场瑞利距离 R_ff', value: `${rFfM.toFixed(1)} m` },
        ],
        constraints: [
          { label: `±${scanDeg}° 无栅瓣约束`, actualText: `${dLam.toFixed(2)} λ`, targetText: `≤ ${dMax.toFixed(3)} λ`, passed: c1 },
          { label: '等效全向辐射功率 EIRP', actualText: `${eirpDbm.toFixed(1)} dBm`, targetText: '≥ 58.0 dBm', passed: c2 },
          { label: '暴雨 50 mm/h 链路余量', actualText: `${rainMarginDb.toFixed(1)} dB`, targetText: '≥ 3.0 dB', passed: c3 },
          { label: '有源相控通道规模', actualText: `${N} 元`, targetText: '≤ 64 元', passed: c4 },
        ],
        suggestions,
      };
    },
  },
  {
    id: 'hf-gnss-emergency',
    title: '跨篇 Capstone 3 · 2000 km 应急短波天波 + 双频 GNSS 监测站设计',
    chapters: [4, 11, 12],
    missionBrief:
      '设计一座灾区应急通信与电离层监测站：白天 F2 层虚高 300 km、临界频率 f_c = 8.0 MHz，短波单跳需稳定覆盖 d = 2000 ± 250 km 并落在最佳工作频率窗 [LUF = 9.5 MHz, FOT = 0.85 MUF] 内；同时所选双频 GNSS 接收频点（相对 L1 = 1575.42 MHz）的无电离层噪声放大因子 NAF 须 ≤ 3.2。',
    params: [
      { key: 'hfFreqMhz', label: '短波工作频率', symbol: 'f_HF', unit: 'MHz', min: 6.0, max: 30.0, step: 0.5, initialValue: 8.5 },
      { key: 'elevDeg', label: '短波发射仰角', symbol: 'Δ', unit: '°', min: 5, max: 45, step: 1, initialValue: 30 },
      { key: 'txPowerW', label: '短波发射功率', symbol: 'P_tx', unit: 'W', min: 20, max: 500, step: 20, initialValue: 100 },
      { key: 'gnssF2Mhz', label: 'GNSS 第二频点', symbol: 'f₂', unit: 'MHz', min: 1150, max: 1500, step: 10, initialValue: 1440 },
    ],
    referenceGoodParams: { hfFreqMhz: 20.0, elevDeg: 17, txPowerW: 160, gnssF2Mhz: 1220 },
    grade: (p) => {
      const fHf = p.hfFreqMhz ?? 18;
      const elev = p.elevDeg ?? 18;
      const pTx = p.txPowerW ?? 120;
      const f2 = p.gnssF2Mhz ?? 1220;

      const fc = 8.0;
      const hPrimeKm = 300;
      const elevRad = (elev * Math.PI) / 180;
      const phi0Rad = Math.PI / 2 - elevRad;
      // Curved-earth corrected single-hop distance approx
      const hopDistKm = 2 * hPrimeKm / Math.tan(elevRad);
      const secPhi = 1 / Math.sin(elevRad);
      const mufMhz = fc * secPhi;
      const fotMhz = 0.85 * mufMhz;
      const lufMhz = 9.5;

      // D-layer absorption drops as 1/f^2; SNR index combines power & frequency margin
      const dLayerLossDb = 24 * Math.pow(8.0 / fHf, 2);
      const snrMarginDb = 10 * Math.log10(pTx / 100) + 18 - dLayerLossDb;

      // GNSS dual-frequency NAF
      const f1 = 1575.42;
      const naf = Math.sqrt(Math.pow(f1, 4) + Math.pow(f2, 4)) / Math.abs(f1 * f1 - f2 * f2);

      const c1 = fHf >= lufMhz && fHf <= fotMhz;
      const c2 = Math.abs(hopDistKm - 2000) <= 250;
      const c3 = naf <= 3.2;
      const c4 = snrMarginDb >= 8.0;

      const perfScore = Math.round(
        (c1 ? 15 : 4) +
          Math.max(0, Math.min(15, 15 * (1 - Math.abs(hopDistKm - 2000) / 1200))) +
          Math.max(0, Math.min(10, snrMarginDb)),
      );
      const feasScore = Math.round(
        (c1 ? 9 : 1) + (c2 ? 8 : 1) + (c3 ? 8 : 1) + (c4 ? 5 : 1),
      );
      const powerEconomy = pTx <= 220 ? 15 : Math.max(5, 15 - (pTx - 220) / 30);
      const nafBonus = naf <= 3.2 ? 15 : Math.max(0, 15 - (naf - 3.2) * 3);
      const marginCostScore = Math.round(Math.min(30, powerEconomy + nafBonus));

      const totalScore = Math.min(100, perfScore + feasScore + marginCostScore);
      const { grade, label } = gradeLetter(totalScore);

      const suggestions: string[] = [];
      if (!c2) suggestions.push(`当前仰角 ${elev}° 对应单跳跨距 ${hopDistKm.toFixed(0)} km，调至约 16°–18° 可精准命中 2000 km 目标区。`);
      if (!c1) suggestions.push(`频率 ${fHf.toFixed(1)} MHz 落出最佳工作窗 [${lufMhz.toFixed(1)}, ${fotMhz.toFixed(1)}] MHz（低于 LUF 受 D 层强吸收，高于 MUF 穿透逃逸）。`);
      if (!c3) suggestions.push(`GNSS 辅频 f₂ = ${f2} MHz 距 L1 过近导致 NAF = ${naf.toFixed(2)}× > 3.2，请选在 1170–1240 MHz 区间。`);
      if (!c4) suggestions.push(`当前信噪余量 ${snrMarginDb.toFixed(1)} dB 偏紧，可提高工作频点减轻 D 层吸收或适度加大功率。`);
      if (suggestions.length === 0) {
        suggestions.push('短波天波跳距、FOT 频窗与 GNSS 双频组合噪声控制全部达标！');
      }

      return {
        performanceScore: perfScore,
        feasibilityScore: feasScore,
        marginCostScore,
        totalScore,
        grade,
        gradeLabel: label,
        kpis: [
          { label: '等效单跳距离', value: `${hopDistKm.toFixed(0)} km（目标 2000 km）` },
          { label: 'MUF / 推荐 FOT', value: `${mufMhz.toFixed(1)} / ${fotMhz.toFixed(1)} MHz` },
          { label: 'D 层吸收与信噪余量', value: `${snrMarginDb.toFixed(1)} dB（D 层 ${dLayerLossDb.toFixed(1)} dB）` },
          { label: 'GNSS 双频 NAF', value: `${naf.toFixed(2)}×` },
        ],
        constraints: [
          { label: '短波工作频窗 [LUF, FOT]', actualText: `${fHf.toFixed(1)} MHz`, targetText: `[${lufMhz}, ${fotMhz.toFixed(1)}] MHz`, passed: c1 },
          { label: '单跳落点覆盖 2000 km', actualText: `${hopDistKm.toFixed(0)} km`, targetText: '1750–2250 km', passed: c2 },
          { label: 'GNSS 无电离层 NAF', actualText: `${naf.toFixed(2)}×`, targetText: '≤ 3.20×', passed: c3 },
          { label: '短波解调信噪余量', actualText: `${snrMarginDb.toFixed(1)} dB`, targetText: '≥ 8.0 dB', passed: c4 },
        ],
        suggestions,
      };
    },
  },
];

export function buildChallengeReviewMarkdown(
  challenge: DesignChallengeSpec,
  params: Record<string, number>,
  score: ChallengeRubricScore,
): string {
  const paramLines = challenge.params
    .map((ps) => `| ${ps.label} | ${ps.symbol} | ${params[ps.key]} | ${ps.unit || '—'} |`)
    .join('\n');
  const checkLines = score.constraints
    .map((c) => `| ${c.label} | ${c.actualText} | ${c.targetText} | ${c.passed ? '达标' : '未达标'} |`)
    .join('\n');

  return `# 《天线与电波传播》跨篇约束式 Capstone 工程评审报告

- **挑战项目**：${challenge.title}
- **关联章节**：第 ${challenge.chapters.join('、')} 章
- **综合评分**：**${score.totalScore} / 100**（${score.gradeLabel}）
  - 性能指标达成：${score.performanceScore} / 40
  - 物理约束可行性：${score.feasibilityScore} / 30
  - 工程裕量与成本合理性：${score.marginCostScore} / 30

## 一、提交设计参数表

| 设计参数 | 符号 | 取值 | 单位 |
| :--- | :---: | :---: | :---: |
${paramLines}

## 二、物理约束核验清单

| 工程约束 | 实算结果 | 目标门限 | 状态 |
| :--- | :---: | :---: | :---: |
${checkLines}

## 三、自动评审意见与优化建议

${score.suggestions.map((s, i) => `${i + 1}. ${s}`).join('\n')}
`;
}

const CHALLENGE_HIGH_SCORE_KEY = 'em_book_challenge_scores_v1';

export function loadChallengeHighScores(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CHALLENGE_HIGH_SCORE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function saveChallengeHighScore(id: ChallengeId, score: number): Record<string, number> {
  const prev = loadChallengeHighScores();
  if ((prev[id] ?? -1) >= score) return prev;
  const next = { ...prev, [id]: score };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CHALLENGE_HIGH_SCORE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}
