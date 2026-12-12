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
import {
  GateCard,
  MicroCheckGroup,
  MisconceptionCard,
  WhatIfStrip,
} from '../components/PedagogyCards.tsx';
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
import { S0HeroWavefield } from '../components/ch09/S0HeroWavefield.tsx';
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
  { id: 's9-0', num: '9.0', title: '电磁波离开天线之后', lane: 'clear' },
  { id: 's9-1', num: '9.1', title: '传播机制概览', lane: 'clear' },
  { id: 's9-2', num: '9.2', title: '自由空间与地球曲率', lane: 'clear' },
  { id: 's9-3', num: '9.3', title: '菲涅耳区与余隙', lane: 'clear' },
  { id: 's9-4', num: '9.4', title: '地面反射与双径模型', lane: 'bounce' },
  { id: 's9-5', num: '9.5', title: '绕射与地表面波', lane: 'bend' },
  { id: 's9-w', num: '9.W', title: '路径勘察综合实验', lane: 'clear' },
  { id: 's9-r', num: '9.R', title: '知识图谱与复习', lane: 'bend' },
];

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
  const cleanId = id.startsWith('#') ? id.slice(1) : id;
  const el = document.getElementById(cleanId);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

interface Chapter09Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectChapter: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
}

export function Chapter09({ theme, onToggleTheme, onSelectChapter }: Chapter09Props) {
  const [progress, setProgress] = useState<SavedProgress>(() => loadProgress());
  const [activeSec, setActiveSec] = useState<string>('s9-0');
  const [kernelOpen, setKernelOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budgetSlot, setBudgetSlot] = useState<GroundBudgetSlot>(() => {
    const saved = loadGlobalLinkBudget().ground;
    if (!saved) return INITIAL_GROUND_SLOT;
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
      prev.passedGates.includes(gateId)
        ? prev
        : { ...prev, passedGates: [...prev.passedGates, gateId] },
    );
  }, []);

  const handleGateG1 = useCallback((ok: boolean) => ok && markGatePassed('G1'), [markGatePassed]);
  const handleGateG2 = useCallback((ok: boolean) => ok && markGatePassed('G2'), [markGatePassed]);
  const handleGateG3 = useCallback((ok: boolean) => ok && markGatePassed('G3'), [markGatePassed]);

  const handleCheckComplete = useCallback((id: string, ok: boolean) => {
    if (!ok) return;
    setProgress((prev) =>
      prev.completedChecks.includes(id)
        ? prev
        : { ...prev, completedChecks: [...prev.completedChecks, id] },
    );
  }, []);

  const completedMap = useMemo(
    () => Object.fromEntries(progress.completedChecks.map((id) => [id, true])),
    [progress.completedChecks],
  );

  const handleDerivDone = useCallback((id: string) => {
    setProgress((prev) =>
      prev.passedDerivs.includes(id)
        ? prev
        : { ...prev, passedDerivs: [...prev.passedDerivs, id] },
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
  const dispatchSandboxPreset = useCallback((sandbox: string, preset?: Record<string, unknown>, shouldScroll = true) => {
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
        criterionFrac: typeof p.criterionFrac === 'number' ? p.criterionFrac : undefined,
        nonce,
      });
      if (shouldScroll) scrollToEl('ch09-s3');
    } else if (sandbox === 'S4') {
      setS4Preset({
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
        scanMode: p.scanMode === 'height' || p.mode === 'height' ? 'height' : p.scanMode === 'distance' || p.mode === 'distance' ? 'distance' : undefined,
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
        hExcM:
          typeof p.hExcM === 'number'
            ? p.hExcM
            : typeof p.hM === 'number'
              ? p.hM
              : undefined,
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
  }, []);

  const handleWriteBudget = useCallback((slot: GroundBudgetSlot) => {
    setBudgetSlot(slot);
    setBudgetOpen(true);
    if (slot.deltaDb !== null) {
      publishLinkBudgetSlot('ground', {
        deltaDb: slot.deltaDb,
        label: slot.label,
        source: slot.sourceSandbox ? `ch09.${slot.sourceSandbox}` : 'ch09',
        summary: slot.snapshotSummary,
        updatedAt: new Date().toISOString(),
      });
    }
  }, []);

  const handleResetBudget = useCallback(() => {
    setBudgetSlot(INITIAL_GROUND_SLOT);
    clearLinkBudgetSlot('ground');
  }, []);

  const handleJumpBudgetSource = useCallback(
    (slot: GroundBudgetSlot) => {
      if (slot.sourceSandbox) {
        dispatchSandboxPreset(slot.sourceSandbox, slot.snapshotParams);
      } else if (slot.sourceAnchor) {
        scrollToEl(slot.sourceAnchor);
      }
    },
    [dispatchSandboxPreset],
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
      { id: 'G-01', name: 'FSPL (6 GHz, 40 km)', val: `${propFsplDb(6e9, 40000).toFixed(2)} dB`, ref: '140.05 dB' },
      { id: 'G-02', name: '标准大气 k_e (−39 N/km)', val: `${keFromGradient(-39).toFixed(3)}`, ref: '1.331 (≈4/3)' },
      { id: 'G-03', name: '无线电视距 (30 m / 1.5 m)', val: `${losDistanceKm(30, 1.5, 4 / 3).toFixed(2)} km`, ref: '27.64 km' },
      { id: 'G-04', name: '中点地球凸起 (40 km, 4/3)', val: `${earthBulgeM(20, 20, 4 / 3).toFixed(2)} m`, ref: '23.54 m' },
      { id: 'G-05', name: '中点 r₁ (6 GHz, 40 km)', val: `${fresnelRadiusFromFreqKm(6e9, 20, 20).toFixed(2)} m`, ref: '22.35 m' },
      { id: 'G-06', name: '贯穿链路 45 m 塔绕射损耗', val: `${spine45.diffLossDb.toFixed(2)} dB (0.065 r₁)`, ref: '5.20 dB' },
      { id: 'G-07', name: '中等地面伪布鲁斯特角 (1 GHz)', val: `${brewAvg.angleDeg.toFixed(2)}° (|Γ_v|=${brewAvg.minMag.toFixed(3)})`, ref: '14.48°' },
      { id: 'G-08', name: '掠射极限 Γ_h / Γ_v (0.1°)', val: `${groundCMag(gammaH((0.1 * Math.PI) / 180, ecAvg1G)).toFixed(3)} ∠ ${groundCPhaseDeg(gammaV((0.1 * Math.PI) / 180, ecAvg1G)).toFixed(1)}°`, ref: '→ −1 (180°)' },
      { id: 'G-09', name: '双径断点 / 穿越 (900 MHz)', val: `${breakpointM(30, 1.5, 900e6).toFixed(1)} m / ${crossoverM(30, 1.5, 900e6).toFixed(1)} m`, ref: '540.4 / 1621 m' },
      { id: 'G-10', name: '双径 5 km 远区损耗 (d⁴)', val: `${tr5km.pathLossDb.toFixed(2)} dB`, ref: '114.87 dB' },
      { id: 'G-11', name: '单刃形 ν=0 / ν=1 (ITU)', val: `${knifeEdgeLossDb(0).toFixed(2)} / ${knifeEdgeLossDb(1).toFixed(2)} dB (${knifeEdgeItuDb(1).toFixed(2)})`, ref: '6.02 / 13.86 dB' },
      { id: 'G-12', name: '1 MHz 50 km 中等地面地波', val: `${gw50.eMvPerM.toFixed(3)} mV/m (p=${gw50.p.toFixed(2)})`, ref: '0.757 mV/m' },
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

        <div className="capsule" title="交互预测与随堂自测完成进度">
          <b>进度</b>
          预测 {progress.passedGates.length}/3 · 自测 {progress.completedChecks.length}/{CH09_MICRO_CHECKS.length}
        </div>

        <button
          type="button"
          className={`ibtn sm${budgetLit ? ' on' : ''}`}
          onClick={() => setBudgetOpen(true)}
          title="打开跨章链路预算瀑布图"
        >
          <Layers size={13} />
          {budgetLit ? `预算 ${budgetSlot.deltaDb! >= 0 ? '+' : ''}${budgetSlot.deltaDb!.toFixed(1)} dB` : '链路预算'}
        </button>

        <button type="button" className="ibtn sm" onClick={() => setKernelOpen(true)} title="查看第 9 章标准数值基准校验">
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
          <div className="kicker">第 9 章 · 传播篇开篇 · 约 60 分钟</div>
          <h1>
            自由空间与近地传播：
            <br />
            视线、反射与绕射
          </h1>
          <p className="lead">
            前八章把电波从馈线送出了天线口面。从这一章开始，我们陪它飞向接收端：
            真实世界不是空无一物的真空——<strong>地球是圆的、地面会镜面反射、山脊会截断波前</strong>。
            本章基于统一的物理光学与射线几何模型，依次回答三条主线的三个核心问题，并补全第 3 章预留的链路预算「地面与遮挡」衰减项。
          </p>

          {/* Cross-chapter Echo Pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            <span className="echo-pill">↩ 3.6 弗里斯公式（自由空间基线）</span>
            <span className="echo-pill">↩ 4.2 镜像法（地面镜像源）</span>
            <span className="echo-pill">↩ 5.1 二元阵干涉（直射 + 反射）</span>
            <button type="button" className="echo-pill" style={{ cursor: 'pointer' }} onClick={() => onSelectChapter(6)}>
              ↩ 6.1 惠更斯半波带（第 6 章）
            </button>
          </div>

          {/* S0 Hero Wavefield */}
          <ChapterHeroStage
            stageId="ch09"
            legacyLabel="2D 地形波场图"
            legacyView={<S0HeroWavefield onOpenBudget={() => setBudgetOpen(true)} budgetLit={budgetLit} />}
          />

          {/* Three-Question Learning Contract */}
          <div className="contract" style={{ marginTop: 22 }}>
            <div className="contract-h">本章将系统回答以下三个核心传播问题</div>
            <div className="contract-grid">
              <div className={`contract-item${g1Passed && g2Passed ? ' done' : ''}`}>
                <span className="num">01</span>
                <div>
                  <strong>看得见就一定能通吗？</strong>
                  <p>为什么 40 km 链路 45 m 塔明明互相看得见，却已丢掉 5.2 dB，而 k_e 掉到 2/3 又会让地球鼓高一倍？</p>
                </div>
                {g1Passed && g2Passed && <CheckCircle2 size={16} className="c-ok" />}
              </div>
              <div className={`contract-item${g3Passed ? ' done' : ''}`}>
                <span className="num">02</span>
                <div>
                  <strong>地面反射是帮忙还是捣乱？</strong>
                  <p>为什么掠射角趋零时所有地面都趋向 Γ → −1，越过断点距离 d_bp 后路径损耗斜率为何突变为 40 dB/十倍程（d⁴ 衰减律）？</p>
                </div>
                {g3Passed && <CheckCircle2 size={16} className="c-ok" />}
              </div>
              <div className={`contract-item${progress.completedChecks.length >= 12 ? ' done' : ''}`}>
                <span className="num">03</span>
                <div>
                  <strong>被挡住以后，电波怎么拐弯？</strong>
                  <p>山脊背后的阴影区为什么不是零信号？中波广播为何必须垂直极化、偏爱海水，平地公式又在多远处失效？</p>
                </div>
                {progress.completedChecks.length >= 12 && <CheckCircle2 size={16} className="c-ok" />}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Main Editorial Column ---------- */}
      <main className="page">
        {/* §9.1 Propagation Mechanisms Overview */}
        <section className="sec" id="s9-1">
          <div className="sec-h">
            <span className="sec-num num" data-l="clear">9.1</span>
              <div>
                <h2>电波到达接收点的途径：主要传播机制概览</h2>
                <div className="sec-meta">视线主线 · 频段与距离分工 · 约 8 分钟</div>
              </div>
            </div>

            <p>
              电波从发射天线出发后，并不会只走一条路。频率从几十千赫跨越到上百吉赫，距离从百米跨到跨洋数千千米，
              大自然会根据<strong>波长与地球尺寸、大气结构、电离层等离子体频率的对比</strong>，自动选出占主导的传播通道：
              低中频贴地绕行（地表面波）、短波经电离层反射（天波）、甚高频及以上靠视距直射、地面反射与障碍物绕射。
            </p>

            <S1MechanismPanorama />

            <MicroCheckGroup
              section="9.1"
              checks={checksBySec('9.1')}
              completedIds={completedMap}
              onComplete={handleCheckComplete}
            />
          </section>

          {/* §9.2 Free Space & Earth Curvature */}
          <section className="sec" id="s9-2">
            <div className="sec-h">
              <span className="sec-num" data-l="clear">9.2</span>
              <div>
                <h2>自由空间基线与地球曲率：无线电视距与等效地球</h2>
                <div className="sec-meta">视线主线 · FSPL / 场强 / kₑ = 4/3 · 约 12 分钟</div>
              </div>
            </div>

            <p>
              回顾第 3 章弗里斯传输公式，自由空间路径损耗 <Formula tex="L_{\mathrm{fs}} = 32.45 + 20\log_{10} f_{\mathrm{MHz}} + 20\log_{10} d_{\mathrm{km}}" /> 给出了“无地球、无障碍”的理想基准；在广播与电磁兼容工程中，也常用等效辐射场强 <Formula tex="E = \dfrac{\sqrt{30\,P_t G_t}}{d}" />（单位 <Formula tex="\mathrm{V/m}" /> 或 <Formula tex="\mathrm{dB\mu V/m}" />）直接表征空间信号强度。
            </p>
            <p>
              然而在实际地面链路中，地球曲率会抬起地平线阻挡视线，而对流层大气折射又会改变射线轨迹：标准大气的气压与水汽随高度递减，折射率梯度约为 <Formula tex="\mathrm{d}N/\mathrm{d}h \approx -39\,\mathrm{N/km}" />，导致高处相速略快于低处，电磁波射线因此微微向下弯曲。为了避免在地形剖面图上直接绘制弯曲射线，工程上保持射线与地球之间的相对曲率不变，把射线“拉直”，同时将地球半径等效放大为 <Formula tex="a_e = k_e a" />（标准大气下等效地球半径因子 <Formula tex="k_e \approx 4/3" />）。在这一等效几何下，无线电视距比几何光学视距向外延伸了约 <Formula tex="15.5\%" />。在广域视距专网（如时速 <span className="num">350 km/h</span> 的高铁沿线 5G 走廊）中，除常规板状基站扇区天线外，工程界还部署径向渐变折射率球形<strong>龙伯透镜天线（Luneburg Lens，<Formula tex="n(r)=\sqrt{2-(r/R)^2}" />）</strong>，以背侧多馈源同步聚焦出沿铁轨双侧延伸的高增益窄波束，大幅拉长视距单站覆盖并降低高速越区切换频次。
            </p>

            <AntennaShowcasePlate antennaId="prop-los-hsr" />

            <DerivationTheater
              spec={CH09_DERIVATIONS.D1}
              onCheckpointPass={() => handleDerivDone('D1')}
              onSyncSandbox={dispatchSandboxPreset}
            />

            <S2CurvatureHorizon externalPreset={s2Preset} onGateG1={handleGateG1} />

            <GateCard
              id="G1"
              title="60 km 跨海微波最低等高塔"
              task="在 S2 中把路径距离调到 60 km、标准大气 kₑ = 4/3，调出刚好能让两座等高塔互相看见的最低塔高。"
              passed={g1Passed}
              statusChips={[
                { label: '目标路径 d = 60 km', ok: g1Passed },
                { label: '标准大气 kₑ = 4/3', ok: g1Passed },
                { label: '等高塔 hₜ = hᵣ ∈ [52, 55] m', ok: g1Passed },
              ]}
              hintText="先点 S2 顶部的「60 km 跨海微波」预设或拉到 d = 60 km，再将 hₜ 与 hᵣ 同步调到约 53 m。"
              passMessage="通过！标准大气下 60 km 无线电视距对应每侧 30 km，理论最低塔高约 53.0 m（而几何视距需要 70.6 m）。"
            />

            <MicroCheckGroup
              section="9.2"
              checks={checksBySec('9.2')}
              completedIds={completedMap}
              onComplete={handleCheckComplete}
            />
          </section>

          {/* §9.3 Fresnel Zones & Clearance */}
          <section className="sec" id="s9-3">
            <div className="sec-h">
              <span className="sec-num" data-l="clear">9.3</span>
              <div>
                <h2>看得见不等于通：菲涅耳区与 0.6 r₁ 余隙判据</h2>
                <div className="sec-meta">视线主线 · 招牌实验 S3 · 贯穿链路 6 GHz / 40 km · 约 15 分钟</div>
              </div>
            </div>

            <p>
              仅从几何光学射线看，似乎只要收发连线不碰触山顶即可无损通联。但电磁波具有波动性，能量并非集中在一条零宽度的直线上——依据第 6 章的惠更斯-菲涅耳原理，波前上每一点都是次级子波源。以收发两点为焦点，将空间中所有绕射程差为 <Formula tex="n\lambda/2" /> 的点连成一族同心旋转椭球，相邻椭球之间的区域称为各阶<strong>菲涅耳区</strong>，其中第 1、3、5 奇数区与第 2、4、6 偶数区到达接收点的子波相位依次反相 <Formula tex="180^\circ" />。
            </p>
            <p>
              正因相干叠加集中于最内层的<strong>第一菲涅耳椭球</strong>（半径 <Formula tex="r_1 = \sqrt{\lambda d_1 d_2 / (d_1+d_2)}" />），若山脊或地球凸起恰好擦过几何视线（余隙 <Formula tex="h = 0" />，即 <Formula tex="\nu = 0" />），实则已遮挡了整个上半平面波前的一半，使接收电场幅度减半、接收功率凭空损失 <Formula tex="6.02\,\mathrm{dB}" />。只有为链路留出至少约 <Formula tex="0.6\,r_1" /> 的有效净空余隙，才能保住第一菲涅耳区的主体能量通道，使接收场强基本恢复到自由空间水平（绕射附加损耗趋近 <Formula tex="0\,\mathrm{dB}" />）。
            </p>

            <DerivationTheater
              spec={CH09_DERIVATIONS.D2}
              onCheckpointPass={() => handleDerivDone('D2')}
              onSyncSandbox={dispatchSandboxPreset}
            />

            <S3FresnelProfile
              externalPreset={s3Preset}
              onWriteBudget={handleWriteBudget}
              onGateG2={handleGateG2}
            />

            <GateCard
              id="G2"
              title="让贯穿链路通过 0.6 r₁ 净空"
              task="保持 S3 默认贯穿链路（6 GHz、40 km、中点 20 m 山包、k_e = 4/3），把两座等高塔从 45 m 缓慢拉高（或直接拖拽塔顶蓝点），使最差余隙刚好达到 ≥ 0.6 r₁。"
              passed={g2Passed}
              statusChips={[
                { label: '贯穿链路 6 GHz / 40 km / 中点山丘', ok: g2Passed },
                { label: '最差余隙 ≥ 0.6 r₁ (13.4 m)', ok: g2Passed },
                { label: '最低合格塔高 57–59 m', ok: g2Passed },
              ]}
              hintText="45 m 塔只让出 1.46 m（0.065 r₁），将 h₁、h₂ 同步调高到 57 m 即可达标。"
              passMessage="通过！45 m 塔虽看得见，但只让出了 1.46 m（0.065 r₁），已白白丢掉 5.2 dB；拉高到 57 m 才真正保住第一菲涅耳区。"
            />

            <WhatIfStrip
              items={CH09_WHAT_IF.slice(0, 2)}
              onApply={(sb, preset) => dispatchSandboxPreset(sb, preset)}
            />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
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
            </div>

            <MicroCheckGroup
              section="9.3"
              checks={checksBySec('9.3')}
              completedIds={completedMap}
              onComplete={handleCheckComplete}
            />
          </section>

          {/* §9.4 Ground Reflection & Two-Ray Model */}
          <section className="sec" id="s9-4">
            <div className="sec-h">
              <span className="sec-num" data-l="bounce">9.4</span>
              <div>
                <h2>地面反射、双径干涉与远区 d⁴ 衰减规律</h2>
                <div className="sec-meta">反射主线 · 伪布鲁斯特角 / 招牌实验 S5 · 约 18 分钟</div>
              </div>
            </div>

            <p>
              当电波低空掠过大地或水面，地面就像一面不完美的巨型镜子，送来第二条反射路径。
              水平极化与垂直极化对大地的反应截然不同——垂直极化存在几乎不反射的<strong>伪布鲁斯特角</strong>；
              但只要距离拉远、掠射角 <Formula tex="\psi \to 0" />，不论海水还是干地、不论水平还是垂直极化，
              反射系数都会毫无例外地收敛到 <Formula tex="\Gamma \to -1" />。
            </p>

            <DerivationTheater
              spec={CH09_DERIVATIONS.D3}
              onCheckpointPass={() => handleDerivDone('D3')}
              onSyncSandbox={dispatchSandboxPreset}
            />

            <S4GroundReflection externalPreset={s4Preset} />

            <p style={{ marginTop: 22 }}>
              现在把直射波和这束反相的地面反射波叠加在一起（物理上正等同于第 4 章的镜像源与第 5 章的反相二元阵）。
              近处两路交替相长、相消；一旦跨过<strong>破折距离</strong> <Formula tex="d_{\mathrm{bp}} = 4h_t h_r / \lambda" />，
              程差永久小于半波长，两路从此陷入越来越彻底的抵消——路径损耗率从每十倍距离 20 dB 陡然翻倍为 40 dB，这就是近地无线通信中典型的 <strong>远区 d⁴ 衰减规律</strong>。
            </p>

            <DerivationTheater
              spec={CH09_DERIVATIONS.D4}
              onCheckpointPass={() => handleDerivDone('D4')}
              onSyncSandbox={dispatchSandboxPreset}
            />

            <S5TwoRayCliff
              externalPreset={s5Preset}
              onWriteBudget={handleWriteBudget}
              onGateG3={handleGateG3}
            />

            <GateCard
              id="G3"
              title="定位 900 MHz 蜂窝双径破折点"
              task="在 S5 默认场景（900 MHz、h_t = 30 m、h_r = 1.5 m）下，拖动水平距离滑块找到最后一个相长极大值（破折点 d_bp ≈ 540 m）。"
              passed={g3Passed}
              statusChips={[
                { label: '900 MHz / h_t = 30 m / h_r = 1.5 m', ok: g3Passed },
                { label: '距离停在 500–580 m 破折点区', ok: g3Passed },
              ]}
              hintText="把 S5 的“观测距离 d”拖到约 540 m（橙色 d_bp 竖线处），即可看到最后一个 +6 dB 峰。"
              passMessage="通过！540.4 m 是最后一个 +6 dB 峰值，几何上恰对应地面切入第一菲涅耳椭球；越过此处后路径损耗即进入 40 dB/十倍程的 d⁴ 衰减区。"
            />

            <WhatIfStrip
              items={CH09_WHAT_IF.slice(2, 4)}
              onApply={(sb, preset) => dispatchSandboxPreset(sb, preset)}
            />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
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
            </div>

            <MicroCheckGroup
              section="9.4"
              checks={checksBySec('9.4')}
              completedIds={completedMap}
              onComplete={handleCheckComplete}
            />
          </section>

          {/* §9.5 Diffraction & Ground Surface Wave */}
          <section className="sec" id="s9-5">
            <div className="sec-h">
              <span className="sec-num" data-l="bend">9.5</span>
              <div>
                <h2>障碍背后与贴地远行：刃形绕射与地表面波</h2>
                <div className="sec-meta">绕射主线 · 科纽螺线 / 诺顿适用域 · 约 16 分钟</div>
              </div>
            </div>

            <p>
              当山脊或高楼把几何视线彻底挡住，电波并没有戛然而止——刃口上方的未遮挡波前按惠更斯原理继续向前展开，
              把能量平滑地“拐”进阴影区。所有几何与频率的复杂组合，竟然只浓缩成一个无量纲参数 <Formula tex="\nu = \sqrt{2}\,h/r_1" />，
              它的几何归宿就是优雅的<strong>科纽螺线</strong>。
            </p>

            <DerivationTheater
              spec={CH09_DERIVATIONS.D5}
              onCheckpointPass={() => handleDerivDone('D5')}
              onSyncSandbox={dispatchSandboxPreset}
            />

            <S6KnifeEdgeCornu externalPreset={s6Preset} onWriteBudget={handleWriteBudget} />

            <p style={{ marginTop: 22 }}>
              如果把发射与接收天线直接贴在地面（<Formula tex="h_t, h_r \to 0" />），空间波的直射项与反射项几乎完全相消。
              然而中波 AM 广播依然能在白天传出上百千米，而岸基<strong>高频地波超视距雷达（HFSWR，3–30 MHz）</strong>更能借助高电导率海水（<Formula tex="\sigma \approx 4\text{–}5\ \mathrm{S/m}" />）与沿海岸线架设的<strong>垂直极化单极子阵列</strong>，激发紧贴海面弯曲前行的<strong>诺顿表面波</strong>（因垂直电场在海面满足切向短路边界且不易迅速衰减），沿地球弧面绕射探测 <span className="num">200–400 km</span> 之外的视距外舰船与海面目标。
              下面通过实景图谱与诺顿衰减因子定量看看地质、频率、极化与平地模型的适用边界。
            </p>

            <AntennaShowcasePlate antennaId="prop-ground-wave" />

            <DerivationTheater
              spec={CH09_DERIVATIONS.D6}
              onCheckpointPass={() => handleDerivDone('D6')}
              onSyncSandbox={dispatchSandboxPreset}
            />

            <S7GroundWave externalPreset={s7Preset} />

            <WhatIfStrip
              items={CH09_WHAT_IF.slice(4, 6)}
              onApply={(sb, preset) => dispatchSandboxPreset(sb, preset)}
            />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
              <MisconceptionCard
                item={CH09_MISCONCEPTIONS.M7}
                onTryPreset={(sb, preset) => dispatchSandboxPreset(sb, preset)}
              />
              <MisconceptionCard
                item={CH09_MISCONCEPTIONS.M9}
                onTryPreset={(sb, preset) => dispatchSandboxPreset(sb, preset)}
              />
            </div>

            <MicroCheckGroup
              section="9.5"
              checks={checksBySec('9.5')}
              completedIds={completedMap}
              onComplete={handleCheckComplete}
            />
          </section>

          {/* §9.W Workshop */}
          <section className="sec" id="s9-w">
            <div className="sec-h">
              <span className="sec-num" data-l="clear">9.W</span>
              <div>
                <h2>综合设计实验：链路路径勘察与工程练习</h2>
                <div className="sec-meta">端到端综合 · 物理常见误区辨析器 · Markdown 报告导出</div>
              </div>
            </div>

            <Ch09Workshop
              onWriteBudget={handleWriteBudget}
              onChallengeScore={handleChallengeScore}
              challengeScores={progress.challengeScores}
            />
          </section>

          {/* §9.R Review & Knowledge Graph */}
          <section className="sec" id="s9-r">
            <div className="sec-h">
              <span className="sec-num" data-l="bend">9.R</span>
              <div>
                <h2>全章收束：同一把尺子 r₁、知识图谱与复习卡</h2>
                <div className="sec-meta">三主线汇总 · 近似条件汇总 A1–A8 · SRS-01~10 · 第 10 章衔接</div>
              </div>
            </div>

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
        <div className="drawer-mask" role="dialog" aria-modal="true" aria-label="第 9 章标准数值基准校验" onClick={() => setKernelOpen(false)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-h">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Cpu size={15} style={{ color: 'var(--c-beam)' }} />
                <span style={{ fontWeight: 600, fontSize: 14 }}>近地传播计算引擎基准校验（G-01 ~ G-12）</span>
              </div>
              <button type="button" className="ibtn sq" onClick={() => setKernelOpen(false)} aria-label="关闭基准校验抽屉">
                <X size={15} />
              </button>
            </div>
            <div className="drawer-b" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 12, color: 'var(--c-ink3)', lineHeight: '19px' }}>
                下列 12 项标准基准值由浏览器当前运行的内置近地传播双精度计算引擎实时计算得出，本章各仿真实验中的射线轨迹、地形剖面与链路预算均由同一计算引擎实时求得。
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
                      <span className="num" style={{ color: 'var(--c-beam)', marginRight: 6 }}>{b.id}</span>
                      {b.name}
                    </div>
                    <div className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>规范基准：{b.ref}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, textAlign: 'right' }}>
                    <span className="num" style={{ fontWeight: 600, color: 'var(--c-ok)' }}>{b.val}</span>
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
