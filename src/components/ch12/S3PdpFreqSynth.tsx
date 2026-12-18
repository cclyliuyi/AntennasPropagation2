import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  PDP_PRESETS,
  computeDelayStats,
  computeFreqCorrelation,
  computeFreqResponse,
  cpCoversDelay,
  flatOrSelective,
  type PdpPresetId,
} from '../../kernel/channel/index.ts';
import { useStreet } from '../../chapters/ch12/StreetContext.tsx';
import { fieldAt, ongoingIsi, streetTaps, type Ray, type Street } from '../../chapters/ch12/channel.ts';
import { createRng } from '../../kernel/core/prng.ts';
import { dbText, ProbeHeader, useProbeWindow } from './StreetProbe.tsx';
import { MathProse } from '../RichText.tsx';

export interface S3ExternalPreset {
  follow?: boolean;
  preset?: PdpPresetId;
  signalBwKhz?: number;
  fSpanMhz?: number;
  viewMode?: 'freq' | 'corr' | 'isi';
  txBoostDb?: number;
  extraDelayNs?: number;
  seed?: number;
  nonce?: number;
}

interface S3PdpFreqSynthProps {
  externalPreset?: S3ExternalPreset | null;
  onGateG3Pass?: () => void;
  onDelaySpreadChange?: (rmsNs: number) => void;
}

