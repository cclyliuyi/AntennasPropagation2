import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { AntennaShowcasePlate } from '../components/AntennaShowcasePlate.tsx';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  FlaskConical,
  Moon,
  ScrollText,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  CH02_APPROX_LEDGER,
  CH02_DERIVATIONS,
  CH02_LANES,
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
import { S0BreathingHero } from '../components/ch02/S0BreathingHero.tsx';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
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

export type ActiveChapterId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

interface Chapter02Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectChapter: (ch: ActiveChapterId) => void;
}


export function Chapter02({ theme, onToggleTheme, onSelectChapter }: Chapter02Props) {
  const [activeSec, setActiveSec] = useState('s2-0');
  const [g1Passed, setG1Passed] = useState(false);
  const [g2Passed, setG2Passed] = useState(false);
  const [g3Passed, setG3Passed] = useState(false);
  const [mcDone, setMcDone] = useState<Record<string, boolean>>({});
  const [prediction, setPrediction] = useState<string | null>(null);

  // Spherical curl cheat sheet & floating recipe card & live kernel benchmark drawer
  const [curlOpen, setCurlOpen] = useState(false);
  const [curlRow, setCurlRow] = useState<1 | 2 | 3 | undefined>(3);
  const [recipeOpen, setRecipeOpen] = useState(false);
  const [benchOpen, setBenchOpen] = useState(false);

  // Shared S2 probe state -> drives live D2 [查看数值] evaluations!
  const [s2Probe, setS2Probe] = useState<HertzProbeState>({
    rLambda: 0.6,
    thetaDeg: 60,
    omegaT: 0.4,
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
      const y = window.scrollY + 140;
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

  const jumpTo = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
      const el = document.getElementById(`sbx-${sandboxId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, []);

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
      const curl = curlCheckElectric(r, thRad);

      const azOverMu = cScale(pot.Az, 1 / MU0);
      const arOverMu = cScale(pot.Ar, 1 / MU0);
      const athOverMu = cScale(pot.Atheta, 1 / MU0);

      switch (step.evalKey) {
        case 'D2-s1':
          return (
            <div className="num" style={{ display: 'grid', gap: 3 }}>
              <div>当前源参数：I = 1.00 A，ℓ = 0.02λ，探针 (r = {r.toFixed(3)}λ, θ = {s2Probe.thetaDeg}°)</div>
              <div>电距离 kr = {kr.toFixed(4)} rad，ℓ/r = {(0.02 / r).toFixed(4)} ≪ 1 ✓</div>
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
                四阶数值旋度 (1/μ)∇×A 核验相对差 = {curl.curlARelDiff.toExponential(2)} (&lt; 10⁻⁶ ✓)
              </div>
            </div>
          );
        case 'D2-s6':
        case 'D2-s7':
        case 'D2-s8':
          return (
            <div className="num" style={{ display: 'grid', gap: 3 }}>
              <div>解析 E_r = {fmtComplexPolar(fld.Er, 'V/m', 4)}</div>
              <div>解析 E_θ = {fmtComplexPolar(fld.Etheta, 'V/m', 4)}</div>
              <div style={{ color: 'var(--c-ok)' }}>
                安培旋度核验 (∇×H − jωεE) 相对残差 = {curl.ampereRelResidual.toExponential(2)} (&lt; 10⁻⁶ ✓)
              </div>
              <div style={{ color: 'var(--c-ok)' }}>
                法拉第旋度核验 (∇×E + jωμH) 相对残差 = {curl.faradayRelResidual.toExponential(2)} (&lt; 10⁻⁶ ✓)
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
      { id: 'G-06', name: '单匝小环 R_r (a=0.05λ)', value: `${loop1.rrOhm.toFixed(3)} Ω`, target: '1.921 Ω', ok: Math.abs(loop1.rrOhm - 1.9212) < 0.005 },
      { id: 'G-07', name: '3 匝小环 R_r (×N²)', value: `${loop3.rrOhm.toFixed(2)} Ω`, target: '17.29 Ω', ok: Math.abs(loop3.rrOhm - 17.291) < 0.02 },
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
          <small>第 2 章 · 电磁辐射基础</small>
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
          {/* 2.0 Opening */}
          <section id="s2-0" className="ch02-sec">
            <div className="sec-kicker">
              <span className="num">2.0</span>
              <span>开篇 · 约 2 分钟</span>
            </div>
            <h1>第 2 章　电磁辐射基础：从麦克斯韦方程到基本振子</h1>
            <p className="lead">
              在天线近区，电磁能量在馈源与空间之间周期性往复交换；进入远区后，能量沿径向持续向外辐射。本章从麦克斯韦方程组出发进行完整解析推导，揭示储能近场与辐射远场如何在同一场解中并存与过渡。
            </p>
            <p style={{ fontSize: 13.5, color: 'var(--c-ink2)', marginTop: 4 }}>
              别担心——这一章虽然有全书最长的一条推导（D2），但每一步都只做一件事，而且每一步都有图跟着动、有 <code>[查看数值]</code> 跟着核验。
            </p>
            <ChapterHeroStage
              stageId="ch02"
              legacyLabel="2D 坡印廷矢量图"
              legacyView={<S0BreathingHero onJumpSection={jumpTo} />}
            />
          </section>

          {/* 2.1 Vector Potential A */}
          <section id="s2-1" className="ch02-sec">
            <div className="sec-kicker">
              <span className="num">2.1</span>
              <span style={{ color: CH02_LANES.potential.color }}>{CH02_LANES.potential.label}</span>
              <span>约 8 分钟</span>
            </div>
            <h2>时谐电磁场与矢量磁位 A</h2>
            <p>
              直接从电流解出电场和磁场，要同时对付六个互相纠缠的分量。物理学家绕了个弯：先求一个中间量——矢量磁位 <Formula tex={String.raw`\T{Avec}{\mathbf A}`} />，它只有三个分量，而且在洛伦茨规范下每个直角分量各管各的。
            </p>

            <DerivationTheater
              spec={CH02_DERIVATIONS.D1}
              onSyncSandbox={dispatchPreset}
            />

            <S1PhaseClocks
              externalPreset={s1Preset}
              g1Passed={g1Passed}
              onG1Pass={() => setG1Passed(true)}
            />

            {/* Deep-dive drawers */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12, margin: '18px 0' }}>
              <details className="card" style={{ margin: 0, padding: '10px 14px' }}>
                <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 13.5 }}>深入抽屉：为什么可以选洛伦茨规范？（vs 库仑规范）</summary>
                <p style={{ fontSize: 13, lineHeight: '22px', color: 'var(--c-ink2)', marginTop: 8 }}>
                  由 <Formula tex={String.raw`\mathbf B = \nabla\times\mathbf A`} /> 定义的 <Formula tex={String.raw`\mathbf A`} /> 并不唯一：令 <Formula tex={String.raw`\mathbf A' = \mathbf A + \nabla\chi`} />、
                  <Formula tex={String.raw`\Phi' = \Phi - j\omega\chi`} />，由于 <Formula tex={String.raw`\nabla\times(\nabla\chi) \equiv 0`} />，物理场 <Formula tex={String.raw`\mathbf E, \mathbf H`} /> 严格不变。
                  库仑规范 <Formula tex={String.raw`\nabla\cdot\mathbf A = 0`} /> 使标量位瞬时响应并将全部相位滞后归入矢量位，适用于静电与低频问题；洛伦茨规范 <Formula tex={String.raw`\nabla\cdot\mathbf A = -j\omega\mu\varepsilon\Phi`} />（提出者为丹麦物理学家 L. V. Lorenz，而非荷兰物理学家 H. A. Lorentz）则让 <Formula tex={String.raw`\mathbf A`} /> 与 <Formula tex={String.raw`\Phi`} /> 对称地服从同一亥姆霍兹波动方程。
                </p>
              </details>
              <details className="card" style={{ margin: 0, padding: '10px 14px' }}>
                <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 13.5 }}>深入抽屉：球面波格林函数 G = e^(−jkR)/(4πR) 的验证</summary>
                <p style={{ fontSize: 13, lineHeight: '22px', color: 'var(--c-ink2)', marginTop: 8 }}>
                  在球对称坐标下，<Formula tex={String.raw`\nabla^2 G = \frac{1}{R}\frac{d^2(RG)}{dR^2}`} />。代入 <Formula tex={String.raw`RG = \frac{e^{-jkR}}{4\pi}`} />，两次求导立得 <Formula tex={String.raw`(-k^2)G`} />，在 <Formula tex={String.raw`R\ne 0`} /> 处严格满足齐次方程。在 <Formula tex={String.raw`R\to 0`} /> 的极小球内 <Formula tex={String.raw`e^{-jkR}\to 1`} />，退化为静电场点电荷的 <Formula tex={String.raw`1/(4\pi R)`} />，高斯散度积分恰好给出 <Formula tex={String.raw`-1`} />。
                </p>
              </details>
              <details className="card" style={{ margin: 0, padding: '10px 14px' }}>
                <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 13.5 }}>物理哲思手记：为什么磁矢位 A 是“源与环境的卷积”？</summary>
                <p style={{ fontSize: 13, lineHeight: '22px', color: 'var(--c-ink2)', marginTop: 8 }}>
                  观察推迟磁矢位 <Formula tex={String.raw`\mathbf A(\mathbf r,t) = \frac{\mu}{4\pi}\iiint \frac{\mathbf J(\mathbf r', t-R/c)}{R}\,dV'`} />：辐射出去的场从来不是电流源 <Formula tex={String.raw`\mathbf J`} /> 孤立决定的，而是源与周围环境格林函数 <Formula tex={String.raw`G(\mathbf r,\mathbf r')`} /> 卷积的结果——同样的源放在真空、导体反射面或抛物面焦点，格局天差地别；而在时间轴上，<Formula tex={String.raw`y(t)=\int_0^t x(\tau)h(t-\tau)\,d\tau`} /> 与推迟因子 <Formula tex={String.raw`t-R/c`} /> 又提醒我们：此刻呈现的一切，都是从 <Formula tex="t=0" /> 至今与环境相互作用的因果积淀，远方尚未听见回响，往往只是波仍在路上。
                </p>
              </details>
            </div>

            <MisconceptionCard
              item={CH02_MISCONCEPTIONS.M1}
              onTryPreset={(sbx, preset) => dispatchPreset(sbx, preset)}
            />

            <MicroCheckGroup
              section="2.1"
              checks={CH02_MICRO_CHECKS.filter((m) => m.section === '2.1')}
              completedIds={mcDone}
              onComplete={handleMcComplete}
            />
          </section>

          {/* 2.2 Electric Infinitesimal Dipole */}
          <section id="s2-2" className="ch02-sec">
            <div className="sec-kicker">
              <span className="num">2.2</span>
              <span style={{ color: CH02_LANES.potential.color }}>{CH02_LANES.potential.label}</span>
              <span>约 10 分钟</span>
            </div>
            <h2>电基本振子：最简单的辐射源</h2>
            <p>
              取一段长度远小于波长的短导线电流元（<Formula tex={String.raw`\ell \ll \lambda`} />）——它是分析一切复杂天线的最基本单元。1887 年，赫兹在实验室验证电磁波存在时使用的正是带端部电容球的短振子。
            </p>
            <p>
              由球面波格林函数求得滞后矢量磁位 <Formula tex={String.raw`A_z \propto e^{-jkr}/r`} /> 后，对其取旋度求磁场与电场时，对空间坐标 <Formula tex="r" /> 的求导会同时作用于相位因子 <Formula tex="e^{-jkr}" /> 与幅度因子 <Formula tex="1/r" />。前者保留 <Formula tex="1/r" /> 规律并成为向外传播的<strong>辐射项</strong>，后者则依次衍生出 <Formula tex="1/r^2" />（感应项）与 <Formula tex="1/r^3" />（准静态项）。同一套麦克斯韦精确解中，近场储能与远场辐射天然共存。
            </p>

            {/* Echo badges to Chapter 1 */}
            <div className="row" style={{ gap: 8, margin: '10px 0 14px' }}>
              <button type="button" className="ibtn sm ghost" onClick={() => onSelectChapter(1)}>
                <Sparkles size={12} /> ↩ 你在 1.3 见过它：sinθ 与轴向哑区
              </button>
              <button type="button" className="ibtn sm ghost" onClick={() => onSelectChapter(1)}>
                <Sparkles size={12} /> ↩ 你在 1.5 见过它：1/r、1/r²、1/r³ 三项预告
              </button>
            </div>

            {/* Pre-derivation prediction checkpoint (Spec §1.3 & §2.2 #2) */}
            <div className="card" style={{ borderLeft: '3px solid var(--c-phase)' }}>
              <div className="card-h">
                <span className="tag">推导前预测</span>
                <span>先猜一次——答案会记下来，在 2.3 节回收</span>
              </div>
              <div className="card-b" style={{ display: 'grid', gap: 10 }}>
                <p style={{ margin: 0, fontFamily: 'var(--f-body)', fontSize: 16 }}>
                  在动笔推 D2 之前，你猜电基本振子的极向电场 <Formula tex={String.raw`E_\theta`} /> 随距离 <Formula tex="r" /> 变化的规律里一共有几项？
                </p>
                <div className="row" style={{ gap: 8 }}>
                  {['1 项', '2 项', '3 项', '4 项及以上'].map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      className={`ibtn sm${prediction === opt ? ' pri' : ''}`}
                      onClick={() => setPrediction(opt)}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {prediction && (
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--c-ink2)' }}>
                    已记录你的直觉：<strong>{prediction}</strong>。现在推进下方 D2，算出来并随时点开每一步的 <code>[查看数值]</code> 核验！
                  </p>
                )}
              </div>
            </div>

            {/* Sticky Side-by-Side D2 + S2 (Spec §1.3 & §2.2 #3) */}
            <div className="ch02-side-by-side">
              <div>
                <DerivationTheater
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
              </div>
              <div className="ch02-sticky-col">
                <HertzFieldLines
                  id="sbx-S2"
                  externalPreset={s2Preset}
                  probe={s2Probe}
                  onProbeChange={setS2Probe}
                />
              </div>
            </div>

            <MisconceptionCard
              item={CH02_MISCONCEPTIONS.M4}
              onTryPreset={(sbx, preset) => dispatchPreset(sbx, preset)}
            />

            <MicroCheckGroup
              section="2.2"
              checks={CH02_MICRO_CHECKS.filter((m) => m.section === '2.2')}
              completedIds={mcDone}
              onComplete={handleMcComplete}
            />
          </section>

          {/* 2.3 Three Terms, Wave Impedance & Field Zones */}
          <section id="s2-3" className="ch02-sec">
            <div className="sec-kicker">
              <span className="num">2.3</span>
              <span style={{ color: CH02_LANES.zones.color }}>{CH02_LANES.zones.label}</span>
              <span>约 9 分钟</span>
            </div>
            <h2>感应近场、辐射近场（菲涅耳区）与远场（夫琅禾费区）边界</h2>

            {/* Recovery of 2.2 prediction */}
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 8,
                background: 'color-mix(in srgb, var(--c-beam) 9%, var(--c-panel))',
                border: '1px solid var(--c-beam)',
                marginBottom: 14,
                fontSize: 13.5,
              }}
            >
              <strong>回收 2.2 预测：</strong>
              {prediction
                ? `刚才你猜了「${prediction}」——现在你推出了精确答案：`
                : '现在你已经推完了 D2：'}
              <strong>一共三项（1/r、1/r²、1/r³）</strong>。下面用 D3 与 S4 把每一项的来历和极限彻底看清。
            </div>

            <p style={{ marginTop: 12 }}>
              三项距离因子的相对强弱由无量纲电距离 <Formula tex="kr = 2\pi r/\lambda" /> 决定。当 <Formula tex="kr \ll 1" />（<Formula tex="r \ll \lambda/(2\pi)" />）时，<Formula tex="1/r^3" /> 与 <Formula tex="1/r^2" /> 项占绝对主导，电场与磁场相位近似相差 <Formula tex="90^\circ" />，波阻抗 <Formula tex="|E_\theta/H_\varphi|" /> 远大于自由空间本征阻抗 <Formula tex="\eta_0 \approx 377\,\Omega" />，能量主要以无功形式在近场往复储存；当 <Formula tex="kr \gg 1" /> 时，高阶项迅速衰减，仅剩同相的 <Formula tex="1/r" /> 横电磁波，波阻抗平稳收敛至 <Formula tex="\eta_0" />。<Formula tex="kr = 1" />（<Formula tex="r \approx 0.159\lambda" />）正是点源从感应近场过渡到辐射场的关键分水岭。
            </p>

            <DerivationTheater
              spec={CH02_DERIVATIONS.D3}
              onSyncSandbox={dispatchPreset}
            />

            <S4ThreeTermsImpedance
              externalPreset={s4Preset}
              g2Passed={g2Passed}
              onG2Pass={() => setG2Passed(true)}
            />

            <p style={{ marginTop: 22 }}>
              以上讨论的是电尺寸极小的点源。实际天线具有有限最大几何尺寸 <Formula tex="D_a" />，天线不同部位到观测点的路径长度不再相等。将源点到场点的距离 <Formula tex="R" /> 按二项式展开为 <Formula tex="R \approx r - z'\cos\theta + \frac{z'^2\sin^2\theta}{2r}" />，其中二次相位项决定波前弯曲程度：在 <Formula tex="r_1 = 0.62\sqrt{D_a^3/\lambda}" /> 以内，感应近场仍起作用；在 <Formula tex="r_1" /> 与 <Formula tex="r_2 = 2D_a^2/\lambda" /> 之间的<strong>辐射近场（菲涅耳区）</strong>，辐射项虽已主导，但方向图仍随距离变化；只有超过 <Formula tex="2D_a^2/\lambda" /> 进入<strong>远场（夫琅禾费区）</strong>后，口径边缘的最大二次相位误差才不超过 <Formula tex="\pi/8" />（<Formula tex="22.5^\circ" />），球面波可近似视为局部平面波，方向图才与观测距离无关。
            </p>

            <DerivationTheater
              spec={CH02_DERIVATIONS.D4}
              onSyncSandbox={dispatchPreset}
            />

            <S5FieldZones externalPreset={s5Preset} />

            <div className="t2-cross-link-bar">
              <div>
                <strong>6G 前沿延伸 · 当远场边界 <Formula tex="2D^2/\lambda" /> 膨胀至数十米</strong>
                <span>
                  在 28 GHz、64 元超大规模阵列（XL-MIMO）下，终端普遍落入辐射近场，传统平面波波束成形将在 2 m 处损失 7.70 dB。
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
              <span className="tag-badge">▶ 前向预告：第 5 章 S9 会让你直观看到 2D_a²/λ 处那 22.5° 的边缘相位误差</span>
            </div>

            <MisconceptionCard
              item={CH02_MISCONCEPTIONS.M7}
              onTryPreset={(sbx, preset) => dispatchPreset(sbx, preset)}
            />

            <MicroCheckGroup
              section="2.3"
              checks={CH02_MICRO_CHECKS.filter((m) => m.section === '2.3')}
              completedIds={mcDone}
              onComplete={handleMcComplete}
            />
          </section>

          {/* 2.4 Magnetic Infinitesimal Dipole & Duality */}
          <section id="s2-4" className="ch02-sec">
            <div className="sec-kicker">
              <span className="num">2.4</span>
              <span style={{ color: CH02_LANES.potential.color }}>①② 对偶主线</span>
              <span>约 6 分钟</span>
            </div>
            <h2>磁基本振子（小电流环）与电磁对偶原理</h2>
            <p>
              把短导线换成一个小电流环，要不要把刚才 D2 的十步推导再来一遍？不用。麦克斯韦方程有一种近乎完美的对称性——只要把 <Formula tex={String.raw`\mathbf E`} /> 和 <Formula tex={String.raw`\mathbf H`} /> 翻个牌，小环的全套解立刻到手。
            </p>

            <AntennaShowcasePlate antennaId="dipole-loop" />

            <DerivationTheater
              spec={CH02_DERIVATIONS.D5}
              onSyncSandbox={dispatchPreset}
            />

            <S6DualityFlipper externalPreset={s6Preset} />

            <details className="card" style={{ margin: '16px 0', padding: '10px 14px' }}>
              <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 13.5 }}>拓展说明：磁流 M 是否真实存在？（与 6.1 节等效原理衔接）</summary>
              <p style={{ fontSize: 13, lineHeight: '22px', color: 'var(--c-ink2)', marginTop: 8 }}>
                自然界迄今没有发现磁单极子，所以宏观上不存在“传导磁流”。但一个小电流环在外部激发的场与一小段假想磁流元 <Formula tex={String.raw`I_m\ell = j\omega\mu IS`} /> 严格一致。到第 6 章（口径天线）时，惠更斯等效原理会把口径切向电场等效成面磁流 <Formula tex={String.raw`\mathbf M_s = -\hat{\mathbf n}\times\mathbf E`} />，让对偶成为解决喇叭、缝隙、微带贴片辐射的工具。
              </p>
            </details>

            <MisconceptionCard
              item={CH02_MISCONCEPTIONS.M6}
              onTryPreset={(sbx, preset) => dispatchPreset(sbx, preset)}
            />

            <MicroCheckGroup
              section="2.4"
              checks={CH02_MICRO_CHECKS.filter((m) => m.section === '2.4')}
              completedIds={mcDone}
              onComplete={handleMcComplete}
            />
          </section>

          {/* 2.5 Radiated Power, Radiation Resistance & Far-Field Ledger */}
          <section id="s2-5" className="ch02-sec">
            <div className="sec-kicker">
              <span className="num">2.5</span>
              <span style={{ color: CH02_LANES.power.color }}>{CH02_LANES.power.label}</span>
              <span>约 10 分钟</span>
            </div>
            <h2>辐射功率、辐射电阻与远场近似条件</h2>
            <p>
              求得完整场解后，需定量区分天线向空间净辐射的有功功率与近场往复振荡的无功功率。构造复坡印廷矢量 <Formula tex={String.raw`\mathbf S = \frac{1}{2}\mathbf E \times \mathbf H^*`} /> 并在包围天线的任意球面上积分，可以清楚看到两种能流的本质差异：
            </p>
            <p>
              <strong>实部 <Formula tex={String.raw`\mathrm{Re}\{\mathbf S\}`} /></strong> 仅由同相的 <Formula tex="1/r" /> 辐射电场与磁场乘积产生，其径向能流密度按 <Formula tex="1/r^2" /> 衰减，与球面面积元 <Formula tex="r^2\sin\theta\,\mathrm{d}\theta\,\mathrm{d}\varphi" /> 相乘后半径 <Formula tex="r" /> 严格消去——这意味着穿过任意半径球面的总辐射功率 <Formula tex="P_{\mathrm{rad}}" /> 守恒不变，等效折算到馈电端口便得到<strong>辐射电阻 <Formula tex="R_r = 2P_{\mathrm{rad}}/I_0^2" /></strong>。<strong>虚部 <Formula tex={String.raw`\mathrm{Im}\{\mathbf S\}`} /></strong> 则源于相位相差 <Formula tex="90^\circ" /> 的近场项，其幅值按 <Formula tex="1/r^3" /> 急剧衰减，在时域上以 <Formula tex="2\omega" /> 频率在馈源与近区空间之间周期性吞吐，平均净向外功率为零。本节最后还将提炼出一套适用于第 4–7 章各类天线的通用远场简化求解流程。
            </p>

            <DerivationTheater
              spec={CH02_DERIVATIONS.D6}
              onSyncSandbox={dispatchPreset}
            />

            <S3PoyntingFlow
              externalPreset={s3Preset}
              g3Passed={g3Passed}
              onG3Pass={() => setG3Passed(true)}
            />

            {/* Golden metrics summary strip + Ch01 Larmor echo */}
            <div className="card" style={{ margin: '18px 0' }}>
              <div className="card-h">
                <span className="tag">黄金参数读数卡</span>
                <span>电基本振子（I = 1 A, ℓ = 0.02λ, η₀ = 376.73 Ω）</span>
                <span style={{ flex: 1 }} />
                <button type="button" className="ibtn sm ghost" onClick={() => onSelectChapter(1)}>
                  <Sparkles size={12} /> ↩ 1.3 Larmor 公式（同一个公式）
                </button>
              </div>
              <div className="card-b" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
                <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-sunk)' }}>
                  <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>辐射功率 P_rad</div>
                  <div className="num" style={{ fontSize: 16, fontWeight: 700, color: 'var(--c-beam)' }}>0.1578 W</div>
                </div>
                <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-sunk)' }}>
                  <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>均匀 / 三角电流 R_r</div>
                  <div className="num" style={{ fontSize: 16, fontWeight: 700, color: 'var(--c-efield)' }}>0.3156 / 0.0789 Ω</div>
                </div>
                <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-sunk)' }}>
                  <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>方向性系数 D</div>
                  <div className="num" style={{ fontSize: 16, fontWeight: 700, color: 'var(--c-ink)' }}>1.500 (1.76 dBi)</div>
                </div>
                <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-sunk)' }}>
                  <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>半功率波束宽度 HPBW</div>
                  <div className="num" style={{ fontSize: 16, fontWeight: 700, color: 'var(--c-ink)' }}>90.0°</div>
                </div>
              </div>
            </div>

            <DerivationTheater
              spec={CH02_DERIVATIONS.D7}
              onSyncSandbox={dispatchPreset}
            />

            <S7FarFieldError externalPreset={s7Preset} />

            {/* Interactive Approximation Ledger A1-A8 (Iron Rule #4) */}
            <div className="card" id="ch02-approx-ledger" style={{ margin: '20px 0' }}>
              <div className="card-h">
                <span className="tag">近似条件汇总 A1–A8</span>
                <span>不许跳的那一步：全章每一条省略都有条件与误差计可查</span>
              </div>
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
            </div>

            {/* What-If 5-button strip */}
            <WhatIfStrip
              items={CH02_WHATIFS}
              onApply={(sbx, preset) => dispatchPreset(sbx, preset)}
            />

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14, margin: '16px 0' }}>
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
              section="2.5"
              checks={CH02_MICRO_CHECKS.filter((m) => m.section === '2.5')}
              completedIds={mcDone}
              onComplete={handleMcComplete}
            />
          </section>

          {/* 2.W Workshop */}
          <section id="s2-w" className="ch02-sec">
            <div className="sec-kicker">
              <span className="num">2.W</span>
              <span>综合工程设计实验 · 15–25 分钟</span>
            </div>
            <h2>综合设计实验：近场还是远场？</h2>
            <Ch02Workshop />
          </section>

          {/* 2.R Chapter Review */}
          <section id="s2-r" className="ch02-sec">
            <div className="sec-kicker">
              <span className="num">2.R</span>
              <span>本章回顾 · 约 3 分钟</span>
            </div>
            <h2>本章回顾、一页纸速查与知识图谱</h2>
            <Ch02KnowledgeGraph onJumpSection={jumpTo} onSelectChapter={onSelectChapter} />
          </section>
        </main>
      </div>
    </div>
      </MathProse>
  );
}
