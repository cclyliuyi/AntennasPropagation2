import { ParameterInput } from '../ParameterInput.tsx';
import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Lock, Radio, Radar } from 'lucide-react';
import {
  LINK_BUDGET_PRESETS,
  evaluateLinkBudget,
  loadLinkSlots,
  saveLinkSlots,
  type ApertureMode,
  type LinkBudgetInput,
  type LinkBudgetResult,
  type LinkMode,
  type LinkPresetId,
} from '../../kernel/metrics/index.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import { MathProse } from '../RichText.tsx';

interface LinkBudgetWaterfallProps {
  externalPreset?: Record<string, unknown> | null;
  onResultChange?: (input: LinkBudgetInput, result: LinkBudgetResult) => void;
}

export function LinkBudgetWaterfall({ externalPreset, onResultChange }: LinkBudgetWaterfallProps) {
  const [presetId, setPresetId] = useState<LinkPresetId>('wifi');
  const [inp, setInp] = useState<LinkBudgetInput>(() => {
    const base = LINK_BUDGET_PRESETS.wifi.input;
    return { ...base, slots: loadLinkSlots('wifi') };
  });

  // Apply external presets (from D6, What-Ifs, Misconceptions, or Workshop)
  useEffect(() => {
    if (!externalPreset) return;
    setInp((prev) => {
      let next = { ...prev, slots: { ...prev.slots } };
      if (typeof externalPreset.preset === 'string' && externalPreset.preset in LINK_BUDGET_PRESETS) {
        const pid = externalPreset.preset as LinkPresetId;
        setPresetId(pid);
        next = { ...LINK_BUDGET_PRESETS[pid].input, slots: loadLinkSlots(pid) };
      }
      if (typeof externalPreset.mode === 'string') next.mode = externalPreset.mode as LinkMode;
      if (typeof externalPreset.apertureMode === 'string') next.apertureMode = externalPreset.apertureMode as ApertureMode;
      if (typeof externalPreset.freqHz === 'number') next.freqHz = externalPreset.freqHz;
      if (typeof externalPreset.distanceM === 'number') next.distanceM = externalPreset.distanceM;
      if (typeof externalPreset.ptDbm === 'number') next.ptDbm = externalPreset.ptDbm;
      if (typeof externalPreset.gtDbi === 'number') next.gtDbi = externalPreset.gtDbi;
      if (typeof externalPreset.grDbi === 'number') next.grDbi = externalPreset.grDbi;
      if (typeof externalPreset.txDiamM === 'number') next.txDiamM = externalPreset.txDiamM;
      if (typeof externalPreset.rxDiamM === 'number') next.rxDiamM = externalPreset.rxDiamM;
      if (typeof externalPreset.txEtaAp === 'number') next.txEtaAp = externalPreset.txEtaAp;
      if (typeof externalPreset.rxEtaAp === 'number') next.rxEtaAp = externalPreset.rxEtaAp;
      if (typeof externalPreset.bwHz === 'number') next.bwHz = externalPreset.bwHz;
      if (typeof externalPreset.sigmaDbsm === 'number') next.sigmaDbsm = externalPreset.sigmaDbsm;
      if (typeof externalPreset.polLossDb === 'number') next.polLossDb = externalPreset.polLossDb;
      return next;
    });
  }, [externalPreset]);

  const res = useMemo(() => evaluateLinkBudget(inp), [inp]);

  useEffect(() => {
    onResultChange?.(inp, res);
  }, [inp, res, onResultChange]);

  const selectPreset = (pid: LinkPresetId) => {
    setPresetId(pid);
    setInp({ ...LINK_BUDGET_PRESETS[pid].input, slots: loadLinkSlots(pid) });
  };

  const updateSlot = (key: 'groundLossDb' | 'atmoLossDb' | 'fadingLossDb', val: number) => {
    setInp((prev) => {
      const nextSlots = { ...prev.slots, [key]: Math.max(0, val) };
      saveLinkSlots(presetId, nextSlots);
      return { ...prev, slots: nextSlots };
    });
  };

  // Formatters
  const fmtDist = (m: number) => {
    if (m >= 1e9) return `${(m / 1e9).toFixed(2)}×10⁶ km`;
    if (m >= 1e6) return `${(m / 1e3).toFixed(0)} km`;
    if (m >= 1e3) return `${(m / 1e3).toFixed(2)} km`;
    return `${m.toFixed(1)} m`;
  };
  const fmtFreq = (hz: number) =>
    hz >= 1e9 ? `${(hz / 1e9).toFixed(2)} GHz` : `${(hz / 1e6).toFixed(1)} MHz`;
  const fmtRate = (bps: number) => {
    if (bps >= 1e9) return `${(bps / 1e9).toFixed(2)} Gbps`;
    if (bps >= 1e6) return `${(bps / 1e6).toFixed(2)} Mbps`;
    if (bps >= 1e3) return `${(bps / 1e3).toFixed(1)} kbps`;
    return `${bps.toFixed(1)} bps`;
  };

  // Waterfall SVG geometry
  const cumVals = res.steps.map((s) => s.cumulativeDbm);
  const yMaxDbm = Math.max(...cumVals, res.noiseDbm, res.requiredPrDbm) + 14;
  const yMinDbm = Math.min(...cumVals, res.noiseDbm, res.requiredPrDbm) - 18;
  const ySpan = Math.max(20, yMaxDbm - yMinDbm);
  const svgW = Math.max(820, res.steps.length * 88 + 80);
  const svgH = 248;
  const toY = (dbm: number) => 22 + ((yMaxDbm - dbm) / ySpan) * (svgH - 68);

  // Logarithmic distance slider helpers (1 m to 1e14 m)
  const logDist = Math.log10(Math.max(1, inp.distanceM));
  const logFreq = Math.log10(Math.max(1e6, inp.freqHz));

  return (
    <MathProse>
    <div className="sbx" id="sbx-S7" data-testid="s7-link-budget">
      <div className="sbx-h">
        <span className="sb-id">S7</span>
        <span className="sbx-t">交互式无线链路预算台 · 弗里斯传输 × 雷达方程 × 跨章损耗槽位</span>
        <span style={{ flex: 1 }} />
        <div className="seg" role="group" aria-label="通信或雷达模式">
          <button
            type="button"
            aria-pressed={inp.mode === 'comm'}
            onClick={() => setInp((p) => ({ ...p, mode: 'comm' }))}
          >
            <Radio size={12} style={{ marginRight: 3 }} /> 通信 (1/d²)
          </button>
          <button
            type="button"
            aria-pressed={inp.mode === 'radar'}
            onClick={() => setInp((p) => ({ ...p, mode: 'radar' }))}
          >
            <Radar size={12} style={{ marginRight: 3 }} /> 雷达 (1/R⁴)
          </button>
        </div>

        <div className="seg" role="group" aria-label="固定增益或固定口径">
          <button
            type="button"
            aria-pressed={inp.apertureMode === 'fixed_gain'}
            onClick={() => setInp((p) => ({ ...p, apertureMode: 'fixed_gain' }))}
          >
            固定增益
          </button>
          <button
            type="button"
            aria-pressed={inp.apertureMode === 'fixed_aperture'}
            onClick={() => setInp((p) => ({ ...p, apertureMode: 'fixed_aperture' }))}
          >
            固定口径
          </button>
        </div>
      </div>

      {/* Presets + Frequency Trap experiment strip */}
      <div
        className="sbx-c"
        style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', justifyContent: 'space-between' }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>工程预设：</span>
          {(Object.keys(LINK_BUDGET_PRESETS) as LinkPresetId[]).map((pid) => (
            <button
              key={pid}
              type="button"
              className={`ibtn sm${presetId === pid ? ' pri' : ''}`}
              onClick={() => selectPreset(pid)}
            >
              {LINK_BUDGET_PRESETS[pid].name}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="ibtn sm"
            title="固定 100 cm² 口径（D=11.28 cm, η=1），100 m，比较 3.5 GHz vs 28 GHz"
            onClick={() =>
              setInp((p) => ({
                ...p,
                mode: 'comm',
                apertureMode: 'fixed_aperture',
                distanceM: 100,
                freqHz: p.freqHz > 15e9 ? 3.5e9 : 28e9,
                txDiamM: 0.112838,
                rxDiamM: 0.112838,
                txEtaAp: 1,
                rxEtaAp: 1,
                txFeederLossDb: 0,
                rxFeederLossDb: 0,
                polLossDb: 0,
                pointingLossDb: 0,
              }))
            }
          >
            高频损耗对照（当前 {fmtFreq(inp.freqHz)} ⇄ 切换 3.5/28 GHz）
          </button>
        </div>
      </div>

      {/* Near-field warning (A3) */}
      {res.inNearFieldWarning && (
        <div
          role="alert"
          style={{
            padding: '8px 16px',
            background: 'color-mix(in srgb, var(--c-geom) 16%, var(--c-panel))',
            borderBottom: '1px solid var(--c-geom)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 12.5,
          }}
        >
          <AlertTriangle size={14} style={{ color: 'var(--c-geom)', flex: 'none' }} />
          <span>
            <strong>A3 近场警告</strong>：当前距离 {fmtDist(inp.distanceM)} 小于夫琅禾费远场起点 2D_a²/λ ={' '}
            <strong>{fmtDist(res.farFieldMinM)}</strong>，弗里斯方程不再成立（详见第 2 章 S5）。
          </span>
        </div>
      )}

      {/* Waterfall SVG (horizontally scrollable on narrow screens) */}
      <div style={{ background: 'var(--c-panel)', padding: '12px 14px 6px', overflowX: 'auto' }}>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} width="100%" style={{ minWidth: 720, maxHeight: 265, display: 'block' }}>
          {/* Noise floor dashed line */}
          <line
            x1={44}
            y1={toY(res.noiseDbm)}
            x2={svgW - 18}
            y2={toY(res.noiseDbm)}
            stroke="var(--c-approx)"
            strokeDasharray="6 4"
            strokeWidth={1.3}
          />
          <text
            x={svgW - 22}
            y={toY(res.noiseDbm) + 12}
            textAnchor="end"
            fontSize={10.5}
            fill="var(--c-ink3)"
            fontFamily="var(--f-mono)"
            style={{ paintOrder: 'stroke', stroke: 'var(--c-panel)', strokeWidth: 4, strokeLinejoin: 'round' }}
          >
            噪声底 N = {res.noiseDbm.toFixed(2)} dBm (Tsys={res.tSysEffectiveK.toFixed(0)} K)
          </text>

          {/* Required Pr / Sensitivity dotted line */}
          <line
            x1={44}
            y1={toY(res.requiredPrDbm)}
            x2={svgW - 18}
            y2={toY(res.requiredPrDbm)}
            stroke={res.marginDb >= 0 ? 'var(--c-ok)' : 'var(--c-warn)'}
            strokeDasharray="2 3"
            strokeWidth={1.2}
          />
          <text
            x={130}
            y={toY(res.requiredPrDbm) - 5}
            textAnchor="start"
            fontSize={10.5}
            fontWeight={500}
            fill={res.marginDb >= 0 ? 'var(--c-ok)' : 'var(--c-warn)'}
            fontFamily="var(--f-mono)"
            style={{ paintOrder: 'stroke', stroke: 'var(--c-panel)', strokeWidth: 4, strokeLinejoin: 'round' }}
          >
            {inp.reqMode === 'sensitivity' ? '灵敏度门限' : `所需 Pr (SNR ${inp.requiredSnrDb} dB)`} = {res.requiredPrDbm.toFixed(1)} dBm
          </text>

          {/* Steps */}
          {res.steps.map((st, idx) => {
            const x = 52 + idx * ((svgW - 110) / Math.max(1, res.steps.length));
            const barW = Math.min(62, (svgW - 140) / res.steps.length - 12);
            const prevCum = idx === 0 ? st.cumulativeDbm : res.steps[idx - 1].cumulativeDbm;
            const y0 = toY(prevCum);
            const y1 = toY(st.cumulativeDbm);
            const topY = idx === 0 ? y1 : Math.min(y0, y1);
            const hBar = idx === 0 ? Math.max(10, svgH - 44 - y1) : Math.max(5, Math.abs(y1 - y0));

            const fillColor =
              st.kind === 'start'
                ? 'var(--c-beam)'
                : st.kind === 'gain' || st.kind === 'radar'
                  ? 'var(--c-ok)'
                  : st.kind === 'slot'
                    ? st.deltaDb === 0
                      ? 'var(--c-approx)'
                      : 'var(--c-phase)'
                    : 'var(--c-warn)';

            const shortLabel = st.label.includes('地面/遮挡')
              ? 'Ch9 地面/遮挡'
              : st.label.includes('大气与雨衰')
                ? 'Ch10 大气/雨衰'
                : st.label.includes('衰落余量')
                  ? 'Ch12 衰落余量'
                  : st.label.length > 9
                    ? st.label.slice(0, 8)
                    : st.label;

            return (
              <g key={st.id}>
                {/* Connector from previous step */}
                {idx > 0 && (
                  <line
                    x1={52 + (idx - 1) * ((svgW - 110) / res.steps.length) + barW}
                    y1={y0}
                    x2={x}
                    y2={y0}
                    stroke="var(--c-rule2)"
                    strokeDasharray="2 2"
                  />
                )}

                <rect
                  x={x}
                  y={topY}
                  width={barW}
                  height={hBar}
                  rx={3}
                  fill={`color-mix(in srgb, ${fillColor} ${st.kind === 'slot' && st.deltaDb === 0 ? 12 : 24}%, var(--c-panel))`}
                  stroke={fillColor}
                  strokeWidth={1.5}
                  strokeDasharray={st.kind === 'slot' && st.deltaDb === 0 ? '3 2' : undefined}
                />

                {/* Value label */}
                <text
                  x={x + barW / 2}
                  y={topY - 5}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={600}
                  fill={fillColor}
                  fontFamily="var(--f-mono)"
                  style={{ paintOrder: 'stroke', stroke: 'var(--c-panel)', strokeWidth: 3.5, strokeLinejoin: 'round' }}
                >
                  {idx === 0
                    ? `${st.cumulativeDbm.toFixed(1)}`
                    : st.deltaDb === 0
                      ? '0 dB'
                      : `${st.deltaDb > 0 ? '+' : ''}${st.deltaDb.toFixed(1)}`}
                </text>

                {/* Step label at bottom */}
                <text
                  x={x + barW / 2}
                  y={svgH - 22}
                  textAnchor="middle"
                  fontSize={9.5}
                  fill={st.kind === 'slot' ? 'var(--c-ink3)' : 'var(--c-ink2)'}
                  fontFamily="var(--f-ui)"
                >
                  {shortLabel}
                </text>
                <text
                  x={x + barW / 2}
                  y={svgH - 9}
                  textAnchor="middle"
                  fontSize={9}
                  fill="var(--c-ink3)"
                  fontFamily="var(--f-mono)"
                >
                  {st.cumulativeDbm.toFixed(1)} dBm
                </text>
              </g>
            );
          })}

          {/* Double-headed SNR arrow at right end */}
          {(() => {
            const ax = svgW - 36;
            const yPr = toY(res.prDbm);
            const yNoise = toY(res.noiseDbm);
            const yReq = toY(res.requiredPrDbm);
            const midY = (yPr + yNoise) / 2 + 4;
            const snrLabelY =
              Math.abs(midY - yReq) < 12
                ? yPr + (yNoise > yPr ? 14 : -10)
                : midY;
            return (
              <g>
                <line
                  x1={ax}
                  y1={yPr}
                  x2={ax}
                  y2={yNoise}
                  stroke={res.snrDb >= 0 ? 'var(--c-beam)' : 'var(--c-warn)'}
                  strokeWidth={2}
                />
                <circle cx={ax} cy={yPr} r={3.5} fill="var(--c-beam)" />
                <text
                  x={ax - 8}
                  y={snrLabelY}
                  textAnchor="end"
                  fontSize={10.5}
                  fontWeight={600}
                  fill="var(--c-beam)"
                  fontFamily="var(--f-mono)"
                  style={{ paintOrder: 'stroke', stroke: 'var(--c-panel)', strokeWidth: 4, strokeLinejoin: 'round' }}
                >
                  SNR {res.snrDb.toFixed(1)} dB
                </text>
              </g>
            );
          })()}
        </svg>
      </div>

      {/* Live Output KPI strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
          gap: 10,
          padding: '10px 16px',
          background: 'var(--c-sunk)',
          borderTop: '1px solid var(--c-rule)',
          borderBottom: '1px solid var(--c-rule)',
        }}
      >
        <div>
          <div style={{ fontSize: 10.5, color: 'var(--c-ink3)' }}>EIRP</div>
          <div className="num" style={{ fontSize: 14.5, fontWeight: 600 }}>{res.eirpDbm.toFixed(2)} dBm</div>
        </div>
        <div>
          <div style={{ fontSize: 10.5, color: 'var(--c-ink3)' }}>单程 FSPL</div>
          <div className="num" style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--c-warn)' }}>{res.fsplDb.toFixed(2)} dB</div>
        </div>
        <div>
          <div style={{ fontSize: 10.5, color: 'var(--c-ink3)' }}>接收功率 Pr</div>
          <div className="num" style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--c-efield)' }}>{res.prDbm.toFixed(2)} dBm</div>
        </div>
        <div>
          <div style={{ fontSize: 10.5, color: 'var(--c-ink3)' }}>SNR / C/N₀</div>
          <div className="num" style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--c-beam)' }}>
            {res.snrDb.toFixed(2)} dB · {res.cn0DbHz.toFixed(1)} dBHz
          </div>
        </div>
        <div>
          <div style={{ fontSize: 10.5, color: 'var(--c-ink3)' }}>链路余量 Margin</div>
          <div className="num" style={{ fontSize: 14.5, fontWeight: 600, color: res.marginDb >= 0 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
            {res.marginDb >= 0 ? '+' : ''}
            {res.marginDb.toFixed(2)} dB {res.marginDb >= 0 ? '✓ 闭合' : '✗ 中断'}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 10.5, color: 'var(--c-ink3)' }}>最大可达距离</div>
          <div className="num" style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--c-geom)' }}>
            {fmtDist(res.maxRangeM)}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 10.5, color: 'var(--c-ink3)' }}>香农极限容量 / G/T</div>
          <div className="num" style={{ fontSize: 13.5, fontWeight: 600 }}>
            {fmtRate(res.shannonBps)} · {res.gOverTDbK.toFixed(1)} dB/K
          </div>
        </div>
      </div>

      {/* 4-column grouped controls (Spec §8 S7 layout) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
          gap: 14,
          padding: 16,
          background: 'var(--c-panel)',
        }}
      >
        {/* Col 1: Transmitter */}
        <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)', borderBottom: '1px solid var(--c-rule)', paddingBottom: 4 }}>
            1. 发射端
          </div>
          <label className="sl" data-tok="beam">
            <span className="lb">
              <span>发射功率 Pt</span>
              <b className="num">{inp.ptDbm.toFixed(1)} dBm</b>
            </span>
            <input type="range" min={-20} max={70} step={0.5} value={inp.ptDbm} onChange={(e) => setInp((p) => ({ ...p, ptDbm: Number(e.target.value) }))} />
          </label>
          {inp.apertureMode === 'fixed_gain' ? (
            <label className="sl" data-tok="amp">
              <span className="lb">
                <span>发射增益 Gt</span>
                <b className="num">{inp.gtDbi.toFixed(1)} dBi</b>
              </span>
              <input type="range" min={-5} max={55} step={0.5} value={inp.gtDbi} onChange={(e) => setInp((p) => ({ ...p, gtDbi: Number(e.target.value) }))} />
            </label>
          ) : (
            <label className="sl" data-tok="geom">
              <span className="lb">
                <span>发射口径直径 (η={inp.txEtaAp})</span>
                <b className="num">{(inp.txDiamM * 100).toFixed(1)} cm → {res.effectiveGtDbi.toFixed(1)} dBi</b>
              </span>
              <input type="range" min={0.03} max={4.0} step={0.01} value={Math.min(4, inp.txDiamM)} onChange={(e) => setInp((p) => ({ ...p, txDiamM: Number(e.target.value) }))} />
            </label>
          )}
          <label className="sl" data-tok="reactive">
            <span className="lb">
              <span>发射馈线 + 失配损耗</span>
              <b className="num">{(inp.txFeederLossDb + inp.txMismatchLossDb).toFixed(2)} dB</b>
            </span>
            <input type="range" min={0} max={8} step={0.1} value={inp.txFeederLossDb} onChange={(e) => setInp((p) => ({ ...p, txFeederLossDb: Number(e.target.value) }))} />
          </label>
        </div>

        {/* Col 2: Path & Future-Chapter Slots */}
        <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)', borderBottom: '1px solid var(--c-rule)', paddingBottom: 4 }}>
            2. 路径与跨章槽位
          </div>
          <label className="sl" data-tok="geom">
            <span className="lb">
              <span>工作频率 f</span>
              <b className="num">{fmtFreq(inp.freqHz)}</b>
            </span>
            <input
              type="range"
              min={8}
              max={11}
              step={0.01}
              value={Math.max(8, Math.min(11, logFreq))}
              onChange={(e) => setInp((p) => ({ ...p, freqHz: Math.pow(10, Number(e.target.value)) }))}
            />
          </label>
          <label className="sl" data-tok="geom">
            <span className="lb">
              <span>收发距离 d（对数）</span>
              <b className="num">{fmtDist(inp.distanceM)}</b>
            </span>
            <input
              type="range"
              min={0}
              max={13.5}
              step={0.02}
              value={Math.max(0, Math.min(13.5, logDist))}
              onChange={(e) => setInp((p) => ({ ...p, distanceM: Math.pow(10, Number(e.target.value)) }))}
            />
          </label>
          {inp.mode === 'radar' && (
            <label className="sl" data-tok="phase">
              <span className="lb">
                <span>目标截面积 σ (RCS)</span>
                <b className="num">{inp.sigmaDbsm.toFixed(1)} dBsm ({Math.pow(10, inp.sigmaDbsm / 10).toFixed(3)} m²)</b>
              </span>
              <input type="range" min={-30} max={30} step={1} value={inp.sigmaDbsm} onChange={(e) => setInp((p) => ({ ...p, sigmaDbsm: Number(e.target.value) }))} />
            </label>
          )}

          {/* Unlockable cross-chapter slots */}
          <div style={{ padding: 8, background: 'var(--c-sunk)', borderRadius: 6, border: '1px dashed var(--c-rule2)', display: 'grid', gap: 5 }}>
            <div style={{ fontSize: 11, color: 'var(--c-ink3)', display: 'flex', alignItems: 'center', gap: 4 }}>
              <Lock size={11} /> 待解锁跨章损耗槽位（已持久化）
            </div>
            {[
              ['groundLossDb', 'Ch9 地面/遮挡'],
              ['atmoLossDb', 'Ch10 大气/雨衰'],
              ['fadingLossDb', 'Ch12 衰落余量'],
            ].map(([k, lbl]) => (
              <div key={k} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, fontSize: 11.5 }}>
                <span style={{ color: 'var(--c-ink2)' }}>{lbl}</span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <ParameterInput
                    min={0}
                    max={60}
                    step={0.5}
                    aria-label={`${lbl} 损耗 dB`}
                    value={inp.slots[k as keyof typeof inp.slots]}
                    onValue={(db) => updateSlot(k as 'groundLossDb' | 'atmoLossDb' | 'fadingLossDb', db)}
                    style={{ width: 54, height: 24, border: '1px solid var(--c-rule2)', borderRadius: 4, padding: '0 4px', fontFamily: 'var(--f-mono)', fontSize: 11.5, background: 'var(--c-panel)' }}
                  />
                  <span className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>dB</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Col 3: Receiver */}
        <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)', borderBottom: '1px solid var(--c-rule)', paddingBottom: 4 }}>
            3. 接收端
          </div>
          {inp.mode === 'comm' ? (
            inp.apertureMode === 'fixed_gain' ? (
              <label className="sl" data-tok="amp">
                <span className="lb">
                  <span>接收增益 Gr</span>
                  <b className="num">{inp.grDbi.toFixed(1)} dBi</b>
                </span>
                <input type="range" min={-5} max={75} step={0.5} value={inp.grDbi} onChange={(e) => setInp((p) => ({ ...p, grDbi: Number(e.target.value) }))} />
              </label>
            ) : (
              <label className="sl" data-tok="geom">
                <span className="lb">
                  <span>接收口径直径 (η={inp.rxEtaAp})</span>
                  <b className="num">{(inp.rxDiamM * 100).toFixed(1)} cm → {res.effectiveGrDbi.toFixed(1)} dBi</b>
                </span>
                <input type="range" min={0.03} max={4.0} step={0.01} value={Math.min(4, inp.rxDiamM)} onChange={(e) => setInp((p) => ({ ...p, rxDiamM: Number(e.target.value) }))} />
              </label>
            )
          ) : (
            <div style={{ fontSize: 12, color: 'var(--c-ink2)', padding: 8, background: 'var(--c-sunk)', borderRadius: 6 }}>
              单基地雷达收发共用同一天线：Gr = Gt = <strong className="num">{res.effectiveGtDbi.toFixed(1)} dBi</strong>
            </div>
          )}

          <label className="sl" data-tok="phase">
            <span className="lb">
              <span>极化失配损耗 PLF</span>
              <b className="num">{inp.polLossDb.toFixed(2)} dB</b>
            </span>
            <input type="range" min={0} max={10} step={0.1} value={inp.polLossDb} onChange={(e) => setInp((p) => ({ ...p, polLossDb: Number(e.target.value) }))} />
          </label>
          <label className="sl" data-tok="reactive">
            <span className="lb">
              <span>指向 + 接收馈线损耗</span>
              <b className="num">{(inp.pointingLossDb + inp.rxFeederLossDb).toFixed(2)} dB</b>
            </span>
            <input type="range" min={0} max={8} step={0.1} value={inp.pointingLossDb} onChange={(e) => setInp((p) => ({ ...p, pointingLossDb: Number(e.target.value) }))} />
          </label>
        </div>

        {/* Col 4: Noise & Requirement */}
        <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)', borderBottom: '1px solid var(--c-rule)', paddingBottom: 4 }}>
            4. 噪声与门限
          </div>
          <div className="seg" role="group" aria-label="噪声输入方式">
            <button type="button" aria-pressed={inp.noiseMode === 'nf'} onClick={() => setInp((p) => ({ ...p, noiseMode: 'nf' }))}>
              噪声系数 NF
            </button>
            <button type="button" aria-pressed={inp.noiseMode === 'tsys'} onClick={() => setInp((p) => ({ ...p, noiseMode: 'tsys' }))}>
              系统温度 Tsys
            </button>
          </div>
          {inp.noiseMode === 'nf' ? (
            <label className="sl" data-tok="reactive">
              <span className="lb">
                <span>接收机 NF</span>
                <b className="num">{inp.nfDb.toFixed(1)} dB</b>
              </span>
              <input type="range" min={0.5} max={18} step={0.5} value={inp.nfDb} onChange={(e) => setInp((p) => ({ ...p, nfDb: Number(e.target.value) }))} />
            </label>
          ) : (
            <label className="sl" data-tok="reactive">
              <span className="lb">
                <span>系统噪声温度 T_sys</span>
                <b className="num">{inp.tSysK.toFixed(0)} K</b>
              </span>
              <input type="range" min={15} max={2000} step={5} value={inp.tSysK} onChange={(e) => setInp((p) => ({ ...p, tSysK: Number(e.target.value) }))} />
            </label>
          )}

          <label className="sl" data-tok="geom">
            <span className="lb">
              <span>信号带宽 B</span>
              <b className="num">{inp.bwHz >= 1e6 ? `${(inp.bwHz / 1e6).toFixed(1)} MHz` : `${(inp.bwHz / 1e3).toFixed(1)} kHz`}</b>
            </span>
            <input
              type="range"
              min={2}
              max={9}
              step={0.05}
              value={Math.max(2, Math.min(9, Math.log10(Math.max(100, inp.bwHz))))}
              onChange={(e) => setInp((p) => ({ ...p, bwHz: Math.pow(10, Number(e.target.value)) }))}
            />
          </label>

          {inp.reqMode === 'sensitivity' ? (
            <label className="sl" data-tok="ok">
              <span className="lb">
                <span>接收灵敏度门限</span>
                <b className="num">{inp.sensitivityDbm.toFixed(0)} dBm</b>
              </span>
              <input type="range" min={-160} max={-50} step={1} value={inp.sensitivityDbm} onChange={(e) => setInp((p) => ({ ...p, sensitivityDbm: Number(e.target.value) }))} />
            </label>
          ) : (
            <label className="sl" data-tok="ok">
              <span className="lb">
                <span>所需解调 SNR</span>
                <b className="num">{inp.requiredSnrDb.toFixed(0)} dB</b>
              </span>
              <input type="range" min={0} max={30} step={1} value={inp.requiredSnrDb} onChange={(e) => setInp((p) => ({ ...p, requiredSnrDb: Number(e.target.value) }))} />
            </label>
          )}
        </div>
      </div>

      {/* Sensitivity Bar: Where is the next +3 dB cheapest? */}
      <div style={{ padding: '10px 16px', background: 'var(--c-sunk)', borderTop: '1px solid var(--c-rule)' }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 6 }}>
          敏感度条 · “如果还差 3 dB，花在哪一级最划算？”
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(215px, 1fr))', gap: 8 }}>
          {res.sensitivity.map((h) => (
            <div key={h.id} style={{ padding: '8px 10px', background: 'var(--c-panel)', border: '1px solid var(--c-rule)', borderRadius: 6, fontSize: 11.5 }}>
              <div style={{ fontWeight: 600, color: 'var(--c-ink)' }}>{h.label}</div>
              <div className="num" style={{ color: 'var(--c-beam)', margin: '2px 0' }}>+1 dB：{h.costPer1Db}</div>
              <div style={{ color: 'var(--c-ink2)' }}>{h.costPer3Db}</div>
            </div>
          ))}
        </div>
      </div>

      <KernelPeek
        modelName="metrics/budget.ts :: evaluateLinkBudget"
        validity="满足 P8 弗里斯互易性与口径/增益形式逐位一致，以及 P9 瀑布守恒（所有命名台阶之和严格等于 Pr − Pt，误差 < 10⁻⁹ dB）。"
        formulas={[
          'FSPL = 20 log₁₀(4πd/λ) = 32.45 + 20 log f_MHz + 20 log d_km',
          'P_r/P_t = G_t G_r (λ/4πd)² = A_et A_er / (λ² d²)',
          '雷达：P_r = P_t G² λ² σ / ((4π)³ R⁴)',
        ]}
        metrics={[
          { label: '瀑布守恒误差', value: `${res.conservationErrorDb.toExponential(1)} dB` },
          { label: '波长 λ', value: res.wavelengthM >= 0.1 ? `${res.wavelengthM.toFixed(3)} m` : `${(res.wavelengthM * 100).toFixed(2)} cm` },
          { label: 'N₀', value: `${res.n0DbmHz.toFixed(2)} dBm/Hz` },
        ]}
      />
    </div>
      </MathProse>
  );
}
