import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Trophy,
  ShieldAlert,
} from 'lucide-react';
import {
  wavelength,
  skinDepth,
  fsplDb,
  twoWireCancelFactor,
  formatFreq,
  formatLength,
  getItuBand,
} from '../kernel/index.ts';
import { MathProse } from './RichText.tsx';
import { WorkshopVisualShowcase } from './WorkshopVisualShowcase.tsx';

interface WorkshopSectionProps {
  onJumpToS1: (freqHz: number, epsR?: number) => void;
  onJumpToS6: (freqHz: number, distanceM: number) => void;
  onChallengeScore?: (id: 'C1' | 'C2' | 'C3', score: number) => void;
}

type CaseId = 'W1' | 'W2' | 'W3';

interface OfficialCase {
  id: CaseId;
  title: string;
  subtitle: string;
  brief: string;
  constraints: {
    distanceM: number;
    maxAntM: number;
    medium: 'air' | 'seawater' | 'body';
    dataRate: string;
  };
  defaultCandidatesHz: number[];
  recommendedHz: number;
  defaultBandwidthHz: number;
  referenceSummary: string;
}

const OFFICIAL_CASES: Record<CaseId, OfficialCase> = {
  W1: {
    id: 'W1',
    title: '岸基对潜通信',
    subtitle: '水下 20 m · 海水 σ = 4 S/m',
    brief: '潜艇位于水下 20 m（海水电导率 σ = 4 S/m，εr = 80）；岸上发射天线场地不限但必须“造得出来”；数据率要求极低（文字电报）。',
    constraints: {
      distanceM: 1000,
      maxAntM: 4000,
      medium: 'seawater',
      dataRate: '极低（数十 bps）',
    },
    defaultCandidatesHz: [76, 20e3, 100e6],
    recommendedHz: 20e3,
    defaultBandwidthHz: 200,
    referenceSummary:
      '20 kHz 时海水趋肤深度 δ = 1.78 m，20 m 衰减 97.6 dB，λ/4 = 3.75 km；76 Hz 时 δ = 28.87 m，衰减仅 6.0 dB，但 λ = 3945 km——任何可建造天线都极端电小。结论：频率越低穿得越深，但天线越难谐振、带宽越窄，二者之间存在严格的物理折衷。',
  },
  W2: {
    id: 'W2',
    title: '智能手表的三副天线',
    subtitle: '表壳直径 4 cm · GNSS / 蓝牙 / 700 MHz',
    brief: '手表要同时支持蜂窝通信、卫星导航和蓝牙。选出一副最需要调整布局的天线。表中假定距离均为 100 m，只为比较自由空间路径损耗，未计入手腕和表壳的影响。',
    constraints: {
      distanceM: 100,
      maxAntM: 0.04,
      medium: 'body',
      dataRate: '按各业务分别核算',
    },
    defaultCandidatesHz: [700e6, 1575.42e6, 2.4e9],
    recommendedHz: 700e6,
    defaultBandwidthHz: 80e6,
    referenceSummary:
      '在 700 MHz，四分之一波长约 10.71 cm，4 cm 表壳直径只占波长的 9.3%。可以考虑让金属表圈参与辐射，随后实测佩戴时的匹配、带宽和效率。卫星导航 L1 需要约 4.76 cm 的直线长度，可尝试弯折或介质加载。蓝牙在 2.4 GHz 时只需约 3.12 cm，仍要检查三副天线之间的耦合。',
  },
  W3: {
    id: 'W3',
    title: '车载雷达选 24 GHz 还是 77 GHz',
    subtitle: '5 cm×5 cm 口径 · 150 m · 分辨 10 cm 目标',
    brief: '保险杠后方天线口径固定为 5 cm × 5 cm，探测距离 150 m，希望分辨距离相差 10 cm 的两个前方目标。',
    constraints: {
      distanceM: 150,
      maxAntM: 0.05,
      medium: 'air',
      dataRate: '大带宽扫频（决定距离分辨率 c/2B）',
    },
    defaultCandidatesHz: [24e9, 77e9],
    recommendedHz: 77e9,
    defaultBandwidthHz: 4e9,
    referenceSummary:
      '5 cm 口径在 24 GHz 为 4.0λ，在 77 GHz 达 12.8λ（同口径波束更窄，→ 第 6 章）；77 GHz 自由空间损耗多 10.1 dB，但 77–81 GHz 提供 4 GHz 带宽（距离分辨率 c/2B = 3.75 cm），而 24 GHz ISM 仅 250 MHz（分辨率 60 cm）。分辨率决定了 77 GHz。',
  },
};

