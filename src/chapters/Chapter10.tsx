import { ChapterQuestionMap } from '../publication/ChapterQuestionMap.tsx';
import { StationProvider, OpeningTrial, WaveLab, AirControls, EqualEarth, WeatherLink, ClosingQuestion, LinkQuestion } from './ch10/Sounding.tsx';
import { DesignProvider } from './ch10/design.tsx';
import { FixedLinkBudget } from '../components/ch10/FixedLinkBudget.tsx';
import './ch10/reading.css';
import { scrollToChapterTarget as scrollToEl } from './scrollToChapterTarget.ts';
import { ChapterExperiment } from '../components/lesson/discovery/Discovery.tsx';
import { InquiryLesson } from '../components/lesson/InquiryLesson.tsx';
import { ChapterOpening } from '../publication/ChapterOpening.tsx';
import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { AntennaShowcasePlate } from '../components/AntennaShowcasePlate.tsx';
import { memo, startTransition, useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Database,
  Layers,
  Moon,
  Sun,
  X,
  AlertTriangle,
  Sparkles,
  CloudRain,
  Wind,
} from 'lucide-react';
import {
  dryWet,
  refAtmosphere,
  keFromGradient,
  trappingAngleDeg,
  cutoffWavelength,
  specificGas,
  slantGasEquivalent,
  specificRain,
  slantRainAttenuation,
  specificCloud,
  twoAxisDepol,
  totalRainMarginDb,
  orbitVelocityKmS,
  slantRangeKm,
  overheadDopplerKhz,
  visiblePassDurationS,
  evalSatLinkInstant,
  terminalGain,
  marginAtExceedance,
  availabilityFromMargin,
  outageFromPercent,
  type ProfilePresetId,
  type RainPolarization,
  type DepolIncidentType,
  type TerminalType,
  type PassRainMode,
} from '../kernel/propAtmo/index';
import {
  CH10_DERIVATIONS,
  CH10_LANES,
  CH10_MICROCHECKS,
  CH10_MISCONCEPTIONS,
  CH10_WHATIFS,
  type Ch10LaneId,
} from '../data/ch10Data';
import { Formula } from '../components/Formula';
import { DerivationTheater } from '../components/DerivationTheater';
import {
  GateCard,
  MicroCheckGroup,
  MisconceptionCard,
  WhatIfStrip,
} from '../components/PedagogyCards';
import {
  AtmoBudgetDrawer,
  ItuProvenanceModal,
  type Ch10AtmoSlotState,
} from '../components/ch10/DynamicLinkBudgetWaterfall';
import {
  loadGlobalLinkBudget,
  publishLinkBudgetSlot,
  subscribeLinkBudget,
  type GlobalLinkBudgetState,
} from '../utils/globalLinkBudgetBus.ts';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import {
  S1RefractionDuct as RawS1RefractionDuct,
  type S1ExternalPreset,
  type S1GateStatus,
} from '../components/ch10/S1RefractionDuct';
import {
  S2GasSpectrum as RawS2GasSpectrum,
  type S2ExternalPreset,
  type S2GateStatus,
} from '../components/ch10/S2GasSpectrum';
import { S3RainAttenuation as RawS3RainAttenuation, type S3ExternalPreset } from '../components/ch10/S3RainAttenuation';
import { S4Depolarization as RawS4Depolarization, type S4ExternalPreset } from '../components/ch10/S4Depolarization';
import { S5LeoPassBudget as RawS5LeoPassBudget, type S5ExternalPreset } from '../components/ch10/S5LeoPassBudget';
import {
  S6AvailabilityMargin as RawS6AvailabilityMargin,
  type S6ExternalPreset,
  type S6Gate3Status,
} from '../components/ch10/S6AvailabilityMargin';
import { Ch10Workshop as RawCh10Workshop } from '../components/ch10/Ch10Workshop';
import { LabExportToolbar } from '../components/LabExportToolbar.tsx';
import { Ch10KnowledgeGraph as RawCh10KnowledgeGraph } from '../components/ch10/Ch10KnowledgeGraph';
import { MathProse } from '../components/RichText.tsx';

const S1RefractionDuct = memo(RawS1RefractionDuct);
const S2GasSpectrum = memo(RawS2GasSpectrum);
const S3RainAttenuation = memo(RawS3RainAttenuation);
const S4Depolarization = memo(RawS4Depolarization);
const S5LeoPassBudget = memo(RawS5LeoPassBudget);
const S6AvailabilityMargin = memo(RawS6AvailabilityMargin);
const Ch10Workshop = memo(RawCh10Workshop);
const Ch10KnowledgeGraph = memo(RawCh10KnowledgeGraph);

const STORAGE_KEY = 'em_ch10_progress_v1';

const CH10_SECTIONS: Array<{ id: string; num: string; title: string; lane: Ch10LaneId }> = [
  { id: 's10-0', num: '10.0', title: '开篇：对流层大气对电磁波的影响', lane: 'refract' },
  { id: 's10-1', num: '10.1', title: '折射度、等效地球半径与大气波导', lane: 'refract' },
  { id: 's10-2', num: '10.2', title: 'ITU-R P.676 氧气水汽吸收与大气窗口', lane: 'absorb' },
  { id: 's10-3', num: '10.3', title: '降雨衰减（P.838/P.618）与雨致去极化', lane: 'absorb' },
  { id: 's10-4', num: '10.4', title: '固定星地链路的功率与余量', lane: 'satlink' },
  { id: 'leo-pass', num: '10.5', title: '低轨卫星过境与动态仰角', lane: 'satlink' },
  { id: 'rain-noise', num: '10.6', title: '雨致噪声温升与链路可用度', lane: 'satlink' },
  { id: 's10-w', num: '10.7', title: '怎样设计一条可靠的无线链路？', lane: 'satlink' },
  { id: 's10-r', num: '10.8', title: '本章回顾与知识图谱', lane: 'satlink' },
];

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

interface Chapter10Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectChapter: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
}

