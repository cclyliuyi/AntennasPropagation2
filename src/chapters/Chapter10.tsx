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
import { S0AtmoHero as RawS0AtmoHero } from '../components/ch10/S0AtmoHero';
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

const S0AtmoHero = memo(RawS0AtmoHero);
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
  { id: 's10-0', num: '10.0', title: '空气不是空的', lane: 'refract' },
  { id: 's10-1', num: '10.1', title: '对流层折射与波导', lane: 'refract' },
  { id: 's10-2', num: '10.2', title: '大气气体吸收谱', lane: 'absorb' },
  { id: 's10-3', num: '10.3', title: '雨衰、云雾与去极化', lane: 'absorb' },
  { id: 's10-4', num: '10.4', title: '卫星通信链路综合', lane: 'satlink' },
  { id: 's10-w', num: '10.W', title: '天气保险综合设计实验', lane: 'satlink' },
  { id: 's10-r', num: '10.R', title: '本章回顾与图谱', lane: 'satlink' },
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

function scrollToEl(id: string) {
  const cleanId = id.startsWith('#') ? id.slice(1) : id;
  const el = document.getElementById(cleanId);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
      init.noise = { valueDb: saved.noiseDb, label: '雨致噪声温升', detail: saved.label, source: 'ch10.S6', sectionId: 's10-4' };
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
        Math.round(prev.localDndh) === Math.round(next.localDndh) &&
        Math.round(prev.localDmdh) === Math.round(next.localDmdh) &&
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
        Math.abs(prev.freqGhz - next.freqGhz) < 0.05 &&
        Math.abs(prev.gammaTotal - next.gammaTotal) < 0.002 &&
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
      setAtmoSlot((prev) => ({
        ...prev,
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
    const target = typeof preset.sandbox === 'string' ? preset.sandbox : sandbox;

    if (target === 'S1') {
      setS1Preset({
        seq,
        preset: typeof preset.preset === 'string' ? (preset.preset as ProfilePresetId) : undefined,
        gradient: typeof preset.gradient === 'number' ? preset.gradient : undefined,
        plotMode: preset.plotMode === 'N' || preset.plotMode === 'M' ? preset.plotMode : undefined,
        freqGhz: typeof preset.freqGhz === 'number' ? preset.freqGhz : undefined,
        P: typeof preset.P === 'number' ? preset.P : undefined,
        T_c: typeof preset.T_c === 'number' ? preset.T_c : undefined,
        e: typeof preset.e === 'number' ? preset.e : undefined,
      });
      if (shouldScroll) scrollToEl('sandbox-S1');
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
    const g22 = specificGas(22.235, 1013.25, 288.15, 7.5);
    const g60 = specificGas(60.0, 1013.25, 288.15, 7.5);
    const g60TwoKmFactor = Math.round(Math.pow(10, (g60.total * 2) / 10));
    const g35 = specificGas(35.0, 1013.25, 288.15, 7.5);
    const g94 = specificGas(94.0, 1013.25, 288.15, 7.5);
    const slant12at40 = slantGasEquivalent(12, 40, 1013.25, 288.15, 7.5);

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

    return { g22, g60, g60TwoKmFactor, g35, g94, slant12at40, cloudTable, rainRateTable, kuAvailRows };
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
      { id: 'G-01', name: '海平面标准折射率 N', val: `${g01.N.toFixed(2)} (干${g01.dry.toFixed(1)}+湿${g01.wet.toFixed(1)})`, ref: '318.69' },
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

        <div className="capsule" title="交互预测与随堂自测完成进度">
          <b>进度</b>
          预测 {progress.passedGates.length}/3 · 自测 {progress.completedChecks.length}/{CH10_MICROCHECKS.length}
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
          <div className="eb">
            <span>第 10 章 · 传播篇</span>
            <span>·</span>
            <span>约 45 分钟交互实验 + 综合设计实验</span>
            <span>·</span>
            <span>ITU-R P.676 / P.838 / P.618 / P.840 实时计算引擎</span>
          </div>
          <h1>
            大气、对流层与星地传播：
            <br />
            穿越云雨的旅程
          </h1>
          <p className="subtitle-serif" style={{ marginBottom: 14 }}>
            第 9 章把空气当成了透明的。<b>它不是。</b>
          </p>
          <p className="lead" style={{ maxWidth: 820, margin: '0 0 20px', color: 'var(--c-ink2)', fontSize: 17, lineHeight: '30px' }}>
            本章进一步引入对流层大气介质效应：分析大气折射与波导弯曲、22 GHz 与 60 GHz 处的气体分子吸收峰，以及降雨同时引起的信号衰减与接收系统噪声温升。
            我们将点亮全书链路预算瀑布图的第二个灰色槽位——<strong>「大气与雨」</strong>，并第一次让整张瀑布图随低轨卫星过顶实时起伏。
          </p>

          {/* S0 Full-Bleed Live Hero Scene */}
          <ChapterHeroStage
            stageId="ch10"
            legacyLabel="2D 大气链路图"
            legacyView={<S0AtmoHero initialFreqGhz={12} showFreqSwitch onOpenProvenance={() => setProvenanceOpen(true)} />}
          />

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
              <span style={{ fontWeight: 600, color: 'var(--c-ink)' }}>全书链路预算槽位：</span>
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
                  title="尚未在第 9 章写入地面/遮挡槽位，点击前往点亮"
                >
                  ？ 地面 / 遮挡（前往第 9 章点亮）
                </button>
              )}
              <span className={`tag-badge${filledSlotCount > 0 ? ' ok' : ''}`}>
                {filledSlotCount > 0 ? `★ 大气与雨（已写入 ${filledSlotCount}/4 子项）` : '？ 大气与雨（本章待点亮）'}
              </span>
              <span className={`tag-badge${globalBudget.fading ? ' ok' : ''}`} style={{ opacity: globalBudget.fading ? 1 : 0.65 }}>
                {globalBudget.fading
                  ? `✓ 衰落余量（第 12 章：−${globalBudget.fading.totalLossDb.toFixed(1)} dB）`
                  : '衰落余量（第 12 章）'}
              </span>
            </div>
            <button type="button" className="ibtn sm" onClick={() => setBudgetOpen(true)}>
              <Layers size={12} /> 打开瀑布图槽位面板
            </button>
          </div>

          {/* Three-Question Contract Cards */}
          <div className="q3">
            <div>
              <div className="k">问题 1 · 主线① 折射</div>
              <div className="q">kₑ = 4/3 这个数是谁定的？它会变吗？</div>
              <a
                href="#s10-1"
                className={`a${g1Passed ? ' got' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('s10-1');
                }}
              >
                {g1Passed ? '✓ 已达标 G1 · 返回 10.1' : '→ 10.1 折射率梯度与大气波导'}
              </a>
            </div>
            <div>
              <div className="k">问题 2 · 主线② 吸收</div>
              <div className="q">为什么偏偏是 60 GHz 传不远？</div>
              <a
                href="#s10-2"
                className={`a${g2Passed ? ' got' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('s10-2');
                }}
              >
                {g2Passed ? '✓ 已达标 G2 · 返回 10.2' : '→ 10.2 分子吸收谱与压力展宽'}
              </a>
            </div>
            <div>
              <div className="k">问题 3 · 主线③ 星地</div>
              <div className="q">下雨天卫星电视为什么会花屏——而且比你算的雨衰还严重？</div>
              <a
                href="#s10-4"
                className={`a${g3Passed ? ' got' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToEl('s10-4');
                }}
              >
                {g3Passed ? '✓ 已达标 G3 · 返回 10.4' : '→ 10.3–10.4 雨衰、噪声温升与链路可用度'}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================
       * §10.1 对流层折射指数与射线弯曲
       * ======================================================================== */}
      <section className="sec" id="s10-1">
        <div className="col">
          <div className="eyebrow">
            <span className="num">10.1</span>
            <span className="ln" data-l="refract">折射主线</span>
            <span className="fwd-tag">↩ 9.2 k_e = 4/3 的出处</span>
          </div>
          <h2>对流层折射指数与射线弯曲：正常折射、超折射与大气波导</h2>
          <p className="ask">
            <b>核心问题</b>
            空气为什么让射线拐弯？拐到什么程度会把电磁波“困”在海面上方贴地飞行几百千米？
          </p>

          <div className="hasnote">
            <p>
              在第 9 章计算无线电视距时，我们说过“空气越往上越稀，射线向下弯”，然后直接使用了等效地球半径因子{' '}
              <Formula tex="k_e = 4/3" />。现在补上这一课：<strong>真正决定射线弯曲的不是折射率本身，而是折射率随高度的垂直梯度</strong>{' '}
              <Formula tex="dN/dh" />。
            </p>
            <aside className="mnote">
              <b>湿项的威力</b>
              海平面标准条件（1013 hPa, 15 ℃, e=10.2 hPa）下 N = 318.7；湿热夏季海边（30 ℃, e=30 hPa）下 N 迅速升至 380.3，其中湿项从 45.8 大幅增至 121.8。
              <span className="echo">参考：ITU-R P.453-14</span>
            </aside>
          </div>

          <DerivationTheater
            spec={CH10_DERIVATIONS.D1}
            onSyncSandbox={dispatchSandboxPreset}
            onCheckpointPass={markDerivCompleted}
          />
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

          <div className="hasnote">
            <p>
              当近地面存在强烈逆温或湿度骤降、使梯度陡过临界值 <Formula tex="dN/dh < -157\ \mathrm{N/km}" /> 时，射线向下弯曲的曲率已经超过地球本身的曲率。
              把地球展平后，用<strong>修正折射率</strong> <Formula tex="M = N + 157\,h" /> 就能一眼认出波导：凡是 <Formula tex="M" /> 曲线向左折回（<Formula tex="dM/dh < 0" />）的层段，就是一个天然的电磁“势阱”。
            </p>
            <aside className="mnote">
              <b>波导是福是祸？</b>
              海上雷达借助蒸发波导实现超视距探测；但波导顶上方会出现射线稀疏的“无线电空洞”，且沿海微波接力会遭遇深衰落与远方同频串扰。
              <span className="echo">▶ 第 12 章 多径衰落</span>
            </aside>
          </div>

          <DerivationTheater
            spec={CH10_DERIVATIONS.D2}
            onSyncSandbox={dispatchSandboxPreset}
            onCheckpointPass={markDerivCompleted}
          />

          <GateCard
            id="G1"
            title="造一个波导"
            task="在上方 S1 仿真实验中调整近地面 50 m 内的折射率梯度（或选择蒸发/表面波导预设），让近地面出现 dM/dh < 0 反转且至少 1 条射线被波导陷获。"
            passed={g1Passed}
            statusChips={[
              { label: `近地 dN/dh = ${g1State.localDndh.toFixed(0)} N/km`, ok: g1State.localDndh < -157 },
              { label: `dM/dh = ${g1State.localDmdh.toFixed(0)} M/km`, ok: g1State.hasInversionIn50m },
              { label: `陷获射线 ${g1State.trappedRays} 条`, ok: g1State.trappedRays >= 1 },
            ]}
            hintText="试试把线性梯度拖到 −180 N/km 以下，或者直接点一下「蒸发波导 (20m)」预设按钮！"
            passMessage="洞察卡：M 曲线向左折回的地方，就是波导！只有发射仰角小于零点几度（θ_c = √(2ΔM×10⁻⁶)）且频率高于截止频率的波才能被困住。"
          />

          <p>
            除了宏观大气折射与波导陷获之外，对流层中永不停息的温湿湍流还会形成随机起伏的折射率不均匀体。工程上利用这一物理机制构建了<strong>对流层散射通信（Troposcatter）</strong>：在典型 <strong>C 波段（4.4–5.0 GHz）</strong>以低仰角将高增益双抛物面天线的窄波束对准地平线上方的公共散射体，依靠前向微弱散射即可跨越山脉与海面实现 <strong>80–300 km</strong> 超视距通信（单跳总传输损耗通常达 190–230 dB，必须配合空间/频率分集与高功率功放）。
          </p>
        </div>

        <div className="wide">
          <AntennaShowcasePlate antennaId="prop-troposcatter" />
        </div>

        <div className="col">
          <MisconceptionCard item={CH10_MISCONCEPTIONS.M1} onTryPreset={dispatchSandboxPreset} />

          <MicroCheckGroup
            section="10.1"
            checks={checksBySec('10.1')}
            completedIds={completedChecksMap}
            onComplete={(id, ok) => { if (ok) markCheckSolved(id); }}
          />
        </div>
      </section>

      {/* ========================================================================
       * §10.2 大气气体吸收谱
       * ======================================================================== */}
      <section className="sec" id="s10-2">
        <div className="col">
          <div className="eyebrow">
            <span className="num">10.2</span>
            <span className="ln" data-l="absorb">吸收主线</span>
            <span className="fwd-tag">ITU-R P.676-13 实时计算</span>
          </div>
          <h2>大气气体吸收谱：22 GHz 水汽峰与 60 GHz 氧气峰的物理成因</h2>
          <p className="ask">
            <b>核心问题</b>
            万里无云的晴空也会吸收微波吗？为什么偏偏在 22、60、118.75、183 GHz 处拱起一座座吸收高峰？
          </p>

          <p>
            大气复折射率同时包含实部与虚部：实部决定电磁波的相速与射线弯曲，虚部则对应分子谐振吸收并将电磁能量不可逆地转化为热能。当入射波频率与大气极性分子的量子转动或自旋能级跃迁频率一致时，便会出现剧烈的选择性吸收峰。在海平面标准大气（1013.25 hPa、15 ℃、<Formula tex="\rho = 7.5\ \mathrm{g/m^3}" />）下，ITU-R P.676-13 逐线模型实时算得：<Formula tex="22.235\ \mathrm{GHz}" /> 水汽弱峰比衰减为 <strong className="num">{liveProse.g22.total.toFixed(3)} dB/km</strong>，而 <Formula tex="60\ \mathrm{GHz}" /> 氧气吸收带高达 <strong className="num">{liveProse.g60.total.toFixed(2)} dB/km</strong>——每传输 <Formula tex="2\ \mathrm{km}" />，信号功率便衰减为原来的约 <strong className="num">{liveProse.g60TwoKmFactor.toLocaleString()}</strong> 分之一；相比之下，<Formula tex="35\ \mathrm{GHz}" /> 与 <Formula tex="94\ \mathrm{GHz}" /> 大气窗口中的晴空气体比衰减分别仅为 <strong className="num">{liveProse.g35.total.toFixed(3)}</strong> 与 <strong className="num">{liveProse.g94.total.toFixed(3)} dB/km</strong>。
          </p>
          <p>
            低空高压环境中，分子间高频碰撞导致各条孤立吸收谱线发生<strong>压力展宽</strong>，使 <Formula tex="50\text{–}70\ \mathrm{GHz}" /> 区间内三十余条氧气精细谱线相互重叠，融合成一座宽阔的高衰减高原；升至 <Formula tex="20\ \mathrm{km}" /> 以上平流层后气压锐降，谱线才会重新分离成尖锐的独立梳齿。工程上并非一味避开吸收峰：远程微波与星地通信选择低谷处的 <strong>Ka（35 GHz）、E（71–86 GHz）、W（94 GHz）大气窗口</strong>，而短距室内高速无线局域网（如 60 GHz WiGig）及高空星间链路则主动利用 60 GHz 氧气强衰减实现天然空间隔离，大幅提升频谱复用率并降低地面同频干扰。
          </p>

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
                氧分子对称无电偶极矩，但有两个未配对电子带来<strong>永久磁偶极矩</strong>；自旋–转动耦合在 <strong>50–70 GHz</strong> 产生一簇 30 余条密集谱线，另在 <strong>118.75 GHz</strong> 有一条孤立线。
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
          <WhatIfStrip items={[CH10_WHATIFS[2]]} onApply={dispatchSandboxPreset} />

          <DerivationTheater
            spec={CH10_DERIVATIONS.D3}
            onSyncSandbox={dispatchSandboxPreset}
            onCheckpointPass={markDerivCompleted}
          />

          <GateCard
            id="G2"
            title="找到大气窗口"
            task="在上方 S2 频谱仪中，为一条 5 km 地面毫米波链路在 30–110 GHz 之间选一个频点，使晴空气体比衰减不超过该区间最小值的 1.5 倍（落在 35 GHz 或 71–95 GHz 窗口内）。"
            passed={g2Passed}
            statusChips={[
              { label: `游标 f = ${g2State.freqGhz.toFixed(1)} GHz`, ok: g2State.inRange },
              { label: `γ_gas = ${g2State.gammaTotal.toFixed(3)} dB/km`, ok: g2State.passed },
              { label: `达标门槛 ≤ ${(g2State.minIn30to110 * 1.5).toFixed(3)} dB/km`, ok: g2State.passed },
            ]}
            hintText="拖动 S2 游标避开 60 GHz 氧气高原，移到约 35 GHz（Ka 窗口）或 75–94 GHz（E/W 窗口）谷底！"
            passMessage="漂亮！你找到了毫米波大气窗口——Ka (35 GHz)、E (71–86 GHz) 与 W (94 GHz) 业务频段正是坐落在这些低谷里。别忘了点 S2 右下角把晴空气体衰减写入链路预算槽位！"
            extraAction={{
              label: '查看链路预算「大气与雨」槽位',
              onClick: () => setBudgetOpen(true),
            }}
          />

          <MisconceptionCard item={CH10_MISCONCEPTIONS.M2} onTryPreset={dispatchSandboxPreset} />
          <MisconceptionCard item={CH10_MISCONCEPTIONS.M3} onTryPreset={dispatchSandboxPreset} />
          <MisconceptionCard item={CH10_MISCONCEPTIONS.M4} onTryPreset={dispatchSandboxPreset} />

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
      <section className="sec" id="s10-3">
        <div className="col">
          <div className="eyebrow">
            <span className="num">10.3</span>
            <span className="ln" data-l="absorb">吸收主线</span>
            <span className="fwd-tag">ITU-R P.838-3 + P.618 + P.840</span>
          </div>
          <h2>雨衰、雾雪散射与交叉极化去极化（XPD）</h2>
          <p className="ask">
            <b>核心问题</b>
            在 10 GHz 以上，一场暴雨到底拿走多少 dB？为什么不能直接拿雨衰率乘路径长度？雨除了削弱信号，还会干什么坏事？
          </p>

          <p>
            气体吸收是稳定可预期的“过路费”；雨不一样——它偶尔才来，来了就可能让链路彻底中断。
            雨滴直径约 0.1–6 mm：低于 6 GHz 时波长远大于雨滴，衰减微弱；超过 10 GHz 后，波长与雨滴尺度相当，吸收与散射急剧增大。
            下表由 ITU-R P.838-3 模型实时计算（水平极化）：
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
            spec={CH10_DERIVATIONS.D4}
            onSyncSandbox={dispatchSandboxPreset}
            onCheckpointPass={markDerivCompleted}
          />
        </div>

        <div className="wide">
          <S3RainAttenuation
            externalPreset={s3Preset}
            onOpenProvenance={() => setProvenanceOpen(true)}
            onWriteBudget={({ rainDb, detail }) => {
              setAtmoSlot((prev) => ({
                ...prev,
                rain: { valueDb: rainDb, label: '斜路径雨衰 A_p', detail, source: 'ch10.S3', sectionId: 's10-3' },
              }));
            }}
          />
        </div>

        <div className="col">
          <WhatIfStrip items={[CH10_WHATIFS[3]]} onApply={dispatchSandboxPreset} />

          <h3>雨滴不是球：交叉极化去极化（XPD）</h3>
          <p>
            下落的大雨滴受上升气流托举，底部被压平、呈扁椭球状。长轴接近水平，因此水平极化雨衰总是大于垂直极化（12 GHz、50 mm/h 下 2.44 对 1.98 dB/km）。
            更麻烦的是：只要入射电场不严格沿雨滴主轴，两主轴的<strong>差分衰减 ΔA</strong> 与<strong>差分相移 Δφ</strong> 就会把一部分能量“扭”进正交极化，破坏双极化频率复用隔离度。
          </p>

          <DerivationTheater
            spec={CH10_DERIVATIONS.D5}
            onSyncSandbox={dispatchSandboxPreset}
            onCheckpointPass={markDerivCompleted}
          />
        </div>

        <div className="wide">
          <S4Depolarization externalPreset={s4Preset} />
        </div>

        <div className="col">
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
                <strong>云雾</strong>是极小液态水滴，服从瑞利吸收，衰减随频率近似平方增长并与含水量成正比；
                <strong>干雪与高空冰晶</strong>的介电损耗极小，衰减几乎可忽略，但冰晶取向仍会引发去极化；
                零度层下方湿雪半融的<strong>融化层（雷达“亮带”）</strong>则衰减偏大。
              </p>
            </div>
          </div>

          {/* Rain's Second Bill Highlight */}
          <div
            style={{
              padding: '16px 18px',
              borderRadius: 10,
              background: 'color-mix(in srgb, var(--c-warn) 9%, var(--c-paper))',
              border: '1px solid color-mix(in srgb, var(--c-warn) 35%, var(--c-rule))',
              margin: '20px 0',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--c-warn)', fontSize: 14 }}>
              <AlertTriangle size={15} /> 降雨的双重效应：吸收介质同时产生热噪声辐射（参见 3.5 节天线噪声温度）
            </div>
            <p style={{ margin: '8px 0 6px', fontSize: 15, lineHeight: '26px', color: 'var(--c-ink)' }}>
              在下行链路中，雨区挡住了多少卫星信号，就以自身的物理等效温度 <Formula tex="T_m \approx 275\ \mathrm{K}" /> 向接收天线辐射多少热噪声：
              <Formula tex="\Delta T = T_m(1 - 10^{-A/10})" />。
              一场仅 <strong>3 dB</strong> 的雨衰，会向天线灌入 <strong>137.2 K</strong> 噪声；对晴空系统噪声 120 K 的接收站，总噪声升到 257.2 K，
              G/T 再掉 <strong>3.31 dB</strong>——<strong>信号少 3 dB，噪声多 3.31 dB，合计损失 6.31 dB！</strong>
            </p>
          </div>

          <MisconceptionCard item={CH10_MISCONCEPTIONS.M5} onTryPreset={dispatchSandboxPreset} />
          <MisconceptionCard item={CH10_MISCONCEPTIONS.M6} onTryPreset={dispatchSandboxPreset} />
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
        <div className="col">
          <div className="eyebrow">
            <span className="num">10.4</span>
            <span className="ln" data-l="satlink">星地主线</span>
            <span className="fwd-tag">↩ 3.6 链路预算 · ↩ 5.5 扫描损失</span>
          </div>
          <h2>卫星通信链路综合：LEO 动态仰角、多普勒频移、雨衰余量与可用度</h2>
          <p className="ask">
            <b>核心问题</b>
            当卫星以每秒 7.6 km 飞过头顶、天气又在随机变化时，一张动态链路预算怎么算？“留多少 dB 余量”和“一年断多少分钟”如何换算？
          </p>

          <p>
            地球静止卫星（GEO）挂在 35 786 km 高空相对地面一动不动，链路预算是一张静态的表；
            而 550 km 高的低轨卫星（LEO）单圈可见时间只有 <strong>4–5 分钟</strong>——斜距从 550 km 拉长到 1123 km，
            平板终端扫描损失从 0 涨到 4.5 dB，大气气体路径按 <Formula tex="1/\sin\theta_e" /> 放大，多普勒在 ±253 kHz 之间飞速滑过。
            点击下方 S5 播放一次真实轨道过顶，观察动态链路预算随过顶仰角的变化。
          </p>

          <DerivationTheater
            spec={CH10_DERIVATIONS.D6}
            onSyncSandbox={dispatchSandboxPreset}
            onCheckpointPass={markDerivCompleted}
          />
        </div>

        <div className="wide">
          <S5LeoPassBudget
            externalPreset={s5Preset}
            onOpenProvenance={() => setProvenanceOpen(true)}
          />
        </div>

        <div className="col">
          <WhatIfStrip items={[CH10_WHATIFS[4], CH10_WHATIFS[5]]} onApply={dispatchSandboxPreset} />

          <h3>从衰减值到链路可用度：含雨致噪声温升的余量设计</h3>
          <p>
            雨衰是随机变量。“留多少雨衰余量”本质上是在回答一个工程契约问题：<strong>你能接受一年里中断多少分钟？</strong>
            下表为 GEO Ku 12 GHz 下行（仰角 40°、R₀.₀₁ = 50 mm/h 示意预设、T_晴 = 120 K）的实时计算结果：
          </p>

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
          <S6AvailabilityMargin
            externalPreset={s6Preset}
            onGate3Update={setG3State}
            onOpenProvenance={() => setProvenanceOpen(true)}
            onWriteBudget={({ rainDb, noiseDb, detailRain, detailNoise }) => {
              setAtmoSlot((prev) => ({
                ...prev,
                gas: prev.gas ?? {
                  valueDb: liveProse.slant12at40.totalDb,
                  label: '晴空气体吸收',
                  detail: `12 GHz 斜路径 θ_e=40°（P.676-13 自动补齐）`,
                  source: 'ch10.S2',
                  sectionId: 's10-2',
                },
                rain: { valueDb: rainDb, label: '雨致信号衰减 A_p', detail: detailRain, source: 'ch10.S6', sectionId: 's10-4' },
                noise: { valueDb: noiseDb, label: '雨致噪声温升恶化', detail: detailNoise, source: 'ch10.S6', sectionId: 's10-4' },
              }));
            }}
          />
        </div>

        <div className="col">
          {/* Three Countermeasure Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10, margin: '18px 0' }}>
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h"><span className="tag">对策 1</span><span>功率 / 口径余量</span></div>
              <div className="card-b" style={{ fontSize: 13, lineHeight: '21px' }}>
                最直接也最昂贵：多留 7.6 dB 意味着功放功率或天线面积接近翻 6 倍，超过 15–20 dB 通常撞上物理与成本墙。
              </div>
            </div>
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h"><span className="tag">对策 2</span><span>站点分集 (Site Diversity)</span></div>
              <div className="card-b" style={{ fontSize: 13, lineHeight: '21px' }}>
                相距 25–40 km 的两座关口站极少同时处在强暴雨核心之下，用空间冗余躲开 30–50 dB 极端深衰落。
              </div>
            </div>
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h"><span className="tag">对策 3</span><span>自适应编码调制 (ACM)</span></div>
              <div className="card-b" style={{ fontSize: 13, lineHeight: '21px' }}>
                晴天跑高阶调制赚吞吐量，雨来时实时降速换取更低解调门限，用“速率弹性”保住链路不断线。
              </div>
            </div>
          </div>

          {/* Gate G3 with explicit M6 trap warning */}
          <GateCard
            id="G3"
            title="让链路在雨里闭合"
            task="在上方 S6 设计台中，为 Ku 12 GHz 下行链路（40°、R₀.₀₁=50 示意、T_晴=120 K）设定合适的雨衰余量，使真实可用度达到 99.9%（合理经济区间 6.7–7.5 dB）。"
            passed={g3Passed}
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
                ? '⚠️ 漏算了雨致噪声温升（常见误区 M6）：3.3 dB 仅为信号衰减 A_0.1，而 145 K 降雨亮度温度还会导致 3.44 dB 的载噪比劣化，请将总余量调至 6.7–7.5 dB。'
                : '把 S6 下方的“设定链路可用雨衰余量”滑块（或点击图内水平线）调到 6.7–7.5 dB 区间，以同时覆盖雨致信号衰减与接收噪声温升两项劣化。'
            }
            passMessage="已达标！降雨造成的下行载噪比总劣化包含两项贡献：3.26 dB 信号衰减与 3.44 dB 噪声温升，合计 6.70 dB。现在可点击 S6 中的写入按钮更新链路预算中的「大气与雨」项。"
            extraAction={{
              label: '查看已点亮的「大气与雨」槽位',
              onClick: () => setBudgetOpen(true),
            }}
          />

          <MisconceptionCard item={CH10_MISCONCEPTIONS.M8} onTryPreset={dispatchSandboxPreset} />
          <MisconceptionCard item={CH10_MISCONCEPTIONS.M9} onTryPreset={dispatchSandboxPreset} />

          <MicroCheckGroup
            section="10.4"
            checks={checksBySec('10.4')}
            completedIds={completedChecksMap}
            onComplete={(id, ok) => { if (ok) markCheckSolved(id); }}
          />
        </div>
      </section>

      {/* ========================================================================
       * §10.W 综合设计实验：给链路买一份“天气保险”
       * ======================================================================== */}
      <section className="sec" id="s10-w">
        <div className="col">
          <div className="eyebrow">
            <span className="num">10.W</span>
            <span className="ln" data-l="satlink">综合设计实验</span>
          </div>
          <h2>综合设计实验：给链路买一份“天气保险”</h2>
          <p className="ask">
            <b>工程综合</b>
            把 10.1–10.4 的全部工具整合进 6 节点结构化决策画布，完成 W1–W3 工程权衡与 C1–C4 实时自动判分练习，并生成《链路可用度设计书》。
          </p>
        </div>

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

          <div style={{ marginTop: 20 }}>
            <LabExportToolbar
              report={{
                labId: 'ch10',
                chapterNum: 10,
                sectionLabel: '§10.W',
                labTitle: 'Ka/Ku 波段卫星下行降雨衰减与可用度预算设计',
                scenarioName: `${g3State.fGhz} GHz 卫星${g3State.direction === 'downlink' ? '下行' : '上行'}（仰角 ${(g3State.elDeg ?? 40).toFixed(1)}° · R₀.₀₁ = ${(g3State.r001 ?? 50).toFixed(0)} mm/h）· 余量 ${g3State.marginDb.toFixed(1)} dB`,
                objective: '联立 ITU-R P.838 降雨幂律比衰减与雨介质 275 K 黑体热噪声温升模型，核算卫星下行链路总 C/N 劣化与目标年可用度余量。',
                formulaTex: '\\gamma_{\\mathrm{R}} = k R^\\alpha,\\qquad \\Delta(C/N)_{\\mathrm{dB}} = A_{\\mathrm{rain}} + 10\\lg\\!\\left(1 + \\frac{T_{\\mathrm{m}}(1 - 10^{-A_{\\mathrm{rain}}/10})}{T_{\\mathrm{clear}}}\\right)',
                parameters: [
                  { name: '卫星工作频率', symbolTex: 'f', value: String(g3State.fGhz), unit: 'GHz' },
                  { name: '地面站仰角', symbolTex: '\\theta_{\\mathrm{el}}', value: (g3State.elDeg ?? 40).toFixed(1), unit: '°' },
                  { name: '0.01% 年降雨率', symbolTex: 'R_{0.01}', value: (g3State.r001 ?? 50).toFixed(1), unit: 'mm/h' },
                  { name: '晴空系统噪声温度', symbolTex: 'T_{\\mathrm{clear}}', value: (g3State.tClearK ?? 120).toFixed(1), unit: 'K' },
                ],
                metrics: [
                  {
                    name: `目标 ${(g3State.targetAvail ?? 99.9).toFixed(2)}% 所需总余量`,
                    symbolTex: '\\Delta(C/N)_{\\mathrm{req}}',
                    value: (g3State.reqTotalDb ?? 7.1).toFixed(2),
                    unit: 'dB',
                    status: 'info',
                    note: `含雨衰 ${(g3State.reqRainDb ?? 3.3).toFixed(2)} dB + 噪声恶化 ${(g3State.reqNoiseDb ?? 3.8).toFixed(2)} dB`,
                  },
                  {
                    name: '当前设定链路雨衰余量',
                    symbolTex: 'M_{\\mathrm{rain}}',
                    value: g3State.marginDb.toFixed(1),
                    unit: 'dB',
                    status: g3State.marginDb >= (g3State.reqTotalDb ?? 7.1) ? 'pass' : 'warn',
                    note:
                      g3State.achievedAvailPct !== undefined
                        ? `实测达成可用度 ${g3State.achievedAvailPct.toFixed(3)}%`
                        : g3State.passed
                          ? '已覆盖信号衰减与噪声温升双重劣化'
                          : '需同步计入雨致天线噪声温升',
                  },
                ],
                numericParams: {
                  freqGhz: g3State.fGhz,
                  elevDeg: Number((g3State.elDeg ?? 40).toFixed(1)),
                  rainRateMmH: Number((g3State.r001 ?? 50).toFixed(1)),
                  tClearK: Number((g3State.tClearK ?? 120).toFixed(1)),
                },
                conclusionNotes: [
                  '高于 10 GHz 时降雨既吸收散射信号（A_rain），又以约 275 K 等效物理温度向低噪放辐射热噪声，下行链路必须合并核算两项劣化。',
                  '仰角越低斜距越长，穿透雨层的有效路径按 1/sin(θ_el) 增长，工程设计常辅以自适应编码调制（ACM）兼顾晴空速率与雨天连通性。',
                ],
              }}
            />
          </div>
        </div>
      </section>

      {/* ========================================================================
       * §10.R 本章回顾与知识图谱
       * ======================================================================== */}
      <section className="sec" id="s10-r">
        <div className="col">
          <div className="eyebrow">
            <span className="num">10.R</span>
            <span className="ln" data-l="satlink">本章回顾</span>
          </div>
          <h2>本章回顾：穿越云雨之后，看懂每一张频谱与可用度曲线</h2>
          <p>
            回到开篇 S0 的同一幅画面——现在切换 <strong>12 / 20 / 30 GHz</strong>，对比晴空气体、云层与阵雨三段衰减如何随频率剧烈重排：
          </p>
        </div>

        <div className="wide" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <S0AtmoHero initialFreqGhz={20} showFreqSwitch compact onOpenProvenance={() => setProvenanceOpen(true)} />

          {/* Reclaimed Three-Question Answers */}
          <div className="q3" style={{ margin: 0 }}>
            <div>
              <div className="k">回收问题 1 · 10.1</div>
              <div className="q">k_e = 4/3 是谁定的？会变吗？</div>
              <div className="a got">
                它只是标准折射率梯度 −39 N/km 的换算，随天气剧变：+40 时缩为 0.80，−157 时等效平地，更陡即成大气波导。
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
              <div className="k">回收问题 3 · 10.3–10.4</div>
              <div className="q">下雨天卫星电视为什么比雨衰更严重？</div>
              <div className="a got">
                降雨对下行链路具有双重影响：既造成信号衰减 <Formula tex="A_p" />，又以约 275 K 的等效温度产生热噪声辐射 <Formula tex="\Delta T" />，从而抬高系统噪声温度。3 dB 雨衰对 120 K 接收站共损失 6.31 dB！
              </div>
            </div>
          </div>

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
    </div>
      </MathProse>
  );
}
