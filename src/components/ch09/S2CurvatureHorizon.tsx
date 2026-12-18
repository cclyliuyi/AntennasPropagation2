import { useEffect, useMemo, useState } from 'react';
import {
  EARTH_RADIUS_KM,
  earthBulgeM,
  effectiveEarthRadiusKm,
  equalTowerHeightForLosM,
  gradientFromKe,
  horizonDistanceApproxKm,
  horizonDistanceKm,
  keFromGradient,
  losDistanceKm,
  rayArc,
} from '../../kernel/propGround/horizon.ts';
import {
  dbuvPerMFromMv,
  fieldStrengthMvPerM,
  propFsplDb,
} from '../../kernel/propGround/fspl.ts';
import { MathProse } from '../RichText.tsx';

export interface S2ExternalPreset {
  view?: 'equivalent_earth' | 'true_earth';
  ke?: number;
  ht?: number;
  hr?: number;
  dKm?: number;
  freqGhz?: number;
  nonce?: number;
}

interface S2CurvatureHorizonProps {
  externalPreset?: S2ExternalPreset | null;
  onGateG1?: (checks: boolean[]) => void;
}

const KE_BUTTONS = [
  { label: 'k_e = 2/3（次折射）', value: 2 / 3 },
  { label: 'k_e = 1（几何）', value: 1 },
  { label: 'k_e = 4/3（标准大气）', value: 4 / 3 },
  { label: 'k_e = ∞（波导门槛）', value: Infinity },
];

/** The arc in both drawings has clearance ht + (hr − ht)u − 4 bMax u(1 − u).
 * Find the minimum on the closed interval, including the shorter tower itself. */
export function smoothPath(dKm: number, ht: number, hr: number, ke: number) {
  const bMax = earthBulgeM(dKm / 2, dKm / 2, ke);
  const fraction = bMax > 0
    ? Math.min(1, Math.max(0, .5 + (ht - hr) / (8 * bMax)))
    : ht === hr ? .5 : ht < hr ? 0 : 1;
  const xKm = fraction * dKm;
  const bulge = earthBulgeM(xKm, dKm - xKm, ke);
  const clearance = ht + (hr - ht) * fraction - bulge;
  const dLos = losDistanceKm(ht, hr, ke);
  return {
    dLos, bMax, xKm, bulge, clearance, midClearance: (ht + hr) / 2 - bMax,
    // The horizon calculation retains h², unlike the approximate parabolic drawing.
    clear: Number.isFinite(dLos) ? dKm <= dLos : null,
  };
}

export function towerGateChecks(dKm: number, ht: number, hr: number, ke: number) {
  const minimum = Math.ceil(2 * equalTowerHeightForLosM(60, 4 / 3)) / 2;
  const distance = dKm === 60;
  const standard = Math.abs(ke - 4 / 3) < 1e-6;
  return [distance, standard, distance && standard && ht === hr && ht === minimum];
}

export function meetsLowestTowerGate(dKm: number, ht: number, hr: number, ke: number) {
  return towerGateChecks(dKm, ht, hr, ke).every(Boolean);
}

