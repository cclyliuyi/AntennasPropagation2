import { ChapterQuestionMap } from '../publication/ChapterQuestionMap.tsx';
import { scrollToChapterTarget as scrollToEl } from './scrollToChapterTarget.ts';
import { ChapterExperiment } from '../components/lesson/discovery/Discovery.tsx';
import { ApertureOpening } from '../components/lesson/ApertureOpening.tsx';
import { apertureWidth, firstPair, pairReading } from '../components/lesson/aperture.ts';
import { InquiryLesson } from '../components/lesson/InquiryLesson.tsx';
import { ChapterOpening } from '../publication/ChapterOpening.tsx';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { AntennaShowcasePlate } from '../components/AntennaShowcasePlate.tsx';
import { memo, startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  EPS0,
  MU0,
  ETA0,
  ApertureConfig,
  analyzePyramidalHorn,
  WAVEGUIDE_PRESETS,
  analyzeReflector,
  traceParabolaRays,
  ruzePeakFreqGhz,
  ruzeLossDb,
  traceDualReflector,
} from '../kernel/index.ts';
import {
  CH06_SECTIONS,
  CH06_DERIVATIONS,
  CH06_MISCONCEPTIONS,
  CH06_WHAT_IF,
  CH06_MICRO_CHECKS,
  Ch06MainlineKey,
} from '../data/ch06Data.ts';
import { Formula } from '../components/Formula.tsx';
import { DerivationTheater } from '../components/DerivationTheater.tsx';
import {
  GateCard,
  MisconceptionCard,
  WhatIfStrip,
  MicroCheckGroup,
} from '../components/PedagogyCards.tsx';
import { S1HuygensWavelets as RawS1HuygensWavelets, S1HuygensState } from '../components/ch06/S1HuygensWavelets.tsx';
import { S2FourierLab } from '../components/ch06/S2FourierLab.tsx';
import { S3HornBench, S3HornState } from '../components/ch06/S3HornBench.tsx';
import { S4ReflectorBench, S4ReflectorState } from '../components/ch06/S4ReflectorBench.tsx';
import { S5ToleranceBlockage, S5ToleranceState } from '../components/ch06/S5ToleranceBlockage.tsx';
import { S6DualReflector, S6DualState } from '../components/ch06/S6DualReflector.tsx';
import { Ch06Workshop } from '../components/ch06/Ch06Workshop.tsx';
import { Ch06KnowledgeGraph } from '../components/ch06/Ch06KnowledgeGraph.tsx';
import { MathProse } from '../components/RichText.tsx';
import { EngineeringCaseCard } from '../components/EngineeringCaseCard.tsx';
import { ENGINEERING_CASES } from '../data/engineeringCasesData.ts';

import { reflectorS2Preset } from '../kernel/aperture/ft2d.ts';
import { edgeTaperBreakdown } from '../kernel/aperture/reflector.ts';
import { DerivationNotes } from './ch06/DerivationNotes.tsx';
import { YagiQuestion, PathQuestion, FlatPlate, Predict, AcceptanceOpening } from './ch06/Scenes.tsx';
import { Adopt, PlanStrip, usePortfolio, type Destination } from './ch06/DesignTools.tsx';
import { feedExercise, followDesign, toTolerance, fromFocus, fromGeometry, fromTolerance, focusState, effectiveBlock, isMirror,
  OFFICIAL_CASES, hornTrial, type DesignSpec } from './ch06/design.ts';
import './ch06/reading.css';

function toGeometry(s: DesignSpec) {
  return {type: s.arch==='reflectarray'||s.arch==='horn' ? 'offset' as const : s.arch, fOverD:s.fOverD,
    e:s.e, dsOverD:s.dsOverD, offsetClearance:s.offsetClearance};
}
function toHorn(s:DesignSpec) {
  return {mode:'free' as const, hornType:'pyramidal' as const, waveguide:s.guide, freqGhz:s.freqGhz,
    a1Mm:s.hornA, b1Mm:s.hornB, pMm:s.hornP, targetGainDbi:s.targetGainDbi};
}
const cleanFace = { tiltU0:0, tiltV0:0, defocusSx:0, defocusSy:0, randomEpsLambda:0,
  blockageRatio:0, strutWidthLambda:0, obliquityOn:false, rightPhaseDeg:0, reflectorFeed:undefined };

const STORAGE_KEY = 'em_ch06_progress_v1';

const S1HuygensWavelets = memo(RawS1HuygensWavelets);
const MemoS3HornBench = memo(S3HornBench);
const MemoS4ReflectorBench = memo(S4ReflectorBench);
const MemoS5ToleranceBlockage = memo(S5ToleranceBlockage);
const MemoS6DualReflector = memo(S6DualReflector);
const MemoCh06Workshop = memo(Ch06Workshop);
const MemoCh06KnowledgeGraph = memo(Ch06KnowledgeGraph);

const CH06_CHECKS_61 = CH06_MICRO_CHECKS.filter((c) => c.section === '6.1');
const CH06_CHECKS_62 = CH06_MICRO_CHECKS.filter((c) => c.section === '6.2');
const CH06_CHECKS_63 = CH06_MICRO_CHECKS.filter((c) => c.section === '6.3');
const CH06_CHECKS_64 = CH06_MICRO_CHECKS.filter((c) => c.section === '6.4');
const CH06_CHECKS_65 = CH06_MICRO_CHECKS.filter((c) => c.section === '6.5');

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

interface Chapter06Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectChapter: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
}

