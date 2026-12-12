import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Database, Layers, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  standardAtmosphere,
  specificGas,
  slantGasEquivalent,
  slantGasLayered,
  buildAdaptiveFreqGrid,
  describeFrequencyBand,
  specificRain,
  specificCloud,
} from '../../kernel/propAtmo/index';
import { MathProse } from '../RichText.tsx';

export interface S2ExternalPreset {
  seq: number;
  freqGhz?: number;
  altitudeKm?: number;
  rhoGm3?: number;
  rainRate?: number;
  cloudLwc?: number;
  mode?: 'specific' | 'horizontal' | 'slant';
  pathKm?: number;
  elevationDeg?: number;
  zoom60?: boolean;
}

export interface S2GateStatus {
  freqGhz: number;
  gammaTotal: number;
  minIn30to110: number;
  inRange: boolean;
  passed: boolean;
}

interface S2GasSpectrumProps {
  externalPreset?: S2ExternalPreset | null;
  onGateUpdate?: (status: S2GateStatus) => void;
  onWriteBudget?: (payload: {
    gasDb: number;
    cloudDb: number;
    detailGas: string;
    detailCloud?: string;
  }) => void;
  onOpenProvenance?: () => void;
}

let cachedSeaLevelMin30To110: number | null = null;
function getSeaLevelMinGas30To110(): number {
  if (cachedSeaLevelMin30To110 !== null) return cachedSeaLevelMin30To110;
  let minVal = Infinity;
  for (let f = 30; f <= 110; f += 0.5) {
    const v = specificGas(f, 1013.25, 288.15, 7.5).total;
    if (v < minVal) minVal = v;
  }
  cachedSeaLevelMin30To110 = minVal;
  return minVal;
}

