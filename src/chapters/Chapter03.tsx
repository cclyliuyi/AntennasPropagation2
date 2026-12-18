import { FieldTrace, RadioProjection, FrequencyTrial } from './ch03/Measurements.tsx';
import { EqualGainTrial, GainLab, PortLab } from './ch03/GainLab.tsx';
import { NoiseTrial, MarginQuestion } from './ch03/NoiseTrial.tsx';
import { MetricChoice, More, Opening, ParameterReview, Title } from './ch03/Reading.tsx';
import './ch02/radiation.css';
import './ch03/metrics.css';
import './ch03/gainLab.css';
import './ch03/reception.css';
import { scrollToChapterTarget as jumpTo } from './scrollToChapterTarget.ts';
import { ChapterExperiment } from '../components/lesson/discovery/Discovery.tsx';
import { InquiryLesson } from '../components/lesson/InquiryLesson.tsx';
import { ChapterOpening } from '../publication/ChapterOpening.tsx';
import { PolarScanLab } from "../components/ch03/PolarScanLab.tsx";
import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  CheckCircle2,
  FlaskConical,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import {
  CH03_APPROX_LEDGER,
  CH03_DATASHEET_ROWS,
  CH03_DB_UNITS,
  CH03_DERIVATIONS,
  CH03_MICRO_CHECKS,
  CH03_MISCONCEPTIONS,
  CH03_SECTIONS,
  CH03_WHATIFS,
} from '../data/ch03Data.ts';
import {
  C0,
  LINK_BUDGET_PRESETS,
  circularDishGain,
  computeDirectivity,
  computeEfficiencyChain,
  computeFullPatternMetrics,
  computeImpedanceBandwidth,
  effectiveAperture,
  evaluateChallengeC4,
  evaluateLinkBudget,
  fsplDb,
  gOverT,
  jonesFromParams,
  krausDirectivity,
  lossyAntennaTemp,
  polarizationEllipse,
  polarizationLossFactor,
  readoutFromGammaMag,
  receiveReconciliation,
  reflectionFromImpedance,
  rlcAnalyticFbw,
  seriesRlcImpedance,
  type EfficiencyChainResult,
  type LinkBudgetInput,
  type LinkBudgetResult,
  type PolarizationEllipseResult,
} from '../kernel/metrics/index.ts';
import { Formula } from '../components/Formula.tsx';
import { DerivationTheater } from '../components/DerivationTheater.tsx';
import { MicroCheckGroup, MisconceptionCard, WhatIfStrip } from '../components/PedagogyCards.tsx';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import { PatternReader } from '../components/ch03/PatternReader.tsx';
import { S2SolidAngleIntegrator } from '../components/ch03/S2SolidAngleIntegrator.tsx';
import { bleDistanceTrial, efficiencyTrial } from '../components/ch03/readingConditions.ts';
import { S3EfficiencyWaterfall } from '../components/ch03/S3EfficiencyWaterfall.tsx';
import { PolarizationViewer } from '../components/ch03/PolarizationViewer.tsx';
import { AntennaShowcasePlate } from '../components/AntennaShowcasePlate.tsx';
import { SmithS11 } from '../components/ch03/SmithS11.tsx';
import { S6ApertureNoise } from '../components/ch03/S6ApertureNoise.tsx';
import { LinkBudgetWaterfall } from '../components/ch03/LinkBudgetWaterfall.tsx';
import { Ch03Workshop } from '../components/ch03/Ch03Workshop.tsx';
import { Ch03Challenges } from '../components/ch03/Ch03Challenges.tsx';
import { Ch03KnowledgeGraph, type AllActiveChapterId } from '../components/ch03/Ch03KnowledgeGraph.tsx';
import { MathProse } from '../components/RichText.tsx';

interface Chapter03Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectChapter: (ch: AllActiveChapterId) => void;
}


function DatasheetBanner({ rowIndex }: { rowIndex: number }) {
  const row = CH03_DATASHEET_ROWS[rowIndex];
  if (!row) return null;
  return (
    <MathProse>
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '6px 12px',
        padding: '8px 14px',
        margin: '0 0 16px',
        borderRadius: 6,
        background: 'var(--c-sheet, var(--c-sunk))',
        border: '1px solid var(--c-binding, var(--c-rule))',
        fontSize: 12.8,
      }}
    >
      <span style={{ fontFamily: 'var(--f-mono)', fontSize: 11, fontWeight: 600, color: 'var(--c-copper)' }}>
        规格书示例 · {row.sectionNum}
      </span>
      <strong style={{ color: 'var(--c-pine)' }}>{row.param}：</strong>
      <span className="num" style={{ color: 'var(--c-ink)', fontWeight: 600 }}>
        {row.value}
      </span>
      <span style={{ color: 'var(--c-ink2)', fontSize: 12 }}>— {row.meaning}</span>
    </div>
      </MathProse>
  );
}

