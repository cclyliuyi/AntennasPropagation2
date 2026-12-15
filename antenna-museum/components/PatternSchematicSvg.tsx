import React, { useMemo } from 'react';
import type { AntennaSpecimen } from '../data/catalog';
import { sample3DRadiationMesh, samplePolarPattern } from '../utils/physics';

interface PatternSchematicSvgProps {
  specimen: AntennaSpecimen;
  mode?: 'overlay' | 'standalone';
}

function buildPolarPath(
  samples: Array<{ angleDeg: number; normGain: number }>,
  cx: number,
  cy: number,
  radius: number,
  rotateDeg: number
): string {
  if (samples.length === 0) return '';
  const cmds: string[] = [];
  for (let i = 0; i < samples.length; i++) {
    const rad = ((samples[i].angleDeg + rotateDeg) * Math.PI) / 180;
    const r = samples[i].normGain * radius;
    const x = cx + r * Math.cos(rad);
    const y = cy - r * Math.sin(rad);
    cmds.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`);
  }
  cmds.push('Z');
  return cmds.join(' ');
}

function renderPolBadge(type: AntennaSpecimen['schematic']['polarizationType']) {
  switch (type) {
    case 'linear_v':
      return (
        <g transform="translate(332, 18)">
          <line x1="0" y1="-7" x2="0" y2="7" stroke="#0E5A6D" strokeWidth="1.7" />
          <polyline points="-3,-4 0,-8 3,-4" fill="none" stroke="#0E5A6D" strokeWidth="1.4" />
          <polyline points="-3,4 0,8 3,4" fill="none" stroke="#0E5A6D" strokeWidth="1.4" />
          <text x="10" y="3.5" fontSize="9" fill="#0F172A" fontWeight="600" fontFamily="ui-monospace, monospace">
            V-Pol
          </text>
        </g>
      );
    case 'linear_h':
      return (
        <g transform="translate(324, 18)">
          <line x1="-8" y1="0" x2="8" y2="0" stroke="#0E5A6D" strokeWidth="1.7" />
          <polyline points="-5,-3 -9,0 -5,3" fill="none" stroke="#0E5A6D" strokeWidth="1.4" />
          <polyline points="5,-3 9,0 5,3" fill="none" stroke="#0E5A6D" strokeWidth="1.4" />
          <text x="13" y="3.5" fontSize="9" fill="#0F172A" fontWeight="600" fontFamily="ui-monospace, monospace">
            Linear E
          </text>
        </g>
      );
    case 'dual_linear':
      return (
        <g transform="translate(322, 18)">
          <line x1="-6" y1="-6" x2="6" y2="6" stroke="#0E5A6D" strokeWidth="1.6" />
          <line x1="-6" y1="6" x2="6" y2="-6" stroke="#B45309" strokeWidth="1.6" />
          <text x="11" y="3.5" fontSize="9" fill="#0F172A" fontWeight="600" fontFamily="ui-monospace, monospace">
            Dual Pol
          </text>
        </g>
      );
    case 'circular':
      return (
        <g transform="translate(322, 18)">
          <path d="M 6 0 A 6 6 0 1 1 0 -6" fill="none" stroke="#0E5A6D" strokeWidth="1.6" />
          <polyline points="-2.5,-8 1,-6 -1.5,-3.5" fill="none" stroke="#0E5A6D" strokeWidth="1.4" />
          <text x="11" y="3.5" fontSize="9" fill="#0F172A" fontWeight="600" fontFamily="ui-monospace, monospace">
            RHCP/CP
          </text>
        </g>
      );
    case 'reconfigurable':
      return (
        <g transform="translate(322, 18)">
          <rect x="-6" y="-6" width="12" height="12" fill="none" stroke="#0E5A6D" strokeWidth="1.4" strokeDasharray="2 1.5" />
          <circle cx="0" cy="0" r="2.3" fill="#B45309" />
          <text x="11" y="3.5" fontSize="9" fill="#0F172A" fontWeight="600" fontFamily="ui-monospace, monospace">
            Δφ Prog.
          </text>
        </g>
      );
  }
}

export const PatternSchematicSvg: React.FC<PatternSchematicSvgProps> = ({
  specimen,
  mode = 'overlay',
}) => {
  const isOverlay = mode === 'overlay';
  const cx = isOverlay ? specimen.schematic.phaseCenter.x : 200;
  const cy = isOverlay ? specimen.schematic.phaseCenter.y : 154;
  const radius = isOverlay ? specimen.schematic.patternRadius : 88;
  const rotateDeg = isOverlay ? specimen.schematic.boresightAngleDeg : 0;
  const tiltDeg = isOverlay ? (specimen.schematic.boresightTiltDeg ?? 20) : 22;
  const rollDeg = isOverlay ? (specimen.schematic.rollDeg ?? 0) : 0;

  const gradId = `lobe-grad-${specimen.id}-${mode}`;

  // True 3D translucent volumetric surface mesh for overlay mode
  const mesh3D = useMemo(() => {
    if (!isOverlay) return null;
    return sample3DRadiationMesh(specimen.schematic.kind, {
      cx,
      cy,
      radius,
      boresightAngleDeg: rotateDeg,
      boresightTiltDeg: tiltDeg,
      rollDeg,
      secondaryScanDeg: specimen.schematic.secondaryScanDeg,
      isOverlay: true,
    });
  }, [
    isOverlay,
    specimen.schematic.kind,
    specimen.schematic.secondaryScanDeg,
    cx,
    cy,
    radius,
    rotateDeg,
    tiltDeg,
    rollDeg,
  ]);

  // Crisp 2D polar cuts for standalone side-by-side modal reference chart
  const polar2D = useMemo(() => {
    if (isOverlay) return null;
    const eSamples = samplePolarPattern(specimen.schematic.kind, 'E', 360, 0);
    const hSamples = samplePolarPattern(specimen.schematic.kind, 'H', 360, 0);
    const ePath = buildPolarPath(eSamples, cx, cy, radius, 0);
    const hPath = buildPolarPath(hSamples, cx, cy, radius, 0);
    let scanPath: string | null = null;
    if (specimen.schematic.secondaryScanDeg !== undefined) {
      const scanSamples = samplePolarPattern(
        specimen.schematic.kind,
        'E',
        360,
        specimen.schematic.secondaryScanDeg
      );
      scanPath = buildPolarPath(scanSamples, cx, cy, radius, 0);
    }
    return { ePath, hPath, scanPath };
  }, [isOverlay, specimen.schematic.kind, specimen.schematic.secondaryScanDeg, cx, cy, radius]);

  const isCosecant = specimen.schematic.kind === 'cosecant_reflector';
  const isSectoral = specimen.schematic.kind === 'sectoral_horn';
  const isFanBeam =
    specimen.schematic.kind === 'slotted_waveguide' ||
    specimen.schematic.kind === 'siw_slotted_array' ||
    specimen.schematic.kind === 'radar_77g' ||
    specimen.schematic.kind === 'sar_deployable' ||
    specimen.schematic.kind === 'othr_rx_array' ||
    specimen.schematic.kind === 'awacs_slotted_beam' ||
    specimen.schematic.kind === 'mmwave_aip_module';
  const showFanAxes = isFanBeam || isCosecant || isSectoral;

  const primaryLegend = isCosecant
    ? '俯仰面 csc²θ 赋形'
    : isSectoral
      ? 'E 面宽扇面切面'
      : isFanBeam
        ? '窄波束切面（沿阵轴）'
        : 'E 面主切面';
  const secondaryLegend = isCosecant
    ? '方位窄波束切面'
    : isSectoral
      ? 'H 面窄波束切面'
      : isFanBeam
        ? '宽扇面切面'
        : 'H 面正交切面';
  const legendOffset2 = isCosecant ? 112 : isSectoral ? 104 : isFanBeam ? 122 : 84;
  const legendOffset3 = isCosecant ? 198 : isSectoral ? 190 : isFanBeam ? 204 : 176;

  return (
    <svg
      viewBox="0 0 400 300"
      className={`h-full w-full select-none ${isOverlay ? 'bg-transparent' : 'bg-white'}`}
      role="img"
      aria-label={`${specimen.nameZh}三维半透明辐射方向图与相位中心方案图`}
    >
      <defs>
        <radialGradient id={gradId} cx={cx} cy={cy} r={radius} gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0284C7" stopOpacity="0.34" />
          <stop offset="65%" stopColor="#0E5A6D" stopOpacity="0.20" />
          <stop offset="100%" stopColor="#0E5A6D" stopOpacity="0.10" />
        </radialGradient>
      </defs>

      {!isOverlay && <rect x="0" y="0" width="400" height="300" fill="#FFFFFF" />}

      {/* Subtle reference rings centered strictly on the antenna physical phase center */}
      <g opacity={isOverlay ? 0.42 : 0.9}>
        {[1.0, 0.65].map((ratio, idx) => (
          <circle
            key={ratio}
            cx={cx}
            cy={cy}
            r={radius * ratio}
            fill="none"
            stroke={idx === 0 ? '#94A3B8' : '#CBD5E1'}
            strokeWidth={idx === 0 ? '0.8' : '0.65'}
            strokeDasharray={idx === 1 ? '3 3' : undefined}
          />
        ))}
        {!isOverlay &&
          [0, 45, 90, 135].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const dx = radius * Math.cos(rad);
            const dy = radius * Math.sin(rad);
            return (
              <line
                key={deg}
                x1={cx - dx}
                y1={cy + dy}
                x2={cx + dx}
                y2={cy - dy}
                stroke={deg === 0 || deg === 90 ? '#94A3B8' : '#E2E8F0'}
                strokeWidth={deg === 0 || deg === 90 ? '0.8' : '0.6'}
                strokeDasharray={deg === 0 || deg === 90 ? undefined : '2 3'}
              />
            );
          })}
      </g>

      {/* Optional incident wave ray for RIS */}
      {specimen.schematic.incidentAngleDeg !== undefined && (() => {
        const rad = ((specimen.schematic.incidentAngleDeg + rotateDeg) * Math.PI) / 180;
        const rayLen = Math.min(radius + 10, 108);
        const xStart = Math.max(24, Math.min(378, cx + rayLen * Math.cos(rad)));
        const yStart = Math.max(46, Math.min(246, cy - rayLen * Math.sin(rad)));
        const xEnd = cx + 14 * Math.cos(rad);
        const yEnd = cy - 14 * Math.sin(rad);
        const dx = xEnd - xStart;
        const dy = yEnd - yStart;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;
        const ax1 = xEnd - ux * 7 + uy * 3.5;
        const ay1 = yEnd - uy * 7 - ux * 3.5;
        const ax2 = xEnd - ux * 7 - uy * 3.5;
        const ay2 = yEnd - uy * 7 + ux * 3.5;
        const labelX = Math.max(16, Math.min(340, xStart - 16));
        const labelY = Math.max(50, Math.min(246, yStart + 14));
        return (
          <g>
            <line
              x1={xStart}
              y1={yStart}
              x2={xEnd}
              y2={yEnd}
              stroke="#334155"
              strokeWidth="1.6"
              strokeDasharray="4 3"
            />
            <polyline
              points={`${ax1.toFixed(1)},${ay1.toFixed(1)} ${xEnd.toFixed(1)},${yEnd.toFixed(1)} ${ax2.toFixed(1)},${ay2.toFixed(1)}`}
              fill="none"
              stroke="#334155"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <text
              x={labelX}
              y={labelY}
              fontSize="9"
              fill="#1E293B"
              stroke="#FFFFFF"
              strokeWidth="3"
              paintOrder="stroke"
              fontWeight="700"
              fontFamily="ui-monospace, monospace"
            >
              入射波 θᵢ
            </text>
          </g>
        );
      })()}

      {/* MODE A: True 3D Translucent Volumetric Radiation Shell anchored at real physical phase center */}
      {isOverlay && mesh3D && (
        <g>
          {/* Subtle 3D local boresight & orthogonal plane guide axes */}
          <line
            x1={cx}
            y1={cy}
            x2={mesh3D.boresightTip.x}
            y2={mesh3D.boresightTip.y}
            stroke="#0E5A6D"
            strokeWidth="1.0"
            strokeDasharray="3.5 2.5"
            opacity="0.72"
          />
          {showFanAxes && (
            <>
              <line
                x1={cx - (mesh3D.uAxisTip.x - cx)}
                y1={cy - (mesh3D.uAxisTip.y - cy)}
                x2={mesh3D.uAxisTip.x}
                y2={mesh3D.uAxisTip.y}
                stroke="#0E5A6D"
                strokeWidth="0.8"
                strokeDasharray="2 2.5"
                opacity="0.55"
              />
              <line
                x1={cx - (mesh3D.vAxisTip.x - cx)}
                y1={cy - (mesh3D.vAxisTip.y - cy)}
                x2={mesh3D.vAxisTip.x}
                y2={mesh3D.vAxisTip.y}
                stroke="#B45309"
                strokeWidth="0.85"
                strokeDasharray="2.5 2.5"
                opacity="0.65"
              />
            </>
          )}

          {/* Painter-sorted 3D translucent volumetric surface quads (hardware remains clearly visible underneath!) */}
          <g>
            {mesh3D.quads.map((q, idx) => (
              <polygon
                key={idx}
                points={q.points}
                fill={q.fill}
                fillOpacity={q.fillOpacity}
                stroke={q.stroke}
                strokeWidth="0.32"
                strokeOpacity={q.strokeOpacity}
                strokeLinejoin="round"
              />
            ))}
          </g>

          {/* 3D latitude & longitude structural ribs for crisp stereoscopic depth cues */}
          <g fill="none" stroke="#0E5A6D" strokeLinecap="round" strokeLinejoin="round">
            {mesh3D.latCurves.map((c, idx) => (
              <path
                key={`lat-${idx}`}
                d={c.d}
                strokeWidth="0.65"
                strokeOpacity={c.avgZ >= 0 ? '0.34' : '0.16'}
              />
            ))}
            {mesh3D.lonCurves.map((c, idx) => (
              <path
                key={`lon-${idx}`}
                d={c.d}
                strokeWidth="0.6"
                strokeOpacity={c.avgZ >= 0 ? '0.28' : '0.13'}
              />
            ))}
          </g>

          {/* Optional secondary steered/multi-feed 3D wireframe beam */}
          {mesh3D.secondaryWireCurves.length > 0 && (
            <g fill="none" stroke="#0284C7" strokeDasharray="3 2.5" strokeLinejoin="round">
              {mesh3D.secondaryWireCurves.map((d, idx) => (
                <path
                  key={`scan-${idx}`}
                  d={d}
                  strokeWidth={idx === mesh3D.secondaryWireCurves.length - 1 ? '1.35' : '0.65'}
                  strokeOpacity={idx === mesh3D.secondaryWireCurves.length - 1 ? '0.82' : '0.36'}
                />
              ))}
            </g>
          )}

          {/* Highlighted H-plane orthogonal 3D cut (dashed amber) */}
          <path
            d={mesh3D.hCutPath}
            fill="none"
            stroke="#B45309"
            strokeWidth="1.55"
            strokeDasharray="4 2.8"
            strokeLinejoin="round"
            opacity="0.9"
          />

          {/* Highlighted E-plane primary 3D cut (solid cobalt with subtle white halo) */}
          <path
            d={mesh3D.eCutPath}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeOpacity="0.55"
            strokeLinejoin="round"
          />
          <path
            d={mesh3D.eCutPath}
            fill="none"
            stroke="#0E5A6D"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* MODE B: Crisp 2D polar principal cuts for standalone modal reference plate */}
      {!isOverlay && polar2D && (
        <g>
          <path
            d={polar2D.hPath}
            fill="#D97706"
            fillOpacity="0.08"
            stroke="#B45309"
            strokeWidth="1.5"
            strokeDasharray="4.5 3"
            strokeLinejoin="round"
          />
          {polar2D.scanPath && (
            <path
              d={polar2D.scanPath}
              fill="#0284C7"
              fillOpacity="0.10"
              stroke="#0E5A6D"
              strokeWidth="1.4"
              strokeDasharray="3.5 2.5"
              strokeLinejoin="round"
            />
          )}
          <path
            d={polar2D.ePath}
            fill={`url(#${gradId})`}
            stroke="#0E5A6D"
            strokeWidth="2.0"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Exact Physical Phase Center Marker (⊕) pinned right onto the antenna */}
      <g>
        <circle cx={cx} cy={cy} r="7.2" fill="none" stroke="#DC2626" strokeWidth="1.1" strokeOpacity="0.65" />
        <line x1={cx - 9.5} y1={cy} x2={cx + 9.5} y2={cy} stroke="#DC2626" strokeWidth="1.1" strokeOpacity="0.85" />
        <line x1={cx} y1={cy - 9.5} x2={cx} y2={cy + 9.5} stroke="#DC2626" strokeWidth="1.1" strokeOpacity="0.85" />
        <circle cx={cx} cy={cy} r="3.2" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1.4" />
      </g>

      {/* Top translucent frosted HUD bar */}
      <rect
        x="0"
        y="0"
        width="400"
        height="34"
        fill="#FFFFFF"
        fillOpacity={isOverlay ? '0.86' : '1'}
      />
      <line x1="0" y1="34" x2="400" y2="34" stroke="#E2E8F0" strokeWidth="0.75" />
      <text
        x="14"
        y="14"
        fontSize="8.5"
        fontWeight="600"
        letterSpacing="0.06em"
        fill="#64748B"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
      >
        {isOverlay ? `3D PHASE-CENTER PATTERN · #${specimen.id}` : `2D PRINCIPAL CUTS · #${specimen.id}`}
      </text>
      <text x="14" y="27.5" fontSize="9.8" fontWeight="600" fill="#0F172A">
        {specimen.schematic.feedTopology}
      </text>
      {renderPolBadge(specimen.schematic.polarizationType)}

      {/* Bottom translucent frosted legend bar */}
      <rect
        x="0"
        y="258"
        width="400"
        height="42"
        fill="#FFFFFF"
        fillOpacity={isOverlay ? '0.88' : '1'}
      />
      <line x1="0" y1="258" x2="400" y2="258" stroke="#E2E8F0" strokeWidth="0.75" />

      <g transform="translate(14, 272)">
        <line x1="0" y1="0" x2="13" y2="0" stroke="#0E5A6D" strokeWidth="2.0" />
        <text x="18" y="3.2" fontSize="9" fill="#0F172A" fontWeight="500">
          {primaryLegend}
        </text>

        <line
          x1={legendOffset2}
          y1="0"
          x2={legendOffset2 + 13}
          y2="0"
          stroke="#B45309"
          strokeWidth="1.6"
          strokeDasharray="3.5 2.5"
        />
        <text x={legendOffset2 + 18} y="3.2" fontSize="9" fill="#475569">
          {secondaryLegend}
        </text>

        <circle cx={legendOffset3} cy="0" r="2.8" fill="#DC2626" />
        <text x={legendOffset3 + 7} y="3.2" fontSize="9" fill="#991B1B" fontWeight="500">
          相位中心
        </text>
      </g>

      <text x="14" y="290" fontSize="9.2" fill="#0E5A6D" fontWeight="500">
        {specimen.schematic.beamNote}
      </text>
    </svg>
  );
};
