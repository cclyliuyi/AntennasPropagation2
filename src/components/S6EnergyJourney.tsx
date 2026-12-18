import { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { computeLinkBudget, formatFreq, formatLength } from '../kernel/index.ts';
import { MathProse } from './RichText.tsx';

export interface S6State {
  ptDbm: number;
  txFeedLossDb: number;
  txGainDbi: number;
  rxGainDbi: number;
  rxFeedLossDb: number;
  freqHz: number;
  distanceM: number;
  sensitivityDbm: number;
  showSensitivity: boolean;
}

interface S6EnergyJourneyProps {
  state: S6State;
  onChange: (next: Partial<S6State>) => void;
}

const SYSTEM_BLOCKS = [
  { id: 'tx', label: '发射机', ch: '1.8', desc: '产生高频载波功率 Pt（如 +20 dBm = 100 mW）。' },
  { id: 'tx_feed', label: '发射馈线', ch: '3.3', desc: '同轴线/微带线连接发射机与天线，带来电阻与失配损耗。' },
  { id: 'tx_ant', label: '发射天线', ch: '第 3–8 章', desc: '把导行波送入空间，并将功率集中到目标方向（增益 Gt）。' },
  { id: 'space', label: '自由空间', ch: '第 9–12 章', desc: '功率分散到更大的球面上，同一副接收天线截获的份额变小。自由空间路径损耗还与参考天线的有效面积有关。' },
  { id: 'rx_ant', label: '接收天线', ch: '第 3–8 章', desc: '截获空间中的电磁波并转回电路信号（增益 Gr）。' },
  { id: 'rx_feed', label: '接收馈线', ch: '3.3', desc: '接收端馈线损耗，直接侵蚀微弱信号的信噪比。' },
  { id: 'rx', label: '接收机', ch: '3.7', desc: '接收功率达到灵敏度，才满足当前解调要求。能否再承受遮挡等损耗，还要比较链路余量与现场要求。' },
];

type LinkSetup = Omit<S6State, 'showSensitivity'>;
export const S6_PRESETS: Array<{ name: string; patch: LinkSetup }> = [
  {
    name: 'Wi-Fi 室内（默认）',
    patch: { ptDbm: 20, txFeedLossDb: 1, txGainDbi: 2, rxGainDbi: 2, rxFeedLossDb: 1, freqHz: 2.4e9, distanceM: 10, sensitivityDbm: -90 },
  },
  {
    name: '蓝牙耳机 (1 m)',
    patch: { ptDbm: 0, txFeedLossDb: 0.5, txGainDbi: 0, rxGainDbi: 0, rxFeedLossDb: 0.5, freqHz: 2.4e9, distanceM: 1, sensitivityDbm: -88 },
  },
  {
    name: '调频广播 (30 km)',
    patch: { ptDbm: 60, txFeedLossDb: 2, txGainDbi: 6, rxGainDbi: 0, rxFeedLossDb: 1, freqHz: 100e6, distanceM: 30_000, sensitivityDbm: -85 },
  },
  {
    name: '同步卫星 (35 786 km)',
    patch: { ptDbm: 50, txFeedLossDb: 1.5, txGainDbi: 36, rxGainDbi: 38, rxFeedLossDb: 1.5, freqHz: 12e9, distanceM: 35_786_000, sensitivityDbm: -100 },
  },
];

const minDistance = 0.5, maxDistance = 40_000_000;
const equalEnds = (s: LinkSetup) => s.txGainDbi === s.rxGainDbi && s.txFeedLossDb === s.rxFeedLossDb;

export function S6EnergyJourney({ state, onChange }: S6EnergyJourneyProps) {
  const [selectedBlock, setSelectedBlock] = useState<string>('space');
  const [linked, setLinked] = useState(() => equalEnds(state));
  function applyPreset(patch: LinkSetup) {
    setLinked(equalEnds(patch));
    onChange({ ...patch, showSensitivity: true });
  }

  const budget = useMemo(() => computeLinkBudget(state), [state]);
  const ten = computeLinkBudget({ ...state, distanceM:10 });
  const difference = budget.prDbm - ten.prDbm;
  const activeBlock = SYSTEM_BLOCKS.find((b) => b.id === selectedBlock) ?? SYSTEM_BLOCKS[3];

  const dLogMin = Math.log10(minDistance);
  const dLogMax = Math.log10(maxDistance);
  const canDouble = state.distanceM * 2 <= maxDistance;
  const canHalve = state.distanceM / 2 >= minDistance;
  const distanceLabel = state.distanceM >= 1e3
    ? (state.distanceM / 1e3).toLocaleString('zh-CN', { maximumSignificantDigits: 5 }) + ' km'
    : formatLength(state.distanceM);
  const dLog = Math.max(dLogMin, Math.min(dLogMax, Math.log10(state.distanceM)));
  const dPct = ((dLog - dLogMin) / (dLogMax - dLogMin)) * 100;

  const fLogMin = Math.log10(20e3);
  const fLogMax = Math.log10(77e9);
  const fLog = Math.max(fLogMin, Math.min(fLogMax, Math.log10(state.freqHz)));
  const fPct = ((fLog - fLogMin) / (fLogMax - fLogMin)) * 100;

  // Compute waterfall SVG y scale dynamically so all bars + sensitivity line fit cleanly
  const wf = useMemo(() => {
    const vals = budget.steps.map((s) => s.levelDbm);
    if (state.showSensitivity) vals.push(state.sensitivityDbm);
    const minV = Math.min(-110, Math.min(...vals) - 18);
    const maxV = Math.max(30, Math.max(...vals) + 18);
    const W = 720;
    const H = 228;
    const pad = { l: 54, r: 20, t: 22, b: 36 };
    const yOf = (dbm: number) => pad.t + ((maxV - dbm) / (maxV - minV)) * (H - pad.t - pad.b);
    return { W, H, pad, minV, maxV, yOf };
  }, [budget, state.showSensitivity, state.sensitivityDbm]);

  return (
    <MathProse>
    <div className="sb" id="sb-S6">
      <div className="sb-head">
        <span className="sb-id">S6</span>
        <span className="sb-title">能量旅程与 dB 链路预算瀑布（简版）</span>
        <span className="sb-sub">只改距离，找出仍有 50 dB 余量的最远整数米位置。</span>
        <button type="button" className="ibtn sm" onClick={() => {
          setSelectedBlock('space'); applyPreset(S6_PRESETS[0].patch);
        }}>复位到 10 m</button>
        <span className="sp" />
        <span className="fwd-tag">▶ 第 3 章：弗里斯公式完整定义</span>
      </div>

      <div className="sb-body cols-2">
        <div className="sb-main" style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="ch1-margin" data-no-math="true">
            <div className="ch1-rad-buttons" role="group" aria-label="只改收发距离">
              <span>只移接收机</span>
              {[10,12,13,20].map(distanceM=><button key={distanceM} type="button"
                aria-pressed={state.distanceM===distanceM} onClick={()=>onChange({distanceM})}>{distanceM} m</button>)}
            </div>
            <div className="ch1-sheet-timing">
              <span>接收功率<b>{budget.prDbm.toFixed(2)} dBm</b></span>
              <span>与 10 m 相比<b>{difference>0?'+':''}{difference.toFixed(2)} dB</b></span>
              <span>剩余余量<b>{budget.marginDb.toFixed(2)} dB</b></span>
            </div>
            <div role="status">{distanceLabel} 处，{budget.isNearField ? '已进入近场，不能用本式判断。'
              : budget.marginDb < 0 ? '接收功率低于灵敏度。'
              : budget.marginDb >= 50 ? '接收功率达到灵敏度，余量比要求多 '+(budget.marginDb-50).toFixed(2)+' dB。'
              : '接收功率达到灵敏度，还差 '+(50-budget.marginDb).toFixed(2)+' dB 才够预留。'}</div>
            <small>同一组收发参数下与 10 m 对照。灵敏度 {state.sensitivityDbm} dBm，题设要求再留 50 dB。仅用于自由空间远区。</small>
          </div>
          {/* Top: 7-block schematic diagram (labeled 示意 per Spec §0.1) */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>点能量路径上的一站，查看它怎样影响接收功率。</span>
              <span className="tag-badge" style={{ fontSize: 10.5 }}>示意框图</span>
            </div>

            <div className="ch1-seven">
              {SYSTEM_BLOCKS.map((blk) => {
                const isSel = blk.id === selectedBlock;
                return (
                  <button
                    key={blk.id}
                    type="button"
                    onClick={() => setSelectedBlock(blk.id)}
                    style={{
                      padding: '8px 4px',
                      borderRadius: 6,
                      border: `1.5px solid ${isSel ? 'var(--c-beam)' : 'var(--c-rule2)'}`,
                      background: isSel ? 'color-mix(in srgb, var(--c-beam) 10%, var(--c-panel))' : 'var(--c-paper)',
                      cursor: 'pointer',
                      textAlign: 'center',
                      fontSize: 12,
                      lineHeight: '16px',
                    }}
                  >
                    <div style={{ fontWeight: 500, color: 'var(--c-ink)' }}>{blk.label}</div>
                    <div className="num" style={{ fontSize: 10, color: isSel ? 'var(--c-beam)' : 'var(--c-ink3)', marginTop: 2 }}>
                      {blk.ch}
                    </div>
                  </button>
                );
              })}
            </div>

            <div style={{ marginTop: 8, padding: '6px 10px', borderRadius: 6, background: 'var(--c-sunk)', fontSize: 12.5, color: 'var(--c-ink2)' }}>
              <strong style={{ color: 'var(--c-ink)' }}>{activeBlock.label}（{activeBlock.ch}）：</strong>
              {activeBlock.desc}
            </div>
          </div>

          {/* Near-field warning per Appendix A note (d < lambda/(2*pi)) */}
          {budget.isNearField && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 12px',
                borderRadius: 6,
                border: '1px solid var(--c-warn)',
                background: 'color-mix(in srgb, var(--c-warn) 8%, var(--c-panel))',
                color: 'var(--c-warn)',
                fontSize: 12.5,
              }}
            >
              <AlertTriangle size={15} style={{ flex: 'none' }} />
              <span>
                <strong>近场提示（公式不适用）：</strong>当前距离 d = {formatLength(state.distanceM)} 小于交界距离 λ/(2π) = {formatLength(budget.nearFieldBoundaryM)}，需要考虑近场耦合，不能直接用远场公式。可回看 1.4 节末尾的选读实验。
              </span>
            </div>
          )}

          {/* Bottom: <LinkBudgetWaterfall> */}
          <div>
            <div style={{ fontSize: 12, color: 'var(--c-ink3)', marginBottom: 4 }}>
              链路功率瀑布图（dBm · 蓝实心=增益，红斜线=损耗，灰虚线=接收灵敏度）
            </div>
            <svg viewBox={`0 0 ${wf.W} ${wf.H}`} style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-paper)', border: '1px solid var(--c-rule)', borderRadius: 6 }}>
              <defs>
                <pattern id="s6-loss-hatch" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                  <rect width="6" height="6" fill="color-mix(in srgb, var(--c-warn) 18%, transparent)" />
                  <line x1="0" y1="0" x2="0" y2="6" stroke="var(--c-warn)" strokeWidth="1.4" opacity="0.7" />
                </pattern>
              </defs>

              {/* Horizontal dBm grid lines */}
              {[-120, -90, -60, -30, 0, 30, 60].map((v) => {
                if (v < wf.minV || v > wf.maxV) return null;
                const y = wf.yOf(v);
                return (
                  <g key={v}>
                    <line x1={wf.pad.l} y1={y} x2={wf.W - wf.pad.r} y2={y} stroke="var(--c-rule)" />
                    <text x={wf.pad.l - 6} y={y + 4} textAnchor="end" fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                      {v}
                    </text>
                  </g>
                );
              })}

              {/* Sensitivity threshold dashed line */}
              {state.showSensitivity && (
                <g>
                  <line
                    x1={wf.pad.l}
                    y1={wf.yOf(state.sensitivityDbm)}
                    x2={wf.W - wf.pad.r}
                    y2={wf.yOf(state.sensitivityDbm)}
                    stroke="var(--c-approx)"
                    strokeWidth="1.5"
                    strokeDasharray="5 4"
                  />
                  <rect
                    x={wf.pad.l + 104}
                    y={wf.yOf(state.sensitivityDbm) - 16}
                    width={136}
                    height={15}
                    rx={3}
                    fill="var(--c-paper)"
                    fillOpacity="0.9"
                  />
                  <text
                    x={wf.pad.l + 110}
                    y={wf.yOf(state.sensitivityDbm) - 5}
                    textAnchor="start"
                    fontSize="10"
                    fontFamily="var(--f-mono)"
                    fill="var(--c-ink2)"
                  >
                    接收灵敏度 {state.sensitivityDbm} dBm
                  </text>
                </g>
              )}

              {/* Waterfall bars */}
              {budget.steps.map((step, idx) => {
                const slotW = (wf.W - wf.pad.l - wf.pad.r) / budget.steps.length;
                const x = wf.pad.l + idx * slotW + 10;
                const barW = slotW - 20;
                const prevLevel = idx === 0 ? wf.minV : budget.steps[idx - 1].levelDbm;

                const yTop = step.kind === 'start' || step.kind === 'result'
                  ? wf.yOf(step.levelDbm)
                  : wf.yOf(Math.max(prevLevel, step.levelDbm));
                const yBot = step.kind === 'start' || step.kind === 'result'
                  ? wf.H - wf.pad.b
                  : wf.yOf(Math.min(prevLevel, step.levelDbm));
                const barH = Math.max(3, yBot - yTop);

                const fill =
                  step.kind === 'gain'
                    ? 'var(--c-beam)'
                    : step.kind === 'loss'
                      ? 'url(#s6-loss-hatch)'
                      : step.kind === 'start'
                        ? 'color-mix(in srgb, var(--c-ink) 75%, transparent)'
                        : budget.marginDb >= 0
                          ? 'var(--c-ok)'
                          : 'var(--c-warn)';
                const stroke = step.kind === 'loss' ? 'var(--c-warn)' : 'none';

                const valText =
                  step.kind === 'start' || step.kind === 'result'
                    ? `${step.levelDbm >= 0 ? '+' : ''}${step.levelDbm.toFixed(1)}`
                    : `${step.deltaDb >= 0 ? '+' : ''}${step.deltaDb.toFixed(1)}`;

                return (
                  <g key={step.id}>
                    {/* Connector line from previous step */}
                    {idx > 0 && step.kind !== 'result' && (
                      <line
                        x1={x - 18}
                        y1={wf.yOf(prevLevel)}
                        x2={x}
                        y2={wf.yOf(prevLevel)}
                        stroke="var(--c-rule2)"
                        strokeDasharray="2 2"
                      />
                    )}
                    <rect x={x} y={yTop} width={barW} height={barH} rx={2} fill={fill} stroke={stroke} strokeWidth={1} />
                    <text
                      x={x + barW / 2}
                      y={Math.max(14, yTop - 4)}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontFamily="var(--f-mono)"
                      fontWeight="500"
                      fill={step.kind === 'loss' ? 'var(--c-warn)' : 'var(--c-ink)'}
                    >
                      {valText}
                    </text>
                    <text
                      x={x + barW / 2}
                      y={wf.H - 14}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontFamily="var(--f-ui)"
                      fill="var(--c-ink2)"
                    >
                      {step.label.replace('增益', '').replace('损耗', '')}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right Controls & Readout */}
        <div className="sb-side">
          <div className="grp">
            <div className="grp-t">场景预设</div>
            <div className="row" style={{ gap: 6 }}>
              {S6_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  className="ibtn sm"
                  onClick={() => applyPreset(p.patch)}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grp">
            <div className="grp-t">链路参数</div>
            <div className="sl" data-tok="geom">
              <label htmlFor="s6-d"><i>d</i>距离</label>
              <input
                id="s6-d"
                type="range"
                min={dLogMin}
                max={dLogMax}
                step={0.01}
                value={dLog}
                style={{ ['--p' as string]: `${dPct}%` }}
                onChange={(e) => onChange({ distanceM: Math.pow(10, parseFloat(e.target.value)) })}
              />
              <output>{distanceLabel}</output>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <button
                type="button"
                className="ibtn sm ghost"
                disabled={!canDouble}
                onClick={() => onChange({ distanceM: state.distanceM * 2 })}
              >
                距离 ×2{canDouble && !budget.isNearField && '（应降 6.02 dB）'}
              </button>
              <button
                type="button"
                className="ibtn sm ghost"
                disabled={!canHalve}
                onClick={() => onChange({ distanceM: state.distanceM / 2 })}
              >
                距离 ÷2
              </button>
            </div>
            {!canDouble && <small>翻倍会超过 40 000 km 上限。先把距离减半，再翻倍核对。</small>}
            {!canHalve && <small>减半会低于 0.5 m 下限。先把距离翻倍，再减半核对。</small>}

            <div className="sl" data-tok="geom">
              <label htmlFor="s6-f"><i>f</i>频率</label>
              <input
                id="s6-f"
                type="range"
                min={fLogMin}
                max={fLogMax}
                step={0.01}
                value={fLog}
                style={{ ['--p' as string]: `${fPct}%` }}
                onChange={(e) => onChange({ freqHz: Math.pow(10, parseFloat(e.target.value)) })}
              />
              <output>{formatFreq(state.freqHz)}</output>
            </div>

            <div className="sl" data-tok="beam">
              <label htmlFor="s6-pt"><i>P</i>t</label>
              <input
                id="s6-pt"
                type="range"
                min={0}
                max={60}
                step={1}
                value={state.ptDbm}
                style={{ ['--p' as string]: `${(state.ptDbm / 60) * 100}%` }}
                onChange={(e) => onChange({ ptDbm: parseFloat(e.target.value) })}
              />
              <output>{state.ptDbm >= 0 ? `+${state.ptDbm}` : state.ptDbm} dBm</output>
            </div>

            <label className="chk">
              <input type="checkbox" checked={linked} onChange={e => {
                setLinked(e.target.checked);
                if (e.target.checked) onChange({ rxGainDbi: state.txGainDbi, rxFeedLossDb: state.txFeedLossDb });
              }} />
              两端联动（勾选时以发射端为准）
            </label>
            {(['tx', 'rx'] as const).map(end => {
              const label = end === 'tx' ? '发射' : '接收';
              const gain = state[`${end}GainDbi`];
              const loss = state[`${end}FeedLossDb`];
              const gainId = end === 'tx' ? 's6-g' : 's6-gr';
              const lossId = end === 'tx' ? 's6-loss' : 's6-rx-loss';
              return <div key={end} style={{ display:'grid', gap:6 }}>
                <div className="sl" data-tok="beam">
                  <label htmlFor={gainId}>{label}增益</label>
                  <input id={gainId} type="range" min={-5} max={40} step={0.5} value={gain}
                    style={{ ['--p' as string]: `${((gain + 5) / 45) * 100}%` }}
                    onChange={e => {
                      const v = +e.target.value;
                      onChange(linked ? {txGainDbi:v, rxGainDbi:v} : { [`${end}GainDbi`]:v });
                    }} />
                  <output>{gain > 0 ? '+' : ''}{gain} dBi</output>
                </div>
                <div className="sl" data-tok="warn">
                  <label htmlFor={lossId}>{label}馈线损耗</label>
                  <input id={lossId} type="range" min={0} max={6} step={0.5} value={loss}
                    style={{ ['--p' as string]: `${(loss / 6) * 100}%` }}
                    onChange={e => {
                      const v = +e.target.value;
                      onChange(linked ? {txFeedLossDb:v, rxFeedLossDb:v} : { [`${end}FeedLossDb`]:v });
                    }} />
                  <output>{loss.toFixed(1)} dB</output>
                </div>
              </div>;
            })}
          </div>

          <div className="grp">
            <div className="grp-t">逐级定量核算结果</div>
            <div className="ro-list">
              <div className="ro">
                <span className="k">自由空间损耗 FSPL</span>
                <span className="v c-warn">{budget.fsplDb.toFixed(2)} dB</span>
              </div>
              <div className="ro">
                <span className="k">接收功率 Pr</span>
                <span className="v">{budget.prDbm.toFixed(2)} dBm</span>
                <span className="s">
                  相对灵敏度余量 {budget.marginDb >= 0 ? `+${budget.marginDb.toFixed(1)}` : budget.marginDb.toFixed(1)} dB
                </span>
                <span className="s" role="status">
                  {budget.isNearField ? '近场下本式不能判断接收情况。' : <>{budget.marginDb < 0 ? '低于接收灵敏度' : '已达到接收灵敏度'}。
                  {budget.marginDb >= 50 ? '满足本题 50 dB 预留要求。'
                    : `距本题 50 dB 预留要求还差 ${(50 - budget.marginDb).toFixed(2)} dB。`}</>}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