export function Chapter03({ theme, onToggleTheme, onSelectChapter }: Chapter03Props) {
  const [activeSec, setActiveSec] = useState('s3-0');
  const [mcDone, setMcDone] = useState<Record<string, boolean>>({});

  // Drawers (dB Unit Table shortcut 'D', Live 14/14 Golden Benchmark drawer)
  const [dbSheetOpen, setDbSheetOpen] = useState(false);
  const [benchOpen, setBenchOpen] = useState(false);

  // External presets dispatched to S1–S7
  const [s1Preset, setS1Preset] = useState<Record<string, unknown> | null>(null);
  const [s2Preset, setS2Preset] = useState<Record<string, unknown> | null>(null);
  const [s3Preset, setS3Preset] = useState<Record<string, unknown> | null>(null);
  const [s4Preset, setS4Preset] = useState<Record<string, unknown> | null>(null);
  const [s5Preset, setS5Preset] = useState<Record<string, unknown> | null>(null);
  const [s6Preset, setS6Preset] = useState<Record<string, unknown> | null>(null);
  const [s7Preset, setS7Preset] = useState<Record<string, unknown> | null>(null);

  // ========================================================
  // Three Hard Learning Gates (G1, G2, G3) — Spec §11.1
  // ========================================================
  // G1 ("把账对平"): Pin=30 dBm, D=8 dBi, VSWR=2 (|Γ|≈1/3), EIRP ≥ 36 dBm ⇒ e_cd ≥ 71.0%
  const [g1Passed, setG1Passed] = useState(false);
  const [s3Live, setS3Live] = useState<EfficiencyChainResult | null>(null);

  // G2 ("调出一个圆"): Step 1 observe δ=-90° at E2/E1=0.8 gives AR≈1.94 dB (not circle); Step 2 tune AR ≤ 1.0 dB RHCP
  const [g2Step1Seen, setG2Step1Seen] = useState(false);
  const [g2Passed, setG2Passed] = useState(false);
  const [s4Live, setS4Live] = useState<PolarizationEllipseResult | null>(null);

  // G3: keep past completion separate from the current distance and margin.
  const [g3Completed, setG3Completed] = useState(false);
  const [s7Live, setS7Live] = useState<{
    input: LinkBudgetInput; result: LinkBudgetResult; trial: ReturnType<typeof bleDistanceTrial>;
  } | null>(null);
  const g3Passed = s7Live?.trial?.passed ?? false;

  const handleS3Change = useCallback((res: EfficiencyChainResult) => {
    setS3Live(res);
    if (
      efficiencyTrial(res).matches &&
      res.eirpDbm >= 36 && res.ecdLinear < 0.715
    ) {
      setG1Passed(true);
    }
  }, []);

  const handleS4Change = useCallback((wave: PolarizationEllipseResult) => {
    setS4Live(wave);
    if (wave.e1 > 0 && Math.abs(wave.e2 / wave.e1 - .8) < .01 &&
        wave.deltaDeg === -90 && wave.sense === 'RH') {
      setG2Step1Seen(true);
    }
  }, []);
  useEffect(() => {
    if (g2Step1Seen && s4Live?.sense === 'RH' && s4Live.arDb <= 1.0) setG2Passed(true);
  }, [g2Step1Seen, s4Live]);

  const handleS7Change = useCallback((input: LinkBudgetInput, result: LinkBudgetResult) => {
    const trial = bleDistanceTrial(input, result);
    setS7Live({ input, result, trial });
    if (trial?.passed) setG3Completed(true);
  }, []);

  // Keyboard shortcut 'D' toggles dB Units Reference Sheet
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if ((e.key === 'd' || e.key === 'D') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        setDbSheetOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Scroll spy for left section rail (rAF-throttled to avoid forced reflow per scroll pixel)
  useEffect(() => {
    const ids = CH03_SECTIONS.map((s) => s.id);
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
      if (el) {
        const panel = el.closest('details');
        if (panel) panel.open = true;
        jumpTo(el.id);
      }
    }
  }, []);

  const handleMcComplete = useCallback((id: string, ok: boolean) => {
    if (ok) setMcDone((prev) => ({ ...prev, [id]: true }));
  }, []);

  // Live 14/14 Golden Benchmark Self-Check (G-01..G-14 from Spec §9.3)
  const benchmarks = useMemo(() => {
    if (!benchOpen) return [];
    const hw = computeFullPatternMetrics({ id: 'halfwave', placement: 'wire' });
    const dish10 = computeFullPatternMetrics({ id: 'uniformCircular', diamLambda: 10, placement: 'aperture' });
    const cosq10 = computeDirectivity({ id: 'cosq', q: 181.6, placement: 'aperture' });
    const k10 = krausDirectivity(10, 10);
    const ch = computeEfficiencyChain({ pinDbm: 30, gammaMag: 0.2, ecdLinear: 0.8, directivityDbi: 6 });
    const el = polarizationEllipse(1, 0.5, -60);
    const plf3 = polarizationLossFactor(jonesFromParams(3, 0, 'RH'), jonesFromParams(0, 0, 'RH'));
    const r2 = readoutFromGammaMag(1 / 3);
    const zDip = reflectionFromImpedance({ r: 73.08, x: 42.52 }, 50);
    const bw10 = computeImpedanceBandwidth((f) => seriesRlcImpedance(f, 2.45e9, 50, 10), 2.45e9, 2, 50);
    const fbwAnPct = rlcAnalyticFbw(10, 2) * 100;
    const aeIso = effectiveAperture(1, C0 / 1e9) * 1e4;
    const dish12 = circularDishGain(1.0, 12e9, 0.6);
    const rec = receiveReconciliation({ antenna: 'halfwave', freqHz: 100e6, eFieldPeakVm: 1e-3 });
    const ta = lossyAntennaTemp(50, 0.8);
    const gt = gOverT(40, 150);
    const fsWifi = fsplDb(2.4e9, 100);
    const voy = evaluateLinkBudget(LINK_BUDGET_PRESETS.deep_space.input);
    const radPreset = evaluateLinkBudget(LINK_BUDGET_PRESETS.x_radar.input);
    const c4 = evaluateChallengeC4({ ptDbm: 20, txDiamCm: 11.77, rxDiamCm: 11.77 });

    return [
      { id: 'G-01', name: '半波振子 D / Ω_A / HPBW', val: `${hw.directivity.directivityDbi.toFixed(2)} dBi · ${hw.eCut.hpbwDeg?.toFixed(1)}°`, target: '2.15 dBi · 78.1°', ok: Math.abs(hw.directivity.directivityDbi - 2.1508) < 0.01 },
      { id: 'G-02', name: '10λ 圆口径 D / SLL / η_M', val: `${dish10.directivity.directivityDbi.toFixed(2)} dBi · ${dish10.eCut.maxSllDb?.toFixed(2)} dBc`, target: '29.93 dBi · −17.57 dBc', ok: Math.abs(dish10.directivity.directivityDbi - 29.93) < 0.05 },
      { id: 'G-03', name: '10° 波束 Kraus vs cos^q', val: `${k10.dbi.toFixed(2)} vs ${cosq10.directivityDbi.toFixed(2)} dBi`, target: '26.15 vs 25.63 dBi', ok: Math.abs(k10.dbi - 26.1545) < 0.02 },
      { id: 'G-04', name: '效率链 G_re & EIRP', val: `${ch.realizedGainDbi.toFixed(2)} dBi · ${ch.eirpDbm.toFixed(2)} dBm`, target: '4.85 dBi · 34.85 dBm', ok: Math.abs(ch.eirpDbm - 34.854) < 0.02 },
      { id: 'G-05', name: '极化椭圆 (1, 0.5, −60°)', val: `AR ${el.arDb.toFixed(2)} dB · ${el.sense}`, target: '7.90 dB · RH', ok: Math.abs(el.arDb - 7.90) < 0.05 && el.sense === 'RH' },
      { id: 'G-06', name: 'AR=3 dB 对 RHCP 失配', val: `${plf3.plfDb.toFixed(3)} dB`, target: '−0.125 dB', ok: Math.abs(plf3.plfDb + 0.1253) < 0.005 },
      { id: 'G-07', name: 'VSWR=2 / 半波振子 Γ', val: `RL ${r2.returnLossDb.toFixed(2)} dB · |Γ| ${zDip.gammaMag.toFixed(3)}`, target: '9.54 dB · 0.371', ok: Math.abs(r2.returnLossDb - 9.542) < 0.01 && Math.abs(zDip.gammaMag - 0.371) < 0.002 },
      { id: 'G-08', name: 'RLC 带宽 (Q=10, s=2)', val: `${bw10.fbwPct.toFixed(2)}% (解析 ${fbwAnPct.toFixed(2)}%)`, target: '7.07%', ok: Math.abs(bw10.fbwPct - fbwAnPct) < 0.02 },
      { id: 'G-09', name: '各向同性 A_e@1G / 1m 碟@12G', val: `${aeIso.toFixed(2)} cm² · ${dish12.gainDbi.toFixed(2)} dBi`, target: '71.52 cm² · 39.77 dBi', ok: Math.abs(aeIso - 71.52) < 0.1 && Math.abs(dish12.gainDbi - 39.77) < 0.05 },
      { id: 'G-10', name: '接收双法核验 (100 MHz)', val: `误差 ${rec.relDiff.toExponential(1)}`, target: '< 1e-12', ok: rec.relDiff < 1e-12 },
      { id: 'G-11', name: '损耗噪声温度与 G/T', val: `T_a ${ta.toFixed(1)} K · ${gt.toFixed(2)} dB/K`, target: '98.0 K · 18.24 dB/K', ok: Math.abs(ta - 98) < 0.1 && Math.abs(gt - 18.24) < 0.05 },
      { id: 'G-12', name: 'Wi-Fi FSPL / 深空 P_r', val: `${fsWifi.toFixed(2)} dB · ${voy.prDbm.toFixed(2)} dBm`, target: '80.05 dB · −152.94 dBm', ok: Math.abs(fsWifi - 80.05) < 0.05 && Math.abs(voy.prDbm + 152.94) < 0.1 },
      { id: 'G-13', name: 'X 波段雷达 R_max (1 m²)', val: `${(radPreset.maxRangeM / 1e3).toFixed(2)} km · P_r ${radPreset.prDbm.toFixed(2)} dBm`, target: '8.20 km · −103.44 dBm', ok: Math.abs(radPreset.maxRangeM / 1e3 - 8.20) < 0.05 && Math.abs(radPreset.prDbm + 103.44) < 0.1 },
      { id: 'G-14', name: 'C4 最省口径基准 (11.77 cm)', val: `SNR ${c4.snrDb.toFixed(2)} dB · EIRP ${c4.eirpDbm.toFixed(2)} dBm`, target: '≥15 dB · ≤36 dBm', ok: c4.passed },
    ];
  }, [benchOpen]);

  const passBenchCount = benchmarks.filter((b) => b.ok).length;
  const activeSecIdx = CH03_SECTIONS.findIndex((s) => s.id === activeSec);
  const mById = useCallback(
    (id: string) => CH03_MISCONCEPTIONS.find((m) => m.id === id)!,
    [],
  );

  const check = (section: string) => (
    <MicroCheckGroup section={section} checks={CH03_MICRO_CHECKS.filter(m => m.section === section)}
      completedIds={mcDone} onComplete={handleMcComplete}/>
  );
  const myths = (ids: string[]) => ids.map(id =>
    <MisconceptionCard key={id} item={mById(id)} onTryPreset={dispatchPreset}/>
  );

  return (
    <MathProse>
    <div style={{ minHeight: '100vh', background: 'var(--c-paper)', color: 'var(--c-ink)' }}>
      {/* Topbar */}
      <header className="topbar">
        <div className="brand">
          <span>天线与电波传播</span>
          <small>第 3 章 · 天线的度量衡</small>
        </div>

        <ChapterNavControl currentChapter={3} />

        <div className="spacer" />

        <div className="top-actions">
          <button
            type="button"
            className="ibtn sm"
            onClick={() => setDbSheetOpen((v) => !v)}
            title="打开 dB 单位体系速查表（快捷键 D）"
          >
            <BookMarked size={13} /> dB 单位表 (D)
          </button>
          <button
            type="button"
            className="ibtn sm"
            onClick={() => setBenchOpen((v) => !v)}
            title="查看第 3 章 14 项标准数值基准实时校验"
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

      {/* Floating dB Units Reference Sheet (Iron Rule #2, shortcut D) */}
      {dbSheetOpen && (
        <aside
          role="dialog"
          aria-label="dB 单位体系速查表"
          style={{
            position: 'fixed',
            right: 18,
            top: 58,
            zIndex: 55,
            width: 'min(440px, calc(100vw - 32px))',
            background: 'var(--c-panel)',
            border: '1.5px solid var(--c-beam)',
            borderRadius: 10,
            boxShadow: '0 12px 32px rgba(0,0,0,0.16)',
            padding: '12px 14px',
            display: 'grid',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 13.5, color: 'var(--c-beam)' }}>
              dB 单位体系速查（绝对量必须标明参考后缀）
            </strong>
            <button type="button" className="ibtn sm ghost" onClick={() => setDbSheetOpen(false)}>
              <X size={13} />
            </button>
          </div>
          <div style={{ display: 'grid', gap: 5 }}>
            {CH03_DB_UNITS.map((u) => (
              <div
                key={u.unit}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '84px 1fr',
                  gap: 8,
                  padding: '5px 8px',
                  borderRadius: 5,
                  background: 'var(--c-sunk)',
                  fontSize: 12,
                }}
              >
                <strong className="num" style={{ color: 'var(--c-beam)' }}>
                  {u.unit}
                </strong>
                <div>
                  <div>{u.ref}</div>
                  <div style={{ fontSize: 11, color: 'var(--c-ink2)' }}>典型用途：{u.use}</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--c-ink2)' }}>
            使用规范：无量纲功率比（如 FSPL、链路余量、失配损耗）使用 <strong>dB</strong>；带有参考基准的绝对量必须标明单位后缀（dBi / dBm / dBc / dBsm）。
          </div>
        </aside>
      )}

      {/* Live 14/14 Golden Benchmark Drawer */}
      {benchOpen && (
        <div
          role="dialog"
          aria-label="第 3 章标准数值基准校验抽屉"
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
            style={{ width: 'min(760px, 100%)', maxHeight: '84vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-h">
              <FlaskConical size={14} />
              <span className="tag">G-01 ~ G-14 实时自检</span>
              <span>对照教材的计算值与参考值</span>
              <span style={{ flex: 1 }} />
              <button type="button" className="ibtn sm ghost" onClick={() => setBenchOpen(false)}>
                <X size={14} />
              </button>
            </div>
            <div className="card-b" style={{ display: 'grid', gap: 6 }}>
              {benchmarks.map((b) => (
                <div
                  key={b.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '52px 1.2fr 1.2fr 1fr 24px',
                    gap: 8,
                    alignItems: 'center',
                    padding: '6px 8px',
                    borderRadius: 5,
                    background: 'var(--c-sunk)',
                    fontSize: 12,
                  }}
                >
                  <strong className="num" style={{ color: 'var(--c-beam)' }}>{b.id}</strong>
                  <span>{b.name}</span>
                  <span className="num" style={{ fontWeight: 600 }}>{b.val}</span>
                  <span className="num" style={{ color: 'var(--c-ink2)' }}>基准 {b.target}</span>
                  <span style={{ color: b.ok ? 'var(--c-ok)' : 'var(--c-warn)', fontWeight: 700 }}>
                    {b.ok ? '✓' : '✗'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Unified Left Causal-Chain Tick Rail */}
      <nav className="rail" aria-label="第 3 章因果导轨">
        {CH03_SECTIONS.map((s, idx) => {
          const isOn = activeSec === s.id;
          const isDone = idx < activeSecIdx;
          return (
            <a
              key={s.id}
              href={`#${s.id}`}
              data-l={s.mainline ?? 'shape'}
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
        <main className="ch02-main m3-main">
          <section id="s3-0" className="ch02-sec">
            <ChapterOpening chapter={3} />
            <ChapterHeroStage stageId="ch03" />
            <Opening />
          </section>

          <section id="s3-1" className="ch02-sec">
            <article className="r2-reading">
              <Title index={1}/>
              <p>沿用第二章的基本振子，先把探针留在 45°，只点「6 m」。场幅减半，能说天线变差了吗？若只允许向同学报一个读数，哪个能让三米与六米处的结果直接比较？</p>
              <FieldTrace/>
              <h3>3.1.1　怎样从电场中分出方向？</h3>
              <p>在图里选「恢复三米实验」，再点「90°」。2.3 节的完整场解给出 1.254 V/m，这里只保留远场项，得到 1.256 V/m。两者相差约 0.14%，与 2.6 节的幅度误差一致。取 z 轴为振子轴，θ 从正 z 轴量起，电流和场的相量都取峰值。</p>
              <Formula display tex="E_\theta\simeq\underbrace{\frac{j\eta_0 k I_0\ell}{4\pi}}_{\text{源}}\ \underbrace{\frac{e^{-jkr}}{r}}_{\text{传播}}\ \underbrace{\sin\theta}_{\text{方向}}"/>
              <p>先沿同一个球面测量，传播因子就固定了。再把每个方向的场幅除以本次测得的最大场幅，连电流大小也约掉了。对一般天线要在整个球面上找峰值。把结果按方向画出来，就得到归一化场幅方向图。</p>
              <div className="r2-key">
                <strong>方向图上画场，还是画功率？</strong>
                <Formula display tex="F=\frac{|E|}{|E|_{\max}}=|\sin\theta|,\qquad p=\frac{S}{S_{\max}}=F^2"/>
                <p>远场中平均能流密度 <Formula tex="S=|E|^2/(2\eta_0)"/>。沿同一方向，锥形小束在球面上的面积为 <Formula tex="r^2\,\mathrm{d}\Omega"/>，随距离平方增长。把每平方米的功率换成每球面度的功率，就得到与距离无关的<strong>辐射强度</strong> <Formula tex="U=r^2 S"/>。它仍保留电流大小的信息。</p>
              </div>
              <p>回到图中，选「45°」，点「② 除以峰值」，再来回切换距离。轮廓已经重合了。点「③ 平方」后，45° 的半径还剩多少？</p>
              <h3>3.1.2　从一条曲线读出覆盖范围</h3>
              <p>现在知道了哪个方向最强。如果手机稍微偏离这个方向，接收功率还够吗？先约定一个便于比较的边界，找出主瓣峰值两侧功率降到一半的两个方向。它们的夹角就是<strong>半功率波束宽度</strong>（HPBW）。</p>
              <Formula display tex="10\log_{10}p=20\log_{10}F,\qquad 10\log_{10}(1/2)\approx-3.01\ \mathrm{dB}"/>
              <p>在基本振子的竖直切面上，45° 和 135° 处的场幅都还有 70.7%，因此半功率宽度是 90°。若取场幅的一半，就会误读为 120°。想找主瓣的零点边界，则读两侧第一个零点间的夹角（FNBW），这里是 180°。真实覆盖边界还取决于接收机的门限。</p>
              <p>对线极化天线，选定一个最大辐射方向，与该方向电场一起确定的平面叫 E 面，与磁场一起确定的平面叫 H 面。竖直基本振子的 H 面是水平面，绕一圈都一样强，找不到一对半功率点。</p>
              <p>在 S1 先点「45°」，核对基本振子的半功率点。再点「换成 10λ 圆口径」，用 2.6 节的口径判据检查三米测轨够不够。图中给出理论远场。把游标移到最高副瓣，看它还能收到主峰的百分之几。</p>
            </article>
            <DerivationTheater fullReading spec={CH03_DERIVATIONS.D0} onSyncSandbox={dispatchPreset}/>
            <PatternReader externalPreset={s1Preset} />
            <article className="r2-reading">
              <p>直径 10λ 时，参考测距为 200λ。最高副瓣的功率约为主峰的 1.75%，换成分贝约为 −17.57 dB。这就是最高副瓣电平（SLL）。前后比（F/B）通常比较正前与正后两个方向，若取背向一片区域的最大值，要注明范围。</p>
              <p>车上只装一副固定天线，要求各个水平方位的功率都不低于峰值的一半。对照 S1 的两个切面，竖直基本振子的水平面整圈都够用。把圆口径固定朝前，车一转弯，电台就可能落到主瓣外。</p>
              <MetricChoice ask="只把接收点移到极角 30°，仍用竖直基本振子。这里的功率是正侧面的多少？" answer={2} options={[
                ['约 71%', '这是 45° 处的场幅比。把游标移到 30°，分别读场幅和功率。'],
                ['一半', 'sin 30° = 0.5 给出场幅比。切到功率刻度，还要平方一次。'],
                ['四分之一', '场幅比 0.5，功率比 0.25。再把探针移到 150°，读数应相同。'],
              ]}/>
            </article>
            <More title="读图练习 · 用游标核对半功率点和场幅">
              <InquiryLesson id="3.1" />
            </More>
            <DatasheetBanner rowIndex={0} />
            {myths(['M9'])}
            {check('3.1')}
            <p>只量两条切线，会漏掉切线之外的辐射。即使两副天线的半功率宽度相同，如果一副还向侧后方送出很多能量，主瓣峰值还能一样高吗？</p>
          </section>

          <section id="s3-2" className="ch02-sec">
            <article className="r2-reading">
              <Title index={2}/>
              <p>把两幅归一化方向图并排放好，最高点都是 1。要比较谁把能量集中得更好，就得为两副天线找到同一个参照。先让它们<strong>辐射同样多的功率</strong>，再看峰值。</p>
              <h3>3.2.1　第二章算出的 1.5，究竟在和谁比？</h3>
              <p>设想把总辐射功率均匀分给整个球面的 4π 个球面度。这个理想各向同性源的辐射强度就是球面平均值。把真实天线在目标方向的辐射强度除以它，得到<strong>方向性系数</strong>。</p>
              <div className="r2-key">
                <Formula display tex="D(\theta,\varphi)=\frac{U(\theta,\varphi)}{P_{\rm rad}/(4\pi)}"/>
                <p>三米处的正侧面读数比平均值高一半，故 <Formula tex="D_{\max}=1.5"/>。换到 45°，那里只有峰值的一半，方向性系数就成了 0.75。规格书没有注明方向时，通常给出最大值。</p>
              </div>
              <p>手里只有归一化图，也能算出这个比值。把所有方向按所占的立体角加起来，得到<strong>波束立体角</strong>。把实际辐射设想成在一片区域里处处达到峰值、其余方向为零，要保持总辐射功率不变，那片区域就要这么大。</p>
              <Formula display tex="\Omega_A=\int_{4\pi}p\,\mathrm{d}\Omega,\quad P_{\rm rad}=U_{\max}\Omega_A,\quad D_{\max}=\frac{4\pi}{\Omega_A}"/>
              <p>基本振子的 <Formula tex="\Omega_A=8\pi/3"/>，再次得到 1.5。接下来保持总辐射功率为 1 W，比较主瓣宽度都为 60° 的两张图。只抬高副瓣，先预测主瓣峰值会向哪边变。</p>
            </article>
            <DerivationTheater fullReading spec={CH03_DERIVATIONS.D1} onSyncSandbox={dispatchPreset}/>
            <p>在 S2 的第一幅图里，先选「无副瓣」，确认两行读数相同，再点「25%」。半功率点没动，整圈副瓣却分走了多少功率？若只要求峰值方向性达到 9 dBi，副瓣峰值每次可调一个百分点。找出还能验收的最高一档。</p>
            <S2SolidAngleIntegrator externalPreset={s2Preset} />
            <article className="r2-reading">
              <p>25% 时只有 8.46 dBi，降到 10% 后有 9.84 dBi。能放宽到哪一步？在 18% 和 19% 两档，方向性分别为 9.05 和 8.96 dBi。两张图的半功率宽度都是 60°，仅凭宽度选不出来。回看整球积分，留意同样的角宽在赤道附近覆盖多大的面积。</p>
              <h3>3.2.2　有了方向性系数，为什么还需要增益？</h3>
              <p>现在请你替一台功率有限的发射机选天线。两家都拿出同一张方向图，都说方向性系数是 1.5。其中一副天线的导线会发热。你手中能控制的，是天线实际从端口接受的功率。它还能把同样多的功率辐射出去吗？</p>
              <p>先让两副天线流过相同电流，看发热的那副要多接受多少功率。再把条件改成<strong>两副天线都只接受 1 W</strong>，看三米外的探针。</p>
              <GainLab/>
              <p>同电流时，额外接受的功率补偿了发热，远处的场可以相同。改成同接受功率，若损耗电阻等于辐射电阻，只有一半变成辐射，探针处的能流密度也只剩一半。用 D 比较时，分子和分母一起减半，这个差别恰好被约掉了。</p>
              <div className="r2-key">
                <strong>先问有多少功率变成辐射，再问它去了哪个方向</strong>
                <Formula display tex="\eta_{\rm rad}=e_{cd}=\frac{P_{\rm rad}}{P_{\rm acc}}=\frac{R_r}{R_r+R_L}"/>
                <Formula display tex="G=\frac{4\pi U}{P_{\rm acc}}=\underbrace{\frac{4\pi U}{P_{\rm rad}}}_{D}\underbrace{\frac{P_{\rm rad}}{P_{\rm acc}}}_{\eta_{\rm rad}}"/>
                <p>辐射效率记录发热造成的差别，单凭效率看不出能量往哪里去。增益把这两件事合起来。两副天线的峰值增益分别是 1.5 和 0.75。即便方向性系数大于 1，增益仍然可能小于 1。</p>
              </div>
              <h3>3.2.3　规格书上为什么写 dBi？</h3>
              <p>各向同性参照用后缀 i 标明。两副天线的峰值增益写成分贝就是 1.76 dBi 和 −1.25 dBi。负号说明按相同接受功率比较，该方向比理想各向同性天线弱。若改用无耗半波振子作参照，单位改写为 dBd，数值还要减约 2.15。</p>
              <Formula display tex="G_{\rm dBi}=D_{\rm dBi}+10\log_{10}\eta_{\rm rad}"/>
              <EqualGainTrial/>
              <p>一个常见的读数错误是把 8 和 8 dBi 混用。线性值 8 对应 9.03 dBi，而 8 dBi 对应约 6.31。下面的练习和下一节的功率预算分别用这两个条件。</p>
            </article>
            <DerivationTheater fullReading spec={CH03_DERIVATIONS.D2} onSyncSandbox={dispatchPreset}/>
            <article className="r2-reading">
              <MetricChoice ask="甲无耗，乙的辐射效率只有一半，方向图相同。现在要求两者辐射的总功率相同，乙需要接受多少功率？" answer={1} options={[
                ['和甲相同', '试选「同接受功率 1 W」，把 B 的损耗电阻调到一个辐射电阻。比较两行的辐射功率。'],
                ['甲的两倍', '要把 1 W 送到空间，乙还要再接受 1 W 来补偿发热。此时相同方向的远场也相同。'],
                ['甲的一半', '效率 50% 表示每接受 1 W 只辐射 0.5 W。给定辐射功率反求输入时要除以效率。'],
              ]}/>
            </article>
            <More title="换一副天线 · 固定线性方向性系数为 8，比较归一化图和实际功率">
              <InquiryLesson id="3.2" />
            </More>
            <DatasheetBanner rowIndex={1} />
            {myths(['M1', 'M2', 'M3'])}
            {check('3.2')}
            <p>到这里，我们一直假设知道天线接受了多少功率。可在馈线上测到向前传送 1 W，能直接把 1 W 代入增益公式吗？</p>
          </section>

          <section id="s3-3" className="ch02-sec">
            <article className="r2-reading">
              <Title index={3}/>
              <p>把功率计接在天线端口前，分别测向前和向后传输的功率。如果向前 1 W，向后 0.04 W，天线就只接受了 0.96 W。上一节的增益必须乘哪一个数？为什么会有这股回波？</p>
            </article>
            <AntennaShowcasePlate antennaId="ch03-vna-metrics" />
            <article className="r2-reading">
              <p>顺着图中的测试线找到天线端口。把网络分析仪的校准面移到这里，才可以把读到的反射归到天线上。若把馈线也包括进去，沿途的衰减会让反射看起来更小。</p>
              <h3>3.3.1　电压和电流要同时接得上</h3>
              <p>从馈线看进去，天线端口的电压与电流之比是<strong>输入阻抗</strong>。实部决定平均有功功率，虚部对应周期内往返交换的能量。把第二章的辐射电阻和上一节的损耗电阻放回这个式子里。</p>
              <Formula display tex="Z_A=\frac{V}{I}=(R_r+R_L)+jX_A"/>
              <p>在无耗馈线上，单独一列前行波的电压电流比由特性阻抗 <Formula tex="Z_0"/> 决定。若天线要求的比值不同，单靠前行波满足不了端口条件。反射波的电流参考方向相反，叠加后电压相加、电流相减，恰好能调出所需的比值。</p>
              <div className="r2-key">
                <Formula display tex="\Gamma=\frac{V^-}{V^+}=\frac{Z_A-Z_0}{Z_A+Z_0},\qquad \frac{P_{\rm acc}}{P_{\rm inc}}=1-|\Gamma|^2"/>
                <p>这里取实数参考阻抗。Γ 是电压相量之比，取模平方才是反射功率占比。若 <Formula tex="|\Gamma|=0.2"/>，反射的是 4% 的功率。</p>
              </div>
              <h3>3.3.2　功率计放在哪里，就用哪一个比值</h3>
              <p>天线自身的增益可以保持不变，但同样送到端口的入射功率，遇到失配时能用上的更少。把比较基准再往前移一步，换成端口入射功率，就得到<strong>实现增益</strong>。</p>
              <Formula display tex="G_{\rm re}=\frac{4\pi U}{P_{\rm inc}}=(1-|\Gamma|^2)G"/>
              <PortLab/>
              <p>如果只关心最强方向到底有多强，把三个比值各乘回自己的分母，就得到同一个量。称它为<strong>等效全向辐射功率</strong>（EIRP）。它可以大于实际总辐射功率，因为假想的各向同性源要在每一个方向都达到这个峰值。</p>
              <Formula display tex="\mathrm{EIRP}=P_{\rm rad}D_{\max}=P_{\rm acc}G_{\max}=P_{\rm inc}G_{\rm re,max}"/>
              <h3>3.3.3　同一次反射为什么有好几种读法？</h3>
              <p>沿线移动电压探头，反射波与入射波有时同相，有时反相。最大电压除以最小电压就是<strong>电压驻波比</strong>。只需这两个幅度，就能反推反射系数的模。但要决定加电感还是电容，还要知道相位，所以在史密斯圆图上标出复数 Γ。图心是完全匹配点。</p>
              <Formula display tex="\mathrm{VSWR}=\frac{1+|\Gamma|}{1-|\Gamma|},\qquad \mathrm{RL}=-20\log_{10}|\Gamma|"/>
              <p>网络分析仪在端口参考面显示的 <Formula tex="S_{11}"/> 就是这个反射系数。其分贝值为 −20 dB 时，回波损耗 RL 为正的 20 dB，只有 1% 的功率反射。那 99% 被接受，因失配损失的电平仅约 0.044 dB。回波损耗和失配损耗衡量的是两件事。</p>
              <p>让电抗为零叫谐振。100 Ω 的纯电阻接在 50 Ω 线上仍有反射，驻波比是 2。即使调到匹配，也只保证功率进了端口。换成一个 50 Ω 的屏蔽负载，能量可以全变成热。</p>
            </article>
            <More title="对照实验 · 保持完全匹配，把天线换成屏蔽负载">
              <InquiryLesson id="3.4" />
            </More>
            <article className="r2-reading">
              <h3>3.3.4　换一个频点，还能匹配吗？</h3>
              <p>天线阻抗随频率变化。在频率轴上找出满足约定条件（例如驻波比不超过 2）的连续区间，其上、下限之差就是这段<strong>阻抗带宽</strong>。还要另查区间内的增益和极化。对中心匹配的单谐振串联 RLC 模型，品质因数 Q 越高，电抗随频率变得越快，允许的频带越窄。</p>
              <details className="r2-proof"><summary>为什么电小天线常常很难兼顾带宽和匹配？</summary>
                <p>把辐射结构包在半径 a 的球中。对最低阶单一电偶极或磁偶极辐射模式，经典 Chu 界给出 <Formula tex="Q\ge 1/(ka)^3+1/(ka)"/>。当 <Formula tex="ka\ll1"/>，把半径减半，主导项就增大到约八倍。这个结论约束的是 Q 的下界。</p>
                <p>无耗匹配网络能改善某些频点的反射。Bode–Fano 界说明，对给定的适用负载模型，这种改善受到匹配深度与带宽的共同约束。靠电阻把驻波曲线压平又会牺牲效率。</p>
              </details>
            </article>
            <DerivationTheater fullReading spec={CH03_DERIVATIONS.D4} onSyncSandbox={dispatchPreset}/>
            <p>在 S5 选「Q = 10」，再选「Q = 20」。两次中心频点都在圆图中心。若要在 2.40 至 2.50 GHz 全段保持驻波比不超过 2，哪一次能通过？再比较 Q = 17 和 18，先看频带两端哪一端的驻波比更大。</p>
            <SmithS11 externalPreset={s5Preset} />
            <article className="r2-reading">
              <p>Q = 10 时合格频段约为 2.365 至 2.538 GHz。Q 增至 20 时只剩 2.407 至 2.494 GHz，频带两端都不合格。在这个中心匹配的串联谐振模型中，低频端更严。Q 从 17 增至 18，低频端的驻波比从 1.989 升到 2.067，跨过了验收上限。</p>
              <h3>3.3.5　反射合格后，能送出多强的信号？</h3>
              <p>按最不利的合格情况取驻波比 2。发射机最多送来 30 dBm 入射功率，即 1 W。天线方向性固定为 8 dBi。若在 3.2 节试了 6 dBi 的天线，先看 S3 给出的效率上限能否满足目标，再点「恢复 G1 初始条件」。可以用「换回上一组」找回原方案。</p>
              <p>现在只提高辐射效率，让 EIRP 达到 36 dBm。刚达标时点一次「效率降一档」，用相邻两档证明你的选择。</p>
            </article>
            <S3EfficiencyWaterfall externalPreset={s3Preset} targetEirpDbm={36} onStateChange={handleS3Change}/>
            <article className="r2-reading">
              <p>端口反射掉九分之一，天线接受约 0.889 W。要使等效全向辐射功率达到 3.98 W，实际需辐射约 0.631 W。70.5% 时只有 35.970 dBm，71.0% 时为 36.001 dBm。每档差 0.5 个百分点，取后者。</p>
              <MetricChoice ask="现在保持天线、频率和驻波比不变，改用功率计直接读出的接受功率。计算 EIRP 时该乘哪个量？" answer={0} options={[
                ['普通增益', '接受功率已经扣除了反射。将它乘以普通增益，和 S3 从入射端算起的结果相同。'],
                ['实现增益', '实现增益还包含失配因子。乘接受功率会把同一笔反射扣两次。请核对 S3 的第一步。'],
                ['方向性系数', '方向性系数要乘辐射功率。先在 S3 查接受功率里有多少变成了热。'],
              ]}/>
            </article>
              <details className="reinforce-drawer" data-reinforce="gate">
              <summary className="reinforce-trigger" style={{ listStyle: 'none' }}>
                <span className="reinforce-trigger-left">
                  <span className="reinforce-kicker">实验挑战 · G1 功率守恒核验</span>
                  <span className="reinforce-title">找出达到目标的最低辐射效率</span>
                </span>
                <span className={`reinforce-meta${g1Passed ? ' is-done' : ''}`}>
                  {g1Passed ? (
                    <>
                      <CheckCircle2 size={13} /> 已达标
                    </>
                  ) : (
                    '展开任务'
                  )}
                </span>
              </summary>
              <div className="reinforce-body" style={{ fontSize: 13.5, display: 'grid', gap: 8 }}>
                <div>
                  天线端口入射功率 <strong className="num">P_inc = 30 dBm</strong>，天线方向性 <strong className="num">D = 8 dBi</strong>，端口 <strong className="num">VSWR = 2.0</strong>（已失配 −0.51 dB）。
                  本次设计要求 <strong>EIRP ≥ 36.0 dBm</strong>。请拖动 S3 的辐射效率滑块，找出所需的最低 <Formula tex="e_{cd}" />，随后展开本节推导核对临界值。
                </div>
                {s3Live && (
                  <div className="num" style={{ fontSize: 12.5, color: 'var(--c-ink2)' }}>
                    当前 S3 读数：P_inc = {s3Live.pinDbm.toFixed(1)} dBm · D = {s3Live.directivityDbi.toFixed(1)} dBi · e_cd = {(s3Live.ecdLinear * 100).toFixed(1)}% ·{' '}
                    <strong style={{ color: s3Live.eirpDbm >= 36 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                      EIRP = {s3Live.eirpDbm.toFixed(2)} dBm
                    </strong>
                  </div>
                )}
                {!g1Passed && (
                  <div>
                    <button
                      type="button"
                      className="ibtn sm"
                      onClick={() => dispatchPreset('S3', { pinDbm: 30, vswr: 2.0, dDbi: 8, ecdLinear: 0.55 })}
                    >
                      载入 G1 初始条件到 S3
                    </button>
                  </div>
                )}
              </div>
              </details>
            <DatasheetBanner rowIndex={3} />
            {myths(['M5'])}
            {check('3.3')}
            <p>现在能从馈线一路算到空间中的功率密度。可是收音机转动拉杆时，发射端的三个比值都没变，为什么声音会变？</p>
          </section>

          <section id="s3-4" className="ch02-sec">
            <article className="r2-reading">
              <Title index={4}/>
              <p>卷首有两次零读数。在空地上，把竖直拉杆放平，功率恢复到 100%。在金属墙旁做同一个动作，功率仍为零。转动拉杆能改变它接收的电场分量，能改变当地原有的电场吗？</p>
              <p>先回到空地，取一束水平传播、电场也水平的直达波。让拉杆只绕视线旋转，始终用正侧面迎着来波。这样就排除了偏离主瓣造成的变化。</p>
              <p>竖直拉杆几乎听不见声音。把它转到 45°，你预计能恢复水平放置时的几成功率？</p>
              <h3>3.4.1　什么量会随拉杆转动？</h3>
              <RadioProjection/>
              <p>方向图告诉我们电场有多强。要知道电场沿杆的分量有多大，还要知道电场指向哪里。固定空间一点，观察瞬时电场矢量的端点怎样运动，就得到了<strong>极化</strong>。对这束线极化波，杆上感应电压正比于电场的投影。</p>
              <div className="r2-key">
                <Formula display tex="\frac{V(\psi)}{V(0)}=\cos\psi,\qquad \mathrm{PLF}=\frac{P(\psi)}{P(0)}=\cos^2\psi"/>
                <p><strong>极化失配因子</strong>（PLF）表示极化不完全对准时能保留多少功率。两副线极化天线相差 45°，功率减半。偏离波束中心到半功率点也会减半。前者改变投影，后者改变来波方向上的增益。</p>
              </div>
              <h3>3.4.2　如果电场方向也在转呢？</h3>
              <p>用两个互相垂直的分量描述电场。相位相同或相反时，它们的比值固定，端点走直线。相差四分之一周期时，一个分量达到峰值，另一个恰好过零。若两者还等幅，端点到原点的距离就恒定，画出的才是圆。</p>
              <Formula display tex="E_x=E_1\cos\omega t,\qquad E_y=E_2\cos(\omega t+\delta)"/>
              <p>一般情形是椭圆。用长、短半轴之比（轴比 AR）衡量它离圆有多远。理想圆的轴比为 1，即 0 dB。轴比说不出旋向，还要标明观察方向。沿 +z 传播，采用本书的正时间因子，顺着波看，δ 为 −90° 时等幅分量合成右旋圆极化。换到对面看，画面反转，物理旋向不变。</p>
            </article>
            <DerivationTheater fullReading spec={CH03_DERIVATIONS.D3} onSyncSandbox={dispatchPreset}/>
            <p>在 S4 点「恢复 G2 初始条件」，核对幅度比 0.8、相位差 −40°。只把相位调到 −90°，让线极化接收天线从 0° 转到 90°。收到的功率相同吗？把幅度比调到 1，重复刚才的转动。</p>
            <PolarizationViewer externalPreset={s4Preset} onWaveChange={handleS4Change} />
            <article className="r2-reading">
              <p>相差四分之一周期时，长短轴之比为 1/0.8，轴比仍有 1.94 dB。两种接收方向分别保留约 61% 和 39% 的功率。调成等幅后，两处都变成 50%，转到 45° 也一样。若从推导带来的是等幅同相波，只调相位就能画出圆。来波旋向已知时，改用同旋圆极化接收能取回约 3 dB。</p>
              <MetricChoice ask="保持右旋圆极化接收天线，只把理想来波从右旋改成左旋。收到的功率会怎样？" answer={1} options={[
                ['剩一半', '一半适用于线极化与圆极化的组合。先在 S4 改用线极化接收，再切换两种来波。'],
                ['降为零', '两种理想圆极化正交。让接收端保持 RHCP，只切换来波 RHCP 和 LHCP，核对 PLF。'],
                ['保持不变', '轴比都为 1 才能画出两个圆。再检查电场的转动方向，接收机能否同时跟上它们？'],
              ]}/>
            </article>
            <details className="reinforce-drawer" data-reinforce="gate">
              <summary className="reinforce-trigger" style={{ listStyle: 'none' }}>
                <span className="reinforce-trigger-left">
                  <span className="reinforce-kicker">实验挑战 · G2 合成圆极化波</span>
                  <span className="reinforce-title">先调相位，再调幅度比</span>
                </span>
                <span className={`reinforce-meta${g2Passed ? ' is-done' : ''}`}>
                  {g2Passed ? (
                    <>
                      <CheckCircle2 size={13} /> 已达标
                    </>
                  ) : (
                    '展开任务'
                  )}
                </span>
              </summary>
              <div className="reinforce-body" style={{ fontSize: 13.5, display: 'grid', gap: 8 }}>
                <div>
                  初始波为 <span className="num">E₂/E₁ = 0.80, δ = −40°</span>。
                  <br />
                  <strong>① 先只调相位：</strong>把 δ 拖到 <span className="num">−90°</span>，观察此时轴比 AR ≈ <span className="num">1.94 dB</span>（{g2Step1Seen ? '✓ 已观察到：轴比仍大于 1' : '待验证'}）；
                  <br />
                  <strong>② 再调幅度比：</strong>把 <span className="num">E₂/E₁</span> 推近 <span className="num">1.0</span>，让它成为 <strong>AR ≤ 1.0 dB 的近圆右旋波</strong>。
                </div>
                {s4Live && (
                  <div className="num" style={{ fontSize: 12.5, color: 'var(--c-ink2)' }}>
                    当前 S4 读数：旋向 = {s4Live.sense} ·{' '}
                    <strong style={{ color: s4Live.sense === 'RH' && s4Live.arDb <= 1.0 ? 'var(--c-ok)' : 'var(--c-pine)' }}>
                      AR = {Number.isFinite(s4Live.arDb) ? `${s4Live.arDb.toFixed(2)} dB` : '∞（线极化）'}
                    </strong>
                  </div>
                )}
                {!g2Passed && (
                  <div>
                    <button
                      type="button"
                      className="ibtn sm"
                      onClick={() => dispatchPreset('S4', { ratio: 0.8, deltaDeg: -40 })}
                    >
                      载入 G2 初始条件到 S4
                    </button>
                  </div>
                )}
              </div>
            </details>
            <More title="对照实验 · 一支线极化探头能判别旋向吗？">
              <InquiryLesson id="3.3" />
              <PolarScanLab />
            </More>
            <DatasheetBanner rowIndex={2} />
            {myths(['M4'])}
            {check('3.4')}
            <p>线极化接收天线与理想圆极化来波之间，功率耦合始终为一半。现在我们知道了“一半”，但它究竟是多少毫瓦？还差一次从空间到电路的换算。</p>
          </section>

          <section id="s3-5" className="ch02-sec">
            <article className="r2-reading">
              <Title index={5}/>
              <p>把三米外的场强计换成一段 2 cm 的细导线。两端接上电压表，有了电压，是否就有功率送进了收音机？</p>
              <h3>3.5.1　从接收端口看，先测电压再接负载</h3>
              <p>场强计读的是 V/m，电压表读的是 V。中间缺少一个长度。若来波电场沿导线方向几乎不变，理想均匀电流元的开路电压幅度就是场幅乘导线长度。实际天线上各处贡献的幅度和相位都可能不同，我们用<strong>矢量有效长度</strong>把这些贡献合起来。</p>
              <Formula display tex="V_{\rm oc}=\mathbf E_{\rm inc}\cdot\mathbf h_e"/>
              <p>把接收天线等效成开路电压源和串联阻抗。开路时电流为零，负载得不到功率。接上负载，端电压又会下降。怎样才能得到最大平均功率？让负载电抗抵消天线电抗，再让电阻相等，这就是<strong>共轭匹配</strong>。设天线输入电阻为 <Formula tex="R_A"/>，采用峰值相量。</p>
              <Formula display tex="Z_{\rm load}=Z_A^*,\qquad P_{\rm av}=\frac{|V_{\rm oc}|^2}{8R_A}"/>
              <p>把三米处的探针换成与发射端平行的理想短振子。取远场近似，来波电场峰值约为 1.256 V/m，乘以 0.02 m 得到约 25.12 mV。天线无耗时输入电阻约为 0.3156 Ω。代入上式，负载可得到约 <strong>0.250 mW</strong>。</p>
              <h3>3.5.2　从来波看，细导线怎么会有这么大面积？</h3>
              <p>第二章已经知道每平方米有多少瓦穿过。若直接用它算接收功率，缺的就是平方米。在给定方向、极化匹配时，把可用功率除以来波的平均能流密度，就定义了<strong>有效接收面积</strong>。它描述电磁耦合能力，可以远大于细金属丝的投影面积。</p>
              <div className="r2-key">
                <Formula display tex="A_e=\frac{P_{\rm av}}{S}=\frac{\lambda^2}{4\pi}G_r,\qquad P_{\rm av}=S A_e\,\mathrm{PLF}"/>
                <p>第一个等号定义面积时取极化匹配。换到任意极化才额外乘 PLF。这里用来波方向的普通增益，内部损耗已经包含在内，负载失配另算。</p>
                <p>为什么能用发射增益预测接收？在线性互易系统中，交换两端，两端口的互阻抗相等。由此推出相同波长下两副天线的有效面积与增益之比相同。再用已知电压的基本振子确定这个比值。详细推导把这两步分别展开。</p>
              </div>
              <p>此处 <Formula tex="A_e=3\lambda^2/(8\pi)\approx0.1194\,\mathrm{m}^2"/>。用 2.093 mW/m² 乘它，应该得到和电压法相同的结果。把接收振子绕视线转 45°，两种算法还能相符吗？</p>
            </article>
            <DerivationTheater fullReading spec={CH03_DERIVATIONS.D5} onSyncSandbox={dispatchPreset}/>
            <p>若刚看过抛物面算例，那里只给出有效面积法。在 S6 点「复现三米实验」，确认两种算法都得到约 0.250 mW。点「偏转 45° · 无耗」，记下电压和输入电阻。再点「对准 · 效率 50%」。若功率相同，能靠哪一项认出损失发生在哪里？</p>
            <S6ApertureNoise externalPreset={s6Preset} />
            <article className="r2-reading">
              <p>偏转时，开路电压从 25.12 mV 降到 17.76 mV。改为对准但有损时，电压恢复了，输入电阻却从 0.3156 Ω 增到 0.6312 Ω。两次都约为 0.125 mW。若供电和距离都不能改，先看有效面积。它仍有 0.1194 m² 时，转正拉杆就能取回这笔损失。只剩 0.0597 m² 且极化已对准时，继续转动只会更差。</p>
              <MetricChoice ask="回到三米实验，来波与短振子已对准。只把负载断开，这时哪一个量为零？" answer={2} options={[
                ['开路电压', '开路时正好能测到约 25.12 mV 的峰值。核对电场和有效长度的乘积。'],
                ['有效接收面积', '有效面积按共轭匹配时可取的最大功率定义。换一个负载不会改变这项天线参数。'],
                ['负载所得功率', '开路时负载电流为零。S6 给出的是接回共轭匹配负载后能取出的功率。'],
              ]}/>
            </article>
            <More title="换一个频率 · 增益相同，有效面积一定相同吗？">
              <InquiryLesson id="3.5" />
            </More>
            <DatasheetBanner rowIndex={4} />
            {myths(['M6'])}
            {check('3.5')}
            <p>为了算出这 0.250 mW，我们先特意把场强探针放在了接收点。假如接收点在山的另一边，装机之前没有办法测量，能不能先算出没有遮挡时的基准值？</p>
          </section>

          <section id="s3-6" className="ch02-sec">
            <article className="r2-reading">
              <Title index={6}/>
              <p>把接收机从三米处移到六米处。电场幅度减半，接收功率也减半吗？把发射端的方向增益和接收端的有效面积接起来，就可以撤走场强探针。</p>
              <h3>3.6.1　先算每平方米，再算接收机</h3>
              <p>两副天线彼此处在远场，之间只有自由空间直达波。令 <Formula tex="P_t"/> 为发射天线接受的功率，收发增益分别取朝向对方的值，极化对准，接收端共轭匹配。</p>
              <div className="r2-key">
                <Formula display tex="P_r=\underbrace{\frac{P_tG_t}{4\pi d^2}}_{S}\ \underbrace{\frac{\lambda^2G_r}{4\pi}}_{A_{er}}=P_tG_tG_r\left(\frac{\lambda}{4\pi d}\right)^2"/>
                <p>这就是<strong>弗里斯传输方程</strong>。代入第二章的 0.1578 W、两端增益 1.5、波长 1 m 和距离 3 m，仍得到约 0.250 mW。移到 6 m，球面积变为四倍，只剩约 0.0625 mW。</p>
              </div>
              <p>若改用峰值增益，要补上偏离峰值方向的损失。极化没有对准时还要乘 PLF。若发射功率改在天线端口的入射波上读，就用实现增益。使用实现增益后又扣一次同一端的失配，就把反射算了两次。</p>
              <h3>3.6.2　路径损耗中的频率从哪里来？</h3>
              <p>把两端的增益暂时都取成 1，发射与接收的功率比就给出了<strong>自由空间路径损耗</strong> <Formula tex="L_{\rm fs}=(4\pi d/\lambda)^2"/>。距离项来自球面扩散。波长项来自固定接收增益时的有效面积。做下面的比较前，先说清楚换频时保持什么不变。</p>
            </article>
            <DerivationTheater fullReading spec={CH03_DERIVATIONS.D6} onSyncSandbox={dispatchPreset}/>
            <article className="r2-reading">
              <p>两座站相距 1 km。先只把频率从 1 GHz 切到 2 GHz。你预计两列的接收功率都会下降吗？</p>
              <FrequencyTrial/>
              <p>若两端都保留原有效面积，还能重新对准变窄的波束，升频的收益可用来延长距离。把距离调到 2 km，哪一边能刚好维持最初的接收功率？</p>
              <MetricChoice ask="现在只保留接收端的有效面积。发射天线增益、接受功率和距离都固定，频率加倍时接收功率怎样变？" answer={0} options={[
                ['不变', '到达接收端的能流密度不变，有效面积也不变。点图下「换条件核对」，选 1 km。频率从 1 GHz 增至 2 GHz，右列仍为 0 dB。'],
                ['变成四倍', '两端面积都固定时，发射增益才会增至四倍。再看题中哪一端保持的是增益。'],
                ['降到四分之一', '增益固定时接收面积才随波长平方缩小。这里接收面积已经固定了。'],
              ]}/>
              <p>换成一个 Wi-Fi 算例。发射端接受 20 dBm，两端增益各为 2 dBi。在 2.4 GHz、100 m 的自由空间中，路径损耗约为 80.05 dB。将连乘变成分贝加减，得到 <strong>20 + 2 + 2 − 80.05 = −56.05 dBm</strong>。这是无额外损耗时的预测值。</p>
            </article>
            <More title="距离练习 · 从 100 m 移到 200 m，核对功率变化">
              <InquiryLesson id="3.6" />
            </More>
            <DatasheetBanner rowIndex={5} />
            {myths(['M7','M8'])}
            {check('3.6')}
            <p>−56.05 dBm 能稳定传送数据吗？只报信号功率，仍然少了一个与它比较的量。</p>
          </section>

          <section id="s3-w" className="ch02-sec">
            <article className="r2-reading">
              <Title index={7}/>
              <p>同一段语音，两台接收机测得的有用信号一样强，为什么一台听得清，另一台却听不清？先关掉发射机，接收机里还有沙沙声。上一节算出的接收功率，还得和这部分<strong>噪声功率</strong>比一比。</p>
              <p>用校准源把两台接收机入口的有用信号都维持在 −100 dBm，信号完整落在通带内。两副天线都对准天顶。若只把其中一台的通带放宽一倍，你猜哪台更容易分清信号？</p>
              <NoiseTrial/>
              <h3>3.7.1　天线没动，为什么会多收进噪声？</h3>
              <p>在这段频带内，假设每赫兹的噪声功率相同。用<strong>系统噪声温度</strong> <Formula tex="T_{\rm sys}"/> 表示折算到接收机输入端的全部噪声，每赫兹就有 <Formula tex="k_{\rm B}T_{\rm sys}"/> 的噪声功率。这里 <Formula tex="k_{\rm B}"/> 是玻尔兹曼常量。乘以等效噪声带宽 B，便得到图中橙色区域代表的功率。</p>
              <div className="r2-key">
                <Formula display tex="N=k_{\rm B}T_{\rm sys}B,\qquad \mathrm{SNR}=\frac{P_r}{N}"/>
                <p>信号功率不变，带宽从 1 MHz 加到 2 MHz，噪声功率加倍，<strong>信噪比</strong>就减半。换成分贝，天顶算例从 15.91 dB 降到 12.90 dB，越过了 15 dB 的解调门限。</p>
              </div>
              <p>现在把带宽调回 1 MHz，展开「改变仰角」，只将仰角降到地平线。天线接收功率图有一半权重落在 290 K 的地面，另一半落在 10 K 的天空。外部噪声温度 <Formula tex="T_A"/> 从 10 K 升到 150 K。实际天线即使主瓣朝天，指向地面的副瓣也能带进噪声。</p>
              <p>再沿接收路径往里看。天线损耗削弱了外来噪声，也引入天线自身的热噪声。假设天线与接收机匹配，忽略馈线损耗，天线输出噪声温度 <Formula tex="T_a"/> 和接收机等效噪声温度 <Formula tex="T_e"/> 可以直接相加。</p>
              <Formula display tex="T_{\rm sys}=\underbrace{\eta_{\rm rad} T_A+(1-\eta_{\rm rad})T_{\rm phys}}_{T_a}+T_e"/>
              <p>若要比较两座接收站，固定来波功率密度、极化匹配、波长和带宽，由 3.5 节的有效面积公式，接收功率正比于该方向的增益 G，信噪比就正比于 <Formula tex="G/T_{\rm sys}"/>。这就是实验中列出的 <strong>G/T</strong>。</p>
              <h3>3.7.2　算完链路，还能容许多少损耗？</h3>
              <p>1.8 节的接收机要求至少 −90 dBm。12 m 处的余量有 50.36 dB，退到 13 m 还有 49.67 dB。它仍能接收，却达不到预留 50 dB 的要求。换一台接收机，那个 −90 dBm 还能照用吗？</p>
              <p>回到 3.6 节的 Wi-Fi 链路。100 m 处收到 −56.05 dBm，天线输出噪声温度取 290 K，接收机噪声系数 NF 为 6 dB。在这个参考温度下，接收机使总噪声功率提高了 6 dB。取 20 MHz 带宽，带内噪声约为 −94.96 dBm。</p>
              <p>这台接收机达到规定通信质量至少需要 20 dB 的信噪比。因此在上述带宽和噪声条件下，所需的最小输入信号功率，也就是<strong>接收灵敏度</strong>，为 −94.96 + 20 = −74.96 dBm。实收功率比它高出的分贝数就是<strong>链路余量</strong>。</p>
              <Formula display tex="M_{\rm dB}=P_{r,\rm dBm}-P_{\min,\rm dBm}=-56.05-(-74.96)=18.91"/>
            </article>
            <DerivationTheater fullReading spec={CH03_DERIVATIONS.D7} onSyncSandbox={dispatchPreset}/>
            <article className="r2-reading">
              <h3>3.7.3　要留出 10 dB，能把频带放多宽？</h3>
              <p>发射功率和天线都不能改，还要为遮挡预留 10 dB。假设三个档位都能完整接收信号，解调门限相同。在 S7 点「复位到正文 Wi-Fi」，核对 20 MHz 时的 18.91 dB。若先前载入过雷达算例，可用「换回上一组」找回它。</p>
              <p>先选「160 MHz」看现在能否解调，再点「试加 10 dB 损耗」。保持这项核验，改选「80 MHz」。信号、噪声和接收门限中，哪一项没有跟着带宽变？</p>
            </article>
            <LinkBudgetWaterfall externalPreset={s7Preset} onResultChange={handleS7Change} />
            <article className="r2-reading">
              <p>在正文的自由空间算例中，160 MHz 只剩 9.88 dB。现在能解调，多损耗 10 dB 后就差 0.12 dB。改成 80 MHz，信号功率未变，带内噪声和接收门限都降了约 3 dB。原余量 12.89 dB，扣完仍有 2.89 dB，是三个档位中满足要求的最宽一档。若信号本身占满 160 MHz，收窄通带会切掉部分信号，必须另查信号功率和解调条件。</p>
              <MarginQuestion onCheck={() => dispatchPreset('S7', {
                preset: 'wifi', bwHz: 80e6, requiredSnrDb: 23, compareSnr: true,
              })}/>
            </article>
            <More title="距离练习 · 多出 6 dB 余量，能走多远？">
              <InquiryLesson id="3.7" />
            </More>
            {check('3.7')}
            <details className="reinforce-drawer" data-reinforce="gate">
              <summary className="reinforce-trigger" style={{ listStyle: 'none' }}>
                <span className="reinforce-trigger-left">
                  <span className="reinforce-kicker">实验挑战 · G3 链路余量闭合</span>
                  <span className="reinforce-title">0 dBm 蓝牙在自由空间能通信的最远一档是哪一档？</span>
                </span>
                <span className={`reinforce-meta${g3Passed ? ' is-done' : ''}`}>
                  {g3Passed ? (
                    <>
                      <CheckCircle2 size={13} /> 当前达标
                    </>
                  ) : (
                    g3Completed ? '曾完成 · 当前未达标' : '展开任务'
                  )}
                </span>
              </summary>
              <div className="reinforce-body" style={{ fontSize: 13.5, display: 'grid', gap: 8 }}>
                <div>
                  在 S7 中选择<strong>“蓝牙 BLE”</strong>预设（<span className="num">P_t = 0 dBm, G_t = 0 dBi, G_r = 0 dBi, 灵敏度 −95 dBm</span>，零附加损耗）。
                  保持 2.44 GHz，只调“收发距离”。用方向键逐档比较，找到当前余量非负、再远一档就为负的位置。这里不再预留 10 dB。
                </div>
                {s7Live?.trial ? (
                  <div role="status">
                    <div className="num">当前 {s7Live.input.distanceM.toFixed(2)} m，余量 {s7Live.result.marginDb.toFixed(3)} dB。
                      再远一档 {s7Live.trial.nextM.toFixed(2)} m，余量 {s7Live.trial.nextMarginDb.toFixed(3)} dB。</div>
                    <strong>{g3Passed ? '这一档仍能通信，下一档已经中断。连续距离的理论极限约为 ' + s7Live.result.maxRangeM.toFixed(2) + ' m。'
                      : s7Live.result.marginDb < 0 ? '当前链路已中断。向近处退，找到第一档能通信的位置。'
                      : '下一档也能通信，试着再往远处移。'}</strong>
                  </div>
                ) : <span>先载入蓝牙预设，核对两端增益、门限与附加损耗。</span>}
                {!g3Passed && (
                  <div>
                    <button
                      type="button"
                      className="ibtn sm"
                      onClick={() => dispatchPreset('S7', { preset: 'ble' })}
                    >
                      载入蓝牙预设到 S7
                    </button>
                  </div>
                )}
              </div>
            </details>
            <More title="综合练习 · 做一份链路预算，检查适用条件">
              <Ch03Workshop onSyncToS7={(preset) => dispatchPreset('S7', preset, true)} />
              <Ch03Challenges />
              <div className="card" style={{ marginTop: 18 }}>
              <div className="card-h">
                <span className="tag">近似条件汇总 A1–A5</span>
                <span>本章各处近似略去了哪些项？在什么条件下会失效？</span>
              </div>
              <div className="card-b" style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--c-rule)', textAlign: 'left', color: 'var(--c-ink2)' }}>
                      <th style={{ padding: '6px 8px' }}>编号</th>
                      <th style={{ padding: '6px 8px' }}>出处</th>
                      <th style={{ padding: '6px 8px' }}>忽略的项</th>
                      <th style={{ padding: '6px 8px' }}>成立条件</th>
                      <th style={{ padding: '6px 8px' }}>即时检验</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CH03_APPROX_LEDGER.map((row) => (
                      <tr key={row.id} style={{ borderBottom: '1px solid var(--c-rule)' }}>
                        <td className="num" style={{ padding: '7px 8px', fontWeight: 700, color: 'var(--c-beam)' }}>{row.id}</td>
                        <td className="num" style={{ padding: '7px 8px', color: 'var(--c-ink2)' }}>{row.source}</td>
                        <td style={{ padding: '7px 8px' }}>{row.dropped}</td>
                        <td style={{ padding: '7px 8px', color: 'var(--c-ink2)' }}>{row.condition}</td>
                        <td style={{ padding: '7px 8px' }}>
                          <button
                            type="button"
                            className="ibtn sm"
                            onClick={() => dispatchPreset(row.targetSandbox, row.preset, true)}
                          >
                            在 {row.targetSandbox} 检验
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Preset What-If Strip (5 items) */}
            <div style={{ marginTop: 16 }}>
              <WhatIfStrip items={CH03_WHATIFS} onApply={(sbx, preset) => dispatchPreset(sbx, preset, true)} />
            </div>
            </More>
            <p>刚才带宽加倍，信噪比少了约 3 dB，信号功率却没变。回到三米外的收音机，这次是有用信号的功率真的少了一半。仅凭这个读数，能找出原因吗？</p>
          </section>

          <section id="s3-r" className="ch02-sec">
            <ChapterExperiment id="3.8" />
            <ParameterReview/>
            <div className="gauge-choices">
              <button type="button" className="ibtn pri" onClick={() => onSelectChapter(4)}>进入第四章 · 车顶天线该做多长？</button>
              <button type="button" className="ibtn sm ghost" onClick={() => onSelectChapter(2)}>回看第二章的电流元</button>
              <button type="button" className="ibtn sm ghost" onClick={() => onSelectChapter(6)}>第六章 · 口径效率</button>
              <button type="button" className="ibtn sm ghost" onClick={() => onSelectChapter(9)}>第九章 · 地面反射</button>
            </div>
            <Ch03KnowledgeGraph onJumpSection={jumpTo} onSelectChapter={onSelectChapter} />
          </section>
        </main>
      </div>
    </div>
    </MathProse>
  );
}
