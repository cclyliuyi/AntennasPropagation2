import { ChapterNavControl } from '../publication/ChapterNavControl.tsx';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  Moon,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  CH03_APPROX_LEDGER,
  CH03_DATASHEET_ROWS,
  CH03_DB_UNITS,
  CH03_DERIVATIONS,
  CH03_LANES,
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
import { S0DeepSpaceHero } from '../components/ch03/S0DeepSpaceHero.tsx';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import { PatternReader } from '../components/ch03/PatternReader.tsx';
import { S2SolidAngleIntegrator } from '../components/ch03/S2SolidAngleIntegrator.tsx';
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
        gap: '6px 14px',
        padding: '9px 14px',
        margin: '0 0 16px',
        borderRadius: 6,
        background: 'var(--c-sunk)',
        borderLeft: '3px solid var(--c-beam)',
        fontSize: 12.8,
      }}
    >
      <span className="tag" style={{ fontSize: 11 }}>
        规格书第 {rowIndex + 1}/6 行点亮
      </span>
      <strong style={{ color: 'var(--c-ink)' }}>{row.param}：</strong>
      <span className="num" style={{ color: 'var(--c-beam)', fontWeight: 600 }}>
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

  // Collapsible optional drawers (Spec §3.5 60s Transmission Line, §3.4 Chu/Bode-Fano, §3.5 Reciprocity Intuition)
  const [tlineOpen, setTlineOpen] = useState(false);
  const [chuOpen, setChuOpen] = useState(false);
  const [recipOpen, setRecipOpen] = useState(false);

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

  // G3 ("让链路闭合"): Bluetooth 2.44 GHz, Pt=0 dBm, Gt=0 dBi, Gr=0 dBi, sens=-95 dBm ⇒ d ∈ [520, 580] m
  const [g3Passed, setG3Passed] = useState(false);
  const [s7Live, setS7Live] = useState<{ input: LinkBudgetInput; result: LinkBudgetResult } | null>(null);

  const handleS3Change = useCallback((res: EfficiencyChainResult) => {
    setS3Live(res);
    if (
      Math.abs(res.pinDbm - 30) < 0.5 &&
      Math.abs(res.directivityDbi - 8) < 0.3 &&
      Math.abs(res.gammaMag - 1 / 3) < 0.03 &&
      res.eirpDbm >= 36.0 - 0.02
    ) {
      setG1Passed(true);
    }
  }, []);

  const handleS4Change = useCallback((wave: PolarizationEllipseResult) => {
    setS4Live(wave);
    if (Math.abs(wave.arDb - 1.94) < 0.35 && wave.sense === 'RH') {
      setG2Step1Seen(true);
    }
    if (wave.sense === 'RH' && wave.arDb <= 1.0) {
      setG2Passed(true);
    }
  }, []);

  const handleS7Change = useCallback((input: LinkBudgetInput, result: LinkBudgetResult) => {
    setS7Live({ input, result });
    const isBle =
      input.mode === 'comm' &&
      Math.abs(input.freqHz - 2.44e9) < 0.08e9 &&
      Math.abs(input.ptDbm - 0) < 0.5 &&
      Math.abs(input.gtDbi - 0) < 0.5 &&
      Math.abs(input.grDbi - 0) < 0.5 &&
      input.distanceM >= 520 &&
      input.distanceM <= 580 &&
      Math.abs(result.marginDb) <= 1.0;
    if (isBle) setG3Passed(true);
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
  const totalMcPassed = Object.values(mcDone).filter(Boolean).length;
  const activeSecIdx = CH03_SECTIONS.findIndex((s) => s.id === activeSec);
  const unlockedHeroStages =
    (g1Passed || totalMcPassed >= 5 ? 1 : 0) +
    (g2Passed || totalMcPassed >= 10 ? 1 : 0) +
    (totalMcPassed >= 15 ? 1 : 0) +
    (g3Passed || totalMcPassed >= 18 ? 1 : 0);

  const mById = useCallback(
    (id: string) => CH03_MISCONCEPTIONS.find((m) => m.id === id)!,
    [],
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
              <span>所有数值均由页面加载时 real metrics kernel 即时算得</span>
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
        <main className="ch02-main">
          {/* ==================== 3.0 Opening ==================== */}
          <section id="s3-0" className="ch02-sec">
            <div className="sec-kicker">
              <span className="num">3.0</span>
              <span>开篇 · 约 2 分钟</span>
            </div>
            <h1>天线的基本电参数与工程度量体系</h1>
            <p className="lead">
              第 2 章从基本电流元出发推导了电磁波的辐射过程。本章将天线的内部几何结构抽象为等效端口与辐射体，系统建立全书通用的天线电参数体系，使读者能够准确解读天线技术指标，并完成深空通信等工程链路预算。
            </p>
            <ChapterHeroStage
              stageId="ch03"
              legacyLabel="2D 深空链路视图"
              legacyView={<S0DeepSpaceHero unlockedStages={unlockedHeroStages} onJumpSection={jumpTo} />}
            />
          </section>

          {/* ==================== 3.1 Pattern ==================== */}
          <section id="s3-1" className="ch02-sec">
            <div className="sec-kicker">
              <span className="num">3.1</span>
              <span style={{ color: CH03_LANES.shape.color }}>{CH03_LANES.shape.label}</span>
              <span>约 6 分钟</span>
            </div>
            <h2>方向图：E 面、H 面、3D 球面与 dB 刻度</h2>
            <DatasheetBanner rowIndex={0} />
            <p>
              在远场球面上，辐射强度 <Formula tex="U(\theta,\varphi)" /> 描绘了天线向各个方向撒出能量的厚薄。工程上用两条互相垂直的“正交切面”剖开这只三维气球：包含最大辐射方向和电场矢量的平面叫 <strong>E 面</strong>，包含最大辐射方向和磁场矢量的平面叫 <strong>H 面</strong>。
            </p>
            <p>
              为什么规格书和暗室测试图几乎永远用 <strong>dB 刻度</strong>而不是线性刻度？在下方仿真实验中切换“线性功率”与“dB”两种刻度，可以清晰观察到在线性坐标中难以分辨的低电平副瓣——它们装着 10%–16% 的总功率，决定干扰与噪声温度。
            </p>

            <div id="sbx-S1" style={{ margin: '16px 0' }}>
              <PatternReader externalPreset={s1Preset} />
            </div>

            <MisconceptionCard item={mById('M9')} onTryPreset={(sbx, p) => dispatchPreset(sbx, p)} />

            <MicroCheckGroup
              section="3.1"
              checks={CH03_MICRO_CHECKS.filter((m) => m.section === '3.1')}
              completedIds={mcDone}
              onComplete={handleMcComplete}
            />
          </section>

          {/* ==================== 3.2 Directivity, Efficiency & Gain ==================== */}
          <section id="s3-2" className="ch02-sec">
            <div className="sec-kicker">
              <span className="num">3.2</span>
              <span style={{ color: CH03_LANES.shape.color }}>{CH03_LANES.shape.label}</span>
              <span>×</span>
              <span style={{ color: CH03_LANES.ledger.color }}>{CH03_LANES.ledger.label}</span>
              <span>约 8 分钟</span>
            </div>
            <h2>方向性系数、辐射效率与增益：能量守恒的第一课</h2>
            <DatasheetBanner rowIndex={1} />
            <p>
              天线是完全无源的电磁器件，本身绝不会凭空放大总功率。<strong>方向性系数 <Formula tex="D = 4\pi/\Omega_A" /></strong> 仅反映辐射能量在空间中的重新分配：将全空间 <Formula tex="4\pi" /> 球面度的总辐射功率压缩到越窄的波束立体角 <Formula tex={String.raw`\T{om}{\Omega_A}`} /> 内，主瓣方向的辐射强度就越高，但球面积分得到的总功率严格保持不变。
            </p>

            <div id="sbx-S2" style={{ margin: '16px 0' }}>
              <S2SolidAngleIntegrator externalPreset={s2Preset} />
            </div>

            <DerivationTheater
              spec={CH03_DERIVATIONS.D1}
              onSyncSandbox={dispatchPreset}
            />

            <p style={{ marginTop: 18 }}>
              从理想无耗模型进入工程实际，馈线送来的功率在辐射进自由空间前需经历两级损耗：一部分因天线输入阻抗与馈线特性阻抗不匹配而在端口反射回发射机，对应<strong>反射效率 <Formula tex={String.raw`\T{er}{e_r = 1 - |\Gamma|^2}`} /></strong>；进入天线内部的功率又有一部分在金属导体与介质基板中转化为焦耳热，对应<strong>辐射效率 <Formula tex={String.raw`\T{ecd}{e_{cd}}`} /></strong>。按 IEEE 标准，这三个逐级递减的参数必须严格区分：方向性系数 <Formula tex="D" /> 只看方向图形状，<strong>增益 <Formula tex="G = e_{cd}D" /></strong> 计入了天线内部热损耗，而<strong>实现增益 <Formula tex="G_{\mathrm{re}} = e_r e_{cd}D" /></strong> 则进一步扣除了端口阻抗失配损失，是系统链路预算中真正生效的端口增益。
            </p>

            <div id="sbx-S3" style={{ margin: '16px 0' }}>
              <S3EfficiencyWaterfall
                externalPreset={s3Preset}
                targetEirpDbm={36}
                onStateChange={handleS3Change}
              />
            </div>

            <DerivationTheater
              spec={CH03_DERIVATIONS.D2}
              onSyncSandbox={dispatchPreset}
            />

            {/* Hard Gate G1: 把账对平 */}
            <div
              className="card"
              style={{
                marginTop: 16,
                borderLeft: `4px solid ${g1Passed ? 'var(--c-ok)' : 'var(--c-beam)'}`,
              }}
            >
              <div className="card-h">
                <span className="tag">交互预测 G1 · 功率守恒核验</span>
                <span>给 S3 调出合格的最低辐射效率</span>
                <span style={{ flex: 1 }} />
                {g1Passed ? (
                  <span style={{ color: 'var(--c-ok)', fontWeight: 700, fontSize: 12.5 }}>
                    <CheckCircle2 size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> 已达标
                  </span>
                ) : (
                  <button
                    type="button"
                    className="ibtn sm"
                    onClick={() => dispatchPreset('S3', { pinDbm: 30, vswr: 2.0, dDbi: 8, ecdLinear: 0.55 })}
                  >
                    载入 G1 初始条件
                  </button>
                )}
              </div>
              <div className="card-b" style={{ fontSize: 13.5, display: 'grid', gap: 6 }}>
                <div>
                  发射机输出 <strong className="num">P_in = 30 dBm</strong>，天线方向性 <strong className="num">D = 8 dBi</strong>，端口 <strong className="num">VSWR = 2.0</strong>（已失配 −0.51 dB）。
                  法规与链路要求 <strong>EIRP ≥ 36.0 dBm</strong>。请拖动 S3 的辐射效率滑块，找出所需的最低 <Formula tex="e_{cd}" />（答案应 ≥ 71.0%）。
                </div>
                {s3Live && (
                  <div className="num" style={{ fontSize: 12.5, color: 'var(--c-ink2)' }}>
                    当前 S3 读数：P_in = {s3Live.pinDbm.toFixed(1)} dBm · D = {s3Live.directivityDbi.toFixed(1)} dBi · e_cd = {(s3Live.ecdLinear * 100).toFixed(1)}% ·{' '}
                    <strong style={{ color: s3Live.eirpDbm >= 36 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                      EIRP = {s3Live.eirpDbm.toFixed(2)} dBm
                    </strong>
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'grid', gap: 12, marginTop: 14 }}>
              <MisconceptionCard item={mById('M1')} onTryPreset={(sbx, p) => dispatchPreset(sbx, p)} />
              <MisconceptionCard item={mById('M2')} onTryPreset={(sbx, p) => dispatchPreset(sbx, p)} />
              <MisconceptionCard item={mById('M3')} onTryPreset={(sbx, p) => dispatchPreset(sbx, p)} />
            </div>

            <MicroCheckGroup
              section="3.2"
              checks={CH03_MICRO_CHECKS.filter((m) => m.section === '3.2')}
              completedIds={mcDone}
              onComplete={handleMcComplete}
            />
          </section>

          {/* ==================== 3.3 Polarization ==================== */}
          <section id="s3-3" className="ch02-sec">
            <div className="sec-kicker">
              <span className="num">3.3</span>
              <span style={{ color: CH03_LANES.ledger.color }}>{CH03_LANES.ledger.label}</span>
              <span>约 7 分钟</span>
            </div>
            <h2>极化：线极化、圆极化、轴比与极化失配损失</h2>
            <DatasheetBanner rowIndex={2} />
            <p>
              方向图描述了辐射能量的空间分布，<strong>极化</strong>则刻画了远场电场矢量末端在垂直于传播方向的横截面内随时间描出的轨迹。将横截面的瞬时电场分解为正交的 <Formula tex="x, y" /> 两个同频简谐分量后，其幅度比 <Formula tex="E_2/E_1" /> 与相位差 <Formula tex={String.raw`\T{delta}{\delta}`} /> 共同唯一决定了极化椭圆的形状与倾斜角。特别注意：仅满足相位正交（<Formula tex="\delta = \pm 90^\circ" />）只能使椭圆主轴与坐标轴重合，必须同时满足等幅（<Formula tex="E_1 = E_2" />）才能合成真正的圆极化（轴比 <Formula tex="\mathrm{AR} = 1" />，即 <Formula tex="0\,\mathrm{dB}" />）。
            </p>
            <p>
              <strong>标准旋向约定（IEEE Std 145-2013）：</strong>采用右手定则，<strong>大拇指指向电磁波传播方向（<Formula tex="+z" />），顺着波离去的方向观察</strong>，电场矢量端点顺时针旋转定义为右旋圆极化（RHCP，对应 <Formula tex="\delta = -90^\circ" />），逆时针旋转为左旋圆极化（LHCP，对应 <Formula tex="\delta = +90^\circ" />）。点击 S4 的“迎着波看”视角，可直观验证：观察方位翻转虽会反转屏幕上的视觉转向，但电磁波的物理旋向定义绝不会改变。当来波极化与接收天线极化不一致时，接收功率需乘以极化失配因子 <Formula tex="\mathrm{PLF}" />：两线极化夹角 <Formula tex="\psi" /> 对应 <Formula tex="\cos^2\psi" />，线极化与圆极化之间恒损耗 <Formula tex="3\,\mathrm{dB}" />，而正交旋向（如 RHCP 与 LHCP）之间理论上完全隔离。
            </p>

            <div id="sbx-S4" style={{ margin: '16px 0' }}>
              <PolarizationViewer externalPreset={s4Preset} onWaveChange={handleS4Change} />
            </div>

            <DerivationTheater
              spec={CH03_DERIVATIONS.D3}
              onSyncSandbox={dispatchPreset}
            />

            {/* Hard Gate G2: 调出一个圆 */}
            <div
              className="card"
              style={{
                marginTop: 16,
                borderLeft: `4px solid ${g2Passed ? 'var(--c-ok)' : 'var(--c-beam)'}`,
              }}
            >
              <div className="card-h">
                <span className="tag">交互预测 G2 · 合成圆极化波</span>
                <span>分清“相位正交”和“真正圆极化”两个条件</span>
                <span style={{ flex: 1 }} />
                {g2Passed ? (
                  <span style={{ color: 'var(--c-ok)', fontWeight: 700, fontSize: 12.5 }}>
                    <CheckCircle2 size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> 已达标
                  </span>
                ) : (
                  <button
                    type="button"
                    className="ibtn sm"
                    onClick={() => dispatchPreset('S4', { ratio: 0.8, deltaDeg: -40 })}
                  >
                    重置 G2 初始状态
                  </button>
                )}
              </div>
              <div className="card-b" style={{ fontSize: 13.5, display: 'grid', gap: 6 }}>
                <div>
                  初始波为 <span className="num">E₂/E₁ = 0.80, δ = −40°</span>。
                  <br />
                  <strong>① 先只调相位：</strong>把 δ 拖到 <span className="num">−90°</span>，观察此时轴比 AR ≈ <span className="num">1.94 dB</span>（{g2Step1Seen ? '✓ 已观察到：仅正交相位还不是圆！' : '待验证'}）；
                  <br />
                  <strong>② 再调幅度比：</strong>把 <span className="num">E₂/E₁</span> 推近 <span className="num">1.0</span>，让它成为 <strong>AR ≤ 1.0 dB 的右旋圆极化（RHCP）</strong>。
                </div>
                {s4Live && (
                  <div className="num" style={{ fontSize: 12.5, color: 'var(--c-ink2)' }}>
                    当前 S4 读数：旋向 = {s4Live.sense} ·{' '}
                    <strong style={{ color: s4Live.sense === 'RH' && s4Live.arDb <= 1.0 ? 'var(--c-ok)' : 'var(--c-beam)' }}>
                      AR = {Number.isFinite(s4Live.arDb) ? `${s4Live.arDb.toFixed(2)} dB` : '∞（线极化）'}
                    </strong>
                  </div>
                )}
              </div>
            </div>

            <div style={{ marginTop: 14 }}>
              <MisconceptionCard item={mById('M4')} onTryPreset={(sbx, p) => dispatchPreset(sbx, p)} />
            </div>

            <MicroCheckGroup
              section="3.3"
              checks={CH03_MICRO_CHECKS.filter((m) => m.section === '3.3')}
              completedIds={mcDone}
              onComplete={handleMcComplete}
            />
          </section>

          {/* ==================== 3.4 Input Impedance & Bandwidth ==================== */}
          <section id="s3-4" className="ch02-sec">
            <div className="sec-kicker">
              <span className="num">3.4</span>
              <span style={{ color: CH03_LANES.ledger.color }}>{CH03_LANES.ledger.label}</span>
              <span>约 7 分钟</span>
            </div>
            <h2>输入阻抗、反射系数 S₁₁、VSWR 与阻抗带宽</h2>
            <DatasheetBanner rowIndex={3} />
            <p>
              从馈线往天线端口看进去，天线就是一个复阻抗负载 <Formula tex="Z_A = R_A + jX_A = (R_r + R_L) + jX_A" />。实部里 <Formula tex="R_r" /> 代表真正飞向宇宙的辐射功率，<Formula tex="R_L" /> 代表发热损耗，虚部 <Formula tex="X_A" /> 则来自第 2 章见过的近场储能。
            </p>

            {/* Collapsible 60s Transmission Line Primer (Spec §3.5) */}
            <div className="card" style={{ marginBottom: 14 }}>
              <button
                type="button"
                className="card-h"
                style={{ width: '100%', textAlign: 'left', border: 0, cursor: 'pointer', background: 'transparent' }}
                onClick={() => setTlineOpen((v) => !v)}
              >
                <span className="tag">60 秒速成</span>
                <span>没学过传输线？先补齐特性阻抗 Z₀、反射系数 Γ 与驻波比 VSWR</span>
                <span style={{ flex: 1 }} />
                {tlineOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
              {tlineOpen && (
                <div className="card-b" style={{ fontSize: 13.5, lineHeight: '22px', display: 'grid', gap: 8 }}>
                  <p style={{ margin: 0 }}>
                    把同轴电缆想成一条匀速传波的绳子，它的固有波阻抗叫<strong>特性阻抗 <Formula tex="Z_0" /></strong>（射频工程几乎统一为 50 Ω）。只要绳子末端接的负载正好等于 50 Ω，入射波就会被完全吸收，毫无回波。
                  </p>
                  <p style={{ margin: 0 }}>
                    一旦天线阻抗 <Formula tex="Z_A \neq Z_0" />，界面就会弹回一道反射波，反射电压与入射电压之比就是复数<strong>反射系数</strong>{' '}
                    <Formula tex={String.raw`\Gamma = (Z_A - Z_0)/(Z_A + Z_0)`} />。入射波和反射波在线上叠加出波峰 <Formula tex="1+|\Gamma|" /> 与波谷 <Formula tex="1-|\Gamma|" />，它们的比值叫<strong>电压驻波比 VSWR</strong>。
                  </p>
                </div>
              )}
            </div>

            <DerivationTheater
              spec={CH03_DERIVATIONS.D4}
              onSyncSandbox={dispatchPreset}
            />

            <div style={{ margin: '18px 0' }}>
              <AntennaShowcasePlate antennaId="ch03-vna-metrics" />
            </div>

            <div id="sbx-S5" style={{ margin: '16px 0' }}>
              <SmithS11 externalPreset={s5Preset} />
            </div>

            <MisconceptionCard item={mById('M5')} onTryPreset={(sbx, p) => dispatchPreset(sbx, p)} />

            {/* Collapsible Chu Limit & Bode-Fano Drawer */}
            <div className="card" style={{ marginTop: 14 }}>
              <button
                type="button"
                className="card-h"
                style={{ width: '100%', textAlign: 'left', border: 0, cursor: 'pointer', background: 'transparent' }}
                onClick={() => setChuOpen((v) => !v)}
              >
                <span className="tag">深度延伸</span>
                <span>带宽的物理极限：Chu 极限与 Bode–Fano 准则</span>
                <span style={{ flex: 1 }} />
                {chuOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
              {chuOpen && (
                <div className="card-b" style={{ fontSize: 13.5, lineHeight: '22px', display: 'grid', gap: 8 }}>
                  <p style={{ margin: 0 }}>
                    <strong>Chu 极限：</strong>任何能装进半径为 <Formula tex="a" /> 的最小球壳里的无耗单模天线，其辐射品质因数不可能低于{' '}
                    <Formula tex={String.raw`Q_{\text{Chu}} = \frac{1}{(ka)^3} + \frac{1}{ka}`} />。把天线尺寸缩小一半，近场无功储能激增 8 倍，可用带宽随之受到严格限制。
                  </p>
                  <p style={{ margin: 0 }}>
                    <strong>Bode–Fano 准则：</strong>哪怕你用无限多个无耗电感电容去匹配一副高 Q 天线，回波损耗曲线在全频轴下的积分面积也有刚性上限——想把带内匹配做得极深（如 −30 dB），带宽就必然变窄；想拓宽带宽，就必须容忍带内有一定波纹（如 VSWR ≤ 2）。
                  </p>
                </div>
              )}
            </div>

            <MicroCheckGroup
              section="3.4"
              checks={CH03_MICRO_CHECKS.filter((m) => m.section === '3.4')}
              completedIds={mcDone}
              onComplete={handleMcComplete}
            />
          </section>

          {/* ==================== 3.5 Reciprocity, Aperture & Noise ==================== */}
          <section id="s3-5" className="ch02-sec">
            <div className="sec-kicker">
              <span className="num">3.5</span>
              <span style={{ color: CH03_LANES.link.color }}>{CH03_LANES.link.label}</span>
              <span>约 6 分钟</span>
            </div>
            <h2>互易定理与接收天线：有效口径、有效长度与噪声温度</h2>
            <DatasheetBanner rowIndex={4} />

            {/* Reciprocity Statement Card */}
            <div className="card" style={{ marginBottom: 14, borderLeft: '3px solid var(--c-geom)' }}>
              <div className="card-h">
                <span className="tag">洛伦兹互易定理（工程推论）</span>
                <span>为什么规格书从不单列“接收方向图”与“接收增益”？</span>
                <span style={{ flex: 1 }} />
                <button type="button" className="ibtn sm ghost" onClick={() => setRecipOpen((v) => !v)}>
                  {recipOpen ? '收起直觉证明' : '展开直觉证明'}
                </button>
              </div>
              <div className="card-b" style={{ fontSize: 13.5, lineHeight: '22px', display: 'grid', gap: 8 }}>
                <p style={{ margin: 0 }}>
                  只要天线与周围媒质是<strong>线性、各向同性（不含铁氧体磁化器件）、无源</strong>的，同一副天线作发射用与作接收用时：<strong>方向图完全相同、增益完全相同、输入阻抗完全相同、极化特征完全匹配</strong>。
                </p>
                {recipOpen && (
                  <p style={{ margin: 0, padding: '8px 10px', borderRadius: 5, background: 'var(--c-sunk)', color: 'var(--c-ink2)', fontSize: 12.8 }}>
                    <strong>二端口直觉：</strong>把发射天线 A 和接收天线 B 之间的自由空间看作一个无源线性二端口网络，其互阻抗矩阵严格对称（<Formula tex="Z_{12} = Z_{21}" />）。因此 A 发 B 收的传输响应与 B 发 A 收完全一致，进而强迫所有天线的 <Formula tex="A_e / G" /> 等于同一个普适常数 <Formula tex="\lambda^2 / (4\pi)" />。
                  </p>
                )}
              </div>
            </div>

            <p>
              互易定理导出接收天线的核心关系式——<strong>有效接收面积 <Formula tex="A_e = \dfrac{\lambda^2}{4\pi}G" /></strong>。它揭示了一个极为重要的频率标度律：当增益 <Formula tex="G" /> 固定时，天线的能量截获面积与频率平方成反比（<Formula tex="A_e \propto 1/f^2" />）。例如，理想各向同性天线在 <Formula tex="1\,\mathrm{GHz}" /> 处的有效面积为 <Formula tex="71.5\,\mathrm{cm}^2" />，升至 <Formula tex="10\,\mathrm{GHz}" /> 时则骤缩至 <Formula tex="0.72\,\mathrm{cm}^2" />。在接收灵敏度评估中，还需同时计入天线噪声温度 <Formula tex="T_A = e_{cd}T_b + (1-e_{cd})T_0" />：天线的欧姆损耗不仅使有用信号衰减 <Formula tex="e_{cd}" />，其自身热辐射还会按 <Formula tex="(1-e_{cd})T_0" /> 注入额外热噪声，双重劣化接收系统的品质因数 <Formula tex="G/T" />。
            </p>

            <DerivationTheater
              spec={CH03_DERIVATIONS.D5}
              onSyncSandbox={dispatchPreset}
            />

            <div id="sbx-S6" style={{ margin: '16px 0' }}>
              <S6ApertureNoise externalPreset={s6Preset} />
            </div>

            <MisconceptionCard item={mById('M6')} onTryPreset={(sbx, p) => dispatchPreset(sbx, p)} />

            <MicroCheckGroup
              section="3.5"
              checks={CH03_MICRO_CHECKS.filter((m) => m.section === '3.5')}
              completedIds={mcDone}
              onComplete={handleMcComplete}
            />
          </section>

          {/* ==================== 3.6 Friis & Radar ==================== */}
          <section id="s3-6" className="ch02-sec">
            <div className="sec-kicker">
              <span className="num">3.6</span>
              <span style={{ color: CH03_LANES.link.color }}>{CH03_LANES.link.label}</span>
              <span>约 8 分钟</span>
            </div>
            <h2>弗里斯传输方程与雷达距离方程初探</h2>
            <DatasheetBanner rowIndex={5} />
            <p>
              本节将前五节建立的天线参数串联为完整的空间链路传输关系：发射机输出功率 <Formula tex="P_t" /> 经发射天线集中为等效全向辐射功率 <Formula tex="\mathrm{EIRP} = P_t G_t" />，传播距离 <Formula tex="d" /> 后在球面上展开为功率流密度 <Formula tex="S = \mathrm{EIRP}/(4\pi d^2)" />，再由接收天线按有效口径 <Formula tex="A_{er} = \lambda^2 G_r/(4\pi)" /> 截获，由此得到无线通信链路预算的基础公式——<strong>弗里斯传输方程</strong>。
            </p>
            <p>
              需特别辨清一个常见物理误区：自由空间路径损耗 <Formula tex="L_{\mathrm{fs}} = (4\pi d/\lambda)^2" /> 随频率每升高十倍增加 <Formula tex="20\,\mathrm{dB}" />，并非因为真空介质会“吸收”高频电波，而是因为该式默认收发天线<strong>增益固定</strong>，高频下接收天线的有效截获面积 <Formula tex="A_{er} \propto \lambda^2" /> 随之按平方缩小；若两端改用物理口径固定的抛物面天线，高频反而因波束更窄而使接收功率按 <Formula tex="f^2" /> 提升。进一步地，当电波照射雷达散射截面为 <Formula tex="\sigma" /> 的目标并沿原路散射返回时，电磁能量先后经历发射与回波两次球面扩散（<Formula tex="(4\pi R^2)^{-1} \times (4\pi R^2)^{-1}" />），这正是单站雷达方程中回波功率按 <Formula tex="1/R^4" /> 急剧衰减的物理根源。
            </p>

            <DerivationTheater
              spec={CH03_DERIVATIONS.D6}
              onSyncSandbox={dispatchPreset}
            />

            <div id="sbx-S7" style={{ margin: '16px 0' }}>
              <LinkBudgetWaterfall externalPreset={s7Preset} onResultChange={handleS7Change} />
            </div>

            {/* Hard Gate G3: 让链路闭合 */}
            <div
              className="card"
              style={{
                marginTop: 16,
                borderLeft: `4px solid ${g3Passed ? 'var(--c-ok)' : 'var(--c-beam)'}`,
              }}
            >
              <div className="card-h">
                <span className="tag">交互预测 G3 · 链路余量闭合</span>
                <span>求出 0 dBm 蓝牙在理想自由空间的通信极限距离</span>
                <span style={{ flex: 1 }} />
                {g3Passed ? (
                  <span style={{ color: 'var(--c-ok)', fontWeight: 700, fontSize: 12.5 }}>
                    <CheckCircle2 size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> 已达标
                  </span>
                ) : (
                  <button
                    type="button"
                    className="ibtn sm"
                    onClick={() => dispatchPreset('S7', { preset: 'ble', distanceM: 120 })}
                  >
                    载入蓝牙预设到 S7
                  </button>
                )}
              </div>
              <div className="card-b" style={{ fontSize: 13.5, display: 'grid', gap: 6 }}>
                <div>
                  在 S7 中选择<strong>“蓝牙（2.44 GHz）”</strong>预设（<span className="num">P_t = 0 dBm, G_t = 0 dBi, G_r = 0 dBi, 灵敏度 −95 dBm</span>，零附加损耗）。
                  拖动距离滑块找到让余量恰好归零（Margin ≈ 0 dB）的极限距离（精确值约 <span className="num">551 m</span>，进入 <span className="num">[520, 580] m</span> 即达标）。
                </div>
                {s7Live && (
                  <div className="num" style={{ fontSize: 12.5, color: 'var(--c-ink2)' }}>
                    当前 S7：f = {(s7Live.input.freqHz / 1e9).toFixed(2)} GHz · d = {s7Live.input.distanceM.toFixed(1)} m ·{' '}
                    <strong style={{ color: Math.abs(s7Live.result.marginDb) <= 1 ? 'var(--c-ok)' : 'var(--c-beam)' }}>
                      Margin = {s7Live.result.marginDb >= 0 ? '+' : ''}
                      {s7Live.result.marginDb.toFixed(2)} dB
                    </strong>
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'grid', gap: 12, marginTop: 14 }}>
              <MisconceptionCard item={mById('M7')} onTryPreset={(sbx, p) => dispatchPreset(sbx, p)} />
              <MisconceptionCard item={mById('M8')} onTryPreset={(sbx, p) => dispatchPreset(sbx, p)} />
            </div>

            {/* Approximation Ledger A1–A5 (Spec §7.7) */}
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
                      <th style={{ padding: '6px 8px' }}>扔掉了什么</th>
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

            <MicroCheckGroup
              section="3.6"
              checks={CH03_MICRO_CHECKS.filter((m) => m.section === '3.6')}
              completedIds={mcDone}
              onComplete={handleMcComplete}
            />
          </section>

          {/* ==================== 3.W Workshop + C1–C4 ==================== */}
          <section id="s3-w" className="ch02-sec">
            <div className="sec-kicker">
              <span className="num">3.W</span>
              <span style={{ color: CH03_LANES.link.color }}>工程综合设计实验</span>
              <span>15–30 分钟</span>
            </div>
            <h2>综合设计实验：算清一条链路（含 C1–C4 参数化达标设计任务）</h2>
            <p>
              完成基本理论学习后，需在工程场景中综合运用各项指标。下面先通过六节点设计流程完成一份完整的《链路预算论证单》（系统将自动校验口径物理上限及损耗明细完整性），再完成四道参数化综合练习 C1–C4。
            </p>
            <div style={{ display: 'grid', gap: 20 }}>
              <Ch03Workshop onSyncToS7={(preset) => dispatchPreset('S7', preset, true)} />
              <Ch03Challenges />
            </div>
          </section>

          {/* ==================== 3.R Recap & Knowledge Graph ==================== */}
          <section id="s3-r" className="ch02-sec">
            <div className="sec-kicker">
              <span className="num">3.R</span>
              <span>全章收口</span>
              <span>约 3 分钟</span>
            </div>
            <h2>本章回顾：规格书全亮、一页纸换算表与知识图谱</h2>
            <div className="row" style={{ gap: 8, margin: '0 0 14px' }}>
              <button type="button" className="ibtn sm ghost" onClick={() => onSelectChapter(2)}>
                <Sparkles size={12} /> ↩ 回到第 2 章：电磁辐射基础
              </button>
              <button type="button" className="ibtn sm ghost" onClick={() => onSelectChapter(6)}>
                <Sparkles size={12} /> → 衔接到第 6 章：口径天线与口径效率
              </button>
              <button type="button" className="ibtn sm ghost" onClick={() => onSelectChapter(9)}>
                <Sparkles size={12} /> → 衔接到第 9 章：解锁地面损耗槽位
              </button>
            </div>
            <Ch03KnowledgeGraph onJumpSection={jumpTo} onSelectChapter={onSelectChapter} />
          </section>
        </main>
      </div>
    </div>
      </MathProse>
  );
}
