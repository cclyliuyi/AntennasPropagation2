import { useMemo } from 'react';
import { wavelength, formatFreq, formatLength, getItuBand } from '../kernel/index.ts';
import { MathProse } from './RichText.tsx';
import { ChapterHeroStage } from './hero3d/ChapterHeroStage.tsx';

interface S0HeroProps {
  freqHz: number;
  onFreqChange: (f: number) => void;
}

const LOG_MIN = Math.log10(20e3); // 20 kHz
const LOG_MAX = Math.log10(300e9); // 300 GHz

interface KeyframeMeta {
  id: string;
  freqHz: number;
  label: string;
  desc: string;
  antType: 'submarine' | 'tower' | 'whip' | 'brick' | 'pcb' | 'patch';
}

const KEYFRAMES: KeyframeMeta[] = [
  { id: 'vlf', freqHz: 20e3, label: '20 kHz · 对潜通信', desc: '横贯数公里的拖曳长线，海水迫使频率压到甚低频。', antType: 'submarine' },
  { id: 'am', freqHz: 1e6, label: '1 MHz · 中波广播铁塔', desc: '整座 75 米钢塔本身就是那根四分之一波长天线。', antType: 'tower' },
  { id: 'fm', freqHz: 100e6, label: '100 MHz · 汽车拉杆鞭', desc: '约 75 厘米，刚好竖在车顶或挡泥板上。', antType: 'whip' },
  { id: 'gsm', freqHz: 900e6, label: '900 MHz · 早期大哥大', desc: '约 8.3 厘米，必须从机身顶部抽出一根外置天线。', antType: 'brick' },
  { id: 'wifi', freqHz: 2.4e9, label: '2.4 GHz · 智能手机板载', desc: '仅长约 3.1 cm，常经弯折布设于手机边框结构内部。', antType: 'pcb' },
  { id: 'mmw', freqHz: 28e9, label: '28 GHz · 毫米波贴片', desc: '仅 2.7 毫米，直接印在芯片封装表面，比米粒还小。', antType: 'patch' },
];

function getActiveKeyframe(freqHz: number): KeyframeMeta {
  const logF = Math.log10(freqHz);
  let best = KEYFRAMES[0];
  let bestD = Infinity;
  for (const kf of KEYFRAMES) {
    const d = Math.abs(logF - Math.log10(kf.freqHz));
    if (d < bestD) {
      bestD = d;
      best = kf;
    }
  }
  return best;
}

/**
 * True-to-scale reference selector (Spec §8 S0):
 * Always guarantees screen pixel ratio (rulerPx / refPx) === physical ratio ((lambda0/4) / refMeters).
 * Switches smoothly between Mount Everest (8849 m), Human (1.7 m), and 1-Yuan Coin (0.025 m)
 * so the reference object always stays comfortably legible (~10 px to 180 px).
 */
function computeScaleScene(quarterLambdaM: number, stageH = 220) {
  // Base display ruler height/length aims for ~140 px, clamped only by viewport proportionality
  // Pick reference whose physical size keeps both ruler and reference cleanly visible in [8px, 190px]
  let refName = '成年人 (1.7 m)';
  let refMeters = 1.7;
  let refKind: 'everest' | 'human' | 'coin' = 'human';

  if (quarterLambdaM > 80) {
    refName = '珠穆朗玛峰 (8849 m)';
    refMeters = 8849;
    refKind = 'everest';
  } else if (quarterLambdaM < 0.08) {
    refName = '1 元硬币 (25 mm)';
    refMeters = 0.025;
    refKind = 'coin';
  }

  const maxPhysical = Math.max(quarterLambdaM, refMeters);
  const pxPerMeter = (stageH - 44) / maxPhysical;

  const rulerPx = quarterLambdaM * pxPerMeter;
  const refPx = refMeters * pxPerMeter;

  return { refName, refMeters, refKind, rulerPx, refPx, pxPerMeter };
}

