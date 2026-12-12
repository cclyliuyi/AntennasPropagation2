import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Satellite, Database } from 'lucide-react';
import {
  simulateLinkTimeline,
  GEO_ALTITUDE_KM,
  slantRangeKm,
  oneWayDelayMs,
  evalSatLinkInstant,
  slantGasEquivalent,
  slantRainAttenuation,
  type TerminalType,
  type PassRainMode,
} from '../../kernel/propAtmo/index';
import {
  DynamicLinkBudgetWaterfall,
  type DynamicWaterfallStep,
} from './DynamicLinkBudgetWaterfall';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { MathProse } from '../RichText.tsx';

export interface S5ExternalPreset {
  seq: number;
  hKm?: number;
  maxElDeg?: number;
  minElDeg?: number;
  freqGhz?: number;
  terminalType?: TerminalType;
  rainMode?: PassRainMode;
  fixedRainDb?: number;
  tMode?: 'zenith' | 'el25';
  play?: boolean;
}

interface S5LeoPassBudgetProps {
  externalPreset?: S5ExternalPreset | null;
  onOpenProvenance?: () => void;
  compact?: boolean;
}

export function S5LeoPassBudget({
  externalPreset,
  onOpenProvenance,
  compact = false,
}: S5LeoPassBudgetProps) {
  const [orbitMode, setOrbitMode] = useState<'leo550' | 'leo1200' | 'geo'>('leo550');
  const [hKm, setHKm] = useState(550);
  const [maxElDeg, setMaxElDeg] = useState(90);
  const [minElDeg, setMinElDeg] = useState(25);
  const [freqGhz, setFreqGhz] = useState(12);
  const [eirpDbw, setEirpDbw] = useState(36);
  const [terminalType, setTerminalType] = useState<TerminalType>('flat_array');
  const [g0Dbi, setG0Dbi] = useState(33);
  const [tClearK, setTClearK] = useState(120);
  const [bwMhz, setBwMhz] = useState(240);
  const [gasMode, setGasMode] = useState<'manual' | 'p676'>('manual');
  const [rainMode, setRainMode] = useState<PassRainMode>('none');
  const [fixedRainDb, setFixedRainDb] = useState(3.0);
  const [cnThresholdDb, setCnThresholdDb] = useState(8.0);
  const [geoElDeg, setGeoElDeg] = useState(40);

  // Playback state
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(10);
  const [sampleIdx, setSampleIdx] = useState(0);
  const animTimeRef = useRef<number | null>(null);
  const fracIdxRef = useRef<number>(0);

  // Compute full timeline directly from kernel (Iron Rule #4: zero canned playback)
  const timeline = useMemo(
    () =>
      simulateLinkTimeline(
        {
          hKm: orbitMode === 'geo' ? 550 : hKm,
          maxElDeg,
          minElDeg,
          dtS: 0.5,
        },
        {
          eirpDbw,
          freqGhz,
          terminalType,
          g0Dbi,
          scanExpN: 1.2,
          tClearK,
          bwMhz,
          gasMode,
          zenithGasDb: 0.1,
          rainMode,
          fixedRainDb,
          rainR001: 50,
          rainLatDeg: 31,
          rainH0Km: 4.5,
          rainPol: 'C',
          rainP: 0.1,
          cnThresholdDb,
        },
      ),
    [
      orbitMode,
      hKm,
      maxElDeg,
      minElDeg,
      eirpDbw,
      freqGhz,
      terminalType,
      g0Dbi,
      tClearK,
      bwMhz,
      gasMode,
      rainMode,
      fixedRainDb,
      cnThresholdDb,
    ],
  );

  // Find indices for zenith (TCA) and rising minElDeg
  const { zenithIdx, riseServiceIdx } = useMemo(() => {
    let bestZ = 0;
    let bestEl = -1;
    let firstSvc = 0;
    let foundSvc = false;
    for (let i = 0; i < timeline.frames.length; i++) {
      const p = timeline.frames[i];
      if (p.elDeg > bestEl) {
        bestEl = p.elDeg;
        bestZ = i;
      }
      if (!foundSvc && p.inService) {
        firstSvc = i;
        foundSvc = true;
      }
    }
    return { zenithIdx: bestZ, riseServiceIdx: firstSvc };
  }, [timeline.frames]);

  // Keep sampleIdx in bounds when timeline length changes
  useEffect(() => {
    setSampleIdx((prev) => {
      if (prev >= timeline.frames.length) {
        fracIdxRef.current = zenithIdx;
        return zenithIdx;
      }
      return prev;
    });
  }, [timeline.frames.length, zenithIdx]);

  // Initialize cursor at zenith on first mount
  const initializedRef = useRef(false);
  useEffect(() => {
    if (!initializedRef.current && timeline.frames.length > 0) {
      initializedRef.current = true;
      setSampleIdx(zenithIdx);
      fracIdxRef.current = zenithIdx;
    }
  }, [timeline.frames.length, zenithIdx]);

  // Apply external presets
  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.hKm === 'number') {
      setOrbitMode(externalPreset.hKm > 10000 ? 'geo' : externalPreset.hKm > 900 ? 'leo1200' : 'leo550');
      setHKm(externalPreset.hKm);
    }
    if (typeof externalPreset.maxElDeg === 'number') setMaxElDeg(externalPreset.maxElDeg);
    if (typeof externalPreset.minElDeg === 'number') setMinElDeg(externalPreset.minElDeg);
    if (typeof externalPreset.freqGhz === 'number') setFreqGhz(externalPreset.freqGhz);
    if (externalPreset.terminalType) setTerminalType(externalPreset.terminalType);
    if (externalPreset.rainMode) setRainMode(externalPreset.rainMode);
    if (typeof externalPreset.fixedRainDb === 'number') setFixedRainDb(externalPreset.fixedRainDb);
    if (externalPreset.tMode === 'zenith') {
      setPlaying(false);
      setSampleIdx(zenithIdx);
      fracIdxRef.current = zenithIdx;
    } else if (externalPreset.tMode === 'el25') {
      setPlaying(false);
      setSampleIdx(riseServiceIdx);
      fracIdxRef.current = riseServiceIdx;
    }
    if (typeof externalPreset.play === 'boolean') {
      if (externalPreset.play) {
        setSampleIdx(riseServiceIdx);
        fracIdxRef.current = riseServiceIdx;
      }
      setPlaying(externalPreset.play);
    }
  }, [externalPreset, zenithIdx, riseServiceIdx]);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const isVisible = useElementVisible(rootRef);
  const reducedMotion = usePrefersReducedMotion();

  // rAF playback loop (pauses offscreen or under prefers-reduced-motion)
  useEffect(() => {
    if (!playing || orbitMode === 'geo' || !isVisible || reducedMotion) {
      animTimeRef.current = null;
      return;
    }
    let raf = 0;
    const step = (ts: number) => {
      if (animTimeRef.current === null) {
        animTimeRef.current = ts;
      }
      const dtReal = Math.min(0.1, (ts - animTimeRef.current) / 1000);
      animTimeRef.current = ts;

      // dtS ≈ 0.5 s per sample -> advance speed / 0.5 samples per real second
      const pts = timeline.frames;
      const dtPerSample = pts.length > 1 ? pts[1].tS - pts[0].tS : 0.5;
      let nextFrac = fracIdxRef.current + (dtReal * speed) / Math.max(0.05, dtPerSample);
      if (nextFrac >= pts.length - 1) {
        nextFrac = 0;
      }
      fracIdxRef.current = nextFrac;
      setSampleIdx(Math.floor(nextFrac));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, orbitMode, timeline.frames, isVisible, reducedMotion]);

  // GEO static instant evaluation (for LEO vs GEO comparison)
  const geoFrame = useMemo(() => {
    const rKm = slantRangeKm(GEO_ALTITUDE_KM, geoElDeg);
    const sinEl = Math.sin((geoElDeg * Math.PI) / 180);
    const gasDb =
      gasMode === 'p676'
        ? slantGasEquivalent(freqGhz, geoElDeg, 1013.25, 288.15, 7.5).totalDb
        : 0.1 / sinEl;
    const rainDb =
      rainMode === 'none'
        ? 0
        : rainMode === 'fixed'
          ? fixedRainDb
          : slantRainAttenuation({
              fGhz: freqGhz,
              r001: 50,
              elDeg: geoElDeg,
              latDeg: 31,
              hsKm: 0,
              h0Km: 4.5,
              pol: 'C',
              pList: [0.1],
            }).Ap['0.1'] ?? 3.26;
    const inst = evalSatLinkInstant({
      eirpDbw: eirpDbw + 18, // Typical GEO high-gain transponder EIRP (+18 dB relative to LEO beam)
      freqGhz,
      rangeKm: rKm,
      elDeg: geoElDeg,
      gasDb,
      rainDb,
      rxGainDbi: g0Dbi + 6, // GEO 0.9 m dish (~39 dBi)
      tClearK,
      bwMhz,
      cnThresholdDb,
    });
    return {
      tS: 0,
      elDeg: geoElDeg,
      azDeg: 180,
      rangeKm: rKm,
      rangeRateKmS: 0,
      dopplerKhz: 0,
      dopplerRateKhzS: 0,
      delayMs: oneWayDelayMs(rKm),
      inService: true,
      scanLossDb: 0,
      gasDb,
      rainDb,
      rxGainDbi: g0Dbi + 6,
      ...inst,
      eirpUsed: eirpDbw + 18,
    };
  }, [geoElDeg, gasMode, freqGhz, rainMode, fixedRainDb, eirpDbw, g0Dbi, tClearK, bwMhz, cnThresholdDb]);

  const current =
    orbitMode === 'geo'
      ? geoFrame
      : {
          ...(timeline.frames[Math.min(sampleIdx, timeline.frames.length - 1)] ?? timeline.frames[0]),
          eirpUsed: eirpDbw,
        };

  // Build exact waterfall steps whose algebraic sum equals C/N0 (< 0.001 dB error)
  const waterfallSteps: DynamicWaterfallStep[] = useMemo(() => {
    const tSysDbK = 10 * Math.log10(Math.max(1, current.tSysK));
    return [
      { id: 'eirp', label: '卫星 EIRP', value: current.eirpUsed, unit: 'dBW', kind: 'pos', color: 'var(--c-beam)' },
      { id: 'fspl', label: '自由空间损耗 L_fs', value: -current.fsplDb, unit: 'dB', kind: 'neg', color: 'var(--c-efield)' },
      { id: 'gas', label: '晴空气体 A_gas(θ_e)', value: -current.gasDb, unit: 'dB', kind: 'neg', color: 'var(--c-approx)' },
      { id: 'rain', label: '雨致信号衰减 A_rain', value: -current.rainDb, unit: 'dB', kind: 'neg', color: 'var(--c-phase)' },
      { id: 'gr', label: terminalType === 'flat_array' ? '终端增益 G_r(含扫描)' : '抛物面增益 G_r', value: current.rxGainDbi, unit: 'dBi', kind: 'pos', color: 'var(--c-ok)' },
      { id: 'tsys', label: '系统噪声 −10lg T_sys', value: -tSysDbK, unit: 'dBK', kind: 'neg', color: 'var(--c-warn)' },
      { id: 'kb', label: '玻尔兹曼 −10lg k_B', value: 228.5991, unit: 'dB', kind: 'const', color: 'var(--c-geom)' },
    ];
  }, [current, terminalType]);

  // Polar sky view geometry
  const skyR = 76;
  const skyCx = 94;
  const skyCy = 92;
  const elToR = (el: number) => ((90 - Math.max(0, Math.min(90, el))) / 90) * skyR;
  const skyPt = (el: number, az: number) => {
    const r = elToR(el);
    const rad = ((az - 90) * Math.PI) / 180;
    return { x: skyCx + r * Math.cos(rad), y: skyCy + r * Math.sin(rad) };
  };
  const skyTrackPath = useMemo(() => {
    if (orbitMode === 'geo') return '';
    return timeline.frames
      .filter((_, i) => i % 2 === 0 || i === timeline.frames.length - 1)
      .map((p, idx) => {
        const pt = skyPt(p.elDeg, p.azDeg);
        return `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      })
      .join(' ');
  }, [timeline.frames, orbitMode]);
  const curSkyPt = skyPt(current.elDeg, current.azDeg);

  // Earth cross-section geometry (bottom-left)
  const earthW = 240;
  const earthH = 152;
  const gx = 120;
  const gy = 132;
  const satAngleRad =
    orbitMode === 'geo'
      ? (geoElDeg * Math.PI) / 180
      : ((current.tS <= 0 ? 180 - current.elDeg : current.elDeg) * Math.PI) / 180;
  const orbitVisR = 96;
  const satX = gx + orbitVisR * Math.cos(satAngleRad);
  const satY = gy - orbitVisR * Math.sin(satAngleRad);

  // 4 Sparklines builder
  const sparkW = 215;
  const sparkH = 62;
  const renderSparkline = (
    title: string,
    unit: string,
    getter: (p: (typeof timeline.frames)[number]) => number,
    color: string,
    curVal: number,
    threshold?: number,
  ) => {
    const pts = timeline.frames;
    let mn = Infinity;
    let mx = -Infinity;
    for (const p of pts) {
      const v = getter(p);
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
    if (typeof threshold === 'number') {
      mn = Math.min(mn, threshold - 2);
      mx = Math.max(mx, threshold + 2);
    }
    const span = Math.max(1e-3, mx - mn);
    const sx = (i: number) => 8 + (i / Math.max(1, pts.length - 1)) * (sparkW - 16);
    const sy = (v: number) => sparkH - 12 - ((v - mn) / span) * (sparkH - 22);
    const d = pts
      .filter((_, i) => i % 2 === 0 || i === pts.length - 1)
      .map((p, idx) => {
        const origIdx = Math.min(pts.length - 1, idx * 2);
        return `${idx === 0 ? 'M' : 'L'} ${sx(origIdx).toFixed(1)} ${sy(getter(p)).toFixed(1)}`;
      })
      .join(' ');
    const curX = sx(Math.min(sampleIdx, pts.length - 1));
    const curY = sy(curVal);
    return (
      <div
        style={{
          background: 'var(--c-paper)',
          border: '1px solid var(--c-rule)',
          borderRadius: 7,
          padding: '6px 8px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 2 }}>
          <span style={{ color: 'var(--c-ink2)' }}>{title}</span>
          <strong className="num" style={{ color }}>
            {curVal.toFixed(1)} {unit}
          </strong>
        </div>
        <svg viewBox={`0 0 ${sparkW} ${sparkH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
          {typeof threshold === 'number' && (
            <line
              x1="8"
              y1={sy(threshold)}
              x2={sparkW - 8}
              y2={sy(threshold)}
              stroke="var(--c-warn)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}
          <path d={d} fill="none" stroke={color} strokeWidth="1.8" />
          {orbitMode !== 'geo' && (
            <>
              <line x1={curX} y1="6" x2={curX} y2={sparkH - 8} stroke="var(--c-ink3)" strokeWidth="1" strokeDasharray="2 2" />
              <circle cx={curX} cy={curY} r="3.2" fill={color} stroke="var(--c-paper)" strokeWidth="1" />
            </>
          )}
        </svg>
      </div>
    );
  };

  return (
    <MathProse>
    <div ref={rootRef} className="sandbox" id="sandbox-S5">
      <div className="sb-h">
        <div className="sb-title">
          <span className="tag">S5</span>
          <Satellite size={14} style={{ color: 'var(--c-beam)' }} />
          <span>LEO 卫星过顶实时链路预算台（逐帧轨道几何 + 动态瀑布图）</span>
        </div>
        <div className="sb-acts">
          <span className="tag-badge" style={{ fontSize: 10.5 }} title="圆轨道、非旋转地球近似，地球自转典型多普勒修正约 ±5%">
            A7 简化轨道模型 (±5%)
          </span>
          {onOpenProvenance && (
            <button type="button" className="ibtn sm" onClick={onOpenProvenance}>
              <Database size={12} /> 数据来源
            </button>
          )}
          <button
            type="button"
            className="ibtn sm"
            onClick={() => {
              setOrbitMode('leo550');
              setHKm(550);
              setMaxElDeg(90);
              setMinElDeg(25);
              setFreqGhz(12);
              setEirpDbw(36);
              setTerminalType('flat_array');
              setG0Dbi(33);
              setTClearK(120);
              setBwMhz(240);
              setGasMode('manual');
              setRainMode('none');
              setFixedRainDb(3.0);
              setCnThresholdDb(8.0);
              setPlaying(false);
              setSampleIdx(zenithIdx);
              fracIdxRef.current = zenithIdx;
            }}
          >
            <RotateCcw size={12} /> 复位贯穿例
          </button>
        </div>
      </div>

      {/* Mode Switchers */}
      <div
        style={{
          padding: '9px 16px',
          borderBottom: '1px solid var(--c-rule)',
          background: 'var(--c-sunk)',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>轨道：</span>
        {(
          [
            { id: 'leo550', label: 'LEO 550 km', h: 550 },
            { id: 'leo1200', label: 'LEO 1200 km', h: 1200 },
            { id: 'geo', label: 'GEO 35 786 km 对照', h: GEO_ALTITUDE_KM },
          ] as const
        ).map((orb) => (
          <button
            key={orb.id}
            type="button"
            className={`ibtn sm${orbitMode === orb.id ? ' active' : ''}`}
            onClick={() => {
              setOrbitMode(orb.id);
              if (orb.id !== 'geo') setHKm(orb.h);
              if (orb.id === 'geo') setPlaying(false);
            }}
          >
            {orb.label}
          </button>
        ))}

        <span style={{ width: 8 }} />
        <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>终端：</span>
        <button
          type="button"
          className={`ibtn sm${terminalType === 'flat_array' ? ' active' : ''}`}
          onClick={() => setTerminalType('flat_array')}
        >
          平板相控阵 (n=1.2)
        </button>
        <button
          type="button"
          className={`ibtn sm${terminalType === 'tracking_dish' ? ' active' : ''}`}
          onClick={() => setTerminalType('tracking_dish')}
        >
          机械跟踪抛物面
        </button>

        <span style={{ width: 8 }} />
        <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>雨：</span>
        {(
          [
            { id: 'none', label: '晴空 (仅气体)' },
            { id: 'fixed', label: `固定 ${fixedRainDb.toFixed(1)} dB 雨` },
            { id: 'p618', label: 'P.618 动态雨 (p=0.1% 示意)' },
          ] as const
        ).map((rm) => (
          <button
            key={rm.id}
            type="button"
            className={`ibtn sm${rainMode === rm.id ? ' active' : ''}`}
            onClick={() => setRainMode(rm.id)}
          >
            {rm.label}
          </button>
        ))}
      </div>

      {/* Main Split: Left Visuals (Sky + Earth Cross-section) | Right Live Dynamic Waterfall */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(240px, 310px) minmax(0, 1fr)',
          gap: 12,
          padding: '12px 14px',
          background: 'var(--c-paper)',
        }}
        className="ch10-s5-grid"
      >
        {/* Left Column: Sky View + Earth Cross-section */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Polar Sky View */}
          <div style={{ background: 'var(--c-sunk)', borderRadius: 8, border: '1px solid var(--c-rule)', padding: '8px 10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 2 }}>
              <span style={{ fontWeight: 600 }}>天空极坐标视图（天顶在中心）</span>
              <span className="num" style={{ color: 'var(--c-beam)' }}>
                {current.inService ? '可用窗口内' : '低于工作仰角'}
              </span>
            </div>
            <svg viewBox="0 0 188 184" style={{ width: '100%', maxWidth: 190, height: 'auto', margin: '0 auto', display: 'block' }}>
              <circle cx={skyCx} cy={skyCy} r={skyR} fill="var(--c-paper)" stroke="var(--c-ink3)" strokeWidth="1.2" />
              <circle cx={skyCx} cy={skyCy} r={elToR(30)} fill="none" stroke="var(--c-rule)" strokeWidth="1" />
              <circle cx={skyCx} cy={skyCy} r={elToR(60)} fill="none" stroke="var(--c-rule)" strokeWidth="1" />
              {/* Min elevation dashed ring */}
              <circle
                cx={skyCx}
                cy={skyCy}
                r={elToR(minElDeg)}
                fill="none"
                stroke="var(--c-geom)"
                strokeWidth="1.4"
                strokeDasharray="4 3"
              />
              <line x1={skyCx - skyR} y1={skyCy} x2={skyCx + skyR} y2={skyCy} stroke="var(--c-rule)" strokeWidth="1" />
              <line x1={skyCx} y1={skyCy - skyR} x2={skyCx} y2={skyCy + skyR} stroke="var(--c-rule)" strokeWidth="1" />
              <text x={skyCx} y="12" textAnchor="middle" fontSize="9.5" fill="var(--c-ink3)">N</text>
              <text x={skyCx} y="180" textAnchor="middle" fontSize="9.5" fill="var(--c-ink3)">S</text>
              <text x="10" y={skyCy + 3} fontSize="9.5" fill="var(--c-ink3)">W</text>
              <text x="176" y={skyCy + 3} fontSize="9.5" fill="var(--c-ink3)">E</text>
              {skyTrackPath && (
                <path d={skyTrackPath} fill="none" stroke="var(--c-beam)" strokeWidth="2.2" strokeOpacity="0.8" />
              )}
              <circle
                cx={curSkyPt.x}
                cy={curSkyPt.y}
                r="5.5"
                fill={current.marginDb < 0 ? 'var(--c-warn)' : 'var(--c-beam)'}
                stroke="var(--c-paper)"
                strokeWidth="1.5"
              />
            </svg>
          </div>

          {/* Earth Cross-section */}
          <div style={{ background: 'var(--c-sunk)', borderRadius: 8, border: '1px solid var(--c-rule)', padding: '8px 10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 2 }}>
              <span style={{ fontWeight: 600 }}>斜距与扫描角剖面</span>
              <span className="num" style={{ color: 'var(--c-geom)' }}>
                d_s = {current.rangeKm.toFixed(0)} km
              </span>
            </div>
            <svg viewBox={`0 0 ${earthW} ${earthH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {/* Orbit arc */}
              <path
                d={`M ${gx - orbitVisR} ${gy} A ${orbitVisR} ${orbitVisR} 0 0 1 ${gx + orbitVisR} ${gy}`}
                fill="none"
                stroke="var(--c-rule)"
                strokeWidth="1.3"
                strokeDasharray="4 3"
              />
              {/* Rain region if raining */}
              {current.rainDb > 0.05 && (
                <rect x={gx - 55} y={gy - 30} width="110" height="30" fill="var(--c-phase)" fillOpacity="0.16" rx="3" />
              )}
              {/* Curved earth cap */}
              <path
                d={`M 0 ${gy + 16} Q ${gx} ${gy - 6} ${earthW} ${gy + 16} L ${earthW} ${earthH} L 0 ${earthH} Z`}
                fill="var(--c-medium-4)"
                fillOpacity="0.22"
                stroke="var(--c-ink3)"
                strokeWidth="1.2"
              />
              {/* Slant RF beam */}
              <line
                x1={gx}
                y1={gy}
                x2={satX}
                y2={satY}
                stroke={current.marginDb < 0 ? 'var(--c-warn)' : 'var(--c-beam)'}
                strokeWidth="2.4"
              />
              <circle cx={gx} cy={gy} r="4" fill="var(--c-ink)" />
              <circle cx={satX} cy={satY} r="5.5" fill="var(--c-beam)" stroke="var(--c-paper)" strokeWidth="1.5" />
              <text x="8" y="16" fontSize="10" fill="var(--c-ink2)" className="num">
                单程时延 {current.delayMs.toFixed(2)} ms
              </text>
              <text x={earthW - 8} y="16" textAnchor="end" fontSize="10" fill="var(--c-phase)" className="num">
                多普勒 {current.dopplerKhz >= 0 ? '+' : ''}{current.dopplerKhz.toFixed(1)} kHz
              </text>
            </svg>
          </div>
        </div>

        {/* Right Column: Dynamic Link Budget Waterfall */}
        <DynamicLinkBudgetWaterfall
          title={
            orbitMode === 'geo'
              ? `GEO 静态对照（H = 35 786 km, 仰角 ${geoElDeg}°）`
              : `LEO ${hKm} km 实时动态瀑布图（t = ${current.tS >= 0 ? '+' : ''}${current.tS.toFixed(1)} s）`
          }
          steps={waterfallSteps}
          cn0DbHz={current.cn0DbHz}
          cnDb={current.cnDb}
          bwMhz={bwMhz}
          thresholdDb={cnThresholdDb}
          marginDb={current.marginDb}
          tSysK={current.tSysK}
          rainDb={current.rainDb}
          deltaTK={current.deltaTK}
          gtDegDb={current.gtDegDb}
          elDeg={current.elDeg}
          onOpenProvenance={onOpenProvenance}
          compact={compact}
        />
      </div>

      {/* Bottom Playback Bar & Controls */}
      {orbitMode !== 'geo' ? (
        <div
          style={{
            padding: '10px 16px',
            borderTop: '1px solid var(--c-rule)',
            background: 'var(--c-sunk)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`ibtn sm${playing ? ' active' : ''}`}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? <Pause size={13} /> : <Play size={13} />}
              {playing ? '暂停过顶' : '播放过顶'}
            </button>
            <input
              type="range"
              min={0}
              max={Math.max(1, timeline.frames.length - 1)}
              step={1}
              value={sampleIdx}
              onChange={(e) => {
                setPlaying(false);
                const idx = Number(e.target.value);
                setSampleIdx(idx);
                fracIdxRef.current = idx;
              }}
              style={{ flex: 1, minWidth: 160 }}
              aria-label="过顶时间轴"
            />
            <span className="num" style={{ fontSize: 12, fontWeight: 600, minWidth: 62, textAlign: 'right' }}>
              t = {current.tS >= 0 ? '+' : ''}{current.tS.toFixed(0)} s
            </span>
            <div style={{ display: 'inline-flex', gap: 4 }}>
              {[1, 5, 15, 30].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  className={`ibtn sm${speed === sp ? ' active' : ''}`}
                  onClick={() => setSpeed(sp)}
                >
                  {sp}×
                </button>
              ))}
            </div>
            <button
              type="button"
              className="ibtn sm"
              onClick={() => {
                setPlaying(false);
                setSampleIdx(riseServiceIdx);
                fracIdxRef.current = riseServiceIdx;
              }}
            >
              跳至 {minElDeg}° 升起
            </button>
            <button
              type="button"
              className="ibtn sm"
              onClick={() => {
                setPlaying(false);
                setSampleIdx(zenithIdx);
                fracIdxRef.current = zenithIdx;
              }}
            >
              跳至最高仰角
            </button>
          </div>

          {/* 4 Synchronized Time-Series Sparklines */}
          {!compact && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
                gap: 8,
              }}
            >
              {renderSparkline('仰角 θ_e', '°', (p) => p.elDeg, 'var(--c-geom)', current.elDeg, minElDeg)}
              {renderSparkline('斜距 d_s', 'km', (p) => p.rangeKm, 'var(--c-efield)', current.rangeKm)}
              {renderSparkline('多普勒 f_D', 'kHz', (p) => p.dopplerKhz, 'var(--c-phase)', current.dopplerKhz, 0)}
              {renderSparkline(`载噪比 C/N (门限 ${cnThresholdDb} dB)`, 'dB', (p) => p.cnDb, 'var(--c-beam)', current.cnDb, cnThresholdDb)}
            </div>
          )}
        </div>
      ) : (
        <div style={{ padding: '10px 16px', borderTop: '1px solid var(--c-rule)', background: 'var(--c-sunk)' }}>
          <label className="ctrl" style={{ maxWidth: 340 }}>
            <span>
              GEO 地面站仰角 θ_e <strong className="num">{geoElDeg}°</strong>（斜距 {geoFrame.rangeKm.toFixed(0)} km，单程时延 {geoFrame.delayMs.toFixed(1)} ms）
            </span>
            <input type="range" min={10} max={85} step={1} value={geoElDeg} onChange={(e) => setGeoElDeg(Number(e.target.value))} />
          </label>
        </div>
      )}

      {/* Parameter Sliders */}
      {!compact && (
        <div className="ctrl-grid" style={{ padding: '12px 16px', borderTop: '1px solid var(--c-rule)' }}>
          <label className="ctrl">
            <span>
              过顶最大仰角 <strong className="num">{maxElDeg}°</strong>
            </span>
            <input
              type="range"
              min={Math.max(25, minElDeg + 5)}
              max={90}
              step={1}
              value={maxElDeg}
              onChange={(e) => setMaxElDeg(Number(e.target.value))}
            />
          </label>
          <label className="ctrl">
            <span>
              最低工作仰角 θ_min <strong className="num">{minElDeg}°</strong>
            </span>
            <input
              type="range"
              min={10}
              max={60}
              step={0.5}
              value={minElDeg}
              onChange={(e) => {
                const v = Number(e.target.value);
                setMinElDeg(v);
                if (maxElDeg < v + 5) setMaxElDeg(Math.min(90, v + 5));
              }}
            />
          </label>
          <label className="ctrl">
            <span>
              载波频率 f <strong className="num">{freqGhz} GHz</strong>
            </span>
            <input type="range" min={2} max={30} step={1} value={freqGhz} onChange={(e) => setFreqGhz(Number(e.target.value))} />
          </label>
          <label className="ctrl">
            <span>
              晴空系统噪声 T_晴 <strong className="num">{tClearK} K</strong>
            </span>
            <input type="range" min={50} max={350} step={5} value={tClearK} onChange={(e) => setTClearK(Number(e.target.value))} />
          </label>
          {rainMode === 'fixed' && (
            <label className="ctrl">
              <span>
                固定雨衰 <strong className="num">{fixedRainDb.toFixed(1)} dB</strong>
              </span>
              <input type="range" min={0} max={15} step={0.5} value={fixedRainDb} onChange={(e) => setFixedRainDb(Number(e.target.value))} />
            </label>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className={`ibtn sm${gasMode === 'p676' ? ' active' : ''}`}
              onClick={() => setGasMode((m) => (m === 'manual' ? 'p676' : 'manual'))}
            >
              气体模型：{gasMode === 'manual' ? '天顶 0.10 dB / sin θ_e (标准基准值)' : 'ITU-R P.676 实时计算'}
            </button>
          </div>
        </div>
      )}

      {/* Full-Pass Summary Readout Strip */}
      <div className="ro-grid" style={{ padding: '10px 16px 14px', borderTop: '1px solid var(--c-rule)' }}>
        <div className="ro">
          <div className="ro-l">轨道速度 · 周期 · 可用时长</div>
          <div className="ro-v num">
            {orbitMode === 'geo'
              ? '3.07 km/s · 24 h · 连续'
              : `${timeline.pass.vKmS.toFixed(2)} km/s · ${timeline.pass.visibleDurationS.toFixed(0)} s`}
          </div>
          <div className="ro-s">
            {orbitMode === 'geo'
              ? `GEO 斜距 ${geoFrame.rangeKm.toFixed(0)} km · 单程 ${geoFrame.delayMs.toFixed(1)} ms`
              : `周期 ${timeline.pass.periodMin.toFixed(1)} min · 覆盖半径 ${timeline.pass.coverageRadiusKm.toFixed(0)} km`}
          </div>
        </div>
        <div className="ro">
          <div className="ro-l">可用段 C/N 极值与摆幅</div>
          <div className="ro-v num" style={{ color: 'var(--c-beam)' }}>
            {orbitMode === 'geo'
              ? `${geoFrame.cnDb.toFixed(2)} dB (恒定)`
              : `${timeline.serviceSummary.cnMinDb.toFixed(2)} ~ ${timeline.serviceSummary.cnMaxDb.toFixed(2)} dB`}
          </div>
          <div className="ro-s">
            {orbitMode === 'geo'
              ? '同步卫星仰角固定，无过顶摆幅'
              : `单圈摆幅 ${timeline.serviceSummary.cnSwingDb.toFixed(2)} dB（${terminalType === 'flat_array' ? '含平板扫描损失' : '无扫描损失'}）`}
          </div>
        </div>
        <div className="ro">
          <div className="ro-l">当前多普勒与变化率</div>
          <div className="ro-v num" style={{ color: 'var(--c-phase)' }}>
            {current.dopplerKhz >= 0 ? '+' : ''}{current.dopplerKhz.toFixed(1)} kHz
          </div>
          <div className="ro-s">
            df_D/dt = {current.dopplerRateKhzS.toFixed(2)} kHz/s（头顶处变化最快）
          </div>
        </div>
        <div className="ro">
          <div className="ro-l">整圈低于 {cnThresholdDb} dB 门限中断时长</div>
          <div
            className="ro-v num"
            style={{
              color:
                (orbitMode === 'geo' ? geoFrame.marginDb < 0 : timeline.serviceSummary.negativeMarginS > 0.1)
                  ? 'var(--c-warn)'
                  : 'var(--c-ok)',
            }}
          >
            {orbitMode === 'geo'
              ? geoFrame.marginDb < 0
                ? '持续中断'
                : '0 s (闭合)'
              : `${timeline.serviceSummary.negativeMarginS.toFixed(1)} s`}
          </div>
          <div className="ro-s">
            {orbitMode === 'geo'
              ? `当前余量 ${geoFrame.marginDb.toFixed(2)} dB`
              : timeline.serviceSummary.negativeMarginS > 0.1
                ? '低仰角区掉线！可提高 θ_min 或增口径'
                : '整个可用过顶窗口全部闭合'}
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
