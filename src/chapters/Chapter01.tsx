import { scrollToChapterTarget as scrollToEl } from './scrollToChapterTarget.ts';
import { ChapterExperiment } from '../components/lesson/discovery/Discovery.tsx';
import { initialDistance } from '../components/lesson/distance.ts';
import { readEntry } from '../components/lesson/record.ts';
import { Introduction } from './ch01/Introduction.tsx';
import { Further } from './ch01/Reading.tsx';
import { ScaleLesson, WireLesson } from './ch01/Wire.tsx';
import { WaveLesson, DistanceLesson, EnergyLesson } from './ch01/Fields.tsx';
import { DesignLesson, FrontierLesson } from './ch01/Practice.tsx';
import { assessPhoneFrequency } from './ch01/phone.ts';
import { SignalLesson, ContinuityLesson, PlaneWaveLesson } from './ch01/Foundations.tsx';
import { AccelerationLesson, OscillationLesson } from './ch01/Radiation.tsx';
import { ReceivingProbe, ReceptionLesson, ReviewLesson } from './ch01/Reception.tsx';
import '../styles/chapter01.css';
import '../styles/ch01-foundations.css';
import '../styles/ch01-radiation.css';
import './ch01/wire.css';
import { DistanceOpening } from '../components/lesson/DistanceOpening.tsx';
import { WireOpening, ChargeOpening, MirrorOpening } from '../components/lesson/RadiationOpenings.tsx';
import { InquiryLesson } from '../components/lesson/InquiryLesson.tsx';
import { ChapterOpening } from '../publication/ChapterOpening.tsx';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import { HertzNotebook } from '../components/HertzNotebook.tsx';
import { DipolePlate, MatchExample } from '../components/DipolePlate.tsx';
import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { memo, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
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
import { S1SpectrumRuler as RawS1SpectrumRuler, S1State } from '../components/S1SpectrumRuler.tsx';
import { S2VDipole as RawS2VDipole, S2State } from '../components/S2VDipole.tsx';
import { S3AcceleratingCharge as RawS3AcceleratingCharge, S3State } from '../components/S3AcceleratingCharge.tsx';
import { S4MaxwellRelay as RawS4MaxwellRelay, S4State } from '../components/S4MaxwellRelay.tsx';
import { S5ThreeTerms as RawS5ThreeTerms, S5PowerTrial, S5State } from '../components/S5ThreeTerms.tsx';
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

  const [s1, setS1] = useState<S1State>(() => ({
    freqHz: (readEntry('1.1').position ?? 500) * 1e6,
    mediumOn: false,
    epsR: 4.4,
    showStructure: true,
    ellM: 0.15,
    rulerMode: 'quarter',
    showIeee: false,
  }));

  const [s2, setS2] = useState<S2State>(() => ({
    gamma: readEntry('1.2').position ?? 180,
    armLambda: 0.25,
    s: 0.01,
    patternScale: 'linear',
    showSamples: false,
  }));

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

  const [s5, setS5] = useState<S5State>(() => ({
    rLambda: readEntry('1.5').position ?? initialDistance,
    chartMode: 'terms',
    freqRefHz: 2.4e9,
    showSamples: false,
  }));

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
  const phoneFit = assessPhoneFrequency(s1.freqHz);
  const [checkedFrequency, setCheckedFrequency] = useState<number>();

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
    if (g2CurrentOk && !progress.passedGates.includes('G2')) newlyPassed.push('G2');
    if (g3CurrentOk && !progress.passedGates.includes('G3')) newlyPassed.push('G3');
    if (g4CurrentOk && !progress.passedGates.includes('G4')) newlyPassed.push('G4');
    if (newlyPassed.length > 0) {
      setProgress((prev) => ({
        ...prev,
        passedGates: Array.from(new Set([...prev.passedGates, ...newlyPassed])),
      }));
    }
  }, [g2CurrentOk, g3CurrentOk, g4CurrentOk, progress.passedGates]);

  const g1Passed = progress.passedGates.includes('G1');
  function checkPhone() {
    setCheckedFrequency(s1.freqHz);
    if (phoneFit !== 'threshold') return;
    setProgress(prev => prev.passedGates.includes('G1') ? prev : {
      ...prev, passedGates: [...prev.passedGates, 'G1'],
    });
  }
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
    if (next.preset !== undefined || next.vOverC !== undefined || next.tau !== undefined ||
        next.probeX !== undefined || next.probeY !== undefined) setS3PeakRatio(0);
    setS3((prev) => ({ ...prev, ...next }));
  }, []);

  const recordPulse = useCallback((ratio: number) => {
    setS3PeakRatio(prev => Math.max(prev, ratio));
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
      if (sandboxId === 'capacitor-surfaces') {
        if (shouldScroll) scrollToEl('capacitor-surfaces');
        return;
      }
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
        setS3PeakRatio(0);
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
          probeX: typeof preset.probeX === 'number' ? preset.probeX : prev.probeX,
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
    if (g1Passed) out['1.7'] = true;
    if (g2Passed) out['1.6'] = true;
    if (g3Passed) out['1.4'] = true;
    if (g4Passed) out['1.4'] = true;
    if (Object.values(progress.challengeScores).some(Boolean)) out['1.7'] = true;
    return out;
  }, [completedMap, g1Passed, g2Passed, g3Passed, g4Passed, progress.challengeScores]);

  const activeSecMeta = useMemo(
    () => CH01_SECTIONS.find((s) => s.num === activeSec) ?? CH01_SECTIONS[0],
    [activeSec],
  );
  const activeLine: MainlineKey = activeSecMeta.mainline ?? 'scale';

  const motionNames: Record<MotionPreset, string> = {
    stationary: '静止', uniform: '匀速', kick: '猛推', brake: '急刹', oscillate: '简谐振荡', pulse: '单次抖动', manual: '手动拖拽',
  };
  const s5Terms = useMemo(() => hertzTerms(s5.rLambda), [s5.rLambda]);
  const s5Power = useMemo(() => hertzComplexPower(s5.rLambda, 1, 0.02), [s5.rLambda]);
  const s6Budget = useMemo(() => computeLinkBudget(s6), [s6]);


  function checks(section: string, only?: string[], advanced = false) {
    const questions = MICRO_CHECKS.filter(c => c.section === section && (!only || only.includes(c.id)));
    if (!questions.length) return null;
    return <MicroCheckGroup section={section} checks={questions} anchor={advanced ? 'mc-advanced-' + section : undefined}
      completedIds={completedMap} onComplete={handleCompleteCheck} />;
  }

  function extensions(notebook: ReactNode, derivation?: string, misconceptions: (keyof typeof MISCONCEPTIONS)[] = [], extra?: ReactNode) {
    return <>
      {derivation && <div className="wide"><DerivationTheater spec={DERIVATIONS[derivation]}
        onSyncSandbox={handleSyncSandbox} onCheckpointPass={() => handlePassDeriv(derivation)} /></div>}
      {misconceptions.map(id => <MisconceptionCard key={id} item={MISCONCEPTIONS[id]} onTryPreset={handleSyncSandbox} />)}
      {extra}
      {notebook && <Further label="延伸探究 · 对照读数、验证模型与探究笔记">{notebook}</Further>}
    </>;
  }

  return (
    <MathProse>
    <div id="top" className="ch1-reading">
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
            从电路到场
          </span>
          <span className={activeLine === 'escape' ? 'on' : ''} data-l="escape">
            <i />
            辐射机理
          </span>
          <span className={activeLine === 'ledger' ? 'on' : ''} data-l="ledger">
            <i />
            发射与接收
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

      <main>
        <section className="sec" id="sec-1.0">
          <Introduction frequency={heroFreqHz} onTune={setHeroFreqHz} />
        </section>

        <section className="sec" id="sec-1.1">
          <SignalLesson opening={null} lab={null} checks={checks('1.1')}
            extras={extensions(null, undefined, ['M2'])} />
        </section>

        <section className="sec" id="sec-1.2">
          <ContinuityLesson opening={null} lab={null} checks={checks('1.2')}
            extras={extensions(null, undefined, ['M6'])} />
        </section>

        <section className="sec" id="sec-1.3">
          <PlaneWaveLesson opening={null} lab={<div className="wide"><S4MaxwellRelay state={s4} onChange={patchS4} /></div>}
            checks={checks('1.3')} extras={<>
            {extensions(null, undefined, ['M9'])}
            <Further label="选读实验 · 反射、驻波与麦克斯韦方程">
              <InquiryLesson id="1.4" opening={MirrorOpening}
                renderReading={(opening, notebook) => <WaveLesson
                  opening={opening}
                  lab={null}
                  checks={null}
                  extras={extensions(notebook, 'D4', [],
                    <Further label="实验史 · 赫兹如何验证电磁波？"><HertzNotebook /></Further>)}
                />} />
            </Further>
          </>} />
        </section>

        <section className="sec" id="sec-1.4">
          <AccelerationLesson opening={null}
              lab={<>
                <div className="wide">
                  <S3AcceleratingCharge
                    state={s3}
                    onChange={patchS3}
                    onGateG3Pulse={recordPulse}
                  />
                </div>
                <GateCard
                  id="G3"
                  title="让探针记录一次加速产生的波前"
                  task="比较两次定格。让探针记录到 |E辐|/|Er| ≥ 0.05 的脉冲。5% 是本题选用的观察标准。"
                  passed={g3Passed}
                  statusChips={[
                    { label: `当前运动：${motionNames[s3.preset]}` },
                    {
                      label: `该测点已见最大值 |E辐|/|Er| = ${s3PeakRatio.toFixed(3)}`,
                      ok: s3PeakRatio >= 0.05,
                      warn: s3PeakRatio < 0.05,
                    },
                  ]}
                  hintText="点“定格加速脉冲”，让探针停在侧面接收过渡层。再点“轴线上”，比较辐射项。"
                  passMessage="已记录一次达标的脉冲。换测点后，上方读数会重新累计，已完成的练习会保留。"
                />
              </>}
            checks={checks('1.4', ['MC-7'])}
            extras={<>
              {extensions(null, 'D3', ['M3'])}
            <h3>换成短导线，距离加倍，探针读数也减半吗？</h3>
              <InquiryLesson id="1.5" opening={DistanceOpening}
                onReadingChange={rLambda => patchS5({ rLambda, chartMode: 'terms', freqRefHz: 2.4e9 })}
                renderReading={(opening, notebook) => <DistanceLesson
                  opening={opening}
                  flux={<S5PowerTrial state={s5} onChange={patchS5} />}
                  lab={<>
                    <div className="wide">
                      <S5ThreeTerms state={s5} onChange={patchS5} />
                    </div>
                    <GateCard
                      id="G4"
                      title="三项在什么地方一样长？"
                      task="在 S5 中拖动观察球面，让横向电场的三项幅度尽量接近。练习接受 0.95 ≤ kr ≤ 1.05，精确交点只有一个。"
                      passed={g4Passed}
                      statusChips={[
                        { label: `r/λ = ${s5.rLambda.toFixed(3)}` },
                        {
                          label: `kr = ${s5Kr.toFixed(3)}`,
                          ok: g4CurrentOk,
                          warn: !g4CurrentOk,
                        },
                        {
                          label: `辐射∶感应∶准静态 = ${s5Terms.term1.toFixed(2)} : ${s5Terms.term2.toFixed(2)} : ${s5Terms.term3.toFixed(2)}`,
                          ok: g4CurrentOk,
                        },
                      ]}
                      hintText="把 r/λ 调到约 0.159，即 1/(2π)。三条线在这里相交。继续往外移动，留意哪一条线下降最快。"
                      passMessage="在 kr = 1 处，三项一样长，相位却不同。把探针再挪远一点，三项仍然都在。第 2 章会把它们画成三支箭头，看看加起来还剩多少。"
                    />
                  </>}
                  checks={checks('1.4', ['MC-12', 'MC-13'], true)}
                  extras={extensions(notebook, 'D5', ['M5'])}
                />} />
            </>} />
        </section>

        <section className="sec" id="sec-1.5">
          <InquiryLesson id="1.3" opening={ChargeOpening}
            renderReading={(opening, notebook) => <OscillationLesson opening={opening} lab={null}
              checks={checks('1.5')} extras={extensions(notebook)} />} />
        </section>

        <section className="sec" id="sec-1.6">
          <InquiryLesson id="1.2" opening={WireOpening}
            onReadingChange={gamma => patchS2({ gamma, armLambda: 0.25 })}
            renderReading={(opening, notebook, value, setValue) => <WireLesson
              opening={opening} value={value} setValue={setValue}
              lab={<>
                <div className="wide">
                  <S2VDipole state={s2} onChange={patchS2} />
                </div>
                <GateCard
                  id="G2"
                  title="核对电阻初筛结果"
                  task="保持每臂长 0.25λ，调节张角，使辐射电阻落在 50 Ω ± 2 Ω 以内。这里记录是否曾通过电阻初筛，支架跨度另看 S2。"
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
                  hintText="从 90° 开始逐度张开，先找出刚超过 48 Ω 的位置。继续增大张角，留意哪个条件先超限。"
                  passMessage="你已找到能通过电阻初筛的张角。再看两臂末端是否都能装进支架。"
                />
              </>}
              checks={checks('1.6', ['MC-4'])}
              extras={extensions(notebook, 'D2', ['M4', 'M7'],
                <Further label="进一步计算 · 50 Ω 是否意味着匹配？">
                  <MatchExample />
                  {checks('1.6', ['MC-5', 'MC-6'], true)}
                </Further>)}
            />}>
            {(angle, setAngle) => <DipolePlate initialAngle={angle} onAngle={setAngle}
              onTransfer={gamma => handleSyncSandbox('S2', { gamma, armLambda: 0.25 })} />}
          </InquiryLesson>
        </section>

        <section className="sec" id="sec-1.7">
          <InquiryLesson id="1.1"
            onReadingChange={mhz => patchS1({ freqHz: mhz * 1e6, ellM: 0.15, showStructure: true, mediumOn: false })}
            renderReading={(opening, notebook, value, setValue) => <ScaleLesson
              opening={opening} value={value} setValue={setValue}
              lab={<>
                <div className="wide">
                  <S1SpectrumRuler state={s1} onChange={patchS1} />
                </div>
                <div className="ch1-phone" id="gate-G1">
                  <div>
                    <b>12 cm 机身 · 自由空间直线模型</b>
                    <p>当前 {formatFreq(s1.freqHz)}，四分之一自由空间波长为 {formatLength(s1QuarterM, 4)}。{s1.mediumOn && '这里始终按自由空间计算，切换介质只影响图中的介质标尺。'}</p>
                    <p>先让导线装进 12 cm，再往下降频，找出刚好放得下的最低频率。练习允许你比下限高出 2%，更高的频率也能装下。</p>
                  </div>
                  <button type="button" onClick={checkPhone}>核对当前频率</button>
                  <div role="status">{checkedFrequency === s1.freqHz && (
                    phoneFit === 'threshold' ? '放得下，且已接近下限。用 12 cm 反算，核对临界值。'
                    : phoneFit === 'fits' ? '放得下，但还有余地。试着降低频率，让标尺更接近 12 cm。'
                    : '还放不下。提高频率，看看四分之一波长怎样缩短。'
                  )}{g1Passed && <strong>　✓ 此练习已完成</strong>}</div>
                </div>
              </>}
              checks={checks('1.7', ['MC-1', 'MC-2', 'MC-3'])}
              extras={extensions(notebook, 'D1', ['M8'],
                <>
            <Further label="拓展设计 · 直径 4 cm 的手表能放下哪些天线？">
              <InquiryLesson id="1.7"
                renderReading={(opening, notebook) => <DesignLesson
                  opening={opening}
                  lab={<>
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
                  </>}
                  checks={checks('1.7', ['MC-16'], true)}
                  extras={extensions(notebook)}
                />} />
            </Further>
                <Further label="实物图谱 · 从中波铁塔到毫米波天线">
                  <AntennaShowcasePlate antennaId="ch01-electrical-scale" />
                </Further></>)}
            />} />
        </section>

        <section className="sec" id="sec-1.8">
          <ReceptionLesson opening={null} lab={<ReceivingProbe />} checks={checks('1.8', ['MC-receiver'])} extras={<>
            <h3>方向已经对准，接收功率还取决于什么？</h3>
              <InquiryLesson id="1.6"
                renderReading={(opening, notebook) => <EnergyLesson
                  opening={opening}
                  lab={<>
                    <div className="wide">
                      <S6EnergyJourney state={s6} onChange={patchS6} />
                    </div>
                  </>}
                  checks={checks('1.8', ['MC-14', 'MC-15'], true)}
                  extras={extensions(notebook, undefined, ['M1'], <>
                    <Further label="工程案例 · 电磁环境与安全"><EngineeringCaseCard spec={ENGINEERING_CASES.E1} /></Further>
                    <div className="wide"><WhatIfStrip items={WHAT_IF_CARDS} onApply={handleSyncSandbox} /></div>
                  </>)}
                />} />
            <Further label="前沿选读 · 太赫兹与空间太阳能输电">
              <InquiryLesson id="1.8"
                renderReading={(opening, notebook) => <FrontierLesson
                  opening={opening}
                  lab={<>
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
                  </>}
                  checks={null}
                  extras={extensions(notebook)}
                />} />
            </Further>
          </>} />
        </section>

        <section className="sec" id="sec-1.9">
          <ReviewLesson opening={<ChapterExperiment id="1.9" />}
            lab={
              <div className="wide">
                <KnowledgeGraph
                  masteredSections={masteredSections}
                  onJumpSection={(secId) => scrollToEl(`sec-${secId}`)}
                  onSwitchChapter={onSelectChapter}
                />
              </div>
            }
            checks={null} extras={null} />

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
                自测和拓展实验可随时回看。试着不用公式，向同学解释为什么两根紧邻的平衡双线很少向外辐射。</p>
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
              这里汇总六个实验台所用的物理常数和当前读数，可与正文算例交叉核对。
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
                    {motionNames[s3.preset]} · 辐射项峰值比 |E辐|/|Er| = {s3PeakRatio.toFixed(3)}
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
                  setCheckedFrequency(undefined);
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