export function S0Hero({ freqHz, onFreqChange }: S0HeroProps) {
  const lambda0 = wavelength(freqHz, 1);
  const quarterLambda = lambda0 / 4;
  const band = getItuBand(freqHz);
  const kf = useMemo(() => getActiveKeyframe(freqHz), [freqHz]);
  const scale = useMemo(() => computeScaleScene(quarterLambda, 224), [quarterLambda]);

  const logVal = Math.max(LOG_MIN, Math.min(LOG_MAX, Math.log10(freqHz)));
  const sliderPct = ((logVal - LOG_MIN) / (LOG_MAX - LOG_MIN)) * 100;

  // Baseline y in SVG
  const baseY = 236;
  const rulerTopY = baseY - Math.max(2, scale.rulerPx);
  const refTopY = baseY - Math.max(2, scale.refPx);

  return (
    <MathProse>
    <header className="hero-ch01" id="top">
      <div className="hero-ch01-inner">
        <div className="eb">
          <span>《天线与电波传播》</span>
          <span>·</span>
          <span>第 1 章 导论与电磁辐射</span>
          <span style={{ flex: 1 }} />
          <span className="num" style={{ color: 'var(--c-ink2)' }}>S0 · 尺度变形记</span>
        </div>

        <h1>电磁波辐射的基本物理机理</h1>
        <p className="subtitle-serif">
          一座 75 米广播铁塔与手机里一小段铜走线，<strong>在做同一件事</strong>——差别只是一个数字：
          <b className="num" style={{ marginLeft: 4 }}>{formatFreq(freqHz)}</b>
        </p>

        {/* Interactive Three.js 3D Scale Observatory (with toggleable 2D drafting ruler) */}
        <ChapterHeroStage
          stageId="ch01"
          controlledParam={logVal}
          onParamChange={(nextLog) => onFreqChange(Math.pow(10, nextLog))}
          legacyLabel="2D 比例尺图"
          legacyView={
        <div
          style={{
            border: '1px solid var(--c-rule2)',
            borderRadius: 8,
            background: 'var(--c-panel)',
            overflow: 'hidden',
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 296px' }} className="cols-2">
            {/* Left SVG Architectural Wireframe Stage (true-to-scale) */}
            <div style={{ padding: '16px 20px 10px', position: 'relative' }}>
              <svg
                viewBox="0 0 740 276"
                style={{ width: '100%', height: 'auto', display: 'block' }}
                role="img"
                aria-label={`当前频率 ${formatFreq(freqHz)} 对应的四分之一波长天线与实物真实比例对照`}
              >
                {/* Faint engineering drafting grid */}
                <defs>
                  <pattern id="s0-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                    <path d="M 24 0 L 0 0 0 24" fill="none" stroke="var(--c-rule)" strokeWidth="0.6" />
                  </pattern>
                </defs>
                <rect x="0" y="0" width="740" height="276" fill="url(#s0-grid)" opacity="0.55" />

                {/* Ground datum line */}
                <line x1="24" y1={baseY} x2="716" y2={baseY} stroke="var(--c-rule2)" strokeWidth="1.2" />

                {/* Left: Active Antenna Wireframe Silhouette (scaled to rulerPx!) */}
                <g transform={`translate(230, 0)`}>
                  {kf.antType === 'submarine' && (
                    <g stroke="var(--c-ink)" fill="none" strokeWidth="1.5">
                      {/* Horizontal submarine trailing wire + vertical scale indicator */}
                      <path d={`M -160 ${baseY - 12} C -130 ${baseY - 26}, -80 ${baseY - 26}, -60 ${baseY - 12} L -160 ${baseY - 12} Z`} />
                      <line x1="-115" y1={baseY - 23} x2="-115" y2={baseY - 38} />
                      <line x1="-60" y1={baseY - 12} x2="120" y2={baseY - 12} stroke="var(--c-geom)" strokeWidth="2" strokeDasharray="4 3" />
                      {/* Vertical equivalent height bar */}
                      <line x1="0" y1={baseY} x2="0" y2={rulerTopY} stroke="var(--c-ink)" strokeWidth="1.8" />
                      <circle cx="0" cy={rulerTopY} r="3" fill="var(--c-geom)" stroke="none" />
                      <text x="-160" y={baseY - 46} fontSize="11" fill="var(--c-ink2)" stroke="none" fontFamily="var(--f-ui)">
                        对潜通信拖曳长线（水平展开数公里）
                      </text>
                    </g>
                  )}

                  {kf.antType === 'tower' && (
                    <g stroke="var(--c-ink)" fill="none" strokeWidth="1.35">
                      {/* Lattice AM broadcast tower exact height = rulerPx */}
                      {(() => {
                        const h = Math.max(12, scale.rulerPx);
                        const wBot = Math.min(36, Math.max(8, h * 0.22));
                        const wTop = Math.max(2, wBot * 0.18);
                        const segs = 6;
                        const rungs = [];
                        for (let i = 0; i < segs; i++) {
                          const t0 = i / segs;
                          const t1 = (i + 1) / segs;
                          const y0 = baseY - t0 * h;
                          const y1 = baseY - t1 * h;
                          const x0 = wBot * (1 - t0) + wTop * t0;
                          const x1 = wBot * (1 - t1) + wTop * t1;
                          rungs.push(
                            <g key={i}>
                              <line x1={-x0} y1={y0} x2={x1} y2={y1} strokeWidth="0.9" />
                              <line x1={x0} y1={y0} x2={-x1} y2={y1} strokeWidth="0.9" />
                              <line x1={-x1} y1={y1} x2={x1} y2={y1} strokeWidth="0.9" />
                            </g>
                          );
                        }
                        return (
                          <>
                            <line x1={-wBot} y1={baseY} x2={-wTop} y2={rulerTopY} strokeWidth="1.6" />
                            <line x1={wBot} y1={baseY} x2={wTop} y2={rulerTopY} strokeWidth="1.6" />
                            {rungs}
                            <circle cx="0" cy={rulerTopY} r="3" fill="var(--c-geom)" stroke="none" />
                          </>
                        );
                      })()}
                    </g>
                  )}

                  {kf.antType === 'whip' && (
                    <g stroke="var(--c-ink)" fill="none" strokeWidth="1.4">
                      {/* Car roof profile + vertical whip of exact height rulerPx */}
                      <path d={`M -68 ${baseY} L -62 ${baseY - 14} L -32 ${baseY - 24} L 30 ${baseY - 24} L 54 ${baseY - 12} L 68 ${baseY}`} strokeWidth="1.2" opacity="0.6" />
                      <line x1="0" y1={baseY} x2="0" y2={rulerTopY} strokeWidth="2.2" />
                      <circle cx="0" cy={rulerTopY} r="3.5" fill="var(--c-geom)" stroke="none" />
                    </g>
                  )}

                  {kf.antType === 'brick' && (
                    <g stroke="var(--c-ink)" fill="none" strokeWidth="1.4">
                      {/* Early brick mobile handset + pull-out antenna exact height rulerPx */}
                      <rect x="-24" y={baseY - 14} width="48" height="14" rx="3" opacity="0.55" />
                      <line x1="0" y1={baseY} x2="0" y2={rulerTopY} strokeWidth="2.2" />
                      <circle cx="0" cy={rulerTopY} r="3.5" fill="var(--c-geom)" stroke="none" />
                    </g>
                  )}

                  {kf.antType === 'pcb' && (
                    <g stroke="var(--c-ink)" fill="none" strokeWidth="1.4">
                      {/* Smartphone wireframe outline + PCB inverted-F trace scaled to rulerPx */}
                      <rect x="-46" y={baseY - Math.max(40, scale.rulerPx + 18)} width="92" height={Math.max(40, scale.rulerPx + 18)} rx="10" stroke="var(--c-rule2)" strokeWidth="1.2" />
                      <path
                        d={`M -6 ${baseY} L -6 ${rulerTopY} L 14 ${rulerTopY} L 14 ${rulerTopY + Math.min(18, scale.rulerPx * 0.3)}`}
                        stroke="var(--c-ink)"
                        strokeWidth="2.2"
                      />
                      <circle cx="-6" cy={baseY} r="3" fill="var(--c-current)" stroke="none" />
                    </g>
                  )}

                  {kf.antType === 'patch' && (
                    <g stroke="var(--c-ink)" fill="none" strokeWidth="1.4">
                      {/* IC package frame + millimeter-wave patch square of exact size rulerPx */}
                      <rect x="-42" y={baseY - 56} width="84" height="56" rx="4" stroke="var(--c-rule2)" strokeDasharray="3 2" />
                      <rect
                        x={-Math.max(4, scale.rulerPx / 2)}
                        y={rulerTopY}
                        width={Math.max(8, scale.rulerPx)}
                        height={Math.max(4, scale.rulerPx)}
                        stroke="var(--c-ink)"
                        strokeWidth="1.6"
                        fill="color-mix(in srgb, var(--c-geom) 16%, transparent)"
                      />
                    </g>
                  )}

                  <text x="0" y={baseY + 20} textAnchor="middle" fontSize="12" fill="var(--c-ink)" fontFamily="var(--f-ui)" fontWeight="500">
                    {kf.label.split('·')[1]?.trim() ?? kf.label}
                  </text>
                </g>

                {/* Center: Golden True-to-Scale λ₀/4 Dimension Ruler */}
                <g transform="translate(390, 0)">
                  <line x1="0" y1={baseY} x2="0" y2={rulerTopY} stroke="var(--c-geom)" strokeWidth="2.4" />
                  <line x1="-8" y1={baseY} x2="8" y2={baseY} stroke="var(--c-geom)" strokeWidth="1.6" />
                  <line x1="-8" y1={rulerTopY} x2="8" y2={rulerTopY} stroke="var(--c-geom)" strokeWidth="1.6" />
                  <line x1="-150" y1={rulerTopY} x2="0" y2={rulerTopY} stroke="var(--c-geom)" strokeWidth="0.9" strokeDasharray="3 3" opacity="0.65" />
                  <text
                    x="14"
                    y={Math.min(baseY - 12, (baseY + rulerTopY) / 2 + 4)}
                    fontSize="13"
                    fill="var(--c-geom)"
                    fontFamily="var(--f-mono)"
                    fontWeight="500"
                  >
                    λ₀/4 = {formatLength(quarterLambda, 4)}
                  </text>
                  <text x="0" y={baseY + 20} textAnchor="middle" fontSize="11" fill="var(--c-geom)" fontFamily="var(--f-mono)">
                    四分之一波长标尺
                  </text>
                </g>

                {/* Right: True-to-Scale Reference Silhouette */}
                <g transform="translate(595, 0)">
                  {scale.refKind === 'everest' && (
                    <g stroke="var(--c-ink2)" fill="none" strokeWidth="1.3">
                      <polygon
                        points={`-64,${baseY} -16,${baseY - scale.refPx * 0.62} 0,${refTopY} 24,${baseY - scale.refPx * 0.55} 68,${baseY}`}
                        fill="color-mix(in srgb, var(--c-ink) 4%, transparent)"
                      />
                      <line x1="-54" y1={refTopY} x2="54" y2={refTopY} stroke="var(--c-rule2)" strokeDasharray="2 2" />
                    </g>
                  )}

                  {scale.refKind === 'human' && (
                    <g stroke="var(--c-ink2)" fill="none" strokeWidth="1.4" strokeLinecap="round">
                      {(() => {
                        const h = Math.max(4, scale.refPx);
                        const headR = Math.max(1.5, h * 0.085);
                        const neckY = refTopY + headR * 2;
                        const hipY = baseY - h * 0.45;
                        const shoulderY = neckY + h * 0.06;
                        const w = Math.max(2, h * 0.14);
                        return (
                          <>
                            <circle cx="0" cy={refTopY + headR} r={headR} />
                            <line x1="0" y1={neckY} x2="0" y2={hipY} />
                            <line x1={-w} y1={shoulderY + h * 0.18} x2="0" y2={shoulderY} />
                            <line x1={w} y1={shoulderY + h * 0.18} x2="0" y2={shoulderY} />
                            <line x1="0" y1={hipY} x2={-w * 0.7} y2={baseY} />
                            <line x1="0" y1={hipY} x2={w * 0.7} y2={baseY} />
                          </>
                        );
                      })()}
                    </g>
                  )}

                  {scale.refKind === 'coin' && (
                    <g stroke="var(--c-ink2)" fill="none" strokeWidth="1.4">
                      <circle
                        cx="0"
                        cy={baseY - scale.refPx / 2}
                        r={Math.max(3, scale.refPx / 2)}
                        fill="color-mix(in srgb, var(--c-ink) 4%, transparent)"
                      />
                      {scale.refPx > 24 && (
                        <text
                          x="0"
                          y={baseY - scale.refPx / 2 + 4}
                          textAnchor="middle"
                          fontSize="11"
                          fill="var(--c-ink3)"
                          stroke="none"
                          fontFamily="var(--f-mono)"
                        >
                          ¥1
                        </text>
                      )}
                    </g>
                  )}

                  <text x="0" y={baseY + 20} textAnchor="middle" fontSize="12" fill="var(--c-ink2)" fontFamily="var(--f-ui)">
                    真实比例参照：{scale.refName}
                  </text>
                </g>

                {/* Exact ratio verification caption */}
                <text x="24" y="22" fontSize="11" fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                  真实同比例缩放 · λ₀/4 : {scale.refName.split(' ')[0]} = {(quarterLambda / scale.refMeters).toPrecision(3)} : 1
                </text>
              </svg>
            </div>

            {/* Right Control & Live Readout Deck */}
            <div className="sb-side">
              <div className="grp">
                <div className="grp-t">拖动这一个数字</div>
                <div className="sl" data-tok="geom">
                  <label htmlFor="s0-freq">
                    <i>f</i>频率
                  </label>
                  <input
                    id="s0-freq"
                    type="range"
                    min={LOG_MIN}
                    max={LOG_MAX}
                    step={0.005}
                    value={logVal}
                    style={{ ['--p' as string]: `${sliderPct}%` }}
                    onChange={(e) => onFreqChange(Math.pow(10, parseFloat(e.target.value)))}
                  />
                  <output>{formatFreq(freqHz)}</output>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  {KEYFRAMES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`ibtn sm${Math.abs(Math.log10(freqHz) - Math.log10(item.freqHz)) < 0.08 ? ' pri' : ''}`}
                      onClick={() => onFreqChange(item.freqHz)}
                    >
                      {formatFreq(item.freqHz)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grp">
                <div className="grp-t">实时计算读数</div>
                <div className="ro-list">
                  <div className="ro">
                    <span className="k">自由空间波长 λ₀</span>
                    <span className="v c-geom">{formatLength(lambda0, 5)}</span>
                  </div>
                  <div className="ro">
                    <span className="k">四分之一波长 λ₀/4</span>
                    <span className="v">{formatLength(quarterLambda, 5)}</span>
                  </div>
                  <div className="ro">
                    <span className="k">ITU 波段</span>
                    <span className="v">{band.code} · {band.nameZh}</span>
                    <span className="s">{band.services}</span>
                  </div>
                </div>
              </div>

              <p style={{ margin: 0, fontSize: 13, lineHeight: '20px', color: 'var(--c-ink2)' }}>
                {kf.desc}
              </p>
            </div>
          </div>
        </div>
          }
        />
      </div>
    </header>
      </MathProse>
  );
}
