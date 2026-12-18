import { ChapterQuestionMap } from '../publication/ChapterQuestionMap.tsx';
import { StreetProvider, StreetStrip, useStreet } from './ch12/StreetContext.tsx';
import { Walk, Ring, EchoIntro, Direction, CapacityLab, StreetChoice } from './ch12/StreetLessons.tsx';
import { ScatterIntro } from '../components/ch12/ScatterIntro.tsx';
import './ch12/reading.css';
import { scrollToChapterTarget as scrollToEl } from './scrollToChapterTarget.ts';
import { InquiryLesson } from '../components/lesson/InquiryLesson.tsx';
import { ChapterOpening } from '../publication/ChapterOpening.tsx';
import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Cpu, Layers, Moon, Sun, X } from 'lucide-react';
import {
  CH12_DERIVATIONS,
  CH12_MICRO_CHECKS,
  CH12_MISCONCEPTIONS,
  CH12_SECTIONS,
  CH12_WHATIFS,
} from '../data/ch12Data.ts';
import {
  E2E_PRESETS,
  PDP_PRESETS,
  areaCoverageProb,
  avgFadeDurationS,
  bodyBlockageKnifeEdge,
  bpskAwgn,
  bpskMrc,
  bpskRayleigh,
  coherenceTimeS,
  computeDelayStats,
  cost231PathLoss,
  evaluateMmwaveScaling,
  evaluateRisLink,
  fadeMarginDb,
  hataPathLoss,
  levelCrossingRate,
  maxDopplerHz,
  rayleighPowerCdfDb,
  ricianPowerCdfDb,
  risQuantLossDb,
  runE2ELink,
  shadowMarginDb,
  snrForTargetBerDb,
  tr38901PathLoss,
  type QuadrantId,
} from '../kernel/channel/index.ts';
import { Formula } from '../components/Formula.tsx';
import { MathProse } from '../components/RichText.tsx';
import { DerivationTheater } from '../components/DerivationTheater.tsx';
import { GateCard, MicroCheckGroup, MisconceptionCard, WhatIfStrip } from '../components/PedagogyCards.tsx';
import {
  Ch12WaterfallDrawer,
  DEFAULT_CH12_WATERFALL,
  type Ch12WaterfallSlots,
} from '../components/ch12/Ch12WaterfallDrawer.tsx';
import { clearLinkBudgetSlot, loadGlobalLinkBudget, publishLinkBudgetSlot } from '../utils/globalLinkBudgetBus.ts';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import { S1PathLossShadow, type S1ExternalPreset } from '../components/ch12/S1PathLossShadow.tsx';
import { S2RandomPhasorFading, type S2ExternalPreset } from '../components/ch12/S2RandomPhasorFading.tsx';
import { S3PdpFreqSynth, type S3ExternalPreset } from '../components/ch12/S3PdpFreqSynth.tsx';
import { S4DopplerOscilloscope } from '../components/ch12/S4DopplerOscilloscope.tsx';
import { S5ChannelQuadrants } from '../components/ch12/S5ChannelQuadrants.tsx';
import { S6AntiFadingToolbox } from '../components/ch12/S6AntiFadingToolbox.tsx';
import { S7MmWaveRis } from '../components/ch12/S7MmWaveRis.tsx';
import { S8EndToEndDesigner } from '../components/ch12/S8EndToEndDesigner.tsx';
import { IsacTradeoffSandbox } from '../components/IsacTradeoffSandbox.tsx';
import type { IsacResult } from '../kernel/frontier6g/isacTradeoff.ts';
import { isacReport } from '../utils/linkLabReports.ts';
import { LabExportToolbar } from '../components/LabExportToolbar.tsx';
import { AntennaShowcasePlate } from '../components/AntennaShowcasePlate.tsx';
import { Ch12Workshop } from '../components/ch12/Ch12Workshop.tsx';
import { Ch12FullBookReview, type SupportedChapter } from '../components/ch12/Ch12FullBookReview.tsx';

const STORAGE_KEY = 'em_ch12_progress_v1';

interface SavedProgress {
  completedChecks: string[];
  passedDerivs: string[];
  passedGates: string[];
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
      };
    }
  } catch {
    // ignore storage errors
  }
  return { completedChecks: [], passedDerivs: [], passedGates: [] };
}

interface Chapter12Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectChapter: (ch: SupportedChapter) => void;
}

interface BenchmarkRow {
  id: string;
  name: string;
  expected: string;
  actual: string;
  pass: boolean;
}

