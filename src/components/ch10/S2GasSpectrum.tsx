import { useStation } from '../../chapters/ch10/Sounding';
import { vaporDensityFromPressure } from '../../kernel/propAtmo/refractivity';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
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
import { useDesign, DesignBar } from '../../chapters/ch10/design.tsx';
import { equalDistanceGas, groundWindowTrial, spectrumBudget } from './S2Experiments.ts';
import { LabExpand } from '../ch04/LabExpand.tsx';
import './atmosphere-labs.css';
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
  const { d, edit, id } = useDesign();
  const ground = useDesign(groundWindowTrial.id);
  const meteo = useStation()?.air.bottom;
  const fromProbe = meteo ? vaporDensityFromPressure(meteo.e, meteo.t + 273.15) : undefined;
  // The spectrum covers frequencies and heights outside the satellite design model.
  // Keep those experiments local, and never write an out-of-domain result to another lab.
  const active = { fGhz: d.fGhz, hsKm: d.hsKm, rhoGm3: d.rhoGm3, pathKm: d.pathKm, elDeg: d.elDeg };
  const signature = [id, ...Object.values(active)].join('/');
  const [probe, setProbe] = useState<{ key: string; values: typeof active } | null>(null);
  const local = probe?.key === signature;
  const values = local ? probe.values : active;
  const { fGhz: freqGhz, hsKm: altitudeKm, rhoGm3, pathKm, elDeg: elevationDeg } = values;
  const change = (patch: Partial<typeof active>) => {
    const next = { ...values, ...patch };
    if (next.fGhz < 4 || next.fGhz > 80 || next.hsKm > 5 || (id === 'W1' && next.elDeg > 85)) {
      setProbe({ key: signature, values: next });
    } else {
      setProbe(null);
      if (next.elDeg === d.elDeg) {
        const { fGhz, hsKm, rhoGm3, pathKm } = next;
        edit({ fGhz, hsKm, rhoGm3, pathKm });
      } else edit(next);
    }
  };
  const setFreqGhz = (fGhz: number) => change({ fGhz });
  const [rainRate, setRainRate] = useState(0);
  const [cloudLwc, setCloudLwc] = useState(0);
  const rainPol = d.pol;
  const [mode, setMode] = useState<'specific' | 'horizontal' | 'slant'>('specific');
  const [showLayeredCheck, setShowLayeredCheck] = useState(false);
  const [zoomRequested, setZoom60] = useState(false);
  const zoom60 = zoomRequested && freqGhz >= 50 && freqGhz <= 70;
  const [writtenToast, setWrittenToast] = useState<string | null>(null);
  const [wetReference, setWetReference] = useState(7.5);
  const [ghost, setGhost] = useState<(typeof active & { rainRate: number; rainPol: typeof d.pol }) | null>(null);
  useEffect(() => {
    if (!externalPreset) return;
    const p = externalPreset;
    change({
      fGhz: p.freqGhz ?? freqGhz,
      hsKm: p.altitudeKm ?? altitudeKm,
      rhoGm3: p.rhoGm3 ?? rhoGm3,
      pathKm: p.pathKm ?? pathKm,
      elDeg: p.elevationDeg ?? elevationDeg,
    });
    if (typeof p.rainRate === 'number') setRainRate(p.rainRate);
    if (typeof p.cloudLwc === 'number') setCloudLwc(p.cloudLwc);
    if (p.mode) setMode(p.mode);
    setZoom60(p.zoom60 ?? false);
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
  const graph = useRef<SVGSVGElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    if (!graph.current || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setCompact(entry.contentRect.width < 550));
    observer.observe(graph.current);
    return () => observer.disconnect();
  }, []);
  const W = compact ? 420 : 740;
  const H = compact ? 298 : 370;
  const padL = compact ? 68 : 56;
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

  const o2Path = useMemo(() => toPath((p) => p.o2), [spectrum, defZoom60, compact]);
  const h2oPath = useMemo(() => toPath((p) => p.h2o), [spectrum, defZoom60, compact]);
  const gasPath = useMemo(() => toPath((p) => p.gas), [spectrum, defZoom60, compact]);
  const rainPath = useMemo(() => (defRainRate > 0 ? toPath((p) => p.rain) : ''), [spectrum, defRainRate, defZoom60, compact]);
  const cloudPath = useMemo(() => (defCloudLwc > 0 ? toPath((p) => p.cloud) : ''), [spectrum, defCloudLwc, defZoom60, compact]);

  // Re-project the reference on the current axes. Both readings use the same cursor frequency.
  const reference = useMemo(() => {
    if (!ghost) return null;
    const atm = standardAtmosphere(ghost.hsKm, ghost.rhoGm3);
    return (f: number) => mode === 'slant'
      ? slantGasEquivalent(f, ghost.elDeg, atm.pHpa, atm.tK, atm.rhoGm3).totalDb
      : specificGas(f, atm.pHpa, atm.tK, atm.rhoGm3).total * (mode === 'horizontal' ? ghost.pathKm : 1);
  }, [ghost, mode]);
  const ghostPath = useMemo(() => reference ? toPath(p => reference(p.f)) : '', [reference, spectrum, defZoom60, compact]);
  const referenceDb = reference?.(freqGhz);
  const refRain = useMemo(() => ghost && ghost.rainRate > 0 ?
    (f: number) => specificRain(f, ghost.rainRate, ghost.rainPol, mode === 'slant' ? ghost.elDeg : 0) *
      (mode === 'slant' ? 4.5 / Math.sin(ghost.elDeg * Math.PI / 180) : mode === 'horizontal' ? ghost.pathKm : 1)
    : null, [ghost, mode]);
  const rainGhostPath = useMemo(() => refRain ? toPath(p => refRain(p.f)) : '', [refRain, spectrum, defZoom60, compact]);
  const budget = spectrumBudget(id, mode, values, cursor, local);
  const relative = (x: number) => x===0 ? '0' : x < 1e-4 ? x.toExponential(1) : x.toFixed(4);

  const traverse = useMemo(() => equalDistanceGas(freqGhz, altitudeKm, rhoGm3, elevationDeg),
    [freqGhz, altitudeKm, rhoGm3, elevationDeg]);
  const curve = (key: 'horizontal' | 'inclined') => traverse.samples.map((p, i) =>
    `${i === 0 ? 'M' : 'L'}${20 + 10 * p.s},${(95 - p[key] * 78 / Math.max(traverse.horizontal, traverse.inclined, 1e-10)).toFixed(2)}`).join(' ');
  // Atmospheric window shaded bands
  const windows = [
    { f1: 28, f2: 45, label: 'Ka' },
    { f1: 71, f2: 86, label: 'E' },
    { f1: 86, f2: 105, label: 'W' },
    { f1: 125, f2: 165, label: 'D' },
    { f1: 205, f2: 280, label: '220G' },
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
  const xTicks = compact ? (zoom60 ? [50,55,60,65,70] : [1,2,5,10,22,60,119,300]) : zoom60 ? [50, 54, 58, 60, 62, 66, 70] : [1, 2, 5, 10, 22, 35, 60, 94, 119, 183, 300];
  const unitLabel = mode === 'specific' ? 'dB/km' : 'dB';

  return (
    <MathProse>
    <div className="sandbox sbx atm-lab" id="sandbox-S2">
      <div className="sb-h">
        <div className="sb-title">
          <span className="tag">S2</span>
          <span>大气衰减频谱仪（ITU-R P.676-13 逐线求和 · 1–300 GHz）</span>
        </div>
        <div className="sb-acts">
          <LabExpand />
          <button
            type="button"
            className={`ibtn sm${zoom60 ? ' active' : ''}`}
            onClick={() => {
              if (!zoom60 && (freqGhz < 50 || freqGhz > 70)) setFreqGhz(60);
              setZoom60(!zoom60);
            }}
          >
            {zoom60 ? <ZoomOut size={12} /> : <ZoomIn size={12} />}
            {zoom60 ? '返回 1–300 GHz' : '放大 50–70 GHz'}
          </button>
          <button
            type="button"
            className={`ibtn sm${ghost ? ' active' : ''}`}
            aria-pressed={!!ghost}
            onClick={() => setGhost(ghost ? null : { ...values, rainRate, rainPol })}
          >
            {ghost ? '清除参考曲线' : '锁定参考曲线'}
          </button>
          <button type="button" className="ibtn sm" onClick={() => {
            setZoom60(true);
            change({ hsKm: 20, fGhz: 60 });
          }}>
            20 km 高空裂线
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
              change({ fGhz: 60, hsKm: 0, rhoGm3: 7.5, pathKm: 5, elDeg: 30 });
              setGhost(null);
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

      <DesignBar />
      <div className="atm-lever">
        <span>锁定参考曲线，清零水汽。哪座峰还在？</span>
        {[22.235, 35, 60, 80].map(f => (
          <button type="button" key={f} className="ibtn sm" aria-pressed={freqGhz === f} onClick={() => {
            setZoom60(false);
            setFreqGhz(f);
          }}>{f} GHz</button>
        ))}
        <button type="button" className="ibtn sm" onClick={() => {
          if (rhoGm3 > 0) setWetReference(rhoGm3);
          change({ rhoGm3: rhoGm3 ? 0 : wetReference });
        }}>{rhoGm3 > 0 ? '清零水汽' : '恢复水汽'}</button>
      </div>
      {fromProbe !== undefined && <div className="atm-lever">
        <button type="button" className="ibtn sm" disabled={fromProbe > 30} onClick={()=>{
          setProbe(null);
          edit({rhoGm3:Number(fromProbe.toFixed(2)),gasMode:'p676'});
        }}>带入探头的地面水汽 · {fromProbe.toFixed(2)} g/m³</button>
        <span>{fromProbe>30?'超出此处 30 g/m³ 的设计上限，请回到 10.1 的探头调节。':
          '按 ρ = 216.7 e / T 换算海平面水汽密度。只更新这一项，气压、温度随高度用标准大气计算。'}</span>
      </div>}
      {local && <div className="atm-lever atm-local">
        <span>当前只在频谱仪试算。设计频率为 4–80 GHz，站高不超过 5 km，低轨工作仰角不超过 85°。回到范围内将同步参数。</span>
        <button type="button" className="ibtn sm" onClick={() => { setProbe(null); setZoom60(false); }}>返回设计</button>
      </div>}

      <div className="atm-lever" data-no-math="true">
        <button type="button" className="ibtn sm" onClick={() => {
            setProbe(null);
            ground.edit(groundWindowTrial.params);
            setWrittenToast(null);
          setGhost(null); setRainRate(0); setCloudLwc(0); setMode('horizontal'); setZoom60(false);
        }}>载入 G2 · 水平 5 km</button>
          <span>载入时切到 W3 地面回传，更新试调值，保留已保存的方案。G2 判题只跟随游标频率，固定海平面 15 ℃、水汽密度 7.5 g/m³。</span>
        <b>{gate2Info.inRange ? `气体损耗　20 m 为 ${(0.02 * gate2Info.gammaTotal).toFixed(2)} dB　·　5 km 为 ${(5 * gate2Info.gammaTotal).toFixed(2)} dB　·　5 km 上限 ${(7.5 * gate2Info.minIn30to110).toFixed(2)} dB` : '请在 30–110 GHz 选频'}</b>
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
          <svg ref={graph} className={compact ? 'atm-spectrum atm-small' : 'atm-spectrum'}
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
                <g key={f} className={[94, 183].includes(f) ? 'atm-fine' : ''}>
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
            {ghostPath && <path d={ghostPath} fill="none" stroke="var(--c-geom)" strokeWidth="2"
              strokeDasharray="7 4" opacity="0.82" />}
            {rainGhostPath && <path d={rainGhostPath} fill="none" stroke="#845794" strokeWidth="2"
              strokeDasharray="3 6" opacity="0.8" />}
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
              <g className="atm-fine" fontSize="10.5" fontWeight="600">
                {atmo.rho > 0 && <text x={mapX(22.235)} y={padT + 26} textAnchor="middle" fill="var(--c-beam)">
                  22.2 H₂O
                </text>}
                <text x={mapX(60)} y={padT + 26} textAnchor="middle" fill="var(--c-efield)">
                  60 O₂ 吸收带
                </text>
                <text x={mapX(118.75)} y={padT + 38} textAnchor="middle" fill="var(--c-efield)">
                  118.75 O₂
                </text>
                {atmo.rho > 0 && <text x={mapX(183.31)} y={padT + 26} textAnchor="middle" fill="var(--c-beam)">
                  183.3 H₂O
                </text>}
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
                  fill="#eff6ff" stroke="#8ba9ce"
                />
                <text
                  x={Math.min(W - padR - 61, Math.max(padL + 61, mapX(freqGhz)))}
                  y={H - padB - 10}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#164471"
                  fontWeight="600"
                  className="num"
                >
                  {Number(freqGhz.toFixed(3))} GHz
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
          {ghost && referenceDb !== undefined ? <div className="atm-note">
            虚线为参考气体衰减（海拔 {ghost.hsKm} km，海平面水汽 {ghost.rhoGm3} g/m³
            {mode === 'slant' ? `，仰角 ${ghost.elDeg}°` : mode === 'horizontal' ? `，水平 ${ghost.pathKm} km` : ''}）。
            同频参考 <b>{relative(referenceDb)} {unitLabel}</b>，当前 <b>{relative(cursor.pathGasDb)} {unitLabel}</b>。
            {refRain && <>紫色短虚线为参考降雨，雨强 {ghost.rainRate} mm/h，衰减 {relative(refRain(freqGhz))} {unitLabel}。</>}
          </div> : <div className="atm-note">
            频率 <b>{Number(freqGhz.toFixed(3))} GHz</b> · 气体衰减 <b>{relative(cursor.pathGasDb)} {unitLabel}</b>。
          </div>}
          <div className="atm-note">
            真空波长 <b>{(299.792458 / freqGhz).toFixed(2)} mm</b> · 当地水汽密度 <b>{relative(atmo.rho)} g/m³</b>。
            {zoom60 ? '降低海拔时气压升高，相邻氧气谱线因碰撞展宽，峰谷会变得难以分辨。'
              : '阴影标出部分低吸收频窗。图中低于 0.001 或高于约 251 的读数画在边界上。'}
            {(rainRate > 0 || cloudLwc > 0) && <> 另外叠加的雨、云分别为 {relative(cursor.pathRainDb)} 和 {relative(cursor.pathCloudDb)} {unitLabel}。
              {mode === 'slant' && '示意雨层与云层的垂直厚度分别取 4.5 km 和 1 km，统计雨衰见 S3。'}</>}
          </div>
          <div className="atm-traverse">
            <svg viewBox="0 0 246 120" aria-label="相同传播距离下水平路径与上升路径的累计气体衰减" role="img">
              <path d="M20 8 V95 H230" stroke="#758893" fill="none"/>
              <text x="26" y="15">累计气体衰减</text>
              <path d={curve('horizontal')} stroke="var(--c-efield)" fill="none" strokeWidth="2.5" strokeDasharray="5 2"/>
              <path d={curve('inclined')} stroke="var(--c-beam)" fill="none" strokeWidth="2.5"/>
              {[0,10,20].map(s => <text key={s} x={20+10*s} y={111} textAnchor="middle">{s} km</text>)}
            </svg>
            <div><strong>同样走 20 km，哪条路吸收更多？</strong>
              <div style={{ color: 'var(--c-efield)' }}>虚线 · 等高 {relative(traverse.horizontal)} dB</div>
              <div style={{ color: 'var(--c-beam)' }}>实线 · 向上 {elevationDeg}°，{relative(traverse.inclined)} dB</div>
              实线终点海拔 {traverse.endAltitude.toFixed(1)} km。两路只比前 20 km，下方预算另算完整链路。
              <label className="ctrl">仰角 {elevationDeg}°
                <input type="range" min={5} max={90} step={.1} value={elevationDeg}
                  onChange={e => change({ elDeg: Number(e.target.value) })}/>
              </label>
            </div>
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
              游标频率 f <strong className="num">{Number(freqGhz.toFixed(3))} GHz</strong>
            </span>
            <input
              type="range"
              min={zoom60 ? 50 : 1}
              max={zoom60 ? 70 : 300}
              step={.001}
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
              step={0.1}
              value={altitudeKm}
              onChange={(e) => change({ hsKm: Number(e.target.value) })}
            />
          </label>

          <label className="ctrl" style={{ fontSize: 12 }}>
            <span>
              海平面水汽密度 ρ₀ <strong className="num">{rhoGm3.toFixed(2)} g/m³</strong>
            </span>
            <input
              type="range"
              min={0}
              max={30}
              step={0.01}
              value={rhoGm3}
              onChange={(e) => change({ rhoGm3: Number(e.target.value) })}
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
              <input type="range" min={0.5} max={50} step={0.5} value={pathKm} onChange={(e) => change({ pathKm: Number(e.target.value) })} />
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
                  step={0.1}
                  value={elevationDeg}
                  onChange={(e) => change({ elDeg: Number(e.target.value) })}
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

            {!local && <div className="atm-note">
              {budget.canWrite ? <>
                {mode === 'specific' && '上图是每千米的损耗。'}
                {id} 按{budget.description}计算，写入气体 <b>{relative(budget.gasDb)} dB</b>
                {budget.cloudDb > 0 && <>、云雾 <b>{relative(budget.cloudDb)} dB</b></>}。
                本次替换“大气与雨”中的原值，不含示意雨层和雨致噪声。
              </> : <>
                当前图与 {id} 的路径不同。可在上方换共享设计，或
                <button type="button" className="ibtn sm" onClick={() => setMode(budget.path)}>
                  查看 {id} · {budget.description}
                </button>
              </>}
            </div>}
          {/* Write to Link Budget Slot button */}
          {onWriteBudget && (
            <button
              type="button"
              className="ibtn"
                disabled={!budget.canWrite}
              style={{ justifyContent: 'center' }}
              onClick={() => {
                  if (!budget.canWrite) return;
                  edit({ gasMode: 'p676' });
                  onWriteBudget({
                    gasDb: budget.gasDb,
                    cloudDb: budget.cloudDb,
                    detailGas: `${budget.detail}（P.676-13 晴空气体）`,
                    detailCloud: budget.cloudDb > 0 ? `${budget.detail}，云雾含水量 ${cloudLwc} g/m³（P.840-9）` : undefined,
                  });
                  setWrittenToast(`已将${budget.detail} 的气体衰减 ${budget.gasDb.toFixed(2)} dB 写入预算`);
                setTimeout(() => setWrittenToast(null), 3200);
              }}
            >
                <Layers size={13} /> {local ? '试算值不能写入预算' : `写入链路预算 · ${id} ${budget.description}`}
            </button>
          )}
          {writtenToast && (
            <div role="status" style={{ fontSize: 11.5, color: 'var(--c-ok)', textAlign: 'center', fontWeight: 500 }}>
              ✓ {writtenToast}
            </div>
          )}
        </div>
      </div>
    </div>
      </MathProse>
  );
}
