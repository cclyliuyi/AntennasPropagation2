import React, { useCallback, useId, useRef } from 'react';
import type { ProfileEvaluation, TerrainControlPoint } from '../../kernel/propGround/profile.ts';
import { MathProse } from '../RichText.tsx';

export interface RayPathItem {
  points: Array<[number, number]>; // [xKmOrM, hM] in data coordinates
  kind: 'direct' | 'reflected' | 'diffracted' | 'refracted';
  label?: string;
  markerPoint?: { x: number; h: number; text?: string };
}

interface RaySceneProps {
  rays: RayPathItem[];
  toScreen: (x: number, h: number) => [number, number];
}

/**
 * Reusable cross-chapter <RayScene> component (Ch 9 -> Ch 10 -> Ch 11).
 * Iron Rule #1: Renders strictly kernel-computed ray paths with unified stroke taxonomy:
 * - direct: solid --c-beam
 * - reflected: long dashed --c-beam + circle at reflection point with psi label
 * - diffracted: dotted --c-beam + diamond at diffraction point
 * - refracted: solid --c-efield curve
 */
export function RayScene({ rays, toScreen }: RaySceneProps) {
  return (
    <MathProse>
    <g className="ray-scene">
      {rays.map((ray, idx) => {
        if (ray.points.length < 2) return null;
        const pts = ray.points.map(([x, h]) => toScreen(x, h));
        const d = pts.map(([sx, sy], i) => `${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`).join(' ');
        const stroke = ray.kind === 'reflected' ? 'var(--c-geom)' : ray.kind === 'refracted' ? 'var(--c-efield)' : 'var(--c-beam)';
        const dash =
          ray.kind === 'reflected'
            ? '8 5'
            : ray.kind === 'diffracted'
              ? '2.5 4'
              : undefined;

        const labelPt: [number, number] =
          pts.length === 2
            ? [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2]
            : [(pts[1][0] + pts[2][0]) / 2, (pts[1][1] + pts[2][1]) / 2];
        const marker = ray.markerPoint ? toScreen(ray.markerPoint.x, ray.markerPoint.h) : null;

        return (
          <g key={idx}>
            <path
              d={d}
              fill="none"
              stroke={stroke}
              strokeWidth={ray.kind === 'direct' ? 2 : 1.7}
              strokeDasharray={dash}
              strokeLinecap="round"
            />
            {marker && ray.kind === 'reflected' && (
              <g transform={`translate(${marker[0].toFixed(1)}, ${marker[1].toFixed(1)})`}>
                <circle r="4" fill="var(--c-panel)" stroke={stroke} strokeWidth="1.8" />
                {ray.markerPoint?.text && (
                  <text
                    x="0"
                    y="-10"
                    textAnchor="middle"
                    fontSize="10.5"
                    fontFamily="var(--f-mono)"
                    fill={stroke}
                    fontWeight="600"
                    paintOrder="stroke"
                    stroke="var(--c-panel)"
                    strokeWidth="3.5"
                    strokeLinejoin="round"
                  >
                    {ray.markerPoint.text}
                  </text>
                )}
              </g>
            )}
            {marker && ray.kind === 'diffracted' && (
              <g transform={`translate(${marker[0].toFixed(1)}, ${marker[1].toFixed(1)})`}>
                <polygon points="0,-5 5,0 0,5 -5,0" fill="var(--c-panel)" stroke="var(--c-phase)" strokeWidth="1.6" />
                {ray.markerPoint?.text && (
                  <text
                    x="0"
                    y="-11"
                    textAnchor="middle"
                    fontSize="10.5"
                    fontFamily="var(--f-mono)"
                    fill="var(--c-phase)"
                    fontWeight="600"
                    paintOrder="stroke"
                    stroke="var(--c-panel)"
                    strokeWidth="3.5"
                    strokeLinejoin="round"
                  >
                    {ray.markerPoint.text}
                  </text>
                )}
              </g>
            )}
            {ray.label && (
              <text
                x={labelPt[0]}
                y={labelPt[1] - 9}
                textAnchor="middle"
                fontSize="10.5"
                fontFamily="var(--f-mono)"
                fontWeight="600"
                fill={stroke}
                paintOrder="stroke"
                stroke="var(--c-panel)"
                strokeWidth="3.5"
                strokeLinejoin="round"
              >
                {ray.label}
              </text>
            )}
          </g>
        );
      })}
    </g>
      </MathProse>
  );
}

