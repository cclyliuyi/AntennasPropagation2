import { useEffect, useMemo, useState } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { designLpda, solveLpdaCarrel } from '../../kernel/wire/index.ts';
import { ModelValidityBadge } from './ModelValidityBadge.tsx';
import { WireScene, type WireSegment3D } from './WireScene.tsx';
import { MathProse } from '../RichText.tsx';

export interface S7State {
  tau: number;
  sigma: number;
  fMinMhz: number;
  fMaxMhz: number;
  scanFreqMhz: number;
}

interface S7LpdaScannerProps {
  state: S7State;
  onChange: (next: Partial<S7State>) => void;
  onJumpToLineage?: () => void;
}

const LPDA_PRESETS = [
  { label: '经典 3:1 (τ=0.90, σ=0.16)', tau: 0.9, sigma: 0.16, fMinMhz: 100, fMaxMhz: 300, scanFreqMhz: 150 },
  { label: '紧凑型 (τ=0.82, σ=0.149)', tau: 0.82, sigma: 0.149, fMinMhz: 100, fMaxMhz: 300, scanFreqMhz: 170 },
  { label: '高增益 (τ=0.95, σ=0.18)', tau: 0.95, sigma: 0.18, fMinMhz: 100, fMaxMhz: 300, scanFreqMhz: 180 },
  { label: 'FM 宽带 (88–108 MHz)', tau: 0.9, sigma: 0.16, fMinMhz: 88, fMaxMhz: 108, scanFreqMhz: 98 },
];

/**
 * S7: Log-Periodic Dipole Array (LPDA) Carrel Design Calculator & Active-Region Scanner (Spec §8 S7).
 * Reuses canonical `wire/mutual.ts` through `solveLpdaCarrel` (Iron Rule #4).
 */
