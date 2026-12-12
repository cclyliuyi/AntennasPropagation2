import { memo, useEffect, useMemo, useState } from 'react';
import {
  ChapmanLayerParams,
  R_EARTH_KM,
  SINGLE_F2_LAYER,
  buildProfileLUT,
  mufMirror,
  mufRayTraced,
  skipDistance,
  skipFlatMirrorKm,
  solveTargetElevations,
  traceRay,
  traceRayFan,
} from '../../kernel/propIono/index.ts';
import { MathProse } from '../RichText.tsx';
import { HardwareSpecimenStrip } from '../HardwareSpecimenStrip.tsx';
import { SANDBOX_HARDWARE } from '../../data/hardwareRealismCatalog.ts';

interface S3RayTraceSandboxProps {
  globalLayers: ChapmanLayerParams[];
  globalChiDeg: number;
  externalPreset?: {
    freqMhz?: number;
    probeElevDeg?: number;
    targetKm?: number;
    showMirrorCompare?: boolean;
    seq?: number;
  } | null;
  onGate2Update?: (status: {
    freqMhz: number;
    probeElevDeg: number;
    probeRangeKm: number;
    probeReturned: boolean;
    hitTarget: boolean;
    passed: boolean;
  }) => void;
}

function projectS3(sKm: number, hKm: number, gamma = 2.0) {
  const sCenter = 1850;
  const theta = (sKm - sCenter) / R_EARTH_KM;
  const rad = R_EARTH_KM + gamma * hKm;
  const xKm = rad * Math.sin(theta);
  const yKm = rad * Math.cos(theta) - R_EARTH_KM;
  const svgX = 480 + (xKm / 2180) * 442;
  const svgY = 264 - (yKm / 1450) * 238;
  return { x: svgX, y: svgY };
}

