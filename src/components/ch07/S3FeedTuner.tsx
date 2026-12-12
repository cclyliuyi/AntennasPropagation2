import { useEffect, useMemo } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import {
  CH07_FEED_TYPES,
} from '../../data/ch07Data.ts';
import {
  designPatch,
  patchEdgeResistance,
  rinCos2,
  feedPointForR,
  probeReactance,
  sweepResonator,
  computeQBudget,
  coupledFeedResistance,
} from '../../kernel/index.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import { StackupScene, StackupFeedKind } from './StackupScene.tsx';
import { TradeoffTable } from './TradeoffTable.tsx';
import { MathProse } from '../RichText.tsx';

export interface S3State {
  f0Ghz: number;
  epsR: number;
  hMm: number;
  tand: number;
  x0Mm: number;
  feedType: StackupFeedKind;
  rpMm: number;
  couplingRatio: number;
  z0Ohm: number;
}

interface S3FeedTunerProps {
  state: S3State;
  onChange: (next: S3State) => void;
  onGateG2Pass?: () => void;
  g2Passed?: boolean;
}

/**
 * S3: Feed-Point Position & Real-Time S11 Smith Chart Tuner (§7.3, D3, G2, G-06, P5).
 * Enforces Chapter 7 Iron Rule #3 ("Good-looking S11 Trap"): ALWAYS displays radiation efficiency η_rad
 * right alongside S11 and bandwidth readouts!
 */
