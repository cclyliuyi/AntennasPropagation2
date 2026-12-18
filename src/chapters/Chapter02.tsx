import { ChapterQuestionMap } from '../publication/ChapterQuestionMap.tsx';
import { ReadingProofs } from './ch02/ReadingProofs.tsx';
import { PotentialLesson } from './ch02/PotentialLesson.tsx';
import { GreenSolution } from './ch02/GreenSolution.tsx';
import { AxisDecision, DipoleSteps, ProbeReview, SidePrediction, SideScale } from './ch02/ProbeLesson.tsx';
import { radiationSections } from '../data/ch02Outline.ts';
import './ch02/radiation.css';
import './ch02/greenSolution.css';
import './ch02/vectorLab.css';
import { scrollToChapterTarget as jumpTo } from './scrollToChapterTarget.ts';
import { ChapterExperiment } from '../components/lesson/discovery/Discovery.tsx';
import { InquiryLesson } from '../components/lesson/InquiryLesson.tsx';
import { ChapterOpening } from '../publication/ChapterOpening.tsx';
import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { AntennaShowcasePlate } from '../components/AntennaShowcasePlate.tsx';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  FlaskConical,
  Moon,
  ScrollText,
  Sun,
  X,
} from 'lucide-react';
import {
  CH02_APPROX_LEDGER,
  CH02_DERIVATIONS,
  CH02_MICRO_CHECKS,
  CH02_MISCONCEPTIONS,
  CH02_SECTIONS,
  CH02_WHATIFS,
} from '../data/ch02Data.ts';
import type { DerivationStep } from '../data/ch01Data.ts';
import {
  MU0,
  cAbs,
  cScale,
  curlCheckElectric,
  electricWaveImpedance,
  evaluateSmallLoop,
  fieldZoneBoundaries,
  fmtComplexPolar,
  hertzComplexPower,
  hertzFieldsPhasor,
  hertzInstPowerEnvelope,
  hertzRadiationResistance,
  hertzStreamFunction,
  hertzTerms,
  hertzVectorPotential,
  magneticWaveImpedance,
  radiationIntensityFromN,
  radiationVector,
  solveFarFieldMinR,
  solveHertzInwardThreshold,
  computeDirectivity,
  discretizeZWire,
} from '../kernel/radiation/index.ts';
import { Formula } from '../components/Formula.tsx';
import { DerivationTheater } from '../components/DerivationTheater.tsx';
import { MicroCheckGroup, MisconceptionCard, WhatIfStrip } from '../components/PedagogyCards.tsx';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import { ProbeCheck } from './ch02/ProbeCheck.tsx';
import { S1PhaseClocks } from '../components/ch02/S1PhaseClocks.tsx';
import { HertzFieldLines, type HertzProbeState } from '../components/ch02/HertzFieldLines.tsx';
import { S3PoyntingFlow } from '../components/ch02/S3PoyntingFlow.tsx';
import { S4ThreeTermsImpedance } from '../components/ch02/S4ThreeTermsImpedance.tsx';
import { S5FieldZones } from '../components/ch02/S5FieldZones.tsx';
import { S6DualityFlipper } from '../components/ch02/S6DualityFlipper.tsx';
import { S7FarFieldError } from '../components/ch02/S7FarFieldError.tsx';
import { Ch02CurlCheatSheet } from '../components/ch02/Ch02CurlCheatSheet.tsx';
import { Ch02Workshop } from '../components/ch02/Ch02Workshop.tsx';
import { Ch02KnowledgeGraph } from '../components/ch02/Ch02KnowledgeGraph.tsx';
import { MathProse } from '../components/RichText.tsx';
import { PhasorOpening } from '../components/lesson/PhasorOpening.tsx';
import '../styles/phasorOpening.css';
import '../components/ch02/HertzFieldLines.css';

export type ActiveChapterId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

interface Chapter02Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectChapter: (ch: ActiveChapterId, sectionNum?: string) => void;
}


