import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Layers } from 'lucide-react';
import {
  cornuSpiralPoints,
  diffractionF,
  knifeEdgeAsymptoticDb,
  knifeEdgeItuDb,
  knifeEdgeLossDb,
  nuFromFreqKm,
  propFresnelCS,
} from '../../kernel/propGround/knifeedge.ts';
import { propFsplDb } from '../../kernel/propGround/fspl.ts';
import { fresnelRadiusFromFreqKm } from '../../kernel/propGround/fresnelzone.ts';
import { renderS6DiffractionMap } from '../../kernel/propGround/fieldmap.ts';
import { ReconcileCard } from '../ch08/ReconcileCard.tsx';
import type { GroundBudgetSlot } from './LinkBudgetWaterfall.tsx';
import { MathProse } from '../RichText.tsx';

export interface S6ExternalPreset {
  freqGhz?: number;
  d1Km?: number;
  d2Km?: number;
  hExcM?: number;
  nonce?: number;
}

interface S6KnifeEdgeCornuProps {
  externalPreset?: S6ExternalPreset | null;
  onWriteBudget: (slot: GroundBudgetSlot) => void;
}

export function S6KnifeEdgeCornu({ externalPreset, onWriteBudget }: S6KnifeEdgeCornuProps) {
  const [freqGhz, setFreqGhz] = useState<number>(3.0);
  const [d1Km, setD1Km] = useState<number>(5);
  const [d2Km, setD2Km] = useState<number>(5);
  const [hExcM, setHExcM] = useState<number>(0); // h > 0 blocks LoS; h = 0 grazing; h < 0 lit clearance
  const [mapMode, setMapMode] = useState<'amplitude' | 'instantaneous'>('amplitude');
  const [showFresnelPrimer, setShowFresnelPrimer] = useState<boolean>(false);
  const [justWritten, setJustWritten] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragSvgRef = useRef<SVGSVGElement | null>(null);
  const draggingRx = useRef<boolean>(false);
  const [darkTheme, setDarkTheme] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark',
  );

  useEffect(() => {
    const obs = new MutationObserver(() => {
      setDarkTheme(document.documentElement.getAttribute('data-theme') === 'dark');
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.freqGhz === 'number') setFreqGhz(externalPreset.freqGhz);
    if (typeof externalPreset.d1Km === 'number') setD1Km(externalPreset.d1Km);
    if (typeof externalPreset.d2Km === 'number') setD2Km(externalPreset.d2Km);
    if (typeof externalPreset.hExcM === 'number') setHExcM(externalPreset.hExcM);
  }, [externalPreset]);

  const freqHz = freqGhz * 1e9;
  const r1M = useMemo(() => fresnelRadiusFromFreqKm(freqHz, d1Km, d2Km), [freqHz, d1Km, d2Km]);
  const nu = useMemo(() => nuFromFreqKm(hExcM, d1Km, d2Km, freqHz), [hExcM, d1Km, d2Km, freqHz]);
  const F = useMemo(() => diffractionF(nu), [nu]);
  const jExact = useMemo(() => knifeEdgeLossDb(nu), [nu]);
  const jItu = useMemo(() => knifeEdgeItuDb(nu), [nu]);
  const jAsym = useMemo(() => knifeEdgeAsymptoticDb(nu), [nu]);
  const cs = useMemo(() => propFresnelCS(nu), [nu]);
  const fsplDb = useMemo(() => propFsplDb(freqHz, (d1Km + d2Km) * 1000), [freqHz, d1Km, d2Km]);

  // Draw 2D knife-edge diffraction wavefield map
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // Place knife-edge at y=0, and shift Rx vertically to yRx = -hExcM * (d1+d2)/d1?
    // Even simpler: keep Tx at y=0, Rx at y=0, and set knife-edge top at y = hExcM (clamped in map [-80, 80])
    renderS6DiffractionMap(ctx, {
      width: canvas.width,
      height: canvas.height,
      d1Km,
      d2Km,
      freqHz,
      obstacleHM: Math.max(-75, Math.min(75, hExcM)),
      mode: mapMode,
      phaseRad: 0.4,
      darkTheme,
    });
  }, [d1Km, d2Km, freqHz, hExcM, mapMode, darkTheme]);

  // Cornu spiral static geometry
  const spiral = useMemo(() => cornuSpiralPoints(4.2, 420), []);

  // Cornu SVG mapping
  const cSize = 250;
  const cToScr = (c: number, s: number): [number, number] => [
    cSize / 2 + c * 118,
    cSize / 2 - s * 118,
  ];
  const spiralPath = useMemo(
    () =>
      spiral
        .map((p, i) => {
          const [sx, sy] = cToScr(p.C, p.S);
          return `${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`;
        })
        .join(' '),
    [spiral],
  );
  const [fNegX, fNegY] = cToScr(-0.5, -0.5);
  const [fPosX, fPosY] = cToScr(0.5, 0.5);
  const [curCX, curCY] = cToScr(cs.C, cs.S);

  // J(nu) curve over nu in [-2.5, 4.5]
  const jW = 460;
  const jH = 195;
  const jPadL = 44;
  const jPadR = 16;
  const jPadT = 16;
  const jPadB = 26;
  const jPlotW = jW - jPadL - jPadR;
  const jPlotH = jH - jPadT - jPadB;
  const xNu = (v: number) => jPadL + ((v + 2.5) / 7.0) * jPlotW;
  const yJ = (db: number) => jPadT + ((Math.max(-3, Math.min(30, db)) + 3) / 33) * jPlotH;

  const jPaths = useMemo(() => {
    const exact: string[] = [];
    const itu: string[] = [];
    const asym: string[] = [];
    for (let i = 0; i <= 220; i++) {
      const v = -2.5 + (7.0 * i) / 220;
      const sx = xNu(v);
      exact.push(`${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${yJ(knifeEdgeLossDb(v)).toFixed(1)}`);
      if (v > -0.78) {
        itu.push(`${itu.length === 0 ? 'M' : 'L'}${sx.toFixed(1)},${yJ(knifeEdgeItuDb(v)).toFixed(1)}`);
      }
      if (v >= 0.7) {
        asym.push(`${asym.length === 0 ? 'M' : 'L'}${sx.toFixed(1)},${yJ(knifeEdgeAsymptoticDb(v)).toFixed(1)}`);
      }
    }
    return { exact: exact.join(' '), itu: itu.join(' '), asym: asym.join(' ') };
  }, []);

  // Map overlay coords (matching fieldmap.ts yMinM=-110, yMaxM=110)
  const mW = 420;
  const mH = 220;
  const edgeX = (d1Km / (d1Km + d2Km)) * mW;
  const yMap = (yM: number) => ((110 - yM) / 220) * mH;
  const obsClamped = Math.max(-75, Math.min(75, hExcM));
  const obsTopY = yMap(obsClamped);
  const losY = yMap(0);

  // Geometric shadow boundary line from Tx (0, 0) through edge top (edgeX, obsTopY) to right edge
  const shadowRightY = losY + ((obsTopY - losY) * mW) / Math.max(10, edgeX);

  const handleMapDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRx.current || !dragSvgRef.current) return;
    const rect = dragSvgRef.current.getBoundingClientRect();
    const sy = ((e.clientY - rect.top) / rect.height) * mH;
    const yM = 110 - (sy / mH) * 220;
    setHExcM(Math.max(-60, Math.min(60, Math.round(yM * 2) / 2)));
  };

  const diffExactItu = Math.abs(jExact - jItu);
  const ituMatches = nu > -0.78 && diffExactItu <= 0.35;

  const handleWriteBudget = () => {
    onWriteBudget({
      deltaDb: -jExact,
      label: nu >= 0 ? '刃形绕射遮挡损耗' : '亮区菲涅耳绕射修正',
      modelName: '单刃形菲涅耳精确积分',
      sourceSandbox: 'S6',
      sourceAnchor: '#ch09-s6',
      snapshotSummary: `${freqGhz.toFixed(1)} GHz · d=${d1Km}+${d2Km} km · h=${hExcM.toFixed(1)} m → ν=${nu.toFixed(2)}, J=${jExact.toFixed(2)} dB`,
      snapshotParams: { freqGhz, d1Km, d2Km, hExcM },
      fsplDb,
      linkTitle: `单刃形绕射链路 · ${freqGhz.toFixed(1)} GHz · ${d1Km + d2Km} km`,
    });
    setJustWritten(true);
    setTimeout(() => setJustWritten(false), 1800);
  };

  return (
    <MathProse>
    <div className="sb wide" id="ch09-s6">
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">S6 · 刃形绕射</span>
          <span className="sb-title">刀刃背后的光影：二维绕射波场、科努螺线与 J(ν)</span>
        </div>
        <div className="sb-h-r">
          <button
            type="button"
            className={`ibtn sm${mapMode === 'amplitude' ? ' on' : ''}`}
            onClick={() => setMapMode('amplitude')}
          >
            振幅热图 (dB)
          </button>
          <button
            type="button"
            className={`ibtn sm${mapMode === 'instantaneous' ? ' on' : ''}`}
            onClick={() => setMapMode('instantaneous')}
          >
            瞬时波前
          </button>
          <button
            type="button"
            className={`ibtn sm${justWritten ? ' on' : ''}`}
            onClick={handleWriteBudget}
          >
            <Layers size={13} />
            {justWritten ? '已写入链路预算 ✓' : '写入链路预算'}
          </button>
        </div>
      </div>

      {/* Quick ν anchors */}
      <div className="sb-ctrl" style={{ borderBottom: '1px solid var(--c-rule)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, width: '100%' }}>
          {[
            { label: '净空 0.6 r₁ (ν=−0.85)', h: -0.6 * r1M },
            { label: '恰擦视线 h=0 (ν=0 ⇒ 6.02 dB)', h: 0 },
            { label: '挡住 +1 r₁ (ν=+1.41 ⇒ 16.4 dB)', h: r1M },
            { label: '深阴影 ν=+3 (22.5 dB)', h: (3 / Math.SQRT2) * r1M },
          ].map((p) => (
            <button
              key={p.label}
              type="button"
              className="ibtn sm"
              onClick={() => setHExcM(Math.round(p.h * 2) / 2)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="sb-ctrl">
        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>刃顶高出视线 h（正=遮挡）</span>
            <span className="num">{hExcM >= 0 ? '+' : ''}{hExcM.toFixed(1)} m（ν={nu.toFixed(2)}）</span>
          </div>
          <input type="range" min={-50} max={50} step={0.5} value={hExcM} onChange={(e) => setHExcM(Number(e.target.value))} />
        </div>

        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>工作频率 f</span>
            <span className="num">{freqGhz.toFixed(2)} GHz</span>
          </div>
          <input type="range" min={0.3} max={18} step={0.1} value={freqGhz} onChange={(e) => setFreqGhz(Number(e.target.value))} />
        </div>

        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>d₁ / d₂</span>
            <span className="num">{d1Km} km / {d2Km} km</span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <input type="range" min={1} max={20} step={1} value={d1Km} onChange={(e) => setD1Km(Number(e.target.value))} />
            <input type="range" min={1} max={20} step={1} value={d2Km} onChange={(e) => setD2Km(Number(e.target.value))} />
          </div>
        </div>
      </div>

      <div className="sb-b" style={{ padding: 14 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(220px, 0.85fr) minmax(0, 1.35fr)', gap: 12, alignItems: 'start' }}>
          {/* Panel 1: 2D Diffraction Field Map */}
          <div style={{ position: 'relative', borderRadius: 6, overflow: 'hidden', border: '1px solid var(--c-rule)' }}>
            <canvas ref={canvasRef} width={420} height={220} style={{ width: '100%', height: 'auto', display: 'block' }} />
            <svg
              ref={dragSvgRef}
              viewBox={`0 0 ${mW} ${mH}`}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none' }}
              onPointerMove={handleMapDrag}
              onPointerUp={() => { draggingRx.current = false; }}
              onPointerLeave={() => { draggingRx.current = false; }}
            >
              <defs>
                <pattern id="ch09-shadow-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1="0" y1="0" x2="0" y2="8" stroke="var(--c-ink)" strokeWidth="1" opacity="0.06" />
                </pattern>
              </defs>

              {/* Subtle hatched geometric shadow region (Visual Redline #6: non-black shadow) */}
              <polygon
                points={`${edgeX},${obsTopY} ${mW},${shadowRightY} ${mW},${mH} ${edgeX},${mH}`}
                fill="url(#ch09-shadow-hatch)"
              />

              {/* Geometric shadow boundary line */}
              <line x1={0} y1={losY} x2={mW} y2={shadowRightY} stroke="var(--c-warn)" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.85" />

              {/* Direct LoS reference line */}
              <line x1={0} y1={losY} x2={mW} y2={losY} stroke="var(--c-beam)" strokeWidth="1.4" strokeDasharray="6 3" />

              {/* Knife-edge barrier + draggable apex */}
              <line x1={edgeX} y1={mH} x2={edgeX} y2={obsTopY} stroke="var(--c-ink)" strokeWidth="4" />
              <circle
                cx={edgeX}
                cy={obsTopY}
                r="6.5"
                fill="var(--c-phase)"
                stroke="var(--c-panel)"
                strokeWidth="2"
                style={{ cursor: 'ns-resize' }}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  draggingRx.current = true;
                }}
              />

              <text x="8" y="16" fontSize="10" fontFamily="var(--f-mono)" fontWeight="600" fill="var(--c-ink)">
                拖刃顶调 h（阴影区非纯黑，有绕射渗入）
              </text>
            </svg>
          </div>

          {/* Panel 2: Interactive Cornu Spiral */}
          <svg
            viewBox={`0 0 ${cSize} ${cSize}`}
            style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-paper)', borderRadius: 6, border: '1px solid var(--c-rule)' }}
            role="img"
            aria-label="科努螺线与复绕射因子弦长几何图"
          >
            <line x1={12} y1={cSize / 2} x2={cSize - 12} y2={cSize / 2} stroke="var(--c-rule2)" strokeWidth="0.9" />
            <line x1={cSize / 2} y1={12} x2={cSize / 2} y2={cSize - 12} stroke="var(--c-rule2)" strokeWidth="0.9" />

            {/* Full spiral */}
            <path d={spiralPath} fill="none" stroke="var(--c-ink3)" strokeWidth="1.3" />

            {/* Free-space chord (-0.5,-0.5) -> (0.5,0.5) */}
            <line x1={fNegX} y1={fNegY} x2={fPosX} y2={fPosY} stroke="var(--c-ink3)" strokeWidth="1.2" strokeDasharray="4 3" />

            {/* Active chord (C(nu), S(nu)) -> (0.5, 0.5) */}
            <line x1={curCX} y1={curCY} x2={fPosX} y2={fPosY} stroke="var(--c-phase)" strokeWidth="2.4" />
            <circle cx={fPosX} cy={fPosY} r="3.5" fill="var(--c-ink)" />
            <circle cx={curCX} cy={curCY} r="5" fill="var(--c-phase)" stroke="var(--c-panel)" strokeWidth="1.5" />

            <text x="10" y="16" fontSize="10.5" fontFamily="var(--f-mono)" fontWeight="600" fill="var(--c-ink)">
              科努螺线 C(t), S(t)
            </text>
            <text x="10" y={cSize - 10} fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-phase)">
              |F(ν)| = 弦长/√2 = {F.mag.toFixed(3)}
            </text>
          </svg>

          {/* Panel 3: J(nu) Curve */}
          <svg
            viewBox={`0 0 ${jW} ${jH}`}
            style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-paper)', borderRadius: 6, border: '1px solid var(--c-rule)' }}
            role="img"
            aria-label="刃形绕射损耗 J(nu) 精确曲线与 ITU-R P.526 近似曲线对比"
          >
            {[0, 6, 12, 18, 24, 30].map((db) => {
              const sy = yJ(db);
              return (
                <g key={db}>
                  <line x1={jPadL} y1={sy} x2={jW - jPadR} y2={sy} stroke="var(--c-rule)" strokeWidth="0.7" strokeDasharray="3 3" />
                  <text x={jPadL - 6} y={sy + 3.5} textAnchor="end" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                    {db} dB
                  </text>
                </g>
              );
            })}
            {[-2, -1, 0, 1, 2, 3, 4].map((v) => (
              <text key={v} x={xNu(v)} y={jH - 8} textAnchor="middle" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                {v}
              </text>
            ))}

            {/* nu = 0 (6.02 dB) anchor */}
            <line x1={xNu(0)} y1={jPadT} x2={xNu(0)} y2={jH - jPadB} stroke="var(--c-rule2)" strokeWidth="1" />
            <circle cx={xNu(0)} cy={yJ(6.02)} r="3" fill="var(--c-warn)" />

            <path d={jPaths.asym} fill="none" stroke="var(--c-approx)" strokeWidth="1.2" strokeDasharray="2 3" />
            <path d={jPaths.itu} fill="none" stroke="var(--c-geom)" strokeWidth="1.5" strokeDasharray="5 3" />
            <path d={jPaths.exact} fill="none" stroke="var(--c-phase)" strokeWidth="2.1" />

            {/* Current operating dot */}
            <circle
              cx={xNu(Math.max(-2.5, Math.min(4.5, nu)))}
              cy={yJ(jExact)}
              r="5"
              fill="var(--c-phase)"
              stroke="var(--c-panel)"
              strokeWidth="1.8"
            />

            <text
              x={jW - jPadR - 4}
              y={jPadT + 10}
              textAnchor="end"
              fontSize="9.5"
              fontFamily="var(--f-mono)"
              fill="var(--c-ink2)"
            >
              J(ν)：实线精确 · 虚线 ITU-R · 点线渐近
            </text>
          </svg>
        </div>

        {/* Reconcile Card: Exact Integral vs ITU-R P.526 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)', gap: 12, marginTop: 12 }}>
          <ReconcileCard
            title="精确菲涅耳积分 vs ITU-R P.526 工程近似"
            leftLabel="精确菲涅耳积分 J(ν)"
            leftValue={`${jExact.toFixed(2)} dB`}
            leftSub={`ν = ${nu.toFixed(3)} · |F| = ${F.mag.toFixed(3)}`}
            rightLabel="ITU-R P.526 近似"
            rightValue={nu <= -0.78 ? '0.00 dB（截断）' : `${jItu.toFixed(2)} dB`}
            rightSub={nu > 1 ? `深阴影渐近 ${jAsym.toFixed(2)} dB` : '仅适用于 ν > −0.78'}
            matches={ituMatches}
            deltaText={nu <= -0.78 ? '亮区截断' : `Δ = ${diffExactItu.toFixed(2)} dB`}
            matchNote="在阴影区及擦边区（ν > −0.78），ITU-R P.526 单行公式与精确菲涅耳积分误差在 0.3 dB 以内。"
            mismatchTitle="为什么亮区对不上？"
            mismatchReason="ITU-R P.526 在 ν ≤ −0.78 时直接截断为 0 dB，忽略了亮区第一、二菲涅耳区交替暴露造成的约 ±1 dB 起伏（例如 ν = −1.22 时亮区有 +1.37 dB 增益）。"
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="ro">
              <div className="ro-k">当前第一菲涅耳半径 r₁ 与遮挡比</div>
              <div className="ro-v num">
                r₁ = {r1M.toFixed(2)} m · h / r₁ = {(hExcM / Math.max(1e-6, r1M)).toFixed(2)}
              </div>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                关系恒等式：ν = √2 · (h / r₁)
              </div>
            </div>

            <button
              type="button"
              className="ibtn sm"
              style={{ justifyContent: 'space-between', padding: '0 10px', height: 32 }}
              onClick={() => setShowFresnelPrimer((v) => !v)}
            >
              <span>菲涅耳积分一分钟（科努螺线怎么读？）</span>
              {showFresnelPrimer ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            {showFresnelPrimer && (
              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 6,
                  background: 'var(--c-sunk)',
                  border: '1px solid var(--c-rule)',
                  fontSize: 12,
                  lineHeight: '19px',
                  color: 'var(--c-ink2)',
                }}
              >
                把刃口上方无穷多个惠更斯子波按相位首尾相接，就卷成一条<strong>科努螺线</strong>：
                自由空间是从左下焦点 (−0.5, −0.5) 到右上焦点 (0.5, 0.5) 的整条弦（长 √2）。
                刃口挡住下方后，只剩从点 (C(ν), S(ν)) 到 (0.5, 0.5) 的弦：
                <strong>ν = 0 时起点在原点，弦长恰好减半 → 场强减半 → 功率减为 1/4（6.02 dB）</strong>。
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
