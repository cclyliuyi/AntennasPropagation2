import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ShieldAlert,
  Trophy,
} from 'lucide-react';
import {
  C0,
  dishGainSummary,
  dishGainWithRuze,
  ruzeEfficiency,
  ruzeLossDb,
  ruzeMaxEpsMm,
  blockageEfficiency,
  analyzeReflector,
  pedestalParabolicMetrics,
  analyzePyramidalHorn,
  maxGainForFixedLength,
  minAxialLengthForExactGain,
  WAVEGUIDE_PRESETS,
} from '../../kernel/index.ts';
import { EfficiencyChain, EfficiencyRing } from './EfficiencyChain.tsx';
import { MathProse } from '../RichText.tsx';
import { WorkshopVisualShowcase } from '../WorkshopVisualShowcase.tsx';

interface Ch06WorkshopProps {
  onChallengeScore: (id: 'C1' | 'C2' | 'C3' | 'C4', score: number) => void;
}

type ArchitectureChoice = 'horn' | 'prime' | 'cassegrain' | 'offset' | 'reflectarray';

interface DesignSpecState {
  caseId: string;
  title: string;
  freqGhz: number;
  targetGainDbi: number;
  assumedEta: number;
  diameterM: number;
  arch: ArchitectureChoice;
  fOverD: number;
  feedN: number;
  epsMm: number;
  blockRatio: number;
  etaPhase: number;
  etaOhmic: number;
  fragileNote: string;
}

const OFFICIAL_CASES: Record<'W1' | 'W2' | 'W3', DesignSpecState> = {
  W1: {
    caseId: 'W1',
    title: '家用 Ku 波段卫星接收抛物面天线（12 GHz，36 dBi，防积雪低副瓣）',
    freqGhz: 12.0,
    targetGainDbi: 36.0,
    assumedEta: 0.65,
    diameterM: 0.65,
    arch: 'offset',
    fOverD: 0.6,
    feedN: 6.2,
    epsMm: 0.4,
    blockRatio: 0.0,
    etaPhase: 0.96,
    etaOhmic: 0.96,
    fragileNote: '家用 0.65 m 偏置抛物面在 12 GHz 下的物理口径裕量较小，若冲压模具误差超过 0.8 mm 或 LNB 偏离焦点，增益会立刻跌破 36 dBi。',
  },
  W2: {
    caseId: 'W2',
    title: 'X 波段 20 dBi 标准增益喇叭（10 GHz，WR-90 馈电）',
    freqGhz: 10.0,
    targetGainDbi: 20.0,
    assumedEta: 0.51,
    diameterM: 0.134,
    arch: 'horn',
    fOverD: 0.5,
    feedN: 4.0,
    epsMm: 0.05,
    blockRatio: 0.0,
    etaPhase: 0.635, // s=1/4, t=3/8 combined phase efficiency 0.8004 * 0.7930
    etaOhmic: 0.99,
    fragileNote: '角锥喇叭最脆弱的一环是口面二次相位误差：若强行缩短轴长 p，相位效率急剧下降，加宽口面反而降增益。',
  },
  W3: {
    caseId: 'W3',
    title: '70 m 深空站升级 Ka 波段（32 GHz，原有面板 ε = 0.6 mm）',
    freqGhz: 32.0,
    targetGainDbi: 84.0,
    assumedEta: 0.55,
    diameterM: 70.0,
    arch: 'cassegrain',
    fOverD: 0.42,
    feedN: 14.0,
    epsMm: 0.6,
    blockRatio: 0.11,
    etaPhase: 0.95,
    etaOhmic: 0.97,
    fragileNote: '在 32 GHz（λ = 9.37 mm）下，0.6 mm 面板误差带来 2.81 dB Ruze 损失（η_R 仅 0.523）！若要突破 85 dBi，必须上主动面板把 ε 压到 0.3 mm 以下。',
  },
};

