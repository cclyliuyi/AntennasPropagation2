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
  DEFAULT_NOON_LAYERS,
  GNSS_FREQS_MHZ,
  SINGLE_F2_LAYER,
  buildProfileLUT,
  chapmanPeak,
  computeVtec,
  evalDiurnalWindowAt,
  evalGnssLink,
  faradayFromTec,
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
import { S0DuskSkyHero } from '../components/ch11/S0DuskSkyHero.tsx';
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

function scrollToEl(id: string) {
  const cleanId = id.startsWith('#') ? id.slice(1) : id;
  const el = document.getElementById(cleanId);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

const FARADAY_FREQ_TABLE = [
  { freq: '137 MHz', angle: '1444°（4.0 圈）', loss: '取决于余数，可在 0 到 ∞ dB 间任意变化' },
  { freq: '435 MHz', angle: '143°', loss: '1.9 dB（且随 TEC 变化剧烈）' },
  { freq: '1575 MHz', angle: '10.9°', loss: '0.16 dB' },
  { freq: '4 GHz', angle: '1.7°', loss: '可忽略' },
  { freq: '12 GHz', angle: '0.19°', loss: '可忽略' },
];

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

  // Chapter-wide global ionosphere profile & local time state (Spec §1.3 & §8)
  const [profileState, setProfileState] = useState<S1ProfileState>({
    driveMode: 'diurnal',
    localTimeH: 12,
    latDeg: 30,
    season: 'equinox',
    activity: 0.5,
    f2NightHold: true,
    manualChiDeg: 0,
    layerToggles: { D: true, E: true, F1: true, F2: true },
    manualLayers: DEFAULT_NOON_LAYERS.map((l) => ({ ...l })),
  });

  // External preset channels for S2..S6
  const [s2Preset, setS2Preset] = useState<{
    freqMhz?: number;
    profileMode?: 'singleF2' | 'global' | 'unknown';
    seq?: number;
  } | null>(null);
  const [s3Preset, setS3Preset] = useState<{
    freqMhz?: number;
    probeElevDeg?: number;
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
  const globalVtecTecu = useMemo(
    () => computeVtec(effectiveProfile.layers, effectiveProfile.chiDeg).totalTecu,
    [effectiveProfile],
  );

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
    setProfileState((prev) => ({ ...prev, driveMode: 'diurnal', localTimeH: t }));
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

  const s0LegacyView = useMemo(() => <S0DuskSkyHero onSelectQuestion={scrollToEl} />, []);

  // Unified preset dispatcher for Derivations, Misconceptions & What-Ifs
  const dispatchSandboxPreset = useCallback((sandbox: string, preset: Record<string, unknown>, shouldScroll = true) => {
    const seq = Date.now() + Math.floor(Math.random() * 1000);
    const target = typeof preset.sandbox === 'string' ? preset.sandbox : sandbox;

    if (typeof preset.localTime === 'number') {
      setProfileState((prev) => ({ ...prev, driveMode: 'diurnal', localTimeH: preset.localTime as number }));
    }

    if (target === 'S1') {
      setProfileState((prev) => {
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
        seq,
        freqMhz: typeof preset.freqMhz === 'number' ? preset.freqMhz : typeof preset.f_mhz === 'number' ? preset.f_mhz : undefined,
        probeElevDeg: typeof preset.probeElevDeg === 'number' ? preset.probeElevDeg : undefined,
        targetKm: typeof preset.targetKm === 'number' ? preset.targetKm : typeof preset.target_km === 'number' ? preset.target_km : undefined,
        showMirrorCompare: preset.model === 'mirror' || preset.showMirrorCompare === true ? true : undefined,
      });
      if (shouldScroll) scrollToEl('sandbox-S3');
    } else if (target === 'S4') {
      const tLocal = typeof preset.localTime === 'number' ? preset.localTime : typeof preset.t_local === 'number' ? preset.t_local : undefined;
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
  }, []);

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

  const timeHh = String(Math.floor(profileState.localTimeH)).padStart(2, '0');
  const timeMm = String(Math.round((profileState.localTimeH % 1) * 60) % 60).padStart(2, '0');

  return (
    <MathProse>
    <div>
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
          title="全章联动地方时（同步驱动 S1 / S3 / S4 / S5 / S6 剖面）"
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
            {timeHh}:{timeMm}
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
          11.0 开篇：天黑之后，收音机里多出来的电台
      ============================================================== */}
      <section className="hero-ch01" id="s11-0">
        <div className="hero-ch01-inner">
          <div className="eb">
            <span>第 11 章 · 传播篇</span>
            <span>·</span>
            <span>约 45 分钟交互实验 + 综合设计实验</span>
            <span>·</span>
            <span>球面 RK4 射线追踪 · 查普曼剖面 · 法拉第旋转与 GNSS 实时计算引擎</span>
          </div>
          <h1>
            电离层与天波传播：
            <br />
            借天空作镜
          </h1>
          <p className="lead" style={{ maxWidth: 820, margin: '0 0 18px', color: 'var(--c-ink2)', fontSize: 16.5, lineHeight: '28px' }}>
            第 10 章里，贴近地面的对流层空气让电磁波“略微拐弯”；再往上 60 到 1000 千米，稀薄空气被太阳的紫外线和 X 射线电离，变成了一层能够把短波<strong>整条弹回地面</strong>的天然镜子。沿着一条 <strong>2000 千米短波点对点链路</strong> 与两颗穿越电离层的卫星（<strong>137 MHz 气象卫星</strong>、<strong>1575.42 MHz 导航卫星</strong>），看清同一层天空的三种身份。
          </p>

          <ChapterHeroStage
            stageId="ch11"
            legacyLabel="2D 暮色天穹视图"
            legacyView={s0LegacyView}
          />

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
            <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>顶部滑块可实时调节全章地方时（当前 {timeHh}:{timeMm}）</span>
          </div>
        </div>
      </section>

      <main>

          {/* ==============================================================
              11.1 电离层分层结构与演化
          ============================================================== */}
          <section id="s11-1" className="sec">
            <div className="sec-h">
              <span className="sec-num" data-l="mirror">11.1</span>
              <div>
                <h2>电离层分层结构（D/E/F1/F2）与昼夜、季节及太阳活动周期演化</h2>
                <div className="sec-meta">
                  <span>主线① 镜子</span> · <span>LO1</span> · <span>查普曼层 D1 · 剖面生成器 S1</span>
                </div>
              </div>
            </div>

            <div className="prose">
              <p>
                60 千米以上，空气稀薄到被太阳的紫外线和 X 射线打掉电子后，电子要过很久才能找到离子复合。于是那里常年飘着一层自由电子。高处辐射强却几乎没有空气，低处空气稠却早被上层挡光——一增一减，电子密度必然在某个中间高度出现峰值。这就是<strong>查普曼层</strong>。
              </p>
            </div>

            <DerivationTheater
              spec={CH11_DERIVATIONS.D1}
              onSyncSandbox={dispatchSandboxPreset}
              onCheckpointPass={markDerivCompleted}
            />

            <div className="wide">
              <S1IonoProfile
                state={profileState}
                onChange={setProfileState}
                highlightedLayer={highlightedLayer}
                onHighlightLayer={setHighlightedLayer}
              />
            </div>

            <div className="prose">
              <p>
                下表汇总了电离层四层结构的典型高度、白天电子密度量级与对电波的分工（点击任意一行，将在上方 S1 剖面图中同步高亮该层）：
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
                            <td><strong>{r.id} 层</strong></td>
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
                试着在 S1 中把“地方时”拖到午夜：D 层彻底消失，E 层几乎熄灭；唯独 F2 层高度太高、中性气体极稀薄，电子找不到离子复合，靠“存货”撑过整夜。再拖动“太阳活动”滑块：太阳黑子十一年一个周期，短波的“好年景”也随之涨落。
              </p>
            </div>

            <MisconceptionCard item={CH11_MISCONCEPTIONS.M1} onTryPreset={dispatchSandboxPreset} />
            <MicroCheckGroup
              section="11.1"
              checks={checks111}
              completedIds={completedChecksMap}
              onComplete={handleCheckComplete}
            />
          </section>

          {/* ==============================================================
              11.2 等离子体频率、折射率色散与全反射
          ============================================================== */}
          <section id="s11-2" className="sec">
            <div className="sec-h">
              <span className="sec-num" data-l="mirror">11.2</span>
              <div>
                <h2>等离子体频率、折射率色散与全反射临界条件</h2>
                <div className="sec-meta">
                  <span>主线① 镜子</span> · <span>LO2</span> · <span>推导 D2 · 虚拟测高仪 S2 · 预测 G1</span>
                </div>
              </div>
            </div>

            <div className="prose">
              <p>
                电磁波进入电离层后，交变电场驱动自由电子做受迫简谐振动。忽略碰撞与地磁场时，惯性滞后使自由电子电流与介质位移电流恰好反相，从而将等效相对介电常数从 <Formula tex="1" /> 向下拉低，得到等离子体色散关系 <Formula tex="n = \sqrt{1 - f_p^2 / f^2} < 1" />，其中等离子体频率 <Formula tex="f_p = 8.98\sqrt{N_e}\ \mathrm{Hz}" />（<Formula tex="N_e" /> 单位为 <Formula tex="\mathrm{m^{-3}}" />）。工作频率越低，电子受迫振幅越大、折射率下降越显著；当电波向上进入电子密度更高的区域、遇到 <Formula tex="f_p(h) = f" /> 时，折射率降为零，波数变为纯虚数（凋落波），电磁波无法继续穿透而发生全反射。
              </p>

              <div className="insight" style={{ borderLeftColor: 'var(--c-phase)' }}>
                <strong>相速、群速与虚高发散（核心物理辨析）：</strong>单频等幅正弦波的等相位面推进速度称为<strong>相速</strong> <Formula tex="v_p = \omega/k = c/n" />；携载信息的调制脉冲包络前进的速度称为<strong>群速</strong> <Formula tex="v_g = \mathrm{d}\omega/\mathrm{d}k = cn" />。在电离层中 <Formula tex="n < 1" />，因此 <Formula tex="v_p > c" /> 而 <Formula tex="v_g < c" />，二者恒满足 <Formula tex="v_p v_g = c^2" />。相速超过光速并不违背狭义相对论，因为纯单频波不携带任何新信息，真正传输能量与信息、并被测高仪计时器记录的始终是小于光速的<strong>群速</strong>。当探测频率 <Formula tex="f" /> 逼近某层峰值临界频率 <Formula tex="f_o" /> 时，波包在接近反射点处经历极小的 <Formula tex="n \to 0" />，群速 <Formula tex="v_g = cn" /> 急剧减慢甚至近乎停滞，往返时延大幅拉长——按真空光速折算的<strong>虚高</strong> <Formula tex="h' = \frac{1}{2}c\tau_g" /> 便在电离图上急剧上翘发散，远高于真实反射高度。
              </div>
            </div>

            <DerivationTheater
              spec={CH11_DERIVATIONS.D2}
              onSyncSandbox={dispatchSandboxPreset}
              onCheckpointPass={markDerivCompleted}
            />

            <div className="wide">
              <S2DispersionIonosonde
                globalLayers={effectiveProfile.layers}
                globalChiDeg={effectiveProfile.chiDeg}
                externalPreset={s2Preset}
                onGate1Pass={handleGate1Pass}
              />
            </div>

            <GateCard
              id="G1"
              title="找到未知电离层的临界频率"
              task="在上方 S2 中切至「预测 G1 未知层」模式，点击「扫频」观察电离图迹线何时陡然上翘并消失，读出临界频率 foF2 并反算峰值电子密度 Nm（±0.2 MHz 且 ±6%）。"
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
                  setS2Preset({ seq: Date.now(), profileMode: 'unknown', freqMhz: 4.0 });
                  scrollToEl('sandbox-S2');
                },
              }}
            />

            <MisconceptionCard item={CH11_MISCONCEPTIONS.M2} onTryPreset={dispatchSandboxPreset} />
            <MisconceptionCard item={CH11_MISCONCEPTIONS.M3} onTryPreset={dispatchSandboxPreset} />
            <MicroCheckGroup
              section="11.2"
              checks={checks112}
              completedIds={completedChecksMap}
              onComplete={handleCheckComplete}
            />
          </section>

          {/* ==============================================================
              11.3 临界频率、MUF、LUF 与寂静区
          ============================================================== */}
          <section id="s11-3" className="sec">
            <div className="sec-h">
              <span className="sec-num" data-l="hop">11.3</span>
              <div>
                <h2>临界频率、最大可用频率（MUF）、最低可用频率（LUF）与寂静区</h2>
                <div className="sec-meta">
                  <span>主线② 跳传</span> · <span>LO3 · LO4</span> · <span>推导 D3 & D4 · 射线追踪 S3 · 选频台 S4 · 预测 G2 & G3</span>
                  <span className="tag-badge geom">↩ 10.1 折射率与射线弯曲</span>
                </div>
              </div>
            </div>

            <div className="prose">
              <p>
                垂直打上去，超过临界频率就穿透了。可远距离通信不是垂直打——是斜着打向远方。
                <span className="tag-badge geom" style={{ marginLeft: 6, verticalAlign: 'middle' }}>↩ 10.1 同一条斯涅尔定律</span>
                对流层里折射率只差万分之几，射线微微弯一点；到了电离层，折射率可以从 1 一路降到 0，斜入射射线只要遇到 <Formula tex="n = \sin\phi_0" /> 就会平稳折返——于是斜着打能用的最高频率抬高了 <Formula tex="\sec\phi_0" /> 倍。在短波发射台与天波超视距雷达（OTHR）阵地，工程上广泛采用由拉线高塔架设于地面高度 <Formula tex="h" /> 处的<strong>水平极化振子/菱形线阵</strong>：借助大地镜像干涉，主瓣<strong>起飞仰角</strong>近似满足 <Formula tex="\sin\Delta \approx \lambda/(4h)" />；架高越高、仰角越低，单跳跨距就越远（可达 <span className="num">1000–3500 km</span>），能够跨越地平线直达远洋舰船与远程航空器，但发射点周围地波衰减殆尽、首跳天波尚未落地的环状地带便形成了经典的<strong>寂静区（Skip Zone）</strong>。
              </p>
            </div>

            <div className="wide">
              <AntennaShowcasePlate antennaId="prop-skywave-hf" />
            </div>

            <div className="wide">
              <S3RayTraceSandbox
                globalLayers={effectiveProfile.layers}
                globalChiDeg={effectiveProfile.chiDeg}
                externalPreset={s3Preset}
                onGate2Update={setG2Live}
              />
            </div>

            <DerivationTheater
              spec={CH11_DERIVATIONS.D3}
              onSyncSandbox={dispatchSandboxPreset}
              onCheckpointPass={markDerivCompleted}
            />

            <GateCard
              id="G2"
              title="把信号送到 2000 km（尽量高频）"
              task="在上方 S3（单层查普曼剖面，目标 2000 km）中调整工作频率与探针射线仰角，使真实 RK4 射线落在 2000 ± 30 km 处，且频率 ≥ 20.0 MHz（RK4 追踪上限约 22.3 MHz）。"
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
              hintText="把频率调到 20–22 MHz，再微调探针仰角至约 12°–17°，让蓝色探针落到 2000 km 目标旗杆旁。"
              passMessage="工程上从不贴着 MUF 用——电离层随时起伏，稍微一跌就会瞬间穿透断线。取月中值 MUF 的 85%，称为最佳工作频率 FOT。"
              extraAction={{
                label: '切到 21 MHz / 14° 参考点',
                onClick: () => {
                  setS3Preset({ seq: Date.now(), freqMhz: 21.0, probeElevDeg: 14, targetKm: 2000 });
                  scrollToEl('sandbox-S3');
                },
              }}
            />

            <div className="prose">
              <p>
                既然贴着 MUF 有穿透风险，那为什么不干脆一直用很低的频率？答案藏在 60–90 千米的 D 层：那里空气尚稠，晃动的电子频繁撞上中性分子，把电磁能量变成热。碰撞吸收大致与 <Formula tex="1/f^2" /> 成反比——频率越低，白天穿过 D 层掉得越惨。
              </p>
            </div>

            <DerivationTheater
              spec={CH11_DERIVATIONS.D4}
              onSyncSandbox={dispatchSandboxPreset}
              onCheckpointPass={markDerivCompleted}
            />

            <div className="wide">
              <S4MufLufWindow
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

            <GateCard
              id="G3"
              title="为 2000 km 链路排一张昼夜频率表"
              task="在上方 S4 底部的「预测 G3」面板中，从 5、7、10、14、18、21 MHz 六个频点中，为 12 时、18 时、0 时、5 时各选一个：落在 [LUF, MUF] 内，且尽量贴近但不超过 FOT。"
              passed={progress.passedGates.includes('G3')}
              statusChips={[
                { label: '12:00 / 18:00 白天高频', ok: progress.passedGates.includes('G3') },
                { label: '00:00 / 05:00 夜间切低', ok: progress.passedGates.includes('G3') },
              ]}
              hintText="在示意昼夜模型下，四个时刻的 FOT 依次约 20.4、17.3、9.8、10.2 MHz；白高夜低是铁律。"
              passMessage="通过！白天 MUF 高、D 层吸收强，选 18 / 14 MHz；入夜后 F2 层变薄、D 层消失，必须及时切低到 7 / 10 MHz。"
              extraAction={{
                label: '回到 S4 频率表',
                onClick: () => scrollToEl('sandbox-S4'),
              }}
            />

            <div className="prose">
              <div className="insight" style={{ borderLeftColor: 'var(--c-beam)' }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                  <span className="tag-badge beam">↩ 9.5 地表面波</span>
                  <span className="tag-badge geom">↩ 4.2 天线架高与仰角波瓣</span>
                </div>
                <p style={{ margin: '0 0 8px' }}>
                  <strong>回到开篇第一问：</strong>白天 1 MHz 中波在 D 层损失高达两百多分贝，天波彻底哑火，收音机只收到几十千米内的地表面波（↩ 9.5）；入夜后 D 层熄灭，天波经 E/F 层折返，千里之外的电台立刻涌入收音机。
                </p>
                <p style={{ margin: 0 }}>
                  <strong>天线仰角匹配（↩ 4.2）：</strong>水平半波振子架多高，决定了主瓣指向什么仰角。2000 km 跳传需要约 12° 的低仰角，天线必须架高到约 <strong>1.22λ</strong>（14 MHz 时约 26 m）；而 300 km 内的近垂直入射天波（NVIS）应急通信恰恰相反，要把天线低架在 <strong>0.1–0.25λ</strong> 让波束朝天打！
                </p>
              </div>
            </div>

            <MisconceptionCard item={CH11_MISCONCEPTIONS.M4} onTryPreset={dispatchSandboxPreset} />
            <MisconceptionCard item={CH11_MISCONCEPTIONS.M5} onTryPreset={dispatchSandboxPreset} />
            <MisconceptionCard item={CH11_MISCONCEPTIONS.M6} onTryPreset={dispatchSandboxPreset} />
            <MicroCheckGroup
              section="11.3"
              checks={checks113}
              completedIds={completedChecksMap}
              onComplete={handleCheckComplete}
            />
          </section>

          {/* ==============================================================
              11.4 地磁场与法拉第旋转
          ============================================================== */}
          <section id="s11-4" className="sec">
            <div className="sec-h">
              <span className="sec-num" data-l="through">11.4</span>
              <div>
                <h2>地磁场与法拉第旋转：为什么卫星线极化波会“转着圈”到达地面？</h2>
                <div className="sec-meta">
                  <span>主线③ 穿透</span> · <span>LO5</span> · <span>推导 D5 · 极化演化器 S5</span>
                  <span className="tag-badge">↩ 3.3 圆极化分解与极化失配</span>
                </div>
              </div>
            </div>

            <div className="prose">
              <p>
                到这里，我们一直忽略了一件事：电离层泡在地球磁场里。电子被电场推着晃动的同时，还被洛伦兹力拽着绕磁力线打转（电子回旋频率 <Formula tex="f_H \approx 1.40\text{ MHz}" />）。回想第 3 章的老朋友：
                <span className="tag-badge" style={{ marginLeft: 6, verticalAlign: 'middle' }}>↩ 3.3 线极化 = 左旋圆 + 右旋圆</span>
                。两个旋向相反的圆极化分量在磁化等离子体里感受到不同的折射率，一路累积出相位差——重新合回线极化时，极化面就一路转着圈到达地面。
              </p>
            </div>

            <DerivationTheater
              spec={CH11_DERIVATIONS.D5}
              onSyncSandbox={dispatchSandboxPreset}
              onCheckpointPass={markDerivCompleted}
            />

            <div className="wide">
              <S5FaradayViewer
                globalLayers={effectiveProfile.layers}
                globalChiDeg={effectiveProfile.chiDeg}
                externalPreset={s5Preset}
                onWriteBudget={handleWriteBudget}
              />
            </div>

            <div className="prose">
              <p>
                在 <Formula tex="\mathrm{TEC}=50\text{ TECU}, B_L=40\ \mu\text{T}" /> 下，不同频段的法拉第旋转角横跨四个数量级：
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
                <strong>双折射分裂：</strong>有了地磁场，垂直探测的电离图也会分裂出寻常波（O 波）和非常波（X 波）两条迹线，临界频率相差约 <Formula tex="f_H/2 \approx 0.70\text{ MHz}" />（可以在 S2 中打开“地磁场 O/X 分裂”开关直接看到）。
              </p>
              <div className="insight" style={{ borderLeftColor: 'var(--c-efield)' }}>
                <span className="tag-badge" style={{ marginRight: 8 }}>↩ 10.3 雨致去极化</span>
                雨滴导致的去极化是频率越高越严重，法拉第旋转恰恰相反——按 <Formula tex="1/f^2" /> 随频率升高迅速减弱。两者在 C 波段（约 4–6 GHz）附近“交班”：以下看电离层，以上看雨滴。
              </div>
            </div>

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
            <div className="sec-h">
              <span className="sec-num" data-l="through">11.5</span>
              <div>
                <h2>电离层色散、闪烁与卫星导航（GNSS）双频无电离层组合校正</h2>
                <div className="sec-meta">
                  <span>主线③ 穿透</span> · <span>LO6 · LO7</span> · <span>推导 D6 · GNSS 校正台 S6 · 相位屏 S7</span>
                  <span className="tag-badge">↩ 11.2 群速小于 c，相速大于 c</span>
                </div>
              </div>
            </div>

            <div className="prose">
              <p>
                卫星导航定位量的是信号从卫星到接收机走了多久。对于 1575.42 MHz 的 L1 信号，电离层几乎透明——折射率只比 1 小十万分之几。可信号要走过几百千米厚的电子海洋，群速慢下的那一点点累积起来，足以让伪距凭空多出 <strong>8 到 20 多米</strong>；而载波相位却以相速“提前”了同样大小的距离。
              </p>
            </div>

            <DerivationTheater
              spec={CH11_DERIVATIONS.D6}
              onSyncSandbox={dispatchSandboxPreset}
              onCheckpointPass={markDerivCompleted}
            />

            <div className="wide">
              <S6GnssDualFreq globalVtecTecu={globalVtecTecu} externalPreset={s6Preset} />
            </div>

            {/* Engineering Case E5: BeiDou-3 B1C + B2a Dual-Frequency Ionosphere-Free Combination */}
            <div className="wide">
              <EngineeringCaseCard
                spec={ENGINEERING_CASES.E5}
                onApplyPreset={handleApplyE5}
              />
            </div>

            <div className="prose">
              <div className="insight" style={{ borderLeftColor: 'var(--c-geom)' }}>
                <strong>单频用户怎么办？</strong>如果手里只有单频接收机，无法做无电离层组合，就只能用导航电文里播发的经验模型（如 Klobuchar 模型）粗略改正——大约只能消掉一半误差；或者接收星基增强系统（SBAS）实时播发的电离层格网改正数。
              </div>
              <p>
                然而，即使升级到双频接收机，也还有一类电离层现象是线性组合消不掉的——<strong>电离层闪烁</strong>。电离层中尺度从几十米到数千米的电子密度不规则体，像一块凹凸不平的毛玻璃，让穿过的波前相位随机起伏，传播到地面后经菲涅耳衍射互相干涉，引起信号幅度与相位的剧烈抖动。它在赤道两侧（日落后）与高纬极区最剧烈，随频率升高而减弱（幅度闪烁大致按 <Formula tex="f^{-1.5}" />），强闪烁可直接导致导航接收机失锁。
              </p>
            </div>

            <div className="wide">
              <S7Scintillation />
            </div>

            <MisconceptionCard item={CH11_MISCONCEPTIONS.M8} onTryPreset={dispatchSandboxPreset} />
            <MisconceptionCard item={CH11_MISCONCEPTIONS.M9} onTryPreset={dispatchSandboxPreset} />
            <MicroCheckGroup
              section="11.5"
              checks={checks115}
              completedIds={completedChecksMap}
              onComplete={handleCheckComplete}
            />
          </section>

          {/* ==============================================================
              11.W 综合设计实验：和天空打交道
          ============================================================== */}
          <section id="s11-w" className="sec">
            <div className="sec-h">
              <span className="sec-num" data-l="hop">11.W</span>
              <div>
                <h2>综合设计实验：和天空打交道</h2>
                <div className="sec-meta">
                  <span>综合 Capstone</span> · <span>LO8</span> · <span>6 节点决策画布 · W1–W3 · 达标设计任务 C1–C4</span>
                </div>
              </div>
            </div>

            <div className="prose">
              <p>
                先通过下方六个极限情形探究问题联动各仿真实验，再在 6 节点决策画布中为三条真实链路（2000 km 远距短波、300 km 山区 NVIS 应急、435 MHz 低轨立方星 + 星载导航）制定电离层频率与极化计划，并完成 C1–C4 四道实时自动判分工程练习。
              </p>
            </div>

            <WhatIfStrip items={CH11_WHATIFS} onApply={dispatchSandboxPreset} />

            <div className="wide" style={{ marginTop: 18 }}>
              <Ch11Workshop onWriteBudget={handleWriteBudget} />
            </div>
          </section>

          {/* ==============================================================
              11.R 本章回顾与知识图谱
          ============================================================== */}
          <section id="s11-r" className="sec">
            <div className="sec-h">
              <span className="sec-num" data-l="through">11.R</span>
              <div>
                <h2>本章回顾：一层天空，三种身份</h2>
                <div className="sec-meta">
                  <span>三主线汇总 · 24h 昼夜总图 · 29 节点知识图谱 · A1–A8 · SRS-01~10</span>
                </div>
              </div>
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