export const S3RayTraceSandbox = memo(function S3RayTraceSandbox({
  globalLayers,
  globalChiDeg,
  externalPreset,
  onGate2Update,
}: S3RayTraceSandboxProps) {
  const [freqMhz, setFreqMhz] = useState(15.0);
  const [probeElevDeg, setProbeElevDeg] = useState(20);
  const [targetKm, setTargetKm] = useState(2000);
  const [hops, setHops] = useState<1 | 2 | 3>(1);
  const [profileSrc, setProfileSrc] = useState<'singleF2' | 'global'>('singleF2');
  const [showMirrorCompare, setShowMirrorCompare] = useState(false);

  useEffect(() => {
    if (!externalPreset) return;
    if (externalPreset.freqMhz !== undefined) setFreqMhz(externalPreset.freqMhz);
    if (externalPreset.probeElevDeg !== undefined) setProbeElevDeg(externalPreset.probeElevDeg);
    if (externalPreset.targetKm !== undefined) setTargetKm(externalPreset.targetKm);
    if (externalPreset.showMirrorCompare !== undefined) setShowMirrorCompare(externalPreset.showMirrorCompare);
  }, [externalPreset]);

  const activeLayers = profileSrc === 'singleF2' ? SINGLE_F2_LAYER : globalLayers;
  const activeChi = profileSrc === 'singleF2' ? 0 : globalChiDeg;

  const lut = useMemo(
    () => buildProfileLUT(activeLayers, activeChi, 1400, 1.0),
    [activeLayers, activeChi],
  );

  // Real RK4 ray fan (25 rays from 2° to 88°, fast & crisp)
  const fanElevs = useMemo(() => {
    const arr: number[] = [];
    for (let el = 2; el <= 86; el += 3.5) arr.push(el);
    arr.push(90);
    return arr;
  }, []);

  const fanRays = useMemo(
    () =>
      traceRayFan(freqMhz, fanElevs, lut, {
        hops,
        maxPoints: 110,
        hEscapeKm: 650,
        fineStepKm: 0.4,
        coarseStepKm: 3.0,
      }),
    [freqMhz, fanElevs, lut, hops],
  );

  const probeRay = useMemo(
    () =>
      traceRay(freqMhz, probeElevDeg, lut, {
        hops,
        maxPoints: 180,
        hEscapeKm: 650,
        fineStepKm: 0.25,
        coarseStepKm: 2.0,
      }),
    [freqMhz, probeElevDeg, lut, hops],
  );

  const skipInfo = useMemo(() => skipDistance(freqMhz, lut, true), [freqMhz, lut]);
  const targetSol = useMemo(
    () => solveTargetElevations(freqMhz, targetKm, lut, skipInfo),
    [freqMhz, targetKm, lut, skipInfo],
  );

  const rtMuf = useMemo(() => mufRayTraced(targetKm, lut), [targetKm, lut]);
  const mirrorMuf = useMemo(() => mufMirror(lut.foPeakMhz, targetKm, 300), [lut.foPeakMhz, targetKm]);
  const flatSkip = useMemo(() => skipFlatMirrorKm(freqMhz, lut.foPeakMhz, 300), [freqMhz, lut.foPeakMhz]);

  // Notify Gate G2 whenever probe ray updates
  useEffect(() => {
    if (!onGate2Update) return;
    const hitTarget = probeRay.returned && Math.abs(probeRay.singleHopRangeKm - 2000) <= 30;
    const passed = hitTarget && freqMhz >= 20.0;
    onGate2Update({
      freqMhz,
      probeElevDeg,
      probeRangeKm: probeRay.singleHopRangeKm,
      probeReturned: probeRay.returned,
      hitTarget,
      passed,
    });
  }, [freqMhz, probeElevDeg, probeRay, onGate2Update]);

  const earthArc = useMemo(() => {
    const pts: string[] = [];
    for (let s = 0; s <= 4000; s += 80) {
      const p = projectS3(s, 0);
      pts.push(`${s === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`);
    }
    const r = projectS3(4000, -180);
    const l = projectS3(0, -180);
    return `${pts.join(' ')} L${r.x.toFixed(1)},346 L${l.x.toFixed(1)},346 Z`;
  }, []);

  const bandArc = (hBot: number, hTop: number) => {
    const top: string[] = [];
    const bot: string[] = [];
    for (let s = 0; s <= 4000; s += 100) {
      const pt = projectS3(s, hTop);
      const pb = projectS3(s, hBot);
      top.push(`${s === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
      bot.unshift(`L${pb.x.toFixed(1)},${pb.y.toFixed(1)}`);
    }
    return `${top.join(' ')} ${bot.join(' ')} Z`;
  };

  // Skip zone hatched strip on ground from s = 0 to min(skipKm, 3850)
  const skipZoneStrip = useMemo(() => {
    if (!skipInfo.hasSkipZone || skipInfo.skipKm <= 10) return '';
    const sEnd = Math.min(3820, skipInfo.skipKm);
    const top: string[] = [];
    const bot: string[] = [];
    for (let s = 0; s <= sEnd; s += Math.max(40, sEnd / 20)) {
      const p1 = projectS3(120 + s, 14);
      const p2 = projectS3(120 + s, -22);
      top.push(`${s === 0 ? 'M' : 'L'}${p1.x.toFixed(1)},${p1.y.toFixed(1)}`);
      bot.unshift(`L${p2.x.toFixed(1)},${p2.y.toFixed(1)}`);
    }
    const p1e = projectS3(120 + sEnd, 14);
    const p2e = projectS3(120 + sEnd, -22);
    top.push(`L${p1e.x.toFixed(1)},${p1e.y.toFixed(1)}`);
    bot.unshift(`L${p2e.x.toFixed(1)},${p2e.y.toFixed(1)}`);
    return `${top.join(' ')} ${bot.join(' ')} Z`;
  }, [skipInfo]);

  // Auxiliary chart 1: Ground Range vs Elevation
  const rangeCurveSvg = useMemo(() => {
    const pts = skipInfo.curve
      .filter((c) => c.returned && c.groundRangeKm <= 4000)
      .map((c) => {
        const x = 36 + (c.elevDeg / 90) * 244;
        const y = 148 - (c.groundRangeKm / 4000) * 124;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      });
    return pts.length > 1 ? `M${pts.join(' L')}` : '';
  }, [skipInfo]);

  // Auxiliary chart 2: Apogee Height vs Elevation
  const apogeeCurveSvg = useMemo(() => {
    const pts = skipInfo.curve
      .filter((c) => c.returned && c.apogeeKm <= 420)
      .map((c) => {
        const x = 36 + (c.elevDeg / 90) * 244;
        const y = 148 - (c.apogeeKm / 420) * 124;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      });
    return pts.length > 1 ? `M${pts.join(' L')}` : '';
  }, [skipInfo]);

  const txPt = projectS3(120, 0);
  const tgtPt = projectS3(120 + Math.min(3800, targetKm), 0);
  const mirrorMidPt = projectS3(120 + Math.min(3800, targetKm) / 2, 300);

  return (
    <MathProse>
    <div className="sbx" id="sandbox-S3">
      <div className="sbx-h">
        <span className="tag-badge">S3 · 电离层球面 RK4 射线追踪仿真实验</span>
        <span className="tag-badge warn">模型剖面 · 纵向夸张 ×2</span>
        <span style={{ flex: 1 }} />
        <div className="seg">
          <button type="button" aria-pressed={profileSrc === 'singleF2'} onClick={() => setProfileSrc('singleF2')}>
            单层 F2 (f_o=8.98)
          </button>
          <button type="button" aria-pressed={profileSrc === 'global'} onClick={() => setProfileSrc('global')}>
            全局昼夜剖面
          </button>
        </div>
      </div>

      <HardwareSpecimenStrip
        specimen={SANDBOX_HARDWARE.S3RayTraceSandbox}
        variant="sandbox"
        liveStatus={`短波工作频点 ${freqMhz.toFixed(1)} MHz · 仰角 ${probeElevDeg.toFixed(1)}° · 目标距离 ${targetKm} km`}
      />

      {/* Primary Control Bar */}
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--c-rule)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
        <label className="sl" data-tok="beam">
          <span className="lb">
            <span>工作频率 f</span>
            <b className="num">{freqMhz.toFixed(2)} MHz</b>
          </span>
          <input type="range" min={4} max={32} step={0.1} value={freqMhz} onChange={(e) => setFreqMhz(parseFloat(e.target.value))} />
        </label>

        <label className="sl" data-tok="geom">
          <span className="lb">
            <span>探针射线仰角 θ_e</span>
            <b className="num">{probeElevDeg.toFixed(1)}°</b>
          </span>
          <input type="range" min={1} max={90} step={0.5} value={probeElevDeg} onChange={(e) => setProbeElevDeg(parseFloat(e.target.value))} />
        </label>

        <label className="sl">
          <span className="lb">
            <span>目标接收距离 d</span>
            <b className="num">{targetKm} km</b>
          </span>
          <input type="range" min={300} max={3400} step={50} value={targetKm} onChange={(e) => setTargetKm(parseInt(e.target.value, 10))} />
        </label>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <div className="seg">
            {([1, 2, 3] as const).map((h) => (
              <button key={h} type="button" aria-pressed={hops === h} onClick={() => setHops(h)}>
                {h} 跳
              </button>
            ))}
          </div>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={showMirrorCompare} onChange={(e) => setShowMirrorCompare(e.target.checked)} />
            <span>叠画镜面模型</span>
          </label>
        </div>
      </div>

      {/* Top 62%: Curved-Earth RK4 Ray Fan */}
      <div style={{ padding: '12px 14px 6px' }}>
        <svg viewBox="0 0 960 342" style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-sunk)', borderRadius: 8, border: '1px solid var(--c-rule)' }} role="img" aria-label="弯曲地球电离层射线追踪扇形图">
          <defs>
            <pattern id="ch11-s3-skip" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="var(--c-warn)" strokeWidth="2.2" strokeOpacity="0.65" />
            </pattern>
            <linearGradient id="ch11-s3-escape" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="var(--c-approx)" stopOpacity="0.85" />
              <stop offset="68%" stopColor="var(--c-approx)" stopOpacity="0.4" />
              <stop offset="100%" stopColor="var(--c-approx)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Ionosphere glowing density band */}
          <path d={bandArc(175, 430)} fill="var(--c-medium-3)" fillOpacity={0.16} />
          <path d={bandArc(250, 350)} fill="var(--c-medium-3)" fillOpacity={0.18} />

          {/* Mirror model comparison overlay (ONLY when explicitly enabled & labeled) */}
          {showMirrorCompare && (
            <g>
              <path
                d={`M${txPt.x.toFixed(1)},${txPt.y.toFixed(1)} L${mirrorMidPt.x.toFixed(1)},${mirrorMidPt.y.toFixed(1)} L${tgtPt.x.toFixed(1)},${tgtPt.y.toFixed(1)}`}
                fill="none"
                stroke="var(--c-phase)"
                strokeWidth={2}
                strokeDasharray="6 4"
              />
              <text x={mirrorMidPt.x} y={mirrorMidPt.y - 8} textAnchor="middle" fontSize={11} fill="var(--c-phase)" fontFamily="var(--f-mono)">
                镜面模型对照 (h′=300 km)
              </text>
            </g>
          )}

          {/* Fan of RK4 rays */}
          {fanRays.map((ray) => {
            const coords = ray.points.map((p) => projectS3(120 + p.sKm, p.hKm));
            if (coords.length < 2) return null;
            const dStr = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
            const land = ray.returned ? coords[coords.length - 1] : null;
            return (
              <g key={`fan-${ray.launchElevDeg}`}>
                <path
                  d={dStr}
                  fill="none"
                  stroke={ray.returned ? 'var(--c-beam)' : 'url(#ch11-s3-escape)'}
                  strokeWidth={ray.returned ? 1.15 : 1.05}
                  strokeOpacity={ray.returned ? 0.55 : 0.72}
                  strokeDasharray={ray.returned ? undefined : '5 4'}
                />
                {land && land.x <= 940 && (
                  <polygon
                    points={`${land.x},${land.y - 4} ${land.x - 3},${land.y + 2} ${land.x + 3},${land.y + 2}`}
                    fill="var(--c-beam)"
                    fillOpacity={0.65}
                  />
                )}
              </g>
            );
          })}

          {/* Highlighted Probe Ray */}
          {(() => {
            const coords = probeRay.points.map((p) => projectS3(120 + p.sKm, p.hKm));
            if (coords.length < 2) return null;
            const dStr = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
            return (
              <path
                d={dStr}
                fill="none"
                stroke={probeRay.returned ? 'var(--c-geom)' : 'var(--c-warn)'}
                strokeWidth={2.8}
                strokeDasharray={probeRay.returned ? undefined : '7 4'}
              />
            );
          })()}

          {/* Curved Earth body */}
          <path d={earthArc} fill="var(--c-panel)" stroke="var(--c-ink2)" strokeWidth={1.6} />

          {/* Skip zone hatched on ground (Visual Redline #5) */}
          {skipZoneStrip && <path d={skipZoneStrip} fill="url(#ch11-s3-skip)" stroke="var(--c-warn)" strokeWidth={1} />}
          {skipInfo.hasSkipZone && Number.isFinite(skipInfo.skipKm) && skipInfo.skipKm < 3700 && (
            (() => {
              const pMid = projectS3(120 + skipInfo.skipKm * 0.5, -35);
              return (
                <text x={pMid.x} y={pMid.y + 12} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--c-warn)">
                  寂静区 ({Math.round(skipInfo.skipKm)} km)
                </text>
              );
            })()
          )}

          {/* Ground distance markers */}
          {[0, 1000, 2000, 3000].map((d) => {
            const p = projectS3(120 + d, 0);
            return (
              <g key={d}>
                <circle cx={p.x} cy={p.y} r={2.5} fill="var(--c-ink2)" />
                <text x={p.x} y={p.y + 18} textAnchor="middle" fontSize={10.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                  {d === 0 ? 'TX' : `${d} km`}
                </text>
              </g>
            );
          })}

          {/* Target Pin */}
          <g transform={`translate(${tgtPt.x.toFixed(1)}, ${tgtPt.y.toFixed(1)})`}>
            <circle cx={0} cy={0} r={5.5} fill={targetSol.reachable ? 'var(--c-ok)' : 'var(--c-warn)'} stroke="var(--c-panel)" strokeWidth={1.8} />
            <text x={0} y={-10} textAnchor="middle" fontSize={11} fontWeight={600} fill={targetSol.reachable ? 'var(--c-ok)' : 'var(--c-warn)'} fontFamily="var(--f-mono)">
              目标 {targetKm} km
            </text>
          </g>

          {/* Peak height label */}
          {(() => {
            const p = projectS3(3560, lut.peakHeightKm);
            return (
              <text x={p.x} y={p.y} textAnchor="end" fontSize={10.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                F2 峰 {lut.peakHeightKm.toFixed(0)} km (f_o={lut.foPeakMhz.toFixed(2)} MHz)
              </text>
            );
          })()}
        </svg>
      </div>

      {/* Bottom 38%: Range-vs-Elevation, Apogee-vs-Elevation, & Mirror vs RK4 Reconciliation */}
      <div className="ch11-s3-bottom" style={{ padding: '8px 14px 14px' }}>
        {/* Chart 1: Range vs Elevation */}
        <div style={{ background: 'var(--c-sunk)', borderRadius: 8, padding: 8, border: '1px solid var(--c-rule)' }}>
          <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--c-ink2)', marginBottom: 4 }}>
            落地距离 d(θ_e) · 低射线 / 高射线
          </div>
          <svg viewBox="0 0 295 168" style={{ width: '100%', height: 'auto' }}>
            <line x1={36} y1={148} x2={280} y2={148} stroke="var(--c-ink3)" />
            <line x1={36} y1={24} x2={36} y2={148} stroke="var(--c-ink3)" />
            {/* Target horizontal line */}
            <line
              x1={36}
              y1={148 - (targetKm / 4000) * 124}
              x2={280}
              y2={148 - (targetKm / 4000) * 124}
              stroke="var(--c-ok)"
              strokeDasharray="4 3"
            />
            {rangeCurveSvg && <path d={rangeCurveSvg} fill="none" stroke="var(--c-beam)" strokeWidth={2.2} />}
            {/* Skip minimum dot */}
            {skipInfo.hasSkipZone && Number.isFinite(skipInfo.skipKm) && (
              <circle
                cx={36 + (skipInfo.skipElevDeg / 90) * 244}
                cy={148 - (Math.min(4000, skipInfo.skipKm) / 4000) * 124}
                r={4.2}
                fill="var(--c-warn)"
              />
            )}
            {/* Probe marker */}
            {probeRay.returned && (
              <circle
                cx={36 + (probeElevDeg / 90) * 244}
                cy={148 - (Math.min(4000, probeRay.singleHopRangeKm) / 4000) * 124}
                r={4.5}
                fill="var(--c-geom)"
                stroke="var(--c-panel)"
                strokeWidth={1.4}
              />
            )}
            <text x={32} y={28} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">4000</text>
            <text x={32} y={88} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">2000</text>
            <text x={158} y={163} textAnchor="middle" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">仰角 θ_e (0°–90°)</text>
          </svg>
        </div>

        {/* Chart 2: Apogee vs Elevation */}
        <div style={{ background: 'var(--c-sunk)', borderRadius: 8, padding: 8, border: '1px solid var(--c-rule)' }}>
          <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--c-ink2)', marginBottom: 4 }}>
            最高反射点 h_apogee(θ_e)
          </div>
          <svg viewBox="0 0 295 168" style={{ width: '100%', height: 'auto' }}>
            <line x1={36} y1={148} x2={280} y2={148} stroke="var(--c-ink3)" />
            <line x1={36} y1={24} x2={36} y2={148} stroke="var(--c-ink3)" />
            <line
              x1={36}
              y1={148 - (lut.peakHeightKm / 420) * 124}
              x2={280}
              y2={148 - (lut.peakHeightKm / 420) * 124}
              stroke="var(--c-warn)"
              strokeDasharray="4 3"
            />
            {apogeeCurveSvg && <path d={apogeeCurveSvg} fill="none" stroke="var(--c-phase)" strokeWidth={2.2} />}
            {probeRay.returned && (
              <circle
                cx={36 + (probeElevDeg / 90) * 244}
                cy={148 - (Math.min(420, probeRay.apogeeKm) / 420) * 124}
                r={4.5}
                fill="var(--c-geom)"
                stroke="var(--c-panel)"
                strokeWidth={1.4}
              />
            )}
            <text x={32} y={28} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">420</text>
            <text x={32} y={88} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">210</text>
            <text x={158} y={163} textAnchor="middle" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">仰角 θ_e (0°–90°)</text>
          </svg>
        </div>

        {/* Reconciliation & Readout Card (Mirror vs RK4 — Iron Rule #1 & #2) */}
        <div style={{ background: 'var(--c-sunk)', borderRadius: 8, padding: 10, border: '1px solid var(--c-rule)', fontSize: 12, display: 'grid', gap: 5 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>核验卡 · RK4 追踪 vs 镜面模型</strong>
            <span className="tag-badge">模型剖面</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>探针（{probeElevDeg.toFixed(1)}°）</span>
            <strong className="num" style={{ color: probeRay.returned ? 'var(--c-geom)' : 'var(--c-warn)' }}>
              {probeRay.returned
                ? `落地 ${probeRay.singleHopRangeKm.toFixed(0)} km · 顶 ${probeRay.apogeeKm.toFixed(0)} km`
                : '穿透太空'}
            </strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>跳距（RK4 / 平地镜面）</span>
            <strong className="num">
              {skipInfo.hasSkipZone
                ? Number.isFinite(skipInfo.skipKm)
                  ? `${skipInfo.skipKm.toFixed(0)} km`
                  : '全穿透'
                : '0 km（无寂静区）'}{' '}
              / {flatSkip.toFixed(0)} km
            </strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>{targetKm} km MUF（RK4 / 镜面）</span>
            <strong className="num">
              <span style={{ color: 'var(--c-beam)' }}>{rtMuf.mufMhz.toFixed(1)}</span> /{' '}
              <span style={{ color: 'var(--c-phase)' }}>{mirrorMuf.mufMhz.toFixed(1)} MHz</span>
            </strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>目标可达（低 / 高射线）</span>
            <strong className="num" style={{ color: targetSol.reachable ? 'var(--c-ok)' : 'var(--c-warn)' }}>
              {targetSol.reachable
                ? `${targetSol.lowRayElevDeg?.toFixed(1) ?? '—'}° / ${targetSol.highRayElevDeg?.toFixed(1) ?? '—'}°`
                : '落入寂静区 / 超出单跳'}
            </strong>
          </div>
          <div style={{ fontSize: 11, color: 'var(--c-ink3)', borderTop: '1px solid var(--c-rule)', paddingTop: 4 }}>
            布格守恒漂移 <span className="num">{probeRay.maxBouguerDrift.toExponential(1)}</span>（&lt; 10⁻⁴）；穿透临界角 <span className="num">{skipInfo.critElevDeg.toFixed(1)}°</span>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
});
