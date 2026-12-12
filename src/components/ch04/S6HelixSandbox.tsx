import { useMemo, useState } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { analyzeHelix, type HelixSense } from '../../kernel/wire/index.ts';
import { WireScene, type WireSegment3D } from './WireScene.tsx';
import { MathProse } from '../RichText.tsx';

export interface S6State {
  cLambda: number;
  alphaDeg: number;
  turns: number;
  sense: HelixSense;
  showUnrolled: boolean;
}

interface S6HelixSandboxProps {
  state: S6State;
  onChange: (next: Partial<S6State>) => void;
  onJumpToLineage?: () => void;
}

const MODE_BANDS = [
  { id: 'normal', label: '法向模 (C/λ < 0.5)', desc: '侧向辐射，近似小环+短振子' },
  { id: 'transition', label: '过渡区 (0.5–0.75)', desc: '模型不适用，模式混杂' },
  { id: 'axial', label: '轴向模 (0.75–1.33)', desc: '行波端射，天然圆极化！' },
  { id: 'conical', label: '圆锥模 (C/λ > 1.33)', desc: '模型不适用，主瓣分裂成锥' },
] as const;

/**
 * S6: Helical Antenna (Normal Mode & Axial Mode) Sandbox (Spec §8 S6).
 * Features:
 * - Top 4-zone mode indicator band
 * - 3D WireScene helix + circular ground plane + traveling-wave animation strictly paced at phaseVelocityHW p = v/c
 * - Unrolled single-turn right-triangle inset (C, S, L_0, alpha)
 * - Axial cut polar pattern + polarization ellipse viewer (RHCP / LHCP)
 * - Side-by-side Model Integral vs Kraus Empirical Formula readouts
 */
