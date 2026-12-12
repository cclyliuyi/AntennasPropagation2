import { useDeferredValue, useMemo, useState } from 'react';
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

interface S8EndToEndDesignerProps {
  onSyncWaterfall?: (slots: Ch12WaterfallSlots) => void;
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

export function S8EndToEndDesigner({ onSyncWaterfall }: S8EndToEndDesignerProps) {
  const [config, setConfig] = useState<E2EConfig>(() => ({ ...E2E_PRESETS.w1_mmwave_los }));
  const [activeGroup, setActiveGroup] = useState<StageGroup>('env');
  const [copied, setCopied] = useState(false);
  const [syncedMsg, setSyncedMsg] = useState('');

  const result = useMemo(() => runE2ELink(config), [config]);
  const deferredConfig = useDeferredValue(config);
  const sensitivity = useMemo(() => runE2ESensitivity(deferredConfig), [deferredConfig]);

  const update = (patch: Partial<E2EConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
    setSyncedMsg('');
  };

  const loadPreset = (id: E2EPresetId) => {
    setConfig({ ...E2E_PRESETS[id] });
    setSyncedMsg('');
  };

  const handleSyncWaterfall = () => {
    const groundLoss = result.stages
      .filter((s) => s.waterfallSlot === 'ground')
      .reduce((acc, s) => acc + Math.max(0, -s.deltaDb), 0);
    const atmoLoss = result.stages
      .filter((s) => s.waterfallSlot === 'atmo')
      .reduce((acc, s) => acc + Math.max(0, -s.deltaDb), 0);

    onSyncWaterfall?.({
      txEirpDbm: result.eirpDbm,
      fsplDb: result.fsplDb,
      rxGainDb: result.rxAntGainDbi - config.rxFeederLossDb,
      noiseDbm: result.noiseDbm,
      groundSlot: {
        lossDb: groundLoss,
        label: config.isSatellite ? '星地自由空间为主' : `${config.pathLossModel} 超额`,
        source: 'ch12.S8 端到端链路',
        lit: true,
      },
      atmoSlot: {
        lossDb: atmoLoss,
        label: config.includeFaraday ? '气体+雨衰+极化/法拉第' : '气体+雨衰 (Ch10)',
        source: 'ch12.S8 → 第 10/11 章模型',
        lit: true,
      },
      fadingShadow: {
        lossDb: result.shadowMarginDb,
        label: `阴影余量 (边缘覆盖 ${config.edgeCoveragePct}%)`,
        source: 'ch12.S8 → channel/shadow',
        lit: result.shadowMarginDb > 0,
      },
      fadingSmall: {
        lossDb: result.smallFadeMarginDb,
        label: `多径衰落余量 (${config.fadeOutagePct}% 中断, L=${config.diversityL})`,
        source: 'ch12.S8 → channel/fading+ber',
        lit: result.smallFadeMarginDb > 0,
      },
    });
    setSyncedMsg('已将全部三槽位同步至全书瀑布图抽屉！');
  };

  const handleCopyReport = () => {
    const lines = [
      `# 无线链路端到端核算报告 — ${config.name}`,
      `- 载频：${config.freqGhz} GHz | 距离：${result.effectiveDistM >= 1000 ? `${(result.effectiveDistM / 1000).toFixed(2)} km` : `${result.effectiveDistM.toFixed(0)} m`} | 带宽：${(config.bandwidthHz / 1e6).toFixed(1)} MHz`,
      `- EIRP：${result.eirpDbm.toFixed(2)} dBm | 中值接收功率：${result.prMedianDbm.toFixed(2)} dBm | 边缘接收功率：${result.prEdgeDbm.toFixed(2)} dBm`,
      `- 热噪声基底：${result.noiseDbm.toFixed(2)} dBm | 边缘 SNR：${result.snrEdgeDb.toFixed(2)} dB | 边缘香农速率：${(result.rateEdgeBps / 1e6).toFixed(1)} Mbps`,
      `- 判定：${result.feasible ? '链路可行' : '链路不可行'}（距目标 SNR 余量 ${result.marginOverTargetDb >= 0 ? '+' : ''}${result.marginOverTargetDb.toFixed(2)} dB）`,
      '',
      '## 逐级可溯源瀑布表',
      '| 环节 | 贡献 (dB/dBm) | 累计 (dBm) | 来源章节 | 计算模块 | 说明 |',
      '|---|---:|---:|---|---|---|',
      ...result.stages.map(
        (s) =>
          `| ${s.label} | ${s.deltaDb >= 0 ? '+' : ''}${s.deltaDb.toFixed(2)} | ${s.cumulativeDbm.toFixed(2)} | ${s.sourceChapter} | \`${s.sourceKernel}\` | ${s.detail} |`,
      ),
    ];
    navigator.clipboard?.writeText(lines.join('\n')).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const maxAbsStage = Math.max(40, ...result.stages.map((s) => Math.abs(s.deltaDb)));
  const maxSens = Math.max(3, ...sensitivity.map((s) => Math.abs(s.deltaSnrDb)));

  return (
    <MathProse>
    <div className="sandbox-card" id="sandbox-S8">
      <div className="sandbox-head">
        <div>
          <span className="sandbox-kicker">交互仿真实验 S8 · 全书综合设计端到端无线链路设计器</span>
          <h4 className="sandbox-title">从发射机到比特速率：各级损耗均直接调用对应章节物理模型实时计算，杜绝未归因的“其他损耗”</h4>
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

      {/* 7 Preset Chips */}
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
                  min={20}
                  max={config.distM > 5000 ? 40000 : 3000}
                  step={20}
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
                  value={config.pathLossModel}
                  onChange={(e) => update({ envMode: 'empirical', pathLossModel: e.target.value as PathLossModelId })}
                  style={{ padding: '4px 6px', borderRadius: 6, border: '1px solid var(--c-line)', background: 'var(--c-surface)', color: 'var(--c-ink)' }}
                >
                  <option value="fspl">自由空间 FSPL</option>
                  <option value="tr38901_umi_los">3GPP UMi 视距</option>
                  <option value="tr38901_umi_nlos">3GPP UMi 非视距</option>
                  <option value="tr38901_uma_los">3GPP UMa 视距</option>
                  <option value="tr38901_uma_nlos">3GPP UMa 非视距</option>
                  <option value="hata_urban">Okumura-Hata 城区</option>
                  <option value="cost231_urban">COST-231 Hata 城区</option>
                </select>
              </label>
            )}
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
              <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
                <input type="checkbox" checked={config.includeFaraday} onChange={(e) => update({ includeFaraday: e.target.checked })} />
                计入第 11 章电离层法拉第旋转 (TEC={config.tecTecu})
              </label>
            </div>
          </div>
        )}

        {activeGroup === 'margin' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12 }}>
            <label className="ctrl-label">
              <span>阴影标准差 σ_s = <strong>{config.shadowSigmaDb} dB</strong></span>
              <input type="range" min={0} max={12} step={0.5} value={config.shadowSigmaDb} onChange={(e) => update({ shadowSigmaDb: Number(e.target.value) })} />
            </label>
            <label className="ctrl-label">
              <span>边缘覆盖概率 = <strong>{config.edgeCoveragePct}%</strong></span>
              <input type="range" min={50} max={99} step={1} value={config.edgeCoveragePct} onChange={(e) => update({ edgeCoveragePct: Number(e.target.value) })} />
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
                {[1e6, 5e6, 20e6, 28e6, 100e6, 250e6, 400e6].map((bw) => (
                  <option key={bw} value={bw}>{bw / 1e6} MHz</option>
                ))}
              </select>
            </label>
            <label className="ctrl-label">
              <span>接收机噪声系数 NF = <strong>{config.noiseFigureDb} dB</strong></span>
              <input type="range" min={1} max={12} step={0.5} value={config.noiseFigureDb} onChange={(e) => update({ noiseFigureDb: Number(e.target.value) })} />
            </label>
            <label className="ctrl-label">
              <span>目标速率 = <strong>{config.targetRateMbps} Mbps</strong></span>
              <input type="range" min={1} max={2000} step={5} value={config.targetRateMbps} onChange={(e) => update({ targetRateMbps: Number(e.target.value) })} />
            </label>
          </div>
        )}
      </div>

      {/* Main Split: Traceable Waterfall (Left) + Verdict & Sensitivity Tornado (Right) */}
      <div className="ch12-s8-grid" style={{ gap: 14 }}>
        <div className="card" style={{ padding: '12px 14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>可溯源端到端瀑布表（零无名损耗）</span>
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
                    <span style={{ fontWeight: 600 }}>{st.label}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: barColor }}>
                      {st.deltaDb >= 0 ? `+${st.deltaDb.toFixed(2)}` : st.deltaDb.toFixed(2)}{' '}
                      {st.id === 'tx_power' ? 'dBm' : 'dB'}
                    </span>
                  </div>
                  <div style={{ height: 5, background: 'var(--c-surface-2)', borderRadius: 3, margin: '4px 0 3px', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: barColor }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: '0.69rem', fontFamily: 'var(--font-mono)', color: 'var(--c-ink-3)' }}>
                    <span>{st.sourceChapter} · {st.sourceKernel}</span>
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
              borderLeft: `4px solid ${result.feasible ? 'var(--c-ok)' : 'var(--c-warn)'}`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: '0.94rem', color: result.feasible ? 'var(--c-ok)' : 'var(--c-warn)' }}>
              {result.feasible ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
              <span>
                {result.feasible ? '链路可行' : '链路余量不足 / 未达目标速率'}（边缘 SNR{' '}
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
                <div style={{ fontSize: '0.7rem', color: 'var(--c-ink-3)' }}>边缘香农速率上限</div>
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
            {syncedMsg && (
              <div style={{ marginTop: 8, fontSize: '0.74rem', color: 'var(--c-ok)', fontFamily: 'var(--font-mono)' }}>
                ✓ {syncedMsg}
              </div>
            )}
          </div>

          {/* Sensitivity Tornado Chart */}
          <div className="card" style={{ padding: '12px 14px' }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 8 }}>
              局部灵敏度龙卷风图（Top 5 工程杠杆对边缘 SNR 的拉升）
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
            <div style={{ fontSize: '0.76rem', fontWeight: 700, marginBottom: 5 }}>当前链路前三大损耗瓶颈</div>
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
