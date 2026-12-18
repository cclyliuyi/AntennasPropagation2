import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Radio, CheckCircle2 } from 'lucide-react';
import {
  R_EARTH_KM, type ChapmanLayerParams, profileNe,
  SeasonId,
  buildDiurnalLayers,
  buildProfileLUT,
  computeDiurnalWindowSeries,
  dipoleHeightForElevation,
  evalDiurnalWindowAt,
  recommendFreqFromList,
  teachingAbsorptionDb,
  traceRay,
} from '../../kernel/propIono/index.ts';
import type { Ch11BudgetEntry } from './Ch11IonoBudgetDrawer.tsx';
import { MathProse } from '../RichText.tsx';

import { checkRoute } from './shortwave.ts';

interface S4MufLufWindowProps {
  globalLayers: ChapmanLayerParams[];
  globalChiDeg: number;
  globalSolarChiDeg?: number;
  followRevision?: number;
  localTimeH: number;
  onChangeTime: (t: number) => void;
  latDeg: number;
  season: SeasonId;
  activity: number;
  externalPreset?: {
    localTimeH?: number;
    distanceKm?: number;
    workFreqMhz?: number;
    seq?: number;
  } | null;
  onWriteBudget: (entry: Ch11BudgetEntry) => void;
  onGate3Pass?: () => void;
}

const G3_SLOTS = [12, 18, 0, 5] as const;
const CANDIDATE_FREQS = [5, 7, 10, 14, 18, 21];

function projectMiniCurved(sKm: number, hKm: number, maxDistKm: number) {
  const span = Math.max(1200, maxDistKm * 1.15);
  const sCenter = span / 2;
  const theta = (sKm - sCenter) / R_EARTH_KM;
  const rad = R_EARTH_KM + 2.2 * hKm;
  const xKm = rad * Math.sin(theta);
  const yKm = rad * Math.cos(theta) - R_EARTH_KM;
  const svgX = 220 + (xKm / (span * 0.56)) * 200;
  const curvatureDrop = R_EARTH_KM * (1 - Math.cos(span / (2 * R_EARTH_KM)));
  const svgY = 177 - (yKm + curvatureDrop) * 164 / (1480 + curvatureDrop);
  return { x: svgX, y: svgY };
}

