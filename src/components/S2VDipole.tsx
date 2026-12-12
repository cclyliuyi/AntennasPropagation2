import { memo, useMemo, useRef } from 'react';
import { computeVDipole, twoWireCancelFactor, vDipolePatternCut } from '../kernel/index.ts';
import { MathProse } from './RichText.tsx';

export interface S2State {
  gamma: number; // 0..180 deg
  armLambda: number; // 0.05..0.75
  s: number; // 0.001..0.5 (active when gamma === 0)
  patternScale: 'linear' | 'db';
  showSamples: boolean;
}

interface S2VDipoleProps {
  state: S2State;
  onChange: (next: Partial<S2State>) => void;
}

export const S2VDipole = memo(function S2VDipole({ state, onChange }: S2VDipoleProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const metrics = useMemo(
    () => computeVDipole(state.gamma, state.armLambda),
    [state.gamma, state.armLambda]
  );

  const cancel = useMemo(() => twoWireCancelFactor(state.s), [state.s]);

  const patternPts = useMemo(
    () => vDipolePatternCut(state.gamma, state.armLambda, state.s, 180),
    [state.gamma, state.armLambda, state.s]
  );

  const isClosed = state.gamma === 0;
  // Build polar radiation pattern SVG path (x-z plane: +z up, +x right)
  const polarSvg = useMemo(() => {
    const cx = 132;
    const cy = 128;
    const R = 98;
    const dParts: string[] = [];
    const samplePts: Array<{ x: number; y: number }> = [];

    for (let i = 0; i < patternPts.length; i++) {
      const p = patternPts[i];
      let rNorm = p.ampNorm;
      if (state.patternScale === 'db') {
        const db = rNorm > 1e-4 ? 20 * Math.log10(rNorm) : -30;
        rNorm = Math.max(0, (db + 30) / 30);
      }
      // angleRad=0 is +z (up), pi/2 is +x (right)
      const x = cx + rNorm * R * Math.sin(p.angleRad);
      const y = cy - rNorm * R * Math.cos(p.angleRad);
      dParts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
      if (i % 6 === 0) samplePts.push({ x, y });
    }
    dParts.push('Z');
    return { d: dParts.join(' '), cx, cy, R, samplePts };
  }, [patternPts, state.patternScale]);

  const sLogMin = Math.log10(0.001);
  const sLogMax = Math.log10(0.5);
  const sPct = ((Math.log10(state.s) - sLogMin) / (sLogMax - sLogMin)) * 100;

  return (
    <MathProse>
    <div className="sb" id="sb-S2" ref={rootRef}>
      <div className="sb-head">
        <span className="sb-id">S2</span>
        <span className="sb-title">进阶实验 · 有限间距与臂长</span>
        <span className="sb-sub">闭合时改变间距，展开后改变臂长，比较归一化方向图和绝对读数</span>
        <span className="sp" />
        <span className="fwd-tag">▶ 第 4 章：拉长、折叠与八木天线</span>
      </div>

      <div className="sb-body cols-2">
        <div className="sb-main" style={{maxWidth:510,margin:'0 auto',width:'100%'}}>
          <div style={{ padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>{isClosed ? '有限间距双线 · 归一化切面' : 'x–z 切面归一化方向图'}</span>
                <div className="seg">
                  <button
                    type="button"
                    aria-pressed={state.patternScale === 'linear'}
                    onClick={() => onChange({ patternScale: 'linear' })}
                  >
                    线性
                  </button>
                  <button
                    type="button"
                    aria-pressed={state.patternScale === 'db'}
                    onClick={() => onChange({ patternScale: 'db' })}
                  >
                    dB
                  </button>
                </div>
              </div>

              <svg viewBox="0 0 264 256" style={{ width: '100%', height: 'auto', display: 'block' }}>
                {/* Polar rings */}
                {[0.33, 0.66, 1.0].map((r) => (
                  <circle
                    key={r}
                    cx={polarSvg.cx}
                    cy={polarSvg.cy}
                    r={polarSvg.R * r}
                    fill="none"
                    stroke="var(--c-rule)"
                    strokeDasharray={r < 1 ? '2 2' : undefined}
                  />
                ))}
                <line x1={polarSvg.cx - polarSvg.R - 10} y1={polarSvg.cy} x2={polarSvg.cx + polarSvg.R + 10} y2={polarSvg.cy} stroke="var(--c-rule)" />
                <line x1={polarSvg.cx} y1={polarSvg.cy - polarSvg.R - 10} x2={polarSvg.cx} y2={polarSvg.cy + polarSvg.R + 10} stroke="var(--c-rule)" />
                <text x={polarSvg.cx + 4} y={polarSvg.cy - polarSvg.R - 4} fontSize="10" fill="var(--c-ink3)" fontFamily="var(--f-mono)">+z (0°)</text>
                <text x={polarSvg.cx + polarSvg.R + 4} y={polarSvg.cy + 4} fontSize="10" fill="var(--c-ink3)" fontFamily="var(--f-mono)">+x</text>

                {/* Computed pattern curve */}
                <path
                  d={polarSvg.d}
                  fill="color-mix(in srgb, var(--c-beam) 14%, transparent)"
                  stroke="var(--c-beam)"
                  strokeWidth="2"
                />

                {/* Optional debug sample points (Spec §13.2) */}
                {state.showSamples &&
                  polarSvg.samplePts.map((pt, i) => (
                    <circle key={i} cx={pt.x} cy={pt.y} r="2.2" fill="var(--c-current)" />
                  ))}
              </svg>
            </div>

            <div style={{ fontSize: 11.5, color: 'var(--c-ink3)', lineHeight: '18px' }}>
              <label className="chk" style={{ fontSize: 11.5, marginBottom: 4 }}>
                <input
                  type="checkbox"
                  checked={state.showSamples}
                  onChange={(e) => onChange({ showSamples: e.target.checked })}
                />
                显示数值计算采样点
              </label>
              <div>注：电流分布采用正弦近似（细导线假设）；第 4 章讨论其适用范围。</div>
            </div>
          </div>
        </div>

        {/* Right Controls & Readouts */}
        <div className="sb-side">
          <div className="grp">
            <div className="grp-t">几何参数</div>
            <div className="sl" data-tok="geom">
              <label htmlFor="s2-gamma"><i>γ</i>张角</label>
              <input
                id="s2-gamma"
                type="range"
                min={0}
                max={180}
                step={1}
                value={state.gamma}
                style={{ ['--p' as string]: `${(state.gamma / 180) * 100}%` }}
                onChange={(e) => onChange({ gamma: parseInt(e.target.value, 10) })}
              />
              <output>{state.gamma}°</output>
            </div>

            <div className="row" style={{ gap: 6 }}>
              {[0, 30, 90, 107, 180].map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`ibtn sm${state.gamma === g ? ' pri' : ''}`}
                  onClick={() => onChange({ gamma: g })}
                >
                  {g}°
                </button>
              ))}
            </div>

            <div className="sl" data-tok="geom">
              <label htmlFor="s2-arm"><i>ℓ</i>a/λ</label>
              <input
                id="s2-arm"
                type="range"
                min={0.05}
                max={0.75}
                step={0.01}
                value={state.armLambda}
                style={{ ['--p' as string]: `${((state.armLambda - 0.05) / 0.7) * 100}%` }}
                onChange={(e) => onChange({ armLambda: parseFloat(e.target.value) })}
              />
              <output>{state.armLambda.toFixed(2)}λ</output>
            </div>

            {isClosed && (
              <div className="sl" data-tok="geom">
                <label htmlFor="s2-s"><i>s</i>/λ</label>
                <input
                  id="s2-s"
                  type="range"
                  min={sLogMin}
                  max={sLogMax}
                  step={0.01}
                  value={Math.log10(state.s)}
                  style={{ ['--p' as string]: `${sPct}%` }}
                  onChange={(e) => onChange({ s: Math.pow(10, parseFloat(e.target.value)) })}
                />
                <output>{state.s < 0.01 ? state.s.toFixed(3) : state.s.toFixed(2)}λ</output>
              </div>
            )}

          </div>

          <div className="grp">
            <div className="grp-t">{isClosed ? '有限间距双线 · 远场估算' : '辐射积分读数'}</div>
            <div className="ro-list">
              {!isClosed && <>
              <div className={`ro${metrics.rRadOhm >= 48 && metrics.rRadOhm <= 52 ? ' good' : ''}`}>
                <span className="k">辐射电阻 R_rad</span>
                <span className="v c-beam">
                  {Number.isFinite(metrics.rRadOhm) ? `${metrics.rRadOhm.toFixed(2)} Ω` : '∞ (电流节点)'}
                </span>
                <span className="s">{Number.isFinite(metrics.rRadOhm) ? `占半波直振子 ${metrics.pctOfHalfWaveDipole.toFixed(1)}%` : '馈点电流为零，无法折算'}</span>
              </div>
              <div className="ro">
                <span className="k">方向性系数 D</span>
                <span className="v">{metrics.directivity.toFixed(3)}</span>
              </div>
              </>}
              {isClosed && (
                <div className="ro">
                  <span className="k">沿 z 轴的残余场幅比 (A2)</span>
                  <span className="v">{cancel.linear.toFixed(4)}</span>
                  <span className="s">
                    相对单线 {cancel.db.toFixed(2)} dB · {state.s < 0.1 ? `小间距近似 ks = ${cancel.smallAngleApprox.toFixed(4)}` : '此时应使用正弦式'}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
});