interface TerrainProfileProps {
  evalData: ProfileEvaluation;
  dKm: number;
  h1M: number;
  h2M: number;
  showBulge?: boolean;
  showHigherZones?: boolean;
  showExactEllipsoid?: boolean;
  criterionFrac?: number;
  onDragH1?: (nextH: number) => void;
  onDragH2?: (nextH: number) => void;
  customPoints?: TerrainControlPoint[];
  onDragPoint?: (index:number, hM:number)=>void;
  heightPx?: number;
}

/**
 * Cross-chapter <TerrainProfile> SVG instrument (Ch 9 -> Ch 10 -> Ch 11).
 * Iron Rule #2:
 *  - Permanent "纵向夸张 ×N" badge & horizontal + vertical scale bars.
 *  - Fresnel ellipsoid drawn point-by-point as h_LoS(x) ± r_1(x) (NEVER a geometric ellipse).
 *  - Clipped red hatched region wherever terrain+bulge intrudes into the 1st Fresnel zone.
 *  - Draggable tower tops via Pointer Events (0.5 m snap, Shift for 0.1 m).
 */
export function TerrainProfile({
  evalData,
  dKm,
  h1M,
  h2M,
  showBulge = true,
  showHigherZones = false,
  showExactEllipsoid = false,
  criterionFrac = 0.6,
  onDragH1,
  onDragH2,
  customPoints, onDragPoint,
  heightPx = 310,
}: TerrainProfileProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const uid = useId().replaceAll(':','');
  const draggingRef = useRef<'h1' | 'h2' | number | null>(null);

  const W = 960;
  const H = heightPx;
  const padL = 54;
  const padR = 54;
  const padT = 32;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  // Dynamic vertical range covering terrain, bulge, towers, and top of Fresnel zone
  const maxTerrain = Math.max(...evalData.effectiveTerrainM);
  const maxTop = Math.max(
    evalData.losM[0],
    evalData.losM[evalData.losM.length - 1],
    ...evalData.losM.map((l, i) => l + evalData.r1M[i] * (showHigherZones ? Math.sqrt(3) : 1.05)),
    maxTerrain + 15,
    80,
  );
  const yMin = Math.min(-6,Math.floor(Math.min(...evalData.losM.map((l,i)=>l-evalData.r1M[i]*(showHigherZones?Math.sqrt(3):1)))/10)*10-2);
  const yMax = Math.ceil(maxTop / 10) * 10 + 10;

  const toScreen = useCallback(
    (xKm: number, hM: number): [number, number] => {
      const sx = padL + (xKm / Math.max(1e-6, dKm)) * plotW;
      const sy = padT + plotH * (1 - (hM - yMin) / Math.max(1e-6, yMax - yMin));
      return [sx, sy];
    },
    [dKm, plotW, plotH, yMin, yMax],
  );

  // Vertical exaggeration factor: (px per m vertical) / (px per m horizontal)
  const pxPerMVert = plotH / (yMax - yMin);
  const pxPerMHoriz = plotW / (dKm * 1000);
  const exaggeration = Math.max(1, Math.round(pxPerMVert / Math.max(1e-9, pxPerMHoriz)));

  // Downsample 2001 points cleanly to ~260 screen points for crisp SVG paths
  const step = Math.max(1, Math.floor(evalData.samples / 260));
  const idxs: number[] = [];
  for (let i = 0; i < evalData.samples; i += step) idxs.push(i);
  if (idxs[idxs.length - 1] !== evalData.samples - 1) idxs.push(evalData.samples - 1);
  if (!idxs.includes(evalData.worst.index)) {idxs.push(evalData.worst.index); idxs.sort((a,b)=>a-b);}

  const buildPolygon = (upper: (i: number) => number, lower: (i: number) => number) => {
    const topPts = idxs.map((i) => toScreen(evalData.xKm[i], upper(i)));
    const botPts = [...idxs].reverse().map((i) => toScreen(evalData.xKm[i], lower(i)));
    const all = [...topPts, ...botPts];
    return all.map(([sx, sy], k) => `${k === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`).join(' ') + ' Z';
  };

  const buildLine = (fn: (i: number) => number) =>
    idxs
      .map((i, k) => {
        const [sx, sy] = toScreen(evalData.xKm[i], fn(i));
        return `${k === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`;
      })
      .join(' ');

  // Terrain polygons: raw ground + Earth bulge band on top
  const rawTerrainPath = buildPolygon((i) => evalData.terrainM[i], () => yMin);
  const effTerrainPath = buildPolygon((i) => evalData.effectiveTerrainM[i], () => yMin);

  // Point-by-point Fresnel Zone 1 polygon & 0.6 r1 core
  const f1Path = buildPolygon((i) => evalData.losM[i] + evalData.r1M[i], (i) => evalData.losM[i] - evalData.r1M[i]);
  const fCoreUpper = buildLine((i) => evalData.losM[i] + criterionFrac * evalData.r1M[i]);
  const fCoreLower = buildLine((i) => evalData.losM[i] - criterionFrac * evalData.r1M[i]);
  const f2Upper = showHigherZones ? buildLine((i) => evalData.losM[i] + Math.SQRT2 * evalData.r1M[i]) : '';
  const f2Lower = showHigherZones ? buildLine((i) => evalData.losM[i] - Math.SQRT2 * evalData.r1M[i]) : '';
  const f3Upper = showHigherZones ? buildLine((i) => evalData.losM[i] + Math.sqrt(3) * evalData.r1M[i]) : '';
  const f3Lower = showHigherZones ? buildLine((i) => evalData.losM[i] - Math.sqrt(3) * evalData.r1M[i]) : '';
  const exactUpper = showExactEllipsoid ? buildLine((i) => evalData.losM[i] + evalData.r1ExactM[i]) : '';
  const exactLower = showExactEllipsoid ? buildLine((i) => evalData.losM[i] - evalData.r1ExactM[i]) : '';

  // Pointer drag for tower tops
  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const sy = ((e.clientY - rect.top) / rect.height) * H;
    const hAbs = yMin + (1 - (sy - padT) / plotH) * (yMax - yMin);
    const snap = e.shiftKey ? 0.1 : 0.5;
    if (typeof draggingRef.current==='number' && onDragPoint) {
      onDragPoint(draggingRef.current, Math.min(70,Math.max(0,Math.round(hAbs))));
    } else if (draggingRef.current === 'h1' && onDragH1) {
      const base = evalData.terrainM[0];
      const clamped = Math.max(0, Math.min(150, Math.round((hAbs - base) / snap) * snap));
      onDragH1(clamped);
    } else if (draggingRef.current === 'h2' && onDragH2) {
      const base = evalData.terrainM[evalData.samples - 1];
      const clamped = Math.max(0, Math.min(150, Math.round((hAbs - base) / snap) * snap));
      onDragH2(clamped);
    }
  };

  const handlePointerUp = () => {
    draggingRef.current = null;
  };

  const [txBaseX, txBaseY] = toScreen(0, evalData.terrainM[0]);
  const [txTopX, txTopY] = toScreen(0, evalData.losM[0]);
  const [rxBaseX, rxBaseY] = toScreen(dKm, evalData.terrainM[evalData.samples - 1]);
  const [rxTopX, rxTopY] = toScreen(dKm, evalData.losM[evalData.samples - 1]);

  const [worstX, worstEffY] = toScreen(evalData.worst.xKm, evalData.worst.effectiveM);
  const [, worstLosY] = toScreen(evalData.worst.xKm, evalData.worst.losM);

  const rays: RayPathItem[] = [
    {
      points: [
        [0, evalData.losM[0]],
        [dKm, evalData.losM[evalData.samples - 1]],
      ],
      kind: 'direct',
    },
  ];
  if (evalData.status === 'blocked') {
    rays.push({
      points: [
        [0, evalData.losM[0]],
        [evalData.worst.xKm, evalData.worst.effectiveM],
        [dKm, evalData.losM[evalData.samples - 1]],
      ],
      kind: 'diffracted',
      markerPoint: {
        x: evalData.worst.xKm,
        h: evalData.worst.effectiveM,
        text: `ν=${evalData.nu.toFixed(2)}`,
      },
    });
  }

  // Scale bar metrics
  const horizBarKm = [5,2,1,0.5,0.2,0.1].find(x=>x*1000*pxPerMHoriz<=68) ?? 0.1;
  const horizBarPx = horizBarKm*1000*pxPerMHoriz;
  const vertBarM = [40,20,10,5,2,1].find(x=>x*pxPerMVert<=24) ?? 1;
  const vertBarPx = vertBarM*pxPerMVert;

  // Y ticks
  const yStep = yMax > 140 ? 40 : 20;
  const yTicks: number[] = [];
  for (let y = 0; y <= yMax; y += yStep) yTicks.push(y);

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      style={{ width: '100%', height: 'auto', display: 'block', userSelect: 'none', touchAction: 'none' }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      role="img"
      aria-label={`地形剖面与第一菲涅耳椭球图（纵向夸张 ×${exaggeration}）`}
    >
      <defs>
        <pattern id={uid+'-intrusion'} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="7" stroke="var(--c-grating)" strokeWidth="2.2" opacity="0.72" />
        </pattern>
        <clipPath id={uid+'-fresnel'}>
          <path d={f1Path} />
        </clipPath>
      </defs>

      {/* Background */}
      <rect x={padL} y={padT} width={plotW} height={plotH} fill="var(--c-paper)" stroke="var(--c-rule)" strokeWidth="1" rx="4" />

      {/* Horizontal grid & Y axis */}
      {yTicks.map((yt) => {
        const [, sy] = toScreen(0, yt);
        if (sy < padT || sy > padT + plotH) return null;
        return (
          <g key={yt}>
            <line x1={padL} y1={sy} x2={padL + plotW} y2={sy} stroke="var(--c-rule)" strokeWidth="0.75" strokeDasharray="3 3" />
            <text x={padL - 8} y={sy + 3.5} textAnchor="end" fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
              {yt} m
            </text>
          </g>
        );
      })}

      {/* X axis ticks */}
      {[0, 0.25, 0.5, 0.75, 1].map((f) => {
        const xVal = f * dKm;
        const [sx] = toScreen(xVal, 0);
        return (
          <g key={f}>
            <line x1={sx} y1={padT + plotH} x2={sx} y2={padT + plotH + 4} stroke="var(--c-ink3)" strokeWidth="1" />
            <text x={sx} y={H - 10} textAnchor="middle" fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
              {xVal < 1 && xVal > 0 ? `${(xVal * 1000).toFixed(0)} m` : `${xVal.toFixed(dKm >= 10 ? 0 : 1)} km`}
            </text>
          </g>
        );
      })}

      {/* 1st Fresnel Ellipsoid (point-by-point) */}
      <path d={f1Path} fill="var(--c-visible)" stroke="var(--c-beam)" strokeWidth="1" strokeOpacity="0.45" />

      {/* 0.6 r1 (or 1.0 r1) Core boundary */}
      <path d={fCoreUpper} fill="none" stroke="var(--c-beam)" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.85" />
      <path d={fCoreLower} fill="none" stroke="var(--c-beam)" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.85" />

      {/* Optional 2nd & 3rd Fresnel zones */}
      {showHigherZones && (
        <g opacity="0.55">
          <path d={f2Upper} fill="none" stroke="var(--c-phase)" strokeWidth="0.9" strokeDasharray="2 3" />
          <path d={f2Lower} fill="none" stroke="var(--c-phase)" strokeWidth="0.9" strokeDasharray="2 3" />
          <path d={f3Upper} fill="none" stroke="var(--c-geom)" strokeWidth="0.8" strokeDasharray="2 4" />
          <path d={f3Lower} fill="none" stroke="var(--c-geom)" strokeWidth="0.8" strokeDasharray="2 4" />
        </g>
      )}

      {/* Optional exact ellipsoid overlay (A2) */}
      {showExactEllipsoid && (
        <g>
          <path d={exactUpper} fill="none" stroke="var(--c-efield)" strokeWidth="1.2" strokeDasharray="6 2" />
          <path d={exactLower} fill="none" stroke="var(--c-efield)" strokeWidth="1.2" strokeDasharray="6 2" />
        </g>
      )}

      {/* Earth Bulge Band (lighter shade on top of raw terrain) */}
      {showBulge && <path d={effTerrainPath} fill="var(--c-medium-2)" fillOpacity="0.48" stroke="var(--c-ink3)" strokeWidth="1" />}

      {/* Raw Terrain Solid Fill */}
      <path d={rawTerrainPath} fill="var(--c-medium-1)" stroke="var(--c-ink2)" strokeWidth="1.2" />

      {/* Intrusion Zone: exact intersection of effective terrain with 1st Fresnel ellipsoid via SVG clipPath */}
      <path
        d={showBulge ? effTerrainPath : rawTerrainPath}
        clipPath={'url(#'+uid+'-fresnel)'}
        fill={'url(#'+uid+'-intrusion)'}
        stroke="var(--c-grating)"
        strokeWidth="1.2"
      />

      {/* Kernel-computed Rays */}
      <RayScene rays={rays} toScreen={toScreen} />

      {/* Worst-point clearance indicator */}
      <g>
        <line
          x1={worstX}
          y1={worstEffY}
          x2={worstX}
          y2={worstLosY}
          stroke={evalData.status === 'clear' ? 'var(--c-ok)' : evalData.status === 'grazing' ? 'var(--c-geom)' : 'var(--c-warn)'}
          strokeWidth="2"
        />
        <circle cx={worstX} cy={worstEffY} r="3.5" fill="var(--c-warn)" />
        <text
          x={worstX + (worstX>W*0.75?-8:8)} textAnchor={worstX>W*0.75?'end':'start'}
          y={(worstEffY + worstLosY) / 2 + 4}
          fontSize="10.5"
          fontFamily="var(--f-mono)"
          fontWeight="600"
          fill={evalData.status === 'clear' ? 'var(--c-ok)' : evalData.status === 'grazing' ? 'var(--c-geom)' : 'var(--c-warn)'}
        >
          h_c={evalData.worst.hcM.toFixed(1)}m ({evalData.worst.ratio.toFixed(2)}r₁)
        </text>
      </g>

      {customPoints?.slice(1,-1).map(({xFrac,hM},idx)=>{
        const [x,y] = toScreen(xFrac*dKm,hM);
        return <circle key={idx} cx={x} cy={y} r={7} stroke="var(--c-panel)" strokeWidth={2} fill="#C05619"
          style={{cursor:'ns-resize'}} onPointerDown={e=>{
            e.currentTarget.setPointerCapture(e.pointerId); draggingRef.current=idx+1;
          }}><title>{(dKm*xFrac).toFixed(2)} km 处原始地形 {hM} m</title></circle>;
      })}
      {/* Left Tower (Draggable) */}
      <g>
        <line x1={txBaseX} y1={txBaseY} x2={txTopX} y2={txTopY} stroke="var(--c-ink)" strokeWidth="2.4" />
        <circle
          cx={txTopX}
          cy={txTopY}
          r={onDragH1 ? 7 : 5}
          fill="var(--c-beam)"
          stroke="var(--c-panel)"
          strokeWidth="2"
          style={{ cursor: onDragH1 ? 'ns-resize' : 'default' }}
          onPointerDown={(e) => {
            if (!onDragH1) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            draggingRef.current = 'h1';
          }}
        />
        <text x={txTopX + 10} y={Math.max(padT + 14, txTopY - 6)} fontSize="11" fontFamily="var(--f-mono)" fill="var(--c-ink)" fontWeight="600">
          Tx {h1M.toFixed(1)}m
        </text>
      </g>

      {/* Right Tower (Draggable) */}
      <g>
        <line x1={rxBaseX} y1={rxBaseY} x2={rxTopX} y2={rxTopY} stroke="var(--c-ink)" strokeWidth="2.4" />
        <circle
          cx={rxTopX}
          cy={rxTopY}
          r={onDragH2 ? 7 : 5}
          fill="var(--c-beam)"
          stroke="var(--c-panel)"
          strokeWidth="2"
          style={{ cursor: onDragH2 ? 'ns-resize' : 'default' }}
          onPointerDown={(e) => {
            if (!onDragH2) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            draggingRef.current = 'h2';
          }}
        />
        <text x={rxTopX - 10} y={Math.max(padT + 14, rxTopY - 6)} textAnchor="end" fontSize="11" fontFamily="var(--f-mono)" fill="var(--c-ink)" fontWeight="600">
          Rx {h2M.toFixed(1)}m
        </text>
      </g>

      {/* Mandatory Permanent Vertical Exaggeration Badge & Dual Scale Bars (Iron Rule #2) */}
      <g transform={`translate(${W/2 - 83}, ${Math.max(1,padT-25)})`}>
        <rect x="0" y="0" width="166" height="44" rx="5" fill="var(--c-panel)" fillOpacity="0.92" stroke="var(--c-rule2)" strokeWidth="1" />
        <text x="8" y="15" fontSize="10.5" fontFamily="var(--f-mono)" fontWeight="600" fill="var(--c-ink)">
          纵向夸张 ×{exaggeration}
        </text>
        {/* Horizontal scale bar */}
        <line x1="8" y1="30" x2={8 + horizBarPx} y2="30" stroke="var(--c-ink2)" strokeWidth="1.5" />
        <text x="8" y="40" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
          水平 {horizBarKm} km
        </text>
        {/* Vertical scale bar */}
        <line x1="102" y1="36" x2="102" y2={36 - vertBarPx} stroke="var(--c-ink2)" strokeWidth="1.5" />
        <text x="108" y="34" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
          竖直 {vertBarM} m
        </text>
      </g>
    </svg>
  );
}
