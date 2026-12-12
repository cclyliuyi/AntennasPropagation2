import { useMemo, useRef, useState } from 'react';
import { Crosshair, RotateCcw } from 'lucide-react';
import {
  dipoleFrequencySweep,
  dipoleResonantBandwidthPct,
  dipoleResonantLength,
  dipoleZin,
  gammaFromZ,
} from '../../kernel/wire/index.ts';
import { ModelValidityBadge } from './ModelValidityBadge.tsx';
import { MathProse } from '../RichText.tsx';

export interface S3State {
  L: number;
  aLambda: number;
  z0: 50 | 75 | 300;
  folded: boolean;
  monopole: boolean;
  sweepMode: 'length' | 'freq';
}

interface S3ImpedanceTunerProps {
  state: S3State;
  onChange: (next: Partial<S3State>) => void;
  onJumpToLineage?: () => void;
}

const RADIUS_PRESETS = [
  { a: 1e-5, label: '极细 10⁻⁵λ' },
  { a: 1e-4, label: '细线 10⁻⁴λ' },
  { a: 1e-3, label: '标准 10⁻³λ' },
  { a: 5e-3, label: '粗管 5×10⁻³λ' },
];

/**
 * S3: Dipole Input Impedance & Resonance Tuner (Spec §8 S3).
 * Features:
 * - Left: interactive dipole with draggable endpoint (L) & thickness handle (a)
 * - Center: live Smith Chart with VSWR=2 circle and frequency/length sweep trajectory
 * - Right: R_in & X_in curves with amber hatched invalid zone (0.92..1.08λ)
 * - Iron Rule #1 persistent ModelValidityBadge & amber invalid readout guard
 */
