import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, Download, ShieldAlert } from 'lucide-react';
import { CH04_LINEAGE, CH04_WORKSHOP_CASES, type Ch04WorkshopCase } from '../../data/ch04Data.ts';
import { C0 } from '../../kernel/constants.ts';
import {
  analyzeHelix,
  checkChuPoint,
  designLpda,
  dipoleResonantBandwidthPct,
  dipoleResonantLength,
  elevationPattern,
  heightForLowestLobeDeg,
  kaFromMaxDim,
  solveYagi,
  YAGI_PRESETS,
} from '../../kernel/wire/index.ts';
import { MathProse } from '../RichText.tsx';
import { WorkshopVisualShowcase } from '../WorkshopVisualShowcase.tsx';

interface WorkshopDraft {
  caseId: 'W1' | 'W2' | 'W3';
  freqMinMhz: number;
  freqMaxMhz: number;
  centerFreqMhz: number;
  targetGainDbi: number;
  polarization: 'linear-H' | 'linear-V' | 'circular';
  coverage: 'directional' | 'omni';
  sizeLimitM: number;
  mastHeightM: number;
  targetElevDeg: number;
  z0Ohm: number;
  candA: string;
  reasonA: string;
  candB: string;
  reasonB: string;
  useFolded: boolean;
  useBalun: boolean;
  helixTurns: number;
  tradeoffNote: string;
}

function makeDraftFromCase(c: Ch04WorkshopCase): WorkshopDraft {
  return {
    caseId: c.id,
    freqMinMhz: c.freqMinMhz,
    freqMaxMhz: c.freqMaxMhz,
    centerFreqMhz: c.centerFreqMhz,
    targetGainDbi: c.targetGainDbi,
    polarization: c.polarization,
    coverage: c.coverage,
    sizeLimitM: c.sizeLimitM,
    mastHeightM: c.id === 'W2' ? 12 : 6,
    targetElevDeg: c.targetElevDeg ?? 20,
    z0Ohm: c.z0Ohm,
    candA: c.defaultCandidates[0],
    reasonA:
      c.id === 'W1'
        ? '三单元八木方向性强（8.85 dBi），配合折合有源振子抬高阻抗并接 4:1 巴伦匹配 75 Ω'
        : c.id === 'W2'
          ? '水平半波振子结构简单不依赖地网，但受 12 m 桅杆高度限制仰角偏高'
          : '轴向模螺旋天然圆极化、宽带且增益易达 14 dBi，结构比交叉八木简单',
    candB: c.defaultCandidates[1],
    reasonB:
      c.id === 'W1'
        ? '对数周期阵可全带（20.4%）平坦覆盖 VSWR<2，但尺寸与成本大于八木'
        : c.id === 'W2'
          ? 'λ/4 垂直单极子主瓣贴近地平线且只需 5.3 m 高，但依赖良好径向地网'
          : '两副正交八木 + 90° 移相网络重量较轻，但馈电匹配网络更复杂',
    useFolded: c.id === 'W1',
    useBalun: true,
    helixTurns: 10,
    tradeoffNote:
      c.id === 'W1'
        ? '放弃全带 VSWR<2 的苛刻指标，换取三单元折合八木的紧凑体积与高性价比（或反之用 LPDA 换取全带平坦）'
        : c.id === 'W2'
          ? '在“12 m 高度受限的 26° 仰角水平振子”与“需铺设密集地网的垂直单极子”之间权衡'
          : '选用 N=10 圈螺旋（轴长 1.59 m），按模型积分值 14.2 dBi（而非偏乐观的 Kraus 15.4 dBi）留足 2.2 dB 工程余量',
  };
}

/**
 * 4.W Capstone Workshop: 6-Node Structured Line-Antenna Selection Canvas with
 * real-time physics interceptors ("零点里的电台" & "电小又宽带") and Markdown report export.
 */
