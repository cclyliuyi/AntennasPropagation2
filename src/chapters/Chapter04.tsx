import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { AntennaShowcasePlate } from '../components/AntennaShowcasePlate.tsx';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  CheckCircle2,
  FlaskConical,
  Moon,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  CH04_APPROX_LEDGER,
  CH04_DERIVATIONS,
  CH04_LANES,
  CH04_MICRO_CHECKS,
  CH04_MISCONCEPTIONS,
  CH04_SECTIONS,
  CH04_SYMBOLS,
  CH04_WHATIFS,
} from '../data/ch04Data.ts';
import {
  analyzeHelix,
  chuFbwMax,
  chuQmin,
  designLpda,
  dipoleMetrics,
  dipoleResonantBandwidthPct,
  dipoleResonantLength,
  dipoleZin,
  elevationPattern,
  gammaFromZ,
  heightForLowestLobeDeg,
  kaFromMaxDim,
  monopoleOverPec,
  solveFoldedDipole,
  solveYagi,
  YAGI_PRESETS,
  zMutual,
  zMutualClosed,
} from '../kernel/wire/index.ts';
import { C0 } from '../kernel/constants.ts';
import { Formula } from '../components/Formula.tsx';
import { DerivationTheater } from '../components/DerivationTheater.tsx';
import { MicroCheckGroup, MisconceptionCard, WhatIfStrip } from '../components/PedagogyCards.tsx';
import { S0WireLineageHero as RawS0WireLineageHero } from '../components/ch04/S0WireLineageHero.tsx';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import { S1DipoleFission as RawS1DipoleFission, type S1State } from '../components/ch04/S1DipoleFission.tsx';
import { S2GroundImage as RawS2GroundImage, type S2State } from '../components/ch04/S2GroundImage.tsx';
import { S3ImpedanceTuner as RawS3ImpedanceTuner, type S3State } from '../components/ch04/S3ImpedanceTuner.tsx';
import { S4FoldedBalun as RawS4FoldedBalun, type S4State } from '../components/ch04/S4FoldedBalun.tsx';
import { S5YagiStudio as RawS5YagiStudio, type S5State } from '../components/ch04/S5YagiStudio.tsx';
import { S6HelixSandbox as RawS6HelixSandbox, type S6State } from '../components/ch04/S6HelixSandbox.tsx';
import { S7LpdaScanner as RawS7LpdaScanner, type S7State } from '../components/ch04/S7LpdaScanner.tsx';
import { S8ChuLimitChart as RawS8ChuLimitChart, type S8State } from '../components/ch04/S8ChuLimitChart.tsx';
import { LabExportToolbar } from '../components/LabExportToolbar.tsx';
import { Ch04Workshop as RawCh04Workshop } from '../components/ch04/Ch04Workshop.tsx';
import { Ch04Challenges as RawCh04Challenges } from '../components/ch04/Ch04Challenges.tsx';
import { Ch04KnowledgeGraph as RawCh04KnowledgeGraph, type AllActiveChapterId } from '../components/ch04/Ch04KnowledgeGraph.tsx';
import { MathProse } from '../components/RichText.tsx';

const S0WireLineageHero = memo(RawS0WireLineageHero);
const S1DipoleFission = memo(RawS1DipoleFission);
const S2GroundImage = memo(RawS2GroundImage);
const S3ImpedanceTuner = memo(RawS3ImpedanceTuner);
const S4FoldedBalun = memo(RawS4FoldedBalun);
const S5YagiStudio = memo(RawS5YagiStudio);
const S6HelixSandbox = memo(RawS6HelixSandbox);
const S7LpdaScanner = memo(RawS7LpdaScanner);
const S8ChuLimitChart = memo(RawS8ChuLimitChart);
const Ch04Workshop = memo(RawCh04Workshop);
const Ch04Challenges = memo(RawCh04Challenges);
const Ch04KnowledgeGraph = memo(RawCh04KnowledgeGraph);

interface Chapter04Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectChapter: (ch: AllActiveChapterId) => void;
}


/** Iron Rule #3 (§0.1): Dedicated "它解决的问题" banner under every section heading (4.1–4.6). */
function ProblemSolvedBanner({ secId }: { secId: string }) {
  const sec = CH04_SECTIONS.find((s) => s.id === secId);
  if (!sec?.problemSolved) return null;
  const lane = CH04_LANES.find((l) => l.key === sec.lane);
  return (
    <MathProse>
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '6px 12px',
        padding: '9px 14px',
        margin: '0 0 16px',
        borderRadius: 6,
        background: 'var(--c-sunk)',
        borderLeft: `3.5px solid ${lane?.color ?? 'var(--c-beam)'}`,
        fontSize: 13.2,
      }}
    >
      <span className="tag" style={{ fontSize: 11 }}>
        它解决的问题
      </span>
      <strong style={{ color: 'var(--c-ink)' }}>{sec.problemSolved}</strong>
      {lane && (
        <span style={{ marginLeft: 'auto', fontSize: 11, fontFamily: 'var(--f-mono)', color: lane.color }}>
          {lane.label}
        </span>
      )}
    </div>
      </MathProse>
  );
}

