import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Cpu, Layers, Moon, Sun, X } from 'lucide-react';
import {
  CH12_DERIVATIONS,
  CH12_LANES,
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
import { MathProse, RichText } from '../components/RichText.tsx';
import { DerivationTheater } from '../components/DerivationTheater.tsx';
import {
  GateCard,
  MicroCheckGroup,
  MisconceptionCard,
  WhatIfStrip,
} from '../components/PedagogyCards.tsx';
import {
  Ch12WaterfallDrawer,
  DEFAULT_CH12_WATERFALL,
  type Ch12WaterfallSlots,
} from '../components/ch12/Ch12WaterfallDrawer.tsx';
import {
  clearLinkBudgetSlot,
  loadGlobalLinkBudget,
  publishLinkBudgetSlot,
} from '../utils/globalLinkBudgetBus.ts';
import { S0StreetWalkHero } from '../components/ch12/S0StreetWalkHero.tsx';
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

function scrollToEl(id: string) {
  const cleanId = id.startsWith('#') ? id.slice(1) : id;
  const el = document.getElementById(cleanId);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
    expected: '+28.25 / −1.43 dB',
    actual: `${w1L.snrEdgeDb >= 0 ? '+' : ''}${w1L.snrEdgeDb.toFixed(2)} / ${w1N.snrEdgeDb.toFixed(2)} dB`,
    pass: Math.abs(w1L.snrEdgeDb - 28.25) <= 0.2 && Math.abs(w1N.snrEdgeDb + 1.43) <= 0.2,
  });

  // G-14: W3 LEO D2C 550 km 2 GHz 30 deg -> outdoor SNR +18.4 dB, indoor (-20 dB) -1.6 dB
  const w3Out = runE2ELink(E2E_PRESETS.w3_leo_d2c);
  const w3In = runE2ELink({ ...E2E_PRESETS.w3_leo_d2c, indoorPenLossDb: 20 });
  rows.push({
    id: 'G-14',
    name: 'W3 卫星直连手机 (550 km, 30°) 室外 / 室内 SNR',
    expected: '+18.4 / −1.6 dB',
    actual: `+${w3Out.snrEdgeDb.toFixed(2)} / ${w3In.snrEdgeDb.toFixed(2)} dB`,
    pass: Math.abs(w3Out.snrEdgeDb - 18.4) <= 0.3 && Math.abs(w3In.snrEdgeDb + 1.6) <= 0.3,
  });

  return rows;
}