export function Ch06Workshop({ onChallengeScore }: Ch06WorkshopProps) {
  const [tab, setTab] = useState<'canvas' | 'challenges'>('canvas');
  const [spec, setSpec] = useState<DesignSpecState>(OFFICIAL_CASES.W1);
  const [copied, setCopied] = useState(false);

  // ---------------- C1–C4 Challenge States ----------------
  // C1: 10λ circle pedestal-parabolic taper (edgeDb in [-24, 0] dB)
  const [c1EdgeDb, setC1EdgeDb] = useState<number>(-6.0);

  // C2: Shortest 20 dBi WR-90 horn @ 10 GHz
  const [c2PMm, setC2PMm] = useState<number>(175);
  const [c2A1Mm, setC2A1Mm] = useState<number>(134);
  const [c2B1Mm, setC2B1Mm] = useState<number>(105);

  // C3: Feed matching for 3 dishes F/D = 0.40, 0.50, 0.65
  const [c3N1, setC3N1] = useState<number>(3.0);
  const [c3N2, setC3N2] = useState<number>(3.0);
  const [c3N3, setC3N3] = useState<number>(3.0);

  // C4: Ruze tolerance budget for 3 m @ 30 GHz, eta0=0.65, G >= 56.00 dBi
  const [c4EpsMm, setC4EpsMm] = useState<number>(0.6);

  // ---------------- Canvas Deterministic Physics Audit ----------------
  const audit = useMemo(() => {
    const lambdaM = C0 / (spec.freqGhz * 1e9);
    const daLambda = spec.diameterM / lambdaM;
    const summary = dishGainSummary(spec.diameterM, spec.freqGhz, spec.assumedEta);
    const areaLimitDbi = summary.areaLimitDbi;

    // Required minimum diameter for targetGainDbi at assumedEta
    const gLin = Math.pow(10, spec.targetGainDbi / 10);
    const reqDiameterM = (lambdaM / Math.PI) * Math.sqrt(gLin / Math.max(0.05, spec.assumedEta));

    // Reflector or Horn illumination efficiency
    const refl = analyzeReflector(spec.fOverD, spec.feedN, spec.diameterM, spec.freqGhz, false);
    const etaSpill = spec.arch === 'horn' ? 1.0 : refl.etaS;
    const etaIllum = spec.arch === 'horn' ? 0.8106 : refl.etaT;
    const effBlockRatio = spec.arch === 'offset' || spec.arch === 'horn' || spec.arch === 'reflectarray' ? 0 : spec.blockRatio;
    const blk = blockageEfficiency(effBlockRatio);
    const etaRuze = ruzeEfficiency(spec.epsMm, spec.freqGhz);
    const ruzeLoss = ruzeLossDb(spec.epsMm, spec.freqGhz);

    const etaTotal = etaSpill * etaIllum * spec.etaPhase * blk.etaB * etaRuze * spec.etaOhmic;
    const finalGainDbi = areaLimitDbi + 10 * Math.log10(Math.max(1e-9, etaTotal));
    const marginDb = finalGainDbi - spec.targetGainDbi;
    const assumedDiffDb = 10 * Math.log10(Math.max(1e-9, etaTotal / Math.max(1e-6, spec.assumedEta)));

    // Deterministic Physics Interceptors (Spec §10.7.2 & RT-01~06)
    const alerts: Array<{ level: 'error' | 'warn' | 'ok'; tool: string; msg: string }> = [];

    // 1. em_aperture_limit: absolute thermodynamic/physical ceiling 4*pi*A/lambda^2
    if (spec.targetGainDbi > areaLimitDbi + 1e-4) {
      alerts.push({
        level: 'error',
        tool: 'em_aperture_limit',
        msg: `物理上限违背！口径 Dₐ = ${spec.diameterM.toFixed(2)} m 在 ${spec.freqGhz.toFixed(1)} GHz 的理论绝对上限（η=100%）仅为 ${areaLimitDbi.toFixed(2)} dBi，不可能达到目标 ${spec.targetGainDbi.toFixed(2)} dBi。至少需把口径放大到 ${reqDiameterM.toFixed(2)} m。`,
      });
    } else if (spec.assumedEta > 0.82) {
      alerts.push({
        level: 'warn',
        tool: 'em_aperture_limit',
        msg: `Node 2 假设口径效率 η = ${(spec.assumedEta * 100).toFixed(0)}% 过高！无反射面能在真实溢漏、遮挡与公差后突破 82%，建议设在 55%–70%。`,
      });
    }

    // 2. em_ruze: surface RMS check
    if (ruzeLoss > 2.5) {
      const epsMax15 = ruzeMaxEpsMm(1.5, spec.freqGhz);
      alerts.push({
        level: 'error',
        tool: 'em_ruze',
        msg: `表面公差警报！在 ${spec.freqGhz.toFixed(1)} GHz（λ = ${(lambdaM * 1000).toFixed(2)} mm）下，ε = ${spec.epsMm.toFixed(2)} mm 将产生 −${ruzeLoss.toFixed(2)} dB 的 Ruze 损失（η_R = ${(etaRuze * 100).toFixed(1)}%）。若想把公差损失压进 1.5 dB，需 ε ≤ ${epsMax15.toFixed(3)} mm。`,
      });
    } else if (ruzeLoss > 1.0) {
      alerts.push({
        level: 'warn',
        tool: 'em_ruze',
        msg: `Ruze 损失为 −${ruzeLoss.toFixed(2)} dB（ε = λ/${((lambdaM * 1000) / Math.max(1e-4, spec.epsMm)).toFixed(1)}），属于效率链中的主要薄弱环节。`,
      });
    }

    // 3. Cassegrain small-aperture M7 warning
    if (spec.arch === 'cassegrain' && daLambda < 40) {
      alerts.push({
        level: 'warn',
        tool: 'M7 架构约束校验',
        msg: `电口径仅 Dₐ = ${daLambda.toFixed(1)}λ（< 40λ），选卡塞格伦会导致副镜遮挡过大且副镜边缘衍射严重！建议改用偏置抛物面或前馈抛物面。`,
      });
    }

    // 4. Node 4 edge taper deviation check (for reflectors)
    if (spec.arch === 'prime' || spec.arch === 'cassegrain' || spec.arch === 'offset') {
      if (Math.abs(refl.edgeTaperDb + 11) > 4) {
        alerts.push({
          level: 'warn',
          tool: 'Node 4 边缘照射核验',
          msg: `当前口面边缘总照射为 ${refl.edgeTaperDb.toFixed(1)} dB，偏离 −11 dB ± 4 dB 最佳折衷带（溢漏 η_s=${(refl.etaS * 100).toFixed(1)}%，照射 η_t=${(refl.etaT * 100).toFixed(1)}%），请调整馈源指数 n 或焦径比 F/Dₐ。`,
        });
      }
    }

    // 5. Node 5 vs Node 2 reconciliation
    if (Math.abs(assumedDiffDb) > 0.6) {
      alerts.push({
        level: 'warn',
        tool: 'Node 5 自洽核验',
        msg: `六环连乘总效率 ${(etaTotal * 100).toFixed(1)}% 与 Node 2 初始假设 ${(spec.assumedEta * 100).toFixed(0)}% 相差 ${assumedDiffDb >= 0 ? '+' : ''}${assumedDiffDb.toFixed(2)} dB（超过 ±0.5 dB 容差），建议回写 Node 2 假设效率重新一致性。`,
      });
    }

    if (marginDb >= 0 && alerts.filter((a) => a.level === 'error').length === 0) {
      alerts.push({
        level: 'ok',
        tool: '物理约束校验通过',
        msg: `最终实得增益 ${finalGainDbi.toFixed(2)} dBi ≥ 目标 ${spec.targetGainDbi.toFixed(2)} dBi（余量 +${marginDb.toFixed(2)} dB），可导出完整《口径天线设计论证单》。`,
      });
    } else if (marginDb < 0 && spec.targetGainDbi <= areaLimitDbi) {
      alerts.push({
        level: 'warn',
        tool: '增益缺口',
        msg: `当前实得增益 ${finalGainDbi.toFixed(2)} dBi 距目标尚差 ${Math.abs(marginDb).toFixed(2)} dB：可增大口径 Dₐ、改善边缘照射、降低 ε 或改用无遮挡偏置结构。`,
      });
    }

    const rings: EfficiencyRing[] = [
      { id: 'spill', label: '溢漏', symbol: 'η_s', eta: etaSpill, color: 'var(--c-warn)', enabled: true },
      { id: 'illum', label: '照射', symbol: 'η_t', eta: etaIllum, color: 'var(--c-amp)', enabled: true },
      { id: 'phase', label: '相位', symbol: 'η_φ', eta: spec.etaPhase, color: 'var(--c-phase)', enabled: true },
      { id: 'block', label: '遮挡', symbol: 'η_b', eta: blk.etaB, color: 'var(--c-geom)', enabled: true },
      { id: 'ruze', label: '公差', symbol: 'η_R', eta: etaRuze, color: '#9a3412', enabled: true },
      { id: 'ohmic', label: '欧姆', symbol: 'η_Ω', eta: spec.etaOhmic, color: 'var(--c-ink3)', enabled: true },
    ];

    // Identify weakest link automatically
    const weakest = [...rings].sort((a, b) => a.eta - b.eta)[0];

    return {
      lambdaM,
      daLambda,
      areaLimitDbi,
      reqDiameterM,
      refl,
      etaTotal,
      finalGainDbi,
      marginDb,
      ruzeLoss,
      hpbwEstDeg: summary.hpbwEstDeg,
      farFieldM: summary.farFieldM,
      rings,
      alerts,
      weakest,
    };
  }, [spec]);

  // Export Markdown 《口径天线设计论证单》
  const reportMarkdown = useMemo(() => {
    return [
      `# 口径天线设计论证单（6.W Capstone）`,
      ``,
      `- **任务场景**：${spec.title}`,
      `- **工作频率与波长**：f = ${spec.freqGhz.toFixed(2)} GHz，λ = ${(audit.lambdaM * 1000).toFixed(2)} mm`,
      `- **目标增益**：${spec.targetGainDbi.toFixed(2)} dBi`,
      `- **选定构型**：${spec.arch}（口径 Dₐ = ${spec.diameterM.toFixed(2)} m = ${audit.daLambda.toFixed(1)} λ）`,
      `- **理论面积上限 (4πA/λ²)**：${audit.areaLimitDbi.toFixed(2)} dBi`,
      `- **焦径比 / 馈源**：F/Dₐ = ${spec.fOverD.toFixed(2)}，n = ${spec.feedN.toFixed(1)}（边缘照射 ${audit.refl.edgeTaperDb.toFixed(1)} dB）`,
      `- **表面公差**：ε = ${spec.epsMm.toFixed(2)} mm（Ruze 损失 −${audit.ruzeLoss.toFixed(2)} dB）`,
      ``,
      `## 六环口径效率连乘预算`,
      ...audit.rings.map(
        (r) => `- ${r.label} (${r.symbol}): ${(r.eta * 100).toFixed(1)}% (−${(-10 * Math.log10(Math.max(1e-9, r.eta))).toFixed(2)} dB)`,
      ),
      `- **总口径效率 η_ap**：${(audit.etaTotal * 100).toFixed(1)}%（总损失 −${(-10 * Math.log10(Math.max(1e-9, audit.etaTotal))).toFixed(2)} dB）`,
      `- **最终实得增益**：**${audit.finalGainDbi.toFixed(2)} dBi**（相对目标 ${audit.marginDb >= 0 ? '+' : ''}${audit.marginDb.toFixed(2)} dB）`,
      `- **估算波束宽 / 远场边界**：HPBW ≈ ${audit.hpbwEstDeg.toFixed(2)}°，2Dₐ²/λ = ${audit.farFieldM.toFixed(1)} m`,
      ``,
      `## 最脆弱的一环`,
      `- 自动识别最薄弱环：**${audit.weakest.label}（${audit.weakest.symbol} = ${(audit.weakest.eta * 100).toFixed(1)}%）**`,
      `- 工程师判断：${spec.fragileNote}`,
    ].join('\n');
  }, [spec, audit]);

  const handleCopyReport = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(reportMarkdown).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadReport = () => {
    const blob = new Blob([reportMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ch06-aperture-design-${spec.caseId}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ---------------- C1–C4 Live Evaluations ----------------
  const c1Eval = useMemo(() => {
    const m = pedestalParabolicMetrics(c1EdgeDb);
    const hpbwDeg = m.hpbwDegFactor / 10;
    const passSll = m.sllDb <= -22.0;
    const passEta = m.etaT >= 0.9;
    const passBw = hpbwDeg <= 6.7;
    const passed = passSll && passEta && passBw;
    const score = passed ? Math.min(100, Math.round(70 + (m.etaT - 0.9) * 600)) : 0;
    return { ...m, hpbwDeg, passSll, passEta, passBw, passed, score };
  }, [c1EdgeDb]);

  const c2Ref = useMemo(() => {
    const wg = WAVEGUIDE_PRESETS['WR-90'];
    return minAxialLengthForExactGain(20.0, wg.aMm, wg.bMm, 10.0);
  }, []);

  const c2Eval = useMemo(() => {
    const wg = WAVEGUIDE_PRESETS['WR-90'];
    const res = analyzePyramidalHorn(wg.aMm, wg.bMm, c2A1Mm, c2B1Mm, c2PMm, 10.0);
    const passed = res.gainExactDbi >= 20.0;
    const score = passed
      ? Math.max(60, Math.min(100, Math.round(100 - 2 * Math.max(0, c2PMm - c2Ref.pMm))))
      : 0;
    return { ...res, passed, score };
  }, [c2A1Mm, c2B1Mm, c2PMm, c2Ref.pMm]);

  const c3Eval = useMemo(() => {
    const items = [
      { fd: 0.4, n: c3N1 },
      { fd: 0.5, n: c3N2 },
      { fd: 0.65, n: c3N3 },
    ].map((it) => {
      const m = analyzeReflector(it.fd, it.n, 1.0, 12.0, false);
      const okProd = m.etaProduct >= 0.8;
      const okTaper = Math.abs(m.edgeTaperDb + 11.0) <= 1.5;
      return { ...it, ...m, okProd, okTaper };
    });
    const passed = items.every((i) => i.okProd);
    const perfect = passed && items.every((i) => i.okTaper);
    const score = perfect ? 100 : passed ? 85 : Math.round((items.filter((i) => i.okProd).length / 3) * 55);
    return { items, passed, perfect, score };
  }, [c3N1, c3N2, c3N3]);

  const c4Eval = useMemo(() => {
    const res = dishGainWithRuze(3.0, 0.65, c4EpsMm, 30.0);
    const maxBudgetDb = res.idealDbi - 56.0;
    const epsMax = ruzeMaxEpsMm(maxBudgetDb, 30.0); // ~0.486 mm
    const passed = res.actualDbi >= 56.0;
    const sweet = passed && c4EpsMm >= 0.46 && c4EpsMm <= epsMax + 0.002;
    const score = !passed ? 0 : sweet ? 100 : Math.max(70, Math.round(100 - (epsMax - c4EpsMm) * 90));
    return { ...res, epsMax, passed, sweet, score };
  }, [c4EpsMm]);

  return (
    <MathProse>
    <div className="sb" id="sb-6W">
      <div className="sb-head">
        <span className="sb-id">6.W</span>
        <span className="sb-title">综合设计实验：抛物面与口径天线设计（6 节点流程 · 物理约束校验 · 练习 C1–C4）</span>
        <span className="sp" />
        <div className="seg" role="tablist">
          <button type="button" className={tab === 'canvas' ? 'on' : ''} onClick={() => setTab('canvas')}>
            6 节点设计画布
          </button>
          <button type="button" className={tab === 'challenges' ? 'on' : ''} onClick={() => setTab('challenges')}>
            C1–C4 工程达标设计任务
          </button>
        </div>
      </div>

      {tab === 'canvas' ? (
        <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Official Case Presets W1 / W2 / W3 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink2)' }}>官方基准案例：</span>
            {(['W1', 'W2', 'W3'] as const).map((cid) => (
              <button
                key={cid}
                type="button"
                className={`ibtn sm${spec.caseId === cid ? ' pri' : ''}`}
                onClick={() => setSpec(OFFICIAL_CASES[cid])}
              >
                {cid} · {cid === 'W1' ? 'Ku 12GHz 偏置抛物面' : cid === 'W2' ? 'X 波段 20dBi 喇叭' : '70m 深空站 Ka 升级'}
              </button>
            ))}
            <button
              type="button"
              className="ibtn sm"
              title="测试口径物理上限校验：0.6 m 口径在 12 GHz 下要求 38 dBi 增益"
              onClick={() =>
                setSpec({
                  ...OFFICIAL_CASES.W1,
                  caseId: 'TEST',
                  title: '边界压力测试：0.6 m @ 12 GHz 强要 38 dBi（违背 4πA/λ² 上限）',
                  diameterM: 0.6,
                  targetGainDbi: 38.0,
                })
              }
            >
              测试上限校验 (0.6m→38dBi)
            </button>
          </div>

          <WorkshopVisualShowcase
            chapter={6}
            caseId={spec.caseId === 'W2' ? 'W2' : spec.caseId === 'W3' ? 'W3' : 'W1'}
            liveMetrics={[
              { label: '频率', value: `${spec.freqGhz.toFixed(1)} GHz` },
              { label: '口径 D_a', value: `${spec.diameterM.toFixed(2)} m (${audit.daLambda.toFixed(1)}λ)` },
              { label: '实得增益', value: `${audit.finalGainDbi.toFixed(1)} dBi` },
              { label: '总口径效率', value: `${(audit.etaTotal * 100).toFixed(1)}%` },
            ]}
          />

          {/* 6-Node Structured Engineering Canvas */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 10 }}>
            {/* Node 1: Requirements */}
            <div style={{ border: '1px solid var(--c-rule)', borderRadius: 6, padding: 10, background: 'var(--c-paper)' }}>
              <div style={{ fontSize: 11.5, fontFamily: 'var(--f-mono)', color: 'var(--c-beam)', fontWeight: 600 }}>
                NODE 1 · 需求确认
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--c-ink)', margin: '4px 0 8px' }}>{spec.title}</div>
              <label className="sl" style={{ marginBottom: 6 }}>
                <span className="lb">
                  频率 f <b className="num">{spec.freqGhz.toFixed(1)} GHz (λ={(audit.lambdaM * 1000).toFixed(1)}mm)</b>
                </span>
                <input
                  type="range"
                  min={2}
                  max={40}
                  step={0.5}
                  value={spec.freqGhz}
                  onChange={(e) => setSpec((p) => ({ ...p, freqGhz: Number(e.target.value) }))}
                />
              </label>
              <label className="sl">
                <span className="lb">
                  目标增益 G_req <b className="num">{spec.targetGainDbi.toFixed(1)} dBi</b>
                </span>
                <input
                  type="range"
                  min={15}
                  max={88}
                  step={0.5}
                  value={spec.targetGainDbi}
                  onChange={(e) => setSpec((p) => ({ ...p, targetGainDbi: Number(e.target.value) }))}
                />
              </label>
            </div>

            {/* Node 2: Physical Aperture Sizing */}
            <div style={{ border: '1px solid var(--c-rule)', borderRadius: 6, padding: 10, background: 'var(--c-paper)' }}>
              <div style={{ fontSize: 11.5, fontFamily: 'var(--f-mono)', color: 'var(--c-beam)', fontWeight: 600 }}>
                NODE 2 · 口径反推 (4πA/λ²)
              </div>
              <div className="num" style={{ fontSize: 11.5, color: 'var(--c-ink2)', margin: '4px 0 8px' }}>
                按 η={(spec.assumedEta * 100).toFixed(0)}% 反推需 Dₐ ≥ <strong>{audit.reqDiameterM.toFixed(2)} m</strong> · 理论上限 {audit.areaLimitDbi.toFixed(2)} dBi
              </div>
              <label className="sl" style={{ marginBottom: 6 }}>
                <span className="lb">
                  假设效率 η₀ <b className="num">{(spec.assumedEta * 100).toFixed(0)}%</b>
                </span>
                <input
                  type="range"
                  min={0.35}
                  max={0.92}
                  step={0.01}
                  value={spec.assumedEta}
                  onChange={(e) => setSpec((p) => ({ ...p, assumedEta: Number(e.target.value) }))}
                />
              </label>
              <label className="sl">
                <span className="lb">
                  实际口径 Dₐ <b className="num">{spec.diameterM.toFixed(2)} m ({audit.daLambda.toFixed(1)}λ)</b>
                </span>
                <input
                  type="range"
                  min={0.1}
                  max={spec.diameterM > 15 ? 80 : 6}
                  step={spec.diameterM > 15 ? 1 : 0.05}
                  value={spec.diameterM}
                  onChange={(e) => setSpec((p) => ({ ...p, diameterM: Number(e.target.value) }))}
                />
              </label>
            </div>

            {/* Node 3: Architecture Selection */}
            <div style={{ border: '1px solid var(--c-rule)', borderRadius: 6, padding: 10, background: 'var(--c-paper)' }}>
              <div style={{ fontSize: 11.5, fontFamily: 'var(--f-mono)', color: 'var(--c-beam)', fontWeight: 600 }}>
                NODE 3 · 天线构型选型
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 8 }}>
                {(
                  [
                    ['horn', '角锥喇叭'],
                    ['prime', '前馈抛物面'],
                    ['cassegrain', '卡塞格伦'],
                    ['offset', '偏置抛物面'],
                    ['reflectarray', '平面反射阵'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    className={`ibtn sm${spec.arch === k ? ' pri' : ''}`}
                    onClick={() =>
                      setSpec((p) => ({
                        ...p,
                        arch: k,
                        blockRatio: k === 'offset' || k === 'horn' || k === 'reflectarray' ? 0 : Math.max(0.1, p.blockRatio),
                      }))
                    }
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="num" style={{ fontSize: 11, color: 'var(--c-ink3)', marginTop: 8 }}>
                估算 HPBW ≈ {audit.hpbwEstDeg.toFixed(2)}° · 远场 2Dₐ²/λ ≈ {audit.farFieldM.toFixed(1)} m
              </div>
            </div>

            {/* Node 4: Illumination & Geometry */}
            <div style={{ border: '1px solid var(--c-rule)', borderRadius: 6, padding: 10, background: 'var(--c-paper)' }}>
              <div style={{ fontSize: 11.5, fontFamily: 'var(--f-mono)', color: 'var(--c-beam)', fontWeight: 600 }}>
                NODE 4 · 焦径比与馈源照射
              </div>
              <label className="sl" style={{ marginTop: 6, marginBottom: 6 }}>
                <span className="lb">
                  焦径比 F/Dₐ <b className="num">{spec.fOverD.toFixed(2)}</b>
                </span>
                <input
                  type="range"
                  min={0.3}
                  max={0.9}
                  step={0.02}
                  value={spec.fOverD}
                  onChange={(e) => setSpec((p) => ({ ...p, fOverD: Number(e.target.value) }))}
                />
              </label>
              <label className="sl">
                <span className="lb">
                  馈源指数 n <b className="num">{spec.feedN.toFixed(1)} (边缘 {audit.refl.edgeTaperDb.toFixed(1)} dB)</b>
                </span>
                <input
                  type="range"
                  min={1}
                  max={18}
                  step={0.2}
                  value={spec.feedN}
                  onChange={(e) => setSpec((p) => ({ ...p, feedN: Number(e.target.value) }))}
                />
              </label>
            </div>

            {/* Node 5: Tolerance & Blockage */}
            <div style={{ border: '1px solid var(--c-rule)', borderRadius: 6, padding: 10, background: 'var(--c-paper)' }}>
              <div style={{ fontSize: 11.5, fontFamily: 'var(--f-mono)', color: 'var(--c-beam)', fontWeight: 600 }}>
                NODE 5 · 表面公差与遮挡预算
              </div>
              <label className="sl" style={{ marginTop: 6, marginBottom: 6 }}>
                <span className="lb">
                  面精度 ε <b className="num">{spec.epsMm.toFixed(2)} mm (−{audit.ruzeLoss.toFixed(2)} dB)</b>
                </span>
                <input
                  type="range"
                  min={0}
                  max={2.0}
                  step={0.05}
                  value={spec.epsMm}
                  onChange={(e) => setSpec((p) => ({ ...p, epsMm: Number(e.target.value) }))}
                />
              </label>
              <label className="sl">
                <span className="lb">
                  遮挡比 d/Dₐ <b className="num">{(spec.blockRatio * 100).toFixed(0)}%</b>
                </span>
                <input
                  type="range"
                  min={0}
                  max={0.3}
                  step={0.01}
                  disabled={spec.arch === 'offset' || spec.arch === 'horn' || spec.arch === 'reflectarray'}
                  value={spec.blockRatio}
                  onChange={(e) => setSpec((p) => ({ ...p, blockRatio: Number(e.target.value) }))}
                />
              </label>
            </div>

            {/* Node 6: Most Fragile Ring & Export */}
            <div style={{ border: '1px solid var(--c-rule)', borderRadius: 6, padding: 10, background: 'var(--c-paper)' }}>
              <div style={{ fontSize: 11.5, fontFamily: 'var(--f-mono)', color: 'var(--c-beam)', fontWeight: 600 }}>
                NODE 6 · 最脆弱的一环与论证单
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--c-warn)', margin: '4px 0 6px' }}>
                系统识别最薄弱效率环节：{audit.weakest.label} ({audit.weakest.symbol} = {(audit.weakest.eta * 100).toFixed(1)}%)
              </div>
              <textarea
                rows={2}
                value={spec.fragileNote}
                onChange={(e) => setSpec((p) => ({ ...p, fragileNote: e.target.value }))}
                style={{
                  width: '100%',
                  fontSize: 11.5,
                  fontFamily: 'var(--f-ui)',
                  background: 'var(--c-sunk)',
                  color: 'var(--c-ink)',
                  border: '1px solid var(--c-rule2)',
                  borderRadius: 4,
                  padding: '5px 7px',
                  resize: 'vertical',
                }}
              />
              <div className="row" style={{ gap: 6, marginTop: 6 }}>
                <button type="button" className="ibtn sm pri" onClick={handleCopyReport}>
                  {copied ? <ClipboardCheck size={13} /> : <Copy size={13} />}
                  {copied ? '已复制 Markdown' : '复制论证单'}
                </button>
                <button type="button" className="ibtn sm" onClick={handleDownloadReport}>
                  <Download size={13} />
                  导出 .md
                </button>
              </div>
            </div>
          </div>

          {/* Live Six-Ring Efficiency Chain */}
          <EfficiencyChain
            title="综合设计实验六环效率预算连乘核验"
            rings={audit.rings}
            areaLimitDbi={audit.areaLimitDbi}
          />

          {/* Deterministic Physics Interceptors Panel */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {audit.alerts.map((al, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  padding: '8px 11px',
                  borderRadius: 6,
                  fontSize: 12.5,
                  lineHeight: '19px',
                  border: `1px solid ${
                    al.level === 'error'
                      ? 'var(--c-warn)'
                      : al.level === 'ok'
                        ? 'var(--c-ok)'
                        : 'var(--c-geom)'
                  }`,
                  background:
                    al.level === 'error'
                      ? 'color-mix(in srgb, var(--c-warn) 10%, var(--c-paper))'
                      : al.level === 'ok'
                        ? 'color-mix(in srgb, var(--c-ok) 10%, var(--c-paper))'
                        : 'color-mix(in srgb, var(--c-geom) 8%, var(--c-paper))',
                  color: 'var(--c-ink)',
                }}
              >
                {al.level === 'error' ? (
                  <ShieldAlert size={16} style={{ color: 'var(--c-warn)', flex: 'none', marginTop: 2 }} />
                ) : al.level === 'ok' ? (
                  <CheckCircle2 size={16} style={{ color: 'var(--c-ok)', flex: 'none', marginTop: 2 }} />
                ) : (
                  <AlertTriangle size={16} style={{ color: 'var(--c-geom)', flex: 'none', marginTop: 2 }} />
                )}
                <div>
                  <strong className="num" style={{ marginRight: 6 }}>
                    [{al.tool}]
                  </strong>
                  {al.msg}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* ---------------- Tab 2: C1–C4 Engineering Challenges ---------------- */
        <div style={{ padding: 14, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))', gap: 12 }}>
          {/* C1: Aperture Sculpting */}
          <div style={{ border: '1px solid var(--c-rule)', borderRadius: 6, padding: 12, background: 'var(--c-paper)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <strong style={{ fontSize: 13.5 }}>C1 · 口径锥削优化（10λ 圆形口径）</strong>
              <span className="num" style={{ fontSize: 12, fontWeight: 600, color: c1Eval.passed ? 'var(--c-ok)' : 'var(--c-ink3)' }}>
                <Trophy size={13} style={{ display: 'inline', marginRight: 3 }} />
                {c1Eval.score} 分
              </span>
            </div>
            <p style={{ fontSize: 12, color: 'var(--c-ink2)', margin: '0 0 8px', lineHeight: '18px' }}>
              调节 10λ 圆口径的抛物面基座边缘电平 <span className="num">C + (1−C)(1−ρ²)</span>，同时满足：SLL ≤ −22 dB、η_t ≥ 0.90、HPBW ≤ 6.7°。
            </p>
            <label className="sl" style={{ marginBottom: 8 }}>
              <span className="lb">
                边缘基座电平 <b className="num">{c1EdgeDb.toFixed(1)} dB (C = {Math.pow(10, c1EdgeDb / 20).toFixed(3)})</b>
              </span>
              <input
                type="range"
                min={-24}
                max={0}
                step={0.2}
                value={c1EdgeDb}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setC1EdgeDb(v);
                  const m = pedestalParabolicMetrics(v);
                  const bw = m.hpbwDegFactor / 10;
                  if (m.sllDb <= -22 && m.etaT >= 0.9 && bw <= 6.7) {
                    onChallengeScore('C1', Math.min(100, Math.round(70 + (m.etaT - 0.9) * 600)));
                  }
                }}
              />
            </label>
            <div className="num" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 11.5 }}>
              <span style={{ color: c1Eval.passSll ? 'var(--c-ok)' : 'var(--c-warn)' }}>SLL {c1Eval.sllDb.toFixed(2)} dB</span>
              <span style={{ color: c1Eval.passEta ? 'var(--c-ok)' : 'var(--c-warn)' }}>η_t {c1Eval.etaT.toFixed(4)}</span>
              <span style={{ color: c1Eval.passBw ? 'var(--c-ok)' : 'var(--c-warn)' }}>HPBW {c1Eval.hpbwDeg.toFixed(2)}°</span>
            </div>
          </div>

          {/* C2: Shortest 20 dBi WR-90 Horn */}
          <div style={{ border: '1px solid var(--c-rule)', borderRadius: 6, padding: 12, background: 'var(--c-paper)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <strong style={{ fontSize: 13.5 }}>C2 · 最短的 20 dBi 角锥喇叭</strong>
              <span className="num" style={{ fontSize: 12, fontWeight: 600, color: c2Eval.passed ? 'var(--c-ok)' : 'var(--c-ink3)' }}>
                <Trophy size={13} style={{ display: 'inline', marginRight: 3 }} />
                {c2Eval.score} 分
              </span>
            </div>
            <p style={{ fontSize: 12, color: 'var(--c-ink2)', margin: '0 0 8px', lineHeight: '18px' }}>
              WR-90 @ 10 GHz：在菲涅耳精确增益 ≥ 20.00 dBi 前提下把轴长 p 压到最短（理论最短极限 {c2Ref.pMm.toFixed(1)} mm）。
            </p>
            <label className="sl" style={{ marginBottom: 5 }}>
              <span className="lb">
                轴向长 p <b className="num">{c2PMm.toFixed(1)} mm</b>
              </span>
              <input
                type="range"
                min={140}
                max={210}
                step={0.5}
                value={c2PMm}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setC2PMm(v);
                  const wg = WAVEGUIDE_PRESETS['WR-90'];
                  const r = analyzePyramidalHorn(wg.aMm, wg.bMm, c2A1Mm, c2B1Mm, v, 10);
                  if (r.gainExactDbi >= 20) {
                    onChallengeScore('C2', Math.max(60, Math.min(100, Math.round(100 - 2 * Math.max(0, v - c2Ref.pMm)))));
                  }
                }}
              />
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 6 }}>
              <label className="sl">
                <span className="lb">
                  a₁ <b className="num">{c2A1Mm.toFixed(1)}mm</b>
                </span>
                <input
                  type="range"
                  min={90}
                  max={170}
                  step={0.5}
                  value={c2A1Mm}
                  onChange={(e) => setC2A1Mm(Number(e.target.value))}
                />
              </label>
              <label className="sl">
                <span className="lb">
                  b₁ <b className="num">{c2B1Mm.toFixed(1)}mm</b>
                </span>
                <input
                  type="range"
                  min={70}
                  max={140}
                  step={0.5}
                  value={c2B1Mm}
                  onChange={(e) => setC2B1Mm(Number(e.target.value))}
                />
              </label>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className="num" style={{ fontSize: 11.5, color: c2Eval.passed ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                精确增益 {c2Eval.gainExactDbi.toFixed(2)} dBi (目标 ≥ 20.00)
              </span>
              <button
                type="button"
                className="ibtn sm"
                onClick={() => {
                  const wg = WAVEGUIDE_PRESETS['WR-90'];
                  const opt = maxGainForFixedLength(wg.aMm, wg.bMm, c2PMm, 10);
                  setC2A1Mm(Number(opt.a1Mm.toFixed(1)));
                  setC2B1Mm(Number(opt.b1Mm.toFixed(1)));
                  if (opt.gainExactDbi >= 20) {
                    onChallengeScore('C2', Math.max(60, Math.min(100, Math.round(100 - 2 * Math.max(0, c2PMm - c2Ref.pMm)))));
                  }
                }}
              >
                当前 p 最优口面
              </button>
            </div>
          </div>

          {/* C3: Feed Matching for 3 Dishes */}
          <div style={{ border: '1px solid var(--c-rule)', borderRadius: 6, padding: 12, background: 'var(--c-paper)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <strong style={{ fontSize: 13.5 }}>C3 · 不同焦径比抛物面馈源匹配</strong>
              <span className="num" style={{ fontSize: 12, fontWeight: 600, color: c3Eval.passed ? 'var(--c-ok)' : 'var(--c-ink3)' }}>
                <Trophy size={13} style={{ display: 'inline', marginRight: 3 }} />
                {c3Eval.score} 分
              </span>
            </div>
            <p style={{ fontSize: 12, color: 'var(--c-ink2)', margin: '0 0 8px', lineHeight: '18px' }}>
              为 F/D = 0.40、0.50、0.65 三种焦径比抛物面分别选配馈源指数 n，使三者均 η_s·η_t ≥ 0.80；全部边缘照射落在 −11 ± 1.5 dB 即得满分！
            </p>
            {[
              { lbl: 'F/D = 0.40', val: c3N1, set: setC3N1, evalItem: c3Eval.items[0] },
              { lbl: 'F/D = 0.50', val: c3N2, set: setC3N2, evalItem: c3Eval.items[1] },
              { lbl: 'F/D = 0.65', val: c3N3, set: setC3N3, evalItem: c3Eval.items[2] },
            ].map((row) => (
              <label key={row.lbl} className="sl" style={{ marginBottom: 5 }}>
                <span className="lb">
                  {row.lbl} → n = <b className="num">{row.val.toFixed(1)}</b>
                  <span
                    className="num"
                    style={{
                      marginLeft: 6,
                      color: row.evalItem.okProd ? 'var(--c-ok)' : 'var(--c-warn)',
                    }}
                  >
                    η={(row.evalItem.etaProduct * 100).toFixed(1)}% · 边缘 {row.evalItem.edgeTaperDb.toFixed(1)} dB
                  </span>
                </span>
                <input
                  type="range"
                  min={1}
                  max={14}
                  step={0.2}
                  value={row.val}
                  onChange={(e) => {
                    const nv = Number(e.target.value);
                    row.set(nv);
                    const nextNs = [
                      row.lbl === 'F/D = 0.40' ? nv : c3N1,
                      row.lbl === 'F/D = 0.50' ? nv : c3N2,
                      row.lbl === 'F/D = 0.65' ? nv : c3N3,
                    ];
                    const fds = [0.4, 0.5, 0.65];
                    const ms = fds.map((fd, idx) => analyzeReflector(fd, nextNs[idx], 1, 12, false));
                    if (ms.every((m) => m.etaProduct >= 0.8)) {
                      const perf = ms.every((m) => Math.abs(m.edgeTaperDb + 11) <= 1.5);
                      onChallengeScore('C3', perf ? 100 : 85);
                    }
                  }}
                />
              </label>
            ))}
          </div>

          {/* C4: Ruze Surface Tolerance Budget */}
          <div style={{ border: '1px solid var(--c-rule)', borderRadius: 6, padding: 12, background: 'var(--c-paper)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <strong style={{ fontSize: 13.5 }}>C4 · 表面公差经济预算</strong>
              <span className="num" style={{ fontSize: 12, fontWeight: 600, color: c4Eval.passed ? 'var(--c-ok)' : 'var(--c-ink3)' }}>
                <Trophy size={13} style={{ display: 'inline', marginRight: 3 }} />
                {c4Eval.score} 分
              </span>
            </div>
            <p style={{ fontSize: 12, color: 'var(--c-ink2)', margin: '0 0 8px', lineHeight: '18px' }}>
              3 m 反射面 @ 30 GHz（其余效率合计 η₀ = 0.65），要求 G ≥ 56.00 dBi。请找出最省钱（尽可能放宽但仍达标）的公差 ε！
            </p>
            <label className="sl" style={{ marginBottom: 8 }}>
              <span className="lb">
                设计面精度 ε <b className="num">{c4EpsMm.toFixed(3)} mm</b>
              </span>
              <input
                type="range"
                min={0.1}
                max={0.8}
                step={0.005}
                value={c4EpsMm}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setC4EpsMm(v);
                  const r = dishGainWithRuze(3.0, 0.65, v, 30.0);
                  if (r.actualDbi >= 56.0) {
                    const sweet = v >= 0.46 && v <= c4Eval.epsMax + 0.002;
                    onChallengeScore('C4', sweet ? 100 : Math.max(70, Math.round(100 - (c4Eval.epsMax - v) * 90)));
                  }
                }}
              />
            </label>
            <div className="num" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, fontSize: 11.5 }}>
              <span style={{ color: c4Eval.passed ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                实得增益 {c4Eval.actualDbi.toFixed(2)} dBi (理想 {c4Eval.idealDbi.toFixed(2)})
              </span>
              <span style={{ color: 'var(--c-ink3)' }}>
                Ruze −{c4Eval.ruzeLossDb.toFixed(2)} dB · 理论放宽极限 {c4Eval.epsMax.toFixed(3)} mm
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
      </MathProse>
  );
}
