import { useEffect, useRef, useState } from 'react';
import { Play, Pause, Layers } from 'lucide-react';
import { PHONE_ANTENNAS, PhoneAntennaItem } from '../../data/ch07Data.ts';
import { cavityEz, designPatch } from '../../kernel/index.ts';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { MathProse } from '../RichText.tsx';

interface S0PhoneExplodeProps {
  mode?: 'hero' | 'review';
  onJumpToSection?: (sectionId: string) => void;
}

const DEFAULT_PATCH = designPatch(2.45e9, 4.4, 1.6);

/**
 * S0: Exploded Smartphone Antenna Anatomy (Hero §7.0 & Review Return §7.R).
 * - Phone assembly line-art carries explicit "示意" badge (Spec §0.1 Iron Rule #4)
 * - Zoomed-in patch E_z(x,y,t) breathing colormap is computed LIVE from patch/cavity TM10!
 */
export function S0PhoneExplode({ mode = 'hero', onJumpToSection }: S0PhoneExplodeProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const isVisible = useElementVisible(rootRef);
  const reducedMotion = usePrefersReducedMotion();
  const [explode, setExplode] = useState(mode === 'review' ? 0.85 : 0.62);
  const [selectedId, setSelectedId] = useState<string>('wifi-bt');
  const [playing, setPlaying] = useState(true);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!playing || !isVisible || reducedMotion) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setPhase((p) => (p + dt * 2.4) % (Math.PI * 2));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, isVisible, reducedMotion]);

  const selected: PhoneAntennaItem =
    PHONE_ANTENNAS.find((a) => a.id === selectedId) ?? PHONE_ANTENNAS[1];

  const dx = explode * 64;
  const dy = explode * 18;
  const cosT = Math.cos(phase);

  // Live TM10 cavity Ez grid for the zoomed-in copper patch
  const gx = 16;
  const gy = 12;
  const cells: { x: number; y: number; val: number }[] = [];
  for (let j = 0; j < gy; j++) {
    const yMm = -0.5 * DEFAULT_PATCH.WMm + ((j + 0.5) / gy) * DEFAULT_PATCH.WMm;
    for (let i = 0; i < gx; i++) {
      const xMm = ((i + 0.5) / gx) * DEFAULT_PATCH.LMm;
      const ez = cavityEz(1, 0, xMm, yMm, DEFAULT_PATCH.LMm, DEFAULT_PATCH.WMm) * cosT;
      cells.push({ x: i, y: j, val: ez });
    }
  }

  const sectionLinkFor = (id: string) => {
    if (id === 'cellular-main') return 's7-5';
    if (id === 'wifi-bt') return 's7-1';
    if (id === 'gnss') return 's7-4';
    if (id === 'mmwave-aip') return 's7-5';
    return 's7-0';
  };

  return (
    <MathProse>
    <div
      ref={rootRef}
      style={{
        border: '1px solid var(--c-rule2)',
        borderRadius: 8,
        background: 'var(--c-panel)',
        overflow: 'hidden',
        margin: mode === 'review' ? '24px 0' : '18px 0 0',
      }}
    >
      <div className="sb-head">
        <span className="sb-id">{mode === 'review' ? 'S0 · 回归' : 'S0'}</span>
        <span className="sb-title">
          {mode === 'review'
            ? '再拆一次手机：认出里面的每一副天线'
            : '拆开一部手机：这里面有十几副天线，你一根也看不见'}
        </span>
        <span className="sp" />
        <span className="model-badge schematic">手机结构：示意</span>
        <span className="model-badge">右侧放大贴片：腔模 TM₁₀ 实时计算</span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.45fr) minmax(260px, 1fr)',
          gap: 0,
        }}
        className="cols-2"
      >
        {/* Left: Exploded Smartphone SVG */}
        <div style={{ padding: 14, background: 'var(--c-sunk)', position: 'relative' }}>
          <svg
            viewBox="0 -14 540 284"
            style={{ width: '100%', height: 'auto', maxHeight: 274 }}
            role="img"
            aria-label="智能手机内部天线爆炸示意图"
          >
            {/* Layer 1: Screen (left-most when exploded) */}
            <g transform={`translate(${120 - dx * 1.15}, ${42 + dy * 0.55})`}>
              <path
                d="M 18 0 L 104 22 L 104 188 L 18 166 Z"
                fill="var(--c-panel)"
                fillOpacity={0.86}
                stroke="var(--c-rule2)"
                strokeWidth={1.3}
              />
              <path
                d="M 24 12 L 98 31 L 98 176 L 24 157 Z"
                fill="color-mix(in srgb, var(--c-ink) 5%, transparent)"
                stroke="var(--c-rule)"
              />
              <text x={58} y={196} textAnchor="middle" fontSize={10.5} fill="var(--c-ink3)" fontFamily="var(--f-ui)">
                屏幕盖板
              </text>
            </g>

            {/* Layer 2: Metal Mid-frame (Cellular PIFA + mmWave AiP) */}
            <g transform={`translate(${178 - dx * 0.35}, ${36 + dy * 0.2})`}>
              <path
                d="M 18 0 L 104 22 L 104 188 L 18 166 Z"
                fill="color-mix(in srgb, var(--c-ink) 7%, var(--c-panel))"
                stroke="var(--c-ink2)"
                strokeWidth={1.6}
              />
              {/* Cellular bottom PIFA / frame slot */}
              <g
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedId('cellular-main')}
              >
                <path
                  d="M 24 166 L 98 185"
                  stroke="var(--c-current)"
                  strokeWidth={selectedId === 'cellular-main' ? 5.5 : 3.5}
                  strokeLinecap="round"
                />
                <circle cx={60} cy={175} r={5} fill="var(--c-current)" />
                <text x={60} y={202} textAnchor="middle" fontSize={10.5} fill="var(--c-current)" fontFamily="var(--f-ui)" fontWeight={selectedId === 'cellular-main' ? 600 : 400}>
                  蜂窝主/分集 (PIFA)
                </text>
              </g>
              {/* mmWave AiP module on side edge */}
              <g
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedId('mmwave-aip')}
              >
                <rect
                  x={95}
                  y={64}
                  width={11}
                  height={44}
                  rx={2}
                  fill="color-mix(in srgb, var(--c-current) 24%, var(--c-panel))"
                  stroke="var(--c-current)"
                  strokeWidth={selectedId === 'mmwave-aip' ? 2.4 : 1.4}
                />
                {[0, 1, 2, 3].map((k) => (
                  <rect key={k} x={97.5} y={68 + k * 9.5} width={6} height={6} fill="var(--c-current)" />
                ))}
                <text x={112} y={88} fontSize={10} fill="var(--c-current)" fontFamily="var(--f-ui)" fontWeight={selectedId === 'mmwave-aip' ? 600 : 400}>
                  毫米波 AiP
                </text>
              </g>
            </g>

            {/* Layer 3: Mainboard PCB (Wi-Fi/BT patch + GNSS ceramic patch) */}
            <g transform={`translate(${242 + dx * 0.45}, ${30 - dy * 0.2})`}>
              <path
                d="M 18 0 L 104 22 L 104 188 L 18 166 Z"
                fill="color-mix(in srgb, var(--c-medium-4) 55%, var(--c-panel))"
                stroke="var(--c-ink2)"
                strokeWidth={1.2}
              />
              {/* Wi-Fi / BT corner copper patch */}
              <g
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedId('wifi-bt')}
              >
                <polygon
                  points="26,12 58,20 58,46 26,38"
                  fill="color-mix(in srgb, var(--c-geom) 28%, var(--c-panel))"
                  stroke="var(--c-current)"
                  strokeWidth={selectedId === 'wifi-bt' ? 2.4 : 1.4}
                />
                <text x={38} y={-5} textAnchor="middle" fontSize={10} fill="var(--c-current)" fontFamily="var(--f-ui)" fontWeight={selectedId === 'wifi-bt' ? 600 : 400}>
                  Wi-Fi/蓝牙贴片
                </text>
              </g>
              {/* GNSS ceramic truncated patch */}
              <g
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedId('gnss')}
              >
                <polygon
                  points="68,26 92,32 95,38 95,62 71,56 68,50"
                  fill="color-mix(in srgb, var(--c-phase) 22%, var(--c-panel))"
                  stroke="var(--c-current)"
                  strokeWidth={selectedId === 'gnss' ? 2.4 : 1.4}
                />
                <text x={61} y={84} textAnchor="middle" fontSize={9.5} fill="var(--c-current)" fontFamily="var(--f-ui)" fontWeight={selectedId === 'gnss' ? 600 : 400}>
                  GNSS 陶瓷贴片
                </text>
              </g>
              <text x={60} y={196} textAnchor="middle" fontSize={10.5} fill="var(--c-ink3)" fontFamily="var(--f-ui)">
                主板 PCB
              </text>
            </g>

            {/* Layer 4: Back cover (NFC planar coil) */}
            <g transform={`translate(${308 + dx * 1.15}, ${24 - dy * 0.55})`}>
              <path
                d="M 18 0 L 104 22 L 104 188 L 18 166 Z"
                fill="var(--c-panel)"
                fillOpacity={0.84}
                stroke="var(--c-rule2)"
                strokeWidth={1.3}
              />
              <g
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedId('nfc')}
              >
                <ellipse
                  cx={61}
                  cy={94}
                  rx={24}
                  ry={30}
                  fill="none"
                  stroke="var(--c-current)"
                  strokeWidth={selectedId === 'nfc' ? 3 : 2}
                  strokeDasharray="4 2"
                />
                <ellipse
                  cx={61}
                  cy={94}
                  rx={17}
                  ry={22}
                  fill="none"
                  stroke="var(--c-current)"
                  strokeWidth={1.4}
                />
                <text x={61} y={138} textAnchor="middle" fontSize={10} fill="var(--c-current)" fontFamily="var(--f-ui)" fontWeight={selectedId === 'nfc' ? 600 : 400}>
                  NFC 平面线圈
                </text>
              </g>
              <text x={60} y={196} textAnchor="middle" fontSize={10.5} fill="var(--c-ink3)" fontFamily="var(--f-ui)">
                后盖内侧
              </text>
            </g>
          </svg>

          <div className="ctrl" style={{ padding: '6px 4px 0', borderTop: '1px solid var(--c-rule)' }}>
            <label className="sl" data-tok="geom" style={{ flex: 1, minWidth: 160 }}>
              <span className="lb">
                <span><Layers size={12} style={{ display: 'inline', verticalAlign: -2 }} /> 爆炸展开进度</span>
                <b className="num">{Math.round(explode * 100)}%</b>
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={explode}
                onChange={(e) => setExplode(parseFloat(e.target.value))}
              />
            </label>
            <div className="seg" aria-label="快速定位手机内部天线">
              {PHONE_ANTENNAS.map((ant) => (
                <button
                  key={ant.id}
                  type="button"
                  aria-pressed={selectedId === ant.id}
                  onClick={() => setSelectedId(ant.id)}
                >
                  {ant.name.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Zoomed-in Live TM10 Breathing Patch + Selected Antenna Card */}
        <div className="sb-side" style={{ justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)' }}>
                局部视图：印制电路板 2.45 GHz 微带贴片（TM₁₀ 谐振腔模 E_z 场分布）
              </span>
              <button
                type="button"
                className="ibtn sm ghost"
                onClick={() => setPlaying((v) => !v)}
                aria-label={playing ? '暂停场动画' : '播放场动画'}
              >
                {playing ? <Pause size={12} /> : <Play size={12} />}
              </button>
            </div>
            <svg
              viewBox="0 0 260 124"
              style={{ width: '100%', height: 118, background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}
              role="img"
              aria-label="默认 2.45 GHz FR-4 微带贴片 TM10 腔模 Ez 时谐振荡伪彩色图"
            >
              {/* Patch Ez cells */}
              <g transform="translate(46, 16)">
                {cells.map((c, idx) => {
                  const abs = Math.min(1, Math.abs(c.val));
                  const fill =
                    c.val >= 0
                      ? `color-mix(in srgb, var(--c-efield) ${Math.round(abs * 90)}%, var(--c-paper))`
                      : `color-mix(in srgb, #3B4252 ${Math.round(abs * 90)}%, var(--c-paper))`;
                  return (
                    <rect
                      key={idx}
                      x={c.x * (168 / gx)}
                      y={c.y * (86 / gy)}
                      width={168 / gx + 0.5}
                      height={86 / gy + 0.5}
                      fill={fill}
                    />
                  );
                })}
                <rect x={0} y={0} width={168} height={86} fill="none" stroke="var(--c-ink)" strokeWidth={1.3} />
                {/* Radiating edge equivalent magnetic current arrows (same direction) */}
                <line x1={-6} y1={14} x2={-6} y2={72} stroke="var(--c-hfield)" strokeWidth={2.2} />
                <polygon points="-6,76 -10,68 -2,68" fill="var(--c-hfield)" />
                <line x1={174} y1={14} x2={174} y2={72} stroke="var(--c-hfield)" strokeWidth={2.2} />
                <polygon points="174,76 170,68 178,68" fill="var(--c-hfield)" />
              </g>
              <text x={130} y={115} textAnchor="middle" fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                L = {DEFAULT_PATCH.LMm.toFixed(2)} mm × W = {DEFAULT_PATCH.WMm.toFixed(2)} mm（FR-4, 1.6 mm）
              </text>
            </svg>
          </div>

          <div
            style={{
              padding: '10px 12px',
              background: 'var(--c-sunk)',
              borderRadius: 6,
              borderLeft: '3px solid var(--c-current)',
              fontSize: 13,
              lineHeight: '21px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
              <strong style={{ color: 'var(--c-ink)' }}>{selected.name}</strong>
              <span className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>{selected.band}</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--c-ink2)', marginBottom: 4 }}>
              结构类型：{selected.type}　|　对应章节：{selected.sectionRef}
            </div>
            <div style={{ color: 'var(--c-ink)', fontSize: 12.5 }}>{selected.trick}</div>
            {mode === 'review' && onJumpToSection && (
              <button
                type="button"
                className="ibtn sm"
                style={{ marginTop: 8 }}
                onClick={() => onJumpToSection(sectionLinkFor(selected.id))}
              >
                跳回 {selected.sectionRef}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