export function S2CurvatureHorizon({ externalPreset, onGateG1 }: S2CurvatureHorizonProps) {
  const [view, setView] = useState<'equivalent_earth' | 'true_earth'>('equivalent_earth');
  const [dNdh, setDNdh] = useState<number>(gradientFromKe(4 / 3)); // ~ -39.24 N/km
  const [linkTowers, setLinkTowers] = useState(false);
  const [ht, setHt] = useState<number>(30);
  const [hr, setHr] = useState<number>(1.5);
  const [dKm, setDKm] = useState<number>(20);
  const [freqGhz, setFreqGhz] = useState<number>(0.9);
  const [eirpW, setEirpW] = useState<number>(1000); // 1 kW reference for field strength

  // Sync external preset from D1 or What-If #1
  useEffect(() => {
    if (!externalPreset) return;
    setLinkTowers(false);
    if (externalPreset.view) setView(externalPreset.view);
    if (typeof externalPreset.ke === 'number') setDNdh(gradientFromKe(externalPreset.ke));
    if (typeof externalPreset.ht === 'number') setHt(externalPreset.ht);
    if (typeof externalPreset.hr === 'number') setHr(externalPreset.hr);
    if (typeof externalPreset.dKm === 'number') setDKm(externalPreset.dKm);
    if (typeof externalPreset.freqGhz === 'number') setFreqGhz(externalPreset.freqGhz);
  }, [externalPreset]);

  const ke = useMemo(() => keFromGradient(dNdh), [dNdh]);
  const aeKm = useMemo(() => effectiveEarthRadiusKm(ke), [ke]);

  const dhT = useMemo(() => horizonDistanceKm(ht, ke), [ht, ke]);
  const dhTApprox = useMemo(() => horizonDistanceApproxKm(ht, ke), [ht, ke]);
  const dhR = useMemo(() => horizonDistanceKm(hr, ke), [hr, ke]);
  const minimum = smoothPath(dKm, ht, hr, ke);
  const { clear, dLos, bMax, midClearance } = minimum;
  const dLosGeom = useMemo(() => losDistanceKm(ht, hr, 1), [ht, hr]);

  // FSPL & Free-Space Field Strength
  const fsplDb = useMemo(() => propFsplDb(freqGhz * 1e9, dKm * 1000), [freqGhz, dKm]);
  const eMv = useMemo(() => fieldStrengthMvPerM(eirpW, 1, dKm * 1000), [eirpW, dKm]);
  const eDbuv = useMemo(() => dbuvPerMFromMv(eMv), [eMv]);

  useEffect(() => {
    onGateG1?.(towerGateChecks(dKm, ht, hr, ke));
  }, [dKm, ke, ht, hr, onGateG1]);

  // Dual-view arc geometry from the exact same kernel function (Iron Rule #3)
  const arc = useMemo(() => rayArc(dKm, ht, hr, ke, 120), [dKm, ht, hr, ke]);

  const W = 820;
  const H = 260;
  const padL = 52;
  const padR = 46;
  const padT = 50;
  const padB = 32;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const earthSeries = view === 'equivalent_earth' ? arc.earthEquivM : arc.earthTrueM;
  const raySeries = view === 'equivalent_earth' ? arc.rayEquivM : arc.rayTrueM;

  const yMaxRaw = Math.max(ht, hr, ...earthSeries, ...raySeries, 40);
  const yMin = Math.min(-10, Math.floor(Math.min(...raySeries, ...earthSeries) / 10) * 10 - 10);
  const yMax = Math.ceil(yMaxRaw / 20) * 20 + 20;

  const toScreen = (x: number, y: number): [number, number] => [
    padL + (x / Math.max(1e-6, dKm)) * plotW,
    padT + plotH * (1 - (y - yMin) / Math.max(1e-6, yMax - yMin)),
  ];

  // Vertical exaggeration badge (Iron Rule #2)
  const pxPerMVert = plotH / (yMax - yMin);
  const pxPerMHoriz = plotW / (dKm * 1000);
  const exaggeration = Math.max(1, Math.round(pxPerMVert / Math.max(1e-9, pxPerMHoriz)));

  const earthPoly =
    arc.xKm
      .map((x, i) => {
        const [sx, sy] = toScreen(x, earthSeries[i]);
        return `${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`;
      })
      .join(' ') +
    ` L${toScreen(dKm, yMin)[0].toFixed(1)},${toScreen(dKm, yMin)[1].toFixed(1)} L${toScreen(0, yMin)[0].toFixed(1)},${toScreen(0, yMin)[1].toFixed(1)} Z`;

  const rayPath = arc.xKm
    .map((x, i) => {
      const [sx, sy] = toScreen(x, raySeries[i]);
      return `${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`;
    })
    .join(' ');

  const [txBx, txBy] = toScreen(0, earthSeries[0]);
  const [txTx, txTy] = toScreen(0, raySeries[0]);
  const [rxBx, rxBy] = toScreen(dKm, earthSeries[earthSeries.length - 1]);
  const [rxTx, rxTy] = toScreen(dKm, raySeries[raySeries.length - 1]);
  const midIdx = Math.floor(arc.xKm.length / 2);
  const [midX, midEarthY] = toScreen(arc.xKm[midIdx], earthSeries[midIdx]);
  const [, midRayY] = toScreen(arc.xKm[midIdx], raySeries[midIdx]);
  const minEarth = view === 'true_earth'
    ? earthBulgeM(minimum.xKm, dKm - minimum.xKm, 1)
    : minimum.bulge;
  const [minX, minEarthY] = toScreen(minimum.xKm, minEarth);
  const [, minRayY] = toScreen(minimum.xKm, minEarth + minimum.clearance);
  const minColor = clear === false ? 'var(--c-warn)' : 'var(--c-ink)';
  const minText = `距发射端 ${minimum.xKm.toFixed(2)} km，最小余隙约 ${minimum.clearance.toFixed(2)} m`;

  const horizBarKm = dKm >= 40 ? 10 : dKm >= 10 ? 2 : 0.5;
  const vertBarM = yMax >= 160 ? 50 : 20;

  return (
    <MathProse>
    <div className="sb" id="ch09-s2">
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">S2 · 曲率与视距</span>
          <span className="sb-title">等效地球半径 k_e、无线电视距与自由空间场强</span>
        </div>
        <div className="sb-h-r">
          <button
            type="button"
            className={`ibtn sm${view === 'equivalent_earth' ? ' on' : ''}`}
            onClick={() => setView('equivalent_earth')}
          >
            等效地球 + 直线射线
          </button>
          <button
            type="button"
            className={`ibtn sm${view === 'true_earth' ? ' on' : ''}`}
            onClick={() => setView('true_earth')}
          >
            真实地球 + 弯曲射线
          </button>
        </div>
      </div>

      {/* k_e quick selector */}
      <div className="sb-ctrl" style={{ borderBottom: '1px solid var(--c-rule)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, width: '100%' }}>
          {KE_BUTTONS.map((btn) => {
            const active =
              (!Number.isFinite(btn.value) && !Number.isFinite(ke)) ||
              (Number.isFinite(btn.value) && Number.isFinite(ke) && Math.abs(ke - btn.value) < 1e-6);
            return (
              <button
                key={btn.label}
                type="button"
                className={`ibtn sm${active ? ' on' : ''}`}
                onClick={() => setDNdh(gradientFromKe(btn.value))}
              >
                {btn.label}
              </button>
            );
          })}
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setLinkTowers(true);
              setDKm(60);
              setDNdh(gradientFromKe(4 / 3));
              setHt(30);
              setHr(30);
            }}
          >
            载入 G1 场景（60 km）
          </button>
          <button type="button" className="ibtn sm" onClick={() => {
            setLinkTowers(false); setDKm(20); setHt(30); setHr(1.5); setFreqGhz(.9); setEirpW(1000);
            setDNdh(gradientFromKe(4/3)); setView('equivalent_earth');
          }}>复位到 20 km</button>
          <button type="button" className="ibtn sm" aria-pressed={dKm === 30} onClick={() => setDKm(30)}>只改到 30 km</button>
        </div>
      </div>

      <div className="r9-state" data-no-math="true">
        <label><input type="checkbox" checked={linkTowers} onChange={e => {
          setLinkTowers(e.target.checked); if (e.target.checked) setHr(ht);
        }}/> 两塔等高</label>
        <span>跨度 {dKm.toFixed(1)} km · 几何视距 {dLosGeom.toFixed(2)} km · 无线电视距 {Number.isFinite(dLos) ? dLos.toFixed(2)+' km' : '超出常规视距模型'}</span>
        {clear !== null && <b>{clear ? '全线通视，尚未校核菲涅耳区' : '距通视还差 ' + ((dKm - dLos) < .005 ? '不到 5 m' : (dKm - dLos).toFixed(2) + ' km')}</b>}
      </div>
      <div className="sb-ctrl">
        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>折射度梯度 dN/dh</span>
            <span className="num">
              {Number(dNdh.toFixed(2))} N/km → k_e={Number.isFinite(ke) ? ke.toFixed(2) : '∞'}
            </span>
          </div>
          <input
            type="range"
            aria-label="折射度梯度 N/km"
            min={-157}
            max={78.5}
            step={0.5}
            value={dNdh}
            onChange={(e) => setDNdh(Math.max(gradientFromKe(Infinity), Number(e.target.value)))}
          />
        </div>

        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>发射塔高 h_t</span>
            <span className="num">{ht.toFixed(1)} m</span>
          </div>
          <input type="range" aria-label="发射天线高度 m" min={1} max={180} step={0.5} value={ht} onChange={e => { setHt(+e.target.value); if (linkTowers) setHr(+e.target.value); }} />
        </div>

        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>接收塔高 h_r</span>
            <span className="num">{hr.toFixed(1)} m</span>
          </div>
          <input type="range" aria-label="接收天线高度 m" min={linkTowers ? 1 : 0} max={180} step={0.5} value={hr} onChange={e => { setHr(+e.target.value); if (linkTowers) setHt(+e.target.value); }} />
        </div>

        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>路径距离 d</span>
            <span className="num">{dKm.toFixed(1)} km</span>
          </div>
          <input type="range" aria-label="路径距离 km" min={1} max={120} step={0.5} value={dKm} onChange={(e) => setDKm(Number(e.target.value))} />
        </div>

        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>工作频率 f（用于 FSPL）</span>
            <span className="num">{freqGhz >= 1 ? `${freqGhz.toFixed(2)} GHz` : `${(freqGhz * 1000).toFixed(0)} MHz`}</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={12}
            step={0.1}
            value={freqGhz}
            onChange={(e) => setFreqGhz(Number(e.target.value))}
          />
        </div>
      </div>

      <div className="sb-b" style={{ padding: 14 }}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-paper)', borderRadius: 6, border: '1px solid var(--c-rule)' }}
          role="img"
          aria-label={`地球曲率与无线电视距剖面图（${view === 'equivalent_earth' ? '等效地球直线视图' : '真实地球弯曲射线视图'}，纵向夸张 ×${exaggeration}）。${minText}`}
        >
          {/* Grid */}
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const xVal = f * dKm;
            const [sx] = toScreen(xVal, 0);
            return (
              <g key={f}>
                <line x1={sx} y1={padT} x2={sx} y2={padT + plotH} stroke="var(--c-rule)" strokeWidth="0.7" strokeDasharray="3 3" />
                <text x={sx} y={H - 10} textAnchor="middle" fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                  {Number(xVal.toFixed(3))} km
                </text>
              </g>
            );
          })}

          {/* Earth fill */}
          <path d={earthPoly} fill="var(--c-medium-2)" fillOpacity="0.6" stroke="var(--c-ink2)" strokeWidth="1.5" />

          {/* Ray curve (straight in equiv view, curved in true view) */}
          <path
            d={rayPath}
            fill="none"
            stroke={view === 'true_earth' ? 'var(--c-efield)' : 'var(--c-beam)'}
            strokeWidth="2.2"
          />

          {/* Midpoint clearance indicator */}
          <line
            x1={midX}
            y1={midEarthY}
            x2={midX}
            y2={midRayY}
            stroke={midClearance >= 0 ? 'var(--c-ok)' : 'var(--c-warn)'}
            strokeWidth="2"
            strokeDasharray="3 2"
          />
          <text
            x={W / 2} y={19} textAnchor="middle"
            fontSize="12" fontWeight="600" fill="var(--c-ink)"
          >
            虚线 · 中点余隙 {midClearance.toFixed(2)} m
          </text>

          {/* Towers */}
          <line x1={txBx} y1={txBy} x2={txTx} y2={txTy} stroke="var(--c-ink)" strokeWidth="2.4" />
          <circle cx={txTx} cy={txTy} r="4.5" fill="var(--c-beam)" />
          <text x={txTx + 8} y={Math.max(padT + 14, txTy - 5)} fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-ink)">
            Tx {ht.toFixed(1)}m
          </text>

          <line x1={rxBx} y1={rxBy} x2={rxTx} y2={rxTy} stroke="var(--c-ink)" strokeWidth="2.4" />
          <circle cx={rxTx} cy={rxTy} r="4.5" fill="var(--c-beam)" />
          <text x={rxTx - 8} y={Math.max(padT + 14, rxTy - 5)} textAnchor="end" fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-ink)">
            Rx {hr.toFixed(1)}m
          </text>

          {/* Mark the minimum on the ray, including a minimum at a tower. */}
          <g stroke={minColor} fill="none" strokeWidth="2">
            <title>{minText}</title>
            {Math.abs(minX - midX) > 2 && <line x1={minX} x2={minX} y1={minEarthY} y2={minRayY}/>}
            <circle cx={minX} cy={minRayY} r="6"/>
            <path d={`M${minX - 5},${minEarthY}h10`} />
          </g>
          <g transform={`translate(${padL}, 4)`}>
            <rect x="0" y="0" width="232" height="24" rx="4" fill="var(--c-panel)" fillOpacity="0.92" stroke="var(--c-rule2)" />
            <text x="10" y="15.5" fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-ink)">
              {view === 'equivalent_earth'
                ? `等效地球 a_e=${Number.isFinite(aeKm) ? aeKm.toFixed(0) + ' km' : '∞'} · 直线射线`
                : `真实地球 a=${EARTH_RADIUS_KM} km · 弯曲射线`}
            </text>
          </g>

          {/* Permanent Vertical Exaggeration Badge (Iron Rule #2) */}
          <g transform={`translate(${W - padR - 168}, 4)`}>
            <rect x="0" y="0" width="160" height="40" rx="4" fill="var(--c-panel)" fillOpacity="0.92" stroke="var(--c-rule2)" />
            <text x="8" y="14" fontSize="10.5" fontFamily="var(--f-mono)" fontWeight="600" fill="var(--c-ink)">
              纵向夸张 ×{exaggeration}
            </text>
            <text x="8" y="31" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
              水平 {horizBarKm} km · 竖直 {vertBarM} m
            </text>
          </g>
        </svg>

        <div className="r9-state" data-no-math="true">
          <b style={{ color: minColor }}>圆圈 · {minText}</b>
          <span>{clear === null
            ? '已到临界折射，常规视距公式不再给出有限距离。'
            : clear === false && midClearance >= 0
              ? '射线在中点处仍能越过地面，靠近矮塔时却已被地表挡住。'
              : '图上余隙采用抛物线近似。接近相切时，按两端地平线距离之和判断通视。'}</span>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(158px, 1fr))',
            gap: 8,
            marginTop: 12,
          }}
        >
          <div className="ro">
            <div className="ro-k">无线电视距 d_LoS</div>
            <div className="ro-v num" style={{ color: clear === null ? 'var(--c-ink)' : clear ? 'var(--c-ok)' : 'var(--c-warn)' }}>
              {Number.isFinite(dLos) ? `${dLos.toFixed(2)} km` : '超出常规模型'}
            </div>
            <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
              几何视距 {dLosGeom.toFixed(2)} km
            </div>
          </div>

          <div className="ro">
            <div className="ro-k">发射 / 接收地平线</div>
            <div className="ro-v num">
              {Number.isFinite(dhT) ? `${dhT.toFixed(2)} / ${dhR.toFixed(2)} km` : '∞'}
            </div>
            <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
              A1 丢 h² 差 {Number.isFinite(dhT) ? `${Math.abs(dhT - dhTApprox).toExponential(1)} km` : '0'}
            </div>
          </div>

          <div className="ro">
            <div className="ro-k">中点地球凸起 b_max</div>
            <div className="ro-v num">{bMax.toFixed(2)} m</div>
            <div style={{ fontSize: 11, color: midClearance >= 0 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
              中点余隙 {midClearance.toFixed(2)} m
            </div>
          </div>

          <div className="ro">
            <div className="ro-k">无遮挡参考损耗 L_fs</div>
            <div className="ro-v num">{fsplDb.toFixed(2)} dB</div>
            <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
              f={freqGhz.toFixed(2)} GHz, d={dKm.toFixed(1)} km
            </div>
          </div>

          <div className="ro">
            <div className="ro-k">无遮挡参考场强（EIRP={eirpW >= 1000 ? `${eirpW / 1000} kW` : `${eirpW} W`}）</div>
            <div className="ro-v num">
              {eMv.toFixed(2)} mV/m · {eDbuv.toFixed(1)} dBμV/m
            </div>
            <div style={{ display: 'flex', gap: 4, marginTop: 3 }}>
              {[1, 100, 1000].map((w) => (
                <button
                  key={w}
                  type="button"
                  className={`ibtn sm${eirpW === w ? ' on' : ''}`}
                  style={{ height: 20, fontSize: 10, padding: '0 6px' }}
                  onClick={() => setEirpW(w)}
                >
                  {w >= 1000 ? '1 kW' : `${w} W`}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
