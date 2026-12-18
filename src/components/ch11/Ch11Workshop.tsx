import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Layers,
  Trophy,
  Wrench,
} from 'lucide-react';
import { CH11_WORKSHOP_CASES, type Ch11WorkshopCase } from '../../data/ch11Data.ts';
import {
  GNSS_FREQS_MHZ,
  DEFAULT_NOON_LAYERS,
  computeVtec,
  SINGLE_F2_LAYER,
  buildProfileLUT,
  dipoleHeightForElevation,
  evalGnssLink,
  faradayFromTec,
  faradayPlf,
  mappingThinShell,
  minFreqForMaxPlfMhz,
  mufMirror,
  skipDistance,
  tecFromCodeDiff,
  type PolType,
} from '../../kernel/propIono/index.ts';
import type { Ch11BudgetEntry } from './Ch11IonoBudgetDrawer.tsx';
import { MathProse } from '../RichText.tsx';
import { WorkshopVisualShowcase } from '../WorkshopVisualShowcase.tsx';

import type { ChapmanLayerParams } from '../../kernel/propIono/index.ts';
import { lossLabel, polarizationRange, spacecraftPaths } from './groundLink.ts';
import { frequencyWindow } from './frequencyWindow.ts';
import './groundLink.css';

interface Ch11WorkshopProps {
  globalVtecTecu: number;
  globalLayers: ChapmanLayerParams[];
  globalChiDeg: number;
  followRevision?: number;
  sharedPeriod?: 'day'|'night';
  onWriteBudget: (entry: Ch11BudgetEntry) => void;
}

