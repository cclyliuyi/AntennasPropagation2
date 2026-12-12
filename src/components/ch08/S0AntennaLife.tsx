import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { analyzeCoupledDipoles, evalEmbeddedPattern } from '../../kernel/mimo/index.ts';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { MathProse } from '../RichText.tsx';

interface StationInfo {
  id: string;
  idx: number;
  title: string;
  sub: string;
  sectionId: string;
  metric: string;
  note: string;
}

const STATIONS: StationInfo[] = [
  {
    id: 'req',
    idx: 1,
    title: '需求草图',
    sub: '2×2 MIMO · 3.5 GHz',
    sectionId: 's8-0',
    metric: '带宽 100 MHz · 目标速率 1 Gbps',
    note: '所有天线项目都从链路需求倒推：单天线不够，多天线要兼顾间距与效率。',
  },
  {
    id: 'spec',
    idx: 2,
    title: '指标核验',
    sub: 'ECC ≤ 0.1 · η ≥ 80%',
    sectionId: 's8-1',
    metric: 'd = 0.20λ (17.1 mm) 瓶颈在效率',
    note: '在无耗理想下，d = 0.144λ 已满足 ECC ≤ 0.1，但总效率要到 0.199λ 才跨过 80%。',
  },
  {
    id: 'sim',
    idx: 3,
    title: '仿真求解',
    sub: 'MoM / FEM / FDTD',
    sectionId: 's8-3',
    metric: 'λ/20 网格 · 收敛误差 < 1%',
    note: '算法选型比盲目加网格更重要；一次网格收敛实验区分物理真实与数值伪影。',
  },
  {
    id: 'proto',
    idx: 4,
    title: '双振子样机',
    sub: '实物 + 自适应阵列',
    sectionId: 's8-2',
    metric: '半波振子 · 耦合互阻 Z₁₂',
    note: '实物上桌后，馈线损耗、加工公差与强干扰都会立刻打破理想假设。',
  },
  {
    id: 'chamber',
    idx: 5,
    title: '微波暗室',
    sub: 'R ≥ 2D²/λ · VNA SOL',
    sectionId: 's8-4',
    metric: '静区反射 ≤ −40 dB · 远场/近场',
    note: '吸波材料吸收壁面反射波，VNA 三标准件校准把测试线缆误差剥离出参考面。',
  },
  {
    id: 'report',
    idx: 6,
    title: '带不确定度报告',
    sub: 'G ± u_c dB (RSS)',
    sectionId: 's8-w',
    metric: '例：14.6 ± 0.42 dBi (k = 1)',
    note: '没有不确定度区间的实测数字不能和仿真核验；差值大于 2u_c 才算真差异。',
  },
];

interface S0AntennaLifeProps {
  onJumpSection?: (sectionId: string) => void;
}