export function S3ImpedanceTuner({ state, onChange, onJumpToLineage }: S3ImpedanceTunerProps) {
  const { L, aLambda, z0, folded, monopole, sweepMode } = state;
  const [extendedRange, setExtendedRange] = useState(false);
  const [dragMode, setDragMode] = useState<'none' | 'len' | 'rad'>('none');
  const wireSvgRef = useRef<SVGSVGElement>(null);

  const scaleFactor = (folded ? 4 : 1) * (monopole ? 0.5 : 1);

  const curZ = useMemo(() => {
    const z = dipoleZin(L, aLambda);
    const rin = z.rin * scaleFactor;
    const xin = z.xin * scaleFactor;
    const g = gammaFromZ(rin, xin, z0);
    return { ...z, rin, xin, g };
  }, [L, aLambda, scaleFactor, z0]);

  const resInfo = useMemo(() => dipoleResonantLength(aLambda), [aLambda]);
  const bwInfo = useMemo(
    () => dipoleResonantBandwidthPct(aLambda, 2.0, undefined, scaleFactor),
    [aLambda, scaleFactor],
  );
  const bwZ0Info = useMemo(
    () => dipoleResonantBandwidthPct(aLambda, 2.0, z0, scaleFactor),
    [aLambda, z0, scaleFactor],
  );

  const lMin = 0.3;
  const lMax = extendedRange ? 1.5 : 0.7;

  // Sweep curve for Smith chart & R/X plot
  const sweepPts = useMemo(() => {
    if (sweepMode === 'freq') {
      const ratios: number[] = [];
      const n = 90;
      const rMin = Math.max(0.5, lMin / Math.max(0.3, resInfo.lRes));
      const rMax = Math.min(2.8, lMax / Math.max(0.3, resInfo.lRes));
      for (let i = 0; i <= n; i++) {
        ratios.push(rMin + ((rMax - rMin) * i) / n);
      }
      return dipoleFrequencySweep(resInfo.lRes, aLambda * (resInfo.lRes / 0.5), ratios, z0, scaleFactor);
    }
    const pts = [];
    const n = 90;
    for (let i = 0; i <= n; i++) {
      const lVal = lMin + ((lMax - lMin) * i) / n;
      const z = dipoleZin(lVal, aLambda);
      const rin = z.rin * scaleFactor;
      const xin = z.xin * scaleFactor;
      const g = gammaFromZ(rin, xin, z0);
      pts.push({
        fRatio: lVal / resInfo.lRes,
        lLambda: lVal,
        aLambda,
        rin,
        xin,
        gammaRe: g.re,
        gammaIm: g.im,
        gammaMag: g.mag,
        vswr: g.vswr,
        s11Db: g.s11Db,
        modelValid: z.modelValid,
      });
    }
    return pts;
  }, [sweepMode, lMin, lMax, resInfo.lRes, aLambda, z0, scaleFactor]);

  // Split Smith trajectory into contiguous valid and invalid polylines
  const smithSegments = useMemo(() => {
    const R = 96;
    const validRuns: string[] = [];
    const invalidRuns: string[] = [];
    let curRun: string[] = [];
    let curValid = true;

    const flush = () => {
      if (curRun.length >= 2) {
        if (curValid) validRuns.push(curRun.join(' '));
        else invalidRuns.push(curRun.join(' '));
      }
      curRun = [];
    };

    for (const p of sweepPts) {
      if (!Number.isFinite(p.gammaRe) || !Number.isFinite(p.gammaIm)) {
        flush();
        continue;
      }
      const pt = `${(p.gammaRe * R).toFixed(1)},${(-p.gammaIm * R).toFixed(1)}`;
      if (curRun.length > 0 && p.modelValid !== curValid) {
        flush();
      }
      curValid = p.modelValid;
      curRun.push(pt);
    }
    flush();
    return { validRuns, invalidRuns };
  }, [sweepPts]);

  // R_in and X_in polyline paths
  const rxPlot = useMemo(() => {
    const x0 = 32;
    const x1 = 278;
    const yTop = 14;
    const yBot = 176;
    const yZero = 112; // X = 0 baseline
    const rScale = 420 * scaleFactor;
    const xScale = 360 * scaleFactor;

    const mapX = (lVal: number) => x0 + ((lVal - lMin) / (lMax - lMin)) * (x1 - x0);
    const mapY = (val: number, scaleMax: number) => {
      const clamped = Math.max(-scaleMax, Math.min(scaleMax, val));
      return yZero - (clamped / scaleMax) * (yZero - yTop);
    };

    const rRuns: string[] = [];
    const xRuns: string[] = [];
    let rCur: string[] = [];
    let xCur: string[] = [];

    for (const p of sweepPts) {
      if (!p.modelValid || !Number.isFinite(p.rin) || Math.abs(p.rin) > rScale * 1.4) {
        if (rCur.length >= 2) rRuns.push(rCur.join(' '));
        if (xCur.length >= 2) xRuns.push(xCur.join(' '));
        rCur = [];
        xCur = [];
        continue;
      }
      const px = mapX(p.lLambda);
      rCur.push(`${px.toFixed(1)},${Math.max(yTop, Math.min(yBot, mapY(p.rin, rScale))).toFixed(1)}`);
      xCur.push(`${px.toFixed(1)},${Math.max(yTop, Math.min(yBot, mapY(p.xin, xScale))).toFixed(1)}`);
    }
    if (rCur.length >= 2) rRuns.push(rCur.join(' '));
    if (xCur.length >= 2) xRuns.push(xCur.join(' '));

    return { x0, x1, yTop, yBot, yZero, rRuns, xRuns, mapX, mapY, rScale, xScale };
  }, [sweepPts, lMin, lMax, scaleFactor]);

  // Log slider mapping for a/lambda in [1e-5, 1e-2]
  const logA = Math.log10(Math.max(1e-5, Math.min(1e-2, aLambda)));
  const wireHalfPx = Math.max(26, Math.min(96, ((L - 0.1) / 1.4) * 90 + 18));
  const wireThicknessPx = Math.max(2.5, Math.min(18, ((logA + 5) / 3) * 15.5 + 2.5));

  const handleWirePointerMove = (clientX: number, clientY: number) => {
    const svg = wireSvgRef.current;
    if (!svg || dragMode === 'none') return;
    const rect = svg.getBoundingClientRect();
    if (dragMode === 'len') {
      const cy = rect.top + rect.height / 2;
      const dySvg = (Math.abs(clientY - cy) / rect.height) * 230;
      const rawL = 0.1 + ((dySvg - 18) / 90) * 1.4;
      const clampedL = Math.max(lMin, Math.min(lMax, Math.round(rawL * 2000) / 2000));
      onChange({ L: clampedL });
    } else if (dragMode === 'rad') {
      const cx = rect.left + rect.width / 2;
      const dxSvg = (Math.abs(clientX - cx) / rect.width) * 180;
      const frac = Math.max(0, Math.min(1, (dxSvg - 4) / 28));
      const nextA = Math.pow(10, -5 + frac * 3);
      onChange({ aLambda: nextA });
    }
  };

  return (
    <MathProse>
    <div className="sbx" id="S3">
      <div className="sbx-h">
        <span className="tag">S3</span>
        <strong>输入阻抗与谐振调谐仪（史密斯圆图 + 缩短率）</strong>
        <span style={{ flex: 1 }} />
        <ModelValidityBadge
          modelValid={curZ.modelValid}
          shapeLabel={folded ? '折合振子 ×4' : monopole ? '单极子 ÷2' : '对称振子'}
          onJumpToLineage={onJumpToLineage}
        />
      </div>

      <div className="sbx-b" style={{ display: 'grid', gap: 14 }}>
        {/* Quick action bar */}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="ibtn sm pri"
            onClick={() => onChange({ L: Math.round(resInfo.lRes * 10000) / 10000 })}
          >
            <Crosshair size={13} /> 一键剪到谐振点 L_res = {resInfo.lRes.toFixed(4)}λ
          </button>
          {RADIUS_PRESETS.map((rp) => (
            <button
              key={rp.a}
              type="button"
              className={`ibtn sm${Math.abs(Math.log10(aLambda / rp.a)) < 0.08 ? ' pri' : ''}`}
              onClick={() => onChange({ aLambda: rp.a })}
            >
              {rp.label}
            </button>
          ))}
          <span style={{ flex: 1 }} />
          <button
            type="button"
            className={`ibtn sm${extendedRange ? ' pri' : ''}`}
            onClick={() => {
              const next = !extendedRange;
              setExtendedRange(next);
              if (!next && L > 0.7) onChange({ L: 0.5 });
            }}
          >
            {extendedRange ? '范围: 0.30–1.50λ (含 1.0λ 失效带)' : '扩展至 1.50λ 查看失效带'}
          </button>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setExtendedRange(false);
              onChange({ L: 0.5, aLambda: 1e-3, z0: 50, folded: false, monopole: false, sweepMode: 'length' });
            }}
          >
            <RotateCcw size={12} /> 重置
          </button>
        </div>

        {/* 3-Column Stage: Left Wire Geometry | Center Smith Chart | Right R_in & X_in */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(160px, 0.85fr) minmax(220px, 1.15fr) minmax(260px, 1.3fr)',
            gap: 12,
            alignItems: 'stretch',
          }}
        >
          {/* Left: Interactive dipole geometry with L & a handles */}
          <div
            style={{
              background: 'var(--c-sunk)',
              border: '1px solid var(--c-rule)',
              borderRadius: 8,
              padding: 8,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', width: '100%', display: 'flex', justifyContent: 'space-between' }}>
              <span>拖动调长度与粗细</span>
              <b style={{ color: 'var(--c-geom)' }}>a={aLambda.toExponential(1)}λ</b>
            </div>
            <svg
              ref={wireSvgRef}
              width={180}
              height={224}
              viewBox="-90 -112 180 224"
              style={{ touchAction: 'none', userSelect: 'none' }}
              onPointerMove={(e) => handleWirePointerMove(e.clientX, e.clientY)}
              onPointerUp={() => setDragMode('none')}
              onPointerLeave={() => setDragMode('none')}
            >
              {/* Monopole ground line */}
              {monopole && (
                <g>
                  <line x1={-70} y1={0} x2={70} y2={0} stroke="var(--c-ink)" strokeWidth={2.2} />
                  <text x={-68} y={13} fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">导电地 (÷2)</text>
                </g>
              )}

              {/* Folded second conductor */}
              {folded && (
                <path
                  d={`M 0,${-wireHalfPx} L 22,${-wireHalfPx} L 22,${wireHalfPx} L 0,${wireHalfPx}`}
                  fill="none"
                  stroke="var(--c-ink)"
                  strokeWidth={Math.max(2.5, wireThicknessPx * 0.7)}
                  strokeLinejoin="round"
                  opacity={0.78}
                />
              )}

              {/* Main dipole conductor */}
              <rect
                x={-wireThicknessPx / 2}
                y={-wireHalfPx}
                width={wireThicknessPx}
                height={wireHalfPx - 5}
                rx={wireThicknessPx / 2}
                fill="var(--c-ink)"
              />
              {!monopole ? (
                <rect
                  x={-wireThicknessPx / 2}
                  y={5}
                  width={wireThicknessPx}
                  height={wireHalfPx - 5}
                  rx={wireThicknessPx / 2}
                  fill="var(--c-ink)"
                />
              ) : (
                <rect
                  x={-wireThicknessPx / 2}
                  y={5}
                  width={wireThicknessPx}
                  height={wireHalfPx - 5}
                  rx={wireThicknessPx / 2}
                  fill="var(--c-ink)"
                  opacity={0.25}
                />
              )}
              <circle cx={0} cy={0} r={4.5} fill="var(--c-current)" />

              {/* Length drag handle */}
              <g
                style={{ cursor: 'ns-resize' }}
                onPointerDown={(e) => {
                  (e.target as Element).setPointerCapture(e.pointerId);
                  setDragMode('len');
                }}
              >
                <circle cx={0} cy={-wireHalfPx} r={7.5} fill="var(--c-panel)" stroke="var(--c-geom)" strokeWidth={2} />
                <text x={12} y={-wireHalfPx + 3} fontSize={9.5} fill="var(--c-geom)" fontFamily="var(--f-mono)">↕ L={L.toFixed(3)}λ</text>
              </g>

              {/* Thickness drag handle */}
              <g
                style={{ cursor: 'ew-resize' }}
                onPointerDown={(e) => {
                  (e.target as Element).setPointerCapture(e.pointerId);
                  setDragMode('rad');
                }}
              >
                <line x1={wireThicknessPx / 2} y1={-34} x2={wireThicknessPx / 2 + 18} y2={-34} stroke="var(--c-beam)" strokeWidth={1.6} />
                <circle cx={wireThicknessPx / 2 + 18} cy={-34} r={6} fill="var(--c-panel)" stroke="var(--c-beam)" strokeWidth={2} />
                <text x={wireThicknessPx / 2 + 27} y={-31} fontSize={9} fill="var(--c-beam)" fontFamily="var(--f-mono)">↔ 粗细</text>
              </g>
            </svg>
            <div style={{ fontSize: 10.5, fontFamily: 'var(--f-mono)', color: 'var(--c-ink3)', textAlign: 'center' }}>
              缩短率 {resInfo.shorteningPct.toFixed(1)}% · 速算 {resInfo.lengthCoeffM.toFixed(1)}/f(MHz) m
            </div>
          </div>

          {/* Center: Smith Chart SVG */}
          <div
            style={{
              background: 'var(--c-panel)',
              border: '1px solid var(--c-rule)',
              borderRadius: 8,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', width: '100%', display: 'flex', justifyContent: 'space-between' }}>
              <span>史密斯圆图 (Z₀ = {z0} Ω)</span>
              <span>虚圈 = VSWR 2</span>
            </div>
            <svg width={218} height={218} viewBox="-110 -110 220 220">
              <defs>
                <clipPath id="s3-smith-clip">
                  <circle cx={0} cy={0} r={96} />
                </clipPath>
              </defs>
              {/* Unit circle */}
              <circle cx={0} cy={0} r={96} fill="var(--c-sunk)" stroke="var(--c-ink2)" strokeWidth={1.5} />
              <line x1={-96} y1={0} x2={96} y2={0} stroke="var(--c-rule2)" />

              <g clipPath="url(#s3-smith-clip)">
                {/* Constant normalized resistance circles r = 0.2, 0.5, 1, 2, 5 */}
                {[0.2, 0.5, 1, 2, 5].map((r) => {
                  const cx = (r / (1 + r)) * 96;
                  const rad = (1 / (1 + r)) * 96;
                  return (
                    <circle
                      key={`r${r}`}
                      cx={cx}
                      cy={0}
                      r={rad}
                      fill="none"
                      stroke="var(--c-rule)"
                      strokeWidth={r === 1 ? 1.2 : 0.8}
                    />
                  );
                })}
                {/* Constant normalized reactance arcs x = +-0.5, +-1, +-2 */}
                {[0.5, 1, 2, -0.5, -1, -2].map((x) => {
                  const cy = (-1 / x) * 96;
                  const rad = Math.abs(1 / x) * 96;
                  return (
                    <circle
                      key={`x${x}`}
                      cx={96}
                      cy={cy}
                      r={rad}
                      fill="none"
                      stroke="var(--c-rule)"
                      strokeWidth={0.8}
                    />
                  );
                })}

                {/* VSWR = 2 circle (|Gamma| = 1/3) */}
                <circle cx={0} cy={0} r={96 / 3} fill="none" stroke="var(--c-approx)" strokeWidth={1.3} strokeDasharray="4 3" />

                {/* Sweep trajectory */}
                {smithSegments.invalidRuns.map((pts, i) => (
                  <polyline key={`inv-${i}`} points={pts} fill="none" stroke="var(--c-warn)" strokeWidth={1.6} strokeDasharray="3 3" opacity={0.7} />
                ))}
                {smithSegments.validRuns.map((pts, i) => (
                  <polyline key={`val-${i}`} points={pts} fill="none" stroke="var(--c-beam)" strokeWidth={2.2} />
                ))}
              </g>

              {/* Current impedance point */}
              {Number.isFinite(curZ.g.re) && Number.isFinite(curZ.g.im) && (
                <circle
                  cx={curZ.g.re * 96}
                  cy={-curZ.g.im * 96}
                  r={5.5}
                  fill={curZ.modelValid ? 'var(--c-current)' : 'var(--c-warn)'}
                  stroke="var(--c-panel)"
                  strokeWidth={1.8}
                />
              )}

              <text x={-105} y={-2} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">0</text>
              <text x={98} y={-2} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">∞</text>
              <text x={-14} y={-100} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">+jX (感性)</text>
              <text x={-14} y={107} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">−jX (容性)</text>
            </svg>
            <div style={{ fontSize: 10.5, fontFamily: 'var(--f-mono)', color: 'var(--c-ink3)' }}>
              {sweepMode === 'freq' ? '轨迹：固定尺寸扫频 (L/λ 与 a/λ 同步缩放)' : `轨迹：长度扫描 ${lMin.toFixed(1)}–${lMax.toFixed(1)}λ`}
            </div>
          </div>

          {/* Right: R_in & X_in curves with amber invalid zone */}
          <div
            style={{
              background: 'var(--c-panel)',
              border: '1px solid var(--c-rule)',
              borderRadius: 8,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', display: 'flex', justifyContent: 'space-between' }}>
              <span><b style={{ color: 'var(--c-beam)' }}>R_in</b> 与 <b style={{ color: 'var(--c-current)' }}>X_in</b> 曲线 (Ω)</span>
              <span>X=0 即谐振点</span>
            </div>
            <svg width="100%" height={206} viewBox="0 0 292 206">
              <defs>
                <pattern id="s3-invalid-hatch" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
                  <line x1="0" y1="0" x2="0" y2="6" stroke="var(--c-warn)" strokeWidth="2" opacity="0.45" />
                </pattern>
              </defs>

              {/* Amber hatched invalid zone around L = 1.0λ (0.92..1.08λ) when visible */}
              {lMax >= 0.92 && (
                <g>
                  <rect
                    x={rxPlot.mapX(Math.max(lMin, 0.92))}
                    y={rxPlot.yTop}
                    width={rxPlot.mapX(Math.min(lMax, 1.08)) - rxPlot.mapX(Math.max(lMin, 0.92))}
                    height={rxPlot.yBot - rxPlot.yTop}
                    fill="url(#s3-invalid-hatch)"
                  />
                  <text
                    x={rxPlot.mapX(1.0)}
                    y={rxPlot.yTop + 12}
                    textAnchor="middle"
                    fontSize={8.5}
                    fill="var(--c-warn)"
                    fontFamily="var(--f-mono)"
                    fontWeight={700}
                  >
                    模型失效带
                  </text>
                </g>
              )}

              {/* Axes */}
              <line x1={rxPlot.x0} y1={rxPlot.yTop} x2={rxPlot.x0} y2={rxPlot.yBot} stroke="var(--c-rule2)" />
              <line x1={rxPlot.x0} y1={rxPlot.yZero} x2={rxPlot.x1} y2={rxPlot.yZero} stroke="var(--c-ink3)" strokeDasharray="3 2" />
              <text x={28} y={rxPlot.yZero + 3} textAnchor="end" fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">0</text>
              <text x={28} y={rxPlot.yTop + 8} textAnchor="end" fontSize={8} fill="var(--c-ink3)" fontFamily="var(--f-mono)">+{Math.round(rxPlot.rScale)}</text>
              <text x={28} y={rxPlot.yBot} textAnchor="end" fontSize={8} fill="var(--c-ink3)" fontFamily="var(--f-mono)">−{Math.round(rxPlot.xScale * 0.65)}</text>

              {/* X-axis ticks */}
              {(extendedRange ? [0.3, 0.5, 0.75, 1.0, 1.25, 1.5] : [0.3, 0.4, 0.48, 0.5, 0.6, 0.7]).map((tick) => {
                const tx = rxPlot.mapX(tick);
                return (
                  <g key={tick}>
                    <line x1={tx} y1={rxPlot.yTop} x2={tx} y2={rxPlot.yBot} stroke="var(--c-rule)" strokeDasharray="2 2" />
                    <text x={tx} y={194} textAnchor="middle" fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{tick}</text>
                  </g>
                );
              })}

              {/* Resonant length marker */}
              <line
                x1={rxPlot.mapX(resInfo.lRes)}
                y1={rxPlot.yTop}
                x2={rxPlot.mapX(resInfo.lRes)}
                y2={rxPlot.yBot}
                stroke="var(--c-approx)"
                strokeDasharray="3 2"
                strokeWidth={1.1}
              />

              {/* R_in and X_in curves */}
              {rxPlot.rRuns.map((pts, i) => (
                <polyline key={`r-${i}`} points={pts} fill="none" stroke="var(--c-beam)" strokeWidth={2} />
              ))}
              {rxPlot.xRuns.map((pts, i) => (
                <polyline key={`x-${i}`} points={pts} fill="none" stroke="var(--c-current)" strokeWidth={2} />
              ))}

              {/* Current L cursor */}
              {L >= lMin && L <= lMax && (
                <line
                  x1={rxPlot.mapX(L)}
                  y1={rxPlot.yTop}
                  x2={rxPlot.mapX(L)}
                  y2={rxPlot.yBot}
                  stroke={curZ.modelValid ? 'var(--c-geom)' : 'var(--c-warn)'}
                  strokeWidth={1.6}
                />
              )}
            </svg>
            <div style={{ fontSize: 10.5, fontFamily: 'var(--f-mono)', color: 'var(--c-ink3)', display: 'flex', justifyContent: 'space-between' }}>
              <span>横轴 L / λ</span>
              <span>虚竖线 = L_res ({resInfo.lRes.toFixed(4)}λ)</span>
            </div>
          </div>
        </div>

        {/* Sliders & switches */}
        <div className="ctrls" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
          <label className="sl" data-tok="geom">
            <span className="lb">
              <span>振子全长 L / λ</span>
              <b className="num">{L.toFixed(4)} λ</b>
            </span>
            <input
              type="range"
              min={lMin}
              max={lMax}
              step={0.0005}
              value={Math.max(lMin, Math.min(lMax, L))}
              onChange={(e) => onChange({ L: parseFloat(e.target.value) })}
            />
          </label>

          <label className="sl" data-tok="beam">
            <span className="lb">
              <span>导线半径 a / λ（对数）</span>
              <b className="num">{aLambda.toExponential(2)} λ</b>
            </span>
            <input
              type="range"
              min={-5}
              max={-2}
              step={0.02}
              value={logA}
              onChange={(e) => onChange({ aLambda: Math.pow(10, parseFloat(e.target.value)) })}
            />
          </label>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <div className="seg" role="group" aria-label="特征阻抗 Z0">
              {([50, 75, 300] as const).map((z) => (
                <button key={z} type="button" aria-pressed={z0 === z} onClick={() => onChange({ z0: z })}>
                  {z} Ω
                </button>
              ))}
            </div>
            <button
              type="button"
              className={`ibtn sm${folded ? ' pri' : ''}`}
              onClick={() => onChange({ folded: !folded, ...(folded ? {} : { z0: 300 }) })}
            >
              折合 ×4
            </button>
            <button
              type="button"
              className={`ibtn sm${monopole ? ' pri' : ''}`}
              onClick={() => onChange({ monopole: !monopole })}
            >
              单极 ÷2
            </button>
            <div className="seg" role="group" aria-label="扫描方式">
              <button type="button" aria-pressed={sweepMode === 'length'} onClick={() => onChange({ sweepMode: 'length' })}>扫长度</button>
              <button type="button" aria-pressed={sweepMode === 'freq'} onClick={() => onChange({ sweepMode: 'freq' })}>固定尺寸扫频</button>
            </div>
          </div>
        </div>

        {/* Readout cards with Iron Rule #1 amber guard */}
        <div className="readouts">
          <div
            className="ro"
            style={
              !curZ.modelValid
                ? { borderColor: 'var(--c-warn)', background: 'color-mix(in srgb, var(--c-warn) 14%, var(--c-panel))' }
                : undefined
            }
          >
            <div className="k" style={!curZ.modelValid ? { color: 'var(--c-warn)', fontWeight: 700 } : undefined}>
              {curZ.modelValid ? '输入阻抗 Z_in' : '⚠ 模型在此不可信 (Z_in)'}
            </div>
            <div className="v num" style={!curZ.modelValid ? { color: 'var(--c-warn)' } : undefined}>
              {curZ.modelValid
                ? `${curZ.rin.toFixed(2)} ${curZ.xin >= 0 ? '+' : '−'} j${Math.abs(curZ.xin).toFixed(2)} Ω`
                : '接近电流节点 · 失真'}
            </div>
          </div>

          <div className="ro">
            <div className="k">谐振全长 L_res · 缩短率</div>
            <div className="v num">
              {monopole ? `${(resInfo.lRes / 2).toFixed(4)}λ (高)` : `${resInfo.lRes.toFixed(4)}λ`}{' '}
              <small>(−{resInfo.shorteningPct.toFixed(1)}%)</small>
            </div>
          </div>

          <div className="ro">
            <div className="k">谐振电阻 R_res</div>
            <div className="v num">{(resInfo.rRes * scaleFactor).toFixed(2)} Ω</div>
          </div>

          <div
            className="ro"
            style={
              !curZ.modelValid
                ? { borderColor: 'var(--c-warn)', background: 'color-mix(in srgb, var(--c-warn) 14%, var(--c-panel))' }
                : undefined
            }
          >
            <div className="k">VSWR (对 {z0} Ω) · S₁₁</div>
            <div className="v num">
              {curZ.modelValid
                ? `${Number.isFinite(curZ.g.vswr) && curZ.g.vswr < 99 ? curZ.g.vswr.toFixed(2) : '>99'} · ${curZ.g.s11Db.toFixed(1)} dB`
                : '不可信'}
            </div>
          </div>

          <div className="ro">
            <div className="k">VSWR≤2 带宽 (基准 / 对 {z0}Ω)</div>
            <div className="v num">
              {bwInfo.fbwPct.toFixed(2)}% <small>/ {bwZ0Info.fbwPct > 0 ? `${bwZ0Info.fbwPct.toFixed(2)}%` : '失配'}</small>
            </div>
          </div>

          <div className="ro">
            <div className="k">工程剪线速算</div>
            <div className="v num">
              {monopole ? `h ≈ ${(resInfo.lengthCoeffM / 2).toFixed(1)} / f(MHz) m` : `L ≈ ${resInfo.lengthCoeffM.toFixed(1)} / f(MHz) m`}
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
