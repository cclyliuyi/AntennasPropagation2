import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Cpu,
  Moon,
  Sun,
  X,
  CheckCircle2,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import {
  C0,
  EPS0,
  MU0,
  ETA0,
  wavelength,
  computeVDipole,
  hertzTerms,
  hertzComplexPower,
  computeLinkBudget,
  formatFreq,
  formatLength,
  MotionPreset,
  SheetSourceKind,
} from '../kernel/index.ts';
import {
  CH01_SECTIONS,
  DERIVATIONS,
  MISCONCEPTIONS,
  WHAT_IF_CARDS,
  MICRO_CHECKS,
  FRONTIER_CARDS,
  MainlineKey,
} from '../data/ch01Data.ts';
import { Formula } from '../components/Formula.tsx';
import { S0Hero as RawS0Hero } from '../components/S0Hero.tsx';
import { S1SpectrumRuler as RawS1SpectrumRuler, S1State } from '../components/S1SpectrumRuler.tsx';
import { S2VDipole as RawS2VDipole, S2State } from '../components/S2VDipole.tsx';
import { S3AcceleratingCharge as RawS3AcceleratingCharge, S3State } from '../components/S3AcceleratingCharge.tsx';
import { S4MaxwellRelay as RawS4MaxwellRelay, S4State } from '../components/S4MaxwellRelay.tsx';
import { S5ThreeTerms as RawS5ThreeTerms, S5State } from '../components/S5ThreeTerms.tsx';
import { S6EnergyJourney as RawS6EnergyJourney, S6State } from '../components/S6EnergyJourney.tsx';
import { DerivationTheater } from '../components/DerivationTheater.tsx';
import {
  GateCard,
  MisconceptionCard,
  WhatIfStrip,
  MicroCheckGroup,
} from '../components/PedagogyCards.tsx';
import { WorkshopSection as RawWorkshopSection } from '../components/WorkshopSection.tsx';
import { KnowledgeGraph as RawKnowledgeGraph } from '../components/KnowledgeGraph.tsx';
import { MathProse } from '../components/RichText.tsx';
import { EngineeringCaseCard } from '../components/EngineeringCaseCard.tsx';
import { ENGINEERING_CASES } from '../data/engineeringCasesData.ts';
import { AntennaShowcasePlate } from '../components/AntennaShowcasePlate.tsx';

const S0Hero = memo(RawS0Hero);
const S1SpectrumRuler = memo(RawS1SpectrumRuler);
const S2VDipole = memo(RawS2VDipole);
const S3AcceleratingCharge = memo(RawS3AcceleratingCharge);
const S4MaxwellRelay = memo(RawS4MaxwellRelay);
const S5ThreeTerms = memo(RawS5ThreeTerms);
const S6EnergyJourney = memo(RawS6EnergyJourney);
const WorkshopSection = memo(RawWorkshopSection);
const KnowledgeGraph = memo(RawKnowledgeGraph);

const STORAGE_KEY = 'em_ch01_progress_v1';

interface SavedProgress {
  completedChecks: string[];
  passedDerivs: string[];
  passedGates: string[];
  challengeScores: Record<string, boolean>;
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
        challengeScores: parsed.challengeScores && typeof parsed.challengeScores === 'object' ? parsed.challengeScores : {},
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    completedChecks: [],
    passedDerivs: [],
    passedGates: [],
    challengeScores: {},
  };
}

function scrollToEl(id: string) {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

interface Chapter01Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectChapter: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
}

