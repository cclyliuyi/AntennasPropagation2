import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import {
  R_EARTH_KM,
  buildDiurnalLayers,
  buildProfileLUT,
  teachingAbsorptionDb,
  traceRay,
  type RayTraceResult,
} from '../../kernel/propIono/index.ts';
import { useElementVisible } from '../../hooks/useElementVisible.ts';
import { MathProse } from '../RichText.tsx';

interface S0DuskSkyHeroProps {
  onSelectQuestion?: (sectionId: string) => void;
}

const ELEVATIONS = [6, 12, 18, 26, 36, 48, 60];
const HERO_FREQS: Array<{ freqMhz: number; label: string; strokeW: number; color: string }> = [
  { freqMhz: 1.0, label: '1 MHz（中波）', strokeW: 2.8, color: 'var(--c-warn)' },
  { freqMhz: 7.0, label: '7 MHz（短波低）', strokeW: 2.0, color: 'var(--c-beam)' },
  { freqMhz: 21.0, label: '21 MHz（短波高）', strokeW: 1.35, color: 'var(--c-phase)' },
];

// Curved-Earth projection: x = (a + gamma*h)*sin(s/a), y = (a + gamma*h)*cos(s/a) - a
function projectCurved(sKm: number, hKm: number, gamma = 3.0) {
  const maxS = 4000;
  const sCenter = 2000;
  const theta = (sKm - sCenter) / R_EARTH_KM;
  const rad = R_EARTH_KM + gamma * hKm;
  const xKm = rad * Math.sin(theta);
  const yKm = rad * Math.cos(theta) - R_EARTH_KM;
  // Map xKm in [-2200, 2200] -> [36, 924], yKm in [-350, 2400] -> [326, 20]
  const svgX = 480 + (xKm / (maxS * 0.54)) * 448;
  const svgY = 278 - (yKm / 2450) * 252;
  return { x: svgX, y: svgY };
}

interface DuskScene {
  chiDeg: number;
  foF2: number;
  hmF2: number;
  dStrength: number;
  rays: Array<{
    freqMhz: number;
    label: string;
    strokeW: number;
    color: string;
    el: number;
    tr: RayTraceResult;
    absDb: number;
    opacity: number;
  }>;
}

const duskSceneCache = new Map<number, DuskScene>();

function getOrComputeDuskScene(qTime: number): DuskScene {
  const hit = duskSceneCache.get(qTime);
  if (hit) return hit;

  const diurnal = buildDiurnalLayers({
    localTimeH: qTime,
    latDeg: 30,
    season: 'equinox',
    activity: 0.5,
    f2NightHold: true,
  });
  const lut = buildProfileLUT(diurnal.layers, 0, 1100, 2.0);
  const dLayer = diurnal.layers.find((l) => l.id === 'D');
  const f2Layer = diurnal.layers.find((l) => l.id === 'F2');
  const dStrength = Math.min(1, (dLayer?.Nm ?? 0) / 1e9);

  const rays = HERO_FREQS.flatMap((cfg) =>
    ELEVATIONS.map((el) => {
      const tr = traceRay(cfg.freqMhz, el, lut, {
        hops: 1,
        maxPoints: 90,
        hEscapeKm: 760,
        fineStepKm: 0.65,
        coarseStepKm: 4.0,
      });
      const abs = teachingAbsorptionDb({
        freqMhz: cfg.freqMhz,
        chiDeg: diurnal.chiDeg,
        elevDeg: el,
        A0: 430,
      }).lossDb;
      const opacity = Math.max(0.08, Math.min(0.95, Math.exp(-abs / 28)));
      return {
        ...cfg,
        el,
        tr,
        absDb: abs,
        opacity,
      };
    }),
  );

  const scene: DuskScene = {
    chiDeg: diurnal.chiDeg,
    foF2: lut.foPeakMhz,
    hmF2: f2Layer?.hm ?? 300,
    dStrength,
    rays,
  };
  duskSceneCache.set(qTime, scene);
  return scene;
}

