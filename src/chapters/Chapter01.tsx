import { WireOpening, ChargeOpening, MirrorOpening } from '../components/lesson/RadiationOpenings.tsx';
import { InquiryLesson } from '../components/lesson/InquiryLesson.tsx';
import { ChapterOpening } from '../publication/ChapterOpening.tsx';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import { HertzNotebook } from '../components/HertzNotebook.tsx';
import { DipolePlate, MatchExample } from '../components/DipolePlate.tsx';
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
import { getChapterMeta } from '../data/bookCatalog.ts';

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
  const ch1Meta = getChapterMeta(1);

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
  const s2Resistance = s2.gamma === 0 ? '有限间距双线模式'
    : Number.isFinite(s2Metrics.rRadOhm) ? `Rrad = ${s2Metrics.rRadOhm.toFixed(2)} Ω` : '馈点电流节点';
  const g2CurrentOk = s2.armLambda === 0.25 && s2Metrics.rRadOhm >= 48 && s2Metrics.rRadOhm <= 52;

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

        <div className="capsule" title="迁移练习与随堂自测完成进度">
          <b>进度</b>
          练习 {progress.passedGates.length}/4 · 自测 {progress.completedChecks.length}/{MICRO_CHECKS.length}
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
        <section className="hero-ch01"><div className="hero-ch01-inner">
          <ChapterOpening chapter={1} />
          <ChapterHeroStage stageId="ch01" controlledParam={Math.log10(heroFreqHz)} onParamChange={v => setHeroFreqHz(10 ** v)} />
        </div></section>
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
            <span>约 {ch1Meta.readMinutes} 分钟 · 零前置积分</span>
          </div>
          <h2>导线里的电子，走了多远？</h2>
          <p className="ask">
            <b>传播时延</b>
            发射天线中的电流开始振荡。六十米外，接收天线约在 200 纳秒后才有响应。跨过这六十米的，究竟是什么？
          </p>

          <p className="lead hasnote">
            发射天线里的电子只在原地附近往复运动。接收机一端，也有电子跟着动了起来。两者之间没有导线，隔着六十米空气。想一想，手机里短短几厘米的天线能做到这件事，旁边那根长得多的充电线，为什么通常很少把信号送到远处？
            <span className="mnote">
              <b>读法提示</b>
              想先试一试？到 1.2 折一折导线，在 1.3 换个方向观察，再到 1.4 换一支探针。每次只改一件事。
              <a className="echo" href="#ch01/1.2">从两根导线开始 →</a>
            </span>
          </p>

          <p>
            接收端测不到信号，能断定发射天线没有辐射吗？从导线的尺寸、形状和场的空间分布入手，可以把这个问题分成三步。
          </p>

          <div className="q3 wide">
            <div>
              <span className="k">问题一 · 尺度（1.1）</span>
              <div className="q">为什么不同电台的天线，大到百米高塔、小到几毫米芯片？</div>
              <span className={`a${q1Done ? ' got' : ''}`}>
                {q1Done
                  ? '同一根导线换了频率，占的波长数也会变。'
                  : '在 1.1 节试一试，频率升高十倍，波长怎么变？'}
              </span>
            </div>
            <div>
              <span className="k">问题二 · 辐射机理（1.2–1.4）</span>
              <div className="q">导线中明明有电流，为什么远处的探针会读零？</div>
              <span className={`a${q2Done ? ' got' : ''}`}>
                {q2Done
                  ? '先看各段导线发出的场怎样相加，再看自己站在哪里、测的是什么。'
                  : '在 1.2–1.4 试试三种不同的零读数。'}
              </span>
            </div>
            <div>
              <span className="k">问题三 · 能量传输（1.5–1.6）</span>
              <div className="q">能量离开发射机后，哪些被拴在天线身边？飞走的又去了哪？</div>
              <span className={`a${q3Done ? ' got' : ''}`}>
                {q3Done
                  ? '✓ 已掌握：电基本振子在 kr = 1 时无功与有功功率的大小相等；自由空间损耗由 1/r² 与有效口径共同决定。'
                  : '待揭晓：在 1.5–1.6 看清三项衰减与完整链路瀑布图。'}
              </span>
            </div>
          </div>

          <div className="bridge wide">
            <div className="take">
              <span className="lb">这一节只记住一件事</span>
              <p>远处的读数，既取决于<strong>天线怎样发射</strong>，也取决于<strong>你怎样观察</strong>。</p>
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
          <InquiryLesson id="1.1" />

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
              <p>把两根靠得很近的平行导线接上高频信号。两股电流一样大、方向相反，远处几乎测不到辐射。长度和频率都不变，只把末端张开，会怎样？</p>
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
          <InquiryLesson id="1.2" opening={WireOpening}>{(angle, setAngle) => <DipolePlate initialAngle={angle} onAngle={setAngle} onTransfer={gamma => handleSyncSandbox('S2', { gamma, armLambda: 0.25 })} />}</InquiryLesson>

          <h3>怎样知道整副天线一共发出了多少功率？</h3>
          <p>
            想象用一个很大的球面包住天线。把球面分成许多小块，算出每秒穿过每一块的能量，再相加。数学上，这就是对所有方向的辐射强度做积分。
          </p>
          <Formula display tex="P_{\mathrm{rad}}=\int_{4\pi} U(\theta,\varphi)\,\mathrm d\Omega" />
          <p>
            这里的 <Formula tex="\mathrm d\Omega" /> 是每一小块从天线中心看去所占的立体角。上图采用自由空间中细导线的正弦电流近似，把各个方向的贡献按立体角加起来，才得到直角时的 54.8%。
          </p>
          <p>
            从送入电流的接线处看，送往远方的功率也可以用一个熟悉的量来表示。设想一只电阻，让同样的正弦电流流过它，平均发热功率恰好等于天线的辐射功率。这只假想电阻的阻值就叫<strong>辐射电阻</strong>。用电流峰值计算，有
            <Formula tex="R_{\mathrm{rad}}=2P_{\mathrm{rad}}/|I_{\mathrm{in}}|^2" />。
          </p>
          <p>
            还有个细节。上图把两臂并拢到完全重合，真实的导线却总隔着一点距离。下面把张角调到 0°，再改变双线间距 <Formula tex="s" />，观察有限间距留下的残余场。这里的切面图按各自峰值归一化，只比较形状。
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
            <strong>为什么有的书写 73.13 Ω？</strong> 半波振子的同一个积分，取真空波阻抗约 376.73 Ω 时得到 73.08 Ω，取近似值 120π Ω 时得到 73.13 Ω。两者相差约 0.07%。
          </div>

          {/* Gate G2 */}
          <GateCard
            id="G2"
            title="把 V 形振子的辐射电阻调到 50 Ω 附近"
            task="工程里常用的同轴馈线特征阻抗是 50 Ω，而拉直的 180° 半波振子是 73.08 Ω。在 S2 中固定单臂长 ℓa = 0.25λ，拖动张角 γ，让辐射电阻 Rrad 落进 50 Ω ± 2 Ω 区间。"
            passed={g2Passed}
            statusChips={[
              { label: `张角 γ = ${s2.gamma.toFixed(0)}°` },
              { label: `单臂 ℓa = ${s2.armLambda.toFixed(2)}λ` },
              {
                label: s2Resistance,
                ok: g2CurrentOk,
                warn: !g2CurrentOk,
              },
            ]}
            hintText="从 90° 开始慢慢增大张角。在 106° 和 107° 时，辐射电阻分别约为 49.78 Ω 和 50.36 Ω。"
            passMessage="辐射电阻已进入目标区间。能否直接接上 50 Ω 馈线，还要看天线的损耗电阻和输入电抗。"
          />
          <MatchExample />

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
              <p>一支探针告诉你一个方向的强弱。要知道天线总共发出了多少功率，得把整个球面上的贡献加起来。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>两根导线发出的场可以在远处抵消。假如只剩一颗振动的电荷，还有哪个方向收不到辐射？</p>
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
          <InquiryLesson id="1.3" opening={ChargeOpening} />

          <p className="hasnote">
            以发射电流开始变化的时刻为零点。离天线 3 米的探针约等了 10 纳秒，60 米外的探针却要等 200 纳秒。就在这段间隔里，近处的场已经改变，远处的场还保留着先前的样子。两片区域之间是什么样的？
            <span className="mnote">
              <b>一条场线表示什么？</b>
              沿青色曲线取切线，就是此刻当地的电场方向。曲线不表示电子的运动轨迹。探针在时刻 t 读到的场与电荷在较早时刻 <Formula tex="t_{\mathrm{ret}} = t - R/c" /> 的运动有关。
            </span>
          </p>

          <p>
            在下面的实验里选<strong>“猛推”</strong>。让原本静止的电荷加速一小段时间 <Formula tex="\tau" />，再匀速前进。看那圈向外扩展的弯折。低速近似下，弯折所在的薄层厚约 <Formula tex="c\tau" />。沿加速度方向，场线几乎笔直。转到侧面，弯折最明显。刚才图里的横向分量，在这里有了形状。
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
              <p>对低速运动的点电荷，远区辐射场取决于加速度垂直于视线的分量。沿轴测到零，换个方向再看。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>如果你不能换位置，只能换仪器呢？在一块反射板前，电场探针读零的地方，磁场探针会读到多少？</p>
              <a
                href="#sec-1.4"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-1.4');
                }}
              >
                进入 1.4 换一支探针 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 1.4 辐射机理（场耦合）：麦克斯韦双向接力 ================= */}
        <section className="sec" id="sec-1.4">
          <InquiryLesson id="1.4" opening={MirrorOpening} />

          <h3>电场读零的地方，相隔多远？</h3>
          <p>
            回到理想金属板。把探针在各个位置测到的稳态幅度连成曲线，就得到下面的图。从一个电场零点走到下一个，中途会经过几个磁场零点？
          </p>
          <HertzNotebook />
          <h3>离开导线以后，场的变化怎样传到下一处？</h3>
          <p>
            现在只剩一列向前传播的波。想象你在相邻两处同时量电场。两处的电场有差别，夹在中间的磁场就会随时间变化。反过来，磁场在空间里的变化也和电场随时间的变化有关。在这个一维例子里，这就是下面两条定律的意思。
          </p>
          <p className="hasnote">
            在没有自由电荷和传导电流的真空里，法拉第定律把电场的旋度与磁场的时间变化联系起来。安培–麦克斯韦定律中的<strong>位移电流密度</strong>
            <Formula tex="\T{efield}{\varepsilon_0 \partial \mathbf{E}/\partial t}" /> 则把磁场的旋度与电场的时间变化联系起来。联立这两个关系，得到的波动方程允许场以
            <Formula tex="c = 1/\sqrt{\mu_0\varepsilon_0}" /> 传播。
            <span className="mnote">
              <b>1865 年的纸上惊雷</b>
              麦克斯韦把位移电流写进安培定律后，只用实验室测出的静电常数 <Formula tex="\varepsilon_0" /> 与静磁常数{' '}
              <Formula tex="\mu_0" />，就在纸上算出了波速 <Formula tex="1/\sqrt{\mu_0\varepsilon_0} \approx 3.0\times 10^8\ \text{m/s}" />——它与当时的光速测量值几乎一致。人类第一次知道：光就是电磁波。
            </span>
          </p>

          <p>
            在下面的一维实验中，电流片位于 x = 0 处。切换到单步模式，看 FDTD 算法怎样错开半个时间步更新电场和磁场。这个先后次序来自离散计算。在真空中沿单一方向传播的均匀平面波里，同一地点的电场与磁场同相。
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
              <p>单列均匀平面行波的电场和磁场同相。加入反射波后，电场最弱的地方，磁场反而可能最强。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>探针测到很强的场，能说明有很多能量正往远处走吗？把探针带回天线旁边，比较不同距离上的读数。</p>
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
          <InquiryLesson id="1.5" />

          <p className="hasnote">
            把天线简化成一小段交变电流，从侧面逐渐走远。距离每翻一倍，横向电场中的三项就各自缩小到原来的八分之一、四分之一和二分之一。它们依次叫<strong>准静态项</strong>、<strong>感应项</strong>和<strong>辐射项</strong>。近处三项都值得留意，走得足够远，衰减最慢的辐射项就占了主导。
            <span className="mnote">
              <b>精确流函数等值线</b>
              下方 S5 左侧画布不是示意动画，而是由计算引擎采用 marching-squares 算法实时提取赫兹偶极子精确流函数{' '}
              <Formula tex="\Psi(r,\theta,t)" /> 的等值线。你直观看到的“闭合脱壳”，正是精确解析解本身的几何拓扑。
            </span>
          </p>

          <p>
            再想想 1.2 节那个包住天线的球面。半径翻倍，面积变成四倍。远区场幅降到一半，单位面积上通过的平均功率降到四分之一。两者相乘，穿过整个球面的辐射功率恰好不变。拖动下图的球面，看看三项的幅度在哪里相等。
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
            task="在 S5 中拖动观察球面或滑动距离滑块，找到 横向电场中三项幅度相等的位置（使 kr 落在 0.95 ~ 1.05 之间）。"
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
            passMessage="在 kr = 1 处，三项一样长，相位却不同。把探针再挪远一点，三项仍然都在。第 2 章会把它们画成三支箭头，看看加起来还剩多少。"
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
              <p><strong>kr = 1</strong> 标出这个电流元三项幅度相等的位置。场随距离连续变化，估算远场还得看天线尺寸和允许的误差。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>发射天线向周围空间辐射功率，接收天线只能截取其中一小部分。如果发射机输出 100 mW，怎样估算接收端能拿到多少？</p>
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
          <InquiryLesson id="1.6" />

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
          <InquiryLesson id="1.7" />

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
          <InquiryLesson id="1.8" />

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
          <h2>接收端读数为零，能推断出什么？</h2>
          <p className="ask">
            <b>本章小结</b>
            发射天线有电流，接收端却测不到信号。改变观察方向、转动接收天线、把电场探针换成磁场探针，分别能检验哪一种解释？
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
              <span className="a got">加速电荷产生辐射，不同部分发出的场按方向和相位叠加。离开导线后，变化的电磁场仍能在真空中传播。</span>
            </div>
            <div>
              <span className="k">问题三 · 能量传输（已解答）</span>
              <div className="q">能量哪些留下、哪些飞走、掉在哪？</div>
              <div style={{ margin: '6px 0' }}>
                <Formula tex="kr = 1 \iff r = \frac{\lambda}{2\pi},\quad \text{FSPL} = \left(\frac{4\pi d}{\lambda}\right)^2" />
              </div>
              <span className="a got">kr = 1 时电流元的三项横向电场幅度相等。进入远区后，可以用链路预算估算接收功率。</span>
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
                练习 {progress.passedGates.length}/4 · 推导 {progress.passedDerivs.length}/5 · 自测 {progress.completedChecks.length}/{MICRO_CHECKS.length}
              </span>
            </div>
            <div className="card-b">
              <p style={{ margin: 0, fontSize: 15, lineHeight: '26px', color: 'var(--c-ink2)' }}>
                至此，本章在不引入繁复积分运算的前提下完成了全书的物理概念奠基：建立了电尺寸标尺，理解了双线张开、电荷加速与位移电流在电磁辐射中的作用，找到了小电流元在 <span className="num">kr = 1</span> 处的三项等幅点，并完成了典型工程频段选型。下一站<strong>第 2 章《电磁场与辐射基础》</strong>将把这些物理直觉翻译成严密的麦克斯韦方程与推迟矢量磁位。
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
                    γ = {s2.gamma.toFixed(0)}° · {s2Resistance}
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
