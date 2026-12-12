import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { AntennaShowcasePlate } from '../components/AntennaShowcasePlate.tsx';
import { memo, startTransition, useCallback, useEffect, useMemo, useState } from 'react';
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
  arrayToApertureMetrics,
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
import { S0ArrayToAperture } from '../components/ch06/S0ArrayToAperture.tsx';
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

const STORAGE_KEY = 'em_ch06_progress_v1';

const MemoS0ArrayToAperture = memo(S0ArrayToAperture);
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

function scrollToEl(id: string) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

  // ---------------- Sandbox States (S0–S7) ----------------
  const [s0N, setS0N] = useState<number>(8);

  const [s1, setS1] = useState<S1HuygensState>({
    daLambda: 5,
    sources: 64,
    taper: 'uniform',
    steerDeg: 0,
    sQuad: 0,
    view: 'instantaneous',
    showRuler: true,
    logZ: false,
  });

  const [s2, setS2] = useState<ApertureConfig>({
    shape: 'rect',
    aLambda: 10,
    bLambda: 5,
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
    aLambda: 10,
    sllXDb: -13.26,
    etaT: 1.0,
    hpbwXDeg: 5.08,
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
  });

  const [s4, setS4] = useState<S4ReflectorState>({
    fOverD: 0.5,
    n: 1.5, // starts under-tapered (high spillover) so Gate G3 requires matching n ~ 4.0!
    diameterM: 1.0,
    freqGhz: 12.0,
    rayCount: 15,
    showPathLengths: false,
    rightChartTab: 'n-curve',
  });

  const [s5, setS5] = useState<S5ToleranceState>({
    diameterM: 3.0,
    etaSpill: 0.90,
    etaIllum: 0.90,
    etaPhase: 0.96,
    etaOhmic: 0.96,
    epsMm: 0.5,
    freqGhz: 30.0,
    blockRatio: 0.12,
    showMonteCarlo: false,
  });

  const [s6, setS6] = useState<S6DualState>({
    type: 'cassegrain',
    fOverD: 0.4,
    e: 2.0,
    dsOverD: 0.14,
    offsetClearance: 0.12,
    showEquivParabola: true,
  });

  // ---------------- Derived Physics & Gates G1–G3 ----------------
  // G1: On 10λ circle, achieve SLL <= -22 dB AND eta_t >= 0.90 (e.g. -11 dB pedestal)
  const g1CurrentOk =
    s2Metrics.shape === 'circle' &&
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
    s3.mode === 'sweep' &&
    Math.abs(s3.pMm - 156.5) <= 2.0 &&
    s3.b1Mm >= 98 &&
    s3.b1Mm <= 110;

  // G3: At F/Da ≈ 0.50, choose feed n in [3.5, 4.6] giving eta_s * eta_t >= 0.81
  const s4Metrics = useMemo(
    () => analyzeReflector(s4.fOverD, s4.n, s4.diameterM, s4.freqGhz, false),
    [s4.fOverD, s4.n, s4.diameterM, s4.freqGhz],
  );
  const g3CurrentOk =
    Math.abs(s4.fOverD - 0.5) <= 0.02 &&
    s4.n >= 3.5 &&
    s4.n <= 4.6 &&
    s4Metrics.etaProduct >= 0.81;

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
    const ids = CH06_SECTIONS.map((s) => `sec-${s.num}`);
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

  // Cross-component sandbox sync (Derivations, Misconceptions, What-If)
  const handleSyncSandbox = useCallback((sandboxId: string, preset: Record<string, unknown>, shouldScroll = true) => {
    if (sandboxId === 'S0') {
      if (typeof preset.N === 'number') setS0N(preset.N);
      if (shouldScroll) scrollToEl('sec-hero');
      return;
    }
    if (sandboxId === 'S1') {
      setS1((prev) => ({
        ...prev,
        ...(preset as Partial<S1HuygensState>),
      }));
      if (shouldScroll) scrollToEl('sb-S1');
      return;
    }
    if (sandboxId === 'S2') {
      setS2((prev) => ({
        ...prev,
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
        ...(preset as Partial<S4ReflectorState>),
      }));
      if (shouldScroll) scrollToEl('sb-S4');
      return;
    }
    if (sandboxId === 'S5') {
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
  const handleS2Change = useCallback((patch: Partial<ApertureConfig>) => setS2((prev) => ({ ...prev, ...patch })), []);
  const handleS3Change = useCallback((p: Partial<S3HornState>) => setS3((prev) => ({ ...prev, ...p })), []);
  const handleS4Change = useCallback((p: Partial<S4ReflectorState>) => setS4((prev) => ({ ...prev, ...p })), []);
  const handleS5Change = useCallback((p: Partial<S5ToleranceState>) => setS5((prev) => ({ ...prev, ...p })), []);
  const handleS6Change = useCallback((p: Partial<S6DualState>) => setS6((prev) => ({ ...prev, ...p })), []);
  const handleJumpSection = useCallback((sec: string) => scrollToEl(`sec-${sec}`), []);
  const handleApplyE3 = useCallback(() => {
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
  const s0Snap = useMemo(() => (kernelOpen ? arrayToApertureMetrics(8.0, s0N) : null), [kernelOpen, s0N]);
  const s4RaySnap = useMemo(() => (kernelOpen ? traceParabolaRays(s4.fOverD, 15, 1.0) : null), [kernelOpen, s4.fOverD]);
  const s6Snap = useMemo(
    () => (kernelOpen ? traceDualReflector(s6.type, s6.fOverD, s6.e, s6.dsOverD, s6.offsetClearance, 11) : null),
    [kernelOpen, s6],
  );

  // Three-question contract status
  const q1Done = progress.passedDerivs.includes('D1') || Boolean(masteredSections['6.1']);
  const q2Done = g1Passed || Boolean(masteredSections['6.2']);
  const q3Done = g2Passed && g3Passed;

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

        <div className="capsule" title="交互预测与随堂自测完成进度">
          <b>进度</b>
          预测 {progress.passedGates.length}/3 · 自测 {progress.completedChecks.length}/{CH06_MICRO_CHECKS.length}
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
              href={`#sec-${s.num}`}
              data-l={s.mainline ?? 'equivalence'}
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
        <MemoS0ArrayToAperture nElements={s0N} onChangeN={setS0N} />
      </div>

      {/* ---------- Main Textbook Sections ---------- */}
      <main>
        {/* ================= 6.0 开篇与三问契约 ================= */}
        <section className="sec" id="sec-6.0">
          <div className="eyebrow">
            <span className="n">6.0</span>
            <span className="ln" data-l="equivalence">
              等效 · 傅里叶 · 效率链
            </span>
            <span>约 45 分钟 · 衔接第 5 章阵列天线</span>
          </div>
          <h2>从离散阵列到连续波前：口径天线的三项理论基础</h2>
          <p className="ask">
            <b>本章核心问题</b>
            把第 5 章 <span className="num">N</span> 元均匀线阵的阵元越排越密，离散求和自然长成连续积分——口径天线不是一门全新的学科，而是用一块连续波前去逼近 <Formula tex="4\pi A/\lambda^2" /> 物理上限的工程艺术。
          </p>

          <p className="lead hasnote">
            从微波暗室里 20 dBi 的标准角锥喇叭、屋顶 65 cm 口径的家用卫星接收抛物面天线，到 70 米口径的深空探测站与 500 米“中国天眼” FAST，所有高增益微波与毫米波天线都归属于同一个家族：<strong>口径天线</strong>。只要你看懂了上面 S0 英雄图里 <span className="num">N = 4 → 256</span> 的连续极限，整章最底层的钥匙就已经握在你手里。
            <span className="mnote">
              <b>跨章统一语言</b>
              本章完全沿用第 5 章的方向余弦 <Formula tex="(u, v)" />、可见圆 <Formula tex="u^2+v^2\le 1" />、半功率波束宽 HPBW、副瓣电平 SLL 与锥削效率 <Formula tex="\eta_t" />。
              <span className="echo">↩ 5.3 均匀线阵 · 5.5 平面阵 u-v 空间</span>
            </span>
          </p>

          <div className="q3 wide">
            <div>
              <span className="k">主线一 · 等效（6.1）</span>
              <div className="q">喇叭和抛物面背后结构千差万别，为什么只需看口面上的电场？</div>
              <span className={`a${q1Done ? ' got' : ''}`}>
                {q1Done
                  ? '✓ 已掌握：惠更斯子波叠加 + 等效面磁流 Ms = −2 n × Ea，可将口径后方复杂结构等效替换。'
                  : '待揭晓：在 6.1 用实时子波合成器与 D1 等效原理看穿“忘掉背后”的秘密。'}
              </span>
            </div>
            <div>
              <span className="k">主线二 · 傅里叶（6.2）</span>
              <div className="q">加宽口径、涂暗边缘、倾斜相位、中心遮挡——分别怎么改写远场方向图？</div>
              <span className={`a${q2Done ? ' got' : ''}`}>
                {q2Done
                  ? '✓ 已掌握：口面场与远场方向图构成严格 2D 傅里叶变换对，五条性质统管全局。'
                  : '待揭晓：在 6.2 节的二维 FFT 仿真实验中调节口径场分布，并定量核验其与解析解的一致性。'}
              </span>
            </div>
            <div>
              <span className="k">主线三 · 效率链（6.3–6.5）</span>
              <div className="q">理论上限 4πA/λ² 如此诱人，现实中为什么只能拿到 51%–70%？</div>
              <span className={`a${q3Done ? ' got' : ''}`}>
                {q3Done
                  ? '✓ 已掌握：溢漏×照射×相位×遮挡×Ruze 公差×欧姆六环连乘，决定真实增益上限。'
                  : '待揭晓：在 6.3–6.5 依次拆解喇叭月牙相差、抛物面 −11 dB 折衷与 Ruze 频率见顶。'}
              </span>
            </div>
          </div>

          <div className="bridge wide">
            <div className="take">
              <span className="lb">6.0 带走一句话</span>
              <p>离散阵元间距 <Formula tex="d \to 0" /> 时，栅瓣永远退到可见圆之外，阵因子求和变成<strong>口径场的傅里叶积分</strong>。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>先解决最根本的建模难题：波导喇叭或抛物面天线后方连接着馈线、法兰与支撑结构，为何仅根据口径面上的切向场即可准确求得远区辐射场？</p>
              <a
                href="#sec-6.1"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-6.1');
                }}
              >
                进入 6.1 惠更斯原理与等效原理 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 6.1 惠更斯原理与等效原理 ================= */}
        <section className="sec" id="sec-6.1">
          <div className="eyebrow">
            <span className="n">6.1</span>
            <span className="ln" data-l="equivalence">
              主线一 · 等效
            </span>
            <span>惠更斯子波 · 面电流 Js · 等效面磁流 Ms</span>
          </div>
          <h2>忘掉口径背后的一切：惠更斯子波与等效面流</h2>
          <p className="ask">
            <b>核心追问</b>
            如果要算一只角锥喇叭的远场方向图，我们必须把波导内部和金属外壁上每一处传导电流全求出来吗？
          </p>

          <p className="hasnote">
            答案是<strong>不需要</strong>。早在 1678 年，惠更斯就指出：波前上的每一个小面元都可以看成一颗次级球面子波源，前方空间里的总场就是所有子波相干叠加的包络。在电磁场理论中，这一直觉被严格写成<strong>表面等效原理（Love 等效）</strong>：用假想闭合面 <Formula tex="S" /> 包住真实天线，在面上铺设等效面电流 <Formula tex="\T{J}{\mathbf{J}_s} = \hat{\mathbf{n}} \times \mathbf{H}" /> 与等效面磁流 <Formula tex="\T{M}{\mathbf{M}_s} = -\hat{\mathbf{n}} \times \mathbf{E}" />，面外电磁场分毫不差，面内场恒为零。
            <span className="mnote">
              <b>符号约定与前章衔接</b>
              按全书双流约定：空心箭头表示等效电面流 <Formula tex="\T{J}{\mathbf{J}_s}" />，双线箭头表示等效磁面流 <Formula tex="\T{M}{\mathbf{M}_s}" />。对开在无限大理想导电屏上的口径，镜像效应短路了 <Formula tex="\mathbf{J}_s" />，只剩下两倍面磁流 <Formula tex="\T{M}{\mathbf{M}_s} = -2\hat{\mathbf{n}} \times \T{efield}{\mathbf{E}_a}" />。
              <span className="echo">↩ 2.4 对偶原理与等效磁流</span>
            </span>
          </p>

          <p>
            在下方 S1 子波合成器里，依次点开 <strong>A（单个子波）→ B（64 个同相子波排成 5λ 口径）→ C（线性相位斜波）→ D（二次相位聚焦/散焦）→ E（余弦锥削降副瓣）</strong>，直观看球面波怎样在相长干涉中自动“拉直”成定向波束。
          </p>

          {/* S1 Huygens Wavelet Synthesizer */}
          <div className="wide">
            <S1HuygensWavelets state={s1} onChange={handleS1Change} />
          </div>

          {/* D1 Derivation */}
          <div className="wide">
            <DerivationTheater
              spec={CH06_DERIVATIONS.D1}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={handlePassD1}
            />
          </div>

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
              <p>等效原理把千奇百怪的天线内部结构全部折叠成一张口面场 <Formula tex="\T{efield}{\mathbf{E}_a}(x',y')" />；导电屏口径只需两倍等效面磁流 <Formula tex="\T{M}{\mathbf{M}_s}=-2\hat{\mathbf{n}}\times\mathbf{E}_a" />。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>拿到口面场之后，怎么瞬间知道它在远场长成什么样？答案是工程科学里最优雅的一座桥梁——二维傅里叶变换。</p>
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
          <div className="eyebrow">
            <span className="n">6.2</span>
            <span className="ln" data-l="fourier">
              主线二 · 傅里叶
            </span>
            <span>2D FFT 对偶 · 矩形 sinc · 圆形艾里斑 · 锥削效率 η_t</span>
          </div>
          <h2>一口径一世界：远场方向图就是口径场的二维傅里叶变换</h2>
          <p className="ask">
            <b>核心追问</b>
            为什么将口径边缘场强减弱（锥削分布）后，副瓣电平随之降低而主瓣宽度必然展宽？这一现象背后的数学根源是什么？
          </p>

          <p className="hasnote">
            当观察点退到远场（<Formula tex="r \ge 2D_a^2/\lambda" />），口面各点到远场的路径差简化为线性相位 <Formula tex="k(x'u + y'v)" />，其中 <Formula tex="u=\sin\theta\cos\varphi,\ v=\sin\theta\sin\varphi" />。于是远场方向图严格等于口径场分布的<strong>二维空间傅里叶变换</strong>：
            <span className="mnote">
              <b>铁律一：FFT vs 解析双表核验</b>
              下方旗舰实验室 S2 实时执行 2D Radix-2 FFT，并在所有解析预设下并列展示 <code>FFT | 解析 | 偏差</code> 三列表，保证 HPBW 误差 ≤ 0.5%、SLL 误差 ≤ 0.1 dB。
            </span>
          </p>

          <Formula
            display
            tex="\T{beam}{f(u,v)} = \iint_{S_a} \T{amp}{E_a(x',y')}\,e^{j k(\T{geom}{x'}u + \T{geom}{y'}v)}\,\mathrm{d}x'\,\mathrm{d}y'"
          />

          <p>
            下面这座旗舰级双栏实验室 <strong>S2</strong> 就是整章的“傅里叶显微镜”：左侧可以直接改形状、切锥削、甚至拿起<strong>高斯软画笔</strong>在口面上涂暗边缘或叠加相位斜坡；右侧实时刷新 <Formula tex="u\text{-}v" /> 二维方向图热力图（含单位可见圆 <Formula tex="u^2+v^2=1" />）、双主平面剖面以及三列核验表。
          </p>

          {/* S2 Flagship 2D Fourier Dual Lab */}
          <div className="wide">
            <S2FourierLab
              config={s2}
              onChange={handleS2Change}
              onMetricsUpdate={handleS2MetricsUpdate}
            />
          </div>

          {/* Five Fourier Gestures Reference Table */}
          <div className="card" style={{ margin: '24px 0' }}>
            <div className="card-h">
              <span className="tag">五手势速查</span>
              <span>五条傅里叶性质 ↔ 五条口径天线工程铁律</span>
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
                    <td>主瓣宽减半、方向性增 3 dB（二维增 6 dB）</td>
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
                    <td>整个方向图在 u-v 空间刚性平移 <Formula tex="(u_0,v_0)" /></td>
                    <td className="num">u₀ = 0.50 → 波束偏转 30°</td>
                  </tr>
                  <tr>
                    <td><strong>二次相位</strong></td>
                    <td>边缘相位滞后 <Formula tex="s\lambda" /></td>
                    <td>主瓣展宽、第一零点抬升（变浅）、轴向增益下降</td>
                    <td className="num">s = 0.25λ 约损 1.0 dB（喇叭核心）</td>
                  </tr>
                  <tr>
                    <td><strong>线性叠加</strong></td>
                    <td>中心挖掉一块遮挡盘</td>
                    <td>主图减去宽波束小盘 → 主瓣掉增益、第一副瓣猛抬</td>
                    <td className="num">d/Dₐ = 0.2 → η_b = 0.922 (−0.35 dB)</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Derivations D2, D3, D4 */}
          <div className="wide" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <DerivationTheater
              spec={CH06_DERIVATIONS.D2}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={handlePassD2}
            />
            <DerivationTheater
              spec={CH06_DERIVATIONS.D3}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={handlePassD3}
            />
            <DerivationTheater
              spec={CH06_DERIVATIONS.D4}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={handlePassD4}
            />
          </div>

          {/* Gate G1 */}
          <GateCard
            id="G1"
            title="低副瓣与高效率的黄金甜区（10λ 圆口径）"
            task="在上方 S2 中选择 10λ 圆形口径，尝试不同锥削或边缘基座电平，同时满足：第一副瓣 SLL ≤ −22.0 dB 且锥削效率 η_t ≥ 0.90。"
            passed={g1Passed}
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
            passMessage="命中黄金折衷区！带有约 −11 dB 边缘基座的圆口径把副瓣压到 −22.6 dB，却保住了 90.5% 的锥削效率——这正是下一节抛物面反射面梦寐以求的理想口面分布。"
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
              <p>口面最大方向性永远不超过 <Formula tex="4\pi A/\lambda^2" />；任何幅度锥削、相位误差与结构遮挡均以乘法效率因子的形式降低实际增益。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>理论蓝图画好了，可现实中怎么把波导里的波顺滑地“吹”成一张大口面？第一件出场的是所有微波实验室的标尺——角锥喇叭天线。</p>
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
          <div className="eyebrow">
            <span className="n">6.3</span>
            <span className="ln" data-l="efficiency">
              主线三 · 效率链（第一站）
            </span>
            <span>球面波前月牙 · 二次相位 s/t · 最佳喇叭 0.51 法则</span>
          </div>
          <h2>喇叭天线：为什么口面张得太大，增益反而掉头向下？</h2>
          <p className="ask">
            <b>核心追问</b>
            既然 <Formula tex="D_{\max}=4\pi A/\lambda^2" />，那我把波导喇叭在固定长度下拼命张大口面，岂不是想要多少增益就有多少增益？
          </p>

          <p className="hasnote">
            然而实际物理过程并非如此：在张开的金属喇叭内部传播的不是平面波，而是从虚拟顶点发出的<strong>柱面/球面波</strong>。等波前抵达喇叭口面时，边缘比中心多走了一段月牙形光程差——E 面记作 <Formula tex="\T{phase}{s} = b_1^2/(8\lambda\rho_1)" />，H 面记作 <Formula tex="\T{phase}{t} = a_1^2/(8\lambda\rho_2)" />（单位：波长）。一旦口面张得太猛，边缘相位严重滞后，跟中心电流发生相位抵消抵消，真实增益非但不涨，反而骤降！
            <span className="mnote">
              <b>为什么最佳 t = 3/8 大于 s = 1/4？</b>
              因为矩形波导主模 <Formula tex="\text{TE}_{10}" /> 在 H 面自带余弦锥削，边缘电场本来就弱，所以 H 面比均匀照射的 E 面更能忍受更大的边缘相位滞后。两者共同构成了著名的 <strong>0.51 经验法则</strong>（0.81 × 0.80 × 0.79 = 0.514）。
            </span>
          </p>

          {/* Engineering Dual-Plate Showcase: Standard-Gain Pyramidal Horn */}
          <div className="wide">
            <AntennaShowcasePlate antennaId="pyramidal-horn" />
          </div>

          {/* S3 Horn Bench */}
          <div className="wide">
            <MemoS3HornBench state={s3} onChange={handleS3Change} />
          </div>

          {/* D5 Derivation */}
          <div className="wide">
            <DerivationTheater
              spec={CH06_DERIVATIONS.D5}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={handlePassD5}
            />
          </div>

          {/* Gate G2 */}
          <GateCard
            id="G2"
            title="反直觉实验：固定长度下找准喇叭最佳口面"
            task="在 S3 切到「固定长度扫口径 (G2)」模式（固定轴长 p = 156.5 mm，WR-90 @ 10 GHz），注意初始 b₁ = 140 mm 时增益反而跌入极小值。拖动口径 b₁ 找到使精确菲涅耳增益达到峰值的最佳口径区间（98–110 mm）。"
            passed={g2Passed}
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
            hintText="把 b₁ 从 140 mm 往回调到 104 mm 附近，观察紫色月牙落差 s 回到 0.25λ 附近时，实线增益曲线跃升至 ~19.8 dBi 峰值！"
            passMessage="太棒了！面积继续翻倍，增益却反跌——你戳破了“口面越大增益越高”的误区。喇叭想做高增益，口径每翻一倍，轴长必须翻四倍（p ∝ b₁²/λ），所以超过 25 dBi 就该请反射面出场了。"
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
              <p>喇叭用长度换同相：最佳角锥喇叭取 <Formula tex="s = 1/4,\ t = 3/8" />，口径效率 <Formula tex="\eta_{\mathrm{ap}}\approx 0.51" />；要造几十个波长的大口径，必须把球面波直接“拍平”。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>用一面抛物面金属镜取代几米长的喇叭筒——它在几何上零相差地把焦点球面波拍成平面波，但也引出了全章最精彩的六环效率链博弈。</p>
              <a
                href="#sec-6.4"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-6.4');
                }}
              >
                进入 6.4 抛物面反射面与六环效率链 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 6.4 抛物面反射面、效率链与 Ruze 公差 ================= */}
        <section className="sec" id="sec-6.4">
          <div className="eyebrow">
            <span className="n">6.4</span>
            <span className="ln" data-l="efficiency">
              主线三 · 效率链（核心战）
            </span>
            <span>等光程准直 · 溢漏×照射 −11 dB · Ruze 公差 · 遮挡</span>
          </div>
          <h2>抛物面反射面：六环效率连乘与 −11 dB 黄金法则</h2>
          <p className="ask">
            <b>核心追问</b>
            一面 3 m 口径的抛物面反射面天线，其理想均匀照射增益可达 59.5 dBi，而实际工程实测值通常约为 56 dBi。这约 3.5 dB 的增益损失来源于哪六个效率因子？
          </p>

          <p className="hasnote">
            抛物面的魔力只有一句几何恒等式：从焦点 <Formula tex="F" /> 出发经抛物面任一点 <Formula tex="P" /> 反射到口面 <Formula tex="A" /> 的总光程恒等于 <Formula tex="FP + PA = 2F" />。它没有喇叭那样致命的二次相位误差，却立刻迎面撞上一对天生冤家：
            <br />
            ① 馈源波束太宽 → 大量辐射能量越过反射面边缘射向外部空间或地面（<strong>溢漏效率 <Formula tex="\T{es}{\eta_s}" /> 急剧下降</strong>）；
            <br />
            ② 馈源波束太窄 → 能量虽几乎全部落在反射面内，但外围大面积区域照射极弱，造成口径面积利用率低下（<strong>照射效率 <Formula tex="\T{et}{\eta_t}" /> 急剧下降</strong>）。
            <span className="mnote">
              <b>铁律四：真几何光学追迹</b>
              下方 S4 的每一条光线都不是装饰线条，而是由计算引擎依据抛物面解析法线严格求解反射定律得到，出射平行度误差 <span className="num">&lt; 10⁻¹² rad</span>，勾选“标光程”可直接读出 <span className="num">2.0000 F</span>。
            </span>
          </p>

          {/* Engineering Dual-Plate Showcase: Parabolic & Cassegrain Reflector */}
          <div className="wide">
            <AntennaShowcasePlate antennaId="parabolic-dish" />
          </div>

          {/* S4 Reflector Workbench */}
          <div className="wide">
            <MemoS4ReflectorBench state={s4} onChange={handleS4Change} />
          </div>

          {/* Derivations D6 & D7 */}
          <div className="wide" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <DerivationTheater
              spec={CH06_DERIVATIONS.D6}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={handlePassD6}
            />
            <DerivationTheater
              spec={CH06_DERIVATIONS.D7}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={handlePassD7}
            />
          </div>

          {/* Gate G3 */}
          <GateCard
            id="G3"
            title="给 F/Dₐ = 0.50 的抛物面配一只最佳馈源"
            task="保持上方 S4 焦径比 F/Dₐ = 0.50（边缘半张角 θ₀ = 53.1°），拖动馈源方向性指数 n，使前两环乘积 η_s · η_t ≥ 81%（同时观察边缘总照射自动落进 −11 dB 附近）。"
            passed={g3Passed}
            statusChips={[
              { label: `F/Dₐ = ${s4.fOverD.toFixed(2)}`, ok: Math.abs(s4.fOverD - 0.5) <= 0.02 },
              {
                label: `馈源 n = ${s4.n.toFixed(2)}`,
                ok: s4.n >= 3.5 && s4.n <= 4.6,
                warn: s4.n < 3.5 || s4.n > 4.6,
              },
              {
                label: `η_s·η_t = ${(s4Metrics.etaProduct * 100).toFixed(1)}% (边缘 ${s4Metrics.edgeTaperDb.toFixed(1)} dB)`,
                ok: s4Metrics.etaProduct >= 0.81,
                warn: s4Metrics.etaProduct < 0.81,
              },
            ]}
            hintText="把 n 从 1.5 往右拖到 4.0 附近，看右上口面电平刚好落入绿色 −11 dB 最佳带，乘积峰顶达 81.5%！"
            passMessage="完美配对！无论焦径比对应深反射面（0.35）还是浅反射面（0.70），溢漏与照射乘积的峰顶永远惊人地稳定在边缘总照射约 −10.9 dB 处——这是反射面工程的第一经验法则。"
          />

          <h3 style={{ marginTop: 32 }}>完整六环效率链：Ruze 表面公差与口径遮挡</h3>
          <p className="hasnote">
            即使主反射面与馈源实现最优匹配达到 81.5% 照射溢漏综合效率，真实反射面还要再过四关：离焦相位误差 <Formula tex="\eta_\varphi" />、馈源及支臂遮挡 <Formula tex="\eta_b = [1-(d/D_a)^2]^2" />、面板加工与重力变形引入的 <strong>Ruze 表面公差</strong> <Formula tex="\eta_R = e^{-(4\pi\varepsilon/\lambda)^2}" />，以及欧姆损耗 <Formula tex="\eta_\Omega" />。尤其惊人的是 Ruze 公式预言的<strong>增益频率见顶效应</strong>：频率越升高，分子 <Formula tex="1/\lambda^2" /> 的红利最终会被指数项 <Formula tex="e^{-(4\pi\varepsilon/\lambda)^2}" /> 彻底碾压，在 <Formula tex="f_{\mathrm{pk}} = c/(4\pi\varepsilon)" /> 处掉头急剧下降！
            <span className="mnote">
              <b>3 m 抛物面（30 GHz）与 70 m 深空站</b>
              试着在下方 S5 中点击「70m 深空站 Ka」预设，或者打开 <strong>A4 蒙特卡洛误差带</strong>，观察 20 次随机相屏仿真如何把 Ruze 理论曲线精准包裹在 10–90% 统计带内。
            </span>
          </p>

          {/* S5 Tolerance & Blockage & Full 6-Ring Efficiency Chain */}
          <div className="wide">
            <MemoS5ToleranceBlockage
              state={s5}
              onChange={handleS5Change}
              s4EtaSpill={s4Metrics.etaS}
              s4EtaIllum={s4Metrics.etaT}
            />
          </div>

          {/* Engineering Case E3: FAST 500m Spherical Radio Telescope (300m Active Paraboloid) */}
          <div className="wide">
            <EngineeringCaseCard
              spec={ENGINEERING_CASES.E3}
              onApplyPreset={handleApplyE3}
            />
          </div>

          {/* D8 Derivation */}
          <div className="wide">
            <DerivationTheater
              spec={CH06_DERIVATIONS.D8}
              onSyncSandbox={handleSyncSandbox}
              onCheckpointPass={handlePassD8}
            />
          </div>

          {/* Misconceptions M4, M5, M6, M9 */}
          <MisconceptionCard item={CH06_MISCONCEPTIONS.M4} onTryPreset={handleSyncSandbox} />
          <MisconceptionCard item={CH06_MISCONCEPTIONS.M5} onTryPreset={handleSyncSandbox} />
          <MisconceptionCard item={CH06_MISCONCEPTIONS.M6} onTryPreset={handleSyncSandbox} />
          <MisconceptionCard item={CH06_MISCONCEPTIONS.M9} onTryPreset={handleSyncSandbox} />

          {/* What-If Strip (5 cards spanning S2–S7) */}
          <div className="wide">
            <WhatIfStrip items={CH06_WHAT_IF} onApply={handleSyncSandbox} />
          </div>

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
              <p>抛物面总效率是六环连乘；表面公差损失按 <Formula tex="685.8(\varepsilon/\lambda)^2\ \text{dB}" /> 随频率平方大幅增加，决定了反射面天线的最高可用工作频率。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>面对大口径前馈的馈线热噪声、小口径的馈源遮挡，以及需要折叠上天的超薄平面高增益口径，工程师又发明了哪三种巧妙变形？</p>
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
          <div className="eyebrow">
            <span className="n">6.5</span>
            <span className="ln" data-l="efficiency">
              主线三 · 构型演进与系统综合
            </span>
            <span>卡塞格伦 M=(e+1)/(e−1) · 偏置零遮挡 · 平面反射阵与透射阵</span>
          </div>
          <h2>反射面构型演进：双反射面、偏置抛物面与平面反射阵</h2>
          <p className="ask">
            <b>核心追问</b>
            家用卫星接收天线为何普遍采用非对称的偏置抛物面构型，而大型深空测控站多采用卡塞格伦双反射面构型？又如何将三维曲面“拍平”为可折叠的平面高增益口径？
          </p>

          <p className="hasnote">
            这三种构型分别针对六项效率因子中的关键制约因素进行了结构优化：<strong>卡塞格伦 / 格里高利双镜</strong>把重型低温接收机藏到主镜背后，并用偏心率 <Formula tex="e" /> 的副镜把等效焦距拉长 <Formula tex="M=(e+1)/(e-1)" /> 倍，让溢漏射向极冷的宇宙背景而非 300 K 热地面；<strong>偏置抛物面</strong>直接切出母抛物面无遮挡的一角，把小口径最肉疼的 <Formula tex="\eta_b" /> 拉回 100%；而<strong>平面反射阵 / 透射阵</strong>则用印刷移相单元逐点补偿球面波程差，兼得空间馈电低损耗与平面折叠优势。
            <span className="mnote">
              <b>后续延伸预告</b>
              我们在 6.5 看到的偏置交叉极化与卡塞格伦系统噪声温度 <Formula tex="G/T" />，将在第 10 章卫星地球站链路预算里变成核心考核指标；而直接在金属壁或波导壁上开缝辐射的<strong>波导缝隙阵</strong>，将与微带双缝一道在第 7 章统一剖析。
              <span className="echo">▶ 7.1 波导缝隙阵 · 7.2 贴片双缝 · 10.3 卫星站 G/T</span>
            </span>
          </p>

          {/* 实物与应用场景图版：§6.5 偏置抛物面零遮挡天线 */}
          <div className="wide">
            <AntennaShowcasePlate antennaId="offset-parabolic" />
          </div>

          {/* S6 Dual Reflector & Offset Ray Tracer */}
          <div className="wide">
            <MemoS6DualReflector state={s6} onChange={handleS6Change} />
          </div>

          <h3 style={{ marginTop: 28 }}>前沿演进：空间馈电平面阵——反射阵（Reflectarray）与透射阵（Transmitarray）</h3>
          <p>
            如果既想要抛物面的<strong>极低损耗空间馈电</strong>（免去毫米波高损微带功分网），又想要微带阵列的<strong>超薄平面可折叠印刷口径</strong>与电控扫束潜力，将两者杂交便诞生了<strong>平面反射阵</strong>与<strong>平面透射阵</strong>：前者用平面 PCB 上变尺寸微带贴片逐点补偿馈源到各单元的球面波程差（反射聚焦），后者用多层耦合贴片/缝隙超透镜在透射侧直接完成相位准直，彻底消除馈源与撑杆遮挡。
          </p>

          {/* 实物与应用场景图版：§6.5 平面反射阵与透射阵 */}
          <div className="wide">
            <AntennaShowcasePlate antennaId="reflectarray-transmitarray" />
          </div>

          {/* Misconception M7 */}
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
              <p>大口径（<Formula tex="D_a > 40\lambda" />）选卡塞格伦换低噪声与长焦；中小口径选偏置抛物面换零遮挡；需要平面折叠高增益口径则选空间馈电反射阵 / 透射阵。</p>
            </div>
            <div className="next">
              <span className="lb">下一节</span>
              <p>至此已建立口径天线的完整分析方法。下面进入 6.W 综合设计实验，完成一份口径天线方案论证并通过物理约束校验，随后完成四道参数化设计练习。</p>
              <a
                href="#sec-6.W"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('sec-6.W');
                }}
              >
                进入 6.W 综合设计实验：抛物面与喇叭天线设计 <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* ================= 6.W 综合设计实验：抛物面与喇叭天线设计 ================= */}
        <section className="sec" id="sec-6.W">
          <div className="eyebrow">
            <span className="n">6.W</span>
            <span className="ln" data-l="efficiency">
              Capstone 综合工程设计实验
            </span>
            <span>6 节点设计流程 · W1–W3 典型案例 · 物理约束校验 · 练习 C1–C4</span>
          </div>
          <h2>综合设计实验：抛物面与喇叭天线工程设计</h2>
          <p className="ask">
            <b>工程师角色</b>
            从需求反推物理口径、挑选最优构型、匹配焦径比与馈源、核算六环效率与 Ruze 表面公差，并导出可归档的《口径天线设计论证单》。
          </p>

          <div className="wide">
            <MemoCh06Workshop onChallengeScore={handleChallengeScore} />
          </div>
        </section>

        {/* ================= 6.R 本章回顾、知识图谱与全书地图 ================= */}
        <section className="sec" id="sec-6.R">
          <div className="eyebrow">
            <span className="n">6.R</span>
            <span className="ln" data-l="fourier">
              本章回顾与全书联动
            </span>
            <span>知识图谱 · SRS-01~12 主动回忆 · 12 章路线图</span>
          </div>
          <h2>第 6 章小结：知识脉络与全书衔接</h2>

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
                预测 {progress.passedGates.length}/3 · 推导 {progress.passedDerivs.length}/8 · 自测 {progress.completedChecks.length}/{CH06_MICRO_CHECKS.length} · 挑战 {Object.values(progress.challengeScores).filter((s) => s >= 60).length}/4
              </span>
            </div>
            <div className="card-b">
              <p style={{ margin: 0, fontSize: 15, lineHeight: '26px', color: 'var(--c-ink2)' }}>
                至此，本章建立了口径天线的完整分析框架：利用<strong>等效原理</strong>将口径后方复杂结构等效替代，用<strong>二维傅里叶对偶</strong>直觉推演任意口面的远场方向图，用<strong>六环效率连乘链</strong>把喇叭二次相差、抛物面 −11 dB 折衷、遮挡与 Ruze 表面公差算到小数点后两位。下一站<strong>第 7 章《缝隙天线和微带天线》</strong>里，金属波导上的独立缝隙阵与微带贴片的等效双辐射缝正是本章等效面磁流 <Formula tex="\mathbf{M}_s" /> 的直接延续。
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
              本章八座交互仿真实验（S0–S7）与 6.W 物理约束校验模块共享同一套双精度（Float64）计算引擎，严格执行四条铁律。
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

            <h4 style={{ margin: '16px 0 8px' }}>S0–S6 实时物理核验快照</h4>
            <table className="cmp">
              <tbody>
                <tr>
                  <td>S0 阵列→口径 (L=8λ)</td>
                  <td className="num">N={s0N} · 栅瓣 {s0Snap?.gratingLobes.length ?? 0} 个 · SLL {(s0Snap?.firstSllDb ?? 0).toFixed(2)} dB</td>
                </tr>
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
                  <td className="num">光程 Δ={(s4RaySnap?.maxPathError ?? 0).toExponential(1)}F · ∠={(s4RaySnap?.maxAngleErrorRad ?? 0).toExponential(1)} rad</td>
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