export function S7LpdaScanner({ state, onChange, onJumpToLineage }: S7LpdaScannerProps) {
  const { tau, sigma, fMinMhz, fMaxMhz, scanFreqMhz } = state;
  const [viewMode, setViewMode] = useState<'active' | '3d'>('active');
  const [scanning, setScanning] = useState(false);
  const [showTable, setShowTable] = useState(false);

  const clampedScanFreq = Math.max(fMinMhz, Math.min(fMaxMhz, scanFreqMhz));

  // Limit active-region solver to max 22 elements for silky interactive response (< 15 ms)
  const design = useMemo(
    () => designLpda({ tau, sigma, fMinMhz, fMaxMhz, maxElements: 32 }),
    [tau, sigma, fMinMhz, fMaxMhz],
  );

  // Carrel active-region admittance matrix solver (cap to <= 18 elements for ultra-fast real-time sweep)
  const solverDesign = useMemo(() => {
    if (design.nElements <= 18) return design;
    return designLpda({ tau, sigma, fMinMhz, fMaxMhz, maxElements: 18 });
  }, [design, tau, sigma, fMinMhz, fMaxMhz]);

  const carrel = useMemo(
    () => solveLpdaCarrel({ design: solverDesign, freqMhz: clampedScanFreq }),
    [solverDesign, clampedScanFreq],
  );

  // Auto-scan frequency from fMin to fMax
  useEffect(() => {
    if (!scanning) return;
    let alive = true;
    let timer = 0;
    const t0 = performance.now();
    const tick = () => {
      if (!alive) return;
      const frac = ((performance.now() - t0) / 6000) % 1;
      const nextF = Math.round((fMinMhz + frac * (fMaxMhz - fMinMhz)) * 10) / 10;
      onChange({ scanFreqMhz: nextF });
      timer = window.setTimeout(tick, 90);
    };
    timer = window.setTimeout(tick, 90);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning, fMinMhz, fMaxMhz]);

  // Polar pattern polygon (0 deg = +x pointing RIGHT toward short/apex end)
  const hPoly = useMemo(() => {
    const R = 74;
    return carrel.hPlanePattern
      .map((p) => {
        const rad = (p.angleDeg * Math.PI) / 180;
        const r = p.mag * R;
        return `${(r * Math.cos(rad)).toFixed(1)},${(-r * Math.sin(rad)).toFixed(1)}`;
      })
      .join(' ');
  }, [carrel.hPlanePattern]);

  // 3D WireScene geometry
  const segments3D = useMemo<WireSegment3D[]>(() => {
    const boomLen = Math.max(0.1, solverDesign.boomLengthM);
    const maxL = Math.max(0.1, solverDesign.elements[0]?.lengthM ?? 1);
    const scale = 2.1 / Math.max(boomLen, maxL);
    const xMid = boomLen * 0.5;
    const segs: WireSegment3D[] = [
      {
        points: [
          [-xMid * scale, 0, 0],
          [xMid * scale, 0, 0],
        ],
        radius: 0.015,
        color: '#6e7682',
      },
    ];
    carrel.elements.forEach((el, i) => {
      const x = (el.xAlongBoomM - xMid) * scale;
      const halfL = (el.lengthM * 0.5) * scale;
      const isActive = el.iNorm >= 0.55;
      segs.push({
        points: [
          [x, 0, -halfL],
          [x, 0, halfL],
        ],
        radius: isActive ? 0.024 : 0.016,
        color: isActive ? '#d9483b' : '#2a3342',
        feedAt: i === carrel.elements.length - 1 ? 'center' : 'none',
      });
    });
    return segs;
  }, [solverDesign, carrel.elements]);

  return (
    <MathProse>
    <div className="sbx" id="S7">
      <div className="sbx-h">
        <span className="tag">S7</span>
        <strong>对数周期振子阵 (LPDA) 设计计算器与活动区扫描仪</strong>
        <span style={{ flex: 1 }} />
        <ModelValidityBadge
          modelValid={true}
          label="Carrel 导纳矩阵 + 正弦电流互耦"
          scopeNote="调用共享 wire/mutual.ts 互阻抗矩阵与交叉换位馈线导纳矩阵 Y_F 实时求解 (Y_A + Y_F)V = I_s，直观演示活动区（L_n ≈ 0.45–0.50λ）随频率从长端向短端平滑滑动。"
          shapeLabel="对数周期阵"
          onJumpToLineage={onJumpToLineage}
        />
      </div>

      <div className="sbx-b" style={{ display: 'grid', gap: 12 }}>
        {/* Presets & actions */}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {LPDA_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className="ibtn sm"
              onClick={() => {
                setScanning(false);
                onChange({
                  tau: p.tau,
                  sigma: p.sigma,
                  fMinMhz: p.fMinMhz,
                  fMaxMhz: p.fMaxMhz,
                  scanFreqMhz: p.scanFreqMhz,
                });
              }}
            >
              {p.label}
            </button>
          ))}
          <span style={{ flex: 1 }} />
          <button
            type="button"
            className={`ibtn sm${scanning ? ' pri' : ''}`}
            onClick={() => setScanning((s) => !s)}
          >
            {scanning ? <Pause size={12} /> : <Play size={12} />}
            <span>{scanning ? '停止扫频' : '自动扫频看活动区滑动'}</span>
          </button>
          <div className="seg" role="group" aria-label="LPDA 视图">
            <button type="button" aria-pressed={viewMode === 'active'} onClick={() => setViewMode('active')}>活动区电流分布</button>
            <button type="button" aria-pressed={viewMode === '3d'} onClick={() => setViewMode('3d')}>3D 立体结构</button>
          </div>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setScanning(false);
              onChange({ tau: 0.9, sigma: 0.16, fMinMhz: 100, fMaxMhz: 300, scanFreqMhz: 150 });
            }}
          >
            <RotateCcw size={12} /> 重置
          </button>
        </div>

        {/* Main 2-column stage: Left Active Region SVG / 3D | Right H-Plane Polar */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(290px, 1.45fr) minmax(210px, 0.95fr)',
            gap: 12,
            alignItems: 'stretch',
          }}
        >
          {/* Left: Active region schematic or 3D view */}
          <div
            style={{
              background: 'var(--c-sunk)',
              border: '1px solid var(--c-rule)',
              borderRadius: 8,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', display: 'flex', justifyContent: 'space-between' }}>
              <span>
                当前扫描频率 <b style={{ color: 'var(--c-current)' }}>{clampedScanFreq.toFixed(1)} MHz</b> (λ = {carrel.lambdaM.toFixed(2)} m)
              </span>
              <span>
                活动区中心：第 <b>#{carrel.activeElementIndex}</b> 单元 (L/λ = {carrel.activeCenterLLambda.toFixed(3)})
              </span>
            </div>

            {viewMode === 'active' ? (
              <svg width="100%" height={224} viewBox="0 0 440 224" style={{ display: 'block' }}>
                {(() => {
                  const boom = Math.max(1e-3, solverDesign.boomLengthM);
                  const maxL = Math.max(1e-3, solverDesign.elements[0]?.lengthM ?? 1);
                  const mapX = (xm: number) => 34 + (xm / boom) * 356;
                  const mapHalfH = (lm: number) => (lm / maxL) * 78;
                  const apexX = Math.min(432, mapX(boom + solverDesign.elements[solverDesign.elements.length - 1].xFromApexM));

                  return (
                    <>
                      {/* Envelope triangle lines converging to virtual apex */}
                      <line x1={34} y1={104 - 78} x2={apexX} y2={104} stroke="var(--c-rule2)" strokeDasharray="3 3" />
                      <line x1={34} y1={104 + 78} x2={apexX} y2={104} stroke="var(--c-rule2)" strokeDasharray="3 3" />

                      {/* Crisscrossed twin-boom feeder */}
                      <line x1={24} y1={101} x2={394} y2={101} stroke="var(--c-ink3)" strokeWidth={1.3} />
                      <line x1={24} y1={107} x2={394} y2={107} stroke="var(--c-ink3)" strokeWidth={1.3} />
                      <text x={398} y={107} fontSize={9.5} fill="var(--c-beam)" fontFamily="var(--f-mono)" fontWeight={700}>馈电/辐射 →</text>

                      {/* Elements colored & highlighted by normalized Carrel current |I_n| */}
                      {carrel.elements.map((el) => {
                        const sx = mapX(el.xAlongBoomM);
                        const hh = mapHalfH(el.lengthM);
                        const isPeak = el.index === carrel.activeElementIndex;
                        const isActive = el.iNorm >= 0.45;
                        const barH = el.iNorm * 28;
                        return (
                          <g key={el.index}>
                            {/* Active halo */}
                            {isActive && (
                              <rect
                                x={sx - 7}
                                y={104 - hh - 3}
                                width={14}
                                height={hh * 2 + 6}
                                rx={5}
                                fill="var(--c-current)"
                                opacity={0.12 + el.iNorm * 0.22}
                              />
                            )}
                            {/* Dipole rod */}
                            <line
                              x1={sx}
                              y1={104 - hh}
                              x2={sx}
                              y2={104 + hh}
                              stroke={isPeak ? 'var(--c-current)' : isActive ? 'var(--c-beam)' : 'var(--c-ink2)'}
                              strokeWidth={isPeak ? 4.5 : isActive ? 3.2 : 2}
                              strokeLinecap="round"
                            />
                            {/* Crisscross polarity dot */}
                            <circle
                              cx={sx}
                              cy={el.index % 2 === 0 ? 101 : 107}
                              r={2.2}
                              fill={isPeak ? 'var(--c-current)' : 'var(--c-ink)'}
                            />
                            {/* Bottom current amplitude bar */}
                            <rect
                              x={sx - 4}
                              y={212 - barH}
                              width={8}
                              height={Math.max(2, barH)}
                              rx={1.5}
                              fill={isPeak ? 'var(--c-current)' : isActive ? 'var(--c-beam)' : 'var(--c-rule2)'}
                            />
                            {isPeak && (
                              <text x={sx} y={16} textAnchor="middle" fontSize={9.5} fill="var(--c-current)" fontFamily="var(--f-mono)" fontWeight={700}>
                                活动区 #{el.index} ({el.lLambda.toFixed(2)}λ)
                              </text>
                            )}
                          </g>
                        );
                      })}
                      <text x={8} y={211} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">|Iₙ|</text>
                      <text x={34} y={196} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">长端 (低频)</text>
                      <text x={346} y={196} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">短端 (高频)</text>
                    </>
                  );
                })()}
              </svg>
            ) : (
              <WireScene
                segments={segments3D}
                height={224}
                cameraPos={[1.8, 1.4, 2.2]}
                svgFallbackTitle="对数周期阵三维结构"
              />
            )}

            {/* Frequency scanner slider right beneath the array */}
            <label className="sl" data-tok="current">
              <span className="lb">
                <span>扫频看活动区滑动（红光 = 当前承担辐射的 λ/2 振子）</span>
                <b className="num">{clampedScanFreq.toFixed(1)} MHz</b>
              </span>
              <input
                type="range"
                min={fMinMhz}
                max={fMaxMhz}
                step={0.5}
                value={clampedScanFreq}
                onChange={(e) => {
                  setScanning(false);
                  onChange({ scanFreqMhz: parseFloat(e.target.value) });
                }}
              />
            </label>
          </div>

          {/* Right: H-plane directional pattern pointing toward short/apex (+x) */}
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
              <span>H 面方向图 (0° = 短端顶点)</span>
              <span>F/B = {carrel.fbDb.toFixed(1)} dB</span>
            </div>
            <svg width={186} height={186} viewBox="-93 -93 186 186">
              {[0.33, 0.67, 1].map((f) => (
                <circle key={f} cx={0} cy={0} r={f * 74} fill="none" stroke="var(--c-rule)" strokeDasharray={f < 1 ? '2 2' : undefined} />
              ))}
              <line x1={-80} y1={0} x2={80} y2={0} stroke="var(--c-rule2)" />
              <line x1={0} y1={-80} x2={0} y2={80} stroke="var(--c-rule2)" />
              <polygon
                points={hPoly}
                fill="color-mix(in srgb, var(--c-beam) 20%, transparent)"
                stroke="var(--c-beam)"
                strokeWidth={2}
              />
              <text x={54} y={-5} fontSize={8.5} fill="var(--c-beam)" fontFamily="var(--f-mono)">+x 短端</text>
              <text x={-82} y={-5} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">−x 长端</text>
            </svg>
            <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink3)', textAlign: 'center' }}>
              主瓣指向 {carrel.mainBeamAngleDeg.toFixed(0)}° · Z_in ≈ {carrel.zin.re.toFixed(0)}{carrel.zin.im >= 0 ? '+' : '−'}j{Math.abs(carrel.zin.im).toFixed(0)} Ω
            </div>
          </div>
        </div>

        {/* Carrel Design Parameters */}
        <div className="ctrls" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 }}>
          <label className="sl" data-tok="geom">
            <span className="lb"><span>比例因子 τ</span><b className="num">{tau.toFixed(2)}</b></span>
            <input
              type="range"
              min={0.76}
              max={0.96}
              step={0.01}
              value={tau}
              onChange={(e) => onChange({ tau: parseFloat(e.target.value) })}
            />
          </label>
          <label className="sl" data-tok="beam">
            <span className="lb"><span>间隔因子 σ</span><b className="num">{sigma.toFixed(3)}</b></span>
            <input
              type="range"
              min={0.05}
              max={0.22}
              step={0.005}
              value={sigma}
              onChange={(e) => onChange({ sigma: parseFloat(e.target.value) })}
            />
          </label>
          <label className="sl">
            <span className="lb"><span>下限频率 f_min</span><b className="num">{fMinMhz} MHz</b></span>
            <input
              type="range"
              min={30}
              max={Math.max(40, fMaxMhz - 15)}
              step={2}
              value={fMinMhz}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                onChange({ fMinMhz: v, scanFreqMhz: Math.max(v, clampedScanFreq) });
              }}
            />
          </label>
          <label className="sl">
            <span className="lb"><span>上限频率 f_max</span><b className="num">{fMaxMhz} MHz (B={design.bandwidthB.toFixed(2)}:1)</b></span>
            <input
              type="range"
              min={Math.min(900, fMinMhz + 15)}
              max={1000}
              step={2}
              value={fMaxMhz}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                onChange({ fMaxMhz: v, scanFreqMhz: Math.min(v, clampedScanFreq) });
              }}
            />
          </label>
        </div>

        {/* Carrel Design Readout Cards */}
        <div className="readouts">
          <div className="ro">
            <div className="k">半顶角 α</div>
            <div className="v num">{design.alphaDeg.toFixed(2)}°</div>
          </div>
          <div className="ro">
            <div className="k">活动区带宽 B_ar · 结构带宽 B_s</div>
            <div className="v num">{design.bar.toFixed(3)} · {design.bs.toFixed(3)}</div>
          </div>
          <div className="ro">
            <div className="k">单元数 N (连续值)</div>
            <div className="v num">{design.nElements} 根 <small>({design.nFloat.toFixed(1)})</small></div>
          </div>
          <div className="ro">
            <div className="k">总臂长 · 最长单元 L₁</div>
            <div className="v num">{design.boomLengthM.toFixed(2)} m · {design.elements[0].lengthM.toFixed(2)} m</div>
          </div>
          <div className="ro">
            <div className="k">活动区中心电长度</div>
            <div className="v num">#{carrel.activeElementIndex} · {carrel.activeCenterLLambda.toFixed(3)} λ</div>
          </div>
        </div>

        {/* Toggleable dimension table */}
        <div>
          <button type="button" className="ibtn sm ghost" onClick={() => setShowTable((s) => !s)}>
            {showTable ? '收起各单元尺寸表 ▲' : `展开各单元尺寸与电流表 (${carrel.elements.length} 根) ▼`}
          </button>
          {showTable && (
            <div style={{ overflowX: 'auto', marginTop: 8, maxHeight: 220, overflowY: 'auto' }}>
              <table className="tbl" style={{ width: '100%', fontSize: 12 }}>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>物理长 Lₙ (m)</th>
                    <th>位置 xₙ (m)</th>
                    <th>电长度 Lₙ / λ</th>
                    <th>归一化电流 |Iₙ|</th>
                  </tr>
                </thead>
                <tbody>
                  {carrel.elements.map((el) => (
                    <tr
                      key={el.index}
                      style={
                        el.index === carrel.activeElementIndex
                          ? { background: 'color-mix(in srgb, var(--c-current) 12%, transparent)', fontWeight: 700 }
                          : undefined
                      }
                    >
                      <td className="num">{el.index}</td>
                      <td className="num">{el.lengthM.toFixed(3)}</td>
                      <td className="num">{el.xAlongBoomM.toFixed(3)}</td>
                      <td className="num">{el.lLambda.toFixed(3)}</td>
                      <td className="num">{(el.iNorm * 100).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
      </MathProse>
  );
}
