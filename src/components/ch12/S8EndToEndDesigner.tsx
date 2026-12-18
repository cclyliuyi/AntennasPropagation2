import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Check, Copy, ArrowDownToLine, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  E2E_PRESETS,
  type E2EConfig,
  type E2EPresetId,
  runE2ELink,
  runE2ESensitivity,
} from '../../kernel/channel/e2e';
import { type PathLossModelId } from '../../kernel/channel/pathloss';
import { type Ch12WaterfallSlots } from './Ch12WaterfallDrawer';
import { MathProse } from '../RichText.tsx';

import { useStreet } from '../../chapters/ch12/StreetContext.tsx';
import { budgetVerdict, linkSlots, probeStreet, rateRequirement, scenarioValidity, streetDesign } from './capstone.ts';
import { LinkChallenge } from './LinkChallenge.tsx';
import './capstone.css';

interface S8EndToEndDesignerProps {
  externalPreset?: Record<string, unknown> | null;
  onSendToWorkshop?: (config: E2EConfig) => void;
  onSyncWaterfall?: (slots: Ch12WaterfallSlots) => void;
  currentBudget?: Ch12WaterfallSlots;
}

type StageGroup = 'tx' | 'tx_ant' | 'geom' | 'env' | 'margin' | 'rx_ant' | 'rx';

const STAGE_TABS: Array<{ id: StageGroup; num: string; title: string; ch: string }> = [
  { id: 'tx', num: '1', title: '发射机', ch: 'Ch3' },
  { id: 'tx_ant', num: '2', title: '发射阵列', ch: 'Ch4–7' },
  { id: 'geom', num: '3', title: '几何/FSPL', ch: 'Ch9–10' },
  { id: 'env', num: '4', title: '环境损耗', ch: 'Ch9–12' },
  { id: 'margin', num: '5', title: '统计余量', ch: 'Ch12/8' },
  { id: 'rx_ant', num: '6', title: '接收天线', ch: 'Ch3–7' },
  { id: 'rx', num: '7', title: '接收与速率', ch: 'Ch3/12' },
];

const PRESET_ORDER: E2EPresetId[] = [
  'w1_mmwave_los',
  'w1_mmwave_nlos',
  'uma_3p5',
  'w2_hsr',
  'w3_leo_d2c',
  'ch09_relay',
  'ch10_ku_leo',
];

