import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Layers,
  Trophy,
  Wrench,
  Database,
} from 'lucide-react';
import { CH10_WORKSHOP_CASES, type Ch10WorkshopCase } from '../../data/ch10Data';
import { ITU_METADATA } from '../../data/itu/index';
import {
  slantGasEquivalent,
  specificGas,
  slantRainAttenuation,
  marginAtExceedance,
  availabilityFromMargin,
  simulateLinkTimeline,
  evalSatLinkInstant,
  slantRangeKm,
  terminalGain,
  visiblePassDurationS,
} from '../../kernel/propAtmo/index';
import { MathProse } from '../RichText.tsx';
import { WorkshopVisualShowcase } from '../WorkshopVisualShowcase.tsx';

interface Ch10WorkshopProps {
  onWriteBudget: (payload: {
    gasDb: number;
    rainDb: number;
    noiseDb: number;
    detailGas: string;
    detailRain: string;
    detailNoise: string;
  }) => void;
  onOpenProvenance: () => void;
}

export function Ch10Workshop({ onWriteBudget, onOpenProvenance }: Ch10WorkshopProps) {
  const [activeCaseId, setActiveCaseId] = useState<'W1' | 'W2' | 'W3'>('W1');
  const [activeTab, setActiveTab] = useState<'canvas' | 'challenges'>('canvas');

  // 6-Node Structured Decision Canvas State
  const initialCase = CH10_WORKSHOP_CASES[0];
  const [fGhz, setFGhz] = useState(initialCase.fGhz);
  const [pol, setPol] = useState<'H' | 'V' | 'C'>(initialCase.pol);
  const [elDeg, setElDeg] = useState(initialCase.elDeg);
  const [r001, setR001] = useState(initialCase.r001);
  const [h0Km, setH0Km] = useState(initialCase.h0Km);
  const [tClearK, setTClearK] = useState(initialCase.tClearK);
  const [direction, setDirection] = useState<'downlink' | 'uplink'>(initialCase.direction);
  const [targetAvailPct, setTargetAvailPct] = useState(initialCase.targetAvailPct);
  const [climateSource, setClimateSource] = useState(initialCase.climateSource);
  const [userGasInput, setUserGasInput] = useState<string>(''); // blank = use kernel
  const [useNaiveRain, setUseNaiveRain] = useState(false);
  const [includeNoise, setIncludeNoise] = useState(true);
  const [leoZenithOnly, setLeoZenithOnly] = useState(false);
  const [proposedMarginDb, setProposedMarginDb] = useState<number>(6.8);
  const [mitigationMode, setMitigationMode] = useState<'power_only' | 'acm_div'>('acm_div');
  const [mitigationNote, setMitigationNote] = useState(initialCase.defaultMitigation);
  const [copied, setCopied] = useState(false);
  const [budgetSaved, setBudgetSaved] = useState(false);

  const loadCase = (c: Ch10WorkshopCase) => {
    setActiveCaseId(c.id);
    setFGhz(c.fGhz);
    setPol(c.pol);
    setElDeg(c.elDeg);
    setR001(c.r001);
    setH0Km(c.h0Km);
    setTClearK(c.tClearK);
    setDirection(c.direction);
    setTargetAvailPct(c.targetAvailPct);
    setClimateSource(c.climateSource);
    setUserGasInput('');
    setUseNaiveRain(false);
    setIncludeNoise(true);
    setLeoZenithOnly(false);
    setMitigationNote(c.defaultMitigation);
    setMitigationMode(c.id === 'W2' ? 'acm_div' : 'acm_div');
    const pTarget = Math.max(0.001, 100 - c.targetAvailPct);
    const req = marginAtExceedance(
      {
        fGhz: c.fGhz,
        r001: c.r001,
        elDeg: c.elDeg,
        latDeg: c.latDeg,
        hsKm: c.hsKm,
        h0Km: c.h0Km,
        pol: c.pol,
        tClearK: c.tClearK,
        direction: c.direction,
      },
      pTarget,
    );
    setProposedMarginDb(Number(req.totalMarginDb.toFixed(1)));
  };

  const activeCase = CH10_WORKSHOP_CASES.find((c) => c.id === activeCaseId) ?? CH10_WORKSHOP_CASES[0];

  // Live kernel calculations for the 6 nodes
  const evalData = useMemo(() => {
    const pTarget = Math.max(0.001, Math.min(5, 100 - targetAvailPct));
    const gas =
      activeCaseId === 'W3'
        ? { totalDb: specificGas(fGhz, 1013.25, 288.15, 7.5).total * 3.0 }
        : slantGasEquivalent(fGhz, elDeg, 1013.25, 288.15, 7.5);
    const rain = slantRainAttenuation({
      fGhz,
      r001,
      elDeg,
      latDeg: activeCase.latDeg,
      hsKm: activeCase.hsKm,
      h0Km,
      pol,
      pList: [pTarget, 0.01, 0.1, 1],
    });
    const spec = {
      fGhz,
      r001,
      elDeg,
      latDeg: activeCase.latDeg,
      hsKm: activeCase.hsKm,
      h0Km,
      pol,
      tClearK,
      direction,
    };
    const targetReq = marginAtExceedance(spec, pTarget);
    const achieved = availabilityFromMargin(spec, proposedMarginDb);
    const achievedNoNoise = availabilityFromMargin({ ...spec, direction: 'uplink' }, proposedMarginDb);
    const leoPass = activeCase.isLeo
      ? simulateLinkTimeline(
          { hKm: 550, maxElDeg: 90, minElDeg: Math.max(10, elDeg), dtS: 1 },
          {
            eirpDbw: 36,
            freqGhz: fGhz,
            terminalType: 'flat_array',
            g0Dbi: 33,
            scanExpN: 1.2,
            tClearK,
            bwMhz: 240,
            gasMode: 'manual',
            zenithGasDb: 0.1,
            rainMode: 'fixed',
            fixedRainDb: 3.0,
            cnThresholdDb: 8.0,
          },
        )
      : null;
    const ka30Uplink =
      activeCaseId === 'W2'
        ? slantRainAttenuation({ fGhz: 30, r001, elDeg, latDeg: 31, hsKm: 0, h0Km, pol: 'C', pList: [0.01, 0.1] })
        : null;
    return { pTarget, gas, rain, targetReq, achieved, achievedNoNoise, leoPass, ka30Uplink };
  }, [activeCaseId, activeCase, fGhz, elDeg, r001, h0Km, pol, tClearK, direction, targetAvailPct, proposedMarginDb]);

  // Physical Limit Interceptors (Spec §10.7.1 & §10.7.2)
  const interceptors = useMemo(() => {
    const items: Array<{ id: string; level: 'error' | 'warn'; title: string; body: string }> = [];
    if (!climateSource.trim()) {
      items.push({
        id: 'node1-source',
        level: 'warn',
        title: 'Node 1 · 缺少气候数据来源',
        body: '必须注明点雨强 R₀.₀₁ 与零度层高度 h₀ 的来源（ITU-R P.837/P.839 数字地图、当地气象实测，或本书示意预设）。',
      });
    }
    if (userGasInput.trim() === '0') {
      items.push({
        id: 'node2-gas0',
        level: 'warn',
        title: 'Node 2 · 晴空不是零（铁律 5）',
        body: `按 ITU-R P.676-13 模型计算当前晴空气体衰减为 ${evalData.gas.totalDb.toFixed(3)} dB（低仰角还会按 1/sin θ_e 放大）。无充分说明不能直接填 0。`,
      });
    }
    if (useNaiveRain) {
      items.push({
        id: 'node3-m5',
        level: 'error',
        title: 'Node 3 · 约束校验 M5：直接采用 γ_R × L_s 乘积会严重高估雨衰',
        body: `γ_R × L_s = ${evalData.rain.naiveDb.toFixed(2)} dB，而 P.618 计入雨胞有限尺度后有效路径 L_E = ${evalData.rain.LE.toFixed(2)} km，A₀.₀₁ = ${evalData.rain.A001.toFixed(2)} dB。强暴雨不会均匀铺满整条斜路径！`,
      });
    }
    if (direction === 'downlink' && (!includeNoise || (proposedMarginDb >= evalData.targetReq.apDb * 0.85 && proposedMarginDb < evalData.targetReq.totalMarginDb - 0.5))) {
      items.push({
        id: 'node4-m6',
        level: 'error',
        title: 'Node 4 · 约束校验 M6：漏算降雨引起的接收噪声温升',
        body: `雨来的时候，${tClearK} K 接收机头顶多了一块 ${evalData.targetReq.deltaTK.toFixed(0)} K 的“暖气片”（G/T 再掉 ${evalData.targetReq.gtDegDb.toFixed(2)} dB）。按你当前的 ${proposedMarginDb.toFixed(1)} dB 余量，真实可用度只有 ${evalData.achieved.availabilityPct.toFixed(2)}%（年断 ${evalData.achieved.outageHours.toFixed(1)} 小时），远低于只算衰减以为的 ${evalData.achievedNoNoise.availabilityPct.toFixed(2)}%！`,
      });
    }
    if (activeCase.isLeo && leoZenithOnly) {
      items.push({
        id: 'node5-zenith',
        level: 'error',
        title: 'Node 5 · 约束校验 M8：低轨链路不得仅按天顶仰角校核',
        body: `卫星在 25° 低仰角处斜距翻倍、平板扫描再掉 4.5 dB，整圈 C/N 摆幅高达 ${evalData.leoPass?.serviceSummary.cnSwingDb.toFixed(2) ?? '10.83'} dB。请以最低工作仰角校核最坏时刻！`,
      });
    }
    if ((evalData.targetReq.totalMarginDb > 18 || (evalData.ka30Uplink && evalData.ka30Uplink.A001 > 35)) && mitigationMode === 'power_only') {
      items.push({
        id: 'node6-powerwall',
        level: 'error',
        title: 'Node 6 · 物理约束校验：仅靠提升发射功率无法满足可用度要求',
        body: evalData.ka30Uplink
          ? `30 GHz 上行万分之一时间雨衰高达 ${evalData.ka30Uplink.A001.toFixed(1)} dB（超过十万倍功率！），20 GHz 下行含噪声也需 ${evalData.targetReq.totalMarginDb.toFixed(1)} dB。没有功放能提供如此余量，必须改用“上行功控 + 站点分集 + ACM”组合！`
          : `所需总余量 ${evalData.targetReq.totalMarginDb.toFixed(1)} dB 超过常规功率余量上限（15–20 dB），请评估站点分集或 ACM 降档方案。`,
      });
    }
    return items;
  }, [climateSource, userGasInput, useNaiveRain, direction, includeNoise, proposedMarginDb, evalData, tClearK, activeCase.isLeo, leoZenithOnly, mitigationMode]);

  const designReportMd = useMemo(() => {
    const pStr = `${evalData.pTarget.toFixed(evalData.pTarget < 0.05 ? 3 : 2)}%`;
    return [
      `# 《链路可用度设计书》 — ${activeCase.title}`,
      '',
      '## 1. 链路与气候假设（含数据来源）',
      `- 载波频率：${fGhz} GHz ｜ 极化：${pol} ｜ 链路方向：${direction === 'downlink' ? '下行（计入雨致噪声温升）' : '上行（仅衰减）'}`,
      `- 校核仰角：θ_e = ${elDeg}° ｜ 晴空系统噪声：T_晴 = ${tClearK} K`,
      `- 站址气候假设：R₀.₀₁ = ${r001} mm/h，零度层 h₀ = ${h0Km} km`,
      `- 数据来源：${climateSource || '未注明（需补充）'}`,
      '',
      '## 2. 晴空气体吸收（ITU-R P.676-13）',
      `- 晴空气体衰减 A_gas = ${evalData.gas.totalDb.toFixed(3)} dB`,
      '',
      '## 3. 雨衰超越概率与有效路径（ITU-R P.838-3 + P.618）',
      `- 雨衰率 γ_R(R₀.₀₁) = ${evalData.rain.gammaR.toFixed(3)} dB/km`,
      `- 几何路径 L_s = ${evalData.rain.Ls.toFixed(2)} km → 有效路径 L_E = ${evalData.rain.LE.toFixed(2)} km`,
      `- A₁% = ${(evalData.rain.Ap['1'] ?? 0).toFixed(2)} dB ｜ A₀.₁% = ${(evalData.rain.Ap['0.1'] ?? 0).toFixed(2)} dB ｜ A₀.₀₁% = ${evalData.rain.A001.toFixed(2)} dB`,
      '',
      '## 4. 降雨双重效应（信号衰减与噪声温升）',
      `- 目标可用度 ${targetAvailPct}%（p = ${pStr}）：雨衰 A_p = ${evalData.targetReq.apDb.toFixed(2)} dB`,
      `- 雨致噪声温升 ΔT = +${evalData.targetReq.deltaTK.toFixed(1)} K → G/T 恶化 = ${evalData.targetReq.gtDegDb.toFixed(2)} dB`,
      `- 所需总雨衰余量 M_雨(${pStr}) = ${evalData.targetReq.totalMarginDb.toFixed(2)} dB`,
      '',
      '## 5. 选定对抗手段与余量校核',
      `- 拟留余量：${proposedMarginDb.toFixed(2)} dB → 实际达成可用度 ${evalData.achieved.availabilityPct.toFixed(3)}%（全年中断 ${evalData.achieved.outageMin.toFixed(1)} min）`,
      `- 对抗策略：${mitigationNote}`,
      '',
      '## 6. 本设计书所用 ITU-R 建议书版本清单',
      `- ${ITU_METADATA.p676.recommendation} (v${ITU_METADATA.p676.version})`,
      `- ${ITU_METADATA.p838.recommendation} (v${ITU_METADATA.p838.version})`,
      `- ${ITU_METADATA.p618.recommendation} (v${ITU_METADATA.p618.version})`,
      `- ${ITU_METADATA.p840.recommendation} (v${ITU_METADATA.p840.version})`,
      `- ${ITU_METADATA.p453.recommendation} (v${ITU_METADATA.p453.version})`,
    ].join('\n');
  }, [activeCase.title, fGhz, pol, direction, elDeg, tClearK, r001, h0Km, climateSource, evalData, targetAvailPct, proposedMarginDb, mitigationNote]);

  // ============================================================
  // Challenges C1–C4 State & Real Kernel Graders (Spec §11.3)
  // ============================================================
  // C1: 3 frequencies
  const [c1f1, setC1f1] = useState('80');
  const [c1f2, setC1f2] = useState('60');
  const [c1f3, setC1f3] = useState('22.2');
  const [c1Result, setC1Result] = useState<{ score: number; notes: string[] } | null>(null);

  // C2: 12 dB -> availability (%)
  const [c2Ans, setC2Ans] = useState('');
  const [c2Result, setC2Result] = useState<{ score: number; msg: string; m6?: boolean } | null>(null);

  // C3: W1 min elevation angle (deg)
  const [c3El, setC3El] = useState(25.0);
  const [c3Result, setC3Result] = useState<{ score: number; msg: string } | null>(null);

  // C4: Ka gateway countermeasure combo
  const [c4Ulpc, setC4Ulpc] = useState(true);
  const [c4Div, setC4Div] = useState(true);
  const [c4Acm, setC4Acm] = useState(true);
  const [c4PowerOnly, setC4PowerOnly] = useState(false);
  const [c4Result, setC4Result] = useState<{ score: number; msg: string } | null>(null);

  const gradeC1 = () => {
    const f1 = Number(c1f1);
    const f2 = Number(c1f2);
    const f3 = Number(c1f3);
    const notes: string[] = [];
    let pts = 0;

    // Task 1: 50–110 GHz window (71-86 or 92-100 GHz & <= 1.5x window min)
    let min50110 = Infinity;
    for (let f = 50; f <= 110; f += 0.5) {
      const g = specificGas(f, 1013.25, 288.15, 7.5).total;
      if (g < min50110) min50110 = g;
    }
    const g1 = specificGas(f1, 1013.25, 288.15, 7.5).total;
    const ok1 = ((f1 >= 71 && f1 <= 86) || (f1 >= 92 && f1 <= 100)) && g1 <= min50110 * 1.5;
    if (ok1) {
      pts += 34;
      notes.push(`✓ 业务① (${f1} GHz)：落在 E/W 大气窗口内，晴空气体比衰减 ${g1.toFixed(3)} dB/km（5 km 仅 ${(g1 * 5).toFixed(2)} dB）。`);
    } else {
      notes.push(`✗ 业务① (${f1} GHz)：未落在 71–86 / 92–100 GHz 低衰减窗口（当前 ${g1.toFixed(3)} dB/km，窗口最低 ${min50110.toFixed(3)} dB/km）。`);
    }

    // Task 2: 57–64 GHz with 1 km gas attenuation >= 10 dB
    const g2 = specificGas(f2, 1013.25, 288.15, 7.5).total;
    const ok2 = f2 >= 57 && f2 <= 64 && g2 >= 10;
    if (ok2) {
      pts += 33;
      notes.push(`✓ 业务② (${f2} GHz)：位于 60 GHz O₂ 吸收带核心，1 km 额外气体衰减 ${g2.toFixed(2)} dB ≥ 10 dB，天然适合短距复用。`);
    } else {
      notes.push(`✗ 业务② (${f2} GHz)：1 km 气体衰减仅 ${g2.toFixed(2)} dB（要求 57–64 GHz 且 ≥ 10 dB/km）。`);
    }

    // Task 3: Water vapor radiometer near 22.2±1 or 183.3±3 GHz
    const ok3 = Math.abs(f3 - 22.235) <= 1.0 || Math.abs(f3 - 183.31) <= 3.0;
    if (ok3) {
      pts += 33;
      notes.push(`✓ 业务③ (${f3} GHz)：精确对准水汽分子电偶极吸收峰（22.235 / 183.31 GHz），对水汽柱含量最敏感。`);
    } else {
      notes.push(`✗ 业务③ (${f3} GHz)：偏离水汽峰（请选 22.2 ± 1 GHz 或 183.3 ± 3 GHz）。`);
    }
    setC1Result({ score: pts, notes });
  };

  const gradeC2 = () => {
    const val = Number(c2Ans);
    if (!Number.isFinite(val)) return;
    if (val >= 99.975 && val <= 99.987) {
      setC2Result({
        score: 100,
        msg: '满分 100！12 dB 总余量中，雨衰占 7.41 dB，其余 4.59 dB 消耗于雨致接收噪声温升 → p = 0.0184% → 可用度 99.982%（年断约 97 分钟）。',
      });
    } else if (val >= 99.99) {
      setC2Result({
        score: 40,
        m6: true,
        msg: '得 40 分（触发 M6 误解）：仅计入了信号衰减项（A_0.01 = 9.49 dB < 12 dB），漏算了 244 K 降雨亮度温度引起的 4.82 dB 载噪比劣化。真实可用度为 99.982%。',
      });
    } else {
      setC2Result({
        score: 20,
        msg: `与理论精确解 99.982%（允许 A_p = 7.41 dB + 噪声 4.59 dB = 12 dB）偏差较大，请到 S6 把余量滑块拉到 12.0 dB 核验。`,
      });
    }
  };

  const c3LiveCheck = useMemo(() => {
    const g = terminalGain('flat_array', c3El, 33, 1.2).gainDbi;
    const inst = evalSatLinkInstant({
      eirpDbw: 36,
      freqGhz: 12,
      rangeKm: slantRangeKm(550, c3El),
      elDeg: c3El,
      gasDb: 0.1 / Math.sin((c3El * Math.PI) / 180),
      rainDb: 3.0,
      rxGainDbi: g,
      tClearK: 120,
      bwMhz: 240,
      cnThresholdDb: 8.0,
    });
    const durS = visiblePassDurationS(550, 90, c3El);
    return { cnDb: inst.cnDb, marginDb: inst.marginDb, durS };
  }, [c3El]);

  const gradeC3 = () => {
    if (c3El < 27.5) {
      setC3Result({
        score: 0,
        msg: `未达标！在 ${c3El.toFixed(1)}° 仰角遇 3 dB 雨衰时 C/N = ${c3LiveCheck.cnDb.toFixed(2)} dB < 8.0 dB 门限，低仰角边缘会掉线。理论临界仰角为 27.6°。`,
      });
    } else if (c3El <= 29.0) {
      setC3Result({
        score: 100,
        msg: `满分 100！最低工作仰角 ${c3El.toFixed(1)}° 处遇 3 dB 雨 C/N = ${c3LiveCheck.cnDb.toFixed(2)} dB ≥ 8 dB，全程闭合且过顶可用时间保留 ${c3LiveCheck.durS.toFixed(0)} s（理论最优 27.6° / 246 s）。`,
      });
    } else {
      const score = Math.max(40, Math.round(100 - (c3El - 29.0) * 5));
      setC3Result({
        score,
        msg: `得分 ${score}：链路虽闭合（C/N = ${c3LiveCheck.cnDb.toFixed(2)} dB），但仰角设得过于保守，过顶可用时间被白白压缩到 ${c3LiveCheck.durS.toFixed(0)} s（需要更密的卫星星座）。`,
      });
    }
  };

  const gradeC4 = () => {
    if (c4PowerOnly || (!c4Div && !c4Acm)) {
      setC4Result({
        score: 30,
        msg: '得 30 分：20 GHz 下行 99.99% 需 31.1 dB、30 GHz 上行需 50.4 dB。仅靠功率余量或单一 ULPC（上限 15 dB）绝对无法扛住暴雨核心！',
      });
    } else if (c4Ulpc && c4Div && c4Acm) {
      setC4Result({
        score: 100,
        msg: '满分 100！最优三层防线：ULPC（0–15 dB）负责中小雨实时补偿，ACM（−10 dB 降档）扛过中强雨不断线，双站站点分集（相距数十千米）避开 30–50 dB 暴雨核心，买下最后那 0.09% 的极端可用度。',
      });
    } else {
      setC4Result({
        score: 75,
        msg: '得 75 分：你避开了纯功率死胡同！若再补齐 ULPC + 站点分集 + ACM 三者协同，即可在成本可控下兼顾上行 50.4 dB 与下行 31.1 dB 的全段暴雨。',
      });
    }
  };

  return (
    <MathProse>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top mode switcher */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <button
            type="button"
            className={`ibtn${activeTab === 'canvas' ? ' active' : ''}`}
            onClick={() => setActiveTab('canvas')}
          >
            <Wrench size={14} /> 6 节点决策画布（W1–W3）
          </button>
          <button
            type="button"
            className={`ibtn${activeTab === 'challenges' ? ' active' : ''}`}
            onClick={() => setActiveTab('challenges')}
          >
            <Trophy size={14} /> 参数化工程达标设计任务（C1–C4）
          </button>
        </div>
        <button type="button" className="ibtn sm" onClick={onOpenProvenance}>
          <Database size={12} /> ITU-R 版本清单
        </button>
      </div>

      {activeTab === 'canvas' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Case Selector Strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
            {CH10_WORKSHOP_CASES.map((c) => {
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
            chapter={10}
            caseId={activeCaseId}
            liveMetrics={[
              { label: '频率', value: `${fGhz} GHz` },
              { label: '仰角 θ_e', value: `${elDeg}°` },
              { label: '点雨强 R₀.₀₁', value: `${r001} mm/h` },
              { label: '需总雨衰余量', value: `${evalData.targetReq.totalMarginDb.toFixed(1)} dB` },
            ]}
          />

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
              <CheckCircle2 size={15} /> 六个设计节点全部通过物理约束校验（无 M5 / M6 / M8 或功率超限问题）
            </div>
          )}

          {/* 6-Node Structured Decision Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 12 }}>
            {/* Node 1 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 1</span>
                <span>链路与气候（须注明来源）</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <label>
                    频率 (GHz)
                    <input type="number" value={fGhz} min={1} max={100} onChange={(e) => setFGhz(Number(e.target.value) || 12)} style={{ width: '100%', marginTop: 3, padding: '4px 6px' }} />
                  </label>
                  <label>
                    仰角 θ_e (°)
                    <input type="number" value={elDeg} min={5} max={90} onChange={(e) => setElDeg(Number(e.target.value) || 40)} style={{ width: '100%', marginTop: 3, padding: '4px 6px' }} />
                  </label>
                  <label>
                    点雨强 R₀.₀₁ (mm/h)
                    <input type="number" value={r001} min={5} max={150} onChange={(e) => setR001(Number(e.target.value) || 50)} style={{ width: '100%', marginTop: 3, padding: '4px 6px' }} />
                  </label>
                  <label>
                    零度层 h₀ (km)
                    <input type="number" step={0.1} value={h0Km} min={1} max={6} onChange={(e) => setH0Km(Number(e.target.value) || 4.5)} style={{ width: '100%', marginTop: 3, padding: '4px 6px' }} />
                  </label>
                </div>
                <label>
                  雨强与零度层数据来源（必填）
                  <input
                    type="text"
                    value={climateSource}
                    onChange={(e) => setClimateSource(e.target.value)}
                    placeholder="如：本书示意预设 / ITU-R P.837"
                    style={{ width: '100%', marginTop: 3, padding: '5px 8px' }}
                  />
                </label>
              </div>
            </div>

            {/* Node 2 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 2</span>
                <span>晴空气体吸收（铁律 5）</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
                <div>
                  ITU-R P.676-13 晴空气体衰减计算值：
                  <strong className="num" style={{ color: 'var(--c-amp)', fontSize: 15, marginLeft: 4 }}>
                    {evalData.gas.totalDb.toFixed(3)} dB
                  </strong>
                </div>
                <label>
                  你的预算填写值（留空默认采用计算值；填 0 可测试约束校验）：
                  <input
                    type="text"
                    value={userGasInput}
                    onChange={(e) => setUserGasInput(e.target.value)}
                    placeholder={evalData.gas.totalDb.toFixed(3)}
                    style={{ width: '100%', marginTop: 4, padding: '5px 8px' }}
                  />
                </label>
              </div>
            </div>

            {/* Node 3 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 3</span>
                <span>雨衰 A_p（有效路径 vs 朴素估计）</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>P.618 有效路径 L_E：</span>
                  <strong className="num">{evalData.rain.LE.toFixed(2)} km (L_s = {evalData.rain.Ls.toFixed(2)} km)</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>目标 p={evalData.pTarget.toFixed(evalData.pTarget < 0.05 ? 3 : 2)}% 雨衰 A_p：</span>
                  <strong className="num" style={{ color: 'var(--c-phase)' }}>{evalData.targetReq.apDb.toFixed(2)} dB</strong>
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--c-ink2)' }}>
                  <input type="checkbox" checked={useNaiveRain} onChange={(e) => setUseNaiveRain(e.target.checked)} />
                  改用朴素乘积 γ_R × L_s = {evalData.rain.naiveDb.toFixed(2)} dB（测试 M5 约束校验）
                </label>
              </div>
            </div>

            {/* Node 4 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 4</span>
                <span>雨致噪声温升与极化（铁律 3）</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className={`ibtn sm${direction === 'downlink' ? ' active' : ''}`} onClick={() => setDirection('downlink')}>
                    下行链路
                  </button>
                  <button type="button" className={`ibtn sm${direction === 'uplink' ? ' active' : ''}`} onClick={() => setDirection('uplink')}>
                    上行链路
                  </button>
                </div>
                <div>
                  噪声温升 ΔT = <strong className="num">+{evalData.targetReq.deltaTK.toFixed(1)} K</strong> → G/T 恶化{' '}
                  <strong className="num" style={{ color: 'var(--c-warn)' }}>−{evalData.targetReq.gtDegDb.toFixed(2)} dB</strong>
                </div>
                {direction === 'downlink' && (
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--c-ink2)' }}>
                    <input type="checkbox" checked={includeNoise} onChange={(e) => setIncludeNoise(e.target.checked)} />
                    下行预算计入雨致噪声温升（取消勾选测试 M6 约束校验）
                  </label>
                )}
              </div>
            </div>

            {/* Node 5 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 5</span>
                <span>动态几何项（LEO 适用）</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
                {activeCase.isLeo && evalData.leoPass ? (
                  <>
                    <div>
                      LEO 550 km 过顶：C/N 摆幅 <strong className="num">{evalData.leoPass.serviceSummary.cnSwingDb.toFixed(2)} dB</strong>，
                      可用时长 <strong className="num">{evalData.leoPass.pass.visibleDurationS.toFixed(0)} s</strong>
                    </div>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--c-ink2)' }}>
                      <input type="checkbox" checked={leoZenithOnly} onChange={(e) => setLeoZenithOnly(e.target.checked)} />
                      仅按正头顶 90° 校核（测试 M8 约束校验）
                    </label>
                  </>
                ) : (
                  <div style={{ color: 'var(--c-ink2)' }}>
                    {activeCaseId === 'W2'
                      ? 'GEO 同步轨道仰角恒定（多普勒≈0），但 30 GHz 上行 A₀.₀₁ 达 50.4 dB。'
                      : '80 GHz 3 km 地面固定回传：FSPL 140.05 dB（与 6 GHz 40 km 相等），第一菲涅耳半径 1.68 m。'}
                  </div>
                )}
              </div>
            </div>

            {/* Node 6 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 6</span>
                <span>可用度目标与对抗手段</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <label>
                    目标可用度 (%)
                    <select value={targetAvailPct} onChange={(e) => setTargetAvailPct(Number(e.target.value))} style={{ width: '100%', marginTop: 3, padding: '4px 6px' }}>
                      <option value={99}>99% (年断 87.7h)</option>
                      <option value={99.9}>99.9% (年断 8.77h)</option>
                      <option value={99.99}>99.99% (年断 52.6m)</option>
                    </select>
                  </label>
                  <label>
                    拟留雨衰余量 (dB)
                    <input
                      type="number"
                      step={0.1}
                      value={proposedMarginDb}
                      onChange={(e) => setProposedMarginDb(Number(e.target.value))}
                      style={{ width: '100%', marginTop: 3, padding: '4px 6px' }}
                    />
                  </label>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className={`ibtn sm${mitigationMode === 'acm_div' ? ' active' : ''}`}
                    onClick={() => setMitigationMode('acm_div')}
                  >
                    组合方案 (ACM/分集/ULPC)
                  </button>
                  <button
                    type="button"
                    className={`ibtn sm${mitigationMode === 'power_only' ? ' active' : ''}`}
                    onClick={() => setMitigationMode('power_only')}
                  >
                    仅靠提升发射功率补偿
                  </button>
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--c-ink2)' }}>
                  达成可用度：<strong className="num">{evalData.achieved.availabilityPct.toFixed(3)}%</strong>（年断 {evalData.achieved.outageMin.toFixed(1)} min）
                </div>
              </div>
            </div>
          </div>

          {/* Reference insight + Export & Write Budget */}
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
              <strong>案例参考权衡（{activeCase.id}）：</strong>
              {activeCase.referenceSummary}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className="ibtn"
                onClick={() => {
                  onWriteBudget({
                    gasDb: evalData.gas.totalDb,
                    rainDb: evalData.targetReq.apDb,
                    noiseDb: evalData.targetReq.gtDegDb,
                    detailGas: `${activeCase.id} ${fGhz} GHz 晴空气体 (θ_e=${elDeg}°, P.676-13)`,
                    detailRain: `${activeCase.id} A_${evalData.pTarget.toFixed(3)}% = ${evalData.targetReq.apDb.toFixed(2)} dB (R₀.₀₁=${r001} 示意)`,
                    detailNoise: `${activeCase.id} 雨致噪声 ΔT=+${evalData.targetReq.deltaTK.toFixed(1)} K → −${evalData.targetReq.gtDegDb.toFixed(2)} dB`,
                  });
                  setBudgetSaved(true);
                  setTimeout(() => setBudgetSaved(false), 3000);
                }}
              >
                <Layers size={14} /> 将本方案写入瀑布图「大气与雨」槽位
              </button>
              <button
                type="button"
                className="ibtn sm"
                onClick={() => {
                  navigator.clipboard?.writeText(designReportMd);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2500);
                }}
              >
                <ClipboardCopy size={13} /> {copied ? '已复制 Markdown 设计书' : '复制《链路可用度设计书》'}
              </button>
              <button
                type="button"
                className="ibtn sm"
                onClick={() => {
                  const blob = new Blob([designReportMd], { type: 'text/markdown;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `ch10_${activeCase.id}_availability_design.md`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                <Download size={13} /> 导出 .md 报告
              </button>
              {budgetSaved && <span style={{ fontSize: 12, color: 'var(--c-ok)', fontWeight: 600 }}>✓ 已点亮瀑布图「大气与雨」全部子项</span>}
            </div>
          </div>
        </div>
      ) : (
        /* C1–C4 Engineering Challenges */
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
          {/* C1 */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h">
              <span className="tag">C1</span>
              <span>为三种典型业务选择工作频段（实时自动判分）</span>
            </div>
            <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
              <label>
                ① 5 km 地面回传（50–110 GHz 内低气体衰减窗口，GHz）：
                <input type="number" step={0.5} value={c1f1} onChange={(e) => setC1f1(e.target.value)} style={{ width: '100%', marginTop: 3, padding: '5px 8px' }} />
              </label>
              <label>
                ② 200 m 室内短距（1 km 外大气额外衰减 ≥ 10 dB，GHz）：
                <input type="number" step={0.5} value={c1f2} onChange={(e) => setC1f2(e.target.value)} style={{ width: '100%', marginTop: 3, padding: '5px 8px' }} />
              </label>
              <label>
                ③ 天顶观测水汽含量的辐射计通道（GHz）：
                <input type="number" step={0.1} value={c1f3} onChange={(e) => setC1f3(e.target.value)} style={{ width: '100%', marginTop: 3, padding: '5px 8px' }} />
              </label>
              <button type="button" className="ibtn sm" onClick={gradeC1}>
                提交自动判分
              </button>
              {c1Result && (
                <div style={{ background: 'var(--c-sunk)', padding: '8px 10px', borderRadius: 6, fontSize: 12, lineHeight: '18px' }}>
                  <strong>得分：{c1Result.score} / 100</strong>
                  {c1Result.notes.map((n, i) => (
                    <div key={i}>{n}</div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* C2 */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h">
              <span className="tag">C2</span>
              <span>12 dB 能买到几个九（Ku 下行）</span>
            </div>
            <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
              <p style={{ margin: 0, color: 'var(--c-ink2)', lineHeight: '19px' }}>
                GEO Ku 下行：12 GHz、仰角 40°、纬度 31°、R₀.₀₁ = 50 mm/h（示意）、h₀ = 4.5 km、圆极化、T_晴 = 120 K。总雨衰余量 <strong>12.0 dB</strong>。求可达到的真实可用度（%）：
              </p>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="number"
                  step={0.001}
                  placeholder="例如 99.982"
                  value={c2Ans}
                  onChange={(e) => setC2Ans(e.target.value)}
                  style={{ flex: 1, padding: '5px 8px' }}
                />
                <button type="button" className="ibtn sm" onClick={gradeC2}>
                  校验
                </button>
              </div>
              {c2Result && (
                <div
                  style={{
                    background: c2Result.m6 ? 'color-mix(in srgb, var(--c-warn) 10%, var(--c-sunk))' : 'var(--c-sunk)',
                    padding: '8px 10px',
                    borderRadius: 6,
                    fontSize: 12,
                    lineHeight: '18px',
                  }}
                >
                  {c2Result.msg}
                </div>
              )}
            </div>
          </div>

          {/* C3 */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h">
              <span className="tag">C3</span>
              <span>低轨终端的仰角门限（W1 链路）</span>
            </div>
            <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
              <p style={{ margin: 0, color: 'var(--c-ink2)', lineHeight: '19px' }}>
                W1 链路（LEO 550 km、12 GHz、平板 33 dBi、n=1.2）遇 3 dB 固定雨衰，门限 C/N = 8.0 dB。调整最低工作仰角使整段可用过顶刚好全程不掉线：
              </p>
              <label className="ctrl">
                <span>
                  最低工作仰角 θ_min = <strong className="num">{c3El.toFixed(1)}°</strong>（此处雨中 C/N ={' '}
                  <strong className="num" style={{ color: c3LiveCheck.cnDb >= 8 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                    {c3LiveCheck.cnDb.toFixed(2)} dB
                  </strong>
                  ，可用 {c3LiveCheck.durS.toFixed(0)} s）
                </span>
                <input type="range" min={20} max={40} step={0.1} value={c3El} onChange={(e) => setC3El(Number(e.target.value))} />
              </label>
              <button type="button" className="ibtn sm" onClick={gradeC3}>
                提交仰角方案
              </button>
              {c3Result && (
                <div style={{ background: 'var(--c-sunk)', padding: '8px 10px', borderRadius: 6, fontSize: 12, lineHeight: '18px' }}>
                  {c3Result.msg}
                </div>
              )}
            </div>
          </div>

          {/* C4 */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h">
              <span className="tag">C4</span>
              <span>四个九的 Ka 关口站方案组合</span>
            </div>
            <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
              <p style={{ margin: 0, color: 'var(--c-ink2)', lineHeight: '19px' }}>
                W2（20/30 GHz，40°，R₀.₀₁=50 示意，目标 99.99%：下行含噪声 31.1 dB，上行 50.4 dB）。选择自洽的抗雨衰组合：
              </p>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <input type="checkbox" checked={c4Ulpc} onChange={(e) => { setC4Ulpc(e.target.checked); setC4PowerOnly(false); }} />
                上行功率控制 ULPC（上限 15 dB，覆盖中小雨）
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <input type="checkbox" checked={c4Div} onChange={(e) => { setC4Div(e.target.checked); setC4PowerOnly(false); }} />
                双站站点分集（相距 25–40 km，躲避 30–50 dB 暴雨核心）
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <input type="checkbox" checked={c4Acm} onChange={(e) => { setC4Acm(e.target.checked); setC4PowerOnly(false); }} />
                自适应编码调制 ACM（最低档比标称低 10 dB，降速不断线）
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--c-warn)' }}>
                <input type="checkbox" checked={c4PowerOnly} onChange={(e) => { setC4PowerOnly(e.target.checked); if (e.target.checked) { setC4Div(false); setC4Acm(false); } }} />
                仅靠增大发射功率与天线口径补偿 50 dB 衰减
              </label>
              <button type="button" className="ibtn sm" onClick={gradeC4}>
                提交方案评阅
              </button>
              {c4Result && (
                <div style={{ background: 'var(--c-sunk)', padding: '8px 10px', borderRadius: 6, fontSize: 12, lineHeight: '18px' }}>
                  {c4Result.msg}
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