export function Chapter01({ theme, onToggleTheme, onSelectChapter }: Chapter01Props) {

  // Active & visited sections for topbar and left rail
  const [activeSec, setActiveSec] = useState<string>('1.0');
  const [visitedSecs, setVisitedSecs] = useState<Set<string>>(() => new Set(['1.0']));
  const [kernelOpen, setKernelOpen] = useState<boolean>(false);

  // Persisted learning progress
  const [progress, setProgress] = useState<SavedProgress>(loadProgress);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore
    }
  }, [progress]);

  // Sandbox states
  const [heroFreqHz, setHeroFreqHz] = useState<number>(100e6); // 100 MHz FM (λ0/4 = 75 cm)

  const [s1, setS1] = useState<S1State>({
    freqHz: 100e6, // Starts at 100 MHz so G1 (λ0/4 <= 12 cm) requires user interaction!
    mediumOn: false,
    epsR: 4.4,
    showStructure: false,
    ellM: 0.1,
    rulerMode: 'quarter',
    showIeee: false,
  });

  const [s2, setS2] = useState<S2State>({
    gamma: 0, // Starts folded as twin-wire transmission line
    armLambda: 0.25,
    s: 0.01,
    currentMode: 'arrows',
    animSpeed: 0.6,
    patternScale: 'linear',
    showSamples: false,
  });

  const [s3, setS3] = useState<S3State>({
    preset: 'stationary',
    vOverC: 0.3,
    tau: 0.5,
    lineCount: 24,
    spacing: 'equiangular',
    showWavefront: true,
    showGhost: true,
    highlightTransverse: true,
    showSamples: false,
    probeX: 2.2,
    probeY: 1.6,
    t: 2.8,
  });
  const [s3PeakRatio, setS3PeakRatio] = useState<number>(0);

  const [s4, setS4] = useState<S4State>({
    source: 'sine',
    mode: 'run',
    displacementOn: true,
    overlayBoth: false,
    probeX: 2.0,
  });

  const [s5, setS5] = useState<S5State>({
    rLambda: 0.5, // Starts away from 0.159λ so G4 requires dragging to kr ≈ 1
    chartMode: 'terms',
    freqRefHz: 2.45e9,
    showSamples: false,
  });

  const [s6, setS6] = useState<S6State>({
    ptDbm: 20,
    txFeedLossDb: 1,
    txGainDbi: 2,
    rxGainDbi: 2,
    rxFeedLossDb: 1,
    freqHz: 2.4e9,
    distanceM: 10,
    sensitivityDbm: -90,
    showSensitivity: true,
  });

  // Live derived physics values for Gates & KernelPeek
  const s1Lam0 = wavelength(s1.freqHz, 1);
  const s1QuarterM = s1Lam0 / 4;
  const s1EffEps = s1.mediumOn ? s1.epsR : 1;
  const s1LamD = wavelength(s1.freqHz, s1EffEps);
  const g1CurrentOk = s1QuarterM <= 0.1205;
  const g1SweetSpot = s1.freqHz >= 624.5e6 && s1.freqHz <= 705e6;

  const s2Metrics = useMemo(
    () => computeVDipole(s2.gamma, s2.armLambda),
    [s2.gamma, s2.armLambda],
  );
  const g2CurrentOk = s2Metrics.rRadOhm >= 48 && s2Metrics.rRadOhm <= 52;

  const g3CurrentOk =
    s3.preset !== 'stationary' && s3.preset !== 'uniform' && s3PeakRatio >= 0.05;

  const s5Kr = 2 * Math.PI * s5.rLambda;
  const g4CurrentOk = s5Kr >= 0.95 && s5Kr <= 1.05;

  // Latch passed gates persistently
  useEffect(() => {
    const newlyPassed: string[] = [];
    if (g1CurrentOk && !progress.passedGates.includes('G1')) newlyPassed.push('G1');
    if (g2CurrentOk && !progress.passedGates.includes('G2')) newlyPassed.push('G2');
    if (g3CurrentOk && !progress.passedGates.includes('G3')) newlyPassed.push('G3');
    if (g4CurrentOk && !progress.passedGates.includes('G4')) newlyPassed.push('G4');
    if (newlyPassed.length > 0) {
      setProgress((prev) => ({
        ...prev,
        passedGates: Array.from(new Set([...prev.passedGates, ...newlyPassed])),
      }));
    }
  }, [g1CurrentOk, g2CurrentOk, g3CurrentOk, g4CurrentOk, progress.passedGates]);

  const g1Passed = progress.passedGates.includes('G1');
  const g2Passed = progress.passedGates.includes('G2');
  const g3Passed = progress.passedGates.includes('G3');
  const g4Passed = progress.passedGates.includes('G4');

  // IntersectionObserver for section spy & rail
  useEffect(() => {
    const ids = CH01_SECTIONS.map((s) => `sec-${s.num}`);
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

  // Sandbox patch handlers
  const patchS1 = useCallback((next: Partial<S1State>) => {
    setS1((prev) => ({ ...prev, ...next }));
  }, []);

  const patchS2 = useCallback((next: Partial<S2State>) => {
    setS2((prev) => ({ ...prev, ...next }));
  }, []);

  const patchS3 = useCallback((next: Partial<S3State>) => {
    setS3((prev) => ({ ...prev, ...next }));
  }, []);

  const patchS4 = useCallback((next: Partial<S4State>) => {
    setS4((prev) => ({ ...prev, ...next }));
  }, []);

  const patchS5 = useCallback((next: Partial<S5State>) => {
    setS5((prev) => ({ ...prev, ...next }));
  }, []);

  const patchS6 = useCallback((next: Partial<S6State>) => {
    setS6((prev) => ({ ...prev, ...next }));
  }, []);

  // Unified cross-component sandbox sync (Derivation Theater, Misconception, What-If, Frontier)
  const handleSyncSandbox = useCallback(
    (sandboxId: string, preset: Record<string, unknown>, shouldScroll = true) => {
      if (sandboxId === 'S0') {
        if (typeof preset.freqHz === 'number') setHeroFreqHz(preset.freqHz);
        if (shouldScroll) scrollToEl('sec-hero');
        return;
      }
      if (sandboxId === 'S1') {
        setS1((prev) => {
          const nextFreq = typeof preset.freqHz === 'number' ? preset.freqHz : prev.freqHz;
          const nextMedOn = typeof preset.mediumOn === 'boolean' ? preset.mediumOn : prev.mediumOn;
          const nextEps = typeof preset.epsR === 'number' ? preset.epsR : prev.epsR;
          const lam = wavelength(nextFreq, nextMedOn ? nextEps : 1);
          const nextEll =
            typeof preset.ellOverLambda === 'number'
              ? preset.ellOverLambda * lam
              : typeof preset.ellM === 'number'
                ? preset.ellM
                : prev.ellM;
          return {
            ...prev,
            freqHz: nextFreq,
            mediumOn: nextMedOn,
            epsR: nextEps,
            showStructure:
              typeof preset.showStructure === 'boolean' ? preset.showStructure : prev.showStructure,
            ellM: nextEll,
          };
        });
        if (shouldScroll) scrollToEl('sb-S1');
        return;
      }
      if (sandboxId === 'S2') {
        setS2((prev) => ({
          ...prev,
          gamma: typeof preset.gamma === 'number' ? preset.gamma : prev.gamma,
          armLambda: typeof preset.armLambda === 'number' ? preset.armLambda : prev.armLambda,
          s: typeof preset.s === 'number' ? preset.s : prev.s,
        }));
        if (shouldScroll) scrollToEl('sb-S2');
        return;
      }
      if (sandboxId === 'S3') {
        setS3((prev) => ({
          ...prev,
          preset: (preset.preset as MotionPreset | undefined) ?? prev.preset,
          vOverC: typeof preset.vOverC === 'number' ? preset.vOverC : prev.vOverC,
          tau: typeof preset.tau === 'number' ? preset.tau : prev.tau,
          t: typeof preset.t === 'number' ? preset.t : prev.t,
          showWavefront:
            typeof preset.showWavefront === 'boolean' ? preset.showWavefront : prev.showWavefront,
          showGhost: typeof preset.showGhost === 'boolean' ? preset.showGhost : prev.showGhost,
          highlightTransverse:
            typeof preset.highlightTransverse === 'boolean'
              ? preset.highlightTransverse
              : prev.highlightTransverse,
        }));
        if (shouldScroll) scrollToEl('sb-S3');
        return;
      }
      if (sandboxId === 'S4') {
        setS4((prev) => ({
          ...prev,
          mode: (preset.mode as 'run' | 'stepwise' | undefined) ?? prev.mode,
          source: (preset.source as SheetSourceKind | undefined) ?? prev.source,
          displacementOn:
            typeof preset.displacementOn === 'boolean'
              ? preset.displacementOn
              : prev.displacementOn,
          overlayBoth:
            typeof preset.overlayBoth === 'boolean' ? preset.overlayBoth : prev.overlayBoth,
        }));
        if (shouldScroll) scrollToEl('sb-S4');
        return;
      }
      if (sandboxId === 'S5') {
        setS5((prev) => ({
          ...prev,
          rLambda: typeof preset.rLambda === 'number' ? preset.rLambda : prev.rLambda,
          chartMode: (preset.chartMode as 'terms' | 'power' | undefined) ?? prev.chartMode,
        }));
        if (shouldScroll) scrollToEl('sb-S5');
        return;
      }
      if (sandboxId === 'S6') {
        setS6((prev) => ({
          ...prev,
          freqHz: typeof preset.freqHz === 'number' ? preset.freqHz : prev.freqHz,
          distanceM: typeof preset.distanceM === 'number' ? preset.distanceM : prev.distanceM,
        }));
        if (shouldScroll) scrollToEl('sb-S6');
      }
    },
    [],
  );

  // Micro-check & derivation completion callbacks
  const handleCompleteCheck = useCallback((id: string) => {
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

  const handleChallengeScore = useCallback((challengeId: 'C1' | 'C2' | 'C3', score: number) => {
    setProgress((prev) => ({
      ...prev,
      challengeScores: { ...prev.challengeScores, [challengeId]: score >= 60 },
    }));
  }, []);

  // Section mastery computation for Knowledge Graph
  const completedMap = useMemo<Record<string, boolean>>(() => {
    const m: Record<string, boolean> = {};
    for (const id of progress.completedChecks) m[id] = true;
    return m;
  }, [progress.completedChecks]);

  const masteredSections = useMemo<Record<string, boolean>>(() => {
    const out: Record<string, boolean> = {};
    const checksBySec = new Map<string, string[]>();
    for (const mc of MICRO_CHECKS) {
      const list = checksBySec.get(mc.section) ?? [];
      list.push(mc.id);
      checksBySec.set(mc.section, list);
    }
    for (const [sec, ids] of checksBySec.entries()) {
      if (ids.every((id) => Boolean(completedMap[id]))) out[sec] = true;
    }
    if (g1Passed) out['1.1'] = true;
    if (g2Passed) out['1.2'] = true;
    if (g3Passed) out['1.3'] = true;
    if (g4Passed) out['1.5'] = true;
    if (Object.values(progress.challengeScores).some(Boolean)) out['1.7'] = true;
    return out;
  }, [completedMap, g1Passed, g2Passed, g3Passed, g4Passed, progress.challengeScores]);

  const activeSecMeta = useMemo(
    () => CH01_SECTIONS.find((s) => s.num === activeSec) ?? CH01_SECTIONS[0],
    [activeSec],
  );
  const activeLine: MainlineKey = activeSecMeta.mainline ?? 'scale';

  const s5Terms = useMemo(() => hertzTerms(s5.rLambda), [s5.rLambda]);
  const s5Power = useMemo(() => hertzComplexPower(s5.rLambda, 0.05, 1), [s5.rLambda]);
  const s6Budget = useMemo(() => computeLinkBudget(s6), [s6]);

  // Three-question contract progress flags
  const q1Done = g1Passed || Boolean(masteredSections['1.1']);
  const q2Done = g2Passed && g3Passed;
  const q3Done = g4Passed || Boolean(completedMap['MC-14']) || Boolean(completedMap['MC-15']);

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
        <ChapterNavControl currentChapter={1} />
        <span className="where num">
          {activeSecMeta.num} {activeSecMeta.shortTitle}
        </span>
        <span className="sp" />

        <nav className="lines" aria-label="本章三条主线">
          <span className={activeLine === 'scale' ? 'on' : ''} data-l="scale">
            <i />
            尺度
          </span>
          <span className={activeLine === 'escape' ? 'on' : ''} data-l="escape">
            <i />
            辐射机理
          </span>
          <span className={activeLine === 'ledger' ? 'on' : ''} data-l="ledger">
            <i />
            能量传输
          </span>
        </nav>

        <div className="capsule" title="交互预测与随堂自测完成进度">
          <b>进度</b>
          预测 {progress.passedGates.length}/4 · 自测 {progress.completedChecks.length}/{MICRO_CHECKS.length}
        </div>

        <button
          type="button"
          className="ibtn sm"
          onClick={() => setKernelOpen(true)}
          title="查看底层电磁计算引擎与 CODATA 精确常数"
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
      <nav className="rail" aria-label="章节因果导轨">
        {CH01_SECTIONS.map((s) => {
          const isOn = activeSec === s.num;
          const isDone = visitedSecs.has(s.num) && !isOn;
          return (
            <a
              key={s.id}
              href={`#sec-${s.num}`}
              data-l={s.mainline ?? 'scale'}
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

      {/* ---------- S0 Full-Bleed Light-Paper Hero ---------- */}
      <div id="sec-hero">
        <S0Hero freqHz={heroFreqHz} onFreqChange={setHeroFreqHz} />
      </div>

      {/* ---------- Main Textbook Sections ---------- */}
      <main>
        {/* ================= 1.0 开篇与三问契约 ================= */}
        <section className="sec" id="sec-1.0">
          <div className="eyebrow">
            <span className="n">1.0</span>
            <span className="ln" data-l="scale">
              电尺寸 · 辐射机理 · 能量传输
            </span>
            <span>约 45 分钟 · 零前置积分</span>
          </div>
          <h2>从充电线到手机天线：三个问题开启全书</h2>
          <p className="ask">
            <b>本章目标</b>
            借助直观物理图像、尺度标尺与六个交互仿真实验，系统建立电磁波的电尺寸概念，理解电磁波离开导线的辐射机理以及无线链路中的能量传输过程。
          </p>

          <p className="lead hasnote">
            充电数据线与手机中的 Wi-Fi 天线内部都流过交变电流，但前者将能量沿导线约束传输至负载，而后者仅凭约 3 cm 长的金属结构就能将电磁能量向自由空间辐射数十米。二者在物理机理上的根本差异是什么？
            <span className="mnote">
              <b>读法提示</b>
              本章不解一个积分，也不写旋度分量展开。你在这里建立的每一条物理直觉，第 2 章会用麦克斯韦方程与矢量磁位严格推出来。
              <span className="echo">→ 第 2 章 电磁场与辐射基础</span>
            </span>
          </p>

          <p>
            答案藏在三个层层递进的问题里。它们是本章的<strong>三问契约</strong>——当你读到 1.9 节时，这三张卡片会各自长出一条精确的物理定律。
          </p>

          <div className="q3 wide">
            <div>
              <span className="k">问题一 · 尺度（1.1）</span>
              <div className="q">为什么不同电台的天线，大到百米高塔、小到几毫米芯片？</div>
              <span className={`a${q1Done ? ' got' : ''}`}>
                {q1Done
                  ? '✓ 已掌握：波长 λ = c/(f√εr) 与电尺寸 ℓ/λ 决定一切。'
                  : '待揭晓：在 1.1 用金色比例尺量遍 9 个数量级频谱。'}
              </span>
            </div>
            <div>
              <span className="k">问题二 · 辐射机理（1.2–1.4）</span>
              <div className="q">交变电流局限于金属导体内，电磁波如何脱离导线并在真空中独立传播？</div>
              <span className={`a${q2Done ? ' got' : ''}`}>
                {q2Done
                  ? '✓ 已掌握：张开导线打破抵消 → 加速电荷制造扭折 → 位移电流接力飞行。'
                  : '待揭晓：在 1.2–1.4 分别从几何、电荷与场三个视角拆解。'}
              </span>
            </div>
            <div>
              <span className="k">问题三 · 能量传输（1.5–1.6）</span>
              <div className="q">能量离开发射机后，哪些被拴在天线身边？飞走的又去了哪？</div>
              <span className={`a${q3Done ? ' got' : ''}`}>
                {q3Done
                  ? '✓ 已掌握：kr = 1 划分无功近场与辐射远场；自由空间损耗由 1/r² 与有效口径共同决定。'
                  : '待揭晓：在 1.5–1.6 看清三项衰减与完整链路瀑布图。'}
              </span>
            </div>
          </div>

          <div className="bridge wide">
            <div className="take">
              <span className="lb">这一节只记住一件事</span>
              <p>天线的全部秘密只有两件：<strong>尺子够不够长</strong>（电尺寸），以及<strong>场能不能脱手</strong>（打破抵消与加速辐射）。</p>
            </div>
            <div className="next">
              <span className="lb">接下来去哪</span>
              <p>先拿出一把随频率伸缩的物理尺子，把“多高算高频”和“什么时候电路定律会失效”一次量清楚。</p>
              <a
                href="#sec-1.1"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-1.1');
                }}
              >
                进入 1.1 电磁波的尺度 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 1.1 尺度：频谱与物理波长 ================= */}
        <section className="sec" id="sec-1.1">
          <div className="eyebrow">
            <span className="n">1.1</span>
            <span className="ln" data-l="scale">
              主线一 · 尺度
            </span>
            <span>波长 · 介质缩短 · 电尺寸</span>
          </div>
          <h2>为什么 Wi-Fi 天线几厘米，长波电台几百米？</h2>
          <p className="ask">
            <b>核心追问</b>
            在电磁波的世界里，10 厘米算“长”还是算“短”？
          </p>

          <p className="hasnote">
            在真空中，所有电磁波无论频率高低都以同一个速度奔跑：光速{' '}
            <Formula tex="c = 299\,792\,458\ \text{m/s}" />。于是频率 <Formula tex="\T{phase}{f}" /> 越高，波在一个周期内跑过的距离——波长{' '}
            <Formula tex="\T{geom}{\lambda_0} = c / \T{phase}{f}" />（<span className="num">λ</span> 读作 lambda）——就越短。如果波钻进电路板或陶瓷等非磁性介质里，波速降为{' '}
            <Formula tex="c/\sqrt{\T{geom}{\varepsilon_r}}" />（<span className="num">ε</span> 读作 epsilon），波长也跟着按{' '}
            <Formula tex="1/\sqrt{\T{geom}{\varepsilon_r}}" /> 缩短。
            <span className="mnote">
              <b>工程直觉</b>
              Wi-Fi 2.45 GHz 在空气里 <Formula tex="\lambda_0 = 12.24\ \text{cm}" />，四分之一波长天线约 3.1 cm；放进相对介电常数{' '}
              <Formula tex="\varepsilon_r = 10" /> 的陶瓷介质中，可缩短至 9.7 mm——这正是蓝牙贴片天线能够集成到小型耳机内部的基本物理原理。
            </span>
          </p>

          <p>
            调节下方覆盖 <span className="num">3 kHz</span> 至 <span className="num">3 THz</span> 的三层频谱标尺，或直接选取典型工程实例，观察导线物理尺寸与工作波长之间的对应关系。
          </p>

          <div className="wide">
            <AntennaShowcasePlate antennaId="ch01-electrical-scale" />
          </div>

          {/* Sandbox S1 */}
          <div className="wide">
            <S1SpectrumRuler state={s1} onChange={patchS1} />
          </div>

          {/* Derivation D1 */}
          <div className="wide">
            <DerivationTheater
              spec={DERIVATIONS.D1}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={() => handlePassDeriv('D1')}
            />
          </div>

          {/* Circuit vs Field Criterion Card */}
          <div className="card" style={{ margin: '24px 0' }}>
            <div className="card-h">
              <span className="tag">判据</span>
              <span>电路还是场？决定性的不是频率，而是电尺寸 ℓ/λ</span>
            </div>
            <div className="card-b">
              <table className="cmp">
                <thead>
                  <tr>
                    <th>工程场景</th>
                    <th className="num">频率 f</th>
                    <th className="num">波长 λ</th>
                    <th className="num">物理尺寸 ℓ</th>
                    <th className="num">电尺寸 ℓ/λ</th>
                    <th>主导物理</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>桌上 1 m 手机充电线（50 Hz）</td>
                    <td className="num">50 Hz</td>
                    <td className="num">6 000 km</td>
                    <td className="num">1 m</td>
                    <td className="num">1.7×10⁻⁷</td>
                    <td>绝对集总电路（基尔霍夫完全精确）</td>
                  </tr>
                  <tr>
                    <td>西电东送 5 000 km 交流特高压网</td>
                    <td className="num">50 Hz</td>
                    <td className="num">6 000 km</td>
                    <td className="num">5 000 km</td>
                    <td className="num c-warn">0.83 λ</td>
                    <td><strong>必须按波动与传输线处理！</strong>哪怕它只有 50 Hz</td>
                  </tr>
                  <tr>
                    <td>5 GHz Wi-Fi 路由器里的 10 cm PCB 走线</td>
                    <td className="num">5 GHz</td>
                    <td className="num">2.86 cm (FR-4)</td>
                    <td className="num">10 cm</td>
                    <td className="num c-warn">3.50 λ</td>
                    <td>波动主导：走线就是传输线，拐角不慎就变天线</td>
                  </tr>
                </tbody>
              </table>
              <div className="row" style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="ibtn sm"
                  onClick={() =>
                    handleSyncSandbox('S1', {
                      freqHz: 50,
                      mediumOn: false,
                      showStructure: true,
                      ellM: 5_000_000,
                    })
                  }
                >
                  把 S1 切到 50 Hz · 5000 km 电网验证
                </button>
                <button
                  type="button"
                  className="ibtn sm"
                  onClick={() =>
                    handleSyncSandbox('S1', {
                      freqHz: 5e9,
                      mediumOn: true,
                      epsR: 4.4,
                      showStructure: true,
                      ellM: 0.1,
                    })
                  }
                >
                  把 S1 切到 5 GHz · FR-4 10 cm 走线
                </button>
              </div>
            </div>
          </div>

          {/* Gate G1 */}
          <GateCard
            id="G1"
            title="将天线集成至 12 cm 手机机身"
            task="在上方 S1 频谱标尺上调节频率，找出使自由空间四分之一波长天线（λ₀/4）恰好可装入 12 cm 手机机身的最低工作频率（允许误差 ±2%）。"
            passed={g1Passed}
            statusChips={[
              { label: `当前 f = ${formatFreq(s1.freqHz)}`, ok: g1CurrentOk },
              {
                label: `λ₀/4 = ${formatLength(s1QuarterM)}`,
                ok: g1CurrentOk,
                warn: !g1CurrentOk,
              },
              {
                label: g1SweetSpot ? '刚好卡住 12 cm 下限' : g1CurrentOk ? '塞得下，还可再压低频率' : '目标 ≤ 12.0 cm',
                ok: g1SweetSpot,
                warn: !g1CurrentOk,
              },
            ]}
            hintText="要让 λ₀/4 ≤ 0.12 m，需要 λ₀ ≤ 0.48 m，把频率拖到 625 MHz 以上试试看。"
            passMessage={
              g1SweetSpot
                ? '精准命中！f ≈ 625 MHz 正是自由空间 λ₀/4 = 12.0 cm 的物理下限——这就是为什么手机蜂窝通信的低频段（700 MHz 黄金频段）几乎贴着机身长度的物理极限。'
                : '已满足 12 cm 机身尺寸约束。将频率回调至 625 MHz 附近可观察到恰好等于 12 cm 的临界频率；若采用高介电常数陶瓷介质，200 MHz 频段同样可大幅缩短物理长度。'
            }
            extraAction={{
              label: '解锁实验：在 εr = 10 陶瓷里再试 200 MHz',
              onClick: () =>
                handleSyncSandbox('S1', {
                  freqHz: 200e6,
                  mediumOn: true,
                  epsR: 10,
                  showStructure: true,
                  ellM: 0.12,
                }),
            }}
          />

          {/* Misconception M8 */}
          <MisconceptionCard item={MISCONCEPTIONS.M8} onTryPreset={handleSyncSandbox} />

          {/* Micro-checks 1.1 */}
          <MicroCheckGroup
            section="1.1"
            checks={MICRO_CHECKS.filter((c) => c.section === '1.1')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />

          <div className="bridge wide">
            <div className="take">
              <span className="lb">1.1 带走一句话</span>
              <p>判断要不要动用电磁波思维，不看频率绝对高低，只看<strong>电尺寸 ℓ/λ</strong>；进入介电常数 εr 的材料，波长自动缩为 1/√εr。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>明确了波长尺度后还需回答下一个问题：即使将 2.45 GHz 高频信号馈入 1 m 长的平行双线，它依然几乎不辐射。下一节通过将双线末端张开，分析辐射产生的几何条件。</p>
              <a
                href="#sec-1.2"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-1.2');
                }}
              >
                进入 1.2 双线张成偶极子 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 1.2 辐射机理（几何条件）：双线张成偶极子 ================= */}
        <section className="sec" id="sec-1.2">
          <div className="eyebrow">
            <span className="n">1.2</span>
            <span className="ln" data-l="escape">
              主线二 · 辐射机理（几何条件）
            </span>
            <span>反向电流抵消 · V 形偶极子 · 辐射电阻</span>
          </div>
          <h2>为什么平行双线几乎不辐射，末端张开后却能有效辐射？</h2>
          <p className="ask">
            <b>核心追问</b>
            两根平行导线和一根半波天线，流着同频率的交变电流，差别究竟在哪？
          </p>

          <p className="hasnote">
            在双线传输线里，往返两根导线紧贴在一起（间距 <Formula tex="s \ll \lambda" />），电流大小相等、方向相反。站在远处看，两根线激发的电磁场几乎在同一时刻抵达，却正负反相——于是它们在远场互相抵消，能量只能被锁在两根线的夹缝里往前送。
            <span className="mnote">
              <b>73.08 Ω vs 73.13 Ω</b>
              本书计算引擎采用 CODATA 精确真空波阻抗 <Formula tex="\eta_0 = \mu_0 c = 376.7303\ \Omega" />，算得半波振子辐射电阻为{' '}
              <span className="num">73.08 Ω</span>；许多纸质教材取近似值 <Formula tex="\eta_0 \approx 120\pi = 376.99\ \Omega" />，所以印成{' '}
              <span className="num">73.13 Ω</span>。两者相差 0.07%，皆源自同一个物理积分。
              <span className="echo">→ 第 3 章 线天线与输入阻抗</span>
            </span>
          </p>

          <p>
            请将双线末端逐步向外张开，观察张角 <Formula tex="\T{geom}{\gamma}" />（<span className="num">γ</span> 读作 gamma）从{' '}
            <span className="num">0°</span> 张到 <span className="num">180°</span> 时，两臂上的电流方向如何由<strong>反向抵消</strong>转变为<strong>同向叠加</strong>，同时观察右侧数值积分所得辐射电阻{' '}
            <Formula tex="\T{current}{R_{\mathrm{rad}}}" /> 又如何从近乎零一路跃升到 <span className="num">73.08 Ω</span>。
          </p>

          {/* Sandbox S2 */}
          <div className="wide">
            <S2VDipole state={s2} onChange={patchS2} />
          </div>

          {/* Derivation D2 */}
          <div className="wide">
            <DerivationTheater
              spec={DERIVATIONS.D2}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={() => handlePassDeriv('D2')}
            />
          </div>

          <div className="insight">
            <strong>几何本质：</strong>传输线刻意用紧贴的反向电流把场“扣”在两线之间；天线做的恰恰相反——把末端张开成半个波长，让本来互相抵消的两股电流变成同向接力，场线不再回缩，而是甩向整个空间。
          </div>

          {/* Gate G2 */}
          <GateCard
            id="G2"
            title="把倒 V 天线调到天然匹配 50 Ω 同轴线"
            task="工程里常用的同轴馈线特征阻抗是 50 Ω，而拉直的 180° 半波振子是 73.08 Ω。在 S2 中固定单臂长 ℓa = 0.25λ，拖动张角 γ，让辐射电阻 Rrad 落进 50 Ω ± 2 Ω 区间。"
            passed={g2Passed}
            statusChips={[
              { label: `张角 γ = ${s2.gamma.toFixed(0)}°` },
              { label: `单臂 ℓa = ${s2.armLambda.toFixed(2)}λ` },
              {
                label: `Rrad = ${s2Metrics.rRadOhm.toFixed(2)} Ω`,
                ok: g2CurrentOk,
                warn: !g2CurrentOk,
              },
            ]}
            hintText="γ = 180° 时是 73.08 Ω，往下折成“倒 V”形（大概 100°–115° 之间）电阻会自然落到 50 Ω。"
            passMessage="漂亮！在 γ ≈ 107° 左右，倒 V 偶极子的辐射电阻正好落到 50 Ω，连额外的阻抗匹配网络都省了——这就是业余无线电和野外短波架设最钟爱“倒 V 天线”的真正原因。"
          />

          {/* Misconceptions M4 & M7 */}
          <MisconceptionCard item={MISCONCEPTIONS.M4} onTryPreset={handleSyncSandbox} />
          <MisconceptionCard item={MISCONCEPTIONS.M7} onTryPreset={handleSyncSandbox} />

          {/* Micro-checks 1.2 */}
          <MicroCheckGroup
            section="1.2"
            checks={MICRO_CHECKS.filter((c) => c.section === '1.2')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />

          <div className="bridge wide">
            <div className="take">
              <span className="lb">1.2 带走一句话</span>
              <p>辐射电阻 <Formula tex="R_{\mathrm{rad}}" /> 并非导体欧姆损耗电阻，而是表征天线向自由空间辐射功率能力的等效参数；将平行双线张开，本质上是解除两导线反向电流在远场的相消干涉。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>从宏观几何上看，张开导线解除了电流抵消；从微观物理上看，究竟是什么运动机制促使电场产生向外传播的横向扰动？下一节从单个电荷的运动规律展开分析。</p>
              <a
                href="#sec-1.3"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-1.3');
                }}
              >
                进入 1.3 加速电荷的扭折 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 1.3 辐射机理（源机制）：加速电荷的扭折 ================= */}
        <section className="sec" id="sec-1.3">
          <div className="eyebrow">
            <span className="n">1.3</span>
            <span className="ln" data-l="escape">
              主线二 · 辐射机理（源机制）
            </span>
            <span>光速延迟 · 电场扭折 · 拉莫尔辐射</span>
          </div>
          <h2>什么东西动了才会辐射？——加速电荷的扭折</h2>
          <p className="ask">
            <b>核心追问</b>
            匀速运动的电荷能发射电磁波吗？为什么导线里的电流必须“交变”？
          </p>

          <p className="hasnote">
            电磁场的消息不能瞬时传遍宇宙——它最快只能以光速 <Formula tex="c" /> 向外广播。如果一颗电荷一直静止，或一直匀速直线运动，所有远近观察者收到的消息都是彼此自洽的，电场线永远是笔直的放射线，没有任何“折痕”。
            <span className="mnote">
              <b>Tsien (1972) 精确构造</b>
              下方 S3 画布上的每一条青色电场线都不是手绘曲线，而是由计算引擎严格求解推迟时间方程 <Formula tex="t_{\mathrm{ret}} = t - R/c" /> 实时算出的精确电场线；右侧探针直接调用 Liénard–Wiechert 精确场公式。
            </span>
          </p>

          <p>
            只有当电荷发生<strong>加速或减速</strong>（持续时间为 <Formula tex="\T{phase}{\tau}" />，<span className="num">τ</span> 读作 tau），在光速球壳{' '}
            <Formula tex="R = c t" /> 内外就会出现“新位置”与“旧位置”的衔接错位。电场线必须沿着球壳拐一个急弯——这个以光速膨胀的横向折痕（<Formula tex="\T{efield}{E_\theta}" />，<span className="num">θ</span> 读作 theta），就是电磁辐射本身。
          </p>

          {/* Sandbox S3 */}
          <div className="wide">
            <S3AcceleratingCharge
              state={s3}
              onChange={patchS3}
              onGateG3Pulse={(ratio) => setS3PeakRatio((prev) => Math.max(prev, ratio))}
            />
          </div>

          {/* Derivation D3 */}
          <div className="wide">
            <DerivationTheater
              spec={DERIVATIONS.D3}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={() => handlePassDeriv('D3')}
            />
          </div>

          {/* Larmor Formula Conclusion Card */}
          <div className="card" style={{ margin: '24px 0' }}>
            <div className="card-h">
              <span className="tag">核心定律</span>
              <span>拉莫尔（Larmor）辐射功率公式（非相对论 v ≪ c）</span>
            </div>
            <div className="card-b">
              <Formula
                display
                tex="\T{beam}{P} = \frac{\T{current}{q^2 a^2}}{6\pi\varepsilon_0 c^3}"
              />
              <p style={{ margin: '8px 0 0', fontSize: 14, lineHeight: '24px', color: 'var(--c-ink2)' }}>
                辐射功率与电荷加速度的平方 <Formula tex="\T{current}{a^2}" /> 成正比。静止（<Formula tex="a=0" />）或匀速（<Formula tex="a=0" />）时{' '}
                <Formula tex="P = 0" />。而在交流天线里，电子以角频率 <Formula tex="\omega = 2\pi f" /> 往复简谐振荡，加速度峰值正比于{' '}
                <Formula tex="\omega^2" />——持续不断的加速，就是天线源源不断辐射电磁波的微观发动机。
              </p>
            </div>
          </div>

          {/* Gate G3 */}
          <GateCard
            id="G3"
            title="制造一圈肉眼可见的辐射波前"
            task="先在 S3 切到「匀速」，确认横向场比值 |Eθ|/|Er| 始终接近 0；再切到「猛推」「急刹」「简谐振荡」或「手动拖拽」任意一种加速动作，让右侧探针捕获到 |Eθ|/|Er| ≥ 0.05 的辐射扭折。"
            passed={g3Passed}
            statusChips={[
              { label: `当前运动：${s3.preset}` },
              {
                label: `峰值 |Eθ|/|Er| = ${s3PeakRatio.toFixed(3)}`,
                ok: s3PeakRatio >= 0.05,
                warn: s3PeakRatio < 0.05,
              },
            ]}
            hintText="点击 S3 工具栏的「猛推」或「简谐振荡」，等橙色光速波前掠过画布上的探针圆点即可触发。"
            passMessage="捕获成功！只有当速度发生变化（a ≠ 0），横向分量 Eθ 才会在光速波前上爆发。而且注意看方向：沿着加速度正前/正后方（θ = 0°/180°）扭折为零，垂直于加速度方向（θ = 90°）扭折最强——这正是偶极子天线“顶上没信号、侧面最强”的根源。"
          />

          {/* Misconceptions M2 & M3 */}
          <MisconceptionCard item={MISCONCEPTIONS.M2} onTryPreset={handleSyncSandbox} />
          <MisconceptionCard item={MISCONCEPTIONS.M3} onTryPreset={handleSyncSandbox} />

          {/* Micro-checks 1.3 */}
          <MicroCheckGroup
            section="1.3"
            checks={MICRO_CHECKS.filter((c) => c.section === '1.3')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />

          <div className="bridge wide">
            <div className="take">
              <span className="lb">1.3 带走一句话</span>
              <p><strong>静态不辐射，匀速不辐射，只有加速才辐射</strong>；辐射场是光速有限导致的电场线横向扭折，且沿加速方向为零、垂直方向最强。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>电荷只是把第一脚踢了出去。一旦电磁波离开导线进入茫茫真空，周围再也没有任何电荷和导线——谁来托着它飞越亿万公里？</p>
              <a
                href="#sec-1.4"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-1.4');
                }}
              >
                进入 1.4 麦克斯韦双向接力 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 1.4 辐射机理（场耦合）：麦克斯韦双向接力 ================= */}
        <section className="sec" id="sec-1.4">
          <div className="eyebrow">
            <span className="n">1.4</span>
            <span className="ln" data-l="escape">
              主线二 · 辐射机理（场耦合）
            </span>
            <span>法拉第感应 · 位移电流 · 波阻抗 η₀</span>
          </div>
          <h2>波脱离导线后靠什么飞过真空？——麦克斯韦的双向接力</h2>
          <p className="ask">
            <b>核心追问</b>
            真空里既没有空气分子也没有导体电流，电磁波凭什么自己往前跑？
          </p>

          <p className="hasnote">
            声音需要空气分子撞来撞去才能传播，所以宇宙真空是死寂的。但电磁波不需要任何介质——它的接力棒就在电场{' '}
            <Formula tex="\T{efield}{\mathbf{E}}" /> 和磁场 <Formula tex="\T{hfield}{\mathbf{H}}" /> 自己手里：变化的磁场按法拉第定律激发新电场，而变化的电场按麦克斯韦补上的<strong>位移电流</strong>{' '}
            <Formula tex="\T{efield}{\varepsilon_0 \partial \mathbf{E}/\partial t}" /> 激发新磁场。你推我一把，我推你一把，便以光速{' '}
            <Formula tex="c = 1/\sqrt{\mu_0\varepsilon_0}" /> 自举前行。
            <span className="mnote">
              <b>1865 年的纸上惊雷</b>
              麦克斯韦把位移电流写进安培定律后，只用实验室测出的静电常数 <Formula tex="\varepsilon_0" /> 与静磁常数{' '}
              <Formula tex="\mu_0" />，就在纸上算出了波速 <Formula tex="1/\sqrt{\mu_0\varepsilon_0} \approx 3.0\times 10^8\ \text{m/s}" />——它与当时的光速测量值几乎一致。人类第一次知道：光就是电磁波。
            </span>
          </p>

          <p>
            下面这个 1D 数值仿真里，左侧红色电流片只管在 <span className="num">x = 0</span> 处震动。你可以切换到<strong>单步 FDTD 蛙跳模式</strong>直观看“法拉第半步”和“安培半步”如何轮流把波推向右方，更可以一键<strong>关掉位移电流</strong>——看看麦克斯韦如果没有写下那一项，宇宙会变成什么样。
          </p>

          {/* Sandbox S4 */}
          <div className="wide">
            <S4MaxwellRelay state={s4} onChange={patchS4} />
          </div>

          {/* Derivation D4 */}
          <div className="wide">
            <DerivationTheater
              spec={DERIVATIONS.D4}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={() => handlePassDeriv('D4')}
            />
          </div>

          <div className="insight">
            <strong>真空波阻抗 <Formula tex="\eta_0" />（<span className="num">η</span> 读作 eta）：</strong>
            在自由飞行的平面电磁波里，电场与磁场不仅步调一致（<strong>同相</strong>，同时达峰、同时过零），它们的振幅比还永远锁定在一个自然常数上：
            <Formula tex="|\T{efield}{E}|/|\T{hfield}{H}| = \sqrt{\mu_0/\varepsilon_0} = 376.73\ \Omega" />。
          </div>

          {/* Misconception M6 */}
          <MisconceptionCard item={MISCONCEPTIONS.M6} onTryPreset={handleSyncSandbox} />

          {/* Micro-checks 1.4 */}
          <MicroCheckGroup
            section="1.4"
            checks={MICRO_CHECKS.filter((c) => c.section === '1.4')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />

          <div className="bridge wide">
            <div className="take">
              <span className="lb">1.4 带走一句话</span>
              <p>没有位移电流 <Formula tex="\varepsilon_0 \partial E/\partial t" /> 就没有电磁波；在自由行进的电磁波里，<strong>E 与 H 互相垂直、垂直于传播方向，且严格同相</strong>。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>既然我们既看到了“拴在导线周围的静场”，又看到了“脱手飞走的辐射场”，那它们在天线周围到底在哪里分家？</p>
              <a
                href="#sec-1.5"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-1.5');
                }}
              >
                进入 1.5 近场与远场的三项衰减 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 1.5 能量传输（近远场）：三项衰减 ================= */}
        <section className="sec" id="sec-1.5">
          <div className="eyebrow">
            <span className="n">1.5</span>
            <span className="ln" data-l="ledger">
              主线三 · 能量传输（近远场）
            </span>
            <span>1/r³ · 1/r² · 1/r · kr = 1 分界</span>
          </div>
          <h2>为什么有的能量飞走，有的被拴在天线身边？</h2>
          <p className="ask">
            <b>核心追问</b>
            为什么 NFC 刷卡必须贴到几厘米以内，而广播电台能覆盖整座城市？
          </p>

          <p className="hasnote">
            离一根小天线距离为 <Formula tex="r" /> 的地方，电场其实同时叠着三项：按 <Formula tex="1/r^3" /> 骤降的<strong>准静态项</strong>、按{' '}
            <Formula tex="1/r^2" /> 衰减的<strong>感应项</strong>，以及衰减最慢的 <Formula tex="1/r" /> <strong>辐射项</strong>。前两项对应天线的感应近场储能——前半个周期能量由源输入近场，后半个周期返回电路，一个周期内的净输出有功功率为零；只有{' '}
            <Formula tex="1/r" /> 这一项对应的坡印亭能流按 <Formula tex="1/r^2" /> 衰减，乘以半径为 <Formula tex="r" /> 的球面积{' '}
            <Formula tex="4\pi r^2" /> 后恰好是常数，才能一去不回头地飞往远方。
            <span className="mnote">
              <b>精确流函数等值线</b>
              下方 S5 左侧画布不是示意动画，而是由计算引擎采用 marching-squares 算法实时提取赫兹偶极子精确流函数{' '}
              <Formula tex="\Psi(r,\theta,t)" /> 的等值线。你直观看到的“闭合脱壳”，正是精确解析解本身的几何拓扑。
            </span>
          </p>

          <p>
            拖动左侧画布中的观察球面（或调节右侧的 <Formula tex="r/\lambda" /> 标尺），把球面推近、拉远，同时盯着右侧双对数图上那三条斜率分别为{' '}
            <span className="num">-3</span>、<span className="num">-2</span>、<span className="num">-1</span> 的直线在哪里交汇成一点。
          </p>

          {/* Sandbox S5 */}
          <div className="wide">
            <S5ThreeTerms state={s5} onChange={patchS5} />
          </div>

          {/* Derivation D5 */}
          <div className="wide">
            <DerivationTheater
              spec={DERIVATIONS.D5}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={() => handlePassDeriv('D5')}
            />
          </div>

          {/* Gate G4 */}
          <GateCard
            id="G4"
            title="找到近场与远场的精确十字路口"
            task="在 S5 中拖动观察球面或滑动距离滑块，找到 1/r³、1/r² 与 1/r 三项完全相等的交界位置（使 kr 落在 0.95 ~ 1.05 之间）。"
            passed={g4Passed}
            statusChips={[
              { label: `r/λ = ${s5.rLambda.toFixed(3)}` },
              {
                label: `kr = ${s5Kr.toFixed(3)}`,
                ok: g4CurrentOk,
                warn: !g4CurrentOk,
              },
              {
                label: `1/r³ : 1/r² : 1/r = ${s5Terms.term3.toFixed(2)} : ${s5Terms.term2.toFixed(2)} : ${s5Terms.term1.toFixed(2)}`,
                ok: g4CurrentOk,
              },
            ]}
            hintText="把 r/λ 拖到大约 0.159（也就是 λ / 2π）附近，右侧双对数图三条线会严丝合缝交于一点。"
            passMessage="正中交点！r = λ/(2π) ≈ 0.159λ（即 kr = 1）正是无功近场与辐射场的天然分界。对于 13.56 MHz 的 NFC 读卡器，λ/2π 高达 3.52 米，你刷手机那几厘米完全处在贴身储能的近场里，所以不会把信号广播到满大街。"
          />

          {/* Misconception M5 */}
          <MisconceptionCard item={MISCONCEPTIONS.M5} onTryPreset={handleSyncSandbox} />

          {/* Micro-checks 1.5 */}
          <MicroCheckGroup
            section="1.5"
            checks={MICRO_CHECKS.filter((c) => c.section === '1.5')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />

          <div className="bridge wide">
            <div className="take">
              <span className="lb">1.5 带走一句话</span>
              <p>天线的能量分成两本账：<strong>kr &lt; 1</strong> 是来回吞吐的无功储能近场（90° 相差）；<strong>kr &gt; 1</strong> 是单向远行的辐射实功率（同相）。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>当电磁波穿过 kr = 1 进入远场后，从发射机发出的 100 mW 究竟怎样一步步扣减、最终以十亿分之一瓦特被你手机听见？</p>
              <a
                href="#sec-1.6"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-1.6');
                }}
              >
                进入 1.6 链路功率瀑布图 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 1.6 能量传输（全链路）：从发射机到接收机 ================= */}
        <section className="sec" id="sec-1.6">
          <div className="eyebrow">
            <span className="n">1.6</span>
            <span className="ln" data-l="ledger">
              主线三 · 能量传输（系统链路）
            </span>
            <span>七站链路 · dB 定量核算 · 自由空间损耗</span>
          </div>
          <h2>一束电波从发射机到你手机，每一站发生了什么？</h2>
          <p className="ask">
            <b>核心追问</b>
            从 100 mW 发射功率到 -60 dBm 接收信号，整整消失的一亿倍功率主要掉在了哪一站？
          </p>

          <p className="hasnote">
            无线通信的功率跨越动辄十几个数量级（卫星链路里，发出去几十瓦，收回来只有一千万亿分之一瓦）。如果直接做乘除，满屏全是零；工程上统一用<strong>分贝（dB / dBm）</strong>把乘除变成加减，每一站只做一次“加增益”或“扣损耗”。
            <span className="mnote">
              <b>全书坐标</b>
              下方 S6 的七个方块正好对应整本教材的章节：馈线与匹配在第 3 章，天线增益在第 3–8 章，电波传播与路径损耗在第 9–12 章。
              <span className="echo">→ 第 9 章 无线电波传播基础</span>
            </span>
          </p>

          {/* 10-second dB crash course card */}
          <div className="card" style={{ margin: '18px 0 24px' }}>
            <div className="card-h">
              <span className="tag">10 秒速成</span>
              <span>分贝（dB / dBm）只需背 4 个数</span>
            </div>
            <div className="card-b">
              <div className="row" style={{ gap: 10 }}>
                <span className="tag-badge num">+3 dB ≈ ×2 倍</span>
                <span className="tag-badge num">+10 dB = ×10 倍</span>
                <span className="tag-badge num">0 dBm = 1 mW</span>
                <span className="tag-badge num">+20 dBm = 100 mW</span>
                <span className="tag-badge num">-90 dBm = 10⁻¹² W（1 pW）</span>
              </div>
              <p style={{ margin: '10px 0 0', fontSize: 13, lineHeight: '22px', color: 'var(--c-ink2)' }}>
                工程常用估算规律：<strong>传输距离加倍时，自由空间路径损耗增加 6 dB（接收功率降至 1/4）</strong>；在保持天线增益不变的条件下，工作频率加倍，损耗同样增加 <strong>6 dB</strong>。
              </p>
            </div>
          </div>

          {/* Sandbox S6 */}
          <div className="wide">
            <S6EnergyJourney state={s6} onChange={patchS6} />
          </div>

          {/* Misconception M1 */}
          <MisconceptionCard item={MISCONCEPTIONS.M1} onTryPreset={handleSyncSandbox} />

          {/* Engineering Case E1: GB 8702 Electromagnetic Safety & Ethics */}
          <div className="wide">
            <EngineeringCaseCard spec={ENGINEERING_CASES.E1} />
          </div>

          {/* What-If Strip (5 extreme thought experiments) */}
          <div className="wide">
            <WhatIfStrip items={WHAT_IF_CARDS} onApply={handleSyncSandbox} />
          </div>

          {/* Micro-checks 1.6 */}
          <MicroCheckGroup
            section="1.6"
            checks={MICRO_CHECKS.filter((c) => c.section === '1.6')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />

          <div className="bridge wide">
            <div className="take">
              <span className="lb">1.6 带走一句话</span>
              <p>在无线通信链路中，<strong>自由空间路径损耗（FSPL）通常是占比最大的衰减项</strong>；高频段 FSPL 增大并非由于自由空间对高频存在吸收，而是恒定增益参考天线的有效接收口径随 <Formula tex="\lambda^2" /> 减小所致。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>至此已建立起本章的基本分析方法。下面进入工程综合设计实验，针对三个典型无线系统场景开展频段选择、天线尺寸估算与链路参数论证。</p>
              <a
                href="#sec-1.7"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-1.7');
                }}
              >
                进入 1.7 综合设计实验：无线场景频段选型 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 1.7 综合设计实验（Capstone） ================= */}
        <section className="sec" id="sec-1.7">
          <div className="eyebrow">
            <span className="n">1.7</span>
            <span className="ln" data-l="ledger">
              综合设计实验 · Capstone
            </span>
            <span>六节点设计流程 · 物理约束校验 · 参数化练习 C1–C3</span>
          </div>
          <h2>综合设计实验：面向工程场景的频段选型</h2>
          <p className="ask">
            <b>角色切换</b>
            现在你不是读者，而是射频系统总师。每个场景都没有“标准答案”，只有受物理定律约束的工程权衡。
          </p>

          <p>
            任选一个官方工程案例（岸基对潜通信、智能手表三副天线、车载雷达），也可以输入你自己的候选频率。底层电磁计算引擎将实时核验<strong>天线物理尺寸、自由空间损耗、海水趋肤深度与电小天线 Chu 极限</strong>；若所选参数违背物理约束，系统将给出定量说明并提示修正。完成后可一键导出 Markdown《选频论证单》，再挑战下方的三道开放工程题。
          </p>

          <div className="wide">
            <WorkshopSection
              onJumpToS1={(freqHz, epsR) =>
                handleSyncSandbox('S1', {
                  freqHz,
                  mediumOn: typeof epsR === 'number' && epsR > 1.01,
                  epsR: epsR ?? 4.4,
                })
              }
              onJumpToS6={(freqHz, distanceM) => handleSyncSandbox('S6', { freqHz, distanceM })}
              onChallengeScore={handleChallengeScore}
            />
          </div>

          {/* Micro-check 1.7 (MC-16) */}
          <MicroCheckGroup
            section="1.7"
            checks={MICRO_CHECKS.filter((c) => c.section === '1.7')}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />

          <div className="bridge wide">
            <div className="take">
              <span className="lb">1.7 带走一句话</span>
              <p>工程选频永远是一场<strong>三角拔河</strong>：频率低则损耗小、绕射好，但天线大、带宽窄；频率高则天线小、带宽大，但路径损耗与介质吸收剧增。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>把视角再推向极限——当波长短到 1 毫米、或天线必须比波长小一百倍、或把太阳能从地球同步轨道打回地面时，今天的前沿工程师正在做什么？</p>
              <a
                href="#sec-1.8"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-1.8');
                }}
              >
                进入 1.8 前沿视野 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 1.8 前沿视野 ================= */}
        <section className="sec" id="sec-1.8">
          <div className="eyebrow">
            <span className="n">1.8</span>
            <span className="ln" data-l="scale">
              前沿视野
            </span>
            <span>太赫兹 · 太空输电 · 近场通信 · 超表面</span>
          </div>
          <h2>当尺度被推向极限：四个今天正在发生的工程前沿</h2>
          <p className="ask">
            <b>延展阅读</b>
            看似天马行空的未来技术，底色依然是这一章那几条简洁的物理尺子。
          </p>

          <div className="fcards wide" style={{ marginTop: 16 }}>
            {FRONTIER_CARDS.map((fc) => (
              <article key={fc.id} className="fcard">
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="tag-badge num">{fc.conceptRef}</span>
                  <span className="fwd-tag">{fc.forwardRef}</span>
                </div>
                <b>{fc.title}</b>
                <p style={{ margin: 0 }}>{fc.summary}</p>
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--c-ink)',
                    background: 'var(--c-sunk)',
                    padding: '6px 10px',
                    borderRadius: 6,
                    fontFamily: 'var(--f-mono)',
                  }}
                >
                  {fc.metricHighlight}
                </div>
                {fc.targetSandbox && fc.preset && (
                  <div style={{ marginTop: 'auto', paddingTop: 6 }}>
                    <button
                      type="button"
                      className="ibtn sm"
                      onClick={() => handleSyncSandbox(fc.targetSandbox!, fc.preset!)}
                    >
                      <Sparkles size={13} />
                      {fc.actionLabel ?? '在仿真实验中验证'}
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>

          <div className="bridge wide">
            <div className="take">
              <span className="lb">1.8 带走一句话</span>
              <p>从 1 毫米的 6G 太赫兹芯片到 4.5 公里宽的太空太阳能接收场，所有前沿设计都在用同一把尺子——<strong>波长 λ 与有效口径</strong>——做算术。</p>
            </div>
            <div className="next">
              <span className="lb">最后一节</span>
              <p>回顾本章开篇提出的三个核心问题，将第 1 章的 12 个核心概念整合为知识网络，并借助 10 张复习卡片巩固要点。</p>
              <a
                href="#sec-1.9"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-1.9');
                }}
              >
                进入 1.9 本章知识图谱与全书地图 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 1.9 回扣三问 · 知识图谱 · SRS · 整书地图 ================= */}
        <section className="sec" id="sec-1.9">
          <div className="eyebrow">
            <span className="n">1.9</span>
            <span className="ln" data-l="ledger">
              收束与延展
            </span>
            <span>核心问题回顾 · 知识图谱 · 主动复习 · 全书导览</span>
          </div>
          <h2>回扣三问契约与全书导航</h2>
          <p className="ask">
            <b>本章小结</b>
            将六个仿真实验建立的物理图像归纳为三条核心公式，并明确它们与后续章节的衔接关系。
          </p>

          {/* Final Three-Question Resolution */}
          <div className="q3 wide">
            <div>
              <span className="k">问题一 · 尺度（已解答）</span>
              <div className="q">天线尺寸为什么横跨 5 个数量级？</div>
              <div style={{ margin: '6px 0' }}>
                <Formula tex="\T{geom}{\lambda} = \frac{c}{\T{phase}{f}\sqrt{\T{geom}{\varepsilon_r}}},\quad \frac{\ell}{\lambda}\gtrsim 0.1" />
              </div>
              <span className="a got">谐振天线与波长同量级；电尺寸 ℓ/λ 决定何时从电路跨入场。</span>
            </div>
            <div>
              <span className="k">问题二 · 辐射机理（已解答）</span>
              <div className="q">电磁波如何脱离导线并在自由空间中传播？</div>
              <div style={{ margin: '6px 0' }}>
                <Formula tex="\T{beam}{P} \propto \T{current}{q^2 a^2},\quad c = \frac{1}{\sqrt{\mu_0\varepsilon_0}}" />
              </div>
              <span className="a got">张开导线打破反向抵消，加速电荷制造扭折，位移电流接力续飞。</span>
            </div>
            <div>
              <span className="k">问题三 · 能量传输（已解答）</span>
              <div className="q">能量哪些留下、哪些飞走、掉在哪？</div>
              <div style={{ margin: '6px 0' }}>
                <Formula tex="kr = 1 \iff r = \frac{\lambda}{2\pi},\quad \text{FSPL} = \left(\frac{4\pi d}{\lambda}\right)^2" />
              </div>
              <span className="a got">kr &lt; 1 为无功储能近场；远场链路靠 dB 定量核算，FSPL 是最大扣项。</span>
            </div>
          </div>

          {/* Interactive Knowledge Graph + SRS + Book Map */}
          <div className="wide">
            <KnowledgeGraph
              masteredSections={masteredSections}
              onJumpSection={(secId) => scrollToEl(`sec-${secId}`)}
              onSwitchChapter={onSelectChapter}
            />
          </div>

          {/* Chapter completion card */}
          <div className="card wide" style={{ marginTop: 32 }}>
            <div className="card-h">
              <BookOpen size={14} />
              <span>第 1 章学习档案</span>
              <span style={{ flex: 1 }} />
              <span className="num c-ok" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <CheckCircle2 size={14} />
                预测 {progress.passedGates.length}/4 · 推导 {progress.passedDerivs.length}/5 · 自测 {progress.completedChecks.length}/{MICRO_CHECKS.length}
              </span>
            </div>
            <div className="card-b">
              <p style={{ margin: 0, fontSize: 15, lineHeight: '26px', color: 'var(--c-ink2)' }}>
                至此，本章在不引入繁复积分运算的前提下完成了全书的物理概念奠基：建立了电尺寸标尺，理解了双线张开、电荷加速与位移电流在电磁辐射中的作用，明确了 <span className="num">kr = 1</span> 处的近远场分界，并完成了典型工程频段选型。下一站<strong>第 2 章《电磁场与辐射基础》</strong>将把这些物理直觉翻译成严密的麦克斯韦方程与推迟矢量磁位。
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* ---------- KernelPeek Inspection Drawer/Modal ---------- */}
      {kernelOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="电磁计算引擎基准校验"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            background: 'rgba(15, 17, 21, 0.55)',
            display: 'flex',
            justifyContent: 'flex-end',
          }}
          onClick={() => setKernelOpen(false)}
        >
          <div
            style={{
              width: 'min(480px, 94vw)',
              height: '100%',
              background: 'var(--c-panel)',
              borderLeft: '1px solid var(--c-rule2)',
              padding: '20px 24px',
              overflowY: 'auto',
              fontFamily: 'var(--f-ui)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Cpu size={16} />
                <strong style={{ fontSize: 16 }}>em-kernel 实时数值检视</strong>
              </div>
              <button
                type="button"
                className="ibtn sq"
                aria-label="关闭基准校验"
                onClick={() => setKernelOpen(false)}
              >
                <X size={15} />
              </button>
            </div>

            <p style={{ fontSize: 13, lineHeight: '20px', color: 'var(--c-ink2)', marginTop: 0 }}>
              本章六个交互仿真实验共享同一个零外部依赖的 Float64 物理引擎，拒绝任何手绘假场线或经验拟合公式。
            </p>

            <h4 style={{ margin: '18px 0 8px' }}>CODATA 精确物理常数</h4>
            <table className="cmp">
              <tbody>
                <tr>
                  <td>真空光速 c</td>
                  <td className="num">{C0.toLocaleString('en-US')} m/s</td>
                </tr>
                <tr>
                  <td>真空介电常数 ε₀</td>
                  <td className="num">{EPS0.toExponential(6)} F/m</td>
                </tr>
                <tr>
                  <td>真空磁导率 μ₀</td>
                  <td className="num">{MU0.toExponential(6)} H/m</td>
                </tr>
                <tr>
                  <td>真空波阻抗 η₀ = μ₀c</td>
                  <td className="num">{ETA0.toFixed(6)} Ω</td>
                </tr>
              </tbody>
            </table>

            <h4 style={{ margin: '18px 0 8px' }}>当前仿真实验实时参数快照</h4>
            <table className="cmp">
              <tbody>
                <tr>
                  <td>S1 频谱与介质</td>
                  <td className="num">
                    {formatFreq(s1.freqHz)} · λd = {formatLength(s1LamD)}
                  </td>
                </tr>
                <tr>
                  <td>S2 V 形振子积分</td>
                  <td className="num">
                    γ = {s2.gamma.toFixed(0)}° · Rrad = {s2Metrics.rRadOhm.toFixed(2)} Ω
                  </td>
                </tr>
                <tr>
                  <td>S3 推迟势探针</td>
                  <td className="num">
                    模式 {s3.preset} · 峰值 |Eθ|/|Er| = {s3PeakRatio.toFixed(3)}
                  </td>
                </tr>
                <tr>
                  <td>S4 1D 麦克斯韦</td>
                  <td className="num">
                    位移电流 {s4.displacementOn ? 'ON' : 'OFF'} · {s4.mode === 'run' ? '解析行波' : 'Yee FDTD S=1'}
                  </td>
                </tr>
                <tr>
                  <td>S5 赫兹偶极子三项</td>
                  <td className="num">
                    kr = {s5Kr.toFixed(3)} · |Q|/P = {s5Power.qOverP.toFixed(2)}
                  </td>
                </tr>
                <tr>
                  <td>S6 链路功率分配分析</td>
                  <td className="num">
                    FSPL = {s6Budget.fsplDb.toFixed(2)} dB · Pr = {s6Budget.prDbm.toFixed(2)} dBm
                  </td>
                </tr>
              </tbody>
            </table>

            <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--c-rule)' }}>
              <button
                type="button"
                className="ibtn sm"
                onClick={() => {
                  const empty: SavedProgress = {
                    completedChecks: [],
                    passedDerivs: [],
                    passedGates: [],
                    challengeScores: {},
                  };
                  setProgress(empty);
                  setS3PeakRatio(0);
                }}
              >
                重置本章学习进度
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
      </MathProse>
  );
}