export function S3FeedTuner({
  state,
  onChange,
  onGateG2Pass,
  g2Passed = false,
}: S3FeedTunerProps) {
  const f0Hz = state.f0Ghz * 1e9;
  const design = useMemo(() => designPatch(f0Hz, state.epsR, state.hMm), [f0Hz, state.epsR, state.hMm]);
  const slotRes = useMemo(
    () => patchEdgeResistance(design.WMm, design.LMm, design.lambda0Mm),
    [design.WMm, design.LMm, design.lambda0Mm],
  );
  const qBudget = useMemo(
    () => computeQBudget(f0Hz, state.epsR, state.hMm, state.tand),
    [f0Hz, state.epsR, state.hMm, state.tand],
  );

  const clampedX0 = Math.max(0, Math.min(design.LMm / 2, state.x0Mm));
  const x0Opt50 = feedPointForR(slotRes.rEdgeOhm, design.LMm, state.z0Ohm);

  const isCoupledFeed = state.feedType === 'proximity' || state.feedType === 'aperture';
  const rinOhm = isCoupledFeed
    ? coupledFeedResistance(slotRes.rEdgeOhm, state.couplingRatio)
    : rinCos2(slotRes.rEdgeOhm, clampedX0, design.LMm);

  const probe = probeReactance(state.hMm, state.rpMm, state.epsR, f0Hz);
  const activeXp = state.feedType === 'probe' ? probe.xpOhm : 0;

  const sweep = useMemo(
    () =>
      sweepResonator({
        f0Hz,
        rinOhm,
        qTotal: qBudget.qT,
        xpAtF0Ohm: activeXp,
        z0: state.z0Ohm,
        nPoints: 201,
      }),
    [f0Hz, rinOhm, qBudget.qT, activeXp, state.z0Ohm],
  );

  // Check G2 Gate: default FR-4 2.45 GHz probe feed, |S11| at f0 <= -20 dB (or pure R_in in [41, 61] Ω)
  const g2Condition =
    Math.abs(state.f0Ghz - 2.45) < 0.05 &&
    Math.abs(state.epsR - 4.4) < 0.1 &&
    (sweep.s11AtF0Db <= -20 || (rinOhm >= 41 && rinOhm <= 61 && sweep.s11MinDb <= -20));

  useEffect(() => {
    if (g2Condition && !g2Passed && onGateG2Pass) {
      onGateG2Pass();
    }
  }, [g2Condition, g2Passed, onGateG2Pass]);

  // Smith Chart SVG coordinates (center 110,110, radius 92)
  const smCx = 110;
  const smCy = 110;
  const smR = 90;

  const smithPathValid = sweep.points
    .filter((p) => p.inValidBand)
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(smCx + p.gammaRe * smR).toFixed(1)} ${(smCy - p.gammaIm * smR).toFixed(1)}`)
    .join(' ');

  const f0Pt = sweep.points[Math.floor(sweep.points.length / 2)];
  const fMinPt = sweep.points.reduce((best, p) => (p.s11Db < best.s11Db ? p : best), sweep.points[0]);

  // S11 vs f plot geometry
  const fMinPlot = sweep.points[0].fGhz;
  const fMaxPlot = sweep.points[sweep.points.length - 1].fGhz;
  const mapX = (f: number) => 38 + ((f - fMinPlot) / Math.max(fMaxPlot - fMinPlot, 1e-6)) * 234;
  const mapY = (db: number) => 16 + (Math.min(0, Math.max(-35, db)) / -35) * 144;

  const s11FullPath = sweep.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.fGhz).toFixed(1)} ${mapY(p.s11Db).toFixed(1)}`)
    .join(' ');
  const s11ValidPath = sweep.points
    .filter((p) => p.inValidBand)
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.fGhz).toFixed(1)} ${mapY(p.s11Db).toFixed(1)}`)
    .join(' ');

  // cos^2 curve path on left panel
  const cos2Path = Array.from({ length: 51 }, (_, i) => {
    const frac = (i / 50) * 0.5;
    const r = rinCos2(slotRes.rEdgeOhm, frac * design.LMm, design.LMm);
    const x = 32 + frac * 2 * 196; // maps [0, L/2] across left half of patch [32, 228]? Let's map [0, L] across [32, 228] -> L/2 is 130
    const px = 32 + frac * 196;
    const py = 198 - (r / Math.max(slotRes.rEdgeOhm, 1)) * 44;
    return `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
  }).join(' ');

  const activeFeedCard = CH07_FEED_TYPES.find((f) => f.id === state.feedType) ?? CH07_FEED_TYPES[1];

  return (
    <MathProse>
    <div className="sb wide" id="sb-S3">
      <div className="sb-head">
        <span className="sb-id">S3</span>
        <span className="sb-title">馈电点位置与 S₁₁ 实时调谐仪</span>
        <span className="sb-sub">cos² 阻抗地图 · Smith 圆图 · S₁₁(f) 与辐射效率并排</span>
        <span className="sp" />
        <span className="model-badge">
          模型层：{isCoupledFeed ? '电路级模型（变压器耦合）' : '谐振器电路模型'}
        </span>
        {!design.modelValid && (
          <span className="model-badge warn">
            <AlertTriangle size={11} /> h/λ₀ = {design.hOverLambda0.toFixed(3)} &gt; 0.05
          </span>
        )}
        <button
          type="button"
          className="ibtn sm"
          onClick={() => onChange({ ...state, x0Mm: Number(x0Opt50.toFixed(2)), feedType: 'probe' })}
        >
          一键对齐 50 Ω ({x0Opt50.toFixed(2)} mm)
        </button>
        <button
          type="button"
          className="ibtn sm ghost"
          onClick={() =>
            onChange({
              f0Ghz: 2.45,
              epsR: 4.4,
              hMm: 1.6,
              tand: 0.02,
              x0Mm: 0,
              feedType: 'probe',
              rpMm: 0.65,
              couplingRatio: 0.39,
              z0Ohm: 50,
            })
          }
        >
          <RotateCcw size={12} /> 回到边缘 x₀=0
        </button>
      </div>

      {/* 3-Column Instrument Deck */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(205px, 1fr))',
          borderBottom: '1px solid var(--c-rule)',
        }}
      >
        {/* Col 1: Patch top-view with feed dot + cos^2 map */}
        <div style={{ padding: 14, borderRight: '1px solid var(--c-rule)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)' }}>
            ① 贴片俯视与 R_in(x₀) 余弦平方地图
          </div>
          <svg
            viewBox="0 0 260 218"
            style={{ width: '100%', height: 210, background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}
            role="img"
            aria-label="贴片俯视馈电点位置与输入电阻 cos² 分布曲线"
          >
            {/* Copper patch */}
            <rect x={32} y={24} width={196} height={106} fill="color-mix(in srgb, var(--c-geom) 20%, var(--c-panel))" stroke="var(--c-ink)" strokeWidth={1.5} />
            {/* Center voltage null line */}
            <line x1={130} y1={24} x2={130} y2={130} stroke="var(--c-ink3)" strokeDasharray="3 3" />
            <text x={130} y={18} textAnchor="middle" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
              中心 L/2（V=0, R=0）
            </text>

            {/* Inset notch geometry if inset feed */}
            {state.feedType === 'inset' && (
              <>
                <rect
                  x={30}
                  y={67}
                  width={Math.max(4, (clampedX0 / design.LMm) * 196)}
                  height={20}
                  fill="var(--c-sunk)"
                  stroke="var(--c-ink)"
                  strokeWidth={1}
                />
                <line
                  x1={6}
                  y1={77}
                  x2={32 + (clampedX0 / design.LMm) * 196}
                  y2={77}
                  stroke="var(--c-current)"
                  strokeWidth={4}
                />
              </>
            )}

            {/* Feed crosshair dot */}
            {!isCoupledFeed && (
              <g transform={`translate(${32 + (clampedX0 / design.LMm) * 196}, 77)`}>
                <line x1={-9} y1={0} x2={9} y2={0} stroke="var(--c-current)" strokeWidth={1.2} />
                <line x1={0} y1={-9} x2={0} y2={9} stroke="var(--c-current)" strokeWidth={1.2} />
                <circle cx={0} cy={0} r={5} fill="var(--c-current)" stroke="var(--c-panel)" strokeWidth={1.4} />
              </g>
            )}

            {/* 50 Ohm marker tick */}
            <line
              x1={32 + (x0Opt50 / design.LMm) * 196}
              y1={130}
              x2={32 + (x0Opt50 / design.LMm) * 196}
              y2={140}
              stroke="var(--c-ok)"
              strokeWidth={1.6}
            />
            <text x={32 + (x0Opt50 / design.LMm) * 196} y={148} textAnchor="middle" fontSize={9} fill="var(--c-ok)" fontFamily="var(--f-mono)">
              50Ω
            </text>

            {/* cos^2 curve mini map below patch */}
            <line x1={32} y1={198} x2={130} y2={198} stroke="var(--c-rule2)" />
            <line x1={32} y1={154} x2={32} y2={198} stroke="var(--c-rule2)" />
            <path d={cos2Path} fill="none" stroke="var(--c-beam)" strokeWidth={1.8} />
            <line
              x1={32}
              y1={198 - (state.z0Ohm / Math.max(slotRes.rEdgeOhm, 1)) * 44}
              x2={130}
              y2={198 - (state.z0Ohm / Math.max(slotRes.rEdgeOhm, 1)) * 44}
              stroke="var(--c-ok)"
              strokeDasharray="2 2"
            />
            {!isCoupledFeed && (
              <circle
                cx={32 + (clampedX0 / design.LMm) * 196}
                cy={198 - (rinOhm / Math.max(slotRes.rEdgeOhm, 1)) * 44}
                r={4}
                fill="var(--c-current)"
              />
            )}
            <text x={250} y={174} textAnchor="end" fontSize={9.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
              R_edge = {slotRes.rEdgeOhm.toFixed(0)} Ω
            </text>
            <text x={250} y={190} textAnchor="end" fontSize={9.5} fill="var(--c-current)" fontFamily="var(--f-mono)">
              当前 R_in = {rinOhm.toFixed(1)} Ω
            </text>
          </svg>

          {!isCoupledFeed ? (
            <label className="sl" data-tok="current">
              <span className="lb">
                <span>馈电点距辐射边 x₀</span>
                <b className="num">
                  {clampedX0.toFixed(2)} mm ({(clampedX0 / design.LMm).toFixed(3)} L)
                </b>
              </span>
              <input
                type="range"
                min={0}
                max={Number((design.LMm / 2).toFixed(2))}
                step={0.05}
                value={clampedX0}
                onChange={(e) => onChange({ ...state, x0Mm: parseFloat(e.target.value) })}
              />
            </label>
          ) : (
            <label className="sl" data-tok="current">
              <span className="lb">
                <span>耦合变压器匝比系数</span>
                <b className="num">{state.couplingRatio.toFixed(2)} → R_in = {rinOhm.toFixed(1)} Ω</b>
              </span>
              <input
                type="range"
                min={0.15}
                max={0.8}
                step={0.01}
                value={state.couplingRatio}
                onChange={(e) => onChange({ ...state, couplingRatio: parseFloat(e.target.value) })}
              />
            </label>
          )}

          {state.feedType === 'probe' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label className="sl" data-tok="geom">
                <span className="lb">
                  <span>探针半径 r_p</span>
                  <b className="num">{state.rpMm.toFixed(2)} mm</b>
                </span>
                <input
                  type="range"
                  min={0.2}
                  max={1.0}
                  step={0.05}
                  value={state.rpMm}
                  onChange={(e) => onChange({ ...state, rpMm: parseFloat(e.target.value) })}
                />
              </label>
              <label className="sl" data-tok="geom">
                <span className="lb">
                  <span>板厚 h</span>
                  <b className="num">{state.hMm.toFixed(2)} mm</b>
                </span>
                <input
                  type="range"
                  min={0.4}
                  max={4.0}
                  step={0.1}
                  value={state.hMm}
                  onChange={(e) => onChange({ ...state, hMm: parseFloat(e.target.value) })}
                />
              </label>
            </div>
          )}

          {state.feedType === 'inset' && (
            <div style={{ fontSize: 11.5, color: 'var(--c-ink3)', lineHeight: '18px' }}>
              注：内嵌馈电此处采用经验 cos² 规律；切口较深时实际更接近 cos⁴，打样前须全波仿真校核。
            </div>
          )}
        </div>

        {/* Col 2: Live Smith Chart (<SmithS11>) */}
        <div style={{ padding: 14, borderRight: '1px solid var(--c-rule)', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
          <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)', width: '100%' }}>
            ② Smith 圆图（Z₀ = {state.z0Ohm} Ω · 内虚圆 VSWR = 2）
          </div>
          <svg
            viewBox="0 0 220 220"
            style={{ width: '100%', maxWidth: 204, aspectRatio: '1 / 1', height: 'auto', background: 'var(--c-sunk)', borderRadius: '50%', border: '1px solid var(--c-rule2)' }}
            role="img"
            aria-label="史密斯圆图阻抗轨迹"
          >
            {/* Outer |Gamma|=1 circle */}
            <circle cx={smCx} cy={smCy} r={smR} fill="var(--c-panel)" stroke="var(--c-ink2)" strokeWidth={1.2} />
            {/* Resistance circles r=0.5, 1, 2 */}
            {[0.5, 1, 2].map((r) => {
              const rad = smR / (1 + r);
              const cx = smCx + (r / (1 + r)) * smR;
              return (
                <circle key={r} cx={cx} cy={smCy} r={rad} fill="none" stroke="var(--c-rule)" strokeWidth={0.9} />
              );
            })}
            {/* Real axis */}
            <line x1={smCx - smR} y1={smCy} x2={smCx + smR} y2={smCy} stroke="var(--c-rule2)" strokeWidth={1} />
            {/* VSWR = 2 circle (|Gamma| = 1/3) */}
            <circle cx={smCx} cy={smCy} r={smR / 3} fill="color-mix(in srgb, var(--c-ok) 8%, transparent)" stroke="var(--c-ok)" strokeWidth={1} strokeDasharray="3 2" />
            {/* Center 50 Ohm cross */}
            <circle cx={smCx} cy={smCy} r={2.5} fill="var(--c-ink3)" />

            {/* Impedance trajectory */}
            <path d={smithPathValid} fill="none" stroke="var(--c-beam)" strokeWidth={2.2} />

            {/* Marker at f0 */}
            {f0Pt && (
              <circle
                cx={smCx + f0Pt.gammaRe * smR}
                cy={smCy - f0Pt.gammaIm * smR}
                r={5}
                fill="var(--c-current)"
                stroke="var(--c-panel)"
                strokeWidth={1.5}
              />
            )}

            <text x={smCx + 6} y={smCy - smR / 3 - 4} fontSize={9} fill="var(--c-ok)" fontFamily="var(--f-mono)">
              VSWR=2
            </text>
            <text x={smCx - smR + 6} y={smCy - 5} fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
              0Ω
            </text>
            <text x={smCx + smR - 14} y={smCy - 5} fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
              ∞
            </text>
            <text x={smCx} y={smCy - smR + 12} textAnchor="middle" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
              +jX (感性)
            </text>
            <text x={smCx} y={smCy + smR - 5} textAnchor="middle" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
              −jX (容性)
            </text>
          </svg>
          <div className="num" style={{ fontSize: 11.5, color: 'var(--c-ink2)', textAlign: 'center' }}>
            红点 = f₀ ({state.f0Ghz.toFixed(2)} GHz)：Z = {rinOhm.toFixed(1)} {activeXp >= 0 ? '+' : ''}j{activeXp.toFixed(1)} Ω
          </div>
        </div>

        {/* Col 3: |S11|(f) curve + Permanent Radiation Efficiency Readout (Iron Rule #3) */}
        <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)' }}>
            ③ |S₁₁|(f) 扫频曲线（超出 ±3/Q 变虚线 · A3）与效率并排
          </div>
          <svg
            viewBox="0 0 288 186"
            style={{ width: '100%', height: 176, background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}
            role="img"
            aria-label="S11 回波损耗随频率变化曲线"
          >
            {/* Horizontal grid lines: 0, -10, -20, -30 dB */}
            {[0, -10, -20, -30].map((db) => {
              const y = mapY(db);
              return (
                <g key={db}>
                  <line
                    x1={38}
                    y1={y}
                    x2={272}
                    y2={y}
                    stroke={db === -10 ? 'var(--c-ok)' : 'var(--c-rule)'}
                    strokeDasharray={db === -10 ? '4 2' : undefined}
                  />
                  <text x={34} y={y + 3} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                    {db}
                  </text>
                </g>
              );
            })}
            <text x={268} y={mapY(-10) - 4} textAnchor="end" fontSize={9} fill="var(--c-ok)" fontFamily="var(--f-mono)">
              −9.5 dB (VSWR=2)
            </text>

            {/* Full out-of-band dashed trace (A3) */}
            <path d={s11FullPath} fill="none" stroke="var(--c-approx)" strokeWidth={1.4} strokeDasharray="4 3" />
            {/* In-band solid trace */}
            <path d={s11ValidPath} fill="none" stroke="var(--c-beam)" strokeWidth={2.3} />

            {/* Marker at fMin */}
            <circle cx={mapX(fMinPt.fGhz)} cy={mapY(fMinPt.s11Db)} r={4.2} fill="var(--c-current)" />

            {/* X-axis frequency ticks */}
            <text x={38} y={176} fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{fMinPlot.toFixed(2)}</text>
            <text x={155} y={176} textAnchor="middle" fontSize={9.5} fill="var(--c-ink)" fontFamily="var(--f-mono)">{state.f0Ghz.toFixed(2)} GHz</text>
            <text x={272} y={176} textAnchor="end" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{fMaxPlot.toFixed(2)}</text>
          </svg>

          {/* Readouts — ALWAYS includes radiation efficiency alongside S11/BW! */}
          <div className="ro-list">
            <div className="ro">
              <span className="k">f₀ 处 |S₁₁| / 最小 |S₁₁|</span>
              <span className={`v${sweep.s11MinDb <= -20 ? ' c-ok' : ''}`}>
                {sweep.s11AtF0Db.toFixed(1)} / {sweep.s11MinDb.toFixed(1)}<small>dB</small>
              </span>
              <span className="s">
                最深点频率 {sweep.fMinGhz.toFixed(4)} GHz（探针电抗 X_p = {activeXp.toFixed(2)} Ω）
              </span>
            </div>
            <div className="ro">
              <span className="k">VSWR ≤ 2 带宽（实测扫频）</span>
              <span className="v">{sweep.fbwPct.toFixed(2)}<small>%</small></span>
              <span className="s">{sweep.bwMhz.toFixed(1)} MHz（总 Q_t = {qBudget.qT.toFixed(1)}）</span>
            </div>
            <div className={`ro${qBudget.etaRadPct < 55 ? ' bad' : ' good'}`}>
              <span className="k">辐射效率 η_rad（核心核验指标）</span>
              <span className="v">{qBudget.etaRadPct.toFixed(1)}<small>%</small></span>
              <span className="s">
                {qBudget.etaRadDb.toFixed(2)} dB · 参见 3.4 节：低 |S₁₁| 并不等同于高辐射效率
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Four Feed-Type Structural Cards + Mini Stackup + Tradeoff Table */}
      <div style={{ padding: 16, display: 'grid', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <strong style={{ fontSize: 13 }}>四种经典馈电方式对比（点击切换上方叠层与调谐模型）</strong>
          <div className="seg" role="group" aria-label="切换四种馈电方式">
            {CH07_FEED_TYPES.map((ft) => (
              <button
                key={ft.id}
                type="button"
                aria-pressed={state.feedType === ft.id}
                onClick={() => onChange({ ...state, feedType: ft.id as StackupFeedKind })}
              >
                {ft.name}
              </button>
            ))}
          </div>
        </div>

        <div
          style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.05fr) minmax(0, 1fr)', gap: 16, alignItems: 'stretch' }}
          className="cols-2"
        >
          <StackupScene
            WMm={design.WMm}
            LMm={design.LMm}
            hMm={state.hMm}
            epsR={state.epsR}
            feedType={state.feedType}
            x0Mm={clampedX0}
            compact
          />
          <div
            style={{
              padding: '14px 16px',
              background: 'var(--c-sunk)',
              border: '1px solid var(--c-rule)',
              borderRadius: 6,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <div style={{ fontWeight: 600, fontSize: 14.5, lineHeight: 1.4 }}>
              {activeFeedCard.name}{' '}
              <span className="num" style={{ fontSize: 11.5, color: 'var(--c-ink3)', fontWeight: 400 }}>
                {activeFeedCard.en}
              </span>
            </div>
            <div style={{ fontSize: 13.5, color: 'var(--c-ink)', lineHeight: 1.6 }}>
              {activeFeedCard.oneLiner}
            </div>
            <div style={{ fontSize: 12.8, color: 'var(--c-ink2)', lineHeight: 1.7 }}>
              <div>
                <strong style={{ color: 'var(--c-ink)' }}>优势：</strong>
                {activeFeedCard.pros}
              </div>
              <div style={{ marginTop: 4 }}>
                <strong style={{ color: 'var(--c-ink)' }}>代价：</strong>
                {activeFeedCard.cons}
              </div>
            </div>
          </div>
        </div>

        <TradeoffTable
          title="四种馈电方式代价表"
          rows={CH07_FEED_TYPES.map((ft) => ({
            method: ft.name,
            bandwidth: ft.bwArrow,
            efficiency: ft.effArrow,
            complexity: ft.compArrow,
          }))}
        />
      </div>

      <KernelPeek
        modelName={isCoupledFeed ? '电路级模型（变压器耦合并联谐振器）' : '谐振器电路模型（并联 RLC + 探针电抗）'}
        validity="单一孤立模式且 |f − f₀|/f₀ ≲ 3/Q（超出范围曲线显示为虚线）；h/λ₀ ≲ 0.05。模型估算，打样前须全波仿真与矢量网络分析仪实测调谐。"
        formulas={[
          'R_in(x₀) = R_edge cos²(π x₀ / L)',
          'Z_in(f) = j X_p + R_in / [1 + j Q_t (f/f₀ − f₀/f)]',
          'X_p ≈ (η₀ k₀ h / 2π) [ln(2 / k r_p) − 0.5772]',
        ]}
        metrics={[
          { label: 'R_in', value: `${rinOhm.toFixed(1)} Ω` },
          { label: 'X_p', value: `${activeXp.toFixed(2)} Ω (${probe.lpNh.toFixed(3)} nH)` },
          { label: 'S11_min', value: `${sweep.s11MinDb.toFixed(1)} dB @ ${sweep.fMinGhz.toFixed(3)} GHz` },
          { label: 'FBW / η_rad', value: `${sweep.fbwPct.toFixed(2)}% / ${qBudget.etaRadPct.toFixed(1)}%` },
        ]}
      />
    </div>
      </MathProse>
  );
}
