import { useMemo, useState } from 'react';
import {
  analyzeReflector,
  traceParabolaRays,
  reflectorApertureField,
  reflectorApertureProduct,
  spillEfficiency,
  illumEfficiency,
  optimumFOverD,
  optimumNForFD,
} from '../../kernel/index.ts';
import { EfficiencyChain, EfficiencyRing } from './EfficiencyChain.tsx';
import { MathProse } from '../RichText.tsx';

export interface S4ReflectorState {
  fOverD: number;
  n: number;
  diameterM: number;
  freqGhz: number;
  rayCount: 7 | 15 | 31;
  showPathLengths: boolean;
  rightChartTab: 'fd-curve' | 'n-curve' | 'pattern';
}

interface S4ReflectorBenchProps {
  state: S4ReflectorState;
  onChange: (next: Partial<S4ReflectorState>) => void;
}

export function S4ReflectorBench({ state, onChange }: S4ReflectorBenchProps) {
  const [ringEnabled, setRingEnabled] = useState<Record<string, boolean>>({
    spill: true,
    illum: true,
  });

  const metrics = useMemo(
    () =>
      analyzeReflector(
        state.fOverD,
        state.n,
        state.diameterM,
        state.freqGhz,
        state.rightChartTab === 'pattern',
      ),
    [state.fOverD, state.n, state.diameterM, state.freqGhz, state.rightChartTab],
  );

  const rayTrace = useMemo(
    () => traceParabolaRays(state.fOverD, state.rayCount, 1.0),
    [state.fOverD, state.rayCount],
  );

  const optN = useMemo(() => optimumNForFD(state.fOverD), [state.fOverD]);
  const optFD = useMemo(() => optimumFOverD(state.n), [state.n]);

  // Parabola curve points in (z, x) normalized to Da = 1
  const parabolaPts = useMemo(() => {
    const pts: Array<[number, number]> = [];
    const F = rayTrace.F;
    for (let i = 0; i <= 60; i++) {
      const x = -0.5 + i / 60;
      pts.push([(x * x) / (4 * F), x]);
    }
    return pts;
  }, [rayTrace.F]);

  // Feed polar lobe cos^n(theta') in (z, x) centered at focus (F, 0) pointing toward -z
  const feedLobePath = useMemo(() => {
    const F = rayTrace.F;
    const lobeR = Math.min(0.42, Math.max(0.16, F * 0.55));
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= 72; i++) {
      const alpha = -Math.PI / 2 + (Math.PI * i) / 72;
      const g = Math.pow(Math.max(0, Math.cos(alpha)), state.n);
      const r = lobeR * g;
      pts.push([F - r * Math.cos(alpha), r * Math.sin(alpha)]);
    }
    return pts;
  }, [rayTrace.F, state.n]);

  // Coordinate mapping for Left Ray-Tracing SVG (420 x 350)
  // Physical z runs from -0.05 to zMax = max(F, zRim) + 0.35; x runs from -0.62 to +0.62
  const svgW = 420;
  const svgH = 340;
  const zMaxPhys = Math.max(rayTrace.F, rayTrace.zRim) + 0.36;
  const zMinPhys = -0.08;
  const zSpan = zMaxPhys - zMinPhys;
  const xSpan = 1.32;
  const scale = Math.min((svgW - 44) / zSpan, (svgH - 46) / xSpan);
  const mapZ = (z: number) => 26 + (z - zMinPhys) * scale;
  const mapX = (x: number) => svgH / 2 - x * scale;
  const zWavefront = Math.max(rayTrace.F, rayTrace.zRim) + 0.22;

  // Aperture field Ea(rho) curve (dB)
  const fieldPts = useMemo(() => {
    const pts: Array<{ rho: number; db: number }> = [];
    for (let i = 0; i <= 40; i++) {
      const rho = i / 40;
      const e = reflectorApertureField(rho, state.n, state.fOverD);
      pts.push({ rho, db: 20 * Math.log10(Math.max(1e-4, e)) });
    }
    return pts;
  }, [state.n, state.fOverD]);

  // Right-bottom curve: either eta vs F/D (at current n) or eta vs n (at current F/D)
  const tradeCurve = useMemo(() => {
    const pts: Array<{ x: number; es: number; et: number; prod: number }> = [];
    if (state.rightChartTab === 'fd-curve') {
      for (let i = 0; i <= 50; i++) {
        const fd = 0.2 + (1.0 * i) / 50;
        const es = spillEfficiency(state.n, fd);
        const prod = reflectorApertureProduct(state.n, fd);
        pts.push({ x: fd, es, et: es > 1e-9 ? prod / es : 0, prod });
      }
    } else if (state.rightChartTab === 'n-curve') {
      for (let i = 0; i <= 50; i++) {
        const nv = 0.5 + (14.5 * i) / 50;
        const es = spillEfficiency(nv, state.fOverD);
        const prod = reflectorApertureProduct(nv, state.fOverD);
        pts.push({ x: nv, es, et: es > 1e-9 ? prod / es : 0, prod });
      }
    }
    return pts;
  }, [state.rightChartTab, state.n, state.fOverD]);

  const rings: EfficiencyRing[] = [
    {
      id: 'spill',
      label: '溢漏效率',
      symbol: 'η_s',
      eta: metrics.etaS,
      color: 'var(--c-warn)',
      enabled: ringEnabled.spill,
      note: `有 ${((1 - metrics.etaS) * 100).toFixed(1)}% 能量越过反射面边缘产生溢漏`,
    },
    {
      id: 'illum',
      label: '照射效率',
      symbol: 'η_t',
      eta: metrics.etaT,
      color: 'var(--c-amp)',
      enabled: ringEnabled.illum,
      note: `边缘总照射 ${metrics.edgeTaperDb.toFixed(1)} dB`,
    },
  ];

  // Small plot helper
  const smW = 360;
  const smH = 148;
  const pL = 36;
  const pR = 12;
  const pT = 12;
  const pB = 24;
  const pw = smW - pL - pR;
  const ph = smH - pT - pB;

  return (
    <MathProse>
    <div className="sb" id="sb-S4">
      <div className="sb-head">
        <span className="sb-id">S4</span>
        <span className="sb-title">抛物面反射面工作台：精确几何光学光线追踪 × 溢漏与照射博弈</span>
        <span className="sp" />
        <span className="num" style={{ fontSize: 11, color: 'var(--c-ok)' }}>
          光程核验 Δ={rayTrace.maxPathError.toExponential(1)}F · 平行度 {rayTrace.maxAngleErrorRad.toExponential(1)} rad
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: 12,
          padding: 14,
        }}
      >
        {/* Left 50%: Exact Geometric Optics Ray Tracer */}
        <div
          style={{
            border: '1px solid var(--c-rule)',
            borderRadius: 6,
            background: 'var(--c-paper)',
            padding: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)' }}>
              等光程准直光线追踪（F/Dₐ = {state.fOverD.toFixed(2)}，θ₀ = {metrics.theta0Deg.toFixed(1)}°）
            </span>
            <div className="row" style={{ gap: 6 }}>
              <div className="seg" aria-label="光线数">
                {([7, 15, 31] as const).map((rc) => (
                  <button
                    key={rc}
                    type="button"
                    className={state.rayCount === rc ? 'on' : ''}
                    onClick={() => onChange({ rayCount: rc })}
                  >
                    {rc}条
                  </button>
                ))}
              </div>
              <label style={{ fontSize: 11, color: 'var(--c-ink2)', display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={state.showPathLengths}
                  onChange={(e) => onChange({ showPathLengths: e.target.checked })}
                />
                标光程
              </label>
            </div>
          </div>

          <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {/* Optical axis */}
            <line
              x1={10}
              y1={mapX(0)}
              x2={svgW - 10}
              y2={mapX(0)}
              stroke="var(--c-rule2)"
              strokeDasharray="4 4"
            />

            {/* Equal-phase wavefront plane z = zWavefront */}
            <line
              x1={mapZ(zWavefront)}
              y1={mapX(0.56)}
              x2={mapZ(zWavefront)}
              y2={mapX(-0.56)}
              stroke="var(--c-phase)"
              strokeWidth={1.6}
              strokeDasharray="5 3"
            />
            <text
              x={mapZ(zWavefront)}
              y={mapX(0.58)}
              textAnchor="middle"
              fontSize="10"
              fontFamily="var(--f-ui)"
              fill="var(--c-phase)"
            >
              等相口面
            </text>

            {/* Translucent feed polar lobe cos^n(theta') */}
            <path
              d={`M${mapZ(rayTrace.F).toFixed(1)},${mapX(0).toFixed(1)} ${feedLobePath
                .map(([z, x]) => `L${mapZ(z).toFixed(1)},${mapX(x).toFixed(1)}`)
                .join(' ')} Z`}
              fill="color-mix(in srgb, var(--c-amp) 22%, transparent)"
              stroke="var(--c-amp)"
              strokeWidth={1.1}
              strokeOpacity={0.7}
            />

            {/* Exact rays: captured solid --c-beam, spillover dashed --c-warn */}
            {rayTrace.rays.map((r, idx) => {
              const [fz, fx] = r.feedPt;
              const [hz, hx] = r.hitPt;
              if (!r.captured) {
                return (
                  <line
                    key={idx}
                    x1={mapZ(fz)}
                    y1={mapX(fx)}
                    x2={mapZ(hz)}
                    y2={mapX(hx)}
                    stroke="var(--c-warn)"
                    strokeWidth={1.15}
                    strokeDasharray="4 3"
                    opacity={0.75}
                  />
                );
              }
              const [dzOut, dxOut] = r.outDir ?? [1, 0];
              const tWave = (zWavefront - hz) / dzOut;
              const wx = hx + tWave * dxOut;
              return (
                <g key={idx}>
                  <line
                    x1={mapZ(fz)}
                    y1={mapX(fx)}
                    x2={mapZ(hz)}
                    y2={mapX(hx)}
                    stroke="var(--c-beam)"
                    strokeWidth={1.15}
                    opacity={0.78}
                  />
                  <line
                    x1={mapZ(hz)}
                    y1={mapX(hx)}
                    x2={mapZ(zWavefront)}
                    y2={mapX(wx)}
                    stroke="var(--c-beam)"
                    strokeWidth={1.3}
                    opacity={0.9}
                  />
                  <circle cx={mapZ(hz)} cy={mapX(hx)} r={2} fill="var(--c-beam)" />
                  {state.showPathLengths && idx % Math.max(1, Math.floor(state.rayCount / 5)) === 0 && r.pathLength !== undefined && (
                    <text
                      x={mapZ(zWavefront) + 4}
                      y={mapX(wx) + 3}
                      fontSize="9"
                      fontFamily="var(--f-mono)"
                      fill="var(--c-ink2)"
                    >
                      {(r.pathLength / rayTrace.F).toFixed(4)}F
                    </text>
                  )}
                </g>
              );
            })}

            {/* Parabolic reflector dish */}
            <path
              d={parabolaPts
                .map(([z, x], i) => `${i === 0 ? 'M' : 'L'}${mapZ(z).toFixed(1)},${mapX(x).toFixed(1)}`)
                .join(' ')}
              fill="none"
              stroke="var(--c-ink)"
              strokeWidth={3}
              strokeLinecap="round"
            />

            {/* Focus point F */}
            <circle cx={mapZ(rayTrace.F)} cy={mapX(0)} r={5} fill="var(--c-amp)" stroke="var(--c-paper)" strokeWidth={1.5} />
            <text
              x={mapZ(rayTrace.F) + 7}
              y={mapX(0) - 8}
              fontSize="11"
              fontFamily="var(--f-mono)"
              fill="var(--c-amp)"
              fontWeight="600"
            >
              焦点 F
            </text>

            {/* Vertex */}
            <text
              x={mapZ(0) - 4}
              y={mapX(0) + 14}
              textAnchor="end"
              fontSize="10"
              fontFamily="var(--f-mono)"
              fill="var(--c-ink3)"
            >
              O
            </text>
          </svg>

          <div
            className="num"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 6,
              fontSize: 11,
              color: 'var(--c-ink2)',
              borderTop: '1px solid var(--c-rule)',
              paddingTop: 6,
            }}
          >
            <span>
              <b style={{ color: 'var(--c-beam)' }}>━</b> 截获光线 ·{' '}
              <b style={{ color: 'var(--c-warn)' }}>┄</b> 溢漏光线 ·{' '}
              <b style={{ color: 'var(--c-amp)' }}>●</b> cos<sup>{state.n.toFixed(1)}</sup>(θ′) 馈源
            </span>
            <span>
              A6 模型：理想 cos<sup>n</sup> 馈源（忽略支柱遮挡与交叉极化）
            </span>
          </div>
        </div>

        {/* Right 50%: Stacked Aperture Taper + Efficiency Chain + Trade-off Curve */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Top-right: Aperture Illumination Field Ea(rho) in dB */}
          <div
            style={{
              border: '1px solid var(--c-rule)',
              borderRadius: 6,
              background: 'var(--c-paper)',
              padding: '8px 10px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
              <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)' }}>
                口面幅度分布 Eₐ(ρ)（馈源方向图 + 空间衰减）
              </span>
              <span
                className="num"
                style={{
                  fontSize: 11,
                  color: Math.abs(metrics.edgeTaperDb + 10.9) < 2.2 ? 'var(--c-ok)' : 'var(--c-warn)',
                }}
              >
                边缘 {metrics.edgeTaperDb.toFixed(1)} dB = 馈源 {metrics.feedTaperDb.toFixed(1)} + 空间 {metrics.spaceAttenDb.toFixed(1)}
              </span>
            </div>
            <svg viewBox={`0 0 ${smW} 118`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {/* Optimal -11 dB sweet band */}
              <rect
                x={pL}
                y={10 + ((0 - -9.5) / 30) * 84}
                width={pw}
                height={(3 / 30) * 84}
                fill="color-mix(in srgb, var(--c-ok) 14%, transparent)"
              />
              {[0, -10, -20, -30].map((db) => {
                const y = 10 + ((0 - db) / 30) * 84;
                return (
                  <g key={db}>
                    <line x1={pL} y1={y} x2={smW - pR} y2={y} stroke="var(--c-rule)" />
                    <text x={pL - 5} y={y + 3} textAnchor="end" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                      {db}
                    </text>
                  </g>
                );
              })}
              <path
                d={fieldPts
                  .map((pt, i) => {
                    const x = pL + pt.rho * pw;
                    const y = 10 + ((0 - Math.max(-30, pt.db)) / 30) * 84;
                    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="var(--c-amp)"
                strokeWidth={2}
              />
              <text x={pL + pw - 2} y={10 + ((0 - -11) / 30) * 84 - 3} textAnchor="end" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ok)">
                −11 dB 最佳边缘区
              </text>
              <text x={pL} y={112} fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                ρ = 0（中心）
              </text>
              <text x={smW - pR} y={112} textAnchor="end" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                ρ = 1（口面边缘）
              </text>
            </svg>
          </div>

          {/* Mid-right: 2-ring Multiplicative EfficiencyChain */}
          <EfficiencyChain
            title="主镜前两环：溢漏 × 照射（口径理想上限 → 主镜前两环增益）"
            rings={rings}
            areaLimitDbi={metrics.areaLimitDbi}
            onToggleRing={(id) => setRingEnabled((prev) => ({ ...prev, [id]: !prev[id] }))}
          />

          {/* Bottom-right: Trade-off Curve or Hankel Radiation Pattern */}
          <div
            style={{
              border: '1px solid var(--c-rule)',
              borderRadius: 6,
              background: 'var(--c-paper)',
              padding: '8px 10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
              <div className="seg">
                <button
                  type="button"
                  className={state.rightChartTab === 'n-curve' ? 'on' : ''}
                  onClick={() => onChange({ rightChartTab: 'n-curve' })}
                >
                  η vs 馈源 n (G3)
                </button>
                <button
                  type="button"
                  className={state.rightChartTab === 'fd-curve' ? 'on' : ''}
                  onClick={() => onChange({ rightChartTab: 'fd-curve' })}
                >
                  η vs 焦径比 F/D
                </button>
                <button
                  type="button"
                  className={state.rightChartTab === 'pattern' ? 'on' : ''}
                  onClick={() => onChange({ rightChartTab: 'pattern' })}
                >
                  远场方向图
                </button>
              </div>
              <button
                type="button"
                className="ibtn sm"
                onClick={() => onChange({ n: Number(optN.n.toFixed(2)) })}
              >
                一键配最佳 n = {optN.n.toFixed(2)}
              </button>
            </div>

            {state.rightChartTab === 'pattern' ? (
              <svg viewBox={`0 0 ${smW} ${smH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
                {[0, -10, -20, -30, -40].map((db) => {
                  const y = pT + ((0 - db) / 40) * ph;
                  return (
                    <g key={db}>
                      <line x1={pL} y1={y} x2={smW - pR} y2={y} stroke="var(--c-rule)" />
                      <text x={pL - 5} y={y + 3} textAnchor="end" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                        {db}
                      </text>
                    </g>
                  );
                })}
                <path
                  d={metrics.patternAnglesDeg
                    .map((ang, i) => {
                      const aMax = metrics.patternAnglesDeg[metrics.patternAnglesDeg.length - 1] || 1;
                      const x = pL + ((ang + aMax) / (2 * aMax)) * pw;
                      const y = pT + ((0 - Math.max(-40, metrics.patternDb[i])) / 40) * ph;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="var(--c-beam)"
                  strokeWidth={2}
                />
                <text x={smW / 2} y={smH - 5} textAnchor="middle" fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-ink2)">
                  HPBW = {metrics.hpbwDeg.toFixed(2)}° · SLL = {metrics.sllDb.toFixed(1)} dB (Dₐ={state.diameterM}m @ {state.freqGhz} GHz)
                </text>
              </svg>
            ) : (
              <>
                <div
                  className="num"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap',
                    fontSize: 11,
                    marginBottom: 4,
                  }}
                >
                  <span style={{ color: 'var(--c-warn)' }}>┄ η_s 溢漏</span>
                  <span style={{ color: 'var(--c-amp)' }}>┄ η_t 照射</span>
                  <span style={{ color: 'var(--c-beam)', fontWeight: 500 }}>
                    ━ η_s·η_t 乘积（峰 {((state.rightChartTab === 'fd-curve' ? optFD.etaProduct : optN.etaProduct) * 100).toFixed(1)}%）
                  </span>
                </div>
                <svg viewBox={`0 0 ${smW} ${smH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
                  {[0, 0.25, 0.5, 0.75, 1].map((v) => {
                    const y = pT + (1 - v) * ph;
                    return (
                      <g key={v}>
                        <line x1={pL} y1={y} x2={smW - pR} y2={y} stroke="var(--c-rule)" />
                        <text x={pL - 5} y={y + 3} textAnchor="end" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                          {Math.round(v * 100)}%
                        </text>
                      </g>
                    );
                  })}
                  {(() => {
                    const xMin = state.rightChartTab === 'fd-curve' ? 0.2 : 0.5;
                    const xMax = state.rightChartTab === 'fd-curve' ? 1.2 : 15.0;
                    const curX = state.rightChartTab === 'fd-curve' ? state.fOverD : state.n;
                    const bestX = state.rightChartTab === 'fd-curve' ? optFD.fOverD : optN.n;
                    const bestY = state.rightChartTab === 'fd-curve' ? optFD.etaProduct : optN.etaProduct;
                    const mx = (v: number) => pL + ((v - xMin) / (xMax - xMin)) * pw;
                    const my = (v: number) => pT + (1 - v) * ph;
                    const mk = (key: 'es' | 'et' | 'prod') =>
                      tradeCurve
                        .map((pt, i) => `${i === 0 ? 'M' : 'L'}${mx(pt.x).toFixed(1)},${my(pt[key]).toFixed(1)}`)
                        .join(' ');
                    return (
                      <>
                        <path d={mk('es')} fill="none" stroke="var(--c-warn)" strokeWidth={1.3} strokeDasharray="3 2" />
                        <path d={mk('et')} fill="none" stroke="var(--c-amp)" strokeWidth={1.3} strokeDasharray="3 2" />
                        <path d={mk('prod')} fill="none" stroke="var(--c-beam)" strokeWidth={2.2} />
                        {bestX >= xMin && bestX <= xMax && (
                          <circle cx={mx(bestX)} cy={my(bestY)} r={4} fill="var(--c-ok)" />
                        )}
                        {curX >= xMin && curX <= xMax && (
                          <>
                            <line x1={mx(curX)} y1={pT} x2={mx(curX)} y2={pT + ph} stroke="var(--c-ink)" strokeDasharray="2 2" />
                            <circle cx={mx(curX)} cy={my(metrics.etaProduct)} r={4.5} fill="var(--c-beam)" stroke="var(--c-paper)" strokeWidth={1.4} />
                          </>
                        )}
                        <text x={smW / 2} y={smH - 4} textAnchor="middle" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                          {state.rightChartTab === 'fd-curve'
                            ? `F/Dₐ (0.20 → 1.20，当前最佳 F/D = ${optFD.fOverD.toFixed(3)})`
                            : `馈源方向性指数 n (0.5 → 15，当前最佳 n = ${optN.n.toFixed(2)})`}
                        </text>
                      </>
                    );
                  })()}
                </svg>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="ctrl ctrl-grid" style={{ borderTop: '1px solid var(--c-rule)' }}>
        <label className="sl">
          <span className="lb">
            焦径比 F/Dₐ <b className="num">{state.fOverD.toFixed(2)} (θ₀={metrics.theta0Deg.toFixed(1)}°)</b>
          </span>
          <input
            type="range"
            min={0.2}
            max={1.2}
            step={0.01}
            value={state.fOverD}
            onChange={(e) => onChange({ fOverD: Number(e.target.value) })}
          />
        </label>

        <label className="sl">
          <span className="lb">
            馈源指数 n (cosⁿθ′) <b className="num">{state.n.toFixed(2)}</b>
          </span>
          <input
            type="range"
            min={0.5}
            max={15}
            step={0.1}
            value={state.n}
            onChange={(e) => onChange({ n: Number(e.target.value) })}
          />
        </label>

        <label className="sl">
          <span className="lb">
            口径 Dₐ <b className="num">{state.diameterM.toFixed(1)} m</b>
          </span>
          <input
            type="range"
            min={0.3}
            max={10}
            step={0.1}
            value={state.diameterM}
            onChange={(e) => onChange({ diameterM: Number(e.target.value) })}
          />
        </label>

        <label className="sl">
          <span className="lb">
            频率 f <b className="num">{state.freqGhz.toFixed(1)} GHz</b>
          </span>
          <input
            type="range"
            min={1}
            max={40}
            step={0.5}
            value={state.freqGhz}
            onChange={(e) => onChange({ freqGhz: Number(e.target.value) })}
          />
        </label>
      </div>
    </div>
      </MathProse>
  );
}
