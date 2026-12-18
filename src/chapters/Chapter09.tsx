import { ChapterQuestionMap } from '../publication/ChapterQuestionMap.tsx';
import { FresnelWavefront } from './ch09/FresnelWavefront.tsx';
import { DerivationNotes } from './ch09/DerivationNotes.tsx';
import { DesignProvider, useDesignNavigation } from './ch09/SharedDesign.tsx';
import { WalkProvider, StreetOpening, PhaseQuestion, WalkReview, RouteQuestion } from './ch09/StreetWalk.tsx';
import './ch09/reading.css';
import './ch09/derivationNotes.css';
import './ch09/fresnelWavefront.css';
import './ch09/sharedDesign.css';
import '../components/ch09/S4GroundReflection.css';
import { scrollToChapterTarget as scrollToEl } from './scrollToChapterTarget.ts';
import { ChapterExperiment } from '../components/lesson/discovery/Discovery.tsx';
import { InquiryLesson } from '../components/lesson/InquiryLesson.tsx';
import { ChapterOpening } from '../publication/ChapterOpening.tsx';
import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Cpu, Layers, Moon, Sun, X } from 'lucide-react';
import {
  GROUND_PRESETS,
  breakpointM,
  crossoverM,
  earthBulgeM,
  epsC,
  evaluateGroundWave,
  evaluateProfile,
  evaluateTwoRay,
  fresnelRadiusFromFreqKm,
  gammaH,
  gammaV,
  groundCMag,
  groundCPhaseDeg,
  keFromGradient,
  knifeEdgeItuDb,
  knifeEdgeLossDb,
  losDistanceKm,
  nuFromFreqKm,
  propFsplDb,
  pseudoBrewster,
} from '../kernel/propGround/index.ts';
import {
  CH09_DERIVATIONS,
  CH09_LANES,
  CH09_MICRO_CHECKS,
  CH09_MISCONCEPTIONS,
  CH09_WHAT_IF,
  type Ch09LaneId,
} from '../data/ch09Data.ts';
import { Formula } from '../components/Formula.tsx';
import { MathProse } from '../components/RichText.tsx';
import { AntennaShowcasePlate } from '../components/AntennaShowcasePlate.tsx';
import { DerivationTheater } from '../components/DerivationTheater.tsx';
import { GateCard, MicroCheckGroup, MisconceptionCard, WhatIfStrip } from '../components/PedagogyCards.tsx';
import {
  INITIAL_GROUND_SLOT,
  LinkBudgetDrawer,
  type GroundBudgetSlot,
} from '../components/ch09/LinkBudgetWaterfall.tsx';
import {
  clearLinkBudgetSlot,
  loadGlobalLinkBudget,
  publishLinkBudgetSlot,
} from '../utils/globalLinkBudgetBus.ts';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import { S1MechanismPanorama } from '../components/ch09/S1MechanismPanorama.tsx';
import { S2CurvatureHorizon, type S2ExternalPreset } from '../components/ch09/S2CurvatureHorizon.tsx';
import { S3FresnelProfile, type S3ExternalPreset } from '../components/ch09/S3FresnelProfile.tsx';
import { S4GroundReflection, type S4ExternalPreset } from '../components/ch09/S4GroundReflection.tsx';
import { S5TwoRayCliff, type S5ExternalPreset } from '../components/ch09/S5TwoRayCliff.tsx';
import { S6KnifeEdgeCornu, type S6ExternalPreset } from '../components/ch09/S6KnifeEdgeCornu.tsx';
import { S7GroundWave, type S7ExternalPreset } from '../components/ch09/S7GroundWave.tsx';
import { Ch09Workshop } from '../components/ch09/Ch09Workshop.tsx';
import { Ch09KnowledgeGraph } from '../components/ch09/Ch09KnowledgeGraph.tsx';
import type { GroundPresetId } from '../kernel/propGround/groundrefl.ts';
import type { TerrainPresetId } from '../kernel/propGround/profile.ts';

const STORAGE_KEY = 'em_ch09_progress_v1';

const CH09_SECTIONS: Array<{ id: string; num: string; title: string; lane: Ch09LaneId }> = [
  { id: 's9-0', num: '9.0', title: '同一部手机，沿街走三米', lane: 'clear' },
  { id: 's9-1', num: '9.1', title: '电波传播机制概览', lane: 'clear' },
  { id: 's9-2', num: '9.2', title: '自由空间损耗、几何视距与等效地球半径', lane: 'clear' },
  { id: 's9-3', num: '9.3', title: '第一菲涅耳区与余隙判据', lane: 'clear' },
  { id: 's9-4', num: '9.4', title: '地面反射、布儒斯特角与双径干涉', lane: 'bounce' },
  { id: 's9-5', num: '9.5', title: '刃形绕射与山后接收', lane: 'bend' },
  { id: 'surface-wave', num: '9.6', title: '地表面波与中波广播', lane: 'bend' },
  { id: 's9-w', num: '9.7', title: '近地链路综合设计实验（9.W）', lane: 'clear' },
  { id: 's9-r', num: '9.8', title: '本章回顾与知识图谱', lane: 'bend' },
];

function useGateChecks(id: 'G1' | 'G2' | 'G3', mark: (gate: 'G1' | 'G2' | 'G3') => void) {
  const [checks, setChecks] = useState<boolean[]>([]);
  const update = useCallback((next: boolean[]) => {
    setChecks(old => old.length === next.length && next.every((ok, i) => ok === old[i]) ? old : next);
    if (next.every(Boolean)) mark(id);
  }, [id, mark]);
  return { checks, update, passed: checks.length > 0 && checks.every(Boolean) };
}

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
          parsed.challengeScores && typeof parsed.challengeScores === 'object' ? parsed.challengeScores : {},
      };
    }
  } catch {
    // ignore storage errors
  }
  return { completedChecks: [], passedDerivs: [], passedGates: [], challengeScores: {} };
}

interface Chapter09Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectChapter: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
}

export function Chapter09(props: Chapter09Props) {
  return (
    <DesignProvider>
      <WalkProvider>
        <GroundChapter {...props} />
      </WalkProvider>
    </DesignProvider>
  );
}

