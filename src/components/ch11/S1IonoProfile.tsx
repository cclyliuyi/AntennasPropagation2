import { memo, useMemo, useState } from 'react';
import {
  ChapmanLayerParams,
  IonoLayerId,
  SeasonId,
  buildDiurnalLayers,
  chapmanLayerNe,
  computeVtec,
  extractCriticalFreqs,
  plasmaFreqMhz,
  profileNe,
} from '../../kernel/propIono/index.ts';
import { MathProse } from '../RichText.tsx';

export interface S1ProfileState {
  driveMode: 'diurnal' | 'manual';
  localTimeH: number;
  latDeg: number;
  season: SeasonId;
  activity: number;
  f2NightHold: boolean;
  manualChiDeg: number;
  layerToggles: Record<IonoLayerId, boolean>;
  manualLayers: ChapmanLayerParams[];
}

interface S1IonoProfileProps {
  state: S1ProfileState;
  onChange: (next: S1ProfileState) => void;
  highlightedLayer?: IonoLayerId | null;
  onHighlightLayer?: (id: IonoLayerId | null) => void;
}

const LAYER_COLORS: Record<IonoLayerId, string> = {
  D: 'var(--c-warn)',
  E: 'var(--c-geom)',
  F1: 'var(--c-phase)',
  F2: 'var(--c-beam)',
};

export function resolveEffectiveLayers(s: S1ProfileState): {
  layers: ChapmanLayerParams[];
  chiDeg: number;
} {
  if (s.driveMode === 'diurnal') {
    const res = buildDiurnalLayers({
      localTimeH: s.localTimeH,
      latDeg: s.latDeg,
      season: s.season,
      activity: s.activity,
      f2NightHold: s.f2NightHold,
      layerToggles: s.layerToggles,
    });
    return { layers: res.layers, chiDeg: res.chiDeg };
  }
  const layers = s.manualLayers.map((l) => ({ ...l, enabled: s.layerToggles[l.id] }));
  return { layers, chiDeg: s.manualChiDeg };
}

