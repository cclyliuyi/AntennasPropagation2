import { useStation } from '../../chapters/ch10/Sounding.tsx';
import { changeProbe, nearGroundGradient } from '../../chapters/ch10/air.ts';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Database, RotateCcw, Eye } from 'lucide-react';
import {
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
  { id: 'super', label: '超折射 (−110)' },
  { id: 'evaporation_duct', label: '蒸发波导 (20m)' },
  { id: 'surface_duct', label: '表面波导 (100m)' },
  { id: 'elevated_duct', label: '悬空波导' },
];

export function S1RefractionDuct({ externalPreset, onGateUpdate, onOpenProvenance }: S1RefractionDuctProps) {
  const { air, out, setAir } = useStation();
  const [useProbes, follow] = useState(true);
  const [span, setSpan] = useState(0.5);
  const [selected, select] = useState(10);
  useEffect(() => {
    follow(true);
    setPreset('linear');
  }, [air]);

  // Profile & ray tracer parameters
  const [preset, setPreset] = useState<ProfilePresetId>('linear');
  const [manual, setGradient] = useState(-39);
  const gradient = useProbes ? out.gradient : manual;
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
    follow(false);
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
        setElevBaseM(300);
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
    if (
      externalPreset.P !== undefined ||
      externalPreset.T_c !== undefined ||
      externalPreset.e !== undefined
    ) {
      setAir({
        ...air,
        bottom: changeProbe(
          air.bottom,
          {
            p: externalPreset.P ?? air.bottom.p,
            t: externalPreset.T_c ?? air.bottom.t,
            e: externalPreset.e ?? air.bottom.e,
          },
          false,
        ),
      });
    }
    if (typeof externalPreset.txHeightM === 'number') setTxHeightM(externalPreset.txHeightM);
  }, [externalPreset]);

  const knots = useMemo(
    () =>
      buildProfilePreset(preset, {
        N0: out.b,
        gradient,
        ductThicknessM,
        deltaM,
        elevatedBaseM: elevBaseM,
      }),
    [preset, out.b, gradient, ductThicknessM, deltaM, elevBaseM],
  );

  const ductInfo = useMemo(() => detectDuct(knots), [knots]);
  const txSample = useMemo(() => sampleProfile(knots, txHeightM), [knots, txHeightM]);
  const refClass = useMemo(() => classifyRefraction(txSample.dNdh), [txSample.dNdh]);

  // Check near-ground 50 m layer for Gate G1
  const lowLayerSample = useMemo(() => nearGroundGradient(knots), [knots]);
  const inversionBaseM = preset === 'elevated_duct' ? elevBaseM : 0;

  const xMaxKm = zoom200m ? 120 : 200;
  const hCeilForTrace = zoom200m ? 400 : 1400;
  const deferredKnots = useDeferredValue(knots);
  const deferredTxHeightM = useDeferredValue(txHeightM);
  const rayFan = useMemo(
    () => traceRayFan(deferredKnots, deferredTxHeightM, span, 21, xMaxKm, hCeilForTrace),
    [deferredKnots, deferredTxHeightM, span, xMaxKm, hCeilForTrace],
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
    if (!onGateUpdate || deferredKnots !== knots || deferredTxHeightM !== txHeightM) return;
    const { hasInversionIn50m } = lowLayerSample;
    onGateUpdate({
      localDmdh: lowLayerSample.dMdh,
      localDndh: lowLayerSample.dNdh,
      trappedRays: trappedRays.length,
      hasInversionIn50m,
      passed: hasInversionIn50m && trappedRays.length >= 1,
    });
  }, [lowLayerSample, trappedRays.length, onGateUpdate, deferredKnots, knots, deferredTxHeightM, txHeightM]);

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
    // Include knots so even the thinnest layer appears at exactly the plotted height.
    const heights = new Set(Array.from({ length: 121 }, (_, i) => hMaxM * i / 120));
    for (const p of knots) if (p.hM <= hMaxM) heights.add(p.hM);
    for (const hM of [...heights].sort((a, b) => a - b)) {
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

  // At an interior knot the sample gives the slope of the segment ending there.
  const inversionSegments = profileCurve.flatMap((p, i) => {
    if (!i || p.dMdh >= 0) return [];
    const prev = profileCurve[i - 1];
    return [`M ${mapProfX(prev.val)} ${mapProfY(prev.hM)} L ${mapProfX(p.val)} ${mapProfY(p.hM)}`];
  });

  // Ray tracing canvas coordinates (right panel)
  const rayW = 680;
  const rayH = 330;
  const rPadL = 46;
  const rPadR = 16;
  const rPadT = 16;
  const rPadB = 34;

  const mapRayX = (xKm: number) => rPadL + (xKm / xMaxKm) * (rayW - rPadL - rPadR);
  const mapRayY = (hM: number, xKm = 0) => {
    // Change the vertical origin for all heights together in the tangent frame.
    const dropM = earthView === 'curved' ? ((xKm * xKm) / (2 * 6371)) * 1000 : 0;
    const effH = hM - dropM;
    const base = earthView === 'curved' ? (xMaxKm * xMaxKm * 1000) / (2 * 6371) : 0;
    return rayH - rPadB - ((effH + base) / (hMaxM + base)) * (rayH - rPadT - rPadB);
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
            <span>分层大气中的 21 条射线</span>
          </div>
          <div className="sb-acts">
            <button
              type="button"
              className={`ibtn sm${plotMode === 'M' ? ' active' : ''}`}
              onClick={() => setPlotMode((m) => (m === 'M' ? 'N' : 'M'))}
            >
              剖面：{plotMode === 'M' ? '修正折射度 M' : '折射度 N'}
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
                setDuctThicknessM(20);
                setDeltaM(10);
                setTxHeightM(15);
                setFreqGhz(10);
                setPlotMode('M');
                setEarthView('flat');
                setZoom200m(false);
                follow(true);
                setSpan(0.5);
                select(10);
                setShowParabolic(false);
                setShowRefOverlay(true);
                setElevBaseM(300);
              }}
            >
              <RotateCcw size={12} /> 复位
            </button>
          </div>
        </div>

        <div className="at-ray-note">
          {useProbes ? (
            <>
              当前沿用上方探头。地面 N = {out.b.toFixed(2)}，G = {out.gradient.toFixed(2)}{' '}
              N/km。改变百米水汽压，射线扇也会改变。
            </>
          ) : (
            <>
              独立剖面对照，未修改上方气象数据。
              <button
                className="ibtn sm"
                onClick={() => {
                  setPreset('linear');
                  follow(true);
                }}
              >
                回到我的探空剖面
              </button>
            </>
          )}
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
              aria-pressed={!useProbes && preset === opt.id}
              className={`ibtn sm${!useProbes && preset === opt.id ? ' active' : ''}`}
              onClick={() => {
                follow(false);
                if (opt.id === 'linear') setGradient(Math.max(-350, Math.min(100, Math.round(gradient))));
                setPreset(opt.id);
                if (opt.id === 'sub') setGradient(40);
                if (opt.id === 'super') setGradient(-110);
                if (opt.id === 'evaporation_duct') {
                  setDuctThicknessM(20);
                  setDeltaM(10);
                  setTxHeightM(10);
                  setZoom200m(true);
                } else if (opt.id === 'surface_duct') {
                  setSpan(.5);
                  select(10);
                  setDuctThicknessM(100);
                  setDeltaM(30);
                  setTxHeightM(20);
                  setZoom200m(false);
                } else if (opt.id === 'elevated_duct') {
                  setDuctThicknessM(120);
                  setDeltaM(25);
                  setElevBaseM(300);
                  setTxHeightM(320);
                  setZoom200m(false);
                }
              }}
            >
              {opt.label}
            </button>
          ))}
          <span style={{ flex: 1 }} />
          <label
            style={{
              fontSize: 11.5,
              color: 'var(--c-ink2)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <input
              type="checkbox"
              checked={showRefOverlay}
              onChange={(e) => setShowRefOverlay(e.target.checked)}
            />
            叠加参考大气 (A1)
          </label>
          <label
            style={{
              fontSize: 11.5,
              color: 'var(--c-ink2)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              marginLeft: 8,
            }}
          >
            <input
              type="checkbox"
              checked={showParabolic}
              onChange={(e) => setShowParabolic(e.target.checked)}
            />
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
          <div
            style={{
              borderRight: '1px solid var(--c-rule)',
              padding: '8px 8px 4px',
              background: 'var(--c-paper)',
            }}
          >
            <svg
              aria-label="折射度剖面，拖动波导顶点可以改变厚度和强度"
              viewBox={`0 0 ${profW} ${profH}`}
              style={{ width: '100%', height: 'auto', display: 'block' }}
            >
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
                    <text
                      x={padL - 5}
                      y={y + 3}
                      textAnchor="end"
                      fontSize="10"
                      fill="var(--c-ink3)"
                      className="num"
                    >
                  {hM.toFixed(0)} m
                    </text>
                  </g>
                );
              })}
              <line
                x1={padL}
                y1={padT}
                x2={padL}
                y2={profH - padB}
                stroke="var(--c-ink3)"
                strokeWidth="1.2"
              />
              <line
                x1={padL}
                y1={profH - padB}
                x2={profW - padR}
                y2={profH - padB}
                stroke="var(--c-ink3)"
                strokeWidth="1.2"
              />

              {/* Reference exponential atmosphere dashed */}
              {showRefOverlay && (
                <path
                  d={refPath}
                  fill="none"
                  stroke="var(--c-ink3)"
                  strokeWidth="1.3"
                  strokeDasharray="4 4"
                />
              )}

              {/* Main profile */}
              <path d={profPath} fill="none" stroke="var(--c-geom)" strokeWidth="2.4" />

              {/* Highlight dM/dh < 0 inversion in --c-warn */}
              {inversionSegments.map((d, idx) => (
                <path key={idx} d={d} fill="none" stroke="var(--c-warn)" strokeWidth="3.6" />
              ))}

              {preset.endsWith('_duct') && ductInfo.topM <= hMaxM && (
                <circle
                  cx={mapProfX(
                    plotMode === 'M'
                      ? sampleProfile(knots, ductInfo.topM).M
                      : sampleProfile(knots, ductInfo.topM).N,
                  )}
                  cy={mapProfY(ductInfo.topM)}
                  fill="#fff"
                  stroke="#ad4a17"
                  r={8}
                  strokeWidth={3}
                  style={{ cursor: 'move', touchAction: 'none' }}
                  onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
                  onPointerMove={(e) => {
                    const m = e.currentTarget.ownerSVGElement?.getScreenCTM();
                    if (!m || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
                    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
                    const h = ((profH - padB - pt.y) * hMaxM) / (profH - padB - padT);
                    const d = Math.round(
                      Math.max(5, Math.min(preset === 'evaporation_duct' ? 40 : 250, h - inversionBaseM)),
                    );
                    const v =
                      xBounds.min + ((xBounds.max - xBounds.min) * (pt.x - padL)) / (profW - padL - padR);
                    const u = plotMode === 'M' ? v : modifiedRefractivity(v, (inversionBaseM + d) / 1000);
                    setDuctThicknessM(d);
                    setDeltaM(
                      Math.max(2, Math.min(50, Math.round(sampleProfile(knots, inversionBaseM).M - u))),
                    );
                  }}
                />
              )}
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
                visibility={txHeightM > hMaxM ? 'hidden' : 'visible'}
                cx={mapProfX(plotMode === 'M' ? txSample.M : txSample.N)}
                cy={mapProfY(Math.min(hMaxM, txHeightM))}
                r="4"
                fill="var(--c-beam)"
              />

              {/* Axis label */}
              <text
                x={(padL + profW - padR) / 2}
                y={profH - 8}
                textAnchor="middle"
                fontSize="11"
                fill="var(--c-ink2)"
                fontWeight="600"
              >
                {plotMode === 'M' ? '修正折射度 M（暖色段 dM/dh < 0）' : '折射度 N（暖色段 dM/dh < 0）'}
              </text>
              <text x={padL + 4} y={profH - padB + 12} fontSize="9.5" fill="var(--c-ink3)" className="num">
                {xBounds.min.toFixed(0)}
              </text>
              <text
                x={profW - padR}
                y={profH - padB + 12}
                textAnchor="end"
                fontSize="9.5"
                fill="var(--c-ink3)"
                className="num"
              >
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
                  <line
                    x1="0"
                    y1="3"
                    x2="8"
                    y2="3"
                    stroke="var(--c-warn)"
                    strokeWidth="1"
                    strokeOpacity="0.3"
                  />
                </pattern>
              </defs>

              <rect
                x={rPadL}
                y={rPadT}
                width={rayW - rPadL - rPadR}
                height={rayH - rPadT - rPadB}
                fill="url(#ch10-s1-tropo)"
              />

              {/* Duct layer shading */}
              {ductInfo.hasDuct && (
                <g>
                  <polygon
                    points={Array.from({ length: 82 }, (_, i) => {
                      const x = (xMaxKm * (i <= 40 ? i : 81 - i)) / 40;
                      return (
                        mapRayX(x) +
                        ',' +
                        mapRayY(Math.min(hMaxM, i <= 40 ? ductInfo.topM : ductInfo.bottomM), x)
                      );
                    }).join(' ')}
                    fill="url(#ch10-duct-stripe)"
                    stroke="var(--c-warn)"
                    strokeDasharray="4 3"
                  />
                  <text
                    x={rayW - rPadR - 6}
                    y={rPadT + 30}
                    textAnchor="end"
                    fontSize="10.5"
                    fill="var(--c-warn)"
                    fontWeight="600"
                  >
                    {inversionBaseM >= hMaxM ? 'M 递减段在视窗上方' : ductInfo.topM > hMaxM ? 'M 递减段延伸至视窗上界' : `波导顶 ${ductInfo.topM.toFixed(0)} m · ΔM = ${ductInfo.deltaM.toFixed(1)} M`}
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
                    <text
                      x={x}
                      y={rayH - rPadB + 14}
                      textAnchor="middle"
                      fontSize="10"
                      fill="var(--c-ink3)"
                      className="num"
                    >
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
                  .map(
                    (pt, i) =>
                      `${i === 0 ? 'M' : 'L'} ${mapRayX(pt.xKm).toFixed(1)} ${mapRayY(pt.hM, pt.xKm).toFixed(1)}`,
                  )
                  .join(' ');
                if (!d) return null;
                return (
                  <path
                    key={rIdx}
                    d={d}
                    fill="none"
                    stroke={ray.isTrapped ? 'var(--c-warn)' : 'var(--c-beam)'}
                    strokeWidth={rIdx === selected ? 3 : ray.isTrapped ? 1.8 : 1.1}
                    strokeOpacity={rIdx === selected ? 1 : ray.isTrapped ? 0.74 : 0.4}
                  />
                );
              })}

              {/* Optional parabolic approximation overlay */}
              {showParabolic && parabolicPath && (
                <path
                  d={parabolicPath}
                  fill="none"
                  stroke="var(--c-ok)"
                  strokeWidth="2.2"
                  strokeDasharray="6 3"
                />
              )}

              {/* Ground surface */}
              <path d={groundCurvePath} fill="none" stroke="var(--c-ink2)" strokeWidth="2" />

              {/* Tx tower dot */}
              <circle
                visibility={txHeightM > hMaxM ? 'hidden' : 'visible'}
                cx={mapRayX(0)}
                cy={mapRayY(txHeightM, 0)}
                r="4.5"
                fill="var(--c-warn)"
                stroke="var(--c-paper)"
                strokeWidth="1.5"
              />

              {/* Axis labels */}
              <text
                x={(rPadL + rayW - rPadR) / 2}
                y={rayH - 4}
                textAnchor="middle"
                fontSize="11"
                fill="var(--c-ink2)"
              >
                水平传播距离 (粗线为选中射线，暖色为陷获)
              </text>
            </svg>
          </div>
        </div>

        {preset === 'surface_duct' && <div className="at-row at-ray-note" data-no-math="true">
          <b>天线高度对照</b>
          {[20, 120].map(h => <button type="button" key={h} aria-pressed={txHeightM === h}
            onClick={() => setTxHeightM(h)}>{h} m</button>)}
          <span>层顶 {ductThicknessM} m · 发射高度 {txHeightM} m · 射线扇半角 {span}°</span>
          <output aria-live="polite">{deferredKnots === knots && deferredTxHeightM === txHeightM
            ? '陷获 ' + trappedRays.length + ' / 21 条' : '更新射线中'}</output>
        </div>}
        <div className="at-ray-note">
          {zoom200m && txHeightM > 200 ? '发射点在 200 m 视窗外，请切回完整高度。' : ''}
          {preset.endsWith('_duct')
            ? '拖动左图空心点改变层厚和强度，再把天线移出波导。'
            : '选「线性梯度」可手动调节梯度，或选「表面波导」观察折返。'}
          射线条数不代表功率。图示截止于 {xMaxKm} km，图内传播距离不能作为通信范围。频率只用于经验截止估算。
        </div>
        {/* Parameter sliders */}
        <div className="ctrl-grid" style={{ padding: '12px 16px', borderTop: '1px solid var(--c-rule)' }}>
          <label className="ctrl">
            <span>射线扇半角 ±{span.toFixed(2)}°</span>
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              value={span}
              onChange={(e) => setSpan(+e.target.value)}
            />
          </label>
          <label className="ctrl">
            <span>
              选中仰角 {rays[selected].launchDeg.toFixed(3)}° ·{' '}
              {rays[selected].isTrapped ? '已陷获' : '未判定陷获'}
            </span>
            <input
              type="range"
              min={0}
              max={20}
              step={1}
              value={selected}
              onChange={(e) => select(+e.target.value)}
            />
          </label>
          {preset === 'linear' && !useProbes && (
            <label className="ctrl">
              <span>
                折射度梯度 dN/dh <strong className="num">{Number(gradient.toFixed(2))} N/km</strong>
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
                  M 递减层厚度 d <strong className="num">{ductThicknessM} m</strong>
                </span>
                <input
                  type="range"
                  min={5}
                  max={preset === 'evaporation_duct' ? 40 : 250}
                  step={1}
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
                    M 递减层底高 <strong className="num">{elevBaseM} m</strong>
                  </span>
                  <input
                    type="range"
                    min={150}
                    max={700}
                    step={10}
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
              max={800}
              step={1}
              value={txHeightM}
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
            <div className="ro-v num" style={{ fontSize: 15, whiteSpace: 'normal' }}>
              {Number(txSample.dNdh.toFixed(2))} N/km · {Number(txSample.dMdh.toFixed(2))} M/km
            </div>
            <div className="ro-s">
              {Math.abs(txSample.dMdh) < 0.06
                ? '近临界折射'
                : refClass.id === 'trapping'
                  ? '存在陷获条件'
                  : refClass.label}
            </div>
          </div>
          <div className="ro">
            <div className="ro-l">局部等效地球因子 k_e</div>
            <div className="ro-v num">
              {Math.abs(txSample.dMdh) < 0.06
                ? '近似平地'
                : txSample.dMdh < 0
                  ? '看分层射线'
                  : refClass.ke.toFixed(2)}
            </div>
            <div className="ro-s">
              曲率半径{' '}
              {Number.isFinite(refClass.rayRadiusKm)
                ? `${Math.abs(refClass.rayRadiusKm).toFixed(0)} km`
                : '∞'}
            </div>
          </div>
          <div className="ro">
            <div className="ro-l">陷获射线 / 陷获角 θ_c</div>
            <div
              className="ro-v num"
              style={{ color: trappedRays.length > 0 ? 'var(--c-warn)' : 'var(--c-ink)' }}
            >
              {trappedRays.length} / 21 条
            </div>
            <div className="ro-s">
              {cutoff
                ? `θ_c = ${cutoff.thetaCDeg.toFixed(2)}° · 图内最远 ${maxTrappedRangeKm.toFixed(0)} km`
                : '无波导陷获'}
            </div>
          </div>
          <div className="ro">
            <div className="ro-l">截止频率 f_min（经验式 A3）</div>
            <div className="ro-v num">{cutoff ? `${cutoff.fMinGhz.toFixed(2)} GHz` : '—'}</div>
            <div
              className="ro-s"
              style={{
                color: cutoff
                  ? cutoff.isFrequencyTrapped
                    ? 'var(--c-ok)'
                    : 'var(--c-warn)'
                  : 'var(--c-ink3)',
              }}
            >
              {cutoff
                ? cutoff.isFrequencyTrapped
                  ? `λ_max=${cutoff.lambdaMaxM.toFixed(2)}m · 当前 ${freqGhz.toFixed(1)} GHz 通过估算`
                  : `当前 ${freqGhz.toFixed(1)} GHz 低于经验截止`
                : '调陡梯度至 dN/dh < −157 N/km'}
            </div>
          </div>
        </div>
      </div>
    </MathProse>
  );
}