export function S2GasSpectrum({
  externalPreset,
  onGateUpdate,
  onWriteBudget,
  onOpenProvenance,
}: S2GasSpectrumProps) {
  const [freqGhz, setFreqGhz] = useState(60);
  const [altitudeKm, setAltitudeKm] = useState(0);
  const [rhoGm3, setRhoGm3] = useState(7.5);
  const [rainRate, setRainRate] = useState(0);
  const [cloudLwc, setCloudLwc] = useState(0);
  const [rainPol, setRainPol] = useState<'H' | 'V' | 'C'>('H');
  const [mode, setMode] = useState<'specific' | 'horizontal' | 'slant'>('specific');
  const [pathKm, setPathKm] = useState(5);
  const [elevationDeg, setElevationDeg] = useState(30);
  const [showLayeredCheck, setShowLayeredCheck] = useState(false);
  const [zoom60, setZoom60] = useState(false);
  const [writtenToast, setWrittenToast] = useState<string | null>(null);
  const [ghostCurve, setGhostCurve] = useState<{
    label: string;
    d: string;
    zoom60: boolean;
    mode: 'specific' | 'horizontal' | 'slant';
  } | null>(null);

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.freqGhz === 'number') setFreqGhz(externalPreset.freqGhz);
    if (typeof externalPreset.altitudeKm === 'number') setAltitudeKm(externalPreset.altitudeKm);
    if (typeof externalPreset.rhoGm3 === 'number') setRhoGm3(externalPreset.rhoGm3);
    if (typeof externalPreset.rainRate === 'number') setRainRate(externalPreset.rainRate);
    if (typeof externalPreset.cloudLwc === 'number') setCloudLwc(externalPreset.cloudLwc);
    if (externalPreset.mode) setMode(externalPreset.mode);
    if (typeof externalPreset.pathKm === 'number') setPathKm(externalPreset.pathKm);
    if (typeof externalPreset.elevationDeg === 'number') setElevationDeg(externalPreset.elevationDeg);
    if (typeof externalPreset.zoom60 === 'boolean') setZoom60(externalPreset.zoom60);
  }, [externalPreset]);

  // Atmosphere at selected altitude (at h=0 uses surface rhoGm3 directly)
  const atmo = useMemo(() => {
    const st = standardAtmosphere(altitudeKm, rhoGm3);
    return {
      pHpa: st.pHpa,
      tK: st.tK,
      rho: altitudeKm === 0 ? rhoGm3 : st.rhoGm3,
    };
  }, [altitudeKm, rhoGm3]);

  // Adaptive frequency grid: 1–300 GHz full or 50–70 GHz zoom
  const fMin = zoom60 ? 50 : 1;
  const fMax = zoom60 ? 70 : 300;

  // Defer heavy 280–320-point ITU-R P.676 line-by-line spectrum redraw so sliders stay silky smooth
  const defAtmo = useDeferredValue(atmo);
  const defMode = useDeferredValue(mode);
  const defPathKm = useDeferredValue(pathKm);
  const defElevationDeg = useDeferredValue(elevationDeg);
  const defRainRate = useDeferredValue(rainRate);
  const defRainPol = useDeferredValue(rainPol);
  const defCloudLwc = useDeferredValue(cloudLwc);
  const defZoom60 = useDeferredValue(zoom60);
  const defFMin = defZoom60 ? 50 : 1;
  const defFMax = defZoom60 ? 70 : 300;

  const spectrum = useMemo(() => {
    const grid = buildAdaptiveFreqGrid(defFMin, defFMax, defZoom60 ? 320 : 280);
    const scalePath = defMode === 'horizontal' ? defPathKm : 1;
    return grid.map((f) => {
      let gO: number;
      let gW: number;
      if (defMode === 'slant') {
        const s = slantGasEquivalent(f, defElevationDeg, defAtmo.pHpa, defAtmo.tK, defAtmo.rho);
        gO = s.aoDb;
        gW = s.awDb;
      } else {
        const s = specificGas(f, defAtmo.pHpa, defAtmo.tK, defAtmo.rho);
        gO = s.gammaO * scalePath;
        gW = s.gammaW * scalePath;
      }
      const gR =
        defRainRate > 0
          ? specificRain(f, defRainRate, defRainPol, defMode === 'slant' ? defElevationDeg : 0) *
            (defMode === 'slant' ? 4.5 / Math.sin((defElevationDeg * Math.PI) / 180) : scalePath)
          : 0;
      const gC =
        defCloudLwc > 0
          ? specificCloud(f, Math.min(defAtmo.tK, 273.15), defCloudLwc).gammaC *
            (defMode === 'slant' ? 1.0 / Math.sin((defElevationDeg * Math.PI) / 180) : scalePath)
          : 0;
      return {
        f,
        o2: gO,
        h2o: gW,
        gas: gO + gW,
        rain: gR,
        cloud: gC,
        total: gO + gW + gR + gC,
      };
    });
  }, [defFMin, defFMax, defZoom60, defMode, defPathKm, defElevationDeg, defAtmo, defRainRate, defRainPol, defCloudLwc]);

  // Count distinct local maxima inside 50–70 GHz when zoomed or at altitude
  const peakCount5070 = useMemo(() => {
    let cnt = 0;
    const pts = spectrum.filter((p) => p.f >= 50 && p.f <= 70);
    for (let i = 1; i < pts.length - 1; i++) {
      if (pts[i].o2 > pts[i - 1].o2 && pts[i].o2 > pts[i + 1].o2 && pts[i].o2 > 1e-3) {
        cnt++;
      }
    }
    return cnt;
  }, [spectrum]);

  // Cursor exact calculation
  const cursor = useMemo(() => {
    const f = Math.max(1, Math.min(300, freqGhz));
    const spec = specificGas(f, atmo.pHpa, atmo.tK, atmo.rho);
    const eqSlant = slantGasEquivalent(f, elevationDeg, atmo.pHpa, atmo.tK, atmo.rho);
    const layeredSlant =
      mode === 'slant' && showLayeredCheck ? slantGasLayered(f, elevationDeg, rhoGm3, altitudeKm) : null;
    const gammaR = rainRate > 0 ? specificRain(f, rainRate, rainPol, mode === 'slant' ? elevationDeg : 0) : 0;
    const gammaC = cloudLwc > 0 ? specificCloud(f, Math.min(atmo.tK, 273.15), cloudLwc).gammaC : 0;
    const bandInfo = describeFrequencyBand(f);

    let pathGasDb = spec.total;
    let pathCloudDb = gammaC;
    let pathRainDb = gammaR;
    if (mode === 'horizontal') {
      pathGasDb = spec.total * pathKm;
      pathCloudDb = gammaC * pathKm;
      pathRainDb = gammaR * pathKm;
    } else if (mode === 'slant') {
      pathGasDb = eqSlant.totalDb;
      pathCloudDb = gammaC * (1.0 / Math.sin((elevationDeg * Math.PI) / 180));
      pathRainDb = gammaR * (4.5 / Math.sin((elevationDeg * Math.PI) / 180));
    }

    return {
      f,
      spec,
      eqSlant,
      layeredSlant,
      gammaR,
      gammaC,
      pathGasDb,
      pathCloudDb,
      pathRainDb,
      pathTotalDb: pathGasDb + pathCloudDb + pathRainDb,
      bandInfo,
    };
  }, [freqGhz, atmo, elevationDeg, mode, showLayeredCheck, rhoGm3, altitudeKm, rainRate, rainPol, cloudLwc, pathKm]);

  // Gate G2: 30–110 GHz sea-level window detector (baseline min cached once)
  const gate2Info = useMemo(() => {
    const minVal = getSeaLevelMinGas30To110();
    const curVal = specificGas(freqGhz, 1013.25, 288.15, 7.5).total;
    const inRange = freqGhz >= 30 && freqGhz <= 110;
    const passed = inRange && curVal <= minVal * 1.5;
    return { freqGhz, gammaTotal: curVal, minIn30to110: minVal, inRange, passed };
  }, [freqGhz]);

  useEffect(() => {
    onGateUpdate?.(gate2Info);
  }, [gate2Info, onGateUpdate]);

  // SVG plot geometry
  const W = 740;
  const H = 370;
  const padL = 56;
  const padR = 18;
  const padT = 26;
  const padB = 40;

  const yMinLog = -3; // 0.001 dB/km
  const yMaxLog = 2.4; // ~250 dB/km or dB

  const mapX = (f: number) => {
    if (zoom60) {
      return padL + ((f - 50) / 20) * (W - padL - padR);
    }
    const logMin = Math.log10(1);
    const logMax = Math.log10(300);
    return padL + ((Math.log10(Math.max(1, f)) - logMin) / (logMax - logMin)) * (W - padL - padR);
  };

  const mapY = (val: number) => {
    const lv = Math.log10(Math.max(Math.pow(10, yMinLog), val));
    const frac = Math.max(0, Math.min(1, (lv - yMinLog) / (yMaxLog - yMinLog)));
    return H - padB - frac * (H - padT - padB);
  };

  const toPath = (getter: (p: (typeof spectrum)[number]) => number) =>
    spectrum
      .map((p, idx) => {
        const px = defZoom60
          ? padL + ((p.f - 50) / 20) * (W - padL - padR)
          : padL + (Math.log10(Math.max(1, p.f)) / Math.log10(300)) * (W - padL - padR);
        return `${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${mapY(getter(p)).toFixed(1)}`;
      })
      .join(' ');

  const o2Path = useMemo(() => toPath((p) => p.o2), [spectrum, defZoom60]);
  const h2oPath = useMemo(() => toPath((p) => p.h2o), [spectrum, defZoom60]);
  const gasPath = useMemo(() => toPath((p) => p.gas), [spectrum, defZoom60]);
  const rainPath = useMemo(() => (defRainRate > 0 ? toPath((p) => p.rain) : ''), [spectrum, defRainRate, defZoom60]);
  const cloudPath = useMemo(() => (defCloudLwc > 0 ? toPath((p) => p.cloud) : ''), [spectrum, defCloudLwc, defZoom60]);

  // Atmospheric window shaded bands
  const windows = [
    { f1: 28, f2: 44, label: 'Ka 窗口' },
    { f1: 71, f2: 86, label: 'E 窗口' },
    { f1: 86, f2: 105, label: 'W 窗口' },
    { f1: 128, f2: 162, label: 'D 窗口' },
    { f1: 210, f2: 275, label: '220G 窗口' },
  ];

  const handleSvgPointer = (e: React.MouseEvent<SVGSVGElement>) => {
    if (e.buttons !== 1 && e.type !== 'click') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xSvg = ((e.clientX - rect.left) / rect.width) * W;
    const frac = Math.max(0, Math.min(1, (xSvg - padL) / (W - padL - padR)));
    if (zoom60) {
      setFreqGhz(Number((50 + frac * 20).toFixed(2)));
    } else {
      const f = Math.pow(10, Math.log10(1) + frac * (Math.log10(300) - Math.log10(1)));
      setFreqGhz(Number(f.toFixed(f < 20 ? 2 : 1)));
    }
  };

  const yTicks = [0.001, 0.01, 0.1, 1, 10, 100];
  const xTicks = zoom60 ? [50, 54, 58, 60, 62, 66, 70] : [1, 2, 5, 10, 22, 35, 60, 94, 119, 183, 300];
  const unitLabel = mode === 'specific' ? 'dB/km' : 'dB';

  return (
    <MathProse>
    <div className="sandbox" id="sandbox-S2">
      <div className="sb-h">
        <div className="sb-title">
          <span className="tag">S2</span>
          <span>大气衰减频谱仪（ITU-R P.676-13 逐线求和 · 1–300 GHz）</span>
        </div>
        <div className="sb-acts">
          <button
            type="button"
            className={`ibtn sm${zoom60 ? ' active' : ''}`}
            onClick={() => {
              setZoom60((z) => {
                const next = !z;
                if (next && (freqGhz < 50 || freqGhz > 70)) setFreqGhz(60);
                return next;
              });
            }}
          >
            {zoom60 ? <ZoomOut size={12} /> : <ZoomIn size={12} />}
            {zoom60 ? '返回 1–300 GHz' : '放大 50–70 GHz'}
          </button>
          <button
            type="button"
            className={`ibtn sm${ghostCurve ? ' active' : ''}`}
            onClick={() =>
              setGhostCurve((prev) =>
                prev
                  ? null
                  : {
                      label: `${altitudeKm} km · ρ=${rhoGm3.toFixed(1)}${rainRate > 0 ? ` · 雨${rainRate} mm/h` : ''}`,
                      d: rainPath || gasPath,
                      zoom60,
                      mode,
                    },
              )
            }
            title="锁定当前衰减曲线为虚线快照，改变海拔/水汽/降雨率后直观对比变化"
          >
            {ghostCurve ? '清除参考曲线' : '锁定参考曲线'}
          </button>
          <button
            type="button"
            className="ibtn sm"
            onClick={() => {
              setAltitudeKm(20);
              setZoom60(true);
              setFreqGhz(60);
            }}
          >
            20 km 高空裂线
          </button>
          {onOpenProvenance && (
            <button type="button" className="ibtn sm" onClick={onOpenProvenance}>
              <Database size={12} /> 数据来源
            </button>
          )}
          <button
            type="button"
            className={`ibtn sm${ghostCurve ? ' active' : ''}`}
            onClick={() =>
              setGhostCurve((prev) =>
                prev
                  ? null
                  : {
                      label: `${altitudeKm} km · ρ=${rhoGm3.toFixed(1)}${rainRate > 0 ? ` · 雨${rainRate} mm/h` : ''}`,
                      d: rainPath || gasPath,
                      zoom60,
                      mode,
                    },
              )
            }
            title="锁定当前衰减曲线为虚线快照，改变海拔/水汽/降雨率后直观对比变化"
          >
            {ghostCurve ? '清除参考曲线' : '锁定参考曲线'}
          </button>
          <button
            type="button"
            className="ibtn sm"
            onClick={() => {
              setFreqGhz(60);
              setAltitudeKm(0);
              setRhoGm3(7.5);
              setRainRate(0);
              setCloudLwc(0);
              setMode('specific');
              setZoom60(false);
              setShowLayeredCheck(false);
            }}
          >
            <RotateCcw size={12} /> 复位
          </button>
        </div>
      </div>

      {/* Main 70% Spectrum + 30% Controls & Readouts */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) 300px',
          gap: 0,
        }}
        className="ch10-s2-grid"
      >
        {/* Left: Log-Log Spectrum SVG */}
        <div style={{ padding: '10px 10px 6px', background: 'var(--c-paper)', borderRight: '1px solid var(--c-rule)' }}>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            style={{ width: '100%', height: 'auto', display: 'block', cursor: 'crosshair', touchAction: 'pan-y' }}
            onClick={handleSvgPointer}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId);
              handleSvgPointer(e);
            }}
            onPointerMove={(e) => {
              if (e.pointerType === 'mouse' || e.buttons > 0) {
                handleSvgPointer(e);
              }
            }}
            role="img"
            aria-label="1 至 300 GHz 大气气体、雨与云雾衰减频谱图"
          >
            {/* Atmospheric window shaded columns (only in full 1-300 GHz mode) */}
            {!zoom60 &&
              windows.map((win) => (
                <g key={win.label}>
                  <rect
                    x={mapX(win.f1)}
                    y={padT}
                    width={Math.max(4, mapX(win.f2) - mapX(win.f1))}
                    height={H - padT - padB}
                    fill="var(--c-ok)"
                    fillOpacity="0.08"
                  />
                  <text
                    x={(mapX(win.f1) + mapX(win.f2)) / 2}
                    y={padT + 12}
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="var(--c-ok)"
                    fontWeight="600"
                  >
                    {win.label}
                  </text>
                </g>
              ))}

            {/* Horizontal grid lines */}
            {yTicks.map((val) => {
              const y = mapY(val);
              return (
                <g key={val}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--c-rule)" strokeWidth="1" />
                  <text x={padL - 7} y={y + 3.5} textAnchor="end" fontSize="10" fill="var(--c-ink3)" className="num">
                    {val >= 1 ? val : val.toString()}
                  </text>
                </g>
              );
            })}

            {/* Vertical grid lines */}
            {xTicks.map((f) => {
              const x = mapX(f);
              return (
                <g key={f}>
                  <line x1={x} y1={padT} x2={x} y2={H - padB} stroke="var(--c-rule)" strokeWidth="1" strokeDasharray="2 3" />
                  <text x={x} y={H - padB + 15} textAnchor="middle" fontSize="10" fill="var(--c-ink3)" className="num">
                    {f}
                  </text>
                </g>
              );
            })}

            {/* Axes */}
            <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="var(--c-ink2)" strokeWidth="1.2" />
            <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="var(--c-ink2)" strokeWidth="1.2" />

            {/* Curves */}
            {ghostCurve && ghostCurve.zoom60 === zoom60 && ghostCurve.mode === mode && (
              <g>
                <path
                  d={ghostCurve.d}
                  fill="none"
                  stroke="var(--c-geom)"
                  strokeWidth="2"
                  strokeDasharray="7 4"
                  opacity="0.82"
                />
                <text
                  x={W - padR - 6}
                  y={padT + 14}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--c-geom)"
                  fontFamily="var(--f-mono)"
                >
                  虚线参考：{ghostCurve.label}
                </text>
              </g>
            )}
            <path d={o2Path} fill="none" stroke="var(--c-efield)" strokeWidth="1.6" strokeOpacity="0.85" />
            {atmo.rho > 0 && (
              <path d={h2oPath} fill="none" stroke="var(--c-beam)" strokeWidth="1.6" strokeOpacity="0.85" />
            )}
            <path d={gasPath} fill="none" stroke="var(--c-amp)" strokeWidth="2.4" />
            {rainPath && (
              <path d={rainPath} fill="none" stroke="var(--c-phase)" strokeWidth="2" strokeDasharray="6 4" />
            )}
            {cloudPath && (
              <path d={cloudPath} fill="none" stroke="var(--c-approx)" strokeWidth="1.8" strokeDasharray="3 3" />
            )}

            {/* Molecular absorption peak labels */}
            {!zoom60 && (
              <g fontSize="10.5" fontWeight="600">
                <text x={mapX(22.235)} y={Math.max(padT + 24, mapY(specificGas(22.235, atmo.pHpa, atmo.tK, Math.max(1, atmo.rho)).total) - 8)} textAnchor="middle" fill="var(--c-beam)">
                  22.2 H₂O
                </text>
                <text x={mapX(60)} y={padT + 26} textAnchor="middle" fill="var(--c-efield)">
                  60 O₂ 吸收带
                </text>
                <text x={mapX(118.75)} y={padT + 38} textAnchor="middle" fill="var(--c-efield)">
                  118.75 O₂
                </text>
                <text x={mapX(183.31)} y={padT + 26} textAnchor="middle" fill="var(--c-beam)">
                  183.3 H₂O
                </text>
              </g>
            )}

            {/* Zoom 50-70 GHz peak count badge */}
            {zoom60 && (
              <g>
                <rect x={padL + 10} y={padT + 8} width="246" height="24" rx="4" fill="var(--c-sunk)" stroke="var(--c-rule)" />
                <text x={padL + 18} y={padT + 24} fontSize="11" fill="var(--c-ink)" fontWeight="600">
                  海拔 {altitudeKm} km (P={atmo.pHpa.toFixed(0)} hPa) · 局部极大：{peakCount5070} 个
                </text>
              </g>
            )}

            {/* Interactive Frequency Cursor */}
            {freqGhz >= fMin && freqGhz <= fMax && (
              <g>
                <line
                  x1={mapX(freqGhz)}
                  y1={padT}
                  x2={mapX(freqGhz)}
                  y2={H - padB}
                  stroke="var(--c-ink)"
                  strokeWidth="1.4"
                  strokeDasharray="4 3"
                />
                <circle
                  cx={mapX(freqGhz)}
                  cy={mapY(cursor.pathGasDb)}
                  r="5"
                  fill="var(--c-amp)"
                  stroke="var(--c-paper)"
                  strokeWidth="1.5"
                />
                <rect
                  x={Math.min(W - padR - 118, Math.max(padL + 4, mapX(freqGhz) - 56))}
                  y={H - padB - 24}
                  width="114"
                  height="20"
                  rx="4"
                  fill="var(--c-ink)"
                />
                <text
                  x={Math.min(W - padR - 61, Math.max(padL + 61, mapX(freqGhz)))}
                  y={H - padB - 10}
                  textAnchor="middle"
                  fontSize="11"
                  fill="var(--c-paper)"
                  fontWeight="600"
                  className="num"
                >
                  {freqGhz.toFixed(freqGhz < 30 ? 2 : 1)} GHz
                </text>
              </g>
            )}

            {/* Axis Titles */}
            <text x={(padL + W - padR) / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--c-ink2)">
              频率 f (GHz) — 点击或拖动游标扫描频谱
            </text>
            <text
              x={14}
              y={(padT + H - padB) / 2}
              textAnchor="middle"
              fontSize="11"
              fill="var(--c-ink2)"
              transform={`rotate(-90 14 ${(padT + H - padB) / 2})`}
            >
              {mode === 'specific' ? '比衰减 γ (dB/km)' : '路径衰减 A (dB)'}
            </text>
          </svg>

          {/* Compact legend */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: '4px 12px 6px', fontSize: 11.5, color: 'var(--c-ink2)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 14, height: 3, background: 'var(--c-amp)' }} /> 晴空气体合计
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 14, height: 2, background: 'var(--c-efield)' }} /> 氧气 O₂
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 14, height: 2, background: 'var(--c-beam)' }} /> 水汽 H₂O
            </span>
            {rainRate > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 14, height: 2, borderTop: '2px dashed var(--c-phase)' }} /> 雨 ({rainRate} mm/h)
              </span>
            )}
            {cloudLwc > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 14, height: 2, borderTop: '2px dotted var(--c-approx)' }} /> 云雾 ({cloudLwc} g/m³)
              </span>
            )}
          </div>
        </div>

        {/* Right: Controls & Readouts */}
        <div style={{ padding: '12px 14px', background: 'var(--c-sunk)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Path Mode Tabs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
            {(
              [
                { id: 'specific', label: '比衰减' },
                { id: 'horizontal', label: '水平路径' },
                { id: 'slant', label: '星地斜路' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                className={`ibtn sm${mode === m.id ? ' active' : ''}`}
                style={{ justifyContent: 'center' }}
                onClick={() => setMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Sliders */}
          <label className="ctrl" style={{ fontSize: 12 }}>
            <span>
              游标频率 f <strong className="num">{freqGhz.toFixed(freqGhz < 30 ? 2 : 1)} GHz</strong>
            </span>
            <input
              type="range"
              min={zoom60 ? 50 : 1}
              max={zoom60 ? 70 : 300}
              step={zoom60 ? 0.05 : 0.5}
              value={Math.max(fMin, Math.min(fMax, freqGhz))}
              onChange={(e) => setFreqGhz(Number(e.target.value))}
            />
          </label>

          <label className="ctrl" style={{ fontSize: 12 }}>
            <span>
              海拔高度 <strong className="num">{altitudeKm} km ({atmo.pHpa.toFixed(0)} hPa)</strong>
            </span>
            <input
              type="range"
              min={0}
              max={30}
              step={1}
              value={altitudeKm}
              onChange={(e) => setAltitudeKm(Number(e.target.value))}
            />
          </label>

          <label className="ctrl" style={{ fontSize: 12 }}>
            <span>
              水汽密度 ρ <strong className="num">{rhoGm3.toFixed(1)} g/m³</strong>
            </span>
            <input
              type="range"
              min={0}
              max={30}
              step={0.5}
              value={rhoGm3}
              onChange={(e) => setRhoGm3(Number(e.target.value))}
            />
          </label>

          <label className="ctrl" style={{ fontSize: 12 }}>
            <span>
              叠加雨强 R <strong className="num">{rainRate} mm/h ({rainPol})</strong>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={rainRate}
              onChange={(e) => setRainRate(Number(e.target.value))}
            />
          </label>

          <label className="ctrl" style={{ fontSize: 12 }}>
            <span>
              云雾含水量 M_c <strong className="num">{cloudLwc.toFixed(2)} g/m³</strong>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={cloudLwc}
              onChange={(e) => setCloudLwc(Number(e.target.value))}
            />
          </label>

          {mode === 'horizontal' && (
            <label className="ctrl" style={{ fontSize: 12 }}>
              <span>
                水平路径长度 <strong className="num">{pathKm} km</strong>
              </span>
              <input type="range" min={0.5} max={50} step={0.5} value={pathKm} onChange={(e) => setPathKm(Number(e.target.value))} />
            </label>
          )}

          {mode === 'slant' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label className="ctrl" style={{ fontSize: 12 }}>
                <span>
                  星地仰角 θ_e <strong className="num">{elevationDeg}°</strong>
                </span>
                <input
                  type="range"
                  min={5}
                  max={90}
                  step={1}
                  value={elevationDeg}
                  onChange={(e) => setElevationDeg(Number(e.target.value))}
                />
              </label>
              <label style={{ fontSize: 11.5, color: 'var(--c-ink2)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="checkbox"
                  checked={showLayeredCheck}
                  onChange={(e) => setShowLayeredCheck(e.target.checked)}
                />
                开启 80 层逐层积分核验 (A4)
              </label>
            </div>
          )}

          {/* Cursor live readouts card */}
          <div
            style={{
              background: 'var(--c-paper)',
              border: '1px solid var(--c-rule)',
              borderRadius: 8,
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
              fontSize: 12,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--c-ink3)' }}>{cursor.bandInfo.band}</span>
              <span className={`tag-badge${cursor.bandInfo.inWindow ? ' ok' : ''}`} style={{ fontSize: 10.5 }}>
                {cursor.bandInfo.inWindow ? '大气窗口' : '近吸收带'}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>氧气 O₂：</span>
              <strong className="num" style={{ color: 'var(--c-efield)' }}>
                {(mode === 'slant' ? cursor.eqSlant.aoDb : cursor.spec.gammaO * (mode === 'horizontal' ? pathKm : 1)).toFixed(4)} {unitLabel}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>水汽 H₂O：</span>
              <strong className="num" style={{ color: 'var(--c-beam)' }}>
                {(mode === 'slant' ? cursor.eqSlant.awDb : cursor.spec.gammaW * (mode === 'horizontal' ? pathKm : 1)).toFixed(4)} {unitLabel}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--c-rule)', paddingTop: 4 }}>
              <span>晴空气体合计：</span>
              <strong className="num" style={{ color: 'var(--c-amp)', fontSize: 13.5 }}>
                {cursor.pathGasDb.toFixed(3)} {unitLabel}
              </strong>
            </div>
            {cursor.layeredSlant && (
              <div style={{ fontSize: 11, color: 'var(--c-ok)', background: 'var(--c-sunk)', padding: '4px 6px', borderRadius: 4 }}>
                A4 核验 · 逐层积分：<strong className="num">{cursor.layeredSlant.totalDb.toFixed(3)} dB</strong>（等效高度 {cursor.eqSlant.totalDb.toFixed(3)} dB，差{' '}
                {((Math.abs(cursor.layeredSlant.totalDb - cursor.eqSlant.totalDb) / Math.max(1e-6, cursor.layeredSlant.totalDb)) * 100).toFixed(1)}%）
              </div>
            )}
            <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
              最近吸收峰：{cursor.bandInfo.nearestPeak}
            </div>
          </div>

          {/* Write to Link Budget Slot button */}
          {onWriteBudget && (
            <button
              type="button"
              className="ibtn"
              style={{ justifyContent: 'center' }}
              onClick={() => {
                const gasToWrite = mode === 'specific' ? cursor.spec.total * 5 : cursor.pathGasDb;
                const cloudToWrite = mode === 'specific' ? cursor.gammaC * 5 : cursor.pathCloudDb;
                const modeDesc =
                  mode === 'slant'
                    ? `${freqGhz.toFixed(1)} GHz，斜路径 θ_e=${elevationDeg}°`
                    : mode === 'horizontal'
                      ? `${freqGhz.toFixed(1)} GHz，水平 ${pathKm} km`
                      : `${freqGhz.toFixed(1)} GHz，按 5 km 地面链路折算`;
                onWriteBudget({
                  gasDb: gasToWrite,
                  cloudDb: cloudToWrite,
                  detailGas: `${modeDesc}（P.676-13 晴空气体）`,
                  detailCloud: cloudToWrite > 0 ? `M_c=${cloudLwc} g/m³（P.840-9 云层）` : undefined,
                });
                setWrittenToast(`已写入瀑布图「大气与雨」槽位：气体 −${gasToWrite.toFixed(2)} dB`);
                setTimeout(() => setWrittenToast(null), 3200);
              }}
            >
              <Layers size={13} /> 写入链路预算「大气与雨」
            </button>
          )}
          {writtenToast && (
            <div style={{ fontSize: 11.5, color: 'var(--c-ok)', textAlign: 'center', fontWeight: 500 }}>
              ✓ {writtenToast}
            </div>
          )}
        </div>
      </div>
    </div>
      </MathProse>
  );
}
