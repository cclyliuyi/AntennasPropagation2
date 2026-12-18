import { memo, useEffect, useMemo, useRef, useState } from 'react';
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
  followRevision?: number;
  externalPreset?: {
    profileMode?: 'singleF2' | 'global';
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
  globalChiDeg, followRevision,
  externalPreset,
  onGate2Update,
}: S3RayTraceSandboxProps) {
  const [freqMhz, setFreqMhz] = useState(15.0);
  const [probeElevDeg, setProbeElevDeg] = useState(20);
  const [targetKm, setTargetKm] = useState(2000);
  const [hops, setHops] = useState<1 | 2 | 3>(1);
  const [profileSrc, setProfileSrc] = useState<'singleF2' | 'global'>('global');
  const [showMirrorCompare, setShowMirrorCompare] = useState(false);

  const [showFan, setShowFan] = useState(false);
  const [compareVertical, setCompareVertical] = useState(false);
  const lastFollow = useRef(followRevision);
  useEffect(() => {
    if (lastFollow.current === followRevision) return;
    lastFollow.current = followRevision;
    setProfileSrc('global');
  }, [followRevision]);

  useEffect(() => {
    if (!externalPreset) return;
    if (externalPreset.profileMode) setProfileSrc(externalPreset.profileMode);
    setHops(1);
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
      showFan ? traceRayFan(freqMhz, fanElevs, lut, {
        hops,
        maxPoints: 110,
        hEscapeKm: 650,
        fineStepKm: 0.4,
        coarseStepKm: 3.0,
      }) : [],
    [freqMhz, fanElevs, lut, hops, showFan],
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

  const verticalRay = useMemo(() => traceRay(freqMhz, 90, lut, {hEscapeKm:650}), [freqMhz, lut]);
  const deltaKm = probeRay.singleHopRangeKm - targetKm;
  const hit = probeRay.returned && Math.abs(deltaKm) <= 30;
  const g2Mode = profileSrc === 'singleF2' && targetKm === 2000 && hops === 1;
  const flatEq = freqMhz * Math.sin(probeElevDeg * Math.PI / 180);
  const turningIndex = R_EARTH_KM * Math.cos(probeElevDeg * Math.PI / 180) / (R_EARTH_KM + probeRay.apogeeKm);
  const skipInfo = useMemo(() => skipDistance(freqMhz, lut, true), [freqMhz, lut]);
  const targetSol = useMemo(() => {
    // The coarse scan starts at 1°. Include the lowest angle the user can select.
    const grazing = traceRay(freqMhz, 0.5, lut, {maxPoints: 8, hEscapeKm:650});
    const solution = solveTargetElevations(freqMhz, targetKm, lut, {
      ...skipInfo, maxSingleHopKm:Math.max(skipInfo.maxSingleHopKm,grazing.groundRangeKm),
    });
    // In a multilayer profile, a jump between layers can look like a root.
    const verify = (angle:number | null) => {
      if (angle === null) return null;
      const ray = traceRay(freqMhz, angle, lut, {maxPoints:8,hEscapeKm:650});
      return ray.returned && Math.abs(ray.singleHopRangeKm-targetKm) <= 30 ? angle : null;
    };
    const lowRayElevDeg = verify(solution.lowRayElevDeg);
    const highRayElevDeg = verify(solution.highRayElevDeg);
    return {lowRayElevDeg,highRayElevDeg,reachable:lowRayElevDeg !== null || highRayElevDeg !== null};
  }, [freqMhz, targetKm, lut, skipInfo]);

  const rtMuf = useMemo(() => mufRayTraced(targetKm, lut), [targetKm, lut]);
  const mirrorMuf = useMemo(() => mufMirror(lut.foPeakMhz, targetKm, 300), [lut.foPeakMhz, targetKm]);
  const flatSkip = useMemo(() => skipFlatMirrorKm(freqMhz, lut.foPeakMhz, 300), [freqMhz, lut.foPeakMhz]);

  // Notify Gate G2 whenever probe ray updates
  useEffect(() => {
    if (!onGate2Update) return;
    const hitTarget = g2Mode && hit;
    const passed = hitTarget && freqMhz >= 20.0;
    onGate2Update({
      freqMhz,
      probeElevDeg,
      probeRangeKm: probeRay.singleHopRangeKm,
      probeReturned: probeRay.returned,
      hitTarget,
      passed,
    });
  }, [freqMhz, probeElevDeg, probeRay, g2Mode, hit, onGate2Update]);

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

  const bands = useMemo(() => {
    const result = [];
    for (let h = 50; h < 650; h += 15) {
      const density = lut.ne[Math.round(h + 7)] ?? 0;
      if (density > 1e9) result.push({h, path:bandArc(h,h+15), alpha:Math.min(0.42, 0.32 * density / 1e12)});
    }
    return result;
  }, [lut]);
  const landPt = projectS3(120 + probeRay.singleHopRangeKm, 0);
  const txPt = projectS3(120, 0);
  const tgtPt = projectS3(120 + Math.min(3800, targetKm), 0);
  const mirrorMidPt = projectS3(120 + Math.min(3800, targetKm) / 2, 300);

  return (
    <MathProse>
    <div className="sbx sw-lab" id="sandbox-S3">
      <div className="sbx-h">
        <span className="tag-badge">S3 · 同一频率，换个仰角还能回来吗？</span>
        <span className="tag-badge warn">球面追踪 · 高度放大</span>
        <span style={{ flex: 1 }} />
        <div className="seg">
          <button type="button" aria-pressed={profileSrc === 'singleF2'} onClick={() => setProfileSrc('singleF2')}>
            单层 F2（8.98 MHz）
          </button>
          <button type="button" aria-pressed={profileSrc === 'global'} onClick={() => setProfileSrc('global')}>
            全局剖面
          </button>
        </div>
      </div>

      <HardwareSpecimenStrip
        specimen={SANDBOX_HARDWARE.S3RayTraceSandbox}
        variant="sandbox"
        liveStatus={`短波工作频点 ${freqMhz.toFixed(1)} MHz · 仰角 ${probeElevDeg.toFixed(1)}° · 目标距离 ${targetKm} km`}
      />

      <div className="sw-actions">
        <strong>先直上，再降低仰角，比较同频射线。</strong>
        <button type="button" aria-pressed={freqMhz === 12 && probeElevDeg === 90}
          onClick={() => { setFreqMhz(12); setProbeElevDeg(90); setCompareVertical(true); }}>12 MHz 直上</button>
        <button type="button" aria-pressed={probeElevDeg === 30} onClick={() => { setProbeElevDeg(30); setCompareVertical(true); }}>只改到 30°</button>
        <button type="button" onClick={() => setProbeElevDeg(90)}>只改到 90°</button>
        <button type="button" onClick={() => { setProfileSrc('singleF2'); setTargetKm(2000); setHops(1); }}>G2 单层 · 2000 km</button>
        <button type="button" onClick={() => {
          setFreqMhz(15); setProbeElevDeg(20); setProfileSrc('global'); setTargetKm(2000);
          setShowMirrorCompare(false); setHops(1); setShowFan(false); setCompareVertical(false);
        }}>复位</button>
      </div>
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
          <input type="range" min={0.5} max={90} step={0.1} value={probeElevDeg} onChange={(e) => setProbeElevDeg(parseFloat(e.target.value))} />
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

      <div className="sw-actions">
        <label><input type="checkbox" checked={compareVertical} onChange={e => setCompareVertical(e.target.checked)} /> 保留同频垂直射线</label>
        <label><input type="checkbox" checked={showFan} onChange={e => setShowFan(e.target.checked)} /> 展开射线扇</label>
        <span>橙色为当前射线，蓝色深浅随电子密度变化。图中标出第一跳。</span>
      </div>
      <div className="sw-strips">
        <div>
          <strong>平地等效频率 {flatEq.toFixed(2)} MHz</strong>
          f sin θₑ 与垂直临频 {lut.foPeakMhz.toFixed(2)} MHz 对照。接近临界时用球面追踪复核。
        </div>
        <div data-issue={!probeRay.returned}>
          <strong>{probeRay.returned ? '在 ' + probeRay.apogeeKm.toFixed(0) + ' km 转向' : '向上穿透'}</strong>
          {probeRay.returned ? (probeElevDeg === 90 ? '垂直入射，转向处 n = 0。' :
            '转向处 n ≈ ' + turningIndex.toFixed(3) + '，射线在这里沿当地水平方向前进。') :
            '没有出现转向点。试着降低仰角，或降低发射频率。'}
        </div>
        <div data-issue={!hit}>
          <strong>{probeRay.returned ? '首跳落在 ' + probeRay.singleHopRangeKm.toFixed(0) + ' km' : '没有地面落点'}</strong>
          {probeRay.returned ? (hit ? '进入目标 ±30 km 范围。' : (deltaKm > 0 ? '越过目标 ' : '离目标还差 ') + Math.abs(deltaKm).toFixed(0) + ' km。') : '只有折返后才能比较落点。'}
          {hops > 1 && probeRay.returned && ' 总计 ' + probeRay.groundRangeKm.toFixed(0) + ' km。'}
        </div>
      </div>
      {/* Top 62%: Curved-Earth RK4 Ray Fan */}
      <div className="sw-frame" tabIndex={0} style={{ padding: '12px 14px 6px' }}>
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
          {bands.map(b => <path key={b.h} d={b.path} fill="var(--c-medium-3)" fillOpacity={b.alpha} />)}
          {compareVertical && probeElevDeg < 90 && (
            <g>
              <path d={verticalRay.points.map((v,i) => {
                const p = projectS3(120,v.hKm);
                return (i ? 'L' : 'M') + p.x + ',' + p.y;
              }).join(' ')} stroke="var(--c-beam)" strokeWidth="2" strokeDasharray="4 3" fill="none"/>
              <text x="22" y="31" fontSize="14" fontWeight="600" fill="var(--c-beam)">{verticalRay.returned ? '直上折返' : '直上穿透'}</text>
            </g>
          )}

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
                stroke="var(--c-geom)"
                strokeWidth={3.4}
                strokeDasharray={probeRay.returned ? undefined : '7 4'}
              />
            );
          })()}

          {/* Curved Earth body */}
          <path d={earthArc} fill="var(--c-panel)" stroke="var(--c-ink2)" strokeWidth={1.6} />

          {/* Skip zone hatched on ground (Visual Redline #5) */}
          {skipZoneStrip && <path d={skipZoneStrip} fill="url(#ch11-s3-skip)" stroke="var(--c-warn)" strokeWidth={1} />}
          {skipInfo.hasSkipZone && Number.isFinite(skipInfo.skipKm) && skipInfo.skipKm > 650 && skipInfo.skipKm < 3700 && (
            (() => {
              const pMid = projectS3(120 + skipInfo.skipKm * 0.5, -65);
              return (
                <text x={pMid.x} y={pMid.y + 12} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--c-warn)">
                  天波首跳盲区 ({Math.round(skipInfo.skipKm)} km)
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
            <circle cx={0} cy={0} r={5.5} fill={hit ? 'var(--c-ok)' : 'var(--c-warn)'} stroke="var(--c-panel)" strokeWidth={1.8} />
            <text x={0} y={-10} textAnchor="middle" fontSize={11} fontWeight={600} fill={hit ? 'var(--c-ok)' : 'var(--c-warn)'} fontFamily="var(--f-mono)">
              目标 {targetKm} km
            </text>
          </g>

          {probeRay.returned && probeRay.singleHopRangeKm < 3880 &&
            <circle cx={landPt.x} cy={landPt.y} r="7.5" fill="none" stroke="var(--c-geom)" strokeWidth="3" />}
          {/* Peak height label */}
          {(() => {
            const p = projectS3(3560, lut.peakHeightKm);
            return (
              <text x={p.x} y={p.y} textAnchor="end" fontSize={10.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                电子密度峰 {lut.peakHeightKm.toFixed(0)} km （临频 {lut.foPeakMhz.toFixed(2)} MHz）
              </text>
            );
          })()}
        </svg>
      </div>

      <div className="sw-result">
        <strong>{g2Mode ? 'G2 单跳挑战 · 试着让 不低于 20 MHz 的射线落在目标附近。' : '单跳能到达 ' + targetKm + ' km 吗？'}</strong>
        {hit ? ' 首跳已进目标范围。改变频率，看看同一仰角是否还能抵达。' :
          targetSol.reachable ? ' 试试下图给出的仰角，把橙色落点移到目标圈。' : ' 当前搜索没有找到单跳解。试试降低频率或改变目标距离。'}
        {hops > 1 && ' 继续展开的射线按相同剖面逐跳重复，图窗外的落点见上方总距离。'}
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
            {skipInfo.hasSkipZone && skipInfo.skipKm <= 4000 && (
              <circle
                cx={36 + (skipInfo.skipElevDeg / 90) * 244}
                cy={148 - (Math.min(4000, skipInfo.skipKm) / 4000) * 124}
                r={4.2}
                fill="var(--c-warn)"
              />
            )}
            {/* Probe marker */}
            {probeRay.returned && probeRay.singleHopRangeKm <= 4000 && (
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
            <text x={158} y={163} textAnchor="middle" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">仰角（0°–90°）</text>
          </svg>
        </div>

        {/* Chart 2: Apogee vs Elevation */}
        <div style={{ background: 'var(--c-sunk)', borderRadius: 8, padding: 8, border: '1px solid var(--c-rule)' }}>
          <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--c-ink2)', marginBottom: 4 }}>
            转向高度（km）随仰角变化
          </div>
          <svg viewBox="0 0 295 168" style={{ width: '100%', height: 'auto' }}>
            <line x1={36} y1={148} x2={280} y2={148} stroke="var(--c-ink3)" />
            <line x1={36} y1={24} x2={36} y2={148} stroke="var(--c-ink3)" />
            <line
              x1={36}
              y1={148 - (Math.min(420, lut.peakHeightKm) / 420) * 124}
              x2={280}
              y2={148 - (Math.min(420, lut.peakHeightKm) / 420) * 124}
              stroke="var(--c-warn)"
              strokeDasharray="4 3"
            />
            {apogeeCurveSvg && <path d={apogeeCurveSvg} fill="none" stroke="var(--c-phase)" strokeWidth={2.2} />}
            {probeRay.returned && probeRay.apogeeKm <= 420 && (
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
            <text x={158} y={163} textAnchor="middle" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">仰角（0°–90°）</text>
          </svg>
        </div>

        {/* Reconciliation & Readout Card (Mirror vs RK4 — Iron Rule #1 & #2) */}
        <div style={{ background: 'var(--c-sunk)', borderRadius: 8, padding: 10, border: '1px solid var(--c-rule)', fontSize: 12, display: 'grid', gap: 5 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>球面射线追踪与镜面估算</strong>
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
              / {lut.foPeakMhz > 0 ? flatSkip.toFixed(0) + ' km' : '无反射层'}
            </strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>{targetKm} km MUF（RK4 / 镜面）</span>
            <strong className="num">
              <span style={{ color: 'var(--c-beam)' }}>{rtMuf.reachable ? rtMuf.mufMhz.toFixed(1) : '—'}</span> /{' '}
              <span style={{ color: 'var(--c-phase)' }}>{mirrorMuf.mufMhz.toFixed(1)} MHz</span>
            </strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>候选仰角（低 / 高）</span>
            <strong className="num" style={{ color: targetSol.reachable ? 'var(--c-ok)' : 'var(--c-warn)' }}>
              {targetSol.reachable
                ? `${targetSol.lowRayElevDeg?.toFixed(1) ?? '—'}° / ${targetSol.highRayElevDeg?.toFixed(1) ?? '—'}°`
                : '未找到单跳解'}
            </strong>
          </div>
          <div style={{ fontSize: 11, color: 'var(--c-ink3)', borderTop: '1px solid var(--c-rule)', paddingTop: 4 }}>
            布格守恒漂移 <span className="num">{probeRay.maxBouguerDrift.toExponential(1)}</span>。{skipInfo.hasSkipZone && Number.isFinite(skipInfo.skipKm) && <>折返仰角上限约 <span className="num">{skipInfo.critElevDeg.toFixed(1)}°</span></>}
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
});