function computeCh12Benchmarks(): BenchmarkRow[] {
  const rows: BenchmarkRow[] = [];

  // G-01: Hata 900 MHz urban 1 km = 126.40 dB; COST-231 1800 MHz metro 2 km = 149.80 dB
  const h900 = hataPathLoss(900e6, 30, 1.5, 1000, 'urban').lossDb;
  const c1800 = cost231PathLoss(1800e6, 30, 1.5, 2000, 3).lossDb;
  rows.push({
    id: 'G-01',
    name: 'Hata 900 MHz 城区 (1 km) & COST-231 1800 MHz 大城市 (2 km)',
    expected: '126.40 / 149.80 dB',
    actual: `${h900.toFixed(2)} / ${c1800.toFixed(2)} dB`,
    pass: Math.abs(h900 - 126.4) <= 0.1 && Math.abs(c1800 - 149.8) <= 0.1,
  });

  // G-02: 3GPP UMa 3.5 GHz 200 m LOS 89.50 / NLOS 114.35
  const umaL = tr38901PathLoss({ scenario: 'UMa', los: true, fcGhz: 3.5, d2DM: 200 }).plDb;
  const umaN = tr38901PathLoss({ scenario: 'UMa', los: false, fcGhz: 3.5, d2DM: 200 }).plDb;
  rows.push({
    id: 'G-02',
    name: '3GPP UMa 3.5 GHz (200 m) 视距 / 非视距',
    expected: '89.50 / 114.35 dB',
    actual: `${umaL.toFixed(2)} / ${umaN.toFixed(2)} dB`,
    pass: Math.abs(umaL - 89.5) <= 0.1 && Math.abs(umaN - 114.35) <= 0.1,
  });

  // G-03: 3GPP UMi 28 GHz 200 m LOS 109.66 / NLOS 134.45
  const umiL = tr38901PathLoss({ scenario: 'UMi', los: true, fcGhz: 28, d2DM: 200 }).plDb;
  const umiN = tr38901PathLoss({ scenario: 'UMi', los: false, fcGhz: 28, d2DM: 200 }).plDb;
  rows.push({
    id: 'G-03',
    name: '3GPP UMi 28 GHz (200 m) 视距 / 非视距',
    expected: '109.66 / 134.45 dB',
    actual: `${umiL.toFixed(2)} / ${umiN.toFixed(2)} dB`,
    pass: Math.abs(umiL - 109.66) <= 0.1 && Math.abs(umiN - 134.45) <= 0.1,
  });

  // G-04: Shadow margin sigma=8, 90% = 10.25 dB; Area coverage n=3.5 -> 96.6%
  const sh90 = shadowMarginDb(8, 0.9);
  const area90 = areaCoverageProb(8, 3.5, 0.9) * 100;
  rows.push({
    id: 'G-04',
    name: '阴影余量 (σ=8, 90% 边缘) 与面积覆盖率 (n_L=3.5)',
    expected: '10.25 dB / 96.6%',
    actual: `${sh90.toFixed(2)} dB / ${area90.toFixed(1)}%`,
    pass: Math.abs(sh90 - 10.25) <= 0.05 && Math.abs(area90 - 96.6) <= 0.2,
  });

  // G-05: Rayleigh power CDF at -10 dB = 9.52%, -20 dB = 0.995%
  const r10 = rayleighPowerCdfDb(-10) * 100;
  const r20 = rayleighPowerCdfDb(-20) * 100;
  rows.push({
    id: 'G-05',
    name: '瑞利“十倍律” (−10 dB / −20 dB 概率)',
    expected: '9.52% / 0.995%',
    actual: `${r10.toFixed(2)}% / ${r20.toFixed(3)}%`,
    pass: Math.abs(r10 - 9.516) <= 0.05 && Math.abs(r20 - 0.995) <= 0.02,
  });

  // G-06: Rician K=6 dB & 10 dB 1% fade margin = 11.6 / 6.2 dB; -10 dB CDF = 1.6%
  const ricM6 = fadeMarginDb(0.01, 6);
  const ricM10 = fadeMarginDb(0.01, 10);
  const ricCdf6 = ricianPowerCdfDb(-10, 6) * 100;
  rows.push({
    id: 'G-06',
    name: '莱斯 1% 中断余量 (K=6 / 10 dB) & K=6 (−10 dB 概率)',
    expected: '11.6 / 6.2 dB (1.6%)',
    actual: `${ricM6.toFixed(1)} / ${ricM10.toFixed(1)} dB (${ricCdf6.toFixed(2)}%)`,
    pass: Math.abs(ricM6 - 11.6) <= 0.15 && Math.abs(ricM10 - 6.2) <= 0.15 && Math.abs(ricCdf6 - 1.6) <= 0.15,
  });

  // G-07: PDP EPA 43 ns / EVA 357 ns / ETU 991 ns
  const sEpa = computeDelayStats(PDP_PRESETS.EPA.taps).rmsDelayNs;
  const sEva = computeDelayStats(PDP_PRESETS.EVA.taps).rmsDelayNs;
  const sEtu = computeDelayStats(PDP_PRESETS.ETU.taps).rmsDelayNs;
  rows.push({
    id: 'G-07',
    name: '3GPP 标准抽头 σ_τ (EPA / EVA / ETU)',
    expected: '43 / 357 / 991 ns',
    actual: `${sEpa.toFixed(0)} / ${sEva.toFixed(0)} / ${sEtu.toFixed(0)} ns`,
    pass: Math.abs(sEpa - 43) <= 2 && Math.abs(sEva - 357) <= 3 && Math.abs(sEtu - 991) <= 5,
  });

  // G-08: Doppler HSR 350 km/h @ 3.5 GHz -> 1135.0 Hz, Tc=0.373 ms
  const fmHsr = maxDopplerHz(350, 3.5e9);
  const tcHsrMs = coherenceTimeS(fmHsr, 'geom') * 1000;
  rows.push({
    id: 'G-08',
    name: '高铁 350 km/h @ 3.5 GHz 多普勒 f_m 与相干时间 T_c',
    expected: '1135.0 Hz / 0.373 ms',
    actual: `${fmHsr.toFixed(1)} Hz / ${tcHsrMs.toFixed(3)} ms`,
    pass: Math.abs(fmHsr - 1135.0) <= 1.0 && Math.abs(tcHsrMs - 0.373) <= 0.005,
  });

  // G-09: LCR & AFD at fm=100 Hz, -10 dB -> 71.7 /s, 1.33 ms
  const rho10 = Math.pow(10, -0.5);
  const lcr10 = levelCrossingRate(100, rho10);
  const afd10Ms = avgFadeDurationS(100, rho10) * 1000;
  rows.push({
    id: 'G-09',
    name: '瑞利 LCR / AFD (f_m=100 Hz, −10 dB)',
    expected: '71.7 /s · 1.33 ms',
    actual: `${lcr10.toFixed(1)} /s · ${afd10Ms.toFixed(2)} ms`,
    pass: Math.abs(lcr10 - 71.7) <= 0.5 && Math.abs(afd10Ms - 1.33) <= 0.03,
  });

  // G-10: BER=1e-3 required SNR: AWGN 6.79 / Ray 24.0 / MRC2 11.1 / MRC4 4.0 dB
  const sAwgn = snrForTargetBerDb({ targetBer: 1e-3, curve: 'awgn' });
  const sRay = snrForTargetBerDb({ targetBer: 1e-3, curve: 'rayleigh' });
  const sMrc2 = snrForTargetBerDb({ targetBer: 1e-3, curve: 'mrc', L: 2 });
  const sMrc4 = snrForTargetBerDb({ targetBer: 1e-3, curve: 'mrc', L: 4 });
  void bpskAwgn;
  void bpskRayleigh;
  void bpskMrc;
  rows.push({
    id: 'G-10',
    name: 'BPSK BER=10⁻³ 所需 SNR (AWGN / 瑞利 / MRC2 / MRC4)',
    expected: '6.8 / 24.0 / 11.1 / 4.0 dB',
    actual: `${sAwgn.toFixed(1)} / ${sRay.toFixed(1)} / ${sMrc2.toFixed(1)} / ${sMrc4.toFixed(1)} dB`,
    pass:
      Math.abs(sAwgn - 6.79) <= 0.1 &&
      Math.abs(sRay - 23.98) <= 0.1 &&
      Math.abs(sMrc2 - 11.11) <= 0.1 &&
      Math.abs(sMrc4 - 4.01) <= 0.1,
  });

  // G-11: mmWave 10x10 cm both-fixed 3.5 GHz vs 28 GHz (delta = -18.06 dB) & Body blockage 28 GHz (17.12 dB)
  const m35 = evaluateMmwaveScaling({ freqGhz: 3.5, distM: 100, mode: 'both_fixed', apertureAreaM2: 0.01 });
  const m28 = evaluateMmwaveScaling({ freqGhz: 28, distM: 100, mode: 'both_fixed', apertureAreaM2: 0.01 });
  const body28 = bodyBlockageKnifeEdge(28, 95, 5, 0.25);
  rows.push({
    id: 'G-11',
    name: '等口径 3.5→28 GHz 净损耗差 & 28 GHz 人体单刀刃绕射',
    expected: '−18.06 dB / 17.12 dB',
    actual: `${(m28.netLossDb - m35.netLossDb).toFixed(2)} dB / ${body28.lossDb.toFixed(2)} dB`,
    pass: Math.abs(m28.netLossDb - m35.netLossDb + 18.06) <= 0.1 && Math.abs(body28.lossDb - 17.12) <= 0.15,
  });

  // G-12: RIS 28 GHz d1=20, d2=50: break-even N=5337, 1-bit=3.92 dB, 2-bit=0.91 dB
  const ris = evaluateRisLink({ freqGhz: 28, d1M: 20, d2M: 50, nElements: 256 });
  const q1 = risQuantLossDb(1);
  const q2 = risQuantLossDb(2);
  rows.push({
    id: 'G-12',
    name: 'RIS 28 GHz 平衡单元 N_be (A=r₁²) 与 1/2-bit 量化损耗',
    expected: '5337 元 · 3.92 / 0.91 dB',
    actual: `${Math.round(ris.breakEvenN)} 元 · ${q1.toFixed(2)} / ${q2.toFixed(2)} dB`,
    pass: Math.abs(ris.breakEvenN - 5337) <= 15 && Math.abs(q1 - 3.92) <= 0.05 && Math.abs(q2 - 0.91) <= 0.05,
  });

  // G-13: W1 28 GHz LOS SNR_edge = +28.25 dB, NLOS SNR_edge = -1.43 dB
  const w1L = runE2ELink(E2E_PRESETS.w1_mmwave_los);
  const w1N = runE2ELink(E2E_PRESETS.w1_mmwave_nlos);
  rows.push({
    id: 'G-13',
    name: 'W1 28 GHz 街道热点 (200 m) 视距 / 非视距边缘 SNR',
    expected: '+28.25 / −1.44 dB',
    actual: `${w1L.snrEdgeDb >= 0 ? '+' : ''}${w1L.snrEdgeDb.toFixed(2)} / ${w1N.snrEdgeDb.toFixed(2)} dB`,
    pass: Math.abs(w1L.snrEdgeDb - 28.25) <= 0.2 && Math.abs(w1N.snrEdgeDb + 1.44) <= 0.2,
  });

  // G-14: W3 LEO D2C 550 km 2 GHz 30 deg -> outdoor SNR +18.5 dB, indoor (-20 dB) -1.5 dB
  const w3Out = runE2ELink(E2E_PRESETS.w3_leo_d2c);
  const w3In = runE2ELink({ ...E2E_PRESETS.w3_leo_d2c, indoorPenLossDb: 20 });
  rows.push({
    id: 'G-14',
    name: 'W3 卫星直连手机 (550 km, 30°) 室外 / 室内 SNR',
    expected: '+18.50 / −1.50 dB',
    actual: `+${w3Out.snrEdgeDb.toFixed(2)} / ${w3In.snrEdgeDb.toFixed(2)} dB`,
    pass: Math.abs(w3Out.snrEdgeDb - 18.5) <= 0.3 && Math.abs(w3In.snrEdgeDb + 1.5) <= 0.3,
  });

  return rows;
}

function StreetHero() {
  const { street, update } = useStreet();
  const [speed, setSpeed] = useState(30);
  return (
    <>
      <ChapterHeroStage
        stageId="ch12"
        controlledParam={speed}
        onParamChange={(v) => {
          setSpeed(v);
          update({ speedKmh: v });
        }}
      />
      <p className="st12-follow">
        章首为 3.5 GHz 街景示意。调节车速会同步到街段实验，当前街段为 {street.speedKmh}{' '}
        km/h。反射路径用于辨认遮挡和绕行，实际反射面尺寸与增益在 12.6 核算。
      </p>
    </>
  );
}