const slotKey = 'em_ch09_ground_receipt_v1';
function GroundChapter({ theme, onToggleTheme, onSelectChapter }: Chapter09Props) {
  const { openRoute } = useDesignNavigation();
  const [progress, setProgress] = useState<SavedProgress>(() => loadProgress());
  const [activeSec, setActiveSec] = useState<string>('s9-0');
  const [kernelOpen, setKernelOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budgetSlot, setBudgetSlot] = useState<GroundBudgetSlot>(() => {
    const saved = loadGlobalLinkBudget().ground;
    if (!saved) return INITIAL_GROUND_SLOT;
    try {
      const record = JSON.parse(localStorage.getItem(slotKey) || 'null');
      if (
        record?.updatedAt === saved.updatedAt &&
        record?.slot?.deltaDb === saved.deltaDb &&
        saved.source === 'ch09.' + record.slot.sourceSandbox &&
        Number.isFinite(record.slot.fsplDb)
      )
        return record.slot;
    } catch {
      /* Without a matching local receipt, show only the bus record. */
    }
    const sb = saved.source.startsWith('ch09.')
      ? (saved.source.slice(5) as GroundBudgetSlot['sourceSandbox'])
      : null;
    return {
      ...INITIAL_GROUND_SLOT,
      deltaDb: saved.deltaDb,
      label: saved.label,
      modelName: saved.label,
      sourceSandbox: sb === 'S3' || sb === 'S5' || sb === 'S6' || sb === 'W' ? sb : null,
      snapshotSummary: saved.summary || '已从跨章总线恢复',
    };
  });

  // External preset channels for S2..S7
  const [s2Preset, setS2Preset] = useState<S2ExternalPreset | null>(null);
  const [s3Preset, setS3Preset] = useState<S3ExternalPreset | null>(null);
  const [s4Preset, setS4Preset] = useState<S4ExternalPreset | null>(null);
  const [s5Preset, setS5Preset] = useState<S5ExternalPreset | null>(null);
  const [s6Preset, setS6Preset] = useState<S6ExternalPreset | null>(null);
  const [s7Preset, setS7Preset] = useState<S7ExternalPreset | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage errors
    }
  }, [progress]);

  // Section observer
  useEffect(() => {
    const els = CH09_SECTIONS.map((s) => document.getElementById(s.id)).filter(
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
      { rootMargin: '-18% 0px -62% 0px', threshold: 0 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const markGatePassed = useCallback((gateId: 'G1' | 'G2' | 'G3') => {
    setProgress((prev) =>
      prev.passedGates.includes(gateId) ? prev : { ...prev, passedGates: [...prev.passedGates, gateId] },
    );
  }, []);

  const gate1 = useGateChecks('G1', markGatePassed);
  const gate2 = useGateChecks('G2', markGatePassed);
  const gate3 = useGateChecks('G3', markGatePassed);

  const handleCheckComplete = useCallback((id: string, ok: boolean) => {
    if (!ok) return;
    setProgress((prev) =>
      prev.completedChecks.includes(id) ? prev : { ...prev, completedChecks: [...prev.completedChecks, id] },
    );
  }, []);

  const completedMap = useMemo(
    () => Object.fromEntries(progress.completedChecks.map((id) => [id, true])),
    [progress.completedChecks],
  );

  const handleDerivDone = useCallback((id: string) => {
    setProgress((prev) =>
      prev.passedDerivs.includes(id) ? prev : { ...prev, passedDerivs: [...prev.passedDerivs, id] },
    );
  }, []);

  const handleChallengeScore = useCallback((challengeId: string, score: number) => {
    setProgress((prev) => ({
      ...prev,
      challengeScores: {
        ...prev.challengeScores,
        [challengeId]: Math.max(prev.challengeScores[challengeId] ?? 0, score),
      },
    }));
  }, []);

  // Unified preset dispatcher for DerivationTheater, MisconceptionCard, WhatIfStrip, and Waterfall back-jump
  const dispatchSandboxPreset = useCallback(
    (sandbox: string, preset?: Record<string, unknown>, shouldScroll = true) => {
      const nonce = Date.now();
      const p = preset ?? {};

      if (sandbox === 'S2') {
        setS2Preset({
          view: p.view === 'true_earth' || p.view === 'equivalent_earth' ? p.view : undefined,
          ke: typeof p.ke === 'number' ? p.ke : p.refraction === false ? 1 : undefined,
          ht: typeof p.ht === 'number' ? p.ht : undefined,
          hr: typeof p.hr === 'number' ? p.hr : undefined,
          dKm: typeof p.dKm === 'number' ? p.dKm : undefined,
          freqGhz: typeof p.freqGhz === 'number' ? p.freqGhz : undefined,
          nonce,
        });
        if (shouldScroll) scrollToEl('ch09-s2');
      } else if (sandbox === 'S3') {
        setS3Preset({
          preset: typeof p.preset === 'string' ? (p.preset as TerrainPresetId) : undefined,
          freqGhz: typeof p.freqGhz === 'number' ? p.freqGhz : undefined,
          dKm: typeof p.dKm === 'number' ? p.dKm : undefined,
          h1: typeof p.h1 === 'number' ? p.h1 : undefined,
          h2: typeof p.h2 === 'number' ? p.h2 : undefined,
          ke: typeof p.ke === 'number' ? p.ke : undefined,
          diffractionModel: p.diffractionModel as S3ExternalPreset['diffractionModel'],
          customPts: Array.isArray(p.customPts) ? p.customPts : undefined,
          criterionFrac: typeof p.criterionFrac === 'number' ? p.criterionFrac : undefined,
          nonce,
        });
        if (shouldScroll) scrollToEl('ch09-s3');
      } else if (sandbox === 'S4') {
        setS4Preset({
          pol: p.pol === 'v' || p.pol === 'h' ? p.pol : undefined,
          groundId: typeof p.ground === 'string' ? (p.ground as GroundPresetId) : undefined,
          freqMhz: typeof p.freqMhz === 'number' ? p.freqMhz : undefined,
          psiDeg: typeof p.psiDeg === 'number' ? p.psiDeg : undefined,
          sigmaHM: typeof p.sigmaHM === 'number' ? p.sigmaHM : undefined,
          nonce,
        });
        if (shouldScroll) scrollToEl('ch09-s4');
      } else if (sandbox === 'S5') {
        setS5Preset({
          freqMhz: typeof p.freqMhz === 'number' ? p.freqMhz : undefined,
          ht: typeof p.ht === 'number' ? p.ht : undefined,
          hr: typeof p.hr === 'number' ? p.hr : undefined,
          dM: typeof p.dM === 'number' ? p.dM : undefined,
          groundId:
            typeof p.groundId === 'string'
              ? (p.groundId as GroundPresetId)
              : typeof p.ground === 'string'
                ? (p.ground as GroundPresetId)
                : undefined,
          pol: p.pol === 'h' || p.pol === 'v' ? p.pol : undefined,
          sigmaHM: typeof p.sigmaHM === 'number' ? p.sigmaHM : undefined,
          reflection: typeof p.reflection === 'boolean' ? p.reflection : undefined,
          suburban: p.suburban === true,
          sphericalCorrection: p.sphericalCorrection === true,
          epsR: typeof p.epsR === 'number' ? p.epsR : undefined,
          sigma: typeof p.sigma === 'number' ? p.sigma : undefined,
          scanMode:
            p.scanMode === 'street'
              ? 'street'
              : p.scanMode === 'height' || p.mode === 'height'
                ? 'height'
                : p.scanMode === 'distance' || p.mode === 'distance'
                  ? 'distance'
                  : undefined,
          nonce,
        });
        if (shouldScroll) scrollToEl('ch09-s5');
      } else if (sandbox === 'S6') {
        setS6Preset({
          freqGhz:
            typeof p.freqGhz === 'number'
              ? p.freqGhz
              : typeof p.freqMhz === 'number'
                ? p.freqMhz / 1000
                : undefined,
          d1Km: typeof p.d1Km === 'number' ? p.d1Km : undefined,
          d2Km: typeof p.d2Km === 'number' ? p.d2Km : undefined,
          hExcM: typeof p.hExcM === 'number' ? p.hExcM : typeof p.hM === 'number' ? p.hM : undefined,
          nonce,
        });
        if (shouldScroll) scrollToEl('ch09-s6');
      } else if (sandbox === 'S7') {
        setS7Preset({
          freqMhz: typeof p.freqMhz === 'number' ? p.freqMhz : undefined,
          groundId: typeof p.ground === 'string' ? (p.ground as GroundPresetId) : undefined,
          pKw: typeof p.pKw === 'number' ? p.pKw : undefined,
          dKm: typeof p.dKm === 'number' ? p.dKm : undefined,
          pol: p.pol === 'h' || p.pol === 'v' ? p.pol : undefined,
          nonce,
        });
        if (shouldScroll) scrollToEl('ch09-s7');
      } else if (sandbox === 'W') {
        if (shouldScroll) scrollToEl('ch09-w');
      }
    },
    [],
  );

  const handleWriteBudget = useCallback((slot: GroundBudgetSlot) => {
    setBudgetSlot(slot);
    setBudgetOpen(true);
    if (slot.deltaDb !== null) {
      const updatedAt = new Date().toISOString();
      try {
        localStorage.setItem(slotKey, JSON.stringify({ updatedAt, slot }));
      } catch {
        /* session only */
      }
      publishLinkBudgetSlot('ground', {
        deltaDb: slot.deltaDb,
        label: slot.label,
        source: slot.sourceSandbox ? `ch09.${slot.sourceSandbox}` : 'ch09',
        summary: slot.snapshotSummary,
        updatedAt,
      });
    }
  }, []);

  const handleResetBudget = useCallback(() => {
    setBudgetSlot(INITIAL_GROUND_SLOT);
    clearLinkBudgetSlot('ground');
    try {
      localStorage.removeItem(slotKey);
    } catch {
      /* session only */
    }
  }, []);

  const handleJumpBudgetSource = useCallback(
    (slot: GroundBudgetSlot) => {
      setBudgetOpen(false);
      if (slot.sourceSandbox === 'W') {
        openRoute(slot.snapshotParams?.route, slot.snapshotParams?.draft);
      } else if (slot.sourceSandbox && !slot.snapshotParams) {
        scrollToEl('ch09-' + slot.sourceSandbox.toLowerCase());
      } else if (slot.sourceSandbox) {
        dispatchSandboxPreset(slot.sourceSandbox, slot.snapshotParams);
      } else if (slot.sourceAnchor) {
        scrollToEl(slot.sourceAnchor);
      }
    },
    [dispatchSandboxPreset, openRoute],
  );

  // Live Golden Verification Snapshot for Kernel Peek Drawer (G-01 ~ G-12), computed lazily when drawer opens
  const goldenBenchmarks = useMemo(() => {
    if (!kernelOpen) return [];
    const ecAvg1G = epsC(GROUND_PRESETS.average.epsR, GROUND_PRESETS.average.sigma, 1e9);
    const brewAvg = pseudoBrewster(ecAvg1G);
    const spine45 = evaluateProfile({
      preset: 'hill_mid_20m',
      dKm: 40,
      freqHz: 6e9,
      h1M: 45,
      h2M: 45,
      ke: 4 / 3,
    });
    const tr5km = evaluateTwoRay({
      dM: 5000,
      htM: 30,
      hrM: 1.5,
      freqHz: 900e6,
      groundId: 'ideal_grazing',
    });
    const gw50 = evaluateGroundWave({
      freqMhz: 1,
      epsR: GROUND_PRESETS.average.epsR,
      sigma: GROUND_PRESETS.average.sigma,
      pKw: 1,
      dKm: 50,
    });
    return [
      {
        id: 'G-01',
        name: 'FSPL (6 GHz, 40 km)',
        val: `${propFsplDb(6e9, 40000).toFixed(2)} dB`,
        ref: '140.05 dB',
      },
      {
        id: 'G-02',
        name: '标准大气 k_e (−39 N/km)',
        val: `${keFromGradient(-39).toFixed(3)}`,
        ref: '1.331 (≈4/3)',
      },
      {
        id: 'G-03',
        name: '无线电视距 (30 m / 1.5 m)',
        val: `${losDistanceKm(30, 1.5, 4 / 3).toFixed(2)} km`,
        ref: '27.64 km',
      },
      {
        id: 'G-04',
        name: '中点地球凸起 (40 km, 4/3)',
        val: `${earthBulgeM(20, 20, 4 / 3).toFixed(2)} m`,
        ref: '23.54 m',
      },
      {
        id: 'G-05',
        name: '中点 r₁ (6 GHz, 40 km)',
        val: `${fresnelRadiusFromFreqKm(6e9, 20, 20).toFixed(2)} m`,
        ref: '22.35 m',
      },
      {
        id: 'G-06',
        name: '贯穿链路 45 m 塔绕射损耗',
        val: `${spine45.diffLossDb.toFixed(2)} dB (0.065 r₁)`,
        ref: '5.22 dB',
      },
      {
        id: 'G-07',
        name: '中等地面伪布鲁斯特角 (1 GHz)',
        val: `${brewAvg.angleDeg.toFixed(2)}° (|Γ_v|=${brewAvg.minMag.toFixed(3)})`,
        ref: '14.48°',
      },
      {
        id: 'G-08',
        name: '掠射极限 Γ_h / Γ_v (0.1°)',
        val: `${groundCMag(gammaH((0.1 * Math.PI) / 180, ecAvg1G)).toFixed(3)} ∠ ${groundCPhaseDeg(gammaV((0.1 * Math.PI) / 180, ecAvg1G)).toFixed(1)}°`,
        ref: '→ −1 (180°)',
      },
      {
        id: 'G-09',
        name: '双径断点 / 穿越 (900 MHz)',
        val: `${breakpointM(30, 1.5, 900e6).toFixed(1)} m / ${crossoverM(30, 1.5, 900e6).toFixed(1)} m`,
        ref: '540.4 / 1621 m',
      },
      {
        id: 'G-10',
        name: '双径 5 km 远区损耗 (d⁴)',
        val: `${tr5km.pathLossDb.toFixed(2)} dB`,
        ref: '114.94 dB',
      },
      {
        id: 'G-11',
        name: '单刃形 ν=0 / ν=1 (ITU)',
        val: `${knifeEdgeLossDb(0).toFixed(2)} / ${knifeEdgeLossDb(1).toFixed(2)} dB (${knifeEdgeItuDb(1).toFixed(2)})`,
        ref: '6.02 / 13.86 dB',
      },
      {
        id: 'G-12',
        name: '1 MHz 50 km 中等地面地波',
        val: `${gw50.eMvPerM.toFixed(3)} mV/m (p=${gw50.p.toFixed(2)})`,
        ref: '0.755 mV/m',
      },
    ];
  }, [kernelOpen]);

  const checksBySec = (sec: string) => CH09_MICRO_CHECKS.filter((c) => c.section === sec);
  const budgetLit = budgetSlot.deltaDb !== null;
  const activeSecMeta = CH09_SECTIONS.find((s) => s.id === activeSec) ?? CH09_SECTIONS[0];
  const activeLine: Ch09LaneId = activeSecMeta.lane;
  const g1Passed = progress.passedGates.includes('G1');
  const g2Passed = progress.passedGates.includes('G2');
  const g3Passed = progress.passedGates.includes('G3');

  return (
    <MathProse>
      <div id="top" className="chapter-nine">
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

          <ChapterNavControl currentChapter={9} />

          <span className="where num">
            {activeSecMeta.num} {activeSecMeta.title}
          </span>
          <span className="sp" />

          <nav className="lines" aria-label="第 9 章三条主线">
            {CH09_LANES.map((lane) => (
              <span key={lane.id} className={activeLine === lane.id ? 'on' : ''} data-l={lane.id}>
                <i />
                {lane.label}
              </span>
            ))}
          </nav>

          <div className="capsule" title="迁移练习与随堂自测完成进度">
            <b>进度</b>
            练习 {progress.passedGates.length}/3 · 自测 {progress.completedChecks.length}/
            {CH09_MICRO_CHECKS.length}
          </div>

          <button
            type="button"
            className={`ibtn sm${budgetLit ? ' on' : ''}`}
            onClick={() => setBudgetOpen(true)}
            title="打开跨章链路预算瀑布图"
          >
            <Layers size={13} />
            {budgetLit
              ? `预算 ${budgetSlot.deltaDb! >= 0 ? '+' : ''}${budgetSlot.deltaDb!.toFixed(1)} dB`
              : '链路预算'}
          </button>

          <button
            type="button"
            className="ibtn sm"
            onClick={() => setKernelOpen(true)}
            title="查看第 9 章标准数值基准校验"
          >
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
        <nav className="rail" aria-label="第 9 章因果导轨">
          {CH09_SECTIONS.map((s) => {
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

        {/* ---------- Hero & §9.0 Opening ---------- */}
        <section className="hero-ch01" id="s9-0">
          <div className="hero-ch01-inner">
            <ChapterOpening chapter={9} />
            <StreetOpening />
            <p className="p9-bridge">
              第八章末，手机从电梯走到了街角。点“重新走”和 h₂₁，只让基站 ① 发导频，读手机 ② 的功率。从 A 到 B 再到 C，朝向没变，基站一直看得见，为什么却先变弱再变强？回到 B 点，关掉地面反射，记下前后两次读数。到
              9.4，我们会把两路电场分别画出来。真实街道还有楼墙、车辆和行人，本章先追踪几条能算清楚的路径。
            </p>
            <p className="p9-bridge">
              把街道拉长到山谷两侧的两座通信塔。试着转动下图，看山顶和两塔的连线之间还剩多少空隙。如果连线没有碰到山，电波就能畅通无阻吗？
            </p>
            <ChapterHeroStage stageId="ch09" />
            <ChapterQuestionMap chapter={9}
              practiced={{ '9.2': g1Passed, '9.3': g2Passed, '9.4': g3Passed, '9.6': progress.completedChecks.includes('MC-16') }} />
          </div>
        </section>

        {/* ---------- Main Editorial Column ---------- */}
        <main className="page">
          {/* §9.1 Propagation Mechanisms Overview */}
          <section className="sec" id="s9-1">
            <InquiryLesson id="9.1" />

            <p>
              只让第一根发射天线发一个脉冲，观察手机第 ②
              个端口。先把路差夸大到 30 m，让两次到达容易分辨。多走 30 m 的那一路约晚到 100
              ns。接收机的时间分辨率有限，两道痕迹可能叠在一起。
            </p>
            <p>
              把脉冲换成连续正弦波。迟到一整个周期，波峰仍对着波峰。迟到半个周期，波峰却对着波谷。要知道这一个端口最终读到什么，既要记录每条路径带来的场幅，也要把到达时的相位算进去。
            </p>
            <DerivationNotes id="D7" />
            <p className="p9-task">
              在 S1 找出街道 B 点的直达和反射两条路。换到“1 MHz · 50 km（中波）”，天线高度随之变为两端各 30 m。记下陆地场强，再点“海面”。两次都标着“主导”，场强也一样吗？
            </p>
            <S1MechanismPanorama />
            <RouteQuestion ask="回到脉冲实验。接收机只能分开间隔至少 150 ns 的两个脉冲。若路差为 30 m，记录上只有一个峰，说明什么？" answer={1} options={[
              ['肯定只有直达路径', '30 m 只带来约 100 ns 时差。两次到达仍可能挤在一个峰内。'],
              ['还不能排除第二条路', '时差小于分辨门限。试把路差增到 60 m，时差约 200 ns。两路都足够强时，才有机会分开。'],
              ['反射一定使两路相消', '无法分辨两个峰，只说明时差太小。判断相消还需要知道反射后的相位和幅度。'],
            ]}/>
            <p>
              在 1 kW 垂直极化的例子中，陆地约 0.755 mV/m，海面约 5.99 mV/m。两次都要先查地表面波，场强却相差近八倍。9.6 再追查地面的作用。现在只保留直达路，它能解释街上的起伏吗？
            </p>

            <MicroCheckGroup
              section="9.1"
              checks={checksBySec('9.1')}
              completedIds={completedMap}
              onComplete={handleCheckComplete}
            />
          </section>

          {/* §9.2 Free Space & Earth Curvature */}
          <section className="sec" id="s9-2">
            <InquiryLesson id="9.2" />

            <p>
              回到第三章。在自由空间中，同样的辐射功率摊在半径加倍的球面上，功率密度只剩四分之一。接收天线的有效面积不变时，接收功率也只剩四分之一。工程上把这项扩散及接收波长的影响合写成自由空间路径损耗。
            </p>
            <p>
              <Formula tex="L_{\rm fs}=32.45+20\log_{10}f_{\rm MHz}+20\log_{10}d_{\rm km}" />
              。固定发射功率和收发增益，距离加倍，损耗多约 6 dB。章首从 A 到 B，直达斜距仅从 33.12 m 增至 34.56
              m，单靠扩散只能解释约 0.37 dB 的变化。
            </p>
            <AntennaShowcasePlate antennaId="prop-los-hsr" />
            <p>
              沿图中的铁轨向远处看。即使沿线用高增益窄波束照射，地球曲面仍会逐渐挡住远处的列车。把接收机移到切点，几何上就能求出一座塔能看多远。两端都有塔时，把各自到地平线的距离相加。
            </p>
            <p>
              折射率 n 随高度变化会让射线弯曲。用折射度 <Formula tex="N=10^6(n-1)" /> 表示这种微小变化。为继续用直线作图，先把地球半径换成 <Formula tex="a_e=k_e a" />
              。取常用的 <Formula tex="k_e=4/3" /> 时，视距比不计折射时约长
              15.5%。这个数为什么会变，留到第十章。
            </p>

            <DerivationNotes id="D1">
              <DerivationTheater
                spec={CH09_DERIVATIONS.D1}
                onCheckpointPass={() => handleDerivDone('D1')}
                onSyncSandbox={dispatchSandboxPreset}
              />
            </DerivationNotes>

            <p className="p9-task">
              点“复位到 20 km”，保持发射端高 30 m、手机高 1.5 m。再点“只改到 30 km”。虚线标的中点还能越过地面，沿射线再向手机走，圆圈处还剩几米？
            </p>
            <S2CurvatureHorizon externalPreset={s2Preset} onGateG1={gate1.update} />
            <p>中点余隙还有 2.51 m，距发射端 23.07 km 处却已低于地面 1.33 m。30 km 超过了两端合计的 27.62 km 视距。切换“真实地球”和“等效地球”，最小余隙会变吗？再把标准大气改成几何条件，哪次才改变了射线与地面的相对弯曲？</p>

            <GateCard
              id="G1"
              title="60 km 跨海微波最低等高塔"
              task="在 S2 点“载入 G1 场景（60 km）”。保持标准大气与两塔等高，只调一个塔高滑块，找出刚好能通视的最低半米档。"
              passed={g1Passed}
              currentPassed={gate1.passed}
              statusChips={[
                { label: '目标路径 d = 60 km', ok: gate1.checks[0] },
                { label: '标准大气 kₑ = 4/3', ok: gate1.checks[1] },
                { label: '两端等高，恰为可通视的最低半米档', ok: gate1.checks[2] },
              ]}
              hintText="两塔等高，每座至少要看出去 30 km。先用切线构成的直角三角形反求高度，再试降半米。"
              passMessage="通过！标准大气下 60 km 无线电视距对应每侧 30 km，理论最低塔高约 53.0 m（而几何视距需要 70.6 m）。"
            />

            <RouteQuestion ask="塔刚好通视。现把两端增益都提高 3 dB，塔高、路径和大气保持不变，哪一项会改变？" answer={1} options={[
              ['无线电视距变长', '在 S2 固定塔高和折射度梯度。切点完全由几何决定，改变天线增益移不动切点。'],
              ['理想直达链路的功率余量增加', '固定发射机功率、频率与其他损耗，两端合计多出 6 dB。两塔之间留出的通道仍一样窄。'],
              ['中点余隙增加', '余隙比较视线与地表的高度。要抬高视线，试着给两座塔各加一米。'],
            ]}/>
            <MicroCheckGroup
              section="9.2"
              checks={checksBySec('9.2')}
              completedIds={completedMap}
              onComplete={handleCheckComplete}
            />
          </section>

          {/* §9.3 Fresnel Zones & Clearance */}
          <section className="sec" id="s9-3">
            <h2>
              <span className="num">9.3</span>　看得见对面的塔，还要留多宽的空间？
            </h2>
            <p>
              回到章首的山谷。两座 45 m 高的塔相隔 40 km，中点有一座 20 m
              的山。按标准等效地球计算，中点地表还要抬高约 23.54 m。视线从山顶上方 1.46 m 擦过。工作频率 6
              GHz，波长仅约 5 cm，已经让出了近 30 个波长，够不够？
            </p>
            <p>
              第六章把口径分成许多小块，算每块对远场的贡献。现在在两塔中间想象一张垂直的波前截面。把取样点从中心往下移，看经它到达接收端的路程多了多少。取样点移动的距离和波多走的路程相差很大。
            </p>
            <FresnelWavefront />
            <p>
              绕行多出半个波长时，这一点相对轴心的传播相位落后半周。将所有满足这一程差的位置连起来，便得到以收发两端为焦点的椭球面。它围住的空间是
              <strong>第一菲涅耳区</strong>。相邻半波带中程差恰好相差半波长的对应点，相位相反。
            </p>
            <DerivationNotes id="D2">
              <DerivationTheater
                spec={CH09_DERIVATIONS.D2}
                onCheckpointPass={() => handleDerivDone('D2')}
                onSyncSandbox={dispatchSandboxPreset}
              />
            </DerivationNotes>

            <p>
              中点的第一菲涅耳半径约 22.35 m，现有净空只占 6.5%。把常用的六成净空作为设计目标，需要留出约 13.41
              m。这个比例用于筛选方案，具体损耗还取决于障碍物形状和绕射模型。
            </p>
            <p className="p9-task">
              点“复位到 45 m 双塔”。先看山顶还差几米，猜两座塔是各补一半，还是各补足这个差值？保持等高联动，调左塔到刚好达标，再点“求最低等高塔”核对。点“采用这次设计”保留标准大气下的方案。
            </p>
            <S3FresnelProfile
              externalPreset={s3Preset}
              onWriteBudget={handleWriteBudget}
              onGateG2={gate2.update}
            />

            <GateCard
              id="G2"
              title="两座塔都要加高多少？"
              task="保持 6 GHz、40 km、中点 20 m 山包和标准大气。以半米为一档，找到满足六成净空的最低等高塔。"
              passed={g2Passed}
              currentPassed={gate2.passed}
              statusChips={[
                { label: '贯穿链路 6 GHz / 40 km / 中点山丘', ok: gate2.checks[0] },
                { label: '最差余隙 ≥ 0.6 r₁ (13.4 m)', ok: gate2.checks[1] },
                { label: '再降半米就不够', ok: gate2.checks[2] },
              ]}
              hintText="从中点所需的 13.41 m 减去已有的 1.46 m，向上取到最近的半米档。"
              passMessage="通过！45 m 塔虽看得见，但只让出了 1.46 m（0.065 r₁），单刃模型估计多损耗约 5.2 dB。两端升至 57 m，刚好满足这次六成净空要求。"
            />

            <p>
              中点山包下，只升一座塔，中点视线只能升高塔高增量的一半。若山脊偏向左塔，沿视线从左向右走到全程的 30%，此处视线高度就是左塔高度的 70% 加右塔高度的 30%。
            </p>
            <RouteQuestion ask="另有一条同样长的链路，距左端 12 km 处有一道 35 m 山脊。两塔原来都高 57 m，只有 15 m 塔材。怎样让山脊处的净空最大？" answer={0} options={[
              ['全加给左塔', '山脊处视线升高 10.5 m，净空约 12.72 m，超过所需的 12.29 m。展开 S3 的山脊对照，试“左塔加到 72 m”。'],
              ['全加给右塔', '右塔的高度只占 30%，山脊处只升高 4.5 m。试“右塔加到 72 m”，净空约 6.72 m。'],
              ['两端各加一半', '整条视线平移 7.5 m。山脊靠近左塔，多给左塔一米在此处比给右塔一米多抬高 0.4 m。'],
            ]}/>
            <p>回到中点山包时，点“恢复已采用值”。如果少留几米，究竟损失多少功率？9.5 会用 S3 的最差点计算。先回到街道，看看路径足够宽时为什么也会掉信号。</p>
            <details className="p9-return w4-fold">
              <summary>换一条 10 km 链路，移动山脊核对半径并记下判断</summary>
              <InquiryLesson id="9.3" />
            </details>
            <WhatIfStrip
              items={CH09_WHAT_IF.slice(0, 2)}
              onApply={(sb, preset) => dispatchSandboxPreset(sb, preset)}
            />

            <details className="p9-return w4-fold">
              <summary>核对通视、净空与传播路径的三种常见误判</summary>
              <MisconceptionCard
                item={CH09_MISCONCEPTIONS.M1}
                onTryPreset={(sb, preset) => dispatchSandboxPreset(sb, preset)}
              />
              <MisconceptionCard
                item={CH09_MISCONCEPTIONS.M2}
                onTryPreset={(sb, preset) => dispatchSandboxPreset(sb, preset)}
              />
              <MisconceptionCard
                item={CH09_MISCONCEPTIONS.M3}
                onTryPreset={(sb, preset) => dispatchSandboxPreset(sb, preset)}
              />
            </details>

            <MicroCheckGroup
              section="9.3"
              checks={checksBySec('9.3')}
              completedIds={completedMap}
              onComplete={handleCheckComplete}
            />
          </section>

          {/* §9.4 Ground Reflection & Two-Ray Model */}
          <section className="sec" id="s9-4">
            <h2>
              <span className="num">9.4</span>　同一部手机，为什么走几步信号就变了？
            </h2>
            <p>
              先把山脊拿走，回到章首的平坦街道。手机从 A 走到 B，水平距离只增加了 1.5
              m。按直达斜距计算，接收功率应下降 0.37 dB，实际在这个双径算例中却下降了 19.90
              dB。哪一步估算漏掉了东西？
            </p>
            <p>
              想起 4.2 的镜像。把基站关于地面对称，从镜像连到手机，连线与地面的交点就是反射点。直达路长{' '}
              <Formula tex="r_d=\sqrt{d^2+(h_t-h_r)^2}" />
              ，折线路长等于镜像到手机的距离 <Formula tex="r_r=\sqrt{d^2+(h_t+h_r)^2}" />。
            </p>
            <p>
              把 10 m、1.5 m 和 33.5 m 代进去。反射波多走了 85.74 cm，几乎正好是 10
              个波长。多走整圈为什么还会相消？
            </p>
            <PhaseQuestion />
            <h3>反射时，电场还会转过多少角度？</h3>
            <p>
              第四章先用理想导体求镜像。真实地面会透射和耗散一部分能量。要让两侧的切向电场、磁场同时满足边界条件，反射场的大小和相位都不能随意指定。用复反射系数把这两个结果记在一起。
            </p>

            <DerivationNotes id="D3">
              <DerivationTheater
                spec={CH09_DERIVATIONS.D3}
                onCheckpointPass={() => handleDerivDone('D3')}
                onSyncSandbox={dispatchSandboxPreset}
              />
            </DerivationNotes>

            <p className="p9-task">
              在 S4 点“复位到街道 B 点”，掠射角约 19°。先比较两种极化在同一角度的反射幅度，再点“跳至伪布儒斯特角”。如果反射场很弱，还能形成刚才的深谷吗？
            </p>
            <S4GroundReflection externalPreset={s4Preset} />
            <h3>两路波带来的是同一个信号，该先加什么？</h3>
            <p>
              水平极化、中等地面、3.5 GHz 时，B 点的反射相移约为
              180°。再减去多走路程产生的滞后，折回一周，两路相差约
              176.5°。若只把两路各自的功率相加，这个角度就丢掉了。
            </p>
            <p>
              先在下面的简化模型里固定直达场幅为 1，反射场幅为
              0.8。把路差从半波长拉到整波长，再把两路调成等幅。看深谷能不能降到零。
            </p>
            <InquiryLesson id="9.4" />
            <p>
              现在恢复真实的距离和地面。用直达场作参考，公共传播相位可以约掉，反射波还要乘上两条路径的扩散比。这样，图上橙箭头的长度和转角都能由手机的位置算出来。
            </p>

            <DerivationNotes id="D4">
              <DerivationTheater
                spec={CH09_DERIVATIONS.D4}
                onCheckpointPass={() => handleDerivDone('D4')}
                onSyncSandbox={dispatchSandboxPreset}
              />
            </DerivationNotes>

            <p className="p9-task">
              在 S5 点“还原 B 点”，再点“锁定当前读数”。橙箭头指向哪里？保持手机不动，点“关闭地面反射”。图下列出同一功率的两种读法，哪一种会恰好回到 0 dB？
            </p>
            <S5TwoRayCliff
              externalPreset={s5Preset}
              onWriteBudget={handleWriteBudget}
              onGateG3={gate3.update}
            />
            <p>
              以 B 点直达功率为零，关反射时读数从 −14.52 dB 回到 0 dB。以章首 A 点为零，则从 −19.90 dB 回到约 −5.37 dB。用未取整的数相减，两次都回升约 14.52 dB。点“恢复对照”，分别试着降低和抬高 10 cm，每次都从 B 点原高度出发。哪一次能让橙箭头转得更接近直达场？</p>
            <p>A 到 B，反射路相对直达路的程差从 89.40 cm 减至 85.74 cm，只变了 3.66
              cm，在 3.5 GHz 却足以改变约 154° 的相位。B 到 C，两个场又逐渐同向，功率回升约 18.83
              dB。决定起伏快慢的是<strong>程差怎样随位置变化</strong>。换一面反射墙，谷底间距也会变。
            </p>
            <RouteQuestion ask="假如在 B 点铺设吸波材料，只把反射场幅降到接近零，接收功率会怎样？" answer={2} options={[
              ['下降，少了一条路', 'B 点的反射场大致指向直达场的反方向。把橙箭头缩短，看看合成箭头的末端离原点更近还是更远。'],
              ['不变，直达路没有动', '接收机读到的是合成场。直达波不变，反射波的改变仍会改变总读数。'],
              ['上升，接近直达波单独到达时的功率', '在 B 点关闭地面反射就能估计这个极限。换到 A 点再操作一次，减少反射也可能使信号变弱。'],
            ]}/>
            <h3>把几米的街道拉长到几千米</h3>
            <p>
              在 S5 切到 900 MHz
              蜂窝场景。距离很远时，两条路径的幅度越来越接近，路程差也越来越小。理想掠射下反射约翻转半周，两个大致反向的场相减，剩下的场会比单独的直达场衰减得更快。
            </p>
            <p>
              当 <Formula tex="d\gg h_t+h_r" /> 且程差引起的相位差足够小，
              <Formula tex="\Delta r\simeq 2h_t h_r/d" />
              。直达场随距离按 <Formula tex="1/d" /> 衰减，抵消后剩余的比例也近似随 <Formula tex="1/d" />{' '}
              减小。于是合场近似按 <Formula tex="1/d^2" /> 衰减，功率才近似按 <Formula tex="1/d^4" />{' '}
              衰减。展开上面的详细推导，可以逐项核对近似条件。
            </p>
            <GateCard
              id="G3"
              title="找出理想掠射下最后一次明显增强的位置"
              task="在 S5 点「重置 900 MHz 蜂窝场景」。固定塔高 30 m、手机高 1.5 m，看相对自由空间的增强量，将水平距离调到最后一个约 +6 dB 的峰附近。"
              passed={g3Passed}
              currentPassed={gate3.passed}
              statusChips={[
                { label: '900 MHz，理想掠射，30 m / 1.5 m', ok: gate3.checks[0] },
                { label: '相对自由空间的最后一个增强峰附近', ok: gate3.checks[1] },
              ]}
              hintText="用半波长程差估算断点，再看距离扫描的竖虚线。注意图上画的是负路径损耗，增强量要和自由空间虚线比较。"
              passMessage="约 540 m 处的相对增强接近 6 dB。再移至 5 km，看局部斜率怎样逐步接近每十倍距离 40 dB。"
            />

            <WhatIfStrip
              items={CH09_WHAT_IF.slice(2, 4)}
              onApply={(sb, preset) => dispatchSandboxPreset(sb, preset)}
            />

            <details className="p9-return w4-fold">
              <summary>再试四组反射与双径条件，检查深谷和远区衰减的判断</summary>
              <MisconceptionCard
                item={CH09_MISCONCEPTIONS.M4}
                onTryPreset={(sb, preset) => dispatchSandboxPreset(sb, preset)}
              />
              <MisconceptionCard
                item={CH09_MISCONCEPTIONS.M5}
                onTryPreset={(sb, preset) => dispatchSandboxPreset(sb, preset)}
              />
              <MisconceptionCard
                item={CH09_MISCONCEPTIONS.M6}
                onTryPreset={(sb, preset) => dispatchSandboxPreset(sb, preset)}
              />
              <MisconceptionCard
                item={CH09_MISCONCEPTIONS.M8}
                onTryPreset={(sb, preset) => dispatchSandboxPreset(sb, preset)}
              />
            </details>

            <MicroCheckGroup
              section="9.4"
              checks={checksBySec('9.4')}
              completedIds={completedMap}
              onComplete={handleCheckComplete}
            />
          </section>

          {/* §9.5 Diffraction & Ground Surface Wave */}
          <section className="sec" id="s9-5">
            <InquiryLesson id="9.5" />

            <p>
              把 9.3
              中的山顶继续升高。刚挡住视线，山后还能收到信号吗？回想波前取样图，刃口上方仍有大片波前能对接收点作出贡献。把这些小相量依次首尾连接，端点描出的曲线就是科努螺线。
            </p>
            <p>
              为了让不同频率和跨距的山脊可以比较，用第一菲涅耳半径量它的高度。这里的刃高取向上为正，恰好是 9.3 中净空的相反数。越过视线，刃高从负变正。
            </p>

            <DerivationNotes id="D5">
              <DerivationTheater
                spec={CH09_DERIVATIONS.D5}
                onCheckpointPass={() => handleDerivDone('D5')}
                onSyncSandbox={dispatchSandboxPreset}
              />
            </DerivationNotes>

            <p className="p9-task">
              先看 S6 顶端。若处于单刃试调，点“从 S3 取最差点”。记下原来的刃高和损耗。点“恰擦视线”，只把这片刃的顶端移到视线上，科努螺线的弦长还剩无遮挡时的几分之几？
            </p>
            <S6KnifeEdgeCornu externalPreset={s6Preset} onWriteBudget={handleWriteBudget} />
            <p>
              理想薄刃刚好挡到视线时，剩下半个波前，合成场幅为原来的一半，功率只剩四分之一，即损耗约 6.02 dB。S6
              单独研究这一个刃口。遇到多座山，回到 S3 比较多刃模型，别把同一座山的损耗扣两次。
            </p>
            <RouteQuestion ask="同一片薄刃仍恰好擦线，频率翻倍。单看薄刃引起的附加损耗，会怎样？" answer={1} options={[
              ['加倍', '频率会改变第一菲涅耳半径。刃高为零时，除以任何有限的正半径都还是零。'],
              ['仍约 6 dB', '此时 ν 仍为零，科努螺线的弦长不变。选“3 GHz · 中点擦线”，再把频率推到 6 GHz 核对。'],
              ['变成零', '刚好通视仍有下半个波前被挡住。固定两端增益时，频率翻倍还会另增约 6 dB 自由空间损耗。'],
            ]}/>
            <WhatIfStrip items={CH09_WHAT_IF.slice(4, 5)} onApply={dispatchSandboxPreset} />
            <MisconceptionCard item={CH09_MISCONCEPTIONS.M7} onTryPreset={dispatchSandboxPreset} />
            <MicroCheckGroup
              section="9.5"
              checks={checksBySec('9.5')}
              completedIds={completedMap}
              onComplete={handleCheckComplete}
            />
          </section>

          <section className="sec section-anchor" id="surface-wave">
            <InquiryLesson id="9.6" />
            <p>
              上图固定了土壤内的局部电场。降低频率，位移电流减小，传导作用相对突出。这还不能直接给出接收场强。把两副天线降到地面附近，直射波与反射波可能几乎抵消。可是白天沿海行驶，离中波广播塔几十千米仍能收听。仅仅追踪空间里的两条射线，漏掉了哪一部分场？
            </p>
            <p>
              观察图中的垂直天线和沿海传播路径。地面有有限电导率，空气和地面交界处的场还包含沿界面传播的分量。频率、极化和电导率会影响沿途的衰减。这里换成中波广播来研究它。
            </p>
            <AntennaShowcasePlate antennaId="prop-ground-wave" />

            <DerivationNotes id="D6">
              <DerivationTheater
                spec={CH09_DERIVATIONS.D6}
                onCheckpointPass={() => handleDerivDone('D6')}
                onSyncSandbox={dispatchSandboxPreset}
              />
            </DerivationNotes>

            <p className="p9-task">
              点“重置 1 MHz 中波广播”。这里发射功率是 10 kW，S1 只用 1 kW 作参考。先看 50 km 中等地面的场强。功率比 9.1 增大十倍，场强会达到 7.55 mV/m 吗？再换到海水，逐渐增大距离，找出平地近似的适用上限。
            </p>
            <S7GroundWave externalPreset={s7Preset} />
            <p>
              50 km 中等地面的读数约 2.39 mV/m，换成海水约 18.93 mV/m，都只增至 1 kW 时的 √10 倍。海面上更强，不代表平地公式可以无限外推。下面换一条干地路线。
            </p>
            <RouteQuestion ask="改走 50 km 干地，10 kW 时只有约 0.393 mV/m。若要求 0.50 mV/m，发射功率至少要提高到多少？" answer={2} options={[
              ['约 12.7 kW', '这是直接乘场强之比得到的。场强随功率的平方根变化，功率倍数要用场强比的平方。'],
              ['仍用 10 kW', '50 km 尚在平地模型适用范围内，但场强低于门限。选“干地”核对这两个不同的判断。'],
              ['约 16.2 kW', '保持其他条件，10 × (0.50 / 0.393)² 约为 16.2。点“50 km 干地 · 10 kW”，依次试 16.1 和 16.2 kW。只允许 10 kW 时就要调整站址或覆盖目标。'],
            ]}/>
            <WhatIfStrip items={CH09_WHAT_IF.slice(5, 6)} onApply={dispatchSandboxPreset} />
            <MisconceptionCard item={CH09_MISCONCEPTIONS.M9} onTryPreset={dispatchSandboxPreset} />
            <MicroCheckGroup
              section="9.6"
              checks={checksBySec('9.6')}
              completedIds={completedMap}
              onComplete={handleCheckComplete}
            />
          </section>

          {/* §9.W Workshop */}
          <section className="sec" id="s9-w">
            <InquiryLesson id="9.7" />

            <p>
              上图是单独的 20 km 试算。固定收发增益，从 2 GHz 升到 8 GHz，第一菲涅耳半径减半，自由空间损耗却多约 12 dB，原来的 8 dB 余量不够。让两塔各升 2 m，再试 4 GHz，找出两项都通过的方案。
            </p>
            <p>下面回到你在 S3、S5、S7 试调的三条路径。先在每条路径上找出最差的位置，再决定要不要把预算花在加高天线或提高功率上。</p>
            <DerivationNotes id="D8" />
            <p className="p9-task">
              从 W2 开始。恢复街道算例，分别试 1.40 m 与 1.60 m。比较 A、B、C
              中最差的余量，再采用一版。三点都通过后，点「每 1 cm 复查这三米」，原来的判断还成立吗？再切换到
              W1，点“双塔 57 m”恢复 9.3 的中点山包。要在不利天气下保持通视，每座塔再添 10 m 够吗？W3 沿用 S7 的地面与发射功率。
            </p>
            <Ch09Workshop
              onWriteBudget={handleWriteBudget}
              onChallengeScore={handleChallengeScore}
              challengeScores={progress.challengeScores}
            />
            <RouteQuestion ask="街道算例把手机抬到 1.60 m，A、B、C 三点都达标。验收报告该怎样写？" answer={0} options={[
              ['列出三点结果并补查点间深谷', '每厘米复查后，32.42 m 处余量约为 −3.37 dB。假设两端能同步改变极化且增益不变，可在 W2 改试垂直极化，再查最差余量。'],
              ['三米内全程达标', '三点中最差余量仍有 8.76 dB，但两点之间还可能相消。点“每 1 cm 复查这三米”，找最低点。'],
              ['用三点平均值验收', '平均值不能保证每个位置都可用。先分清任务要求全程可用，还是只规定平均值。'],
            ]}/>
          <p>W1 的 57 m 双塔在标准大气下有 0.602 r₁ 净空。系数降到 2/3 时，余隙却是 −10.09 m。试“双塔 67 m”，山顶还挡住约 9 cm。再升半米，余隙约 0.41 m，刚能通视。此时不利天气这一项只要求通视，不能据此承诺仍有六成净空。你愿意为哪一项指标多付塔材？选好后点“采用这次设计”。</p>
          </section>

          {/* §9.R Review & Knowledge Graph */}
          <section className="sec" id="s9-r">
            <ChapterExperiment id="9.8" />

            <WalkReview />
            <p>
              街道上反复出现的深谷，先检查反射相位。山后持续变弱，先看剖面上哪段波前被挡住。整条街的多径统计和两个接收端口的相关性留到第十二章。现在把目光放回山谷。若温湿度随高度的变化与昨天不同，昨天通过验收的塔，今天还够高吗？
            </p>
            <Ch09KnowledgeGraph
              budgetSlot={budgetSlot}
              onJumpBudgetSource={handleJumpBudgetSource}
              onResetBudgetSlot={handleResetBudget}
              onJumpSection={scrollToEl}
              onSelectChapter={onSelectChapter}
            />
          </section>
        </main>

        {/* Cross-Chapter Link Budget Waterfall Drawer (Iron Rule #5) */}
        <LinkBudgetDrawer
          open={budgetOpen}
          onClose={() => setBudgetOpen(false)}
          slot={budgetSlot}
          onJumpSource={handleJumpBudgetSource}
          onResetSlot={handleResetBudget}
        />

        {/* Kernel Golden Benchmark Peek Drawer */}
        {kernelOpen && (
          <div
            className="drawer-mask"
            role="dialog"
            aria-modal="true"
            aria-label="第 9 章标准数值基准校验"
            onClick={() => setKernelOpen(false)}
          >
            <div className="drawer" onClick={(e) => e.stopPropagation()}>
              <div className="drawer-h">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Cpu size={15} style={{ color: 'var(--c-beam)' }} />
                  <span style={{ fontWeight: 600, fontSize: 14 }}>近地传播计算引擎基准校验（G-01 ~ G-12）</span>
                </div>
                <button
                  type="button"
                  className="ibtn sq"
                  onClick={() => setKernelOpen(false)}
                  aria-label="关闭基准校验抽屉"
                >
                  <X size={15} />
                </button>
              </div>
              <div className="drawer-b" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 12, color: 'var(--c-ink3)', lineHeight: '19px' }}>
                  下列 12
                  项标准基准值由浏览器当前运行的内置近地传播双精度计算引擎实时计算得出，本章各仿真实验中的射线轨迹、地形剖面与链路预算均由同一计算引擎实时求得。
                </div>
                {goldenBenchmarks.map((b) => (
                  <div
                    key={b.id}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 6,
                      border: '1px solid var(--c-rule)',
                      background: 'var(--c-panel)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 12,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, color: 'var(--c-ink)' }}>
                        <span className="num" style={{ color: 'var(--c-beam)', marginRight: 6 }}>
                          {b.id}
                        </span>
                        {b.name}
                      </div>
                      <div className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                        规范基准：{b.ref}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, textAlign: 'right' }}>
                      <span className="num" style={{ fontWeight: 600, color: 'var(--c-ok)' }}>
                        {b.val}
                      </span>
                      <CheckCircle2 size={14} style={{ color: 'var(--c-ok)', flexShrink: 0 }} />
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