export function Chapter06({ theme, onToggleTheme, onSelectChapter }: Chapter06Props) {
  const [activeSec, setActiveSec] = useState<string>('6.0');
  const [visitedSecs, setVisitedSecs] = useState<Set<string>>(() => new Set(['6.0']));
  const [kernelOpen, setKernelOpen] = useState(false);
  const [progress, setProgress] = useState<SavedProgress>(loadProgress);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore
    }
  }, [progress]);

  // ---------------- Sandbox States (S1–S6) ----------------

  const [presetRevision, bumpPreset] = useState(0);
  const resetSampling = useRef<(() => void) | null>(null);
  const [s5Revision, bumpS5] = useState(0);
  const [launch, setLaunch] = useState<{plan:DesignSpec}|null>(null);
  const keeper = usePortfolio(go);
  const saved = keeper.book.current;
  const base = isMirror(saved) ? saved : OFFICIAL_CASES.W1;
  const [s1, setS1] = useState<S1HuygensState>({
    daLambda: 4,
    sources: 64,
    taper: 'uniform',
    steerDeg: 0,
    sQuad: 0,
    view: 'instantaneous',
    showRuler: true,
    logZ: false,
  });

  const [openingCut, setOpeningCut] = useState<{ u: number; expected: number } | null>(null);
  const [s2, setS2] = useState<ApertureConfig>({
    shape: 'rect',
    aLambda: 4,
    bLambda: 2,
    ringInnerRatio: 0.35,
    taper: 'uniform',
    edgeDb: -11,
    tiltU0: 0,
    tiltV0: 0,
    defocusSx: 0,
    defocusSy: 0,
    randomEpsLambda: 0,
    randomCorrLambda: 0.8,
    randomSeed: 42,
    blockageRatio: 0,
    strutWidthLambda: 0,
    obliquityOn: false,
  });

  // Live S2 metrics reported back for Gate G1
  const [s2Metrics, setS2Metrics] = useState({
    shape: 'rect' as ApertureConfig['shape'],
    aLambda: 4,
    sllXDb: -13.26,
    etaT: 1.0,
    hpbwXDeg: 12.72,
  });

  const [s3, setS3] = useState<S3HornState>({
    mode: 'sweep',
    waveguide: 'WR-90',
    freqGhz: 10.0,
    hornType: 'pyramidal',
    planeView: 'E',
    a1Mm: 180,
    b1Mm: 140, // starts over-flared in G2 sweep so user drags back to optimum 104 mm!
    pMm: 156.5,
    targetGainDbi: 20.0,
    compareExactSpherical: false,
    ...(saved.arch==='horn' ? toHorn(saved):{}),
  });

  const [focusRevision, resetFocus] = useState(0);
  const [s4, setS4] = useState<S4ReflectorState>({
    ...focusState(base),
    rayCount: 15,
    showPathLengths: false,
    rightChartTab: 'n-curve',
  });

  const [s5, setS5] = useState<S5ToleranceState>(()=>({
    ...toTolerance(base),
    showMonteCarlo: false,
  }));

  const [s6, setS6] = useState<S6DualState>({
    ...toGeometry(base),
    showEquivParabola: true,
  });

  const lastBase = useRef(base);
  const lastSaved = useRef(saved);
  useEffect(()=>{
    const before = lastBase.current;
    const prev = lastSaved.current;
    lastBase.current=base;
    lastSaved.current=saved;
    if (saved.arch==='horn') {
      if(prev.arch==='horn') setS3(current=>followDesign(current,toHorn(prev),toHorn(saved)));
      return;
    }
    if(!isMirror(saved) || base===before) return;
    const oldTolerance=toTolerance(before), nextTolerance=toTolerance(base);
    setS4(current=>followDesign(current,focusState(before),focusState(base)));
    setS6(current=>followDesign(current,toGeometry(before),toGeometry(base)));
    setS5(current=>followDesign(current,oldTolerance,nextTolerance));
  },[base,saved]);

  // ---------------- Derived Physics & Gates G1–G3 ----------------
  // G1: On 10λ circle, achieve SLL <= -22 dB AND eta_t >= 0.90 (e.g. -11 dB pedestal)
  const g1CurrentOk =
    s2Metrics.shape === 'circle' && !s2.rightPhaseDeg && !s2.tiltU0 && !s2.tiltV0 && !s2.randomEpsLambda && !s2.blockageRatio && !s2.defocusSx && !s2.defocusSy &&
    Math.abs(s2Metrics.aLambda - 10) <= 0.6 &&
    s2Metrics.sllXDb <= -22.0 &&
    s2Metrics.etaT >= 0.9;

  // G2: In fixed-length sweep (p ≈ 156.5 mm, WR-90 @ 10 GHz), bring b1 into [98, 110] mm peak zone
  const s3Wg = WAVEGUIDE_PRESETS[s3.waveguide];
  const s3EffA1 = s3.mode === 'sweep' ? Math.max(s3Wg.aMm + 2, 1.288 * s3.b1Mm) : s3.a1Mm;
  const s3Analysis = useMemo(
    () => analyzePyramidalHorn(s3Wg.aMm, s3Wg.bMm, s3EffA1, s3.b1Mm, s3.pMm, s3.freqGhz),
    [s3Wg.aMm, s3Wg.bMm, s3EffA1, s3.b1Mm, s3.pMm, s3.freqGhz],
  );
  const g2CurrentOk =
    s3.waveguide==='WR-90' && s3.freqGhz===10 &&
    s3.mode === 'sweep' &&
    Math.abs(s3.pMm - 156.5) <= 2.0 &&
    s3.b1Mm >= 98 &&
    s3.b1Mm <= 110;

  // G3 checks only the specified geometry, focus and efficiency.
  const s4Metrics = useMemo(
    () => analyzeReflector(s4.fOverD, s4.n, s4.diameterM, s4.freqGhz, false),
    [s4.fOverD, s4.n, s4.diameterM, s4.freqGhz],
  );
  const feedGate = feedExercise(s4, s4Metrics.etaProduct);
  const g3CurrentOk = feedGate.passed;

  useEffect(() => {
    const newly: string[] = [];
    if (g1CurrentOk && !progress.passedGates.includes('G1')) newly.push('G1');
    if (g2CurrentOk && !progress.passedGates.includes('G2')) newly.push('G2');
    if (g3CurrentOk && !progress.passedGates.includes('G3')) newly.push('G3');
    if (newly.length > 0) {
      setProgress((prev) => ({
        ...prev,
        passedGates: Array.from(new Set([...prev.passedGates, ...newly])),
      }));
    }
  }, [g1CurrentOk, g2CurrentOk, g3CurrentOk, progress.passedGates]);

  const g1Passed = progress.passedGates.includes('G1');
  const g2Passed = progress.passedGates.includes('G2');
  const g3Passed = progress.passedGates.includes('G3');

  // Section IntersectionObserver
  useEffect(() => {
    const ids = CH06_SECTIONS.map((s) => s.id);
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
          const secId = CH06_SECTIONS.find(s => s.id === visible[0].target.id)?.num;
          if (!secId) return;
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

  // Cross-component sandbox sync (Derivations, Misconceptions, What-If)
  const handleSyncSandbox = useCallback((sandboxId: string, preset: Record<string, unknown>, shouldScroll = true) => {
    if (sandboxId === 'S1') {
      setS1((prev) => ({
        ...prev,
        ...(preset as Partial<S1HuygensState>),
      }));
      if (shouldScroll) scrollToEl('sb-S1');
      return;
    }
    if (sandboxId === 'S2') {
      setOpeningCut(null);
      bumpPreset(i=>i+1);
      setS2((prev) => ({
        ...prev,
        ...cleanFace,
        ...(preset as Partial<ApertureConfig>),
      }));
      if (shouldScroll) scrollToEl('sb-S2');
      return;
    }
    if (sandboxId === 'S3') {
      setS3((prev) => ({
        ...prev,
        ...(preset as Partial<S3HornState>),
      }));
      if (shouldScroll) scrollToEl('sb-S3');
      return;
    }
    if (sandboxId === 'S4') {
      setS4((prev) => ({
        ...prev,
        axialLambda:0, lateralLambda:0,
        ...(preset as Partial<S4ReflectorState>),
      }));
      if (shouldScroll) scrollToEl('sb-S4');
      return;
    }
    if (sandboxId === 'S5') {
      bumpS5(i=>i+1);
      setS5((prev) => ({
        ...prev,
        ...(preset as Partial<S5ToleranceState>),
      }));
      if (shouldScroll) scrollToEl('sb-S5');
      return;
    }
    if (sandboxId === 'S6') {
      setS6((prev) => ({
        ...prev,
        ...(preset as Partial<S6DualState>),
      }));
      if (shouldScroll) scrollToEl('sb-S6');
      return;
    }
  }, []);

  function go(target:Destination, plan:DesignSpec) {
    switch (target) {
      case 'S2':
        return handleSyncSandbox('S2',{...reflectorS2Preset({...focusState(plan),epsMm:plan.epsMm,blockRatio:effectiveBlock(plan)})});
      case 'S3':
        return handleSyncSandbox('S3',toHorn(plan));
      case 'S4':
        return handleSyncSandbox('S4',{...focusState(plan),rightChartTab:'pattern'});
      case 'S6': return handleSyncSandbox('S6',toGeometry(plan));
      case 'S5': return handleSyncSandbox('S5',toTolerance(plan));
      case '6.W':
        setLaunch({plan});
        scrollToEl('sb-6W');
    }
  }
  const horn = useMemo(()=>{
    if (s3.mode==='free' && s3.hornType!=='pyramidal') return undefined;
    const next = hornTrial(s3);
    return saved.arch==='horn' ? {...next, etaOhmic:saved.etaOhmic, fragileNote:saved.fragileNote, assumedEta:saved.assumedEta} : next;
  },[s3,saved]);
  const focusTrial = useMemo(()=>fromFocus(base,s4),[base,s4]);
  const structureTrial = useMemo(()=>fromGeometry(base,s6),[base,s6]);
  const toleranceTrial = useMemo(()=>fromTolerance(base,s5),[base,s5]);
  const edge = s2.shape==='circle' && s2.taper==='pedestal' && !s2.reflectorFeed ? s2.edgeDb : undefined;
  const matchedN = useMemo(()=>{
    if (edge==null || base.fOverD<=.25) return null;
    const db=(n:number)=>edgeTaperBreakdown(n,base.fOverD).totalEdgeTaperDb;
    if (edge>db(.5) || edge<db(18)) return null;
    return (edge-db(0))/(db(1)-db(0));
  },[edge,base.fOverD]);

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
    for (const mc of CH06_MICRO_CHECKS) {
      const list = bySec.get(mc.section) ?? [];
      list.push(mc.id);
      bySec.set(mc.section, list);
    }
    for (const [sec, ids] of bySec.entries()) {
      if (ids.every((id) => Boolean(completedMap[id]))) out[sec] = true;
    }
    if (g1Passed) out['6.2'] = true;
    if (g2Passed) out['6.3'] = true;
    if (g3Passed) out['6.4'] = true;
    if (Object.values(progress.challengeScores).some((v) => v >= 60)) out['6.W'] = true;
    return out;
  }, [completedMap, g1Passed, g2Passed, g3Passed, progress.challengeScores]);

  const activeSecMeta = useMemo(
    () => CH06_SECTIONS.find((s) => s.num === activeSec) ?? CH06_SECTIONS[0],
    [activeSec],
  );
  const activeLine: Ch06MainlineKey = activeSecMeta.mainline ?? 'equivalence';

  const handleS2MetricsUpdate = useCallback(
    (next: {
      shape: ApertureConfig['shape'];
      aLambda: number;
      sllXDb: number;
      etaT: number;
      hpbwXDeg: number;
    }) => {
      startTransition(() => {
        setS2Metrics((prev) =>
          prev.shape === next.shape &&
          Math.abs(prev.aLambda - next.aLambda) < 0.01 &&
          Math.abs(prev.sllXDb - next.sllXDb) < 0.05 &&
          Math.abs(prev.etaT - next.etaT) < 0.002 &&
          Math.abs(prev.hpbwXDeg - next.hpbwXDeg) < 0.02
            ? prev
            : next,
        );
      });
    },
    [],
  );

  const handleS1Change = useCallback((p: Partial<S1HuygensState>) => setS1((prev) => ({ ...prev, ...p })), []);
  const handleS2Change = useCallback((patch: Partial<ApertureConfig>) => {
    setOpeningCut(null);
    setS2(prev => ({ ...prev, ...patch }));
  }, []);
  const handleS3Change = useCallback((p: Partial<S3HornState>) => setS3((prev) => ({ ...prev, ...p })), []);
  const handleS4Change = useCallback((p: Partial<S4ReflectorState>) => setS4((prev) => ({ ...prev, ...p })), []);
  const handleS5Change = useCallback((p: Partial<S5ToleranceState>) => setS5((prev) => ({ ...prev, ...p })), []);
  const handleS6Change = useCallback((p: Partial<S6DualState>) => setS6((prev) => ({ ...prev, ...p })), []);
  const handleJumpSection = useCallback((sec: string) => scrollToEl(CH06_SECTIONS.find(s => s.num === sec)?.id ?? `sec-${sec}`), []);
  const handleApplyE3 = useCallback(() => {
    bumpS5(i=>i+1);
    setS5((prev) => ({
      ...prev,
      diameterM: 300,
      epsMm: 5.0,
      freqGhz: 3.0,
      blockRatio: 0.04,
    }));
    scrollToEl('sb-S5');
  }, []);
  const handlePassD1 = useCallback(() => handlePassDeriv('D1'), [handlePassDeriv]);
  const handlePassD2 = useCallback(() => handlePassDeriv('D2'), [handlePassDeriv]);
  const handlePassD3 = useCallback(() => handlePassDeriv('D3'), [handlePassDeriv]);
  const handlePassD4 = useCallback(() => handlePassDeriv('D4'), [handlePassDeriv]);
  const handlePassD5 = useCallback(() => handlePassDeriv('D5'), [handlePassDeriv]);
  const handlePassD6 = useCallback(() => handlePassDeriv('D6'), [handlePassDeriv]);
  const handlePassD7 = useCallback(() => handlePassDeriv('D7'), [handlePassDeriv]);
  const handlePassD8 = useCallback(() => handlePassDeriv('D8'), [handlePassDeriv]);

  // Snapshots for KernelPeek drawer (computed lazily only when drawer is open)
  const s4RaySnap = useMemo(() => (kernelOpen ? traceParabolaRays(s4.fOverD, 15, 1.0) : null), [kernelOpen, s4.fOverD]);
  const s6Snap = useMemo(
    () => (kernelOpen ? traceDualReflector(s6.type, s6.fOverD, s6.e, s6.dsOverD, s6.offsetClearance, 11) : null),
    [kernelOpen, s6],
  );

  const q1Done = progress.passedDerivs.includes('D1') || Boolean(masteredSections['6.1']);

  return (
    <MathProse>
    <div id="top" className="chapter-six">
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

        <ChapterNavControl currentChapter={6} />

        <span className="where num">
          {activeSecMeta.num} {activeSecMeta.shortTitle}
        </span>
        <span className="sp" />

        <nav className="lines" aria-label="第 6 章三条主线">
          <span className={activeLine === 'equivalence' ? 'on' : ''} data-l="equivalence">
            <i />
            等效
          </span>
          <span className={activeLine === 'fourier' ? 'on' : ''} data-l="fourier">
            <i />
            傅里叶
          </span>
          <span className={activeLine === 'efficiency' ? 'on' : ''} data-l="efficiency">
            <i />
            效率链
          </span>
        </nav>

        <div className="capsule" title="迁移练习与随堂自测完成进度">
          <b>进度</b>
          练习 {progress.passedGates.length}/3 · 自测 {progress.completedChecks.length}/{CH06_MICRO_CHECKS.length}
        </div>

        <button
          type="button"
          className="ibtn sm"
          onClick={() => setKernelOpen(true)}
          title="查看底层口径计算引擎与四条铁律实时核验"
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
      <nav className="rail" aria-label="第 6 章因果导轨">
        {CH06_SECTIONS.map((s) => {
          const isOn = activeSec === s.num;
          const isDone = visitedSecs.has(s.num) && !isOn;
          return (
            <a
              key={s.id}
              href={`#${s.id}`}
              data-l={s.mainline ?? 'equivalence'}
              className={`${isOn ? 'on' : ''}${isDone ? ' done' : ''}`}
              onClick={(e) => {
                e.preventDefault();
                scrollToEl(s.id);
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
        <section className="hero-ch01"><div className="hero-ch01-inner">
          <ChapterOpening chapter={6} />
          <ChapterHeroStage stageId="ch06" />
        </div></section>
      </div>

      {/* ---------- Main Textbook Sections ---------- */}
      <main>
        {/* ================= 6.0 开篇与三问契约 ================= */}

        <section className="sec" id="sec-6.0">
          <div className="eyebrow"><span className="n">6.0</span><span>从八木天线到屋顶的卫星接收天线</span></div>
          <h2>八木天线的几平方米接收面积从哪里来？</h2>
          <p className="lead">第五章把一排振子的场加到一起。把这个办法带回第四章的屋顶，先点“沿主轴看”，再只动引向器。三根杆的投影几乎没变，有效面积也会保持不变吗？</p>
          <YagiQuestion />
          <p>第三章用接收功率来定义有效面积。在入射平面波与天线极化匹配、负载共轭匹配时，<strong>把天线交给负载的功率，除以来波的功率密度</strong>，所得的量就有了面积单位。对互易天线，用同方向的发射增益也能算出它。</p>
          <Formula display tex="A_e(\theta,\varphi)=\frac{P_{\rm av}}{S_{\rm inc}}=\frac{\lambda^2}{4\pi}G(\theta,\varphi)" />
          <p>八木靠各振子感应电流的幅相配合获得方向性，端面金属投影无法衡量这种配合。换成有明确开口的天线，才适合继续问，<strong>这块物理口径有多少用上了？</strong>抛物面的面积要看沿轴投影，不能把弯曲的金属表面积代进去。</p>
          <p className="ask">屋顶只能装一副直径 65 cm 的天线。接收 12 GHz 的卫星信号，朝卫星方向要有 36 dBi。够不够？</p>
          <p>仍让每平方米接到 1 μW，换成 12 GHz。36 dBi 对应的有效面积约为 0.198 m²，65 cm 圆盘的投影约有 0.332 m²。用上近六成才够。把第五章末尾那段 4λ 的开口取出来，先看哪些地方的场能向同一个方向相加。</p>
          <ChapterQuestionMap chapter={6}
            practiced={{ ...masteredSections, '6.1': q1Done, '6.7': masteredSections['6.W'] }} />
          <PlanStrip keeper={keeper} />
        </section>
        {/* ================= 6.1 惠更斯原理与等效原理 ================= */}
        <section className="sec" id="sec-6.1">
          <InquiryLesson id="6.1" />
          <p>把开口处的场换成等效源后，怎样把连续分布交给计算机？沿用 5.14 节的取样办法。固定宽度为 4λ，把每个小区间一分为二，取样点就多了一倍。若还给每一点原来的权重，算出的场会平白加倍。怎样确保我们算的仍是同一副天线？</p>
          <h3>每一个点，代表它身边的那一小片场</h3>
          <p>分得越细，每一点代表的面积越小。每片既要带着自己的场强和相位，还要乘它代表的面积。取样加密时，这个和就趋近连续口径上的积分。这里固定口径与场分布，和把真实振子不断塞进固定空间的互耦问题要区分开。</p>
          <Formula display tex="\sum_m E_a(x_m,y_m)\,e^{jk(x_m u+y_m v)}\Delta S_m\ \longrightarrow\ \iint_{S_a}E_a(x',y')\,e^{jk(x'u+y'v)}\,{\rm d}S'" />
          <p>可我们凭什么把开口当作源？回到第二章的边界条件。在包围真实源的闭合面上，保留外部的切向电场和磁场，让内部场为零。为维持这个跳变，就要放上等效电流和等效磁流。外部观察者仍收到原来的场。</p>
          <Formula display tex="\mathbf J_s=\hat{\mathbf n}\times\mathbf H,\qquad \mathbf M_s=-\hat{\mathbf n}\times\mathbf E" />
          <p>对无限大理想导电平面上的开口，利用镜像可在上半空间只用加倍的等效磁流。有限喇叭口还会有边缘绕射，应用这个简化时要留意误差。</p>
          {/* D1 Derivation */}
          <div className="wide">
            <DerivationNotes id="D1">
              <DerivationTheater
                spec={CH06_DERIVATIONS.D1}
                onSyncSandbox={handleSyncSandbox}
                onCheckpointPass={handlePassD1}
              />
            </DerivationNotes>
          </div>
          <p><strong>先在 S1 点“复位到 4λ · 8 份”。</strong>记下子波源间距，再点“只分成 64 份”。画面停在同一时刻，留意靠近开口的波纹和远处波前的变化。</p>
          <div className="wide">
            <S1HuygensWavelets resetRef={resetSampling} state={s1} onChange={handleS1Change} theme={theme} />
          </div>
          <div className="ap6-actions">
            <button type="button" onClick={()=>{resetSampling.current?.();scrollToEl('sb-S1')}}>回到 4λ，先分 8 份</button>
            <button type="button" onClick={()=>handleSyncSandbox('S1',{sources:64})}>保持宽度，分 64 份</button>
            <button type="button" onClick={()=>handleSyncSandbox('S2',{shape:'rect',aLambda:s1.daLambda,bLambda:2,
              taper:s1.taper==='cosine'?'te10':s1.taper,tiltU0:Math.sin(s1.steerDeg*Math.PI/180),defocusSx:s1.sQuad})}>沿高度铺成 2λ，送到 S2 →</button>
          </div>
          <p className="ap6-note">送到 S2 的是宽度、幅度加权和相位分布。S2 按连续开口计算，稀疏取样造成的栅瓣不会一起带过去。</p>
          <p>把 4λ 分成 8 份，间距是 0.5λ。分成 64 份，间距降到 0.0625λ，每份的权重也降到原来的八分之一。假如 64 个点仍各占 1/8，正前方场幅会被算大 8 倍，强度就会被算大 64 倍。每幅图的颜色都以本图峰值为参照，靠颜色找不到这笔误差，要核对权重之和。若采样器间距要求不超过半波长，8 点已达标。要分辨快速的局部变化，还应加密并检查结果是否收敛。</p>
          <p>现在用 A 对照单源。B、C、D、E 都改用 6λ 开口。以 B 为起点，先比较 C 的线性相位，再分别观察 D 的边缘减弱、E 的二次相位。</p>
          <Predict question="换成宽 6λ 的开口，仍要求等分间距不超过半波长。S1 的 8、16、32 三档中，最省点数的是哪一档？"
            choices={['8 点','16 点','32 点']} answer={1}
            why={['先选 B 再改成 8 点，间距 0.75λ，已经超过题设上限。','至少需要 12 点。选 B 再改成 16 点，间距为 0.375λ，是这三档中最少的合格档。','32 点当然够用。切回 16 点，看看间距是否仍满足题设。']} />
          <p>一条线上的求和已经能画出波前。若把这条线沿高度铺成一块矩形，哪一条方向图会先收窄？</p>
          {/* M1 Misconception */}
          <MisconceptionCard item={CH06_MISCONCEPTIONS.M1} onTryPreset={handleSyncSandbox} />

          {/* Micro-checks 6.1 */}
          <MicroCheckGroup
            section="6.1"
            checks={CH06_CHECKS_61}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />

          <div className="bridge wide">
            <div className="take">
              <span className="lb">6.1 带走一句话</span>
              <p>闭合面上的切向场可以代替内部的源。把口面切得更细，每片所代表的面积也要随之变小。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>同一张口面，从正前方看明明同相，稍微斜一点却可能互相抵消。第一个暗点在哪里？</p>
              <a
                href="#sec-6.2"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-6.2');
                }}
              >
                进入 6.2 口径场与远场的傅里叶对偶 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 6.2 口径场与远场方向图的傅里叶对偶 ================= */}
        <section className="sec" id="sec-6.2">
          <InquiryLesson id="6.2" opening={ApertureOpening} onTransfer={(delta, observation) => {
            const pair = observation?.kind === 'aperture' ? observation : firstPair;
            handleSyncSandbox('S2', {
              shape: 'rect', aLambda: apertureWidth, bLambda: 2,
              taper: pair.cosine ? 'te10' : 'uniform', tiltU0: 0, tiltV0: 0,
              defocusSx: 0, defocusSy: 0, randomEpsLambda: 0, blockageRatio: 0,
              strutWidthLambda: 0, obliquityOn: false,
            });
            setOpeningCut({ u: delta / apertureWidth, expected: pairReading(delta, pair).all });
          }} />

          <h3>把刚才的两条小带，扩展到整张口面</h3>
          <p>横向相隔半个口径的两条带，在 14.48° 方向上相差半个波长。均匀照明时，它们恰好抵消。现在把开口沿竖直方向拉高。站在原来那个方向，两条带还是同时变长，<strong>这个零点会移动吗？</strong></p>
          <p>要回答它，必须把两个方向的路程差分开。取口面为 xy 平面，观察方向在两轴上的方向余弦为 <Formula tex="u=\sin\theta\cos\varphi,\ v=\sin\theta\sin\varphi" />。远区中，位于 <Formula tex="(x',y')" /> 的小片比中心少走 <Formula tex="x'u+y'v" />。按全书时谐约定，少走一段就多出一段正相位。</p>
          <Formula
            display
            tex="\T{beam}{f(u,v)} = \iint_{S_a} \T{amp}{E_a(x',y')}\,e^{j k(\T{geom}{x'}u + \T{geom}{y'}v)}\,\mathrm{d}x'\,\mathrm{d}y'"
          />
          <p>这就是二维傅里叶积分。对一个观察方向，把所有小片转过相应的相位后再相加。对所有方向重复，就得到方向图。这里先取同极化标量口面场，省去各点共有的传播项和矢量方向因子。可见方向满足 <Formula tex="u^2+v^2\leq1" />。</p>
          <div className="wide" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <DerivationNotes id="D2">
              <DerivationTheater
                spec={CH06_DERIVATIONS.D2}
                onSyncSandbox={handleSyncSandbox}
                onCheckpointPass={handlePassD2}
              />
            </DerivationNotes>
          </div>
          <h3>为什么横向宽度只管一条切面？</h3>
          <p>均匀矩形的横纵积分可以分开。在横向主平面，<Formula tex="v=0" />，第二项恒为 1。高度翻倍，保持场强不变时正前方场幅加倍，但归一化横切面的形状保留。把观察者换到纵向主平面，轮到高度决定零点。</p>
          <Formula display tex="F(u,v)=\operatorname{sinc}\!\left(\pi a u/\lambda\right)\operatorname{sinc}\!\left(\pi b v/\lambda\right),\quad \operatorname{sinc} x=\frac{\sin x}{x}" />
          <div className="wide">
            <DerivationNotes id="D3">
              <DerivationTheater
                spec={CH06_DERIVATIONS.D3}
                onSyncSandbox={handleSyncSandbox}
                onCheckpointPass={handlePassD3}
              />
            </DerivationNotes>
          </div>
          <p>把矩形剪成圆，靠近边缘的条带会变短，横向各条带不再等权。均匀圆口径的第一副瓣约为 −17.6 dB，低于均匀矩形的 −13.3 dB。如果还嫌高，可以让边缘更暗，代价是什么？</p>
          <div className="wide">
            <DerivationNotes id="D4">
              <DerivationTheater
                spec={CH06_DERIVATIONS.D4}
                onSyncSandbox={handleSyncSandbox}
                onCheckpointPass={handlePassD4}
              />
            </DerivationNotes>
          </div>
          <p>把每一点对正前方的贡献画成箭头。若都平行、等长，同样口面总功率能合出最大的场。用实际矢量和的模平方除以这个最大值，就能量出幅度不匀和相位不齐的代价。</p>
          <Formula display tex="\eta_{\rm field}=\frac{\left|\iint E_a\,{\rm d}S\right|^2}{A\iint |E_a|^2\,{\rm d}S}\le 1,\qquad G_{\rm axis}=\frac{4\pi A}{\lambda^2}\,\eta_{\rm ap}" />
          <p>总口径效率还要计入没落在口面上的功率和其他损耗。<strong>把每幅方向图的最高点都调成 0 dB，会把这些代价藏起来。</strong>下面同时看峰值方向和固定方向的读数。</p>
          <p className="ap6-task">若水平方向的覆盖要保留，竖直方向的半功率宽度要压到 15° 以内，先改哪条边？在 S2 点“回到 4λ × 2λ”，再点“只把高度加倍”。先对照两条切面的半功率宽度。若上方轴向功率仍是 100%，用下方固定的 4λ × 2λ 作参照再读一次。</p>
          <div className="wide"><PlanStrip keeper={keeper} here="S2" compact /></div>
          {/* S2 Flagship 2D Fourier Dual Lab */}
          <div className="wide">
            <S2FourierLab theme={theme}
              config={s2}
              presetRevision={presetRevision}
              openingCut={openingCut}
              onChange={handleS2Change}
              onMetricsUpdate={handleS2MetricsUpdate}
            />
          </div>
          <p>原来的横向半功率宽度约 12.7°，纵向约 25.6°。只把高度加倍，两者就都约为 12.7°。竖直覆盖满足要求，代价是开口面积翻倍。两次 100% 都是和各自同面积的均匀口径比。沿用原来的开口作参照，场强不变时，二倍面积给出二倍场幅、四倍轴向功率密度。要是发射机只能给出原来的总功率呢？口面场强需降为原来的 1/√2，此时轴向功率密度只翻一倍。</p>
          <p>回到原尺寸，点“右半翻相 180°”。把探针从正前方移向任一亮峰。轴上两半等幅反向，离开轴线后路差反而能补回一部分相差。<strong>两个峰之间的暗处，正是原来最亮的方向。</strong></p>
          <Predict question="只改均匀同相矩形的宽度，从 4λ 加到 8λ，高度仍是 2λ。原来 14.48° 的横向第一零点移到哪里？"
            choices={['约 7.18°','仍在 14.48°','约 30°']} answer={0}
            why={['第一零点满足 a sinθ = λ。宽度加倍，方向余弦减半。回到原矩形并把宽度调到 8λ，检查 u = 0.125。','14.48° 仍会读零，但已经是第二个零点。从正前方重新向外找第一个。','30° 对应宽度 2λ。回到 S2，只减小横向宽度才能把第一零点推远。']} />
          <details className="ap6-more wide"><summary>把五种口面操作和远场变化并排看</summary>
          <div className="card" style={{ margin: '24px 0' }}>
            <div className="card-h">
              <span className="tag">五手势速查</span>
              <span>固定波长，比较口径因子</span>
            </div>
            <div className="card-b">
              <table className="cmp">
                <thead>
                  <tr>
                    <th>傅里叶性质</th>
                    <th>在口面上做什么</th>
                    <th>远场方向图立刻发生什么</th>
                    <th>经典基准数值</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>尺度定理</strong></td>
                    <td>加宽口径 <Formula tex="a \to 2a" /></td>
                    <td>横向主瓣宽约减半，等效率时增益约增 3 dB</td>
                    <td className="num">矩形 50.8°λ/a · 圆 59.0°λ/Dₐ</td>
                  </tr>
                  <tr>
                    <td><strong>加窗 / 锥削</strong></td>
                    <td>中心亮、边缘暗</td>
                    <td>副瓣大幅下降，但主瓣展宽、η_t 下降</td>
                    <td className="num">−11 dB 基座：SLL −22.6 dB, η_t=0.905</td>
                  </tr>
                  <tr>
                    <td><strong>频移定理</strong></td>
                    <td>叠加线性相位斜坡</td>
                    <td>口径因子在 u-v 空间平移 <Formula tex="(u_0,v_0)" /></td>
                    <td className="num">u₀ = 0.50 → 波束偏转 30°</td>
                  </tr>
                  <tr>
                    <td><strong>二次相位</strong></td>
                    <td>边缘等效路差 <Formula tex="s\lambda" /></td>
                    <td>主瓣展宽、第一零点抬升（变浅）、轴向增益下降</td>
                    <td className="num">s = 0.25λ 约损 1.0 dB（喇叭核心）</td>
                  </tr>
                  <tr>
                    <td><strong>线性叠加</strong></td>
                    <td>中心挖掉一块遮挡盘</td>
                    <td>主图减去宽波束小盘 → 主瓣掉增益、第一副瓣升高</td>
                    <td className="num">d/Dₐ = 0.2 → η_b = 0.922 (−0.35 dB)</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          </details>
          {/* Gate G1 */}
          <GateCard
            id="G1"
            title="低副瓣与高效率的黄金甜区（10λ 圆口径）"
            task="在上方 S2 中选择 10λ 圆形口径，尝试不同锥削或边缘基座电平，同时满足：第一副瓣 SLL ≤ −22.0 dB 且锥削效率 η_t ≥ 0.90。"
            passed={g1Passed} currentPassed={g1CurrentOk}
            statusChips={[
              {
                label: `形状：${s2Metrics.shape === 'circle' ? '圆' : s2Metrics.shape} (${s2Metrics.aLambda.toFixed(1)}λ)`,
                ok: s2Metrics.shape === 'circle' && Math.abs(s2Metrics.aLambda - 10) <= 0.6,
              },
              {
                label: `SLL = ${s2Metrics.sllXDb.toFixed(2)} dB (目标 ≤ −22)`,
                ok: s2Metrics.sllXDb <= -22.0,
                warn: s2Metrics.sllXDb > -22.0,
              },
              {
                label: `η_t = ${s2Metrics.etaT.toFixed(3)} (目标 ≥ 0.90)`,
                ok: s2Metrics.etaT >= 0.9,
                warn: s2Metrics.etaT < 0.9,
              },
            ]}
            hintText="均匀圆口径 SLL 只有 −17.57 dB，而完全归零的 (1−ρ²) 锥削 η_t 只有 0.75。试试带有 −10 dB ~ −12 dB 边缘基座的预设，你会发现它几乎把两者好处全占了！"
            passMessage="已达到两个指标。带有约 −11 dB 边缘基座的圆口径把副瓣压到 −22.6 dB，却保住了 90.5% 的锥削效率——到 6.4 再问馈源能否产生这样的边缘电平。"
            extraAction={{
              label: '一键切到「−11 dB 基座圆口径」核验',
              onClick: () =>
                handleSyncSandbox('S2', {
                  shape: 'circle',
                  aLambda: 10,
                  bLambda: 10,
                  taper: 'pedestal',
                  edgeDb: -11,
                  blockageRatio: 0,
                  defocusSx: 0,
                  defocusSy: 0,
                  randomEpsLambda: 0,
                }),
            }}
          />
          {edge!=null && <div className="ap6-adopt">
            <b>边缘电平 {edge.toFixed(2)} dB，能用真实馈源做出来吗？</b>
            {matchedN==null ? <p>当前焦径比下，馈源调节范围内找不到同样的边缘电平。可先在 S4 调整并采用新的焦径比。</p> : <>
            <p>按 F/D = {base.fOverD.toFixed(2)} 反求，功率方向图指数 n ≈ {matchedN.toFixed(2)}。只匹配中心与边缘的比值。中间的照明和溢漏仍要在 S4 重算，画笔与相位试验留在本页。</p>
            <div className="ap6-actions"><button type="button" onClick={()=>go('S4',{...base,feedN:matchedN})}>送到 S4 试配馈源 →</button></div>
            </>}
          </div>}
          <p>最后，在 S2 选均匀圆口径，再把边缘压暗。副瓣降低时主瓣会变宽。刚才可以用画笔任意指定口面场，换成一台真实的喇叭，哪些尺寸会限制这些箭头的方向？</p>
          {/* Misconceptions M2 & M8 */}
          <MisconceptionCard item={CH06_MISCONCEPTIONS.M2} onTryPreset={handleSyncSandbox} />
          <MisconceptionCard item={CH06_MISCONCEPTIONS.M8} onTryPreset={handleSyncSandbox} />

          {/* Micro-checks 6.2 */}
          <MicroCheckGroup
            section="6.2"
            checks={CH06_CHECKS_62}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />

          <div className="bridge wide">
            <div className="take">
              <span className="lb">6.2 带走一句话</span>
              <p>宽度决定横向干涉的尺度，幅度改变各点权重，相位决定在哪个方向叠加。比较增益时，保留同一个功率参考。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>用波导把电磁波送到大开口，边缘总比中心多走一点。开口越大，增益还会一路增加吗？</p>
              <a
                href="#sec-6.3"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-6.3');
                }}
              >
                进入 6.3 喇叭天线与最佳口径权衡 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 6.3 喇叭天线：H 面、E 面与最佳角锥权衡 ================= */}
        <section className="sec" id="sec-6.3">
          <InquiryLesson id="6.3" />

          <div className="wide">
            <AntennaShowcasePlate antennaId="pyramidal-horn" />
          </div>
          <h3>先问波走了多远，再决定喇叭张多大</h3>
          <p>把波导口张开，波前仍带着曲率。以一个主平面为例，等效相位中心离口面 R，边缘离轴 b₁/2。边缘多走的路程来自勾股定理。若张角较小，保留第一个非零项就能看清尺寸的作用。</p>
          <Formula display tex="\Delta \ell=\sqrt{R^2+(b_1/2)^2}-R\ \simeq\ \frac{b_1^2}{8R},\qquad \Delta\phi=-\frac{2\pi}{\lambda}\Delta\ell" />
          <p>宽度翻倍，若要保持同样相位误差，等效距离约需变成四倍。H 面边缘的场原本就因 TE₁₀ 分布较弱，迟到的部分权重较小，所以两面常用的设计相差并不相同。</p>
          <div className="wide">
            <DerivationNotes id="D5">
              <DerivationTheater
                spec={CH06_DERIVATIONS.D5}
                onSyncSandbox={handleSyncSandbox}
                onCheckpointPass={handlePassD5}
              />
            </DerivationNotes>
          </div>
          <p className="ap6-task">在 S3 点“固定长度扫口径 (G2)”。这会恢复 10 GHz、WR-90 波导和 156.5 mm 轴长。把开口高度从 140 mm 收到 104 mm，宽度按固定比例联动。边缘相差和增益谁在减小？再试 80 mm。若机箱只留了 100 mm，高度最接近增益峰值的那一档装得下吗？</p>
          <div className="wide"><PlanStrip keeper={keeper} here="S3" compact /></div>
          <div className="wide">
            <MemoS3HornBench state={s3} onChange={handleS3Change} />
          </div>
          {horn ? <Adopt keeper={keeper} plan={horn} section="6.3 喇叭" next="6.W">
            采用 {horn.hornA.toFixed(1)} × {horn.hornB.toFixed(1)} mm 开口与 {horn.hornP.toFixed(1)} mm 轴长，转入 W2。S3 给出无耗结果。验收沿用欧姆效率 {(horn.etaOhmic*100).toFixed(1)}%，可继续调整。
          </Adopt> : <p>扇形喇叭留在 S3 比较。切回角锥喇叭后，可按实际开口和轴长送去验收。</p>}
          <p>按无耗角锥喇叭模型，140 mm 时只有约 17.16 dBi。缩到 104 mm，边缘路差降到约 0.25λ，增益反而升到 19.81 dBi。再缩到 80 mm，开口面积的损失开始占上风，增益回落到约 19.01 dBi。</p>
          <Predict question="同样的轴长和频率，安装高度最多 100 mm，要求无耗增益至少 19.7 dBi。下面哪一档可以试制？"
            choices={['80 mm','100 mm','104 mm']} answer={1}
            why={['80 mm 能装下。点这个高度看曲线，约 19.01 dBi，增益仍不足。','100 mm 时约 19.81 dBi。余量只有约 0.11 dB，若考核实际增益，还要计入导体损耗。','104 mm 的增益很接近峰值，但高出了 4 mm。比较 100 mm，两档实际相差很小。']} />
          <p>要再提高增益，继续把喇叭口张大未必划算。能否用一面弯曲的金属镜，把边缘多走的路程补回来？</p>
          {/* Gate G2 */}
          <GateCard
            id="G2"
            title="固定长度下找准喇叭最佳口面"
            task="在 S3 切到「固定长度扫口径 (G2)」模式（固定轴长 p = 156.5 mm，WR-90 @ 10 GHz），从 b₁ = 140 mm 的一侧出发。拖动口径 b₁ 找到使精确菲涅耳增益接近峰值的区间。"
            passed={g2Passed} currentPassed={g2CurrentOk}
            statusChips={[
              { label: `轴长 p = ${s3.pMm.toFixed(1)} mm`, ok: Math.abs(s3.pMm - 156.5) <= 2 },
              {
                label: `当前 b₁ = ${s3.b1Mm.toFixed(1)} mm`,
                ok: s3.b1Mm >= 98 && s3.b1Mm <= 110,
                warn: s3.b1Mm < 98 || s3.b1Mm > 110,
              },
              {
                label: `精确增益 ${s3Analysis.gainExactDbi.toFixed(2)} dBi (s=${s3Analysis.sSlant.toFixed(3)}λ)`,
                ok: g2CurrentOk,
              },
            ]}
            hintText="先看 140 mm 与 80 mm 的两端，再把高度移到它们之间。比较面积上限曲线和计入相位误差后的实线。"
            passMessage="已经到达峰值附近。继续扩大口面，边缘相差付出的代价会超过新增面积的收益。"
          />

          {/* Misconception M3 */}
          <MisconceptionCard item={CH06_MISCONCEPTIONS.M3} onTryPreset={handleSyncSandbox} />

          {/* Micro-checks 6.3 */}
          <MicroCheckGroup
            section="6.3"
            checks={CH06_CHECKS_63}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />

          <div className="bridge wide">
            <div className="take">
              <span className="lb">6.3 带走一句话</span>
              <p>喇叭用长度减小相差。常用设计取 E 面和 H 面边缘路差约为 <Formula tex="\lambda/4,\ 3\lambda/8" />。实际尺寸仍要按要求核验。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>如果装不下一只足够长的喇叭，能不能让中心与边缘的波绕不同的路，最后恰好同时到达？</p>
              <a
                href="#sec-6.4"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-6.4');
                }}
              >
                进入 6.4 抛物面天线与口径效率 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 6.4 抛物面反射面、效率链与 Ruze 公差 ================= */}
        <section className="sec" id="sec-6.4">
          <div className="eyebrow"><span className="n">6.4</span><span>抛物面天线与口径效率</span></div>
          <h2>接收天线为什么弯成这个形状？</h2>
          <p className="lead">在屋顶天线的照片里找到支臂末端的小喇叭。它在碟面的下方，先把这个位置记住。来自远处卫星的波近似平面波，镜面怎样让不同位置的波在喇叭口相遇时依然同相？</p>
          <div className="wide">
            <AntennaShowcasePlate antennaId="offset-parabolic" />
          </div>
          <p>先看这块偏置镜面所属的完整抛物面，下一节再解释为什么只截取了一部分。用互易性倒过来看，让小喇叭发射。想让正前方最亮，先让不同路径来的波相位一致。平板、球面和抛物面都能反射。试着从中心一路量到边缘，哪种形状始终能让两段路程相加不变？</p>
          <PathQuestion />
          <h3>多走多少，就要少走多少</h3>
          <p>把镜面顶点放在原点，焦点在轴上 F 处。镜面上一点 P 离轴 ρ，轴向坐标为 z。把参考面放在 z₀。若从焦点绕到 P 比到顶点多走 z，后面那一段就恰好能补回来。</p>
          <Formula display tex="\sqrt{\rho^2+(F-z)^2}+(z_0-z)=F+z_0\quad\Longrightarrow\quad \rho^2=4Fz" />
          <p>这个形状还满足反射定律。来自焦点的光线反射后平行于主轴。几何光学告诉我们波往哪里走，等光程告诉我们它们为什么能同相到达。</p>
          <div className="wide">
            <DerivationNotes id="D6">
              <DerivationTheater
                spec={CH06_DERIVATIONS.D6}
                onSyncSandbox={handleSyncSandbox}
                onCheckpointPass={handlePassD6}
              />
            </DerivationNotes>
          </div>
          <h3>已经同相了，为什么还要给镜面配馈源？</h3>
          <p>让喇叭照得宽一些，边缘亮了，却有一部分功率从镜面旁边漏掉。让它照得很窄，功率几乎都落在镜面上，外圈又闲了下来。<strong>真正关心的是落到镜面上的比例，乘上这些场共同形成主束的效率。</strong></p>
          <Formula display tex="\eta_s=\frac{P_{\rm intercepted}}{P_{\rm feed}},\qquad\eta_t=\frac{\left(\iint |E_a|\,{\rm d}S\right)^2}{A\iint |E_a|^2\,{\rm d}S},\qquad \eta_{\rm feed}=\eta_s\,\eta_t" />
          <div className="wide">
            <DerivationNotes id="D7">
              <DerivationTheater
                spec={CH06_DERIVATIONS.D7}
                onSyncSandbox={handleSyncSandbox}
                onCheckpointPass={handlePassD7}
              />
            </DerivationNotes>
          </div>
          <p className="ap6-task">卫星方向固定，支架允许沿轴调节。在 S4 点“屋顶对照 · 回到焦点”，再点“沿轴移出 1λ”，比较上、下测点与中心的光程差。两点都在受照半径的 80% 处。再点“向上移 0.5λ”，这一次从焦点重新出发，峰值和卫星方向的功率还一起变化吗？</p>
          <div className="wide"><PlanStrip keeper={keeper} here="S4" compact />
            <div className="ap6-actions">
              <button type="button" onClick={()=>{
                resetFocus(i=>i+1);
                setS4({...focusState(OFFICIAL_CASES.W1), rayCount:15, showPathLengths:true, rightChartTab:'pattern'});
              }}>屋顶对照 · 回到焦点</button>
              <span>在本台载入 65 cm、12 GHz 的原方案和馈源。未采用前保留你的设计。</span>
            </div>
          </div>
          <div className="wide">
            <MemoS4ReflectorBench key={focusRevision} state={s4} onChange={handleS4Change} />
          </div>
          <Adopt keeper={keeper} plan={focusTrial} section="6.4 馈源" next="S6">
            带走尺寸、频率、焦径比、馈源指数和两项焦移。这里沿用等效轴对称照明，6.5 再选安装结构。S4 显示馈源与焦移的作用，下面的预算还包含制造、遮挡和欧姆损耗。
          </Adopt>
          <div className="ap6-actions">
            <button type="button" onClick={()=>go('S2',focusTrial)}>回 S2 看这次试配的照明分布</button>
            <button type="button" onClick={()=>handleSyncSandbox('S4',{...focusState(OFFICIAL_CASES.W1),fOverD:.5,n:1.5,rightChartTab:'n-curve'})}>单独练习 G3，F/D = 0.50</button>
          </div>
          <p>轴向移动使外圈和内圈逐渐失去同相条件。横移主要在口面上留下近似线性的相位变化，正好对应 6.2 的波束偏转。用屋顶初始方案横移半个波长，峰值几乎没掉，卫星原方向的功率却只剩对焦时的约 29%。</p>
          <Predict question="若馈源只能上下调整，向上移半波长后，最高峰几乎不变。卫星仍在正前方，应该按哪个量验收？"
            choices={['新峰值','截获的功率比例','原方向增益']} answer={2}
            why={['新峰可能已经偏离卫星。回到焦点再向上移，比较两个方向标记。','截获功率没有说明各路波怎样相加。看口面两侧的相位差。','固定卫星方向才对应接收目标。回到焦点，确认原方向的读数也恢复。']} />
          <p>把馈源移回焦点解决了相位问题。现在沿主轴看向镜面，喇叭和支撑会挡住多少开口？</p>
          <details className="ap6-more"><summary>再算一次，口径效率从 40% 到 80% 能换来多少增益？</summary>
          <InquiryLesson id="6.4" />
          </details>
          {/* Gate G3 */}
          <GateCard
            id="G3"
            title="给 F/Dₐ = 0.50 的抛物面挑选合格馈源"
            task="点击上方“单独练习 G3”，保持对焦和 F/Dₐ = 0.50，只改变馈源方向性指数 n，使溢漏效率与照射效率的乘积达到 81%。能找到两种不同的合格馈源吗？"
            passed={g3Passed} currentPassed={g3CurrentOk}
            statusChips={[
              { label: feedGate.focused ? '已对焦' : '请把馈源移回焦点', ok: feedGate.focused },
              { label: `F/Dₐ = ${s4.fOverD.toFixed(3)}`, ok: feedGate.geometry },
              { label: `n = ${s4.n.toFixed(2)}，边缘照射 ${s4Metrics.edgeTaperDb.toFixed(1)} dB` },
              { label: `η_s·η_t = ${(s4Metrics.etaProduct * 100).toFixed(3)}%`, ok: s4Metrics.etaProduct >= .81 },
            ]}
            hintText="把 n 从 1.5 往右拖到 4.0 附近，比较两项效率的乘积。"
            passMessage="同一焦径比下，功率落在镜面上的比例越高，照明未必越均匀。约 −11 dB 是本模型的常见折衷，改变目标还要重新选。"
          />

          {/* Micro-checks 6.4 */}
          <MicroCheckGroup
            section="6.4"
            checks={CH06_CHECKS_64}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />

          <div className="bridge wide">
            <div className="take">
              <span className="lb">6.4 带走一句话</span>
              <p>馈源照亮口径的边缘越充分，越要留意越过反射面边缘的功率。两种效率的乘积决定了可用增益的一部分。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>把喇叭放在焦点，正好会挡在来波前面。怎样把它挪开，还能保住等光程？</p>
              <a
                href="#sec-6.5"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-6.5');
                }}
              >
                进入 6.5 双反射面、偏置馈电与平面反射阵 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 6.5 卡塞格伦双镜、偏置馈电与平面反射/透射阵 ================= */}
        <section className="sec" id="sec-6.5">
          <InquiryLesson id="6.5" />

          <div className="wide">
            <AntennaShowcasePlate antennaId="parabolic-dish" />
          </div>
          <p>口径中央被遮住，先失去的是这部分电场对总和的贡献。均匀同相圆口径中，若遮挡直径是口径的 0.4 倍，就少掉 16% 的场幅，轴向功率只余 0.84²，也就是 70.56%。中心本来更亮时，代价还会更大。</p>
          <Formula display tex="\eta_b\simeq\left[1-(d/D)^2\right]^2" />
          <p>前馈让喇叭直接看向主镜。偏置结构从母抛物面截取旁边一块，能把喇叭和支撑移到投影之外。双反射面则加一块副镜，把馈源移到便于安装和维护的地方。卡塞格伦用凸双曲面，格里高利用凹椭球面。多一次反射，还能保持等光程吗？</p>
          <p className="ap6-task">先点 S6 的“恢复前馈”，再选“偏置抛物面”。只看馈源是否仍挡住开口。若接收设备太重，必须装在主镜背后，再轮换两种双反射面。保持滑块读数 2.00，沿边缘光线看它在哪折返。若遮挡最多能损失 1 dB，哪一种留下？</p>
          <div className="wide"><PlanStrip keeper={keeper} here="S6" compact /></div>
          {/* S6 Dual Reflector & Offset Ray Tracer */}
          <div className="wide">
            <MemoS6DualReflector state={s6} onChange={handleS6Change} />
          </div>
           {structureTrial.blockRatio>.95 ? <p role="status" className="ap6-task">按当前几何尺寸，副镜遮挡直径已超过主镜的 95%，超出本模型范围。请调整副镜形状或切换为偏置结构，再采用。</p> : <Adopt keeper={keeper} plan={structureTrial} section="6.5 构型" next="S5">
            沿用馈源和目标，带走构型、焦径比与几何追迹给出的等效遮挡。焦径比变化时，照明和溢漏随之重算。双镜以等效主口径近似，不计副镜边缘绕射。
          </Adopt>}
          <p>滑块读数同为 2.00，双曲线的偏心率是 2，椭圆的偏心率是 0.5。两者的放大率都是 3 倍，投影却相差很大。卡塞格伦的遮挡直径约占 26.0%，损失约 0.61 dB。格里高利约占 46.3%，损失约 2.10 dB。这组尺寸下只有前者满足 1 dB 限制。若设备能放在侧面，可试偏置结构，再实测交叉极化。</p>
          <Predict question="均匀同相圆口径的中心挡板直径从口径的 0.4 倍缩到 0.2 倍。保持未遮挡处场强不变，轴向功率相对无遮挡时约剩多少？"
            choices={['64%','92.16%','96%']} answer={1}
            why={['先求圆面积。直径比 0.2 遮住的面积只有 4%，再对剩余场幅比平方。','用 1 − 0.2² 得到场幅比 0.96，平方为 0.9216。可在前馈模型把遮挡直径比调到 0.20 复核。','96% 是剩下的面积比，也是均匀照明下的场幅比。功率还要再平方。']} />
          <h3>能让一块平板也做这件事吗？</h3>
          <p>回想 6.4 的平板，外圈多走了一段路。反射阵让每个单元在反射时补上自己的相位差。透射阵则在波穿过单元时改变相位。两种结构都能借用第五章学过的相位控制。</p>
          <div className="wide">
            <AntennaShowcasePlate antennaId="reflectarray-transmitarray" />
          </div>
          <FlatPlate />
          <DerivationNotes id="D9" />
          <p>刻意安排的相位可以补偿路程差。如果工厂交来的面板在各处有不规则的起伏，那些无法预先补偿的相差会损失多少增益？</p>
          <MisconceptionCard item={CH06_MISCONCEPTIONS.M7} onTryPreset={handleSyncSandbox} />

          {/* Micro-check 6.5 */}
          <MicroCheckGroup
            section="6.5"
            checks={CH06_CHECKS_65}
            completedIds={completedMap}
            onComplete={handleCompleteCheck}
          />

          <div className="bridge wide">
            <div className="take">
              <span className="lb">6.5 带走一句话</span>
              <p>馈源放在哪里，会同时影响光程、遮挡和安装。偏置能让开主束，双镜能折叠光路，平面阵元可以在局部补相。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>如果加工误差保持不变，换用更短的波长会怎样？</p>
              <a href="#ruze-loss" onClick={e=>{e.preventDefault();scrollToEl('ruze-loss')}}>进入 6.6 口径遮挡与面形误差 <ArrowRight size={14}/></a>
            </div>
          </div>
        </section>
        <section className="sec" id="sec-6.6">
          <div id="ruze-loss" className="wide section-anchor"><InquiryLesson id="6.6" /></div>
          <p>镜面上一块小区域沿法线凸起 ε，近法向入射时，来回两段路各改变约 ε。反射后相差的量级是 <Formula tex="4\pi\varepsilon/\lambda" />。如果全镜一起移动，主要是公共相位改变。如果各处随机起伏，箭头会散开，主束就弱了。</p>
          <Formula display tex="\eta_R=\exp\!\left[-(4\pi\varepsilon_{\rm rms}/\lambda)^2\right],\quad G=\frac{4\pi A}{\lambda^2}\eta_s\eta_t\eta_\varphi\eta_b\eta_R\eta_\Omega" />
          <p>Ruze 公式用的是随机面形误差的均方根值。整体失焦要回 S4 算相位，规则遮挡要单独算被挡的场，不能把同一项损失再塞进面误差。频率升高时，前面的面积项增加，后面的指数项却下降。它们会在哪里打平？</p>
          {/* D8 Derivation */}
          <div className="wide">
            <DerivationNotes id="D8">
              <DerivationTheater
                spec={CH06_DERIVATIONS.D8}
                onSyncSandbox={handleSyncSandbox}
                onCheckpointPass={handlePassD8}
              />
            </DerivationNotes>
          </div>
          <p className="ap6-task">供货商能把均方根误差控制在 0.80 mm 或 1.00 mm。若更宽松的公差更便宜，哪一档还能达到 36 dBi？点“恢复屋顶公差”，保持六项损耗全部计入，再依次点这两档。</p>
          <div className="wide"><PlanStrip keeper={keeper} here="S5" compact />
            <div className="ap6-actions">
              <button type="button" onClick={()=>handleSyncSandbox('S5',{...toTolerance(OFFICIAL_CASES.W1), showMonteCarlo:false},false)}>恢复屋顶公差</button>
              <span>仅将 S5 恢复到 65 cm、12 GHz、0.40 mm 的屋顶基准，重新计入所有损耗。</span>
            </div>
          </div>
          <div className="wide">
            <MemoS5ToleranceBlockage key={s5Revision}
              state={s5}
              onChange={handleS5Change}
              s4EtaSpill={s4Metrics.etaS}
              s4EtaIllum={s4Metrics.etaT}
            />
          </div>
          <p>原方案 0.40 mm 时为 36.84 dBi。放宽到 0.80 mm，还有 36.31 dBi。到 1.00 mm 只剩 35.92 dBi。选 0.80 mm 时余量约 0.31 dB，若还要给安装误差留出 0.50 dB，仍差 0.19 dB。三档中只有 0.40 mm 能同时过关。再保持误差不动，沿频率曲线找出增益开始回落的位置。</p>
          <Adopt keeper={keeper} plan={toleranceTrial} section="6.6 公差" next="6.W">
            带走直径、频率、均方根误差和适用的遮挡比。{base.arch==='offset'?'偏置结构没有中心遮挡，手动加入的挡板只作对照。':''}{base.arch!=='offset' && Math.abs(s5.blockRatio-toleranceTrial.blockRatio)>.0001 && <>按 6.5 的几何限制，验收使用 {(100*toleranceTrial.blockRatio).toFixed(1)}% 的实际遮挡直径比。</>}照明、焦移和欧姆损耗沿用已采用的设计。S5 的临时开关不写入设计。
          </Adopt>
          <Predict question="同一块面板，波长减半。若原来因随机误差损失 0.4 dB，现在损失多少？" choices={['0.8 dB','1.6 dB','仍为 0.4 dB']} answer={1}
            why={['相位误差翻倍，损失还要看平方。回 S5 固定面误差，在两个相差一倍的频点对照。','Ruze 效率取对数后，分贝损失与误差和波长之比的平方成正比。原来的 0.4 dB 要乘四。','用同一把毫米尺量，起伏没变。换成波长作尺，起伏占的比例却翻了一倍。']} />
          {/* Engineering Case E3: FAST 500m Spherical Radio Telescope (300m Active Paraboloid) */}
          <div className="wide">
            <EngineeringCaseCard
              spec={ENGINEERING_CASES.E3}
              onApplyPreset={handleApplyE3}
            />
          </div>
          <details className="ap6-more wide"><summary>进一步排查遮挡、频率和公差的四个常见误判</summary>
          {/* Misconceptions M4, M5, M6, M9 */}
          <MisconceptionCard item={CH06_MISCONCEPTIONS.M4} onTryPreset={handleSyncSandbox} />
          <MisconceptionCard item={CH06_MISCONCEPTIONS.M5} onTryPreset={handleSyncSandbox} />
          <MisconceptionCard item={CH06_MISCONCEPTIONS.M6} onTryPreset={handleSyncSandbox} />
          <MisconceptionCard item={CH06_MISCONCEPTIONS.M9} onTryPreset={handleSyncSandbox} />

          </details>
          {/* What-If Strip (5 cards spanning S2–S7) */}
          <div className="wide">
            <WhatIfStrip items={CH06_WHAT_IF} onApply={handleSyncSandbox} />
          </div>

          <div className="bridge wide">
            <div className="take">
              <span className="lb">6.6 带走一句话</span>
              <p>表面精度要用波长衡量。在 Ruze 模型中，频率翻倍，同一均方根误差造成的分贝损失变为四倍。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>还记得屋顶的 65 cm 限制吗？现在可以决定这份加工精度够不够，下一笔钱应该花在哪里。</p>
              <a
                href="#sec-6.W"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-6.W');
                }}
              >
                进入 6.7 验收口径天线 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 6.W 综合设计实验：抛物面与喇叭天线设计 ================= */}
        <section className="sec" id="sec-6.W">
          <div className="eyebrow"><span className="n">6.7</span><span>口径天线综合设计实验</span></div>
          <h2>直径限在 65 cm，12 GHz 的接收天线能交付吗？</h2>
          <p className="lead">安装师傅给了两种尺寸。原方案要求 36 dBi，另一位客户希望尺寸再小 5 cm，增益还要多 2 dB。先试试，哪一份要求值得继续调馈源？</p>
          <AcceptanceOpening />
          <h3>先问面积够不够，再找哪一项损耗能省</h3>
          <p>回到八木天线留下的问题。接收机需要的是可用功率。先把 36 dBi 换成线性增益，再反求接收所需的有效面积。用它除以天线能提供的投影面积，就得到必须达到的最低效率。</p>
          <Formula display tex="A_{e,*}=\frac{\lambda^2}{4\pi}10^{G_*/10}\simeq0.1977\ {\rm m^2},\qquad \eta_{\min}=\frac{A_{e,*}}{\pi(0.65/2)^2}\simeq59.6\%" />
          <p>这个 59.6% 是门槛。把各项效率乘完，比较一次就够了。若接收的平面波功率密度仍取 1 μW/m²，在极化与负载都匹配时，至少要交给接收机 0.1977 μW。</p>
          <DerivationNotes id="D10" />
          <p className="ap6-task">先保留一份自己的设计。若是反射面，试把 0.80 mm 改到 1.00 mm，和 6.6 的初始屋顶方案比较。分别写下能否达到标称增益、能否再留 0.50 dB。若是喇叭，固定轴长，只改开口高度。写出两次增益和选择理由，导出论证单。</p>
          <div className="wide">
            <MemoCh06Workshop keeper={keeper} launch={launch} onChallengeScore={handleChallengeScore} edgeDb={edge} horn={horn} />
          </div>
          <Predict question="若 60 cm、12 GHz 的天线必须做到 38 dBi，应该先改哪一项？"
            choices={['消掉所有遮挡','换更好的馈源','重新协商口径或增益']} answer={2} why={['消掉遮挡后仍受物理口径上限约束。','即使照明、溢漏和其他效率都为 1，增益仍不够。','即使整个开口等幅同相且没有损耗，上限也只有约 37.55 dBi。']} />
          <details className="ap6-more wide"><summary>换一个验收指标，能分开相距 1.05° 的两颗点源吗？</summary>
          <InquiryLesson id="6.7" />
          </details>
        </section>

        {/* ================= 6.R 本章回顾、知识图谱与全书地图 ================= */}
        <section className="sec" id="sec-6.R">
          <p>另一处屋顶有两副天线没能通过验收。现场能先做一次相位校正，或让人爬上屋顶检查遮挡。能不能先用一次测量，判断哪一种维修值得做？</p>
          <ChapterExperiment id="6.8" />
          <Predict question="现场只补测到一张幅度图，八个区域都等亮。能认定这副天线一定对准目标、轴向功率也已恢复吗？"
            choices={['能，口面已经铺满','还要测相位','只要把功率表换一档']} answer={1}
            why={['把甲复位到校正前。八区仍然等亮，轴向却只有 56.25%。','幅度相同也可能有相位差。对照甲校正前后的箭头方向，再用目标方向的功率验证。','量程只能帮助读数。要区分失焦和偏转，还得看相位在口面上怎样变化。']} />
          <p>现在把 6.2 的矩形开口压窄，只留一条缝。沿缝长和沿缝宽，哪一边的波束会先展宽？下一章先让缝里的电场把这个预测画出来。</p>

          <div className="wide" style={{ marginBottom: 24 }}>
            <MemoCh06KnowledgeGraph
              masteredSections={masteredSections}
              onJumpSection={handleJumpSection}
              onSwitchChapter={onSelectChapter}
            />
          </div>

          {/* Completion Summary Card */}
          <div className="card" style={{ margin: '24px 0' }}>
            <div className="card-h">
              <span className="tag">本章小结</span>
              <span>第 6 章学习进度核验</span>
              <span style={{ flex: 1 }} />
              <span className="num c-ok" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <CheckCircle2 size={14} />
                练习 {progress.passedGates.length}/3 · 推导 {progress.passedDerivs.length}/8 · 自测 {progress.completedChecks.length}/{CH06_MICRO_CHECKS.length} · 挑战 {Object.values(progress.challengeScores).filter((s) => s >= 60).length}/4
              </span>
            </div>
            <div className="card-b">
              <p style={{ margin: 0, fontSize: 15, lineHeight: '26px', color: 'var(--c-ink2)' }}>
                八木的有效面积来自指定方向的接收能力。对有明确开口的天线，增益还取决于投影面积、口面照明和相位配合。
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* ---------- KernelPeek Inspection Drawer ---------- */}
      {kernelOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="第 6 章口径计算引擎基准校验"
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
              width: 'min(500px, 94vw)',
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
                <strong style={{ fontSize: 16 }}>口径天线物理计算引擎实时数值检视</strong>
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
              这里显示各实验当前的试算参数。6.7 按已载入的设计计算目标方向的总增益。
            </p>

            <h4 style={{ margin: '16px 0 8px' }}>CODATA 2018 精确常量</h4>
            <table className="cmp">
              <tbody>
                <tr>
                  <td>真空光速 c</td>
                  <td className="num">{C0.toLocaleString('en-US')} m/s</td>
                </tr>
                <tr>
                  <td>ε₀ / μ₀</td>
                  <td className="num">{EPS0.toExponential(4)} / {MU0.toExponential(4)}</td>
                </tr>
                <tr>
                  <td>真空波阻抗 η₀</td>
                  <td className="num">{ETA0.toFixed(6)} Ω</td>
                </tr>
              </tbody>
            </table>

            <h4 style={{ margin: '16px 0 8px' }}>S2–S6 当前试算</h4>
            <table className="cmp">
              <tbody>
                <tr>
                  <td>S2 2D FFT 口径实验室</td>
                  <td className="num">{s2Metrics.shape} {s2Metrics.aLambda}λ · SLL {s2Metrics.sllXDb.toFixed(2)} dB · η_t {s2Metrics.etaT.toFixed(3)}</td>
                </tr>
                <tr>
                  <td>S3 菲涅耳精确喇叭</td>
                  <td className="num">{s3.waveguide} @ {s3.freqGhz}G · G={s3Analysis.gainExactDbi.toFixed(2)} dBi · η={(s3Analysis.etaAp * 100).toFixed(1)}%</td>
                </tr>
                <tr>
                  <td>S4 抛物面光线追迹</td>
                  <td className="num">对焦基准光程差 Δ={(s4RaySnap?.maxPathError ?? 0).toExponential(1)}F · ∠={(s4RaySnap?.maxAngleErrorRad ?? 0).toExponential(1)} rad</td>
                </tr>
                <tr>
                  <td>S5 Ruze 公差折返点</td>
                  <td className="num">ε={s5.epsMm.toFixed(2)}mm → 损 {ruzeLossDb(s5.epsMm, s5.freqGhz).toFixed(2)} dB · f_pk={Number.isFinite(ruzePeakFreqGhz(s5.epsMm)) ? `${ruzePeakFreqGhz(s5.epsMm).toFixed(1)}G` : '∞'}</td>
                </tr>
                <tr>
                  <td>S6 双镜二次反射</td>
                  <td className="num">{s6.type} · M={(s6Snap?.M ?? 0).toFixed(2)} · 极差 {(s6Snap?.maxPathSpread ?? 0).toExponential(1)}F</td>
                </tr>
              </tbody>
            </table>

            <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--c-rule)' }}>
              <button
                type="button"
                className="ibtn sm"
                onClick={() =>
                  setProgress({
                    completedChecks: [],
                    passedDerivs: [],
                    passedGates: [],
                    challengeScores: {},
                  })
                }
              >
                重置第 6 章学习进度
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
      </MathProse>
  );
}