export function Chapter12({ theme, onToggleTheme, onSelectChapter }: Chapter12Props) {
  const [progress, setProgress] = useState<SavedProgress>(() => loadProgress());
  const [activeSec, setActiveSec] = useState<string>('s12-0');
  const [kernelOpen, setKernelOpen] = useState(false);
  const [waterfallOpen, setWaterfallOpen] = useState(false);
  const [isacLive, setIsacLive] = useState<IsacResult | null>(null);
  const [workshopPlan, setWorkshopPlan] = useState<import('../kernel/channel/e2e.ts').E2EConfig | null>(null);
  const [presets, setPresets] = useState<Record<string, Record<string, unknown>>>({});
  const [previousSlots] = useState<Ch12WaterfallSlots>(() => {
    const bus = loadGlobalLinkBudget();
    const base: Ch12WaterfallSlots = { ...DEFAULT_CH12_WATERFALL };
    if (bus.ground) {
      base.groundSlot = {
        lossDb: Math.max(0, -bus.ground.deltaDb),
        label: `${bus.ground.label} (Ch9 前章记录)`,
        source: `${bus.ground.source} · 跨章总线`,
        lit: false,
      };
    }
    if (bus.atmo) {
      base.atmoSlot = {
        lossDb: bus.atmo.totalLossDb,
        label: `${bus.atmo.label} (Ch10 前章记录)`,
        source: `${bus.atmo.source} · 跨章总线`,
        lit: false,
      };
    }
    if (bus.iono) {
      base.ionoSlot = {
        lossDb: bus.iono.lossDb,
        label: `${bus.iono.label} (${bus.iono.freqMhz.toFixed(1)} MHz)`,
        source: bus.iono.source,
        lit: false,
      };
    }
    if (bus.fading) {
      if (bus.fading.shadowLossDb > 0) {
        base.fadingShadow = {
          lossDb: bus.fading.shadowLossDb,
          label: '阴影余量（上次记录）', from: '上次记录',
          source: bus.fading.source,
          lit: true,
        };
      }
      if (bus.fading.smallLossDb > 0) {
        base.fadingSmall = {
          lossDb: bus.fading.smallLossDb,
          label: '多径/分集余量（上次记录）', from: '上次记录',
          source: bus.fading.source,
          lit: true,
        };
      }
    }
    return base;
  });
  const [waterfallSlots, setWaterfallSlots] = useState<Ch12WaterfallSlots>(() => ({
    ...DEFAULT_CH12_WATERFALL,
    fadingShadow: previousSlots.fadingShadow,
    fadingSmall: previousSlots.fadingSmall,
  }));

  useEffect(() => {
    const lit = waterfallSlots.fadingShadow.lit || waterfallSlots.fadingSmall.lit;
    if (!lit) return;
    const shadowLossDb = waterfallSlots.fadingShadow.lit ? waterfallSlots.fadingShadow.lossDb : 0;
    const smallLossDb = waterfallSlots.fadingSmall.lit ? waterfallSlots.fadingSmall.lossDb : 0;
    publishLinkBudgetSlot('fading', {
      shadowLossDb,
      smallLossDb,
      totalLossDb: shadowLossDb + smallLossDb,
      label: [
        waterfallSlots.fadingShadow.lit ? waterfallSlots.fadingShadow.label : '',
        waterfallSlots.fadingSmall.lit ? waterfallSlots.fadingSmall.label : '',
      ]
        .filter(Boolean)
        .join(' + '),
      source: waterfallSlots.fadingSmall.lit
        ? waterfallSlots.fadingSmall.source
        : waterfallSlots.fadingShadow.source,
      updatedAt: new Date().toISOString(),
    });
  }, [waterfallSlots.fadingShadow, waterfallSlots.fadingSmall]);

  // External preset channels for S1, S2, S3
  const [s1Preset, setS1Preset] = useState<S1ExternalPreset | null>(null);
  const [s2Preset, setS2Preset] = useState<S2ExternalPreset | null>(null);
  const [s3Preset, setS3Preset] = useState<S3ExternalPreset | null>(null);

  // Cross-sandbox sync: S3 -> S5, S4 -> S5, S5 -> S6
  const [syncedRmsNs, setSyncedRmsNs] = useState<number>(991);
  const [syncedFmHz, setSyncedFmHz] = useState<number>(194.4);
  const [activeQuadrant, setActiveQuadrant] = useState<QuadrantId>('selective_slow');
  const [activeDivAvail, setActiveDivAvail] = useState<Array<'space' | 'frequency' | 'time' | 'polarization'>>([
    'space',
    'polarization',
    'frequency',
  ]);

  const benchmarks = useMemo(() => (kernelOpen ? computeCh12Benchmarks() : []), [kernelOpen]);
  const passCount = benchmarks.filter((b) => b.pass).length;

  // Persist progress
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore
    }
  }, [progress]);

  // Scrollspy for left rail
  useEffect(() => {
    const ids = CH12_SECTIONS.map((s) => s.id);
    const els = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => Boolean(el));
    if (els.length === 0) return;

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveSec(visible[0].target.id);
        }
      },
      { rootMargin: '-18% 0px -65% 0px', threshold: 0.01 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const markCheck = useCallback((id: string, ok: boolean) => {
    if (!ok) return;
    setProgress((p) =>
      p.completedChecks.includes(id) ? p : { ...p, completedChecks: [...p.completedChecks, id] },
    );
  }, []);

  const markDeriv = useCallback((id: string) => {
    setProgress((p) => (p.passedDerivs.includes(id) ? p : { ...p, passedDerivs: [...p.passedDerivs, id] }));
  }, []);

  const markGate = useCallback((id: string) => {
    setProgress((p) => (p.passedGates.includes(id) ? p : { ...p, passedGates: [...p.passedGates, id] }));
  }, []);

  const handleSyncSandbox = useCallback(
    (sandboxId: string, preset: Record<string, unknown>, shouldScroll = true) => {
      const nonce = Date.now();
      if (sandboxId === 'S1') {
        setS1Preset({ ...(preset as S1ExternalPreset), nonce });
        if (shouldScroll) scrollToEl('sandbox-S1');
      } else if (sandboxId === 'S2') {
        setS2Preset({ ...(preset as S2ExternalPreset), nonce });
        if (shouldScroll) scrollToEl('sandbox-S2');
      } else if (sandboxId === 'S3') {
        setS3Preset({ ...(preset as S3ExternalPreset), nonce });
        if (shouldScroll) scrollToEl('sandbox-S3');
      } else {
        setPresets((prev) => ({ ...prev, [sandboxId]: { ...preset, nonce } }));
        if (shouldScroll) scrollToEl('sandbox-' + sandboxId);
      }
    },
    [],
  );

  const handleQuadrantChange = useCallback(
    (q: QuadrantId, divAvail: Array<'space' | 'frequency' | 'time' | 'polarization'>) => {
      setActiveQuadrant(q);
      setActiveDivAvail(divAvail);
    },
    [],
  );

  const completedMap = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const id of progress.completedChecks) map[id] = true;
    return map;
  }, [progress.completedChecks]);

  const fadingLit = waterfallSlots.fadingShadow.lit || waterfallSlots.fadingSmall.lit;
  const activeSecIdx = CH12_SECTIONS.findIndex((s) => s.id === activeSec);

  const passG1 = useCallback(() => markGate('G1'), [markGate]);
  const passG2 = useCallback(() => markGate('G2'), [markGate]);
  const passG3 = useCallback(() => markGate('G3'), [markGate]);
  const proof = (key: keyof typeof CH12_DERIVATIONS) => (
    <DerivationTheater
      fullReading
      spec={CH12_DERIVATIONS[key]}
      onSyncSandbox={handleSyncSandbox}
      onCheckpointPass={markDeriv}
    />
  );
  const checks = (section: string) => (
    <MicroCheckGroup
      section={section}
      checks={CH12_MICRO_CHECKS[section]}
      completedIds={completedMap}
      onComplete={markCheck}
    />
  );
  const cases = (ids: (keyof typeof CH12_MISCONCEPTIONS)[]) => (
    <div className="st12-grid">
      {ids.map((k) => (
        <MisconceptionCard key={k} item={CH12_MISCONCEPTIONS[k]} onTryPreset={handleSyncSandbox} />
      ))}
    </div>
  );
  const review = (ids: (keyof typeof CH12_MISCONCEPTIONS)[]) => (
    <details className="st12-fold">
      <summary>换条件复核两个判断</summary>
      {cases(ids)}
    </details>
  );
  const notebook = (lesson: React.ReactNode, title: string, ids: (keyof typeof CH12_MISCONCEPTIONS)[]) => (
    <details className="st12-fold">
      <summary>探究笔记 · {title}</summary>
      {lesson}
      {cases(ids)}
    </details>
  );

  return (
    <MathProse>
      <StreetProvider>
        <div className="page-shell chapter-twelve">
          {/* Topbar */}
          <header className="topbar">
            <div className="brand" style={{ cursor: 'pointer' }} onClick={() => scrollToEl('s12-0')}>
              <span className="brand-dot" />
              <span className="brand-title">天线与电波传播</span>
              <span className="brand-sub">第 12 章 · 移动无线信道</span>
            </div>

            <ChapterNavControl currentChapter={12} />

            <div className="top-actions">
              <button
                type="button"
                className={`ibtn sm ${fadingLit ? 'pri' : ''}`}
                onClick={() => setWaterfallOpen(true)}
                title="全书三槽位链路预算瀑布图"
              >
                <Layers size={14} />
                <span>{fadingLit ? '已写入预算' : '链路预算'}</span>
              </button>
              <button
                type="button"
                className="ibtn sm"
                onClick={() => setKernelOpen(true)}
                title="查看第 12 章标准数值基准校验 (G-01..G-14)"
              >
                <Cpu size={14} />
                <span className="num">
                  {benchmarks.length > 0 ? `${passCount}/${benchmarks.length}` : '基准校验'}
                </span>
              </button>
              <button
                type="button"
                className="ibtn sm"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? '切换浅色模式' : '切换深色模式'}
              >
                {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              </button>
            </div>
          </header>

          {/* Unified Left Causal-Chain Tick Rail */}
          <nav className="rail" aria-label="第 12 章因果导轨">
            {CH12_SECTIONS.map((s, idx) => {
              const isOn = activeSec === s.id;
              const isDone = idx < activeSecIdx;
              return (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  data-l={s.lane ?? 'large'}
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

          {/* Hero Section 12.0 */}
          <section className="hero-ch01" id="s12-0">
            <div className="hero-inner">
              <ChapterOpening chapter={12} />
              <StreetHero />
            </div>
          </section>

          {/* Main Content Column */}
          <main className="main-col">
            <div className="st12-copy">
              <p>
                上一章，同一片电离层起伏漂过 6 km，速度翻倍，最暗处提前到达。现在回到第九章那条街。把基站和楼房固定，让手机随车移动。信号没有经过电离层，为什么还会有深谷？
              </p>
              <p>
                从章首街景里找出直达、墙面反射和被楼角挡住的路线。对两条已知路径，可以像 9.4
                那样逐一算出路程。可明天多停一辆车，哪怕路程只变几厘米，预测的低谷也可能移位。
              </p>
              <p>
                <strong>给这条街设计网络，你愿意承诺什么？</strong>{' '}
                先看整条街有多少位置收得到，再数信号每秒跌破门限几次、一次停留多久。最后要给街角的用户承诺一个速率。站址和手机天线都不能随意更换，这份承诺能兑现吗？
              </p>
              <p>
                到 S1 上方的“同一街段”，展开“切换多径与移动探针”就能选点并保存。从 S2 到 S6，你可以在不同图里追踪这一街段，用“交换”对照两次读数。独立算例会另作标记。S1、S7 和 S8 各有自己的设计条件，按需读入街道参数。
              </p>
            </div>

            <ChapterQuestionMap chapter={12} />

            <section id="s12-1" className="sec-block">
              <div className="st12-copy">
                <h2 className="st12-title">
                  <span>12.1</span>离基站一样远，接收功率为什么不同？
                </h2>
                <p>
                  第三章的自由空间公式里，收发天线保持全向、极化对准，距离相同就会读到相同的功率。在地图上以基站为圆心画一圈，隔一栋楼的两个位置，还能用这条规律预测吗？
                </p>
                <p className="st12-step">
                  在空地上交替点“楼后 0°”和“路口 45°”。再点“放回楼房”，重走这两点。保持距离和发射功率不动，两次读数差多少？
                </p>
              </div>
              <Walk />
              <div className="st12-copy">
                <h3>先决定把尺子放多大</h3>
                <p>
                  空地上两次读数相同，放回楼房后相差约 15.8 dB。实地每隔几厘米测一次，还会遇到多径相消的尖谷。先把附近几个波长内的
                  <strong>线性功率</strong>
                  平均，再换算为分贝。沿街比较这些局部平均值，整片街区持续偏低的现象就容易看出来了。
                </p>
                <p>
                  距离每翻一倍，自由空间中损耗增加约 6 dB。如果实测斜率更大，用指数 <Formula tex="n_L" />{' '}
                  描述环境。在各个距离上拟合损耗的中值，剩下的地点差异记作阴影项。
                </p>
                <div className="st12-key">
                  <Formula tex="L(d)=L(d_0)+10n_L\lg(d/d_0)+X_\sigma" />
                </div>
                <p>
                  把很多地点的分贝残差近似成标准差为 <Formula tex="\sigma_s" />{' '}
                  的零均值高斯变量。按中值正好够用，边缘只有一半地点达标。希望更多地点达标，就要为偏大的损耗留余量。下面同时算边缘和整个小区的覆盖概率。
                </p>
              </div>
              {proof('D1')}
              <p className="st12-copy">
                在 S1 点“读取街道距离与载频”。初始街道为 3.5 GHz、200 m，比较城市宏小区的视距和非视距中值。两者之差和刚才的 15.8 dB 一样吗？再点“Hata 城区 · 3.5 GHz”。即使把距离取在 1 km，为什么仍有越界告警？
              </p>
              <StreetStrip id="S1" />
              <S1PathLossShadow
                externalPreset={s1Preset}
                onGateG1Pass={passG1}
                onWriteShadowMargin={(marginDb, label, source) =>
                  setWaterfallSlots((prev) => ({
                    ...prev,
                    fadingShadow: { lossDb: marginDb, label, source, lit: true, from: 'S1' },
                  }))
                }
              />
              <div className="st12-copy">
                <p>
                  初始条件下，两个模型的损耗中值差约 24.84 dB。它们比较两类环境，圆周上那两个点只代表一处模拟街景。Hata 城区模型的频率上限低于 3.5 GHz，不能拿越界虚线定站距。读回街道，固定 σ = 8 dB，把边缘目标从 90% 提到 99%。阴影余量从 10.25 dB 升至 18.61 dB，这 8.36 dB 从哪里找？
                </p>
              </div>
              <StreetChoice
                ask="发射功率已到上限。按刚才的对数距离模型，在哪种街区把半径减半，就能补回 8.36 dB？"
                options={[
                  ['只在指数为 2 的街区', '指数为 2 时，只省下 20 lg 2 ≈ 6.02 dB。写出距离翻倍时的损耗增量，看看斜率更陡会省多少。'],
                  ['只在指数为 3.5 的街区', '够了。指数为 3.5 时省下 35 lg 2 ≈ 10.54 dB，比缺口多约 2.18 dB。代价是单站覆盖面积约缩至四分之一。'],
                  ['两处都够', '把半径减半只确定了距离比。损耗变化还要乘当地的指数，较缓的那条曲线只能省下约 6 dB。'],
                ]}
              />
              <GateCard
                id="G1"
                statusChips={[{ label: '越界检查与覆盖余量', ok: progress.passedGates.includes('G1') }]}
                title="在适用范围内核算覆盖"
                task="先在 S1 查 Hata 城区 3.5 GHz 的越界告警，再读回街道参数。保留模拟散点，选“σ = 8 dB · 边缘 90%”，点“阴影余量写入瀑布图”。"
                passed={progress.passedGates.includes('G1')}
                hintText="模型越界后，不用它外推损耗。阴影余量另由标准差和目标分位数决定。"
                passMessage="你核对了模型的适用频段，也把边缘覆盖要求换算成了分贝余量。"
              />
              {notebook(<InquiryLesson id="12.1" />, '距离翻倍时，两种环境的损耗各增多少？', ['M1'])}
              {checks('12.1')}
            </section>

            <section id="s12-2" className="sec-block">
              <div className="st12-copy">
                <h2 className="st12-title">
                  <span>12.2</span>每条路都有信号，加起来怎么会听不见？
                </h2>
                <p>
                  在下面的街景里找到基站与手机，再找一块能把电波送回手机的墙面。此刻手机屏幕上的读数很低。你会先怀疑每一路都变弱了，还是几路波到达时恰好彼此抵消？
                </p>
              </div>
              <AntennaShowcasePlate antennaId="prop-urban-multipath" />
              <div className="st12-copy">
                <h3>从两路相向的波开始</h3>
                <p className="st12-step">
                  让两路波在起点同相。朝其中一方走四分之一波长，先猜两根箭头各转多少。到了低谷，再从侧面加一路。原来的零点还在吗？
                </p>
              </div>
              <ScatterIntro />
              <div className="st12-copy">
                <p>
                  朝一方走 x，前方的路程缩短 x，后方的路程增加 x。两路相对路程改变
                  2x。所以在这组等幅相向的平面波里，3.5 GHz 时从峰到谷只需约 2.14 cm，再走 2.14 cm
                  又回到峰。换成斜着来的波，必须先把位移投影到来波方向。
                </p>
                <h3>能算出一个低谷，为什么还要研究概率？</h3>
                <p>
                  第五章里，我们主动调节阵列的相位来控制叠加。现在接收端只能看到叠加的结果。假设附近一小段街区里各路强度变化很慢，位置变化主要改变相位。把每支箭头拆成水平、竖直两个分量，就能分开求和。
                </p>
                <div className="st12-key">
                  <Formula tex="h=\sum_k a_ke^{j\phi_k}=X+jY,\quad R=|h|" />
                </div>
                <p>
                  若散射路径足够多，各相位近似独立、均匀分布，也没有哪一路独占大部分功率，正负投影在平均意义下相互抵消。中心极限定理使
                  X、Y 近似成为两个独立的零均值高斯量，方差均为 <Formula tex="\sigma^2" />
                  。一组相位给出复平面上的一个点。接收机读到的包络，是从原点到这个点的<strong>距离</strong>。
                </p>
              </div>
              <Ring />
              <div className="st12-copy">
                <p>
                  在半径 r 附近，同样厚度 dr 的环带面积约为 <Formula tex="2\pi r\,dr" />
                  。把这个面积乘以环上每单位面积的概率密度，就得到包络落在这段范围内的概率。这一步产生了瑞利密度中最容易漏掉的因子
                  r。
                </p>
                <div className="st12-key">
                  <Formula tex="p_R(r)=\frac{r}{\sigma^2}e^{-r^2/(2\sigma^2)},\quad r\geq 0" />
                </div>
                <h3>移走挡住基站的车，哪一点会变？</h3>
                <p>
                  先把八路散射相量首尾相接，再给合成结果加<strong>一次</strong>稳定的直达相量。若把直达方向作为实轴正向，点云中心就从原点移到 A。
                  在散射场的两个正交分量近似独立、服从同方差的零均值高斯分布时，从原点量到各点的长度近似服从<strong>莱斯分布</strong>。用 <Formula tex="K=A^2/(2\sigma^2)" />{' '}
                  比较直达功率和平均散射功率。K 的线性值为 0 才对应无直达，0 dB 表示两部分等强。实验把两组总平均功率都归一到 1，便于比较各自低于平均功率 10 dB 的概率。
                </p>
              </div>
              {proof('D2')}
              <div className="st12-copy">
                <p className="st12-step">
                  在 S2 选“8 路散射”，看第一个样本落在哪里。点“单步”再添一个，猜猜“继续采样”后端点会聚在哪里。选 −10 dB 门限，点“取满样本”，再点“记录无直射”。保持这组散射路径，点“恢复直射”，把 K 从 10 dB 调到 6 dB。红圈里的点还会那么多吗？
                </p>
              </div>
              <StreetStrip id="S2" />
              <S2RandomPhasorFading
                externalPreset={s2Preset}
                onGateG2Pass={passG2}
                onWriteFadeMargin={(marginDb, label, source) =>
                  setWaterfallSlots((prev) => ({
                    ...prev,
                    fadingSmall: { lossDb: marginDb, label, source, lit: true, from: 'S2' },
                  }))
                }
              />
              <div className="st12-copy">
                <p>
                  要复查同一组数据，点“独立复测 · 8 路 #12”。取满 2000 次，记录无直射，再恢复直射并选 6 dB。低于 −10 dB 的样本从 181 个减到 32 个。
                  无直射时样本占 9.05%，瑞利模型给出约 9.52%。若把中断目标定在 1%，按瑞利模型要留约 20 dB 余量，K = 6 dB 时按莱斯模型约需 11.6
                  dB。写入预算的是模型估计值。
                </p>
                <p>
                  洗牌统计比较许多种可能的相位组合。要知道一次低谷持续多久，还得像 12.4 那样，按实际顺序走过这些位置，记下车速。先把手机停在谷底，试试另一种脱困办法。
                </p>
              </div>
              <StreetChoice
                ask="若稳定直达功率降到总平均功率的一半，该用哪一个设置复测？"
                options={[
                  ['K = 0 dB', '对。另一半是平均散射功率，两者之比为 1。点“0 dB”，点云仍有偏移，再点“遮挡直射”看中心移到哪里。'],
                  ['K = −3 dB', '−3 dB 是直达功率与总功率的比值。K 用散射功率作分母。若 K 为 −3 dB，直达只占总功率约三分之一。'],
                  ['无直射', '无直射时稳定分量为零。此处仍有一半功率来自直达波，点云中心应离开原点。'],
                ]}
              />
              <GateCard
                id="G2"
                statusChips={[{ label: '直达波前后对照', ok: progress.passedGates.includes('G2') }]}
                title="恢复直达波，能省下多少余量？"
                task="选“8 路散射”，点“记录无直射”。再点“恢复直射”，让 K 至少为 6 dB，比较 1% 中断余量，最后写入瀑布图。"
                passed={progress.passedGates.includes('G2')}
                hintText="比较时保持散射部分不变。先看两次读数各自以什么功率为参照。"
                passMessage="你用同一组散射路径比较了直达波对深衰落概率的影响。"
              />
              {notebook(<InquiryLesson id="12.2" />, '回放同一段记录，门限改变后有多少点没过线？', ['M2', 'M3'])}
              {checks('12.2')}
            </section>

            <section id="s12-3" className="sec-block">
              <div className="st12-copy">
                <h2 className="st12-title">
                  <span>12.3</span>手机停在原地，换个频率能走出低谷吗？
                </h2>
                <p>
                  第十一章的导航接收机用码的到达时刻测距。先把色散和噪声放在一旁，假设每条路径只改变信号的强弱和到达时刻。整段信号推迟
                  1 μs，与又收到一份晚到 1 μs 的副本，会在频谱上留下相同痕迹吗？
                </p>
              </div>
              <EchoIntro onApply={() => setS3Preset({ follow: true, nonce: Date.now() })} />
              <div className="st12-copy">
                <h3>回波的时间差，怎样变成频率轴上的间隔？</h3>
                <p>
                  将中心频率处的相位记入复系数 <Formula tex="a_k" />
                  。频率再偏移 <Formula tex="\Delta f" />
                  ，迟到 <Formula tex="\tau_k" /> 的副本就多落后 <Formula tex="2\pi\Delta f\tau_k" />
                  。这与第六章的口径积分很像，那时改变角度使各处的场相对转动，这里改变频率使各路回波相对转动。
                </p>
                <div className="st12-key">
                  <Formula tex="H(\Delta f)=\sum_k a_k e^{-j2\pi \Delta f\tau_k}" />
                </div>
                <p>
                  两路在中心频率等幅同相，时差 1 μs。在 0.5 MHz 频偏处相差半圈，1 MHz
                  处又转回同相。多条路径的凹口通常不再等间距。于是我们把按时延排列的平均功率称为
                  <strong>功率时延分布</strong>，用功率加权的标准差 σ<sub>τ</sub> 描述回波散开的程度。
                </p>
                <p>
                  信号占据的频带内，信道变化有多大？用相关性仍足够高的频率间隔衡量，称为相干带宽。常用估计{' '}
                  <Formula tex="B_c\approx 1/(5\sigma_\tau)" /> 方便判断量级，具体值还取决于回波分布和相关门限。
                </p>
              </div>
              {proof('D3')}
              <p className="st12-copy">
                在 S3 点“复位独立两径例 · 2 MHz”。由中心移到 +0.5 MHz，再移到 +1 MHz。哪一点相消？点“第二路场幅取第一路一半”，在同样三个位置重测。原来的零点还在吗？
              </p>
              <StreetStrip id="S3" />
              <S3PdpFreqSynth
                externalPreset={s3Preset}
                onGateG3Pass={passG3}
                onDelaySpreadChange={setSyncedRmsNs}
              />
              <div className="st12-copy">
                <p>
                  第二路减弱后，+0.5 MHz 处两路仍然反相，功率却回到各径功率和的 20%，约为 −6.99 dB。若问题出在前一个符号的回波，改频率就能避开吗？OFDM
                  把宽带信号分给许多窄子载波。发射功率加倍，前一符号的拖尾和本符号一起增强。试着在符号前补上一段自身尾部的副本，接收时舍去这段循环前缀。定时正确、信道在一个符号内变化很慢时，足够长的前缀能隔开相邻符号。代价是这段时间不能传新数据，频谱上的深凹口也仍在。
                </p>
              </div>
              <GateCard
                id="G3"
                statusChips={[{ label: '两种保护时间对照', ok: progress.passedGates.includes('G3') }]}
                title="让最后一份显著回波落进保护时间"
                task="复位独立两径例。打开“时域 ISI”，先试 120 kHz，再试 60 kHz 子载波间隔。比较循环前缀与 1 μs 的最大超额时延。"
                passed={progress.passedGates.includes('G3')}
                hintText="判断符号间干扰时要看最后一条显著回波。均方根时延扩展描述整体分布，不能代替它。"
                passMessage="你在同一个频率选择性信道里比较了两种前缀长度。"
              />
              <StreetChoice
                ask="将第二路改到 1500 ns。沿用本台前缀比例，下列哪一档间隔最大且仍能容纳这条回波？"
                options={[
                  ['120 kHz', '间隔增大意味着符号时间缩短。本台前缀约 0.59 μs，连先前的 1 μs 都容不下。'],
                  ['60 kHz', '前缀约 1.17 μs，能挡住原来 1 μs 的拖尾。看图中阴影右端，新的回波还超出约 0.33 μs。'],
                  ['30 kHz', '可以。前缀约 2.34 μs，还余 0.84 μs。不过符号也变长了。手机一旦开动，还要查这段时间内信道会变多少。'],
                ]}
              />
              {notebook(<InquiryLesson id="12.3" />, '对照两份回波的凹口间隔', ['M5', 'M7'])}
              {checks('12.3')}
            </section>

            <section id="s12-4" className="sec-block">
              <div className="st12-copy">
                <h2 className="st12-title">
                  <span>12.4</span>车速加倍，信号就一定更差吗？
                </h2>
                <p>
                  在 11.6
                  里，接收机不动，漂移的电离层结构让强度随时间变化。这里换过来，街道和散射体暂时不动，让接收机穿过同一排深谷。猜一猜，低谷会变深，还是更快过去？
                </p>
                <h3>一条来波只有一个频移</h3>
              </div>
              <Direction />
              <div className="st12-copy">
                <p>
                  把从接收机指向来波源的方向与车速的夹角记为 α。一秒内沿这个方向靠近 <Formula tex="v\cos\alpha" />{' '}
                  米。每靠近一个波长，多遇到一个周期，所以这一支的多普勒频移为
                </p>
                <div className="st12-key">
                  <Formula tex="f_{D,k}=(v/\lambda)\cos\alpha_k" />
                </div>
                <p>
                  一路纯正弦即使有频移，包络也可以不变。多路从不同方向到来，相量旋转的速度各不相同，合成长度才会随时间变化。将各路功率按频移排列，得到多普勒谱。各个方位来波均匀时，为什么频谱两侧偏高？
                </p>
              </div>
              {proof('D4')}
              <div className="st12-copy">
                <h3>同一段路开两次</h3>
                <p className="st12-step">
                  先在下图把 30 km/h 改成 60
                  km/h。找到标出的同一个低谷，再把横坐标从时间换成地点。两次行驶的记录能否重合？
                </p>
              </div>
              <InquiryLesson id="12.4" />
              <p className="st12-copy">
                在 S4 点“复现街道算例 · 3.5 GHz”，将共享街道设为 16 路散射、门限 −10 dB、车速 30 km/h。记下走完 64λ 的时间和下穿次数，再点“60 km/h”。用次数除以时间，核对样本每秒下穿几次。
              </p>
              <StreetStrip id="S4" />
              <S4DopplerOscilloscope externalPreset={presets.S4} onDopplerChange={setSyncedFmHz} />
              <div className="st12-copy">
                <p>
                  3.5 GHz 时，64λ 约为 5.48 m。车速翻倍，经过这段路的时间从约 0.658 s 缩到 0.329 s。下穿总次数没变，每秒次数就翻倍了。换用理想各向均匀散射的瑞利模型，车速从 30 增到 60
                  km/h，每秒平均下穿约从 69.8 次升至 139.6 次，每次平均约从 1.36 ms 缩短到 0.68
                  ms。相乘后，低于门限的时间仍占约
                  9.52%。一次短暂越线是否会让通话中断，还取决于接收机跟踪、编码和重传。
                </p>

                <h3>同一条街，对每种信号都算变化快吗？</h3>
                <p>
                  将 12.2 的相量、12.3
                  的时延和刚才的多普勒频移合在一起。以街道原点和中心频率为参考，短距离内近似认为每条路径的幅度、方向和超额时延不变，令
                  x = vt。
                </p>
                <div className="st12-key">
                  <Formula tex="H(t,\Delta f)=\sum_k a_ke^{j\phi_k}e^{j2\pi f_{D,k}t}e^{-j2\pi\Delta f\tau_k}" />
                </div>
                <p>
                  这里 <Formula tex="a_k" /> 取实幅度，初相单列为 <Formula tex="\phi_k" />
                  。在一个点看相量之和就是 S2。固定时刻扫频，得到 S3。固定频率看时间，得到 S4。S5
                  把它们摊在同一张图上。各径单独的功率之和作为共同的 0 dB。
                </p>
                <details className="st12-fold">
                  <summary>展开详细推导 · 为什么时间项和频率项的符号相反？</summary>
                  <p>
                    令发射相量按 <Formula tex="e^{j2\pi ft}" /> 旋转。第 k 路初始长度为 <Formula tex="\ell_k" />
                    ，随接收机靠近缩短为 <Formula tex="\ell_k-vt\cos\alpha_k" />
                    。传播造成的相位是负的波数乘路程，故缩短路径会增加相位。
                  </p>
                  <Formula
                    display
                    tex="\begin{aligned}-2\pi(f_c+\Delta f)\frac{\ell_k-vt\cos\alpha_k}c\\=-2\pi f_c\ell_k/c+2\pi f_{D,k}t\\-2\pi\Delta f\ell_k/c+2\pi\Delta f\,vt\cos\alpha_k/c\end{aligned}"
                  />
                  <p>
                    第一项和反射相移并入初相。去掉公共传播时延后，第三项只剩各路的超额时延。若相对带宽小、观察时间短，最后一项累积的相位远小于
                    1 rad，就可忽略。大带宽或长时间运动时需要更新各路的实际时延。
                  </p>
                </details>
                <p className="st12-step">
                  在 S5 点“同步 S3、S4 · 共享街道”，再点“找到图中最低采样点”。以 −10 dB 为界。若探针低于门限，固定频偏向右看，多久后第一个采样点回到门限或以上？固定时刻向上看，频率要升高多少？图边仍未回升，就注明窗口内无法判定。再比较整个信号和一个子载波各占多宽，一个符号有多长。
                </p>
              </div>
              <StreetStrip id="S5" />
              <S5ChannelQuadrants
                externalPreset={presets.S5}
                syncedRmsDelayNs={syncedRmsNs}
                syncedFmHz={syncedFmHz}
                onQuadrantChange={handleQuadrantChange}
              />
              <div className="st12-copy">
                <p>
                  用带宽与相干带宽比较，判断不同频率是否经历相近的增益。用符号持续时间与相干时间比较，判断一个符号内的信道能否看作不变。接近分界时，回到热图检查实际变化。若想在 S8 复测这处低谷，可将此点存为全章对照，原对照会被替换。
                </p>
                <h3>第二副天线能接住第一副错过的信号吗？</h3>
                <p>
                  第八章用多天线传送独立数据。现在把任务换成接好同一份消息。如果两路总在同一时刻衰落，换一路也难有改善。先看两路的深谷是不是重叠，再决定怎么合并。
                </p>
                <p>
                  选择合并只取较强一路。等增益合并先对齐相位，给各路同样的权重。若噪声独立且等功率，最大比合并还按各路的幅度加权，让较可信的观测贡献更多。
                </p>
              </div>
              {proof('D5')}
              <p className="st12-copy">
                在 S6 选“相向两路 · 天线重合”，点“让 A 落到谷底”。A 保持原位，天线间距依次选 0.25λ 和
                0.5λ。看 B 在同一时刻的读数，再数 321 个位置里两路同时低于门限的有几处。固定总平均信噪比，只换合并方法，能改变同时衰落的地点吗？
              </p>
              <StreetStrip id="S6" />
              <S6AntiFadingToolbox
                externalPreset={presets.S6}
                activeQuadrant={activeQuadrant}
                activeDiversityAvailable={activeDivAvail}
                onWriteToBudget={({ lossDb, label, source }) =>
                  setWaterfallSlots((prev) => ({ ...prev, fadingSmall: { lossDb, label, source, lit: true, from: 'S6' } }))
                }
              />
              <div className="st12-copy">
                <p>
                  在这对等幅、相向的来波中，天线移动 λ/4，两路的相对相位就改变 π，B 正好从谷底移到峰顶。移动 λ/2，相对相位又回到原值。来波角度换了，最合适的间距也会变。手机空间受限时，还可以换极化或方向图，再实测两支路的相关性、效率和功率。
                </p>
              </div>
              <StreetChoice
                ask="仍让 A 陷在零点，B 有信号。两路噪声独立且等强，哪种合并会比直接用 B 损失约 3 dB？"
                options={[
                  ['选择合并', '选择合并只接入较强的 B，A 的噪声不会跟进来。试试给两路同样权重。'],
                  ['等增益合并', '正是这一种。A 在零点只贡献噪声，B 的信号功率不变，两路噪声功率相加，信噪比减半。'],
                  ['最大比合并', '理想信道估计下，A 在零点的权重也为零，合并结果与只用 B 一样。试着把 A 稍微挪离零点再比较。'],
                ]}
              />
              {review(['M6', 'M4'])}
              {checks('12.4')}
            </section>

            <section id="s12-5" className="sec-block">
              <div className="st12-copy">
                <h2 className="st12-title">
                  <span>12.5</span>功率增加五倍，速率也能增加五倍吗？
                </h2>
                <p>
                  街角的信号终于能稳定接收了。现在用户希望下载速度再快一些。频带不变时，把线性信噪比从 3 提高到
                  15，单位时间最多能传多少信息？
                </p>
              </div>
              <InquiryLesson id="12.5" />
              <div className="st12-copy">
                <p>
                  理想白高斯噪声信道的香农容量是 <Formula tex="C=B\log_2(1+S/N)" />
                  。每赫兹从 2 增到 4
                  bit/s，付出五倍信号功率只换来两倍容量。于是我们想到加宽频带。别忘了第三章，带宽增大时，噪声也跟着进入接收机。
                </p>
                <div className="st12-key">
                  <Formula tex="C=B\log_2\left(1+\frac{P_r}{N_0 B}\right)" />
                </div>
                <details className="st12-fold">
                  <summary>展开详细推导 · 带宽趋于无穷，容量为什么会有上限？</summary>
                  <p>
                    带内接收功率为 <Formula tex="P_r" />
                    ，等效输入噪声功率谱密度 <Formula tex="N_0=kT_0F" />
                    ，其中 F 取线性噪声系数。对白噪声积分得 <Formula tex="N=N_0B" />
                    。在相同总接收功率下，带宽加倍，信噪比减半。
                  </p>
                  <p>
                    为分清乘在外面的 B 与对数里的 B，令 <Formula tex="u=P_r/(N_0B)" />
                    。把以 2 为底的对数换成自然对数，再把 B 改写为 <Formula tex="P_r/(N_0u)" />。
                  </p>
                  <Formula display tex="C=\frac{P_r}{N_0\ln 2}\frac{\ln(1+u)}{u}" />
                  <p>
                    带宽趋于无穷时，u 趋近 0。由 <Formula tex="\ln(1+u)=u-u^2/2+\cdots" />
                    ，最后一个比值趋近 1。因此上限是 <Formula tex="P_r/(N_0\ln 2)" />
                    。若固定信噪比，需要随带宽增加接收功率，此时容量才按带宽成比例增加。
                  </p>
                </details>
              </div>
              <p className="st12-copy">
                点“复位容量实验”，从 −84 dBm、20 MHz 出发。保持“固定接收功率”，只点“40 MHz”。容量离翻倍还差多少？保持 40 MHz 改选“固定信噪比”，检查多出来的速率要花多少接收功率。做下题前点“核对下题”，回到固定接收功率。
              </p>
              <CapacityLab />
              <StreetChoice
                ask="把接收功率固定在 −84 dBm，噪声系数为 7 dB。要在这条理想平坦信道上传 300 Mbit/s，买更多带宽能达标吗？"
                options={[
                  ['400 MHz 已够', '点“核对下题”，确认 400 MHz 时接收功率仍是 −84 dBm。噪声增大后，理想容量只有约 234 Mbit/s。'],
                  ['再增加带宽即可', '点“核对下题”，看固定功率曲线上的橙色虚线。带宽趋于无穷时仍只有约 288 Mbit/s，继续添频带无法补齐缺口。'],
                  ['还要增加功率或降低噪声', '是的。极限由接收功率与噪声谱密度之比决定。点“核对下题”，保持 400 MHz，把接收功率调到 −82 dBm，检查新容量。'],
                ]}
              />
              <div className="st12-copy">
                <p>
                  在实际系统里，控制信息、导频、重传和保护时间都要占用资源。容量给出理想上限，评估用户能收到多少数据还要扣掉这些开销。
                </p>
                <h3>同一副阵列还要测距，功率怎么分？</h3>
                <p>
                  基站要向车辆传数据，也要从反射回波估计距离。通信只走一程，单站感知要去而复返。固定天线、目标散射截面和其他条件，距离翻倍，单程自由空间接收功率下降约
                  6 dB，回波功率下降约 12 dB。
                </p>
                <details className="st12-fold">
                  <summary>展开详细推导 · 从回波时延精度到距离精度</summary>
                  <p>
                    矩形平谱以中心频率为原点。把频偏平方按归一化谱密度积分，得到{' '}
                    <Formula tex="B_{\rm rms}^2=B^{-1}\int_{-B/2}^{B/2} f^2 df=B^2/12" />。
                  </p>
                  <p>
                    对已知波形、白高斯噪声下的无偏时延估计，采用实验的能量信噪比约定，时延的费舍尔信息为{' '}
                    <Formula tex="8\pi^2 B_{\rm rms}^2\,\mathrm{SNR}_{echo}" />
                    。频率越高的分量对微小移时越敏感。用信息量的倒数作方差下界，再取平方根。
                  </p>
                  <p>
                    回波时延 <Formula tex="\tau=2R/c" />
                    ，所以距离标准差的下界是时延标准差下界乘 c/2。
                  </p>
                  <Formula display tex="\sigma_R\ge\frac{c}{4\pi B_{\rm rms}\sqrt{2\,\mathrm{SNR}_{echo}}}" />
                  <p>这是给定模型下的估计精度界。多目标分辨率和实际测距误差还受波形、同步和杂波影响。</p>
                </details>
                <p className="st12-step">
                  在通感一体化实验中点“恢复 28 GHz 基准”。只把“通信功率配比”从 50% 调到 80%，看通信速率和测距误差下界各变了多少。若要求测距标准差不超过 0.15 cm，哪一档已不可能满足？
                </p>
              </div>
              <IsacTradeoffSandbox onResultChange={setIsacLive} />
              {isacLive && <LabExportToolbar report={isacReport(isacLive)} />}
              <p className="st12-copy">基准下，速率由约 4.65 增至 4.92 Gbit/s，测距标准差下界从约 0.11 升至 0.17 cm。80% 这一档可以排除。50% 这一档还要实测，下界低于指标并不保证做得到。</p>
              {checks('12.5')}
            </section>

            <section id="ris-lab" className="sec-block">
              <div className="st12-copy">
                <h2 className="st12-title">
                  <span>12.6</span>能把原来挡路的墙，变成一条可控的路径吗？
                </h2>
                <p>
                  为了获得更宽的频带，我们把目光移向毫米波。先看图版，找出负责调节相位的小单元。注意区分有馈电结构的超表面天线与这里依靠入射波照明的无源反射面。
                </p>
              </div>
              <AntennaShowcasePlate antennaId="ris-metasurface" />
              <div className="st12-copy">
                <p>
                  从 3.5 GHz 升到 28 GHz，频率变为 8 倍。若固定两端增益，Friis 公式中的波长平方会带来约 18 dB
                  损失。若固定两端有效口径，代入 <Formula tex="G=4\pi A_e/\lambda^2" />
                  ，会得到相反的趋势。前提是两端都能对准且位于远区。
                </p>
                <p>
                  当人体挡住窄波束，可以试着让一面墙把波送到手机。记得第五章逐单元配相吗？先比较所有单元一起偏转和各自偏转的效果。
                </p>
              </div>
              <InquiryLesson id="12.6" />
              <div className="st12-copy">
                <p>
                  反射面先从基站截获能量，再把它集中到手机方向。设等效照明面积为 A，两段距离为{' '}
                  <Formula tex="d_1,d_2" />
                  。在理想远场、均匀照明、无耗、相位对准的模型中，两段的扩散损耗都要算进去。
                </p>
                <div className="st12-key">
                  <Formula tex="\frac{P_r}{P_t G_t G_r}=\left(\frac{A}{4\pi d_1d_2}\right)^2" />
                </div>
              </div>
              {proof('D6')}
              <p className="st12-copy">
                在 S7 第一幅图点“复位频段比较”，由“双端全向”切到“双端定口径”，看损耗差何时变号。第二幅图点“恢复街角”，再点“逐元对准手机”。不改移相器，点“只移动手机到 30°”，八个箭头还指向同一方向吗？
              </p>
              <StreetStrip id="S7" />
              <S7MmWaveRis
                externalPreset={presets.S7}
                onWriteAtmoToBudget={({ lossDb, label, source }) =>
                  setWaterfallSlots((prev) => ({ ...prev, atmoSlot: { lossDb, label, source, lit: true } }))
                }
              />
              <div className="st12-copy">
                <p>
                  八路原本同相，手机移到 30° 后恰好相消。再点一次“逐元对准手机”，看反射支路能否回到 100%。可是，值得装吗？第三幅图点“恢复远场例”，改用 28 GHz、1024 单元、两段距离 20 m 和 50 m。直达路畅通时，理想反射支路弱约 14.34 dB。只给直达路加 25 dB 遮挡，反射支路反而强约 10.66 dB。
                </p>
                <p>
                  这 10.66 dB 是两条路径的功率差。要决定是否安装，还得从中扣除面板损耗，复核入射角、实际遮挡、对准和远场条件。若总面积固定，只把网格切得更细，截获功率不会跟着翻倍。
                </p>
              </div>
              <StreetChoice
                ask="回到理想八单元面板。八路等幅同相，若仅一个单元的相位反了 180°，单看反射支路，功率还剩多少？"
                options={[
                  ['56.25%', '七个正向分量和一个反向分量相加，场幅为原来的 6/8，功率比是它的平方。恢复街角，逐元对准，再点“只将第 2 个单元反相”复测。'],
                  ['75%', '6/8 是合成场幅之比。面板仍在相干叠加，读功率前还需平方。'],
                  ['约 77%', '这是一个单元完全不工作的结果，即 (7/8)²。反相单元还会抵消另一个正向分量。'],
                ]}
              />
              {review(['M8', 'M9'])}
              {checks('12.6')}
            </section>

            <section id="end-to-end" className="sec-block">
              <div className="st12-copy">
                <h2 className="st12-title">
                  <span>12.7</span>拐过街角，还能达到 1 Gbit/s 吗？
                </h2>
                <p>
                  给一条街道设计 28 GHz 热点。基站到用户 200 m，可用带宽 400 MHz，要求小区边缘 90%
                  的位置能达到 1 Gbit/s。若拐角后信号太弱，把接收带宽减半，信噪比改善了，速率一定会改善吗？
                </p>
              </div>
              <InquiryLesson id="12.7" />
              <div className="st12-copy">
                <h3>先从目标速率倒着算</h3>
                <p>
                  理想情况下，每赫兹至少要送 2.5 bit/s。由容量公式反解，所需信噪比至少为{' '}
                  <Formula tex="2^{2.5}-1" />
                  ，约 6.68 dB。再从天线端正着算，检查信号过了街角以后还剩多少。
                </p>
                <details className="st12-fold">
                  <summary>展开详细推导 · 如何从功率预算走到边缘速率？</summary>
                  <p>
                    把发射功率和两个方向上的实际增益相加，扣掉馈线、极化以及路径的中值损耗。增益与损耗用
                    dB，绝对功率用 dBm。若经验模型已包含距离扩散，不再叠加一份自由空间损耗。
                  </p>
                  <Formula display tex="P_{r,50}=P_t+G_t+G_r-L_{50}-L_{\rm extra}" />
                  <p>
                    取噪声系数 7 dB，带宽用 Hz。带内噪声约为{' '}
                    <Formula tex="-174+10\lg(400\times10^6)+7=-80.98\ \mathrm{dBm}" />
                    。用 12.1 的边缘分位数扣除一次阴影余量，得到目标覆盖水平下的信噪比。
                  </p>
                  <Formula display tex="\mathrm{SNR}_{edge,dB}=P_{r,50}-M_{\rm shadow}-N" />
                  <p>
                    容量公式内必须使用线性信噪比。把 <Formula tex="C\ge R" /> 两边除以 B，再以 2 为底取指数，得{' '}
                    <Formula tex="\mathrm{SNR}\ge 2^{R/B}-1" />
                    。因此，非视距方案若只有 −1.44 dB，理想情况下还差约 8.12 dB。
                  </p>
                  <p>
                    若要预算特定小尺度中断率，需另选合适的衰落模型。按多径样本逐点复测时，不能再把同一深谷作为固定余量扣一次。边缘地点达标率与一个用户的时间可靠性要分别说明。
                  </p>
                </details>
                <p className="st12-step">
                  点“转入街角”，把这次结果“留作对照”。先试“带宽减半”，再试“扩大发射阵列”“接收也扩阵”和“站距减半”。各按钮都从 400 MHz、64 发、4 收、200 m 的街角方案重新出发，改动不累加。
                </p>
              </div>
              <StreetStrip id="S8" />
              <S8EndToEndDesigner
                externalPreset={presets.S8}
                onSendToWorkshop={setWorkshopPlan}
                currentBudget={waterfallSlots}
                onSyncWaterfall={(slots) => {
                  if (!slots.fadingShadow.lit && !slots.fadingSmall.lit) clearLinkBudgetSlot('fading');
                  setWaterfallSlots(slots);
                  setWaterfallOpen(true);
                }}
              />
              <div className="st12-copy">
                <p>
                  带宽减半，边缘信噪比从 −1.44 升到 1.57 dB，速率反倒从约 312 降到 257 Mbit/s。回到 400 MHz，发射阵列扩到 256 元，速率约为 782 Mbit/s。接收端也扩到 8 元，才到约 1.10 Gbit/s。手机不能扩阵时，把距离减到 100 m，原阵列也能达到约 1.29 Gbit/s。按相似覆盖形状估算，同样面积需要约四倍站点。
                </p>
              </div>
              <StreetChoice
                ask="站址、总发射功率和手机的 4 个接收单元都已固定，最多用 256 个发射单元。这三种改动足以支持原承诺吗？"
                options={[
                  ['把接收带宽减半即可', '带宽减半只多约 3 dB 信噪比。要在 200 MHz 上传 1 Gbit/s，门限却升到约 14.91 dB。'],
                  ['用 256 发、8 收', '这套方案的理想上限越过门限，却要求手机多装 4 个接收单元，违反终端约束。'],
                  ['现有方案不足，需要重新协商', '判断成立。若允许增设站点，复核 100 m 的实测覆盖。若站址不能变，就要重新商定速率或另找可用路径。'],
                ]}
              />
              <p className="st12-copy">
                若已把 S5 的低谷存作对照，点“交换”调回低谷，再点“采用街道设计”。这次目标改为 50 Mbit/s。先区分探针处的瞬时速率和整套方案的边缘预算，再点“同步全书瀑布图”，记下边缘信噪比。关掉抽屉，点“送到综合设计工坊”，到工坊再点“采用 S8 方案”。对照载频、阵元数与目标速率，确认两处算的是同一条链路。
              </p>
              {checks('12.7')}
              <details className="st12-fold">
                <summary>换一个条件，重新检查原来的方案</summary>
                <WhatIfStrip items={CH12_WHATIFS} onApply={handleSyncSandbox} />
              </details>
            </section>
            <Ch12Workshop incomingPlan={workshopPlan} />
            {/* ==================== 12.R Full-Book Review ==================== */}
            <Ch12FullBookReview
              waterfallSlots={waterfallSlots}
              onSelectChapter={onSelectChapter}
              onJumpTo={scrollToEl}
            />
          </main>

          {/* Waterfall Drawer */}
          <Ch12WaterfallDrawer
            previousSlots={previousSlots}
            open={waterfallOpen}
            onClose={() => setWaterfallOpen(false)}
            slots={waterfallSlots}
            onReset={() => {
              clearLinkBudgetSlot('fading');
              setWaterfallSlots({ ...DEFAULT_CH12_WATERFALL });
            }}
            onJumpTo={scrollToEl}
          />

          {/* Live Kernel Benchmarks Drawer (G-01..G-14) */}
          {kernelOpen && (
            <div className="drawer-backdrop" onClick={() => setKernelOpen(false)}>
              <aside
                className="drawer-panel"
                style={{ width: 'min(580px, 95vw)' }}
                onClick={(e) => e.stopPropagation()}
                aria-label="第 12 章标准数值基准校验"
              >
                <div className="drawer-head">
                  <div>
                    <div
                      style={{
                        fontSize: '0.72rem',
                        fontFamily: 'var(--font-mono)',
                        color: 'var(--c-ok)',
                        fontWeight: 700,
                      }}
                    >
                      LIVE KERNEL BENCHMARKS · APPENDIX A (G-01 ~ G-14)
                    </div>
                    <h3 style={{ margin: '2px 0 0', fontSize: '1.05rem' }}>
                      第 12 章标准数值基准实时校验：{passCount} / {benchmarks.length}{' '}
                      {passCount === benchmarks.length ? '全部通过' : '请复核未通过项'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setKernelOpen(false)}
                    aria-label="关闭基准抽屉"
                  >
                    <X size={16} />
                  </button>
                </div>
                <div className="drawer-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--c-ink-2)' }}>
                    下方 14 项数值全部在浏览器端直接调用内置移动信道双精度物理计算内核（并复用第 9、10、11
                    章传播计算模块）实时求得。
                  </p>
                  {benchmarks.map((b) => (
                    <div
                      key={b.id}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        border: `1px solid ${b.pass ? 'var(--c-line)' : 'var(--c-warn)'}`,
                        background: 'var(--c-surface-2)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.79rem', fontWeight: 600 }}>
                          <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--c-beam)', marginRight: 6 }}>
                            {b.id}
                          </span>
                          {b.name}
                        </div>
                        <div
                          style={{
                            fontSize: '0.72rem',
                            fontFamily: 'var(--font-mono)',
                            color: 'var(--c-ink-3)',
                            marginTop: 2,
                          }}
                        >
                          基准: {b.expected} ｜ 实算: <strong>{b.actual}</strong>
                        </div>
                      </div>
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          color: b.pass ? 'var(--c-ok)' : 'var(--c-warn)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          flexShrink: 0,
                        }}
                      >
                        <CheckCircle2 size={13} /> {b.pass ? 'PASS' : 'FAIL'}
                      </span>
                    </div>
                  ))}
                </div>
              </aside>
            </div>
          )}
        </div>
      </StreetProvider>
    </MathProse>
  );
}