export function Chapter04({ theme, onToggleTheme, onSelectChapter }: Chapter04Props) {
  const [activeSec, setActiveSec] = useState('s4-0');
  const [mcDone, setMcDone] = useState<Record<string, boolean>>({});
  const [symDrawerOpen, setSymDrawerOpen] = useState(false);
  const [benchOpen, setBenchOpen] = useState(false);

  // ========================================================
  // Controlled State for S1–S8 (linked to D1–D7, M1–M9, What-Ifs, Gates G1–G3)
  // ========================================================
  const [s1, setS1] = useState<S1State>({
    L: 0.5,
    currentMode: 'envelope',
    scale: 'linear',
    refOverlay: 'none',
  });

  const [s2, setS2] = useState<S2State>({
    type: 'horizontal_halfwave',
    h: 0.5,
    probeDeg: 30,
    ground: 'pec',
    freqMhz: 14.2,
    epsR: 15,
    sigma: 0.005,
    viewMode: 'geometry',
  });

  const [s3, setS3] = useState<S3State>({
    L: 0.5,
    aLambda: 1e-3,
    z0: 50,
    folded: false,
    monopole: false,
    sweepMode: 'length',
  });

  const [s4, setS4] = useState<S4State>({
    tab: 'modes',
    mode: 'both',
    L: 0.4775,
    sLambda: 0.02,
    radiusRatio: 1,
    icmRatio: 0.45,
    feedLenLambda: 0.5,
    feedAngleDeg: 90,
  });

  const [s5, setS5] = useState<S5State>({
    elements: YAGI_PRESETS.yagi3.elements.map((e) => ({ ...e })),
    aLambda: 0.003,
    foldedDriven: false,
    z0: 50,
  });

  const [s6, setS6] = useState<S6State>({
    cLambda: 1.0,
    alphaDeg: 13,
    turns: 10,
    sense: 'RHCP',
    showUnrolled: false,
  });

  const [s7, setS7] = useState<S7State>({
    tau: 0.9,
    sigma: 0.16,
    fMinMhz: 100,
    fMaxMhz: 300,
    scanFreqMhz: 150,
  });

  const [s8, setS8] = useState<S8State>({
    ka: 0.3,
    yAxis: 'fbw',
    pol: 'linear',
    etaRad: 1.0,
    userFbwPct: 1.75,
    calcDimCm: 5,
    calcFreqMhz: 433.92,
  });

  // ========================================================
  // Three Hard Learning Gates G1, G2, G3 (Spec §4.1, §4.2, §4.4)
  // ========================================================
  // G1 ("拉裂它"): observe broadside peak near 1.27λ AND lobe fission near 1.50λ in S1
  const [g1SawPeak, setG1SawPeak] = useState(false);
  const [g1SawSplit, setG1SawSplit] = useState(false);
  const g1Passed = g1SawPeak && g1SawSplit;

  // G2 ("打到 30°"): observe horizontal dipole at h≈0.5λ peaking at 30°, AND h≈1.0λ placing 30° in null
  const [g2SawPeak30, setG2SawPeak30] = useState(false);
  const [g2SawNull30, setG2SawNull30] = useState(false);
  const g2Passed = g2SawPeak30 && g2SawNull30;

  // G3 ("给它添一根无源杆"): tune parasitic rod at x=-0.20λ (driven 0.47λ @ 0) so F/B >= 8.0 dB
  const [g3Passed, setG3Passed] = useState(false);

  const patchS1 = useCallback((next: Partial<S1State>) => {
    setS1((prev) => {
      const merged = { ...prev, ...next };
      if (merged.L >= 1.24 && merged.L <= 1.31) setG1SawPeak(true);
      if (merged.L >= 1.45 && merged.L <= 1.58) setG1SawSplit(true);
      return merged;
    });
  }, []);

  const patchS2 = useCallback((next: Partial<S2State>) => {
    setS2((prev) => {
      const merged = { ...prev, ...next };
      if (merged.type === 'horizontal_halfwave' && merged.ground === 'pec') {
        if (Math.abs(merged.h - 0.5) <= 0.03) setG2SawPeak30(true);
        if (Math.abs(merged.h - 1.0) <= 0.03) setG2SawNull30(true);
      }
      return merged;
    });
  }, []);

  const patchS5 = useCallback((next: Partial<S5State>) => {
    setS5((prev) => {
      const merged = { ...prev, ...next };
      if (merged.elements.length === 2) {
        const y = solveYagi(merged.elements, { aLambda: merged.aLambda });
        if (y.fbDb >= 8.0) setG3Passed(true);
      }
      return merged;
    });
  }, []);

  const jumpTo = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  // Unified preset dispatcher for DerivationTheater (D1–D7), MisconceptionCard (M1–M9), WhatIfStrip
  const applyPreset = useCallback(
    (sandboxId: string, preset: Record<string, unknown>, shouldScroll = true) => {
      const target = typeof preset.sandbox === 'string' ? preset.sandbox : sandboxId;
      if (target === 'S1') {
        patchS1({
          ...(typeof preset.L === 'number' ? { L: preset.L } : {}),
          ...(typeof preset.currentMode === 'string' ? { currentMode: preset.currentMode as S1State['currentMode'] } : {}),
        });
        if (shouldScroll) jumpTo('S1');
      } else if (target === 'S2') {
        const patch: Partial<S2State> = {};
        if (typeof preset.h === 'number') patch.h = preset.h;
        if (preset.orientation === 'horizontal') patch.type = 'horizontal_halfwave';
        if (preset.orientation === 'vertical') patch.type = 'vertical_short';
        if (preset.orientation === 'monopole') {
          patch.type = 'monopole_qwave';
          patch.h = 0;
        }
        if (typeof preset.probeDeg === 'number') patch.probeDeg = preset.probeDeg;
        patchS2(patch);
        if (shouldScroll) jumpTo('S2');
      } else if (target === 'S3') {
        setS3((prev) => ({
          ...prev,
          ...(typeof preset.L === 'number' ? { L: preset.L } : {}),
          ...(typeof preset.aLambda === 'number' ? { aLambda: preset.aLambda } : {}),
          ...(preset.aScale === 10 ? { aLambda: Math.min(0.01, prev.aLambda * 10) } : {}),
          ...(typeof preset.folded === 'boolean' ? { folded: preset.folded } : {}),
        }));
        if (shouldScroll) jumpTo('S3');
      } else if (target === 'S4') {
        setS4((prev) => ({
          ...prev,
          ...(typeof preset.tab === 'string' ? { tab: preset.tab as S4State['tab'] } : {}),
          ...(typeof preset.mode === 'string' ? { mode: preset.mode as S4State['mode'] } : {}),
          ...(typeof preset.icmRatio === 'number' ? { icmRatio: preset.icmRatio } : {}),
        }));
        if (shouldScroll) jumpTo('S4');
      } else if (target === 'S5') {
        if (preset.preset === 'yagi3') {
          patchS5({ elements: YAGI_PRESETS.yagi3.elements.map((e) => ({ ...e })) });
        } else if (preset.preset === 'yagi6') {
          patchS5({ elements: YAGI_PRESETS.yagi6.elements.map((e) => ({ ...e })) });
        } else if (preset.preset === 'with_reflector') {
          patchS5({ elements: YAGI_PRESETS.with_reflector.elements.map((e) => ({ ...e })) });
        } else if (preset.preset === 'with_director') {
          patchS5({ elements: YAGI_PRESETS.with_director.elements.map((e) => ({ ...e })) });
        } else if (preset.preset === 'short_reflector') {
          patchS5({
            elements: [
              { L: 0.43, x: -0.25, label: '改短的反射器' },
              { L: 0.47, x: 0, driven: true, label: '有源' },
              { L: 0.44, x: 0.25, label: '引向器' },
            ],
          });
        }
        if (shouldScroll) jumpTo('S5');
      } else if (target === 'S6') {
        setS6((prev) => ({
          ...prev,
          ...(typeof preset.cLambda === 'number' ? { cLambda: preset.cLambda } : {}),
          ...(typeof preset.alphaDeg === 'number' ? { alphaDeg: preset.alphaDeg } : {}),
          ...(typeof preset.turns === 'number' ? { turns: preset.turns } : {}),
          ...(typeof preset.showUnrolled === 'boolean' ? { showUnrolled: preset.showUnrolled } : {}),
        }));
        if (shouldScroll) jumpTo('S6');
      } else if (target === 'S7') {
        setS7((prev) => ({
          ...prev,
          ...(typeof preset.tau === 'number' ? { tau: preset.tau } : {}),
          ...(typeof preset.sigma === 'number' ? { sigma: preset.sigma } : {}),
        }));
        if (shouldScroll) jumpTo('S7');
      } else if (target === 'S8') {
        setS8((prev) => ({
          ...prev,
          ...(typeof preset.ka === 'number' ? { ka: preset.ka } : {}),
          ...(preset.kaScale === 0.5 ? { ka: Math.max(0.05, Number((prev.ka * 0.5).toFixed(3))) } : {}),
          ...(typeof preset.userFbwPct === 'number' ? { userFbwPct: preset.userFbwPct } : {}),
        }));
        if (shouldScroll) jumpTo('S8');
      }
    },
    [jumpTo, patchS1, patchS2, patchS5],
  );

  // Track active section on scroll (rAF-throttled to avoid forced reflow per scroll pixel)
  useEffect(() => {
    const ids = CH04_SECTIONS.map((s) => s.id);
    let rafId = 0;
    const measure = () => {
      rafId = 0;
      const y = window.scrollY + 130;
      let cur = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= y) cur = id;
      }
      setActiveSec((prev) => (prev === cur ? prev : cur));
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(measure);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const patchS3 = useCallback((p: Partial<S3State>) => setS3((prev) => ({ ...prev, ...p })), []);
  const patchS4 = useCallback((p: Partial<S4State>) => setS4((prev) => ({ ...prev, ...p })), []);
  const patchS6 = useCallback((p: Partial<S6State>) => setS6((prev) => ({ ...prev, ...p })), []);
  const patchS7 = useCallback((p: Partial<S7State>) => setS7((prev) => ({ ...prev, ...p })), []);
  const patchS8 = useCallback((p: Partial<S8State>) => setS8((prev) => ({ ...prev, ...p })), []);
  const jumpToLineage = useCallback(() => jumpTo('s4-0'), [jumpTo]);

  // Keyboard shortcut 'S' toggles Symbols Reference Drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if ((e.key === 's' || e.key === 'S') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        setSymDrawerOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ========================================================
  // Live 14/14 Golden Benchmark Self-Check Drawer (G-01 ~ G-14)
  // ========================================================
  const benchmarks = useMemo(() => {
    if (!benchOpen) return [];
    const mHalf = dipoleMetrics(0.5, 1e-3);
    const mPeak = dipoleMetrics(1.27, 1e-3);
    const mSplit = dipoleMetrics(1.5, 1e-3);
    const zHalf = dipoleZin(0.5, 1e-3);
    const res1e3 = dipoleResonantLength(1e-3);
    const bw1e3 = dipoleResonantBandwidthPct(1e-3, 2.0);
    const mono = monopoleOverPec(0.25, 1e-3);
    const folded = solveFoldedDipole({ lLambda: 0.4775, sLambda: 0.02, a1Lambda: 1e-3 });
    const gnd1 = elevationPattern('horizontal_halfwave', 1.0, { surface: 'pec' });
    const z21Closed = zMutualClosed(0.25);
    const z21Num = zMutual(0.5, 0.5, 0.25);
    const yagi3 = solveYagi(YAGI_PRESETS.yagi3.elements, { aLambda: 0.003 });
    const yagi6 = solveYagi(YAGI_PRESETS.yagi6.elements, { aLambda: 0.003 });
    const reflScan = solveYagi(
      [
        { L: 0.5, x: -0.2 },
        { L: 0.47, x: 0, driven: true },
      ],
      { aLambda: 0.003 },
    );
    const hel10 = analyzeHelix({ cLambda: 1.0, alphaDeg: 13, turns: 10 });
    const lpda3 = designLpda({ tau: 0.9, sigma: 0.16, fMinMhz: 100, fMaxMhz: 300 });
    const chu05 = { q: chuQmin(0.5, 'linear'), fbw: chuFbwMax(0.5, 1, 2, 'linear') * 100 };
    const kaC4 = kaFromMaxDim(0.05, 433.92);
    const w2Lam = C0 / 14.2e6;
    const w2LowDeg = elevationPattern('horizontal_halfwave', 12 / w2Lam, { surface: 'pec' }).lowestLobeDeg;
    const w2H15 = heightForLowestLobeDeg(15) * w2Lam;

    return [
      {
        id: 'G-01',
        name: '半波 / 1.27λ 峰值 / 1.5λ 裂变 D',
        val: `${mHalf.directivity.toFixed(4)} / ${mPeak.directivity.toFixed(4)} / ${mSplit.directivity.toFixed(4)}`,
        target: '1.6409 / 3.2958 / 2.2263',
        ok:
          Math.abs(mHalf.directivity - 1.6409) < 0.002 &&
          Math.abs(mPeak.directivity - 3.2958) < 0.002 &&
          Math.abs(mSplit.directivity - 2.2263) < 0.002,
      },
      {
        id: 'G-02',
        name: '波腹 R_r (0.5 / 1.0 / 1.5λ)',
        val: `${dipoleMetrics(0.5).rrOhm.toFixed(2)} / ${dipoleMetrics(1.0).rrOhm.toFixed(2)} / ${dipoleMetrics(1.5).rrOhm.toFixed(2)} Ω`,
        target: '73.08 / 198.95 / 105.42 Ω',
        ok:
          Math.abs(dipoleMetrics(0.5).rrOhm - 73.08) < 0.05 &&
          Math.abs(dipoleMetrics(1.0).rrOhm - 198.95) < 0.05 &&
          Math.abs(dipoleMetrics(1.5).rrOhm - 105.42) < 0.05,
      },
      {
        id: 'G-03',
        name: '半波 Z_in 与谐振 (a=10⁻³λ)',
        val: `${zHalf.rin.toFixed(2)}+j${zHalf.xin.toFixed(2)} Ω · L_res=${res1e3.lRes.toFixed(4)}λ`,
        target: '73.08+j42.52 · 0.4775λ',
        ok: Math.abs(zHalf.rin - 73.08) < 0.05 && Math.abs(zHalf.xin - 42.52) < 0.05 && Math.abs(res1e3.lRes - 0.4775) < 0.0005,
      },
      {
        id: 'G-04',
        name: '50 Ω VSWR 与固定尺寸扫频带宽',
        val: `VSWR=${gammaFromZ(res1e3.rRes, 0, 50).vswr.toFixed(2)} · FBW=${bw1e3.fbwPct.toFixed(2)}%`,
        target: '1.28 · 9.82%',
        ok: Math.abs(gammaFromZ(res1e3.rRes, 0, 50).vswr - 1.28) < 0.02 && Math.abs(bw1e3.fbwPct - 9.82) < 0.15,
      },
      {
        id: 'G-05',
        name: 'λ/4 单极子与折合谐振振子',
        val: `${mono.zin.re.toFixed(2)}+j${mono.zin.im.toFixed(2)} Ω (${mono.directivityDbi.toFixed(2)} dBi) · 折合 ${folded.zin.re.toFixed(1)} Ω`,
        target: '36.54+j21.26 (5.16) · 255.9',
        ok: Math.abs(mono.zin.re - 36.54) < 0.05 && Math.abs(mono.directivityDbi - 5.16) < 0.02 && Math.abs(folded.zin.re - 255.9) < 0.6,
      },
      {
        id: 'G-06',
        name: '水平振子 h=1.0λ 峰/零与 D',
        val: `峰 ${gnd1.peakElevDeg[0].toFixed(2)}°/${gnd1.peakElevDeg[1].toFixed(2)}° · 零 ${gnd1.nullElevDeg[1].toFixed(0)}° · D=${gnd1.directivityDbi?.toFixed(2)} dBi`,
        target: '14.48°/48.59° · 30° · 8.24 dBi',
        ok: Math.abs(gnd1.peakElevDeg[0] - 14.48) < 0.05 && Math.abs((gnd1.directivityDbi ?? 0) - 8.24) < 0.04,
      },
      {
        id: 'G-07',
        name: '并排半波互阻抗 Z₂₁ (d=0.25λ 闭式=数值)',
        val: `闭 ${z21Closed.re.toFixed(2)}−j${Math.abs(z21Closed.im).toFixed(2)} · 数 ${z21Num.re.toFixed(2)}−j${Math.abs(z21Num.im).toFixed(2)} Ω`,
        target: '40.76−j28.33 Ω (差<0.01)',
        ok: Math.abs(z21Closed.re - 40.76) < 0.03 && Math.hypot(z21Closed.re - z21Num.re, z21Closed.im - z21Num.im) < 0.02,
      },
      {
        id: 'G-08',
        name: '三单元 / 六单元八木 D 与 F/B',
        val: `3元 ${yagi3.directivityDbi.toFixed(2)} dBi (F/B ${yagi3.fbDb.toFixed(2)}) · 6元 ${yagi6.directivityDbi.toFixed(2)} dBi`,
        target: '8.85 (9.94) · 11.59 dBi',
        ok: Math.abs(yagi3.directivityDbi - 8.85) < 0.04 && Math.abs(yagi6.directivityDbi - 11.59) < 0.05,
      },
      {
        id: 'G-09',
        name: '反射器间距 d=0.20λ 扫描校验',
        val: `D=${reflScan.directivityDbi.toFixed(2)} dBi · F/B=${reflScan.fbDb.toFixed(2)} dB · Z=${reflScan.zin.re.toFixed(1)}+j${reflScan.zin.im.toFixed(1)}`,
        target: '6.15 dBi · 10.13 dB · 51.6+j26.0',
        ok: Math.abs(reflScan.directivityDbi - 6.15) < 0.04 && Math.abs(reflScan.fbDb - 10.13) < 0.12,
      },
      {
        id: 'G-10',
        name: '轴向模螺旋 (C=λ, α=13°, N=10)',
        val: `p=${hel10.p.toFixed(4)} · D=${hel10.directivityModelDbi.toFixed(2)} (Kraus ${hel10.kraus.directivityDbi.toFixed(2)}) · AR=${hel10.arDb.toFixed(2)} dB`,
        target: '0.8013 · 14.22 (15.39) · 0.42',
        ok: Math.abs(hel10.p - 0.8013) < 0.001 && Math.abs(hel10.directivityModelDbi - 14.22) < 0.03,
      },
      {
        id: 'G-11',
        name: '对数周期设计 (B=3, τ=0.90, σ=0.16)',
        val: `α=${lpda3.alphaDeg.toFixed(2)}° · B_ar=${lpda3.bar.toFixed(3)} · N=${lpda3.nFloat.toFixed(1)}`,
        target: '8.88° · 1.593 · 15.8',
        ok: Math.abs(lpda3.alphaDeg - 8.88) < 0.05 && Math.abs(lpda3.nFloat - 15.8) < 0.1,
      },
      {
        id: 'G-12',
        name: 'Chu 极限（ka = 0.5 与 433.92 MHz · 5 cm）',
        val: `Q=${chu05.q.toFixed(2)}, FBW=${chu05.fbw.toFixed(2)}% · ka(C4)=${kaC4.toFixed(4)}`,
        target: '10.00, 7.07% · 0.2274',
        ok: Math.abs(chu05.q - 10) < 0.05 && Math.abs(chu05.fbw - 7.07) < 0.05 && Math.abs(kaC4 - 0.2274) < 0.002,
      },
      {
        id: 'G-13',
        name: 'P6 功率守恒：三单元八木 P_in vs P_rad',
        val: `相对误差 ${yagi3.powerBalanceErrPct.toFixed(4)}%`,
        target: '< 0.50%',
        ok: yagi3.powerBalanceErrPct < 0.5,
      },
      {
        id: 'G-14',
        name: '综合设计实验 W2 基准 (14.2 MHz, h=12 m)',
        val: `λ=${w2Lam.toFixed(2)}m · 最低瓣 ${w2LowDeg.toFixed(1)}° · 15°需 ${w2H15.toFixed(1)}m`,
        target: '21.11m · 26.1° · 20.4m',
        ok: Math.abs(w2LowDeg - 26.1) < 0.3 && Math.abs(w2H15 - 20.4) < 0.2,
      },
    ];
  }, [benchOpen]);

  const passBenchCount = benchmarks.filter((b) => b.ok).length;
  const activeSecMeta = CH04_SECTIONS.find((s) => s.id === activeSec);
  const activeSecIdx = CH04_SECTIONS.findIndex((s) => s.id === activeSec);

  return (
    <MathProse>
    <div className="book-root ch04-root">
      {/* Top Navigation Bar */}
      <header className="topbar">
        <span className="book">
          <b>天线与电波传播</b> · 第 4 章
        </span>
        <span className="where">
          {activeSecMeta ? `${activeSecMeta.num} ${activeSecMeta.shortTitle}` : '4.0 线天线谱系'}
        </span>

        {/* 11-Chapter Switcher */}
        <ChapterNavControl currentChapter={4} />

        <span className="sp" />

        {/* Three cognitive mainlines indicator */}
        <div className="lines" aria-label="本章三条核心脉络">
          {CH04_LANES.map((l) => (
            <span
              key={l.key}
              data-l={l.key}
              className={activeSecMeta?.lane === l.key ? 'on' : ''}
              title={l.coreQuestion}
            >
              <i />
              {l.label.replace(/^① |^② |^③ /, '')}
            </span>
          ))}
        </div>

        <div className="row" style={{ gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            className="ibtn sm"
            onClick={() => setSymDrawerOpen((v) => !v)}
            title="符号约定速查表（快捷键 S）"
          >
            <BookMarked size={13} /> 符号 (S)
          </button>
          <button
            type="button"
            className="ibtn sm"
            onClick={() => setBenchOpen((v) => !v)}
            title="查看第 4 章 14 项标准数值基准实时校验"
          >
            <FlaskConical size={13} /> 基准校验{benchmarks.length > 0 ? ` ${passBenchCount}/${benchmarks.length}` : ''}
          </button>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={onToggleTheme}
            aria-label="切换明暗主题"
          >
            {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
          </button>
        </div>
      </header>

      {/* Floating Symbols Reference Drawer (Shortcut S) */}
      {symDrawerOpen && (
        <aside
          role="dialog"
          aria-label="第 4 章符号约定速查表"
          style={{
            position: 'fixed',
            right: 18,
            top: 58,
            zIndex: 55,
            width: 'min(460px, calc(100vw - 32px))',
            background: 'var(--c-panel)',
            border: '1.5px solid var(--c-beam)',
            borderRadius: 10,
            boxShadow: '0 12px 32px rgba(0,0,0,0.16)',
            padding: '12px 14px',
            display: 'grid',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 13.5, color: 'var(--c-beam)' }}>
              第 4 章符号约定速查（Balanis / 国内教材对照）
            </strong>
            <button type="button" className="ibtn sm ghost" onClick={() => setSymDrawerOpen(false)} aria-label="关闭符号表">
              <X size={13} />
            </button>
          </div>
          <div style={{ display: 'grid', gap: 5, maxHeight: '65vh', overflowY: 'auto' }}>
            {CH04_SYMBOLS.map((s) => (
              <div
                key={s.sym}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '94px 1fr',
                  gap: 8,
                  padding: '5px 8px',
                  borderRadius: 5,
                  background: 'var(--c-sunk)',
                  fontSize: 12,
                }}
              >
                <strong className="num" style={{ color: 'var(--c-beam)' }}>
                  {s.sym}
                </strong>
                <div>
                  <div>
                    {s.name} <span className="num" style={{ color: 'var(--c-ink3)' }}>[{s.unit}]</span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--c-ink2)' }}>{s.note}</div>
                </div>
              </div>
            ))}
          </div>
        </aside>
      )}

      {/* Live 14/14 Golden Benchmark Self-Check Drawer */}
      {benchOpen && (
        <div
          role="dialog"
          aria-label="第 4 章标准数值基准校验抽屉"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 75,
            background: 'rgba(15,23,30,0.45)',
            display: 'grid',
            placeItems: 'center',
            padding: 16,
          }}
          onClick={() => setBenchOpen(false)}
        >
          <div
            className="card"
            style={{ width: 'min(820px, 100%)', maxHeight: '84vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-h">
              <FlaskConical size={14} />
              <span className="tag">G-01 ~ G-14 实时自检</span>
              <span>全部由内置线天线与互耦双精度计算内核即时算得</span>
              <span style={{ flex: 1 }} />
              <button type="button" className="ibtn sm ghost" onClick={() => setBenchOpen(false)} aria-label="关闭基准抽屉">
                <X size={14} />
              </button>
            </div>
            <div className="card-b" style={{ display: 'grid', gap: 6 }}>
              {benchmarks.map((b) => (
                <div
                  key={b.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '52px 1.25fr 1.35fr 1fr 22px',
                    gap: 8,
                    alignItems: 'center',
                    padding: '6px 8px',
                    borderRadius: 5,
                    background: 'var(--c-sunk)',
                    fontSize: 12,
                  }}
                >
                  <strong className="num" style={{ color: 'var(--c-beam)' }}>{b.id}</strong>
                  <span>{b.name}</span>
                  <span className="num" style={{ fontWeight: 600 }}>{b.val}</span>
                  <span className="num" style={{ color: 'var(--c-ink2)' }}>基准 {b.target}</span>
                  <span style={{ color: b.ok ? 'var(--c-ok)' : 'var(--c-warn)', fontWeight: 700 }}>
                    {b.ok ? '✓' : '✗'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Unified Left Causal-Chain Tick Rail */}
      <nav className="rail" aria-label="第 4 章因果导轨">
        {CH04_SECTIONS.map((s, idx) => {
          const isOn = activeSec === s.id;
          const isDone = idx < activeSecIdx;
          return (
            <a
              key={s.id}
              href={`#${s.id}`}
              data-l={s.lane ?? 'current'}
              className={`${isOn ? 'on' : ''}${isDone ? ' done' : ''}`}
              onClick={(e) => {
                e.preventDefault();
                jumpTo(s.id);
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

      {/* Main Content Shell */}
      <div className="ch02-shell">
        <main className="ch02-main">
          {/* ========================================================== */}
          {/* 4.0 Opening: One Wire, Seven Lives                         */}
          {/* ========================================================== */}
          <section id="s4-0" className="ch02-sec">
            <div className="sec-k">CHAPTER 04 · 线天线 · WIRE ANTENNAS</div>
            <h1 className="ch-title">线天线：从对称振子到宽带化与小型化</h1>
            <p className="lead">
              第 1 章将双线末端张开，建立了电磁波向外辐射的物理图像；第 2 章算出了基本振子的场；第 3 章配齐了方向性、阻抗、极化与带宽这把标尺。
              从这一章起，你真正开始<b>造天线</b>——同一根金属导线，改变长度、借用地面、对折并联、旁边放几根不接电的金属杆、卷成弹簧、或按等比排成队列，每一种形态都在回答一个具体的工程难题。
            </p>

            {/* S0 Hero: Three.js Wire Antenna Family Observatory + 7-stage lineage */}
            <ChapterHeroStage
              stageId="ch04"
              legacyLabel="2D 七态谱系图"
              legacyView={<S0WireLineageHero onJumpSection={jumpTo} />}
            />

            {/* Three Cognitive Mainlines */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10, marginTop: 14 }}>
              {CH04_LANES.map((lane) => (
                <div
                  key={lane.key}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: 'var(--c-panel)',
                    border: '1px solid var(--c-rule)',
                    borderTop: `3px solid ${lane.color}`,
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 13.5, color: lane.color }}>{lane.label}</div>
                  <p style={{ margin: '4px 0 0', fontSize: 12.5, lineHeight: '20px', color: 'var(--c-ink2)' }}>
                    {lane.coreQuestion}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* ========================================================== */}
          {/* 4.1 Symmetric Dipole, Lobe Fission & Resonance             */}
          {/* ========================================================== */}
          <section id="s4-1" className="ch02-sec">
            <div className="sec-k">§4.1 · ① 电流主线</div>
            <h2>4.1 对称振子：驻波电流分布、方向图裂变与半波振子</h2>
            <ProblemSolvedBanner secId="s4-1" />

            <p>
              先看结构再看公式：把双线末端张开成一条直线，就是对称振子。因为两端开路，导线上的高频电流就像绷紧的琴弦，按正弦驻波分布。
              试着直接拖动下方 <b>S1</b> 左侧的导线端点，把振子从 0.1λ 一直拉长到 2.0λ——注意观察 1.27λ 之后导线上出现的斜线（反相电流段）如何把侧向主瓣硬生生撕裂！
            </p>

            {/* Structure FIRST: S1 */}
            <S1DipoleFission state={s1} onChange={patchS1} onJumpToLineage={jumpToLineage} />

            {/* Hard Learning Gate G1 */}
            <div
              className="gate"
              style={{
                padding: '10px 14px',
                borderRadius: 8,
                border: `1.5px solid ${g1Passed ? 'var(--c-ok)' : 'var(--c-beam)'}`,
                background: g1Passed
                  ? 'color-mix(in srgb, var(--c-ok) 10%, var(--c-panel))'
                  : 'color-mix(in srgb, var(--c-beam) 7%, var(--c-panel))',
                margin: '14px 0',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div style={{ fontSize: 13 }}>
                <Sparkles size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 6, color: 'var(--c-beam)' }} />
                <b>交互预测 G1 · 长振子主瓣分裂：</b>
                在 S1 中依次拖动长度经过 <b>1.27λ 侧向增益峰值</b>（{g1SawPeak ? '✔ 已观察' : '未达成'}）与{' '}
                <b>1.50λ 主瓣分裂</b>（{g1SawSplit ? '✔ 已观察' : '未达成'}），直观观察反相电流段如何抵消侧向辐射。
              </div>
              {g1Passed ? (
                <span style={{ color: 'var(--c-ok)', fontWeight: 700, fontSize: 12.5 }}>
                  <CheckCircle2 size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> 交互预测 G1 已达标
                </span>
              ) : (
                <button type="button" className="ibtn sm" onClick={() => patchS1({ L: g1SawPeak ? 1.5 : 1.27 })}>
                  {g1SawPeak ? '跳到 1.50λ 看裂变' : '跳到 1.27λ 看峰值'}
                </button>
              )}
            </div>

            {/* Derivation D1 AFTER S1 */}
            <DerivationTheater
              spec={CH04_DERIVATIONS.D1}
              onSyncSandbox={applyPreset}
            />

            <MisconceptionCard
              item={CH04_MISCONCEPTIONS.M1}
              onTryPreset={(sbxId, preset) => applyPreset(sbxId, preset)}
            />

            <p style={{ marginTop: 18 }}>
              知道了方向图，紧接着就是工程师最关心的端口问题：馈线接在半波振子中点，看到的究竟是不是“73 Ω 纯电阻”？
              在下方 <b>S3</b> 中调节振子长度与导线半径，观察实际半波振子存在谐振缩短效应的原因（常用工程估算式 <Formula tex="143 / f(\mathrm{MHz})" className="inline-math" />），以及增大导体直径如何展宽阻抗带宽。
            </p>

            {/* Structure FIRST: S3 */}
            <S3ImpedanceTuner state={s3} onChange={patchS3} onJumpToLineage={jumpToLineage} />

            {/* Derivation D2 AFTER S3 */}
            <DerivationTheater
              spec={CH04_DERIVATIONS.D2}
              onSyncSandbox={applyPreset}
            />

            <MisconceptionCard
              item={CH04_MISCONCEPTIONS.M2}
              onTryPreset={(sbxId, preset) => applyPreset(sbxId, preset)}
            />

            <WhatIfStrip
              items={CH04_WHATIFS.slice(0, 2)}
              onApply={(sbxId, preset) => applyPreset(sbxId, preset)}
            />

            <MicroCheckGroup
              section="4.1"
              checks={CH04_MICRO_CHECKS.filter((m) => m.section === '4.1')}
              completedIds={mcDone}
              onComplete={(id, ok) => { if (ok) setMcDone((m) => ({ ...m, [id]: true })); }}
            />
          </section>

          {/* ========================================================== */}
          {/* 4.2 Ground Image Theory, Monopole & Mounting Height        */}
          {/* ========================================================== */}
          <section id="s4-2" className="ch02-sec">
            <div className="sec-k">§4.2 · ② 邻居主线</div>
            <h2>4.2 理想导电地与镜像原理：四分之一波长单极子与架设高度干涉</h2>
            <ProblemSolvedBanner secId="s4-2" />

            <p>
              实际天线总是工作在导电大地或金属机体上方。理想导电平面（PEC）要求界面处的切向总电场严格为零（<Formula tex="E_{\mathrm{tan}} = 0" />）。根据电磁场唯一性定理，可以撤去导体平面，在地下对称位置引入虚拟镜像电流来满足同一边界条件：<strong>水平电流元在界面产生切向电场，故其镜像必须反向（<Formula tex="-I" />）以抵消切向分量；垂直电流元的镜像则必须同向（<Formula tex="+I" />），方能使界面切向电场抵消而法向电场加倍</strong>。
            </p>
            <p>
              这一原理直接揭示了 <Formula tex="\lambda/4" /> 单极子与 <Formula tex="\lambda/2" /> 偶极子的对应关系：单极子与其同向镜像共同在上半空间激发出与自由空间半波振子完全相同的场分布，但下半空间场强恒为零。在馈电电流相同的情况下，辐射总功率减半，因此输入阻抗精确减半为 <Formula tex="Z_{\mathrm{in}} = 36.54 + j21.26\,\Omega" />；同时能量全部集中在上半空间，最大方向性系数精确翻倍（提高 <Formula tex="3.01\,\mathrm{dB}" /> 至 <Formula tex="5.16\,\mathrm{dBi}" />）。先在下方 <b>S2</b> 中切换单极子与不同架设高度，或开启“波纹干涉”视图，直观观察实源与镜像源如何干涉形成仰角波瓣与辐射零点。
            </p>

            <AntennaShowcasePlate antennaId="monopole-ground" />

            {/* Structure FIRST: S2 */}
            <S2GroundImage state={s2} onChange={patchS2} onJumpToLineage={jumpToLineage} />

            {/* Hard Learning Gate G2 */}
            <div
              className="gate"
              style={{
                padding: '10px 14px',
                borderRadius: 8,
                border: `1.5px solid ${g2Passed ? 'var(--c-ok)' : 'var(--c-beam)'}`,
                background: g2Passed
                  ? 'color-mix(in srgb, var(--c-ok) 10%, var(--c-panel))'
                  : 'color-mix(in srgb, var(--c-beam) 7%, var(--c-panel))',
                margin: '14px 0',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div style={{ fontSize: 13 }}>
                <Sparkles size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 6, color: 'var(--c-beam)' }} />
                <b>交互预测 G2 · 30° 仰角辐射控制：</b>
                在 S2 水平振子模式下，先架高至 <b>h = 0.50λ</b> 使 30° 仰角为最大波瓣（{g2SawPeak30 ? '✔' : '未达成'}），再把高度加倍至 <b>h = 1.00λ</b> 直观见证 30° 突然塌陷为零点（{g2SawNull30 ? '✔' : '未达成'}）！
              </div>
              {g2Passed ? (
                <span style={{ color: 'var(--c-ok)', fontWeight: 700, fontSize: 12.5 }}>
                  <CheckCircle2 size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> 交互预测 G2 已达标
                </span>
              ) : (
                <button
                  type="button"
                  className="ibtn sm"
                  onClick={() => patchS2({ type: 'horizontal_halfwave', ground: 'pec', probeDeg: 30, h: g2SawPeak30 ? 1.0 : 0.5 })}
                >
                  {g2SawPeak30 ? '架高到 1.00λ 看 30° 零点' : '设 h = 0.50λ 对准 30°'}
                </button>
              )}
            </div>

            {/* Derivation D3 AFTER S2 */}
            <DerivationTheater
              spec={CH04_DERIVATIONS.D3}
              onSyncSandbox={applyPreset}
            />

            <div style={{ display: 'grid', gap: 10 }}>
              <MisconceptionCard
                item={CH04_MISCONCEPTIONS.M3}
                onTryPreset={(sbxId, preset) => applyPreset(sbxId, preset)}
              />
              <MisconceptionCard
                item={CH04_MISCONCEPTIONS.M4}
                onTryPreset={(sbxId, preset) => applyPreset(sbxId, preset)}
              />
            </div>

            <WhatIfStrip
              items={[CH04_WHATIFS[2]]}
              onApply={(sbxId, preset) => applyPreset(sbxId, preset)}
            />

            <MicroCheckGroup
              section="4.2"
              checks={CH04_MICRO_CHECKS.filter((m) => m.section === '4.2')}
              completedIds={mcDone}
              onComplete={(id, ok) => { if (ok) setMcDone((m) => ({ ...m, [id]: true })); }}
            />
          </section>

          {/* ========================================================== */}
          {/* 4.3 Folded Dipole & Balun                                  */}
          {/* ========================================================== */}
          <section id="s4-3" className="ch02-sec">
            <div className="sec-k">§4.3 · ② 邻居主线</div>
            <h2>4.3 折合振子、平衡-不平衡变换（Balun）与常见馈电结构</h2>
            <ProblemSolvedBanner secId="s4-3" />

            <p>
              当两根等长导线紧邻并联并在两端短接构成<strong>折合振子</strong>时，单臂中点的馈电激励可按线性叠加分解为两种独立模式：一是两臂电流大小相等、方向相反的<strong>传输线模</strong>，它等效为两段终端短路的 <Formula tex="\lambda/4" /> 传输线，在半波谐振处呈开路状态（<Formula tex="I_t = 0" />），既不辐射也不分流；二是两臂电流同向流动的<strong>天线模</strong>，两臂共同承担总辐射电流 <Formula tex="I_a" />，故馈电端仅需提供一半电流 <Formula tex="I_a/2" />，输入电压保持不变，从而使谐振输入阻抗精确升高 4 倍（<Formula tex="Z_{\mathrm{in}} = 4Z_d \approx 292\,\Omega" />，适合高阻抗匹配）。
            </p>
            <p>
              另一方面，若将不对称的同轴电缆直接焊在对称振子两端，内导体与外屏蔽层对空间呈不对称耦合，一部分返回电流会沿同轴电缆外皮外表面流回，形成多余的<strong>共模电流 <Formula tex="I_{\mathrm{cm}}" /></strong>，使馈线本身变成寄生辐射体并导致方向图歪斜——这正是需要引入平衡-不平衡变换器（Balun）抑制共模电流的物理原因。在下方 <b>S4</b> 中可切换“传输线模 / 天线模 / 叠加”验证四倍阻抗机理，并切换到标签页 ② 拖动 <Formula tex="I_{\mathrm{cm}}" /> 观察方向图畸变。
            </p>

            {/* Structure FIRST: S4 */}
            <S4FoldedBalun state={s4} onChange={patchS4} onJumpToLineage={jumpToLineage} />

            {/* Derivation D4 AFTER S4 */}
            <DerivationTheater
              spec={CH04_DERIVATIONS.D4}
              onSyncSandbox={applyPreset}
            />

            <div style={{ display: 'grid', gap: 10 }}>
              <MisconceptionCard
                item={CH04_MISCONCEPTIONS.M5}
                onTryPreset={(sbxId, preset) => applyPreset(sbxId, preset)}
              />
              <MisconceptionCard
                item={CH04_MISCONCEPTIONS.M6}
                onTryPreset={(sbxId, preset) => applyPreset(sbxId, preset)}
              />
            </div>

            <MicroCheckGroup
              section="4.3"
              checks={CH04_MICRO_CHECKS.filter((m) => m.section === '4.3')}
              completedIds={mcDone}
              onComplete={(id, ok) => { if (ok) setMcDone((m) => ({ ...m, [id]: true })); }}
            />
          </section>

          {/* ========================================================== */}
          {/* 4.4 Parasitic Arrays & Flagship Yagi-Uda Studio            */}
          {/* ========================================================== */}
          <section id="s4-4" className="ch02-sec">
            <div className="sec-k">§4.4 · ② 邻居主线 · 旗舰设计台</div>
            <h2>4.4 寄生与行波线天线：八木-宇田（Yagi-Uda）引向天线</h2>
            <ProblemSolvedBanner secId="s4-4" />

            <p>
              常见的屋顶定向“鱼骨天线”（八木-宇田阵）中，通常只有一根振子连接馈线，其余金属杆均不直接馈电，而是作为<strong>寄生单元</strong>固定在横梁上。无源寄生杆上的电流完全由有源振子通过空间电磁耦合——即<strong>互阻抗 <Formula tex="Z_{21}" /></strong>——感生出来，满足端口短路方程 <Formula tex="Z_{21}I_1 + Z_{22}I_2 = 0" />。
            </p>
            <p>
              控制电磁波定向传播的关键在于调节寄生杆的自身电抗 <Formula tex="X_{22}" /> 以改变感生电流相位：将后方寄生杆做得<strong>略长于半波谐振长度</strong>（<Formula tex="X_{22} > 0" />，呈感性），其感生电流相位滞后，再结合空间波程差，使二次辐射波在后向与主波反相抵消、在前向同相叠加，成为<strong>反射器</strong>；将前方寄生杆做得<strong>略短于谐振长度</strong>（<Formula tex="X_{22} < 0" />，呈容性），其感生电流相位超前，将电磁能量不断向前牵引聚焦，成为<strong>引向器</strong>。在下方旗舰设计台 <b>S5</b> 中拖动任一根杆的位置与长度，可实时观察每根杆下方的电流相量表盘与 E/H 面方向图的同步演化。
            </p>

            <AntennaShowcasePlate antennaId="yagi-dipole" />

            {/* Structure FIRST: S5 Flagship Yagi Studio */}
            <S5YagiStudio state={s5} onChange={patchS5} onJumpToLineage={jumpToLineage} />

            {/* Hard Learning Gate G3 */}
            <div
              className="gate"
              style={{
                padding: '10px 14px',
                borderRadius: 8,
                border: `1.5px solid ${g3Passed ? 'var(--c-ok)' : 'var(--c-beam)'}`,
                background: g3Passed
                  ? 'color-mix(in srgb, var(--c-ok) 10%, var(--c-panel))'
                  : 'color-mix(in srgb, var(--c-beam) 7%, var(--c-panel))',
                margin: '14px 0',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div style={{ fontSize: 13 }}>
                <Sparkles size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 6, color: 'var(--c-beam)' }} />
                <b>交互预测 G3 · 寄生单元方向性调控：</b>
                点击载入双杆实验（有源 0.47λ @ 0，寄生杆 @ −0.20λ，初始太短 0.44λ），拖动寄生杆长度令它从引向反转为反射器，使前后比 <b>F/B ≥ 8.0 dB</b>！
              </div>
              {g3Passed ? (
                <span style={{ color: 'var(--c-ok)', fontWeight: 700, fontSize: 12.5 }}>
                  <CheckCircle2 size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> 交互预测 G3 已达标（反射器需略长于谐振长度）
                </span>
              ) : (
                <button
                  type="button"
                  className="ibtn sm pri"
                  onClick={() => {
                    patchS5({ elements: YAGI_PRESETS.gate_g3.elements.map((e) => ({ ...e })), aLambda: 0.003 });
                    jumpTo('S5');
                  }}
                >
                  载入 G3 起始双杆配置
                </button>
              )}
            </div>

            {/* Derivation D5 AFTER S5 */}
            <DerivationTheater
              spec={CH04_DERIVATIONS.D5}
              onSyncSandbox={applyPreset}
            />

            {/* Historical margin note */}
            <aside
              style={{
                padding: '10px 14px',
                borderRadius: 8,
                background: 'var(--c-sunk)',
                borderLeft: '3px solid var(--c-approx)',
                fontSize: 12.8,
                color: 'var(--c-ink2)',
                lineHeight: '21px',
                margin: '12px 0',
              }}
            >
              <b>历史旁注：</b> 1926 年日本东北帝国大学的<b>宇田新太郎（Shintaro Uda）</b>率先完成寄生引向阵的实验与日文发表，1928 年其导师<b>八木秀次（Hidetsugu Yagi）</b>以英文论文 <i>Beam Transmission of Ultra Short Waves</i>（Proc. IRE）推向世界。二战期间双方雷达与战后全球电视屋顶天线的爆发，让这对“Yagi–Uda”成为人类历史上制造数量最多的定向天线之一。
            </aside>

            <MisconceptionCard
              item={CH04_MISCONCEPTIONS.M7}
              onTryPreset={(sbxId, preset) => applyPreset(sbxId, preset)}
            />

            <WhatIfStrip
              items={[CH04_WHATIFS[3]]}
              onApply={(sbxId, preset) => applyPreset(sbxId, preset)}
            />

            <MicroCheckGroup
              section="4.4"
              checks={CH04_MICRO_CHECKS.filter((m) => m.section === '4.4')}
              completedIds={mcDone}
              onComplete={(id, ok) => { if (ok) setMcDone((m) => ({ ...m, [id]: true })); }}
            />
          </section>

          {/* ========================================================== */}
          {/* 4.5 Loop & Helical Antenna                                 */}
          {/* ========================================================== */}
          <section id="s4-5" className="ch02-sec">
            <div className="sec-k">§4.5 · ③ 几何塑形主线</div>
            <h2>4.5 环形天线与轴向模螺旋天线：用几何结构“拧”出圆极化</h2>
            <ProblemSolvedBanner secId="s4-5" />

            <p>
              卫星高速过境时姿态会旋转，电离层还会产生法拉第旋转（第 11 章）——如果地面站用线极化八木，极化一转偏 90° 信号就彻底归零。
              把一根导线弯成周长约 1λ 的圆环，再拉成一串弹簧，电流便自动以低于光速的行波前进，从轴向源源不断拧出圆极化端射波束！
              先在 <b>S6</b> 中转动 3D 螺旋并开启行波动画，对比“法向模（对讲机短弹簧）”与“轴向模（卫星测控大弹簧）”的本质区别。
            </p>

            <AntennaShowcasePlate antennaId="helical-axial" />

            {/* Structure FIRST: S6 */}
            <S6HelixSandbox state={s6} onChange={patchS6} onJumpToLineage={jumpToLineage} />

            {/* Derivation D6 AFTER S6 */}
            <DerivationTheater
              spec={CH04_DERIVATIONS.D6}
              onSyncSandbox={applyPreset}
            />

            <MisconceptionCard
              item={CH04_MISCONCEPTIONS.M8}
              onTryPreset={(sbxId, preset) => applyPreset(sbxId, preset)}
            />

            <WhatIfStrip
              items={[CH04_WHATIFS[4]]}
              onApply={(sbxId, preset) => applyPreset(sbxId, preset)}
            />

            <MicroCheckGroup
              section="4.5"
              checks={CH04_MICRO_CHECKS.filter((m) => m.section === '4.5')}
              completedIds={mcDone}
              onComplete={(id, ok) => { if (ok) setMcDone((m) => ({ ...m, [id]: true })); }}
            />
          </section>

          {/* ========================================================== */}
          {/* 4.6 LPDA & Chu-McLean Physical Limit                       */}
          {/* ========================================================== */}
          <section id="s4-6" className="ch02-sec">
            <div className="sec-k">§4.6 · ③ 几何塑形主线</div>
            <h2>4.6 非频变天线（对数周期）与电小天线的物理极限（Chu 极限）</h2>
            <ProblemSolvedBanner secId="s4-6" />

            <p>
              这一节直面带宽的两个极端。第一端：如何把工作带宽拉到 <code className="num">3:1</code> 甚至 <code className="num">10:1</code>？答案是让天线结构<b>自相似</b>——下方 <b>S7</b> 中把振子按等比因子 τ 排成队列并交叉馈电，点击“自动扫频”，直观看发光的“活动区”怎样从长端滑向短端！
            </p>

            <AntennaShowcasePlate antennaId="log-periodic" />

            {/* Structure FIRST: S7 */}
            <S7LpdaScanner state={s7} onChange={patchS7} onJumpToLineage={jumpToLineage} />

            <p style={{ marginTop: 18 }}>
              除了离散的等比振子列（LPDA），拉姆齐（Rumsey）在 1957 年提出更深刻的<strong>非频变角度原理</strong>：若天线几何形状完全仅由角度定义（不含绝对特征长度），则其电性能理论上与频率无关。由此诞生的<strong>阿基米德螺旋天线</strong>与<strong>等角（对数）螺旋天线</strong>可在 <b>10:1</b> 以上超宽频带内输出纯圆极化波束，是宽带电子侦察与多频卫星导航的核心宽带线天线。
            </p>

            <AntennaShowcasePlate antennaId="planar-spiral" />

            <p style={{ marginTop: 18 }}>
              再看带宽的另一端：当手机、物联网传感器、遥控器将天线严格限制在远小于波长的有限空间（ka &lt; 1）内，我们能靠绝妙的弯折或匹配网络突破带宽限制吗？
              在下方 <b>S8</b> 中拖动电尺寸 <Formula tex="ka" /> 和辐射效率 <Formula tex="\eta_{\mathrm{rad}}" />，正面撞一撞麦克斯韦方程立下的硬墙——<b>Chu–McLean 物理极限</b>。
            </p>

            {/* Structure FIRST: S8 */}
            <S8ChuLimitChart state={s8} onChange={patchS8} />

            {/* Derivation D7 AFTER S7 & S8 */}
            <DerivationTheater
              spec={CH04_DERIVATIONS.D7}
              onSyncSandbox={applyPreset}
            />

            <MisconceptionCard
              item={CH04_MISCONCEPTIONS.M9}
              onTryPreset={(sbxId, preset) => applyPreset(sbxId, preset)}
            />

            <WhatIfStrip
              items={[CH04_WHATIFS[5]]}
              onApply={(sbxId, preset) => applyPreset(sbxId, preset)}
            />

            {/* Approximation Ledger A1–A5 */}
            <div className="card" style={{ marginTop: 16 }}>
              <div className="card-h">
                <span className="tag">近似条件汇总 A1–A5</span>
                <strong>第 4 章所有模型丢掉了什么、边界在哪里</strong>
              </div>
              <div className="card-b" style={{ overflowX: 'auto' }}>
                <table className="tbl" style={{ width: '100%', fontSize: 12 }}>
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>出处</th>
                      <th>丢掉了什么</th>
                      <th>成立条件</th>
                      <th>可视化验证</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CH04_APPROX_LEDGER.map((row) => (
                      <tr key={row.id}>
                        <td className="num"><b>{row.id}</b></td>
                        <td className="num">{row.where}</td>
                        <td>{row.drop}</td>
                        <td>{row.condition}</td>
                        <td>{row.meter}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <MicroCheckGroup
              section="4.6"
              checks={CH04_MICRO_CHECKS.filter((m) => m.section === '4.6')}
              completedIds={mcDone}
              onComplete={(id, ok) => { if (ok) setMcDone((m) => ({ ...m, [id]: true })); }}
            />
          </section>

          {/* ========================================================== */}
          {/* 4.W Capstone Workshop + C1–C4 Engineering Challenges       */}
          {/* ========================================================== */}
          <section id="s4-w" className="ch02-sec">
            <div className="sec-k">§4.W · 综合选型与设计练习</div>
            <h2>4.W 综合设计实验：给任务挑一副线天线（Capstone &amp; C1–C4 挑战）</h2>
            <p>
              真正的天线工程从没有“唯一标准答案”，只有面对频段、体积、增益、极化与成本的清醒权衡。先在 <b>4.W 选型综合设计实验</b> 中分析三个典型工程案例（并可测试两项物理约束校验），再完成 <b>C1–C4</b> 四道实时判分的设计练习。
            </p>
            <div style={{ display: 'grid', gap: 20 }}>
              <Ch04Workshop />
              <Ch04Challenges />
              <LabExportToolbar
                report={{
                  labId: 'ch04',
                  chapterNum: 4,
                  sectionLabel: '§4.W',
                  labTitle: '线天线选型与 Chu–McLean 物理极限综合设计',
                  scenarioName: `${s8.calcFreqMhz.toFixed(1)} MHz · 电尺寸 ka = ${s8.ka.toFixed(2)}（效率 ${(s8.etaRad * 100).toFixed(0)}%）`,
                  objective: '基于电尺寸 ka 与辐射效率 ηᵣₐd 量化单模电小天线的最小品质因数 Qₘᵢₙ 与最大可达相对带宽，对照半波振子 73.08 Ω CODATA 精确基准。',
                  formulaTex: 'Q_{\\mathrm{Chu}} = \\frac{1}{(ka)^3} + \\frac{1}{ka},\\qquad \\mathrm{FBW} \\le \\frac{\\mathrm{VSWR}-1}{\\eta_{\\mathrm{rad}} Q_{\\mathrm{Chu}}\\sqrt{\\mathrm{VSWR}}}',
                  parameters: [
                    { name: '工作频率', symbolTex: 'f', value: s8.calcFreqMhz.toFixed(2), unit: 'MHz' },
                    { name: '电尺寸', symbolTex: 'ka', value: s8.ka.toFixed(3), unit: 'rad' },
                    { name: '辐射效率', symbolTex: '\\eta_{\\mathrm{rad}}', value: `${(s8.etaRad * 100).toFixed(0)}%`, unit: '—' },
                    { name: '驻波比上限', symbolTex: '\\mathrm{VSWR}', value: '2.0', unit: '—' },
                  ],
                  metrics: [
                    {
                      name: '单模 Chu 最小品质因数',
                      symbolTex: 'Q_{\\mathrm{Chu}}',
                      value: (1 / s8.ka ** 3 + 1 / s8.ka).toFixed(2),
                      unit: '—',
                      status: 'info',
                      note: '无源无耗单模刚性下限',
                    },
                    {
                      name: '半波振子标准辐射电阻',
                      symbolTex: 'R_{\\mathrm{r}}',
                      value: '73.08',
                      unit: 'Ω',
                      status: 'pass',
                      note: 'CODATA η₀ = 376.730 Ω 基准',
                    },
                  ],
                  numericParams: {
                    freqMhz: s8.calcFreqMhz,
                    ka: s8.ka,
                    etaRad: s8.etaRad,
                    vswrMax: 2.0,
                  },
                  conclusionNotes: [
                    '当电尺寸 ka 减小时，近场无功储能按 1/(ka)³ 急剧膨胀，物理上刚性压缩天线相对带宽。',
                    '引入欧姆损耗（降低 η_rad）虽可在表观上展宽 S₁₁ 带宽，却以牺牲实际辐射效率为沉重代价。',
                  ],
                }}
              />
            </div>
          </section>

          {/* ========================================================== */}
          {/* 4.R Chapter Recap, Static Lineage, 35-Node KG & Book Map   */}
          {/* ========================================================== */}
          <section id="s4-r" className="ch02-sec">
            <div className="sec-k">§4.R · 本章回顾与全书衔接</div>
            <h2>4.R 本章回顾：一根导线的完整谱系、35 节点知识图谱与记忆卡片</h2>
            <p>
              回到开篇的那根金属导线：你现在已经算过它的驻波裂变、镜像抬升、对折升阻、寄生互耦、螺旋端射、自相似扫频，并明确了电小天线的带宽物理极限。
              点击下方谱系图或知识图谱任意节点，随时返回对应仿真实验复盘；也可跳转至<b>第 8 章</b>，了解同一套互阻抗计算模型在 MIMO 阵列互耦分析中的应用。
            </p>

            <div style={{ display: 'grid', gap: 20 }}>
              <S0WireLineageHero compact onJumpSection={jumpTo} />
              <Ch04KnowledgeGraph onJumpSection={jumpTo} onSelectChapter={onSelectChapter} />
            </div>
          </section>
        </main>
      </div>
    </div>
    </MathProse>
  );
}