export function Chapter02({ theme, onToggleTheme, onSelectChapter }: Chapter02Props) {
  const [activeSec, setActiveSec] = useState('s2-0');
  const [g1Passed, setG1Passed] = useState(false);
  const [g2Passed, setG2Passed] = useState(false);
  const [g3Passed, setG3Passed] = useState(false);
  const [mcDone, setMcDone] = useState<Record<string, boolean>>({});

  // Spherical curl cheat sheet & floating recipe card & live kernel benchmark drawer
  const [curlOpen, setCurlOpen] = useState(false);
  const [curlRow, setCurlRow] = useState<1 | 2 | 3 | undefined>(3);
  const [recipeOpen, setRecipeOpen] = useState(false);
  const [benchOpen, setBenchOpen] = useState(false);

  // Shared S2 probe state -> drives live D2 [查看数值] evaluations!
  const [s2Probe, setS2Probe] = useState<HertzProbeState>({
    rLambda: 3,
    thetaDeg: 90,
    omegaT: 0,
  });

  // External presets dispatched by Derivations / Misconceptions / What-Ifs / Approx Ledger
  const [s1Preset, setS1Preset] = useState<Record<string, unknown> | null>(null);
  const [s2Preset, setS2Preset] = useState<Record<string, unknown> | null>(null);
  const [s3Preset, setS3Preset] = useState<Record<string, unknown> | null>(null);
  const [s4Preset, setS4Preset] = useState<Record<string, unknown> | null>(null);
  const [s5Preset, setS5Preset] = useState<Record<string, unknown> | null>(null);
  const [s6Preset, setS6Preset] = useState<Record<string, unknown> | null>(null);
  const [s7Preset, setS7Preset] = useState<Record<string, unknown> | null>(null);

  // Keyboard shortcut 'C' toggles spherical curl cheat sheet
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if ((e.key === 'c' || e.key === 'C') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        setCurlOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Scroll spy for left section rail (rAF-throttled to avoid forced reflow per scroll pixel)
  useEffect(() => {
    const ids = CH02_SECTIONS.map((s) => s.id);
    let rafId = 0;
    const measure = () => {
      rafId = 0;
      let cur = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 140) cur = id;
      }
      setActiveSec((prev) => (prev === cur ? prev : cur));
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const dispatchPreset = useCallback((sandboxId: string, preset: Record<string, unknown>, shouldScroll = true) => {
    const stamped = { ...preset, _ts: Date.now() };
    if (sandboxId === 'S1') setS1Preset(stamped);
    else if (sandboxId === 'S2') setS2Preset(stamped);
    else if (sandboxId === 'S3') setS3Preset(stamped);
    else if (sandboxId === 'S4') setS4Preset(stamped);
    else if (sandboxId === 'S5') setS5Preset(stamped);
    else if (sandboxId === 'S6') setS6Preset(stamped);
    else if (sandboxId === 'S7') setS7Preset(stamped);
    if (shouldScroll) {
      if (sandboxId === 'S2') return jumpTo('sbx-S2');
      const el = document.getElementById(`sbx-${sandboxId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, []);

  const showProbe = (probeR: number, probeThetaDeg = 90) => dispatchPreset('S2', {
    probeR, probeThetaDeg, showKr1: true, termShown: 'all', showE: true, showH: true,
    showARings: false, showAProj: false, playing: false,
  });

  const handleMcComplete = useCallback((id: string, ok: boolean) => {
    if (ok) setMcDone((prev) => ({ ...prev, [id]: true }));
  }, []);

  // Live [查看数值] evaluator for every core step of D2 (Iron Rule #1)
  const renderD2StepEval = useCallback(
    (step: DerivationStep) => {
      const r = s2Probe.rLambda;
      const thRad = (s2Probe.thetaDeg * Math.PI) / 180;
      const kr = 2 * Math.PI * r;
      const pot = hertzVectorPotential(r, thRad);
      const fld = hertzFieldsPhasor(r, thRad);
      const onAxis = s2Probe.thetaDeg === 0 || s2Probe.thetaDeg === 180;
      const curl = onAxis ? null : curlCheckElectric(r, thRad);
      if (onAxis && ['D2-s4', 'D2-s5', 'D2-s6', 'D2-s7', 'D2-s8', 'D2-s9'].includes(step.evalKey ?? '')) {
        return <p>在轴线上取极限，横向电场和环向磁场都为零，径向电场为 {fmtComplexPolar(fld.Er, 'V/m', 4)}。横向波阻抗为 0/0，不在这里作相对误差检验。</p>;
      }

      const azOverMu = cScale(pot.Az, 1 / MU0);
      const arOverMu = cScale(pot.Ar, 1 / MU0);
      const athOverMu = cScale(pot.Atheta, 1 / MU0);

      switch (step.evalKey) {
        case 'D2-s1':
          return (
            <div className="num" style={{ display: 'grid', gap: 3 }}>
              <div>当前源参数：I = 1.00 A，ℓ = 0.02λ，探针 (r = {r.toFixed(3)}λ, θ = {s2Probe.thetaDeg}°)</div>
              <div>电距离 kr = {kr.toFixed(4)} rad，ℓ/r = {(0.02 / r).toFixed(4)}。此比值越小，忽略沿线幅度差越有依据。</div>
            </div>
          );
        case 'D2-s2':
          return (
            <div className="num" style={{ display: 'grid', gap: 3 }}>
              <div>A_z / μ = (Iℓ / 4πr) e^(−jkr) = {fmtComplexPolar(azOverMu, 'A', 5)}</div>
              <div>滞后相角 −kr = {(-kr * 180 / Math.PI).toFixed(1)}°</div>
            </div>
          );
        case 'D2-s3':
          return (
            <div className="num" style={{ display: 'grid', gap: 3 }}>
              <div>A_r / μ = A_z cos({s2Probe.thetaDeg}°) / μ = {fmtComplexPolar(arOverMu, 'A', 5)}</div>
              <div>A_θ / μ = −A_z sin({s2Probe.thetaDeg}°) / μ = {fmtComplexPolar(athOverMu, 'A', 5)}</div>
              <div style={{ color: 'var(--c-ok)' }}>核验：√(|A_r|² + |A_θ|²) = {Math.hypot(cAbs(arOverMu), cAbs(athOverMu)).toFixed(5)} == |A_z| = {cAbs(azOverMu).toFixed(5)} ✓</div>
            </div>
          );
        case 'D2-s4':
        case 'D2-s5':
          return (
            <div className="num" style={{ display: 'grid', gap: 3 }}>
              <div>解析公式 H_φ = {fmtComplexPolar({ re: fld.Hphi.re * 1e3, im: fld.Hphi.im * 1e3 }, 'mA/m', 4)}</div>
              <div style={{ color: 'var(--c-ok)' }}>
                四阶数值旋度 (1/μ)∇×A 核验相对差 = {curl?.curlARelDiff.toExponential(2)}
              </div>
            </div>
          );
        case 'D2-s6':
        case 'D2-s7':
        case 'D2-s8':
          return (
            <div className="num" style={{ display: 'grid', gap: 3 }}>
              {s2Probe.thetaDeg === 90 && <div>正侧面 cos θ = 0，径向分量为零。以下残差对整个场进行比较。</div>}
              <div>解析 E_r = {s2Probe.thetaDeg === 90 ? '0 V/m' : fmtComplexPolar(fld.Er, 'V/m', 4)}</div>
              <div>解析 E_θ = {fmtComplexPolar(fld.Etheta, 'V/m', 4)}</div>
              <div style={{ color: 'var(--c-ok)' }}>
                安培旋度核验 (∇×H − jωεE) 相对残差 = {curl?.ampereRelResidual.toExponential(2)}
              </div>
              <div style={{ color: 'var(--c-ok)' }}>
                法拉第旋度核验 (∇×E + jωμH) 相对残差 = {curl?.faradayRelResidual.toExponential(2)}
              </div>
            </div>
          );
        case 'D2-s9':
          return (
            <div className="num" style={{ display: 'grid', gap: 3 }}>
              <div>E · H* = E_r·0 + E_θ·0 + 0·H_φ* ≡ 0（全空间严格正交 ✓）</div>
              <div>当前探针波阻抗 Z_w = E_θ/H_φ = {fmtComplexPolar(electricWaveImpedance(kr).z, 'Ω', 4)}</div>
            </div>
          );
        default:
          return null;
      }
    },
    [s2Probe],
  );

  // Live 12/12 Golden Benchmarks Drawer (G-01..G-12 + live P1 curl check)
  const benchmarks = useMemo(() => {
    if (!benchOpen) return [];
    const rr01 = hertzRadiationResistance(0.1, 'uniform');
    const p02 = hertzComplexPower(1.0);
    const tSqrt2 = hertzTerms(Math.SQRT2);
    const zwE01 = electricWaveImpedance(0.1);
    const zwM1 = magneticWaveImpedance(1.0);
    const fastZ = fieldZoneBoundaries(300, 1.42e9);
    const loop1 = evaluateSmallLoop(0.05, 1);
    const loop3 = evaluateSmallLoop(0.05, 3);
    const env005 = hertzInstPowerEnvelope(0.05);
    const g3Th = solveHertzInwardThreshold(0.01);
    const ffSolved = solveFarFieldMinR(1.0, 5.0);
    const psiZero = hertzStreamFunction(4.4934094579 / (2 * Math.PI), Math.PI / 2, 0, 'all');
    const segs = discretizeZWire(0.02, 1, 'uniform', 1);
    const dir = computeDirectivity((th, ph) => radiationIntensityFromN(radiationVector(segs, th, ph)), 0.02);
    const curlSample = curlCheckElectric(0.6, Math.PI / 3);

    return [
      { id: 'G-01', name: '电基本振子 R_r (0.1λ)', value: `${rr01.toFixed(4)} Ω`, target: '7.8902 Ω', ok: Math.abs(rr01 - 7.89022) < 1e-3 },
      { id: 'G-02', name: 'P_rad (I=1A, ℓ=0.02λ)', value: `${p02.pRadW.toFixed(6)} W`, target: '0.157804 W', ok: Math.abs(p02.pRadW - 0.157804) < 1e-5 },
      { id: 'G-03', name: 'E_θ 括号在 kr=√2 谷值', value: `${tSqrt2.sumOverFar.toFixed(4)}`, target: '0.8660 (√3/2)', ok: Math.abs(tSqrt2.sumOverFar - 0.866025) < 1e-4 },
      { id: 'G-04', name: '波阻抗 Z_w (电0.1 / 磁1)', value: `${zwE01.magOhm.toFixed(1)} / ${zwM1.magOhm.toFixed(2)} Ω`, target: '3730.0 / 532.78 Ω', ok: Math.abs(zwE01.magOhm - 3730.0) < 0.5 && Math.abs(zwM1.magOhm - 532.78) < 0.1 },
      { id: 'G-05', name: '300 m 望远镜 @ 1.42 GHz 远场', value: `${(fastZ.r2M / 1e3).toFixed(1)} km`, target: '852.6 km', ok: Math.abs(fastZ.r2M / 1e3 - 852.6) < 1.0 },
      { id: 'G-06', name: '外推 · 单匝小环 R_r (a=0.05λ)', value: `${loop1.rrOhm.toFixed(3)} Ω`, target: '1.921 Ω', ok: Math.abs(loop1.rrOhm - 1.9212) < 0.005 },
      { id: 'G-07', name: '外推 · 3 匝小环 R_r (a=0.05λ)', value: `${loop3.rrOhm.toFixed(2)} Ω`, target: '17.29 Ω', ok: Math.abs(loop3.rrOhm - 17.291) < 0.02 },
      { id: 'G-08', name: '回流占比 (0.05λ) & G3 门限', value: `${(env005.inwardFraction * 100).toFixed(1)}% / ${g3Th.toFixed(3)}λ`, target: '49.0% / 0.305λ', ok: Math.abs(env005.inwardFraction * 100 - 49.0) < 0.3 && Math.abs(g3Th - 0.3052) < 0.003 },
      { id: 'G-09', name: '远场容差反求 (1% / 5°)', value: `${ffSolved.rMinAmpLambda.toFixed(3)}λ / ${ffSolved.rMinPhaseLambda.toFixed(3)}λ`, target: '1.117λ / 1.833λ', ok: Math.abs(ffSolved.rMinAmpLambda - 1.117) < 0.005 && Math.abs(ffSolved.rMinPhaseLambda - 1.833) < 0.005 },
      { id: 'G-10', name: 'Ψ 零点 (kr=4.4934, ωt=0)', value: `${Math.abs(psiZero).toExponential(1)}`, target: '< 1e-6', ok: Math.abs(psiZero) < 1e-6 },
      { id: 'G-11', name: '通用积分方向性 D₀', value: `${dir.directivity.toFixed(5)}`, target: '1.50000', ok: Math.abs(dir.directivity - 1.5) < 1e-5 },
      { id: 'P1', name: '麦克斯韦四阶旋度残差', value: `${Math.max(curlSample.faradayRelResidual, curlSample.ampereRelResidual).toExponential(1)}`, target: '< 1e-5', ok: Math.max(curlSample.faradayRelResidual, curlSample.ampereRelResidual) < 1e-5 },
    ];
  }, [benchOpen]);

  const passBenchCount = benchmarks.filter((b) => b.ok).length;
  const activeSecIdx = CH02_SECTIONS.findIndex((s) => s.id === activeSec);

  return (
    <MathProse>
    <div style={{ minHeight: '100vh', background: 'var(--c-paper)', color: 'var(--c-ink)' }}>
      {/* Topbar */}
      <header className="topbar">
        <div className="brand">
          <span>天线与电波传播</span>
          <small>第 2 章 · 从电流到辐射场</small>
        </div>

        <ChapterNavControl currentChapter={2} />

        <div className="spacer" />

        <div className="top-actions">
          <button
            type="button"
            className="ibtn sm"
            onClick={() => setCurlOpen(true)}
            title="打开球坐标旋度速查（快捷键 C）"
          >
            <Compass size={13} /> 旋度速查 (C)
          </button>
          <button
            type="button"
            className="ibtn sm"
            onClick={() => setRecipeOpen((v) => !v)}
            title="展开/收起全章公式速查表"
          >
            <ScrollText size={13} /> 公式速查表
          </button>
          <button
            type="button"
            className="ibtn sm"
            onClick={() => setBenchOpen((v) => !v)}
            title="查看第 2 章 12 项标准数值基准实时校验"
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

      {/* Floating Collapsible Recipe Card (Spec §2.1 #6) */}
      {recipeOpen && (
        <aside
          style={{
            position: 'fixed',
            right: 18,
            top: 64,
            zIndex: 45,
            width: 'min(360px, calc(100vw - 36px))',
            background: 'var(--c-panel)',
            border: '1.5px solid var(--c-beam)',
            borderRadius: 10,
            boxShadow: '0 10px 28px rgba(0,0,0,0.14)',
            padding: '12px 14px',
            display: 'grid',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 13, color: 'var(--c-beam)' }}>全章求场公式速查表（源外通用）</strong>
            <button type="button" className="ibtn sm ghost" onClick={() => setRecipeOpen(false)}>
              <X size={13} />
            </button>
          </div>
          <Formula
            tex={String.raw`\mathbf J \xrightarrow{\text{滞后积分}} \T{Avec}{\mathbf A} \xrightarrow{\frac{1}{\mu}\nabla\times} \mathbf H \xrightarrow{\frac{1}{j\omega\varepsilon}\nabla\times} \mathbf E`}
            display
          />
          <div style={{ fontSize: 12, color: 'var(--c-ink2)', borderTop: '1px solid var(--c-rule)', paddingTop: 6 }}>
            <strong>远场捷径（D7）：</strong>
            <Formula tex={String.raw`E_\theta\approx -j\omega A_\theta,\ E_\varphi\approx -j\omega A_\varphi,\ \mathbf H\approx \frac{1}{\eta}\hat{\mathbf r}\times\mathbf E`} />
          </div>
        </aside>
      )}

      {/* Live Kernel Benchmark Drawer */}
      {benchOpen && (
        <div
          role="dialog"
          aria-label="第 2 章标准数值基准校验抽屉"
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
            style={{ width: 'min(780px, 100%)', maxHeight: '85vh', overflowY: 'auto', margin: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-h">
              <FlaskConical size={14} style={{ color: 'var(--c-beam)' }} />
              <span>第 2 章标准数值基准实时校验（{passBenchCount} / {benchmarks.length} 通过 · P1 麦克斯韦方程残差检验）</span>
              <span style={{ flex: 1 }} />
              <button type="button" className="ibtn sm ghost" onClick={() => setBenchOpen(false)}>
                <X size={14} /> 关闭
              </button>
            </div>
            <div className="card-b" style={{ display: 'grid', gap: 6 }}>
              {benchmarks.map((b) => (
                <div
                  key={b.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '56px 1fr 170px 140px 28px',
                    gap: 8,
                    alignItems: 'center',
                    padding: '6px 10px',
                    borderRadius: 6,
                    background: 'var(--c-sunk)',
                    fontSize: 12.5,
                  }}
                >
                  <strong className="num">{b.id}</strong>
                  <span>{b.name}</span>
                  <span className="num" style={{ color: 'var(--c-beam)', fontWeight: 600 }}>{b.value}</span>
                  <span className="num" style={{ color: 'var(--c-ink3)' }}>{b.target}</span>
                  <CheckCircle2 size={15} style={{ color: b.ok ? 'var(--c-ok)' : 'var(--c-warn)' }} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Spherical Curl Cheat Sheet Modal */}
      <Ch02CurlCheatSheet open={curlOpen} activeRow={curlRow} onClose={() => setCurlOpen(false)} />

      {/* Unified Left Causal-Chain Tick Rail */}
      <nav className="rail" aria-label="第 2 章因果导轨">
        {CH02_SECTIONS.map((s, idx) => {
          const isOn = activeSec === s.id;
          const isDone = idx < activeSecIdx;
          return (
            <a
              key={s.id}
              href={`#${s.id}`}
              data-l={s.mainline ?? 'potential'}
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

      {/* Main content shell */}
      <div className="ch02-shell">
        <main className="ch02-main">
          <section id="s2-0" className="ch02-sec">
            <ChapterOpening chapter={2} />
            <ChapterHeroStage stageId="ch02" />
            <article className="r2-reading">
              <h2 className="r2-title"><span>2.0</span>一段电流，三米之外</h2>
              <p>先选“无功近场 0.35”，再向外拖动探针，越过参考球面。你能从读数上指出它越过球面的那一刻吗？图上用 <Formula tex="kr=2\pi r/\lambda"/> 衡量距离。这里只看球面附近，三米处的场留到 S2 测量。如果读数连续变化，给近场和远场划界的依据又是什么？</p>
              <p>第一章里，我们知道了振荡电荷可以辐射。现在请你在接通电源之前，预测三米之外的电场和磁场。如果能算准，就有机会在制造天线之前判断它能把能量送到哪里。</p>
              <div className="r2-key">
                <strong>这一章只给你电流和几何条件</strong>
                <p>将第一章的短电流元置于自由空间原点。为方便使用球坐标，取电流参考方向为 z 轴，探针仍在正侧面。设电流沿线均匀，峰值 1 A，波长 1 m，频率约 300 MHz。</p>
                <Formula display tex="\begin{aligned}I(t)&=I_0\cos\omega t,\quad \ell=2\,\mathrm{cm}\\r&=3\,\mathrm{m},\quad\theta=90^\circ\end{aligned}"/>
              </div>
              <p>先预测一点的读数，再算穿过整个球面的功率。最后还要判断，如果探针只关心幅度，和要求它同时测准相位，三米这个距离是否都够用。</p>
            </article>
            <ChapterQuestionMap chapter={2} />
          </section>

          <section id="s2-1" className="ch02-sec">
            <h2 className="r2-title"><span>2.1</span>{radiationSections[1][1]}</h2>
            <p>已知量只有沿 z 方向的电流，目标却是三米外的电场和磁场。先试着直接求磁场，看看哪一步要对导线上的电流求导。再换一条路，先求一个矢量磁位的分量，能否把求导留到探针所在的地方？</p>
            <nav aria-label="求场方法的六个问题" className="r2-links">
              {[['source', '已知什么'], ['direct', '直接求磁场'], ['curl', '旋度与散度'], ['scalar', '标量电位'], ['gauge', '规范自由度'], ['lorenz', '洛伦茨规范']].map(([key, label]) =>
                <button type="button" key={key} onClick={() => jumpTo('r2-' + key)}>{label}</button>)}
            </nav>
            <ReadingProofs><PotentialLesson/></ReadingProofs>
            <ProbeCheck ask="把短导线绕 y 轴转过 90°，使电流沿 x 轴。仍在自由空间，先求哪个分量？" answer={1} choices={[
              ['仍求 A_z', 'z 是原导线的方向。把新电流写到式（2.1-7）右端，只有 x 分量有源。'],
              ['只求 A_x', '洛伦茨规范下三个方程独立。没有入射波时，由 J_x 求出 A_x 就能恢复源外的场。'],
              ['三个都要独立求解', '电场和磁场可以各有多个分量。先数一数源项有几个分量，再决定要解几次波动方程。'],
            ]}/>
            <p>把导线转回 z 方向，再让它离探针远一个波长。传播要多用一个周期，只有空间导数和波数的方程怎样记录这段延迟？</p>

            <MicroCheckGroup
              section="2.1"
              checks={CH02_MICRO_CHECKS.filter((m) => m.section === '2.1')}
              completedIds={mcDone}
              onComplete={handleMcComplete}
            />
          </section>

          <section id="s2-2" className="ch02-sec">
            <InquiryLesson id="2.1" />
            <p>固定接收时刻为 120 ns。源距探针 3 m 时，应该取约 110 ns 的电流。换到 15 m 处，取样时刻变成约 70 ns。图里的历史波形只用来标记时刻。对单频源，这个时间差会写进相位。</p>
            <ReadingProofs><article className="r2-reading"><GreenSolution/></article></ReadingProofs>
            <h3>用时钟核对传播相位</h3>
            <p>点“复位到 1λ”，源的指针停在 0°。先选 1.25λ，记下相对源的相位。再选 2.25λ，观察延迟和钟面大小。若仪器只记相位、不测幅度，能分清这两处吗？</p>
            <DerivationTheater fullReading
              spec={CH02_DERIVATIONS.D1}
              onSyncSandbox={dispatchPreset}
            />
            <p>1.3 节用脉冲认出了同一个峰。现在两台记录仪都只能记录 2T。选“高斯脉冲”，这次的源电流在 0.60T 达峰。从零时刻开机，能记到几处的峰值？拖动记录窗的起点，试着把两处的峰都收进来。</p>
            <S1PhaseClocks
              externalPreset={s1Preset}
              g1Passed={g1Passed}
              onG1Pass={() => setG1Passed(true)}
            />
            <ProbeCheck ask="两个接收点的单频相位相同，源强未知。怎样只用时间记录判断哪个点离源更远？" answer={2} choices={[
              ['再读一次相位', '两处相差整数个周期时，两个指针会一直同步。回到 S1，在 1.25λ 与 2.25λ 之间切换。'],
              ['看哪支指针转得慢', '两处的指针都由同一个频率驱动。距离改变延迟，转速仍然相同。'],
              ['用同一次脉冲的到达时刻', '在时钟同步、只有一条直达路径时，晚到的那一路更远。把记录窗移到 1T 至 3T，1.85T 和 2.85T 的峰都能记到。两峰相隔 1T，路程就相差一个波长。'],
            ]}/>
            <p>至此，三米外的矢量磁位已经可以写出来了。探针实际测的是场。对带着传播延迟的势取两次旋度，距离会以哪些幂次出现？</p>

            <MisconceptionCard
              item={CH02_MISCONCEPTIONS.M1}
              onTryPreset={(sbx, preset) => dispatchPreset(sbx, preset)}
            />


            <MicroCheckGroup
              section="2.2"
              checks={CH02_MICRO_CHECKS.filter((m) => m.section === '2.2')}
              completedIds={mcDone}
              onComplete={handleMcComplete}
            />
          </section>

          <section id="s2-3" className="ch02-sec">
            <article className="r2-reading">
              <h2 className="r2-title"><span>2.3</span>{radiationSections[3][1]}</h2>
              <p>把三米外的探针沿正侧面移到离电流元中心 15.92 cm 的地方。横向电场的三项恰好等幅，每支箭头都长 1。这三项是同一方向的电场，箭头的转角表示相位差。合起来有 3 那么长吗？选“等长处”，点<strong>“首尾相接”</strong>，看箭头的尖端落在哪里。</p>
            </article>
            <InquiryLesson id="2.2" opening={PhasorOpening} onTransfer={r => showProbe(r)}
              renderReading={(picture, notebook, radius, _setRadius, observation) => <>
                {picture}
                {observation?.kind === 'sum' && observation.joined && <SideScale r={radius}/>}
                <DipoleSteps/>
                <article className="r2-reading">
                  <div className="r2-links">
                    <button type="button" onClick={() => onSelectChapter(1, '1.6')}>回看 1.6　为什么先叠加场，再求功率？</button>
                  </div>
                  <DerivationTheater fullReading
                    spec={CH02_DERIVATIONS.D2}
                    renderStepEval={renderD2StepEval}
                    onSyncSandbox={dispatchPreset}
                    onStepActive={(step) => {
                      if (step.curlRow) setCurlRow(step.curlRow);
                    }}
                    onOpenCurlSheet={(row) => {
                      if (row) setCurlRow(row);
                      setCurlOpen(true);
                    }}
                  />
                </article>
                <SidePrediction showProbe={showProbe}/>
                <article className="r2-reading">
                  <h3>2.3.4　三米外的探针究竟读到多少？</h3>
                  <p>回到章首的测点。波长 1 m，电流峰值 1 A。点“复位”，记下正侧面的电场峰值。保持距离 3 m，只把方向换到“轴上 0°”。三个分量中，哪一个还在？</p>
                </article>
                <HertzFieldLines id="sbx-S2" externalPreset={s2Preset} probe={s2Probe} onProbeChange={setS2Probe}/>
                <article className="r2-reading">
                  <p>在正侧面，<Formula tex="\theta=90^\circ"/>，径向电场为零。把 <Formula tex="kr=6\pi"/> 代入场解，得到两个非零分量的峰值。也可以回到上方的详细推导，点“查看数值”，代入 S2 的当前测点。</p>
                  <Formula display tex="|E_\theta|\approx 1.254\,\mathrm{V/m},\qquad |H_\varphi|\approx 3.338\,\mathrm{mA/m}" />
                  <details className="r2-proof">
                    <summary>把数值逐个代入，核对峰值与单位</summary>
                    <p>在正侧面，<Formula tex="\sin\theta=1"/>。用 <Formula tex="x=1/(6\pi)"/> 表示相对感应项，提出公共幅度 <Formula tex="h=kI_0\ell/(4\pi r)=1/300\,\mathrm{A/m}"/>。传播相位因子与 j 的模都为 1。</p>
                    <Formula display tex="|H_\varphi|=h\sqrt{1+x^2}=3.338\,\mathrm{mA/m}"/>
                    <Formula display tex="|E_\theta|=\eta_0 h\sqrt{(1-x^2)^2+x^2}\approx1.254\,\mathrm{V/m}"/>
                    <p>两个分量取模时都先平方实部和虚部，再把平方和开方。正侧面 <Formula tex="\cos\theta=0"/>，所以径向电场为零。</p>
                  </details>
                  <AxisDecision showProbe={showProbe}/>
                  <div className="r2-links">
                    <button type="button" onClick={() => onSelectChapter(1, '1.5')}>回看 1.5　为什么轴线上没有辐射场？</button>
                  </div>
                  <details className="r2-proof">
                    <summary>再试一次，比较读数并记下理由</summary>
                    {notebook}
                  </details>
                </article>
              </>}/>
            <MisconceptionCard item={CH02_MISCONCEPTIONS.M4} onTryPreset={dispatchPreset}/>
            <MicroCheckGroup section="2.3" checks={CH02_MICRO_CHECKS.filter(m => m.section === '2.3')}
              completedIds={mcDone} onComplete={handleMcComplete}/>
            <article className="r2-reading">
              <p>回到三米外的正侧面。完整场解给出 1.254 V/m。若只取辐射项，峰值约为 1.256 V/m，只差约 0.002 V/m。沿用第一章的平面波近似，把峰值的平方除以 <Formula tex="2\eta_0"/>，得到平均功率密度约为 <strong>2.09 mW/m²</strong>。把探针移近，电场和磁场有了明显的相位差。怎样算出真正向外传递的平均功率？</p>
            </article>
          </section>

          <section id="s2-4" className="ch02-sec">
            <InquiryLesson id="2.5" />
            <h3>2.4.1　为什么相位会影响净能流？</h3>
            <p>沿用图中的约定，磁场滞后电场 <Formula tex="\delta"/>。两场峰值分别为 2 V/m 和 1 A/m。错开四分之一周期后，在 <Formula tex="t=T/8"/> 时，两场都为正，瞬时能流为 +1 W/m²。为什么一个周期的平均值却为零？</p>
            <Formula display tex="\cos\omega t\cos(\omega t-\delta)=\tfrac12\cos\delta+\tfrac12\cos(2\omega t-\delta)"/>
            <p>第二项平均为零，第一项取决于相位差。相量相乘时，为了得到相位差要对其中一个取共轭。我们用的是峰值，所以还要乘上二分之一。能量的流向由叉积给出。</p>
            <div className="r2-key">
              <Formula display tex="\mathbf S_c=\tfrac12\mathbf E\times\mathbf H^*,\qquad\langle\mathbf S\rangle=\operatorname{Re}\mathbf S_c"/>
              <p>实部是周期平均能流密度。虚部与电场和磁场的储能交换有关。某一瞬间有能量回到源附近，与一个周期内有净能量向外流动可以同时发生。</p>
            </div>
            <h3>2.4.2　从一点的能流算到整个球面</h3>
            <p>垂直穿过球面的只有径向分量。令 <Formula tex="x=1/(kr)"/>，把电流元的两个横向场代入。两者公共的传播相位乘以其共轭后正好消去。</p>
            <Formula display tex="(1-jx-x^2)(1+jx)=1-jx^3"/>
            <p>前面的幅度因子还含有 <Formula tex="1/r^2"/>。因此平均径向能流密度随 <Formula tex="1/r^2"/> 减小，径向虚部随 <Formula tex="1/r^5"/> 减小。乘球面面积元后，前者的半径因子消去，后者留下 <Formula tex="1/r^3"/>。</p>
            <Formula display tex="\langle S_r\rangle=\frac{\eta}{2}\left|\frac{kI\ell}{4\pi r}\right|^2\sin^2\theta"/>
            <p>为了数清穿出球面的功率，把每一小块面积乘以当地的平均径向能流密度再求和。小块面积随纬圈大小改变，必须保留面积元中的正弦因子。</p>
            <Formula display tex="P_{\rm rad}=\int_0^{2\pi}\!\int_0^\pi\langle S_r\rangle r^2\sin\theta\,\mathrm{d}\theta\,\mathrm{d}\varphi=\frac{\pi\eta}{3}\left|\frac{I\ell}{\lambda}\right|^2"/>
            <p>回到电路端，设想同样的电流峰值流过一个电阻，消耗的平均功率恰好等于辐射功率。令 <Formula tex="P_{\rm rad}=|I|^2R_{\rm r}/2"/> 就能求出<strong>辐射电阻</strong>。它量度能量离开天线的速率，导线发热还要另算。</p>

            <DerivationTheater fullReading
              spec={CH02_DERIVATIONS.D6}
              onSyncSandbox={dispatchPreset}
            />

            <p>先点“复位到 3 m”，再点“移到 6 m”。正侧面每平方米通过的平均功率变成几分之一？整个球面呢？再选“移到 5 cm”，拖动源相位，或直接点“停在功率谷底”。这时瞬时总功率变成负值，切到“时间平均”，还有能量净流回源吗？</p>
            <p>这里用理想点源，2 cm 是电流矩的等效长度。若换成有限导线，在 5 cm 处还要检查实际电流分布对读数的影响。</p>
            <S3PoyntingFlow
              externalPreset={s3Preset}
              g3Passed={g3Passed}
              onG3Pass={() => setG3Passed(true)}
            />

            <div className="r2-key">
              <strong>把三米侧面的读数与总功率放在一起</strong>
              <p>三米处正侧面的平均能流密度约为 2.09 mW/m²，六米处约为 0.523 mW/m²。球面积也扩大到四倍，积分后的净功率就没变。取 <Formula tex="\eta_0=376.73\,\Omega"/>，将 2 cm 和 1 A 代入球面积分，得到 <strong>0.1578 W</strong>，相应的辐射电阻约为 <strong>0.3156 Ω</strong>。</p>
              <p>5 cm 处，横向电场和磁场的相位差接近 90°，还没有恰好相差 90°。虽然储能交换占主导，正侧面的平均能流密度仍约为 7.53 W/m²，整球平均向外送出的功率仍是 0.1578 W。</p>
              <p>如果同样长的导线上电流从中心峰值线性降到两端的零，电流的沿线积分减半。在这个短振子近似下，场幅减半，辐射功率变成原来的四分之一。以中心电流为基准的辐射电阻也降为四分之一，约为 0.0789 Ω。</p>
              <button type="button" className="ibtn sm ghost" onClick={() => onSelectChapter(1, '1.4')}>回看 1.4　加速电荷的拉莫尔公式</button>
            </div>
            <ProbeCheck ask="仍用均匀电流元，若电流表显示 1 A 有效值，平均辐射功率是多少？" answer={1} choices={[
              ['约 0.158 W', '刚才的 1 A 是峰值。现在电流有效值为 1 A，峰值要乘 √2，功率随之加倍。'],
              ['约 0.316 W', '用有效值直接算 I²Rᵣ。若回到峰值公式，就把 √2 A 代入，再除以 2。'],
              ['约 0.631 W', '把有效值换成峰值后，平方要除以 2 才得到周期平均。球面的位置不会再带来一个倍数。'],
            ]}/>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 14, margin: '16px 0' }}>
              <MisconceptionCard
                item={CH02_MISCONCEPTIONS.M5}
                onTryPreset={(sbx, preset) => dispatchPreset(sbx, preset)}
              />
              <MisconceptionCard
                item={CH02_MISCONCEPTIONS.M9}
                onTryPreset={(sbx, preset) => dispatchPreset(sbx, preset)}
              />
            </div>


            <MicroCheckGroup
              section="2.4"
              checks={CH02_MICRO_CHECKS.filter((m) => m.section === '2.4')}
              completedIds={mcDone}
              onComplete={handleMcComplete}
            />
            <p>上面把电流沿直线积分。若导线首尾相接，绕一圈后各段的方向相互抵消，小环还会向外送出功率吗？</p>
          </section>

          <section id="s2-5" className="ch02-sec">
            <InquiryLesson id="2.4" />
            <h3>2.5.1　把电流从一条线改成一个闭合环</h3>
            <p>把两段平行、反向的电流放得很近，远处的场会部分抵消。对小环来说，如果把沿环各处的传播距离完全看成相等，闭合路径上各个方向的电流元之和恰好为零。要算出第一个非零贡献，就得保留微小的相位差。</p>
            <p>设单匝环足够小，周长远小于波长，环上电流近似同相且均匀。用右手沿电流弯曲四指，拇指给出环面法向。把电流乘面积得到磁偶极矩 <Formula tex="\mathbf m=IS\hat{\mathbf n}"/>。在远场、固定频率和方向下，场幅正比于磁矩大小，所以面积加倍，功率变成四倍。</p>
            <AntennaShowcasePlate antennaId="dipole-loop" />

            <h3>2.5.2　怎样用已知的电流元解求小环的场？</h3>
            <p>在均匀无源区，把 <Formula tex="\mathbf E"/> 换成 <Formula tex="-\eta\mathbf H"/>，同时把 <Formula tex="\mathbf H"/> 换成 <Formula tex="\mathbf E/\eta"/>。两个旋度方程仍然成立。阻抗因子使单位一致，负号保证旋度的方向正确。</p>
            <p>把小环按最低阶磁偶极子近似处理，令环轴与原电流元同向。把电流元的电场线与小环的磁场线放在一起看。它们在轴上都有辐射零点，远区电场的极化方向却互相垂直。近处，短电流元的电场较强，小环则更适合与邻近线圈进行磁耦合。</p>
            <DerivationTheater fullReading
              spec={CH02_DERIVATIONS.D5}
              onSyncSandbox={dispatchPreset}
            />

            <p>若读卡器的外壳装不下更大的线圈，能否在原位多绕两匝？点“复位到单匝”，再选“同尺寸三匝”。保持每匝电流相同且同相，先看磁矩增加几倍，再读辐射电阻。</p>
            <S6DualityFlipper externalPreset={s6Preset} />
            <p>半径保持 0.01λ，三匝环的周长按每匝算仍为 0.063λ。总磁矩 <Formula tex="NIS"/> 变成三倍，以相同电流为基准的辐射电阻就从约 3.07 mΩ 增至 27.67 mΩ。多绕两匝也会改变电感和损耗。若电源只能维持 1/2 A，仍值得加这两匝吗？在 S6 只改电流，核对功率比是否等于 9 × (1/2)²。</p>
            <ProbeCheck ask="若三匝环中的电流恰好降为单匝时的三分之一，远处同方向的场幅怎样变？" answer={0} choices={[
              ['不变', '匝数乘三，电流除以三，磁矩 NIS 不变。相同频率、方向和距离下，辐射场幅不变。'],
              ['增至三倍', '只有保持电流为 1 A，三匝的场幅才是单匝的三倍。此题电流降为三分之一，要重新计算磁矩。'],
              ['减到三分之一', '每一匝贡献的场幅确实降为三分之一。三匝同相，三个场还要相加。'],
            ]}/>

            <details className="card" style={{ margin: '16px 0', padding: '10px 14px' }}>
              <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 13.5 }}>磁流 M 是否真实存在？第六章的等效原理会用到它</summary>
              <p style={{ fontSize: 13, lineHeight: '22px', color: 'var(--c-ink2)', marginTop: 8 }}>
                自然界迄今没有发现磁单极子，所以宏观上不存在“传导磁流”。在磁偶极子近似下，电小环的外场可以用一小段假想磁流元 <Formula tex={String.raw`I_m\ell = j\omega\mu IS`} /> 来表示。到第 6 章（口径天线）时，惠更斯等效原理会把口径切向电场等效成面磁流 <Formula tex={String.raw`\mathbf M_s = -\hat{\mathbf n}\times\mathbf E`} />，让对偶成为解决喇叭、缝隙、微带贴片辐射的工具。
              </p>
            </details>

            <MisconceptionCard
              item={CH02_MISCONCEPTIONS.M6}
              onTryPreset={(sbx, preset) => dispatchPreset(sbx, preset)}
            />

            <p>手机靠近 NFC 读卡器时，线圈之间主要靠近场磁耦合。若换成在远处读取的标签，就要检查辐射项能否代表实际的场。用什么标准判断“足够远”？</p>

            <MicroCheckGroup
              section="2.5"
              checks={CH02_MICRO_CHECKS.filter((m) => m.section === '2.5')}
              completedIds={mcDone}
              onComplete={handleMcComplete}
            />
          </section>

          <section id="s2-6" className="ch02-sec">
            <InquiryLesson id="2.3" />

            <h3>2.6.1　能忽略哪几项，先看允许多大误差</h3>
            <p>
              “足够远”要看两件事。对单个电流元，感应项和准静态项要小到可以忽略。对整副天线，还要检查图中边缘和中心到探针的路程差。
              我们先用电流元的场解检验第一条，再回到图中的口径。
            </p>
            <p>
              用辐射项作参照，横向电场三项的幅度之比为 <Formula tex="1:1/(kr):1/(kr)^2" />。
              当 <Formula tex="kr\ll 1" /> 时，电场的准静态项占主导，横向电场和磁场的相位相差接近 90°，能量主要在近处往返交换。
              随着距离增加，感应项和准静态项比辐射项衰减得更快。
            </p>
            <p>
              在 <Formula tex="kr=1" /> 处，三项等幅，合成场和辐射项的幅度碰巧相等，相位却差了 90°。因此这里还不能直接套用平面波关系。
              在远离振子轴线且 <Formula tex="kr\gg 1" /> 时，横向电场与磁场才趋于同相，波阻抗 <Formula tex="E_\theta/H_\varphi" /> 趋近真空波阻抗 <Formula tex="\eta_0\approx377\,\Omega" />。
            </p>

            <DerivationTheater fullReading
              spec={CH02_DERIVATIONS.D3}
              onSyncSandbox={dispatchPreset}
            />

            <p>在 S4 选“复位到等长处”，只看横向电场幅度与辐射项幅度的比值。再选“三米正侧面”。两个位置的比值都接近 1，电振子波阻抗的相角也同样接近零吗？</p>
            <p>再切到径向电场的两项，保持三米的距离，从正侧面转到轴上。两项都带着 <Formula tex="\cos\theta"/>，哪一个方向才能看见它们？</p>
            <S4ThreeTermsImpedance
              externalPreset={s4Preset}
              g2Passed={g2Passed}
              onG2Pass={() => setG2Passed(true)}
            />

            <div className="r2-key">
              <strong>三米够远吗？先问仪器测什么</strong>
              <p>令 <Formula tex="x=1/(kr)"/>。将辐射项归一为 1，完整横向电场是 <Formula tex="1-jx-x^2"/>。幅度误差比较两支箭头的长度，复场误差还要计入方向差，以下都用辐射项的模作分母。</p>
              <Formula display tex="\epsilon_{\rm amp}=\left|\sqrt{(1-x^2)^2+x^2}-1\right|,\qquad \epsilon_{\rm phasor}=\sqrt{x^2+x^4}"/>
              <p>三米处 <Formula tex="kr=6\pi"/>。两种误差分别约为 <strong>0.14%</strong> 和 <strong>5.31%</strong>。容差为 5% 时，只测幅度已经够用，要保留复场就还需后退。</p>
            </div>
            <p>同一条测轨，换一份验收单。仍用波长 1 m 的电流元，要求幅度误差不超过 1%，相位误差不超过 5°，无功功率的绝对值不超过辐射功率的 1%。点“复位到 3λ”，再只改“相位限差 2°”。为什么仪器读数没变，验收结论却变了？</p>
            <S7FarFieldError externalPreset={s7Preset} />
            <ProbeCheck ask="测轨只能延长到 4 m。幅度限差仍为 1%，相位限差为 2°，该怎样交付测量结果？" answer={2} choices={[
              ['按远场公式交付', '三米处的幅度误差只有约 0.14%，相位误差却有 3.05°。点“移到 4λ”，相位误差仍约 2.28°。'],
              ['把源电流减半', '精确场和辐射项同时减半，二者的相位差不变。'],
              ['保留完整场解并注明测距', '相位限差要求至少约 4.56λ。4 m 处需保留感应项和准静态项。若一定要直接套用远场公式，可另选更长的测轨。'],
            ]}/>
            <h3>2.6.2　口径加倍，探针要后退多远？</h3>
            <p>
              设口径直径为 <Formula tex="D_a" />，探针在口径中心的法线上，距离为 <Formula tex="r" />。
              边缘的波比中心的波多走一小段。由勾股定理，当 <Formula tex="r\gg D_a/2" /> 时，
            </p>
            <Formula display tex="\Delta r=\sqrt{r^2+(D_a/2)^2}-r\approx\frac{D_a^2}{8r}" />
            <p>
              若允许的最大相位差为 22.5°，路差就不能超过一个波长的十六分之一。代入上式，得到常用的远场参考距离 <Formula tex="r_2=2D_a^2/\lambda" />。
              图中波长为 3 cm，口径从 30 cm 增至 60 cm，参考距离就从 <strong>6 m 增至 24 m</strong>。若只把距离加倍，路差仍约为原来的两倍。
            </p>
            <p>
              对电尺寸较大的天线，工程上常用 <Formula tex="r_1=0.62\sqrt{D_a^3/\lambda}" /> 估计无功近场的外边界。
              在它与 <Formula tex="r_2" /> 之间的辐射近场，方向图仍随距离变化。进入远场后，归一化方向图才近似稳定。
              对很小的天线，还得回到电流元的场解检查各项，单看口径路差容易低估所需的测量距离。
            </p>

            <DerivationTheater fullReading
              spec={CH02_DERIVATIONS.D4}
              onSyncSandbox={dispatchPreset}
            />

            <p>回到节首的口径天线。先点“复位到 30 cm”，核对测距 6 m 时的相位差。再点“加宽到 60 cm”。原测轨能接长到 12 m，够不够？选 24 m 复核。换成电小天线，再看为什么即使边缘与中心几乎同相，探针也不能无限靠近。</p>
            <S5FieldZones externalPreset={s5Preset} />

            <h3>2.6.3　远处怎样少算两次旋度？</h3>
            <p>整副天线的不同位置到探针的距离都接近 r。振幅里的微小距离差可以忽略，传播相位对距离却敏感得多。将距离展开，保留沿观察方向的一阶投影。</p>
            <Formula display tex="\frac{e^{-jkR}}{R}\approx\frac{e^{-jkr}}r\,e^{jk\hat{\mathbf r}\cdot\mathbf r'}"/>
            <p>这样，源的各段仍带着不同相位。积分之后，远处的波在局部近似为平面波，磁场由横向电场确定。这里必须先取矢量位的横向分量，纵向的首项会被标量电位的梯度抵消。</p>
            <Formula display tex="\begin{aligned}\mathbf E_{\rm far}&amp;\approx-j\omega[\mathbf A-\hat{\mathbf r}(\hat{\mathbf r}\cdot\mathbf A)]\\ \mathbf H_{\rm far}&amp;\approx\hat{\mathbf r}\times\mathbf E_{\rm far}/\eta\end{aligned}"/>
            <DerivationTheater fullReading
              spec={CH02_DERIVATIONS.D7}
              onSyncSandbox={dispatchPreset}
            />

            <p>现在把暗室长度限定为 6 m。保持天线外形不动，只提高频率，刚才忽略的边缘路差还能忽略吗？下表可回查各个近似的适用条件。</p>

            {/* Interactive Approximation Ledger A1-A8 (Iron Rule #4) */}
            <details className="r2-proof" id="ch02-approx-ledger">
              <summary>回查 A1–A8 的条件与误差，打开相应实验</summary>
              <div className="card-b" style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                  <thead>
                    <tr style={{ borderBottom: '1.5px solid var(--c-rule2)', textAlign: 'left', color: 'var(--c-ink2)' }}>
                      <th style={{ padding: '6px 8px' }}>编号</th>
                      <th style={{ padding: '6px 8px' }}>出处</th>
                      <th style={{ padding: '6px 8px' }}>丢掉了什么</th>
                      <th style={{ padding: '6px 8px' }}>成立条件</th>
                      <th style={{ padding: '6px 8px' }}>误差可视化</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CH02_APPROX_LEDGER.map((row) => (
                      <tr key={row.id} style={{ borderBottom: '1px solid var(--c-rule)' }}>
                        <td className="num" style={{ padding: '8px', fontWeight: 700, color: 'var(--c-approx)' }}>{row.id}</td>
                        <td className="num" style={{ padding: '8px', color: 'var(--c-ink3)' }}>{row.source}</td>
                        <td style={{ padding: '8px' }}>{row.drop}</td>
                        <td className="num" style={{ padding: '8px', color: 'var(--c-ink2)' }}>{row.condition}</td>
                        <td style={{ padding: '8px' }}>
                          <button
                            type="button"
                            className="ibtn sm"
                            onClick={() => dispatchPreset(row.meter, row.preset)}
                          >
                            打开 {row.meter} 误差计
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            {/* What-If 5-button strip */}
            <WhatIfStrip
              items={CH02_WHATIFS}
              onApply={(sbx, preset) => dispatchPreset(sbx, preset)}
            />

            <details className="r2-proof">
            <summary>大阵列的近场聚焦与相位误差</summary>
            <div className="t2-cross-link-bar">
              <div>
                <strong>6G 前沿延伸 · 当远场边界 <Formula tex="2D^2/\lambda" /> 膨胀至数十米</strong>
                <span>
                  当终端位于大阵列的辐射近场时，沿用平面波近似会损失多少聚焦增益？
                </span>
              </div>
              <button
                type="button"
                className="ibtn sm"
                onClick={() => onSelectChapter(8)}
              >
                前往第 8 章 §8.1 体验近场球面聚焦 →
              </button>
            </div>

            <div className="row" style={{ gap: 8, margin: '12px 0' }}>
              <button className="ibtn sm" type="button" onClick={() => onSelectChapter(5)}>到第五章观察阵列边缘的相位误差</button>
            </div>
            </details>

            <MisconceptionCard
              item={CH02_MISCONCEPTIONS.M7}
              onTryPreset={(sbx, preset) => dispatchPreset(sbx, preset)}
            />

            <div id="s2-w" data-section="2.6">
              <p>只沿用 6 m 的测距。现在换一副口径 0.50 m 的天线，先在 3 GHz 检查，再升到 12 GHz。</p>
              <InquiryLesson id="2.6" />
              <Ch02Workshop />
            </div>

            <MicroCheckGroup
              section="2.6"
              checks={CH02_MICRO_CHECKS.filter((m) => m.section === '2.6')}
              completedIds={mcDone}
              onComplete={handleMcComplete}
            />
          </section>

          <section id="s2-r" className="ch02-sec">
            <ChapterExperiment id="2.7" />
            <ProbeReview />
            <Ch02KnowledgeGraph onJumpSection={jumpTo} onSelectChapter={onSelectChapter} />
          </section>
        </main>
      </div>
    </div>
      </MathProse>
  );
}