export const S1IonoProfile = memo(function S1IonoProfile({
  state,
  onChange,
  highlightedLayer = null,
  onHighlightLayer,
}: S1IonoProfileProps) {
  const [xAxisMode, setXAxisMode] = useState<'ne' | 'fp'>('ne');

  const resolved = useMemo(() => resolveEffectiveLayers(state), [state]);
  const chiForEval = state.driveMode === 'diurnal' ? 0 : resolved.chiDeg;

  const summary = useMemo(() => {
    const crits = extractCriticalFreqs(resolved.layers, chiForEval);
    const vtec = computeVtec(resolved.layers, chiForEval, 1500);
    return { crits, vtec };
  }, [resolved, chiForEval]);

  // Sample altitude grid 50..600 km
  const profileCurves = useMemo(() => {
    const heights: number[] = [];
    for (let h = 50; h <= 600; h += 5) heights.push(h);

    const mapY = (h: number) => 332 - ((h - 50) / 550) * 304;
    const mapX = (ne: number) => {
      if (xAxisMode === 'ne') {
        const lg = Math.log10(Math.max(1e8, ne));
        const norm = Math.max(0, Math.min(1, (lg - 8) / 5)); // 10^8 .. 10^13
        return 54 + norm * 370;
      }
      const fp = plasmaFreqMhz(ne);
      const norm = Math.max(0, Math.min(1, fp / 15)); // 0 .. 15 MHz
      return 54 + norm * 370;
    };

    const totalPts = heights.map((h) => {
      const ne = profileNe(resolved.layers, h, chiForEval);
      return `${mapX(ne).toFixed(1)},${mapY(h).toFixed(1)}`;
    });

    const perLayer = resolved.layers.map((layer) => {
      if (!layer.enabled || layer.Nm <= 0) {
        return { id: layer.id, path: '', peakH: layer.hm, peakNe: 0 };
      }
      const pts = heights.map((h) => {
        const ne = chapmanLayerNe(h, layer, chiForEval);
        return `${mapX(ne).toFixed(1)},${mapY(h).toFixed(1)}`;
      });
      return {
        id: layer.id,
        path: `M${pts.join(' L')}`,
        peakH: layer.hm,
        peakNe: chapmanLayerNe(layer.hm, layer, chiForEval),
      };
    });

    return {
      totalPath: `M${totalPts.join(' L')}`,
      perLayer,
      mapY,
    };
  }, [resolved, chiForEval, xAxisMode]);

  const updateManualLayer = (id: IonoLayerId, patch: Partial<ChapmanLayerParams>) => {
    onChange({
      ...state,
      driveMode: 'manual',
      manualLayers: state.manualLayers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    });
  };

  return (
    <MathProse>
    <div className="sbx" id="sandbox-S1">
      <div className="sbx-h">
        <span className="tag-badge">S1 · 电离层剖面生成器</span>
        <span className="tag-badge warn">示意模型 · 模型剖面</span>
        <span style={{ flex: 1 }} />
        <div className="seg">
          <button
            type="button"
            aria-pressed={xAxisMode === 'ne'}
            onClick={() => setXAxisMode('ne')}
          >
            电子密度 N_e（对数）
          </button>
          <button
            type="button"
            aria-pressed={xAxisMode === 'fp'}
            onClick={() => setXAxisMode('fp')}
          >
            等离子体频率 f_p（线性）
          </button>
        </div>
      </div>

      <div className="ch11-s1-grid" style={{ padding: 14 }}>
        {/* Left: Altitude Profile SVG */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <svg viewBox="0 0 460 364" style={{ width: '100%', height: 'auto', background: 'var(--c-sunk)', borderRadius: 8, border: '1px solid var(--c-rule)' }} role="img" aria-label="电离层电子密度与等离子体频率高度剖面">
            {/* Altitude layer shading bands */}
            <rect x={54} y={profileCurves.mapY(90)} width={370} height={profileCurves.mapY(60) - profileCurves.mapY(90)} fill="var(--c-warn)" fillOpacity={highlightedLayer === 'D' ? 0.22 : 0.08} />
            <rect x={54} y={profileCurves.mapY(140)} width={370} height={profileCurves.mapY(90) - profileCurves.mapY(140)} fill="var(--c-geom)" fillOpacity={highlightedLayer === 'E' ? 0.22 : 0.07} />
            <rect x={54} y={profileCurves.mapY(210)} width={370} height={profileCurves.mapY(140) - profileCurves.mapY(210)} fill="var(--c-phase)" fillOpacity={highlightedLayer === 'F1' ? 0.22 : 0.06} />
            <rect x={54} y={profileCurves.mapY(500)} width={370} height={profileCurves.mapY(210) - profileCurves.mapY(500)} fill="var(--c-beam)" fillOpacity={highlightedLayer === 'F2' ? 0.20 : 0.07} />

            {/* Horizontal grid lines */}
            {[100, 200, 300, 400, 500, 600].map((h) => {
              const y = profileCurves.mapY(h);
              return (
                <g key={h}>
                  <line x1={54} y1={y} x2={424} y2={y} stroke="var(--c-rule)" strokeDasharray="3 3" />
                  <text x={48} y={y + 3.5} textAnchor="end" fontSize={10.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                    {h}
                  </text>
                </g>
              );
            })}

            {/* Vertical grid lines */}
            {xAxisMode === 'ne'
              ? [8, 9, 10, 11, 12, 13].map((p) => {
                  const x = 54 + ((p - 8) / 5) * 370;
                  return (
                    <g key={p}>
                      <line x1={x} y1={28} x2={x} y2={332} stroke="var(--c-rule)" />
                      <text x={x} y={348} textAnchor="middle" fontSize={10.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                        10^{p}
                      </text>
                    </g>
                  );
                })
              : [0, 3, 6, 9, 12, 15].map((f) => {
                  const x = 54 + (f / 15) * 370;
                  return (
                    <g key={f}>
                      <line x1={x} y1={28} x2={x} y2={332} stroke="var(--c-rule)" />
                      <text x={x} y={348} textAnchor="middle" fontSize={10.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                        {f}
                      </text>
                    </g>
                  );
                })}

            {/* Individual layer thin curves */}
            {profileCurves.perLayer.map((item) =>
              item.path ? (
                <path
                  key={item.id}
                  d={item.path}
                  fill="none"
                  stroke={LAYER_COLORS[item.id]}
                  strokeWidth={highlightedLayer === item.id ? 2.4 : 1.25}
                  strokeDasharray="4 3"
                  strokeOpacity={0.85}
                />
              ) : null,
            )}

            {/* Total superposed profile thick curve */}
            <path d={profileCurves.totalPath} fill="none" stroke="var(--c-ink)" strokeWidth={2.5} />

            {/* Peak height callout line */}
            {summary.vtec.peakNe > 0 && (
              <g>
                <line
                  x1={54}
                  y1={profileCurves.mapY(summary.vtec.peakHeightKm)}
                  x2={424}
                  y2={profileCurves.mapY(summary.vtec.peakHeightKm)}
                  stroke="var(--c-beam)"
                  strokeWidth={1.1}
                  strokeDasharray="6 3"
                />
                <text
                  x={420}
                  y={profileCurves.mapY(summary.vtec.peakHeightKm) - 5}
                  textAnchor="end"
                  fontSize={10.5}
                  fill="var(--c-beam)"
                  fontFamily="var(--f-mono)"
                >
                  总峰 h_m = {summary.vtec.peakHeightKm.toFixed(0)} km (f_o = {summary.crits.foMax.toFixed(2)} MHz)
                </text>
              </g>
            )}

            {/* Layer labels on right margin */}
            {[
              { id: 'D' as const, h: 78, txt: 'D 层' },
              { id: 'E' as const, h: 115, txt: 'E 层' },
              { id: 'F1' as const, h: 178, txt: 'F1 层' },
              { id: 'F2' as const, h: 330, txt: 'F2 层' },
            ].map((lb) => (
              <text
                key={lb.id}
                x={430}
                y={profileCurves.mapY(lb.h) + 4}
                fontSize={11}
                fontWeight={600}
                fill={state.layerToggles[lb.id] ? LAYER_COLORS[lb.id] : 'var(--c-ink3)'}
                style={{ cursor: 'pointer' }}
                onClick={() => onHighlightLayer?.(highlightedLayer === lb.id ? null : lb.id)}
              >
                {lb.txt}
              </text>
            ))}

            {/* Axis titles */}
            <text x={14} y={180} fontSize={11} fill="var(--c-ink2)" transform="rotate(-90 14 180)" textAnchor="middle">
              高度 h (km)
            </text>
            <text x={240} y={361} fontSize={11} fill="var(--c-ink2)" textAnchor="middle">
              {xAxisMode === 'ne' ? '电子密度 N_e (m⁻³，对数轴)' : '等离子体频率 f_p (MHz，线性轴)'}
            </text>
          </svg>

          {/* Readouts bar */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
            <div className="readout-box">
              <span className="rl">f_oF_2（模型剖面）</span>
              <strong className="num" style={{ color: 'var(--c-beam)' }}>{summary.crits.foF2.toFixed(2)} MHz</strong>
            </div>
            <div className="readout-box">
              <span className="rl">VTEC（总电子含量）</span>
              <strong className="num">{summary.vtec.totalTecu.toFixed(2)} TECU</strong>
            </div>
            <div className="readout-box">
              <span className="rl">峰下 / 峰上分配</span>
              <strong className="num" style={{ fontSize: 12 }}>
                {summary.vtec.belowPeakTecu.toFixed(1)} / {summary.vtec.abovePeakTecu.toFixed(1)}
              </strong>
            </div>
            <div className="readout-box">
              <span className="rl">太阳天顶角 χ</span>
              <strong className="num">{resolved.chiDeg.toFixed(1)}°</strong>
            </div>
          </div>
        </div>

        {/* Right: Driver & Layer Parameter Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Drive mode & A1 F2 night hold switch */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div className="seg">
              <button
                type="button"
                aria-pressed={state.driveMode === 'diurnal'}
                onClick={() => onChange({ ...state, driveMode: 'diurnal' })}
              >
                示意昼夜驱动
              </button>
              <button
                type="button"
                aria-pressed={state.driveMode === 'manual'}
                onClick={() => onChange({ ...state, driveMode: 'manual' })}
              >
                手动层参数
              </button>
            </div>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={state.f2NightHold}
                onChange={(e) => onChange({ ...state, f2NightHold: e.target.checked })}
              />
              <span>F2 夜间保持（A1 对照）</span>
            </label>
          </div>

          {state.driveMode === 'diurnal' ? (
            <div style={{ display: 'grid', gap: 8, padding: 10, background: 'var(--c-sunk)', borderRadius: 8 }}>
              <label className="sl">
                <span className="lb">
                  <span>地方时（全章联动 · 示意）</span>
                  <b className="num">{state.localTimeH.toFixed(1)} h</b>
                </span>
                <input
                  type="range"
                  min={0}
                  max={24}
                  step={0.5}
                  value={state.localTimeH}
                  onChange={(e) => onChange({ ...state, localTimeH: parseFloat(e.target.value) })}
                />
              </label>
              <label className="sl">
                <span className="lb">
                  <span>太阳活动水平（示意：F2 ×0.4–2.0）</span>
                  <b className="num">{state.activity <= 0.3 ? '低年' : state.activity >= 0.7 ? '高年' : '中常'} ({state.activity.toFixed(2)})</b>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={state.activity}
                  onChange={(e) => onChange({ ...state, activity: parseFloat(e.target.value) })}
                />
              </label>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <label className="sl" style={{ flex: 1, minWidth: 130 }}>
                  <span className="lb">
                    <span>纬度</span>
                    <b className="num">{state.latDeg}°</b>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={70}
                    step={5}
                    value={state.latDeg}
                    onChange={(e) => onChange({ ...state, latDeg: parseFloat(e.target.value) })}
                  />
                </label>
                <div className="seg">
                  {(
                    [
                      ['equinox', '春秋分'],
                      ['summer', '夏至'],
                      ['winter', '冬至'],
                    ] as Array<[SeasonId, string]>
                  ).map(([k, lb]) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={state.season === k}
                      onClick={() => onChange({ ...state, season: k })}
                    >
                      {lb}
                    </button>
                  ))}
                </div>
              </div>
              {!state.f2NightHold && resolved.chiDeg >= 89.5 && (
                <div style={{ fontSize: 12, color: 'var(--c-warn)', background: 'var(--c-panel)', padding: '6px 8px', borderRadius: 6, border: '1px solid var(--c-warn)' }}>
                  A1 对照：关闭“F2 夜间保持”后，纯查普曼 F2 层在夜间完全消失——实际高层空气稀薄复合极慢，F2 层靠存货撑过整夜。
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 8, padding: 10, background: 'var(--c-sunk)', borderRadius: 8 }}>
              <label className="sl">
                <span className="lb">
                  <span>手动太阳天顶角 χ（检验 D1-s5）</span>
                  <b className="num">{state.manualChiDeg}°</b>
                </span>
                <input
                  type="range"
                  min={0}
                  max={80}
                  step={5}
                  value={state.manualChiDeg}
                  onChange={(e) => onChange({ ...state, manualChiDeg: parseFloat(e.target.value) })}
                />
              </label>
              {(() => {
                const f2 = state.manualLayers.find((l) => l.id === 'F2')!;
                return (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <label className="sl">
                      <span className="lb"><span>F2 N_m (×10¹¹)</span><b className="num">{(f2.Nm / 1e11).toFixed(1)}</b></span>
                      <input type="range" min={1} max={30} step={0.5} value={f2.Nm / 1e11} onChange={(e) => updateManualLayer('F2', { Nm: parseFloat(e.target.value) * 1e11 })} />
                    </label>
                    <label className="sl">
                      <span className="lb"><span>F2 h_m / H</span><b className="num">{f2.hm} / {f2.H} km</b></span>
                      <input type="range" min={220} max={450} step={10} value={f2.hm} onChange={(e) => updateManualLayer('F2', { hm: parseFloat(e.target.value) })} />
                    </label>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Layer switches + quick presets */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <div className="row" style={{ gap: 6 }}>
              {(['D', 'E', 'F1', 'F2'] as IonoLayerId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`ibtn sm${state.layerToggles[id] ? ' pri' : ''}`}
                  onClick={() =>
                    onChange({
                      ...state,
                      layerToggles: { ...state.layerToggles, [id]: !state.layerToggles[id] },
                    })
                  }
                >
                  {id} 层 {state.layerToggles[id] ? '开' : '关'}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="ibtn sm ghost"
              onClick={() =>
                onChange({
                  ...state,
                  driveMode: 'manual',
                  manualChiDeg: 0,
                  layerToggles: { D: false, E: false, F1: false, F2: true },
                })
              }
            >
              仅开单层 F2 (G-03)
            </button>
          </div>

          {/* Per-layer live table */}
          <div style={{ fontSize: 12, border: '1px solid var(--c-rule)', borderRadius: 8, overflow: 'hidden' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '44px 1fr 78px 72px', background: 'var(--c-sunk)', padding: '5px 8px', fontWeight: 600, color: 'var(--c-ink2)' }}>
              <span>层</span><span>峰值 N_m (m⁻³)</span><span>峰高 h_m</span><span>临界 f_o</span>
            </div>
            {resolved.layers.map((l) => {
              const effNe = l.enabled ? chapmanLayerNe(l.hm, l, chiForEval) : 0;
              return (
                <div
                  key={l.id}
                  onMouseEnter={() => onHighlightLayer?.(l.id)}
                  onMouseLeave={() => onHighlightLayer?.(null)}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '44px 1fr 78px 72px',
                    padding: '5px 8px',
                    borderTop: '1px solid var(--c-rule)',
                    opacity: l.enabled && effNe > 0 ? 1 : 0.45,
                    background: highlightedLayer === l.id ? 'var(--c-visible)' : 'transparent',
                  }}
                >
                  <strong style={{ color: LAYER_COLORS[l.id] }}>{l.id}</strong>
                  <span className="num">{effNe > 0 ? effNe.toExponential(2) : '0'}</span>
                  <span className="num">{l.hm.toFixed(0)} km</span>
                  <span className="num">{effNe > 0 ? `${plasmaFreqMhz(effNe).toFixed(2)} MHz` : '—'}</span>
                </div>
              );
            })}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--c-ink3)', lineHeight: '18px' }}>
            注：此处为教学用查普曼叠加剖面与示意昼夜规律；真实电离层状态须查询实时数字测高仪、IRI 或 ITU-R P.1239 / P.533。
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
});