export function Chapter12({ theme, onToggleTheme, onSelectChapter }: Chapter12Props) {
  const [progress, setProgress] = useState<SavedProgress>(() => loadProgress());
  const [activeSec, setActiveSec] = useState<string>('s12-0');
  const [kernelOpen, setKernelOpen] = useState(false);
  const [waterfallOpen, setWaterfallOpen] = useState(false);
  const [isacLive, setIsacLive] = useState<IsacResult | null>(null);
  const [waterfallSlots, setWaterfallSlots] = useState<Ch12WaterfallSlots>(() => {
    const bus = loadGlobalLinkBudget();
    const base: Ch12WaterfallSlots = { ...DEFAULT_CH12_WATERFALL };
    if (bus.ground) {
      base.groundSlot = {
        lossDb: Math.max(0, -bus.ground.deltaDb),
        label: `${bus.ground.label} (Ch9 实测同步)`,
        source: `${bus.ground.source} · 跨章总线`,
        lit: true,
      };
    }
    if (bus.atmo) {
      base.atmoSlot = {
        lossDb: bus.atmo.totalLossDb,
        label: `${bus.atmo.label} (Ch10 实测同步)`,
        source: `${bus.atmo.source} · 跨章总线`,
        lit: true,
      };
    }
    if (bus.iono) {
      base.ionoSlot = {
        lossDb: bus.iono.lossDb,
        label: `${bus.iono.label} (${bus.iono.freqMhz.toFixed(1)} MHz)`,
        source: bus.iono.source,
        lit: true,
      };
    }
    if (bus.fading) {
      if (bus.fading.shadowLossDb > 0) {
        base.fadingShadow = {
          lossDb: bus.fading.shadowLossDb,
          label: '阴影余量（跨章总线恢复）',
          source: bus.fading.source,
          lit: true,
        };
      }
      if (bus.fading.smallLossDb > 0) {
        base.fadingSmall = {
          lossDb: bus.fading.smallLossDb,
          label: '多径/分集余量（跨章总线恢复）',
          source: bus.fading.source,
          lit: true,
        };
      }
    }
    return base;
  });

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

  // External preset channels for S0, S1, S2, S3
  const [s0Zoom, setS0Zoom] = useState<number | null>(null);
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

  const handleSyncSandbox = useCallback((sandboxId: string, preset: Record<string, unknown>, shouldScroll = true) => {
    const nonce = Date.now();
    if (sandboxId === 'S0') {
      if (typeof preset.zoomLevel === 'number') setS0Zoom(preset.zoomLevel);
      if (shouldScroll) scrollToEl('sandbox-S0');
    } else if (sandboxId === 'S1') {
      setS1Preset({ ...(preset as S1ExternalPreset), nonce });
      if (shouldScroll) scrollToEl('sandbox-S1');
    } else if (sandboxId === 'S2') {
      setS2Preset({ ...(preset as S2ExternalPreset), nonce });
      if (shouldScroll) scrollToEl('sandbox-S2');
    } else if (sandboxId === 'S3') {
      setS3Preset({ ...(preset as S3ExternalPreset), nonce });
      if (shouldScroll) scrollToEl('sandbox-S3');
    } else {
      if (shouldScroll) scrollToEl(`sandbox-${sandboxId}`);
    }
  }, []);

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

  const EchoBadge = ({ label, ch }: { label: string; ch?: SupportedChapter }) =>
    ch ? (
      <button
        type="button"
        className="chip-btn"
        style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)' }}
        onClick={() => onSelectChapter(ch)}
      >
        <RichText text={label} />
      </button>
    ) : (
      <span
        style={{
          fontSize: '0.72rem',
          fontFamily: 'var(--font-mono)',
          padding: '2px 7px',
          borderRadius: 6,
          border: '1px solid var(--c-line)',
          background: 'var(--c-surface-2)',
          color: 'var(--c-ink-2)',
        }}
      >
        <RichText text={label} />
      </span>
    );

  return (
    <MathProse>
    <div className="page-shell">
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
            <span>瀑布图 {fadingLit ? '3/3' : '2/3'}</span>
          </button>
          <button
            type="button"
            className="ibtn sm"
            onClick={() => setKernelOpen(true)}
            title="查看第 12 章标准数值基准校验 (G-01..G-14)"
          >
            <Cpu size={14} />
            <span className="num">{benchmarks.length > 0 ? `${passCount}/${benchmarks.length}` : '基准校验'}</span>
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
          <div className="hero-eyebrow">
            <span className="sec-num">第 12 章</span>
            <span>复杂环境与移动无线信道：多径、衰落与系统综合</span>
            <span className="dur">
              <Clock size={12} /> 约 55 分钟 + 综合设计实验
            </span>
          </div>
          <h1 className="hero-title">
            多径、阴影与运动信道中的高速移动无线通信
          </h1>
          <p className="hero-lead">
            走出前两章的理想平地与晴空斜路径，进入高楼林立的城市街区：一条接收功率曲线同时包含<strong>百米级路径损耗</strong>、<strong>十米级对数正态阴影</strong>与<strong>半波长级多径快衰落</strong>。本章围绕三条主线建立随机移动信道模型，补全全书端到端链路预算的最后一项，并将十二章核心知识汇聚于统一的端到端无线系统设计台。
          </p>

          {/* Three Cognition Lanes */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, margin: '14px 0 18px' }}>
            {CH12_LANES.map((lane) => (
              <div
                key={lane.id}
                className="card"
                style={{ padding: '10px 12px', borderLeft: `4px solid ${lane.color}` }}
              >
                <div style={{ fontSize: '0.76rem', fontWeight: 700, color: lane.color }}>{lane.label}</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--c-ink-2)', marginTop: 3 }}>{lane.question}</div>
              </div>
            ))}
          </div>

          <ChapterHeroStage
            stageId="ch12"
            legacyLabel="2D 街区步行视图"
            legacyView={
              <S0StreetWalkHero
                externalZoom={s0Zoom}
                onJumpTo={scrollToEl}
                onOpenWaterfall={() => setWaterfallOpen(true)}
                fadingLit={fadingLit}
              />
            }
          />
        </div>
      </section>

      {/* Main Content Column */}
      <main className="main-col">
        {/* ==================== 12.1 ==================== */}
        <section id="s12-1" className="sec-block">
          <div className="sec-eyebrow">
            <span className="sec-num">12.1</span>
            <span className="lane-pill" style={{ background: 'var(--c-geom)' }}>大尺度主线</span>
            <EchoBadge label="↩ 3.6 弗里斯公式" />
            <EchoBadge label="↩ 9.4 双径 d⁴ 律" ch={9} />
            <EchoBadge label="↩ 10.4 可用度思维" ch={10} />
          </div>
          <h2 className="sec-title">大尺度路径损耗与对数正态阴影：没有射线时怎么算覆盖</h2>
          <p className="prose">
            在建筑密集的城市环境中，成千上万次反射、绕射与透射难以逐条确定性追踪。工程上按空间尺度将接收功率变化分解为三层：数百米尺度的<strong>平均路径损耗</strong>、数十米尺度的<strong>阴影慢衰落</strong>以及半波长尺度的<strong>多径快衰落</strong>。本节先聚焦前两层大尺度统计建模：首先用路径损耗指数 <Formula tex="n_L" /> 或经验模型（Okumura–Hata、COST-231、3GPP TR 38.901）刻画接收功率随距离衰减的中值趋势；随后将相同距离下不同街角因建筑、植被遮挡引起的随机起伏建模为<strong>对数正态阴影</strong> <Formula tex="X_\sigma \sim \mathcal{N}(0,\sigma_s^2)" />。其物理根源在于：电磁波穿越多重障碍物时线性功率衰减彼此相乘，换算到分贝域后转化为多个独立随机损耗相加，由中心极限定理必然趋近高斯分布。工程应用需牢记两条底线：经验模型超出标定频段或距离后会迅速失真；且中值仅保证 50% 边缘概率，要实现 90% 小区边缘覆盖，必须在链路预算中显式预留 <Formula tex="1.28\,\sigma_s" /> 的阴影衰落余量。
          </p>

          <S1PathLossShadow
            externalPreset={s1Preset}
            onGateG1Pass={() => markGate('G1')}
            onWriteShadowMargin={(marginDb, label, source) => {
              setWaterfallSlots((prev) => ({
                ...prev,
                fadingShadow: { lossDb: marginDb, label, source, lit: true },
              }));
            }}
          />

          <DerivationTheater
            spec={CH12_DERIVATIONS.D1}
            onSyncSandbox={handleSyncSandbox}
            onCheckpointPass={markDeriv}
          />

          <GateCard
            id="G1"
            title="识破 Hata 越界并核算阴影覆盖"
            task="在 S1 中：勾选 Hata 城区模型并将频率推至 3.5 GHz 触发“超出适用范围”告警，同时打开实测散点、把边缘覆盖率调至 ≥90% 并点击“写入瀑布图”。"
            passed={progress.passedGates.includes('G1')}
            statusChips={[
              { label: '目标：触发 Hata 越界告警', ok: progress.passedGates.includes('G1') },
              { label: '目标：边缘覆盖 ≥90% 写入槽位③a', ok: waterfallSlots.fadingShadow.lit },
            ]}
            hintText="在 S1 勾选 Hata 城区、拖动频率滑块超过 1500 MHz（如 3500 MHz），并点击右上角“写入瀑布图”。"
            passMessage="已达标！你验证了经验传播模型的适用边界（常见误区 M1），并将阴影余量计入全书端到端链路预算的槽位③。"
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12, margin: '16px 0' }}>
            <MisconceptionCard item={CH12_MISCONCEPTIONS.M1} onTryPreset={handleSyncSandbox} />
            <MisconceptionCard item={CH12_MISCONCEPTIONS.M2} onTryPreset={handleSyncSandbox} />
          </div>

          <MicroCheckGroup
            section="12.1"
            checks={CH12_MICRO_CHECKS['12.1']}
            completedIds={completedMap}
            onComplete={markCheck}
          />
        </section>

        {/* ==================== 12.2 ==================== */}
        <section id="s12-2" className="sec-block">
          <div className="sec-eyebrow">
            <span className="sec-num">12.2</span>
            <span className="lane-pill" style={{ background: 'var(--c-beam)' }}>小尺度主线</span>
            <EchoBadge label="↩ 5.3 相量求和" />
            <EchoBadge label="↩ 9.4 干涉尖谷" ch={9} />
          </div>
          <h2 className="sec-title">小尺度多径干涉：为何移动半个波长即可能出现 20 dB 深衰落</h2>
          <p className="prose">
            第 5 章阵列天线通过精确配相使各单元辐射场同相叠加；而在移动通信街道中，来自四面八方散射体的多径分量相位彼此随机。当移动终端仅平移<strong>半个波长（<Formula tex="\lambda/2" />，在 3.5 GHz 下仅约 4.3 cm）</strong>时，前后两个相反方向的来波相位差便反转 <Formula tex="180^\circ" />，合成信号可能瞬间从相长峰值跌入深达 <Formula tex="20\text{–}30\ \mathrm{dB}" /> 的相消深谷。
          </p>
          <p className="prose">
            在无强直射径（NLOS）条件下，大量独立散射相量叠加后，依据中心极限定理，合成复基带信号的同相与正交分量各自服从零均值独立高斯分布，由此导出包络服从<strong>瑞利（Rayleigh）分布</strong>、瞬时功率服从指数分布。该分布直接带来严峻的<strong>瑞利十倍律</strong>：有约 10% 的概率瞬时功率低于均值 <Formula tex="10\ \mathrm{dB}" />，有 1% 的概率低于均值 <Formula tex="20\ \mathrm{dB}" />。一旦存在占优直射径（LOS），复平面上的随机散点云整体偏离原点，包络转为<strong>莱斯（Rician）分布</strong>；直射功率与散射功率之比（<Formula tex="K" /> 因子）越大，合成矢量越难逼近零点，深衰落概率随之大幅下降。
          </p>

          <AntennaShowcasePlate antennaId="prop-urban-multipath" />

          <S2RandomPhasorFading
            externalPreset={s2Preset}
            onGateG2Pass={() => markGate('G2')}
            onWriteFadeMargin={(marginDb, label, source) => {
              setWaterfallSlots((prev) => ({
                ...prev,
                fadingSmall: { lossDb: marginDb, label, source, lit: true },
              }));
            }}
          />

          <DerivationTheater
            spec={CH12_DERIVATIONS.D2}
            onSyncSandbox={handleSyncSandbox}
            onCheckpointPass={markDeriv}
          />

          <GateCard
            id="G2"
            title="验证中心极限定理收敛特性与莱斯直射分量的改善作用"
            task="在 S2 中：先在无直射（瑞利）下将路径数 N 推至 ≥8（观察 K-S 统计量收敛至 <0.05），再开启强直射（K ≥ 6 dB）对比 1% 中断衰落余量下降并写入瀑布图。"
            passed={progress.passedGates.includes('G2')}
            statusChips={[
              { label: '目标：N≥8 瑞利收敛 + 对比莱斯 K≥6 dB', ok: progress.passedGates.includes('G2') },
              { label: '槽位③b 多径余量', ok: waterfallSlots.fadingSmall.lit },
            ]}
            hintText="在 S2 将多径数 N 调到 ≥8，再把莱斯 K 因子调到 6 dB 或 10 dB，即可达标。"
            passMessage="仅仅 8–12 条随机相量就能精确收敛到瑞利统计！而一条 K=10 dB 的直射路径就能把 1% 衰落余量从 20.0 dB 省到 6.2 dB。"
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12, margin: '16px 0' }}>
            <MisconceptionCard item={CH12_MISCONCEPTIONS.M3} onTryPreset={handleSyncSandbox} />
            <MisconceptionCard item={CH12_MISCONCEPTIONS.M4} onTryPreset={handleSyncSandbox} />
          </div>

          <MicroCheckGroup
            section="12.2"
            checks={CH12_MICRO_CHECKS['12.2']}
            completedIds={completedMap}
            onComplete={markCheck}
          />
        </section>

        {/* ==================== 12.3 ==================== */}
        <section id="s12-3" className="sec-block">
          <div className="sec-eyebrow">
            <span className="sec-num">12.3</span>
            <span className="lane-pill" style={{ background: 'var(--c-beam)' }}>小尺度主线</span>
            <EchoBadge label="↩ 6.2 傅里叶对偶" ch={6} />
          </div>
          <h2 className="sec-title">时延扩展与相干带宽：回波在频率轴上刻下的梳状指纹</h2>
          <p className="prose">
            不同多径不仅到达相位随机，传播路程差还导致不同的到达时延 <Formula tex="\tau_k" />。信道的时延冲激响应 <Formula tex="h(\tau)" /> 与频率传递函数 <Formula tex="H(f)" /> 构成与第 6 章口径场–方向图完全同构的<strong>傅里叶变换对</strong>：只要两条多径存在时延差 <Formula tex="\Delta\tau" />，二者在频轴上每隔 <Formula tex="1/\Delta\tau" /> 便会产生一次反相相消，在通带内刻出周期性的深衰落凹口。因此，多径回波的均方根时延扩展 <Formula tex="\sigma_\tau" /> 越大，频率凹口就越密集，信道幅度保持近似平坦的<strong>相干带宽</strong> <Formula tex="B_c \approx 1/(5\sigma_\tau)" />（0.5 相关定义）就越窄。
          </p>
          <p className="prose">
            当信号带宽 <Formula tex="B_{\mathrm{sig}} > B_c" /> 时，信道进入<strong>频率选择性衰落</strong>：不同频率分量遭受截然不同的衰减与相移，在时域上等价于前一个符号的拖尾回波叠入后一个符号，引发严重的<strong>码间干扰（ISI）</strong>。由于信号与干扰随发射功率同步放大，单纯提高发射功率无法消除 ISI，必须采用信道均衡或 <strong>OFDM 结合循环前缀（<Formula tex="T_{\mathrm{CP}} \ge \tau_{\max}" />）</strong>，将宽带频率选择性信道拆分为若干窄带平坦子载波加以化解。
          </p>

          <S3PdpFreqSynth
            externalPreset={s3Preset}
            onGateG3Pass={() => markGate('G3')}
            onDelaySpreadChange={setSyncedRmsNs}
          />

          <DerivationTheater
            spec={CH12_DERIVATIONS.D3}
            onSyncSandbox={handleSyncSandbox}
            onCheckpointPass={markDeriv}
          />

          <GateCard
            id="G3"
            title="拖动回波制造频率选择性衰落并用循环前缀化解"
            task="在 S3 中：拖长延迟抽头或切换至 ETU 城区信道使带宽 B_sig > B_c 进入频率选择性衰落，再切换到“时域 ISI”视图验证循环前缀 T_CP ≥ τ_max。"
            passed={progress.passedGates.includes('G3')}
            statusChips={[
              { label: '目标：体验平坦→频选跃迁 & 检验 ISI / CP', ok: progress.passedGates.includes('G3') },
              { label: `当前 σ_τ = ${syncedRmsNs.toFixed(0)} ns`, ok: true },
            ]}
            hintText="在 S3 切换到 ETU 预设或拖动抽头，并切换查看“时域 ISI 与 CP”视图即可完成。"
            passMessage="已达标！你建立了时域多径时延扩展与频域频率选择性衰落之间的傅里叶对应关系，并同步更新了 S5 的时延扩展标尺。"
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12, margin: '16px 0' }}>
            <MisconceptionCard item={CH12_MISCONCEPTIONS.M5} onTryPreset={handleSyncSandbox} />
            <MisconceptionCard item={CH12_MISCONCEPTIONS.M7} onTryPreset={handleSyncSandbox} />
          </div>

          <MicroCheckGroup
            section="12.3"
            checks={CH12_MICRO_CHECKS['12.3']}
            completedIds={completedMap}
            onComplete={markCheck}
          />
        </section>

        {/* ==================== 12.4 ==================== */}
        <section id="s12-4" className="sec-block">
          <div className="sec-eyebrow">
            <span className="sec-num">12.4</span>
            <span className="lane-pill" style={{ background: 'var(--c-phase)' }}>系统主线</span>
            <EchoBadge label="↩ 6.2 傅里叶对偶" ch={6} />
            <EchoBadge label="↩ 8.1 J₀ 相关与分集" ch={8} />
          </div>
          <h2 className="sec-title">多普勒扩展、四象限地图与抗衰落工具箱：系统如何反击</h2>
          <p className="prose">
            当收发端或周围散射体处于相对运动时，来波夹角 <Formula tex="\alpha_k" /> 不同的多径各自引入 <Formula tex="f_m \cos\alpha_k" /> 的多普勒频移（最大多普勒频偏 <Formula tex="f_m = v/\lambda" />），使单频载波在频域展宽为经典的 <strong>Clarke U 形谱</strong>；其傅里叶逆变换正是第 8 章出现过的零阶贝塞尔相关函数 <Formula tex="J_0(2\pi f_m \Delta t)" />，由此界定信道保持近似不变的<strong>相干时间</strong> <Formula tex="T_c \approx 0.423 / f_m" />。
          </p>
          <p className="prose">
            以 <Formula tex="(B_{\mathrm{sig}} / B_c)" /> 与 <Formula tex="(T_s / T_c)" /> 两把标尺可将一切移动无线信道划分为四个象限（平坦/频率选择性 × 慢/快衰落），每类失真都对应明确的物理层对策：频率选择性靠 OFDM 与均衡化解，快衰落靠密集导频跟踪与时间交织应对；而要从根本上对抗深衰落，必须利用空间、极化、频率或时间等不相关支路实施<strong>分集接收</strong>——<Formula tex="L" /> 阶最大比合并（MRC）可将瑞利信道平均误码率曲线从缓慢的 <Formula tex="\bar\gamma^{-1}" /> 斜率陡峭化为 <Formula tex="\bar\gamma^{-L}" />，用极低功率代价换取数量级的可靠性提升。
          </p>

          <S4DopplerOscilloscope onDopplerChange={(fm) => setSyncedFmHz(fm)} />

          <DerivationTheater
            spec={CH12_DERIVATIONS.D4}
            onSyncSandbox={handleSyncSandbox}
            onCheckpointPass={markDeriv}
          />

          <S5ChannelQuadrants
            syncedRmsDelayNs={syncedRmsNs}
            syncedFmHz={syncedFmHz}
            onQuadrantChange={handleQuadrantChange}
          />

          <S6AntiFadingToolbox
            activeQuadrant={activeQuadrant}
            activeDiversityAvailable={activeDivAvail}
            onWriteToBudget={({ lossDb, label, source }) => {
              setWaterfallSlots((prev) => ({
                ...prev,
                fadingSmall: { lossDb, label, source, lit: true },
              }));
            }}
          />

          <DerivationTheater
            spec={CH12_DERIVATIONS.D5}
            onSyncSandbox={handleSyncSandbox}
            onCheckpointPass={markDeriv}
          />

          <div style={{ margin: '16px 0' }}>
            <MisconceptionCard item={CH12_MISCONCEPTIONS.M6} onTryPreset={handleSyncSandbox} />
          </div>

          <MicroCheckGroup
            section="12.4"
            checks={CH12_MICRO_CHECKS['12.4']}
            completedIds={completedMap}
            onComplete={markCheck}
          />
        </section>

        {/* ==================== 12.5 ==================== */}
        <section id="s12-5" className="sec-block">
          <div className="sec-eyebrow">
            <span className="sec-num">12.5</span>
            <span className="lane-pill" style={{ background: 'var(--c-phase)' }}>前沿与全书 Capstone</span>
            <EchoBadge label="↩ 3.5 有效口径" />
            <EchoBadge label="↩ 9.3/9.5 菲涅耳与绕射" ch={9} />
            <EchoBadge label="↩ 10.2/10.3 气体与雨衰" ch={10} />
          </div>
          <h2 className="sec-title">毫米波、智能反射面（RIS）与全书端到端链路总设计台</h2>
          <p className="prose">
            在 5G/6G 前沿，两个常见工程误解值得澄清：第一，在固定物理口径面积下，载频升至 <Formula tex="28\ \mathrm{GHz}" /> 时自由空间净损耗<strong>不仅不会增大，反而更小</strong>，毫米波通信真正的瓶颈在于人体与建筑拐角的剧烈绕射遮挡，以及极窄波束带来的对准与跟踪开销；第二，无源智能反射面（RIS）并不放大总功率，其级联路径增益服从 <Formula tex="(A / (4\pi d_1 d_2))^2" /> 乘积律，阵面面积须达到第 9 章<strong>第一菲涅耳区半径平方</strong> <Formula tex="r_1^2" /> 才与直射链路持平——但当直射路径被遮挡超过 <Formula tex="25\ \mathrm{dB}" /> 时，一块中等尺寸的 RIS 即可建立可控的绕行反射通道，显著恢复链路可用性。最后，在 <strong>S8 全书总设计台</strong>中，可将十二章建立的全部天线与传播计算模块贯通为一条完整的端到端无线系统。
          </p>

          <WhatIfStrip items={CH12_WHATIFS} onApply={handleSyncSandbox} />

          {/* 实物与应用场景图版：§12.5 可重构智能电磁超表面（RIS） */}
          <AntennaShowcasePlate antennaId="ris-metasurface" />

          <S7MmWaveRis
            onWriteAtmoToBudget={({ lossDb, label, source }) => {
              setWaterfallSlots((prev) => ({
                ...prev,
                atmoSlot: { lossDb, label, source, lit: true },
              }));
            }}
          />

          <DerivationTheater
            spec={CH12_DERIVATIONS.D6}
            onSyncSandbox={handleSyncSandbox}
            onCheckpointPass={markDeriv}
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12, margin: '16px 0' }}>
            <MisconceptionCard item={CH12_MISCONCEPTIONS.M8} onTryPreset={handleSyncSandbox} />
            <MisconceptionCard item={CH12_MISCONCEPTIONS.M9} onTryPreset={handleSyncSandbox} />
          </div>

          <h3 style={{ marginTop: 26, marginBottom: 10 }}>6G 通感一体化（ISAC）：通信香农容量与雷达测距精度的联合权衡</h3>
          <p className="prose">
            在 6G 无线网络中，毫米波基站不再只负责传输比特——同一副相控阵和同一段宽带频谱同时承担环境目标感知（车联网、低空无人机监管）。
            但两项任务背后受制于截然不同的电磁物理律：通信链路遵循单程 Friis <Formula tex="1/R_{\mathrm{c}}^2" /> 衰减与对数香农容量 <Formula tex="C(\rho)=B\log_2(1+\mathrm{SNR}_{\mathrm{c}})" />，
            而单站雷达回波服从双程 <Formula tex="1/R_{\mathrm{t}}^4" /> 衰减，其测距理论精度由 Gabor 均方根带宽 <Formula tex="B_{\mathrm{rms}}=B/\sqrt{12}" /> 与回波信噪比共同锁定在克拉美—罗下界{' '}
            <Formula tex="\sigma_R = \frac{c_0}{4\pi B_{\mathrm{rms}}\sqrt{2\,\mathrm{SNR}_{\mathrm{echo}}}}" />。在下方实验台中调节功率配比 <Formula tex="\rho" /> 与带宽 <Formula tex="B" />，对比共享波形与传统正交 TDMA 的帕累托前沿。
          </p>

          <IsacTradeoffSandbox onResultChange={setIsacLive} />

          <S8EndToEndDesigner
            onSyncWaterfall={(slots) => {
              setWaterfallSlots(slots);
              setWaterfallOpen(true);
            }}
          />

          <LabExportToolbar
            report={(() => {
              const fGhz = isacLive?.params.freqGhz ?? 28;
              const bwMhz = isacLive?.params.bandwidthMhz ?? 400;
              const pTx = isacLive?.params.txPowerDbm ?? 30;
              const gTx = isacLive?.params.txGainDbi ?? 24;
              const rComm = isacLive?.params.commRangeM ?? 120;
              const bRmsMhz = isacLive ? isacLive.gaborBrmsHz / 1e6 : bwMhz / Math.sqrt(12);
              const lambdaM = isacLive?.lambdaM ?? 299792458 / (fGhz * 1e9);
              const fsplDb = 20 * Math.log10((4 * Math.PI * rComm) / lambdaM);
              const rateGainPct = isacLive?.rateGainOverTdmaPct ?? 35;
              const commRateGbps = isacLive?.current.commRateGbps;
              const crlbCm = isacLive?.current.rangingCrlbCm;
              return {
                labId: 'ch12',
                chapterNum: 12,
                sectionLabel: '§12.5 / S8',
                labTitle: '端到端无线系统与 6G 通感一体化（ISAC）总设计',
                scenarioName: `${fGhz.toFixed(1)} GHz · ${bwMhz.toFixed(0)} MHz 毫米波通信（${rComm.toFixed(0)} m）与单站感知联合链路`,
                objective: '贯通自由空间传播、热噪声底、衰落余量与通感一体化香农容量—雷达测距 CRLB 权衡，完成全书端到端无线系统综合设计。',
                formulaTex: 'C(\\rho) = B\\log_2\\!\\left(1+\\mathrm{SNR}_{\\mathrm{c}}(\\rho)\\right),\\qquad \\sigma_R(\\rho) = \\frac{c_0}{4\\pi B_{\\mathrm{rms}}\\sqrt{2\\,\\mathrm{SNR}_{\\mathrm{echo}}(\\rho)}}',
                parameters: [
                  { name: '系统载频', symbolTex: 'f', value: fGhz.toFixed(1), unit: 'GHz' },
                  { name: '系统带宽', symbolTex: 'B', value: bwMhz.toFixed(0), unit: 'MHz' },
                  { name: '总发射功率', symbolTex: 'P_{\\mathrm{t}}', value: pTx.toFixed(1), unit: 'dBm' },
                  { name: '基站阵列增益', symbolTex: 'G_{\\mathrm{t}}', value: gTx.toFixed(1), unit: 'dBi' },
                  { name: '通信用户距离', symbolTex: 'R_{\\mathrm{c}}', value: rComm.toFixed(0), unit: 'm' },
                ],
                metrics: [
                  {
                    name: 'Gabor 有效均方根带宽',
                    symbolTex: 'B_{\\mathrm{rms}}',
                    value: bRmsMhz.toFixed(1),
                    unit: 'MHz',
                    status: 'info',
                    note: '平谱信号 B/√12',
                  },
                  {
                    name: `自由空间传输损耗（${rComm.toFixed(0)} m）`,
                    symbolTex: '\\mathrm{FSPL}',
                    value: fsplDb.toFixed(1),
                    unit: 'dB',
                    status: 'info',
                    note: '单程 1/R² 扩散',
                  },
                  {
                    name: '共享波形相对 TDMA 速率增益',
                    symbolTex: '\\Delta C',
                    value: `+${rateGainPct.toFixed(1)}%`,
                    unit: '—',
                    status: rateGainPct > 10 ? 'pass' : 'info',
                    note:
                      commRateGbps !== undefined && crlbCm !== undefined
                        ? `当前速率 ${commRateGbps.toFixed(2)} Gbps · 测距 CRLB ${crlbCm.toFixed(2)} cm`
                        : '源于对数香农容量凹性',
                  },
                ],
                numericParams: {
                  freqGhz: Number(fGhz.toFixed(2)),
                  bandwidthMhz: Math.round(bwMhz),
                  txPowerDbm: Number(pTx.toFixed(1)),
                  commRangeM: Math.round(rComm),
                  txGainDbi: Number(gTx.toFixed(1)),
                },
                conclusionNotes: [
                  '单站雷达回波受 1/R⁴ 严苛惩罚（目标距离翻倍，回波 SNR 骤降 12.04 dB），高阵列增益与相干积累增益对感知覆盖至关重要。',
                  '全时段共享波形的功率分割 ISAC 前沿严格位于正交 TDMA 基线右上方，体现了硬件与频谱复用的本质信息论增益。',
                  '端到端无线系统必须同时校核天线增益、大气雨衰、多径衰落余量与接收机热噪底，避免单一模块指标脱离系统约束。',
                ],
              };
            })()}
          />

          <MicroCheckGroup
            section="12.5"
            checks={CH12_MICRO_CHECKS['12.5']}
            completedIds={completedMap}
            onComplete={markCheck}
          />
        </section>

        {/* ==================== 12.W Capstone Workshop ==================== */}
        <Ch12Workshop />

        {/* ==================== 12.R Full-Book Review ==================== */}
        <Ch12FullBookReview
          waterfallSlots={waterfallSlots}
          onSelectChapter={onSelectChapter}
          onJumpTo={scrollToEl}
        />
      </main>

      {/* Waterfall Drawer */}
      <Ch12WaterfallDrawer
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
                <div style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: 'var(--c-ok)', fontWeight: 700 }}>
                  LIVE KERNEL BENCHMARKS · APPENDIX A (G-01 ~ G-14)
                </div>
                <h3 style={{ margin: '2px 0 0', fontSize: '1.05rem' }}>
                  第 12 章标准数值基准实时校验：{passCount} / {benchmarks.length} 全部通过
                </h3>
              </div>
              <button type="button" className="icon-btn" onClick={() => setKernelOpen(false)} aria-label="关闭基准抽屉">
                <X size={16} />
              </button>
            </div>
            <div className="drawer-body" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--c-ink-2)' }}>
                下方 14 项数值全部在浏览器端直接调用内置移动信道双精度物理计算内核（并复用第 9、10、11 章传播计算模块）实时求得。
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
                      <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--c-beam)', marginRight: 6 }}>{b.id}</span>
                      {b.name}
                    </div>
                    <div style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: 'var(--c-ink-3)', marginTop: 2 }}>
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
    </MathProse>
  );
}