export function S3PdpFreqSynth({
  externalPreset,
  onGateG3Pass,
  onDelaySpreadChange,
}: S3PdpFreqSynthProps) {
  const { street, update, saved, save } = useStreet();
  const [reference, setReference] = useState<Street | null>(null);
  const scene = reference ?? street;
  const edit = (patch: Partial<Street>) => {
    if (reference) setReference({ ...reference, ...patch });
    else update(patch);
  };
  const [presetId, setPresetId] = useState<PdpPresetId | null>(null);
  const loadedRays = useRef<Ray[] | null>(null);
  const [fSpanMhz, setFSpanMhz] = useState(5);
  const [scsKhz, setScsKhz] = useState<15 | 30 | 60 | 120>(15);
  const [viewMode, setViewMode] = useState<'freq' | 'corr' | 'isi'>('freq');
  const [txBoostDb, setTxBoostDb] = useState(0);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [selected, setSelected] = useState(1);
  const [trial, setTrial] = useState<{ rays: Ray[]; bw: number } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const { seed, rays, xM, offsetMHz, freqGhz } = scene;
  const signalBwKhz = scene.bandwidthMHz * 1000;
  const index = Math.min(selected, rays.length - 1);
  const tap = rays[index];
  const probe = fieldAt(scene);
  const [fMin, fMax] = useProbeWindow(offsetMHz, fSpanMhz, true);
  const taps = useMemo(() => streetTaps(scene), [rays, xM, freqGhz]);
  const peakAmp = Math.max(...rays.map(r => r.amp)) || 1;
  const patchRay = (k: number, values: Partial<Ray>) => {
    setPresetId(null);
    edit({rays: rays.map((r, i) => i === k ? { ...r, ...values } : r)});
  };

  function presetRays(id: PdpPresetId, extraDelayNs = 0): Ray[] {
    const taps = PDP_PRESETS[id].taps;
    return taps.map((t, i) => ({
      id: i + 1, delayNs: t.tauNs + (i === 1 ? extraDelayNs : 0),
      amp: 10 ** (t.pDb / 20), angleDeg: i * 360 / taps.length,
      phaseDeg: (t.phaseRad ?? 0) * 180 / Math.PI,
    }));
  }

  useEffect(() => {
    if (!externalPreset) return;
    if (externalPreset.follow) {
      setReference(null); setPresetId(null); setViewMode('freq'); setFSpanMhz(5); setSelected(1);
      return;
    }
    const id = externalPreset.preset;
    setPresetId(id ?? null);
    loadedRays.current = id ? presetRays(id, externalPreset.extraDelayNs) : street.rays;
    setReference({
      ...street, xM: 0, offsetMHz: 0,
      rays: loadedRays.current,
      bandwidthMHz: (externalPreset.signalBwKhz ?? 2000) / 1000,
      seed: externalPreset.seed ?? street.seed,
    });
    setViewMode(externalPreset.viewMode ?? 'freq');
    setFSpanMhz(externalPreset.fSpanMhz ?? 5);
    setTxBoostDb(externalPreset.txBoostDb ?? 0);
    setSelected(1);
  }, [externalPreset]);

  const stats = useMemo(() => computeDelayStats(taps.filter(t => Number.isFinite(t.pDb))), [taps]);

  useEffect(() => {
    onDelaySpreadChange?.(stats.rmsDelayNs);
  }, [stats.rmsDelayNs, onDelaySpreadChange]);

  const isWide = signalBwKhz * 1e3 > stats.bcHalfHz;
  const triedShort = trial?.rays === rays && trial.bw === signalBwKhz;
  function tryCp(next: 15 | 30 | 60 | 120) {
    setScsKhz(next);
    if (!isWide || viewMode !== 'isi') return;
    if (!cpCoversDelay(stats.maxDelayNs, next).covers) setTrial({ rays, bw: signalBwKhz });
    else if (triedShort) onGateG3Pass?.();
  }

  const freqResp = useMemo(() => {
    const points = Math.min(4096, Math.max(600, Math.ceil(fSpanMhz * stats.maxDelayNs / 1000) * 16));
    const fGrid = Array.from({ length: points + 1 }, (_, i) => (fMin + fSpanMhz * i / points) * 1e6);
    return computeFreqResponse(taps, fGrid, { normalizeTotalPower: true });
  }, [taps, fSpanMhz, fMin, stats.maxDelayNs]);

  // Sample vs Theory frequency correlation (200 random-phase runs)
  const freqCorr = useMemo(() => {
    if (viewMode !== 'corr') return null;
    const maxDf = Math.min(fSpanMhz * 1e6, Math.max(400e3, stats.bcHalfHz * 5));
    const dfGrid = Array.from({ length: 120 }, (_, i) => (maxDf * i) / 119);
    return computeFreqCorrelation(taps, dfGrid, 200, seed);
  }, [taps, fSpanMhz, stats.bcHalfHz, seed, viewMode]);

  // Time-domain ISI waveform (for M5 demonstration)
  const isiData = useMemo(
    () => ongoingIsi(taps, signalBwKhz * 1e3, txBoostDb),
    [taps, signalBwKhz, txBoostDb],
  );

  // In-band ripple inside [-B_sig/2, +B_sig/2]
  const inBandRipple = useMemo(() => {
    const n = Math.min(4096, Math.max(400, Math.ceil(scene.bandwidthMHz * stats.maxDelayNs / 1000) * 12));
    const band = computeFreqResponse(taps, Array.from({length: n + 1}, (_, i) =>
      (i / n - 0.5) * signalBwKhz * 1e3), {normalizeTotalPower: true});
    const lo = Math.min(...band.magLin);
    const hi = Math.max(...band.magLin);
    return hi < 1e-12 ? '全程相消' : lo < 1e-12 ? '含零点' : (20 * Math.log10(hi / lo)).toFixed(1) + ' dB';
  }, [taps, stats.maxDelayNs, signalBwKhz]);

  const verdict = flatOrSelective(signalBwKhz * 1e3, stats.bcHalfHz);
  const cpStatus = cpCoversDelay(stats.maxDelayNs, scsKhz);

  const loadPreset = (id: PdpPresetId) => {
    if (!reference && !saved) save();
    setPresetId(id);
    loadedRays.current = presetRays(id);
    edit({ rays: loadedRays.current, xM: 0, offsetMHz: 0 });
    setFSpanMhz(5);
    setSelected(1);
    setViewMode('freq');
  };

  function resetEchoExample() {
    const rays = presetRays('two_ray_1us');
    loadedRays.current = rays;
    setPresetId('two_ray_1us');
    setReference({ ...street, rays, bandwidthMHz: 2, xM: 0, offsetMHz: 0 });
    setScsKhz(15);
    setFSpanMhz(5);
    setSelected(1);
    setTxBoostDb(0);
    setViewMode('freq');
    setTrial(null);
  }

  // Interactive Pointer drag on PDP matchsticks (left plot)
  const earliest = Math.min(...rays.filter(r => r.amp > 0).map(r => r.delayNs));
  const originNs = Number.isFinite(earliest) ? earliest : 0;
  const maxTauAxisNs = Math.max(2000, Math.ceil((Math.max(...rays.map(r => r.delayNs)) + 200) / 1000) * 1000);
  const pW = 360;
  const pH = 246;
  const pL = 40;
  const pR = 14;
  const pT = 18;
  const pB = 34;

  const tauToX = (tauNs: number) => pL + (Math.max(0, Math.min(maxTauAxisNs, tauNs)) / maxTauAxisNs) * (pW - pL - pR);
  const pDbToY = (pDb: number) => pT + ((0 - Math.max(-30, Math.min(0, pDb))) / 30) * (pH - pT - pB);

  const updateTapFromPointer = (clientX: number, clientY: number, idx: number, shiftKey: boolean) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * pW;
    const sy = ((clientY - rect.top) / rect.height) * pH;
    const rawTau = ((sx - pL) / (pW - pL - pR)) * maxTauAxisNs;
    const clampedTau = Math.max(0, Math.min(10000, shiftKey ? rawTau : Math.round(rawTau / 10) * 10));
    const rawDb = -((sy - pT) / (pH - pT - pB)) * 30;
    const clampedDb = Math.max(-30, Math.min(0, Math.round(rawDb * 2) / 2));
    patchRay(idx, { delayNs: clampedTau, amp: peakAmp * 10 ** (clampedDb / 20) });
  };

  const fW = 460;
  const fH = 246;
  const fL = 44;
  const fR = 16;
  const fT = 18;
  const fB = 34;

  const twoRayNotchKhz =
    taps.length === 2 && Math.abs(taps[1].tauNs - taps[0].tauNs) > 1
      ? 1e6 / Math.abs(taps[1].tauNs - taps[0].tauNs)
      : null;

  return (
    <MathProse>
    <div id="sandbox-S3" className="sbx probe12">
      <div className="sbx-head">
        <div>
          <div className="sbx-kicker">S3 · 多径脉冲响应 ⇄ 频率选择性衰落合成器 · ↩ 6.2 傅里叶对偶</div>
          <div className="sbx-title">只挪动一份回波，哪些频率会一起消失？</div>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="sbx-badge">抽头 {taps.length} 根 · 种子 #{seed}</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              const rng = createRng(seed + 1);
              edit({seed: seed + 1, rays: rays.map(r => ({...r, phaseDeg: rng.next() * 360}))});
              setPresetId(null);
            }}
          >
            <RefreshCw size={13} /> 随机相位换一组
          </button>
        </div>
      </div>

      <div className="p12-inset">
        {reference && <div className="p12-row">
          <strong>独立算例 · 全章街道仍保留</strong>
          <button type="button" className="btn btn-sm" onClick={() => {setReference(null); setPresetId(null)}}>回到共享街道</button>
          <button type="button" className="btn btn-sm" onClick={() => {if (!saved) save(); update(reference); setReference(null)}}>把算例带到全章</button>
        </div>}
        <ProbeHeader s={scene} />
        <div className="p12-row">
          <button type="button" className="btn btn-sm" onClick={resetEchoExample}>复位独立两径例 · 2 MHz</button>
          {reference && rays.length === 2 && rays[0].amp > 0 && <>
            <button type="button" className="p12-tiny" onClick={() => { setSelected(1); patchRay(1, {amp: rays[0].amp * .5}); }}>
              第二路场幅取第一路一半
            </button>
            <button type="button" className="p12-tiny" onClick={() => { setSelected(1); patchRay(1, {delayNs: 1500}); }}>
              只改第二路到 1500 ns
            </button>
          </>}
        </div>
        <p className="p12-note">在中心、+0.5 和 +1 MHz 之间移动探针。下列预设更换路径并将探针归零，保留带宽。标准时延谱未规定来向和初相，演示用等角分布、零初相。</p>
      </div>
      {/* Preset strip */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '10px 14px', borderBottom: '1px solid var(--c-line)', background: 'var(--c-surface-2)' }}>
        {(Object.keys(PDP_PRESETS) as PdpPresetId[]).map((id) => (
          <button key={id} type="button" className={`btn btn-sm ${presetId === id && rays === loadedRays.current ? 'btn-primary' : ''}`} onClick={() => loadPreset(id)}>
            {PDP_PRESETS[id].label}
          </button>
        ))}
      </div>

      {/* Dual Domain Interactive Canvas */}
      <div className="ch12-s3-grid" style={{ padding: 14, alignItems: 'stretch' }}>
        {/* Left: Draggable PDP Matchsticks */}
        <div className="card" style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="p12-row">
            <span style={{ fontSize: '0.79rem', fontWeight: 700 }}>功率时延谱 · 拖动圆点</span>
            <div className="p12-row">
              <button
                type="button"
                className="btn btn-sm"
                disabled={taps.length >= 128}
                onClick={() => {
                  setSelected(rays.length);
                  setPresetId(null);
                  edit({ rays: rays.concat({
                    id: Math.max(...rays.map(r => r.id)) + 1,
                    delayNs: Math.min(10000, Math.round(originNs + stats.maxDelayNs + 400)),
                    amp: peakAmp * 10 ** (-6 / 20), angleDeg: 180, phaseDeg: 0,
                  }) });
                }}
              >
                <Plus size={12} /> 加回波
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={taps.length <= 1 || (taps.length === 2 && rays[0].direct)}
                onClick={() => {edit({rays: rays.slice(0, -1)}); setPresetId(null)}}
              >
                <Trash2 size={12} /> 删末根
              </button>
            </div>
          </div>

          <svg
            ref={svgRef}
            viewBox={`0 0 ${pW} ${pH}`}
            style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-surface-2)', borderRadius: 8, touchAction: 'none' }}
            onPointerMove={(e) => {
              if (dragIdx !== null) updateTapFromPointer(e.clientX, e.clientY, dragIdx, e.shiftKey);
            }}
            onPointerUp={() => setDragIdx(null)} onPointerCancel={() => setDragIdx(null)}
            onPointerLeave={() => setDragIdx(null)}
            role="img"
            aria-label="可拖拽功率时延谱火柴棒图"
          >
            {/* CP duration overlay bar */}
            <rect
              x={tauToX(originNs)}
              y={pT}
              width={tauToX(originNs + cpStatus.cpUs * 1000) - tauToX(originNs)}
              height={pH - pT - pB}
              fill={cpStatus.covers ? 'var(--c-ok)' : 'var(--c-warn)'}
              fillOpacity="0.11"
            />
            <text
              x={pW - pR - 2}
              y={pT - 7}
              textAnchor="end"
              fontSize="9"
              fontFamily="var(--font-mono)"
              fill={cpStatus.covers ? 'var(--c-ok)' : 'var(--c-warn)'}
            >
              CP ({scsKhz} kHz) = {cpStatus.cpUs.toFixed(2)} μs
            </text>

            {/* Horizontal dB grid */}
            {[0, -10, -20, -30].map((db) => {
              const y = pDbToY(db);
              return (
                <g key={db}>
                  <line x1={pL} y1={y} x2={pW - pR} y2={y} stroke="var(--c-line)" strokeDasharray="3 4" />
                  <text x={pL - 6} y={y + 3} textAnchor="end" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">{db}</text>
                </g>
              );
            })}

            {/* Time ticks */}
            {[0, 0.25, 0.5, 0.75, 1].map((fr) => {
              const tNs = fr * maxTauAxisNs;
              const x = tauToX(tNs);
              return (
                <g key={fr}>
                  <line x1={x} y1={pT} x2={x} y2={pH - pB} stroke="var(--c-line)" strokeOpacity="0.5" />
                  <text x={x} y={pH - 12} textAnchor="middle" fontSize="9" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">
                    {tNs >= 1000 ? `${(tNs / 1000).toFixed(1)}μ` : `${tNs.toFixed(0)}n`}
                  </text>
                </g>
              );
            })}

            {/* Matchstick stems */}
            {taps.map((t, i) => {
              const x = tauToX(t.tauNs);
              const y = pDbToY(t.pDb);
              const yBase = pH - pB;
              return (
                <g key={i}>
                  <line x1={x} y1={yBase} x2={x} y2={y} stroke="var(--c-geom)" strokeWidth="2.4" />
                  <circle
                    cx={x}
                    cy={y}
                    r={dragIdx === i ? 7 : 5.5}
                    fill={index === i ? 'var(--c-beam)' : 'var(--c-geom)'}
                    stroke="var(--c-surface)"
                    strokeWidth="1.6"
                    style={{ cursor: 'grab' }}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setDragIdx(i); setSelected(i);
                    }}
                  />
                </g>
              );
            })}

            <text x={pL + (pW - pL - pR) / 2} y={pH - 1} textAnchor="middle" fontSize="9.5" fill="var(--c-ink-3)">
              相对时延 τ (ns / μs) · 按住拖动抽头
            </text>
          </svg>

          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', fontSize: '0.74rem' }}>
            <label className="p12-row">
              选中路径
              <select value={index} onChange={e => setSelected(+e.target.value)}>
                {rays.map((r, i) => <option key={r.id} value={i}>第 {i + 1} 路</option>)}
              </select>
            </label>
            <label className="p12-range">时延 <b>{tap.delayNs.toFixed(0)} ns</b>
              <input type="range" min={0} max={10000} step={10} value={tap.delayNs}
                onChange={e => patchRay(index, { delayNs: +e.target.value })} />
            </label>
            <label className="p12-range">相对于最强径 <b>{dbText((tap.amp / peakAmp) ** 2)}</b>
              <input type="range" min={-30} max={0} step={0.5} value={Math.max(-30, taps[index].pDb)}
                onChange={e => patchRay(index, { amp: peakAmp * 10 ** (+e.target.value / 20) })} />
            </label>
            <span>OFDM 子载波间隔</span>
            {([15, 30, 60, 120] as const).map((s) => (
              <button key={s} type="button" className={`btn btn-sm ${scsKhz === s ? 'btn-primary' : ''}`} onClick={() => tryCp(s)}>
                {s} kHz
              </button>
            ))}
          </div>
          <div className="p12-note">阴影从最早一路起算。{cpStatus.covers ? '前缀还剩 ' : '末路超出前缀 '}{Math.abs(cpStatus.marginUs).toFixed(3)} μs。 切到“时域 ISI”，先选 120 kHz，再试 60 kHz。</div>
        </div>

        {/* Center Fourier Duality Glyph */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, color: 'var(--c-phase)' }}>
          <ArrowLeftRight size={20} />
          <span style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', fontWeight: 700, writingMode: 'horizontal-tb' }}>傅里叶</span>
        </div>

        {/* Right: Frequency Response / Freq Correlation / ISI Time View */}
        <div className="card" style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <span style={{ fontSize: '0.79rem', fontWeight: 700 }}>
              {viewMode === 'freq' ? '频率域：|H(f)| 响应与信号带宽条带' : viewMode === 'corr' ? '频率相关函数 ρ(Δf)（200 次随机相位平均 vs 理论）' : '时域码间干扰（ISI）波形验证（反证 M5）'}
            </span>
            <div className="p12-row">
              <button type="button" className={`btn btn-sm ${viewMode === 'freq' ? 'btn-primary' : ''}`} onClick={() => setViewMode('freq')}>
                |H(f)| 频响
              </button>
              <button type="button" className={`btn btn-sm ${viewMode === 'corr' ? 'btn-primary' : ''}`} onClick={() => setViewMode('corr')}>
                200次相关函数
              </button>
              <button type="button" className={`btn btn-sm ${viewMode === 'isi' ? 'btn-primary' : ''}`} onClick={() => setViewMode('isi')}>
                时域 ISI
              </button>
            </div>
          </div>

          <div className="p12-row">
            {[0, 0.5, 1].map(f => <button type="button" key={f} className={'chip-btn' + (offsetMHz === f ? ' active' : '')}
              onClick={() => { edit({offsetMHz: f}); setViewMode('freq'); setFSpanMhz(Math.max(fSpanMhz, 3)); }}>
              {f ? '+' + f + ' MHz' : '中心'}
            </button>)}
            <b>{dbText(probe.power)}</b>
          </div>
          {viewMode === 'freq' && (
            <svg viewBox={`0 0 ${fW} ${fH}`} style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-surface-2)', borderRadius: 8 }} role="img" aria-label="频率响应曲线">
              {/* Signal bandwidth around the carrier, independent of frequency probe. */}
              {(() => {
                const edge = (f: number) => fL + Math.min(1, Math.max(0, (f - fMin) / fSpanMhz)) * (fW - fL - fR);
                const left = edge(-scene.bandwidthMHz / 2);
                const bandW = edge(scene.bandwidthMHz / 2) - left;
                return (
                  <g>
                    <rect x={left} y={fT} width={bandW} height={fH - fT - fB} fill="var(--c-phase)" fillOpacity="0.14" stroke="var(--c-phase)" strokeOpacity="0.5" strokeDasharray="3 3" />
                    <text x={(fW + fL - fR) / 2} y={fT + 12} textAnchor="middle" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-phase)">
                      信号带宽 B = {signalBwKhz >= 1000 ? `${(signalBwKhz / 1000).toFixed(1)} MHz` : `${signalBwKhz.toFixed(0)} kHz`}
                    </text>
                  </g>
                );
              })()}

              {/* Y grid (+10 to -30 dB) */}
              {[10, 0, -10, -20, -30].map((db) => {
                const y = fT + ((10 - db) / 40) * (fH - fT - fB);
                return (
                  <g key={db}>
                    <line x1={fL} y1={y} x2={fW - fR} y2={y} stroke="var(--c-line)" strokeDasharray="3 4" />
                    <text x={fL - 6} y={y + 3} textAnchor="end" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">{db}</text>
                  </g>
                );
              })}

              {/* |H(f)| curve */}
              <path
                d={freqResp.fHz
                  .map((f, i) => {
                    const x = fL + ((f / 1e6 - fMin) / fSpanMhz) * (fW - fL - fR);
                    const v = Math.max(-30, Math.min(10, freqResp.magDb[i]));
                    const y = fT + ((10 - v) / 40) * (fH - fT - fB);
                    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="var(--c-beam)"
                strokeWidth="1.8"
              />

              <line x1={fL + (offsetMHz-fMin)/fSpanMhz*(fW-fL-fR)} x2={fL + (offsetMHz-fMin)/fSpanMhz*(fW-fL-fR)}
                y1={fT} y2={fH-fB} stroke="var(--c-geom)" strokeDasharray="4 3" />
              <circle cx={fL + (offsetMHz-fMin)/fSpanMhz*(fW-fL-fR)} cy={fT + (10 - Math.max(-30, Math.min(10, 10*Math.log10(probe.power)))) / 40 * (fH - fT - fB)}
                r={4} fill="var(--c-geom)" />
              {[-0.5, -0.25, 0, 0.25, 0.5].map((fr) => (
                <text key={fr} x={fL + (fr + 0.5) * (fW - fL - fR)} y={fH - 12} textAnchor="middle" fontSize="9" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">
                  {((fr+0.5)*fSpanMhz+fMin).toFixed(2)}
                </text>
              ))}
              <text x={fL + (fW - fL - fR) / 2} y={fH - 1} textAnchor="middle" fontSize="9.5" fill="var(--c-ink-3)">
                相对频率 Δf (MHz) · 视窗内采样平均功率 = {freqResp.avgPowerLin.toFixed(2)}
              </text>
            </svg>
          )}

          {viewMode === 'freq' && <label className="p12-range">探针频偏 <b>{offsetMHz.toFixed(3)} MHz</b>
            <input type="range" min={fMin} max={fMax} step="any" value={offsetMHz} onChange={e => edit({offsetMHz: +e.target.value})} />
            <small>橙点是探针。纵轴 −30 至 +10 dB，0 dB 对应各路功率之和。{Math.abs(offsetMHz) > scene.bandwidthMHz/2 && ' 当前探针已超出信号带宽。'}</small>
          </label>}
          {viewMode === 'corr' && freqCorr && (
            <svg viewBox={`0 0 ${fW} ${fH}`} style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-surface-2)', borderRadius: 8 }} role="img" aria-label="频率相关函数样本与理论对比">
              {[1, 0.9, 0.5, 0].map((v) => {
                const y = fT + (1 - v) * (fH - fT - fB);
                return (
                  <g key={v}>
                    <line x1={fL} y1={y} x2={fW - fR} y2={y} stroke={v === 0.5 ? 'var(--c-geom)' : 'var(--c-line)'} strokeDasharray="3 4" />
                    <text x={fL - 6} y={y + 3} textAnchor="end" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">{v}</text>
                  </g>
                );
              })}
              <path
                d={freqCorr.sampleCorr
                  .map((c, i) => {
                    const x = fL + (i / (freqCorr.sampleCorr.length - 1)) * (fW - fL - fR);
                    const y = fT + (1 - Math.max(0, Math.min(1, c))) * (fH - fT - fB);
                    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="var(--c-beam)"
                strokeWidth="2.2"
              />
              <path
                d={freqCorr.theoryCorr
                  .map((c, i) => {
                    const x = fL + (i / (freqCorr.theoryCorr.length - 1)) * (fW - fL - fR);
                    const y = fT + (1 - Math.max(0, Math.min(1, c))) * (fH - fT - fB);
                    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="var(--c-ink)"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
              <text x={fW - fR - 6} y={fT + 14} textAnchor="end" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-ink-2)">
                相关降至 0.5　样本 {freqCorr.sampleCorr.some(v => v <= 0.5) ? (freqCorr.bcHalfSampleHz / 1e3).toFixed(0) + ' kHz' : '窗口内未达'} · 理论 {freqCorr.theoryCorr.some(v => v <= 0.5) ? (freqCorr.bcHalfTheoryHz / 1e3).toFixed(0) + ' kHz' : '窗口内未达'}
              </text>
            </svg>
          )}

          {viewMode === 'isi' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <svg viewBox={`0 0 ${fW} 200`} style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-surface-2)', borderRadius: 8 }} role="img" aria-label="码间干扰时域波形">
                <line x1={fL} y1="100" x2={fW - fR} y2="100" stroke="var(--c-line)" />
                {/* TX ideal symbols */}
                <path
                  d={isiData.tUs
                    .map((t, i) => {
                      const x = fL + (t / (isiData.tUs[isiData.tUs.length - 1] || 1)) * (fW - fL - fR);
                      const maxAmp = Math.max(1.2, isiData.peak);
                      const y = 100 - (isiData.txWave[i] / maxAmp) * 72;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="var(--c-ink-3)"
                  strokeWidth="1.3"
                  strokeDasharray="4 3"
                />
                {/* RX distorted waveform */}
                <path
                  d={isiData.tUs
                    .map((t, i) => {
                      const x = fL + (t / (isiData.tUs[isiData.tUs.length - 1] || 1)) * (fW - fL - fR);
                      const maxAmp = Math.max(1.2, isiData.peak);
                      const y = 100 - (isiData.rxWave[i] / maxAmp) * 72;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="var(--c-warn)"
                  strokeWidth="2"
                />
                <text x={fW - fR - 6} y="20" textAnchor="end" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-warn)">
                  符号周期 {isiData.symbolUs.toFixed(2)} μs · 早晚径功率比 {isiData.sirDb >= 60 ? '≥60' : isiData.sirDb.toFixed(1)} dB
                </text>
              </svg>
              <div className="p12-note">
                上图截取连续 BPSK 信号的 8 个符号，未加前缀。虚线为发送，实线为接收同相分量，纵轴随功率缩放。以带宽估算符号速率，按半个符号划分早、晚径功率。OFDM 的前缀另看阴影，只隔离上一符号的回波，仍需均衡。
                <br /><strong>{!isWide ? '先增大信号带宽，使其超过相干带宽。' : !triedShort ? '先选 120 kHz，记录一次前缀不够的情况。' :
                  cpStatus.covers ? '这组前缀足够长。' : '前缀太短，试着减小子载波间隔。'}</strong>
              </div>
              <label style={{ fontSize: '0.74rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>发射功率增益测试（验证 M5：加大功率能消除码间干扰吗？）</span>
                  <strong style={{ fontFamily: 'var(--font-mono)' }}>+{txBoostDb} dB</strong>
                </div>
                <input type="range" min={0} max={20} step={1} value={txBoostDb} onChange={(e) => setTxBoostDb(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
            </div>
          )}

          {/* Bandwidth & Span Sliders */}
          <div className="p12-split">
            <label style={{ fontSize: '0.76rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span>信号带宽</span>
                <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--c-phase)', whiteSpace: 'nowrap', flexShrink: 0 }}>
                  {signalBwKhz >= 1000 ? `${(signalBwKhz / 1000).toFixed(2)} MHz` : `${signalBwKhz.toFixed(0)} kHz`}
                </strong>
              </div>
              <input
                type="range"
                min={Math.log10(10)}
                max={Math.log10(Math.max(400000,signalBwKhz))}
                step={0.02}
                value={Math.log10(signalBwKhz)}
                onChange={e => edit({bandwidthMHz: Math.round(10 ** (+e.target.value)) / 1000})}
                style={{ width: '100%' }}
              />
            </label>

            <label style={{ fontSize: '0.76rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>频率视窗跨度</span>
                <strong style={{ fontFamily: 'var(--font-mono)' }}>{fSpanMhz} MHz</strong>
              </div>
              <input type="range" min={1} max={30} step={1} value={fSpanMhz} onChange={(e) => setFSpanMhz(Number(e.target.value))} style={{ width: '100%' }} />
            </label>
          </div>
        </div>
      </div>

      {/* Estimate bandwidth separately from the sampled correlation crossing. */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: 8,
          padding: '10px 14px 14px',
          borderTop: '1px solid var(--c-line)',
          background: 'var(--c-surface-2)',
        }}
      >
        <div className="card" style={{ padding: '7px 10px' }}>
          <div style={{ fontSize: '0.68rem', color: 'var(--c-ink-3)' }}>平均 / RMS 时延扩展</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.88rem' }}>
            {stats.meanDelayNs.toFixed(1)} / {stats.rmsDelayNs.toFixed(1)} ns
          </div>
        </div>
        <div className="card" style={{ padding: '7px 10px' }}>
          <div style={{ fontSize: '0.68rem', color: 'var(--c-ink-3)' }}>相干带宽经验值 B_c ≈ 1/(5σ_τ)</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.88rem', color: 'var(--c-beam)' }}>
            {Number.isFinite(stats.bcHalfHz) ? (stats.bcHalfHz >= 1e6 ? `${(stats.bcHalfHz / 1e6).toFixed(2)} MHz` : `${(stats.bcHalfHz / 1e3).toFixed(1)} kHz`) : '∞'}
          </div>
          <div style={{ fontSize: '0.66rem', color: 'var(--c-ink-3)', fontFamily: 'var(--font-mono)' }}>
            更严格的估计 1/(50σ_τ)　{Number.isFinite(stats.bc09Hz) ? `${(stats.bc09Hz / 1e3).toFixed(1)} kHz` : '∞'}
          </div>
        </div>
        <div className="card" style={{ padding: '7px 10px' }}>
          <div style={{ fontSize: '0.68rem', color: 'var(--c-ink-3)' }}>B_信号 / B_c 与衰落判定</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.88rem', color: verdict.regime === 'selective' ? 'var(--c-warn)' : 'var(--c-ok)' }}>
            {verdict.ratio.toFixed(2)} · {verdict.label}
          </div>
          <div style={{ fontSize: '0.66rem', color: 'var(--c-ink-3)' }}>带内采样起伏 {inBandRipple}{twoRayNotchKhz ? ` · 缺口间隔 ${(twoRayNotchKhz / 1e3).toFixed(2)} MHz` : ''}</div>
        </div>
        <div className="card" style={{ padding: '7px 10px' }}>
          <div style={{ fontSize: '0.68rem', color: 'var(--c-ink-3)' }}>循环前缀校验 ({scsKhz} kHz)</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.88rem', color: cpStatus.covers ? 'var(--c-ok)' : 'var(--c-warn)' }}>
            {cpStatus.cpUs.toFixed(2)} μs {cpStatus.covers ? '≥' : '<'} {(stats.maxDelayNs / 1000).toFixed(2)} μs
          </div>
          <div style={{ fontSize: '0.66rem', color: 'var(--c-ink-3)' }}>
            {cpStatus.covers ? `理想同步下前缀够长（容差 ${cpStatus.maxPathDiffM.toFixed(0)} m）` : '前缀不足，可能出现码间干扰'}
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
