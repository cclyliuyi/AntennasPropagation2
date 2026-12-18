import './ch02/radiation.css';
import './ch04/reading.css';
import './ch04/wireTrials.css';
import './ch04/structureTrials.css';
import '../components/ch04/S5YagiStudio.css';
import './ch04/yagiReading.css';
import '../components/ch04/wireBench.css';
import '../components/ch04/S2GroundImage.css';
import '../components/ch04/HelixLpda.css';
import '../components/ch04/S8ChuLimitChart.css';
import './ch04/flagships.css';
import yagiPhoto from './ch04/yagi-in-service.jpg';
import { YagiAtlas, YagiAperture } from './ch04/YagiReading.tsx';
import { Title, Opening, More, Question, ReviewLinks } from './ch04/Reading.tsx';
import { RoofDesign, NullTrial } from './ch04/RoofDesign.tsx';
import { DipoleTrial } from './ch04/DipoleTrial.tsx';
import { MirrorTrial, ImageDirection } from './ch04/MirrorTrial.tsx';
import { YagiTrial, YagiArrival, FoldTrial, FoldComparison, BandTrial, SpiralTrial, HelixTrial, SizeTrial } from './ch04/WireTrials.tsx';
import { scrollToChapterTarget as jumpTo } from './scrollToChapterTarget.ts';
import { InquiryLesson } from '../components/lesson/InquiryLesson.tsx';
import { ChapterOpening } from '../publication/ChapterOpening.tsx';
import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { WireAtlas } from './ch04/WireAtlas.tsx';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  FlaskConical,
  Moon,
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
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import { S1DipoleFission as RawS1DipoleFission, type S1State } from '../components/ch04/S1DipoleFission.tsx';
import { S2GroundImage as RawS2GroundImage, initialGround, type S2State } from '../components/ch04/S2GroundImage.tsx';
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