export function S0AntennaLife({ onJumpSection }: S0AntennaLifeProps) {
  const [activeStation, setActiveStation] = useState(4); // Default highlight chamber station
  const [playing, setPlaying] = useState(true);
  const [angleDeg, setAngleDeg] = useState(32);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  // Real embedded dipole pattern at d = 0.25 lambda (Chapter 8 recurring prototype)
  const polarData = useMemo(() => {
    const coupled = analyzeCoupledDipoles({ dLambda: 0.25, lossOhm: 0, matchMode: 'conjugate' });
    const pts: Array<{ deg: number; rNorm: number; db: number }> = [];
    let maxMag = 1e-12;
    const raw: number[] = [];
    for (let deg = 0; deg < 360; deg += 3) {
      const phi = (deg * Math.PI) / 180;
      const f1 = evalEmbeddedPattern(coupled.embeddedCurrentsPort1, 0.25, Math.PI / 2, phi);
      const mag = Math.hypot(f1.re, f1.im);
      raw.push(mag);
      if (mag > maxMag) maxMag = mag;
    }
    for (let i = 0; i < raw.length; i++) {
      const db = Math.max(-25, 20 * Math.log10(Math.max(raw[i] / maxMag, 1e-4)));
      const rNorm = Math.max(0.08, (db + 25) / 25);
      pts.push({ deg: i * 3, rNorm, db });
    }
    return { pts, coupled };
  }, []);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const isVisible = useElementVisible(rootRef);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (!playing || !isVisible || reducedMotion) {
      lastTsRef.current = null;
      return;
    }
    const tick = (ts: number) => {
      if (lastTsRef.current !== null) {
        const dt = Math.min(0.06, (ts - lastTsRef.current) / 1000);
        setAngleDeg((prev) => (prev + dt * 28) % 360);
      }
      lastTsRef.current = ts;
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, isVisible, reducedMotion]);

  const currentStation = STATIONS[activeStation];

  // Build SVG path for traced polar pattern up to current angle + full faint envelope
  const polarCx = 122;
  const polarCy = 104;
  const polarR = 72;

  const fullPath = useMemo(() => {
    return (
      polarData.pts
        .map((p, i) => {
          const rad = ((p.deg - 90) * Math.PI) / 180;
          const x = polarCx + polarR * p.rNorm * Math.cos(rad);
          const y = polarCy + polarR * p.rNorm * Math.sin(rad);
          return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ') + ' Z'
    );
  }, [polarData.pts]);

  const activeIdx = Math.floor(((angleDeg % 360) + 360) % 360 / 3);
  const currentPt = polarData.pts[activeIdx % polarData.pts.length];
  const currentRad = ((currentPt.deg - 90) * Math.PI) / 180;
  const dotX = polarCx + polarR * currentPt.rNorm * Math.cos(currentRad);
  const dotY = polarCy + polarR * currentPt.rNorm * Math.sin(currentRad);

  return (
    <MathProse>
    <div ref={rootRef} className="sb" style={{ marginTop: 20 }}>
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">S0</span>
          <span className="sb-title">一副天线的一生：从需求草图到微波暗室</span>
        </div>
        <div className="sb-h-r">
          <button
            type="button"
            className="ibtn sm"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? '暂停转台旋转' : '播放转台旋转'}
          >
            {playing ? <Pause size={13} /> : <Play size={13} />}
            {playing ? '暂停转台' : '旋转转台'}
          </button>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setAngleDeg(0);
              setActiveStation(4);
            }}
          >
            <RotateCcw size={13} />
            复位
          </button>
        </div>
      </div>

      <div className="sb-b" style={{ padding: '18px 20px' }}>
        {/* 6-station clickable engineering chain */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
            gap: 8,
            marginBottom: 16,
          }}
        >
          {STATIONS.map((st, idx) => {
            const isActive = idx === activeStation;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setActiveStation(idx)}
                style={{
                  textAlign: 'left',
                  padding: '9px 11px',
                  borderRadius: 8,
                  border: `1px solid ${isActive ? 'var(--c-beam)' : 'var(--c-rule)'}`,
                  background: isActive ? 'color-mix(in srgb, var(--c-beam) 8%, var(--c-panel))' : 'var(--c-panel)',
                  cursor: 'pointer',
                  transition: 'border-color 0.15s, background 0.15s',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                  <span
                    className="num"
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: '50%',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 11,
                      fontWeight: 600,
                      background: isActive ? 'var(--c-beam)' : 'var(--c-bg2)',
                      color: isActive ? '#fff' : 'var(--c-ink2)',
                    }}
                  >
                    {st.idx}
                  </span>
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--c-ink)' }}>
                    {st.title}
                  </span>
                </div>
                <div className="num" style={{ fontSize: 11, color: 'var(--c-ink3)', lineHeight: '15px' }}>
                  {st.sub}
                </div>
              </button>
            );
          })}
        </div>

        {/* Lower stage: Left = Chamber Turntable Schematic ("示意"), Right = Real Embedded Dipole Polar Plot */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 14,
            alignItems: 'stretch',
          }}
        >
          {/* Left: Anechoic chamber turntable schematic */}
          <div
            style={{
              background: 'var(--c-bg2)',
              border: '1px solid var(--c-rule)',
              borderRadius: 10,
              padding: 12,
              position: 'relative',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink2)' }}>
                第 5 站 · 微波暗室转台扫描
              </span>
              <span className="raw-badge" style={{ color: 'var(--c-ink3)', borderColor: 'var(--c-rule)', background: 'var(--c-panel)' }}>
                示意
              </span>
            </div>

            <svg viewBox="0 0 340 165" style={{ width: '100%', height: 'auto', display: 'block' }}>
              {/* Chamber outer frame */}
              <rect x="8" y="8" width="324" height="148" rx="6" fill="var(--c-panel)" stroke="var(--c-rule)" strokeWidth="1" />
              {/* Top & bottom absorber pyramids (schematic) */}
              {Array.from({ length: 16 }, (_, i) => {
                const x = 14 + i * 19.5;
                return (
                  <g key={i} fill="var(--c-ink3)" opacity="0.22">
                    <polygon points={`${x},10 ${x + 9.5},24 ${x + 19},10`} />
                    <polygon points={`${x},154 ${x + 9.5},140 ${x + 19},154`} />
                  </g>
                );
              })}

              {/* Source horn on left */}
              <g transform="translate(36, 82)">
                <rect x="-12" y="-7" width="12" height="14" fill="var(--c-ink2)" rx="1" />
                <polygon points="0,-7 22,-18 22,18 0,7" fill="none" stroke="var(--c-ink2)" strokeWidth="1.5" />
                <text x="-8" y="34" fontSize="10" fill="var(--c-ink3)" fontFamily="var(--font-sans)">
                  源喇叭
                </text>
              </g>

              {/* Direct beam wavefronts */}
              <line x1="60" y1="82" x2="236" y2="82" stroke="var(--c-beam)" strokeWidth="1.5" strokeDasharray="5 4" opacity="0.85" />
              {[110, 145, 180].map((wx) => (
                <path
                  key={wx}
                  d={`M ${wx} 54 Q ${wx + 9} 82 ${wx} 110`}
                  fill="none"
                  stroke="var(--c-beam)"
                  strokeWidth="1.1"
                  opacity="0.35"
                />
              ))}

              {/* Quiet zone circle */}
              <circle
                cx="256"
                cy="82"
                r="40"
                fill="color-mix(in srgb, var(--c-visible) 8%, transparent)"
                stroke="var(--c-visible)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <text x="239" y="36" fontSize="9.5" fill="var(--c-visible)" fontFamily="var(--font-sans)">
                暗室静区
              </text>

              {/* Rotating AUT (2 side-by-side dipoles on turntable) */}
              <g transform={`translate(256, 82) rotate(${angleDeg})`}>
                <circle r="22" fill="var(--c-bg2)" stroke="var(--c-rule)" strokeWidth="1.2" />
                {/* Dipole 1 (excited) & Dipole 2 (terminated) */}
                <line x1="-10" y1="-15" x2="-10" y2="15" stroke="var(--c-beam)" strokeWidth="2.8" strokeLinecap="round" />
                <circle cx="-10" cy="0" r="2.6" fill="var(--c-panel)" stroke="var(--c-beam)" strokeWidth="1.5" />
                <line x1="10" y1="-15" x2="10" y2="15" stroke="var(--c-ink3)" strokeWidth="2.2" strokeLinecap="round" />
                <circle cx="10" cy="0" r="2.2" fill="var(--c-panel)" stroke="var(--c-ink3)" strokeWidth="1.2" />
                {/* Reference arrow */}
                <line x1="0" y1="-22" x2="0" y2="-30" stroke="var(--c-beam)" strokeWidth="1.5" />
              </g>

              <text x="220" y="135" fontSize="10" fill="var(--c-ink2)" fontFamily="var(--font-mono)">
                α = {angleDeg.toFixed(0)}° · d = 0.25λ
              </text>
            </svg>
          </div>

          {/* Right: Real-time embedded dipole polar readout + active station brief */}
          <div
            style={{
              background: 'var(--c-bg2)',
              border: '1px solid var(--c-rule)',
              borderRadius: 10,
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink2)' }}>
                双振子嵌入式方向图（实算 · d = 0.25λ）
              </span>
              <span className="num" style={{ fontSize: 11, color: 'var(--c-beam)', fontWeight: 500 }}>
                {currentPt.db.toFixed(1)} dB @ {currentPt.deg}°
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <svg viewBox="0 0 244 206" style={{ width: 184, height: 'auto', flexShrink: 0 }}>
                {[0.33, 0.66, 1].map((frac) => (
                  <circle
                    key={frac}
                    cx={polarCx}
                    cy={polarCy}
                    r={polarR * frac}
                    fill="none"
                    stroke="var(--c-rule)"
                    strokeWidth="0.9"
                    strokeDasharray={frac < 1 ? '2 3' : undefined}
                  />
                ))}
                <line x1={polarCx - polarR - 8} y1={polarCy} x2={polarCx + polarR + 8} y2={polarCy} stroke="var(--c-rule)" strokeWidth="0.8" />
                <line x1={polarCx} y1={polarCy - polarR - 8} x2={polarCx} y2={polarCy + polarR + 8} stroke="var(--c-rule)" strokeWidth="0.8" />
                <text x={polarCx - 4} y={polarCy - polarR - 12} fontSize="10" fill="var(--c-ink3)" fontFamily="var(--font-mono)">0°</text>
                <text x={polarCx + polarR + 10} y={polarCy + 3} fontSize="10" fill="var(--c-ink3)" fontFamily="var(--font-mono)">90°</text>
                <text x={polarCx - 11} y={polarCy + polarR + 17} fontSize="10" fill="var(--c-ink3)" fontFamily="var(--font-mono)">180°</text>
                <text x={polarCx - polarR - 30} y={polarCy + 3} fontSize="10" fill="var(--c-ink3)" fontFamily="var(--font-mono)">270°</text>

                {/* Real embedded pattern */}
                <path
                  d={fullPath}
                  fill="color-mix(in srgb, var(--c-beam) 14%, transparent)"
                  stroke="var(--c-beam)"
                  strokeWidth="2"
                />

                {/* Rotating sweep ray & live marker */}
                <line
                  x1={polarCx}
                  y1={polarCy}
                  x2={dotX}
                  y2={dotY}
                  stroke="var(--c-beam)"
                  strokeWidth="1.2"
                  strokeDasharray="3 2"
                />
                <circle cx={dotX} cy={dotY} r="4.2" fill="var(--c-beam)" stroke="var(--c-panel)" strokeWidth="1.5" />
              </svg>

              <div style={{ flex: 1, minWidth: 165 }}>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)', marginBottom: 4 }}>
                  当前选中：第 {currentStation.idx} 站 · {currentStation.title}
                </div>
                <div className="num" style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-ink)', marginBottom: 6 }}>
                  {currentStation.metric}
                </div>
                <p style={{ fontSize: 12.5, lineHeight: '20px', color: 'var(--c-ink2)', margin: '0 0 10px' }}>
                  {currentStation.note}
                </p>
                {onJumpSection && (
                  <button
                    type="button"
                    className="ibtn sm"
                    onClick={() => onJumpSection(currentStation.sectionId)}
                  >
                    跳转到 §{currentStation.sectionId.replace('s8-', '8.').toUpperCase()} →
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