export function Ch11Workshop({
  onWriteBudget, globalLayers = DEFAULT_NOON_LAYERS, globalChiDeg = 0, sharedPeriod = 'day',
  globalVtecTecu = computeVtec(globalLayers, globalChiDeg).totalTecu, followRevision,
}: Ch11WorkshopProps) {
  const [activeTab, setActiveTab] = useState<'canvas' | 'challenges'>('canvas');
  const [activeCaseId, setActiveCaseId] = useState<'W1' | 'W2' | 'W3'>('W1');

  const initCase = CH11_WORKSHOP_CASES[0];

  // 6-Node Structured Decision Canvas state
  const [linkMode, setLinkMode] = useState<'reflect' | 'through'>(initCase.mode);
  const [distanceKm, setDistanceKm] = useState(initCase.distanceKm);
  const [orbitKm, setOrbitKm] = useState(550);
  const [stateSource, setStateSource] = useState(initCase.ionoAssumptionSource);
  const [dayF2, setFoF2DayMhz] = useState(8.51);
  const [nightF2, setFoF2NightMhz] = useState(4.09);
  const [manualTec, setManualTec] = useState<number | null>(null);
  const tecTecu = manualTec ?? globalVtecTecu;
  const sharedF2 = useMemo(() => buildProfileLUT(globalLayers.filter(l => l.id === 'F2'), globalChiDeg).foPeakMhz, [globalLayers, globalChiDeg]);
  const [period, setFollowF2] = useState<'auto' | 'day' | 'night' | null>('auto');
  const followF2 = period === 'auto' ? sharedPeriod : period;
  const foF2DayMhz = followF2 === 'day' && sharedF2 > 0 ? sharedF2 : dayF2;
  const foF2NightMhz = followF2 === 'night' && sharedF2 > 0 ? sharedF2 : nightF2;
  const sharedSource = '共享教学剖面，星地路径按电子密度分段积分';
  useEffect(() => {
    setManualTec(null);
    setFollowF2('auto');
    if (linkMode === 'through') setStateSource(sharedSource);
  }, [followRevision, linkMode]);
  const [bLMicroT, setBLMicroT] = useState(40);
  const [satElevDeg, setSatElevDeg] = useState(30);

  // Node 4 decisions
  const [dayFreqMhz, setDayFreqMhz] = useState(initCase.dayFreqMhz);
  const [nightFreqMhz, setNightFreqMhz] = useState(initCase.nightFreqMhz);
  const [satFreqMhz, setSatFreqMhz] = useState(initCase.satFreqMhz);
  const [txPol, setTxPol] = useState<PolType>(initCase.txPol);
  const [rxPol, setRxPol] = useState<PolType>(initCase.rxPol);

  // Node 6 antenna & contingency
  const [antHeightLambda, setAntHeightLambda] = useState(1.22);
  const [backupPlan, setBackupPlan] = useState(initCase.fallbackPlan);

  const [copied, setCopied] = useState(false);
  const [budgetSaved, setBudgetSaved] = useState(false);

  const loadCase = (c: Ch11WorkshopCase) => {
    setActiveCaseId(c.id);
    setLinkMode(c.mode);
    setStateSource(c.mode === 'through' ? sharedSource : c.ionoAssumptionSource);
    setFollowF2('auto');
    setBackupPlan(c.fallbackPlan);
    if (c.id === 'W1') {
      setDistanceKm(2000);
      setFoF2DayMhz(8.51);
      setFoF2NightMhz(4.09);
      setDayFreqMhz(18);
      setNightFreqMhz(7);
      setAntHeightLambda(1.22);
    } else if (c.id === 'W2') {
      setDistanceKm(300);
      setFoF2DayMhz(8.51);
      setFoF2NightMhz(4.09);
      setDayFreqMhz(7);
      setNightFreqMhz(3.2);
      setAntHeightLambda(0.2);
    } else {
      setOrbitKm(550);
      setSatFreqMhz(435);
      setManualTec(null);
      setBLMicroT(40);
      setSatElevDeg(30);
      setTxPol('linear');
      setRxPol('rhcp');
      setAntHeightLambda(0.5);
    }
  };

  const activeCase = CH11_WORKSHOP_CASES.find((c) => c.id === activeCaseId) ?? CH11_WORKSHOP_CASES[0];

  // Live kernel computations for the 6 nodes
  const singleLut = useMemo(() => buildProfileLUT(SINGLE_F2_LAYER, 0), []);

  const paths = useMemo(() => spacecraftPaths(globalLayers, globalChiDeg, tecTecu, orbitKm, satElevDeg, satFreqMhz, bLMicroT),
    [globalLayers, globalChiDeg, tecTecu, orbitKm, satElevDeg, satFreqMhz, bLMicroT]);

  const orbitY = 172 - Math.min(1500, orbitKm) / 1500 * 150;
  const sharedProfile = useMemo(() => sharedF2 > 0 ? buildProfileLUT(globalLayers, globalChiDeg) : undefined,
    [globalLayers, globalChiDeg, sharedF2]);
  const day = useMemo(() => frequencyWindow('白天', foF2DayMhz, dayFreqMhz, distanceKm,
    followF2 === 'day' ? sharedProfile : undefined), [foF2DayMhz, dayFreqMhz, distanceKm, followF2, sharedProfile]);
  const night = useMemo(() => frequencyWindow('午夜', foF2NightMhz, nightFreqMhz, distanceKm,
    followF2 === 'night' ? sharedProfile : undefined), [foF2NightMhz, nightFreqMhz, distanceKm, followF2, sharedProfile]);

  const canvasEval = useMemo(() => {
    const mirrorDay = day.mirror;
    const optHeight = dipoleHeightForElevation(mirrorDay.geom.elevDeg, Math.max(2, dayFreqMhz));

    // Trans-ionospheric calculations
    const omegaDeg = paths.down.omegaDeg;
    const plfNow = faradayPlf(omegaDeg, txPol, rxPol);
    const { maxDb: plfWorstLinear, nullInside } = polarizationRange(omegaDeg, txPol, rxPol);
    const minFreqHalfDb = minFreqForMaxPlfMhz(0.5, paths.down.stecTecu, bLMicroT).minFreqMhz;
    // The thin shell is a ground reference only. The orbital receiver sees just the upper column.
    const gnss = evalGnssLink({
      vtecTecu: tecTecu,
      elevDeg: satElevDeg,
      hShellKm: 350,
      f1Mhz: GNSS_FREQS_MHZ.L1,
      f2Mhz: GNSS_FREQS_MHZ.L2,
      sigmaCodeM: 0.3,
    });

    return {
      mirrorDay,
      mirrorNight: night.mirror,
      diurnalNoon: day,
      noonLoss: day.loss,
      optHeight,
      omegaDeg,
      plfNow,
      plfWorstLinear,
      nullInside,
      paths,
      minFreqHalfDb,
      gnss,
    };
  }, [
    day, night, dayFreqMhz,
    paths,
    satFreqMhz,
    tecTecu,
    bLMicroT,
    txPol,
    rxPol,
    satElevDeg,
  ]);

  // Physical Limit Interceptors (Spec §10.7.1 & §10.7.2)
  const interceptors = useMemo(() => {
    const list: Array<{ id: string; level: 'error' | 'warn'; title: string; body: string }> = [];

    if (linkMode === 'reflect') list.push(...day.alerts, ...night.alerts);

    const src = stateSource.trim();
    if (!src) {
      list.push({
        id: 'node2-missing-source',
        level: 'warn',
        title: '请注明电离层状态来源',
        body: '请说明 foF2 或 TEC 取值来源（例如：教学模型假设值、实测测高仪、IRI 或 ITU-R P.533）。',
      });
    } else if (/预报|实况|真实今天/.test(src) && !/假设|示意|实测|IRI|ITU|P\.533|测高仪/.test(src)) {
      list.push({
        id: 'node2-model-as-forecast',
        level: 'warn',
        title: 'Node 2 · 请勿把教学模型当作真实预报（铁律 2）',
        body: '本书的查普曼剖面与昼夜曲线均为教学示意模型。请改述并注明“假设值”，真实业务预报请指向实时数字测高仪、IRI 或 ITU-R P.533。',
      });
    }

    if (linkMode !== 'reflect' && txPol === 'linear' && rxPol === 'linear' && canvasEval.plfWorstLinear > 0.5) {
      list.push({
        id: 'node4-m7-faraday',
        level: canvasEval.nullInside ? 'error' : 'warn',
        title: '双端线极化对电子含量变化敏感',
        body: `下行 STEC 为 ${canvasEval.paths.down.stecTecu.toFixed(2)} TECU，法拉第旋转 ${canvasEval.omegaDeg.toFixed(1)}°。电子含量变化 ±20% 时，${canvasEval.nullInside ? '旋转角经过正交位置，理想接收功率降至零' : '最坏失配为 ' + lossLabel(canvasEval.plfWorstLinear)}。试试只把地面站改用圆极化。`,
      });
    }

    if (linkMode === 'reflect') {
      if (distanceKm >= 1500 && antHeightLambda < 0.6) {
        list.push({
          id: 'node6-ch4-height-low',
          level: 'warn',
          title: 'Node 6 · 天线架高与低仰角不匹配（参见 4.2）',
          body: `${distanceKm} km 远距跳传需要约 ${canvasEval.mirrorDay.geom.elevDeg.toFixed(1)}° 的低仰角，水平半波振子需架高约 ${canvasEval.optHeight.heightInLambda.toFixed(2)}λ（当前仅 ${antHeightLambda.toFixed(2)}λ，波束过于朝天）。`,
        });
      } else if (distanceKm <= 400 && antHeightLambda > 0.45) {
        list.push({
          id: 'node6-ch4-height-nvis',
          level: 'warn',
          title: 'Node 6 · NVIS 近距应急需要低架天线（↩ 4.2）',
          body: `${distanceKm} km 近垂直入射需要 ${canvasEval.mirrorDay.geom.elevDeg.toFixed(0)}° 以上高仰角，水平振子应低架在 0.1–0.25λ 让波束朝天（当前 ${antHeightLambda.toFixed(2)}λ 会产生天顶零点）。`,
        });
      }
    }
    if (!backupPlan.trim()) {
      list.push({
        id: 'node6-backup',
        level: 'warn',
        title: 'Node 6 · 缺少电离层扰动备选方案',
        body: '电离层受太阳耀斑与地磁暴影响会产生突发吸收或 MUF 骤降，必须填写备用频点或降级预案。',
      });
    }

    return list;
  }, [
    linkMode, day, night, distanceKm,
    stateSource,
    canvasEval,
    txPol,
    rxPol,
    satFreqMhz,
    tecTecu,
    antHeightLambda,
    backupPlan,
  ]);

  // Markdown Report Generator (§10.7.4)
  const reportMd = useMemo(() => {
    if (linkMode === 'reflect') {
      return [
        `# 《电离层影响评估与频率计划》 — ${activeCase.title}`,
        '',
        '## 1. 链路类型判定',
        `- 类型：反射型（短波天波） ｜ 通信距离：${distanceKm} km`,
        '',
        '## 2. 电离层状态假设及来源',
        `- 白天 foF2 = ${foF2DayMhz.toFixed(2)} MHz ｜ 午夜 foF2 = ${foF2NightMhz.toFixed(2)} MHz`,
        `- 状态来源：${stateSource || '未注明'}`,
        '',
        '## 3. 几何与跳数（镜面模型 h′=300 km 对照 RK4 追踪）',
        `- 单跳入射角 sec φ₀ = ${canvasEval.mirrorDay.geom.secPhi0.toFixed(3)} ｜ 发射仰角 θ_e = ${canvasEval.mirrorDay.geom.elevDeg.toFixed(1)}°`,
        `- 镜面模型 MUF（白天 / 午夜）：${canvasEval.mirrorDay.mufMhz.toFixed(2)} / ${canvasEval.mirrorNight.mufMhz.toFixed(2)} MHz`,
        `- 推荐最佳工作频率 FOT（0.85 MUF）：${canvasEval.mirrorDay.fotMhz.toFixed(2)} / ${canvasEval.mirrorNight.fotMhz.toFixed(2)} MHz`,
        `- RK4 最小跳距（白天 / 午夜）　${day.skipLabel} / ${night.skipLabel}`,
        '',
        '## 4. 分时段频率方案与吸收估算',
        `- 白天工作频率：${dayFreqMhz} MHz（正午教学模型 D 层吸收 ≈ ${canvasEval.noonLoss.lossDb.toFixed(1)} dB/跳，LUF ≈ ${canvasEval.diurnalNoon.lufMhz.toFixed(1)} MHz）`,
        `- 夜间工作频率：${nightFreqMhz} MHz（教学模型午夜 D 层吸收约 ${night.loss.lossDb.toFixed(1)} dB/跳，LUF ≈ ${night.lufMhz.toFixed(1)} MHz）`,
        '',
        '## 5. 天线仰角匹配（↩ 4.2）与扰动备选',
        `- 水平半波振子理论最佳架高 ≈ ${canvasEval.optHeight.heightInLambda.toFixed(2)}λ（拟采用 ${antHeightLambda.toFixed(2)}λ）`,
        `- 扰动备选方案：${backupPlan}`,
        '',
        '## 6. 模型局限声明',
        '- 本计划基于本书教学查普曼剖面与示意昼夜/吸收模型；实际业务选频须接入实时数字测高仪或权威预报模型（IRI、ITU-R P.1239 / P.533）。',
      ].join('\n');
    }
    return [
      `# 《电离层影响评估与频率计划》 — ${activeCase.title}`,
      '',
      '## 1. 链路类型判定',
      `- 类型：穿透型（星地链路） ｜ 轨道高度：${orbitKm} km ｜ 频率：${satFreqMhz} MHz`,
      '',
      '## 2. 电离层状态假设及来源',
      `- 垂直 TEC = ${tecTecu.toFixed(2)} TECU ｜ 磁场纵向分量 B_L = ${bLMicroT} μT ｜ 卫星仰角 θ_e = ${satElevDeg}°`,
      `- 状态来源：${stateSource || '未注明'}`,
      '',
      '## 3. 法拉第旋转与极化方案',
      `- 地面至 ${orbitKm} km 轨道的 STEC = ${canvasEval.paths.down.stecTecu.toFixed(2)} TECU，模型上界 1500 km`,
      `- 旋转角 Ω = ${canvasEval.omegaDeg.toFixed(2)}°（${(canvasEval.omegaDeg / 360).toFixed(2)} 圈）`,
      `- 极化配置：发 ${txPol} / 收 ${rxPol} → 失配损失 = ${canvasEval.plfNow.plfDb.toFixed(2)} dB`,
      `- 当前电子含量下，双端线极化满足失配 ≤ 0.5 dB 的高频侧参考界限为 ${canvasEval.minFreqHalfDb.toFixed(0)} MHz`,
      '',
      '## 4. 导航电离层时延与双频校正',
      `- 地面 GNSS 对照，薄壳 350 km 映射系数 M(${satElevDeg}°) = ${canvasEval.gnss.mappingFactor.toFixed(3)} → STEC = ${canvasEval.gnss.stecTecu.toFixed(1)} TECU`,
      `- 地面 L1 伪距偏差 +${canvasEval.gnss.f1.codeDelayM.toFixed(2)} m。星载 GNSS 只积算接收机以上至 1500 km 的一段，STEC = ${canvasEval.paths.spacecraft.stecTecu.toFixed(2)} TECU，L1 码偏差 +${canvasEval.paths.spacecraft.codeDelayM.toFixed(2)} m，相位偏差 −${canvasEval.paths.spacecraft.codeDelayM.toFixed(2)} m。未计等离子体层。`,
      `- L1/L2 无电离层组合可消去一阶项，代价是测距噪声放大 ${canvasEval.gnss.combo.noiseAmp.toFixed(2)}×（0.3 m → ${canvasEval.gnss.sigmaIfM.toFixed(2)} m）`,
      '',
      '## 5. 扰动与闪烁备选方案',
      `- ${backupPlan}`,
      '',
      '## 6. 模型局限声明',
      '- TEC 与磁场为教学设定值；高阶项（1/f³、1/f⁴，厘米量级）及闪烁失锁无法通过一阶双频组合消除；实际工程请参考 ITU-R P.531 与实时 GNSS TEC 地图。',
    ].join('\n');
  }, [
    linkMode,
    activeCase.title,
    distanceKm,
    foF2DayMhz,
    foF2NightMhz,
    stateSource,
    canvasEval,
    dayFreqMhz,
    nightFreqMhz,
    antHeightLambda,
    backupPlan,
    orbitKm,
    satFreqMhz,
    tecTecu,
    bLMicroT,
    satElevDeg,
    txPol,
    rxPol,
  ]);

  // =========================================================================
  // Engineering Challenges C1–C4 (Exact Spec §11.3 Kernel Graders)
  // =========================================================================
  const [c1Muf, setC1Muf] = useState('');
  const [c1Fot, setC1Fot] = useState('');
  const [c1Result, setC1Result] = useState<{ score: number; msg: string } | null>(null);

  const [c2Freq, setC2Freq] = useState(15.0);
  const [c2Result, setC2Result] = useState<{ score: number; msg: string } | null>(null);

  const [c3Freq, setC3Freq] = useState('');
  const [c3Result, setC3Result] = useState<{ score: number; msg: string } | null>(null);

  const [c4Stec, setC4Stec] = useState('');
  const [c4Vtec, setC4Vtec] = useState('');
  const [c4L1, setC4L1] = useState('');
  const [c4Result, setC4Result] = useState<{ score: number; notes: string[] } | null>(null);

  const c2LiveSkip = useMemo(() => {
    if (c2Freq <= 8.98) return { skipKm: 0, elevDeg: 90 };
    return skipDistance(c2Freq, singleLut, false);
  }, [c2Freq, singleLut]);

  const gradeC1 = () => {
    const m = Number(c1Muf);
    const f = Number(c1Fot);
    if (!Number.isFinite(m) || !Number.isFinite(f)) return;
    const ref = mufMirror(4.0, 2000, 300);
    const okM = m >= 11.0 && m <= 11.5;
    const okF = f >= 9.4 && f <= 9.8;
    if (okM && okF) {
      setC1Result({
        score: 100,
        msg: `满分 100！2000 km（h′=300 km）的 sec φ₀ = ${ref.geom.secPhi0.toFixed(3)}，午夜 MUF = 4.0 × 2.816 = ${ref.mufMhz.toFixed(2)} MHz，FOT = 0.85 × MUF = ${ref.fotMhz.toFixed(2)} MHz。`,
      });
    } else if (okM || okF) {
      setC1Result({
        score: 60,
        msg: `得 60 分：答对了其中一项（参考值：MUF = ${ref.mufMhz.toFixed(2)} MHz，FOT = ${ref.fotMhz.toFixed(2)} MHz）。请检查 0.85 折关系。`,
      });
    } else {
      setC1Result({
        score: 0,
        msg: '偏差较大：请用正割定律 MUF = foF2 · sec φ₀（2000 km 处 sec φ₀ = 2.816）和 FOT = 0.85 MUF 计算。',
      });
    }
  };

  const gradeC2 = () => {
    const sk = c2LiveSkip.skipKm;
    if (c2Freq > 12.6 || sk > 805) {
      setC2Result({
        score: 0,
        msg: `不达标（0 分）：${c2Freq.toFixed(1)} MHz 的 RK4 跳距为 ${sk.toFixed(0)} km > 800 km，接收台仍位于寂静区内！请继续降频。`,
      });
    } else if (c2Freq >= 12.0 && c2Freq <= 12.5) {
      setC2Result({
        score: 100,
        msg: `满分 100！RK4 射线追踪结果：${c2Freq.toFixed(1)} MHz 时跳距 ${sk.toFixed(0)} km ≤ 800 km，既使 800 km 处摆脱寂静区覆盖限制，又尽可能保持高频率以避开 D 层吸收（参考 12.5 MHz → 796 km）。`,
      });
    } else if (c2Freq > 12.5 && c2Freq <= 12.6) {
      setC2Result({
        score: 90,
        msg: `得 90 分：跳距 ${sk.toFixed(0)} km 非常贴近 800 km 边界，实际工程应留少量余量（12.0–12.5 MHz 得满分）。`,
      });
    } else {
      const stepsBelow = Math.ceil((12.0 - c2Freq) / 0.5);
      const score = Math.max(20, 100 - stepsBelow * 8);
      setC2Result({
        score,
        msg: `得 ${score} 分：${c2Freq.toFixed(1)} MHz 的跳距 ${sk.toFixed(0)} km 确实能覆盖 800 km，但频率偏保守，白天会承受更高的 D 层吸收（最优区间 12.0–12.5 MHz）。`,
      });
    }
  };

  const gradeC3 = () => {
    const f = Number(c3Freq);
    if (!Number.isFinite(f) || f <= 0) { setC3Result({ score: 0, msg: '请填写大于零的频率。' }); return; }
    const fMin = minFreqForMaxPlfMhz(0.5, 50, 40).minFreqMhz;
    const omega = faradayFromTec(f, 50, 40).omegaDeg;
    const plf = faradayPlf(omega, 'linear', 'linear', 0).plfDb;
    const worst = omega >= 90 ? '∞ dB（区间内出现正交）' : plf.toFixed(3) + ' dB';
    if (f < Math.round(fMin)) {
      setC3Result({
        score: 0,
        msg: `路径电子含量从 0 增至 50 TECU 时，旋转角从 0° 增至 ${omega.toFixed(1)}°，区间内最坏损失为 ${worst}。即使终点恰好重新对准，中间仍会失配。试着把最大转角压到 19.25° 以内。`,
      });
    } else if (f < fMin) {
      setC3Result({
        score: 100,
        msg: `按 MHz 四舍五入结果正确。理论界限 ${fMin.toFixed(2)} MHz，严格满足约束的整数频率应向上取整至 ${Math.ceil(fMin)} MHz。`,
      });
    } else if (f <= 1250) {
      setC3Result({
        score: 100,
        msg: `满分 100！${f.toFixed(0)} MHz 时旋转 ${omega.toFixed(1)}°、失配 ${plf.toFixed(2)} dB ≤ 0.5 dB（理论最低 ${fMin.toFixed(0)} MHz）。思考追问：若必须用 435 MHz 怎么办？——改用圆极化（单端圆收恒 3 dB，双端圆极化 0 dB）！`,
      });
    } else {
      const score = Math.max(25, Math.round(100 - Math.ceil((f - 1250) / 100) * 5));
      setC3Result({
        score,
        msg: `得 ${score} 分：失配 ${plf.toFixed(2)} dB 满足要求，但频率选得偏高（最低只需 ${fMin.toFixed(0)} MHz，区间 1186–1250 MHz 得满分）。`,
      });
    }
  };

  const gradeC4 = () => {
    const st = Number(c4Stec);
    const vt = Number(c4Vtec);
    const l1 = Number(c4L1);
    if (!Number.isFinite(st) || !Number.isFinite(vt) || !Number.isFinite(l1)) return;
    const refStec = tecFromCodeDiff(0, 5.25, GNSS_FREQS_MHZ.L1, GNSS_FREQS_MHZ.L2);
    const refM = mappingThinShell(30, 350);
    const refVtec = refStec / refM;
    const refL1 = evalGnssLink({ vtecTecu: refVtec, elevDeg: 30, hShellKm: 350 }).f1.codeDelayM;
    const ok1 = Math.abs(st - refStec) / refStec <= 0.03;
    const ok2 = Math.abs(vt - refVtec) / refVtec <= 0.03;
    const ok3 = Math.abs(l1 - refL1) / refL1 <= 0.03;
    const count = (ok1 ? 1 : 0) + (ok2 ? 1 : 0) + (ok3 ? 1 : 0);
    const score = count === 3 ? 100 : Math.round((count / 3) * 100);
    setC4Result({
      score,
      notes: [
        `${ok1 ? '✓' : '✗'} STEC：你的 ${st} TECU（参考 ${refStec.toFixed(1)} TECU = 9.52 × 5.25）`,
        `${ok2 ? '✓' : '✗'} VTEC：你的 ${vt} TECU（参考 ${refVtec.toFixed(1)} TECU = STEC / ${refM.toFixed(3)}）`,
        `${ok3 ? '✓' : '✗'} L1 改正：你的 ${l1} m（参考 ${refL1.toFixed(2)} m = 0.1624 × STEC）`,
      ],
    });
  };

  return (
    <MathProse>
    <div className="ground-link" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top mode switcher */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`ibtn${activeTab === 'canvas' ? ' active' : ''}`}
            onClick={() => setActiveTab('canvas')}
          >
            <Wrench size={14} /> 链路设计（W1–W3）
          </button>
          <button
            type="button"
            className={`ibtn${activeTab === 'challenges' ? ' active' : ''}`}
            onClick={() => setActiveTab('challenges')}
          >
            <Trophy size={14} /> 工程挑战（C1–C4）
          </button>
        </div>
        <span className="tag-badge" style={{ fontSize: 11 }}>
          物理约束实时校验 · 电离层剖面模型
        </span>
      </div>

      {activeTab === 'canvas' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Case Presets W1–W3 */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))', gap: 10 }}>
            {CH11_WORKSHOP_CASES.map((c) => {
              const active = c.id === activeCaseId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => loadCase(c)}
                  style={{
                    textAlign: 'left',
                    padding: '12px 14px',
                    borderRadius: 9,
                    border: `1.5px solid ${active ? 'var(--c-beam)' : 'var(--c-rule)'}`,
                    background: active ? 'color-mix(in srgb, var(--c-beam) 7%, var(--c-paper))' : 'var(--c-paper)',
                    cursor: 'pointer',
                    color: 'var(--c-ink)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <strong style={{ fontSize: 13.5 }}>{c.title}</strong>
                    <span className="tag-badge" style={{ fontSize: 10.5 }}>{c.tag}</span>
                  </div>
                  <p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--c-ink2)', lineHeight: '18px' }}>
                    {c.brief}
                  </p>
                </button>
              );
            })}
          </div>

          <WorkshopVisualShowcase
            chapter={11}
            caseId={activeCaseId}
            liveMetrics={
              linkMode === 'reflect'
                ? [
                    { label: '通信距离', value: `${distanceKm} km` },
                    { label: '白/夜频率', value: `${dayFreqMhz} / ${nightFreqMhz} MHz` },
                    { label: '白天 MUF', value: `${canvasEval.mirrorDay.mufMhz.toFixed(1)} MHz` },
                    { label: '发射仰角', value: `${canvasEval.mirrorDay.geom.elevDeg.toFixed(1)}°` },
                  ]
                : [
                    { label: '星地频率', value: `${satFreqMhz} MHz` },
                    { label: '垂直 TEC', value: `${tecTecu.toFixed(2)} TECU` },
                    { label: '法拉第旋转', value: `${canvasEval.omegaDeg.toFixed(1)}°` },
                    { label: '卫星仰角', value: `${satElevDeg}°` },
                  ]
            }
          />

          {linkMode === 'through' ? <div className="gl-workshop-note">
            <strong>同一颗星，两条路径</strong>　先选 350 km，再升到 550 km。固定 50 TECU 只调总量，仍沿用上方全章剖面的形状。
            <div className="gl-actions">
              {[350, 550, 1000].map(h => <button type="button" className="ibtn sm" key={h} aria-pressed={orbitKm === h} onClick={() => setOrbitKm(h)}>{h} km</button>)}
              <button type="button" className="ibtn sm" aria-pressed={manualTec === null} onClick={() => { setManualTec(null); setStateSource(sharedSource); }}>共享剖面</button>
              <button type="button" className="ibtn sm" aria-pressed={manualTec === 50} onClick={() => { setManualTec(50); setStateSource('教学假设，按剖面形状将 VTEC 调至 50 TECU'); }}>固定 50 TECU</button>
              <button type="button" className="ibtn sm" aria-pressed={satElevDeg === 30} onClick={() => setSatElevDeg(30)}>两端各取 30°</button>
            </div>
            <div className="gl-orbit">
              <svg viewBox="0 0 294 196" aria-label="立方星将同一电子密度剖面分成轨道以上和以下两部分，示意图仅标高度范围" role="img">
                <path d="M16 22H278 M16 172H278" fill="none" stroke="#7993a3" strokeDasharray="4 3" />
                <g fill="#354c62" fontSize={12}>
                  <text x={18} y={16}>模型顶 1500 km</text>
                  <text x={18} y={188}>地面</text>
                  <text x={180} y={16}>导航信号 ↓</text>
                  <text x={180} y={188}>下行信号 ↓</text>
                  <text x={18} y={Math.max(37,Math.min(164,orbitY+4))}>{orbitKm} km</text>
                </g>
                <rect x={118} width={28} y={22} height={orbitY-22} fill="#4882b6" />
                <rect x={118} width={28} y={orbitY} height={172-orbitY} fill="#c36730" />
                <line x1={82} x2={266} y1={orbitY} y2={orbitY} stroke="#41576a" strokeDasharray="2 2" />
                <circle cx={132} cy={orbitY} r={6} fill="white" stroke="#41576a" strokeWidth={2} />
                <text x={156} y={Math.min(166,orbitY+14)} fill="#41576a" fontSize={12}>{orbitKm > 1500 ? '已超模型顶' : '立方星'}</text>
              </svg>
              <div>
                <label className="sl">拖动轨道高度 · 200 至 1500 km
                  <input type="range" min={200} max={1500} step={10} value={Math.max(200,Math.min(1500,orbitKm))}
                    onChange={e => setOrbitKm(Number(e.target.value))} />
                </label>
            <div>地面收下行信号，轨道以下 STEC 为 <b>{paths.down.stecTecu.toFixed(2)} TECU</b>，旋转 {paths.down.omegaDeg.toFixed(1)}°。</div>
            <div>星上收导航信号，轨道以上 STEC 为 <b>{paths.spacecraft.stecTecu.toFixed(2)} TECU</b>，L1 码偏差 +{paths.spacecraft.codeDelayM.toFixed(2)} m。</div>
              </div>
            </div>
            两个接收机各取当地仰角 {satElevDeg}°，两束波不必共线。剖面只算到 1500 km，更高处的电子未计入。
            {paths.fallback && ' 共享剖面为空，手动 VTEC 按正午示例分配。'}
          </div> : <div className="gl-workshop-note">
            <div className="gl-actions">
              <span>共享剖面当前 foF₂ 为 {sharedF2.toFixed(2)} MHz。{followF2 && sharedF2>0 ? (followF2==="day" ? "白天采用共享峰值与剖面跳距，夜间采用工坊值。" : "夜间采用共享峰值与剖面跳距，白天采用工坊值。") : "昼夜峰值沿用工坊设定。"}</span>
              {(['day','night'] as const).map(t => <button type="button" className="ibtn sm" key={t}
                disabled={sharedF2 <= 0} aria-pressed={followF2 === t}
                onClick={() => { setFollowF2(t); setStateSource('教学假设，' + (t === 'day' ? '白天' : '夜间') + '峰值跟随共享 F₂，另一时段沿用工坊设置'); }}>
                {t === 'day' ? '代入白天' : '代入夜间'}
              </button>)}
              <button type="button" className="ibtn sm" onClick={() => loadCase(activeCase)}>重载案例</button>
            </div>
            {sharedF2 <= 0 && '共享剖面无活动 F₂，使用工坊的昼夜设定。'}
          </div>}

          {/* Physical Limit Interceptors Banner */}
          {interceptors.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {interceptors.map((it) => (
                <div
                  key={it.id}
                  style={{
                    padding: '10px 14px',
                    borderRadius: 8,
                    background:
                      it.level === 'error'
                        ? 'color-mix(in srgb, var(--c-warn) 11%, var(--c-paper))'
                        : 'color-mix(in srgb, var(--c-approx) 11%, var(--c-paper))',
                    border: `1px solid ${it.level === 'error' ? 'var(--c-warn)' : 'var(--c-approx)'}`,
                    fontSize: 12.5,
                    lineHeight: '20px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontWeight: 600,
                      color: it.level === 'error' ? 'var(--c-warn)' : 'var(--c-approx)',
                    }}
                  >
                    <AlertTriangle size={14} /> 物理约束校验提示 · {it.title}
                  </div>
                  <div style={{ color: 'var(--c-ink)', marginTop: 3 }}>{it.body}</div>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 8,
                background: 'color-mix(in srgb, var(--c-ok) 10%, var(--c-paper))',
                border: '1px solid color-mix(in srgb, var(--c-ok) 35%, var(--c-rule))',
                fontSize: 12.5,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                color: 'var(--c-ok)',
                fontWeight: 600,
              }}
            >
              <CheckCircle2 size={15} /> 当前方案通过所列模型检查。请复核预算中的损失与测距误差。
            </div>
          )}

          {/* 6-Node Structured Decision Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', gap: 12 }}>
            {/* Node 1 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 1</span>
                <span>链路与电离层的关系</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className={`ibtn sm${linkMode === 'reflect' ? ' active' : ''}`}
                    onClick={() => setLinkMode('reflect')}
                  >
                    反射型（短波天波）
                  </button>
                  <button
                    type="button"
                    className={`ibtn sm${linkMode === 'through' ? ' active' : ''}`}
                    onClick={() => setLinkMode('through')}
                  >
                    穿透型（星地链路）
                  </button>
                </div>
                {linkMode === 'reflect' ? (
                  <label>
                    通信距离 d (km)
                    <input
                      type="number"
                      min={100}
                      max={3800}
                      step={50}
                      value={distanceKm}
                      onChange={(e) => setDistanceKm(Number(e.target.value) || 300)}
                      style={{ width: '100%', marginTop: 3, padding: '4px 6px' }}
                    />
                  </label>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <label>
                      下行频率 (MHz)
                      <input
                        type="number"
                        min={50}
                        max={12000}
                        value={satFreqMhz}
                        onChange={(e) => setSatFreqMhz(Math.min(12000,Math.max(1,Number(e.target.value) || 435)))}
                        style={{ width: '100%', marginTop: 3, padding: '4px 6px' }}
                      />
                    </label>
                    <label>
                      轨道高度 (km)
                      <input
                        type="number"
                        min={300}
                        max={36000}
                        value={orbitKm}
                        onChange={(e) => setOrbitKm(Math.max(0, Math.min(36000, Number(e.target.value))))}
                        style={{ width: '100%', marginTop: 3, padding: '4px 6px' }}
                      />
                    </label>
                  </div>
                )}
              </div>
            </div>

            {/* Node 2 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 2</span>
                <span>电离层状态假设（须注明来源）</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
                {linkMode === 'reflect' ? (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <label>
                      白天 foF2 (MHz)
                      <input
                        type="number"
                        step={0.1}
                        min={3}
                        max={15}
                        value={Number(foF2DayMhz.toFixed(2))}
                        onChange={(e) => { if (followF2 === 'day') { setFollowF2(null); setStateSource('工坊手动设定峰值'); } setFoF2DayMhz(Number(e.target.value) || 8.5); }}
                        style={{ width: '100%', marginTop: 3, padding: '4px 6px' }}
                      />
                    </label>
                    <label>
                      午夜 foF2 (MHz)
                      <input
                        type="number"
                        step={0.1}
                        min={2}
                        max={10}
                        value={Number(foF2NightMhz.toFixed(2))}
                        onChange={(e) => { if (followF2 === 'night') { setFollowF2(null); setStateSource('工坊手动设定峰值'); } setFoF2NightMhz(Number(e.target.value) || 4.1); }}
                        style={{ width: '100%', marginTop: 3, padding: '4px 6px' }}
                      />
                    </label>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <label>
                      垂直 TEC (TECU)
                      <input
                        type="number"
                        min={0}
                        step="any"
                        max={Math.max(150, tecTecu)}
                        value={Number(tecTecu.toFixed(2))}
                        onChange={(e) => { setManualTec(Math.min(150, Math.max(0, Number(e.target.value)))); setStateSource('教学假设，按剖面形状缩放至手动 VTEC'); }}
                        style={{ width: '100%', marginTop: 3, padding: '4px 6px' }}
                      />
                    </label>
                    <label>
                      磁场分量 B_L (μT)
                      <input
                        type="number"
                        min={0}
                        max={65}
                        value={bLMicroT}
                        onChange={(e) => setBLMicroT(Math.max(0,Math.min(65,Number(e.target.value))))}
                        style={{ width: '100%', marginTop: 3, padding: '4px 6px' }}
                      />
                    </label>
                  </div>
                )}
                <label>
                  电离层数据来源
                  <input
                    type="text"
                    value={stateSource}
                    onChange={(e) => setStateSource(e.target.value)}
                    placeholder="如：本书示意昼夜模型（假设值）"
                    style={{ width: '100%', marginTop: 3, padding: '4px 6px' }}
                  />
                </label>
              </div>
            </div>

            {/* Node 3 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 3</span>
                <span>几何与寂静区 / 穿刺斜路径</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5 }}>
                {linkMode === 'reflect' ? (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>镜面模型 sec φ₀ / 发射仰角：</span>
                      <strong className="num">
                        {canvasEval.mirrorDay.geom.secPhi0.toFixed(3)} / {canvasEval.mirrorDay.geom.elevDeg.toFixed(1)}°
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>白天 / 午夜 MUF（镜面估计）：</span>
                      <strong className="num" style={{ color: 'var(--c-beam)' }}>
                        {canvasEval.mirrorDay.mufMhz.toFixed(1)} / {canvasEval.mirrorNight.mufMhz.toFixed(1)} MHz
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>最小跳距（白天 / 午夜）</span>
                      <strong className="num" style={{ color: day.misses || night.misses ? 'var(--c-warn)' : 'var(--c-ok)' }}>
                        {day.skipLabel} / {night.skipLabel}
                      </strong>
                    </div>
                    <button
                      type="button"
                      className="ibtn sm"
                      onClick={() => {
                        setDistanceKm(600);
                        setDayFreqMhz(15);
                      }}
                    >
                      测试 M5 约束：600 km 选用 15 MHz
                    </button>
                  </>
                ) : (
                  <>
                    <label>
                      卫星仰角 θ_e (°)
                      <input
                        type="range"
                        min={10}
                        max={90}
                        step={1}
                        value={satElevDeg}
                        onChange={(e) => setSatElevDeg(Number(e.target.value))}
                        style={{ width: '100%' }}
                      />
                    </label>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>地面薄壳对照 M({satElevDeg}°)：</span>
                      <strong className="num">{canvasEval.gnss.mappingFactor.toFixed(3)}×</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>地面 GNSS 的 STEC</span>
                      <strong className="num">{canvasEval.gnss.stecTecu.toFixed(1)} TECU</strong>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Node 4 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 4</span>
                <span>{linkMode === 'reflect' ? '昼夜工作频率决策' : '收发极化方案决策'}</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
                {linkMode === 'reflect' ? (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <label>
                        白天工作频率 (MHz)
                        <input
                          type="number"
                          step={0.5}
                          min={1.5}
                          max={60}
                          value={dayFreqMhz}
                          onChange={(e) => setDayFreqMhz(Number(e.target.value) || 14)}
                          style={{ width: '100%', marginTop: 3, padding: '4px 6px' }}
                        />
                      </label>
                      <label>
                        夜间工作频率 (MHz)
                        <input
                          type="number"
                          step={0.5}
                          min={1.5}
                          max={30}
                          value={nightFreqMhz}
                          onChange={(e) => setNightFreqMhz(Number(e.target.value) || 7)}
                          style={{ width: '100%', marginTop: 3, padding: '4px 6px' }}
                        />
                      </label>
                    </div>
                    <p>白天与午夜各按自己的临界频率选频。夜间临频降低时，原频点可能越过上限。两次都落在频窗内，还要核对跳距、发射仰角和吸收。</p>
                    <button
                      type="button"
                      className="ibtn sm"
                      onClick={() => setNightFreqMhz(18)}
                    >
                      试用午夜 18 MHz
                    </button>
                  </>
                ) : (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>发射极化：</span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {(['linear', 'rhcp'] as PolType[]).map((p) => (
                          <button key={p} type="button" className={`ibtn sm${txPol === p ? ' active' : ''}`} onClick={() => setTxPol(p)}>
                            {p === 'linear' ? '线极化' : '右旋圆'}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>接收极化：</span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {(['linear', 'rhcp'] as PolType[]).map((p) => (
                          <button key={p} type="button" className={`ibtn sm${rxPol === p ? ' active' : ''}`} onClick={() => setRxPol(p)}>
                            {p === 'linear' ? '线极化' : '右旋圆'}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="num" style={{ fontSize: 12, color: 'var(--c-ink2)' }}>
                      Ω = {canvasEval.omegaDeg.toFixed(1)}° ｜ 失配 = {canvasEval.plfNow.plfDb.toFixed(2)} dB
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Node 5 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 5</span>
                <span>损耗与误差（实时计算）</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5 }}>
                {linkMode === 'reflect' ? (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>正午 D 层吸收（教学模型）：</span>
                      <strong className="num" style={{ color: 'var(--c-amp)' }}>
                        {canvasEval.noonLoss.lossDb.toFixed(1)} dB/跳
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>正午 LUF（L_max=20 dB）：</span>
                      <strong className="num">{canvasEval.diurnalNoon.lufMhz.toFixed(1)} MHz</strong>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--c-ink2)' }}>
                      午夜 D 层吸收约 {night.loss.lossDb.toFixed(1)} dB/跳，教学模型的下限为 {night.lufMhz.toFixed(1)} MHz。上限由当前临界频率和路径几何决定。
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>法拉第失配（TEC ±20% 最坏）：</span>
                      <strong className="num" style={{ color: 'var(--c-phase)' }}>
                        {lossLabel(canvasEval.plfWorstLinear)}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>星载 L1 单星伪距偏差</span>
                      <strong className="num" style={{ color: 'var(--c-amp)' }}>
                        +{paths.spacecraft.codeDelayM.toFixed(2)} m
                      </strong>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--c-ink2)' }}>
                      双频 L1/L2 可消去一阶误差，噪声放大 {canvasEval.gnss.combo.noiseAmp.toFixed(2)}×。作为对照，地面接收机按 S6 的 350 km 薄壳模型估计，L1 伪距偏差为 +{canvasEval.gnss.f1.codeDelayM.toFixed(2)} m。
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Node 6 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 6</span>
                <span>天线仰角匹配（↩ 4.2）与扰动备选</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
                {linkMode === 'reflect' && (
                  <label>
                    水平半波振子架高 h/λ（理论推荐 {canvasEval.optHeight.heightInLambda.toFixed(2)}λ）
                    <input
                      type="number"
                      step={0.05}
                      min={0.1}
                      max={2.5}
                      value={antHeightLambda}
                      onChange={(e) => setAntHeightLambda(Number(e.target.value) || 0.5)}
                      style={{ width: '100%', marginTop: 3, padding: '4px 6px' }}
                    />
                  </label>
                )}
                <label>
                  电离层扰动 / 闪烁备选方案（必填）
                  <textarea
                    rows={2}
                    value={backupPlan}
                    onChange={(e) => setBackupPlan(e.target.value)}
                    style={{ width: '100%', marginTop: 3, padding: '5px 7px', fontSize: 12, resize: 'vertical' }}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Reference Summary + Actions */}
          <div
            style={{
              padding: '14px 16px',
              borderRadius: 10,
              background: 'var(--c-sunk)',
              border: '1px solid var(--c-rule)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 13, lineHeight: '22px', color: 'var(--c-ink)' }}>
              <strong>案例参考结论（{activeCase.id}）：</strong>
              {activeCase.id === 'W3' ? '线发圆收以约 3 dB 恒定损失换取对极化旋转的不敏感。同旋向圆发圆收可避免理想极化失配。星载测距只计轨道以上电子，不能直接使用地面站的 TEC。' : activeCase.referenceSummary}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className="ibtn"
                onClick={() => {
                  if (linkMode === 'reflect') {
                    onWriteBudget({
                      part: 'absorption',
                      source: `ch11.W (${activeCase.id})`,
                      label: 'D 层教学吸收',
                      lossDb: canvasEval.noonLoss.lossDb,
                      freqMhz: dayFreqMhz,
                      note: `${distanceKm} km @ ${dayFreqMhz} MHz 正午教学模型 D 层吸收`,
                    });
                  } else {
                    onWriteBudget({
                      part: 'faraday',
                      source: `ch11.W (${activeCase.id})`,
                      label: '法拉第极化失配',
                      lossDb: canvasEval.plfNow.plfDb,
                      freqMhz: satFreqMhz,
                      note: `${satFreqMhz} MHz ${txPol}→${rxPol} 法拉第失配 (Ω=${canvasEval.omegaDeg.toFixed(1)}°)`,
                    });
                  }
                  setBudgetSaved(true);
                  setTimeout(() => setBudgetSaved(false), 2800);
                }}
              >
                <Layers size={14} /> 写入链路预算「电离层」槽位
              </button>
              <button
                type="button"
                className="ibtn sm"
                onClick={() => {
                  navigator.clipboard?.writeText(reportMd);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2400);
                }}
              >
                <ClipboardCopy size={13} /> {copied ? '已复制 Markdown 计划书' : '复制《电离层影响评估与频率计划》'}
              </button>
              <button
                type="button"
                className="ibtn sm"
                onClick={() => {
                  const blob = new Blob([reportMd], { type: 'text/markdown;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `ch11_${activeCase.id}_iono_plan.md`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                <Download size={13} /> 导出 .md 计划书
              </button>
              {budgetSaved && <span style={{ fontSize: 12, color: 'var(--c-ok)', fontWeight: 600 }}>✓ 已写入 iono 槽位</span>}
            </div>
          </div>
        </div>
      ) : (
        /* C1–C4 Engineering Challenges */
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', gap: 14 }}>
          {/* C1 */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h">
              <span className="tag">C1</span>
              <span>午夜该用哪个频率（LO3 · S4）</span>
            </div>
            <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
              <p style={{ margin: 0, color: 'var(--c-ink2)', lineHeight: '19px' }}>
                2000 km 链路，镜面虚高 300 km（sec φ₀ = 2.816），午夜 foF2 = 4.0 MHz。求 <strong>MUF</strong> 与 <strong>FOT</strong>（MHz）：
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <label>
                  MUF (MHz)
                  <input type="number" step={0.01} placeholder="如 11.26" value={c1Muf} onChange={(e) => setC1Muf(e.target.value)} style={{ width: '100%', marginTop: 3, padding: '5px 8px' }} />
                </label>
                <label>
                  FOT (MHz)
                  <input type="number" step={0.01} placeholder="如 9.57" value={c1Fot} onChange={(e) => setC1Fot(e.target.value)} style={{ width: '100%', marginTop: 3, padding: '5px 8px' }} />
                </label>
              </div>
              <button type="button" className="ibtn sm" onClick={gradeC1}>
                提交自动判分
              </button>
              {c1Result && (
                <div style={{ background: 'var(--c-sunk)', padding: '8px 10px', borderRadius: 6, fontSize: 12, lineHeight: '18px' }}>
                  <strong>得分：{c1Result.score} / 100</strong> — {c1Result.msg}
                </div>
              )}
            </div>
          </div>

          {/* C2 */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h">
              <span className="tag">C2</span>
              <span>消除寂静区覆盖缺失（LO3 · S3 RK4 射线追踪）</span>
            </div>
            <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
              <p style={{ margin: 0, color: 'var(--c-ink2)', lineHeight: '19px' }}>
                单层查普曼剖面（10¹² m⁻³、300 km、50 km）。接收台在 <strong>800 km</strong> 处，15 MHz 时处于寂静区。在保证 800 km 能收到天波的前提下，频率尽量高：
              </p>
              <label className="ctrl">
                <span>
                  工作频率 f = <strong className="num">{c2Freq.toFixed(1)} MHz</strong>（实时 RK4 跳距 ={' '}
                  <strong className="num" style={{ color: c2LiveSkip.skipKm <= 800 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                    {c2LiveSkip.skipKm.toFixed(0)} km
                  </strong>
                  ）
                </span>
                <input type="range" min={9.0} max={15.5} step={0.1} value={c2Freq} onChange={(e) => setC2Freq(Number(e.target.value))} />
              </label>
              <button type="button" className="ibtn sm" onClick={gradeC2}>
                提交 RK4 判分
              </button>
              {c2Result && (
                <div style={{ background: 'var(--c-sunk)', padding: '8px 10px', borderRadius: 6, fontSize: 12, lineHeight: '18px' }}>
                  <strong>得分：{c2Result.score} / 100</strong> — {c2Result.msg}
                </div>
              )}
            </div>
          </div>

          {/* C3 */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h">
              <span className="tag">C3</span>
              <span>线极化还能用吗（LO5 · S5）</span>
            </div>
            <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
              <p style={{ margin: 0, color: 'var(--c-ink2)', lineHeight: '19px' }}>
                路径 STEC 从 0 变化到 50 TECU，B_L = 40 μT。收发两端的线极化天线在没有旋转时对准后固定。要求整个区间的失配损失 <strong>≤ 0.5 dB</strong>。求最低可用频率（MHz）：
              </p>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="number"
                  step={1}
                  placeholder="例如 1190"
                  value={c3Freq}
                  onChange={(e) => setC3Freq(e.target.value)}
                  style={{ flex: 1, padding: '5px 8px' }}
                />
                <button type="button" className="ibtn sm" onClick={gradeC3}>
                  校验
                </button>
              </div>
              {c3Result && (
                <div style={{ background: 'var(--c-sunk)', padding: '8px 10px', borderRadius: 6, fontSize: 12, lineHeight: '18px' }}>
                  <strong>得分：{c3Result.score} / 100</strong> — {c3Result.msg}
                </div>
              )}
            </div>
          </div>

          {/* C4 */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h">
              <span className="tag">C4</span>
              <span>用两把尺子量出 TEC（LO6 · S6）</span>
            </div>
            <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
              <p style={{ margin: 0, color: 'var(--c-ink2)', lineHeight: '19px' }}>
                某时刻 L1/L2 伪距之差 ρ₂ − ρ₁ = <strong>5.25 m</strong>，卫星仰角 <strong>30°</strong>（薄壳 350 km）。求 STEC、VTEC 与 L1 距离改正（±3% 容差）：
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                <label>
                  STEC (TECU)
                  <input type="number" step={0.1} placeholder="50.0" value={c4Stec} onChange={(e) => setC4Stec(e.target.value)} style={{ width: '100%', marginTop: 3, padding: '5px 6px' }} />
                </label>
                <label>
                  VTEC (TECU)
                  <input type="number" step={0.1} placeholder="28.6" value={c4Vtec} onChange={(e) => setC4Vtec(e.target.value)} style={{ width: '100%', marginTop: 3, padding: '5px 6px' }} />
                </label>
                <label>
                  L1 改正 (m)
                  <input type="number" step={0.01} placeholder="8.12" value={c4L1} onChange={(e) => setC4L1(e.target.value)} style={{ width: '100%', marginTop: 3, padding: '5px 6px' }} />
                </label>
              </div>
              <button type="button" className="ibtn sm" onClick={gradeC4}>
                提交三项判分
              </button>
              {c4Result && (
                <div style={{ background: 'var(--c-sunk)', padding: '8px 10px', borderRadius: 6, fontSize: 12, lineHeight: '18px' }}>
                  <strong>得分：{c4Result.score} / 100</strong>
                  {c4Result.notes.map((n, idx) => (
                    <div key={idx}>{n}</div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
      </MathProse>
  );
}
