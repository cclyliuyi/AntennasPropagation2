import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Satellite, Database } from 'lucide-react';
import {
  simulateLinkTimeline,
  GEO_ALTITUDE_KM,

  oneWayDelayMs, visiblePassDurationS,

  type TerminalType,
  type PassRainMode,
} from '../../kernel/propAtmo/index';
import {
  DynamicLinkBudgetWaterfall,
  downlinkSteps,
} from './DynamicLinkBudgetWaterfall';
import { DesignBar, useDesign } from '../../chapters/ch10/design';
import { defaults, downlink, longestReception, passInputs } from '../../chapters/ch10/designModel';
import { useElementVisible } from '../../hooks/useElementVisible.ts';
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
  const leo = useDesign('W1');
  const geo = useDesign('W2');
  const [showGeo, setShowGeo] = useState(false);
  const {d, edit} = showGeo ? geo : leo;
  const orbitMode = showGeo ? 'geo' : leo.d.hKm === 550 ? 'leo550' : 'leo1200';
  const { hKm, maxElDeg, elDeg: minElDeg } = leo.d;
  const { elDeg: geoElDeg } = geo.d;
  const { fGhz: freqGhz, rainDb: fixedRainDb, tClearK, terminalType, bwMhz, gasMode, rainMode, cnThresholdDb } = d;

  // Playback state
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(15);
  const [sampleIdx, setSampleIdx] = useState(0);
  const animTimeRef = useRef<number | null>(null);
  const fracIdxRef = useRef<number>(0);

  const timeline = useMemo(
    () => simulateLinkTimeline({hKm, maxElDeg, minElDeg, dtS:0.5}, passInputs(leo.d)),
    [leo.d],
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

  function seek(idx: number, play = false) {
    setPlaying(play);
    setSampleIdx(idx);
    fracIdxRef.current = idx;
  }
  const [cursor, setCursor] = useState<'peak' | 'rise' | 'play' | null>('peak');
  useEffect(() => {
    if (cursor) {
      seek(cursor === 'peak' ? zenithIdx : riseServiceIdx, cursor === 'play');
      setCursor(null);
    } else if (sampleIdx >= timeline.frames.length) seek(zenithIdx);
  }, [cursor, timeline]);

  // Only an explicit preset may write to the shared design. Recomputing a
  // timeline after a user edit must never re-apply the old preset.
  useEffect(() => {
    const p = externalPreset;
    if (!p) return;
    const geoRequested = (p.hKm ?? 550) > 10000;
    setShowGeo(geoRequested);
    const route = geoRequested ? geo : leo;
    route.edit({
      ...(!geoRequested && p.hKm !== undefined ? {hKm:p.hKm > 900 ? 1200 : 550} : {}),
      ...(p.maxElDeg !== undefined ? {maxElDeg:p.maxElDeg} : {}),
      ...(p.tMode === 'el25' ? {elDeg:25} : p.minElDeg !== undefined ? {elDeg:p.minElDeg} : {}),
      fGhz:p.freqGhz ?? route.d.fGhz, terminalType:p.terminalType ?? route.d.terminalType,
      rainMode:p.rainMode ?? route.d.rainMode, rainDb:p.fixedRainDb ?? route.d.rainDb,
    });
    setCursor(p.play ? 'play' : p.tMode === 'el25' ? 'rise' : 'peak');
  }, [externalPreset]);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const isVisible = useElementVisible(rootRef);


  // Playback is opt-in. Pause computation when the lab is offscreen.
  useEffect(() => {
    if (!playing || orbitMode === 'geo' || !isVisible) {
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
  }, [playing, speed, orbitMode, timeline.frames, isVisible]);

  const geoFrame = useMemo(() => {
    const x = downlink(geo.d);
    return { ...x, tS: 0, azDeg:180, rangeRateKmS:0, dopplerKhz:0, dopplerRateKhzS:0,
      delayMs:oneWayDelayMs(x.rangeKm), inService:true, scanLossDb:0 };
  }, [geo.d]);
  const index = Math.min(sampleIdx, timeline.frames.length - 1);
  const current = showGeo ? geoFrame : {...timeline.frames[index], eirpUsed:leo.d.eirpDbw};
  const waterfallSteps = downlinkSteps(current, terminalType === 'flat_array' && !showGeo);
  const mirror = timeline.frames.length - 1 - index;
  const partner = timeline.frames[mirror];
  const service = timeline.serviceSummary;
  const seconds = service.visibleDurationS;
  const continuous = useMemo(() => longestReception(timeline.frames), [timeline]);
  const previous = leo.saved;
  const refSeconds = useMemo(() => previous ? visiblePassDurationS(previous.hKm, previous.maxElDeg, previous.elDeg) : null, [previous]);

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
  // Project the track onto the local east–up plane. Non-overhead passes
  // have a southward component not visible here, preserved by the sky view.
  const track = useMemo(() => {
    const coords = timeline.frames.map(f => {
      const el = f.elDeg * Math.PI/180;
      return { x:f.rangeKm*Math.cos(el)*Math.sin(f.azDeg*Math.PI/180), y:f.rangeKm*Math.sin(el) };
    });
    const scaleX = 106 / Math.abs(coords[0].x);
    const scaleY = 92 / coords[zenithIdx].y;
    return coords.map(p => ({x:gx + p.x*scaleX, y:gy - p.y*scaleY}));
  }, [timeline.frames, zenithIdx]);
  const trackPath = useMemo(() => track.map(p => p.x.toFixed(2)+','+p.y.toFixed(2)).join(' '), [track]);
  const satX = showGeo ? gx + 95 * Math.cos(geoElDeg * Math.PI / 180) : track[index].x;
  const satY = showGeo ? gy - 95 * Math.sin(geoElDeg * Math.PI / 180) : track[index].y;
  function dragOrbit(e:React.PointerEvent<SVGSVGElement>) {
    if (showGeo || (e.type !== 'pointerdown' && !e.currentTarget.hasPointerCapture(e.pointerId))) return;
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId);
    const bounds = e.currentTarget.getBoundingClientRect();
    const x = earthW * (e.clientX-bounds.left)/bounds.width;
    let lo=0, hi=track.length-1;
    while (lo < hi) {
      const mid = (lo+hi) >> 1;
      if (track[mid].x < x) lo=mid+1;
      else hi=mid;
    }
    seek(lo);
  }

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
          <span>低轨卫星过境 · 刚升起和即将落下有什么不同？</span>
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
              setShowGeo(false);
              leo.reset();
              setSpeed(15);
              setCursor('peak');
            }}
          >
            <RotateCcw size={12} /> 复位到 550 km
          </button>
        </div>
      </div>

      <DesignBar scope={showGeo ? 'W2' : 'W1'} hideReset={!showGeo} />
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
              setShowGeo(orb.id === 'geo');
              if (orb.id !== 'geo') leo.edit({hKm: orb.h});
              setCursor('peak');
            }}
          >
            {orb.label}
          </button>
        ))}

        <span style={{ width: 8 }} />
        {!showGeo && <><span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>终端：</span>
        <button
          type="button"
          className={`ibtn sm${terminalType === 'flat_array' ? ' active' : ''}`}
          onClick={() => edit({terminalType:'flat_array'})}
        >
          平板相控阵 (n=1.2)
        </button>
        <button
          type="button"
          className={`ibtn sm${terminalType === 'tracking_dish' ? ' active' : ''}`}
          onClick={() => edit({terminalType:'tracking_dish'})}
        >
          机械跟踪抛物面
        </button></>}

        <span style={{ width: 8 }} />
        <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>雨：</span>
        {(
          [
            { id: 'none', label: '晴空 (仅气体)' },
            { id: 'fixed', label: `固定 ${fixedRainDb.toFixed(1)} dB 雨` },
            { id: 'p618', label: 'P.618 · p=' + Number((100 - d.targetAvailPct).toFixed(5)) + '%' },
          ] as const
        ).map((rm) => (
          <button
            key={rm.id}
            type="button"
            className={`ibtn sm${rainMode === rm.id ? ' active' : ''}`}
            onClick={() => edit({rainMode:rm.id})}
          >
            {rm.label}
          </button>
        ))}
      </div>

      {!showGeo ? <div className="atm-inset">
        <div className="atm-row">
          {[25,35].map(deg => <button type="button" className="ibtn sm" key={deg}
            disabled={deg > maxElDeg - 5} aria-pressed={deg === minElDeg}
            onClick={() => { leo.edit({elDeg: deg}); setCursor('rise'); }}>最低仰角 {deg}°</button>)}
          <button type="button" className="ibtn sm" onClick={()=>seek(riseServiceIdx)}>锁定升起 {minElDeg}°</button>
          <button type="button" className="ibtn sm" onClick={()=>seek(index===zenithIdx ? timeline.frames.length-1-riseServiceIdx : mirror)}>换到另一侧同仰角</button>
          <button type="button" className="ibtn sm" onClick={()=>{leo.edit({...defaults.W1,rainMode:'fixed'});setCursor('rise')}}>挑战 · 550 km 遇 3 dB 雨衰</button>
        </div>
        <div className="atm-amounts">
          <div>同仰角 {current.elDeg.toFixed(1)}° · 斜距相同<b>{current.rangeKm.toFixed(1)} km</b></div>
          <div>{current.tS < 0 ? '升起' : current.tS > 0 ? '落下' : '最高点'} · 当前频移<b>{current.dopplerKhz.toFixed(2)} kHz</b></div>
          <div>另一侧 · 对照频移<b>{partner.dopplerKhz.toFixed(2)} kHz</b></div>
          <div>工作窗口 · 最小余量<b>{seconds.toFixed(1)} s · {service.minMarginDb.toFixed(2)} dB</b></div>
        </div>
        <div className="atm-readout">窗口内余量连续不低于 0 dB 的最长时段约为 <b>{continuous.toFixed(1)} s</b>，传四分钟{continuous >= 240 ? '还余' : '还差'} {Math.abs(continuous - 240).toFixed(1)} s。</div>
          <div>{index===zenithIdx ? '此刻斜距最短，距离变化率为零。先锁定升起时刻，再比较另一侧。' :
          '两个时刻的距离一样，变化率却反号。靠近时频率偏高，远离时偏低。'} 在轨迹图上左右拖动卫星，或用下方时间轴逐帧观察。</div>
      </div> : <div className="atm-inset">切换至 10.4 的 W2，读取 {d.eirpDbw} dBW 卫星 EIRP 和 {d.dishM} m 抛物面。W1 的轨道与设备仍保留。</div>}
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
                {current.inService ? '工作仰角内' : '低于工作仰角'}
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
              <span style={{ fontWeight: 600 }}>{showGeo?'静止站视线':'东西向投影 · 纵向放大'}</span>
              <span className="num" style={{ color: 'var(--c-geom)' }}>
                d_s = {current.rangeKm.toFixed(0)} km
              </span>
            </div>
            <svg viewBox={`0 0 ${earthW} ${earthH}`} style={{ width: '100%', height: 'auto', display: 'block', cursor:showGeo?'default':'ew-resize',touchAction:'pan-y' }} role="img" aria-label="卫星轨迹及地面站，可沿水平方向拖动" onPointerDown={dragOrbit} onPointerMove={dragOrbit}>
              {!showGeo && <>
                <polyline points={trackPath} fill="none" stroke="#819bad" strokeWidth="1.4" strokeDasharray="4 3"/>
                <line x1={gx} y1={gy} x2={track[mirror].x} y2={track[mirror].y} stroke="#a76b2c" strokeDasharray="3 3" strokeWidth="1.3"/>
                <circle cx={track[mirror].x} cy={track[mirror].y} r="5" fill="white" stroke="#a76b2c" strokeWidth="1.4"/>
              </>}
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
                seek(riseServiceIdx);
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
            <input type="range" min={5} max={90} step={.1} value={geoElDeg} onChange={(e) => edit({elDeg:Number(e.target.value)})} />
          </label>
        </div>
      )}

      {/* Parameter Sliders */}
      {!compact && (
        <div className="ctrl-grid" style={{ padding: '12px 16px', borderTop: '1px solid var(--c-rule)' }}>
          {!showGeo && <><label className="ctrl">
            <span>
              过顶最大仰角 <strong className="num">{maxElDeg}°</strong>
            </span>
            <input
              type="range"
              min={Math.max(25, minElDeg + 5)}
              max={90}
              step={1}
              value={maxElDeg}
              onChange={(e) => edit({maxElDeg:Number(e.target.value)})}
            />
          </label>
          <label className="ctrl">
            <span>
              最低工作仰角 θ_min <strong className="num">{minElDeg}°</strong>
            </span>
            <input
              type="range"
              min={5}
              max={85}
              step={0.1}
              value={minElDeg}
              onChange={(e) => {
                const v = Number(e.target.value);
                edit({elDeg:v});
                setCursor('rise');
              }}
            />
          </label>
          <label className="ctrl"><span>终端峰值增益 <strong>{d.g0Dbi} dBi</strong></span>
            <input type="range" min={15} max={55} step={.1} value={d.g0Dbi} onChange={e=>edit({g0Dbi:Number(e.target.value)})}/>
          </label></>}
          <label className="ctrl">
            <span>
              载波频率 f <strong className="num">{freqGhz} GHz</strong>
            </span>
            <input type="range" min={4} max={80} step={.001} value={freqGhz} onChange={(e) => edit({fGhz:Number(e.target.value)})} />
          </label>
          <label className="ctrl">
            <span>
              晴空系统噪声 T_晴 <strong className="num">{tClearK} K</strong>
            </span>
            <input type="range" min={50} max={400} step={1} value={tClearK} onChange={(e) => edit({tClearK:Number(e.target.value)})} />
          </label>
          {rainMode === 'fixed' && (
            <label className="ctrl">
              <span>
                固定雨衰 <strong className="num">{fixedRainDb.toFixed(1)} dB</strong>
              </span>
              <input type="range" min={0} max={40} step={0.1} value={fixedRainDb} onChange={(e) => edit({rainDb:Number(e.target.value)})} />
            </label>
          )}
          {!showGeo && <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className={`ibtn sm${gasMode === 'p676' ? ' active' : ''}`}
              onClick={() => edit({gasMode: gasMode === 'manual' ? 'p676' : 'manual'})}
            >
              气体模型：{gasMode === 'manual' ? '天顶 0.10 dB / sin θ_e（教学基准）' : 'ITU-R P.676 实时计算'}
            </button>
          </div>}
        </div>
      )}

      {!showGeo && <div className="atm-inset">
        <div className="atm-amounts">
          <div>工作仰角内<b>{seconds.toFixed(1)} s</b></div>
          <div>同时满足 C/N 门限<b>{Math.max(0, seconds-service.negativeMarginS).toFixed(1)} s</b></div>
          <div>最小余量<b style={{color:service.minMarginDb<0?'var(--c-warn)':undefined}}>{service.minMarginDb.toFixed(2)} dB</b></div>
        </div>
        <div>{service.minMarginDb < 0 ? '边缘未达标。保持天线不变，缓慢提高最低工作仰角，直到最小余量刚好非负。' : '当前窗口内都能解调。还可以降低最低工作仰角，找出满足门限的最长连续区间。'}
        {refSeconds !== null && ' 对照已保留方案，窗口时长变化 ' + (seconds - refSeconds).toFixed(1) + ' s。'}</div>
        <div className="atm-readout">改变频率、站址高度或水汽密度会切换至 P.676。若选择的门限过高，最高仰角会一并调至至少高出 5°。圆轨道、忽略地球自转。低于 5° 时仅按 5° 演示大气损耗。P.618 同一时间百分比用于各仰角的压力测试，不能预测一场雨的时序。</div>
      </div>}
      {/* Full-Pass Summary Readout Strip */}
      <div className="ro-grid" style={{ padding: '10px 16px 14px', borderTop: '1px solid var(--c-rule)' }}>
        <div className="ro">
          <div className="ro-l">轨道速度 · 工作窗口</div>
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
          <div className="ro-l">工作窗口内 C/N 极值与摆幅</div>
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
            df_D/dt = {current.dopplerRateKhzS.toFixed(2)} kHz/s{!showGeo && '（最高点附近变化最快）'}
          </div>
        </div>
        <div className="ro">
          <div className="ro-l">工作窗口内低于 {cnThresholdDb} dB 门限中断时长</div>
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