function displayFrequency(hz: number) {
  return hz === 1575.42e6 ? '1575.42 MHz' : formatFreq(hz);
}

export function WorkshopSection({
  onJumpToS1,
  onJumpToS6,
  onChallengeScore,
}: WorkshopSectionProps) {
  const [caseId, setCaseId] = useState<CaseId>('W2');
  const activeCase = OFFICIAL_CASES[caseId];
  const isWatch = caseId === 'W2';

  // User editable custom candidate frequency (MHz or Hz) + bandwidth + tradeoff justification
  const [customFreqHz, setCustomFreqHz] = useState<number>(activeCase.recommendedHz);
  const [customBwMHz, setCustomBwMHz] = useState<number>(activeCase.defaultBandwidthHz / 1e6);
  const [chosenFreqHz, setChosenFreqHz] = useState<number>(activeCase.recommendedHz);
  const [tradeoffText, setTradeoffText] = useState<string>('');
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  // Switch case cleanly
  const selectCase = (id: CaseId) => {
    setCaseId(id);
    const c = OFFICIAL_CASES[id];
    setCustomFreqHz(c.recommendedHz);
    setCustomBwMHz(c.defaultBandwidthHz / 1e6);
    setChosenFreqHz(c.recommendedHz);
    setTradeoffText('');
    setReportSubmitted(false);
  };

  // Evaluate candidate table using exact em-kernel!
  const candidateRows = useMemo(() => {
    const freqs = Array.from(new Set([...activeCase.defaultCandidatesHz, customFreqHz])).sort(
      (a, b) => a - b
    );
    return freqs.map((f) => {
      const lam0 = wavelength(f, 1);
      const qLam = lam0 / 4;
      const eSize = activeCase.constraints.maxAntM / lam0;
      const fspl = fsplDb(activeCase.constraints.distanceM, f);
      const skin =
        activeCase.constraints.medium === 'seawater'
          ? skinDepth(f, 4, 1, 80, 20)
          : null;
      return { f, lam0, qLam, eSize, fspl, skin, band: getItuBand(f) };
    });
  }, [activeCase, customFreqHz]);

  // Physics Limit Interceptors (Spec §10.7.2)
  const interceptors = useMemo(() => {
    const alerts: Array<{ level: 'violation' | 'warn'; title: string; message: string }> = [];
    const chosenRow = candidateRows.find((r) => r.f === chosenFreqHz) ?? candidateRows[0];
    if (!chosenRow) return alerts;

    // 1. Seawater penetration trap
    if (activeCase.constraints.medium === 'seawater' && chosenRow.skin) {
      if (!chosenRow.skin.goodConductor) {
        alerts.push({
          level: 'violation',
          title: '物理约束校验 · 海水穿透衰减过大（非良导体区）',
          message: `${formatFreq(chosenRow.f)} 下海水 σ/(ωε) = ${chosenRow.skin.lossTangent.toFixed(2)} ≤ 10，不再满足良导体近似！已切换通用损耗公式：20 m 穿透衰减高达 ${(chosenRow.skin.attenuationDb ?? 0).toFixed(0)} dB，信号根本无法到达潜艇。对比：20 kHz 时 δ = 1.78 m（衰减 97.6 dB）。`,
        });
      } else if ((chosenRow.skin.attenuationDb ?? 0) > 120) {
        alerts.push({
          level: 'violation',
          title: '物理约束校验 · 海水穿透损耗过高',
          message: `${formatFreq(chosenRow.f)} 时海水趋肤深度仅 ${formatLength(chosenRow.skin.deltaM)}，20 m 深度衰减 ${(chosenRow.skin.attenuationDb ?? 0).toFixed(1)} dB，链路几乎不可通。`,
        });
      }
    }

    // 2. Electrically small + wide relative bandwidth trap (Chu limit preview)
    const relBwPct = ((customBwMHz * 1e6) / chosenRow.f) * 100;
    if (chosenRow.eSize < 0.05) {
      alerts.push({
        level: 'warn',
        title: relBwPct > 10 ? '“又小又宽带”物理预警（Chu 极限）' : '电小天线标注（ℓ/λ < 0.05）',
        message: `所选频率下天线电尺寸 ℓ/λ = ${chosenRow.eSize.toFixed(4)}（相对带宽 ${relBwPct.toFixed(1)}%）。电小天线并非做不出来，但它的带宽和效率存在硬上限——记下这个矛盾，第 4 章 4.7 节将讨论 Chu 极限的适用条件。`,
      });
    }

    return alerts;
  }, [activeCase, candidateRows, chosenFreqHz, customBwMHz]);

  // Build Markdown report (§10.7.4)
  const markdownReport = useMemo(() => {
    const lines = [
      `# 第 1 章《选频论证单》—— ${activeCase.title}`,
      '',
      `## 1. 场景约束`,
      `- 任务简述：${activeCase.brief}`,
      `- ${isWatch ? '比较距离' : '通信距离'}：${formatLength(activeCase.constraints.distanceM)}`,
      `- ${isWatch ? '可用直线长度' : '允许最大天线尺寸'}：${formatLength(activeCase.constraints.maxAntM)}`,
      `- 传播介质：${activeCase.constraints.medium === 'seawater' ? '海水 (σ = 4 S/m, 深 20 m)' : activeCase.constraints.medium === 'body' ? '人体旁/自由空间' : '空气/自由空间'}`,
      `- 数据率/带宽需求：${activeCase.constraints.dataRate}`,
      '',
      `## 2. 候选频段定量核算表`,
      `| 频率 | ITU 波段 | λ₀ | λ₀/4 | 可用电尺寸 ℓ/λ | 自由空间损耗 | 介质穿透 (20 m) |`,
      `|---|---|---|---|---|---|---|`,
      ...candidateRows.map(
        (r) =>
          `| ${displayFrequency(r.f)} | ${r.band.code} | ${formatLength(r.lam0, 4)} | ${formatLength(r.qLam, 4)} | ${r.eSize < 0.01 ? r.eSize.toExponential(2) : r.eSize.toFixed(3)} | ${r.fspl.toFixed(1)} dB | ${r.skin ? `${(r.skin.attenuationDb ?? 0).toFixed(1)} dB (${r.skin.goodConductor ? '良导体' : '非良导体'})` : '—'} |`
      ),
      '',
      '## 3. 设计建议与工程代价',
      `- ${isWatch ? '优先调整的频段' : '选定频率'}：**${displayFrequency(chosenFreqHz)}**`,
      `- ${isWatch ? '方案与待验证指标' : '工程代价'}：${tradeoffText.trim() || '（待补充）'}`,
      '',
      `> 参考权衡：${activeCase.referenceSummary}`,
    ];
    return lines.join('\n');
  }, [activeCase, candidateRows, chosenFreqHz, isWatch, tradeoffText]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(markdownReport);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const blob = new Blob([markdownReport], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ch01-选频论证单-${caseId}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <MathProse>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      {/* Part A: 6-Node Frequency Selection Capstone Canvas */}
      <div className="sb" id="sb-workshop" style={{ margin: 0 }}>
        <div className="sb-head">
          <span className="sb-id">设计实验</span>
          <span className="sb-title">比较天线尺寸与路径损耗</span>
          <span className="sp" />
          <span className="num" style={{ fontSize: 12, color: 'var(--c-ink3)' }}>
            选取一行，比较读数
          </span>
        </div>

        {/* Case Selector Tabs */}
        <div className="tabs" role="tablist">
          {(['W2', 'W1', 'W3'] as CaseId[]).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={caseId === id}
              onClick={() => selectCase(id)}
            >
              {OFFICIAL_CASES[id].title}
            </button>
          ))}
        </div>

        <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <WorkshopVisualShowcase
            chapter={1}
            caseId={caseId}
            liveMetrics={[
              { label: '选定频率', value: displayFrequency(chosenFreqHz) },
              { label: 'λ₀/4', value: formatLength(wavelength(chosenFreqHz, 1) / 4, 3) },
              { label: '允许尺寸', value: formatLength(activeCase.constraints.maxAntM) },
            ]}
          />

          {/* Node 1: Scenario Constraints */}
          <div style={{ padding: 14, borderRadius: 8, background: 'var(--c-sunk)', border: '1px solid var(--c-rule)' }}>
            <div style={{ fontSize: 12, color: 'var(--c-ink3)', fontFamily: 'var(--f-mono)', marginBottom: 4 }}>
              设计条件
            </div>
            <p style={{ margin: '0 0 10px', fontFamily: 'var(--f-body)', fontSize: 16, lineHeight: '26px' }}>
              {activeCase.brief}
            </p>
            <div className="row" style={{ gap: 8 }}>
              <span className="tag-badge num">{isWatch ? '比较距离' : '距离'}：{formatLength(activeCase.constraints.distanceM)}</span>
              <span className="tag-badge num">{isWatch ? '可用直线长度' : '最大天线尺寸'}：{formatLength(activeCase.constraints.maxAntM)}</span>
              <span className="tag-badge">介质：{activeCase.constraints.medium === 'seawater' ? '海水 (σ=4 S/m)' : activeCase.constraints.medium === 'body' ? '人体旁' : '自由空间'}</span>
              <span className="tag-badge">数据率：{activeCase.constraints.dataRate}</span>
            </div>
          </div>

          {/* Node 2 & 3 & 4: Candidate Frequencies + Kernel Calculation Table */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
              <div style={{ fontSize: 12, color: 'var(--c-ink3)', fontFamily: 'var(--f-mono)' }}>
                {isWatch ? '选出最需要调整布局的频段' : '比较各频段的电尺寸与路径损耗'}
              </div>
              <div className="row" style={{ gap: 6 }}>
                <label htmlFor="ws-candidate" style={{ fontSize: 12, color: 'var(--c-ink2)' }}>试探其他频率</label>
                <select
                  id="ws-candidate"
                  className="sel"
                  value={customFreqHz}
                  onChange={(e) => {
                    const f = parseFloat(e.target.value);
                    setCustomFreqHz(f);
                    setChosenFreqHz(f);
                  }}
                >
                  <option value={76}>76 Hz (ELF 极低频)</option>
                  <option value={20e3}>20 kHz (VLF 对潜)</option>
                  <option value={1e6}>1 MHz (MF 中波)</option>
                  <option value={100e6}>100 MHz (VHF 调频 — 测试海水衰减约束)</option>
                  <option value={700e6}>700 MHz (蜂窝低频)</option>
                  <option value={1e9}>1 GHz (L 波段 — 非良导体区检验)</option>
                  <option value={1575.42e6}>1575.42 MHz (GNSS L1)</option>
                  <option value={2.4e9}>2.4 GHz (蓝牙 / Wi-Fi)</option>
                  <option value={24e9}>24 GHz (K 波段雷达)</option>
                  <option value={77e9}>77 GHz (W 波段车载雷达)</option>
                </select>
              </div>
            </div>

            <div style={{ overflowX: 'auto', border: '1px solid var(--c-rule)', borderRadius: 6 }}>
              <table className="cmp" style={{ margin: 0 }}>
                <thead>
                  <tr>
                    <th>选定</th>
                    <th>频率 / 波段</th>
                    <th className="num">λ₀/4</th>
                    <th className="num">可用电尺寸 ℓ/λ</th>
                    <th className="num">自由空间损耗</th>
                    {activeCase.constraints.medium === 'seawater' && (
                      <th className="num">海水趋肤深度 / 20 m 衰减</th>
                    )}
                    <th>关联仿真</th>
                  </tr>
                </thead>
                <tbody>
                  {candidateRows.map((row) => {
                    const isSel = row.f === chosenFreqHz;
                    const isBadSea = row.skin && (!row.skin.goodConductor || (row.skin.attenuationDb ?? 0) > 120);
                    return (
                      <tr
                        key={row.f}
                        style={{
                          cursor: 'pointer',
                          background: isSel ? 'color-mix(in srgb, var(--c-geom) 10%, var(--c-panel))' : undefined,
                        }}
                        onClick={() => setChosenFreqHz(row.f)}
                      >
                        <td>
                          <input
                            type="radio"
                            name="ws-choice"
                              aria-label={`选择 ${displayFrequency(row.f)}`}
                            checked={isSel}
                            onChange={() => setChosenFreqHz(row.f)}
                          />
                        </td>
                        <td>
                          <strong className="num">{displayFrequency(row.f)}</strong>
                          <span style={{ marginLeft: 6, fontSize: 11, color: 'var(--c-ink3)' }}>{row.band.code}</span>
                        </td>
                        <td className="num">{formatLength(row.qLam, 4)}</td>
                        <td className="num">
                          {row.eSize < 0.01 ? row.eSize.toExponential(2) : row.eSize.toFixed(3)}
                          {row.eSize < 0.05 && (
                            <span style={{ marginLeft: 4, fontSize: 11, color: 'var(--c-geom)' }}>电小</span>
                          )}
                        </td>
                        <td className="num">{row.fspl.toFixed(1)} dB</td>
                        {activeCase.constraints.medium === 'seawater' && row.skin && (
                          <td className="num" style={{ color: isBadSea ? 'var(--c-warn)' : 'var(--c-ok)' }}>
                            δ = {formatLength(row.skin.deltaM, 4)} / {(row.skin.attenuationDb ?? 0).toFixed(1)} dB
                            {!row.skin.goodConductor && ' (非良导体!)'}
                          </td>
                        )}
                        <td>
                          <div className="row" style={{ gap: 4 }}>
                            <button
                              type="button"
                              className="ibtn sm ghost"
                              onClick={(e) => {
                                e.stopPropagation();
                                onJumpToS1(row.f);
                              }}
                            >
                              <ExternalLink size={11} /> 标尺
                            </button>
                            <button
                              type="button"
                              className="ibtn sm ghost"
                              onClick={(e) => {
                                e.stopPropagation();
                                onJumpToS6(row.f, activeCase.constraints.distanceM);
                              }}
                            >
                              <ExternalLink size={11} /> 链路
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Physics Limit Interceptors */}
          {interceptors.map((al, i) => (
            <div
              key={i}
              style={{
                display: 'flex',
                gap: 10,
                padding: '10px 14px',
                borderRadius: 6,
                border: `1px solid ${al.level === 'violation' ? 'var(--c-warn)' : 'var(--c-geom)'}`,
                background:
                  al.level === 'violation'
                    ? 'color-mix(in srgb, var(--c-warn) 8%, var(--c-panel))'
                    : 'color-mix(in srgb, var(--c-geom) 8%, var(--c-panel))',
                fontSize: 13,
                lineHeight: '21px',
              }}
            >
              {al.level === 'violation' ? (
                <ShieldAlert size={18} style={{ color: 'var(--c-warn)', flex: 'none', marginTop: 2 }} />
              ) : (
                <AlertTriangle size={18} style={{ color: 'var(--c-geom)', flex: 'none', marginTop: 2 }} />
              )}
              <div>
                <div style={{ fontWeight: 600, color: al.level === 'violation' ? 'var(--c-warn)' : 'var(--c-geom)' }}>
                  {al.title}
                </div>
                <div style={{ color: 'var(--c-ink)' }}>{al.message}</div>
              </div>
            </div>
          ))}

          {/* Node 5 & 6: Bandwidth Intuition & Mandatory "What did I give up?" */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 16 }} className="cols-2">
            <div style={{ padding: 12, border: '1px solid var(--c-rule)', borderRadius: 6 }}>
              <div style={{ fontSize: 12, color: 'var(--c-ink3)', fontFamily: 'var(--f-mono)', marginBottom: 8 }}>
                {isWatch ? '假设三者需要相同带宽，比较各自的占比' : '估算相对带宽'}
              </div>
              <div className="sl" data-tok="phase">
                <label htmlFor="ws-bw">所需带宽</label>
                <input
                  id="ws-bw"
                  type="range"
                  min={isWatch ? 1 : 0.001}
                  max={4000}
                  step={1}
                  value={Math.min(4000, customBwMHz)}
                  onChange={(e) => setCustomBwMHz(parseFloat(e.target.value))}
                />
                <output>{customBwMHz >= 1000 ? `${(customBwMHz / 1000).toFixed(2)} GHz` : `${customBwMHz.toFixed(1)} MHz`}</output>
              </div>
              <div className="num" style={{ marginTop: 8, fontSize: 12, color: 'var(--c-ink2)' }}>
                相对带宽 B/f = {(((customBwMHz * 1e6) / chosenFreqHz) * 100).toFixed(2)}%
                {caseId === 'W3' && (
                  <div>
                    雷达距离分辨率 c/(2B) = {formatLength(299792458 / (2 * Math.max(1e6, customBwMHz * 1e6)), 3)}
                  </div>
                )}
              </div>
            </div>

            <div style={{ padding: 12, border: '1px solid var(--c-rule)', borderRadius: 6 }}>
              <div style={{ fontSize: 12, color: 'var(--c-ink3)', fontFamily: 'var(--f-mono)', marginBottom: 6 }}>
                {isWatch ? '写下调整方案和待验证指标' : '说明方案的工程代价'}
              </div>
              <textarea
                rows={2}
                aria-label="设计建议"
                placeholder={isWatch
                  ? `针对 ${displayFrequency(chosenFreqHz)}，你会怎样布置天线？准备如何检验？`
                  : `选取 ${displayFrequency(chosenFreqHz)}，需要在尺寸、损耗或带宽上作出什么取舍？`}
                value={tradeoffText}
                onChange={(e) => setTradeoffText(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  border: '1px solid var(--c-rule2)',
                  borderRadius: 6,
                  background: 'var(--c-paper)',
                  fontSize: 13,
                  resize: 'vertical',
                }}
              />
              <div className="row" style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="ibtn sm pri"
                  disabled={tradeoffText.trim().length < 4}
                  onClick={() => setReportSubmitted(true)}
                >
                  <CheckCircle2 size={13} /> 生成《选频论证单》
                </button>
                <button type="button" className="ibtn sm" onClick={handleCopy}>
                  <Copy size={12} /> {copied ? '已复制 Markdown' : '复制报告'}
                </button>
                <button type="button" className="ibtn sm" onClick={handleDownload}>
                  <Download size={12} /> 导出 .md
                </button>
              </div>
            </div>
          </div>

          {reportSubmitted && (
            <div style={{ padding: 14, borderRadius: 6, background: 'var(--c-sunk)', borderLeft: '3px solid var(--c-ok)' }}>
              <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--c-ok)', marginBottom: 4 }}>
                对照参考方案，检查自己的判断
              </div>
              <p style={{ margin: 0, fontFamily: 'var(--f-body)', fontSize: 15, lineHeight: '26px' }}>
                {activeCase.referenceSummary}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Part B: Parameterized Clearance Challenges C1, C2, C3 (§11.3) */}
      <details className="ch1-further">
        <summary><span>再练习 · 口袋天线、电路板走线与场区判断</span><ChevronDown size={17} aria-hidden="true" /></summary>
        <ClearanceChallenges onScore={onChallengeScore} />
      </details>
    </div>
    </MathProse>
  );
}

function ClearanceChallenges({
  onScore,
}: {
  onScore?: (id: 'C1' | 'C2' | 'C3', score: number) => void;
}) {
  const [tab, setTab] = useState<'C1' | 'C2' | 'C3'>('C1');

  // C1 state: Pocket Antenna (f, epsR)
  const [c1FreqGHz, setC1FreqGHz] = useState(3.5);
  const [c1EpsR, setC1EpsR] = useState(4.4);
  const c1LamDMm = wavelength(c1FreqGHz * 1e9, c1EpsR) * 1000;
  const c1QuarterMm = c1LamDMm / 4;
  const c1Fspl = fsplDb(100, c1FreqGHz * 1e9);
  const c1Pass = c1QuarterMm <= 15 && c1Fspl <= 85 && c1EpsR <= 10;
  const c1Score = c1Pass
    ? Math.round(Math.min(100, Math.max(70, 70 + 30 * (1 - (c1EpsR - 1.39) / 8.61))))
    : 0;

  // C2 state: Non-leaking PCB trace (s = 2 mm, cancel <= -30 dB, max f = 754 MHz)
  const [c2FreqMHz, setC2FreqMHz] = useState(400);
  const [c2Submitted, setC2Submitted] = useState(false);
  const c2LamM = wavelength(c2FreqMHz * 1e6, 1);
  const c2Cancel = twoWireCancelFactor(0.002 / c2LamM);
  const c2RelErr = Math.abs(c2FreqMHz - 754) / 754;
  const c2Score =
    c2Cancel.db <= -30
      ? c2RelErr <= 0.02
        ? 100
        : c2RelErr <= 0.05
          ? 85
          : c2RelErr <= 0.1
            ? 70
            : 50
      : 0;

  // C3 state: 5-device Near/Boundary/Far zone classification
  const c3Devices = [
    { id: 'qi', label: 'Qi 无线充电（140 kHz，距离 5 mm）', ans: 'near', ref: 'λ/2π = 341 m，kr = 1.5×10⁻⁵' },
    { id: 'nfc', label: 'NFC 刷卡（13.56 MHz，距离 4 cm）', ans: 'near', ref: 'λ/2π = 3.52 m，kr = 0.011' },
    { id: 'rfid_n', label: 'UHF RFID 近场标签（915 MHz，距离 2 cm）', ans: 'boundary', ref: 'λ/2π = 5.21 cm，kr = 0.38（近/交界）' },
    { id: 'rfid_f', label: 'UHF RFID 远场读卡（915 MHz，距离 3 m）', ans: 'far', ref: 'λ/2π = 5.21 cm，kr = 57.5' },
    { id: 'wifi', label: 'Wi-Fi 路由器（2.4 GHz，距离 3 m）', ans: 'far', ref: 'λ/2π = 1.99 cm，kr = 151' },
  ] as const;
  const [c3Picks, setC3Picks] = useState<Record<string, 'near' | 'boundary' | 'far'>>({});
  const [c3Checked, setC3Checked] = useState(false);
  const c3CorrectCount = c3Devices.filter((d) => {
    const p = c3Picks[d.id];
    // For UHF RFID near tag (2 cm vs 5.21 cm), accept both 'near' and 'boundary' gracefully? Wait: spec explicitly puts it in 3 buckets:
    // Let's keep strict match on 'boundary' OR note clearly: 2 cm is within ~0.38 of boundary (交界附近).
    return p === d.ans;
  }).length;
  const c3Score = c3CorrectCount * 20;

  return (
    <MathProse>
    <div className="sb" id="sb-challenges" style={{ margin: 0 }}>
      <div className="sb-head">
        <span className="sb-id">达标设计任务</span>
        <span className="sb-title">参数化工程挑战 C1 – C3</span>
        <span className="sp" />
        <Trophy size={15} style={{ color: 'var(--c-geom)' }} />
      </div>

      <div className="tabs">
        <button type="button" aria-selected={tab === 'C1'} onClick={() => setTab('C1')}>
          C1 口袋里的天线
        </button>
        <button type="button" aria-selected={tab === 'C2'} onClick={() => setTab('C2')}>
          C2 不漏的走线
        </button>
        <button type="button" aria-selected={tab === 'C3'} onClick={() => setTab('C3')}>
          C3 三区定位
        </button>
      </div>

      <div style={{ padding: 16 }}>
        {tab === 'C1' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }} className="cols-2">
            <div className="grp">
              <div style={{ fontWeight: 500, fontSize: 15 }}>任务：在 15 mm 封装空间内实现四分之一波长天线并满足 100 m 通信距离</div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--c-ink2)' }}>
                硬性约束：λd/4 ≤ 15 mm、FSPL(100 m) ≤ 85 dB、εr ≤ 10。在达标的前提下，介电常数 εr 越低（带宽与效率越好），得分越高！
              </p>

              <div className="sl" data-tok="geom">
                <label htmlFor="c1-f"><i>f</i>频率</label>
                <input
                  id="c1-f"
                  type="range"
                  min={1.0}
                  max={6.0}
                  step={0.01}
                  value={c1FreqGHz}
                  style={{ ['--p' as string]: `${((c1FreqGHz - 1) / 5) * 100}%` }}
                  onChange={(e) => setC1FreqGHz(parseFloat(e.target.value))}
                />
                <output>{c1FreqGHz.toFixed(2)} GHz</output>
              </div>

              <div className="sl" data-tok="amp">
                <label htmlFor="c1-eps"><i>ε</i>r介质</label>
                <input
                  id="c1-eps"
                  type="range"
                  min={1.0}
                  max={10.0}
                  step={0.05}
                  value={c1EpsR}
                  style={{ ['--p' as string]: `${((c1EpsR - 1) / 9) * 100}%` }}
                  onChange={(e) => setC1EpsR(parseFloat(e.target.value))}
                />
                <output>{c1EpsR.toFixed(2)}</output>
              </div>

              <button
                type="button"
                className="ibtn sm pri"
                disabled={!c1Pass}
                onClick={() => onScore?.('C1', c1Score)}
              >
                提交 C1 成绩（当前 {c1Score} 分）
              </button>
            </div>

            <div className="ro-list" style={{ border: '1px solid var(--c-rule)', borderRadius: 6, padding: '10px 14px' }}>
              <div className={`ro ${c1QuarterMm <= 15 ? 'good' : 'bad'}`}>
                <span className="k">约束 ① λd/4 ≤ 15 mm</span>
                <span className="v">{c1QuarterMm.toFixed(2)} mm</span>
              </div>
              <div className={`ro ${c1Fspl <= 85 ? 'good' : 'bad'}`}>
                <span className="k">约束 ② FSPL(100 m) ≤ 85 dB</span>
                <span className="v">{c1Fspl.toFixed(2)} dB</span>
              </div>
              <div className={`ro ${c1EpsR <= 10 ? 'good' : 'bad'}`}>
                <span className="k">约束 ③ εr ≤ 10</span>
                <span className="v">{c1EpsR.toFixed(2)}</span>
              </div>
              <div className="ro">
                <span className="k">实时评分（最优 εr ≈ 1.4, f ≈ 4.24 GHz）</span>
                <span className="v" style={{ fontSize: 18 }}>{c1Pass ? `${c1Score} / 100` : '未达标'}</span>
              </div>
            </div>
          </div>
        )}

        {tab === 'C2' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }} className="cols-2">
            <div className="grp">
              <div style={{ fontWeight: 500, fontSize: 15 }}>任务：平行走线间距固定 s = 2 mm，求最高可用频率</div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--c-ink2)' }}>
                要求相对单根导线的抵消因子 ≤ −30 dB。拖动或输入频率，寻找在不超标前提下的最高工作频率（理论临界值由计算引擎实时核验）。
              </p>

              <div className="sl" data-tok="geom">
                <label htmlFor="c2-f"><i>f</i>频率</label>
                <input
                  id="c2-f"
                  type="range"
                  min={100}
                  max={1200}
                  step={1}
                  value={c2FreqMHz}
                  style={{ ['--p' as string]: `${((c2FreqMHz - 100) / 1100) * 100}%` }}
                  onChange={(e) => {
                    setC2FreqMHz(parseInt(e.target.value, 10));
                    setC2Submitted(false);
                  }}
                />
                <output>{c2FreqMHz} MHz</output>
              </div>

              <button
                type="button"
                className="ibtn sm pri"
                onClick={() => {
                  setC2Submitted(true);
                  onScore?.('C2', c2Score);
                }}
              >
                提交判题
              </button>
              {c2Submitted && (
                <div style={{ fontSize: 13, color: c2Score >= 70 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                  得分：{c2Score} / 100。
                  {c2Score === 100
                    ? '精准命中临界上限！'
                    : c2Cancel.db > -30
                      ? '当前已超过 −30 dB 门限要求，请适当降低工作频率。'
                      : '满足 −30 dB 约束，但还可以再往高处逼近（理论上限约 754 MHz）。'}
                </div>
              )}
            </div>

            <div className="ro-list" style={{ border: '1px solid var(--c-rule)', borderRadius: 6, padding: '10px 14px' }}>
              <div className="ro">
                <span className="k">当前电间距 s/λ（s = 2 mm）</span>
                <span className="v">{(0.002 / c2LamM).toFixed(5)} λ</span>
              </div>
              <div className={`ro ${c2Cancel.db <= -30 ? 'good' : 'bad'}`}>
                <span className="k">抵消因子（需 ≤ −30 dB）</span>
                <span className="v">{c2Cancel.db.toFixed(2)} dB</span>
              </div>
              <div className="ro">
                <span className="k">线性比值 2sin(πs/λ)</span>
                <span className="v">{c2Cancel.linear.toFixed(4)}</span>
              </div>
            </div>
          </div>
        )}

        {tab === 'C3' && (
          <div className="grp">
            <div style={{ fontWeight: 500, fontSize: 15 }}>任务：把 5 台无线设备归入“感应近场 / 交界附近 / 辐射远场”</div>
            <div style={{ display: 'grid', gap: 8 }}>
              {c3Devices.map((dev) => {
                const cur = c3Picks[dev.id];
                const ok = c3Checked && cur === dev.ans;
                const bad = c3Checked && cur !== dev.ans;
                return (
                  <div
                    key={dev.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '8px 12px',
                      border: `1px solid ${ok ? 'var(--c-ok)' : bad ? 'var(--c-warn)' : 'var(--c-rule)'}`,
                      borderRadius: 6,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 500 }}>{dev.label}</div>
                      {c3Checked && <div className="num" style={{ fontSize: 11.5, color: 'var(--c-ink3)' }}>{dev.ref}</div>}
                    </div>
                    <div className="seg">
                      {([['near', '感应近场'], ['boundary', '交界附近'], ['far', '辐射远场']] as const).map(([k, lb]) => (
                        <button
                          key={k}
                          type="button"
                          aria-pressed={cur === k}
                          onClick={() => {
                            setC3Checked(false);
                            setC3Picks((p) => ({ ...p, [dev.id]: k }));
                          }}
                        >
                          {lb}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="row" style={{ marginTop: 6 }}>
              <button
                type="button"
                className="ibtn sm pri"
                disabled={Object.keys(c3Picks).length < c3Devices.length}
                onClick={() => {
                  setC3Checked(true);
                  onScore?.('C3', c3Score);
                }}
              >
                核对三区定位
              </button>
              {c3Checked && (
                <span className="num" style={{ fontSize: 14, color: c3Score === 100 ? 'var(--c-ok)' : 'var(--c-ink)' }}>
                  得分：{c3Score} / 100（答对 {c3CorrectCount} / 5）
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
    </MathProse>
  );
}
