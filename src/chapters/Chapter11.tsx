import { ChapterQuestionMap } from '../publication/ChapterQuestionMap.tsx';
import { columnReadings, daytime, referenceLayer, DESIGN_KEY, restoreSky } from './ch11/design.ts';
import { SmallHeading, ProfileLine, PeakArea, Electron, Tilt, WavePacket, Sunlight, SkyDecision } from './ch11/Sky.tsx';
import './ch11/reading.css';
import { scrollToChapterTarget as scrollToEl } from './scrollToChapterTarget.ts';
import { ChapterExperiment } from '../components/lesson/discovery/Discovery.tsx';
import { InquiryLesson } from '../components/lesson/InquiryLesson.tsx';
import { ChapterOpening } from '../publication/ChapterOpening.tsx';
import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { AntennaShowcasePlate } from '../components/AntennaShowcasePlate.tsx';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Cpu,
  Layers,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import {
  GNSS_FREQS_MHZ,
  SINGLE_F2_LAYER,
  buildProfileLUT,
  chapmanPeak,
  computeVtec,
  evalDiurnalWindowAt,
  evalGnssLink,
  faradayFromTec,
  faradayPlf,
  fresnelScaleM,
  mappingThinShell,
  minFreqForMaxPlfMhz,
  mufMirror,
  physicalAbsorptionKappa,
  plasmaDispersion,
  plasmaFreqMhz,
  skipDistance,
  teachingAbsorptionDb,
  traceRay,
  verticalSounding,
  type IonoLayerId,
  type PolType,
} from '../kernel/propIono/index.ts';
import {
  CH11_DERIVATIONS,
  CH11_LANES,
  CH11_MICRO_CHECKS,
  CH11_MISCONCEPTIONS,
  CH11_SECTIONS,
  CH11_WHATIFS,
} from '../data/ch11Data.ts';
import { Formula } from '../components/Formula.tsx';
import { DerivationTheater } from '../components/DerivationTheater.tsx';
import {
  GateCard,
  MicroCheckGroup,
  MisconceptionCard,
  WhatIfStrip,
} from '../components/PedagogyCards.tsx';
import {
  Ch11IonoBudgetDrawer,
  type Ch11BudgetEntry,
} from '../components/ch11/Ch11IonoBudgetDrawer.tsx';
import {
  clearLinkBudgetSlot,
  loadGlobalLinkBudget,
  publishLinkBudgetSlot,
} from '../utils/globalLinkBudgetBus.ts';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import {
  S1IonoProfile,
  resolveEffectiveLayers,
  type S1ProfileState,
} from '../components/ch11/S1IonoProfile.tsx';
import { S2DispersionIonosonde } from '../components/ch11/S2DispersionIonosonde.tsx';
import { S3RayTraceSandbox } from '../components/ch11/S3RayTraceSandbox.tsx';
import { S4MufLufWindow } from '../components/ch11/S4MufLufWindow.tsx';
import { S5FaradayViewer } from '../components/ch11/S5FaradayViewer.tsx';
import { S6GnssDualFreq, type GnssBandPair } from '../components/ch11/S6GnssDualFreq.tsx';
import { S7Scintillation } from '../components/ch11/S7Scintillation.tsx';
import { Ch11Workshop } from '../components/ch11/Ch11Workshop.tsx';
import { Ch11KnowledgeGraph } from '../components/ch11/Ch11KnowledgeGraph.tsx';
import { MathProse } from '../components/RichText.tsx';
import { EngineeringCaseCard } from '../components/EngineeringCaseCard.tsx';
import { ENGINEERING_CASES } from '../data/engineeringCasesData.ts';

const STORAGE_KEY = 'em_ch11_progress_v1';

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

interface Chapter11Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectChapter: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
}

const LAYER_TABLE_ROWS: Array<{
  id: IonoLayerId;
  height: string;
  dayNe: string;
  night: string;
  role: string;
}> = [
  { id: 'D', height: '60–90 km', dayNe: '10⁸–10⁹ m⁻³', night: '基本消失', role: '吸收中波、短波低端' },
  { id: 'E', height: '90–140 km', dayNe: '约 10¹¹ m⁻³', night: '大幅减弱', role: '反射中波与短波低端' },
  { id: 'F1', height: '140–210 km', dayNe: '约 2×10¹¹ m⁻³', night: '并入 F2', role: '夏季白天可见' },
  { id: 'F2', height: '210–500 km', dayNe: '10¹² m⁻³ 量级', night: '减弱但不消失', role: '远距离短波的主反射层' },
];

const FARADAY_FREQ_TABLE = [137, 435, GNSS_FREQS_MHZ.L1, 4000, 12000].map(f => {
  const { omegaDeg } = faradayFromTec(f, 50, 40);
  const { plfDb } = faradayPlf(omegaDeg, 'linear', 'linear', 0, 0);
  return {
    freq: f >= 4000 ? f / 1000 + ' GHz' : f + ' MHz',
    angle: omegaDeg.toFixed(2) + '°',
    loss: plfDb < .005 ? '< 0.005 dB' : plfDb.toFixed(2) + ' dB',
  };
});

