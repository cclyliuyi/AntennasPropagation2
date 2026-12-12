import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { AntennaShowcasePlate } from '../components/AntennaShowcasePlate.tsx';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import {
  C0,
  COPPER_SIGMA,
  SUBSTRATES,
  designPatch,
  patchEdgeResistance,
  rinCos2,
  probeReactance,
  sweepResonator,
  computeQBudget,
  cpAxialRatio,
  aipArrayAnalysis,
  analyzeSlotWaveguide,
} from '../kernel/index.ts';
import {
  CH07_SECTIONS,
  CH07_DERIVATIONS,
  CH07_MISCONCEPTIONS,
  CH07_WHAT_IF,
  CH07_MICRO_CHECKS,
  Ch07MainlineKey,
} from '../data/ch07Data.ts';
import { Formula } from '../components/Formula.tsx';
import { DerivationTheater } from '../components/DerivationTheater.tsx';
import {
  GateCard,
  MisconceptionCard,
  WhatIfStrip,
  MicroCheckGroup,
} from '../components/PedagogyCards.tsx';
import { StackupScene } from '../components/ch07/StackupScene.tsx';
import { TradeoffTable, TradeoffRow } from '../components/ch07/TradeoffTable.tsx';
import { S0PhoneExplode as RawS0PhoneExplode } from '../components/ch07/S0PhoneExplode.tsx';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import { S1PatchDesigner as RawS1PatchDesigner, S1State } from '../components/ch07/S1PatchDesigner.tsx';
import { S2CavitySimulator as RawS2CavitySimulator, S2State } from '../components/ch07/S2CavitySimulator.tsx';
import { S3FeedTuner as RawS3FeedTuner, S3State } from '../components/ch07/S3FeedTuner.tsx';
import { S4QBudgetBench as RawS4QBudgetBench, S4State } from '../components/ch07/S4QBudgetBench.tsx';
import { S5CircularPolTuner as RawS5CircularPolTuner, S5State } from '../components/ch07/S5CircularPolTuner.tsx';
import { S6BroadbandCoupled as RawS6BroadbandCoupled, S6State } from '../components/ch07/S6BroadbandCoupled.tsx';
import { S7TerminalFrontier as RawS7TerminalFrontier, S7State } from '../components/ch07/S7TerminalFrontier.tsx';
import { S7SlotWaveguide as RawS8SlotWaveguide, S7SlotState } from '../components/ch06/S7SlotWaveguide.tsx';
import { Ch07Workshop as RawCh07Workshop } from '../components/ch07/Ch07Workshop.tsx';
import { LabExportToolbar } from '../components/LabExportToolbar.tsx';
import { Ch07KnowledgeGraph as RawCh07KnowledgeGraph } from '../components/ch07/Ch07KnowledgeGraph.tsx';
import { MathProse } from '../components/RichText.tsx';
import { EngineeringCaseCard } from '../components/EngineeringCaseCard.tsx';
import { ENGINEERING_CASES } from '../data/engineeringCasesData.ts';

const S0PhoneExplode = memo(RawS0PhoneExplode);
const S1PatchDesigner = memo(RawS1PatchDesigner);
const S2CavitySimulator = memo(RawS2CavitySimulator);
const S3FeedTuner = memo(RawS3FeedTuner);
const S4QBudgetBench = memo(RawS4QBudgetBench);
const S5CircularPolTuner = memo(RawS5CircularPolTuner);
const S6BroadbandCoupled = memo(RawS6BroadbandCoupled);
const S7TerminalFrontier = memo(RawS7TerminalFrontier);
const S8SlotWaveguide = memo(RawS8SlotWaveguide);
const Ch07Workshop = memo(RawCh07Workshop);
const Ch07KnowledgeGraph = memo(RawCh07KnowledgeGraph);

const STORAGE_KEY = 'em_ch07_progress_v1';

interface SavedProgress {
  completedChecks: string[];
  passedDerivs: string[];
  passedGates: string[];
  challengeScores: Record<string, number>;
}

function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedProgress>;
      return {
        completedChecks: Array.isArray(parsed.completedChecks) ? parsed.completedChecks : [],
        passedDerivs: Array.isArray(parsed.passedDerivs) ? parsed.passedDerivs : [],
        passedGates: Array.isArray(parsed.passedGates) ? parsed.passedGates : [],
        challengeScores:
          parsed.challengeScores && typeof parsed.challengeScores === 'object'
            ? parsed.challengeScores
            : {},
      };
    }
  } catch {
    // ignore storage errors
  }
  return { completedChecks: [], passedDerivs: [], passedGates: [], challengeScores: {} };
}

function scrollToEl(id: string) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

interface Chapter07Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectChapter: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
}

const CP_TRADEOFF_ROWS: TradeoffRow[] = [
  {
    method: '单馈微扰切角贴片',
    bandwidth: '↓ AR 带宽极窄 (≈ 0.35/Q)',
    efficiency: '→ 基本不变',
    complexity: '↓ 最简（单馈点）',
    note: '对切角面积误差高度敏感',
  },
  {
    method: '单馈近方形微扰贴片',
    bandwidth: '↓ AR 带宽极窄 (≈ 0.35/Q)',
    efficiency: '→ 基本不变',
    complexity: '↓ 低（矩形外轮廓）',
    note: '长宽比 L/W = 1 + 1/Q',
  },
  {
    method: '双馈 90° 混合电桥',
    bandwidth: '↑↑ AR 带宽接近阻抗带宽',
    efficiency: '↓ 略降（电桥插损）',
    complexity: '↑ 高（需 90° 电桥与匹配负载）',
    note: '公差宽容度显著提高',
  },
  {
    method: '顺序旋转 2×2 子阵',
    bandwidth: '↑↑ AR 带宽可达 10%+',
    efficiency: '→ 较高（交叉极化互消）',
    complexity: '↑↑ 最高（4 单元馈网）',
    note: '常用于卫星通信宽带阵',
  },
];

const MINI_TRADEOFF_ROWS: TradeoffRow[] = [
  {
    method: '高介电基片（εr ↑）',
    bandwidth: '↓↓ Q_rad 剧增、带宽锐减',
    efficiency: '↓ 表面波与介质损耗抬头',
    complexity: '↓ 低（单层直缩）',
    note: 'εr=20 时边长缩至 0.47×',
  },
  {
    method: '中线短路壁（λ/4 贴片）',
    bandwidth: '↓ 单辐射缝，Q 升高',
    efficiency: '→ 中等（增益略降）',
    complexity: '→ 中（一排接地过孔）',
    note: '沿电压零线砍掉一半',
  },
  {
    method: '短路脚 + 折弯（PIFA / IFA）',
    bandwidth: '↓ 受净空区 Chu 极限严格制约',
    efficiency: '→ 依赖整块主板地板',
    complexity: '→ 中（立体支架 / 净空）',
    note: '经验式精度约 ±15%',
  },
  {
    method: '贴片开槽 / 曲流蜿蜒',
    bandwidth: '↓ 带宽收窄、交叉极化升',
    efficiency: '↓ 铜损略升',
    complexity: '↓ 低（单层蚀刻）',
    note: '拉长等效电流路径',
  },
];