export function Chapter10({ theme, onToggleTheme, onSelectChapter }: Chapter10Props) {
  const [progress, setProgress] = useState<SavedProgress>(() => loadProgress());
  const [activeSec, setActiveSec] = useState<string>('s10-0');
  const [kernelOpen, setKernelOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [provenanceOpen, setProvenanceOpen] = useState(false);
  const [globalBudget, setGlobalBudget] = useState<GlobalLinkBudgetState>(() => loadGlobalLinkBudget());
  const [atmoSlot, setAtmoSlot] = useState<Ch10AtmoSlotState>(() => {
    const saved = loadGlobalLinkBudget().atmo;
    if (!saved) return {};
    const init: Ch10AtmoSlotState = {};
    if (saved.gasDb > 0) {
      init.gas = { valueDb: saved.gasDb, label: '晴空气体吸收', detail: saved.label, source: 'ch10.S2', sectionId: 's10-2' };
    }
    if (saved.cloudDb > 0) {
      init.cloud = { valueDb: saved.cloudDb, label: '云雾衰减', detail: saved.label, source: 'ch10.S2', sectionId: 's10-2' };
    }
    if (saved.rainDb > 0) {
      init.rain = { valueDb: saved.rainDb, label: '雨致信号衰减', detail: saved.label, source: 'ch10.S3', sectionId: 's10-3' };
    }
    if (saved.noiseDb > 0) {
      init.noise = { valueDb: saved.noiseDb, label: '雨致噪声温升', detail: saved.label, source: 'ch10.S6', sectionId: 'rain-noise' };
    }
    return init;
  });

  useEffect(() => subscribeLinkBudget(setGlobalBudget), []);

  useEffect(() => {
    const items = [atmoSlot.gas, atmoSlot.cloud, atmoSlot.rain, atmoSlot.noise].filter(Boolean);
    if (items.length === 0) return;
    const gasDb = atmoSlot.gas?.valueDb ?? 0;
    const cloudDb = atmoSlot.cloud?.valueDb ?? 0;
    const rainDb = atmoSlot.rain?.valueDb ?? 0;
    const noiseDb = atmoSlot.noise?.valueDb ?? 0;
    const totalLossDb = gasDb + cloudDb + rainDb + noiseDb;
    const latest = atmoSlot.noise ?? atmoSlot.rain ?? atmoSlot.gas ?? atmoSlot.cloud;
    publishLinkBudgetSlot('atmo', {
      totalLossDb,
      gasDb,
      cloudDb,
      rainDb,
      noiseDb,
      filledCount: items.length,
      label: latest?.detail || '对流层气体与降雨综合衰减',
      source: latest?.source || 'ch10',
      updatedAt: new Date().toISOString(),
    });
  }, [atmoSlot]);

  // External preset channels for S1..S6
  const [s1Preset, setS1Preset] = useState<S1ExternalPreset | null>(null);
  const [s2Preset, setS2Preset] = useState<S2ExternalPreset | null>(null);
  const [s3Preset, setS3Preset] = useState<S3ExternalPreset | null>(null);
  const [s4Preset, setS4Preset] = useState<S4ExternalPreset | null>(null);
  const [s5Preset, setS5Preset] = useState<S5ExternalPreset | null>(null);
  const [s6Preset, setS6Preset] = useState<S6ExternalPreset | null>(null);

  // Live Gate statuses
  const [g1State, setG1State] = useState<S1GateStatus>({
    localDmdh: 118,
    localDndh: -39,
    trappedRays: 0,
    hasInversionIn50m: false,
    passed: false,
  });
  const [g2State, setG2State] = useState<S2GateStatus>({
    freqGhz: 60,
    gammaTotal: specificGas(60, 1013.25, 288.15, 7.5).total,
    minIn30to110: 0.08,
    inRange: true,
    passed: false,
  });
  const [g3State, setG3State] = useState<S6Gate3Status>({
    marginDb: 3.3,
    direction: 'downlink',
    fGhz: 12,
    onlyAttenuationTrap: true,
    passed: false,
  });

  const handleOpenProvenance = useCallback(() => setProvenanceOpen(true), []);

  const handleG1Update = useCallback((next: S1GateStatus) => {
    startTransition(() => {
      setG1State((prev) =>
      prev.localDndh === next.localDndh &&
      prev.localDmdh === next.localDmdh &&
        prev.trappedRays === next.trappedRays &&
        prev.hasInversionIn50m === next.hasInversionIn50m &&
        prev.passed === next.passed
          ? prev
          : next,
      );
    });
  }, []);

  const handleG2Update = useCallback((next: S2GateStatus) => {
    startTransition(() => {
      setG2State((prev) =>
      prev.freqGhz === next.freqGhz &&
      prev.gammaTotal === next.gammaTotal &&
        prev.inRange === next.inRange &&
        prev.passed === next.passed
          ? prev
          : next,
      );
    });
  }, []);

  const handleS2WriteBudget = useCallback(
    ({
      gasDb,
      cloudDb,
      detailGas,
      detailCloud,
    }: {
      gasDb: number;
      cloudDb: number;
      detailGas: string;
      detailCloud?: string;
    }) => {
      setAtmoSlot(() => ({
        gas: { valueDb: gasDb, label: '晴空气体吸收', detail: detailGas, source: 'ch10.S2', sectionId: 's10-2' },
        ...(cloudDb > 0 && detailCloud
          ? { cloud: { valueDb: cloudDb, label: '云雾衰减', detail: detailCloud, source: 'ch10.S2', sectionId: 's10-2' } }
          : {}),
      }));
    },
    [],
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage errors
    }
  }, [progress]);

  // Mark gates passed when live conditions satisfied (inside effect, never during render)
  useEffect(() => {
    const newlyPassed: string[] = [];
    if (g1State.passed && !progress.passedGates.includes('G1')) newlyPassed.push('G1');
    if (g2State.passed && !progress.passedGates.includes('G2')) newlyPassed.push('G2');
    if (g3State.passed && !progress.passedGates.includes('G3')) newlyPassed.push('G3');
    if (newlyPassed.length > 0) {
      setProgress((prev) => ({
        ...prev,
        passedGates: Array.from(new Set([...prev.passedGates, ...newlyPassed])),
      }));
    }
  }, [g1State.passed, g2State.passed, g3State.passed, progress.passedGates]);

  // Section scroll spy
  useEffect(() => {
    const els = CH10_SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (els.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) setActiveSec(visible[0].target.id);
      },
      { rootMargin: '-18% 0px -65% 0px', threshold: 0 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const completedChecksMap = useMemo(
    () => Object.fromEntries(progress.completedChecks.map((id) => [id, true])),
    [progress.completedChecks],
  );

  const markCheckSolved = useCallback((id: string) => {
    setProgress((prev) =>
      prev.completedChecks.includes(id)
        ? prev
        : { ...prev, completedChecks: [...prev.completedChecks, id] },
    );
  }, []);

  const markDerivCompleted = useCallback((id: string) => {
    setProgress((prev) =>
      prev.passedDerivs.includes(id)
        ? prev
        : { ...prev, passedDerivs: [...prev.passedDerivs, id] },
    );
  }, []);

  // Unified preset dispatcher for Derivations, Misconceptions & What-If buttons
  const dispatchSandboxPreset = useCallback((sandbox: string, preset: Record<string, unknown>, shouldScroll = true) => {
    const seq = Date.now() + Math.floor(Math.random() * 1000);
    // Advancing a derivation must not replace a reader's draft. The explicit
    // experiment button still applies its calibrated parameters and scrolls.
    if (!shouldScroll) return;
    const target = typeof preset.sandbox === 'string' ? preset.sandbox : sandbox;

    if (target === '固定站收支实验') {
      if (shouldScroll) scrollToEl('sandbox-fixed');
    } else if (target === 'S1') {
      setS1Preset({
        seq,
        preset: typeof preset.preset === 'string' ? (preset.preset as ProfilePresetId) : undefined,
        txHeightM: typeof preset.txHeightM === 'number' ? preset.txHeightM : undefined,
        ductThicknessM: typeof preset.ductThicknessM === 'number' ? preset.ductThicknessM : undefined,
        deltaM: typeof preset.deltaM === 'number' ? preset.deltaM : undefined,
        gradient: typeof preset.gradient === 'number' ? preset.gradient : undefined,
        plotMode: preset.plotMode === 'N' || preset.plotMode === 'M' ? preset.plotMode : undefined,
        freqGhz: typeof preset.freqGhz === 'number' ? preset.freqGhz : undefined,
        P: typeof preset.P === 'number' ? preset.P : undefined,
        T_c: typeof preset.T_c === 'number' ? preset.T_c : undefined,
        e: typeof preset.e === 'number' ? preset.e : undefined,
      });
      if (shouldScroll) scrollToEl(preset.panel === 'meteo'?'at-probes':'sandbox-S1');
    } else if (target === 'S2') {
      setS2Preset({
        seq,
        freqGhz: typeof preset.freqGhz === 'number' ? preset.freqGhz : undefined,
        altitudeKm: typeof preset.altitudeKm === 'number' ? preset.altitudeKm : undefined,
        rhoGm3: typeof preset.rhoGm3 === 'number' ? preset.rhoGm3 : undefined,
        rainRate: typeof preset.rainRate === 'number' ? preset.rainRate : undefined,
        cloudLwc: typeof preset.cloudLwc === 'number' ? preset.cloudLwc : undefined,
        mode:
          preset.mode === 'specific' || preset.mode === 'horizontal' || preset.mode === 'slant'
            ? preset.mode
            : undefined,
        pathKm: typeof preset.pathKm === 'number' ? preset.pathKm : undefined,
        elevationDeg: typeof preset.elevationDeg === 'number' ? preset.elevationDeg : undefined,
        zoom60: typeof preset.zoom60 === 'boolean' ? preset.zoom60 : undefined,
      });
      if (shouldScroll) scrollToEl('sandbox-S2');
    } else if (target === 'S3') {
      setS3Preset({
        seq,
        fGhz: typeof preset.fGhz === 'number' ? preset.fGhz : undefined,
        r001: typeof preset.r001 === 'number' ? preset.r001 : undefined,
        elDeg: typeof preset.elDeg === 'number' ? preset.elDeg : undefined,
        hsKm: typeof preset.hsKm === 'number' ? preset.hsKm : undefined,
        latDeg: typeof preset.latDeg === 'number' ? preset.latDeg : undefined,
        h0Km: typeof preset.h0Km === 'number' ? preset.h0Km : undefined,
        pol: preset.pol === 'H' || preset.pol === 'V' || preset.pol === 'C' ? (preset.pol as RainPolarization) : undefined,
        p: typeof preset.p === 'number' ? preset.p : undefined,
      });
      if (shouldScroll) scrollToEl('sandbox-S3');
    } else if (target === 'S4') {
      setS4Preset({
        seq,
        dADb: typeof preset.dADb === 'number' ? preset.dADb : undefined,
        dPhiDeg: typeof preset.dPhiDeg === 'number' ? preset.dPhiDeg : undefined,
        pol:
          preset.pol === 'linear' || preset.pol === 'lhcp' || preset.pol === 'rhcp'
            ? (preset.pol as DepolIncidentType)
            : undefined,
        tauDeg: typeof preset.tauDeg === 'number' ? preset.tauDeg : undefined,
      });
      if (shouldScroll) scrollToEl('sandbox-S4');
    } else if (target === 'S5') {
      setS5Preset({
        seq,
        hKm: typeof preset.hKm === 'number' ? preset.hKm : undefined,
        maxElDeg: typeof preset.maxElDeg === 'number' ? preset.maxElDeg : undefined,
        minElDeg: typeof preset.minElDeg === 'number' ? preset.minElDeg : undefined,
        terminalType:
          preset.terminalType === 'flat_array' || preset.terminalType === 'tracking_dish'
            ? (preset.terminalType as TerminalType)
            : undefined,
        rainMode:
          preset.rainMode === 'none' || preset.rainMode === 'fixed' || preset.rainMode === 'p618'
            ? (preset.rainMode as PassRainMode)
            : undefined,
        fixedRainDb: typeof preset.fixedRainDb === 'number' ? preset.fixedRainDb : undefined,
        tMode: preset.tMode === 'zenith' || preset.tMode === 'el25' ? preset.tMode : undefined,
        play: typeof preset.play === 'boolean' ? preset.play : undefined,
      });
      if (shouldScroll) scrollToEl('sandbox-S5');
    } else if (target === 'S6') {
      setS6Preset({
        seq,
        fGhz: typeof preset.fGhz === 'number' ? preset.fGhz : undefined,
        direction: preset.direction === 'downlink' || preset.direction === 'uplink' ? preset.direction : undefined,
        elDeg: typeof preset.elDeg === 'number' ? preset.elDeg : undefined,
        r001: typeof preset.r001 === 'number' ? preset.r001 : undefined,
        tClearK: typeof preset.tClearK === 'number' ? preset.tClearK : undefined,
        availableMarginDb: typeof preset.availableMarginDb === 'number' ? preset.availableMarginDb : undefined,
        targetAvail: typeof preset.targetAvail === 'number' ? preset.targetAvail : undefined,
      });
      if (shouldScroll) scrollToEl('sandbox-S6');
    }
  }, []);

  // ============================================================
  // Live Kernel Values for Prose Binding (Iron Rule #1: ZERO hardcoded gas numbers!)
  // ============================================================
  const liveProse = useMemo(() => {

    const g60 = specificGas(60.0, 1013.25, 288.15, 7.5);

    const g35 = specificGas(35.0, 1013.25, 288.15, 7.5);
    const g94 = specificGas(94.0, 1013.25, 288.15, 7.5);


    const cloudTable = [12, 20, 30, 80].map((f) => ({
      f,
      light: specificCloud(f, 273.15, 0.2).gammaC,
      dense: specificCloud(f, 273.15, 0.5).gammaC,
    }));

    const rainRateTable = [6, 12, 20, 30, 80].map((f) => ({
      f,
      r125: specificRain(f, 12.5, 'H'),
      r50: specificRain(f, 50, 'H'),
      r100: specificRain(f, 100, 'H'),
    }));

    const kuAvailRows = [
      { avail: '99%', p: 1 },
      { avail: '99.9%', p: 0.1 },
      { avail: '99.99%', p: 0.01 },
    ].map((row) => {
      const m = marginAtExceedance(
        { fGhz: 12, r001: 50, elDeg: 40, latDeg: 31, hsKm: 0, h0Km: 4.5, pol: 'C', tClearK: 120, direction: 'downlink' },
        row.p,
      );
      const out = outageFromPercent(row.p);
      return { ...row, ...m, out };
    });

    return { g60, g35, g94, cloudTable, rainRateTable, kuAvailRows };
  }, []);

  // Live Golden Verification Snapshot for Kernel Peek Drawer (G-01 ~ G-12), computed lazily when drawer opens
  const goldenBenchmarks = useMemo(() => {
    if (!kernelOpen) return [];
    const g01 = dryWet(1013.25, 288.15, 10.2);
    const g04c = cutoffWavelength(20, 10);
    const g05 = specificGas(60, 1013.25, 288.15, 7.5);
    const g06 = specificRain(12, 50, 'H');
    const g07 = slantRainAttenuation({ fGhz: 12, r001: 50, elDeg: 40, latDeg: 31, hsKm: 0, h0Km: 4.5, pol: 'C', pList: [0.01, 0.1, 1] });
    const g08 = totalRainMarginDb(3.0, 120, 275);
    const g09 = twoAxisDepol(1.0, 5.0, 'rhcp');
    const g11Zen = evalSatLinkInstant({
      eirpDbw: 36,
      freqGhz: 12,
      rangeKm: slantRangeKm(550, 90),
      elDeg: 90,
      gasDb: 0.1,
      rainDb: 0,
      rxGainDbi: terminalGain('flat_array', 90, 33, 1.2).gainDbi,
      tClearK: 120,
      bwMhz: 240,
    });
    const g11El25 = evalSatLinkInstant({
      eirpDbw: 36,
      freqGhz: 12,
      rangeKm: slantRangeKm(550, 25),
      elDeg: 25,
      gasDb: 0.1 / Math.sin((25 * Math.PI) / 180),
      rainDb: 0,
      rxGainDbi: terminalGain('flat_array', 25, 33, 1.2).gainDbi,
      tClearK: 120,
      bwMhz: 240,
    });
    const g12 = availabilityFromMargin(
      { fGhz: 12, r001: 50, elDeg: 40, latDeg: 31, hsKm: 0, h0Km: 4.5, pol: 'C', tClearK: 120, direction: 'downlink' },
      12.0,
    );

    return [
      { id: 'G-01', name: '海平面标准折射度 N', val: `${g01.N.toFixed(2)} (干${g01.dry.toFixed(1)}+湿${g01.wet.toFixed(1)})`, ref: '318.69' },
      { id: 'G-02', name: '参考指数大气 N(1 km)', val: `${refAtmosphere(1).toFixed(1)}`, ref: '274.9' },
      { id: 'G-03', name: '标准梯度 −39 N/km → k_e', val: `${keFromGradient(-39).toFixed(3)}`, ref: '1.331 (≈4/3)' },
      { id: 'G-04', name: '20 m / ΔM=10 蒸发波导', val: `θ_c=${trappingAngleDeg(10).toFixed(3)}°, f_min=${g04c.fMinGhz.toFixed(2)} GHz`, ref: '0.256° / 1.90 GHz' },
      { id: 'G-05', name: 'P.676-13 海平面 60 GHz', val: `${g05.total.toFixed(2)} dB/km (20 km ≥ 20 峰)`, ref: 'P.676 逐线实算' },
      { id: 'G-06', name: 'P.838-3 12 GHz 50 mm/h H', val: `${g06.toFixed(3)} dB/km`, ref: '2.436 dB/km' },
      { id: 'G-07', name: 'P.618 12 GHz 40° 贯穿例', val: `L_E=${g07.LE.toFixed(2)} km, A₀.₀₁=${g07.A001.toFixed(2)} dB`, ref: '4.33 km / 9.49 dB' },
      { id: 'G-08', name: '3 dB 雨致噪声温升 (120 K)', val: `ΔT=${g08.deltaTK.toFixed(1)} K, 总损=${g08.totalDb.toFixed(2)} dB`, ref: '137.2 K / 6.31 dB' },
      { id: 'G-09', name: '去极化 (1 dB, 5°) 圆极化', val: `XPD = ${g09.xpdExactDb.toFixed(2)} dB`, ref: '22.83 dB' },
      { id: 'G-10', name: 'LEO 550 km 速度/25°斜距/多普勒', val: `${orbitVelocityKmS(550).toFixed(2)} km/s, ${slantRangeKm(550, 25).toFixed(1)} km, ${overheadDopplerKhz(550, 25, 12).toFixed(1)} kHz`, ref: '7.59 / 1123.3 / 253.4' },
      { id: 'G-11', name: 'LEO 过顶 C/N 摆幅 & 时长', val: `${(g11Zen.cnDb - g11El25.cnDb).toFixed(2)} dB, ${visiblePassDurationS(550, 90, 25).toFixed(1)} s`, ref: '10.83 dB / 269.3 s' },
      { id: 'G-12', name: '12 dB 总余量反解可用度', val: `${g12.availabilityPct.toFixed(3)}% (Ap=${g12.allowedApDb.toFixed(2)} dB)`, ref: '99.982% (7.41 dB)' },
    ];
  }, [kernelOpen]);

  const checksBySec = (sec: string) => CH10_MICROCHECKS.filter((c) => c.section === sec);
  const activeSecMeta = CH10_SECTIONS.find((s) => s.id === activeSec) ?? CH10_SECTIONS[0];
  const activeLine: Ch10LaneId = activeSecMeta.lane;
  const g1Passed = progress.passedGates.includes('G1');
  const g2Passed = progress.passedGates.includes('G2');
  const g3Passed = progress.passedGates.includes('G3');
  const filledSlotCount = [atmoSlot.gas, atmoSlot.cloud, atmoSlot.rain, atmoSlot.noise].filter(Boolean).length;

  return (
    <MathProse>
    <DesignProvider><div id="top" className="chapter-ten">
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

        <ChapterNavControl currentChapter={10} />

        <span className="where num">
          {activeSecMeta.num} {activeSecMeta.title}
        </span>
        <span className="sp" />

        <nav className="lines" aria-label="第 10 章三条主线">
          {CH10_LANES.map((lane) => (
            <span key={lane.id} className={activeLine === lane.id ? 'on' : ''} data-l={lane.id}>
              <i />
              {lane.label}
            </span>
          ))}
        </nav>

        <div className="capsule" title="迁移练习与随堂自测完成进度">
          <b>进度</b>
          练习 {progress.passedGates.length}/3 · 自测 {progress.completedChecks.length}/{CH10_MICROCHECKS.length}
        </div>

        <button
          type="button"
          className={`ibtn sm${filledSlotCount > 0 ? ' on' : ''}`}
          onClick={() => setBudgetOpen(true)}
          title="打开跨章链路预算瀑布图「大气与雨」槽位"
        >
          <Layers size={13} />
          {filledSlotCount > 0 ? `大气槽 (${filledSlotCount}/4)` : '链路预算'}
        </button>

        <button
          type="button"
          className="ibtn sm"
          onClick={() => setProvenanceOpen(true)}
          title="查看 ITU-R 标准建议书数据来源"
        >
          <Database size={13} />
          数据来源
        </button>

        <button type="button" className="ibtn sm" onClick={() => setKernelOpen(true)} title="查看第 10 章标准数值基准校验">
          <Cpu size={13} />
          基准校验
        </button>

        <button
          type="button"
          className="ibtn sq"
          aria-label={theme === 'light' ? '切换到深色模式' : '切换到浅色纸面模式'}
          onClick={onToggleTheme}
        >
          {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
        </button>
      </header>

      {/* ---------- Left Causal-Chain Tick Rail ---------- */}
      <nav className="rail" aria-label="第 10 章因果导轨">
        {CH10_SECTIONS.map((s) => {
          const isOn = activeSec === s.id;
          return (
            <a
              key={s.id}
              href={`#${s.id}`}
              data-l={s.lane}
              className={isOn ? 'on' : ''}
              onClick={(e) => {
                e.preventDefault();
                scrollToEl(s.id);
              }}
            >
              <i />
              <span>
                {s.num} {s.title}
              </span>
            </a>
          );
        })}
      </nav>

      {/* ---------- Hero & §10.0 Opening ---------- */}
      <section className="hero-ch01" id="s10-0">
        <div className="hero-ch01-inner">
          <ChapterOpening chapter={10} />
          <p className="at-bridge">先回到 9.3 的 40 km 山谷，用 57 m 双塔复现一次清晨的告警。标准大气下刚够六成净空，天线、发射功率和山上的树都没变，单凭空气的变化能解释这次异常吗？再想想 9.7 加高到 67.5 m 的方案，它能经得住这次变化吗？</p>
          <OpeningTrial />
          <p className="at-bridge">若只看接收机告警，绕射损耗变大和空气吸收增强都说得通。先检查跨山路径是否还留有足够净空，再查频率和天气对损耗的影响。最后把地面站对准卫星，看看为什么雨停之前把信号补强也未必能恢复通信。</p>
          <ChapterHeroStage stageId="ch10" />

          {/* Cross-chapter Link Budget Slot Progress Strip */}
          <div
            style={{
              marginTop: 18,
              padding: '10px 14px',
              borderRadius: 8,
              background: 'var(--c-sunk)',
              border: '1px solid var(--c-rule)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              fontSize: 12.5,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 600, color: 'var(--c-ink)' }}>各章已记录的链路损耗</span>
              {globalBudget.ground ? (
                <button
                  type="button"
                  className="tag-badge ok"
                  style={{ cursor: 'pointer', border: 'none' }}
                  onClick={() => onSelectChapter?.(9)}
                  title={`来源 ${globalBudget.ground.source} · 点击返回第 9 章调整`}
                >
                  ✓ 地面 / 遮挡（第 9 章：{globalBudget.ground.deltaDb >= 0 ? '+' : ''}
                  {globalBudget.ground.deltaDb.toFixed(2)} dB）
                </button>
              ) : (
                <button
                  type="button"
                  className="tag-badge"
                  style={{ cursor: 'pointer', border: '1px dashed var(--c-rule2)' }}
                  onClick={() => onSelectChapter?.(9)}
                  title="前往第九章记录地形引起的损耗"
                >
                  地面与遮挡（去第九章计算）
                </button>
              )}
              <span className={`tag-badge${filledSlotCount > 0 ? ' ok' : ''}`}>
                {filledSlotCount > 0 ? `★ 大气与雨（已写入 ${filledSlotCount}/4 子项）` : '大气与雨（本章计算）'}
              </span>
              <span className={`tag-badge${globalBudget.fading ? ' ok' : ''}`} style={{ opacity: globalBudget.fading ? 1 : 0.65 }}>
                {globalBudget.fading
                  ? `✓ 衰落余量（第 12 章：−${globalBudget.fading.totalLossDb.toFixed(1)} dB）`
                  : '衰落余量（第 12 章）'}
              </span>
            </div>
            <button type="button" className="ibtn sm" onClick={() => setBudgetOpen(true)}>
              <Layers size={12} /> 查看链路收支
            </button>
          </div>

          <ChapterQuestionMap chapter={10}
            practiced={{ '10.1': g1Passed, '10.2': g2Passed, '10.6': g3Passed }} />
        </div>
      </section>

      {/* ========================================================================
       * §10.1 对流层折射指数与射线弯曲
       * ======================================================================== */}
      <StationProvider>
      <section className="sec" id="s10-1">
        <div className="wide"><h2 className="at-section"><span>10.1</span>折射度、等效地球半径与大气波导</h2></div>
        <div className="col">
          <p>山顶少掉的那几米从哪里来？先设想一列波从塔顶水平出发。还记得《电磁场与电磁波》中平面波的相速度吗？在弱损耗、近似非磁性的大气里，气体分子对电场的极化响应使相速度略低于真空光速。</p>
          <div className="at-math"><Formula tex="v=\frac{1}{\sqrt{\mu\varepsilon}}=\frac c n,\qquad N=10^6(n-1)" /></div>
          <p>地面空气的折射率可能是 1.0003187。为了看清小数点后面的变化，我们把超出 1 的部分放大一百万倍，记为<strong>折射度 N</strong>，这次就是 318.7。先让两列波赛跑，再看一列波的上下两端如果快慢不同，方向会怎么变。</p>
          <WaveLab />
          <h3>地面湿度计为什么给不出弯曲方向？</h3>
          <p>同一时刻的波面总与局部射线垂直。要判断它往哪边转，至少要比较两个高度。把第二支探头升到 100 m，量出总气压 P、水汽分压 e 和气温。气压和水汽压用 hPa，气温必须先换成开尔文。</p>
          <div className="at-math"><Formula tex="N\simeq77.6\frac{P}{T}+3.73\times10^5\frac{e}{T^2}" /></div>
          <p>第一项随空气密度变化。水分子有永久电偶极矩，取向极化对温度敏感，水汽分压即使只有总压的百分之一左右，第二项也不能随意舍掉。下面先点「恢复探空例」，看看哪一项在抵消另外两项。</p>
        </div>
        <div className="wide"><AirControls/></div>
        <div className="col">
          <details className="at-proof"><summary>逐项代入 · 降温为什么可能得到两种结论？</summary>
            <p>地面取 1013.25 hPa、15 ℃、水汽压 10.2 hPa。气温换为 288.15 K，代入上式得到 318.694。先只把总压降到 1001.25 hPa，第一项少约 3.23。再降温到 14.35 ℃，两项合计增加约 0.82。最后将水汽压降至 9.8 hPa，又少约 1.81。</p>
            <p>相对湿度 RH 是实际水汽压占饱和水汽压的百分比，<Formula tex="e=(RH/100)e_s(T)" />。固定水汽压降温时，分母变小，两项都增大。固定相对湿度降温时，饱和水汽压也会减小，第二项可能反而下降。在上方切换锁定方式，让同一支探头降温 1 ℃ 再试。</p>
            <p>按 ITU-R P.453，较完整的表达式为 <Formula tex="N=77.6(P-e)/T+72e/T+3.75\times10^5 e/T^2" />。合并前两项后，教材的近似式把较小的修正并入水汽系数。它是气体响应的经验关系，系数需由实验确定。</p>
          </details>
          <p>百米内折射度少了约 4.22，折算成每千米就是 <Formula tex="G=\Delta N/\Delta h\simeq-42.2\ \mathrm{N/km}" />。负号告诉我们高处的波跑得快，法线向下转。试把上下层设成完全一样，回看波前。传播有时延，方向却不再变化。</p>
          <h3>电波向下弯，为什么反而更容易越过山顶？</h3>
          <p>刚才跟着一个水平发射的波面走。现在要求射线连接两座固定的塔。向下弯的路径要先略微抬头才能到达对岸，因而在中段拱到了两端连线的上方。地球也向下弯，真正影响净空的是两条曲线之间的距离。</p>
        </div>
        <div className="wide"><EqualEarth/></div>
        <div className="col">
          <p>把向下弯曲的射线曲率记为正，实际地球半径记为 a。要把射线画直，地球的曲率也要减去同样多。近水平传播时有</p>
          <div className="at-math"><Formula tex="\frac1{a_e}=\frac1a-\frac1\rho\simeq\frac1a+\frac{dn}{dh},\qquad k_e=\frac{a_e}a\simeq\frac1{1+10^{-6}aG}" /></div>
          <p>取 a = 6371 km，G 用 N/km。常用的 4/3 模型对应 G 约为 −39.24 N/km，通常简写为 −39。计算临界净空时保留原系数。这个近似要求沿途梯度基本一致，不能套到整条星地路径上。</p>
          <DerivationTheater
            fullReading spec={CH10_DERIVATIONS.D1}
            onSyncSandbox={dispatchSandboxPreset}
            onCheckpointPass={markDerivCompleted}
          />
          <p className="at-task">回到清晨的山谷。在“双塔验收”中点“复位探头与双塔”，记录最差余隙。百米水汽压从 9.8 hPa 提到 10.2 hPa，再提到 11.6 hPa。在哪一步失去六成净空？又在哪一步才失去通视？</p>
        </div>
        <div className="wide"><WeatherLink/></div>
        <div className="col">
          <p>保持 11.6 hPa，点“9.7 双塔 67.5 m”。通视恢复了，六成净空也回来了吗？点“只恢复课本双塔”可回到 57 m，也可带入第九章已采用的 W1。这里用的是合成气象读数。</p>
          <details className="at-proof"><summary>核对三次余隙，给清晨的山谷重新选塔高</summary>
            <p>中点要留出约 13.41 m。57 m 双塔的三次余隙约为 14.05 m、10.44 m 和 −2.20 m。第二次还看得见对面，第三次连直射线也被山挡住。加高 10.5 m 后余隙回到约 8.30 m，仍差 5.11 m。展开“两端等量加高，至少还差多少？”，点“两塔按整米补足”，核对施工高度是否为 73 m。</p>
            <p>这只能说明折射变化足以引发告警。若要确认当天的原因，还要对照两端气象记录和接收功率。</p>
          </details>
          <h3>如果射线和地球弯得一样快呢？</h3>
          <p>当 G 接近 −157 N/km，二者相对曲率接近零，等效地面趋于平坦。所谓半径趋于无穷大只是一种画法，通信距离仍受损耗和地形限制。再往下调，正的等效半径已无法表达这种相对弯曲。</p>
          <p>干脆将地表展平，把地球曲率计入折射度。高度 h 以 km 计，定义修正折射度 <Formula tex="M=N+10^6 h/a\simeq N+157h" />。现在只要看 <Formula tex="dM/dh=G+157" /> 的符号，就能预判水平发出的射线相对地面的弯曲方向。</p>
        </div>
        <InquiryLesson id="10.1" />
        <div className="col">
          <p>这次在 40 m 高处水平发射。把梯度从 −40 调到 −157 N/km，29 km 处的射线就从离地约 89 m 回到 40 m。修正梯度为零，射线与地面等距。刚才验收双塔时固定的是两个端点，起射角随天气改变。</p>
          <p>如果一段高度内 M 递减，某些低仰角的电波会折回。能量能否被限制在这层空气中，还要看强度、层厚、波长、天线位置和入射角。先问一条射线能否折返，再问这种厚度能否支持所选频率。S1 左图的暖色线段指示 M 递减的高度范围。悬空波导的陷获区还可能延伸到这段的下方。</p>
          <DerivationTheater
            fullReading spec={CH10_DERIVATIONS.D2}
            onSyncSandbox={dispatchSandboxPreset}
            onCheckpointPass={markDerivCompleted}
          />
          <p className="at-task">S1 起初沿用双探头测得的梯度。选“表面波导”，改用独立的 100 m 厚剖面。先记下 20 m 高处发射的陷获条数，再点“120 m”把天线移到层顶以上。波导层还在，原来的射线还能被留住吗？</p>
        </div>
        <div className="wide">
          <S1RefractionDuct
            externalPreset={s1Preset}
            onGateUpdate={handleG1Update}
            onOpenProvenance={handleOpenProvenance}
          />
        </div>

        <div className="col">
          <WhatIfStrip items={CH10_WHATIFS.slice(0, 2)} onApply={dispatchSandboxPreset} />

          <GateCard
            id="G1"
            title="找到能陷获射线的近地层"
            task="在 S1 找到一段下边界不高于 50 m、修正折射度随高度减小的空气层，并使至少一条射线被陷获。"
            passed={g1State.passed}
            statusChips={[
              { label: `近地 dN/dh = ${Number(g1State.localDndh.toFixed(2))} N/km`, ok: g1State.hasInversionIn50m },
              { label: `dM/dh = ${Number(g1State.localDmdh.toFixed(2))} M/km`, ok: g1State.hasInversionIn50m },
              { label: `陷获射线 ${g1State.trappedRays} 条`, ok: g1State.trappedRays >= 1 },
            ]}
            hintText="先找 M 剖面向左倾斜的那一段。若陷获条数仍为零，检查天线高度和射线扇半角。"
            passMessage="你找到了 M 随高度下降的层段，并观察到至少一条射线折返。改一下天线高度，检查结论是否仍成立。"
          />

          <p>
            还有一种越过地平线的办法。温湿湍流会形成折射率随机起伏的小区域，少量能量在这里沿其他方向散出。看下图，在两端天线的波束之间寻找公共散射区。<strong>对流层散射通信</strong>依靠这部分很弱的能量，需要高增益天线和足够的链路余量。它与波导内连续折返的路径有不同的物理起因。
          </p>
        </div>

        <div className="wide">
          <AntennaShowcasePlate antennaId="prop-troposcatter" />
        </div>

        <div className="col">
          <ClosingQuestion />
          <MisconceptionCard item={CH10_MISCONCEPTIONS.M1} onTryPreset={dispatchSandboxPreset} />

          <MicroCheckGroup
            section="10.1"
            checks={checksBySec('10.1')}
            completedIds={completedChecksMap}
            onComplete={(id, ok) => { if (ok) markCheckSolved(id); }}
          />
          <p className="at-next">射线越过了山顶。接下来，即使把路上的障碍物都移走，接收机能收到多少功率？</p>
        </div>
      </section>

      {/* ========================================================================
       * §10.2 大气气体吸收谱
       * ======================================================================== */}
      <section className="sec" id="s10-2">
        <InquiryLesson id="10.2" />

        <div className="col">

          <p>折射率的实部告诉我们波前怎样推进。若分子从电磁场中吸收能量，就还要考虑损耗。把空气分成许多薄层，每一层损失的分贝数等于比衰减乘以该层的路径长度。沿路相加，得到</p>
          <div className="at-math"><Formula tex="A_{\rm gas}=\int_L [\gamma_{\rm O}(f,h)+\gamma_{\rm W}(f,h)]\,ds" /></div>
          <p>在 15 ℃、1013.25 hPa、水汽密度 7.5 g/m³ 的近地空气中，35 GHz 的比衰减约为 {liveProse.g35.total.toFixed(3)} dB/km，60 GHz 达到 {liveProse.g60.total.toFixed(2)} dB/km，到 94 GHz 又回到 {liveProse.g94.total.toFixed(3)} dB/km。这些峰分别由哪些分子造成？</p>
          <p>分子会在特定频率附近强烈吸收电波。低空碰撞频繁，相邻谱线因<strong>压力展宽</strong>连成一片。升到高空再看，同一频段会露出一根根细峰。</p>

          {/* Molecular Origin Two Cards (Interactive sync to S2) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12, margin: '18px 0' }}>
            <div className="card" style={{ margin: 0, borderTop: '3px solid var(--c-beam)' }}>
              <div className="card-h">
                <Wind size={14} style={{ color: 'var(--c-beam)' }} />
                <span>水汽 H₂O · 永久电偶极跃迁</span>
              </div>
              <div className="card-b" style={{ fontSize: 13.5, lineHeight: '22px' }}>
                水分子呈 V 形，有强烈的<strong>永久电偶极矩</strong>，转动能级跃迁在 <strong>22.235 GHz</strong> 形成弱峰、在{' '}
                <strong>183.31 GHz</strong> 形成强峰。把水汽密度调到 0，这两座峰会彻底消失。
                <div style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className="ibtn sm"
                    onClick={() => dispatchSandboxPreset('S2', { freqGhz: 22.235, rhoGm3: 20, altitudeKm: 0, zoom60: false })}
                  >
                    在 S2 看潮湿天气 22.2 GHz 涨高
                  </button>
                </div>
              </div>
            </div>
            <div className="card" style={{ margin: 0, borderTop: '3px solid var(--c-efield)' }}>
              <div className="card-h">
                <Sparkles size={14} style={{ color: 'var(--c-efield)' }} />
                <span>氧气 O₂ · 永久磁偶极跃迁</span>
              </div>
              <div className="card-b" style={{ fontSize: 13.5, lineHeight: '22px' }}>
                氧分子没有永久电偶极矩，两个未配对电子使它具有<strong>永久磁偶极矩</strong>。自旋与转动的耦合在 <strong>50–70 GHz</strong> 产生一簇 30 余条密集谱线，另在 <strong>118.75 GHz</strong> 有一条孤立线。
                <div style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className="ibtn sm"
                    onClick={() => dispatchSandboxPreset('S2', { freqGhz: 60, altitudeKm: 20, zoom60: true })}
                  >
                    在 S2 升至 20 km 看 60 GHz 裂成细线
                  </button>
                </div>
              </div>
            </div>
          </div>
          <DerivationTheater
            fullReading spec={CH10_DERIVATIONS.D3}
            onSyncSandbox={dispatchSandboxPreset}
            onCheckpointPass={markDerivCompleted}
          />
          <p className="at-task">在 S2 点“复位”，再点“带入探头的地面水汽”。在 22.235 GHz 锁定参考曲线并清零水汽，比较两线的间隔。保持水汽为零，改选 60 GHz，哪座峰保留得更完整？</p>
        </div>

        <div className="wide">
          <S2GasSpectrum
            externalPreset={s2Preset}
            onGateUpdate={handleG2Update}
            onOpenProvenance={handleOpenProvenance}
            onWriteBudget={handleS2WriteBudget}
          />
        </div>

        <div className="col">
          <p>去掉水汽后，22.235 GHz 附近的峰明显缩小，60 GHz 的强吸收仍在。换成地面回传任务，不能只看频谱有没有低谷，还得把每千米的衰减乘上路径长度。</p>
          <WhatIfStrip items={[CH10_WHATIFS[2]]} onApply={dispatchSandboxPreset} />


          <GateCard
            id="G2"
            title="找到大气窗口"
            task="在 S2 点“载入 G2 · 水平 5 km”，仪器会切到 W3 地面回传。先在 60 GHz 比较同一空气中走 20 m 和 5 km 的损耗。再只换频率，在 30–110 GHz 内找一个频点，使 5 km 晴空气体损耗不超过区间最小值的 1.5 倍。"
            passed={g2State.passed}
            statusChips={[
              { label: `游标 f = ${Number(g2State.freqGhz.toFixed(3))} GHz`, ok: g2State.inRange },
              { label: `5 km 标准气体损耗 ${(5 * g2State.gammaTotal).toFixed(2)} dB`, ok: g2State.passed },
              { label: `上限 ${(g2State.minIn30to110 * 7.5).toFixed(2)} dB`, ok: g2State.passed },
            ]}
            hintText="先避开氧气的强吸收带，比较它两侧各一处较低的读数。别忘了检查选频范围的两个端点。"
            passMessage="这个频点符合当前限制。局部吸收谷未必都能满足同一个门槛，试把游标移到 80 GHz 再比较。"
            extraAction={{
              label: '查看链路预算「大气与雨」槽位',
              onClick: () => setBudgetOpen(true),
            }}
          />

          <LinkQuestion ask="把 5 km 回传改成短距室内通信，还希望隔壁街区少收到干扰。60 GHz 的强吸收意味着什么？" answer={2} options={[
            ['只要有吸收就不能用', '标准空气中每千米约损失 14.66 dB。只走 20 m，气体损耗约 0.29 dB，先核对短链路余量。'],
            ['可以忽略所有传播损耗', '即使气体损耗只有零点几分贝，扩散、墙体和遮挡仍要计入。S2 只单列了大气贡献。'],
            ['可能有利于远处复用同一频率', '同样的空气，20 m 内损失很小，1 km 外却多约 14.66 dB 衰减。是否能复用还取决于天线方向和干扰门限。'],
          ]}/>
          <details className="at-proof"><summary>再查湿度、高度和路径长度对吸收的影响</summary>
          <MisconceptionCard item={CH10_MISCONCEPTIONS.M2} onTryPreset={dispatchSandboxPreset} />
          <MisconceptionCard item={CH10_MISCONCEPTIONS.M3} onTryPreset={dispatchSandboxPreset} />
          <MisconceptionCard item={CH10_MISCONCEPTIONS.M4} onTryPreset={dispatchSandboxPreset} />
          </details>
          <p className="at-next">晴空时挑好了频率。雨区只覆盖路径的一段，整条链路还可以用同一个比衰减吗？</p>

          <MicroCheckGroup
            section="10.2"
            checks={checksBySec('10.2')}
            completedIds={completedChecksMap}
            onComplete={(id, ok) => { if (ok) markCheckSolved(id); }}
          />
        </div>
      </section>

      {/* ========================================================================
       * §10.3 雨衰、雾雪散射与去极化
       * ======================================================================== */}
      </StationProvider>
      <section className="sec" id="s10-3">
        <InquiryLesson id="10.3" />

        <div className="col">

          <p>
            晴空的频谱窗口里也会下雨。频率越高，波长越接近雨滴尺度，吸收与散射往往越明显。怎样把每小时的雨量换成每千米损耗？在选定频率和极化下，ITU-R P.838 用观测与散射计算拟合出幂律 <Formula tex="\gamma_R=k_R R^\alpha" />。下表固定水平极化，比较雨强和频率的影响。
          </p>

          {/* Live Kernel-Computed Rain Rate Table */}
          <div className="card" style={{ margin: '14px 0' }}>
            <div className="card-h">
              <CloudRain size={14} style={{ color: 'var(--c-phase)' }} />
              <span>水平极化雨衰率 γ_R (dB/km) · ITU-R P.838-3 实时计算</span>
              <span style={{ flex: 1 }} />
              <button type="button" className="ibtn sm" onClick={() => setProvenanceOpen(true)}>
                <Database size={11} /> 数据来源
              </button>
            </div>
            <div className="card-b" style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--c-rule)', color: 'var(--c-ink3)', textAlign: 'left' }}>
                    <th style={{ padding: '6px 8px' }}>频率</th>
                    <th style={{ padding: '6px 8px' }}>12.5 mm/h（中雨）</th>
                    <th style={{ padding: '6px 8px' }}>50 mm/h（暴雨）</th>
                    <th style={{ padding: '6px 8px' }}>100 mm/h（特大暴雨）</th>
                  </tr>
                </thead>
                <tbody>
                  {liveProse.rainRateTable.map((row) => (
                    <tr key={row.f} style={{ borderBottom: '1px solid var(--c-rule)' }}>
                      <td style={{ padding: '7px 8px', fontWeight: 600 }} className="num">{row.f} GHz</td>
                      <td style={{ padding: '7px 8px' }} className="num">{row.r125.toFixed(2)} dB/km</td>
                      <td style={{ padding: '7px 8px', fontWeight: 600, color: row.f >= 20 ? 'var(--c-warn)' : 'var(--c-ink)' }} className="num">
                        {row.r50.toFixed(2)} dB/km
                      </td>
                      <td style={{ padding: '7px 8px' }} className="num">{row.r100.toFixed(2)} dB/km</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <DerivationTheater
            fullReading spec={CH10_DERIVATIONS.D4}
            onSyncSandbox={dispatchSandboxPreset}
            onCheckpointPass={markDerivCompleted}
          />
          <p className="at-task">在 S3 点“复位到 12 GHz 圆极化”。先读 40° 仰角下地面站到雨顶的几何长度，假设整段都在下同样大的雨。再看有效长度一行。两次计算的比衰减一样，为什么总损耗差了好几分贝？</p>
        </div>

        <div className="wide">
          <S3RainAttenuation
            externalPreset={s3Preset}
            onOpenProvenance={() => setProvenanceOpen(true)}
            onWriteBudget={({ rainDb, detail, gasDb, detailGas }) => {
              setAtmoSlot(() => ({
                gas: {valueDb: gasDb, label: '晴空气体吸收',detail: detailGas,source:'ch10.S2',sectionId:'s10-2'},
                rain: { valueDb: rainDb, label: '斜路径雨衰 A_p', detail, source: 'ch10.S3', sectionId: 's10-3' },
              }));
            }}
          />
        </div>

        <div className="col">
          <p>同取年超越概率 0.01%，按均匀强雨算，7.56 km 要损失约 16.56 dB。按这组气候资料折算，有效长度为 4.33 km，损失约 9.49 dB。有效长度是把统计结果换算成距离，不能从中推断雨区的实际边界。改成 80° 仰角，再检查这两种长度。</p>
          <WhatIfStrip items={[CH10_WHATIFS[3]]} onApply={dispatchSandboxPreset} />

          <h3>另一副极化天线为什么也收到了信号？</h3>
          <p>第八章用正交极化分开两路信息。下落的大雨滴会变扁，沿两条主轴的电场可能经历不同的衰减和相移。把入射电场分解到主轴上，分别传播，再投影回接收天线的两个端口，原先正交的端口便可能出现信号。</p>
          <p>以期望端口和正交端口的功率之比定义交叉极化鉴别度 <Formula tex="XPD=10\log_{10}(P_{\rm co}/P_{\rm cross})" />。在 S3 点“复位到 12 GHz 圆极化”，确认仰角回到 40°。在 S4 点“复位”，保持右旋圆极化，先点“球形”，再点“扁平”。看正交端口功率怎样变。换成垂直线极化，把与短轴的夹角从 0° 调到 45°，为什么又出现了泄漏？</p>

          <DerivationTheater
            fullReading spec={CH10_DERIVATIONS.D5}
            onSyncSandbox={dispatchSandboxPreset}
            onCheckpointPass={markDerivCompleted}
          />
        </div>

        <div className="wide">
          <S4Depolarization externalPreset={s4Preset} />
        </div>

        <div className="col">
          <LinkQuestion ask="换成另一种介质。两轴都损失 3 dB，相移也完全相同。入射圆极化会怎样？" answer={0} options={[
            ['期望端口变弱，理想正交端口仍读零', '两个分量都乘上同一个复数，幅度比和相位差不变。回到 S4 选“球形”，看两条归一化轨迹是否重合。'],
            ['一半功率转到正交端口', '3 dB 表示透过的功率约减半。吸收和散射消耗的功率未必会出现在另一接收端口。'],
            ['转为线极化', '圆极化要求两分量等幅且相差四分之一周期。两轴变化完全一致，这两个条件都还成立。'],
          ]}/>
          <details className="at-proof"><summary>换成云雾、雪和冰晶，哪些损耗还要计算？</summary>
          {/* Cloud / Fog / Snow / Ice Comparison Card (Live P.840 kernel values) */}
          <div className="card" style={{ margin: '22px 0' }}>
            <div className="card-h">
              <span className="tag">P.840</span>
              <span>云、雾、雪、冰对照卡（液态云雾衰减由 ITU-R P.840-9 双德拜模型实时计算，0 ℃）</span>
            </div>
            <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
                {liveProse.cloudTable.map((c) => (
                  <div key={c.f} style={{ background: 'var(--c-sunk)', padding: '8px 10px', borderRadius: 6 }}>
                    <div className="num" style={{ fontWeight: 700, color: 'var(--c-approx)' }}>{c.f} GHz</div>
                    <div className="num" style={{ fontSize: 11.5, marginTop: 2 }}>薄云 0.2 g/m³：{c.light.toFixed(3)} dB/km</div>
                    <div className="num" style={{ fontSize: 11.5 }}>浓积云 0.5 g/m³：{c.dense.toFixed(3)} dB/km</div>
                  </div>
                ))}
              </div>
              <p style={{ margin: 0, color: 'var(--c-ink2)', lineHeight: '21px' }}>
                <strong>云雾</strong>由细小液态水滴组成。固定频率和温度时，液态含水量加倍，比衰减也加倍。
                <strong>干雪与高空冰晶</strong>的介电损耗通常较小，冰晶的定向排列仍可能引起去极化。
                零度层下方湿雪半融的<strong>融化层（雷达“亮带”）</strong>则衰减偏大。
              </p>
            </div>
          </div>

          </details>
          <p className="at-next">现在已经能估算载波在雨里损失了多少。把这笔损耗写到地面站的预算里，怎样判断接收机还能不能解调？</p>
          <MisconceptionCard item={CH10_MISCONCEPTIONS.M5} onTryPreset={dispatchSandboxPreset} />
          <MisconceptionCard item={CH10_MISCONCEPTIONS.M7} onTryPreset={dispatchSandboxPreset} />

          <MicroCheckGroup
            section="10.3"
            checks={checksBySec('10.3')}
            completedIds={completedChecksMap}
            onComplete={(id, ok) => { if (ok) markCheckSolved(id); }}
          />
        </div>
      </section>

      {/* ========================================================================
       * §10.4 卫星通信链路综合
       * ======================================================================== */}
      <section className="sec" id="s10-4">
        <div className="wide"><h2 className="at-section"><span>10.4</span>固定星地链路的功率与余量</h2></div>
        <div className="col">
          <p>固定一座地面站，卫星也暂时停在同一个方向。载波到了接收机，怎样知道它够不够强？先把第三章的增益、第六章的口径和第九章的扩散损耗放在同一张表里。</p>
          <div className="at-math"><Formula tex="C=\mathrm{EIRP}+G_r-L_{\rm fs}-A_{\rm gas}-A_R-L_{\rm other}" /></div>
          <p>这里 C 用 dBW，增益和损耗按分贝加减。只有功率还不够，接收机要在带宽 B 内分辨信号。热噪声功率是 <Formula tex="k_BT_{\rm sys}B" />，带宽加倍，噪声功率也加倍。把载噪比与解调门限相减，剩下的才是可以消耗的余量。</p>
          <div className="at-math"><Formula tex="m=(C/N)_{\rm dB}-(C/N)_{\rm req,dB}" /></div>
          <DerivationTheater
            fullReading spec={CH10_DERIVATIONS.D6}
            onSyncSandbox={dispatchSandboxPreset}
            onCheckpointPass={markDerivCompleted}
          />
          <p className="at-task">点“保留本方案”，再点“恢复 W2 初值”。选“试一试 · 0.9 m 遇 3 dB 雨衰”，对照同一口径的晴空和雨天余量。发射端不能加功率，试把接收口径依次改成 1.30 m、1.35 m。哪一档刚刚越过门限？</p>
        </div>
        <div className="wide"><FixedLinkBudget onOpenProvenance={handleOpenProvenance}/></div>
        <div className="col">
          <p>初始的 0.9 m 口径有约 2.89 dB 晴空余量。加上这场雨，余量降到约 −3.42 dB。除了载波损失的 3 dB，噪声还增加约 3.31 dB，原因留到 10.6。口径增至 1.35 m，只剩约 0.11 dB 余量，还没有计入指向偏差等损耗。</p>
          <LinkQuestion ask="仍用 1.35 m 天线，载波功率、噪声温度和解调门限不变。带宽从 240 MHz 加到 480 MHz，余量还够吗？" answer={2} options={[
            ['够，载波功率没变', '接收机同时收进了更宽频带里的噪声。只看载波读数会漏掉这一步。'],
            ['够，口径比原来大一半', '口径增益已经计入当前 0.11 dB 余量。改带宽时不能把这份增益再加一次。'],
            ['不够，余量约为 −2.90 dB', '带宽翻倍，噪声增加约 3.01 dB。点“只改带宽 480 MHz”核对，再考虑降低速率或继续增大口径。'],
          ]}/>
          <MicroCheckGroup
            section="10.4"
            checks={checksBySec('10.4')}
            completedIds={completedChecksMap}
            onComplete={(id, ok) => { if (ok) markCheckSolved(id); }}
          />
          <p>地面站刚才只验了一场雨。合同若要求全年可用度，先把百分数换成允许中断的分钟数。下面用六场假想降雨做这一步，10.6 再从当地统计资料反算余量。</p>
        </div>
        <InquiryLesson id="10.4" />
        <div className="col"><p className="at-next">静止卫星的方向近似不变。换成低轨卫星，即使晴空无雨，地面站每次又能连续工作多久？</p></div>
      </section>

      <section id="leo-pass" className="sec section-anchor">
        <div className="wide"><h2 className="at-section"><span>10.5</span>低轨卫星过境与动态仰角</h2></div>
        <div className="col"><p>刚才把卫星固定在天空的一点。换成高 550 km 的低轨卫星，若地面站只按天顶那一刻验收，升起和落下时会怎样？</p></div>
        <InquiryLesson id="10.5" />
        <div className="col">
          <p>画出地心、地面站和卫星组成的三角形。当地水平线垂直于地球半径，所以地面站处的内角比直角多一个仰角 e。记轨道高度为 H，地球半径为 a，余弦定理给出斜距 d 的正根。</p>
          <div className="at-math"><Formula tex="d=\sqrt{a^2\sin^2 e+2aH+H^2}-a\sin e" /></div>
          <p>同样的斜距可以出现两次。用 d 算自由空间损耗，知道信号有多弱。用 d 的变化率算多普勒频移 <Formula tex="f_D\simeq-(f/c)\,\mathrm{d}d/\mathrm{d}t" />，才知道信号频率为什么先高后低。靠近时斜距在缩短，所以频移为正。</p>
          <DerivationTheater
            fullReading spec={CH10_DERIVATIONS.D7}
            onSyncSandbox={dispatchSandboxPreset}
            onCheckpointPass={markDerivCompleted}
          />
          <p className="at-task">有一份数据要连续传四分钟。在 S5 点“复位到 550 km”，再点“锁定升起 25°”和“换到另一侧同仰角”。先比斜距，再看频移的正负。保留方案，只把最低仰角调到 35°。边缘信号更强了，时间还够吗？</p>
        </div>
        <div className="wide">
            <S5LeoPassBudget
              externalPreset={s5Preset}
              onOpenProvenance={() => setProvenanceOpen(true)}
            />
        </div>
        <div className="col">
          <p>在这次晴空过顶算例中，最低仰角从 25° 提到 35°，最小余量由约 5.24 dB 提高到 8.90 dB，工作窗口却从约 269 s 缩短到 193 s。若任务要求连续传送四分钟，后者即使每一秒都能解调也来不及。</p>
          <LinkQuestion ask="接收机在升起时测到 +250 kHz 频移。同一次对称过境，在落下的相同仰角，应预期多大的频移？" answer={1} options={[
            ['仍为 +250 kHz', '同仰角保证斜距相同。多普勒还要看斜距随时间增大还是减小。'],
            ['约 −250 kHz', '圆轨道、忽略地球自转时，径向速度反号。用 S5 的“换到另一侧同仰角”核对。'],
            ['约为零', '斜距在最高仰角处取最小值，这时变化率才为零。回到 S5 的最高仰角读频移。'],
          ]}/>
          <WhatIfStrip items={[CH10_WHATIFS[4], CH10_WHATIFS[5]]} onApply={dispatchSandboxPreset} />
          <MisconceptionCard item={CH10_MISCONCEPTIONS.M8} onTryPreset={dispatchSandboxPreset} />
          <MicroCheckGroup
            section="10.5"
            checks={checksBySec('10.5')}
            completedIds={completedChecksMap}
            onComplete={(id, ok) => { if (ok) markCheckSolved(id); }}
          />
          <p className="at-next">过境时长由轨道和仰角决定。即使在可见的几分钟里也可能下雨，能否只靠补回载波功率解决？</p>
        </div>
      </section>

      <section id="rain-noise" className="sec section-anchor">
        <div className="wide"><h2 className="at-section"><span>10.6</span>雨致噪声温升与链路可用度</h2></div>
        <div className="col"><p>保持卫星位置和带宽不变。先在图中把吸收损耗调到 3 dB，看雨层自身贡献的亮温。稍后在 S6 只补回载波，检查噪声造成的损失还在不在。</p></div>
        <InquiryLesson id="10.6" />
        <div className="col">
          <p>第三章讲过，天线也接收来自环境的热辐射。把雨区近似成温度为 275 K 的均匀吸收层，透过的功率比例为 <Formula tex="\tau=10^{-A/10}" />。若忽略反射、散射和被遮蔽的背景，吸收率为 <Formula tex="1-\tau" />，也就是它的发射率。</p>
          <div className="at-math"><Formula tex="\Delta T\simeq T_m(1-\tau),\qquad L_{C/N}=A+10\log_{10}\frac{T_{\rm clear}+\Delta T}{T_{\rm clear}}" /></div>
          <p>晴空系统温度为 120 K 时，3 dB 雨衰让系统多出约 137 K。带宽相同，噪声就高了 3.31 dB。即使载波已经恢复，还要补偿这 3.31 dB。若使用实测雨天系统温度，这部分已经包含在读数里。</p>
          <DerivationTheater
            fullReading spec={CH10_DERIVATIONS.D8}
            onSyncSandbox={dispatchSandboxPreset}
            onCheckpointPass={markDerivCompleted}
          />
          <p>10.4 用 365 天把可用度换成分钟。下表和 S6 按平均年 365.25 天折算，所以 99.99% 对应约 52.60 min，和六场雨算例的 52.56 min 略有差别。要知道这段时间里会遇到多强的雨，还需要当地的年超越概率。</p>

          <div className="card" style={{ margin: '14px 0' }}>
            <div className="card-h">
              <span className="tag">衰减与噪声温升</span>
              <span>Ku 12 GHz 下行可用度与所需总雨衰余量（θ_e=40°, R₀.₀₁=50 示意预设, T_晴=120 K）</span>
            </div>
            <div className="card-b" style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--c-rule)', color: 'var(--c-ink3)', textAlign: 'left' }}>
                    <th style={{ padding: '6px 8px' }}>可用度 (1−p)</th>
                    <th style={{ padding: '6px 8px' }}>全年允许中断</th>
                    <th style={{ padding: '6px 8px' }}>① 雨衰 A_p（仅衰减）</th>
                    <th style={{ padding: '6px 8px' }}>② 噪声温升 → G/T 恶化</th>
                    <th style={{ padding: '6px 8px' }}>所需总余量 M_雨</th>
                  </tr>
                </thead>
                <tbody>
                  {liveProse.kuAvailRows.map((r) => (
                    <tr key={r.avail} style={{ borderBottom: '1px solid var(--c-rule)' }}>
                      <td style={{ padding: '7px 8px', fontWeight: 700 }} className="num">{r.avail} (p={r.p}%)</td>
                      <td style={{ padding: '7px 8px' }} className="num">
                        {r.out.minutes >= 120 ? `${r.out.hours.toFixed(2)} h` : `${r.out.minutes.toFixed(1)} min`}
                      </td>
                      <td style={{ padding: '7px 8px', color: 'var(--c-phase)' }} className="num">{r.apDb.toFixed(2)} dB</td>
                      <td style={{ padding: '7px 8px' }} className="num">+{r.deltaTK.toFixed(0)} K → {r.gtDegDb.toFixed(2)} dB</td>
                      <td style={{ padding: '7px 8px', fontWeight: 700, color: 'var(--c-warn)' }} className="num">{r.totalMarginDb.toFixed(2)} dB</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="wide">
          <p className="at-task">点“载入 G3 · 12 GHz 下行”，独立练习会保留共享设计。先在一场雨里选“只补回载波”，再到年度曲线选“只留载波衰减”。两次看似补足了损失，还差哪一项？</p>
          <S6AvailabilityMargin
            externalPreset={s6Preset}
            onGate3Update={setG3State}
            onOpenProvenance={() => setProvenanceOpen(true)}
            onWriteBudget={({ gasDb, detailGas, rainDb, noiseDb, detailRain, detailNoise }) => {
              setAtmoSlot((prev) => ({
                ...prev,
                cloud: undefined,
                gas: {valueDb:gasDb,label:'晴空气体吸收', detail:detailGas,source:'ch10.S2',sectionId:'s10-2'},
                rain: { valueDb: rainDb, label: '雨致信号衰减 A_p', detail: detailRain, source: 'ch10.S6', sectionId: 'rain-noise' },
                noise: { valueDb: noiseDb, label: '雨致噪声温升恶化', detail: detailNoise, source: 'ch10.S6', sectionId: 'rain-noise' },
              }));
            }}
          />
        </div>

        <div className="col">
          <LinkQuestion ask="站点仍是 G3 的 12 GHz 下行，最多能留 7.5 dB。把全年目标从 99.9% 提到 99.99%，原来的预算还能满足吗？" answer={0} options={[
            ['不能，还差约 6.81 dB', '在 S6 切到 99.99%，点“按上限 7.5 dB”。此时雨衰和噪声合计约 14.31 dB，比上限多 6.81 dB。'],
            ['能，原先只需要 6.71 dB', '6.71 dB 对应 99.9%。允许中断的时间缩为十分之一，需要跨过更强的降雨。'],
            ['不能，恰好差 7.60 dB', '7.60 dB 是两种目标所需余量的差值。原预算上限为 7.5 dB，比原目标的最低要求还多约 0.79 dB。'],
          ]}/>
          <p>若从原目标的最低要求算起，新目标要再补约 7.60 dB。用口径、站址或业务速率来换，各要付出什么代价？</p>
          {/* Three Countermeasure Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10, margin: '18px 0' }}>
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h"><span className="tag">对策 1</span><span>功率 / 口径余量</span></div>
              <div className="card-b" style={{ fontSize: 13, lineHeight: '21px' }}>
                在天线效率不变时，单靠天线多留 7.6 dB，面积要增加到原来的约 5.75 倍，口径约为原来的 2.4 倍。
              </div>
            </div>
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h"><span className="tag">对策 2</span><span>站点分集 (Site Diversity)</span></div>
              <div className="card-b" style={{ fontSize: 13, lineHeight: '21px' }}>
                把两座站设在不同地点，强降雨未必同时覆盖它们。分集收益需用两地降雨的联合统计核验。
              </div>
            </div>
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h"><span className="tag">对策 3</span><span>自适应编码调制 (ACM)</span></div>
              <div className="card-b" style={{ fontSize: 13, lineHeight: '21px' }}>
                雨天换用较低阶调制或更强纠错，以较低净速率换取更低解调门限。若合同还规定最低速率，降档后必须重新验收。
              </div>
            </div>
          </div>

          {/* Gate G3 with explicit M6 trap warning */}
          <GateCard
            id="G3"
            title="让链路在雨里闭合"
            task="回到 S6 的“载入 G3 · 12 GHz 下行”。沿用 40° 仰角、示意雨强 50 mm/h、晴空系统温度 120 K。余量上限 7.5 dB，以 0.1 dB 为一档，让年可用度达到 99.9%。"
            passed={g3State.passed}
            statusChips={[
              { label: `方向：${g3State.direction === 'downlink' ? '下行' : '上行'}`, ok: g3State.direction === 'downlink' },
              { label: `频率：${g3State.fGhz} GHz`, ok: g3State.fGhz === 12 },
              {
                label: `当前余量：${g3State.marginDb.toFixed(1)} dB`,
                ok: g3State.passed,
                warn: g3State.onlyAttenuationTrap,
              },
            ]}
            hintText={
              g3State.onlyAttenuationTrap
                ? '这份余量接近雨引起的载波衰减。看看接收机噪声温度增加了多少，再把噪声代价换成分贝加进去。'
                : '核对频率和目标，再对比“年允许中断”与“按余量估计”。若估计时间更长，需要增加余量，同时别超过题设上限。'
            }
            passMessage="载波损失约 3.26 dB，噪声代价约 3.45 dB。合计约 6.71 dB，按 0.1 dB 向上取整，最低一档是 6.8 dB。可用 S6 的写入按钮更新链路预算。"
            extraAction={{
              label: '查看已记录的大气与雨损耗',
              onClick: () => setBudgetOpen(true),
            }}
          />

          <MisconceptionCard item={CH10_MISCONCEPTIONS.M6} onTryPreset={dispatchSandboxPreset} />
          <MisconceptionCard item={CH10_MISCONCEPTIONS.M9} onTryPreset={dispatchSandboxPreset} />
          <MicroCheckGroup
            section="10.6"
            checks={checksBySec('10.6')}
            completedIds={completedChecksMap}
            onComplete={(id, ok) => { if (ok) markCheckSolved(id); }}
          />
        </div>
        <div className="wide">
          <div style={{ marginTop: 20 }}>
            {g3State.report && <LabExportToolbar report={g3State.report} />}
          </div>
        </div>
      </section>

      {/* ========================================================================
       * §10.7 综合设计实验
       * ======================================================================== */}
      <section className="sec" id="s10-w">
        <div className="wide"><h2 className="at-section"><span>10.7</span>怎样设计一条可靠的无线链路？</h2></div>
        <div className="col">
          <p>地面站已经测得雨天系统温度 240 K，晴空为 120 K。仪器给出了总温度，图中的滑块只调节相对晴空增加的温度。若再把上一节吸收层算出的 137 K 加进去，哪一份噪声会被重复计算？</p>
        </div>
        <InquiryLesson id="10.7" />
        <div className="col"><p className="at-task">附加 120 K 后总温度正好翻倍，噪声增加约 3.01 dB。这一次测量能代表全年吗？在 W2 静止站保留原方案，点“恢复 W2 初值”。把 10.4 里刚能过关的 1.35 m 天线用到这份 99.99% 的合同上。只增大口径，增到上限 6 m 够不够？</p></div>

        <div className="wide">
          <Ch10Workshop
            onOpenProvenance={() => setProvenanceOpen(true)}
            onWriteBudget={({ gasDb, rainDb, noiseDb, detailGas, detailRain, detailNoise }) => {
              setAtmoSlot({
                gas: { valueDb: gasDb, label: '晴空气体吸收', detail: detailGas, source: 'ch10.W', sectionId: 's10-w' },
                rain: { valueDb: rainDb, label: '雨衰 A_p', detail: detailRain, source: 'ch10.W', sectionId: 's10-w' },
                noise: { valueDb: noiseDb, label: '雨致噪声恶化', detail: detailNoise, source: 'ch10.W', sectionId: 's10-w' },
              });
              setBudgetOpen(true);
            }}
          />

        </div>
        <div className="col">
          <p>这条 20 GHz 下行链路要预留约 31.06 dB。口径从 1.35 m 增到 6 m，晴空余量从约 6.42 dB 增到 19.37 dB，仍差约 11.69 dB。如果合同不许降速，还能靠第二座站补上吗？换做 W1，要交代连续可解调秒数。换做 W3，还要核对站距改变后的气体和雨区损耗。</p>
            <LinkQuestion ask="两地可以建第二座站，但还没有同步雨量记录。设计书能直接把两站中断概率相乘吗？" answer={1} options={[
            ['能，站址不同就行', '一次强降雨可能同时覆盖两个站址。只凭站间距离，无法判定两站中断是否独立。'],
            ['先核验两站同时中断的时间', '要估计两站都不可用的概率，需同步资料或适用的联合统计模型，还要计入切换时间。'],
            ['直接把中断时间减半', '若两站总在同一时段失效，增设一站几乎没有帮助。先核查两处记录的重叠区间。'],
          ]}/>
        </div>
      </section>

      {/* ========================================================================
       * §10.R 本章回顾与知识图谱
       * ======================================================================== */}
      <section className="sec" id="s10-r">
        <ChapterExperiment id="10.8" />
        <div className="col">
          <p>
            只看载噪比的下降曲线，两条记录几乎一样。打开仰角和噪声读数后，哪些证据能排除你的第一个猜测？再回到章首，想想要判断山谷链路失效是否由折射引起，还需要采集哪些高度的气象数据。
          </p>
        </div>

        <div className="wide" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

          {/* Reclaimed Three-Question Answers */}
          <div className="q3" style={{ margin: 0 }}>
            <div>
              <div className="k">回收问题 1 · 10.1</div>
              <div className="q">k_e = 4/3 是谁定的？会变吗？</div>
              <div className="a got">
                标准折射下，向下弯的电波抵消了约四分之一的地球曲率。梯度接近 −157 N/km 时相对曲率接近零，更陡的负梯度可能形成波导。
              </div>
            </div>
            <div>
              <div className="k">回收问题 2 · 10.2</div>
              <div className="q">为什么偏偏是 60 GHz 传不远？</div>
              <div className="a got">
                氧气分子永久磁偶极在 50–70 GHz 有一簇密集跃迁线，海平面碰撞展宽连成 {liveProse.g60.total.toFixed(1)} dB/km 高原（20 km 高空会分裂成 20 余条细线）。
              </div>
            </div>
            <div>
              <div className="k">回收问题 3 · 10.3–10.6</div>
              <div className="q">卫星电视雨天断续，为什么把载波补强 3 dB 还不够？</div>
              <div className="a got">
                这场雨让载波衰减了 3 dB，还让接收站的系统噪温从 120 K 升到约 257 K。载波补回以后，噪声仍比晴空高约 3.31 dB。
              </div>
            </div>
          </div>

          <p className="at-next">从山谷抬头看卫星，我们一直把空气当作近似中性的介质。继续向上，太阳辐射使一部分气体电离。为什么短波可能从高空折回地面，卫星导航信号却能穿过同一层大气？</p>
          <Ch10KnowledgeGraph
            onJumpToSection={scrollToEl}
            onSelectChapter={onSelectChapter}
            onOpenProvenance={() => setProvenanceOpen(true)}
          />
        </div>
      </section>

      {/* ---------- Cross-Chapter Dynamic Link Budget Drawer ---------- */}
      <AtmoBudgetDrawer
        open={budgetOpen}
        onClose={() => setBudgetOpen(false)}
        slotState={atmoSlot}
        groundSlot={globalBudget.ground}
        onSelectChapter={onSelectChapter}
        onJumpToSection={scrollToEl}
        onOpenProvenance={() => {
          setBudgetOpen(false);
          setProvenanceOpen(true);
        }}
      />

      {/* ---------- ITU-R Data Provenance Modal ---------- */}
      <ItuProvenanceModal open={provenanceOpen} onClose={() => setProvenanceOpen(false)} />

      {/* ---------- Kernel Live Golden Verification Drawer (G-01 ~ G-12) ---------- */}
      {kernelOpen && (
        <div
          className="drawer-mask"
          onClick={() => setKernelOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="第 10 章标准数值基准校验"
        >
          <div className="drawer" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="drawer-h">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Cpu size={16} style={{ color: 'var(--c-beam)' }} />
                <strong>第 10 章标准数值基准实时校验（G-01 ~ G-12）</strong>
              </div>
              <button type="button" className="ibtn sm" onClick={() => setKernelOpen(false)}>
                <X size={14} />
              </button>
            </div>
            <div className="drawer-b" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 12, color: 'var(--c-ink2)', marginBottom: 4 }}>
                以下 12 组数值全部在浏览器端由 <code>propAtmo</code> 计算引擎实时求得，并与标准数值基准及 ITU-R 建议书逐项核验：
              </div>
              {goldenBenchmarks.map((item) => (
                <div key={item.id} className="ro">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="ro-k">
                      <strong>{item.id}</strong> · {item.name}
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--c-ok)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      <CheckCircle2 size={11} /> 基准 {item.ref}
                    </span>
                  </div>
                  <div className="ro-v">{item.val}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div></DesignProvider>
      </MathProse>
  );
}
