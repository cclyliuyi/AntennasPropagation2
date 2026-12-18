import { memo, useMemo, useState } from 'react';
import {
  chapmanPeak,
  computeVtec,
  plasmaFreqMhz,
  SINGLE_F2_LAYER,
  type ChapmanLayerParams,
  type IonoLayerId,
  type SeasonId,
} from '../../kernel/propIono/index.ts';
import { freezeForEditing, resolveEffectiveLayers, type S1ProfileState } from './profile.ts';
import { layerColors, limits, ProfileChart } from './ProfileChart.tsx';
import './profile.css';

export { resolveEffectiveLayers, type S1ProfileState } from './profile.ts';

interface S1IonoProfileProps {
  state: S1ProfileState;
  onChange: (next: S1ProfileState) => void;
  highlightedLayer?: IonoLayerId | null;
  onHighlightLayer?: (id: IonoLayerId | null) => void;
}

function Control({ title, value, reading, min, max, step = 1, onChange, disabled }: {
  title: string; value: number; reading: string; min: number; max: number; step?: number;
  onChange: (v: number) => void; disabled?: boolean;
}) {
  return <label className="sl">
    <span className="lb"><span>{title}</span><b className="num">{reading}</b></span>
    <input type="range" min={min} max={max} step={step} value={value} aria-label={title}
      aria-valuetext={reading} disabled={disabled} onChange={e => onChange(+e.target.value)} />
  </label>;
}

const seasons: [SeasonId, string][] = [['equinox','春秋分'],['summer','夏至'],['winter','冬至']];