export function Chapter07({ theme, onToggleTheme, onSelectChapter }: Chapter07Props) {
  const [activeSec, setActiveSec] = useState<string>('7.0');
  const [visitedSecs, setVisitedSecs] = useState<Set<string>>(() => new Set(['7.0']));
  const [kernelOpen, setKernelOpen] = useState(false);
  const [progress, setProgress] = useState<SavedProgress>(loadProgress);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore
    }
  }, [progress]);

  // ---------------- Sandbox States (S1–S7) ----------------
  const [s1, setS1] = useState<S1State>({
    f0Ghz: 2.45,
    substrateId: 'fr4',
    epsR: 4.4,
    hMm: 1.6,
    mode: 'design',
    manualWMm: 37.23,
    manualLMm: 28.81,
  });

  const [s2, setS2] = useState<S2State>({
    WMm: 37.23,
    LMm: 28.81,
    epsR: 4.4,
    hMm: 1.6,
    m: 1,
    n: 0,
    view: 'cavity',
    showAllWalls: true,
    squareLock: false,
    finiteGroundNote: false,
  });

  const [s3, setS3] = useState<S3State>({
    f0Ghz: 2.45,
    epsR: 4.4,
    hMm: 1.6,
    tand: 0.02,
    x0Mm: 3.5, // starts mismatched near edge so user drags to 50 Ω to pass G2!
    feedType: 'probe',
    rpMm: 0.65,
    couplingRatio: 0.45,
    z0Ohm: 50,
  });

  const [s4, setS4] = useState<S4State>({
    f0Ghz: 2.45,
    substrateId: 'fr4',
    epsR: 4.4,
    hMm: 1.6,
    tand: 0.02,
    sigma: COPPER_SIGMA,
  });

  const [s5, setS5] = useState<S5State>({
    Q: 40,
    splitPct: 0.6, // starts off-optimal so user drags toward Δ=1/Q=2.5% to pass G3!
    imbalanceDb: 0,
    sense: 'RHCP',
    feedScheme: 'single',
    fCursorNorm: 1.0,
    geomStyle: 'corner',
  });

  const [s6, setS6] = useState<S6State>({
    r1: 50,
    q1: 30,
    r2: 50,
    q2: 30,
    f2Ratio: 1.0,
    J: 0.015,
    etaRefPct: 86,
  });

  const [s7, setS7] = useState<S7State>({
    tab: 'pifa',
    L1Mm: 22,
    L2Mm: 14,
    WsMm: 5.5,
    HMm: 6,
    clearanceMm: 8,
    aipBandGhz: 28,
    aipN: 4,
    aipScanDeg: 0,
    pLambda: 0.25,
    stepDeg: 60,
    thetaIDeg: 0,
    bits: Infinity,
  });

  const [s8, setS8] = useState<S7SlotState>({
    freqGhz: 10.0,
    f0Ghz: 10.0,
    nSlots: 16,
    taper: 'cosine',
  });
  const handleS8Change = useCallback((p: Partial<S7SlotState>) => setS8((prev) => ({ ...prev, ...p })), []);
  const s8SlotSnap = useMemo(
    () => (kernelOpen ? analyzeSlotWaveguide(22.86, s8.freqGhz, s8.f0Ghz, s8.nSlots, s8.taper) : null),
    [kernelOpen, s8],
  );

  // ---------------- Gate Status (G1, G2, G3) ----------------
  const markGatePassed = useCallback((gateId: 'G1' | 'G2' | 'G3') => {
    setProgress((prev) =>
      prev.passedGates.includes(gateId)
        ? prev
        : { ...prev, passedGates: [...prev.passedGates, gateId] },
    );
  }, []);

  // G2 live check: S3 default FR-4 matched to |S11| <= -20 dB
  const s3Live = useMemo(() => {
    const f0Hz = s3.f0Ghz * 1e9;
    const d = designPatch(f0Hz, s3.epsR, s3.hMm);
    const slot = patchEdgeResistance(d.WMm, d.LMm, d.lambda0Mm);
    const rin = rinCos2(slot.rEdgeOhm, s3.x0Mm, d.LMm);
    const q = computeQBudget(f0Hz, s3.epsR, s3.hMm, s3.tand, COPPER_SIGMA);
    const xp = s3.feedType === 'probe' ? probeReactance(s3.hMm, s3.rpMm, s3.epsR, f0Hz).xpOhm : 0;
    const sw = sweepResonator({
      f0Hz,
      rinOhm: rin,
      qTotal: q.qT,
      xpAtF0Ohm: xp,
      z0: s3.z0Ohm,
      spanRatio: 0.06,
      nPoints: 121,
    });
    return { d, slot, rin, q, xp, sw };
  }, [s3]);

  // G3 live check: S5 axial ratio at f0 <= 1 dB
  const s5LiveAr = useMemo(
    () =>
      cpAxialRatio({
        fNorm: 1.0,
        Q: s5.Q,
        splitFrac: s5.splitPct / 100,
        imbalanceDb: s5.imbalanceDb,
      }),
    [s5.Q, s5.splitPct, s5.imbalanceDb],
  );

  useEffect(() => {
    if (s3Live.sw.s11MinDb <= -20) markGatePassed('G2');
  }, [s3Live.sw.s11MinDb, markGatePassed]);

  useEffect(() => {
    if (s5.feedScheme === 'single' && s5LiveAr.arDb <= 1.0) markGatePassed('G3');
  }, [s5.feedScheme, s5LiveAr.arDb, markGatePassed]);

  const g1Passed = progress.passedGates.includes('G1');
  const g2Passed = progress.passedGates.includes('G2');
  const g3Passed = progress.passedGates.includes('G3');

  // ---------------- Section IntersectionObserver ----------------
  useEffect(() => {
    const ids = CH07_SECTIONS.map((s) => `sec-${s.num}`);
    const els = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (els.length === 0) return;

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          const secId = visible[0].target.id.replace('sec-', '');
          setActiveSec(secId);
          setVisitedSecs((prev) => {
            if (prev.has(secId)) return prev;
            const next = new Set(prev);
            next.add(secId);
            return next;
          });
        }
      },
      { rootMargin: '-18% 0px -65% 0px', threshold: 0 },
    );

    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // ---------------- Cross-component Sandbox Sync ----------------
  const handleSyncSandbox = useCallback((sandboxId: string, preset: Record<string, unknown>, shouldScroll = true) => {
    if (sandboxId === 'S1') {
      setS1((prev) => {
        const next = { ...prev, ...(preset as Partial<S1State>) };
        if (typeof preset.substrateId === 'string') {
          const sub = SUBSTRATES.find((x) => x.id === preset.substrateId);
          if (sub) {
            next.epsR = sub.epsR;
            if (preset.hMm === undefined) next.hMm = sub.defaultHMm;
          }
        }
        return next;
      });
      if (shouldScroll) scrollToEl('sb-S1');
      return;
    }
    if (sandboxId === 'S2') {
      setS2((prev) => ({ ...prev, ...(preset as Partial<S2State>) }));
      if (shouldScroll) scrollToEl('sb-S2');
      return;
    }
    if (sandboxId === 'S3') {
      setS3((prev) => ({ ...prev, ...(preset as Partial<S3State>) }));
      if (shouldScroll) scrollToEl('sb-S3');
      return;
    }
    if (sandboxId === 'S4') {
      setS4((prev) => {
        const next = { ...prev, ...(preset as Partial<S4State>) };
        if (typeof preset.substrateId === 'string') {
          const sub = SUBSTRATES.find((x) => x.id === preset.substrateId);
          if (sub) {
            next.epsR = sub.epsR;
            next.tand = sub.tand;
            if (preset.hMm === undefined) next.hMm = sub.defaultHMm;
          }
        }
        return next;
      });
      if (shouldScroll) scrollToEl('sb-S4');
      return;
    }
    if (sandboxId === 'S5') {
      setS5((prev) => ({ ...prev, ...(preset as Partial<S5State>) }));
      if (shouldScroll) scrollToEl('sb-S5');
      return;
    }
    if (sandboxId === 'S6') {
      setS6((prev) => ({ ...prev, ...(preset as Partial<S6State>) }));
      if (shouldScroll) scrollToEl('sb-S6');
      return;
    }
    if (sandboxId === 'S7') {
      setS7((prev) => ({ ...prev, ...(preset as Partial<S7State>) }));
      if (shouldScroll) scrollToEl('sb-S7');
      return;
    }
    if (sandboxId === 'S8') {
      setS8((prev) => ({ ...prev, ...(preset as Partial<S7SlotState>) }));
      if (shouldScroll) scrollToEl('sb-S8');
    }
  }, []);

  const handleCompleteCheck = useCallback((id: string, ok: boolean) => {
    if (!ok) return;
    setProgress((prev) =>
      prev.completedChecks.includes(id)
        ? prev
        : { ...prev, completedChecks: [...prev.completedChecks, id] },
    );
  }, []);

  const handlePassDeriv = useCallback((derivId: string) => {
    setProgress((prev) =>
      prev.passedDerivs.includes(derivId)
        ? prev
        : { ...prev, passedDerivs: [...prev.passedDerivs, derivId] },
    );
  }, []);

  const handleChallengeScore = useCallback((id: 'C1' | 'C2' | 'C3' | 'C4', score: number) => {
    setProgress((prev) => ({
      ...prev,
      challengeScores: {
        ...prev.challengeScores,
        [id]: Math.max(prev.challengeScores[id] ?? 0, score),
      },
    }));
  }, []);

  const completedMap = useMemo<Record<string, boolean>>(() => {
    const m: Record<string, boolean> = {};
    for (const id of progress.completedChecks) m[id] = true;
    return m;
  }, [progress.completedChecks]);

  const masteredSections = useMemo<Record<string, boolean>>(() => {
    const out: Record<string, boolean> = {};
    const bySec = new Map<string, string[]>();
    for (const mc of CH07_MICRO_CHECKS) {
      const list = bySec.get(mc.section) ?? [];
      list.push(mc.id);
      bySec.set(mc.section, list);
    }
    for (const [sec, ids] of bySec.entries()) {
      if (ids.every((id) => Boolean(completedMap[id]))) out[sec] = true;
    }
    if (g1Passed) out['7.2'] = true;
    if (g2Passed) out['7.4'] = true;
    if (g3Passed) out['7.5'] = true;
    return out;
  }, [completedMap, g1Passed, g2Passed, g3Passed]);

  const activeSecMeta = CH07_SECTIONS.find((s) => s.num === activeSec) ?? CH07_SECTIONS[0];
  const activeLine: Ch07MainlineKey = activeSecMeta.mainline ?? 'radiate';

  // Kernel Drawer Snapshots
  const s1DesignSnap = useMemo(
    () => designPatch(s1.f0Ghz * 1e9, s1.epsR, s1.hMm),
    [s1.f0Ghz, s1.epsR, s1.hMm],
  );
  const s4QSnap = useMemo(
    () => computeQBudget(s4.f0Ghz * 1e9, s4.epsR, s4.hMm, s4.tand, s4.sigma),
    [s4],
  );
  const s7AipSnap = useMemo(
    () => aipArrayAnalysis({ fGhz: s7.aipBandGhz, nPerSide: s7.aipN, scanDeg: s7.aipScanDeg }),
    [s7.aipBandGhz, s7.aipN, s7.aipScanDeg],
  );

  // Three-question contract completion
  const q1Done = Boolean(masteredSections['7.1']);
  const q2Done = g1Passed || g2Passed || Boolean(masteredSections['7.2']) || Boolean(masteredSections['7.3']) || Boolean(masteredSections['7.4']);
  const q3Done = g3Passed || Boolean(masteredSections['7.5']) || Boolean(masteredSections['7.6']);

  return (
    <MathProse>
    <div id="top">
      {/* ---------- Sticky Topbar ---------- */}
      <header className="topbar">
        <a
          href="#top"
          className="book"
          style={{ textDecoration: 'none' }}
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <b>天线与电波传播</b>
        </a>

        <ChapterNavControl currentChapter={7} />

        <span className="where num">
          {activeSecMeta.num} {activeSecMeta.shortTitle}
        </span>
        <span className="sp" />

        <nav className="lines" aria-label="第 7 章三条主线">
          <span className={activeLine === 'radiate' ? 'on' : ''} data-l="radiate">
            <i />
            辐射
          </span>
          <span className={activeLine === 'tune' ? 'on' : ''} data-l="tune">
            <i />
            调谐
          </span>
          <span className={activeLine === 'tradeoff' ? 'on' : ''} data-l="tradeoff">
            <i />
            突破
          </span>
        </nav>

        <div className="capsule" title="交互预测与随堂自测完成进度">
          <b>进度</b>
          预测 {progress.passedGates.length}/3 · 自测 {progress.completedChecks.length}/{CH07_MICRO_CHECKS.length}
        </div>

        <button
          type="button"
          className="ibtn sm"
          onClick={() => setKernelOpen(true)}
          title="查看底层平面天线计算引擎与标准数值基准实时核验"
        >
          <Cpu size={13} />
          基准校验
        </button>

        <button
          type="button"
          className="ibtn sq"
          aria-label={theme === 'light' ? '切换到深色模式' : '切换到浅色纸面模式'}
          title={theme === 'light' ? '深色模式' : '浅色纸面模式'}
          onClick={onToggleTheme}
        >
          {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
        </button>
      </header>

      {/* ---------- Left Causal-Chain Tick Rail ---------- */}
      <nav className="rail" aria-label="第 7 章因果导轨">
        {CH07_SECTIONS.map((s) => {
          const isOn = activeSec === s.num;
          const isDone = visitedSecs.has(s.num) && !isOn;
          return (
            <a
              key={s.id}
              href={`#sec-${s.num}`}
              data-l={s.mainline ?? 'radiate'}
              className={`${isOn ? 'on' : ''}${isDone ? ' done' : ''}`}
              onClick={(e) => {
                e.preventDefault();
                scrollToEl(`sec-${s.num}`);
              }}
            >
              <i />
              <span>
                {s.num} {s.shortTitle}
              </span>
            </a>
          );
        })}
      </nav>

      {/* ---------- S0 Full-Bleed Hero ---------- */}
      <div id="sec-hero">
        <section className="hero-ch01" aria-label="第 7 章开篇英雄交互：智能手机内部平面天线">
          <div className="hero-ch01-inner">
            <div className="eb">
              <span className="num">CH 07</span>
              <span>《天线与电波传播》交互式数字教材</span>
              <span style={{ opacity: 0.4 }}>·</span>
              <span className="fwd-tag">辐射 · 调谐 · 突破 · 约 45 分钟</span>
            </div>

            <h1>缝隙天线和微带天线：从磁流元单缝到平面微带</h1>
            <p className="subtitle-serif">
              前面几章以<strong>电流元 J</strong> 为主角，本章步入<strong>磁流元 M_s</strong> 天线的世界：先从磁流元最典型的代表——<strong>金属单缝与波导宽边纵缝阵</strong>讲起，再揭开悬念：冰冷的金属波导缝隙怎么会和 PCB 上一块薄铜箔扯上关系？进而层层剖析<strong>微带等效双缝</strong>、腔模驻波、<b>R_edge cos²(πx₀/L)</b> 馈电匹配、<b>Q</b> 值权衡与现代终端落地。
            </p>

            <div className="row" style={{ gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
              <button
                type="button"
                className="ibtn pri"
                onClick={() => scrollToEl('sec-7.1')}
              >
                进入 7.1 磁流元与波导缝隙阵 <ArrowRight size={14} />
              </button>
              <button
                type="button"
                className="ibtn"
                onClick={() => scrollToEl('sec-7.W')}
              >
                直达 7.W 电路板综合设计实验
              </button>
            </div>

            <ChapterHeroStage
              stageId="ch07"
              legacyLabel="2D 手机叠层拆解"
              legacyView={
                <S0PhoneExplode
                  mode="hero"
                  onJumpToSection={(sec) => scrollToEl(`sec-${sec}`)}
                />
              }
            />
          </div>
        </section>
      </div>

      {/* ---------- Main Textbook Sections ---------- */}
      <main>
        {/* ================= 7.0 开篇：从电流元到磁流元与三问契约 ================= */}
        <section className="sec" id="sec-7.0">
          <div className="eyebrow">
            <span className="n">7.0</span>
            <span className="ln" data-l="radiate">
              全章问题契约 · 从电流元到磁流元
            </span>
            <span>约 2 分钟 · 为什么缝隙和微带是一家人？</span>
          </div>
          <h2>开篇：从电流元到磁流元——波导缝隙怎么和微带天线扯上了关系？</h2>
          <p className="prose">
            回顾前面几章：第 2 章赫兹偶极子、第 4 章对称振子与八木天线、第 5 章振子相控阵，本质上都是<strong>电流元 <Formula tex="\mathbf{J}" /></strong> 驱动的辐射器；第 6 章的惠更斯等效原理又为我们打开了一扇新大门——口面上的切向电场可以等价为<strong>面磁流 <Formula tex="\mathbf{M}_{\mathrm{s}} = -\hat{\mathbf{n}}\times\mathbf{E}_{\mathrm{a}}" /></strong>。进入第 7 章，主角正式从电流元交棒给<strong>磁流元</strong>，而磁流元在工程中最典型的代表，就是<strong>缝隙（Slot）</strong>。
          </p>
          <p className="prose">
            沿着“磁流元缝隙”这条主根，现代射频工程长出了两大枝繁叶茂的天线家族：一支是直接刻在金属壁上的<strong>波导缝隙天线</strong>（用于远洋雷达、机载平板阵与高速飞行器共形蒙皮），另一支则是印在电路板上的<strong>微带贴片天线</strong>（遍布汽车 77 GHz 雷达、北斗接收机与智能手机）。你也许立刻会好奇：<strong>波导壁上实实在在铣出来的金属缝隙，怎么会和贴在 PCB 上的一块实心铜箔扯上关系？</strong>带着这个悬念，我们先立下全章三个核心问题：
          </p>

          {/* Visual 2-Branch Magnetic Current Map */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 12,
              margin: '14px 0 16px',
            }}
          >
            <div
              style={{
                padding: '12px 15px',
                borderRadius: 6,
                border: '1px solid var(--c-rule2)',
                borderLeft: '3.5px solid var(--c-beam)',
                background: 'var(--c-sunk)',
              }}
            >
              <div style={{ fontSize: 12, fontFamily: 'var(--f-mono)', color: 'var(--c-beam)', fontWeight: 600, marginBottom: 4 }}>
                支脉 ① · 显性磁流缝（§7.1）
              </div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 4 }}>
                单缝巴比涅互补与波导缝隙阵
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.65, color: 'var(--c-ink2)' }}>
                在金属导电屏或矩形波导壁上直接切开窄缝，截断壁电流形成显性磁流元 <Formula tex="\mathbf{M}_{\mathrm{s}}" />；全金属无介质损耗、耐千瓦级雷达脉冲。
              </div>
            </div>
            <div
              style={{
                padding: '12px 15px',
                borderRadius: 6,
                border: '1px solid var(--c-rule2)',
                borderLeft: '3.5px solid var(--c-efield)',
                background: 'var(--c-sunk)',
              }}
            >
              <div style={{ fontSize: 12, fontFamily: 'var(--f-mono)', color: 'var(--c-efield)', fontWeight: 600, marginBottom: 4 }}>
                支脉 ② · 隐性等效缝（§7.2 – §7.6）
              </div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 4 }}>
                微带贴片（等效双缝）与现代终端落地
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.65, color: 'var(--c-ink2)' }}>
                把金属腔压扁成薄介质 PCB 贴片——虽未开孔，两端边缘场却等效为<strong>两条同向磁流缝</strong>！随后一路演进至宽带、圆极化、手机边框断缝 IFA/PIFA 与毫米波 AiP。
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 12,
              marginTop: 14,
            }}
          >
            {[
              {
                num: '问题 ① · 磁流元与缝隙主线',
                done: q1Done,
                q: '金属导电壁上切出的窄缝为何与半波振子严格对偶？波导宽边纵缝阵如何靠“交替偏置 ±xₙ”同时解决反相补偿与低副瓣加权？',
                sec: '7.1',
              },
              {
                num: '问题 ② · 从缝隙到微带机理',
                done: q2Done,
                q: '波导缝隙怎么会和 PCB 微带铜箔扯上关系？贴片等效出的“双磁流缝”与薄腔模为何带来 321 Ω 高阻抗和仅百分之一二的窄带宽？',
                sec: '7.2',
              },
              {
                num: '问题 ③ · 微带突破与终端落地',
                done: q3Done,
                q: '面对宽带、圆极化、小型化与手机超窄净空，微带与边框断缝如何通过切角微扰、口径开缝耦合、倒 F 短路与毫米波 AiP 实现落地？',
                sec: '7.5',
              },
            ].map((item) => (
              <button
                key={item.num}
                type="button"
                onClick={() => scrollToEl(`sec-${item.sec}`)}
                style={{
                  textAlign: 'left',
                  padding: '12px 14px',
                  borderRadius: 6,
                  cursor: 'pointer',
                  border: `1.5px solid ${item.done ? 'var(--c-ok)' : 'var(--c-rule)'}`,
                  background: item.done
                    ? 'color-mix(in srgb, var(--c-ok) 8%, var(--c-panel))'
                    : 'var(--c-panel)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span className="num" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--c-ink2)' }}>
                    {item.num}
                  </span>
                  {item.done && <CheckCircle2 size={14} color="var(--c-ok)" />}
                </div>
                <div style={{ fontSize: 13.5, lineHeight: 1.6, color: 'var(--c-ink)' }}>{item.q}</div>
              </button>
            ))}
          </div>
        </section>

        {/* ================= 7.1 缝隙天线：磁流元、巴比涅互补与波导宽边纵缝阵 ================= */}
        <section className="sec" id="sec-7.1">
          <div className="eyebrow">
            <span className="n">7.1</span>
            <span className="ln" data-l="radiate">
              辐射主线 · 磁流元的显性代表：单缝与波导纵缝阵
            </span>
            <span>约 10 分钟 · LO1 · 巴比涅互补 × 壁电流开缝 × 色散频扫</span>
          </div>
          <h2>缝隙天线：磁流元、巴比涅互补与波导宽边纵缝阵</h2>

          <h3 style={{ marginTop: 18 }}>7.1.1 磁流元与巴比涅—布克互补原理：把偶极子“反相刻进金属板”</h3>
          <p className="prose">
            第 4 章我们把一根长度 <Formula tex="\lambda/2" /> 的金属细导线放在空气中，通以高频电流 <Formula tex="\mathbf{J}" />，得到了半波对称振子（输入电阻 <Formula tex="Z_{\mathrm{d}} \approx 73.08\ \Omega" />）。现在做一个大胆的几何互补操作：取一块无限大理想导电薄金属板，在正中央掏出一道尺寸完全相同的 <Formula tex="\lambda/2" /> 窄长缝隙，并在缝口中点跨接馈源施加横向电场 <Formula tex="\mathbf{E}_{\mathrm{a}}" />。由第 6 章惠更斯等效原理，缝口切向电场等效为沿缝长方向流动的<strong>面磁流元 <Formula tex="\mathbf{M}_{\mathrm{s}} = -2\hat{\mathbf{n}}\times\mathbf{E}_{\mathrm{a}}" /></strong>——这就是<strong>缝隙天线（Slot Antenna）</strong>，也是电磁学里磁流元辐射最直接、最纯粹的物理载体。
          </p>
          <p className="prose">
            <strong>巴比涅—布克（Babinet–Booker）电磁对偶原理</strong>证明了这道窄缝与互补金属振子之间令人惊叹的严格对称性：二者远场方向图形状完全相同，但电场 <Formula tex="\mathbf{E}" /> 与磁场 <Formula tex="\mathbf{H}" /> 严格互换（即竖直放置的窄缝辐射<strong>水平极化</strong>波，与竖直偶极子正交 <span className="num">90°</span>），且输入阻抗满足精确的倒数关系 <Formula tex="Z_{\mathrm{slot}} Z_{\mathrm{d}} = \eta_0^2 / 4" />。代入自由空间波阻抗 <Formula tex="\eta_0 = 376.73\ \Omega" /> 与半波振子 <Formula tex="Z_{\mathrm{d}} = 73.08\ \Omega" />，立得自由空间双侧辐射半波单缝的谐振输入电阻高达 <b className="num">485.5 Ω</b>；若背面加上金属谐振背腔（或开在波导壁上仅向单侧半空间辐射），辐射功率减半、等效输入电阻还将再翻一倍！
          </p>

          {/* Editorial SVG: Electric Dipole (J) <-> Babinet Complementary Slot (Ms) */}
          <div className="sb" style={{ margin: '18px 0' }}>
            <div className="sb-head">
              <span className="sb-id">电磁对偶</span>
              <span className="sb-title">巴比涅—布克互补原理：电流元（半波振子 J）⇄ 磁流元（导电屏半波窄缝 M_s）</span>
              <span className="sp" />
              <span className="model-badge schematic">示意 · 电磁对偶</span>
            </div>
            <div style={{ padding: 14 }}>
              <svg
                viewBox="0 0 720 190"
                style={{
                  width: '100%',
                  height: 'auto',
                  display: 'block',
                  background: 'var(--c-sunk)',
                  borderRadius: 6,
                  border: '1px solid var(--c-rule)',
                }}
                role="img"
                aria-label="巴比涅互补原理示意图：左侧为竖直半波金属偶极子电流元，右侧为金属导电屏上竖直半波窄缝磁流元，二者极化正交且阻抗之积等于自由空间波阻抗平方的四分之一"
              >
                <defs>
                  <marker id="arr-slot-j" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
                    <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--c-current)" />
                  </marker>
                  <marker id="arr-slot-m" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
                    <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--c-beam)" />
                  </marker>
                  <marker id="arr-slot-e" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                    <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--c-efield)" />
                  </marker>
                </defs>

                {/* Left panel: Half-wave Dipole (Electric Current J) */}
                <g transform="translate(24, 16)">
                  <rect x={0} y={0} width={270} height={158} rx={6} fill="var(--c-panel)" stroke="var(--c-rule)" />
                  <text x={135} y={20} textAnchor="middle" fontSize={12} fill="var(--c-ink)" fontWeight={600}>
                    ① 电流元代表：半波对称振子（Ch 4）
                  </text>
                  {/* Vertical dipole arms */}
                  <rect x={129} y={36} width={12} height={42} rx={2} fill="var(--c-geom)" stroke="var(--c-ink)" strokeWidth={1.1} />
                  <rect x={129} y={84} width={12} height={42} rx={2} fill="var(--c-geom)" stroke="var(--c-ink)" strokeWidth={1.1} />
                  {/* Feed gap */}
                  <circle cx={135} cy={81} r={3} fill="var(--c-amp)" />
                  {/* Current J arrows */}
                  <line x1={116} y1={118} x2={116} y2={44} stroke="var(--c-current)" strokeWidth={2.2} markerEnd="url(#arr-slot-j)" />
                  <text x={106} y={84} textAnchor="end" fontSize={11} fill="var(--c-current)" fontFamily="var(--f-mono)" fontWeight={600}>
                    电流 J
                  </text>
                  {/* Vertical E polarization arrow */}
                  <line x1={164} y1={110} x2={164} y2={52} stroke="var(--c-efield)" strokeWidth={2} strokeDasharray="3 2" markerEnd="url(#arr-slot-e)" />
                  <text x={172} y={76} fontSize={10.5} fill="var(--c-efield)" fontFamily="var(--f-mono)">
                    E 竖直极化
                  </text>
                  <text x={172} y={92} fontSize={10.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                    H 水平环绕
                  </text>
                  <text x={135} y={146} textAnchor="middle" fontSize={11} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                    L = λ/2 · Z_d ≈ 73.08 Ω
                  </text>
                </g>

                {/* Center duality badge */}
                <g transform="translate(302, 54)">
                  <rect x={4} y={10} width={108} height={62} rx={6} fill="color-mix(in srgb, var(--c-beam) 10%, var(--c-panel))" stroke="var(--c-beam)" strokeWidth={1.2} />
                  <text x={58} y={31} textAnchor="middle" fontSize={11.5} fill="var(--c-beam)" fontWeight={600}>
                    巴比涅对偶
                  </text>
                  <text x={58} y={48} textAnchor="middle" fontSize={10.5} fill="var(--c-ink)" fontFamily="var(--f-mono)">
                    E ⇄ H 互换
                  </text>
                  <text x={58} y={64} textAnchor="middle" fontSize={10.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                    Z_s·Z_d = η₀²/4
                  </text>
                </g>

                {/* Right panel: Complementary Half-wave Slot (Magnetic Current Ms) */}
                <g transform="translate(426, 16)">
                  <rect x={0} y={0} width={270} height={158} rx={6} fill="var(--c-panel)" stroke="var(--c-rule)" />
                  <text x={135} y={20} textAnchor="middle" fontSize={12} fill="var(--c-ink)" fontWeight={600}>
                    ② 磁流元代表：导电屏半波窄缝（Ch 7）
                  </text>
                  {/* Metal conducting sheet */}
                  <rect x={54} y={32} width={162} height={98} rx={3} fill="color-mix(in srgb, var(--c-geom) 24%, var(--c-sunk))" stroke="var(--c-ink)" strokeWidth={1.2} />
                  {/* Cut-out slot */}
                  <rect x={129} y={38} width={12} height={86} rx={2} fill="var(--c-panel)" stroke="var(--c-beam)" strokeWidth={1.5} />
                  {/* Transverse aperture E_a arrows across slot */}
                  {[54, 70, 86, 102].map((y) => (
                    <line key={y} x1={129} y1={y} x2={141} y2={y} stroke="var(--c-efield)" strokeWidth={1.5} markerEnd="url(#arr-slot-e)" />
                  ))}
                  {/* Magnetic current M_s arrow along slot */}
                  <line x1={115} y1={118} x2={115} y2={44} stroke="var(--c-beam)" strokeWidth={2.2} markerEnd="url(#arr-slot-m)" />
                  <text x={106} y={84} textAnchor="end" fontSize={11} fill="var(--c-beam)" fontFamily="var(--f-mono)" fontWeight={600}>
                    磁流 M_s
                  </text>
                  {/* Horizontal E polarization indicator */}
                  <line x1={154} y1={72} x2={206} y2={72} stroke="var(--c-efield)" strokeWidth={2} strokeDasharray="3 2" markerEnd="url(#arr-slot-e)" />
                  <text x={156} y={64} fontSize={10.5} fill="var(--c-efield)" fontFamily="var(--f-mono)">
                    E 水平极化
                  </text>
                  <text x={156} y={92} fontSize={10.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                    正交 90°!
                  </text>
                  <text x={135} y={146} textAnchor="middle" fontSize={11} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                    L = λ/2 · Z_slot ≈ 485.5 Ω
                  </text>
                </g>
              </svg>
            </div>
          </div>

          <h3 style={{ marginTop: 24 }}>7.1.2 矩形波导 <Formula tex="\mathrm{TE}_{10}" /> 壁电流与三类波导开缝法则</h3>
          <p className="prose">
            在 X / Ku / Ka 波段高功率雷达与卫星载荷中，单条缝隙增益有限，而用同轴线或微带线去给几十上百条缝隙做并馈功分网络，介质插损和功率击穿会立刻成为灾难。微波工程师想出了一个绝妙的一体化方案：<strong>直接把空心矩形金属波导既当低损耗馈电干线、又当辐射阵列骨架——在波导金属壁上直接铣出一排缝隙！</strong>
          </p>
          <p className="prose">
            但波导壁不是哪里都能乱开缝的。缝隙辐射的铁律是：<strong>只有切开（截断）波导内壁表面电流的缝隙，才能在缝口两岸激起电压差并对外辐射；若缝隙顺着电流线平行切开，电流绕都不必绕，缝隙完全“哑火”！</strong>对于矩形波导主模 <Formula tex="\mathrm{TE}_{10}" />，宽壁上的横向电流满足 <Formula tex="J_x(x) \propto \sin(\pi x/a)" />（正中轴线 <Formula tex="x=0" /> 处严格为零，靠近两侧壁最大），纵向电流满足 <Formula tex="J_z(x) \propto \cos(\pi x/a)" />。由此衍生出工程中最经典的三类波导缝隙构型：
          </p>

          {/* Engineering Comparison Table: 3 Waveguide Slot Types */}
          <div className="card" style={{ margin: '16px 0 20px' }}>
            <div className="card-h">
              <span className="tag">开缝选位法则</span>
              <span>矩形波导 <Formula tex="\mathrm{TE}_{10}" /> 模三种经典缝隙构型对比</span>
            </div>
            <div className="card-b" style={{ overflowX: 'auto' }}>
              <table className="cmp">
                <thead>
                  <tr>
                    <th>波导缝隙类型</th>
                    <th>截断的壁电流分量</th>
                    <th>等效电路与耦合调节</th>
                    <th>辐射极化与交叉极化</th>
                    <th>典型工程场景</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>宽边偏置纵缝（最常用）</strong></td>
                    <td>截断宽壁横向电流 <Formula tex="J_x \propto \sin(\pi x/a)" /></td>
                    <td>并联电导 <Formula tex="g_n \propto \sin^2(\pi x_n/a)" />，靠偏心距 <Formula tex="|x_n|" /> 精确调幅</td>
                    <td>高纯度垂直于波导轴线的线极化，交叉极化极低</td>
                    <td>船用 X 波段旋转导航雷达、机载平板缝隙火控雷达</td>
                  </tr>
                  <tr>
                    <td><strong>宽边中心斜缝</strong></td>
                    <td>位于中轴线、以倾角 <Formula tex="\theta_t" /> 截断纵向电流 <Formula tex="J_z" /></td>
                    <td>串联电阻 <Formula tex="r_n \propto \sin^2\theta_t" />，靠旋转倾角 <Formula tex="\pm\theta_t" /> 调幅反相</td>
                    <td>平行于波导轴线的线极化，但倾斜角会引入明显交叉极化</td>
                    <td>需要沿轴向极化的紧凑一维缝隙线阵</td>
                  </tr>
                  <tr>
                    <td><strong>窄边斜缝</strong></td>
                    <td>截断窄壁竖直电流 <Formula tex="J_y" />（需适当切入宽边保谐振长）</td>
                    <td>并联电导 <Formula tex="g_n \propto \sin^2\theta_t" />，相邻缝以 <Formula tex="\pm\theta_t" /> 交替倾斜</td>
                    <td>极化沿波导轴向，易产生倾斜角引起的副瓣与交叉极化</td>
                    <td>低风阻细长线阵、早期船用雷达扁条阵</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <h3 style={{ marginTop: 24 }}>7.1.3 交替偏置、Stegen 泰勒加权、驻波阵 vs 行波阵与色散频扫</h3>
          <p className="prose">
            在最经典的<strong>宽边偏置纵缝阵</strong>里，所有精妙设计环环相扣：由于波导内导行波以波导波长 <Formula tex="\lambda_{\mathrm{g}} = \lambda_0 / \sqrt{1-(f_c/f)^2} > \lambda_0" /> 传输，沿轴向每隔 <Formula tex="d = \lambda_{\mathrm{g}0}/2" />（WR-90 @ 10 GHz 为 <span className="num">19.85 mm</span>）开一道缝时，相邻两缝处的波导内场本已反相 <span className="num">180°</span>；工程师顺势把纵缝绕宽壁中轴线<strong>左右交替偏置（<Formula tex="+x_1, -x_2, +x_3, \dots" />）</strong>，利用中轴两侧横向壁电流方向相反的天然对称性再翻转 <span className="num">180°</span>，负负得正实现全阵同相边射！同时按 Stegen 归一化电导公式 <Formula tex="g_n \propto \sin^2(\pi x_n/a)" />，让两端缝隙贴近中轴、中间缝隙远离中轴，便无需任何衰减器或功分网，直接雕琢出 <span className="num">−30 dB</span> 以下的泰勒低副瓣！
          </p>
          <p className="prose">
            按波导末端边界不同，纵缝阵又分为两类工程体制：<strong>驻波阵（谐振阵）</strong>在末缝外 <Formula tex="\lambda_{\mathrm{g}}/4" /> 处封死金属短路板，所有缝并联满足 <Formula tex="\sum g_n = 1" />，能实现精准垂直边射与超过 <span className="num">85%</span> 的超高辐射效率，代价是相对带宽仅约 <span className="num">2%–5%</span>；<strong>行波阵（非谐振阵）</strong>则在末端接吸收匹配负载并令缝距略偏离 <Formula tex="\lambda_{\mathrm{g}}/2" /> 以避免各缝反射同相叠加，带宽更宽且主波束略微偏斜，非常适合利用波导强烈色散实现<strong>频率扫描（Beam Squint）</strong>——只需改变发射机频率，无需移相器即可让雷达波束自动偏转。
          </p>

          <DerivationTheater
            spec={CH07_DERIVATIONS.D1}
            onCheckpointPass={() => handlePassDeriv('D1')}
            onSyncSandbox={handleSyncSandbox}
          />

          {/* 实物与应用场景图版：图 7.A / 图 7.B WR-90 波导宽边纵缝阵 */}
          <div className="wide" style={{ marginTop: 20 }}>
            <AntennaShowcasePlate antennaId="slotted-waveguide" />
          </div>

          {/* WR-90 Slot Waveguide Interactive Simulator */}
          <div className="wide" style={{ marginTop: 18 }}>
            <S8SlotWaveguide sandboxId="S8" badgeLabel="S0 · 缝隙阵" state={s8} onChange={handleS8Change} />
          </div>

          <div style={{ marginTop: 16 }}>
            <MisconceptionCard
              item={CH07_MISCONCEPTIONS.find((m) => m.id === 'M10')!}
              onTryPreset={handleSyncSandbox}
            />
          </div>

          <MicroCheckGroup
            section="7.1"
            checks={CH07_MICRO_CHECKS.filter((c) => c.section === '7.1')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />

          {/* Curiosity Transition Bridge: Waveguide Slot -> Microstrip Patch */}
          <div
            style={{
              marginTop: 24,
              padding: '16px 18px',
              borderRadius: 8,
              border: '1.5px solid var(--c-efield)',
              background: 'color-mix(in srgb, var(--c-efield) 6%, var(--c-panel))',
            }}
          >
            <div style={{ fontSize: 12, fontFamily: 'var(--f-mono)', color: 'var(--c-efield)', fontWeight: 700, marginBottom: 6 }}>
              悬念转折 · 从显性金属缝到隐性等效缝
            </div>
            <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 6 }}>
              波导缝隙阵这么强，为什么手机和汽车防撞雷达里装的却是“微带贴片”？它们之间到底藏着什么秘密联系？
            </div>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.75, color: 'var(--c-ink2)' }}>
              波导缝隙阵全金属空腔、效率高达 85%+、能扛千瓦脉冲功率，却厚重刚硬、加工昂贵，既塞不进 1 厘米厚的手机，也做不成几十元一块的批量车载 PCB 雷达。现在做一次思想实验：把这根空心金属波导沿高度<strong>压扁到仅 1.6 mm</strong>、中间填上电路板介质，再把顶壁裁成一块长度约半介质波长的矩形铜箔——表面既没打孔也没铣缝。<strong>它凭什么还能向外辐射？</strong>进入下一节，你会看到惊人的真相：这块实心铜贴片的两端边缘场，恰好等效成<strong>两条同相的磁流缝隙</strong>！
            </p>
          </div>
        </section>

        {/* ================= 7.2 悬念揭晓：微带贴片作为“等效双缝”与传输线模型 ================= */}
        <section className="sec" id="sec-7.2">
          <div className="eyebrow">
            <span className="n">7.2</span>
            <span className="ln" data-l="radiate">
              辐射主线 · 从单缝到等效双缝：微带贴片与传输线模型
            </span>
            <span>约 9 分钟 · LO1 / LO2</span>
          </div>
          <h2>从缝隙到微带：贴片等效双缝与传输线模型</h2>
          <p className="prose">
            悬念揭晓！一块最经典的矩形微带贴片天线只有三层“三明治”结构：底面是整片铜箔地板（<Formula tex="z=0" />），中间是厚度仅 <Formula tex="h\ll\lambda_0" /> 的介质基片（介电常数 <Formula tex="\varepsilon_r" />），顶面蚀刻出一块长 <Formula tex="L" />、宽 <Formula tex="W" /> 的矩形铜贴片（<Formula tex="z=h" />）。虽然铜箔表面一片完整，但当它工作在半波谐振状态时，贴片下方受束缚的电磁场从左右两端开口向外鼓出强烈的<strong>边缘场</strong>——这些边缘场在空气侧等价为<strong>两道相距 <Formula tex="L_{\mathrm{eff}}" />、极化完全同向的面磁流辐射缝</strong>！
          </p>

          {/* Unified Comparison Table: Waveguide Single-Slot Array vs Microstrip Dual-Slot Patch */}
          <div className="card" style={{ margin: '16px 0 20px' }}>
            <div className="card-h">
              <span className="tag">磁流元双子星</span>
              <span>波导缝隙阵（显性单缝阵）vs 微带贴片天线（介质腔等效双缝）</span>
            </div>
            <div className="card-b" style={{ overflowX: 'auto' }}>
              <table className="cmp">
                <thead>
                  <tr>
                    <th>对比维度</th>
                    <th>单缝 / 波导宽边纵缝阵（§7.1）</th>
                    <th>微带贴片天线（§7.2–7.3）</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>磁流元实现形态</strong></td>
                    <td>导电屏或波导壁上实切出的<strong>显性物理缝隙</strong>（单缝与偶极子巴比涅互补）</td>
                    <td>薄介质谐振腔两端边缘场形成的<strong>隐性等效双缝</strong>（两道同相磁流缝组成二元边射阵）</td>
                  </tr>
                  <tr>
                    <td><strong>激励与馈电方式</strong></td>
                    <td>矩形波导 <Formula tex="\mathrm{TE}_{10}" /> 壁电流截断（<Formula tex="g_n \propto \sin^2(\pi x_n/a)" />）或背腔馈电</td>
                    <td>微带线内嵌、同轴探针、邻近耦合，或<strong>地板开缝口径耦合</strong>（§7.4）</td>
                  </tr>
                  <tr>
                    <td><strong>效率、带宽与功率</strong></td>
                    <td>全金属空腔无介质损耗（效率常 &gt; 85%，千瓦级脉冲功率，驻波阵带宽 2–5%）</td>
                    <td>受介质 <Formula tex="\tan\delta" /> 与薄腔高 <Formula tex="Q" /> 制约（单层带宽 1–3%，效率 45–92%，瓦级）</td>
                  </tr>
                  <tr>
                    <td><strong>典型工程落地</strong></td>
                    <td>远洋船舶 X 波段导航雷达、机载平板火控雷达、高速飞行器共形蒙皮</td>
                    <td>车载 77 GHz 串馈防撞雷达、GNSS 陶瓷贴片、手机边框 IFA/PIFA、5G 毫米波 AiP</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <p className="prose">
            先从毫米尺度建立对微带贴片“三明治”结构的真实手感，拖动下方叠层模型的滑块，把这三层结构拉开看清楚：
          </p>

          <div className="sb" style={{ margin: '18px 0' }}>
            <div className="sb-head">
              <span className="sb-id">结构剖析</span>
              <span className="sb-title">标准 2.45 GHz FR-4 微带贴片三明治叠层（默认尺寸：W = 37.23 mm，L = 28.81 mm，h = 1.60 mm）</span>
              <span className="sp" />
              <span className="model-badge">毫米实尺参考</span>
            </div>
            <div style={{ padding: 14, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16, alignItems: 'center' }}>
              <StackupScene WMm={37.23} LMm={28.81} hMm={1.6} epsR={4.4} feedType="probe" x0Mm={10.69} />
              <div style={{ fontSize: 13.5, lineHeight: 1.75, color: 'var(--c-ink2)' }}>
                <p style={{ margin: '0 0 8px' }}>
                  <strong style={{ color: 'var(--c-ink)' }}>第一步先有毫米手感：</strong>
                  在 2.45 GHz（Wi-Fi / 蓝牙频段），自由空间波长 <Formula tex="\lambda_0 = 122.4\ \mathrm{mm}" />，半波长超过 6 厘米。但印在常见 FR-4 电路板（<Formula tex="\varepsilon_r = 4.4,\ h = 1.6\ \mathrm{mm}" />）上时，贴片长度只需要 <b className="num">28.81 mm</b>——只比一枚直径 25 mm 的一元硬币略长一点！
                </p>
                <p style={{ margin: 0 }}>
                  全章微带仿真实验均以该 <strong>2.45 GHz FR-4 微带贴片（37.23 × 28.81 × 1.60 mm）</strong> 为默认参考算例，可将每一个抽象电磁量都落实到真实电路板的毫米尺度上。
                </p>
              </div>
            </div>
          </div>

          <p className="prose">
            在工程产品中，单一微带贴片常常沿中心微带线串联成列、再按不等规模排布收发子阵：例如智能汽车前向防撞雷达工作于 <span className="num">77 GHz</span>（<Formula tex="\lambda_0 \approx 3.9\ \mathrm{mm}" />），在低损耗 PTFE/陶瓷基板上印制宽度锥削的串馈贴片列阵，并通过 <span className="num">3</span> 发 <span className="num">4</span> 收（<Formula tex="N_{\mathrm{T}}=3,\ N_{\mathrm{R}}=4" />）的 MIMO 布局合成 <Formula tex="N_{\mathrm{virt}} = N_{\mathrm{T}} N_{\mathrm{R}} = 12" /> 元等效虚拟孔径，既压低副瓣又成倍提升水平角分辨率。
          </p>

          <AntennaShowcasePlate antennaId="microstrip-patch" />

          <DerivationTheater
            spec={CH07_DERIVATIONS.D2}
            onCheckpointPass={() => handlePassDeriv('D2')}
            onSyncSandbox={handleSyncSandbox}
          />

          <div id="sb-S1" style={{ marginTop: 22 }}>
            <S1PatchDesigner
              state={s1}
              onChange={setS1}
              g1Passed={g1Passed}
              onGateG1Pass={() => markGatePassed('G1')}
            />
          </div>

          <GateCard
            id="G1"
            title="先猜再看——2.45 GHz FR-4 贴片到底有多长？"
            task="在上方 S1 仿真实验的「G1 尺寸预测模式」中，先拖动猜想标尺写下你直觉中的贴片长度 L，再点击「揭晓真实尺寸」，对比三种常见估算误差（61.18 mm / 29.17 mm / 30.29 mm）与真值 28.81 mm 的差距。"
            passed={g1Passed}
            statusChips={[
              { label: `基准 f₀ = 2.45 GHz · FR-4 (εr=4.4)`, ok: true },
              { label: g1Passed ? '已揭晓并对照三重误差 ✓' : '待在 S1 完成“先猜再揭晓”', ok: g1Passed },
            ]}
            hintText="在 S1 左上角点击「先猜再揭晓」按钮，滑出你的直觉长度再揭晓。"
            passMessage="你已经建立了微带贴片的毫米手感：介质缩短与两端 2ΔL 边缘延伸共同把 61.18 mm 的自由空间半波长压缩到了 28.81 mm。"
            extraAction={{ label: '回到 S1 试试其他板材', onClick: () => scrollToEl('sb-S1') }}
          />

          <h3 style={{ marginTop: 28 }}>为什么一块紧贴地板的铜片能等效成“两道同向缝隙”并向正上方辐射？</h3>
          <p className="prose">
            把贴片当成一段宽度为 <Formula tex="W" />、长度约半波长的开路微带传输线。谐振时，贴片下方竖直电场 <Formula tex="E_z" /> 在左端（<Formula tex="x=0" />）与右端（<Formula tex="x=L" />）正好反向（一正一负），但在贴片两端边缘向外鼓出的<strong>边缘场（fringing fields）</strong>里，两端水平分量 <Formula tex="E_x" /> 却指向同一个方向——就像在地板上同时切开了 7.1 节里的<strong>两道完全同相的磁流缝隙</strong>！
          </p>

          {/* Conceptual Side-View Fringing Field Diagram — ONLY place curved field lines are allowed (Iron Rule #4: explicit 示意 badge) */}
          <div className="sb" style={{ margin: '16px 0' }}>
            <div className="sb-head">
              <span className="sb-id">物理机制侧视图</span>
              <span className="sb-title">两端边缘场的竖直分量反向相消、水平分量同向相加 → 等效为两条同向磁流缝</span>
              <span className="sp" />
              <span className="model-badge schematic">示意 · 边缘场概念图</span>
            </div>
            <div style={{ padding: 14 }}>
              <svg
                viewBox="0 0 720 205"
                style={{
                  width: '100%',
                  height: 'auto',
                  display: 'block',
                  background: 'var(--c-sunk)',
                  borderRadius: 6,
                  border: '1px solid var(--c-rule)',
                }}
                role="img"
                aria-label="微带贴片侧视边缘场示意图：贴片内部竖直电场两端反向，但两端鼓出的水平边缘场同向叠加"
              >
                <defs>
                  <marker id="arr-e" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
                    <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--c-efield)" />
                  </marker>
                  <marker id="arr-ex" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                    <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--c-beam)" />
                  </marker>
                </defs>

                {/* Substrate */}
                <rect x={40} y={115} width={640} height={46} fill="var(--c-medium-3)" fillOpacity={0.62} stroke="var(--c-rule2)" />
                {/* Ground plane */}
                <line x1={32} y1={161} x2={688} y2={161} stroke="var(--c-ink)" strokeWidth={4} />
                <text x={54} y={178} fontSize={11} fill="var(--c-ink2)" fontFamily="var(--f-mono)">地板 z = 0</text>
                <text x={668} y={142} textAnchor="end" fontSize={11} fill="var(--c-ink2)" fontFamily="var(--f-mono)">基片 εr, 厚 h</text>

                {/* Copper Patch */}
                <rect x={165} y={108} width={390} height={7} fill="var(--c-geom)" stroke="var(--c-ink)" strokeWidth={1.2} />
                <text x={360} y={98} textAnchor="middle" fontSize={11.5} fill="var(--c-ink)" fontFamily="var(--f-mono)" fontWeight={600}>
                  贴片长度 L（正中间 x = L/2 为电压零点 E_z = 0）
                </text>

                {/* Internal vertical Ez arrows: left half pointing UP (+), right half pointing DOWN (-) */}
                {[188, 224, 266, 312].map((x, idx) => {
                  const len = 32 - idx * 6;
                  return (
                    <line
                      key={`l-${x}`}
                      x1={x}
                      y1={156}
                      x2={x}
                      y2={156 - len}
                      stroke="var(--c-efield)"
                      strokeWidth={1.8}
                      markerEnd="url(#arr-e)"
                    />
                  );
                })}
                {[408, 454, 496, 532].map((x, idx) => {
                  const len = 14 + idx * 6;
                  return (
                    <line
                      key={`r-${x}`}
                      x1={x}
                      y1={119}
                      x2={x}
                      y2={119 + len}
                      stroke="#3B4252"
                      strokeWidth={1.8}
                      markerEnd="url(#arr-e)"
                    />
                  );
                })}
                <circle cx={360} cy={138} r={4} fill="var(--c-panel)" stroke="var(--c-ink)" strokeWidth={1.3} />
                <text x={360} y={154} textAnchor="middle" fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">Ez=0</text>

                {/* Left fringing curved field lines (bulging left, from ground up to patch -> horizontal component points RIGHT!) */}
                <path d="M 122 160 C 115 124, 134 111, 165 111" fill="none" stroke="var(--c-efield)" strokeWidth={1.7} strokeDasharray="4 2" markerEnd="url(#arr-e)" />
                <path d="M 142 160 C 138 134, 148 118, 165 116" fill="none" stroke="var(--c-efield)" strokeWidth={1.5} strokeDasharray="4 2" markerEnd="url(#arr-e)" />

                {/* Right fringing curved field lines (bulging right, from patch down to ground -> horizontal component ALSO points RIGHT!) */}
                <path d="M 555 111 C 586 111, 605 124, 598 160" fill="none" stroke="#3B4252" strokeWidth={1.7} strokeDasharray="4 2" markerEnd="url(#arr-e)" />
                <path d="M 555 116 C 572 118, 582 134, 578 160" fill="none" stroke="#3B4252" strokeWidth={1.5} strokeDasharray="4 2" markerEnd="url(#arr-e)" />

                {/* Additive horizontal Ex vectors on both edges! */}
                <line x1={116} y1={72} x2={170} y2={72} stroke="var(--c-beam)" strokeWidth={2.8} markerEnd="url(#arr-ex)" />
                <text x={143} y={56} textAnchor="middle" fontSize={11.5} fill="var(--c-beam)" fontWeight={600}>
                  缝 1：水平 E_x 向右 →
                </text>
                <text x={143} y={40} textAnchor="middle" fontSize={10.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                  扩展 ΔL · 磁流 M_s
                </text>

                <line x1={550} y1={72} x2={604} y2={72} stroke="var(--c-beam)" strokeWidth={2.8} markerEnd="url(#arr-ex)" />
                <text x={577} y={56} textAnchor="middle" fontSize={11.5} fill="var(--c-beam)" fontWeight={600}>
                  缝 2：水平 E_x 同向右 →
                </text>
                <text x={577} y={40} textAnchor="middle" fontSize={10.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                  扩展 ΔL · 同向 M_s
                </text>

                {/* Broadside upward radiation arrow */}
                <line x1={360} y1={66} x2={360} y2={20} stroke="var(--c-beam)" strokeWidth={2.5} markerEnd="url(#arr-ex)" />
                <text x={372} y={32} fontSize={11.5} fill="var(--c-beam)" fontWeight={600}>
                  两缝在 +z 法线同相相长辐射！
                </text>
              </svg>
              <div className="row" style={{ marginTop: 10, gap: 8, flexWrap: 'wrap' }}>
                <span className="echo-badge">↩ 7.1 单缝磁流元 M_s = −2 n̂ × E</span>
                <span className="echo-badge">↩ 5.1 二元边射阵（间距 L_e &lt; λ₀/2）</span>
                <button
                  type="button"
                  className="echo-badge"
                  style={{ cursor: 'pointer', background: 'transparent' }}
                  onClick={() => onSelectChapter(6)}
                >
                  ↩ 6.1 口径面等效磁流（点击跳转第 6 章）
                </button>
              </div>
            </div>
          </div>

          <DerivationTheater
            spec={CH07_DERIVATIONS.D3}
            onCheckpointPass={() => handlePassDeriv('D3')}
            onSyncSandbox={handleSyncSandbox}
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 12, marginTop: 18 }}>
            <MisconceptionCard
              item={CH07_MISCONCEPTIONS.find((m) => m.id === 'M1')!}
              onTryPreset={handleSyncSandbox}
            />
            <MisconceptionCard
              item={CH07_MISCONCEPTIONS.find((m) => m.id === 'M2')!}
              onTryPreset={handleSyncSandbox}
            />
          </div>

          <MicroCheckGroup
            section="7.2"
            checks={CH07_MICRO_CHECKS.filter((c) => c.section === '7.2')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />
        </section>

        {/* ================= 7.3 腔模理论与高次模 ================= */}
        <section className="sec" id="sec-7.3">
          <div className="eyebrow">
            <span className="n">7.3</span>
            <span className="ln" data-l="radiate">
              辐射主线 · 模型层② 腔模理论与薄腔高 Q 本质
            </span>
            <span>约 6 分钟 · LO2</span>
          </div>
          <h2>腔模理论与高次模：薄介质腔内部的驻波图景</h2>
          <p className="prose">
            7.2 节的传输线双缝模型直观揭示了微带贴片与 7.1 节缝隙天线的血缘关系，但一维传输线既无法分析宽边方向的高次模，也难以严谨回答一个关键疑问：<strong>贴片上下两条非辐射边同样存在竖直电场，为何却几乎不向法线方向辐射？</strong>为此需要升级至<strong>腔模理论（Cavity Model）</strong>——由于基片厚度 <Formula tex="h \ll \lambda" />，将贴片与地板之间的薄介质腔抽象为上下理想电壁、四周理想磁壁的扁平谐振腔，腔内仅存在竖直电场驻波 <Formula tex="E_z(x,y) = E_0 \cos(m\pi x/L)\cos(n\pi y/W)" />。
          </p>
          <p className="prose">
            按惠更斯等效原理，腔体四周磁壁的切向电场等效为环绕贴片边缘的面磁流 <Formula tex={String.raw`\mathbf M_s = -2\hat{\mathbf n}\times\hat{\mathbf z}E_z`} />（系数 2 来自金属地板镜像加倍）。观察主模 <Formula tex="\mathrm{TM}_{10}" />：在左右两条辐射边（<Formula tex="x=0" /> 与 <Formula tex="x=L" />）上，不仅竖直电场 <Formula tex="E_z" /> 符号相反，外法向单位矢量 <Formula tex="\hat{\mathbf n}" /> 也恰好相反，负负得正后两条等效面磁流指向<strong>完全相同</strong>，因而在 <Formula tex="+z" /> 法线方向同相相长辐射；而在上下两条非辐射边（<Formula tex="y=0, W" />）上，外法向保持不变，但 <Formula tex="E_z(x) \propto \cos(\pi x/L)" /> 在中点 <Formula tex="x=L/2" /> 处反号，导致左右半边的等效磁流等大反向，在正上方严格抵消。若激励至二阶模 <Formula tex="\mathrm{TM}_{20}" />，左右两辐射边的 <Formula tex="E_z" /> 变为同号而法向仍相反，两条磁流反而反向相消，法线方向随即塌陷为辐射零点。
          </p>

          {/* 4 Narrative Mode Quick-Preset Buttons */}
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', margin: '14px 0 10px' }}>
            <span style={{ fontSize: 12.5, color: 'var(--c-ink3)' }}>剧情一键观察：</span>
            {[
              { label: '① TM₁₀ 主模（双辐射缝同向）', preset: { m: 1, n: 0, view: 'cavity', showAllWalls: true, squareLock: false } },
              { label: '② TM₀₁ 横向模（极化转 90°）', preset: { m: 0, n: 1, view: 'cavity', showAllWalls: true, squareLock: false } },
              { label: '③ TM₂₀ 二阶模（法线零点双瓣）', preset: { m: 2, n: 0, view: 'cavity', showAllWalls: true, squareLock: false } },
              { label: '④ TM₁₁ 对角模（四象限交替）', preset: { m: 1, n: 1, view: 'cavity', showAllWalls: true, squareLock: false } },
            ].map((b) => (
              <button
                key={b.label}
                type="button"
                className="ibtn sm"
                onClick={() => handleSyncSandbox('S2', b.preset)}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div id="sb-S2">
            <S2CavitySimulator state={s2} onChange={setS2} />
          </div>

          <DerivationTheater
            spec={CH07_DERIVATIONS.D4}
            onCheckpointPass={() => handlePassDeriv('D4')}
            onSyncSandbox={handleSyncSandbox}
          />

          {/* Square-patch Degeneracy Callout */}
          <div
            style={{
              marginTop: 16,
              padding: '12px 15px',
              borderRadius: 6,
              borderLeft: '3px solid var(--c-phase)',
              background: 'var(--c-sunk)',
              fontSize: 13.5,
              lineHeight: 1.65,
              color: 'var(--c-ink2)',
            }}
          >
            <strong style={{ color: 'var(--c-ink)' }}>与 7.5 节圆极化设计的衔接（方形贴片简并模）：</strong>
            在 S2 右上角点击「锁定方形 <Formula tex="W=L" />」，你会看到 <Formula tex="\mathrm{TM}_{10}" /> 与 <Formula tex="\mathrm{TM}_{01}" /> 的频率刻度瞬间重合在同一点。两个极化互相垂直、频率却完全一样的模式叫<strong>简并模（degenerate modes）</strong>——7.5 节只需要在方形对角切掉不到 1% 的面积，就能把它们合成圆极化。
          </div>

          <div style={{ marginTop: 16 }}>
            <MisconceptionCard
              item={CH07_MISCONCEPTIONS.find((m) => m.id === 'M3')!}
              onTryPreset={handleSyncSandbox}
            />
          </div>

          <MicroCheckGroup
            section="7.3"
            checks={CH07_MICRO_CHECKS.filter((c) => c.section === '7.3')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />
        </section>

        {/* ================= 7.4 馈电技术、阻抗匹配与 Q 值预算 ================= */}
        <section className="sec" id="sec-7.4">
          <div className="eyebrow">
            <span className="n">7.4</span>
            <span className="ln" data-l="tune">
              调谐主线 · 模型层③ 谐振器电路与 Q 值预算
            </span>
            <span>约 10 分钟 · LO3 / LO4</span>
          </div>
          <h2>馈电技术、阻抗匹配与 Q 值预算</h2>
          <p className="prose">
            贴片算出来了，也知道它像 7.1 节的缝隙天线一样靠两条等效磁流缝辐射，现在把 50 Ω 同轴线或微带线接上去——问题立刻来了：在 7.2 节算出的边缘输入电阻高达 <b className="num">321 Ω</b>！如果硬从辐射边直接喂进去，超过一半的入射功率会被立刻弹回发射机。幸运的是，贴片内部本身就是半个驻波：沿着长度方向往正中间走，电压按 <Formula tex="\cos(\pi x_0 / L)" /> 下降，输入电阻则按 <Formula tex="\cos^2(\pi x_0 / L)" /> 从 321 Ω 连续降到正中心的 0 Ω——<strong>50 Ω 匹配点天然就藏在贴片里面！</strong>而四种经典馈电方式里的<strong>口径耦合馈电（Aperture-Coupled）</strong>更是妙手：直接在金属地板上切开一道缝隙（7.1 节的磁流单缝！），隔板非接触激励上层微带贴片，让显性缝隙与微带贴片在馈电端再度合流。
          </p>

          <DerivationTheater
            spec={CH07_DERIVATIONS.D5}
            onCheckpointPass={() => handlePassDeriv('D5')}
            onSyncSandbox={handleSyncSandbox}
          />

          <div id="sb-S3" style={{ marginTop: 22 }}>
            <S3FeedTuner
              state={s3}
              onChange={setS3}
              g2Passed={g2Passed}
              onGateG2Pass={() => markGatePassed('G2')}
            />
          </div>

          <GateCard
            id="G2"
            title="把默认贴片调到 |S₁₁| ≤ −20 dB"
            task="在上方 S3 仿真实验中，沿贴片拖动馈电点 x₀（默认起点在 3.5 mm 失配区），观察史密斯圆图阻抗圆扫过圆心并把最小 |S₁₁| 压到 −20 dB 以下。注意：读数卡片同时锁定显示着辐射效率 η_rad！"
            passed={g2Passed}
            statusChips={[
              { label: `x₀ = ${s3.x0Mm.toFixed(2)} mm`, ok: g2Passed },
              {
                label: `|S₁₁|_min = ${s3Live.sw.s11MinDb.toFixed(1)} dB`,
                ok: s3Live.sw.s11MinDb <= -20,
                warn: s3Live.sw.s11MinDb > -10,
              },
              { label: `η_rad = ${(s3Live.q.etaRad * 100).toFixed(1)}%` },
            ]}
            hintText="把 x₀ 往贴片内部拖到约 10.69 mm（0.371 L）附近，观察 R_in 降到 50 Ω。"
            passMessage="匹配成功！你同时看到了探针串联电感 +jX_p 如何把 |S₁₁| 最深点轻微拉离标称谐振频率 f₀，也记住了 FR-4 在完美匹配下效率依然只有 43.2%。"
            extraAction={{ label: '回到 S3 切换四种馈电方式', onClick: () => scrollToEl('sb-S3') }}
          />

          <h3 style={{ marginTop: 28 }}>阻抗带宽与辐射效率的辨析：为何 FR-4 基板带宽更宽反而伴随效率下降？</h3>
          <p className="prose">
            初次仿真 2.45 GHz FR-4 微带贴片时常会注意到一个反直觉现象：VSWR ≤ 2 带宽有 <b className="num">2.59%</b>，换成昂贵的低损耗 PTFE 板（<Formula tex="\varepsilon_r=2.2,\ \tan\delta=0.0009" />）带宽反而缩水到 <b className="num">1.56%</b>！是不是廉价板材性能更好？绝对不是——拆开 <strong>Q 值预算（<Formula tex="1/Q_t = 1/Q_{\mathrm{rad}} + 1/Q_d + 1/Q_c" />）</strong>，你会看到一个客观的真相：FR-4 把 <b className="num">57%</b> 的能量变成了电路板里的热量（效率仅 <b className="num">43.2%</b>），是用发热把 S₁₁ 曲线撑“宽”的！
          </p>

          <DerivationTheater
            spec={CH07_DERIVATIONS.D6}
            onCheckpointPass={() => handlePassDeriv('D6')}
            onSyncSandbox={handleSyncSandbox}
          />

          <div id="sb-S4" style={{ marginTop: 22 }}>
            <S4QBudgetBench state={s4} onChange={setS4} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12, marginTop: 18 }}>
            {(['M4', 'M5', 'M6', 'M8'] as const).map((id) => (
              <MisconceptionCard
                key={id}
                item={CH07_MISCONCEPTIONS.find((m) => m.id === id)!}
                onTryPreset={handleSyncSandbox}
              />
            ))}
          </div>

          <MicroCheckGroup
            section="7.4"
            checks={CH07_MICRO_CHECKS.filter((c) => c.section === '7.4')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />
        </section>

        {/* ================= 7.5 三大工程难题突破 ================= */}
        <section className="sec" id="sec-7.5">
          <div className="eyebrow">
            <span className="n">7.5</span>
            <span className="ln" data-l="tradeoff">
              突破主线 · 宽带化 × 圆极化 × 小型化
            </span>
            <span>约 10 分钟 · LO5</span>
          </div>
          <h2>三大工程难题突破：宽带化、圆极化、小型化</h2>
          <p className="prose">
            常规单层矩形微带贴片存在三项固有局限：<strong>阻抗带宽窄（通常为 1%–3%）、常规馈电下仅支持线极化、低频段物理尺寸偏大</strong>。工程上发展出了相应的宽带化、圆极化与小型化技术，但每项性能改善均伴随明确的物理与工艺代价。
          </p>

          {/* Act 1: Broadbanding */}
          <h3 style={{ marginTop: 22 }}>第一幕 · 宽带化：引入第二个耦合谐振器</h3>
          <p className="prose">
            既然不能靠提高 <Formula tex="\tan\delta" /> 发热来虚胖带宽，真正的宽带化只有两条路：一是<strong>降低辐射 Q</strong>（加厚基片、降低 <Formula tex="\varepsilon_r" />，如泡沫/空气层），二是<strong>引入第二个频率略错开的耦合谐振器</strong>（叠层寄生贴片、共面寄生、U 形槽或 E 形贴片），让史密斯圆图中心长出一个漂亮的“内纽结”，把单谷 <Formula tex="|S_{11}|" /> 展宽成双谷宽带。
          </p>

          <div id="sb-S6">
            <S6BroadbandCoupled state={s6} onChange={setS6} />
          </div>

          {/* Act 2: Circular Polarization */}
          <h3 style={{ marginTop: 32 }}>第二幕 · 圆极化：微扰简并模与轴比带宽瓶颈</h3>
          <p className="prose">
            GNSS 卫星定位（1575.42 MHz RHCP）与卫星通信都要求圆极化，以消除电离层法拉第旋转和终端姿态变化带来的极化失配。利用 7.3 节发现的方形贴片简并模（<Formula tex="\mathrm{TM}_{10}" /> 与 <Formula tex="\mathrm{TM}_{01}" />），只要把一对角切掉约 <Formula tex="1/(2Q)" /> 的面积，两个正交模频率错开 <Formula tex="\Delta = 1/Q" />，在中心频率上就会恰好等幅且相差 <Formula tex="90^\circ" />！
          </p>

          <DerivationTheater
            spec={CH07_DERIVATIONS.D7}
            onCheckpointPass={() => handlePassDeriv('D7')}
            onSyncSandbox={handleSyncSandbox}
          />

          <div id="sb-S5" style={{ marginTop: 22 }}>
            <S5CircularPolTuner
              state={s5}
              onChange={setS5}
              g3Passed={g3Passed}
              onGateG3Pass={() => markGatePassed('G3')}
            />
          </div>

          <GateCard
            id="G3"
            title="把方形贴片拧到轴比 AR ≤ 1 dB"
            task="在上方 S5 仿真实验的「单馈微扰」模式下，调节模式频率分裂 Δ（对应切角面积比 ΔS/S），找到使中心频率处相位差接近 90°、轴比 AR ≤ 1.0 dB 的最优工作点，同时留意下方 3 dB 轴比带宽为何只有阻抗带宽的一半。"
            passed={g3Passed}
            statusChips={[
              { label: `Δ = ${s5.splitPct.toFixed(2)}%` },
              {
                label: `AR(f₀) = ${s5LiveAr.arDb.toFixed(2)} dB`,
                ok: s5LiveAr.arDb <= 1.0,
                warn: s5LiveAr.arDb > 3.0,
              },
              { label: `Δφ = ${s5LiveAr.phaseDiffDeg.toFixed(1)}°`, ok: Math.abs(Math.abs(s5LiveAr.phaseDiffDeg) - 90) < 8 },
            ]}
            hintText={`当前 Q = ${s5.Q}，尝试将 Δ 调到 1/Q ≈ ${(100 / s5.Q).toFixed(2)}% 附近。`}
            passMessage="完美圆极化！你也直观看到了单馈切角的脆弱之处：3 dB 轴比带宽仅约 0.35/Q，稍微偏频或切角误差都会让椭圆迅速压扁。"
            extraAction={{ label: '回到 S5 切换双馈 90° 电桥对比', onClick: () => scrollToEl('sb-S5') }}
          />

          <TradeoffTable title="圆极化四种工程实现方案对比" rows={CP_TRADEOFF_ROWS} />

          {/* Act 3: Miniaturization */}
          <h3 style={{ marginTop: 32 }}>第三幕 · 小型化：高介电陶瓷与中线 λ/4 短路壁</h3>
          <p className="prose">
            在 1.575 GHz GNSS 或 900 MHz 蜂窝频段，普通 FR-4 贴片长达 45–80 毫米，难以集成至紧凑型终端设备。除采用高介电常数陶瓷基板（<Formula tex="\varepsilon_r = 20" />）缩短导波波长外，还可利用电磁边界条件的对称性进行结构重构：既然主模 <Formula tex="\mathrm{TM}_{10}" /> 的电场在正中线 <Formula tex="x = L/2" /> 处天然为零，沿中线插一面接地金属短路壁，场分布基本保持不变——<strong>另一半贴片可以直接砍掉！</strong>
          </p>

          {/* Side-by-side Miniaturization Diagram */}
          <div className="sb" style={{ margin: '16px 0' }}>
            <div className="sb-head">
              <span className="sb-id">小型化对比</span>
              <span className="sb-title">三种主流缩小路线对比（同频 2.45 GHz 尺度示意）</span>
              <span className="sp" />
              <span className="model-badge schematic">示意 · 尺度对比</span>
            </div>
            <div style={{ padding: 14 }}>
              <svg
                viewBox="0 0 720 155"
                style={{
                  width: '100%',
                  height: 'auto',
                  display: 'block',
                  background: 'var(--c-sunk)',
                  borderRadius: 6,
                  border: '1px solid var(--c-rule)',
                }}
                role="img"
                aria-label="微带贴片三种小型化方法几何对比：标准FR-4贴片、高介电陶瓷贴片、中线短路壁四分之一波长贴片"
              >
                {/* 1. Standard FR-4 */}
                <g transform="translate(24, 20)">
                  <text x={95} y={14} textAnchor="middle" fontSize={11.5} fill="var(--c-ink)" fontWeight={600}>
                    ① 基准 FR-4 (εr=4.4)
                  </text>
                  <rect x={28} y={26} width={134} height={82} fill="color-mix(in srgb, var(--c-geom) 20%, var(--c-panel))" stroke="var(--c-ink)" strokeWidth={1.3} />
                  <line x1={95} y1={26} x2={95} y2={108} stroke="var(--c-ink3)" strokeDasharray="3 3" />
                  <text x={95} y={70} textAnchor="middle" fontSize={10.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">28.8 × 37.2 mm</text>
                  <text x={95} y={124} textAnchor="middle" fontSize={10.5} fill="var(--c-ink3)">两条辐射缝 · λ_d/2</text>
                </g>

                {/* 2. High-er Ceramic */}
                <g transform="translate(256, 20)">
                  <text x={95} y={14} textAnchor="middle" fontSize={11.5} fill="var(--c-ink)" fontWeight={600}>
                    ② 高介电陶瓷 (εr=10.2)
                  </text>
                  <rect x={51} y={40} width={88} height={54} fill="color-mix(in srgb, var(--c-phase) 20%, var(--c-panel))" stroke="var(--c-phase)" strokeWidth={1.4} />
                  <text x={95} y={71} textAnchor="middle" fontSize={10.5} fill="var(--c-ink)" fontFamily="var(--f-mono)">19.0 × 25.9 mm</text>
                  <text x={95} y={124} textAnchor="middle" fontSize={10.5} fill="var(--c-ink3)">面积缩至 46% · 带宽跌至 0.71%</text>
                </g>

                {/* 3. Quarter-wave Shorted Patch -> PIFA */}
                <g transform="translate(490, 20)">
                  <text x={95} y={14} textAnchor="middle" fontSize={11.5} fill="var(--c-ink)" fontWeight={600}>
                    ③ 中线短路壁 (λ_d/4)
                  </text>
                  <rect x={42} y={26} width={67} height={82} fill="color-mix(in srgb, var(--c-efield) 18%, var(--c-panel))" stroke="var(--c-ink)" strokeWidth={1.3} />
                  <rect x={109} y={26} width={67} height={82} fill="none" stroke="var(--c-rule2)" strokeDasharray="4 3" />
                  <line x1={109} y1={26} x2={109} y2={108} stroke="var(--c-current)" strokeWidth={4} />
                  <text x={75} y={70} textAnchor="middle" fontSize={10.5} fill="var(--c-ink)" fontFamily="var(--f-mono)">14.4 mm</text>
                  <text x={142} y={70} textAnchor="middle" fontSize={10} fill="var(--c-ink3)">砍掉一半</text>
                  <text x={95} y={124} textAnchor="middle" fontSize={10.5} fill="var(--c-ink3)">只剩 1 条辐射缝 → 演化为 PIFA</text>
                </g>
              </svg>
            </div>
          </div>

          <TradeoffTable title="贴片小型化四种工程路线对比" rows={MINI_TRADEOFF_ROWS} />

          <DerivationTheater
            spec={CH07_DERIVATIONS.D8}
            onCheckpointPass={() => handlePassDeriv('D8')}
            onSyncSandbox={handleSyncSandbox}
          />

          <div style={{ marginTop: 20 }}>
            <WhatIfStrip items={CH07_WHAT_IF} onApply={handleSyncSandbox} />
          </div>

          <div style={{ marginTop: 16 }}>
            <MisconceptionCard
              item={CH07_MISCONCEPTIONS.find((m) => m.id === 'M7')!}
              onTryPreset={handleSyncSandbox}
            />
          </div>

          <MicroCheckGroup
            section="7.5"
            checks={CH07_MICRO_CHECKS.filter((c) => c.section === '7.5')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />
        </section>

        {/* ================= 7.6 终端与前沿平面天线 ================= */}
        <section className="sec" id="sec-7.6">
          <div className="eyebrow">
            <span className="n">7.6</span>
            <span className="ln" data-l="tradeoff">
              突破主线 · 终端与毫米波 / 超表面前沿
            </span>
            <span>约 6 分钟 · LO6</span>
          </div>
          <h2>现代落地全景：手机边框断缝 IFA/PIFA、AiP 与超表面</h2>
          <p className="prose">
            绕回全章起点——当显性金属缝隙（7.1 节）与平面微带贴片（7.2–7.5 节）汇入真实消费终端与前沿系统，二者更是水乳交融：把 7.5 节的短路壁收窄成一根短路脚，就得到了统治手机二十年的<strong>平面倒 F 天线（PIFA）</strong>；而在当代全面屏旗舰手机中，工程师干脆在 CNC 金属中框上直接切开多道纳米注塑<strong>断缝</strong>，配合多点馈电弹片与接地短路臂构成<strong>多频金属边框倒 F / 缝隙复合天线（IFA）</strong>，在极窄净空内兼顾 5G Sub-6 GHz 多频覆盖与 <span className="num">4×4</span> MIMO 解耦。若把频率再拉高十倍到 28 / 39 / 60 GHz，贴片缩到只有 3 毫米大小，则直接封装在射频芯片外壳上（<strong>AiP 封装天线</strong>）；再把大量亚波长单元铺成可编程相位墙，就诞生了改写传统反射定律的<strong>电磁超表面（Metasurface）</strong>。在下方三合一前沿仿真实验里逐一调试：
          </p>

          <AntennaShowcasePlate antennaId="pifa-terminal" />

          <div id="sb-S7">
            <S7TerminalFrontier state={s7} onChange={setS7} />
          </div>

          {/* Engineering Case E4: Smartphone Terminal Hand/Head Loading & SAR Safety */}
          <div style={{ marginTop: 18 }}>
            <EngineeringCaseCard spec={ENGINEERING_CASES.E4} />
          </div>

          <div style={{ marginTop: 16 }}>
            <MisconceptionCard
              item={CH07_MISCONCEPTIONS.find((m) => m.id === 'M9')!}
              onTryPreset={handleSyncSandbox}
            />
          </div>

          <MicroCheckGroup
            section="7.6"
            checks={CH07_MICRO_CHECKS.filter((c) => c.section === '7.6')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />
        </section>

        {/* ================= 7.W 综合设计实验 ================= */}
        <section className="sec" id="sec-7.W">
          <div className="eyebrow">
            <span className="n">7.W</span>
            <span className="ln" data-l="tradeoff">
              Capstone 综合设计实验
            </span>
            <span>15–30 分钟 · 6 节点设计论证与练习 C1–C4</span>
          </div>
          <h2>综合设计实验：为一块电路板设计天线</h2>
          <p className="prose">
            现在轮到你坐上射频硬件工程师的工位。选择下方任意一个真实工程任务（<strong>W1 2.4 GHz Wi-Fi 模块</strong> / <strong>W2 GNSS L1 陶瓷圆极化</strong> / <strong>W3 28 GHz 5G AiP 阵列</strong>），完成 6 个节点的因果论证。如果你试图违背物理规律（比如既要极小面积又要宽带、从边缘直馈、或者隐瞒 FR-4 效率），底层物理约束校验器会立刻给出定量反驳；全部自洽后，可一键导出带 SVG 尺寸图的《平面天线设计论证单》。
          </p>

          <Ch07Workshop
            challengeScores={progress.challengeScores}
            onRecordChallenge={handleChallengeScore}
          />

          <LabExportToolbar
            report={{
              labId: 'ch07',
              chapterNum: 7,
              sectionLabel: '§7.W',
              labTitle: '矩形微带贴片天线腔模综合与凹槽馈电设计',
              scenarioName: `${s1.f0Ghz.toFixed(2)} GHz · ε_r = ${s1.epsR.toFixed(2)} · h = ${s1.hMm.toFixed(2)} mm`,
              objective: '综合确定 TM₁₀ 模微带贴片宽度 W、边缘场延伸 ΔL、谐振长度 L 及 50 Ω 凹槽馈电点 y₀，定量权衡基板介电常数对尺寸与带宽的影响。',
              formulaTex: 'L = \\frac{c_0}{2f_0\\sqrt{\\varepsilon_{\\mathrm{eff}}}} - 2\\Delta L,\\qquad R_{\\mathrm{in}}(y_0) = R_{\\mathrm{edge}}\\cos^2\\!\\left(\\frac{\\pi y_0}{L}\\right)',
              parameters: [
                { name: '目标谐振频率', symbolTex: 'f_0', value: s1.f0Ghz.toFixed(3), unit: 'GHz' },
                { name: '基板相对介电常数', symbolTex: '\\varepsilon_r', value: s1.epsR.toFixed(2), unit: '—' },
                { name: '基板厚度', symbolTex: 'h', value: s1.hMm.toFixed(3), unit: 'mm' },
                { name: '馈电特征阻抗', symbolTex: 'Z_0', value: '50.0', unit: 'Ω' },
              ],
              metrics: [
                { name: '综合参考宽度', symbolTex: 'W', value: s1.manualWMm.toFixed(2), unit: 'mm', status: 'info', note: '随 ε_r 增大而缩小' },
                { name: '综合参考长度', symbolTex: 'L', value: s1.manualLMm.toFixed(2), unit: 'mm', status: 'pass', note: '计入两端 2ΔL 边缘场延伸' },
              ],
              numericParams: {
                freqGhz: s1.f0Ghz,
                er: s1.epsR,
                hMm: s1.hMm,
                z0: 50,
              },
              conclusionNotes: [
                '矩形微带贴片 TM₁₀ 模由两端相距约半介质波长的辐射缝隙同相辐射，边缘输入电阻高达数百欧姆，须通过凹槽内移或 λ/4 变换器匹配至 50 Ω。',
                '高介电常数基板能显著缩小贴片物理尺寸，但同时增大腔体储能 Q 值、收窄阻抗带宽并加剧表面波损耗。',
              ],
            }}
          />
        </section>

        {/* ================= 7.R 本章回顾、一页纸与知识图谱 ================= */}
        <section className="sec" id="sec-7.R">
          <div className="eyebrow">
            <span className="n">7.R</span>
            <span className="ln" data-l="radiate">
              回望开篇 · 一页纸 · 知识图谱
            </span>
            <span>约 3 分钟</span>
          </div>
          <h2>本章回顾：再次拆开那部手机</h2>
          <p className="prose">
            回顾开篇展示的手机天线剖视结构：主板角落的印刷 IFA、陶瓷 GNSS 切角贴片、边框里的 28 GHz 毫米波 AiP、整块金属中框与底部净空区——每一毫米布局背后，均对应本章推导过的传输线尺寸、<Formula tex="\cos^2" /> 阻抗匹配、Q 值损耗条和 Chu 体积极限。
          </p>

          <div className="wide" style={{ margin: '18px 0 24px' }}>
            <S0PhoneExplode
              mode="review"
              onJumpToSection={(sec) => scrollToEl(`sec-${sec}`)}
            />
          </div>

          <div className="wide">
            <Ch07KnowledgeGraph
              masteredSections={masteredSections}
              onJumpSection={(sec) => scrollToEl(`sec-${sec}`)}
              onSwitchChapter={onSelectChapter}
            />
          </div>
        </section>
      </main>

      {/* ---------- Bottom Kernel Diagnostics Drawer ---------- */}
      {kernelOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            background: 'rgba(15, 18, 25, 0.45)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setKernelOpen(false)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 860,
              maxHeight: '80vh',
              overflowY: 'auto',
              background: 'var(--c-panel)',
              border: '1px solid var(--c-rule2)',
              borderRadius: 10,
              padding: 18,
              boxShadow: '0 18px 48px rgba(0,0,0,0.28)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--c-ink)' }}>
                  缝隙天线和微带天线物理计算引擎与第 7 章核心铁律核验
                </div>
                <div style={{ fontSize: 12, color: 'var(--c-ink3)', fontFamily: 'var(--f-mono)' }}>
                  c₀ = {C0.toExponential(6)} m/s · 纯 TypeScript 双精度确定性电磁计算引擎
                </div>
              </div>
              <button type="button" className="ibtn sq" onClick={() => setKernelOpen(false)} aria-label="关闭基准校验抽屉">
                <X size={15} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
              <div style={{ padding: 10, borderRadius: 6, background: 'var(--c-sunk)', fontSize: 12, fontFamily: 'var(--f-mono)' }}>
                <div style={{ color: 'var(--c-ink3)', marginBottom: 4 }}>S1 传输线模型实时快照</div>
                <div>W = {s1DesignSnap.WMm.toFixed(3)} mm</div>
                <div>L = {s1DesignSnap.LMm.toFixed(3)} mm</div>
                <div>ε_eff = {s1DesignSnap.epsEff.toFixed(4)} · ΔL = {s1DesignSnap.dLMm.toFixed(3)} mm</div>
              </div>
              <div style={{ padding: 10, borderRadius: 6, background: 'var(--c-sunk)', fontSize: 12, fontFamily: 'var(--f-mono)' }}>
                <div style={{ color: 'var(--c-ink3)', marginBottom: 4 }}>S3 谐振器匹配快照</div>
                <div>R_edge = {s3Live.slot.rEdgeOhm.toFixed(1)} Ω · R_in = {s3Live.rin.toFixed(1)} Ω</div>
                <div>|S₁₁|_min = {s3Live.sw.s11MinDb.toFixed(2)} dB @ {s3Live.sw.fMinGhz.toFixed(4)} GHz</div>
                <div>η_rad = {(s3Live.q.etaRad * 100).toFixed(1)}% (同步显示 ✓)</div>
              </div>
              <div style={{ padding: 10, borderRadius: 6, background: 'var(--c-sunk)', fontSize: 12, fontFamily: 'var(--f-mono)' }}>
                <div style={{ color: 'var(--c-ink3)', marginBottom: 4 }}>S4 Q 值预算实时快照</div>
                <div>Q_rad={s4QSnap.qRad.toFixed(1)} · Q_d={s4QSnap.qD.toFixed(1)} · Q_c={s4QSnap.qC.toFixed(0)}</div>
                <div>FBW = {s4QSnap.fbwPct.toFixed(2)}% · η = {(s4QSnap.etaRad * 100).toFixed(1)}%</div>
                <div>h/λ₀ = {s4QSnap.hOverLambda0.toFixed(4)} · TE₁={s4QSnap.te1CutoffGhz.toFixed(1)} GHz</div>
              </div>
              <div style={{ padding: 10, borderRadius: 6, background: 'var(--c-sunk)', fontSize: 12, fontFamily: 'var(--f-mono)' }}>
                <div style={{ color: 'var(--c-ink3)', marginBottom: 4 }}>S7 AiP 阵列快照</div>
                <div>{s7.aipBandGhz} GHz · {s7.aipN}×{s7.aipN} ({s7AipSnap.apertureSideMm.toFixed(1)} mm)</div>
                <div>D_max = {s7AipSnap.apertureLimitDbi.toFixed(2)} dBi</div>
                <div>扫描 {s7.aipScanDeg}° 变化 = {s7AipSnap.scanLossDb.toFixed(2)} dB</div>
              </div>
              <div style={{ padding: 10, borderRadius: 6, background: 'var(--c-sunk)', fontSize: 12, fontFamily: 'var(--f-mono)' }}>
                <div style={{ color: 'var(--c-ink3)', marginBottom: 4 }}>S8 WR-90 波导纵缝阵快照</div>
                <div>λ_g = {(s8SlotSnap?.lambdaGMm ?? 0).toFixed(2)} mm · f_c = {(s8SlotSnap?.cutoffFreqGhz ?? 0).toFixed(2)} GHz</div>
                <div>N = {s8.nSlots} 缝 · 频扫 θ_s = {(s8SlotSnap?.squintDeg ?? 0) >= 0 ? '+' : ''}{(s8SlotSnap?.squintDeg ?? 0).toFixed(2)}°</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
      </MathProse>
  );
}