export function Chapter04({ theme, onToggleTheme, onSelectChapter }: Chapter04Props) {
  const [activeSec, setActiveSec] = useState('s4-0');
  const [mcDone, setMcDone] = useState<Record<string, boolean>>({});
  const [symDrawerOpen, setSymDrawerOpen] = useState(false);
  const [benchOpen, setBenchOpen] = useState(false);

  // ========================================================
  // Controlled State for S1–S8 (linked to D1–D8, M1–M9, What-Ifs, Gates G1–G3)
  // ========================================================
  const [rodCm, setRodCm] = useState(75);
  const [spiralAtlas, setSpiralAtlas] = useState(false);
  const [s1, setS1] = useState<S1State>({
    L: 0.5,
    currentMode: 'envelope',
    scale: 'linear',
    refOverlay: 'none',
  });

  const [s2, setS2] = useState<S2State>(initialGround);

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
    ka: kaFromMaxDim(.30, 100),
    yAxis: 'fbw',
    pol: 'linear',
    etaRad: 1.0,
    userFbwPct: 3,
    calcDimCm: 30,
    calcFreqMhz: 100,
  });

  const patchS1 = useCallback((p: Partial<S1State>) => setS1(prev => ({...prev, ...p})), []);
  const patchS2 = useCallback((p: Partial<S2State>) => setS2(prev => ({...prev, ...p})), []);
  const patchS5 = useCallback((p: Partial<S5State>) => setS5(prev => ({...prev, ...p})), []);

  // Unified preset dispatcher for DerivationTheater (D1–D8), MisconceptionCard (M1–M9), WhatIfStrip
  const applyPreset = useCallback(
    (sandboxId: string, preset: Record<string, unknown>, shouldScroll = true) => {
      const target = typeof preset.sandbox === 'string' ? preset.sandbox : sandboxId;
      if (target === 'S1') {
        patchS1({
          ...(typeof preset.L === 'number' ? { L: preset.L } : {}),
          ...(preset.refOverlay === 'halfwave' ? { refOverlay: 'halfwave' } : {}),
          ...(typeof preset.currentMode === 'string' ? { currentMode: preset.currentMode as S1State['currentMode'] } : {}),
        });
        if (shouldScroll) jumpTo('S1');
      } else if (target === 'S2') {
        const patch: Partial<S2State> = {viewMode:'geometry'};
        if (preset.ground === 'pec') patch.ground = 'pec';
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
          folded: preset.folded === true,
          monopole: preset.monopole === true,
          z0: preset.z0 === 300 || preset.z0 === 75 ? preset.z0 : 50,
          sweepMode: 'length',
          ...(typeof preset.aLambda === 'number' ? { aLambda: preset.aLambda } : {}),
          ...(preset.aScale === 10 ? { aLambda: Math.min(0.01, prev.aLambda * 10) } : {}),
        }));
        if (shouldScroll) jumpTo('S3');
      } else if (target === 'S4') {
        setS4((prev) => ({
          ...prev,
          tab: preset.tab === 'balun' ? 'balun' : 'modes',
          ...(typeof preset.L === 'number' ? { L: preset.L } : {}),
          ...(typeof preset.sLambda === 'number' ? { sLambda: preset.sLambda } : {}),
          ...(typeof preset.radiusRatio === 'number' ? { radiusRatio: preset.radiusRatio } : {}),
          ...(typeof preset.mode === 'string' ? { mode: preset.mode as S4State['mode'] } : {}),
          ...(typeof preset.icmRatio === 'number' ? { icmRatio: preset.icmRatio } : {}),
        }));
        if (shouldScroll) jumpTo('S4');
      } else if (target === 'S5') {
        const model = typeof preset.preset === 'string' ? YAGI_PRESETS[preset.preset as keyof typeof YAGI_PRESETS] : undefined;
        if (model?.elements) {
          patchS5({ elements: model.elements.map(e => ({...e})), aLambda: model.aLambda, foldedDriven: false });
        } else if (preset.preset === 'short_reflector') {
          patchS5({
            aLambda: .003, foldedDriven: false,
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
          ...(typeof preset.fMinMhz === 'number' ? { fMinMhz: preset.fMinMhz } : {}),
          ...(typeof preset.fMaxMhz === 'number' ? { fMaxMhz: preset.fMaxMhz } : {}),
          ...(typeof preset.scanFreqMhz === 'number' ? { scanFreqMhz: preset.scanFreqMhz } : {}),
          ...(typeof preset.tau === 'number' ? { tau: preset.tau } : {}),
          ...(typeof preset.sigma === 'number' ? { sigma: preset.sigma } : {}),
        }));
        if (shouldScroll) jumpTo('S7');
      } else if (target === 'S8') {
        setS8(prev => {
          const ka = typeof preset.ka === 'number' ? preset.ka :
            preset.kaScale === .5 ? Math.max(.05, prev.ka / 2) : prev.ka;
          return {
            ...prev, ka, calcDimCm: ka / kaFromMaxDim(.01, prev.calcFreqMhz),
            ...(typeof preset.etaRad === 'number' ? { etaRad: preset.etaRad } : {}),
            ...(preset.pol === 'linear' || preset.pol === 'circular' ? { pol: preset.pol } : {}),
            ...(typeof preset.userFbwPct === 'number' ? { userFbwPct: preset.userFbwPct } : {}),
          };
        });
        if (shouldScroll) jumpTo('S8');
      }
    },
    [patchS1, patchS2, patchS5],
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

  function practice(section: string, exercises: React.ReactNode, wrong: number[], trials: number[]) {
    return <>
      <MicroCheckGroup section={section} checks={CH04_MICRO_CHECKS.filter(m => m.section === section)}
        completedIds={mcDone} onComplete={(id, ok) => { if (ok) setMcDone(m => ({...m, [id]:true})); }} />
      <More title="练习与探究笔记">
        {exercises}
        {wrong.map(i => <MisconceptionCard key={i} item={CH04_MISCONCEPTIONS['M' + i]} onTryPreset={applyPreset} />)}
        {trials.length > 0 && <WhatIfStrip items={trials.map(i=>CH04_WHATIFS[i-1])} onApply={applyPreset} />}
      </More>
    </>;
  }
  const derive = (id: string) => <DerivationTheater spec={CH04_DERIVATIONS[id]} fullReading onSyncSandbox={applyPreset} />;
  const dualMode = s8.pol === 'circular';
  const reportBandwidth = 100 * chuFbwMax(s8.ka, s8.etaRad, 2, s8.pol);
  const withinModel = s8.ka < 1 && reportBandwidth <= 30;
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
          {activeSecMeta ? `${activeSecMeta.num} ${activeSecMeta.shortTitle}` : '4.0 车顶上的金属杆'}
        </span>

        {/* Chapter switcher */}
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
          <section id="s4-0" className="ch02-sec">
            <ChapterOpening chapter={4} />
            <ChapterHeroStage stageId="ch04" onParamChange={(value, mode) => {
              if (mode >= 3) setRodCm(Math.round(value * 1000) / 10);
            }} />
            <Opening />
          </section>

          <section id="s4-1" className="ch02-sec">
            <article className="r2-reading">
              <Title index={1} />
              <p>同一座接收站，拉长金属杆，会听得更清楚吗？先把杆从车上取下来，免得把车身的影响算在杆长上。</p>
            </article>
            <WireAtlas index={1} />
            <article className="r2-reading">
              <p>把图中两根等长的铜臂竖起来，在中间接入电源，就得到<strong>中心馈电的对称振子</strong>。以下用 L 表示两臂的总长。</p>
              <p>明明要接收广播，为什么接上了发射机？第三章的互易性告诉我们，在线性互易条件下，同一副天线的收发方向图相同。我们可以先让振子发射，在远处放一个与馈点同高的探针，观察它对近水平方向的偏好。</p>
              <DipoleTrial state={s1} onChange={patchS1} />
              <h3>4.1.1　电流为什么会在导线中间掉头？</h3>
              <p>第二章把很短的一段导线看作电流元。现在试着沿上臂从馈点走到末端。导线到此为止，传导电流无处继续，末端附近积聚的电荷随时间改变。细线模型把端点电流取为零。</p>
              <p>沿线传播的电流波和端部反射回来的波相叠加，形成近似驻波。从任一端往里量距离 s，最简单的近似是 <Formula tex="I_m\sin(ks)"/>。取馈点为原点，两端到馈点的距离都是 L/2，于是同一个式子就能描述两臂。</p>
              <Formula display tex="I(z)\simeq I_m\sin\!\left[k\!\left(\frac L2-|z|\right)\right]" />
              <p>这里的正负号以同一个竖直方向为正，代表相位相差半个周期。沿导线从端点走过半个波长，正弦第一次变号。因此<strong>总长超过一个波长</strong>时，馈点附近开始出现反向段。回到图中，观察这个时刻与橙点开始退回的时刻是否相同。</p>
              <h3>4.1.2　各段的贡献为什么要带着相位相加？</h3>
              <p>在同高远处，各段到探针的路程近似相同，直接比较电流的正负就能看出哪些场互相抵消。把探针抬高，上端的波会比下端的波早到。原来相互抵消的贡献，在另一个方向上可能相互加强。</p>
              <p>沿用第二章的角度约定，θ 从竖直向上的轴线量起。把导线切成许多长度为 dz 的小段，先写出一段的远场。取时间因子 <Formula tex="e^{j\omega t}"/>，略去各段共有的系数，得到</p>
              <Formula display tex="\mathrm{d}E_\theta\propto\sin\theta\, I(z)e^{jkz\cos\theta}\,\mathrm{d}z" />
              <p>第一项是电流元在观察方向上的横向投影，第二项说明这一段的电流有多大、相位如何，指数项记录这一段少走或多走的路程。把它们沿全长相加，正是上图“看各段电场怎样叠加”的一般形式。</p>
              <div className="r2-key"><strong>从导线上的电流得到方向图</strong>
                <Formula display tex="F(\theta)=\frac{\cos(u\cos\theta)-\cos u}{\sin\theta},\qquad u=\frac{\pi L}{\lambda}" />
                <p>这是带符号的场因子。求功率方向图时取模平方。比较不同长度时还要分别按总辐射功率校准，否则两张各自把峰值设为 1 的图，无法告诉我们同高处究竟哪副更强。</p>
              </div>
            </article>
            {derive('D1')}
            <article className="r2-reading">
              <h3>4.1.3　只差一个观察方向，选择会反过来吗？</h3>
              <p>先选 0.50λ，锁定参考曲线，再换成 1.50λ。保持总辐射功率相同，把探针从同高的 θ = 90° 移向 θ = 43°。<strong>哪一副天线在你关心的方向更强？</strong> 如果看不出为什么，慢放电流，找出方向相反的那一段。</p>
            </article>
            <S1DipoleFission state={s1} onChange={patchS1} onJumpToLineage={()=>jumpTo('wire-atlas-1')} />
            <article className="r2-reading">
              <Question ask="同样辐射 1 W，若电台接近水平方向，半波振子和 1.5λ 振子选哪一副？"
                options={['半波振子', '1.5λ 振子', '两者等效']} answer={0}
                explain={['半波振子的最强方向恰好对着目标。长振子的峰值更高，水平处却只有原来的约 69%。','你可能比较了两个最大值。把图上的两个同高读数放在一起，再看哪个更大。','总功率相同，只说明整个球面的积分相同。观察能量向哪些方向重新分配了。']} />
              <h3>4.1.4　半波长、谐振、匹配，能同时满足吗？</h3>
              <p>把总长取为半波长，两端电流为零，馈点电流接近波腹，最强辐射又在侧向。它适合作为比较其他结构的基准。可是馈线接上以后，端口会看到多大的阻抗？</p>
              <p>把方向图对应的功率密度在整个球面上积分，得到总辐射功率。为了让电路也能描述这笔功率，把它折算成一个通过相同馈电电流的等效电阻。若电流取有效值，就有 <Formula tex="R_r=P_{\rm rad}/|I_{\rm in}|^2"/>。它表征送到远处的功率，与导线发热对应的损耗电阻要分开。</p>
              <p>在半波振子上，波腹电流与馈点电流近似相等，算得辐射电阻约为 73 Ω。这个积分只统计了向外传输的平均功率，近场中来回交换的能量还会使端口出现电抗。</p>
              <p>这里的细线模型给出几何半波处约 <Formula tex="73+j42.5\ \Omega"/>。稍微缩短后，电抗过零，输入电阻约为 64 Ω。导线粗细和周围环境都会移动谐振点。由此才有了制作时先留余量、再根据测量调短的做法。</p>
            </article>
            {derive('D2')}
            <article className="r2-reading">
              <p>接下来用 S3 做第二次选择。把 0.50λ 的振子接到 50 Ω 馈线上，点“一键剪到谐振点”。保持这根杆不动，改接 75 Ω 馈线，再选“固定尺寸扫频”。<strong>电抗过零、反射最小、整个频带合格，这三件事能画等号吗？</strong></p>
            </article>
            <S3ImpedanceTuner state={s3} onChange={patchS3} onJumpToLineage={()=>jumpTo('wire-atlas-1')} />
            <article className="r2-reading">
              <p>谐振只要求电抗为零。电阻约为 64 Ω 的振子接到 75 Ω 线时比接到 50 Ω 线更接近匹配。换台时还得扫频。现在把这副振子移回车顶，馈点下方的那一臂往哪里放？</p>
              <Question ask="电抗已经调到零，输入电阻为 64 Ω。哪根馈线反射的功率最少？"
                options={["50 Ω", "75 Ω", "300 Ω"]} answer={1}
                explain={["50 Ω 与 64 Ω 仍有偏差。用 S3 切换馈线，比较相同入射功率下的反射。", "此时只需比较 |(64−Z₀)/(64+Z₀)|。75 Ω 的幅度反射系数约为 0.079，反射功率不到 1%。", "300 Ω 适合另一类端口。回到 S3 看看只换馈线后反射的功率。"]} />
            </article>
            {practice('4.1', <InquiryLesson id="4.1" workbook />, [1,2], [1,2])}
          </section>

          <section id="s4-2" className="ch02-sec">
            <article className="r2-reading">
              <Title index={2} />
              <p>100 MHz 的半波振子长约 1.5 m。若中点就在车顶，下半根要伸进车厢 75 cm。<strong>为什么车上只看得见上半根？</strong></p>
            </article>
            <WireAtlas index={2} />
            <article className="r2-reading">
              <p>两种装置都给电流留了回路。直接剪掉下臂会改变回流路径。接上足够大的金属平面，表面电流就能参与回流。为了把这件事算清楚，先把车顶展平并无限延伸，假设它是理想导体。</p>
              <MirrorTrial state={s2} onChange={patchS2} />
              <h3>4.2.1　为什么地下可以放一根虚拟的导线？</h3>
              <p>回顾电磁场课，理想导体表面的切向电场必须为零。设想在平面另一侧放一根位置对称的振子。对平面上的每一点，两源等距。为使平面上相应的切向场抵消，正电荷的镜像应当带负电。再想想电流方向。电流既取决于电荷怎样运动，也取决于电荷的正负。</p>
              <ImageDirection />
              <p><strong>平行于平面的电流反向，垂直的同向。</strong> 这样构造的场在上半空间满足相同的源条件、边界条件和向外辐射条件。由唯一性定理，我们可以用它求解上方的场。下方那根虚线只是计算用的等效源，真实电流分布在金属表面。</p>
              <div className="r2-key">
                <strong>同一馈电电流下，三个量为何朝不同方向变化？</strong>
                <p>理想导电平面上方的场与对应完整振子相同，下方不再辐射，总辐射功率减半。对无耗模型，等效输入电阻随之减半。由对称性，馈点到平面的电压也是原来两臂间的一半，整个输入阻抗随之减半。</p>
                <Formula display tex="Z_{\rm mono}=\tfrac12 Z_{\rm dip},\qquad D_{\rm mono}=2D_{\rm dip}" />
                <p>峰值辐射强度没变，全空间平均值减半，方向性系数就翻倍了。切到“相同总辐射功率”再看，哪个读数改了，哪个比值保持不变？</p>
              </div>
              <h3>4.2.2　把振子架高，信号一定更好吗？</h3>
              <p>换成架在导体平面上方的水平振子。观察垂直于这根杆的切面。实源与镜像相距 2h，向仰角 Δ 的方向投影，路程差为 <Formula tex="2h\sin\Delta"/>。</p>
              <p>把直达波到达探针时的相位取作零。镜像波多走一段路，带来传播滞后。水平电流的镜像还反向一次，相当于先加上 180°。两项合起来，才是探针处的相位差。</p>
              <Formula display tex="\Delta\phi=\pi-\frac{2\pi}{\lambda}\,2h\sin\Delta,\qquad F_h=\left|1+e^{j\Delta\phi}\right|" />
              <p>这里用 Δ 表示从水平面向上量的仰角。若 Δ = 30°，程差刚好等于 h。先想一想，哪一个高度能用路程造成的半周滞后抵消镜像的反向？</p>
            </article>
            {derive('D3')}
            <article className="r2-reading">
              <h3>4.2.3　让同一支探针从波峰落到零点</h3>
              <p>先选 B，把探针留在 30°。接着选 C，只把架高从 0.50λ 改为 1.00λ。也可以点“慢放 B → C”。看“场的叠加”里的一对波峰，<strong>它们还在同一时刻到达吗？</strong> 再把理想地面换成干土，看看原来的零点还剩多深。</p>
            </article>
            <S2GroundImage state={s2} onChange={patchS2} onJumpToLineage={()=>jumpTo('wire-atlas-2')} />
            <article className="r2-reading">
              <p><strong>同样是零读数，原因可能完全不同。</strong> 理想地面上，水平振子在 30° 处从两路同相变成反相，移动高度就能恢复信号。换成竖直振子，把探针对准 90°。这次每一段电流本来就不向轴线上辐射，架得再高也无济于事。</p>
              <p>最后选 D，回到车顶。这里的 h 指馈点离开导体平面的高度，h = 0 仍有一根竖杆。把半波振子的一臂留在上方，外露长度约为 <strong>λ/4，也就是 75 cm</strong>。如果车顶尺寸有限、杆装在边缘，或者换成绝缘车顶，回流路径和表面电流都会改变。装车后要复测端口与方向图。如果只想改变馈点阻抗，能不能让天线的主要辐射方向保持不变？</p>
              <Question ask="回到水平振子和理想地面。保持 30° 仰角，从 1.00λ 继续升到 1.50λ，探针会看到什么？"
                options={["再次相长", "仍是零点", "只剩直达波"]} answer={0}
                explain={["程差 1.50λ，传播滞后 540°，加上反射的 180°，相差整整一周。回到 S2 选 B，再把高度拖到 1.50λ 就能验证。", "1.00λ 时程差是整波长。再多半个波长，反射波的峰和谷会对调。", "改变高度没有消除地面反射。把两路波各自到达时的相位写出来。"]} />
            </article>
            {practice('4.2', <InquiryLesson id="4.2" workbook />, [3,4], [3])}
          </section>

          <section id="s4-3" className="ch02-sec">
            <article className="r2-reading">
              <Title index={3} />
              <p>先回到 4.1 的自由空间对称振子。那副缩短到谐振的振子，输入电阻约为 64 Ω。现在要接一条 300 Ω 平衡线，<strong>能否在基本保留方向图的同时，把馈点阻抗提高几倍？</strong></p>
            </article>
            <WireAtlas index={3} />
            <article className="r2-reading">
              <p>在原振子旁边紧贴着放一根等长、等径的导线，两端分别连接，只在其中一根的中点馈电。这种结构称为<strong>折合振子</strong>。先让它和原来的单杆都辐射 1 W。</p>
              <FoldTrial />
              <h3>4.3.1　多一条通路，为什么阻抗反而升高？</h3>
              <p>把两根线上的电流分成同向与反向两部分。同向部分产生的远场近似相加，反向部分因线距很小而大体抵消。后者仍会影响端口，需要按短路线来分析。在等径、紧邻、接近半波的近似下，两线大致均分负责辐射的电流。</p>
              <Formula display tex="\frac{R_{\rm f}}{R_{\rm d}}\simeq\frac{P_{\rm rad}/(I/2)^2}{P_{\rm rad}/I^2}=4" />
              <p>固定辐射功率，馈电电流约减半，馈点电压约加倍。刚才那根杆长 0.500λ，电阻从 73 Ω 增至约 292 Ω。开头那根却已经剪短到单杆谐振，起点是 64 Ω，折合后约为 256 Ω。<strong>假如只能选一副，你会挑电阻更接近 300 Ω 的那副吗？</strong></p>
              <FoldComparison />
              <h3>4.3.2　为什么挪动同轴线也会改变方向图？</h3>
              <p>对称振子的两臂希望得到平衡激励。同轴线外导体的外表面却可能多出一条回流路径。外表面的共模电流使馈线也参与辐射，移动电缆时，原来量到的方向图就变了。</p>
              <p>可以在馈点附近加电流型巴伦，给共模电流提供高阻抗。要验证效果，固定天线，改变馈线走向，前后各测一次方向图。折合解决的阻抗变换和这里的平衡馈电是两个独立问题。</p>
            </article>
            {derive('D4')}
            <article className="r2-reading">
              <h3>4.3.3　同一副折合振子，要改铜管还是改馈线？</h3>
              <p>在模式分解页点“重置”，分别试“几何半波”和“单杆谐振长度”，复核刚才两根功率条的长短。再固定长度，只改一根导线的粗细，看看电阻还会不会变成四倍。最后进入共模实验，摆动馈线，点“抑制共模”，按原来的角度再摆一次。<strong>哪一次移动还会改变轴向的零点？</strong></p>
            </article>
            <S4FoldedBalun state={s4} onChange={patchS4} onJumpToLineage={()=>jumpTo('wire-atlas-3')} />
            <article className="r2-reading">
              <p>几何半波的折合振子虽然电阻接近 300 Ω，电抗却不小。缩短后，电阻离 300 Ω 远了一点，反射反而可能更小。若反射已小，方向图却随电缆摆动，应转而检查外皮电流。还有一种利用附加电流的办法。在振子旁放一根不接馈线的完整金属杆，它还能改变方向图吗？</p>
              <Question ask="换上 1∶1 电流型巴伦后，移动电缆不再改变波束。能据此断言已经匹配 300 Ω 吗？"
                options={["可以", "还要测端口"]} answer={1}
                explain={["波束稳定说明馈线附加辐射减小，未给出端口电压与电流的比值。", "抑制共模和变换阻抗是两个问题。还要在工作频率上测输入阻抗或反射。"]} />
            </article>
            {practice('4.3', <InquiryLesson id="4.3" workbook />, [5,6], [])}
          </section>
          <section id="s4-4" className="ch02-sec">
            <article className="r2-reading">
              <Title index={4} />
              <p>屋顶上有一排横杆，却只有一根馈线通向接收机。这根线接在哪里？<strong>如果把其余的杆都拆掉，还能一样清楚地收到远处的电视信号吗？</strong> <button type="button" className="ya-jump" onClick={()=>jumpTo('S5')}>直达 S5 旗舰设计台 ↓</button></p>
            </article>
            <YagiAtlas photo={yagiPhoto} />
            <article className="r2-reading">
              <p>这就是<strong>八木–宇田天线</strong>。固定在屋顶时，我们知道发射塔在哪儿，希望多收塔那一侧的信号，少收背后的干扰。没有直接接线的横杆叫<strong>寄生振子</strong>。先拆到只剩一根，再试着把它们装回去。</p>
              <h3>4.4.1　从一根振子搭起</h3>
              <p>用 4.1 的直振子代替图中的折合振子，方便单独研究每根杆的作用。根据互易性，先让它发射，看看哪个方向更强，就知道接收时更偏爱哪一边。</p>
              <YagiTrial />
              <h3>4.4.2　没有接线，电流从哪里来？</h3>
              <p>回到刚装上后杆时的情形。两杆相距 0.25λ，长 0.47λ 的有源振子接电源，长 0.50λ 的后杆只是一根完整的导线。后杆的电流幅度却达到了有源振子的约 54%。有源振子的电场推动后杆中的电荷运动，后杆的场又反过来影响有源振子。两根杆这样相互影响，叫作<strong>互耦</strong>。</p>
              <p>要预测电流的先后，先把两根杆都当作有端口的振子。有源振子的电流 <Formula tex="I_1"/> 通过互阻抗 <Formula tex="Z_{21}"/> 在第二个端口产生电压。后杆自己的电流 <Formula tex="I_2"/> 也通过自阻抗 <Formula tex="Z_{22}"/> 贡献电压。后杆中央的金属是连通的，想象中的端口相当于短接，故两项电压之和为零。</p>
              <Formula display tex="0=Z_{21}I_1+Z_{22}I_2\quad\Rightarrow\quad\frac{I_2}{I_1}=-\frac{Z_{21}}{Z_{22}}" />
              <p>这个比值是复数。它的模给出幅度比，辐角给出相位差。采用 <Formula tex="\mathrm{e}^{\mathrm{j}\omega t}"/>，两根细杆半径均为 0.003λ，这组尺寸算出 <Formula tex="I_2/I_1\approx0.543\angle115.4^\circ"/>。也就是说，后杆电流的正峰比有源振子<strong>早到约 0.32 个周期</strong>。调整杆长会影响自阻抗和互阻抗，只改间距则会改变互阻抗。</p>
              <p>现在走到右前方。后杆上的电流先到达峰值，但它发出的波还要多走四分之一波长。走到左后方，后杆反而近了四分之一波长。于是两侧的场相位差分别为</p>
              <Formula display tex="\begin{aligned}\Delta\phi_{+x}&=115.4^\circ-90^\circ=25.4^\circ,\\\Delta\phi_{-x}&=115.4^\circ+90^\circ=205.4^\circ.\end{aligned}" />
              <YagiArrival />
              <p>把前后场幅之比换成功率比，得到<strong>前后比</strong>。这一次约为 <Formula tex="20\lg(1.560/0.527)\approx9.43\,\mathrm{dB}"/>。后杆之所以能起反射器的作用，关键就在于它再辐射的场怎样与原来的场叠加。</p>
              <p>拆下后杆，只在有源振子前方 0.25λ 处装一根长 0.44λ 的引向器。这次前杆电流滞后约 174°，但它的波到达前方时少走了四分之一波长，滞后量缩小到约 84°，前方仍稍强于后方。</p>
              <p>把两根寄生杆都装上，三根杆上的电流需要联立求解。此时后杆电流超前约 139°，前杆电流滞后约 160°。这两个数只属于这组尺寸，不能靠记住“长杆”或“短杆”来判断相位。</p>
            </article>
            {derive('D5')}
            <article className="r2-reading">
              <h3>4.4.3　给屋顶接收站选一副八木天线</h3>
              <p>假设发射塔在正前方，屋顶留给主梁的长度有限。在 S5 选“三单元八木”，点“与双杆反射器对照”。多了一根引向器，<strong>前后比提高了多少，正前方又增强了多少？</strong> 再用下方的曲线试装，看看 1.25λ 的主梁上怎样排布才能让正前方最强。</p>
            </article>
            <S5YagiStudio state={s5} onChange={patchS5} onJumpToLineage={()=>jumpTo('s4-4')} />
            <article className="r2-reading">
              <h3>4.4.4　多装一根，值得吗？</h3>
              <p>给后方已有长杆的双杆天线加上第一根引向器，前后比从 9.43 dB 变到 9.94 dB，只提高约 0.51 dB。正向方向性却从 5.68 dBi 升到 8.85 dBi。前后比只比较两个方向。方向性还要看分给其他方向的功率。</p>
              <p><strong>细杆为什么能有高增益？</strong> 沿主梁向前看，各杆的场大体同向叠加。偏离主梁后，传播路程差变了，原来能相互加强的场逐渐错开。总辐射功率相同，功率越集中在主瓣附近，那里就越强。</p>
              <p>固定引向器长度为 0.44λ、间距为 0.25λ，装上第五根，主梁跨度增加 0.25λ，正向方向性反而下降约 0.20 dB。第六根又让它回升。加杆会改变整排电流，拉开间距也会改变互耦和传播路程差。</p>
              <p><strong>同样的 1.25λ 跨度，还有另一种排法。</strong> 间距 0.25λ 时可以放四根引向器，正向方向性为 11.89 dBi。改用 0.20λ 间距，能放五根，读数是 12.01 dBi。多用一根杆，改善还不到 0.2 dB。若要减轻重量，你会选哪一副？</p>
              <p>实际选型还要用 <Formula tex="G=\eta_{\rm rad}D"/> 计入辐射效率，检查馈线失配和主梁的风载。固定接收站可以仔细对准发射塔，转弯的汽车就很难一直让目标留在主瓣内。</p>
            </article>
            {practice('4.4', <InquiryLesson id="4.4" workbook />, [7], [4])}
            <YagiAperture state={s5} />
          </section>

          <section id="s4-5" className="ch02-sec">
            <article className="r2-reading">
              <Title index={5} />
              <p>刚才的电视塔不会动。换成一颗飞过屋顶的卫星，支架就得跟着转。若卫星发的是圆极化波，<strong>接收天线绕成圆圈就能接好吗？</strong></p>
            </article>
            <WireAtlas index={5} />
            <article className="r2-reading">
              <h3>4.5.1　先从一个小环看起</h3>
              <p>先把导线弯成一个周长远小于波长的小环。环上各处电流近似同相。沿环轴线观察，对径两段到远处的路程相同，电流方向却相反，远场成对抵消。它近似一个磁偶极子，沿轴向恰好有零点。</p>
              <p>当周长增大到可与波长相比，电流的幅度和相位沿环变化，原来的相消条件会改变。要获得圆极化，还要让两个正交分量等幅，并使相位相差四分之一周期。环的轮廓只决定了可能的电流方向。</p>
              <HelixTrial />
              <h3>4.5.2　相邻两圈怎样把场送到同一个方向？</h3>
              <p>沿正轴远望，下一圈离观察点近了一个螺距 S，空间传播提前了 <Formula tex="k_0S"/>。与此同时，电流先沿导线多走了一圈，积累了相位滞后。设周长为 C，沿线相位常数为 β，两个相邻对应点到达观察者时相差</p>
              <Formula display tex="\Delta\phi=-\beta\sqrt{C^2+S^2}+k_0 S" />
              <p>这个差接近整周时，多圈的贡献可在轴向相长。合适的周长、螺距、匝数和馈电条件能产生近轴圆极化，这就是轴向模的用途。若整圈远小于波长，紧凑螺旋常工作在法向模，最强辐射接近垂直轴线的方向。外观看起来像弹簧的两根天线，工作模式可能很不同。</p>
            </article>
            {derive('D6')}
            <article className="r2-reading">
              <h3>4.5.3　卫星偏离轴线 20°，还要继续加圈吗？</h3>
              <p>让周长保持一个波长，螺距角取 13°。把目标放在偏轴 20°，比较 5、10、20 圈的读数。只看峰值会选哪一副？再把目标挪回轴线上。最后只换绕向，看看方向图与极化各有什么变化。</p>
            </article>
            <S6HelixSandbox state={s6} onChange={patchS6} onJumpToLineage={()=>jumpTo('wire-atlas-5')} />
            <article className="r2-reading">
              <p>在这组轴向模参数下，20 圈的峰值最高，偏轴 20° 处却是 10 圈更强。多加几圈也让主瓣变窄了。支架的跟踪精度与来波的极化旋向，都是天线选型的一部分。</p>
              <Question ask="支架已对准卫星，接收天线与来波的圆极化旋向相反。优先改什么？"
                options={["增加匝数", "减小跟踪误差", "改变绕向"]} answer={2}
                explain={["加圈能提高轴向方向性，解决不了两种旋向的正交。", "已经对准，接下来需要检查极化。", "在轴向模下改绕向能改变圆极化旋向。实际还要检查轴比和馈电。"]} />
            </article>
            {practice('4.5', <InquiryLesson id="4.5" workbook />, [8], [5])}
          </section>

          <section id="s4-6" className="ch02-sec">
            <article className="r2-reading">
              <Title index={6} />
              <p>刚才固定了频率，在不同方向比较接收。现在固定来波方向，把接收机从 100 MHz 调到 300 MHz，半波长就缩到原来的三分之一。<strong>能不能不换天线，让合适的那几根杆自己接过任务？</strong></p>
            </article>
            <WireAtlas index={6} spiral={spiralAtlas} show={setSpiralAtlas} />
            <article className="r2-reading">
              <p>上节的螺旋靠沿轴排列的许多圈共同工作。这里换成一排长短不同的振子。先扫一次频，观察电流较强的区域从哪一端开始移动。</p>
              <BandTrial />
              <h3>4.6.1　为什么长度按比例排列？</h3>
              <p>把相邻振子的长度之比记为 τ，取值小于 1，间距也按同一比例缩放。若第 n 根的长度接近半波长，哪一个频率能让下一根处于类似的电长度？</p>
              <Formula display tex="L_{n+1}=\tau L_n,\qquad\frac{f_{n+1}}{f_n}\simeq\frac{1}{\tau}" />
              <p>频率每乘相同的数，主要参与辐射的区域就向短端移动相近的单元数。用对数频率表示，这些频点之间的间隔相同，这正是“对数周期”的含义。实际结构还要交叉馈电，活动区通常覆盖几根相邻振子。最长端和最短端都会限制可用频带。</p>
            </article>
            {derive('D7')}
            <article className="r2-reading">
              <h3>4.6.2　把一系列离散的尺寸连起来</h3>
              <p><button className="ya-jump" type="button" onClick={()=>{setSpiralAtlas(true);jumpTo('wire-atlas-6')}}>回到图谱看平面螺旋 ↑</button> 一副平面螺旋从中心向外展开，半径不断变化。频率升高时，周长与波长相当的区域向内移动。等角螺旋每转过一定角度，半径就乘一个固定的比例，因此缩放和旋转可以互相对应。</p>
              <SpiralTrial />
              <Question ask="240 MHz 时橙圈还在螺旋上。只把内缘半径从 18 cm 扩到 22 cm，橙圈在哪里？"
                options={["跟着内缘向外移", "在新内缘以内", "跳到下一根振子上"]} answer={1}
                explain={["橙圈由波长决定。同一频率下，改变内缘并没有改变波长。","240 MHz 对应约 19.9 cm。截短后这里已经没有螺旋臂了，高频端的表现要重新测量。","对数周期阵可以按振子编号。螺旋上要找的是与波长相称的半径。"]} />
              <p>阿基米德螺旋每转一圈增加的是固定的径向距离，它也能宽带工作，几何规律却不同。两种实物都有内外截断和馈电结构，仍要在整个目标频带内检查匹配、方向图和轴比。</p>
            </article>
            <article className="r2-reading">
              <h3>4.6.3　给监测站选一副能装得下的天线</h3>
              <p>支架给主梁留了 4 m。先要求在 150 MHz 接 75 Ω 线时驻波比不超过 2。把经典、紧凑和密集三种方案放到同一频点比较。<strong>选好以后，把探针移到 240 MHz，原来的结论还成立吗？</strong></p>
            </article>
            <S7LpdaScanner state={s7} onChange={patchS7} onJumpToLineage={()=>{setSpiralAtlas(false);jumpTo('wire-atlas-6')}} />
            <article className="r2-reading">
              <p>在模型给出的三种结构中，经典方案的主梁约 3.81 m，150 MHz 驻波比约 1.27。240 MHz 的估计值超过了 2，但有振子接近整波长，细线近似的误差可能增大。把这个频点记作待复测项。活动区能够移动，能解释宽带工作的可能性。要确认整段都合格，还得逐段检查匹配与辐射特性。</p>
              <Question ask="把同一副对数周期天线的工作频率提高到原来的 1/τ 倍，活动区大致移到哪里？"
                options={["向长端移一根", "向短端移一根", "原地不动"]} answer={1}
                explain={["频率升高后波长缩短，比较相邻振子的实际长度。", "新波长正好是原来的 τ 倍，下一根更短的振子有相近的电长度。耦合会让峰值偏离理想位置。", "导线没有移动，但每根杆相对于波长的长度都变了。"]} />
            </article>
            {practice('4.6', <InquiryLesson id="4.6" workbook />, [], [])}
          </section>

          <section id="chu-limit" className="ch02-sec section-anchor">
            <article className="r2-reading">
              <Title index={7} />
              <p>监测站可以架一根几米长的主梁，随身接收机却放不下。把长导线紧紧绕起来，藏进一个小外壳，能否保留原来的带宽？先想想，决定天线大小的究竟是哪一段尺寸。</p>
            </article>
            <WireAtlas index={7} />
            <article className="r2-reading">
              <p>先把整个辐射结构包在半径为 a 的最小球内。用 <Formula tex="ka=2\pi a/\lambda"/> 衡量它的电尺寸。当 ka 小于 1 时，常把它归为电小天线。这里的 a 是<strong>包围球半径</strong>，与前面计算细线阻抗时用的导线半径含义不同。</p>
              <SizeTrial />
              <h3>4.7.1　把电抗抵消了，储能也消失了吗？</h3>
              <p>调谐元件可以抵消端口电抗，但电场和磁场中仍有能量在每个周期往返交换。每辐射一份能量，需要反复交换的能量越多，辐射品质因数就越高。对单谐振天线，在相同匹配要求下，较高的品质因数通常意味着较窄的阻抗带宽。</p>
              <Formula display tex="Q_{\rm rad}\ \geq\ \frac{1}{(ka)^3}+\frac{1}{ka}" />
              <p>这是无耗、单一最低阶电或磁球面模的 Chu 下界。当 ka 很小时，第一项占主导，尺寸减半会让这一项增至八倍。下界给出理想条件下能接近的极限，具体结构的品质因数还要另外求。</p>
              <div className="r2-key">
                <strong>只拿车顶露出的那一截杆画球，行吗？</strong>
                <p>如果车身上有显著的辐射电流，就必须把参与辐射的车身也考虑进去。用一截杆的外形尺寸套用孤立小天线的极限，会把整个系统估得过小。手机边框与电路板也可能参与辐射，第七章再回来看它们的作用。</p>
              </div>
            </article>
            {derive('D8')}
            <article className="r2-reading">
              <h3>4.7.2　给 100 MHz 的天线留出 3 MHz 带宽</h3>
              <p>驻波比要求不超过 2，先试球径 30 cm 的无耗单模天线。保持尺寸，把效率降到 60%。再恢复无耗，只把球径放宽到 35 cm。两条路都能放宽带宽限制，<strong>可是在中心频率，每接受 1 W，有多少真正辐射出去？</strong></p>
            </article>
            <S8ChuLimitChart state={s8} onChange={patchS8} />
            <article className="r2-reading">
              <p>30 cm 无耗时，估算带宽上限约 2.00 MHz。效率降到 60% 后，带宽上限放宽到约 3.33 MHz，代价是每接受 1 W 就有 0.40 W 变成损耗。把直径放宽到 35 cm，无耗估计约 3.08 MHz。这只说明理论下界尚未排除这种设计，实际天线仍要测量。</p>
            </article>
            <article className="r2-reading">
              <Question ask="换用损耗更大的导线后，驻波合格频带变宽了。下一步先测什么？"
                options={['只复测中心频率', '测辐射效率', '只测包围球直径']} answer={1}
                explain={['中心频率不能区分辐射与发热。','额外损耗也能降低有载品质因数。需要确认接受的功率有多少变成了辐射。','外形可能完全相同。比较同样接受功率下辐射出去的功率。']} />
            </article>
            <More title="回顾本章用到的近似条件与适用范围">
              <div className="w4-ledger">
                {CH04_APPROX_LEDGER.map(row => <div key={row.id}>
                  <b>{row.id}　{row.where}</b><p>{row.drop}</p><p>{row.condition}</p><small>{row.meter}</small>
                </div>)}
              </div>
            </More>
            {practice('4.7', <InquiryLesson id="4.7" workbook />, [9], [6])}
          </section>

          <section id="s4-w" className="ch02-sec">
            <article className="r2-reading">
              <Title index={8} />
              <p>回到路口。刚才为了缩小天线，我们不得不同时考虑效率和带宽。现在多了一个条件。电台发射竖直极化波，汽车转弯时要尽可能保持接收稳定。车顶允许安装一根可调金属杆。先挑结构，再选长度，最后说明要把什么拿到车上去测。</p>
              <Question ask="若只能装一副固定天线，你会把哪种方案带上车测试？"
                options={['水平指向发射塔的八木', '竖直单极子与金属车顶', '朝天的轴向模螺旋']} answer={1}
                explain={['车一转弯，发射塔就可能离开主瓣。对照章首的水平面方向图。','竖杆与来波极化一致，理想模型满足水平全向要求。接着要检查回流路径、阻抗和装车覆盖。','朝天的主瓣更适合来自上方的信号。这里的目标接近地平线。']} />
            </article>
            <InquiryLesson id="4.8" workbook={({note, saveNote, saved, notebook}) => <>
              <RoofDesign initialCm={rodCm} note={note} saveNote={saveNote} saved={saved} />
              <More title="换算练习与探究笔记">{notebook}</More>
            </>} />
            <article className="r2-reading">
              <h3>如果只允许保留 25 cm 呢？</h3>
              <p>100 MHz 时，两根杆都能过线。换到 94 MHz，75 cm 的杆仍然合格，调到 100 MHz 谐振的 71.6 cm 杆却超出了限制。现在加一条车库限高要求，回到 100 MHz，外露长度最多 25 cm，约为波长的十二分之一。先检查短杆的输入电抗，再评估加载调谐、匹配损耗和可用带宽。听到一个台，说明不了整段广播频带的表现。能让车身参与多少电流，也会改变答案。</p>
              <Question ask="在 100 MHz 调到很低的驻波比，装车验收就结束了吗？"
                options={['已经足够','还需扫频并测整车各方位接收功率']} answer={1}
                explain={['低反射不保证损耗小，也没有告诉你汽车转弯后会发生什么。','扫频查端口，转动整车查覆盖。再与已知性能的天线对照，才能判断效率是否过低。']} />
              <p>最后写下你的方案，包括起始长度和它的依据、换台后测到的差别，以及上车后还要验证的两件事。这些记录可以写在上方的方案栏里。</p>
            </article>
            <More title="更多设计任务 · 三个选型案例、四项挑战与电小天线实验报告">
              <Ch04Workshop />
              <Ch04Challenges />
              <LabExportToolbar
                report={{
                  labId: 'ch04',
                  chapterNum: 4,
                  sectionLabel: '§4.8',
                  labTitle: '电小天线的带宽估算与 Chu 极限',
                  scenarioName: `${dualMode ? '双模' : '单模'} · ${s8.calcFreqMhz.toFixed(1)} MHz · 电尺寸 ka = ${s8.ka.toFixed(2)}（效率 ${(s8.etaRad * 100).toFixed(0)}%）`,
                  objective: '由电尺寸和工作模式求辐射品质因数下界，结合效率估算单谐振窄带模型下的相对带宽，并复核半波振子的辐射电阻。',
                  formulaTex: (dualMode
                    ? 'Q_{\\min}=\\frac{1}{2(ka)^3}+\\frac{1}{ka}'
                    : 'Q_{\\min}=\\frac{1}{(ka)^3}+\\frac{1}{ka}')
                    + ',\\quad \\mathrm{FBW}_{\\max}\\approx \\frac{1}{\\sqrt{2}\\,\\eta_{\\mathrm{rad}} Q_{\\min}}',
                  parameters: [
                    { name: '工作频率', symbolTex: 'f', value: s8.calcFreqMhz.toFixed(2), unit: 'MHz' },
                    { name: '电尺寸', symbolTex: 'ka', value: s8.ka.toFixed(5), unit: '—' },
                    { name: '辐射效率', symbolTex: '\\eta_{\\mathrm{rad}}', value: `${(s8.etaRad * 100).toFixed(0)}%`, unit: '—' },
                    { name: '驻波比上限', symbolTex: '\\mathrm{VSWR}', value: '2.0', unit: '—' },
                  ],
                  metrics: [
                    {
                      name: dualMode ? '双模辐射品质因数下界' : '单模辐射品质因数下界',
                      symbolTex: 'Q_{\\mathrm{Chu}}',
                      value: chuQmin(s8.ka, s8.pol).toFixed(2),
                      unit: '—',
                      status: 'info',
                      note: dualMode ? '电、磁两种最低阶模式的理想组合' : '单一最低阶电模或磁模',
                    },
                    {
                      name: '相对带宽上限估计',
                      symbolTex: '\\mathrm{FBW}_{\\max}',
                      value: reportBandwidth.toFixed(2),
                      unit: '%',
                      status: withinModel ? 'info' : 'warn',
                      note: withinModel ? '单谐振窄带近似，驻波比上限为 2' : '已偏离电小或窄带条件，仅观察公式趋势',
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
                    dualMode: Number(dualMode),
                    ka: s8.ka,
                    etaRad: s8.etaRad,
                    vswrMax: 2.0,
                  },
                  conclusionNotes: [
                    '在电尺寸很小的范围内，若 ka 减半，品质因数下界中的三次反比项就增至八倍。',
                    '欧姆损耗可能让驻波合格的频带变宽。还要测量辐射效率，确认有多少功率真正辐射出去。',
                  ],
                }}
              />
            </More>
          </section>
          <section id="s4-r" className="ch02-sec" data-review="4.9">
            <article className="r2-reading">
              <Title index={9} />
              <p>从一根车顶杆出发，我们用两种办法解释了远处的零读数。一种要看电流元自身，另一种要追踪几路场到达时的相位。试用一次测量把它们区分开。</p>
              <NullTrial />
              <h3>回到车顶，先问哪一个量变了</h3>
              <ReviewLinks />
              <div className="r2-key">
                <strong>给第二根振子也接上馈线</strong>
                <p>保留两根平行振子，间距取四分之一波长。第四章靠感应得到第二路电流。现在给两根振子分别馈电，让右杆电流与左杆等幅、滞后四分之一周期。沿主梁向右看，右杆又恰好少走四分之一波长。两项相位差会相加，还是相消？</p>
                <div className="r2-links"><button type="button" onClick={() => onSelectChapter(5)}>去第五章，分别在左端和右端放一支探针 →</button></div>
              </div>
            </article>
            <More title="比较八种结构，展开全章知识图谱">
              <Ch04KnowledgeGraph onJumpSection={jumpTo} onSelectChapter={onSelectChapter} />
            </More>
          </section>
        </main>
      </div>
    </div>
    </MathProse>
  );
}