export const S1IonoProfile = memo(function S1IonoProfile({
  state, onChange, highlightedLayer = null, onHighlightLayer,
}: S1IonoProfileProps) {
  const [selected, selectLayer] = useState<IonoLayerId>('F2');
  const { layers, chiDeg, solarChiDeg } = useMemo(() => resolveEffectiveLayers(state), [state]);
  const vtec = useMemo(() => computeVtec(layers, chiDeg), [layers, chiDeg]);
  const noon = useMemo(() => {
    const column = resolveEffectiveLayers({ ...state, driveMode: 'diurnal', localTimeH: 12 });
    return computeVtec(column.layers, column.chiDeg).totalTecu;
  }, [state]);
  const layer = layers.find(l => l.id === selected && l.enabled) ?? layers.find(l => l.enabled) ?? layers[0];
  const f2 = layers.find(l => l.id === 'F2');
  const critF2 = f2?.enabled ? plasmaFreqMhz(chapmanPeak(f2, chiDeg).NmPeak) : 0;
  const { minHm, maxHm, minH, maxH, maxNe } = limits[layer.id];
  const day = state.driveMode === 'diurnal';
  const edit = (patch: Partial<ChapmanLayerParams>) => {
    if (!Object.keys(patch).length) return;
    const frozen = freezeForEditing(state);
    onChange({ ...frozen, manualLayers: frozen.manualLayers.map(l => l.id === layer.id ? { ...l, ...patch } : l) });
  };
  const setTime = (localTimeH: number) => onChange({ ...state, driveMode: 'diurnal', localTimeH });
  const singleLayer = () => {
    selectLayer('F2');
    onChange({
      ...state, driveMode: 'manual', manualChiDeg: 0,
      layerToggles: { D: false, E: false, F1: false, F2: true },
      manualLayers: SINGLE_F2_LAYER.map(l => ({ ...l })),
    });
  };
  return (
    <div className="sbx s1-profile" id="sandbox-S1" data-no-math="true">
      <div className="sbx-h">
        <strong>S1 · 电离层剖面生成器</strong>
        <div className="row">
          <button className="ibtn sm" type="button" aria-pressed={day && state.localTimeH === 12} onClick={() => setTime(12)}>正午</button>
          <button className="ibtn sm" type="button" aria-pressed={day && state.localTimeH === 0} onClick={() => setTime(0)}>午夜</button>
          <button className="ibtn sm" type="button" onClick={singleLayer}>仅开单层 F2 (G-03)</button>
        </div>
      </div>
      <div className="ch11-s1-grid">
        <div className="s1-profile-left">
          <ProfileChart layers={layers} layer={layer} chi={chiDeg} highlight={highlightedLayer}
            onHighlight={onHighlightLayer} onEdit={edit} />
          <div className="s1-profile-stats">
            <div><span>F₂ 层临频</span><b>{critF2 ? critF2.toFixed(2) + ' MHz' : '无该层'}</b></div>
            <div><span>垂直电子总含量</span><b>{vtec.totalTecu.toFixed(2)} TECU</b></div>
            <div><span>总峰高度 · 峰值频率</span><b>{vtec.peakNe ? vtec.peakHeightKm.toFixed(0) + ' km · ' + plasmaFreqMhz(vtec.peakNe).toFixed(2) + ' MHz' : '无电子'}</b></div>
            <div><span>峰下 / 峰上 (TECU)</span><b>{vtec.belowPeakTecu.toFixed(2)} / {vtec.abovePeakTecu.toFixed(2)}</b></div>
          </div>
          <small>虚线表示各层，实线由各层密度相加后绘出。线性密度图的蓝色面积表示图中这一段的电子总含量。VTEC 还算入图外的尾部，积分到 1500 km。</small>
          {day && <output className="sky11-compare">相同地点和分层开关下，正午为 {noon.toFixed(2)} TECU。{Math.abs(vtec.totalTecu - noon) < .005
            ? '切到午夜，观察低空的剖面。' : '当前比正午' + (vtec.totalTecu < noon ? '少 ' : '多 ') + Math.abs(vtec.totalTecu - noon).toFixed(2) + ' TECU。'}</output>}
          {!day && <small>「正午」和「午夜」会改用日变模型，保留分层开关。要比较完整的四层，请在上方「切换与保存」里恢复日变正午。</small>}
        </div>
        <div className="s1-profile-controls">
          <div className="row">
            <div className="seg">
              <button type="button" aria-pressed={day} onClick={() => setTime(state.localTimeH)}>示意昼夜驱动</button>
              <button type="button" aria-pressed={!day} onClick={() => onChange(freezeForEditing(state))}>手动层参数</button>
            </div>
            <span>{day ? '太阳' : '模型'}天顶角 χ {solarChiDeg.toFixed(1)}°</span>
          </div>
          {day ? <div className="s1-profile-panel">
            <Control title="地方时" min={0} max={24} step={.5} value={state.localTimeH} reading={state.localTimeH.toFixed(1)+' h'} onChange={setTime} />
            <Control title="太阳活动水平" min={0} max={1} step={.05} value={state.activity}
              reading={(state.activity <= .3 ? '低' : state.activity >= .7 ? '高' : '中等') + ' · ' + state.activity.toFixed(2)}
              onChange={activity => onChange({ ...state, activity })} />
            <Control title="北纬" min={0} max={70} step={5} value={state.latDeg} reading={state.latDeg+'°'} onChange={latDeg => onChange({ ...state, latDeg })} />
            <div className="row">
              <div className="seg">
                {seasons.map(([season, label]) => <button key={season} type="button" aria-pressed={state.season===season}
                  onClick={() => onChange({ ...state, season })}>{label}</button>)}
              </div>
              <label className="chk">
                <input type="checkbox" checked={state.f2NightHold} onChange={e => onChange({ ...state, f2NightHold:e.target.checked })}/>
                F2 夜间保持
              </label>
            </div>
            {!state.f2NightHold && solarChiDeg >= 89.9 && <small>关闭夜间保持后，简单日照模型让 F₂ 层消失。真实 F₂ 层复合较慢，夜里仍可保留自由电子。</small>}
          </div> : <div className="s1-profile-panel">
            <Control title="手动太阳天顶角 χ" value={state.manualChiDeg} min={0} max={80} step={5}
              reading={state.manualChiDeg+'°'} onChange={manualChiDeg => onChange({ ...state, manualChiDeg })} />
            <small>手调以 χ = 0° 为基准。接管昼夜剖面时冻结当时的轮廓，角度从零重新计算。改变 χ 后，表中给出实际峰值。</small>
          </div>}
          <div className="row">
            {layers.map(({id, enabled}) => <button key={id} type="button" className="ibtn sm" aria-pressed={enabled}
              onClick={() => {
                if (!enabled) selectLayer(id);
                onChange({ ...state, layerToggles: { ...state.layerToggles, [id]: !enabled } });
              }}>{id} 层 {enabled ? '开' : '关'}</button>)}
          </div>
          <div className="s1-profile-table">
            <div><span>编辑层</span><span>峰值 (m⁻³)</span><span>峰高 (km)</span><span>临频 (MHz)</span></div>
            {layers.map(l => {
              const peak = chapmanPeak(l, chiDeg);
              const visible = l.enabled && peak.NmPeak > 0;
              return <button key={l.id} type="button" aria-pressed={l.enabled && layer === l} disabled={!l.enabled}
                onMouseEnter={() => onHighlightLayer?.(l.id)} onMouseLeave={() => onHighlightLayer?.(null)}
                onClick={() => selectLayer(l.id)}>
                <strong style={{color:layerColors[l.id]}}>{l.id}</strong>
                <span>{visible ? peak.NmPeak.toExponential(2) : '—'}</span>
                <span>{visible ? peak.hmPeakKm.toFixed(1) : '—'}</span>
                <span>{visible ? plasmaFreqMhz(peak.NmPeak).toFixed(2) : '—'}</span>
              </button>;
            })}
          </div>
          {layer.enabled ? <>
            <small>点表中一行选层。{layer.id === 'D' ? 'D 层密度很低，可切到“密度 · 对数”观察。' : '拖蓝点改峰值与峰高，拖空白处读探针。'}{day ? '编辑后自动转为手动。' : ''}</small>
            <div className="s1-profile-panel">
              <Control title={layer.id+' 基准峰值 Nₘ'} min={0} max={300} value={layer.Nm*300/maxNe}
                reading={layer.Nm.toExponential(2)+' m⁻³'} onChange={v => edit({ Nm:v*maxNe/300 })} />
              <Control title={layer.id+' 基准峰高 hₘ'} min={Math.min(minHm, Math.floor(layer.hm))} max={Math.max(maxHm, Math.ceil(layer.hm))}
                value={layer.hm} reading={layer.hm.toFixed(1)+' km'} onChange={hm => edit({ hm })} />
              <Control title={layer.id+' 标高 H'} min={minH} max={maxH} value={layer.H}
                reading={layer.H+' km'} onChange={H => edit({ H })} />
              {layer.id === 'F2' && <div className="row">
                <span>只改标高</span>
                {[25,50].map(H => <button key={H} className="ibtn sm" type="button" aria-pressed={layer.H === H}
                  onClick={() => edit({ H })}>{H} km</button>)}
              </div>}
            </div>
          </> : <small>所有层均已关闭。打开其中一层，看看探针和积分读数怎样变化。</small>}
        </div>
      </div>
      <small className="s1-profile-note">查普曼叠加与昼夜规律用于教学。实际通信规划还要查当地测高仪记录、IRI 或 ITU-R P.1239 / P.533。</small>
    </div>
  );
});