export function Chapter11({ theme, onToggleTheme, onSelectChapter }: Chapter11Props) {
  const [progress, setProgress] = useState<SavedProgress>(() => loadProgress());
  const [activeSec, setActiveSec] = useState<string>('s11-0');
  const [kernelOpen, setKernelOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budgetEntry, setBudgetEntry] = useState<Ch11BudgetEntry | null>(() => {
    const saved = loadGlobalLinkBudget().iono;
    if (!saved) return null;
    return {
      source: saved.source,
      part: saved.part,
      label: saved.label,
      lossDb: saved.lossDb,
      freqMhz: saved.freqMhz,
      note: saved.note,
    };
  });
  const [highlightedLayer, setHighlightedLayer] = useState<IonoLayerId | null>(null);

  const [initial] = useState(() => {
    try { return restoreSky(localStorage.getItem(DESIGN_KEY)); }
    catch { return restoreSky(); }
  });
  const [profileState, setProfileState] = useState<S1ProfileState>(initial.current);
  const [saved, setSaved] = useState<S1ProfileState | null>(initial.saved);
  const [followRevision, follow] = useState(0);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(DESIGN_KEY, JSON.stringify({current:profileState, saved}));
      setStorageError(false);
    } catch { setStorageError(true); }
  }, [profileState,saved]);
  const resume = () => follow(n=>n+1);
  const exchange = () => {
    if (!saved) return;
    setSaved(profileState);
    setProfileState(saved);
    resume();
  };
  const selectLayer = (H:number) => {
    const a = profileState.manualLayers[3];
    const sameFamily = profileState.driveMode==='manual' && profileState.manualChiDeg===0 &&
      a.hm===300 && a.Nm===1e12 && profileState.layerToggles.F2 &&
      !profileState.layerToggles.D && !profileState.layerToggles.E && !profileState.layerToggles.F1;
    if(!sameFamily) setSaved(profileState);
    setProfileState(referenceLayer(H));
    resume();
  };

  // External preset channels for S2..S6
  const [s2Preset, setS2Preset] = useState<{
    freqMhz?: number;
    profileMode?: 'singleF2' | 'global' | 'unknown';
    seq?: number;
  } | null>(null);
  const [s3Preset, setS3Preset] = useState<{
    freqMhz?: number;
    probeElevDeg?: number;
    profileMode?: 'singleF2' | 'global';
    targetKm?: number;
    showMirrorCompare?: boolean;
    seq?: number;
  } | null>(null);
  const [s4Preset, setS4Preset] = useState<{
    localTimeH?: number;
    distanceKm?: number;
    workFreqMhz?: number;
    seq?: number;
  } | null>(null);
  const [s5Preset, setS5Preset] = useState<{
    freqMhz?: number;
    tecTecu?: number;
    bLMicroT?: number;
    txPol?: PolType;
    rxPol?: PolType;
    showHelices?: boolean;
    seq?: number;
  } | null>(null);
  const [s6Preset, setS6Preset] = useState<{
    vtecTecu?: number;
    elevDeg?: number;
    bandPair?: GnssBandPair;
    showNoise?: boolean;
    applyIf?: boolean;
    seq?: number;
  } | null>(null);

  // Live Gate 2 readout state from S3
  const [g2Live, setG2Live] = useState<{
    freqMhz: number;
    probeElevDeg: number;
    probeRangeKm: number;
    probeReturned: boolean;
    hitTarget: boolean;
    passed: boolean;
  }>({
    freqMhz: 15,
    probeElevDeg: 20,
    probeRangeKm: 1284,
    probeReturned: true,
    hitTarget: false,
    passed: false,
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage errors
    }
  }, [progress]);

  // Mark G2 passed inside effect (never during render)
  useEffect(() => {
    if (g2Live.passed && !progress.passedGates.includes('G2')) {
      setProgress((prev) =>
        prev.passedGates.includes('G2')
          ? prev
          : { ...prev, passedGates: [...prev.passedGates, 'G2'] },
      );
    }
  }, [g2Live.passed, progress.passedGates]);

  // Section scroll spy
  useEffect(() => {
    const els = CH11_SECTIONS.map((s) => document.getElementById(s.id)).filter(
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

  const effectiveProfile = useMemo(() => resolveEffectiveLayers(profileState), [profileState]);
  const readings = useMemo(() => columnReadings(effectiveProfile),[effectiveProfile]);
  const globalVtecTecu = readings.vtec;
  const designStrip = <>
    <ProfileLine current={profileState} readings={readings} follow={resume}
      save={()=>setSaved(profileState)} saved={saved} restore={exchange}
      standard={()=>selectLayer(50)}
      reset={()=>{ setSaved(profileState); setProfileState(daytime()); resume(); }} />
    {storageError&&<p role="status">本机存储不可用，剖面对照仅保留到离开本章。</p>}
  </>;
  const shared = {globalLayers:effectiveProfile.layers,globalChiDeg:effectiveProfile.chiDeg,followRevision};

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
    const derivKey = id.split('-')[0];
    setProgress((prev) =>
      prev.passedDerivs.includes(derivKey)
        ? prev
        : { ...prev, passedDerivs: [...prev.passedDerivs, derivKey] },
    );
  }, []);

  const markGatePassed = useCallback((gateId: string) => {
    setProgress((prev) =>
      prev.passedGates.includes(gateId)
        ? prev
        : { ...prev, passedGates: [...prev.passedGates, gateId] },
    );
  }, []);

  const handleWriteBudget = useCallback((entry: Ch11BudgetEntry) => {
    setBudgetEntry(entry);
    setBudgetOpen(true);
    publishLinkBudgetSlot('iono', {
      lossDb: entry.lossDb,
      part: entry.part,
      label: entry.label,
      source: entry.source,
      freqMhz: entry.freqMhz,
      note: entry.note,
      updatedAt: new Date().toISOString(),
    });
  }, []);

  const handleClearBudget = useCallback(() => {
    setBudgetEntry(null);
    clearLinkBudgetSlot('iono');
  }, []);

  const handleChangeTime = useCallback((t: number) => {
    setProfileState((prev) => prev.driveMode === 'diurnal' && prev.localTimeH === t
      ? prev : { ...prev, driveMode: 'diurnal', localTimeH: t });
  }, []);

  const handleCheckComplete = useCallback(
    (id: string, ok: boolean) => {
      if (ok) markCheckSolved(id);
    },
    [markCheckSolved],
  );

  const handleGate1Pass = useCallback(() => markGatePassed('G1'), [markGatePassed]);
  const handleGate3Pass = useCallback(() => markGatePassed('G3'), [markGatePassed]);
  const handleApplyE5 = useCallback(() => {
    setS6Preset({
      bandPair: 'B1CB2a',
      vtecTecu: 50,
      elevDeg: 90,
      applyIf: true,
      seq: Date.now(),
    });
    scrollToEl('sandbox-S6');
  }, []);


  // Unified preset dispatcher for Derivations, Misconceptions & What-Ifs
  const dispatchSandboxPreset = useCallback((sandbox: string, preset: Record<string, unknown>, shouldScroll = true) => {
    // Reading through the algebra must not replace the student's live design.
    if (!shouldScroll) return;
    const seq = Date.now() + Math.floor(Math.random() * 1000);
    const target = typeof preset.sandbox === 'string' ? preset.sandbox : sandbox;

    if (typeof preset.localTime === 'number' || (target==='S1' && typeof preset.localTimeH==='number')) {
      setProfileState((prev) => ({ ...prev, driveMode: 'diurnal', localTimeH: Number(preset.localTime??preset.localTimeH) }));
    }

    if (target === 'S1' || (target === 'S4' && typeof preset.localTimeH === 'number')) setSaved(profileState);
    if (target === 'S1') {
      setProfileState((prev) => {
        if (preset.singleF2) return referenceLayer(50, Number(preset.chiDeg??0));
        const next = { ...prev };
        if (typeof preset.activity === 'number') {
          next.driveMode = 'diurnal';
          next.activity = preset.activity;
        }
        if (typeof preset.chi === 'number') {
          next.driveMode = 'manual';
          next.manualChiDeg = preset.chi;
        }
        if (preset.layers === 'F2_only') {
          next.driveMode = 'manual';
          next.layerToggles = { D: false, E: false, F1: false, F2: true };
        }
        if (preset.f2NightHold !== undefined) {
          next.f2NightHold = Boolean(preset.f2NightHold);
        }
        return next;
      });
      if (shouldScroll) scrollToEl('sandbox-S1');
    } else if (target === 'S2') {
      setS2Preset({
        seq,
        freqMhz: typeof preset.freqMhz === 'number' ? preset.freqMhz : typeof preset.f_mhz === 'number' ? preset.f_mhz : undefined,
        profileMode:
          preset.profileMode === 'singleF2' || preset.profileMode === 'global' || preset.profileMode === 'unknown'
            ? preset.profileMode
            : undefined,
      });
      if (shouldScroll) scrollToEl('sandbox-S2');
    } else if (target === 'S3') {
      setS3Preset({
        seq, profileMode: preset.profileMode==='global' ? 'global' : 'singleF2',
        freqMhz: typeof preset.freqMhz === 'number' ? preset.freqMhz : typeof preset.f_mhz === 'number' ? preset.f_mhz : undefined,
        probeElevDeg: typeof preset.probeElevDeg === 'number' ? preset.probeElevDeg : undefined,
        targetKm: typeof preset.targetKm === 'number' ? preset.targetKm : typeof preset.target_km === 'number' ? preset.target_km : undefined,
        showMirrorCompare: preset.model === 'mirror' || preset.showMirrorCompare === true ? true : undefined,
      });
      if (shouldScroll) scrollToEl('sandbox-S3');
    } else if (target === 'S4') {
      const tLocal = typeof preset.localTime === 'number' ? preset.localTime : typeof preset.t_local === 'number' ? preset.t_local : typeof preset.localTimeH === 'number' ? preset.localTimeH : undefined;
      if (tLocal !== undefined) {
        setProfileState((prev) => ({ ...prev, driveMode: 'diurnal', localTimeH: tLocal }));
      }
      setS4Preset({
        seq,
        localTimeH: tLocal,
        distanceKm: typeof preset.dKm === 'number' ? preset.dKm : typeof preset.distanceKm === 'number' ? preset.distanceKm : undefined,
        workFreqMhz: typeof preset.workFreqMhz === 'number' ? preset.workFreqMhz : undefined,
      });
      if (shouldScroll) scrollToEl('sandbox-S4');
    } else if (target === 'S5') {
      setS5Preset({
        seq,
        freqMhz: typeof preset.freqMhz === 'number' ? preset.freqMhz : typeof preset.f_mhz === 'number' ? preset.f_mhz : undefined,
        tecTecu: typeof preset.tec === 'number' ? preset.tec : typeof preset.tecTecu === 'number' ? preset.tecTecu : undefined,
        bLMicroT: typeof preset.BL === 'number' ? preset.BL : typeof preset.bLMicroT === 'number' ? preset.bLMicroT : undefined,
        txPol: preset.txPol as PolType | undefined,
        rxPol: preset.rxPol as PolType | undefined,
        showHelices: preset.showHelices === true ? true : undefined,
      });
      if (shouldScroll) scrollToEl('sandbox-S5');
    } else if (target === 'S6') {
      setS6Preset({
        seq,
        vtecTecu: typeof preset.vtec === 'number' ? preset.vtec : typeof preset.vtecTecu === 'number' ? preset.vtecTecu : undefined,
        elevDeg: typeof preset.el === 'number' ? preset.el : typeof preset.elevDeg === 'number' ? preset.elevDeg : undefined,
        showNoise: preset.showNoise === true ? true : undefined,
        applyIf: preset.applyIf === true ? true : undefined,
      });
      if (shouldScroll) scrollToEl('sandbox-S6');
    } else {
      if (shouldScroll) scrollToEl('s11-1');
    }
  }, [profileState]);

  // Live Kernel Verification Drawer checks (G-01 ~ G-12)
  const kernelBenchmarks = useMemo(() => {
    if (!kernelOpen) return [];
    const lut = buildProfileLUT(SINGLE_F2_LAYER, 0);
    const g01 = plasmaFreqMhz(1e12);
    const g02 = plasmaDispersion(10, 8.98);
    const g03vtec = computeVtec(SINGLE_F2_LAYER, 0);
    const g03p60 = chapmanPeak(SINGLE_F2_LAYER[3], 60);
    const g04 = verticalSounding(5, SINGLE_F2_LAYER, 0);
    const g05 = mufMirror(8.9787, 2000, 300);
    const g06 = traceRay(15, 20, lut);
    const g07 = skipDistance(15, lut, false);
    const g08 = physicalAbsorptionKappa(1e9, 1e6, 5).kappaDbPerKm;
    const g08t = teachingAbsorptionDb({ freqMhz: 5, chiDeg: 0, elevDeg: 90, A0: 430, fHMhz: 1.4 });
    const g09 = evalDiurnalWindowAt(12, { distanceKm: 2000, hVirtKm: 300, latDeg: 30, season: 'equinox', fdMhz: 9, fnMhz: 4, A0: 430, LmaxDb: 20 });
    const g10 = faradayFromTec(435, 50, 40).omegaDeg;
    const g10f = minFreqForMaxPlfMhz(0.5, 50, 40).minFreqMhz;
    const g11 = evalGnssLink({ vtecTecu: 50, elevDeg: 90, hShellKm: 350, f1Mhz: GNSS_FREQS_MHZ.L1, f2Mhz: GNSS_FREQS_MHZ.L2 });
    const g12m = mappingThinShell(30, 350);
    const g12f = fresnelScaleM(GNSS_FREQS_MHZ.L1, 350);

    return [
      { id: 'G-01', label: '等离子体频率 (10¹² m⁻³)', got: `${g01.toFixed(3)} MHz`, ref: '8.979 MHz', ok: Math.abs(g01 - 8.9787) < 0.002 },
      { id: 'G-02', label: '色散 (f=10, fp=8.98 MHz)', got: `n=${g02.n.toFixed(4)}, vp/c=${g02.vpOverC.toFixed(4)}`, ref: '0.4400 / 2.2728', ok: Math.abs(g02.n - 0.44) < 0.002 },
      { id: 'G-03', label: '查普曼 VTEC & χ=60° 峰高', got: `${g03vtec.totalTecu.toFixed(2)} TECU · ${g03p60.hmPeakKm.toFixed(1)} km`, ref: '20.66 TECU · 334.7 km', ok: Math.abs(g03vtec.totalTecu - 20.66) < 0.05 },
      { id: 'G-04', label: '垂直探测 5 MHz (真/虚高)', got: `${g04.trueHeightKm?.toFixed(1)} / ${g04.virtualHeightKm?.toFixed(1)} km`, ref: '220.1 / 249.3 km', ok: Math.abs((g04.virtualHeightKm ?? 0) - 249.3) < 1.5 },
      { id: 'G-05', label: '镜面 2000 km (sec φ₀ / MUF)', got: `${g05.geom.secPhi0.toFixed(3)} / ${g05.mufMhz.toFixed(2)} MHz`, ref: '2.816 / 25.28 MHz', ok: Math.abs(g05.mufMhz - 25.28) < 0.05 },
      { id: 'G-06', label: 'RK4 射线追踪 (15 MHz, 20°)', got: `${g06.groundRangeKm.toFixed(0)} km · 顶高 ${g06.apogeeKm.toFixed(1)} km · 漂移 ${g06.maxBouguerDrift.toExponential(1)}`, ref: '1284 km · 251.5 km · <1e-4', ok: g06.returned && Math.abs(g06.groundRangeKm - 1284) < 15 && g06.maxBouguerDrift < 1e-4 },
      { id: 'G-07', label: 'RK4 跳距 (15 MHz)', got: `${g07.skipKm.toFixed(0)} km (仰角 ${g07.skipElevDeg.toFixed(1)}°)`, ref: '1087 km (29°)', ok: Math.abs(g07.skipKm - 1087) < 22 },
      { id: 'G-08', label: '吸收 (5 MHz 物理 / 教学垂直)', got: `${g08.toFixed(4)} dB/km · ${g08t.lossDb.toFixed(1)} dB`, ref: '0.0467 · 10.5 dB', ok: Math.abs(g08 - 0.0467) < 0.001 },
      { id: 'G-09', label: '正午 2000 km 窗口 (MUF/LUF)', got: `${g09.mufMhz.toFixed(2)} / ${g09.lufMhz.toFixed(2)} MHz`, ref: '23.95 / 7.28 MHz', ok: Math.abs(g09.mufMhz - 23.95) < 0.06 },
      { id: 'G-10', label: '法拉第 (435 MHz / 0.5 dB 最低频)', got: `${g10.toFixed(2)}° · ${g10f.toFixed(0)} MHz`, ref: '143.21° · 1186 MHz', ok: Math.abs(g10 - 143.21) < 0.2 },
      { id: 'G-11', label: 'GNSS L1 (50 TECU) & 噪声放大', got: `${g11.f1.codeDelayM.toFixed(3)} m · ${g11.combo.noiseAmp.toFixed(3)}×`, ref: '8.120 m · 2.978×', ok: Math.abs(g11.f1.codeDelayM - 8.12) < 0.005 },
      { id: 'G-12', label: '映射 M(30°) & L1 菲涅耳尺度', got: `${g12m.toFixed(3)}× · ${g12f.toFixed(0)} m`, ref: '1.751× · 258 m', ok: Math.abs(g12m - 1.751) < 0.005 },
    ];
  }, [kernelOpen]);

  const activeSecMeta = CH11_SECTIONS.find((s) => s.id === activeSec) ?? CH11_SECTIONS[0];

  const checks111 = useMemo(() => CH11_MICRO_CHECKS.filter((c) => c.section === '11.1'), []);
  const checks112 = useMemo(() => CH11_MICRO_CHECKS.filter((c) => c.section === '11.2'), []);
  const checks113 = useMemo(() => CH11_MICRO_CHECKS.filter((c) => c.section === '11.3'), []);
  const checks114 = useMemo(() => CH11_MICRO_CHECKS.filter((c) => c.section === '11.4'), []);
  const checks115 = useMemo(() => CH11_MICRO_CHECKS.filter((c) => c.section === '11.5'), []);

  const checks116 = useMemo(() => CH11_MICRO_CHECKS.filter((c) => c.section === '11.6'), []);
  const timeHh = String(Math.floor(profileState.localTimeH)).padStart(2, '0');
  const timeMm = String(Math.round((profileState.localTimeH % 1) * 60) % 60).padStart(2, '0');

  return (
    <MathProse>
    <div className="chapter-eleven">
      {/* Sticky Topbar */}
      <header className="topbar">
        <div className="book">
          <b>《天线与电波传播》</b>
        </div>

        <ChapterNavControl currentChapter={11} />

        <div className="lines" aria-label="本章三条核心脉络">
          {CH11_LANES.map((l) => (
            <span key={l.id} data-l={l.id} className={activeSecMeta.lane === l.id ? 'on' : undefined}>
              <i />
              {l.label}
            </span>
          ))}
        </div>

        <div className="sp" />

        {/* Chapter-wide Global Local Time Scrubber (Spec §1.3) */}
        <label
          className="chapter-clock"
          title="调节全章地方时，切回日变剖面"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '2px 8px',
            borderRadius: 6,
            border: '1px solid var(--c-rule2)',
            background: 'var(--c-sunk)',
            fontSize: 11.5,
            color: 'var(--c-ink2)',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          <Clock size={12} />
          <span className="num" style={{ color: 'var(--c-ink)', fontWeight: 600, minWidth: 38 }}>
            {profileState.driveMode==='manual'?'手动':timeHh+':'+timeMm}
          </span>
          <input
            type="range"
            min={0}
            max={24}
            step={0.5}
            value={profileState.localTimeH}
            onChange={(e) =>
              setProfileState((prev) => ({
                ...prev,
                driveMode: 'diurnal',
                localTimeH: Number(e.target.value),
              }))
            }
            style={{ width: 68, accentColor: 'var(--c-phase)' }}
            aria-label="全章地方时滑块"
          />
        </label>

        <button
          type="button"
          className={`ibtn sm${budgetEntry ? ' active' : ''}`}
          onClick={() => setBudgetOpen(true)}
          title="查看链路预算电离层槽位"
        >
          <Layers size={13} /> 预算
        </button>

        <button
          type="button"
          className="ibtn sm"
          onClick={() => setKernelOpen(true)}
          title="查看第 11 章标准数值基准校验（G-01 ~ G-12）"
        >
          <Cpu size={13} /> 基准
        </button>

        <button
          type="button"
          className="ibtn sm"
          onClick={onToggleTheme}
          aria-label="切换浅色/深色主题"
          title="切换浅色 / 深色模式"
        >
          {theme === 'light' ? <Moon size={13} /> : <Sun size={13} />}
        </button>
      </header>

      {/* Floating Left Causal-Chain Tick Rail (matches Chapters 1-10 & 12) */}
      <nav className="rail" aria-label="第 11 章因果导轨">
        {CH11_SECTIONS.map((s, idx) => {
          const activeSecIdx = CH11_SECTIONS.findIndex((sec) => sec.id === activeSec);
          const isOn = activeSec === s.id;
          const isDone = activeSecIdx >= 0 && idx < activeSecIdx;
          return (
            <a
              key={s.id}
              href={`#${s.id}`}
              data-l={s.lane}
              title={`${s.num} ${s.title}`}
              className={`${isOn ? 'on' : ''}${isDone ? ' done' : ''}`.trim() || undefined}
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

      {/* ==============================================================
          11.0 科考队的电台与手表
      ============================================================== */}
      <section className="hero-ch01" id="s11-0">
        <div className="hero-ch01-inner">
          <ChapterOpening chapter={11} />
          <ChapterHeroStage stageId="ch11" />
          <div className="col">
            <p>在第十章，卫星电视的信号穿过雨层，载波会变弱。科考队把目光移到云顶以上，却遇到另一件事。电台的短波会从几百千米高空折回地面，手表接收的卫星信号又能一路穿下来。</p>
            <p className="sky11-task">在上图锁定 7 MHz，切换昼夜。朝天发射，什么时候收不到回波？对电台来说，穿透可能意味着失联。导航手表恰好需要卫星信号穿过来。可只测接收强度，能知道它一路上多花了多少时间吗？</p>
            <p>上图用一组独立的昼夜参考。下面你将自己构造一份电离层，先查电台能否联络 2000 km 外的基地，再查手表测出的距离准不准。</p>
          </div>

          <div
            style={{
              marginTop: 14,
              padding: '8px 14px',
              borderRadius: 8,
              background: 'var(--c-sunk)',
              border: '1px solid var(--c-rule)',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 16,
              alignItems: 'center',
              fontSize: 12.5,
              color: 'var(--c-ink2)',
            }}
          >
            <span>随堂自测：<strong className="num">{progress.completedChecks.length} / {CH11_MICRO_CHECKS.length}</strong></span>
            <span>交互预测：<strong className="num">{progress.passedGates.length} / 3 (G1–G3)</strong></span>
            <span>推导完成：<strong className="num">{progress.passedDerivs.length} / 6 (D1–D6)</strong></span>
            <span style={{ flex: 1 }} />
            <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>{profileState.driveMode==='manual'?'当前为手动剖面，调节地方时会切回日变模型。':'各实验默认沿用 11.1 的剖面，独立算例另行标出。'}</span>
          </div>
          <ChapterQuestionMap chapter={11} />
        </div>
      </section>

      <main>

          {/* ==============================================================
              11.1 电离层分层结构与演化
          ============================================================== */}
          <section id="s11-1" className="sec">
            <SmallHeading no="11.1">自由电子最多的地方，为什么不在最高处？</SmallHeading>
            <div className="col">
              <p>太阳的极紫外线和 X 射线能使高层大气中的中性粒子电离，释放自由电子。高处辐射充足，可供电离的粒子却少。往低处走，粒子变多了，穿过上层大气的辐射又变弱了。把高度探针往上推，先猜哪一项会占上风。</p>
            </div>
            <Sunlight/>
            <div className="col">
              <h3>一秒钟新生多少，能告诉我们还剩多少吗？</h3>
              <p>产生率 q 描述每秒增加多少电子，电子密度 <Formula tex="N_e"/> 还要扣除损失。先忽略输运，让电子与正离子一对一复合，取两者数密度近似相同。平衡时有 <Formula tex="q=\alpha_r N_e^2"/>。因此查普曼层的密度曲线取产生率曲线的平方根，分布也更宽。</p>
              <div className="sky11-key"><Formula tex="z=(h-h_m)/H,\quad N_e=N_m\exp[(1-z-e^{-z})/2]"/></div>
              <p>这是太阳直射的单层解。峰值 <Formula tex="N_m"/> 决定曲线向右伸多远，峰高 <Formula tex="h_m"/> 决定峰的位置，标高 H 控制厚度。真实大气中的粒子种类和辐射波段不同，电离与损失过程也有差异，叠加后能看到几个层峰。</p>
            </div>
            <DerivationTheater fullReading
              spec={CH11_DERIVATIONS.D1}
              onSyncSandbox={dispatchSandboxPreset}
              onCheckpointPass={markDerivCompleted}
            />

            <div className="col">
              <p className="sky11-task">在「切换与保存」中选「恢复日变正午」。点 S1 的「对照 80 km」，记下对数图上的 Nₑ。再点「午夜」，同一高度还剩多少电子？只凭这一点能断定整层都消失了吗？</p>
            </div>
            <div className="wide">
              {designStrip}
              <S1IonoProfile
                state={profileState}
                onChange={setProfileState}
                highlightedLayer={highlightedLayer}
                onHighlightLayer={setHighlightedLayer}
              />
            </div>

            <div className="prose">
              <p>
                正午在 80 km 高处，每立方米约有 9.36 × 10⁸ 个电子。午夜的密度读数已低于对数轴下限。这里看到的是模型在低空的尾部，不能据此断定上面的 F₂ 层也消失了。点表中的层名回到剖面，找找高处还剩哪个峰。
              </p>
              <div className="card" style={{ margin: '14px 0' }}>
                <div className="card-h">
                  <span className="tag">典型量级</span>
                  <span>电离层四层结构与昼夜特性（点击联动 S1 高亮）</span>
                </div>
                <div className="card-b" style={{ overflowX: 'auto', padding: '6px 12px' }}>
                  <table className="cmp" style={{ margin: 0 }}>
                    <thead>
                      <tr>
                        <th>层</th>
                        <th>高度</th>
                        <th>白天峰值电子密度量级</th>
                        <th>夜间</th>
                        <th>对电波的主要作用</th>
                      </tr>
                    </thead>
                    <tbody>
                      {LAYER_TABLE_ROWS.map((r) => {
                        const active = highlightedLayer === r.id;
                        return (
                          <tr
                            key={r.id}
                            onClick={() => setHighlightedLayer(active ? null : r.id)}
                            style={{
                              cursor: 'pointer',
                              background: active ? 'var(--c-visible)' : undefined,
                            }}
                          >
                            <td><button type="button" className="sky11-row" aria-pressed={active} onClick={e=>{e.stopPropagation();setHighlightedLayer(active?null:r.id)}}>{r.id} 层</button></td>
                            <td className="num">{r.height}</td>
                            <td className="num">{r.dayNe}</td>
                            <td>{r.night}</td>
                            <td>{r.role}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
              <p>
                切回「密度」。曲线最右端给出峰值，曲线与纵轴间的面积对应图中这段电子柱。把高处的尾部也算进去，垂直电子总含量从正午的约 21.53 TECU 降到午夜的 4.29 TECU。1 TECU 表示每平方米上空有 10¹⁶ 个电子。高空损失较慢，扩散和输运也在改变电子分布。短波能否折回、手表计时偏差多大，各该读峰值还是总量？
              </p>
            </div>

            <SkyDecision question="只在理想单层里增大标高 H，峰值密度和峰高固定。若要查每平方米上空多了多少电子，该读哪一项？" correct={2} choices={[
              ['峰高', '峰高只给出最密处的位置。把探针移到峰顶两侧，看看相同高度处的密度怎样变。'],
              ['最右端的密度', '两条曲线能伸到同样远，却能有不同的宽度。用 11.5 的两条等峰剖面复核。'],
              ['剖面沿高度的积分', '把每层的电子密度乘以层厚再相加，单位就是个数每平方米。峰值不变也可以积出不同的总数。'],
            ]}/>
            <MisconceptionCard item={CH11_MISCONCEPTIONS.M1} onTryPreset={dispatchSandboxPreset} />
            <MicroCheckGroup
              section="11.1"
              checks={checks111}
              completedIds={completedChecksMap}
              onComplete={handleCheckComplete}
            />
            <details className="wide sky11-more w4-fold">
              <summary>在峰顶上下各移一个标高，密度对称吗？ · 对照实验与探究笔记</summary>
              <InquiryLesson id="11.1" />
            </details>
          </section>

          {/* ==============================================================
              11.2 等离子体频率、折射率色散与全反射
          ============================================================== */}
          <section id="s11-2" className="sec">
            <SmallHeading no="11.2">电波遇到自由电子，为什么会折回？</SmallHeading>
            <div className="col">
              <p>把天线先朝正上方发射，地面接收机只等一个回波。我们先挑出电离层中电子最密的一小块，看看电场进入后，里面的负电荷会怎样动。</p>
              <p>第一章中，振荡电流能产生电磁场。现在入射场推动自由电子，许多电子一起运动形成电流，也会改变原有的场。按下播放，在电子经过平衡位置时暂停。电子速度向左，电流指向哪里？比较 7 MHz 和 GPS L1，哪一种频率下电子电流几乎看不见？</p>
            </div>
            <Electron fp={readings.foMax}/>
            <div className="col">
              <h3>两股电流反向，怎样判断还能不能传播？</h3>
              <p>先把离子当作静止背景，忽略热运动、碰撞和地磁场。电场给电子加速度，速度决定电流。取 <Formula tex="e^{j\omega t}"/> 约定，把它代回安培–麦克斯韦方程，就能比较电子电流与真空位移电流。</p>
              <div className="sky11-key"><Formula tex="\mathbf J+j\omega\varepsilon_0\mathbf E=j\omega\varepsilon_0(1-f_p^2/f^2)\mathbf E"/></div>
              <p>括号里的量就是等效相对介电常数。令两股电流振幅相等，得到只由局部电子密度决定的<strong>等离子体频率</strong>。密度用每立方米的电子数，频率用 Hz。</p>
              <div className="sky11-key"><Formula tex="f_p\simeq8.98\sqrt{N_e},\qquad k^2=\frac{\omega^2}{c^2}\left(1-\frac{f_p^2}{f^2}\right)"/></div>
              <p>当 <Formula tex="f>f_p"/>，波数为实数，电波能在当地传播。沿着上升的密度剖面，波数逐渐变小。垂直探测遇到 <Formula tex="f=f_p"/> 的截止点后，再往高密度一侧是迅速衰减的倏逝场。若这一区域足够厚，损耗又小，能量主要返回下方。超过全程最大的 <Formula tex="f_p"/> 就遇不到截止点。单 F₂ 层的这个垂直上限记作 <Formula tex="f_oF_2"/>。</p>
              <h3>能收到回波，就知道转向高度了吗？</h3>
              <p>测高仪按脉冲往返时间 τ 报出<strong>虚高</strong> <Formula tex="h'=c\tau/2"/>。可电离层里，脉冲包络的群速度只有 <Formula tex="v_g=c\sqrt{1-f_p^2/f^2}"/>。在临近截止点的一小段路上，钟会多走多少？</p>
            </div>
            <DerivationTheater fullReading
              spec={CH11_DERIVATIONS.D2}
              onSyncSandbox={dispatchSandboxPreset}
              onCheckpointPass={markDerivCompleted}
            />

            <div className="col">
              <p className="sky11-task">在 S2 点「复位」，选「单层 F2」，只改变这台仪器的剖面。用 7 MHz 点「折返点」，比较脉冲往返时间与同一高度的光速计时。再换到 12 MHz。没有回波时，还能报告高度吗？</p>
            </div>
            <div className="wide">
              {designStrip}
              <S2DispersionIonosonde
                {...shared}
                externalPreset={s2Preset}
                onGate1Pass={handleGate1Pass}
              />
            </div>

            <div className="col">
              <p>在峰值 10¹² m⁻³、峰高 300 km、标高 50 km 的单层里，7 MHz 脉冲在 242.8 km 转向。真空中往返只需 1.620 ms，测高仪等了 1.939 ms。把多出的 0.319 ms 乘光速再除以二，正好多报近 48 km，读到 290.7 km。12 MHz 超过临频 8.98 MHz，垂直回波消失。换成斜射呢？</p>
            </div>
            <GateCard
              id="G1"
              title="找到未知电离层的临界频率"
              task="在上方 S2 中切至「G1 未知层挑战」，点「扫频生成电离图」从 4 MHz 向上扫。观察迹线何时陡然上翘并消失，读出临界频率 foF2 并反算峰值电子密度 Nm（±0.2 MHz 且 ±6%）。"
              passed={progress.passedGates.includes('G1')}
              statusChips={[
                { label: '容差 ±0.2 MHz', ok: progress.passedGates.includes('G1') },
                { label: 'Nm 容差 ±6%', ok: progress.passedGates.includes('G1') },
              ]}
              hintText="迹线垂直发散的右边缘即 foF2；峰值电子密度 Nm = foF2(Hz)² / 80.62。"
              passMessage="Nm = fo² / 80.6——数字测高仪只凭地面扫频的一个频率读数，就隔空量出了三百千米高空的峰值电子密度。"
              extraAction={{
                label: '在 S2 中打开未知层',
                onClick: () => {
                  setS2Preset({ seq: Date.now(), profileMode: 'unknown' });
                  scrollToEl('sandbox-S2');
                },
              }}
            />

            <SkyDecision question="单层峰值密度降到原来的四分之一，天线仍指向天顶。7 MHz 原本能返回，现在呢？" correct={1} choices={[
              ['仍能返回', '峰高即使没动，能让电子电流抵消位移电流的最高频率也变了。先重算临界频率。'],
              ['穿透单层', '临界频率与密度的平方根成正比，原来的 8.98 MHz 减半成为 4.49 MHz。7 MHz 超过了它。'],
              ['回波只会晚一些', '只有收到回波才能把时间换成虚高。沿密度曲线找一找，局部等离子体频率还能达到 7 MHz 吗？'],
            ]}/>
            <MisconceptionCard item={CH11_MISCONCEPTIONS.M2} onTryPreset={dispatchSandboxPreset} />
            <MicroCheckGroup
              section="11.2"
              checks={checks112}
              completedIds={completedChecksMap}
              onComplete={handleCheckComplete}
            />
            <details className="wide sky11-more w4-fold">
              <summary>峰值电子密度翻四倍，临界频率呢？ · 对照实验与探究笔记</summary>
              <InquiryLesson id="11.2" />
            </details>
          </section>

          {/* ==============================================================
              11.3 临界频率、MUF、LUF 与寂静区
          ============================================================== */}
          <section id="s11-3" className="sec">
            <SmallHeading no="11.3">直上穿透的 12 MHz，能斜着送回地面吗？</SmallHeading>
            <div className="col">
              <p>现在把测高仪换成科考队的电台。在图谱中找到水平导线，想想第四章的地面镜像。改变天线架高，辐射最强的方向就会变。先选「单层 F₂」，沿用上节的 12 MHz，把仰角从 90° 压到 30°。保持 30° 再切「全章剖面」，看看两次都能折回吗？</p>
            </div>
            <div className="wide"><AntennaShowcasePlate antennaId="prop-skywave-hf" /></div>
            <Tilt column={effectiveProfile} followRevision={followRevision}
          send={(angle, profileMode) => dispatchSandboxPreset('S3', { freqMhz: 12, probeElevDeg: angle, profileMode, targetKm: 2000 })} />
            <div className="col">
              <h3>电波转向时，消失的是哪个分量？</h3>
              <p>第十章用折射率梯度解释射线弯曲。现在的梯度随高度、频率明显变化，不能照搬 4/3 等效地球半径。先把电离层切成水平薄层。界面两侧沿水平方向的相位必须处处连续，所以各层共享同一个水平波数。</p>
              <p>记地面仰角为 α，离竖直法线的角为 <Formula tex="\phi_0=90^\circ-\alpha"/>，取地面折射率约为 1。由波矢直角三角形可得</p>
              <div className="sky11-key"><Formula tex="k_x=k_0\cos\alpha,\quad k_z^2=k_0^2\left(\sin^2\alpha-f_p^2/f^2\right)"/></div>
              <p>沿射线升高，先减至零的是竖直分量。令 <Formula tex="k_z=0"/>，得到<strong>转向条件</strong> <Formula tex="f_p=f\sin\alpha=f\cos\phi_0"/>。所以在 30° 仰角，12 MHz 只需遇到 6 MHz 的局部等离子体频率即可转向，此时 n 仍约为 0.866。垂直入射才需要 n 降到零。单层峰值为 8.98 MHz，能达到 6 MHz。若全章仍用 11.1 的午夜剖面，峰值只有 4.09 MHz，同样的 30° 就会穿透。</p>
              <p>真正要联系基地，还要让射线在指定距离落地。能把电波送达这条路径的最高频率称为 MUF。在等效反射高度近似下，用正割定律先估一次，再用球形地球射线追踪核对。</p>
            </div>
            <DerivationTheater fullReading
              spec={CH11_DERIVATIONS.D3}
              onSyncSandbox={dispatchSandboxPreset}
              onCheckpointPass={markDerivCompleted}
            />

            <div className="col">
              <p className="sky11-task">在 S3 点「G2 单层 · 2000 km」恢复单跳条件。点「12 MHz 直上」，再点「只改到 30°」。射线折回来了，能落在 2000 km 外的基地吗？</p>
            </div>
            <div className="wide">
              {designStrip}
              <S3RayTraceSandbox
                {...shared}
                externalPreset={s3Preset}
                onGate2Update={setG2Live}
              />
            </div>

            <div className="col"><p>同一单层、12 MHz、30°，上图平面分层估计约 926 km，S3 沿球面追踪得约 884 km。两次都折回，却都没到基地。打开射线扇，找最近的单跳落点，估计跳距。在首跳落点以内，地波也够不到的地带才是寂静区。</p></div>
            <GateCard
              id="G2"
              title="把信号送到 2000 km（尽量高频）"
              task="在 S3 选择「G2 单层 · 2000 km」，调整频率与仰角，使数值追踪的单跳射线落在 2000 ± 30 km 处，且频率 ≥ 20.0 MHz（RK4 追踪上限约 22.3 MHz）。"
              passed={progress.passedGates.includes('G2')}
              statusChips={[
                { label: `f = ${g2Live.freqMhz.toFixed(2)} MHz (≥20)`, ok: g2Live.freqMhz >= 20 },
                {
                  label: g2Live.probeReturned
                    ? `落点 ${g2Live.probeRangeKm.toFixed(0)} km (目标 2000±30)`
                    : '探针已穿透太空',
                  ok: g2Live.hitTarget,
                  warn: !g2Live.probeReturned,
                },
                { label: `仰角 ${g2Live.probeElevDeg.toFixed(1)}°` },
              ]}
              hintText="把频率调到 20–22 MHz，再微调探针仰角至约 12°–17°，让橙色探针落到 2000 km 目标旗杆旁。"
              passMessage="若电子密度略降，贴近上限的射线可能穿透。常用月中值 MUF 的约 85% 估计最佳工作频率 FOT，仍需核对链路余量。"
              extraAction={{
                label: '切到 21 MHz / 14° 参考点',
                onClick: () => {
                  setS3Preset({ seq: Date.now(), profileMode:'singleF2', freqMhz: 21.0, probeElevDeg: 14, targetKm: 2000 });
                  scrollToEl('sandbox-S3');
                },
              }}
            />

            <div className="col">
              <h3>射线落在基地，为什么耳机里还只有噪声？</h3>
              <p>D 层中性粒子多，受迫运动的电子频繁碰撞，部分电磁能转为热。在角频率远高于碰撞频率且远离截止时，单位长度吸收近似正比于 <Formula tex="N_e\nu/f^2"/>。同一条路径把频率减半，吸收可能增到四倍。</p>
              <p>给定发射功率、天线、噪声和最低可用信噪比，链路有一个能承受的最大损耗。由此确定最低可用频率 LUF。上限看传播，下限还看设备和接收要求。若 LUF 高于 MUF，这段时间就没有合用的频窗。</p>
            </div>
            <DerivationTheater fullReading
              spec={CH11_DERIVATIONS.D4}
              onSyncSandbox={dispatchSandboxPreset}
              onCheckpointPass={markDerivCompleted}
            />

            <div className="col">
              <p className="sky11-task">在「切换与保存」中恢复日变正午，再点 S4 的「复位本台」。目标 2000 km，频率 15 MHz。先看频率是否在蓝色区间内，再只把镜面估计的仰角改成 14.3°，看哪一次落到目标附近。</p>
            </div>
            <div className="wide">
              {designStrip}
              <S4MufLufWindow {...shared} globalSolarChiDeg={effectiveProfile.solarChiDeg}
                localTimeH={profileState.localTimeH}
                onChangeTime={handleChangeTime}
                latDeg={profileState.latDeg}
                season={profileState.season}
                activity={profileState.activity}
                externalPreset={s4Preset}
                onWriteBudget={handleWriteBudget}
                onGate3Pass={handleGate3Pass}
              />
            </div>

            <div className="col">
              <p>两次都在频窗内。11.8° 时越过基地约 570 km，14.3° 时落在约 1997 km，吸收约 5 dB，在 20 dB 预算内。点「午夜」，15 MHz 已经穿透。换成 7 MHz，再点 12.2°，才重新对准基地。章首夜间朝天发射，7 MHz 高于垂直临频。换成斜射，转向所需的电子密度就低多了。</p>
            </div>
            <SkyDecision question="回到同一参考日的正午。7 MHz、仰角 1°，射线落在约 1992 km 处，D 层吸收约 35 dB。接收预算最多允许损耗 20 dB，能选这条路径吗？" correct={0} choices={[
              ['不能，损耗超出预算', '落点合格仍少约 15 dB。比较 15 MHz、14.3° 的结果，检查提高频率后能否同时满足两项约束。'],
              ['能，落点偏差不足 30 km', '落点只验收几何。查看 S4 的吸收读数，再从 20 dB 扣掉这一项。'],
              ['能，频率低就一定有利', '同一电离程度下，频率降低可能加重 D 层吸收。切换正午和午夜，在相同频率比较损耗。'],
            ]}/>
            <GateCard
              id="G3"
              title="为 2000 km 链路排一张昼夜频率表"
              task="在上方 S4 底部的「G3 · 2000 km 固定参考题」面板中，从 5、7、10、14、18、21 MHz 六个频点中，为 12 时、18 时、0 时、5 时各选一个：落在 [LUF, MUF] 内，且尽量贴近但不超过 FOT。"
              passed={progress.passedGates.includes('G3')}
              statusChips={[
                { label: '12:00 / 18:00 白天高频', ok: progress.passedGates.includes('G3') },
                { label: '00:00 / 05:00 夜间切低', ok: progress.passedGates.includes('G3') },
              ]}
              hintText="在示意昼夜模型下，四个时刻的 FOT 依次约 20.4、17.3、9.8、10.2 MHz；这是固定参考日的估计，换季或扰动后要重算。"
              passMessage="通过！白天 MUF 高、D 层吸收强，选 18 / 14 MHz；入夜后 F₂ 层峰值降低、D 层吸收减弱，参考方案换为 7 / 10 MHz。"
              extraAction={{
                label: '回到 S4 频率表',
                onClick: () => scrollToEl('sandbox-S4'),
              }}
            />

            <div className="col">
              <p>回到那副水平振子。在理想导电平面上，宽侧方向的第一瓣极大值近似满足 <Formula tex="\sin\alpha=\lambda/(4h)"/>。若目标仰角为 11.8°，14 MHz 时架高约 26 m。改成覆盖周围山谷的近垂直入射天波（NVIS），可试低架天线，把更多功率送向天顶。真实土壤与地形还会改变方向图。</p>
              <p>晚上有时能收到更远的中波电台，也是 D 层吸收减弱的结果。与此同时，F₂ 层峰值下降可能让较高频的短波穿透。白天与夜间谁更有利，得先问正在使用哪个频段。</p>
            </div>
            <MisconceptionCard item={CH11_MISCONCEPTIONS.M3} onTryPreset={dispatchSandboxPreset} />
            <MisconceptionCard item={CH11_MISCONCEPTIONS.M4} onTryPreset={dispatchSandboxPreset} />
            <MisconceptionCard item={CH11_MISCONCEPTIONS.M5} onTryPreset={dispatchSandboxPreset} />
            <MisconceptionCard item={CH11_MISCONCEPTIONS.M6} onTryPreset={dispatchSandboxPreset} />
            <MicroCheckGroup
              section="11.3"
              checks={checks113}
              completedIds={completedChecksMap}
              onComplete={handleCheckComplete}
            />
            <details className="wide sky11-more w4-fold">
              <summary>只给垂直临频，怎样反算允许的方向？ · 对照实验与探究笔记</summary>
              <InquiryLesson id="11.3" />
            </details>
          </section>

          {/* ==============================================================
              11.4 地磁场与法拉第旋转
          ============================================================== */}
          <section id="s11-4" className="sec">
            <div className="col"><p>科考队换用一颗 435 MHz 小卫星中继。天线已经对准卫星，地面线极化接收天线绕视线转过一点，信号却变强了。先回到第三章，把线极化波拆成两个旋向相反的圆极化分量。</p></div>
            <InquiryLesson id="11.4" />

            <div className="col">
              <p>恢复地磁场后，电子还受到和速度垂直的磁力。在准纵向、高频近似下，两种圆极化分量的波数略有不同。同样走一段路，它们多积累的相位差为 Δφ。把两支反向旋转的等长箭头相加，合成轴只转过相位差的一半。</p>
              <div className="sky11-key"><Formula tex="\Omega=\frac{\Delta\varphi}{2}\ \propto\ \frac{1}{f^2}\int N_e B_\parallel\,ds"/></div>
              <p>这里的磁场投影带符号，翻转磁场会使旋转方向反过来。前面的 1 GHz 和 2 GHz 用来比较比例。现在回到科考队，在实际工作频点上试试接收机能找回多少功率。</p>
            </div>
            <DerivationTheater fullReading
              spec={CH11_DERIVATIONS.D5}
              onSyncSandbox={dispatchSandboxPreset}
              onCheckpointPass={markDerivCompleted}
            />

            <div className="col">
              <p className="sky11-task">在 S5 选「表中条件」，点「435 MHz 立方星」。记下接收功率，再点「对准来波」。现在锁住这根振子，点「只改 STEC 为 60 TECU」。它还比原先摆在 0° 时接收得好吗？</p>
            </div>
            <div className="wide">
              {designStrip}
              <S5FaradayViewer
                {...shared}
                externalPreset={s5Preset}
                onWriteBudget={handleWriteBudget}
              />
            </div>

            <div className="prose">
              <p>
                在 50 TECU 时转动振子，能把接收功率从 64.1% 提到 100%。含量增到 60 TECU，刚才对准的振子只能收到约 77%，原来 0° 的振子反倒能收到约 98%。点「表中条件」回到 50 TECU 和 0°，比较 137 和 435 MHz，转得多就一定损失得多吗？
              </p>
              <div className="card" style={{ margin: '14px 0' }}>
                <div className="card-h">
                  <span className="tag">典型对照</span>
                  <span>TEC = 50 TECU、B_L = 40 μT 下的法拉第旋转与线极化失配</span>
                </div>
                <div className="card-b" style={{ overflowX: 'auto', padding: '6px 12px' }}>
                  <table className="cmp" style={{ margin: 0 }}>
                    <thead>
                      <tr>
                        <th>频率</th>
                        <th>旋转角 Ω</th>
                        <th>线极化接收的失配</th>
                      </tr>
                    </thead>
                    <tbody>
                      {FARADAY_FREQ_TABLE.map((row) => (
                        <tr key={row.freq}>
                          <td className="num"><strong>{row.freq}</strong></td>
                          <td className="num">{row.angle}</td>
                          <td>{row.loss}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <p>
                137 MHz 已转了四整圈多一点，此刻两根振子反而几乎平行。若电子含量随时间变化，不能凭这一个时刻选频。把 S5 的两端都改成右旋圆极化，再反转磁场，检查理想耦合是否改变。
              </p>
              <p>同一地磁场还会让垂直测高电离图分裂出寻常波和非常波两条迹线。在 S2 打开「地磁场 O/X 分裂」，50 μT 参考下两条临界频率相差约 <Formula tex="f_H/2 \approx 0.70\text{ MHz}"/>。</p>
              <div className="insight" style={{ borderLeftColor: 'var(--c-efield)' }}>
                <span className="tag-badge" style={{ marginRight: 8 }}>↩ 10.3 雨致去极化</span>
                法拉第旋转在高频迅速减弱，雨致去极化在高频链路中往往更值得关注。接收功率恢复后，手表的测距偏差也会消失吗？
              </div>
            </div>

            <SkyDecision question="星上发射仍用线极化。地面只能装一副固定天线，若允许稳定损失约 3 dB，希望避开理想旋转造成的零点，选哪一种？" correct={1} choices={[
              ['在当前最强方向固定线极化', '这样只保证当前对准。把接收角保持不动，调整 STEC，检查旋转角再多 90° 时的功率。'],
              ['改用圆极化接收', '一端线极化、一端圆极化，理想耦合始终为一半。只改接收端，在 S5 比较磁场反转前后。'],
              ['把线极化天线预转 45°', '预转 45° 只移动零点。改变传播路径后，来波与接收轴仍有可能正交。'],
            ]}/>
            <MisconceptionCard item={CH11_MISCONCEPTIONS.M7} onTryPreset={dispatchSandboxPreset} />
            <MicroCheckGroup
              section="11.4"
              checks={checks114}
              completedIds={completedChecksMap}
              onComplete={handleCheckComplete}
            />
          </section>

          {/* ==============================================================
              11.5 电离层色散、闪烁与卫星导航（GNSS）双频无电离层组合校正
          ============================================================== */}
          <section id="s11-5" className="sec">
            <SmallHeading no="11.5">载波相位超前，手表为什么还会把距离量长？</SmallHeading>
            <div className="col">
              <p>回到 11.2 的 7 MHz 参考实验。测高仪把转向高度多报了约 48 km。导航手表也要计时，只是改成接收卫星发来的单程信号。GPS L1 的 1575.42 MHz 远高于沿途各处的等离子体频率，所以它能穿过。但沿途的相折射率略小于 1，按 <Formula tex="v_\phi=c/n"/> 算，波峰甚至比真空光速跑得快。到底哪一部分在迟到？</p>
              <p className="sky11-task">先用较低频率把差别放大。播放后暂停，拖动时间，看两个标记分别落在真空参考线的哪一边。再抽去电子，最后换成 GPS L1。</p>
            </div>
            <WavePacket fp={readings.foMax}/>
            <div className="col">
              <h3>接收机究竟给谁计时？</h3>
              <p>跟住一个等相位点，需要 <Formula tex="\omega t-kx"/> 不变。跟住相邻频率叠加形成的包络，需要它们的<strong>相位差</strong>不变。因而前者取比值，后者取色散曲线的斜率。对 <Formula tex="\omega^2=\omega_p^2+c^2k^2"/> 求导可得</p>
              <div className="sky11-key"><Formula tex="v_\phi=\omega/k=c/n,\qquad v_g=d\omega/dk=c^2k/\omega=cn"/></div>
              <p>单独一个波峰无法标识哪次发送。接收机移动本地复制的测距码，寻找相关峰，测得的是码的群延迟。相位超前不意味着新信息能超光速传输。这里采用无碰撞、无磁场、窄带近似。</p>
              <h3>只知道峰值，能算出迟到多久吗？</h3>
              <p>每一小段 ds 上，码比真空多用 <Formula tex="ds/v_g-ds/c"/>。把这段时间乘以 c 再沿路径累加，得到伪距增量。导航频率很高，展开到一阶即可看清影响因素。</p>
              <div className="sky11-key"><Formula tex="\Delta P=\int(1/n-1)\,ds\simeq\frac{40.31}{f^2}\underbrace{\int N_e\,ds}_{\mathrm{STEC}}"/></div>
              <p>频率用 Hz，沿射线积分的电子总含量 STEC 用电子数每平方米，结果是米。1 TECU 相当于每平方米 10¹⁶ 个电子。卫星在天顶时，用垂直积分 VTEC 即可。现在请预测，保持峰顶位置不变，把剖面拉宽会怎样？</p>
            </div>
            <PeakArea column={effectiveProfile} readings={readings} choose={selectLayer} canReturn={!!saved} restore={exchange}/>
            <div className="col">
              <h3>没有探空仪，手表能自己消掉这个误差吗？</h3>
              <p>两种频率沿近似相同的路径到达。暂时忽略其他误差，把共同距离记作 R，未知的电子柱贡献合并成 K。两个读数都偏长，直接平均仍会偏长。</p>
              <div className="sky11-key"><Formula tex="P_1=R+K/f_1^2,\qquad P_2=R+K/f_2^2"/></div>
              <p>各乘自己的频率平方，就能让两行里的 K 系数相同。两式相减消掉 K，最后除以频率平方差，留下共同距离。反过来，直接作差消去 R，还可以估算沿途电子总含量。</p>
              <div className="sky11-key"><Formula tex="P_{\mathrm{IF}}=\frac{f_1^2P_1-f_2^2P_2}{f_1^2-f_2^2}"/></div>
            </div>
            <DerivationTheater fullReading
              spec={CH11_DERIVATIONS.D6}
              onSyncSandbox={dispatchSandboxPreset}
              onCheckpointPass={markDerivCompleted}
            />

            <div className="col">
              <p className="sky11-task">在 S6 点「复位」，再点「50 TECU · 天顶」。L1 多用 27.09 ns，对应约 8.12 m。只把仰角降到 30°，你预测这段偏差会变成两倍吗？</p>
            </div>
            <div className="wide">
              {designStrip}
              <S6GnssDualFreq followRevision={followRevision} globalVtecTecu={globalVtecTecu} externalPreset={s6Preset} />
            </div>

            <div className="col">
              <p>地面与薄壳交点处的竖直方向并不平行。30° 时路径电子含量约为天顶的 1.75 倍，L1 偏差约 14.22 m。展开「试调两路权重」，从「直接平均」换到「代入理论权重」。偏差归零时，哪一路的系数变成了负数？</p>
              <p>两路码噪声相互独立，标准差各为 0.30 m。直接平均，噪声降到 0.21 m，却留下 18.82 m 的偏差。换成理论权重，噪声升到约 0.89 m。点「启用双频组合」，勾选「显示噪声样本」，看看单次读数还会不会恰好为零。</p>
            </div>
            <SkyDecision question="换到另一颗卫星，沿途电子含量减半。频率组合和接收机噪声保持不变，哪一项也减半？" correct={2} choices={[
              ['双频组合的噪声标准差', '它取决于两路噪声和权重。保持同一个样本，改变电子含量再看组合结果。'],
              ['测出的几何距离', '电子只改变传播时间。卫星的位置要从轨道几何确定，不能由电子含量推出。'],
              ['未校正的单频码偏差', '频率不变时，一阶偏差与 STEC 成正比。在天顶把 VTEC 从 50 改到 25 TECU，L1 偏差约为 4.06 m。'],
            ]}/>
            {/* Engineering Case E5: BeiDou-3 B1C + B2a Dual-Frequency Ionosphere-Free Combination */}
            <div className="wide">
              <EngineeringCaseCard
                spec={ENGINEERING_CASES.E5}
                onApplyPreset={handleApplyE5}
              />
            </div>

            <div className="col">
              <p>这里的米数只是一颗卫星的码伪距偏差。最终定位还取决于卫星几何、时钟和其他观测误差。单频设备也可借助广播模型或增强系统提供的格网改正。可是，若其中一路信号断了，双频接收机还能组合吗？</p>
            </div>
            <MisconceptionCard item={CH11_MISCONCEPTIONS.M8} onTryPreset={dispatchSandboxPreset} />
            <MisconceptionCard item={CH11_MISCONCEPTIONS.M9} onTryPreset={dispatchSandboxPreset} />
            <MicroCheckGroup section="11.5" checks={checks115} completedIds={completedChecksMap} onComplete={handleCheckComplete} />
            <details className="wide sky11-more w4-fold">
              <summary>双频直接平均，能抵消多少误差？ · 对照实验与探究笔记</summary>
              <InquiryLesson id="11.5" />
            </details>
          </section>

          <section id="scintillation" className="sec section-anchor">
            <div className="col"><p>两路码的平均偏差已经校正。如果信号强度在几秒内跌到跟踪门限以下，手表还能连续输出位置吗？</p></div>
            <InquiryLesson id="11.6" />
            <div className="col">
              <p>第九章中，多条路径相消会造成深衰落。现在把平均剖面固定，在横向加入细小的电子密度起伏。波前各处积累的相位不同，继续传播时经衍射叠加，接收强度便会随位置起伏。结构随风漂移，地面一点也会看到时间变化。</p>
              <p>平均强度相同，如何比较波动强弱？用强度 I 的标准差除以平均值，便得到无量纲的闪烁指数。</p>
              <div className="sky11-key"><Formula tex="S_4=\frac{\sqrt{\langle I^2\rangle-\langle I\rangle^2}}{\langle I\rangle}"/></div>
              <details className="sky11-more"><summary>展开详细推导 · 为什么要用强度的二阶矩？</summary>
                <p>对同一时间窗取样，先由复场算 <Formula tex="I_i=|E_i|^2"/>，再算平均值 <Formula tex="\bar I=\sum I_i/N"/>。有正有负的偏差相加会抵消，因此先平方再平均。</p>
                <Formula display tex="\frac1N\sum (I_i-\bar I)^2=\langle I^2\rangle-2\bar I\langle I\rangle+\bar I^2=\langle I^2\rangle-\bar I^2"/>
                <p>开方后与强度同量纲。再除以正的平均强度，整体增益就约掉了。一半样本为 0.8、另一半为 1.2，均值为 1，指数为 0.2。真实测量还需处理接收机噪声和慢趋势。</p>
              </details>
              <p className="sky11-task">让 S7 回到「复位」状态，点「加入起伏」，再点「找到最暗处」。只把漂移速度从 100 改到 200 m/s。最暗处的强度与它到达探针的时刻，哪一项变了？</p>
            </div>
            <div className="wide">
              {designStrip}
              <S7Scintillation globalVtecTecu={globalVtecTecu} followRevision={followRevision} />
            </div>
            <div className="col">
              <p>随机屏 1107 最暗的一点在约 2.13 km 处，强度约 0.046。速度翻倍，它从第 21.33 s 提前到第 10.66 s 到达。整段 6 km 的记录从 60 s 缩到 30 s，S₄ 仍约为 0.545。特征时间从约 2.58 s 缩到 1.29 s，接收机更新太慢就可能漏掉最深的谷。</p>
              <p>赤道附近日落后和高纬地区都可能发生强闪烁。空间天气扰动能改变电子密度结构，静态剖面本身不能预报失锁时刻。双频组合需要先拿到两路观测，无法补回已失锁的信号。</p>
            </div>
            <SkyDecision question="把每个强度样本同时乘以 2，接收机的跟踪门限固定。S₄ 和低于门限的样本数会怎样？" correct={1} choices={[
              ['S₄ 加倍', '强度标准差加倍时，分母里的平均强度也加倍。把 0.8 和 1.2 同时翻倍再算。'],
              ['S₄ 不变，门限以下的样本可能减少', '在 S7 展开「固定门限复测」。以原来平均强度的一成为门限，这组记录的低值样本从 7 个减至 1 个。连续低了多久，还要检查各点的时刻。'],
              ['两者一定都不变', '门限是固定的绝对量。找一个原本略低于门限的样本，检查翻倍后还低不低。'],
            ]}/>
            <MicroCheckGroup section="11.6" checks={checks116} completedIds={completedChecksMap} onComplete={handleCheckComplete} />
          </section>

          {/* ==============================================================
              11.W 综合设计实验：和天空打交道
          ============================================================== */}
          <section id="s11-w" className="sec">
            <InquiryLesson id="11.7" />

            <div className="prose">
              <p>
                科考队需要联络 2000 km 外的基地，还要覆盖 300 km 内的山谷。同一副天线、同一个频点能否兼顾？先给两种任务各拟一张昼夜频率表，再查 435 MHz 立方星下行与星载导航各穿过哪一段电子柱。每个决定都要能说出一次可能失败的条件。
              </p>
            </div>

            <div className="col"><p className="sky11-task">先比较 W1 和 W2。切换案例会一起重置站距、昼夜频点和天线架高。若只能架一副低天线，查看哪个任务需要接近竖直的出射方向。再到 W3 只改变轨道高度，分开读卫星上、下两段的电子含量。</p></div>

            <div className="wide" style={{ marginTop: 18 }}>
              {designStrip}
              <Ch11Workshop {...shared} sharedPeriod={effectiveProfile.solarChiDeg < 90 ? 'day' : 'night'} globalVtecTecu={globalVtecTecu} onWriteBudget={handleWriteBudget} />
            </div>
            <SkyDecision question="先在工坊上方的「切换与保存」中选「单层 F₂ · 50 km」，再到 W3 点「固定 50 TECU」。保持 30° 仰角，把卫星从 350 km 升到 550 km。哪一段的电子含量会减少？" correct={0} choices={[
              ['卫星向上接收导航信号的那一段', '在这组单层参考中，卫星升高，更多电子留在它下方。星上 L1 码偏差由约 7.11 m 降到 1.02 m，地面收到的下行信号却穿过了更多电子。'],
              ['卫星到地面的下行段', '下行段增加了两个轨道高度之间的一截。请查看 435 MHz 路径积分的上下限。'],
              ['两段都保持不变', '垂直总量不变，积分起点和终点却移动了。两条链路各自只穿过柱中的一部分。'],
            ]}/>
            <WhatIfStrip items={CH11_WHATIFS} onApply={dispatchSandboxPreset} />
          </section>

          {/* ==============================================================
              11.R 本章回顾与知识图谱
          ============================================================== */}
          <section id="s11-r" className="sec">
            <ChapterExperiment id="11.8" />
            <div className="col">
              <p>电台里一片安静，先查回波，再查落点和吸收。手表收到了信号，还要查码偏差和闪烁。能否抵达、抵达时有多强、迟到了多久，三项读数不能互相替代。</p>
              <p>队员走回第九章那条街。这里的信号不用穿过电离层，挪几厘米却也能遇到深谷。刚才让同一片结构漂过 6 km，现在让手机沿街走。沿线有多少地方容易掉线？车速加倍，每次会断多久？</p>
            </div>

            <div className="wide">
              <Ch11KnowledgeGraph
                onJumpToSection={scrollToEl}
                onSelectChapter={onSelectChapter}
              />
            </div>
          </section>
        </main>

      {/* Link Budget Drawer (iono slot) */}
      <Ch11IonoBudgetDrawer
        open={budgetOpen}
        onClose={() => setBudgetOpen(false)}
        entry={budgetEntry}
        onClear={handleClearBudget}
      />

      {/* Live Kernel Verification Drawer (G-01 ~ G-12) */}
      {kernelOpen && (
        <div className="drawer-mask" onClick={() => setKernelOpen(false)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-h">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 14 }}>
                <Cpu size={15} /> 第 11 章标准数值基准实时校验（G-01 ~ G-12）
              </div>
              <button type="button" className="ibtn sm" onClick={() => setKernelOpen(false)}>
                <X size={14} /> 关闭
              </button>
            </div>
            <div className="drawer-b" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <p style={{ margin: '0 0 6px', fontSize: 12, color: 'var(--c-ink2)', lineHeight: '18px' }}>
                以下数值由浏览器内运行的 <code>propIono</code> 计算引擎（含球面 RK4 射线追踪与路径积分）实时求得并与标准基准值逐项核验：
              </p>
              {kernelBenchmarks.map((b) => (
                <div
                  key={b.id}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 7,
                    border: `1px solid ${b.ok ? 'color-mix(in srgb, var(--c-ok) 35%, var(--c-rule))' : 'var(--c-warn)'}`,
                    background: 'var(--c-sunk)',
                    fontSize: 12,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>
                      <span className="num" style={{ color: 'var(--c-beam)', marginRight: 6 }}>{b.id}</span>
                      {b.label}
                    </strong>
                    <span style={{ color: b.ok ? 'var(--c-ok)' : 'var(--c-warn)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      <CheckCircle2 size={12} /> {b.ok ? 'PASS' : 'CHECK'}
                    </span>
                  </div>
                  <div className="num" style={{ marginTop: 4, color: 'var(--c-ink)', fontSize: 11.5 }}>
                    实算：{b.got} <span style={{ color: 'var(--c-ink3)' }}>｜ 黄金：{b.ref}</span>
                  </div>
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