export const S4MufLufWindow = memo(function S4MufLufWindow({
  localTimeH, globalLayers, globalChiDeg, globalSolarChiDeg, followRevision,
  onChangeTime,
  latDeg,
  season,
  activity,
  externalPreset,
  onWriteBudget,
  onGate3Pass,
}: S4MufLufWindowProps) {
  const [distanceKm, setDistanceKm] = useState(2000);
  const [workFreqMhz, setWorkFreqMhz] = useState(15.0);
  const [A0, setA0] = useState(430);
  const [LmaxDb, setLmaxDb] = useState(20);
  const [fdMhz, setFdMhz] = useState(9.0);
  const [fnMhz, setFnMhz] = useState(4.0);
  const [useShared, setUseShared] = useState(true);
  const [manualElev, setManualElev] = useState<number | null>(null);
  const [comparison, remember] = useState('');
  const lastFollow = useRef(followRevision);
  useEffect(() => {
    if (lastFollow.current === followRevision) return;
    lastFollow.current = followRevision;
    setUseShared(true);
    setManualElev(null);
  }, [followRevision]);
  const [budgetSaved, setBudgetSaved] = useState(false);

  // Gate G3 schedule picks for 12h, 18h, 0h, 5h
  const [g3Picks, setG3Picks] = useState<Record<number, number | ''>>({ 12: '', 18: '', 0: '', 5: '' });
  const [g3Checked, setG3Checked] = useState(false);

  useEffect(() => {
    if (!externalPreset) return;
    setUseShared(true);
    setManualElev(null);
    if (externalPreset.distanceKm !== undefined) setDistanceKm(externalPreset.distanceKm);
    if (externalPreset.workFreqMhz !== undefined) setWorkFreqMhz(externalPreset.workFreqMhz);
    if (externalPreset.localTimeH !== undefined) onChangeTime(externalPreset.localTimeH);
  }, [externalPreset, onChangeTime]);

  const cfg = useMemo(
    () => ({
      distanceKm,
      hVirtKm: 300,
      latDeg,
      season,
      fdMhz,
      fnMhz,
      activity,
      A0,
      LmaxDb,
    }),
    [distanceKm, latDeg, season, fdMhz, fnMhz, activity, A0, LmaxDb],
  );

  const windowData = useMemo(() => computeDiurnalWindowSeries(cfg, workFreqMhz, 0.25), [cfg, workFreqMhz]);
  const curPt = useMemo(() => evalDiurnalWindowAt(localTimeH, cfg), [localTimeH, cfg]);

  // The schedule estimates a whole day. Only the ray check may use a frozen manual profile.
  const current = useMemo(() => {
    const model = buildDiurnalLayers({localTimeH, latDeg, season, activity, f2NightHold:true, fdMhz, fnMhz});
    const shared = useShared && !!globalLayers;
    const layers = shared ? globalLayers : model.layers;
    const profileChi = shared ? globalChiDeg : 0;
    const solarChi = shared ? globalSolarChiDeg ?? curPt.chiDeg : model.chiDeg;
    const lut = buildProfileLUT(layers, profileChi, 1400, 1);
    const dLayer = layers.find(l => l.id === 'D');
    const dStrength = dLayer?.enabled ? Math.min(1, profileNe([dLayer],80,profileChi) / 1e9) : 0;
    return {lut, solarChi, dStrength};
  }, [globalLayers, globalChiDeg, globalSolarChiDeg, useShared, localTimeH, latDeg, season, activity, fdMhz, fnMhz, curPt.chiDeg]);
  const elev = manualElev ?? curPt.elevDeg;
  const curLoss = teachingAbsorptionDb({
    freqMhz: workFreqMhz, chiDeg: current.solarChi, elevDeg:elev,
    A0:current.dStrength > 0 ? A0 : 0, hops:curPt.hops,
  });
  const liveRay = useMemo(() => {
    const ray = traceRay(workFreqMhz, elev, current.lut, {
      hops: Math.min(3, curPt.hops), maxPoints:180, hEscapeKm:650,
      fineStepKm:0.25, coarseStepKm:2,
    });
    return {ray, dStrength:current.dStrength};
  }, [current, workFreqMhz, elev, curPt.hops]);
  const route = checkRoute(liveRay.ray, distanceKm, curLoss.lossDb, LmaxDb);
  const plotSpan = Math.max(distanceKm, liveRay.ray.groundRangeKm, liveRay.ray.points.at(-1)?.sKm ?? 0);
  const dipoleInfo = dipoleHeightForElevation(elev,workFreqMhz);

  const linkStatus: 'usable' | 'above' | 'below' =
    workFreqMhz > curPt.mufMhz ? 'above' : workFreqMhz < curPt.lufMhz ? 'below' : 'usable';

  // SVG paths for 24h Frequency Window
  const windowSvg = useMemo(() => {
    const mapX = (t: number) => 46 + (t / 24) * 866;
    const limit = Math.max(35, Math.ceil(Math.max(...windowData.series.map(p => Math.max(p.mufMhz,p.lufMhz))) / 7) * 7);
    const ticks = Array.from({length:8}, (_,i) => i*limit/7);
    const mapY = (f: number) => 214 - (f / limit) * 186;
    const mufPts = windowData.series.map((p) => `${mapX(p.tH).toFixed(1)},${mapY(p.mufMhz).toFixed(1)}`);
    const fotPts = windowData.series.map((p) => `${mapX(p.tH).toFixed(1)},${mapY(p.fotMhz).toFixed(1)}`);
    const lufPts = windowData.series.map((p) => `${mapX(p.tH).toFixed(1)},${mapY(p.lufMhz).toFixed(1)}`);
    const lufRev = windowData.series.map(p => mapX(p.tH).toFixed(1) + ',' + mapY(Math.min(p.mufMhz,p.lufMhz)).toFixed(1)).reverse();
    const fillArea = `M${mufPts.join(' L')} L${lufRev.join(' L')} Z`;

    // Out-of-window red shading segments along the working frequency line
    const badRects: Array<{ x1: number; x2: number }> = [];
    let badStart: number | null = null;
    for (let i = 0; i < windowData.series.length; i++) {
      const p = windowData.series[i];
      const bad = workFreqMhz > p.mufMhz || workFreqMhz < p.lufMhz;
      if (bad && badStart === null) badStart = p.tH;
      else if (!bad && badStart !== null) {
        badRects.push({ x1: mapX(badStart), x2: mapX(p.tH) });
        badStart = null;
      }
    }
    if (badStart !== null) badRects.push({ x1: mapX(badStart), x2: mapX(24) });

    return {
      mufPath: `M${mufPts.join(' L')}`,
      fotPath: `M${fotPts.join(' L')}`,
      lufPath: `M${lufPts.join(' L')}`,
      fillArea,
      badRects,
      mapX,
      mapY, ticks,
    };
  }, [windowData, workFreqMhz]);

  // Gate G3 evaluation (strictly on default 2000 km / 30° equinox diurnal model, or live model)
  const g3Eval = useMemo(() => {
    const refCfg = { distanceKm: 2000, hVirtKm: 300, latDeg: 30, season: 'equinox' as const, fdMhz: 9, fnMhz: 4, activity: 0.5, A0: 430, LmaxDb: 20 };
    const details = G3_SLOTS.map((t) => {
      const pt = evalDiurnalWindowAt(t, refCfg);
      const rec = recommendFreqFromList(pt, CANDIDATE_FREQS).recommendedMhz!;
      const pick = g3Picks[t];
      const nearBest = pick === rec;
      return { t, pt, rec, pick, nearBest };
    });
    const allFilled = details.every((d) => typeof d.pick === 'number');
    const allOk = allFilled && details.every((d) => d.nearBest);
    return { details, allFilled, allOk };
  }, [g3Picks]);

  return (
    <MathProse>
    <div className="sbx sw-lab" id="sandbox-S4">
      <div className="sbx-h">
        <span className="tag-badge">S4 · 进入频窗，就能收到吗？</span>
        <span className="tag-badge">MUF / LUF 昼夜选频</span>
        <span style={{ flex: 1 }} />
        <button
          type="button"
          className="ibtn sm pri"
          onClick={() => {
            onWriteBudget({
              source: 'ch11.S4',
              part: 'absorption',
              label: `D 层吸收（${distanceKm} km，${localTimeH.toFixed(1)} h）`,
              lossDb: curLoss.lossDb,
              freqMhz: workFreqMhz,
              note: `${useShared ? '共享剖面' : '日变参考'}，教学整跳估计 A₀=${current.dStrength > 0 ? A0 : 0}，χ=${current.solarChi.toFixed(1)}°，sec φ_D=${curLoss.secPhiD.toFixed(2)}，${curPt.hops} 跳。${route.reaches ? '落入目标范围' : '当前射线未抵目标'}。`,
            });
            setBudgetSaved(true);
            setTimeout(() => setBudgetSaved(false), 1800);
          }}
        >
          <Radio size={12} />
          {budgetSaved ? '已写入链路预算 ✓' : '写入链路预算 (iono)'}
        </button>
      </div>

      <div className="sw-actions">
        <strong>先核对落点和吸收，再把白天的读数留到午夜对照。</strong>
        <button type="button" onClick={() => onChangeTime(12)}>正午</button>
        <button type="button" onClick={() => onChangeTime(0)}>午夜</button>
        {[15,7].map(f => <button key={f} type="button" aria-pressed={f===workFreqMhz} onClick={() => setWorkFreqMhz(f)}>{f} MHz</button>)}
        <button type="button" onClick={() => { setDistanceKm(2000); setWorkFreqMhz(15); setA0(430); setLmaxDb(20);
          setFdMhz(9); setFnMhz(4); setManualElev(null); setUseShared(true); remember(''); }}>复位本台</button>
      </div>
      <div className="sw-note">全天曲线用 300 km 虚高、日夜临频和太阳位置估算，蓝色区间为 LUF 到 MUF。选择时刻会同步全章地方时并启用昼夜变化。</div>
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--c-rule)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 }}>
        <label className="sl" data-tok="beam">
          <span className="lb">
            <span>工作频率 f</span>
            <b className="num">{workFreqMhz.toFixed(1)} MHz</b>
          </span>
          <input type="range" min={1} max={32} step={0.5} value={workFreqMhz} onChange={(e) => setWorkFreqMhz(parseFloat(e.target.value))} />
        </label>
        <label className="sl">
          <span className="lb">
            <span>地方时（全章联动）</span>
            <b className="num">{localTimeH.toFixed(1)} h</b>
          </span>
          <input type="range" min={0} max={24} step={0.5} value={localTimeH} onChange={(e) => onChangeTime(parseFloat(e.target.value))} />
        </label>
        <label className="sl" data-tok="geom">
          <span className="lb">
            <span>通信距离 d</span>
            <b className="num">{distanceKm} km ({curPt.hops}跳)</b>
          </span>
          <input type="range" min={200} max={3800} step={100} value={distanceKm} onChange={(e) => setDistanceKm(parseInt(e.target.value, 10))} />
        </label>
        <label className="sl" data-tok="warn">
          <span className="lb">
            <span>吸收指数 A₀ / 上限 L_max</span>
            <b className="num">{A0} / {LmaxDb} dB</b>
          </span>
          <input type="range" min={150} max={1000} step={10} value={A0} onChange={(e) => setA0(parseInt(e.target.value, 10))} />
        </label>
      </div>

      {/* Top 55%: 24h Frequency Window Chart */}
      <div style={{ padding: '12px 14px 6px' }}>
        <div className="sw-frame" tabIndex={0}>
        <svg viewBox="0 0 940 242" style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-sunk)', borderRadius: 8, border: '1px solid var(--c-rule)' }} role="img" aria-label="24小时短波MUF、FOT、LUF可用频率窗口图">
          {/* Grid */}
          {windowSvg.ticks.map((f) => {
            const y = windowSvg.mapY(f);
            return (
              <g key={f}>
                <line x1={46} y1={y} x2={912} y2={y} stroke="var(--c-rule)" strokeDasharray="3 3" />
                <text x={40} y={y + 3.5} textAnchor="end" fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{f}</text>
              </g>
            );
          })}
          {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => {
            const x = windowSvg.mapX(h);
            return (
              <g key={h}>
                <line x1={x} y1={28} x2={x} y2={214} stroke="var(--c-rule)" />
                <text x={x} y={228} textAnchor="middle" fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                  {String(h).padStart(2, '0')}:00
                </text>
              </g>
            );
          })}

          {/* Out-of-window red band along working frequency */}
          {windowSvg.badRects.map((r, i) => (
            <rect
              key={i}
              x={r.x1}
              y={windowSvg.mapY(workFreqMhz) - 6}
              width={Math.max(1, r.x2 - r.x1)}
              height={12}
              fill="var(--c-warn)"
              fillOpacity={0.22}
            />
          ))}

          {/* Usable frequency window polygon */}
          <path d={windowSvg.fillArea} fill="var(--c-visible)" />

          {/* MUF, FOT, LUF curves */}
          <path d={windowSvg.mufPath} fill="none" stroke="var(--c-beam)" strokeWidth={2.4} />
          <path d={windowSvg.fotPath} fill="none" stroke="var(--c-beam)" strokeWidth={1.6} strokeDasharray="6 4" />
          <path d={windowSvg.lufPath} fill="none" stroke="var(--c-warn)" strokeWidth={2.2} />

          {/* Working frequency horizontal line */}
          <line
            x1={46}
            y1={windowSvg.mapY(workFreqMhz)}
            x2={912}
            y2={windowSvg.mapY(workFreqMhz)}
            stroke="var(--c-ink)"
            strokeWidth={1.6}
          />
          <text
            x={908}
            y={windowSvg.mapY(workFreqMhz) - 5}
            textAnchor="end"
            fontSize={10.5}
            fontWeight={600}
            fill="var(--c-ink)"
            fontFamily="var(--f-mono)"
          >
            工作频率 {workFreqMhz.toFixed(1)} MHz
          </text>

          {/* Current localTime vertical cursor */}
          <line
            x1={windowSvg.mapX(localTimeH)}
            y1={24}
            x2={windowSvg.mapX(localTimeH)}
            y2={214}
            stroke="var(--c-phase)"
            strokeWidth={1.8}
            strokeDasharray="4 3"
          />
          <circle
            cx={windowSvg.mapX(localTimeH)}
            cy={windowSvg.mapY(workFreqMhz)}
            r={5}
            fill={linkStatus === 'usable' ? 'var(--c-ok)' : 'var(--c-warn)'}
            stroke="var(--c-panel)"
            strokeWidth={1.6}
          />

          {/* Legend */}
          <g fontSize={10.5} fontFamily="var(--f-mono)">
            <text x={56} y={20} fill="var(--c-beam)" fontWeight={600}>━ MUF (镜面模型)</text>
            <text x={182} y={20} fill="var(--c-beam)">╌ FOT (0.85 MUF)</text>
            <text x={306} y={20} fill="var(--c-warn)" fontWeight={600}>━ LUF (上限 {LmaxDb} dB)</text>
            <text x={700} y={20} fill="var(--c-ink2)">纵轴 MHz · 横轴 地方时</text>
            <text x={460} y={20} fill="var(--c-ink3)">&lt;2 MHz 受噪声与天线限制</text>
          </g>
        </svg>

        </div>
        {/* Quick frequency chips + manual foF2 floor/ceiling override */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
          <div className="row" style={{ gap: 6 }}>
            <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>其他频点</span>
            {[1, 5, 10, 14, 18, 21].map((f) => (
              <button
                key={f}
                type="button"
                className={`ibtn sm${Math.abs(workFreqMhz - f) < 0.2 ? ' pri' : ''}`}
                onClick={() => setWorkFreqMhz(f)}
              >
                {f} MHz
              </button>
            ))}
          </div>
          <div className="row" style={{ gap: 8, fontSize: 12 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span>昼 f_d (MHz)</span>
              <input type="number" step={0.5} min={5} max={15} value={fdMhz} onChange={(e) => setFdMhz(Math.min(15, Math.max(5, parseFloat(e.target.value) || 9)))} style={{ width: 52, height: 24, padding: '0 4px', borderRadius: 4, border: '1px solid var(--c-rule2)', fontFamily: 'var(--f-mono)', background: 'var(--c-panel)' }} />
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span>夜 f_n (MHz)</span>
              <input type="number" step={0.5} min={2} max={8} value={fnMhz} onChange={(e) => setFnMhz(Math.min(8, Math.max(2, parseFloat(e.target.value) || 4)))} style={{ width: 52, height: 24, padding: '0 4px', borderRadius: 4, border: '1px solid var(--c-rule2)', fontFamily: 'var(--f-mono)', background: 'var(--c-panel)' }} />
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span>L_max (dB)</span>
              <input type="number" step={5} min={5} max={60} value={LmaxDb} onChange={(e) => setLmaxDb(Math.min(60, Math.max(5, parseFloat(e.target.value) || 20)))} style={{ width: 48, height: 24, padding: '0 4px', borderRadius: 4, border: '1px solid var(--c-rule2)', fontFamily: 'var(--f-mono)', background: 'var(--c-panel)' }} />
            </label>
          </div>
        </div>
      </div>

      <div className="sw-actions">
        <strong>用哪一份剖面复核当前射线？</strong>
        <button type="button" aria-pressed={useShared} onClick={() => setUseShared(true)}>共享剖面</button>
        <button type="button" aria-pressed={!useShared} onClick={() => setUseShared(false)}>本台日变参考</button>
      </div>
      <div className="sw-note">
        {useShared ? '采用 S1 的分层、太阳角和开关。上图的昼夜临频只改变日变估计。' : '采用上图昼夜临频生成参考剖面，保留 S1 原设计。'}
        当前垂直临频 {current.lut.foPeakMhz.toFixed(2)} MHz，太阳天顶角 {current.solarChi.toFixed(1)}°。
      </div>
      <div className="sw-strips">
        <div data-issue={linkStatus !== 'usable'}>
          <strong>{curPt.mufMhz < curPt.lufMhz ? '全天曲线 · 此刻无窗口' : linkStatus === 'usable' ? '落在估算频窗内' : linkStatus === 'above' ? '高于估算 MUF' : '低于估算 LUF'}</strong>
          LUF {curPt.lufMhz.toFixed(2)}，MUF {curPt.mufMhz.toFixed(2)} MHz，镜面仰角 {curPt.elevDeg.toFixed(2)}°。
        </div>
        <div data-issue={!route.reaches}>
          <strong>{route.missKm === null ? '射线穿透' : '落点 ' + liveRay.ray.groundRangeKm.toFixed(0) + ' km'}</strong>
          {route.reaches ? '到达目标 ±30 km 范围。' : route.missKm === null ? '没有地面落点，尝试降频。' :
            (route.missKm > 0 ? '越过' : '距') + '目标 ' + Math.abs(route.missKm).toFixed(0) + ' km，试调仰角。'}
        </div>
        <div data-issue={!route.withinLoss}>
          <strong>整跳吸收估计 {curLoss.lossDb.toFixed(1)} dB</strong>
          {current.dStrength === 0 ? '当前模型没有活跃的 D 层。' : !liveRay.ray.returned ? '假设完成整跳才适用，当前没有回波。' :
            (route.withinLoss ? '低于或等于' : '超过') + '吸收上限 ' + LmaxDb + ' dB。'}
        </div>
      </div>
      <div className="sw-actions">
        <button type="button" onClick={() => remember([
          useShared ? '共享剖面' : '本台日变参考',
          '地方时 ' + localTimeH.toFixed(1) + ' h', distanceKm + ' km', workFreqMhz.toFixed(1) + ' MHz',
          elev.toFixed(1) + '°', route.missKm === null ? '穿透，无落点' :
            '落点 ' + liveRay.ray.groundRangeKm.toFixed(0) + ' km，吸收 ' + curLoss.lossDb.toFixed(1) + ' dB',
        ].join(' · '))}>留作对照</button>
        {comparison && <><output>{comparison}</output><button type="button" onClick={() => remember('')}>清除对照</button></>}
      </div>
      {/* Bottom 45%: Current-time RK4 Link Profile + Readouts & Gate G3 Schedule */}
      <div className="ch11-s4-bottom" style={{ padding: '8px 14px 14px' }}>
        {/* Left: Real RK4 ray link profile */}
        <div style={{ background: 'var(--c-sunk)', borderRadius: 8, padding: 10, border: '1px solid var(--c-rule)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, fontSize: 12 }}>
            <strong>球面追踪 · 目标 {distanceKm} km</strong>
            <button type="button" className="ibtn" onClick={() => setManualElev(null)}>恢复镜面仰角</button>
          </div>
          <label className="sl">
            <span className="lb">单独调整射线仰角 <strong>{elev.toFixed(2)}°</strong></span>
            <input aria-label="复核射线仰角" type="range" min={0.2} max={90} step={0.1} value={elev} onChange={e=>setManualElev(+e.target.value)} />
          </label>
          <div className="sw-angles">
            <span>只改仰角</span>
            {[14.3,12.2,1].map(v => <button type="button" className="ibtn" key={v} aria-pressed={elev===v} onClick={() => setManualElev(v)}>{v.toFixed(1)}°</button>)}
          </div>
          <svg viewBox="0 0 440 198" style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="当前时刻电离层D层吸收与RK4射线链路剖面">
            {/* D-layer glowing band */}
            {(() => {
              const span = Math.max(1200, plotSpan * 1.15);
              const tPts: string[] = [];
              const bPts: string[] = [];
              for (let s = 0; s <= span; s += span / 16) {
                const pt = projectMiniCurved(s, 92, plotSpan);
                const pb = projectMiniCurved(s, 58, plotSpan);
                tPts.push(`${s === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
                bPts.unshift(`L${pb.x.toFixed(1)},${pb.y.toFixed(1)}`);
              }
              return (
                <path
                  d={`${tPts.join(' ')} ${bPts.join(' ')} Z`}
                  fill="var(--c-warn)"
                  fillOpacity={liveRay.dStrength * 0.4}
                />
              );
            })()}
            {/* Peak layer reference band */}
            {(() => {
              const span = Math.max(1200, plotSpan * 1.15);
              const tPts: string[] = [];
              const bPts: string[] = [];
              for (let s = 0; s <= span; s += span / 16) {
                const pt = projectMiniCurved(s, current.lut.peakHeightKm + 45, plotSpan);
                const pb = projectMiniCurved(s, current.lut.peakHeightKm - 45, plotSpan);
                tPts.push(`${s === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
                bPts.unshift(`L${pb.x.toFixed(1)},${pb.y.toFixed(1)}`);
              }
              return <path d={`${tPts.join(' ')} ${bPts.join(' ')} Z`} fill="var(--c-medium-3)" fillOpacity={current.lut.foPeakMhz > 0 ? 0.24 : 0} />;
            })()}
            {/* Curved ground */}
            {(() => {
              const span = Math.max(1200, plotSpan * 1.15);
              const pts: string[] = [];
              for (let s = 0; s <= span; s += span / 18) {
                const p = projectMiniCurved(s, 0, plotSpan);
                pts.push(`${s === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`);
              }
              return <path d={pts.join(' ')} fill="none" stroke="var(--c-ink2)" strokeWidth={2} />;
            })()}
            {/* Real RK4 Ray */}
            {(() => {
              const coords = liveRay.ray.points.map((p) => projectMiniCurved(80 + p.sKm, p.hKm, plotSpan));
              if (coords.length < 2) return null;
              const dStr = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
              const op = Math.max(0.18, Math.min(1, Math.exp(-curLoss.lossDb / 35)));
              return (
                <path
                  d={dStr}
                  fill="none"
                  stroke={liveRay.ray.returned ? 'var(--c-beam)' : 'var(--c-approx)'}
                  strokeWidth={2.5}
                  strokeOpacity={liveRay.ray.returned ? op : 0.7}
                  strokeDasharray={liveRay.ray.returned ? undefined : '6 4'}
                />
              );
            })()}
            {liveRay.ray.returned && (() => {
              const p = projectMiniCurved(80 + liveRay.ray.groundRangeKm, 0, plotSpan);
              return <circle r="6" cx={p.x} cy={p.y} fill="none" stroke="var(--c-geom)" strokeWidth="2.5"/>;
            })()}
            {/* TX & Target markers */}
            {(() => {
              const p0 = projectMiniCurved(80, 0, plotSpan);
              const p1 = projectMiniCurved(80 + distanceKm, 0, plotSpan);
              return (
                <g fontSize={10} fontFamily="var(--f-mono)">
                  <circle cx={p0.x} cy={p0.y} r={3.5} fill="var(--c-beam)" />
                  <text x={p0.x} y={p0.y + 14} textAnchor="middle" fill="var(--c-ink2)">TX</text>
                  <circle cx={p1.x} cy={p1.y} r={4} fill="var(--c-ok)" />
                  <text x={p1.x} y={p1.y + 14} textAnchor="middle" fill="var(--c-ok)">{distanceKm} km</text>
                </g>
              );
            })()}
          </svg>
          <div style={{fontSize:12}}>橙圈为落点，绿点为目标。蓝带标出密度峰附近，橙带标出 D 层。{elev < 3 && '仰角很低，注意下方所需的振子架高，实际还要检查地形遮挡。'}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--c-ink2)', marginTop: 4 }}>
            <span>整跳估计 <strong className="num" style={{ color: curLoss.lossDb > LmaxDb ? 'var(--c-warn)' : 'var(--c-ink)' }}>{curLoss.lossDb.toFixed(1)} dB</strong>（sec φ_D = {curLoss.secPhiD.toFixed(2)}）</span>
            <span>发射仰角 <strong className="num">{elev.toFixed(1)}°</strong> · 振子架高 ≈ <strong className="num">{dipoleInfo.heightInLambda.toFixed(2)}λ</strong> ({dipoleInfo.heightM.toFixed(1)} m)</span>
          </div>
        </div>

        {/* Right: Live Readouts + Gate G3 Interactive 4-Slot Schedule */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
            <div className="readout-box">
              <span className="rl">MUF / FOT</span>
              <strong className="num" style={{ color: 'var(--c-beam)', fontSize: 13 }}>
                {curPt.mufMhz.toFixed(1)} / {curPt.fotMhz.toFixed(1)}
              </strong>
            </div>
            <div className="readout-box">
              <span className="rl">LUF / 窗口宽</span>
              <strong className="num" style={{ color: 'var(--c-warn)', fontSize: 13 }}>
                {curPt.lufMhz.toFixed(1)} / {curPt.windowWidthMhz.toFixed(1)}
              </strong>
            </div>
            <div className="readout-box">
              <span className="rl">{workFreqMhz.toFixed(1)} MHz 入窗时段</span>
              <strong className="num" style={{ fontSize: 12 }}>
                {windowData.usableIntervals.length > 0
                  ? windowData.usableIntervals.map(([a, b]) => `${a.toFixed(1)}–${b.toFixed(1)}h`).join(', ')
                  : '全天未入窗'}
              </strong>
            </div>
          </div>

          {/* Gate G3 Schedule Builder */}
          <div style={{ padding: 10, borderRadius: 8, background: 'var(--c-sunk)', border: '1px solid var(--c-rule)', display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, fontWeight: 600 }}>
              <span>G3 · 2000 km 固定参考题</span>
              {g3Checked && g3Eval.allOk && (
                <span className="c-ok" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <CheckCircle2 size={13} /> 已通过
                </span>
              )}
            </div>
            <div style={{fontSize:12}}>按固定春分、北纬 30°、A₀=430、限值 20 dB 的估算窗口，选不超过 FOT 且不低于 LUF 的最高候选频率。上方自由调参不影响本题。</div>
            <div className="sw-table">
              {g3Eval.details.map((d) => (
                <div key={d.t} style={{ display: 'grid', gap: 4, fontSize: 11.5 }}>
                  <span className="num" style={{ color: 'var(--c-ink2)' }}>
                    {String(d.t).padStart(2, '0')}:00<br/>LUF {d.pt.lufMhz.toFixed(1)}<br/>FOT {d.pt.fotMhz.toFixed(2)}
                  </span>
                  <select
                    aria-label={`${d.t}时工作频率`}
                    value={d.pick}
                    onChange={(e) => {
                      setG3Checked(false);
                      setG3Picks((p) => ({ ...p, [d.t]: e.target.value ? Number(e.target.value) : '' }));
                    }}
                    style={{
                      height: 28,
                      borderRadius: 5,
                      border: `1px solid ${g3Checked ? (d.nearBest ? 'var(--c-ok)' : 'var(--c-warn)') : 'var(--c-rule2)'}`,
                      background: 'var(--c-panel)',
                      fontFamily: 'var(--f-mono)',
                      fontSize: 12,
                      padding: '0 4px',
                    }}
                  >
                    <option value="">选频…</option>
                    {CANDIDATE_FREQS.map((f) => (
                      <option key={f} value={f}>{f} MHz</option>
                    ))}
                  </select>
                  {g3Checked && !d.nearBest && <span style={{color:'var(--c-warn)'}}>
                    {Number(d.pick) > d.pt.fotMhz ? '超过 FOT' : Number(d.pick) < d.pt.lufMhz ? '低于 LUF' : '还有更高的候选'}
                  </span>}
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <button
                type="button"
                className="ibtn sm pri"
                disabled={!g3Eval.allFilled}
                onClick={() => {
                  setG3Checked(true);
                  if (g3Eval.allOk) onGate3Pass?.();
                }}
              >
                核对昼夜频率表
              </button>
              {g3Checked && (
                <span style={{ fontSize: 11.5, color: g3Eval.allOk ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                  {g3Eval.allOk
                    ? '四个时段均满足选频条件。再用上方射线检查落点。'
                    : '查看各时段的提示，再选一次。'}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
});