export function S6HelixSandbox({ state, onChange }: S6HelixSandboxProps) {
  const { cLambda, alphaDeg, turns, sense, showUnrolled } = state;
  const [animateTravel, setAnimateTravel] = useState(false);

  const analysis = useMemo(
    () => analyzeHelix({ cLambda, alphaDeg, turns, sense }),
    [cLambda, alphaDeg, turns, sense],
  );

  const { geometry: g, mode, kraus } = analysis;
  const isModelApplicable = mode === 'axial' || mode === 'normal';

  // Build 3D helical wire geometry (z-axis vertical UP in WireScene)
  const helixSegments3D = useMemo<WireSegment3D[]>(() => {
    const pts: Array<[number, number, number]> = [];
    const visTurns = Math.min(18, turns);
    const totalHeight = Math.min(2.2, Math.max(0.55, g.axialLenLambda * 0.72));
    const radVis = Math.max(0.08, Math.min(0.46, g.diameterLambda * 0.95));
    const sign = sense === 'RHCP' ? 1 : -1;
    const steps = Math.max(48, visTurns * 14);

    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const ang = sign * frac * visTurns * 2 * Math.PI;
      const z = -0.8 + frac * totalHeight;
      pts.push([radVis * Math.cos(ang), radVis * Math.sin(ang), z]);
    }

    return [
      {
        points: pts,
        radius: 0.02,
        color: '#b8682f',
        feedAt: 'start',
        travelingWave:
          mode === 'axial'
            ? {
                phaseVelP: analysis.p,
                totalLenLambda: g.totalWireLenLambda,
              }
            : undefined,
      },
    ];
  }, [turns, g.axialLenLambda, g.diameterLambda, g.totalWireLenLambda, sense, mode, analysis.p]);

  // Polar pattern polygon (0 deg = +z axis pointing UP)
  const polarPoly = useMemo(() => {
    const R = 74;
    return analysis.patternCut
      .map((pt) => {
        const rad = (pt.thetaDeg * Math.PI) / 180;
        const r = pt.mag * R;
        return `${(r * Math.sin(rad)).toFixed(1)},${(-r * Math.cos(rad)).toFixed(1)}`;
      })
      .join(' ');
  }, [analysis.patternCut]);

  // Polarization ellipse radii (major = 36, minor = 36 / AR)
  const ellipseRx = 34;
  const ellipseRy = Math.max(2.5, 34 / Math.min(18, Math.max(1, analysis.arLinear)));

  return (
    <MathProse>
    <div className="sbx" id="S6">
      <div className="sbx-h">
        <span className="tag">S6</span>
        <strong>螺旋天线仿真实验（法向模 / 轴向模行波与圆极化）</strong>
        <span style={{ flex: 1 }} />
        <span
          style={{
            fontSize: 11,
            fontFamily: 'var(--f-mono)',
            padding: '2px 8px',
            borderRadius: 6,
            border: `1.5px solid ${isModelApplicable ? 'var(--c-approx)' : 'var(--c-warn)'}`,
            color: isModelApplicable ? 'var(--c-approx)' : 'var(--c-warn)',
            background: isModelApplicable
              ? 'color-mix(in srgb, var(--c-approx) 12%, var(--c-panel))'
              : 'color-mix(in srgb, var(--c-warn) 16%, var(--c-panel))',
            fontWeight: 600,
          }}
        >
          {mode === 'axial'
            ? `轴向模 · HW 端射 (p = ${analysis.p.toFixed(4)})`
            : mode === 'normal'
              ? '法向模 · 小环+短振子近似'
              : '过渡/圆锥模 · 模型不适用'}
        </span>
      </div>

      <div className="sbx-b" style={{ display: 'grid', gap: 12 }}>
        {/* Top 4-zone mode indicator band */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
          {MODE_BANDS.map((mb) => {
            const active = mb.id === mode;
            const warn = mb.id === 'transition' || mb.id === 'conical';
            return (
              <div
                key={mb.id}
                style={{
                  padding: '6px 8px',
                  borderRadius: 6,
                  border: `1.5px solid ${active ? (warn ? 'var(--c-warn)' : 'var(--c-beam)') : 'var(--c-rule)'}`,
                  background: active
                    ? warn
                      ? 'color-mix(in srgb, var(--c-warn) 14%, var(--c-panel))'
                      : 'color-mix(in srgb, var(--c-beam) 12%, var(--c-panel))'
                    : 'var(--c-sunk)',
                  opacity: active ? 1 : 0.62,
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 700, color: active ? (warn ? 'var(--c-warn)' : 'var(--c-beam)') : 'var(--c-ink2)' }}>
                  {mb.label}
                </div>
                <div style={{ fontSize: 10, color: 'var(--c-ink3)', marginTop: 2 }}>{mb.desc}</div>
              </div>
            );
          })}
        </div>

        {/* Presets & toggles */}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="ibtn sm" onClick={() => onChange({ cLambda: 0.2, alphaDeg: 5.71, turns: 8 })}>
            法向模圆极化 (C=0.2λ)
          </button>
          <button type="button" className="ibtn sm" onClick={() => onChange({ cLambda: 1.0, alphaDeg: 13, turns: 5 })}>
            轴向 N=5 (11.6 dBi)
          </button>
          <button type="button" className="ibtn sm" onClick={() => onChange({ cLambda: 1.0, alphaDeg: 13, turns: 10 })}>
            轴向 N=10 (14.2 dBi)
          </button>
          <button type="button" className="ibtn sm" onClick={() => onChange({ cLambda: 1.0, alphaDeg: 13, turns: 20 })}>
            轴向 N=20 (16.6 dBi)
          </button>
          <span style={{ flex: 1 }} />
          <button
            type="button"
            className={`ibtn sm${animateTravel ? ' pri' : ''}`}
            disabled={mode !== 'axial'}
            onClick={() => setAnimateTravel((a) => !a)}
          >
            {animateTravel ? <Pause size={12} /> : <Play size={12} />}
            <span>{animateTravel ? '暂停行波' : `行波动画 (v=${analysis.p.toFixed(2)}c)`}</span>
          </button>
          <button
            type="button"
            className={`ibtn sm${showUnrolled ? ' pri' : ''}`}
            onClick={() => onChange({ showUnrolled: !showUnrolled })}
          >
            展开一圈 (C-S-L₀)
          </button>
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={() => {
              setAnimateTravel(false);
              onChange({ cLambda: 1.0, alphaDeg: 13, turns: 10, sense: 'RHCP', showUnrolled: false });
            }}
          >
            <RotateCcw size={12} /> 重置
          </button>
        </div>

        {/* Main 2-column stage: Left 3D Helix (+ unrolled triangle) | Right Polar + Polarization Ellipse */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(250px, 1.1fr) minmax(260px, 1.1fr)',
            gap: 12,
            alignItems: 'stretch',
          }}
        >
          {/* Left: 3D Helix + optional unrolled triangle */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <WireScene
              segments={helixSegments3D}
              height={showUnrolled ? 196 : 272}
              showGround={true}
              groundY={-0.82}
              cameraPos={[1.9, 1.15, 2.3]}
              animatePhase={animateTravel && mode === 'axial'}
              svgFallbackTitle="螺旋天线三维结构"
            />
            {showUnrolled && (
              <div
                style={{
                  background: 'var(--c-panel)',
                  border: '1px solid var(--c-rule)',
                  borderRadius: 8,
                  padding: '8px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <svg width={150} height={68} viewBox="0 0 150 68">
                  <polygon points="14,56 132,56 132,14" fill="color-mix(in srgb, var(--c-geom) 14%, transparent)" stroke="var(--c-geom)" strokeWidth={1.8} />
                  <text x={72} y={66} textAnchor="middle" fontSize={9.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">C = {g.cLambda.toFixed(2)}λ</text>
                  <text x={136} y={38} fontSize={9.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">S</text>
                  <text x={66} y={30} textAnchor="middle" fontSize={9.5} fill="var(--c-geom)" fontFamily="var(--f-mono)">L₀={g.l0Lambda.toFixed(3)}λ</text>
                  <text x={34} y={51} fontSize={9} fill="var(--c-current)" fontFamily="var(--f-mono)">α={alphaDeg}°</text>
                </svg>
                <div style={{ fontSize: 11.5, color: 'var(--c-ink2)', lineHeight: '18px' }}>
                  <div>螺距 <b>S = {g.sLambda.toFixed(4)}λ</b></div>
                  <div>单圈长 <b>L₀ = {g.l0Lambda.toFixed(4)}λ</b></div>
                  <div>总轴长 <b>NS = {g.axialLenLambda.toFixed(3)}λ</b></div>
                </div>
              </div>
            )}
          </div>

          {/* Right: Top Axial Polar Cut | Bottom Polarization Ellipse */}
          <div style={{ display: 'grid', gridTemplateRows: '1fr auto', gap: 10 }}>
            <div
              style={{
                background: 'var(--c-panel)',
                border: '1px solid var(--c-rule)',
                borderRadius: 8,
                padding: 10,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', width: '100%', display: 'flex', justifyContent: 'space-between' }}>
                <span>过轴切面极坐标方向图 (0° = +z 轴向)</span>
                <span>{mode === 'normal' ? '侧向最大' : '端射轴向最大'}</span>
              </div>
              <svg width={180} height={164} viewBox="-90 -82 180 164">
                {[0.33, 0.67, 1].map((f) => (
                  <circle key={f} cx={0} cy={0} r={f * 74} fill="none" stroke="var(--c-rule)" strokeDasharray={f < 1 ? '2 2' : undefined} />
                ))}
                <line x1={-78} y1={0} x2={78} y2={0} stroke="var(--c-rule2)" />
                <line x1={0} y1={-78} x2={0} y2={78} stroke="var(--c-rule2)" />
                <polygon
                  points={polarPoly}
                  fill="color-mix(in srgb, var(--c-beam) 20%, transparent)"
                  stroke="var(--c-beam)"
                  strokeWidth={2}
                />
                <text x={4} y={-70} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">+z (轴向)</text>
                <text x={54} y={-4} fontSize={8.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">90° 侧向</text>
              </svg>
            </div>

            {/* Axial Polarization Ellipse Viewer */}
            <div
              style={{
                background: 'var(--c-sunk)',
                border: '1px solid var(--c-rule)',
                borderRadius: 8,
                padding: '8px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <svg width={96} height={86} viewBox="-48 -43 96 86">
                <line x1={-40} y1={0} x2={40} y2={0} stroke="var(--c-rule2)" />
                <line x1={0} y1={-40} x2={0} y2={40} stroke="var(--c-rule2)" />
                <ellipse
                  cx={0}
                  cy={0}
                  rx={ellipseRx}
                  ry={ellipseRy}
                  fill="color-mix(in srgb, var(--c-current) 14%, transparent)"
                  stroke="var(--c-current)"
                  strokeWidth={2}
                />
                {/* Rotation sense indicator arrow */}
                <path
                  d={sense === 'RHCP' ? 'M 0,-34 L 7,-30 L 1,-25' : 'M 0,-34 L -7,-30 L -1,-25'}
                  fill="none"
                  stroke="var(--c-current)"
                  strokeWidth={2}
                  strokeLinecap="round"
                />
                <circle cx={ellipseRx} cy={0} r={3} fill="var(--c-current)" />
              </svg>
              <div style={{ flex: 1, fontSize: 12, lineHeight: '19px', color: 'var(--c-ink2)' }}>
                <div style={{ fontWeight: 700, color: 'var(--c-ink)' }}>
                  {mode === 'normal'
                    ? `法向模极化 (圆极化需 C = ${analysis.normalModeCircularC.toFixed(3)}λ)`
                    : `轴向圆极化：${sense} (${sense === 'RHCP' ? '右手螺旋' : '左手螺旋'})`}
                </div>
                <div className="num" style={{ fontSize: 11.5, marginTop: 2 }}>
                  轴比 AR = <b>{analysis.arLinear.toFixed(3)}</b> ({analysis.arDb.toFixed(2)} dB)
                </div>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                  旋向由绕向决定，与馈电端无关；收发须同旋向。
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sliders */}
        <div className="ctrls" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          <label className="sl" data-tok="geom">
            <span className="lb"><span>单圈周长 C / λ</span><b className="num">{cLambda.toFixed(2)} λ</b></span>
            <input
              type="range"
              min={0.1}
              max={1.6}
              step={0.01}
              value={cLambda}
              onChange={(e) => onChange({ cLambda: parseFloat(e.target.value) })}
            />
          </label>
          <label className="sl">
            <span className="lb"><span>螺旋升角 α</span><b className="num">{alphaDeg.toFixed(1)}° (S={g.sLambda.toFixed(3)}λ)</b></span>
            <input
              type="range"
              min={3}
              max={20}
              step={0.5}
              value={alphaDeg}
              onChange={(e) => onChange({ alphaDeg: parseFloat(e.target.value) })}
            />
          </label>
          <label className="sl" data-tok="beam">
            <span className="lb"><span>圈数 N</span><b className="num">{turns} 圈 (轴长 {g.axialLenLambda.toFixed(2)}λ)</b></span>
            <input
              type="range"
              min={3}
              max={30}
              step={1}
              value={turns}
              onChange={(e) => onChange({ turns: parseInt(e.target.value, 10) })}
            />
          </label>
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div style={{ fontSize: 11, fontFamily: 'var(--f-mono)', color: 'var(--c-ink2)', marginBottom: 4 }}>绕向与旋向</div>
            <div className="seg" role="group" aria-label="螺旋绕向">
              <button type="button" aria-pressed={sense === 'RHCP'} onClick={() => onChange({ sense: 'RHCP' })}>右手 (RHCP)</button>
              <button type="button" aria-pressed={sense === 'LHCP'} onClick={() => onChange({ sense: 'LHCP' })}>左手 (LHCP)</button>
            </div>
          </div>
        </div>

        {/* Readout cards: Side-by-side Model Integral vs Kraus Empirical Formula */}
        <div className="readouts">
          <div className="ro">
            <div className="k">相对相速 p = v/c (HW)</div>
            <div className="v num">{analysis.p.toFixed(4)}</div>
          </div>
          <div className="ro">
            <div className="k">方向性 D (模型积分 vs Kraus)</div>
            <div className="v num">
              {analysis.directivityModelDbi.toFixed(2)} dBi{' '}
              <small style={{ color: 'var(--c-approx)' }}>/ Kraus {kraus.directivityDbi.toFixed(2)}</small>
            </div>
          </div>
          <div className="ro">
            <div className="k">HPBW (模型 vs Kraus)</div>
            <div className="v num">
              {analysis.hpbwModelDeg.toFixed(1)}°{' '}
              <small style={{ color: 'var(--c-approx)' }}>/ {kraus.hpbwDeg.toFixed(1)}°</small>
            </div>
          </div>
          <div className="ro">
            <div className="k">轴比 AR · 旋向</div>
            <div className="v num">{analysis.arDb.toFixed(2)} dB · {sense}</div>
          </div>
          <div className="ro">
            <div className="k">估算输入电阻 (140 C/λ)</div>
            <div className="v num">≈ {analysis.rinEstOhm.toFixed(0)} Ω</div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