export function S8EndToEndDesigner({ onSyncWaterfall, currentBudget, externalPreset, onSendToWorkshop }: S8EndToEndDesignerProps) {
  const [config, setConfig] = useState<E2EConfig>(() => ({ ...E2E_PRESETS.w1_mmwave_los }));
  const { street } = useStreet();
  const [reference, setReference] = useState<E2EConfig>(E2E_PRESETS.w1_mmwave_los);
  const [copyFailed, setCopyFailed] = useState('');
  const [activeGroup, setActiveGroup] = useState<StageGroup>('env');
  const [copied, setCopied] = useState(false);
  const [lastSync, setLastSync] = useState<{ config: E2EConfig; slots: Ch12WaterfallSlots } | null>(null);

  const result = useMemo(() => runE2ELink(config), [config]);
  const issues = scenarioValidity(config);
  const probe = useMemo(() => config.id === 'street'
    ? probeStreet({ ...street, freqGhz: config.freqGhz }, result) : null,
    [config.id, config.freqGhz, result, street]);

  // Only the explicit preset action imports a new street budget. Moving the
  // phone later must not reset a student's choice of antennas or bandwidth.
  useEffect(() => {
    if (!externalPreset) return;
    const id = externalPreset.preset as E2EPresetId | 'street';
    if (id !== 'street' && !PRESET_ORDER.includes(id)) return;
    const next = id === 'street' ? streetDesign(street) : { ...E2E_PRESETS[id] };
    for (const key of ['indoorPenLossDb', 'txElements', 'rxElements', 'distM'] as const) {
      const v = externalPreset[key];
      if (typeof v === 'number' && Number.isFinite(v)) next[key] = v;
    }
    setConfig(next);
    setActiveGroup('env');
  }, [externalPreset]);

  const deferredConfig = useDeferredValue(config);
  const sensitivity = useMemo(() => runE2ESensitivity(deferredConfig), [deferredConfig]);

  const update = (patch: Partial<E2EConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const loadPreset = (id: E2EPresetId) => {
    setConfig({ ...E2E_PRESETS[id] });
    setActiveGroup('env');
  };

  const handleSyncWaterfall = () => {
    const slots = linkSlots(result);
    onSyncWaterfall?.(slots);
    setLastSync({ config, slots });
  };

  const handleCopyReport = async () => {
    const lines = [
      `# 无线链路端到端核算报告 — ${config.name}`,
      `- 载频：${config.freqGhz} GHz | 距离：${result.effectiveDistM >= 1000 ? `${(result.effectiveDistM / 1000).toFixed(2)} km` : `${result.effectiveDistM.toFixed(0)} m`} | 带宽：${(config.bandwidthHz / 1e6).toFixed(1)} MHz`,
      `- EIRP：${result.eirpDbm.toFixed(2)} dBm | 中值接收功率：${result.prMedianDbm.toFixed(2)} dBm | 边缘接收功率：${result.prEdgeDbm.toFixed(2)} dBm`,
      `- 热噪声基底：${result.noiseDbm.toFixed(2)} dBm | 边缘 SNR：${result.snrEdgeDb.toFixed(2)} dB | 边缘香农速率：${(result.rateEdgeBps / 1e6).toFixed(1)} Mbps`,
      `- 判定：${issues.length ? '超出模型范围，不能验收' : result.feasible ? '满足两项指标' : '未达标'}（距目标 SNR 余量 ${result.snrEdgeDb >= rateRequirement(config) ? '+' : ''}${(result.snrEdgeDb - rateRequirement(config)).toFixed(2)} dB）`,
      '',
      '- 目标 ' + config.targetRateMbps + ' Mbit/s，接收门限 ' + config.targetSnrDb + ' dB，编码差距 ' + config.shannonGapDb + ' dB',
      '- 对照方案 ' + reference.name + '，边缘速率 ' + (runE2ELink(reference).rateEdgeBps / 1e6).toFixed(1) + ' Mbit/s',
      ...(probe ? ['- 街道探针 ' + street.xM.toFixed(4) + ' m，' + street.offsetMHz + ' MHz，' + street.rays.length + ' 路的瞬时速率估计 ' + (probe.rateBps / 1e6).toFixed(1) + ' Mbit/s'] : []),
      ...issues.map(message => '- 范围校验 ' + message),
      '## 逐级可溯源瀑布表',
      '| 环节 | 贡献 (dB/dBm) | 累计 (dBm) | 来源章节 | 计算模块 | 说明 |',
      '|---|---:|---:|---|---|---|',
      ...result.stages.map(
        (s) =>
          `| ${s.label} | ${s.deltaDb >= 0 ? '+' : ''}${s.deltaDb.toFixed(2)} | ${s.cumulativeDbm.toFixed(2)} | ${s.sourceChapter} | \`${s.sourceKernel}\` | ${s.detail} |`,
      ),
    ];
    const report = lines.join('\n');
    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
      setCopyFailed('');
      setTimeout(() => setCopied(false), 1800);
    } catch { setCopyFailed(report); }
  };

  const stageLabels: Record<StageGroup,string> = {
    tx: '频率和阵列保持不动。发射功率增加 3 dB，边缘速率也会翻倍吗？',
    tx_ant: '发射总功率固定。阵元数翻倍，理想相干阵列多约 3 dB。实际还要考虑天线尺寸、扫描损失和对准。',
    geom: config.isSatellite ? '同一高度下，仰角下降会拉长斜距。' : '选择传播模型时也要核对其频段和距离范围。',
    env: config.isSatellite ? '比较室外和室内。增加 20 dB 穿墙损耗后，检查接收门限。' : '这里显示总中值相对自由空间的差额。切换场景只改变路径模型与天线高度，统计余量另调。',
    margin: '边缘覆盖率按地点统计。小尺度中断率在局部平均功率给定时计算，两者分别设定。',
    rx_ant: '同相接收阵列的理想增益随阵元数增加。若要单独检查分集的效果，保持接收增益固定，切换到统计余量。',
    rx: '收窄带宽，噪声功率降低，但可承载信息的频带也缩小。先固定总接收功率，比较两次速率。'
  };
  const maxAbsStage = Math.max(40, ...result.stages.map((s) => Math.abs(s.deltaDb)));
  const maxSens = Math.max(3, ...sensitivity.map((s) => Math.abs(s.deltaSnrDb)));

  return (
    <MathProse>
    <div className="sandbox-card" id="sandbox-S8">
      <div className="sandbox-head">
        <div>
          <span className="sandbox-kicker">交互仿真实验 S8 · 全书综合设计端到端无线链路设计器</span>
          <h4 className="sandbox-title">一条街道、两套方案，哪一套够用？</h4>
        </div>
        <div className="sandbox-actions">
          <button type="button" className="btn btn-sm" onClick={handleCopyReport}>
            {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? '已复制报告' : '复制 Markdown 报告'}
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={handleSyncWaterfall}>
            <ArrowDownToLine size={13} /> 同步全书瀑布图
          </button>
        </div>
      </div>

      {lastSync && <p role="status" className="last12-note">
          {currentBudget && currentBudget !== lastSync.slots
            ? '瀑布图已复位或另有余量写入。要核对这组参数，请重新同步。'
            : config !== lastSync.config
              ? 'S8 参数已重新设置，瀑布图仍保留上次同步的预算。'
              : '已同步这组参数和三项预算。工坊里的后续调整不会改动这份记录。'}
        </p>}
        {copyFailed && <label className="ctrl-label">浏览器未允许自动复制，请在此选取本次报告
        <textarea rows={4} readOnly value={copyFailed} onFocus={e => e.target.select()} /></label>}
      <LinkChallenge result={result} reference={reference} issues={issues} probe={probe}
        apply={setConfig}
        importStreet={() => setConfig(streetDesign(street))}
        pin={() => setReference(config)}
        sendPlan={onSendToWorkshop && (() => {
          onSendToWorkshop({ ...config });
          document.getElementById('s12-w')?.scrollIntoView({ block: 'start' });
        })} />
      <h5 className="last12-label">换一个现场 · 以下按钮重载独立算例，保留对照</h5>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
        {PRESET_ORDER.map((id) => (
          <button
            key={id}
            type="button"
            className={`chip-btn ${config.id === id ? 'active' : ''}`}
            onClick={() => loadPreset(id)}
          >
            {E2E_PRESETS[id].name}
          </button>
        ))}
      </div>

      {/* 7-Stage Horizontal Clickable Signal Chain */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
          gap: 6,
          marginBottom: 12,
        }}
      >
        {STAGE_TABS.map((tab) => {
          const isAct = activeGroup === tab.id;
          const groupStages = result.stages.filter((s) => s.group === tab.id);
          const netDb = groupStages.reduce((acc, s) => acc + s.deltaDb, 0);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveGroup(tab.id)}
              style={{
                textAlign: 'left',
                padding: '8px 9px',
                borderRadius: 8,
                border: `1.5px solid ${isAct ? 'var(--c-beam)' : 'var(--c-line)'}`,
                background: isAct ? 'var(--c-surface)' : 'var(--c-surface-2)',
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'var(--c-ink-3)', fontFamily: 'var(--font-mono)' }}>
                <span>第 {tab.num} 级</span>
                <span>{tab.ch}</span>
              </div>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--c-ink)', margin: '2px 0' }}>
                {tab.title}
              </div>
              <div
                style={{
                  fontSize: '0.76rem',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  color:
                    tab.id === 'rx'
                      ? result.feasible
                        ? 'var(--c-ok)'
                        : 'var(--c-warn)'
                      : netDb >= 0
                      ? 'var(--c-ok)'
                      : 'var(--c-ink-2)',
                }}
              >
                {tab.id === 'rx'
                  ? `SNR ${result.snrEdgeDb >= 0 ? '+' : ''}${result.snrEdgeDb.toFixed(1)} dB`
                  : `${netDb >= 0 ? '+' : ''}${netDb.toFixed(1)} ${tab.id === 'tx' ? 'dBm' : 'dB'}`}
              </div>
            </button>
          );
        })}
      </div>

      {/* Expandable Active Stage Editor */}
      <div className="card" style={{ padding: '12px 14px', marginBottom: 14, background: 'var(--c-surface-2)' }}>
        {activeGroup === 'tx' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <label className="ctrl-label">
              <span>发射总功率 P_t = <strong>{config.txPowerDbm} dBm</strong></span>
              <input type="range" min={0} max={55} step={1} value={config.txPowerDbm} onChange={(e) => update({ txPowerDbm: Number(e.target.value) })} />
            </label>
            <label className="ctrl-label">
              <span>发射馈线损耗 = <strong>{config.txFeederLossDb} dB</strong></span>
              <input type="range" min={0} max={6} step={0.5} value={config.txFeederLossDb} onChange={(e) => update({ txFeederLossDb: Number(e.target.value) })} />
            </label>
          </div>
        )}

        {activeGroup === 'tx_ant' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
            <label className="ctrl-label">
              <span>单阵元增益 = <strong>{config.txElementGainDbi} dBi</strong></span>
              <input type="range" min={0} max={42} step={1} value={config.txElementGainDbi} onChange={(e) => update({ txElementGainDbi: Number(e.target.value) })} />
            </label>
            <label className="ctrl-label">
              <span>阵元数 N_t = <strong>{config.txElements}</strong> (+{(10 * Math.log10(config.txElements)).toFixed(1)} dB)</span>
              <select
                value={config.txElements}
                onChange={(e) => update({ txElements: Number(e.target.value) })}
                style={{ padding: '4px 6px', borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-surface)', color: 'var(--c-ink)' }}
              >
                {[1, 4, 8, 16, 32, 64, 128, 256, 1000].map((n) => (
                  <option key={n} value={n}>{n} 元</option>
                ))}
              </select>
            </label>
            <label className="ctrl-label">
              <span>扫描损失 = <strong>{config.txScanLossDb} dB</strong></span>
              <input type="range" min={0} max={6} step={0.5} value={config.txScanLossDb} onChange={(e) => update({ txScanLossDb: Number(e.target.value) })} />
            </label>
          </div>
        )}

        {activeGroup === 'geom' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
            <label className="ctrl-label">
              <span>载频 f = <strong>{config.freqGhz} GHz</strong></span>
              <input type="range" min={0.7} max={40} step={0.1} value={config.freqGhz} onChange={(e) => update({ freqGhz: Number(e.target.value) })} />
            </label>
            {config.isSatellite ? (
              <>
                <label className="ctrl-label">
                  <span>轨道高度 = <strong>{config.orbitAltKm} km</strong></span>
                  <input type="range" min={300} max={1200} step={50} value={config.orbitAltKm} onChange={(e) => update({ orbitAltKm: Number(e.target.value) })} />
                </label>
                <label className="ctrl-label">
                  <span>仰角 = <strong>{config.elevDeg}°</strong>（斜距 {(result.effectiveDistM / 1000).toFixed(1)} km）</span>
                  <input type="range" min={10} max={90} step={5} value={config.elevDeg} onChange={(e) => update({ elevDeg: Number(e.target.value) })} />
                </label>
              </>
            ) : (
              <label className="ctrl-label">
                <span>传播距离 d = <strong>{config.distM >= 1000 ? `${(config.distM / 1000).toFixed(2)} km` : `${config.distM} m`}</strong></span>
                <input
                  type="range"
                  min={10}
                  max={config.id === 'ch09_relay' ? 40000 : Math.max(3000, config.distM)}
                  step={1}
                  value={config.distM}
                  onChange={(e) => update({ distM: Number(e.target.value) })}
                />
              </label>
            )}
          </div>
        )}

        {activeGroup === 'env' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12 }}>
            {!config.isSatellite && (
              <label className="ctrl-label">
                <span>地面/城区路径模型</span>
                <select
                  value={config.envMode === 'knife_edge' ? 'knife_edge' : config.pathLossModel}
                  onChange={(e) => {
                    const model = e.target.value;
                    if (model === 'knife_edge') update({ envMode: 'knife_edge' });
                    else update({
                      envMode: 'empirical', pathLossModel: model as PathLossModelId,
                      hbM: model.includes('uma') ? 25 : model.includes('umi') ? 10 : 30,
                      hmM: 1.5,
                    });
                  }}
                  style={{ padding: '4px 6px', borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-surface)', color: 'var(--c-ink)' }}
                >
                  <option value="knife_edge">单刀刃绕射（路径中点）</option>
                  <option value="fspl">自由空间 FSPL</option>
                  <option value="tr38901_umi_los">3GPP UMi 视距</option>
                  <option value="tr38901_umi_nlos">3GPP UMi 非视距</option>
                  <option value="tr38901_uma_los">3GPP UMa 视距</option>
                  <option value="tr38901_uma_nlos">3GPP UMa 非视距</option>
                  <option value="hata_urban">Okumura-Hata 城区</option>
                  <option value="cost231_metro">COST-231 Hata 城区</option>
                </select>
              </label>
            )}
            {config.envMode === 'knife_edge' && <label className="ctrl-label">
              刃顶高出视线 {config.obstacleHeightM} m
              <input type="range" min={-40} max={40} value={config.obstacleHeightM} onChange={e => update({ obstacleHeightM: Number(e.target.value) })} />
            </label>}
            <label className="ctrl-label">
              <span>降雨强度 = <strong>{config.rainRateMmH} mm/h</strong></span>
              <input type="range" min={0} max={80} step={5} value={config.rainRateMmH} onChange={(e) => update({ rainRateMmH: Number(e.target.value) })} />
            </label>
            <label className="ctrl-label">
              <span>室内穿墙损耗 = <strong>{config.indoorPenLossDb} dB</strong></span>
              <input type="range" min={0} max={30} step={1} value={config.indoorPenLossDb} onChange={(e) => update({ indoorPenLossDb: Number(e.target.value) })} />
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.78rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
                <input type="checkbox" checked={config.includeGas} onChange={(e) => update({ includeGas: e.target.checked })} />
                计入第 10 章大气气体吸收
              </label>
              {config.isSatellite && <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
                <input type="checkbox" checked={config.includeFaraday} onChange={(e) => update({ includeFaraday: e.target.checked })} />
                计入第 11 章法拉第旋转 ({result.faradayDeg.toFixed(1)}°)
              </label>}
              {config.isSatellite && config.includeFaraday && <>
                <label className="ctrl-label">
                  斜向电子含量 {config.tecTecu} TECU
                  <input type="range" min={0} max={120} step={1} value={config.tecTecu} onChange={e => update({ tecTecu: Number(e.target.value) })}/>
                </label>
                <label className="ctrl-label">发射极化 · 失配 {result.polMismatchDb.toFixed(2)} dB
                  <select value={config.txPol} onChange={e => update({ txPol: e.target.value as E2EConfig['txPol'] })}>
                    <option value="rhcp">右旋圆极化</option><option value="linear">线极化</option>
                  </select>
                </label>
                接收端为{config.rxPol === 'linear' ? '线极化' : '右旋圆极化'}。试改变电子含量，看哪种组合对旋转角敏感。
              </>}
              {!config.isSatellite && <span>地面链路不经过电离层。第十一章的旋转角只在星地算例中使用。</span>}
            </div>
          </div>
        )}

        {activeGroup === 'margin' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12 }}>
            <label className="ctrl-label">
              <span>阴影标准差 σ_s = <strong>{config.shadowSigmaDb.toFixed(2)} dB</strong></span>
              <input type="range" min={0} max={Math.max(12, config.shadowSigmaDb)} step={0.01} value={config.shadowSigmaDb} onChange={(e) => update({ shadowSigmaDb: Number(e.target.value) })} />
            </label>
            <label className="ctrl-label">
              <span>边缘覆盖概率 = <strong>{config.edgeCoveragePct}%</strong></span>
              <input type="range" min={50} max={99.5} step={0.5} value={config.edgeCoveragePct} onChange={(e) => update({ edgeCoveragePct: Number(e.target.value) })} />
            </label>
            <label className="ctrl-label">
              <span>接收分集路数 L = <strong>{config.diversityL}</strong></span>
              <input type="range" min={1} max={8} step={1} value={config.diversityL} onChange={(e) => update({ diversityL: Number(e.target.value) })} />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={config.includeSmallFadeMargin}
                onChange={(e) => update({ includeSmallFadeMargin: e.target.checked })}
              />
              计入小尺度多径衰落余量 ({config.fadeOutagePct}% 中断)
            </label>
            {config.includeSmallFadeMargin && <div className="ctrl-label">统计模型采用{Number.isFinite(config.ricianKDb) ? '莱斯 K=' + config.ricianKDb.toFixed(1) + ' dB' : '瑞利'}。
              {config.diversityL > 1 && '分集收益以独立瑞利支路在误码率 0.001 时所需信噪比差估算，仅供比较。实际中断率还需检验支路相关性。'}</div>}
          </div>
        )}

        {activeGroup === 'rx_ant' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12 }}>
            <label className="ctrl-label">
              <span>接收单元增益 = <strong>{config.rxElementGainDbi} dBi</strong></span>
              <input type="range" min={-3} max={40} step={1} value={config.rxElementGainDbi} onChange={(e) => update({ rxElementGainDbi: Number(e.target.value) })} />
            </label>
            <label className="ctrl-label">
              <span>接收阵元数 N_r = <strong>{config.rxElements}</strong></span>
              <select
                value={config.rxElements}
                onChange={(e) => update({ rxElements: Number(e.target.value) })}
                style={{ padding: '4px 6px', borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-surface)', color: 'var(--c-ink)' }}
              >
                {[1, 2, 4, 8, 16].map((n) => (
                  <option key={n} value={n}>{n} 元</option>
                ))}
              </select>
            </label>
            <label className="ctrl-label">
              <span>接收馈线损耗 = <strong>{config.rxFeederLossDb} dB</strong></span>
              <input type="range" min={0} max={6} step={0.5} value={config.rxFeederLossDb} onChange={(e) => update({ rxFeederLossDb: Number(e.target.value) })} />
            </label>
          </div>
        )}

        {activeGroup === 'rx' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12 }}>
            <label className="ctrl-label">
              <span>信号带宽 B = <strong>{(config.bandwidthHz / 1e6).toFixed(1)} MHz</strong></span>
              <select
                value={config.bandwidthHz}
                onChange={(e) => update({ bandwidthHz: Number(e.target.value) })}
                style={{ padding: '4px 6px', borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-surface)', color: 'var(--c-ink)' }}
              >
                {[...new Set([1e6, 5e6, 10e6, 20e6, 28e6, 100e6, 200e6, 250e6, 400e6, config.bandwidthHz, street.bandwidthMHz*1e6])].sort((a,b)=>a-b).map((bw) => (
                  <option key={bw} value={bw}>{bw / 1e6} MHz</option>
                ))}
              </select>
            </label>
            <label className="ctrl-label">
              <span>接收机噪声系数 NF = <strong>{config.noiseFigureDb} dB</strong></span>
              <input type="range" min={1} max={12} step={0.5} value={config.noiseFigureDb} onChange={(e) => update({ noiseFigureDb: Number(e.target.value) })} />
            </label>
            <label className="ctrl-label">
              <span>接收门限 {config.targetSnrDb} dB</span>
              <input type="range" min={-10} max={30} value={config.targetSnrDb} onChange={e => update({ targetSnrDb: Number(e.target.value) })} />
            </label>
            <label className="ctrl-label">
              <span>与香农极限的差距 {config.shannonGapDb} dB</span>
              <input type="range" min={0} max={10} step={0.5} value={config.shannonGapDb} onChange={e => update({ shannonGapDb: Number(e.target.value) })} />
            </label>
            <label className="ctrl-label">
              <span>目标速率 = <strong>{config.targetRateMbps} Mbps</strong></span>
              <input type="range" min={1} max={2000} step={1} value={config.targetRateMbps} onChange={(e) => update({ targetRateMbps: Number(e.target.value) })} />
            </label>
          </div>
        )}
      </div>

      <p className="last12-chartkey">{stageLabels[activeGroup]}</p>
      {/* Main Split: Traceable Waterfall (Left) + Verdict & Sensitivity Tornado (Right) */}
      <div className="ch12-s8-grid" style={{ gap: 14 }}>
        <div className="card" style={{ padding: '12px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>从发射功率到接收功率</span>
            <span style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: 'var(--c-ink-3)' }}>
              {result.stages.length} 个显式环节
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {result.stages.map((st) => {
              const pct = Math.min(100, (Math.abs(st.deltaDb) / maxAbsStage) * 100);
              const barColor =
                st.deltaDb >= 0
                  ? 'var(--c-ok)'
                  : st.waterfallSlot === 'fading'
                  ? 'var(--c-beam)'
                  : st.waterfallSlot === 'atmo'
                  ? 'var(--c-phase)'
                  : 'var(--c-geom)';
              return (
                <div
                  key={st.id}
                  style={{
                    padding: '6px 8px',
                    borderRadius: 6,
                    border: '1px solid var(--c-line)',
                    background: 'var(--c-surface)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: '0.78rem' }}>
                    <span data-no-math="true" style={{ fontWeight: 600 }}>{st.label}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: barColor }}>
                      {st.deltaDb >= 0 ? `+${st.deltaDb.toFixed(2)}` : st.deltaDb.toFixed(2)}{' '}
                      {st.id === 'tx_power' ? 'dBm' : 'dB'}
                    </span>
                  </div>
                  <div style={{ height: 5, background: 'var(--c-surface-2)', borderRadius: 3, margin: '4px 0 3px', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: barColor }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: 'var(--c-ink-3)' }}>
                    <span data-no-math="true">{st.sourceChapter} · {st.sourceKernel}</span>
                    <span>累计 {st.cumulativeDbm.toFixed(1)} dBm</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Feasibility Banner */}
          <div
            className="card"
            style={{
              padding: '12px 14px',
              borderLeft: `4px solid ${!issues.length && result.feasible ? 'var(--c-ok)' : 'var(--c-warn)'}`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: '0.94rem', color: !issues.length && result.feasible ? 'var(--c-ok)' : 'var(--c-warn)' }}>
              {!issues.length && result.feasible ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
              <span>
                {issues.length ? '模型越界，仅供比较' : budgetVerdict(result)}（边缘 SNR{' '}
                {result.snrEdgeDb >= 0 ? '+' : ''}
                {result.snrEdgeDb.toFixed(2)} dB）
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, marginTop: 10 }}>
              <div>
                <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>中值 / 边缘接收功率</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.9rem' }}>
                  {result.prMedianDbm.toFixed(1)} / {result.prEdgeDbm.toFixed(1)} dBm
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>热噪声基底 N = kT₀B·NF</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.9rem' }}>
                  {result.noiseDbm.toFixed(2)} dBm
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>边缘速率估计</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.94rem', color: 'var(--c-beam)' }}>
                  {result.rateEdgeBps >= 1e9
                    ? `${(result.rateEdgeBps / 1e9).toFixed(2)} Gbps`
                    : `${(result.rateEdgeBps / 1e6).toFixed(1)} Mbps`}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>多普勒 / 相干时间</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: '0.86rem' }}>
                  {result.dopplerHz >= 1000
                    ? `${(result.dopplerHz / 1000).toFixed(1)} kHz`
                    : `${result.dopplerHz.toFixed(1)} Hz`}{' '}
                  / {Number.isFinite(result.cohTimeMs) ? `${result.cohTimeMs.toFixed(2)} ms` : '∞'}
                </div>
              </div>
            </div>
          </div>

          {/* Sensitivity Tornado Chart */}
          <div className="card" style={{ padding: '12px 14px' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 8 }}>
              每次只改一项，边缘信噪比增加多少？
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {sensitivity.map((item) => {
                const barW = Math.min(100, (Math.abs(item.deltaSnrDb) / maxSens) * 100);
                return (
                  <div key={item.param}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: 2 }}>
                      <span>{item.label}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: item.deltaSnrDb >= 0 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                        {item.deltaSnrDb >= 0 ? '+' : ''}
                        {item.deltaSnrDb.toFixed(2)} dB
                      </span>
                    </div>
                    <div style={{ height: 6, background: 'var(--c-surface-2)', borderRadius: 3, overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${barW}%`,
                          height: '100%',
                          background: item.deltaSnrDb >= 0 ? 'var(--c-beam)' : 'var(--c-warn)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Top 3 Weakest Bottlenecks */}
          <div className="card" style={{ padding: '10px 12px' }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 700, marginBottom: 5 }}>贡献最大的三项损耗</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {result.weakest.map((wk, idx) => (
                <div key={wk.label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                  <span>
                    {idx + 1}. {wk.label} <span style={{ color: 'var(--c-ink-3)' }}>({wk.sourceChapter})</span>
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--c-warn)' }}>
                    −{wk.lossDb.toFixed(1)} dB
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