export const S0DuskSkyHero = memo(function S0DuskSkyHero({ onSelectQuestion }: S0DuskSkyHeroProps) {
  const [timeH, setTimeH] = useState(17.5);
  const [playing, setPlaying] = useState(false);
  const timeRef = useRef(timeH);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const visible = useElementVisible(rootRef);

  useEffect(() => {
    if (!playing) {
      timeRef.current = timeH;
    }
  }, [timeH, playing]);

  // Smooth dusk-to-midnight loop (16:00 -> 24:00) with clamped dt, paused when offscreen
  useEffect(() => {
    if (!playing || !visible) return;
    let raf = 0;
    let last = performance.now();
    let lastCommit = last;
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      let next = timeRef.current + dt * 0.35; // ~23 s per 8 h sweep
      if (next > 24) next = 16;
      timeRef.current = next;
      if (now - lastCommit >= 60) {
        lastCommit = now;
        setTimeH(next);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, visible]);

  // Quantize to 0.25 h so dragging & animation stay silky smooth while strictly using RK4 ray tracing
  const qTime = Math.round(timeH * 4) / 4;

  const scene = useMemo(() => getOrComputeDuskScene(qTime), [qTime]);

  const earthArcPath = useMemo(() => {
    const pts: string[] = [];
    for (let s = 0; s <= 4000; s += 80) {
      const p = projectCurved(s, 0);
      pts.push(`${s === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`);
    }
    const rightEnd = projectCurved(4000, -300);
    const leftEnd = projectCurved(0, -300);
    return `${pts.join(' ')} L${rightEnd.x.toFixed(1)},346 L${leftEnd.x.toFixed(1)},346 Z`;
  }, []);

  const bandPath = (hBot: number, hTop: number) => {
    const topPts: string[] = [];
    const botPts: string[] = [];
    for (let s = 0; s <= 4000; s += 100) {
      const pt = projectCurved(s, hTop);
      const pb = projectCurved(s, hBot);
      topPts.push(`${s === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
      botPts.unshift(`L${pb.x.toFixed(1)},${pb.y.toFixed(1)}`);
    }
    return `${topPts.join(' ')} ${botPts.join(' ')} Z`;
  };

  const hh = Math.floor(qTime) % 24;
  const mm = Math.round((qTime - Math.floor(qTime)) * 60);
  const timeStr = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const nightFrac = Math.max(0, Math.min(1, (qTime - 16) / 6));

  const txPt = projectCurved(180, 0);

  return (
    <MathProse>
    <div ref={rootRef} className="card" style={{ overflow: 'hidden' }}>
      <div
        style={{
          position: 'relative',
          background: `linear-gradient(180deg, color-mix(in srgb, #0b1630 ${Math.round(52 + nightFrac * 42)}%, #1e3a5f) 0%, color-mix(in srgb, #142646 ${Math.round(40 + nightFrac * 52)}%, #3b4b68) 68%, #0f172a 100%)`,
          color: '#f8fafc',
          padding: '16px 18px 14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="tag-badge" style={{ background: 'rgba(255,255,255,0.12)', color: '#f8fafc', borderColor: 'rgba(255,255,255,0.22)' }}>
              S0 · 弯曲地球实时 RK4 射线追踪
            </span>
            <span className="tag-badge" style={{ background: 'rgba(255,255,255,0.09)', color: '#cbd5e1', borderColor: 'rgba(255,255,255,0.18)' }}>
              示意模型 · 纵向夸张 ×3
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 12, color: '#cbd5e1' }}>
            <span>地方时 <strong className="num" style={{ color: '#fff' }}>{timeStr}</strong></span>
            <span>f_oF_2 <strong className="num" style={{ color: '#93c5fd' }}>{scene.foF2.toFixed(2)} MHz</strong></span>
            <span>D 层 <strong className="num" style={{ color: scene.dStrength > 0.1 ? '#fbbf24' : '#94a3b8' }}>{scene.dStrength > 0.05 ? `活跃 (${Math.round(scene.dStrength * 100)}%)` : '已消退'}</strong></span>
          </div>
        </div>

        <svg viewBox="0 0 960 340" style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="黄昏到深夜弯曲地球电离层实时射线追踪">
          <defs>
            <linearGradient id="ch11-s0-f2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.04} />
              <stop offset="48%" stopColor="#38bdf8" stopOpacity={0.14 + (scene.foF2 / 10) * 0.24} />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity={0.03} />
            </linearGradient>
            <linearGradient id="ch11-s0-d" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.02} />
              <stop offset="50%" stopColor="#f59e0b" stopOpacity={0.04 + scene.dStrength * 0.34} />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="ch11-s0-escape" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#94a3b8" stopOpacity={0.78} />
              <stop offset="70%" stopColor="#94a3b8" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#94a3b8" stopOpacity={0.0} />
            </linearGradient>
          </defs>

          {/* Ionospheric glowing bands */}
          <path d={bandPath(190, 440)} fill="url(#ch11-s0-f2)" />
          <path d={bandPath(60, 95)} fill="url(#ch11-s0-d)" />

          {/* Layer height reference labels */}
          {(() => {
            const pF = projectCurved(3620, scene.hmF2);
            const pD = projectCurved(3620, 78);
            return (
              <g fontSize={11} fontFamily="var(--f-mono)" fill="#94a3b8">
                <text x={pF.x - 10} y={pF.y} textAnchor="end" fill="#7dd3fc">
                  F2 峰 ~{Math.round(scene.hmF2)} km
                </text>
                <text x={pD.x - 10} y={pD.y + 4} textAnchor="end" fill={scene.dStrength > 0.05 ? '#fbbf24' : '#64748b'}>
                  D 层 60–90 km {scene.dStrength > 0.05 ? '（吸收）' : '（夜间消退）'}
                </text>
              </g>
            );
          })()}

          {/* Real RK4 rays */}
          {scene.rays.map((item) => {
            const pts = item.tr.points;
            if (pts.length < 2) return null;
            // Shift rays so TX sits at s = 180 km on the 4000 km arc
            const coords = pts.map((p) => projectCurved(180 + p.sKm, p.hKm));
            const dStr = coords
              .map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
              .join(' ');
            const landPt = item.tr.returned ? coords[coords.length - 1] : null;
            return (
              <g key={`${item.freqMhz}-${item.el}`}>
                <path
                  d={dStr}
                  fill="none"
                  stroke={item.tr.returned ? item.color : 'url(#ch11-s0-escape)'}
                  strokeWidth={item.strokeW}
                  strokeDasharray={item.tr.returned ? undefined : '5 4'}
                  strokeOpacity={item.tr.returned ? item.opacity : 0.72}
                />
                {landPt && item.opacity > 0.2 && landPt.x < 935 && (
                  <polygon
                    points={`${landPt.x},${landPt.y - 4} ${landPt.x - 3.5},${landPt.y + 2} ${landPt.x + 3.5},${landPt.y + 2}`}
                    fill={item.color}
                    fillOpacity={item.opacity}
                  />
                )}
              </g>
            );
          })}

          {/* Curved Earth */}
          <path d={earthArcPath} fill="#1e293b" stroke="#64748b" strokeWidth={1.5} />

          {/* Distance ticks along curved Earth */}
          {[0, 1000, 2000, 3000].map((d) => {
            const p = projectCurved(180 + d, 0);
            return (
              <g key={d}>
                <circle cx={p.x} cy={p.y} r={2.2} fill="#94a3b8" />
                <text x={p.x} y={p.y + 16} textAnchor="middle" fontSize={10.5} fill="#cbd5e1" fontFamily="var(--f-mono)">
                  {d === 0 ? 'TX 0 km' : `${d} km`}
                </text>
              </g>
            );
          })}

          {/* Transmitter tower icon */}
          <line x1={txPt.x} y1={txPt.y} x2={txPt.x} y2={txPt.y - 16} stroke="#f8fafc" strokeWidth={2} />
          <circle cx={txPt.x} cy={txPt.y - 17} r={3.5} fill="#fbbf24" />
        </svg>

        {/* Controls & Legend */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginTop: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="ibtn sm pri"
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? <Pause size={13} /> : <Play size={13} />}
              {playing ? '暂停黄昏推移' : '播放黄昏→午夜'}
            </button>
            <button
              type="button"
              className="ibtn sm"
              style={{ background: 'rgba(255,255,255,0.1)', color: '#f8fafc', borderColor: 'rgba(255,255,255,0.2)' }}
              onClick={() => {
                setPlaying(false);
                setTimeH(16.0);
              }}
            >
              <RotateCcw size={12} /> 16:00
            </button>
          </div>

          <label style={{ flex: 1, minWidth: 220, display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, color: '#cbd5e1' }}>
            <span>16:00 黄昏</span>
            <input
              type="range"
              min={16}
              max={24}
              step={0.25}
              value={timeH}
              onChange={(e) => {
                setPlaying(false);
                setTimeH(parseFloat(e.target.value));
              }}
              style={{ flex: 1, accentColor: '#38bdf8' }}
              aria-label="S0 黄昏到午夜时间滑块"
            />
            <span>24:00 午夜</span>
          </label>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 11.5, color: '#e2e8f0', flexWrap: 'wrap' }}>
            {HERO_FREQS.map((f) => (
              <span key={f.freqMhz} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 16, height: f.strokeW, background: f.color, display: 'inline-block', borderRadius: 2 }} />
                {f.label}
              </span>
            ))}
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#94a3b8' }}>
              <span style={{ width: 16, borderTop: '2px dashed #94a3b8', display: 'inline-block' }} />
              穿透太空
            </span>
          </div>
        </div>
      </div>

      {/* Opening lines + 3 question cards (Spec 11.0) */}
      <div className="card-b" style={{ display: 'grid', gap: 14 }}>
        <div style={{ textAlign: 'center', padding: '6px 0 2px' }}>
          <p style={{ margin: 0, fontFamily: 'var(--f-display)', fontSize: 21, fontWeight: 700, color: 'var(--c-ink)' }}>
            在几百千米高的地方，阳光把空气变成了一面镜子。
          </p>
          <p style={{ margin: '4px 0 0', fontSize: 15, color: 'var(--c-ink2)' }}>
            这面镜子会变形，会漏，还有脾气。
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10 }}>
          {[
            { q: '为什么夜里能收到千里之外的中波、短波电台，白天不行？', target: 's11-1', tag: '→ 11.1–11.3' },
            { q: '为什么短波电台在几百千米处反而收不到，更远处又能收到？', target: 's11-3', tag: '→ 11.3 寂静区' },
            { q: '电离层对卫星信号“透明”——那导航为什么还要为它专门多发一个频率？', target: 's11-4', tag: '→ 11.4–11.5' },
          ].map((item) => (
            <button
              key={item.target}
              type="button"
              onClick={() => onSelectQuestion?.(item.target)}
              style={{
                textAlign: 'left',
                padding: '10px 12px',
                borderRadius: 8,
                border: '1px solid var(--c-rule)',
                background: 'var(--c-sunk)',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 6,
              }}
            >
              <span style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--c-ink)', lineHeight: '21px' }}>{item.q}</span>
              <span className="num" style={{ fontSize: 11.5, color: 'var(--c-beam)' }}>{item.tag}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
      </MathProse>
  );
});
