import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Database, RotateCcw, Eye } from 'lucide-react';
import {
  dryWet,
  vaporPressure,
  refAtmosphere,
  modifiedRefractivity,
  classifyRefraction,
  buildProfilePreset,
  traceRayFan,
  detectDuct,
  trappingAngleDeg,
  cutoffWavelength,
  sampleProfile,
  parabolicHeightM,
  type ProfilePresetId,
} from '../../kernel/propAtmo/index';
import { MathProse } from '../RichText.tsx';

export interface S1ExternalPreset {
  seq: number;
  preset?: ProfilePresetId;
  gradient?: number;
  plotMode?: 'N' | 'M';
  freqGhz?: number;
  P?: number;
  T_c?: number;
  e?: number;
  ductThicknessM?: number;
  deltaM?: number;
  txHeightM?: number;
}

export interface S1GateStatus {
  localDmdh: number;
  localDndh: number;
  trappedRays: number;
  hasInversionIn50m: boolean;
  passed: boolean;
}

interface S1RefractionDuctProps {
  externalPreset?: S1ExternalPreset | null;
  onGateUpdate?: (status: S1GateStatus) => void;
  onOpenProvenance?: () => void;
}

const PRESET_OPTIONS: Array<{ id: ProfilePresetId; label: string }> = [
  { id: 'linear', label: '线性梯度' },
  { id: 'exponential', label: '参考指数大气' },
  { id: 'sub', label: '次折射 (+40)' },
  { id: 'super', label: '超折射 (−100)' },
  { id: 'evaporation_duct', label: '蒸发波导 (20m)' },
  { id: 'surface_duct', label: '表面波导 (100m)' },
  { id: 'elevated_duct', label: '悬空波导' },
];

