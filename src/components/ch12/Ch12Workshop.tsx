import { useMemo, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Copy, Download, ShieldAlert } from 'lucide-react';
import { CH12_WORKSHOP_CASES, type Ch12WorkshopCase } from '../../data/ch12Data';
import {
  E2E_PRESETS,
  type E2EConfig,
  runE2ELink,
} from '../../kernel/channel/e2e';
import {
  type PathLossModelId,
  cellRadiusM,
  checkModelValidRange,
} from '../../kernel/channel/pathloss';
import { apertureGainDbi } from '../../kernel/channel/mmwave';
import { coherenceTimeS, maxDopplerHz } from '../../kernel/channel/doppler';
import { PDP_PRESETS, computeDelayStats, normalCpUs } from '../../kernel/channel/pdp';
import { shadowMarginDb } from '../../kernel/channel/shadow';
import { evaluateRisLink } from '../../kernel/channel/ris';
import { MathProse } from '../RichText.tsx';
import { budgetVerdict, planLabel } from './capstone.ts';
import { WorkshopVisualShowcase } from '../WorkshopVisualShowcase.tsx';

export function Ch12Workshop({incomingPlan}: {incomingPlan?: E2EConfig | null}) {
  const [adoptedPlan, setAdoptedPlan] = useState<E2EConfig | null>(null);
  const imported = adoptedPlan !== null;
  const adoptedLatest = imported && adoptedPlan === incomingPlan;
  const [selectedCase, setSelectedCase] = useState<'W1' | 'W2' | 'W3'>('W1');
  const [cfg, setCfg] = useState<E2EConfig>(() => ({ ...E2E_PRESETS.w1_mmwave_nlos }));
  const [apertureSideCm, setApertureSideCm] = useState(12);
  const [unnamedOtherLossDb, setUnnamedOtherLossDb] = useState(0);
  const [scsKhz, setScsKhz] = useState<15 | 30 | 60 | 120>(60);
  const [notes, setNotes] = useState<Record<string,string>>({});
  const noteKey = imported ? 'S8' : selectedCase;
  const tradeoffNote = notes[noteKey] ?? '';
  const setTradeoffNote = (value:string) => setNotes(prev => ({...prev, [noteKey]:value}));
  const [copyFailed,setCopyFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  // Challenge C1–C4 interactive kernel graders (Spec §11.3)
  const [c1Ans, setC1Ans] = useState('');
  const [c1Result, setC1Result] = useState<{ score: number; msg: string } | null>(null);

  const [c2Sigma, setC2Sigma] = useState('');
  const [c2Bc, setC2Bc] = useState('');
  const [c2Scs, setC2Scs] = useState<'15' | '30' | '60' | '120'>('30');
  const [c2Result, setC2Result] = useState<{ score: number; msg: string } | null>(null);

  const [c3Scs, setC3Scs] = useState<'15' | '30' | '60' | '120'>('120');
  const [c3Result, setC3Result] = useState<{ score: number; msg: string } | null>(null);

  const [c4N, setC4N] = useState('');
  const [c4Result, setC4Result] = useState<{ score: number; msg: string } | null>(null);

  const loadCase = (c: Ch12WorkshopCase) => {
    setAdoptedPlan(null);
    setSelectedCase(c.id);
    setCfg({ ...E2E_PRESETS[c.presetId] });
    setUnnamedOtherLossDb(0);
    if (c.id === 'W1') {
      setApertureSideCm(12);
      setScsKhz(120);
    } else if (c.id === 'W2') {
      setApertureSideCm(45);
      setScsKhz(120);
    } else {
      setApertureSideCm(350);
      setScsKhz(15);
    }
  };

  const loadImportedPlan = () => {
    if (!incomingPlan) return;
    const which = incomingPlan.isSatellite ? 'W3' : (incomingPlan.speedKmh >= 200 ? 'W2' : 'W1');
    setAdoptedPlan(incomingPlan);
    setSelectedCase(which);
    setCfg(incomingPlan);
    setUnnamedOtherLossDb(0);
    setApertureSideCm(which === 'W3' ? 350 : which === 'W2' ? 45 : 12);
    setScsKhz(which === 'W3' ? 15 : 120);
  };
  const e2e = useMemo(() => runE2ELink(cfg), [cfg]);

  // Automated Physics Interceptors (Spec §10.7.2)
  const interceptors = useMemo(() => {
    const alerts: Array<{ id: string; title: string; detail: string; severity: 'error' | 'warn' }> = [];

    // 1. Model valid range (M1 Hata out-of-range)
    if (!cfg.isSatellite && cfg.envMode === 'empirical') {
      const check = checkModelValidRange(cfg.pathLossModel, {
        freqHz: cfg.freqGhz * 1e9,
        distM: cfg.distM,
        hbM: cfg.hbM,
        hmM: cfg.hmM,
      });
      if (!check.inRange) {
        alerts.push({
          id: 'int-m1',
          title: '约束校验 ①（经验模型超出适用范围 M1）',
          detail: `所选路径损耗模型超出标定范围：${check.reasons.join('；')}。请换用 3GPP TR 38.901 或调整频段/距离。`,
          severity: 'error',
        });
      }
    }

    // 2. Physical aperture gain upper bound G <= 4*pi*A / lambda^2
    const apArea = Math.pow(apertureSideCm / 100, 2);
    const maxPhysGainDbi = apertureGainDbi(apArea, cfg.freqGhz * 1e9, 1.0).gainDbi;
    if (e2e.txAntGainDbi > maxPhysGainDbi + 0.001) {
      alerts.push({
        id: 'int-ap',
        title: '约束校验 ②（均匀口径估算不足）',
        detail: `发射天线声称增益 ${e2e.txAntGainDbi.toFixed(1)} dBi 超过了 ${apertureSideCm}×${apertureSideCm} cm 口径在 ${cfg.freqGhz} GHz 的理想口径估计 4πA/λ² = ${maxPhysGainDbi.toFixed(1)} dBi（↩ 第 3 / 6 章）。`,
        severity: 'error',
      });
    }

    // 3. Reject unnamed "other loss"
    if (unnamedOtherLossDb > 0) {
      alerts.push({
        id: 'int-unnamed',
        title: '约束校验 ③（不得填写未归因的“其他损耗”）',
        detail: `你填写了 ${unnamedOtherLossDb} dB 的未归因“其他损耗”！毕业设计要求每一项损耗都必须明确对应具体物理机制与所属章节模型（如雨衰、穿墙、馈线、阴影或极化失配）。`,
        severity: 'error',
      });
    }

    // 4. HSR using pedestrian OFDM SCS (T_slot > T_c)
    if (cfg.speedKmh >= 200) {
      const fm = maxDopplerHz(cfg.speedKmh, cfg.freqGhz * 1e9);
      const tcMs = coherenceTimeS(fm, 'geom') * 1000;
      const slotMs = 1 / (scsKhz / 15);
      if (slotMs > tcMs) {
        alerts.push({
          id: 'int-hsr',
          title: '约束校验 ④（高速场景沿用低速信道参数）',
          detail: `当前车速 ${cfg.speedKmh} km/h 时 f_m = ${fm.toFixed(0)} Hz、T_c = ${tcMs.toFixed(2)} ms，而 ${scsKhz} kHz 子载波时隙长达 ${slotMs.toFixed(3)} ms > T_c！请提高子载波间隔（如 60/120 kHz）并加密导频。`,
          severity: 'warn',
        });
      }
    }

    // 5. mmWave NLOS trying to punch through a whole street without mitigation
    if (cfg.freqGhz >= 24 && cfg.pathLossModel.includes('nlos') && !e2e.feasible && !alerts.some(a => a.id === 'int-m1')) {
      alerts.push({
        id: 'int-mmwave',
        title: '约束校验 ⑤（毫米波单站强行覆盖非视距街区）',
        detail: `${cfg.freqGhz} GHz 非视距在 ${cfg.distM} m 处边缘信噪比为 ${e2e.snrEdgeDb.toFixed(1)} dB，${budgetVerdict(e2e)}。在站址和终端允许的范围内，试着改变阵元数、站距或载频。`,
        severity: 'warn',
      });
    }

    return alerts;
  }, [cfg, apertureSideCm, e2e, unnamedOtherLossDb, scsKhz]);

  const buildReportMarkdown = () => {
    return [
      `# 《无线链路端到端设计报告》 — ${noteKey}`,
      `- 当前方案　${planLabel(cfg)}`,
      `> 《天线与电波传播》第 12 章综合设计实验输出`,
      '',
      '## 1. 设计场景与指标（节点 1–3）',
      `- 频段与距离：${cfg.freqGhz} GHz，有效距离 ${e2e.effectiveDistM >= 1000 ? `${(e2e.effectiveDistM / 1000).toFixed(2)} km` : `${e2e.effectiveDistM.toFixed(0)} m`}，速度 ${cfg.speedKmh} km/h`,
      `- 发射侧：P_t = ${cfg.txPowerDbm} dBm，阵元数 ${cfg.txElements}，净增益 ${e2e.txAntGainDbi.toFixed(2)} dBi，EIRP = ${e2e.eirpDbm.toFixed(2)} dBm`,
      `- 接收侧：阵元数 ${cfg.rxElements}，增益 ${e2e.rxAntGainDbi.toFixed(2)} dBi，带宽 ${(cfg.bandwidthHz / 1e6).toFixed(1)} MHz，NF = ${cfg.noiseFigureDb} dB`,
      `- 物理信道参数：阴影 σ_s = ${cfg.shadowSigmaDb} dB（边缘覆盖 ${cfg.edgeCoveragePct}%），OFDM 子载波间隔 ${scsKhz} kHz（CP = ${normalCpUs(scsKhz).cpUs.toFixed(2)} μs）`,
      '',
      '## 2. 逐级可溯源链路预算表（节点 4–6）',
      '| 环节 | 贡献 (dB/dBm) | 累计 (dBm) | 来源章节 | 计算模块 |',
      '|---|---:|---:|---|---|',
      ...e2e.stages.map(
        (s) =>
          `| ${s.label} | ${s.deltaDb >= 0 ? '+' : ''}${s.deltaDb.toFixed(2)} | ${s.cumulativeDbm.toFixed(2)} | ${s.sourceChapter} | \`${s.sourceKernel}\` |`,
      ),
      '',
      '## 3. 结论、瓶颈与工程权衡（节点 7）',
      `- 中值接收功率：${e2e.prMedianDbm.toFixed(2)} dBm | 边缘接收功率：${e2e.prEdgeDbm.toFixed(2)} dBm | 热噪声基底：${e2e.noiseDbm.toFixed(2)} dBm`,
      `- 边缘 SNR：${e2e.snrEdgeDb.toFixed(2)} dB | 边缘香农速率上限：${(e2e.rateEdgeBps / 1e6).toFixed(1)} Mbps | 判定：${e2e.feasible && !interceptors.length ? '满足预算和约束' : '需调整或复核'}`,
      `- 前三大瓶颈：${e2e.weakest.map((w) => `${w.label}(−${w.lossDb.toFixed(1)} dB)`).join('、')}`,
      `- 物理核查告警数：${interceptors.length} 条`,
      ...interceptors.map(a => '- ' + a.title + '。' + a.detail),
      `- 工程权衡记录：${tradeoffNote}`,
    ].join('\n');
  };

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(buildReportMarkdown());
      setCopied(true);
      setCopyFailed(false);
      setTimeout(() => setCopied(false), 1800);
    } catch { setCopyFailed(true); }
  };

  const handleDownloadReport = () => {
    const blob = new Blob([buildReportMarkdown()], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ch12-capstone-${noteKey.toLowerCase()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Challenge C1 Grader: 3.5 GHz UMa NLOS, max PL 120 dB, sigma=6, 90% edge -> 320 m (or 503 m forgetting margin)
  const gradeC1 = () => {
    const val = parseFloat(c1Ans);
    if (!Number.isFinite(val)) return;
    const rExact = cellRadiusM(
      {
        model: 'tr38901_uma_nlos',
        freqHz: 3.5e9,
        hbM: 25,
        hmM: 1.5,
      },
      120,
      shadowMarginDb(6, 0.9),
    );
    const rNoMargin = cellRadiusM(
      {
        model: 'tr38901_uma_nlos',
        freqHz: 3.5e9,
        hbM: 25,
        hmM: 1.5,
      },
      120,
      0,
    );
    if (Math.abs(val - rExact) <= 15) {
      setC1Result({
        score: 100,
        msg: `满分 (100/100)！理论精确解为 ${rExact.toFixed(0)} m（扣掉 90% 阴影余量 7.69 dB 后允许中值损耗 112.31 dB）。`,
      });
    } else if (Math.abs(val - rNoMargin) <= 22) {
      setC1Result({
        score: 40,
        msg: `部分分 (40/100)：你算出的 ~${rNoMargin.toFixed(0)} m 忘了扣除 90% 边缘覆盖的阴影余量 7.69 dB！加上余量后半径缩至 ${rExact.toFixed(0)} m。`,
      });
    } else {
      setC1Result({
        score: 0,
        msg: `偏差较大：先算出 90% 边缘阴影余量 M_阴 = 6 × 1.2816 = 7.69 dB，再令 3GPP UMa NLOS(3.5 GHz) 中值损耗 = 120 − 7.69 = 112.31 dB 反解距离（理论解 ${rExact.toFixed(0)} m）。`,
      });
    }
  };

  // Challenge C2 Grader: 3 taps (0ns 0dB, 500ns -3dB, 1500ns -6dB)
  const gradeC2 = () => {
    const stats = computeDelayStats(PDP_PRESETS.c2_three_tap.taps);
    const sVal = parseFloat(c2Sigma);
    const bVal = parseFloat(c2Bc);
    if (!Number.isFinite(sVal) || !Number.isFinite(bVal)) return;
    let score = 0;
    const notes: string[] = [];
    if (Math.abs(sVal - stats.rmsDelayNs) <= 20) {
      score += 35;
      notes.push(`σ_τ ✔ (${stats.rmsDelayNs.toFixed(0)} ns)`);
    } else {
      notes.push(`σ_τ 应为 ${stats.rmsDelayNs.toFixed(0)} ns`);
    }
    const bcKhz = stats.bcHalfHz / 1e3;
    if (Math.abs(bVal - bcKhz) <= 25) {
      score += 35;
      notes.push(`B_c ✔ (${bcKhz.toFixed(0)} kHz)`);
    } else {
      notes.push(`B_c = 1/(5σ_τ) 应为 ${bcKhz.toFixed(0)} kHz`);
    }
    if (c2Scs === '30') {
      score += 30;
      notes.push('SCS 30 kHz ✔（CP 2.34 μs > 1.5 μs 且 30 kHz ≪ 388 kHz）');
    } else if (c2Scs === '15') {
      score += 20;
      notes.push('15 kHz 可行（CP 4.69 μs），但 30 kHz 在满足 CP 条件下可进一步缩短时隙');
    } else {
      notes.push(`${c2Scs} kHz 的常规 CP 仅 ${normalCpUs(Number(c2Scs)).cpUs.toFixed(2)} μs < 1.5 μs 最大时延，会引发码间干扰！`);
    }
    setC2Result({ score, msg: `得分 ${score}/100：${notes.join('；')}。` });
  };

  // Challenge C3 Grader: 350 km/h, 3.5 GHz HSR SCS selection
  const gradeC3 = () => {
    const fm = maxDopplerHz(350, 3.5e9);
    const tcMs = coherenceTimeS(fm, 'geom') * 1000;
    if (c3Scs === '120') {
      setC3Result({
        score: 100,
        msg: `满分 (100/100)！f_m = ${fm.toFixed(0)} Hz、T_c = ${tcMs.toFixed(3)} ms；120 kHz 时隙 0.125 ms ≤ T_c/2 (0.186 ms) 且 f_m/Δf = 0.95% < 2%。`,
      });
    } else if (c3Scs === '60') {
      setC3Result({
        score: 50,
        msg: `部分分 (50/100)：60 kHz 满足 f_m/Δf = 1.89% < 2%，但时隙 0.25 ms 略超过 T_c/2 = 0.186 ms；严格达标需选 120 kHz（代价是 CP 缩至 0.59 μs）。`,
      });
    } else {
      setC3Result({
        score: 0,
        msg: `${c3Scs} kHz 时隙太长且 f_m/Δf 超过 2%，高铁高速移动下子载波间干扰与信道估计失效严重。`,
      });
    }
  };

  // Challenge C4 Grader: 28 GHz RIS, d1=20m, d2=50m, block=25dB, impl=3dB, 2-bit quant -> N_req = 471 (22x22 = 484)
  const gradeC4 = () => {
    const val = parseFloat(c4N);
    if (!Number.isFinite(val)) return;
    const risFull = evaluateRisLink({
      freqGhz: 28,
      d1M: 20,
      d2M: 50,
      nElements: 484,
      directBlockDb: 25,
      implLossDb: 3,
      quantBits: 2,
    });
    const risIdeal = evaluateRisLink({
      freqGhz: 28,
      d1M: 20,
      d2M: 50,
      nElements: 300,
      directBlockDb: 25,
      implLossDb: 0,
      quantBits: 0,
    });
    const nReq = Math.ceil(risFull.blockedBreakEvenN);
    const nIdeal = Math.ceil(risIdeal.blockedBreakEvenN);
    const nextSq = Math.ceil(Math.sqrt(nReq));
    if (val === nReq || val === nextSq * nextSq) {
      setC4Result({
        score: 100,
        msg: `满分 (100/100)！计入 3 dB 实现损耗与 0.91 dB 的 2-bit 量化损耗后，至少需 ${nReq} 单元（最近方阵 ${nextSq}×${nextSq} = ${nextSq * nextSq} 单元）。`,
      });
    } else if (Math.abs(val - nIdeal) <= 35) {
      setC4Result({
        score: 50,
        msg: `部分分 (50/100)：你算出的 ~${nIdeal} 单元遗漏了 3 dB 实现损耗与 0.91 dB 的 2-bit 量化损耗！补计后至少需 ${nReq} 单元（如 ${nextSq}×${nextSq} = ${nextSq * nextSq}）。`,
      });
    } else {
      setC4Result({
        score: 0,
        msg: `未命中范围：先算无遮挡平衡单元 N_be = ${Math.round(risFull.breakEvenN)}，再乘以 10^((3 + 0.91 − 25)/20) ≈ 0.0882，得最低单元数 ${nReq}（最近方阵 ${nextSq}×${nextSq} = ${nextSq * nextSq}）。`,
      });
    }
  };

  return (
    <MathProse>
    <section id="s12-w" className="sec-block" style={{ marginTop: 40 }}>
      <div className="sec-eyebrow">
        <span className="sec-num">12.W</span>

        <span style={{ color: 'var(--c-ink-3)', fontSize: '0.8rem' }}>8 节点端到端设计流程 · 物理约束校验 · 练习 C1–C4</span>
      </div>
      <h2 className="sec-title">把方案交给下一组同学，他们能复现吗？</h2>

      <p className="last12-note">从三道任务中选一道，记录原方案的瓶颈，再改一项参数。交付时写清为此多用了多少阵元、频谱或站点。切换任务会重置参数，保留各自的笔记。</p>
      {incomingPlan && <div className="last12-heading">
        <div role="status">
              <strong>{adoptedLatest ? '已采用 S8 方案' : 'S8 方案待采用'}</strong>
              <div>{planLabel(incomingPlan)}</div>
              {cfg !== incomingPlan && <div>{adoptedLatest ? '工坊调整后' : '工坊仍按原方案计算'}　{planLabel(cfg)}</div>}
              <small>采用会替换工坊参数。工坊调整不回写 S8 和全书瀑布图。</small>
            </div>
        <button type="button" className="chip-btn" aria-pressed={adoptedLatest} onClick={loadImportedPlan}>
          {adoptedLatest ? '重载 S8 方案' : '采用 S8 方案'}
        </button>
      </div>}
      {/* W1–W3 Case Selector */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))', gap: 12, marginBottom: 16 }}>
        {CH12_WORKSHOP_CASES.map((c) => {
          const active = !imported && selectedCase === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => loadCase(c)}
              className="card"
              style={{
                textAlign: 'left',
                padding: '12px 14px',
                cursor: 'pointer',
                border: `1.5px solid ${active ? 'var(--c-beam)' : 'var(--c-line)'}`,
                background: active ? 'var(--c-surface)' : 'var(--c-surface-2)',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--c-ink)' }}>{c.title}</div>
              <div style={{ fontSize: '0.73rem', fontFamily: 'var(--font-mono)', color: 'var(--c-beam)', margin: '3px 0 6px' }}>
                {c.subtitle}
              </div>
              <p style={{ margin: '0 0 8px', fontSize: '0.78rem', color: 'var(--c-ink-2)', lineHeight: 1.5 }}>{c.brief}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {c.keyNumbers.map((k) => (
                  <span
                    key={k}
                    style={{
                      fontSize: '0.68rem',
                      fontFamily: 'var(--font-mono)',
                      padding: '2px 5px',
                      borderRadius: 4,
                      background: 'var(--c-surface)',
                      border: '1px solid var(--c-line)',
                    }}
                  >
                    {k}
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </div>

      {imported ? <p className="last12-note">正在复核来自 S8 的预算。口径边长与子载波间隔是工坊另设的约束，请按安装条件调整。当前方案不计入上方街道探针的瞬时起伏。</p> :
      <div style={{ marginBottom: 16 }}>
        <WorkshopVisualShowcase
          chapter={12}
          caseId={selectedCase}
          liveMetrics={[
            { label: '载频', value: `${cfg.freqGhz} GHz` },
            { label: '速度', value: `${cfg.speedKmh} km/h` },
            { label: '发射阵元', value: `${cfg.txElements} 元` },
            { label: '边缘 SNR', value: `${e2e.snrEdgeDb >= 0 ? '+' : ''}${e2e.snrEdgeDb.toFixed(1)} dB` },
          ]}
        />
      </div>}

      {/* Automated Physics Interceptors Banner */}
      <div className="card" style={{ padding: '12px 14px', marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <span style={{ fontSize: '0.84rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ShieldAlert size={16} style={{ color: interceptors.length > 0 ? 'var(--c-warn)' : 'var(--c-ok)' }} />
            物理约束自动校验模块（实时核查口径增益上限、模型适用范围、高速多普勒与损耗归因）
          </span>
          <span style={{ fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: interceptors.length > 0 ? 'var(--c-warn)' : 'var(--c-ok)', fontWeight: 700 }}>
            {interceptors.length > 0 ? `检测到 ${interceptors.length} 项约束异常` : '全部物理核查通过 ✔'}
          </span>
        </div>
        {interceptors.length === 0 ? (
          <div style={{ fontSize: '0.78rem', color: 'var(--c-ok)' }}>
            当前 8 节点方案满足模型适用范围、口径物理增益上限及损耗逐项归因要求。
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {interceptors.map((al) => (
              <div
                key={al.id}
                style={{
                  padding: '8px 10px',
                  borderRadius: 6,
                  border: `1px solid ${al.severity === 'error' ? 'var(--c-warn)' : 'var(--c-amp)'}`,
                  background: 'var(--c-surface-2)',
                  fontSize: '0.78rem',
                }}
              >
                <strong style={{ color: al.severity === 'error' ? 'var(--c-warn)' : 'var(--c-amp)' }}>
                  <AlertTriangle size={13} style={{ display: 'inline', marginRight: 5, verticalAlign: -2 }} />
                  {al.title}：
                </strong>
                <span>{al.detail}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 8-Node Structured Decision Canvas */}
      <div className="ch12-workshop-grid" style={{ gap: 14, marginBottom: 22 }}>
        {/* Left: Nodes 1-5 */}
        <div className="card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>节点 1–5：结构化参数配置（改动实时触发物理约束校验）</div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label className="ctrl-label">
              <span>① 载频 = <strong>{cfg.freqGhz} GHz</strong></span>
              <input
                type="range"
                min={Math.min(0.5,cfg.freqGhz)}
                max={Math.max(40,cfg.freqGhz)}
                step={0.1}
                value={cfg.freqGhz}
                onChange={(e) => setCfg((p) => ({ ...p, freqGhz: Number(e.target.value) }))}
              />
            </label>
            <label className="ctrl-label">
              <span>① 移动速度 = <strong>{cfg.speedKmh} km/h</strong></span>
              <input
                type="range"
                min={0}
                max={Math.max(350, cfg.speedKmh)}
                step={5}
                value={cfg.speedKmh}
                onChange={(e) => setCfg((p) => ({ ...p, speedKmh: Number(e.target.value) }))}
              />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label className="ctrl-label">
              <span>② 路径损耗模型</span>
              <select
                value={cfg.envMode === 'knife_edge' ? 'knife_edge' : cfg.pathLossModel}
                disabled={cfg.isSatellite}
                onChange={e => {
                  const model = e.target.value as PathLossModelId;
                  setCfg(p => ({
                    ...p, envMode: 'empirical', pathLossModel: model,
                    hbM: model.includes('uma') ? 25 : model.includes('umi') ? 10 : 30,
                    hmM: selectedCase === 'W2' ? 3 : 1.5,
                  }));
                }}
                style={{ padding: '4px 6px', borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-surface)', color: 'var(--c-ink)' }}
              >
                <option value="tr38901_umi_los">3GPP UMi 视距</option>
                <option value="tr38901_umi_nlos">3GPP UMi 非视距</option>
                <option value="tr38901_uma_los">3GPP UMa 视距</option>
                <option value="tr38901_uma_nlos">3GPP UMa 非视距</option>
                <option value="hata_urban">Okumura-Hata 城区（测试越界约束校验）</option>
                <option value="cost231_metro">COST-231 城区</option>
                {cfg.envMode === 'knife_edge' && <option value="knife_edge">单刀刃绕射</option>}
                <option value="fspl">自由空间 FSPL</option>
              </select>
            </label>
            <label className="ctrl-label">
              <span>③ 发射口径边长 = <strong>{apertureSideCm} cm</strong></span>
              <input
                type="range"
                min={3}
                max={400}
                step={1}
                value={apertureSideCm}
                onChange={(e) => setApertureSideCm(Number(e.target.value))}
              />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label className="ctrl-label">
              <span>③ 发射阵元数 = <strong>{cfg.txElements} 元</strong></span>
              <select
                value={cfg.txElements}
                onChange={(e) => setCfg((p) => ({ ...p, txElements: Number(e.target.value) }))}
                style={{ padding: '4px 6px', borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-surface)', color: 'var(--c-ink)' }}
              >
                {[1, 4, 8, 16, 32, 64, 128, 256, 1000].map((n) => (
                  <option key={n} value={n}>{n} 元</option>
                ))}
              </select>
            </label>
            <label className="ctrl-label">
              <span>⑤ OFDM 子载波间隔 = <strong>{scsKhz} kHz</strong></span>
              <select
                value={scsKhz}
                onChange={(e) => setScsKhz(Number(e.target.value) as 15 | 30 | 60 | 120)}
                style={{ padding: '4px 6px', borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-surface)', color: 'var(--c-ink)' }}
              >
                <option value={15}>15 kHz (时隙 1 ms, CP 4.69 μs)</option>
                <option value={30}>30 kHz (时隙 0.5 ms, CP 2.34 μs)</option>
                <option value={60}>60 kHz (时隙 0.25 ms, CP 1.17 μs)</option>
                <option value={120}>120 kHz (时隙 0.125 ms, CP 0.59 μs)</option>
              </select>
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label className="ctrl-label">
              接收阵元数 {cfg.rxElements}
              <select value={cfg.rxElements} onChange={e=>setCfg({...cfg,rxElements:+e.target.value})}>
                {[1,2,4,8,16].map(n=><option key={n} value={n}>{n} 元</option>)}
              </select>
            </label>
            {cfg.isSatellite ?
              <label className="ctrl-label">卫星仰角 {cfg.elevDeg}°
                <input type="range" min={10} max={90} value={cfg.elevDeg} onChange={e=>setCfg({...cfg,elevDeg:+e.target.value})}/>
              </label> :
              <label className="ctrl-label">水平距离 {cfg.distM} m
                <input type="range" min={10} max={Math.max(1500,cfg.distM)} value={cfg.distM} onChange={e=>setCfg({...cfg,distM:+e.target.value})}/>
              </label>}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label className="ctrl-label">
              <span>④ 室内穿墙损耗 = <strong>{cfg.indoorPenLossDb} dB</strong></span>
              <input
                type="range"
                min={0}
                max={30}
                step={1}
                value={cfg.indoorPenLossDb}
                onChange={(e) => setCfg((p) => ({ ...p, indoorPenLossDb: Number(e.target.value) }))}
              />
            </label>
            <label className="ctrl-label">
              <span>④ “其他无名损耗”测试项 = <strong>{unnamedOtherLossDb} dB</strong></span>
              <input
                type="range"
                min={0}
                max={10}
                step={1}
                value={unnamedOtherLossDb}
                onChange={(e) => setUnnamedOtherLossDb(Number(e.target.value))}
              />
            </label>
          </div>
        </div>

        {/* Right: Nodes 6-8 (Live Budget Summary + Tradeoff Notes + Export) */}
        <div className="card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>节点 6–8：实时核算、权衡笔记与报告导出</div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-surface-2)' }}>
              <div style={{ fontSize: '0.69rem', color: 'var(--c-ink-3)' }}>边缘 SNR · 门限 {cfg.targetSnrDb} dB</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1rem', color: e2e.snrEdgeDb >= cfg.targetSnrDb ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                {e2e.snrEdgeDb >= 0 ? '+' : ''}
                {e2e.snrEdgeDb.toFixed(2)} dB
              </div>
            </div>
            <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-surface-2)' }}>
              <div style={{ fontSize: '0.69rem', color: 'var(--c-ink-3)' }}>边缘速率上限 · 目标 {cfg.targetRateMbps} Mbit/s</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1rem', color: 'var(--c-beam)' }}>
                {e2e.rateEdgeBps >= 1e9 ? `${(e2e.rateEdgeBps / 1e9).toFixed(2)} Gbps` : `${(e2e.rateEdgeBps / 1e6).toFixed(1)} Mbps`}
              </div>
            </div>
            <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-surface-2)' }}>
              <div style={{ fontSize: '0.69rem', color: 'var(--c-ink-3)' }}>可行性判定</div>
              <div style={{ fontWeight: 700, fontSize: '0.92rem', color: e2e.feasible && interceptors.length === 0 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                {e2e.feasible && interceptors.length === 0 ? '✔ 达标无告警' : '✘ 需调整方案'}
              </div>
            </div>
          </div>

          <label className="ctrl-label">
            <span>⑦ 工程权衡与补救论证笔记</span>
            <textarea
              rows={3}
              placeholder="哪一项改善了多少？需要付出什么代价？现场还要测什么？"
              value={tradeoffNote}
              onChange={(e) => setTradeoffNote(e.target.value)}
              style={{
                width: '100%',
                padding: '7px 9px',
                borderRadius: 6,
                border: '1px solid var(--c-line)',
                background: 'var(--c-surface)',
                color: 'var(--c-ink)',
                fontSize: '0.79rem',
                lineHeight: 1.5,
                resize: 'vertical',
              }}
            />
          </label>

          {!imported && <details>
            <summary>对照可能的工程取舍</summary>
            <p>{CH12_WORKSHOP_CASES.find(c => c.id === selectedCase)?.tradeoffHint}</p>
          </details>}
          {copyFailed && <small>浏览器未允许自动复制，可下载同一份报告。</small>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm btn-primary" onClick={handleCopyReport}>
              {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? '已复制设计报告' : '⑧ 复制 Markdown 设计报告'}
            </button>
            <button type="button" className="btn btn-sm" onClick={handleDownloadReport}>
              <Download size={13} /> 下载 .md 报告
            </button>
          </div>
        </div>
      </div>

      {/* Kernel-Backed Challenge Graders C1–C4 */}
      <div className="card" style={{ padding: '16px 18px' }}>
        <h3 style={{ margin: '0 0 12px', fontSize: '1.02rem' }}>本章参数化计算练习（C1–C4 · 实时自动判分与分步诊断）</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))', gap: 14 }}>
          {/* C1 */}
          <div style={{ padding: '12px', borderRadius: 8, border: '1px solid var(--c-line)', background: 'var(--c-surface-2)' }}>
            <div style={{ fontWeight: 700, fontSize: '0.84rem', marginBottom: 4 }}>C1 · 3.5 GHz 城区小区半径核算（12.1）</div>
            <p style={{ margin: '0 0 8px', fontSize: '0.78rem', color: 'var(--c-ink-2)', lineHeight: 1.5 }}>
              最大允许路径损耗 120 dB，3GPP UMa 非视距（h_b=25 m, h_m=1.5 m），σ_s = 6 dB，要求边缘覆盖率 90%。求最大小区半径（m）。
            </p>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input
                type="number"
                placeholder="输入半径"
                value={c1Ans}
                onChange={(e) => setC1Ans(e.target.value)}
                style={{ width: 108, padding: '4px 8px', borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-surface)', color: 'var(--c-ink)', fontFamily: 'var(--font-mono)' }}
              />
              <span style={{ fontSize: '0.78rem' }}>m</span>
              <button type="button" className="btn btn-sm btn-primary" onClick={gradeC1}>提交评分</button>
            </div>
            {c1Result && (
              <div style={{ marginTop: 6, fontSize: '0.75rem', color: c1Result.score === 100 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                {c1Result.score === 100 && <CheckCircle2 size={13} style={{ display: 'inline', marginRight: 4, verticalAlign: -2 }} />}
                {c1Result.msg}
              </div>
            )}
          </div>

          {/* C2 */}
          <div style={{ padding: '12px', borderRadius: 8, border: '1px solid var(--c-line)', background: 'var(--c-surface-2)' }}>
            <div style={{ fontWeight: 700, fontSize: '0.84rem', marginBottom: 4 }}>C2 · 三径信道时延与 OFDM 选型（12.3）</div>
            <p style={{ margin: '0 0 8px', fontSize: '0.78rem', color: 'var(--c-ink-2)', lineHeight: 1.5 }}>
              三径功率时延谱：(0 ns, 0 dB)、(500 ns, −3 dB)、(1500 ns, −6 dB)。求 σ_τ (ns)、B_c (kHz, 0.5定义) 。要求常规 CP 覆盖最大相对时延，从可行档位中选择时隙最短的一档。
            </p>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="number"
                placeholder="σ_τ (ns)"
                value={c2Sigma}
                onChange={(e) => setC2Sigma(e.target.value)}
                style={{ width: 84, padding: '4px 6px', borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-surface)', color: 'var(--c-ink)', fontFamily: 'var(--font-mono)' }}
              />
              <input
                type="number"
                placeholder="B_c (kHz)"
                value={c2Bc}
                onChange={(e) => setC2Bc(e.target.value)}
                style={{ width: 96, padding: '4px 6px', borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-surface)', color: 'var(--c-ink)', fontFamily: 'var(--font-mono)' }}
              />
              <select
                value={c2Scs}
                onChange={(e) => setC2Scs(e.target.value as '15' | '30' | '60' | '120')}
                style={{ padding: '4px 6px', borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-surface)', color: 'var(--c-ink)' }}
              >
                <option value="15">15 kHz</option>
                <option value="30">30 kHz</option>
                <option value="60">60 kHz</option>
                <option value="120">120 kHz</option>
              </select>
              <button type="button" className="btn btn-sm btn-primary" onClick={gradeC2}>提交评分</button>
            </div>
            {c2Result && (
              <div style={{ marginTop: 6, fontSize: '0.75rem', color: c2Result.score === 100 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                {c2Result.msg}
              </div>
            )}
          </div>

          {/* C3 */}
          <div style={{ padding: '12px', borderRadius: 8, border: '1px solid var(--c-line)', background: 'var(--c-surface-2)' }}>
            <div style={{ fontWeight: 700, fontSize: '0.84rem', marginBottom: 4 }}>C3 · 350 km/h 高铁子载波间隔选型（12.4）</div>
            <p style={{ margin: '0 0 8px', fontSize: '0.78rem', color: 'var(--c-ink-2)', lineHeight: 1.5 }}>
              3.5 GHz、350 km/h（f_m=1135 Hz, T_c=0.373 ms），要求时隙 T_slot ≤ T_c/2 且 f_m/Δf &lt; 2%。应选哪一档子载波间隔？
            </p>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <select
                value={c3Scs}
                onChange={(e) => setC3Scs(e.target.value as '15' | '30' | '60' | '120')}
                style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-surface)', color: 'var(--c-ink)' }}
              >
                <option value="15">15 kHz</option>
                <option value="30">30 kHz</option>
                <option value="60">60 kHz</option>
                <option value="120">120 kHz</option>
              </select>
              <button type="button" className="btn btn-sm btn-primary" onClick={gradeC3}>提交评分</button>
            </div>
            {c3Result && (
              <div style={{ marginTop: 6, fontSize: '0.75rem', color: c3Result.score === 100 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                {c3Result.msg}
              </div>
            )}
          </div>

          {/* C4 */}
          <div style={{ padding: '12px', borderRadius: 8, border: '1px solid var(--c-line)', background: 'var(--c-surface-2)' }}>
            <div style={{ fontWeight: 700, fontSize: '0.84rem', marginBottom: 4 }}>C4 · 28 GHz 街角 RIS 单元数核算（12.6）</div>
            <p style={{ margin: '0 0 8px', fontSize: '0.78rem', color: 'var(--c-ink-2)', lineHeight: 1.5 }}>
              d₁=20 m, d₂=50 m，直射被挡 25 dB，RIS 实现损耗 3 dB、2-bit 量化（0.91 dB）。要追平被挡直射，至少需多少半波长单元？也接受最小完整方阵的单元数。
            </p>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input
                type="number"
                placeholder="输入单元数"
                value={c4N}
                onChange={(e) => setC4N(e.target.value)}
                style={{ width: 112, padding: '4px 8px', borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-surface)', color: 'var(--c-ink)', fontFamily: 'var(--font-mono)' }}
              />
              <span style={{ fontSize: '0.78rem' }}>单元</span>
              <button type="button" className="btn btn-sm btn-primary" onClick={gradeC4}>提交评分</button>
            </div>
            {c4Result && (
              <div style={{ marginTop: 6, fontSize: '0.75rem', color: c4Result.score === 100 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                {c4Result.msg}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
      </MathProse>
  );
}
