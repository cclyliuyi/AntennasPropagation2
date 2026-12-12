import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ShieldAlert,
  Trophy,
  Wrench,
} from 'lucide-react';
import {
  C0,
  COPPER_SIGMA,
  SUBSTRATES,
  SUBSTRATE_DISCLAIMER,
  designPatch,
  analyzePatch,
  patchEdgeResistance,
  feedPointForR,
  rinCos2,
  probeReactance,
  sweepResonator,
  computeQBudget,
  requiredEpsRForLength,
  chuMaxFbwPct,
  cpAxialRatio,
  cpArBandwidth,
  aipArrayAnalysis,
} from '../../kernel/index.ts';
import { CH07_WORKSHOP_CASES, WorkshopCaseSpec } from '../../data/ch07Data.ts';
import { QBudgetBar } from './QBudgetBar.tsx';
import { StackupScene, StackupFeedKind, buildStackupSvgMarkup } from './StackupScene.tsx';
import { MathProse } from '../RichText.tsx';
import { WorkshopVisualShowcase } from '../WorkshopVisualShowcase.tsx';

interface Ch07WorkshopProps {
  challengeScores: Record<string, number>;
  onRecordChallenge: (id: 'C1' | 'C2' | 'C3' | 'C4', score: number) => void;
}

export function Ch07Workshop({ challengeScores, onRecordChallenge }: Ch07WorkshopProps) {
  const [topTab, setTopTab] = useState<'canvas' | 'challenges'>('canvas');

  // ==================== PART A: 6-Node Structured Design Canvas ====================
  const [caseId, setCaseId] = useState<'W1' | 'W2' | 'W3'>('W1');
  const [f0Ghz, setF0Ghz] = useState<number>(2.44175);
  const [reqFbwPct, setReqFbwPct] = useState<number>(3.42);
  const [pol, setPol] = useState<'LP' | 'RHCP'>('LP');
  const [maxAreaMm, setMaxAreaMm] = useState<number>(40);
  const [substrateId, setSubstrateId] = useState<string>('fr4');
  const [epsR, setEpsR] = useState<number>(4.4);
  const [hMm, setHMm] = useState<number>(1.6);
  const [tand, setTand] = useState<number>(0.02);
  const [feedType, setFeedType] = useState<StackupFeedKind>('probe');
  const [x0Frac, setX0Frac] = useState<number>(0.371); // x0 / L
  const [useMultiRes, setUseMultiRes] = useState<boolean>(false);
  const [useDualHybridCp, setUseDualHybridCp] = useState<boolean>(false);
  const [effConfirmed, setEffConfirmed] = useState<boolean>(false);
  const [designerNote, setDesignerNote] = useState<string>(
    '已对比 FR-4 1.6 mm（效率 43%、带宽不足）与 3.2 mm / 叠层低损耗方案；量产需考虑介电常数公差。',
  );
  const [copiedReport, setCopiedReport] = useState<boolean>(false);

  const loadCase = (c: WorkshopCaseSpec) => {
    setCaseId(c.id);
    setF0Ghz(c.f0Ghz);
    setReqFbwPct(c.reqFbwPct);
    setPol(c.pol);
    setMaxAreaMm(c.maxAreaMm);
    setSubstrateId(c.defaultSubId);
    setEpsR(c.defaultEpsR);
    setHMm(c.defaultHMm);
    setTand(c.defaultTand);
    setFeedType(c.id === 'W3' ? 'aperture' : 'probe');
    setX0Frac(0.371);
    setUseMultiRes(c.id === 'W3');
    setUseDualHybridCp(false);
    setEffConfirmed(false);
  };

  const activeCase = CH07_WORKSHOP_CASES.find((c) => c.id === caseId) ?? CH07_WORKSHOP_CASES[0];
  const f0Hz = f0Ghz * 1e9;
  const lambda0Mm = (C0 / f0Hz) * 1e3;

  // Live deterministic physics evaluation for all 6 nodes
  const design = useMemo(() => designPatch(f0Hz, epsR, hMm), [f0Hz, epsR, hMm]);
  const qBudget = useMemo(
    () => computeQBudget(f0Hz, epsR, hMm, tand, COPPER_SIGMA),
    [f0Hz, epsR, hMm, tand],
  );
  const slotR = useMemo(
    () => patchEdgeResistance(design.WMm, design.LMm, design.lambda0Mm),
    [design.WMm, design.LMm, design.lambda0Mm],
  );

  const x0Mm = x0Frac * design.LMm;
  const x0OptMm = feedPointForR(slotR.rEdgeOhm, design.LMm, 50);
  const rinAtX0 = rinCos2(slotR.rEdgeOhm, x0Mm, design.LMm);
  const xpOhm = feedType === 'probe' ? probeReactance(hMm, 0.65, epsR, f0Hz).xpOhm : 0;

  // Effective bandwidth accounting for multi-resonator stacked/coupled upgrade (2.7x typical)
  const effectiveFbwPct = useMultiRes ? qBudget.fbwPct * 2.7 : qBudget.fbwPct;
  const arBwRes = useMemo(
    () =>
      cpArBandwidth({
        Q: qBudget.qT,
        splitFrac: 1 / Math.max(qBudget.qT, 1),
        feedScheme: useDualHybridCp ? 'dual-hybrid' : 'single',
      }),
    [qBudget.qT, useDualHybridCp],
  );
  const arBwPct = useDualHybridCp ? effectiveFbwPct * 0.9 : arBwRes.arBwPct;
  const arBwMhz = (arBwPct / 100) * f0Ghz * 1000;

  // Tolerance audit: FR-4 ±0.2 or standard ±0.05 permittivity drift
  const epsTol = substrateId === 'fr4' ? 0.2 : epsR >= 10 ? 0.4 : 0.05;
  const fLowDrift = analyzePatch(design.WMm, design.LMm, epsR + epsTol, hMm).f0Ghz;
  const fHighDrift = analyzePatch(design.WMm, design.LMm, Math.max(1.05, epsR - epsTol), hMm).f0Ghz;
  const driftPct = ((fHighDrift - fLowDrift) / (2 * f0Ghz)) * 100;
  const driftMhz = ((fHighDrift - fLowDrift) / 2) * 1000;

  // W3 4×4 AiP check
  const aipW3 = useMemo(
    () => (caseId === 'W3' ? aipArrayAnalysis({ fGhz: f0Ghz, nPerSide: 4, scanDeg: 60 }) : null),
    [caseId, f0Ghz],
  );

  // Physics Interceptors (Deterministic Rules!)
  const areaExceeded = Math.max(design.WMm, design.LMm) > maxAreaMm;
  const reqEpsForArea = useMemo(() => {
    if (!areaExceeded) return null;
    const targetL = Math.max(5, maxAreaMm * 0.85);
    const epsNeed = requiredEpsRForLength(f0Hz, targetL, hMm);
    const qNeed = computeQBudget(f0Hz, Math.min(40, epsNeed), hMm, Math.min(tand, 0.002), COPPER_SIGMA);
    const kaBox = ((2 * Math.PI) / lambda0Mm) * (Math.hypot(maxAreaMm, maxAreaMm, hMm) / 2);
    const chuPct = chuMaxFbwPct(kaBox);
    return { targetL, epsNeed, qNeed, kaBox, chuPct };
  }, [areaExceeded, maxAreaMm, f0Hz, hMm, tand, lambda0Mm]);

  const edgeFeedViolation = (feedType === 'probe' || feedType === 'inset') && x0Frac < 0.08;
  const thinModelViolated = qBudget.hOverLambda0 > 0.05;
  const surfaceWaveWarn = qBudget.hOverLambda0 > 0.03;
  const bwShortfall = effectiveFbwPct < reqFbwPct;
  const cpShortfall = pol === 'RHCP' && arBwPct < reqFbwPct;
  const lowEffWarn = qBudget.etaRad < 0.55;

  const blockersCount =
    (thinModelViolated ? 1 : 0) +
    (areaExceeded ? 1 : 0) +
    (edgeFeedViolation ? 1 : 0) +
    (bwShortfall ? 1 : 0) +
    (cpShortfall ? 1 : 0) +
    (!effConfirmed ? 1 : 0);

  // Markdown + inline SVG Design Report Builder
  const buildReportMarkdown = () => {
    const svg = buildStackupSvgMarkup({
      WMm: design.WMm,
      LMm: design.LMm,
      hMm,
      epsR,
      x0Mm,
      feedType,
    });
    return `# 平面天线设计论证单（第 7 章综合设计实验 7.W）

## 1. 任务与指标（${activeCase.title}）
- 中心频率：${f0Ghz.toFixed(3)} GHz（自由空间波长 λ₀ = ${lambda0Mm.toFixed(2)} mm）
- 目标相对带宽：${reqFbwPct.toFixed(2)}% | 极化：${pol} | 最大可用尺寸：${maxAreaMm} × ${maxAreaMm} mm

## 2. 基片与厚度选型
- 介电常数 εr = ${epsR.toFixed(2)}，损耗角正切 tanδ = ${tand}，厚度 h = ${hMm.toFixed(2)} mm（h/λ₀ = ${qBudget.hOverLambda0.toFixed(4)}）
- 注：${SUBSTRATE_DISCLAIMER}
- 模型适用性：${thinModelViolated ? '⚠️ 超出薄基片单层界限 (h/λ₀ > 0.05)' : surfaceWaveWarn ? '⚠️ 注意表面波损耗 (h/λ₀ > 0.03)' : '✅ 满足薄基片传输线/腔模有效区间'}

## 3. 贴片物理尺寸（毫米主单位）
- 宽度 W = ${design.WMm.toFixed(2)} mm（${(design.WMm / lambda0Mm).toFixed(3)} λ₀）
- 长度 L = ${design.LMm.toFixed(2)} mm（${(design.LMm / lambda0Mm).toFixed(3)} λ₀）
- 有效介电常数 ε_eff = ${design.epsEff.toFixed(3)}，单侧边缘延伸 ΔL = ${design.dLMm.toFixed(3)} mm

## 4. 馈电与 50 Ω 匹配
- 馈电架构：${feedType} | 边缘输入电阻 R_edge = ${slotR.rEdgeOhm.toFixed(1)} Ω
- 选定馈电内嵌：x₀ = ${x0Mm.toFixed(2)} mm（推荐 50 Ω 点：${x0OptMm.toFixed(2)} mm）→ R_in = ${rinAtX0.toFixed(1)} Ω
${feedType === 'probe' ? `- 探针串联电抗 X_p = +${xpOhm.toFixed(1)} Ω\n` : ''}

## 5. Q 值预算、带宽与效率核验（铁律：带宽与效率并列）
- Q_rad = ${qBudget.qRad.toFixed(1)} | Q_d = ${qBudget.qD.toFixed(1)} | Q_c = ${qBudget.qC.toFixed(0)} | Q_t = ${qBudget.qT.toFixed(1)}
- 阻抗相对带宽（VSWR ≤ 2）：${effectiveFbwPct.toFixed(2)}%${useMultiRes ? '（含叠层/耦合双谐振 2.7× 展宽）' : ''}（指标 ${reqFbwPct.toFixed(2)}%）
- **辐射效率 η_rad = ${(qBudget.etaRad * 100).toFixed(1)}%（${qBudget.etaRadDb.toFixed(2)} dB）**
${pol === 'RHCP' ? `- 3 dB 轴比带宽：${arBwPct.toFixed(2)}%（${arBwMhz.toFixed(1)} MHz，${useDualHybridCp ? '双馈 90° 电桥' : '单馈微扰切角'}）\n` : ''}

## 6. 公差风险与工程审校结论
- 若 εr 波动 ±${epsTol}，谐振频偏约 ±${driftPct.toFixed(2)}%（±${driftMhz.toFixed(1)} MHz）
- 设计师备注：${designerNote}

## 7. 俯视与侧视叠层尺寸图（SVG）
${svg}
`;
  };

  const handleCopyReport = () => {
    const md = buildReportMarkdown();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(md).catch(() => {});
    }
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 2200);
  };

  const handleDownloadReport = () => {
    const md = buildReportMarkdown();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ch07_patch_design_${caseId}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ==================== PART B: 4 Engineering Challenges (C1 ~ C4) ====================
  // C1: 5.8 GHz, εr=3.38, h=0.813 mm — manual W, L without revealing answer
  const [c1W, setC1W] = useState<number>(22.0);
  const [c1L, setC1L] = useState<number>(18.0);
  const c1Res = useMemo(() => analyzePatch(c1W, c1L, 3.38, 0.813), [c1W, c1L]);
  const c1TargetW = 17.464;
  const c1FreqOk = c1Res.f0Ghz >= 5.77 && c1Res.f0Ghz <= 5.83;
  const c1WOk = c1W >= c1TargetW * 0.9 && c1W <= c1TargetW * 1.1;
  const c1Pass = c1FreqOk && c1WOk;

  // C2: Default 2.45 GHz FR-4 probe rp=0.65mm — tune x0 for s11MinDb <= -25 + MCQ (+20)
  const [c2X0, setC2X0] = useState<number>(4.0);
  const [c2Mcq, setC2Mcq] = useState<string>('');
  const c2Design = useMemo(() => designPatch(2.45e9, 4.4, 1.6), []);
  const c2Slot = useMemo(() => patchEdgeResistance(c2Design.WMm, c2Design.LMm, c2Design.lambda0Mm), [c2Design]);
  const c2Q = useMemo(() => computeQBudget(2.45e9, 4.4, 1.6, 0.02, COPPER_SIGMA), []);
  const c2Sweep = useMemo(() => {
    const rin = rinCos2(c2Slot.rEdgeOhm, c2X0, c2Design.LMm);
    const xp = probeReactance(1.6, 0.65, 4.4, 2.45e9).xpOhm;
    return {
      rin,
      xp,
      sweep: sweepResonator({
        f0Hz: 2.45e9,
        rinOhm: rin,
        qTotal: c2Q.qT,
        xpAtF0Ohm: xp,
        z0: 50,
        spanRatio: 0.06,
        nPoints: 201,
      }),
    };
  }, [c2X0, c2Slot.rEdgeOhm, c2Design.LMm, c2Q.qT]);
  const c2MatchOk = c2Sweep.sweep.s11MinDb <= -25;
  const c2McqOk = c2Mcq === 'B';
  const c2Score = (c2MatchOk ? 80 : 0) + (c2McqOk ? 20 : 0);

  // C3: 2.45 GHz, h <= 3.2 mm, FBW >= 3.4% AND eta >= 70%
  const [c3Eps, setC3Eps] = useState<number>(4.4);
  const [c3H, setC3H] = useState<number>(1.6);
  const [c3Tand, setC3Tand] = useState<number>(0.02);
  const c3Q = useMemo(() => computeQBudget(2.45e9, c3Eps, c3H, c3Tand, COPPER_SIGMA), [c3Eps, c3H, c3Tand]);
  const c3Pass = c3H <= 3.201 && c3Q.fbwPct >= 3.4 && c3Q.etaRad >= 0.7;
  const c3Score = c3Pass
    ? Math.round(70 + 30 * Math.max(0, Math.min(1, (c3Q.etaRad - 0.7) / 0.25)))
    : 0;

  // C4: Q = 30, tune Δ so AR(f0, 0 dB) <= 0.5 dB AND AR(f0, 1 dB imb) <= 2.0 dB
  const [c4SplitPct, setC4SplitPct] = useState<number>(1.5);
  const c4Ar0 = useMemo(
    () => cpAxialRatio({ fNorm: 1.0, Q: 30, splitFrac: c4SplitPct / 100, imbalanceDb: 0 }),
    [c4SplitPct],
  );
  const c4Ar1 = useMemo(
    () => cpAxialRatio({ fNorm: 1.0, Q: 30, splitFrac: c4SplitPct / 100, imbalanceDb: 1.0 }),
    [c4SplitPct],
  );
  const c4Pass = c4Ar0.arDb <= 0.5 && c4Ar1.arDb <= 2.0;

  const totalChallengeScore =
    (challengeScores.C1 ?? 0) +
    (challengeScores.C2 ?? 0) +
    (challengeScores.C3 ?? 0) +
    (challengeScores.C4 ?? 0);

  return (
    <MathProse>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Mode switcher */}
      <div
        className="sb"
        style={{
          margin: 0,
          padding: '10px 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div className="seg">
          <button
            type="button"
            className={topTab === 'canvas' ? 'on' : ''}
            onClick={() => setTopTab('canvas')}
          >
            <Wrench size={14} style={{ display: 'inline', verticalAlign: -2, marginRight: 5 }} />
            6 节点设计论证画布（W1 / W2 / W3）
          </button>
          <button
            type="button"
            className={topTab === 'challenges' ? 'on' : ''}
            onClick={() => setTopTab('challenges')}
          >
            <Trophy size={14} style={{ display: 'inline', verticalAlign: -2, marginRight: 5 }} />
            工程达标设计任务（C1–C4 · {totalChallengeScore}/400 分）
          </button>
        </div>

        <span className="model-badge">综合设计实验 · 实时定量校核</span>
      </div>

      {topTab === 'canvas' ? (
        <div className="sb" style={{ margin: 0 }}>
          <div className="sb-head">
            <span className="sb-id">7.W 综合设计实验</span>
            <span className="sb-title">微带天线工程选型与论证：六节点设计流程与物理约束校验</span>
            <span className="sp" />
            <div className="row" style={{ gap: 6 }}>
              <button type="button" className="ibtn sm" onClick={handleCopyReport}>
                {copiedReport ? <ClipboardCheck size={13} /> : <Copy size={13} />}
                {copiedReport ? '已复制 Markdown' : '复制论证单'}
              </button>
              <button type="button" className="ibtn sm" onClick={handleDownloadReport}>
                <Download size={13} /> 导出 .md（含 SVG）
              </button>
            </div>
          </div>

          {/* 3 Official Case Presets */}
          <div
            style={{
              padding: '10px 14px',
              borderBottom: '1px solid var(--c-rule)',
              background: 'var(--c-sunk)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 8 }}>
              {CH07_WORKSHOP_CASES.map((c) => {
                const active = c.id === caseId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => loadCase(c)}
                    style={{
                      textAlign: 'left',
                      padding: '8px 11px',
                      borderRadius: 6,
                      cursor: 'pointer',
                      border: `1.5px solid ${active ? 'var(--c-ink)' : 'var(--c-rule)'}`,
                      background: active ? 'var(--c-panel)' : 'transparent',
                    }}
                  >
                    <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>{c.title}</div>
                    <div style={{ fontSize: 11, color: 'var(--c-ink3)', fontFamily: 'var(--f-mono)', marginTop: 2 }}>
                      {c.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--c-ink2)', lineHeight: 1.55 }}>
              <strong style={{ color: 'var(--c-ink)' }}>任务简报：</strong>
              {activeCase.brief}
            </div>
          </div>

          <div style={{ padding: '14px 14px 0' }}>
            <WorkshopVisualShowcase
              chapter={7}
              caseId={caseId}
              liveMetrics={[
                { label: '中心频率', value: `${f0Ghz.toFixed(2)} GHz` },
                { label: '贴片 W×L', value: `${design.WMm.toFixed(1)}×${design.LMm.toFixed(1)} mm` },
                { label: '基片 ε_r / h', value: `${epsR.toFixed(1)} / ${hMm.toFixed(2)} mm` },
                { label: '辐射效率', value: `${(qBudget.etaRad * 100).toFixed(1)}%` },
              ]}
            />
          </div>

          {/* 6-Node Structured Grid */}
          <div style={{ padding: 14, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 14 }}>
            {/* NODE 1: Requirements */}
            <div style={{ padding: 12, borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-panel)' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 8 }}>
                ① 需求与空间边界
              </div>
              <label className="sl" data-tok="phase">
                <span className="lb">
                  <span>中心频率 f₀</span>
                  <b className="num">{f0Ghz.toFixed(3)} GHz（λ₀ = {lambda0Mm.toFixed(1)} mm）</b>
                </span>
                <input
                  type="range"
                  min={0.9}
                  max={29}
                  step={0.05}
                  value={f0Ghz}
                  onChange={(e) => setF0Ghz(parseFloat(e.target.value))}
                />
              </label>
              <label className="sl" data-tok="beam" style={{ marginTop: 6 }}>
                <span className="lb">
                  <span>指标相对带宽 FBW_req</span>
                  <b className="num">{reqFbwPct.toFixed(2)}%</b>
                </span>
                <input
                  type="range"
                  min={0.1}
                  max={14}
                  step={0.1}
                  value={reqFbwPct}
                  onChange={(e) => setReqFbwPct(parseFloat(e.target.value))}
                />
              </label>
              <label className="sl" data-tok="geom" style={{ marginTop: 6 }}>
                <span className="lb">
                  <span>模块可用边长上限</span>
                  <b className="num">{maxAreaMm} × {maxAreaMm} mm</b>
                </span>
                <input
                  type="range"
                  min={12}
                  max={80}
                  step={1}
                  value={maxAreaMm}
                  onChange={(e) => setMaxAreaMm(parseFloat(e.target.value))}
                />
              </label>
              <div className="row" style={{ marginTop: 8, gap: 6 }}>
                <span style={{ fontSize: 11.5, color: 'var(--c-ink3)' }}>极化要求：</span>
                <button
                  type="button"
                  className={`ibtn sm ${pol === 'LP' ? 'pri' : ''}`}
                  onClick={() => setPol('LP')}
                >
                  线极化 (LP)
                </button>
                <button
                  type="button"
                  className={`ibtn sm ${pol === 'RHCP' ? 'pri' : ''}`}
                  onClick={() => setPol('RHCP')}
                >
                  右旋圆极化 (RHCP)
                </button>
              </div>
            </div>

            {/* NODE 2: Substrate & Thickness */}
            <div style={{ padding: 12, borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-panel)' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 8 }}>
                ② 板材与厚度选型
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
                {SUBSTRATES.slice(0, 6).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`ibtn sm ${substrateId === s.id ? 'pri' : ''}`}
                    onClick={() => {
                      setSubstrateId(s.id);
                      setEpsR(s.epsR);
                      setHMm(s.defaultHMm);
                      setTand(s.tand);
                    }}
                  >
                    {s.shortName}
                  </button>
                ))}
              </div>
              <label className="sl" data-tok="amp">
                <span className="lb">
                  <span>介电常数 εr</span>
                  <b className="num">{epsR.toFixed(2)}</b>
                </span>
                <input
                  type="range"
                  min={1.07}
                  max={25}
                  step={0.1}
                  value={epsR}
                  onChange={(e) => {
                    setSubstrateId('custom');
                    setEpsR(parseFloat(e.target.value));
                  }}
                />
              </label>
              <label className="sl" data-tok="geom" style={{ marginTop: 6 }}>
                <span className="lb">
                  <span>基片厚度 h</span>
                  <b className="num">
                    {hMm.toFixed(2)} mm（h/λ₀ = {qBudget.hOverLambda0.toFixed(4)}）
                  </b>
                </span>
                <input
                  type="range"
                  min={0.1}
                  max={6.0}
                  step={0.05}
                  value={hMm}
                  onChange={(e) => setHMm(parseFloat(e.target.value))}
                />
              </label>
              <label className="sl" data-tok="reactive" style={{ marginTop: 6 }}>
                <span className="lb">
                  <span>损耗角正切 tanδ</span>
                  <b className="num">{tand.toFixed(4)}</b>
                </span>
                <input
                  type="range"
                  min={0.0005}
                  max={0.025}
                  step={0.0005}
                  value={tand}
                  onChange={(e) => setTand(parseFloat(e.target.value))}
                />
              </label>
              <div style={{ fontSize: 10.5, color: 'var(--c-ink3)', marginTop: 6 }}>{SUBSTRATE_DISCLAIMER}</div>
              {thinModelViolated && (
                <div
                  style={{
                    marginTop: 8,
                    padding: '7px 9px',
                    borderRadius: 5,
                    background: 'color-mix(in srgb, var(--c-warn) 14%, transparent)',
                    border: '1px solid var(--c-warn)',
                    fontSize: 11.5,
                    color: 'var(--c-ink)',
                  }}
                >
                  <ShieldAlert size={13} style={{ display: 'inline', verticalAlign: -2, marginRight: 4, color: 'var(--c-warn)' }} />
                  <strong>模型适用性提示：</strong>h/λ₀ = {qBudget.hOverLambda0.toFixed(3)} &gt; 0.05，薄基片传输线/腔模不再可靠，需切入全波电磁仿真（▶ 第 8 章）。
                </div>
              )}
            </div>

            {/* NODE 3: Dimensions + "Small & Wide" Physics Limit Interceptor */}
            <div style={{ padding: 12, borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-panel)' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 8 }}>
                ③ 物理尺寸与空间可行性核算
              </div>
              <div className="readouts" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginBottom: 8 }}>
                <div className="ro" data-tok="geom">
                  <span className="k">贴片宽 W</span>
                  <span className="v">{design.WMm.toFixed(2)} mm</span>
                  <span className="u">{(design.WMm / lambda0Mm).toFixed(3)} λ₀</span>
                </div>
                <div className="ro" data-tok="geom">
                  <span className="k">贴片长 L</span>
                  <span className="v">{design.LMm.toFixed(2)} mm</span>
                  <span className="u">ΔL = {design.dLMm.toFixed(2)} mm</span>
                </div>
              </div>
              <StackupScene
                WMm={design.WMm}
                LMm={design.LMm}
                hMm={hMm}
                epsR={epsR}
                feedType={feedType}
                x0Mm={x0Mm}
                compact
                defaultExplode={0.45}
              />
              {areaExceeded && reqEpsForArea && (
                <div
                  style={{
                    marginTop: 8,
                    padding: '8px 10px',
                    borderRadius: 5,
                    background: 'color-mix(in srgb, var(--c-warn) 14%, transparent)',
                    border: '1px solid var(--c-warn)',
                    fontSize: 11.5,
                    lineHeight: 1.55,
                    color: 'var(--c-ink)',
                  }}
                >
                  <strong style={{ color: 'var(--c-warn)' }}>
                    <AlertTriangle size={13} style={{ display: 'inline', verticalAlign: -2, marginRight: 4 }} />
                    违背电小天线带宽物理极限提示：
                  </strong>
                  当前贴片最大边 {Math.max(design.WMm, design.LMm).toFixed(1)} mm 超出可用空间 {maxAreaMm} mm！若强行提高介电常数把 L 压到 {reqEpsForArea.targetL.toFixed(1)} mm，需要 εr ≈{' '}
                  <b>{reqEpsForArea.epsNeed.toFixed(1)}</b>，此时单层带宽将骤降至{' '}
                  <b>{reqEpsForArea.qNeed.fbwPct.toFixed(2)}%</b>（而当前空间 Chu 极限 ka = {reqEpsForArea.kaBox.toFixed(2)}，理论带宽上限 {reqEpsForArea.chuPct.toFixed(1)}%）。改善路线：改用 <b>PIFA / λ/4 短路贴片</b>，或申请扩大净空面积。
                </div>
              )}
            </div>

            {/* NODE 4: Feed & 50 Ohm Matching */}
            <div style={{ padding: 12, borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-panel)' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 8 }}>
                ④ 馈电架构与 50 Ω 阻抗匹配
              </div>
              <div className="row" style={{ gap: 5, flexWrap: 'wrap', marginBottom: 8 }}>
                {(['probe', 'inset', 'proximity', 'aperture'] as StackupFeedKind[]).map((ft) => (
                  <button
                    key={ft}
                    type="button"
                    className={`ibtn sm ${feedType === ft ? 'pri' : ''}`}
                    onClick={() => setFeedType(ft)}
                  >
                    {ft === 'probe' ? '探针' : ft === 'inset' ? '内嵌' : ft === 'proximity' ? '邻近耦合' : '口径耦合'}
                  </button>
                ))}
              </div>
              <label className="sl" data-tok="current">
                <span className="lb">
                  <span>馈电内嵌位置 x₀</span>
                  <b className="num">
                    {x0Mm.toFixed(2)} mm（{(x0Frac * 100).toFixed(1)}% L）
                  </b>
                </span>
                <input
                  type="range"
                  min={0}
                  max={0.5}
                  step={0.005}
                  value={x0Frac}
                  onChange={(e) => setX0Frac(parseFloat(e.target.value))}
                />
              </label>
              <div className="readouts" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginTop: 8 }}>
                <div className="ro" data-tok="beam">
                  <span className="k">边缘 R_edge</span>
                  <span className="v">{slotR.rEdgeOhm.toFixed(0)} Ω</span>
                </div>
                <div className="ro" data-tok="current">
                  <span className="k">当前 R_in</span>
                  <span className="v">{rinAtX0.toFixed(1)} Ω</span>
                </div>
                <div className="ro" data-tok="reactive">
                  <span className="k">探针 X_p</span>
                  <span className="v">{feedType === 'probe' ? `+${xpOhm.toFixed(1)} Ω` : '非直触'}</span>
                </div>
              </div>
              <button
                type="button"
                className="ibtn sm"
                style={{ marginTop: 8 }}
                onClick={() => setX0Frac(x0OptMm / Math.max(design.LMm, 1e-6))}
              >
                自动对齐 50 Ω 匹配点（x₀ = {x0OptMm.toFixed(2)} mm）
              </button>

              {edgeFeedViolation && (
                <div
                  style={{
                    marginTop: 8,
                    padding: '7px 9px',
                    borderRadius: 5,
                    background: 'color-mix(in srgb, var(--c-warn) 14%, transparent)',
                    border: '1px solid var(--c-warn)',
                    fontSize: 11.5,
                  }}
                >
                  <strong>M6 阻抗失配提示：</strong>当前馈点贴近辐射边（R_in = {rinAtX0.toFixed(0)} Ω ≫ 50 Ω），直接接 50 Ω 线将导致严重反射，请内嵌至约 0.37 L 或采用 λ/4 变换段。
                </div>
              )}
              {feedType === 'probe' && xpOhm > 22 && (
                <div style={{ marginTop: 6, fontSize: 11.5, color: 'var(--c-warn)' }}>
                  提示：厚板同轴探针串联电感高达 +{xpOhm.toFixed(1)} Ω，建议串联电容补偿或改用口径/邻近耦合。
                </div>
              )}
            </div>

            {/* NODE 5: Bandwidth, Efficiency & AR Reconciliation */}
            <div style={{ padding: 12, borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-panel)' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 8 }}>
                ⑤ 带宽、辐射效率与轴比核验（铁律 #3）
              </div>
              <QBudgetBar q={qBudget} compact />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={useMultiRes}
                    onChange={(e) => setUseMultiRes(e.target.checked)}
                  />
                  启用叠层 / 耦合双谐振宽带化（约 2.7× 展宽 → {effectiveFbwPct.toFixed(2)}%）
                </label>
                {pol === 'RHCP' && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={useDualHybridCp}
                      onChange={(e) => setUseDualHybridCp(e.target.checked)}
                    />
                    改用双馈 90° 电桥圆极化（3 dB AR 带宽 {arBwPct.toFixed(2)}% ≈ {arBwMhz.toFixed(1)} MHz）
                  </label>
                )}
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 12,
                    cursor: 'pointer',
                    padding: '6px 8px',
                    borderRadius: 5,
                    background: effConfirmed
                      ? 'color-mix(in srgb, var(--c-ok) 12%, transparent)'
                      : 'color-mix(in srgb, var(--c-warn) 12%, transparent)',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={effConfirmed}
                    onChange={(e) => setEffConfirmed(e.target.checked)}
                  />
                  <span>
                    我已明确在论证单中同时报告 <strong>η_rad = {(qBudget.etaRad * 100).toFixed(1)}%</strong>
                    {lowEffWarn ? '（注意：当前效率偏低，已评估热损耗代价）' : ''}
                  </span>
                </label>
              </div>
              {bwShortfall && (
                <div style={{ marginTop: 6, fontSize: 11.5, color: 'var(--c-warn)' }}>
                  ⚠️ 阻抗带宽缺口：当前 {effectiveFbwPct.toFixed(2)}% &lt; 需求 {reqFbwPct.toFixed(2)}%。可加厚基片、降 εr 或勾选叠层双谐振。
                </div>
              )}
              {cpShortfall && (
                <div style={{ marginTop: 6, fontSize: 11.5, color: 'var(--c-warn)' }}>
                  ⚠️ 圆极化轴比带宽不足：当前 3 dB AR 带宽 {arBwPct.toFixed(2)}%（{arBwMhz.toFixed(1)} MHz）&lt; 需求 {reqFbwPct.toFixed(2)}%，建议切换双馈 90° 电桥。
                </div>
              )}
              {!effConfirmed && (
                <div style={{ marginTop: 6, fontSize: 11.5, color: 'var(--c-warn)' }}>
                  ⚠️ M8 核验提示：未勾选“效率同时报告确认”，不得仅凭 S₁₁ 阻抗带宽指标提交设计方案。
                </div>
              )}
            </div>

            {/* NODE 6: Tolerance Audit & Verdict */}
            <div style={{ padding: 12, borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-panel)' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 8 }}>
                ⑥ 公差风险与工程审校结论
              </div>
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 5,
                  background: 'var(--c-sunk)',
                  fontSize: 12,
                  lineHeight: 1.6,
                  marginBottom: 8,
                }}
              >
                <div>
                  <strong>介电常数漂移校核（εr ± {epsTol}）：</strong>
                  谐振频率将漂移 <b className="num">±{driftPct.toFixed(2)}%（±{driftMhz.toFixed(1)} MHz）</b>
                  {driftPct * 2 > effectiveFbwPct && (
                    <span style={{ color: 'var(--c-warn)', marginLeft: 4 }}>
                      — 批次频偏已逼近或超过整条带宽！
                    </span>
                  )}
                </div>
                {aipW3 && (
                  <div style={{ marginTop: 4 }}>
                    <strong>W3 4×4 AiP 阵列核算：</strong>
                    口径 {aipW3.apertureSideMm.toFixed(1)} mm 见方，理论方向性上限 <b>{aipW3.apertureLimitDbi.toFixed(2)} dBi</b>，扫描 60° 增益变化{' '}
                    <b>{aipW3.scanLossDb.toFixed(2)} dB</b>，须防厚板 TM₀ 表面波扫描盲点。
                  </div>
                )}
              </div>

              <label style={{ display: 'block', fontSize: 11.5, color: 'var(--c-ink3)', marginBottom: 4 }}>
                你的工程取舍说明（将写入导出论证单）：
              </label>
              <textarea
                value={designerNote}
                onChange={(e) => setDesignerNote(e.target.value)}
                rows={2}
                style={{
                  width: '100%',
                  padding: '6px 8px',
                  borderRadius: 5,
                  border: '1px solid var(--c-rule)',
                  background: 'var(--c-sunk)',
                  color: 'var(--c-ink)',
                  fontSize: 12,
                  fontFamily: 'var(--f-ui)',
                }}
              />

              <div
                style={{
                  marginTop: 8,
                  padding: '7px 10px',
                  borderRadius: 5,
                  background:
                    blockersCount === 0
                      ? 'color-mix(in srgb, var(--c-ok) 13%, transparent)'
                      : 'color-mix(in srgb, var(--c-warn) 10%, transparent)',
                  fontSize: 12,
                  color: 'var(--c-ink)',
                }}
              >
                {blockersCount === 0 ? (
                  <>
                    <CheckCircle2 size={14} style={{ display: 'inline', verticalAlign: -2, marginRight: 4, color: 'var(--c-ok)' }} />
                    <strong>方案论证校验通过！</strong> 全部 6 项物理与工程硬约束已自洽，可导出论证单。
                  </>
                ) : (
                  <>
                    <strong>尚有 {blockersCount} 项约束或必填项待处理</strong>（参考结论：{activeCase.referenceConclusion}）
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ==================== PART B: 4 Engineering Challenges (C1 ~ C4) ==================== */
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 14 }}>
          {/* C1: 一次画对 */}
          <div className="sb" style={{ margin: 0 }}>
            <div className="sb-head">
              <span className="sb-id">C1 · 一次画对</span>
              <span className="sb-title">5.8 GHz 盲调 W、L（εr = 3.38，h = 0.813 mm）</span>
              <span className="sp" />
              <span className="num" style={{ fontSize: 12, color: (challengeScores.C1 ?? 0) >= 100 ? 'var(--c-ok)' : 'var(--c-ink3)' }}>
                {challengeScores.C1 ?? 0}/100
              </span>
            </div>
            <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 12.5, color: 'var(--c-ink2)' }}>
                目标：在不查答案的情况下，手动调节物理尺寸 W 和 L，使谐振频率落在 <b>5.77 – 5.83 GHz</b> 且宽度合理（17.46 mm ± 10%）。
              </div>
              <label className="sl" data-tok="geom">
                <span className="lb"><span>手动宽度 W</span><b className="num">{c1W.toFixed(2)} mm</b></span>
                <input type="range" min={10} max={28} step={0.1} value={c1W} onChange={(e) => setC1W(parseFloat(e.target.value))} />
              </label>
              <label className="sl" data-tok="geom">
                <span className="lb"><span>手动长度 L</span><b className="num">{c1L.toFixed(2)} mm</b></span>
                <input type="range" min={9} max={24} step={0.05} value={c1L} onChange={(e) => setC1L(parseFloat(e.target.value))} />
              </label>
              <div className="readouts" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                <div className="ro" data-tok="phase">
                  <span className="k">当前谐振 f₀</span>
                  <span className="v">{c1Res.f0Ghz.toFixed(3)} GHz</span>
                </div>
                <div className="ro" data-tok="ee">
                  <span className="k">ε_eff</span>
                  <span className="v">{c1Res.epsEff.toFixed(3)}</span>
                </div>
                <div className="ro" data-tok="geom">
                  <span className="k">ΔL</span>
                  <span className="v">{c1Res.dLMm.toFixed(3)} mm</span>
                </div>
              </div>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, color: c1Pass ? 'var(--c-ok)' : 'var(--c-ink3)' }}>
                  {c1Pass ? '✅ 频率与宽度均命中窗口！' : !c1FreqOk ? '提示：先按半波介质波长估算 L ≈ 13.7 mm' : '频率命中，再微调宽度 W 接近经验最佳值'}
                </span>
                <button
                  type="button"
                  className={`ibtn sm ${c1Pass ? 'pri' : ''}`}
                  disabled={!c1Pass}
                  onClick={() => onRecordChallenge('C1', 100)}
                >
                  提交成绩 (100分)
                </button>
              </div>
            </div>
          </div>

          {/* C2: 匹配到 -25 dB */}
          <div className="sb" style={{ margin: 0 }}>
            <div className="sb-head">
              <span className="sb-id">C2 · 匹配到 −25 dB</span>
              <span className="sb-title">探针位置微调 + 探针电感追问</span>
              <span className="sp" />
              <span className="num" style={{ fontSize: 12, color: (challengeScores.C2 ?? 0) >= 100 ? 'var(--c-ok)' : 'var(--c-ink3)' }}>
                {challengeScores.C2 ?? 0}/100
              </span>
            </div>
            <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 12.5, color: 'var(--c-ink2)' }}>
                默认 2.45 GHz FR-4（探针半径 0.65 mm，X_p = +{c2Sweep.xp.toFixed(1)} Ω）。拖动 x₀ 让最小 |S₁₁| ≤ −25 dB（80 分），并回答追问（+20 分）。
              </div>
              <label className="sl" data-tok="current">
                <span className="lb"><span>探针内嵌位置 x₀</span><b className="num">{c2X0.toFixed(2)} mm</b></span>
                <input type="range" min={0} max={c2Design.LMm / 2} step={0.05} value={c2X0} onChange={(e) => setC2X0(parseFloat(e.target.value))} />
              </label>
              <div className="readouts" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                <div className="ro" data-tok="current">
                  <span className="k">R_in(x₀)</span>
                  <span className="v">{c2Sweep.rin.toFixed(1)} Ω</span>
                </div>
                <div className="ro" data-tok="beam">
                  <span className="k">最小 |S₁₁|</span>
                  <span className="v">{c2Sweep.sweep.s11MinDb.toFixed(1)} dB</span>
                </div>
                <div className="ro" data-tok="phase">
                  <span className="k">最深频点 f_min</span>
                  <span className="v">{c2Sweep.sweep.fMinGhz.toFixed(4)} GHz</span>
                </div>
              </div>
              <div style={{ fontSize: 12, color: 'var(--c-ink)' }}>
                <strong>追问 (+20 分)：</strong>为何 |S₁₁| 最深频点（{c2Sweep.sweep.fMinGhz.toFixed(4)} GHz）略高于标称 f₀ = 2.4500 GHz？
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {[
                  { k: 'A', t: 'A. 介质损耗把谐振频率推高了' },
                  { k: 'B', t: 'B. 探针串联正电感 +jX_p 需要高于 f₀ 处的贴片容性电抗来抵消' },
                  { k: 'C', t: 'C. 数值计算步长误差' },
                ].map((opt) => (
                  <button
                    key={opt.k}
                    type="button"
                    className={`ibtn sm ${c2Mcq === opt.k ? 'pri' : ''}`}
                    style={{ justifyContent: 'flex-start', textAlign: 'left' }}
                    onClick={() => setC2Mcq(opt.k)}
                  >
                    {opt.t}
                  </button>
                ))}
              </div>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, color: c2Score === 100 ? 'var(--c-ok)' : 'var(--c-ink3)' }}>
                  实时得分：{c2Score}/100（匹配 {c2MatchOk ? '80' : '0'} + 追问 {c2McqOk ? '20' : '0'}）
                </span>
                <button
                  type="button"
                  className={`ibtn sm ${c2Score >= 80 ? 'pri' : ''}`}
                  disabled={c2Score < 80}
                  onClick={() => onRecordChallenge('C2', c2Score)}
                >
                  记录成绩 ({c2Score}分)
                </button>
              </div>
            </div>
          </div>

          {/* C3: 带宽与效率的谈判 */}
          <div className="sb" style={{ margin: 0 }}>
            <div className="sb-head">
              <span className="sb-id">C3 · 带宽与效率谈判</span>
              <span className="sb-title">2.45 GHz · h ≤ 3.2 mm · FBW ≥ 3.4% 且 η ≥ 70%</span>
              <span className="sp" />
              <span className="num" style={{ fontSize: 12, color: (challengeScores.C3 ?? 0) >= 70 ? 'var(--c-ok)' : 'var(--c-ink3)' }}>
                {challengeScores.C3 ?? 0}/100
              </span>
            </div>
            <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 12.5, color: 'var(--c-ink2)' }}>
                拒绝“靠发热换带宽”！同时满足 <b>FBW ≥ 3.4%</b> 与 <b>η_rad ≥ 70%</b> 即可达标，效率越高分数越高（最高 100 分）。
              </div>
              <QBudgetBar q={c3Q} compact />
              <label className="sl" data-tok="amp">
                <span className="lb"><span>介电常数 εr</span><b className="num">{c3Eps.toFixed(2)}</b></span>
                <input type="range" min={1.5} max={10} step={0.1} value={c3Eps} onChange={(e) => setC3Eps(parseFloat(e.target.value))} />
              </label>
              <label className="sl" data-tok="geom">
                <span className="lb"><span>基片厚度 h（上限 3.2 mm）</span><b className="num">{c3H.toFixed(2)} mm</b></span>
                <input type="range" min={0.8} max={3.2} step={0.05} value={c3H} onChange={(e) => setC3H(parseFloat(e.target.value))} />
              </label>
              <label className="sl" data-tok="reactive">
                <span className="lb"><span>损耗角正切 tanδ</span><b className="num">{c3Tand.toFixed(4)}</b></span>
                <input type="range" min={0.0005} max={0.025} step={0.0005} value={c3Tand} onChange={(e) => setC3Tand(parseFloat(e.target.value))} />
              </label>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, color: c3Pass ? 'var(--c-ok)' : 'var(--c-ink3)' }}>
                  {c3Pass ? `✅ 达标！当前效率 ${(c3Q.etaRad * 100).toFixed(1)}% → ${c3Score} 分` : '提示：降 εr + 加厚 h 到 3.2 mm + 用低损耗板材'}
                </span>
                <button
                  type="button"
                  className={`ibtn sm ${c3Pass ? 'pri' : ''}`}
                  disabled={!c3Pass}
                  onClick={() => onRecordChallenge('C3', c3Score)}
                >
                  提交成绩 ({c3Score}分)
                </button>
              </div>
            </div>
          </div>

          {/* C4: 又圆又稳 */}
          <div className="sb" style={{ margin: 0 }}>
            <div className="sb-head">
              <span className="sb-id">C4 · 又圆又稳</span>
              <span className="sb-title">Q = 30 · 0 dB 失衡 AR ≤ 0.5 dB 且 1 dB 失衡 AR ≤ 2.0 dB</span>
              <span className="sp" />
              <span className="num" style={{ fontSize: 12, color: (challengeScores.C4 ?? 0) >= 100 ? 'var(--c-ok)' : 'var(--c-ink3)' }}>
                {challengeScores.C4 ?? 0}/100
              </span>
            </div>
            <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 12.5, color: 'var(--c-ink2)' }}>
                单馈圆极化贴片 Q = 30。调整简并模频率分裂 Δ，使中心频率在理想激励下 AR ≤ 0.5 dB，且在 1 dB 激励失衡时仍稳在 ≤ 2.0 dB。
              </div>
              <label className="sl" data-tok="phase">
                <span className="lb"><span>模式频率分裂 Δ</span><b className="num">{c4SplitPct.toFixed(2)}%</b></span>
                <input type="range" min={0.5} max={6.0} step={0.02} value={c4SplitPct} onChange={(e) => setC4SplitPct(parseFloat(e.target.value))} />
              </label>
              <div className="readouts" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                <div className="ro" data-tok="beam">
                  <span className="k">AR(0 dB 失衡)</span>
                  <span className="v">{c4Ar0.arDb.toFixed(2)} dB</span>
                </div>
                <div className="ro" data-tok="reactive">
                  <span className="k">AR(1 dB 失衡)</span>
                  <span className="v">{c4Ar1.arDb.toFixed(2)} dB</span>
                </div>
                <div className="ro" data-tok="phase">
                  <span className="k">相位差 Δφ</span>
                  <span className="v">{c4Ar0.phaseDiffDeg.toFixed(1)}°</span>
                </div>
              </div>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, color: c4Pass ? 'var(--c-ok)' : 'var(--c-ink3)' }}>
                  {c4Pass ? '✅ 双重稳健窗口命中（Δ ≈ 1/Q = 3.33%）！' : '提示：最佳分裂满足 Δ = 1/Q'}
                </span>
                <button
                  type="button"
                  className={`ibtn sm ${c4Pass ? 'pri' : ''}`}
                  disabled={!c4Pass}
                  onClick={() => onRecordChallenge('C4', 100)}
                >
                  提交成绩 (100分)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
      </MathProse>
  );
}