export function Ch04Workshop() {
  const [draft, setDraft] = useState<WorkshopDraft>(() => makeDraftFromCase(CH04_WORKSHOP_CASES[0]));
  const [showRef, setShowRef] = useState(false);
  const [copied, setCopied] = useState(false);

  const activeCase = CH04_WORKSHOP_CASES.find((c) => c.id === draft.caseId) ?? CH04_WORKSHOP_CASES[0];

  const update = (patch: Partial<WorkshopDraft>) => setDraft((d) => ({ ...d, ...patch }));

  // Live physics calculations across all 6 nodes
  const physics = useMemo(() => {
    const lambdaM = C0 / (Math.max(0.5, draft.centerFreqMhz) * 1e6);
    const fbwReqPct = ((draft.freqMaxMhz - draft.freqMinMhz) / Math.max(0.5, draft.centerFreqMhz)) * 100;
    const dipRes = dipoleResonantLength(1e-3);
    const dipLenM = dipRes.lRes * lambdaM;
    const monoLenM = 0.25 * lambdaM;
    const thickDipBw = dipoleResonantBandwidthPct(5e-3, 2.0).fbwPct;

    // Yagi 3-element benchmark
    const yagi3 = solveYagi(YAGI_PRESETS.yagi3.elements, {
      aLambda: 0.003,
      foldedDriven: draft.useFolded,
      z0: draft.z0Ohm,
    });

    // Helix benchmark
    const helix = analyzeHelix({ cLambda: 1.0, alphaDeg: 13, turns: draft.helixTurns });
    const helixDiamM = helix.geometry.diameterLambda * lambdaM;
    const helixAxialM = helix.geometry.axialLenLambda * lambdaM;

    // LPDA benchmark
    const lpda = designLpda({
      tau: 0.9,
      sigma: 0.16,
      fMinMhz: Math.min(draft.freqMinMhz, draft.freqMaxMhz - 1),
      fMaxMhz: Math.max(draft.freqMaxMhz, draft.freqMinMhz + 1),
    });

    // Ground mounting (horizontal half-wave at mastHeightM)
    const hLambda = draft.mastHeightM / lambdaM;
    const gnd = elevationPattern('horizontal_halfwave', Math.max(0.05, hLambda), { surface: 'pec' });
    const hForTargetElevM = heightForLowestLobeDeg(Math.max(5, draft.targetElevDeg)) * lambdaM;

    // Interceptor 1: "零点里的电台" — target elevation near any null (within +-4 deg)
    const hitNull = gnd.nullElevDeg.find((nDeg) => nDeg > 1 && Math.abs(nDeg - draft.targetElevDeg) <= 4.0);

    // Interceptor 2: "电小又宽带" — Chu-McLean limit on sizeLimitM & fbwReqPct
    const ka = kaFromMaxDim(draft.sizeLimitM, draft.centerFreqMhz);
    const chu = checkChuPoint({
      ka,
      targetFbwPct: Math.max(0.01, fbwReqPct),
      etaRad: 1.0,
      vswr: 2.0,
      pol: draft.polarization === 'circular' ? 'circular' : 'linear',
    });

    // Polarization consistency check (Node 2)
    const cpCapable = new Set(['helix']);
    const polWarning =
      draft.polarization === 'circular' && !cpCapable.has(draft.candA) && !cpCapable.has(draft.candB);

    // Balun reminder (Node 4, M6)
    const balancedSet = new Set(['dipole', 'folded', 'yagi', 'lpda']);
    const balunWarning = !draft.useBalun && (balancedSet.has(draft.candA) || balancedSet.has(draft.candB));

    return {
      lambdaM,
      fbwReqPct,
      dipLenM,
      monoLenM,
      thickDipBw,
      yagi3,
      helix,
      helixDiamM,
      helixAxialM,
      lpda,
      hLambda,
      gnd,
      hForTargetElevM,
      hitNull,
      ka,
      chu,
      polWarning,
      balunWarning,
    };
  }, [draft]);

  const candName = (id: string) => CH04_LINEAGE.find((s) => s.id === id)?.name ?? id;

  const generateMarkdownReport = () => {
    return [
      `# 《线天线选型论证单》— ${activeCase.id}: ${activeCase.title}`,
      '',
      '## 1. 任务需求表',
      `- 工作频段：${draft.freqMinMhz}–${draft.freqMaxMhz} MHz（中心 ${draft.centerFreqMhz} MHz，波长 λ = ${physics.lambdaM.toFixed(3)} m，相对带宽 ${physics.fbwReqPct.toFixed(2)}%）`,
      `- 指标要求：增益 ≥ ${draft.targetGainDbi} dBi | 极化：${draft.polarization} | 覆盖：${draft.coverage} | 尺寸上限：${draft.sizeLimitM} m | 馈线：${draft.z0Ohm} Ω`,
      '',
      '## 2. 候选方案对比',
      `- **候选 A（${candName(draft.candA)}）**：${draft.reasonA}`,
      `- **候选 B（${candName(draft.candB)}）**：${draft.reasonB}`,
      '',
      '## 3. 尺寸与阻抗定量核算',
      `- 半波振子谐振全长：${physics.dipLenM.toFixed(2)} m（λ/4 单极子高 ${physics.monoLenM.toFixed(2)} m）`,
      `- 三单元八木（${draft.useFolded ? '折合有源 ×4' : '普通有源'}）：D = ${physics.yagi3.directivityDbi.toFixed(2)} dBi，F/B = ${physics.yagi3.fbDb.toFixed(2)} dB，Z_in = ${physics.yagi3.zin.re.toFixed(1)} + j${physics.yagi3.zin.im.toFixed(1)} Ω`,
      `- 轴向模螺旋（N=${draft.helixTurns}, α=13°）：直径 ${(physics.helixDiamM * 100).toFixed(1)} cm，轴长 ${physics.helixAxialM.toFixed(2)} m，模型 D = ${physics.helix.directivityModelDbi.toFixed(2)} dBi（Kraus ${physics.helix.kraus.directivityDbi.toFixed(2)} dBi），AR = ${physics.helix.arDb.toFixed(2)} dB`,
      `- 对数周期阵（τ=0.90, σ=0.16）：N = ${physics.lpda.nElements} 根，总臂长 ${physics.lpda.boomLengthM.toFixed(2)} m`,
      `- 巴伦配置：${draft.useBalun ? '已配置巴伦阻断共模电流' : '⚠ 未配置巴伦（存在外皮辐射风险 M6）'}`,
      '',
      '## 4. 架设与仰角评估',
      `- 水平架高 h = ${draft.mastHeightM.toFixed(1)} m (${physics.hLambda.toFixed(3)} λ)：最低波瓣仰角 ${physics.gnd.lowestLobeDeg.toFixed(1)}°，零点 ${physics.gnd.nullElevDeg.map((d) => `${d.toFixed(1)}°`).join(' / ')}`,
      `- 若要将最低波瓣压低至 ${draft.targetElevDeg}° 仰角，理想导电地上需架高 ${physics.hForTargetElevM.toFixed(1)} m`,
      '',
      '## 5. Chu 极限与终审权衡（“我放弃了什么”）',
      `- 尺寸对应电尺寸 ka = ${physics.ka.toFixed(3)}，无耗 Chu 带宽上限 ${physics.chu.losslessMaxFbwPct.toFixed(2)}%（${physics.chu.violatesLossless ? `⚠ 超出无耗极限，最大可行效率 ${(physics.chu.maxFeasibleEta * 100).toFixed(1)}%` : '满足物理极限 ✔'}）`,
      `- 工程妥协说明：${draft.tradeoffNote}`,
    ].join('\n');
  };

  const handleCopy = () => {
    const md = generateMarkdownReport();
    navigator.clipboard?.writeText(md).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleDownload = () => {
    const md = generateMarkdownReport();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `线天线选型论证单_${activeCase.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <MathProse>
    <div className="sbx" id="workshop-4w">
      <div className="sbx-h">
        <span className="tag">4.W · Capstone</span>
        <strong>选型综合设计实验：线天线方案论证（6 节点设计流程与物理约束校验）</strong>
      </div>

      <div className="sbx-b" style={{ display: 'grid', gap: 14 }}>
        {/* Official Case Selector + Physics Interceptor Stress-Test Presets */}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {CH04_WORKSHOP_CASES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`ibtn sm${draft.caseId === c.id ? ' pri' : ''}`}
              onClick={() => {
                setShowRef(false);
                setDraft(makeDraftFromCase(c));
              }}
            >
              {c.id} · {c.title}
            </button>
          ))}
          <span style={{ flex: 1 }} />
          <button
            type="button"
            className="ibtn sm"
            title="把 W2 架高设为 1.0λ (21.1m) 且目标仰角 30°，触发“目标仰角位于零陷”物理约束提示"
            onClick={() =>
              setDraft({
                ...makeDraftFromCase(CH04_WORKSHOP_CASES[1]),
                mastHeightM: 21.11,
                targetElevDeg: 30,
              })
            }
          >
            <ShieldAlert size={12} /> 测试约束：目标仰角位于零陷
          </button>
          <button
            type="button"
            className="ibtn sm"
            title="433 MHz、最大尺寸 3 cm、带宽 20 MHz (4.6%)，触发“电小天线带宽超限”Chu 极限校验"
            onClick={() =>
              update({
                freqMinMhz: 423,
                freqMaxMhz: 443,
                centerFreqMhz: 433,
                sizeLimitM: 0.03,
                polarization: 'linear-V',
              })
            }
          >
            <ShieldAlert size={12} /> 测试约束：电小天线带宽超限
          </button>
        </div>

        {/* Mission Brief Banner */}
        <div style={{ padding: '10px 12px', borderRadius: 8, background: 'var(--c-sunk)', border: '1px solid var(--c-rule)', fontSize: 13, color: 'var(--c-ink2)', lineHeight: '21px' }}>
          <strong style={{ color: 'var(--c-ink)' }}>任务书（{activeCase.id}）：</strong>
          {activeCase.brief}
        </div>

        <WorkshopVisualShowcase
          chapter={4}
          caseId={draft.caseId}
          liveMetrics={[
            { label: '中心频率', value: `${draft.centerFreqMhz} MHz` },
            { label: '波长 λ', value: `${physics.lambdaM.toFixed(2)} m` },
            { label: '架高 h', value: `${draft.mastHeightM.toFixed(1)} m (${physics.hLambda.toFixed(2)}λ)` },
          ]}
        />

        {/* Live Physics Interceptors Banner */}
        {(physics.hitNull !== undefined || physics.chu.violatesLossless || physics.polWarning || physics.balunWarning) && (
          <div style={{ display: 'grid', gap: 8 }}>
            {physics.hitNull !== undefined && (
              <div style={{ padding: '10px 12px', borderRadius: 8, border: '1.5px solid var(--c-warn)', background: 'color-mix(in srgb, var(--c-warn) 14%, var(--c-panel))', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <AlertTriangle size={18} style={{ color: 'var(--c-warn)', flexShrink: 0, marginTop: 2 }} />
                <div style={{ fontSize: 12.5, lineHeight: '20px', color: 'var(--c-ink)' }}>
                  <b style={{ color: 'var(--c-warn)' }}>物理约束校验 · 目标仰角位于方向图零陷：</b>
                  水平架高 h = {draft.mastHeightM.toFixed(1)} m ({physics.hLambda.toFixed(2)}λ) 时，仰角{' '}
                  <b>{physics.hitNull.toFixed(1)}°</b> 处恰为地面镜像干涉零点！你的目标仰角 {draft.targetElevDeg}° 正好落入零点死区。试把高度调到 0.5λ（{(0.5 * physics.lambdaM).toFixed(1)} m）看看 30° 变成了什么？
                </div>
              </div>
            )}
            {physics.chu.violatesLossless && (
              <div style={{ padding: '10px 12px', borderRadius: 8, border: '1.5px solid var(--c-warn)', background: 'color-mix(in srgb, var(--c-warn) 14%, var(--c-panel))', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <AlertTriangle size={18} style={{ color: 'var(--c-warn)', flexShrink: 0, marginTop: 2 }} />
                <div style={{ fontSize: 12.5, lineHeight: '20px', color: 'var(--c-ink)' }}>
                  <b style={{ color: 'var(--c-warn)' }}>物理约束校验 · 违背电小天线 Chu 极限：</b>
                  最大尺寸 {(draft.sizeLimitM * 100).toFixed(1)} cm @ {draft.centerFreqMhz} MHz 对应{' '}
                  <b>ka = {physics.ka.toFixed(3)}</b>，Q_min = {physics.chu.qMinLossless.toFixed(1)}，无耗带宽上限仅{' '}
                  <b>{physics.chu.losslessMaxFbwPct.toFixed(3)}%</b>。要硬凑 {physics.fbwReqPct.toFixed(2)}% 带宽，辐射效率最多只能有{' '}
                  <b style={{ color: 'var(--c-warn)' }}>{(physics.chu.maxFeasibleEta * 100).toFixed(1)}%</b>！这是你愿意付的代价吗？
                </div>
              </div>
            )}
            {physics.polWarning && (
              <div style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--c-warn)', background: 'color-mix(in srgb, var(--c-warn) 10%, var(--c-panel))', fontSize: 12.5, color: 'var(--c-ink)' }}>
                <b style={{ color: 'var(--c-warn)' }}>极化失配提醒：</b> 任务要求圆极化，但两个候选结构均为线极化（将损失 3 dB 极化失配），建议将候选之一改为“轴向模螺旋”或注明正交交叉八木 + 90° 移相网络。
              </div>
            )}
            {physics.balunWarning && (
              <div style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--c-warn)', background: 'color-mix(in srgb, var(--c-warn) 10%, var(--c-panel))', fontSize: 12.5, color: 'var(--c-ink)' }}>
                <b style={{ color: 'var(--c-warn)' }}>馈电提醒（M6）：</b> 对称平衡天线直连同轴馈线而不加巴伦，外皮将出现共模电流导致方向图畸变与驻波漂移。
              </div>
            )}
          </div>
        )}

        {/* 6-Node Structured Decision Canvas Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 12 }}>
          {/* Node 1: Requirements */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h"><span className="tag">Node 1</span><strong>任务需求参数</strong></div>
            <div className="card-b" style={{ display: 'grid', gap: 8, fontSize: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                <label style={{ display: 'grid', gap: 2 }}>
                  <span>f_min (MHz)</span>
                  <input type="number" value={draft.freqMinMhz} step={0.5} onChange={(e) => { const v = parseFloat(e.target.value) || 1; update({ freqMinMhz: v, centerFreqMhz: Number(((v + draft.freqMaxMhz) / 2).toFixed(2)) }); }} style={{ fontFamily: 'var(--f-mono)', padding: '4px 6px', borderRadius: 4, border: '1px solid var(--c-rule2)', background: 'var(--c-panel)', color: 'var(--c-ink)' }} />
                </label>
                <label style={{ display: 'grid', gap: 2 }}>
                  <span>f_max (MHz)</span>
                  <input type="number" value={draft.freqMaxMhz} step={0.5} onChange={(e) => { const v = parseFloat(e.target.value) || 1; update({ freqMaxMhz: v, centerFreqMhz: Number(((draft.freqMinMhz + v) / 2).toFixed(2)) }); }} style={{ fontFamily: 'var(--f-mono)', padding: '4px 6px', borderRadius: 4, border: '1px solid var(--c-rule2)', background: 'var(--c-panel)', color: 'var(--c-ink)' }} />
                </label>
                <label style={{ display: 'grid', gap: 2 }}>
                  <span>尺寸上限 (m)</span>
                  <input type="number" value={draft.sizeLimitM} step={0.05} onChange={(e) => update({ sizeLimitM: Math.max(0.01, parseFloat(e.target.value) || 0.01) })} style={{ fontFamily: 'var(--f-mono)', padding: '4px 6px', borderRadius: 4, border: '1px solid var(--c-rule2)', background: 'var(--c-panel)', color: 'var(--c-ink)' }} />
                </label>
              </div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <div className="seg">
                  {([['linear-H', '水平线极化'], ['linear-V', '垂直线极化'], ['circular', '圆极化']] as const).map(([p, lbl]) => (
                    <button key={p} type="button" aria-pressed={draft.polarization === p} onClick={() => update({ polarization: p })}>{lbl}</button>
                  ))}
                </div>
              </div>
              <div className="num" style={{ color: 'var(--c-ink2)' }}>
                中心波长 λ = <b>{physics.lambdaM.toFixed(3)} m</b> · 相对带宽 = <b>{physics.fbwReqPct.toFixed(2)}%</b> · 馈线 Z₀ = <b>{draft.z0Ohm} Ω</b>
              </div>
            </div>
          </div>

          {/* Node 2: Candidates */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h"><span className="tag">Node 2</span><strong>谱系选 2 个候选并写理由</strong></div>
            <div className="card-b" style={{ display: 'grid', gap: 8, fontSize: 12 }}>
              <div style={{ display: 'grid', gap: 4 }}>
                <div className="row" style={{ gap: 6 }}>
                  <b>候选 A：</b>
                  <select value={draft.candA} onChange={(e) => update({ candA: e.target.value })} style={{ fontFamily: 'var(--f-ui)', padding: '3px 6px', borderRadius: 4, border: '1px solid var(--c-rule2)', background: 'var(--c-panel)', color: 'var(--c-ink)' }}>
                    {CH04_LINEAGE.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <input type="text" value={draft.reasonA} onChange={(e) => update({ reasonA: e.target.value })} style={{ padding: '4px 7px', borderRadius: 4, border: '1px solid var(--c-rule2)', background: 'var(--c-panel)', color: 'var(--c-ink)', fontSize: 12 }} />
              </div>
              <div style={{ display: 'grid', gap: 4 }}>
                <div className="row" style={{ gap: 6 }}>
                  <b>候选 B：</b>
                  <select value={draft.candB} onChange={(e) => update({ candB: e.target.value })} style={{ fontFamily: 'var(--f-ui)', padding: '3px 6px', borderRadius: 4, border: '1px solid var(--c-rule2)', background: 'var(--c-panel)', color: 'var(--c-ink)' }}>
                    {CH04_LINEAGE.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <input type="text" value={draft.reasonB} onChange={(e) => update({ reasonB: e.target.value })} style={{ padding: '4px 7px', borderRadius: 4, border: '1px solid var(--c-rule2)', background: 'var(--c-panel)', color: 'var(--c-ink)', fontSize: 12 }} />
              </div>
            </div>
          </div>

          {/* Node 3: Physical Size Audit */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h"><span className="tag">Node 3</span><strong>尺寸核算（实时计算）</strong></div>
            <div className="card-b" style={{ display: 'grid', gap: 6, fontSize: 12 }}>
              <div className="num">• 半波振子实长 (143/f)：<b>{physics.dipLenM.toFixed(2)} m</b> · λ/4 单极子：<b>{physics.monoLenM.toFixed(2)} m</b></div>
              <div className="num">• 螺旋 (N={draft.helixTurns})：直径 <b>{(physics.helixDiamM * 100).toFixed(1)} cm</b> · 轴长 <b>{physics.helixAxialM.toFixed(2)} m</b> (模型 D={physics.helix.directivityModelDbi.toFixed(2)} dBi)</div>
              <div className="num">• LPDA (τ=0.9, σ=0.16)：<b>{physics.lpda.nElements} 根</b> · 总臂长 <b>{physics.lpda.boomLengthM.toFixed(2)} m</b></div>
              <label className="sl" style={{ marginTop: 2 }}>
                <span className="lb"><span>螺旋圈数试算 N</span><b className="num">{draft.helixTurns} 圈</b></span>
                <input type="range" min={3} max={20} step={1} value={draft.helixTurns} onChange={(e) => update({ helixTurns: parseInt(e.target.value, 10) })} />
              </label>
            </div>
          </div>

          {/* Node 4: Impedance & Feeding */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h"><span className="tag">Node 4</span><strong>阻抗匹配与巴伦馈电</strong></div>
            <div className="card-b" style={{ display: 'grid', gap: 8, fontSize: 12 }}>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className={`ibtn sm${draft.useFolded ? ' pri' : ''}`} onClick={() => update({ useFolded: !draft.useFolded })}>
                  折合有源振子 ×4 ({draft.useFolded ? '开' : '关'})
                </button>
                <button type="button" className={`ibtn sm${draft.useBalun ? ' pri' : ''}`} onClick={() => update({ useBalun: !draft.useBalun })}>
                  加装巴伦 ({draft.useBalun ? '已装 ✔' : '未装 ⚠'})
                </button>
              </div>
              <div className="num" style={{ color: 'var(--c-ink2)' }}>
                三单元八木端口 Z_in = <b>{physics.yagi3.zin.re.toFixed(1)} + j{physics.yagi3.zin.im.toFixed(1)} Ω</b> (D={physics.yagi3.directivityDbi.toFixed(2)} dBi)
              </div>
              <div className="num" style={{ color: 'var(--c-ink2)' }}>
                对 {draft.z0Ohm} Ω 馈线直连 VSWR = <b>{physics.yagi3.vswr.toFixed(2)}</b>
              </div>
            </div>
          </div>

          {/* Node 5: Mounting & Elevation */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h"><span className="tag">Node 5</span><strong>架设高度与仰角波瓣</strong></div>
            <div className="card-b" style={{ display: 'grid', gap: 8, fontSize: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <label className="sl">
                  <span className="lb"><span>架高 h (m)</span><b className="num">{draft.mastHeightM.toFixed(1)} m ({physics.hLambda.toFixed(2)}λ)</b></span>
                  <input type="range" min={1} max={30} step={0.2} value={draft.mastHeightM} onChange={(e) => update({ mastHeightM: parseFloat(e.target.value) })} />
                </label>
                <label className="sl">
                  <span className="lb"><span>目标仰角 Δ</span><b className="num">{draft.targetElevDeg}°</b></span>
                  <input type="range" min={5} max={60} step={1} value={draft.targetElevDeg} onChange={(e) => update({ targetElevDeg: parseInt(e.target.value, 10) })} />
                </label>
              </div>
              <div className="num" style={{ color: 'var(--c-ink2)' }}>
                水平振子最低波瓣：<b>{physics.gnd.lowestLobeDeg.toFixed(1)}°</b> · 零点：{physics.gnd.nullElevDeg.slice(0, 4).map((d) => `${d.toFixed(0)}°`).join('/')} · 压到 {draft.targetElevDeg}° 需 <b>{physics.hForTargetElevM.toFixed(1)} m</b>
              </div>
            </div>
          </div>

          {/* Node 6: Bandwidth & Trade-off Final Verdict */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h"><span className="tag">Node 6</span><strong>带宽、Chu 极限与“我放弃了什么”</strong></div>
            <div className="card-b" style={{ display: 'grid', gap: 8, fontSize: 12 }}>
              <div className="num" style={{ color: physics.chu.violatesLossless ? 'var(--c-warn)' : 'var(--c-geom)', fontWeight: 600 }}>
                {physics.chu.violatesLossless ? (
                  <span>⚠ 超出无耗 Chu 极限（ka={physics.ka.toFixed(3)}，无耗上限 {physics.chu.losslessMaxFbwPct.toFixed(2)}%）</span>
                ) : (
                  <span><CheckCircle2 size={13} style={{ display: 'inline', verticalAlign: '-2px' }} /> 满足 Chu 极限（粗振子带宽 {physics.thickDipBw.toFixed(1)}% vs 需求 {physics.fbwReqPct.toFixed(1)}%）</span>
                )}
              </div>
              <label style={{ display: 'grid', gap: 3 }}>
                <span>我放弃了什么（工程妥协声明）：</span>
                <textarea
                  rows={2}
                  value={draft.tradeoffNote}
                  onChange={(e) => update({ tradeoffNote: e.target.value })}
                  style={{ padding: '5px 7px', borderRadius: 5, border: '1px solid var(--c-rule2)', background: 'var(--c-panel)', color: 'var(--c-ink)', fontSize: 12, fontFamily: 'var(--f-ui)', resize: 'vertical' }}
                />
              </label>
            </div>
          </div>
        </div>

        {/* Bottom Actions: Reference Verdict Reveal + Markdown Report Export */}
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="ibtn sm pri" onClick={handleCopy}>
            <Copy size={13} /> {copied ? '已复制 Markdown 论证单 ✔' : '复制《线天线选型论证单》'}
          </button>
          <button type="button" className="ibtn sm" onClick={handleDownload}>
            <Download size={13} /> 下载 .md 论证单
          </button>
          <button type="button" className="ibtn sm ghost" onClick={() => setShowRef((v) => !v)}>
            {showRef ? '隐藏官方案例参考权衡 ▲' : `查看 ${activeCase.id} 参考工程权衡 ▼`}
          </button>
        </div>

        {showRef && (
          <div style={{ padding: '10px 12px', borderRadius: 8, background: 'color-mix(in srgb, var(--c-beam) 8%, var(--c-sunk))', border: '1px solid var(--c-beam)', fontSize: 12.5, lineHeight: '21px', color: 'var(--c-ink2)' }}>
            <b style={{ color: 'var(--c-beam)' }}>{activeCase.id} 核心权衡与参考结论：</b>
            {activeCase.referenceConclusion}
          </div>
        )}
      </div>
    </div>
      </MathProse>
  );
}