export function S1RefractionDuct({
  externalPreset,
  onGateUpdate,
  onOpenProvenance,
}: S1RefractionDuctProps) {
  // Meteorology -> N mini-calculator
  const [pHpa, setPHpa] = useState(1013.25);
  const [tC, setTC] = useState(15);
  const [eMode, setEMode] = useState<'e' | 'rh'>('e');
  const [eHpa, setEHpa] = useState(10.2);
  const [rhPct, setRhPct] = useState(60);

  // Profile & ray tracer parameters
  const [preset, setPreset] = useState<ProfilePresetId>('linear');
  const [gradient, setGradient] = useState(-39);
  const [ductThicknessM, setDuctThicknessM] = useState(20);
  const [deltaM, setDeltaM] = useState(10);
  const [elevBaseM, setElevBaseM] = useState(300);
  const [txHeightM, setTxHeightM] = useState(15);
  const [freqGhz, setFreqGhz] = useState(10);
  const [plotMode, setPlotMode] = useState<'N' | 'M'>('M');
  const [earthView, setEarthView] = useState<'flat' | 'curved'>('flat');
  const [zoom200m, setZoom200m] = useState(false);
  const [showRefOverlay, setShowRefOverlay] = useState(true);
  const [showParabolic, setShowParabolic] = useState(false);

  // Apply external presets from D1/D2/M1/What-If
  useEffect(() => {
    if (!externalPreset) return;
    if (externalPreset.preset) {
      setPreset(externalPreset.preset);
      if (externalPreset.preset === 'evaporation_duct') {
        setDuctThicknessM(externalPreset.ductThicknessM ?? 20);
        setDeltaM(externalPreset.deltaM ?? 10);
        setTxHeightM(10);
        setZoom200m(true);
      } else if (externalPreset.preset === 'surface_duct') {
        setDuctThicknessM(externalPreset.ductThicknessM ?? 100);
        setDeltaM(externalPreset.deltaM ?? 30);
        setTxHeightM(20);
        setZoom200m(false);
      } else if (externalPreset.preset === 'elevated_duct') {
        setDuctThicknessM(externalPreset.ductThicknessM ?? 120);
        setDeltaM(externalPreset.deltaM ?? 25);
        setTxHeightM(320);
        setZoom200m(false);
      } else {
        setZoom200m(false);
      }
    }
    if (typeof externalPreset.gradient === 'number') {
      setPreset('linear');
      setGradient(externalPreset.gradient);
    }
    if (externalPreset.plotMode) setPlotMode(externalPreset.plotMode);
    if (typeof externalPreset.freqGhz === 'number') setFreqGhz(externalPreset.freqGhz);
    if (typeof externalPreset.P === 'number') setPHpa(externalPreset.P);
    if (typeof externalPreset.T_c === 'number') setTC(externalPreset.T_c);
    if (typeof externalPreset.e === 'number') {
      setEMode('e');
      setEHpa(externalPreset.e);
    }
    if (typeof externalPreset.txHeightM === 'number') setTxHeightM(externalPreset.txHeightM);
  }, [externalPreset]);

  const effectiveEHpa = eMode === 'e' ? eHpa : vaporPressure(rhPct, tC);
  const meteoRes = useMemo(() => dryWet(pHpa, tC + 273.15, effectiveEHpa), [pHpa, tC, effectiveEHpa]);

  const knots = useMemo(
    () =>
      buildProfilePreset(preset, {
        N0: 315,
        gradient,
        ductThicknessM,
        deltaM,
        elevatedBaseM: elevBaseM,
      }),
    [preset, gradient, ductThicknessM, deltaM, elevBaseM],
  );

  const ductInfo = useMemo(() => detectDuct(knots), [knots]);
  const txSample = useMemo(() => sampleProfile(knots, txHeightM), [knots, txHeightM]);
  const refClass = useMemo(() => classifyRefraction(txSample.dNdh), [txSample.dNdh]);

  // Check near-ground 50 m layer for Gate G1
  const lowLayerSample = useMemo(() => sampleProfile(knots, 10), [knots]);

  const xMaxKm = zoom200m ? 120 : 200;
  const hCeilForTrace = zoom200m ? 400 : 1400;
  const deferredKnots = useDeferredValue(knots);
  const deferredTxHeightM = useDeferredValue(txHeightM);
  const rayFan = useMemo(
    () => traceRayFan(deferredKnots, deferredTxHeightM, 0.5, 21, xMaxKm, hCeilForTrace),
    [deferredKnots, deferredTxHeightM, xMaxKm, hCeilForTrace],
  );
  const rays = rayFan.rays;

  const trappedRays = useMemo(() => rays.filter((r) => r.isTrapped), [rays]);
  const maxTrappedRangeKm = useMemo(() => {
    if (trappedRays.length === 0) return 0;
    return Math.max(...trappedRays.map((r) => r.reachKm));
  }, [trappedRays]);

  // Radio LoS for standard k_e = 4/3 (Ch09 reference: 4.12 * sqrt(h_t))
  const stdLosKm = 4.12 * Math.sqrt(Math.max(1, txHeightM));

  // Cutoff wavelength & frequency
  const cutoff = useMemo(() => {
    if (!ductInfo.hasDuct) return null;
    const c = cutoffWavelength(ductInfo.thicknessM, ductInfo.deltaM);
    const lambdaCurrent = 0.299792458 / Math.max(0.05, freqGhz);
    return {
      ...c,
      thetaCDeg: trappingAngleDeg(ductInfo.deltaM),
      lambdaCurrent,
      isFrequencyTrapped: freqGhz >= c.fMinGhz,
    };
  }, [ductInfo, freqGhz]);

  // Notify Gate G1 status
  useEffect(() => {
    if (!onGateUpdate) return;
    const hasInversionIn50m = lowLayerSample.dMdh < 0 || (ductInfo.hasDuct && ductInfo.bottomM <= 50);
    onGateUpdate({
      localDmdh: lowLayerSample.dMdh,
      localDndh: lowLayerSample.dNdh,
      trappedRays: trappedRays.length,
      hasInversionIn50m,
      passed: hasInversionIn50m && trappedRays.length >= 1,
    });
  }, [lowLayerSample, ductInfo, trappedRays.length, onGateUpdate]);

  // Plotting bounds
  const hMaxM = zoom200m ? 200 : 1200;
  const profW = 290;
  const profH = 330;
  const padL = 44;
  const padR = 14;
  const padT = 16;
  const padB = 34;

  // Profile curves sampled across [0, hMaxM]
  const profileCurve = useMemo(() => {
    const pts: Array<{ hM: number; val: number; refVal: number; dMdh: number }> = [];
    const nPts = 120;
    for (let i = 0; i <= nPts; i++) {
      const hM = (hMaxM * i) / nPts;
      const s = sampleProfile(knots, hM);
      const refN = refAtmosphere(hM / 1000);
      const refM = modifiedRefractivity(refN, hM / 1000);
      pts.push({
        hM,
        val: plotMode === 'M' ? s.M : s.N,
        refVal: plotMode === 'M' ? refM : refN,
        dMdh: s.dMdh,
      });
    }
    return pts;
  }, [knots, hMaxM, plotMode]);

  const xBounds = useMemo(() => {
    let mn = Infinity;
    let mx = -Infinity;
    for (const p of profileCurve) {
      mn = Math.min(mn, p.val, showRefOverlay ? p.refVal : p.val);
      mx = Math.max(mx, p.val, showRefOverlay ? p.refVal : p.val);
    }
    const span = Math.max(20, mx - mn);
    return { min: mn - span * 0.1, max: mx + span * 0.1 };
  }, [profileCurve, showRefOverlay]);

  const mapProfX = (v: number) =>
    padL + ((v - xBounds.min) / Math.max(1e-6, xBounds.max - xBounds.min)) * (profW - padL - padR);
  const mapProfY = (hM: number) => profH - padB - (hM / hMaxM) * (profH - padT - padB);

  const profPath = profileCurve
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mapProfX(p.val).toFixed(1)} ${mapProfY(p.hM).toFixed(1)}`)
    .join(' ');
  const refPath = profileCurve
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mapProfX(p.refVal).toFixed(1)} ${mapProfY(p.hM).toFixed(1)}`)
    .join(' ');

  // Highlight dM/dh < 0 segments on profile
  const inversionSegments = useMemo(() => {
    const segs: string[] = [];
    let cur: string[] = [];
    for (let i = 0; i < profileCurve.length; i++) {
      const p = profileCurve[i];
      if (p.dMdh < -0.5) {
        cur.push(`${cur.length === 0 ? 'M' : 'L'} ${mapProfX(p.val).toFixed(1)} ${mapProfY(p.hM).toFixed(1)}`);
      } else if (cur.length > 1) {
        segs.push(cur.join(' '));
        cur = [];
      } else {
        cur = [];
      }
    }
    if (cur.length > 1) segs.push(cur.join(' '));
    return segs;
  }, [profileCurve, xBounds, hMaxM]);

  // Ray tracing canvas coordinates (right panel)
  const rayW = 680;
  const rayH = 330;
  const rPadL = 46;
  const rPadR = 16;
  const rPadT = 16;
  const rPadB = 34;

  const mapRayX = (xKm: number) => rPadL + (xKm / xMaxKm) * (rayW - rPadL - rPadR);
  const mapRayY = (hM: number, xKm = 0) => {
    // In curved Earth view, drop surface by x^2 / (2 a) visually exaggerated slightly for readability
    const dropM = earthView === 'curved' ? ((xKm * xKm) / (2 * 6371)) * 1000 * 0.35 : 0;
    const effH = hM - dropM;
    return rayH - rPadB - (effH / hMaxM) * (rayH - rPadT - rPadB);
  };

  // Horizontal parabolic comparison curve (D2-s2)
  const parabolicPath = useMemo(() => {
    if (!showParabolic) return '';
    const pts: string[] = [];
    for (let i = 0; i <= 40; i++) {
      const xKm = (xMaxKm * i) / 40;
      const hM = parabolicHeightM(txHeightM, 0, txSample.dMdh, xKm);
      if (hM >= 0 && hM <= hMaxM * 1.1) {
        pts.push(`${pts.length === 0 ? 'M' : 'L'} ${mapRayX(xKm).toFixed(1)} ${mapRayY(hM, xKm).toFixed(1)}`);
      }
    }
    return pts.join(' ');
  }, [showParabolic, xMaxKm, txHeightM, txSample.dMdh, hMaxM, earthView]);

  const groundCurvePath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 40; i++) {
      const xKm = (xMaxKm * i) / 40;
      pts.push(`${i === 0 ? 'M' : 'L'} ${mapRayX(xKm).toFixed(1)} ${mapRayY(0, xKm).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [xMaxKm, earthView, hMaxM]);

  return (
    <MathProse>
    <div className="sandbox" id="sandbox-S1">
      <div className="sb-h">
        <div className="sb-title">
          <span className="tag">S1</span>
          <span>折射率剖面与射线弯曲台（球面分层斯涅尔追踪）</span>
        </div>
        <div className="sb-acts">
          <button
            type="button"
            className={`ibtn sm${plotMode === 'M' ? ' active' : ''}`}
            onClick={() => setPlotMode((m) => (m === 'M' ? 'N' : 'M'))}
          >
            剖面：{plotMode === 'M' ? '修正折射率 M' : '折射率 N'}
          </button>
          <button
            type="button"
            className={`ibtn sm${earthView === 'curved' ? ' active' : ''}`}
            onClick={() => setEarthView((v) => (v === 'flat' ? 'curved' : 'flat'))}
          >
            <Eye size={12} /> {earthView === 'flat' ? '展平地球' : '弯曲地球'}
          </button>
          <button
            type="button"
            className={`ibtn sm${zoom200m ? ' active' : ''}`}
            onClick={() => setZoom200m((z) => !z)}
          >
            高度：{zoom200m ? '0–200 m' : '0–1.2 km'}
          </button>
          {onOpenProvenance && (
            <button type="button" className="ibtn sm" onClick={onOpenProvenance}>
              <Database size={12} /> 数据来源
            </button>
          )}
          <button
            type="button"
            className="ibtn sm"
            onClick={() => {
              setPreset('linear');
              setGradient(-39);
              setTxHeightM(15);
              setFreqGhz(10);
              setPlotMode('M');
              setEarthView('flat');
              setZoom200m(false);
              setPHpa(1013.25);
              setTC(15);
              setEMode('e');
              setEHpa(10.2);
            }}
          >
            <RotateCcw size={12} /> 复位
          </button>
        </div>
      </div>

      {/* Top Strip: "气象 -> N" Mini Calculator */}
      <div
        style={{
          padding: '10px 16px',
          borderBottom: '1px solid var(--c-rule)',
          background: 'var(--c-sunk)',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
          gap: 12,
          alignItems: 'center',
        }}
      >
        <div style={{ fontSize: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
            <span style={{ color: 'var(--c-ink2)' }}>气压 P</span>
            <span className="num" style={{ fontWeight: 600 }}>{pHpa.toFixed(1)} hPa</span>
          </div>
          <input type="range" min={500} max={1050} step={1} value={pHpa} onChange={(e) => setPHpa(Number(e.target.value))} style={{ width: '100%' }} />
        </div>
        <div style={{ fontSize: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
            <span style={{ color: 'var(--c-ink2)' }}>气温 T</span>
            <span className="num" style={{ fontWeight: 600 }}>{tC.toFixed(0)} ℃ ({(tC + 273.15).toFixed(1)} K)</span>
          </div>
          <input type="range" min={-30} max={45} step={1} value={tC} onChange={(e) => setTC(Number(e.target.value))} style={{ width: '100%' }} />
        </div>
        <div style={{ fontSize: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
            <button
              type="button"
              className="ibtn sm"
              style={{ padding: '1px 6px', fontSize: 11 }}
              onClick={() => setEMode((m) => (m === 'e' ? 'rh' : 'e'))}
            >
              {eMode === 'e' ? '水汽压 e' : '相对湿度 RH'}
            </button>
            <span className="num" style={{ fontWeight: 600 }}>
              {eMode === 'e' ? `${eHpa.toFixed(1)} hPa` : `${rhPct}% (${effectiveEHpa.toFixed(1)} hPa)`}
            </span>
          </div>
          {eMode === 'e' ? (
            <input type="range" min={0} max={50} step={0.2} value={eHpa} onChange={(e) => setEHpa(Number(e.target.value))} style={{ width: '100%' }} />
          ) : (
            <input type="range" min={0} max={100} step={2} value={rhPct} onChange={(e) => setRhPct(Number(e.target.value))} style={{ width: '100%' }} />
          )}
        </div>
        <div
          style={{
            padding: '6px 10px',
            borderRadius: 6,
            background: 'var(--c-paper)',
            border: '1px solid var(--c-rule)',
            fontSize: 12,
          }}
        >
          <div style={{ color: 'var(--c-ink3)', fontSize: 11 }}>气象 → 折射率 N（P.453）</div>
          <div className="num" style={{ fontWeight: 700, fontSize: 15, color: 'var(--c-geom)' }}>
            N = {meteoRes.N.toFixed(1)}
            <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--c-ink2)', marginLeft: 6 }}>
              干 {meteoRes.dry.toFixed(1)} + 湿 {meteoRes.wet.toFixed(1)}
            </span>
          </div>
        </div>
      </div>

      {/* Preset selector strip */}
      <div
        style={{
          padding: '10px 16px',
          borderBottom: '1px solid var(--c-rule)',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          flexWrap: 'wrap',
        }}
      >
        <span style={{ fontSize: 12, color: 'var(--c-ink3)', marginRight: 4 }}>剖面预设：</span>
        {PRESET_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={`ibtn sm${preset === opt.id ? ' active' : ''}`}
            onClick={() => {
              setPreset(opt.id);
              if (opt.id === 'sub') setGradient(40);
              if (opt.id === 'super') setGradient(-100);
              if (opt.id === 'evaporation_duct') {
                setDuctThicknessM(20);
                setDeltaM(10);
                setTxHeightM(10);
                setZoom200m(true);
              } else if (opt.id === 'surface_duct') {
                setDuctThicknessM(100);
                setDeltaM(30);
                setTxHeightM(20);
                setZoom200m(false);
              } else if (opt.id === 'elevated_duct') {
                setDuctThicknessM(120);
                setDeltaM(25);
                setTxHeightM(320);
                setZoom200m(false);
              }
            }}
          >
            {opt.label}
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <label style={{ fontSize: 11.5, color: 'var(--c-ink2)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <input type="checkbox" checked={showRefOverlay} onChange={(e) => setShowRefOverlay(e.target.checked)} />
          叠加参考大气 (A1)
        </label>
        <label style={{ fontSize: 11.5, color: 'var(--c-ink2)', display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 8 }}>
          <input type="checkbox" checked={showParabolic} onChange={(e) => setShowParabolic(e.target.checked)} />
          抛物线近似 (A2)
        </label>
      </div>

      {/* Main 2-panel visualization: Left 30% Profile, Right 70% Ray Tracing */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(240px, 30%) minmax(0, 70%)',
          gap: 0,
        }}
        className="ch10-s1-grid"
      >
        {/* Left: N(h) / M(h) Profile */}
        <div style={{ borderRight: '1px solid var(--c-rule)', padding: '8px 8px 4px', background: 'var(--c-paper)' }}>
          <svg viewBox={`0 0 ${profW} ${profH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {/* Duct band shading */}
            {ductInfo.hasDuct && (
              <rect
                x={padL}
                y={mapProfY(Math.min(hMaxM, ductInfo.topM))}
                width={profW - padL - padR}
                height={Math.max(4, mapProfY(ductInfo.bottomM) - mapProfY(Math.min(hMaxM, ductInfo.topM)))}
                fill="var(--c-warn)"
                fillOpacity="0.12"
              />
            )}

            {/* Grid & Axes */}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const hM = hMaxM * f;
              const y = mapProfY(hM);
              return (
                <g key={f}>
                  <line x1={padL} y1={y} x2={profW - padR} y2={y} stroke="var(--c-rule)" strokeWidth="1" />
                  <text x={padL - 5} y={y + 3} textAnchor="end" fontSize="10" fill="var(--c-ink3)" className="num">
                    {hM >= 1000 ? `${(hM / 1000).toFixed(1)}k` : `${hM.toFixed(0)}m`}
                  </text>
                </g>
              );
            })}
            <line x1={padL} y1={padT} x2={padL} y2={profH - padB} stroke="var(--c-ink3)" strokeWidth="1.2" />
            <line x1={padL} y1={profH - padB} x2={profW - padR} y2={profH - padB} stroke="var(--c-ink3)" strokeWidth="1.2" />

            {/* Reference exponential atmosphere dashed */}
            {showRefOverlay && (
              <path d={refPath} fill="none" stroke="var(--c-ink3)" strokeWidth="1.3" strokeDasharray="4 4" />
            )}

            {/* Main profile */}
            <path d={profPath} fill="none" stroke="var(--c-geom)" strokeWidth="2.4" />

            {/* Highlight dM/dh < 0 inversion in --c-warn */}
            {inversionSegments.map((d, idx) => (
              <path key={idx} d={d} fill="none" stroke="var(--c-warn)" strokeWidth="3.6" />
            ))}

            {/* Tx height marker */}
            <line
              x1={padL}
              y1={mapProfY(Math.min(hMaxM, txHeightM))}
              x2={profW - padR}
              y2={mapProfY(Math.min(hMaxM, txHeightM))}
              stroke="var(--c-beam)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <circle
              cx={mapProfX(plotMode === 'M' ? txSample.M : txSample.N)}
              cy={mapProfY(Math.min(hMaxM, txHeightM))}
              r="4"
              fill="var(--c-beam)"
            />

            {/* Axis label */}
            <text x={(padL + profW - padR) / 2} y={profH - 8} textAnchor="middle" fontSize="11" fill="var(--c-ink2)" fontWeight="600">
              {plotMode === 'M' ? '修正折射率 M (红段 dM/dh < 0 即波导)' : '折射率 N 单位'}
            </text>
            <text x={padL + 4} y={profH - padB + 12} fontSize="9.5" fill="var(--c-ink3)" className="num">
              {xBounds.min.toFixed(0)}
            </text>
            <text x={profW - padR} y={profH - padB + 12} textAnchor="end" fontSize="9.5" fill="var(--c-ink3)" className="num">
              {xBounds.max.toFixed(0)}
            </text>
          </svg>
        </div>

        {/* Right: Ray Tracing */}
        <div style={{ padding: '8px 8px 4px', background: 'var(--c-paper)' }}>
          <svg viewBox={`0 0 ${rayW} ${rayH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            <defs>
              <linearGradient id="ch10-s1-tropo" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="var(--c-medium-4)" stopOpacity="0.22" />
                <stop offset="100%" stopColor="var(--c-medium-4)" stopOpacity="0.02" />
              </linearGradient>
              <pattern id="ch10-duct-stripe" width="8" height="6" patternUnits="userSpaceOnUse">
                <line x1="0" y1="3" x2="8" y2="3" stroke="var(--c-warn)" strokeWidth="1" strokeOpacity="0.3" />
              </pattern>
            </defs>

            <rect x={rPadL} y={rPadT} width={rayW - rPadL - rPadR} height={rayH - rPadT - rPadB} fill="url(#ch10-s1-tropo)" />

            {/* Duct layer shading */}
            {ductInfo.hasDuct && (
              <g>
                <rect
                  x={rPadL}
                  y={mapRayY(Math.min(hMaxM, ductInfo.topM))}
                  width={rayW - rPadL - rPadR}
                  height={Math.max(5, mapRayY(ductInfo.bottomM) - mapRayY(Math.min(hMaxM, ductInfo.topM)))}
                  fill="url(#ch10-duct-stripe)"
                />
                <line
                  x1={rPadL}
                  y1={mapRayY(Math.min(hMaxM, ductInfo.topM))}
                  x2={rayW - rPadR}
                  y2={mapRayY(Math.min(hMaxM, ductInfo.topM))}
                  stroke="var(--c-warn)"
                  strokeWidth="1.2"
                  strokeDasharray="5 3"
                />
                <text x={rayW - rPadR - 6} y={mapRayY(Math.min(hMaxM, ductInfo.topM)) - 4} textAnchor="end" fontSize="10.5" fill="var(--c-warn)" fontWeight="600">
                  波导顶 {ductInfo.topM.toFixed(0)} m (ΔM = {ductInfo.deltaM.toFixed(1)})
                </text>
              </g>
            )}

            {/* Grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const xKm = xMaxKm * f;
              const x = mapRayX(xKm);
              return (
                <g key={f}>
                  <line x1={x} y1={rPadT} x2={x} y2={rayH - rPadB} stroke="var(--c-rule)" strokeWidth="1" />
                  <text x={x} y={rayH - rPadB + 14} textAnchor="middle" fontSize="10" fill="var(--c-ink3)" className="num">
                    {xKm.toFixed(0)} km
                  </text>
                </g>
              );
            })}

            {/* Standard LoS vertical marker */}
            {stdLosKm < xMaxKm && (
              <g>
                <line
                  x1={mapRayX(stdLosKm)}
                  y1={rPadT}
                  x2={mapRayX(stdLosKm)}
                  y2={rayH - rPadB}
                  stroke="var(--c-ink3)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <text x={mapRayX(stdLosKm) + 4} y={rPadT + 12} fontSize="10" fill="var(--c-ink3)">
                  第 9 章标准视距 {stdLosKm.toFixed(1)} km
                </text>
              </g>
            )}

            {/* Traced ray fan (21 rays) */}
            {rays.map((ray, rIdx) => {
              const d = ray.points
                .filter((pt) => pt.hM <= hMaxM * 1.05)
                .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mapRayX(pt.xKm).toFixed(1)} ${mapRayY(pt.hM, pt.xKm).toFixed(1)}`)
                .join(' ');
              if (!d) return null;
              return (
                <path
                  key={rIdx}
                  d={d}
                  fill="none"
                  stroke={ray.isTrapped ? 'var(--c-warn)' : 'var(--c-beam)'}
                  strokeWidth={ray.isTrapped ? 2.1 : 1.1}
                  strokeOpacity={ray.isTrapped ? 0.92 : 0.45}
                />
              );
            })}

            {/* Optional parabolic approximation overlay */}
            {showParabolic && parabolicPath && (
              <path d={parabolicPath} fill="none" stroke="var(--c-ok)" strokeWidth="2.2" strokeDasharray="6 3" />
            )}

            {/* Ground surface */}
            <path d={groundCurvePath} fill="none" stroke="var(--c-ink2)" strokeWidth="2" />

            {/* Tx tower dot */}
            <circle cx={mapRayX(0)} cy={mapRayY(txHeightM, 0)} r="4.5" fill="var(--c-warn)" stroke="var(--c-paper)" strokeWidth="1.5" />

            {/* Axis labels */}
            <text x={(rPadL + rayW - rPadR) / 2} y={rayH - 4} textAnchor="middle" fontSize="11" fill="var(--c-ink2)">
              水平传播距离 (红粗线 = 被波导陷获射线，蓝细线 = 逸出射线)
            </text>
          </svg>
        </div>
      </div>

      {/* Parameter sliders */}
      <div className="ctrl-grid" style={{ padding: '12px 16px', borderTop: '1px solid var(--c-rule)' }}>
        {preset === 'linear' && (
          <label className="ctrl">
            <span>
              折射率梯度 dN/dh <strong className="num">{gradient} N/km</strong>
            </span>
            <input
              type="range"
              min={-350}
              max={100}
              step={1}
              value={gradient}
              onChange={(e) => setGradient(Number(e.target.value))}
            />
          </label>
        )}
        {(preset === 'evaporation_duct' || preset === 'surface_duct' || preset === 'elevated_duct') && (
          <>
            <label className="ctrl">
              <span>
                波导厚度 d <strong className="num">{ductThicknessM} m</strong>
              </span>
              <input
                type="range"
                min={5}
                max={preset === 'evaporation_duct' ? 40 : 250}
                step={5}
                value={ductThicknessM}
                onChange={(e) => setDuctThicknessM(Number(e.target.value))}
              />
            </label>
            <label className="ctrl">
              <span>
                M 落差 ΔM <strong className="num">{deltaM} M</strong>
              </span>
              <input
                type="range"
                min={2}
                max={50}
                step={1}
                value={deltaM}
                onChange={(e) => setDeltaM(Number(e.target.value))}
              />
            </label>
            {preset === 'elevated_duct' && (
              <label className="ctrl">
                <span>
                  悬空底高 <strong className="num">{elevBaseM} m</strong>
                </span>
                <input
                  type="range"
                  min={150}
                  max={700}
                  step={20}
                  value={elevBaseM}
                  onChange={(e) => setElevBaseM(Number(e.target.value))}
                />
              </label>
            )}
          </>
        )}
        <label className="ctrl">
          <span>
            发射高度 h_t <strong className="num">{txHeightM} m</strong>
          </span>
          <input
            type="range"
            min={2}
            max={zoom200m ? 180 : 800}
            step={1}
            value={Math.min(txHeightM, zoom200m ? 180 : 800)}
            onChange={(e) => setTxHeightM(Number(e.target.value))}
          />
        </label>
        <label className="ctrl">
          <span>
            工作频率（截止判别） <strong className="num">{freqGhz.toFixed(1)} GHz</strong>
          </span>
          <input
            type="range"
            min={0.2}
            max={30}
            step={0.2}
            value={freqGhz}
            onChange={(e) => setFreqGhz(Number(e.target.value))}
          />
        </label>
      </div>

      {/* Live readouts */}
      <div className="ro-grid" style={{ padding: '10px 16px 14px', borderTop: '1px solid var(--c-rule)' }}>
        <div className="ro">
          <div className="ro-l">发射处梯度 dN/dh · dM/dh</div>
          <div className="ro-v num">
            {txSample.dNdh.toFixed(0)} · {txSample.dMdh.toFixed(0)}
          </div>
          <div className="ro-s">{refClass.label}</div>
        </div>
        <div className="ro">
          <div className="ro-l">局部等效地球因子 k_e</div>
          <div className="ro-v num">
            {Math.abs(refClass.ke) > 1e4 ? '∞ (平地)' : refClass.ke.toFixed(2)}
          </div>
          <div className="ro-s">
            曲率半径 {Math.abs(refClass.rayRadiusKm) > 1e6 ? '∞' : `${(Math.abs(refClass.rayRadiusKm) / 1000).toFixed(1)}k km`}
          </div>
        </div>
        <div className="ro">
          <div className="ro-l">陷获射线 / 陷获角 θ_c</div>
          <div className="ro-v num" style={{ color: trappedRays.length > 0 ? 'var(--c-warn)' : 'var(--c-ink)' }}>
            {trappedRays.length} / 21 条
          </div>
          <div className="ro-s">
            {cutoff ? `θ_c = ${cutoff.thetaCDeg.toFixed(2)}° · 远超视距 ${(maxTrappedRangeKm / Math.max(1, stdLosKm)).toFixed(1)}×` : '无波导陷获'}
          </div>
        </div>
        <div className="ro">
          <div className="ro-l">截止频率 f_min（经验式 A3）</div>
          <div className="ro-v num">
            {cutoff ? `${cutoff.fMinGhz.toFixed(2)} GHz` : '—'}
          </div>
          <div className="ro-s" style={{ color: cutoff ? (cutoff.isFrequencyTrapped ? 'var(--c-ok)' : 'var(--c-warn)') : 'var(--c-ink3)' }}>
            {cutoff
              ? cutoff.isFrequencyTrapped
                ? `λ_max=${cutoff.lambdaMaxM.toFixed(2)}m · 当前 ${freqGhz.toFixed(1)} GHz 可陷获`
                : `当前 ${freqGhz.toFixed(1)} GHz 波长过长，波导关不住`
              : '调陡梯度至 dN/dh < −157 N/km'}
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
