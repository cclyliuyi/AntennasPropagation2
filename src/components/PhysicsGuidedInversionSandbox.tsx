import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import {
  DEFAULT_ARRAY_INVERSION_PARAMS,
  runArrayInversionComparison,
  type ArrayInversionParams,
  type ArrayInversionResult,
} from '../kernel/aiPhysics/arrayInversion.ts';
import { Formula } from './Formula.tsx';
import { HardwareSpecimenStrip } from './HardwareSpecimenStrip.tsx';
import { SANDBOX_HARDWARE } from '../data/hardwareRealismCatalog.ts';

interface PresetOption {
  id: string;
  label: string;
  desc: string;
  patch: Partial<ArrayInversionParams>;
}

const PRESETS: PresetOption[] = [
  {
    id: 'default',
    label: '标准窄角观测（默认）',
    desc: 'M=12，±35°，SNR=20 dB，λ=10⁻²',
    patch: { ...DEFAULT_ARRAY_INVERSION_PARAMS },
  },
  {
    id: 'noisy-narrow',
    label: '强噪声窄角外推',
    desc: 'M=10，±25°，SNR=12 dB，揭示黑箱外推失稳',
    patch: {
      sampleCount: 10,
      obsHalfAngleDeg: 25,
      snrDb: 12,
      log10LambdaReg: -1.5,
    },
  },
  {
    id: 'noiseless-exact',
    label: '无噪满秩理论校验',
    desc: 'M=16，±45°，SNR=∞，λ=10⁻¹⁰',
    patch: {
      sampleCount: 16,
      obsHalfAngleDeg: 45,
      snrDb: Number.POSITIVE_INFINITY,
      log10LambdaReg: -10,
    },
  },
  {
    id: 'under-reg',
    label: '正则化不足对照',
    desc: 'M=12，±30°，SNR=15 dB，λ=10⁻⁵',
    patch: {
      sampleCount: 12,
      obsHalfAngleDeg: 30,
      snrDb: 15,
      log10LambdaReg: -5,
    },
  },
];

const DB_MIN = -45;

function buildPolyline(
  pts: Array<{ thetaDeg: number; db: number }>,
  xScale: (deg: number) => number,
  yScale: (db: number) => number
): string {
  return pts
    .map((p) => `${xScale(p.thetaDeg).toFixed(1)},${yScale(p.db).toFixed(1)}`)
    .join(' ');
}

interface PhysicsGuidedInversionSandboxProps {
  onResultChange?: (result: ArrayInversionResult) => void;
  preset?: ArrayInversionParams;
}

export function PhysicsGuidedInversionSandbox({
  onResultChange, preset,
}: PhysicsGuidedInversionSandboxProps) {
  const [params, setParams] = useState<ArrayInversionParams>(preset ?? DEFAULT_ARRAY_INVERSION_PARAMS);
  const [activePreset, setActivePreset] = useState(preset ? 'custom' : 'default');
  const [guess, setGuess] = useState<'phys' | 'poly' | null>(null);
  const [revealed, setRevealed] = useState(false);

  function hideTruth() {
    setGuess(null);
    setRevealed(false);
  }

  useEffect(() => {
    if (!preset) return;
    setParams(preset);
    setActivePreset('custom');
    hideTruth();
  }, [preset]);

  const result = useMemo(() => runArrayInversionComparison(params), [params]);

  useEffect(() => {
    onResultChange?.(result);
  }, [result, onResultChange]);

  const updateParam = <K extends keyof ArrayInversionParams>(
    key: K,
    value: ArrayInversionParams[K]
  ) => {
    hideTruth();
    setActivePreset('custom');
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (p: PresetOption) => {
    hideTruth();
    setActivePreset(p.id);
    setParams((prev) => ({ ...prev, ...p.patch }));
  };

  // Keep the test direction strictly outside the sampled sector on the 0.5° grid.
  const limit = result.params.obsHalfAngleDeg;
  const probeDeg = limit < 60 ? 60 : Math.round(limit + 90) / 2;
  const probe = result.curve.find(pt => pt.thetaDeg === probeDeg)!;
  const physError = Math.abs(probe.physDb - probe.trueDb);
  const polyError = Math.abs(probe.bbDb - probe.trueDb);
  const winner = Math.abs(physError - polyError) < 0.005 ? null : physError < polyError ? 'phys' : 'poly';
  const changePct = result.extrapRmseReductionPct;

  // SVG plot geometry
  const W = 720;
  const H = 355;
  const padL = 52;
  const padR = 22;
  const padT = 30;
  const padB = 40;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xScale = (deg: number) => padL + ((deg + 90) / 180) * plotW;
  // Keep even a divergent fit visible, including the default +21.1 dB prediction.
  const peak = Math.max(result.physicsMetrics.peakDb, result.blackBoxMetrics.peakDb,
    ...result.samples.map(s => s.measuredDb));
  const dbMax = Math.max(15, Math.ceil((peak + 1) / 15) * 15);
  const yScale = (db: number) =>
    padT + ((dbMax - Math.max(DB_MIN, db)) / (dbMax - DB_MIN)) * plotH;

  const obsLeftX = xScale(-result.params.obsHalfAngleDeg);
  const obsRightX = xScale(result.params.obsHalfAngleDeg);

  const truePath = buildPolyline(
    result.curve.map((c) => ({ thetaDeg: c.thetaDeg, db: c.trueDb })),
    xScale,
    yScale
  );
  const physPath = buildPolyline(
    result.curve.map((c) => ({ thetaDeg: c.thetaDeg, db: c.physDb })),
    xScale,
    yScale
  );
  const bbPath = buildPolyline(
    result.curve.map((c) => ({ thetaDeg: c.thetaDeg, db: c.bbDb })),
    xScale,
    yScale
  );

  const yTicks = Array.from({ length: (dbMax - DB_MIN) / 15 + 1 }, (_, i) => dbMax - 15 * i);
  const xTicks = [-90, -60, -30, 0, 30, 60, 90];

  const snrDisplay = Number.isFinite(result.params.snrDb)
    ? `${result.params.snrDb.toFixed(0)} dB`
    : '∞（无噪）';

  const lambdaDisplay = `10^(${result.params.log10LambdaReg.toFixed(1)})`;

  return (
    <div
      className="t2-sandbox"
      id="sb-t2-ai-inversion"
      data-testid="ai-physics-inversion-sandbox"
    >
      <div className="t2-sandbox-head">
        <div>
          <div className="t2-sandbox-kicker">
            物理引导反演 · {result.params.nElements} 元均匀直线阵 · 仿真采样
          </div>
          <h3>只测到 ±{limit}°，谁能预测 {probeDeg}° 的场强？</h3>
        </div>
        <button
          type="button"
          className="ibtn sm ghost"
          onClick={() => applyPreset(PRESETS[0])}
        >
          <RotateCcw size={13} />
          恢复默认
        </button>
      </div>

      <HardwareSpecimenStrip
        specimen={SANDBOX_HARDWARE.PhysicsGuidedInversionSandbox}
        variant="sandbox"
        liveStatus={`仿真采样窗口 ±${limit}° · 样本数 M = ${result.params.sampleCount} · 两种方法使用同一组复电场样本`}
      />

      <div className="t2-preset-bar" role="group" aria-label="预设实验工况">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`t2-preset-btn ${activePreset === p.id ? 'on' : ''}`}
            onClick={() => applyPreset(p)}
            title={p.desc}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Main SVG Pattern Overlay */}
      <div className="t2-plot-frame" style={{background: 'var(--c-sheet, var(--c-paper))'}}>
        <div className="t2-plot-legend">
          {revealed && <span className="t2-leg-item">
            <i className="t2-sw-true" /> 参考真值 <Formula tex="F_{\mathrm{true}}(\theta)" />
          </span>}
          <span className="t2-leg-item">
            <i className="t2-sw-phys" /> 阵流形与 Tikhonov 正则化
          </span>
          <span className="t2-leg-item">
            <i className="t2-sw-bb" /> 多项式拟合
          </span>
          <span className="t2-leg-item">
            <i className="t2-sw-dot" /> 仿真样本（<span className="num">M={result.params.sampleCount}</span>）
          </span>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="t2-svg"
          role="img"
          aria-label={`阵流形与多项式外推方向图，测试角 ${probeDeg}°，${revealed ? '显示真值' : '真值尚未揭晓'}`}
        >
          {/* Extrapolation blind zones (left & right shaded) */}
          <rect
            x={padL}
            y={padT}
            width={Math.max(0, obsLeftX - padL)}
            height={plotH}
            fill="color-mix(in srgb, var(--c-warn) 7%, transparent)"
          />
          <rect
            x={obsRightX}
            y={padT}
            width={Math.max(0, padL + plotW - obsRightX)}
            height={plotH}
            fill="color-mix(in srgb, var(--c-warn) 7%, transparent)"
          />
          {/* Interpolation observation zone */}
          <rect
            x={obsLeftX}
            y={padT}
            width={Math.max(0, obsRightX - obsLeftX)}
            height={plotH}
            fill="color-mix(in srgb, var(--c-beam) 6%, transparent)"
          />

          {/* Zone labels */}
          <text
            x={(obsLeftX + obsRightX) / 2}
            y={padT - 11}
            textAnchor="middle"
            className="t2-svg-zone-label is-obs"
          >
            观测区 ±{limit}°
          </text>
          {obsLeftX - padL > 68 && (
            <text
              x={(padL + obsLeftX) / 2}
              y={padT - 11}
              textAnchor="middle"
              className="t2-svg-zone-label is-ext"
            >
              盲区外推
            </text>
          )}
          <text x={xScale(probeDeg)} y={padT - 11} textAnchor="middle" fill="var(--c-ink)" fontSize="15">
            {probeDeg}°
          </text>

          {/* Horizontal grid lines */}
          {yTicks.map((db) => {
            const y = yScale(db);
            return (
              <g key={db}>
                <line
                  x1={padL}
                  y1={y}
                  x2={padL + plotW}
                  y2={y}
                  stroke={db === 0 ? 'var(--c-rule2)' : 'var(--c-rule)'}
                  strokeDasharray={db === 0 ? '4 3' : undefined}
                  strokeWidth={db === 0 ? 1.1 : 0.8}
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="t2-svg-axis"
                >
                  {db > 0 ? `+${db}` : db}
                </text>
              </g>
            );
          })}

          {/* Vertical grid lines */}
          {xTicks.map((deg) => {
            const x = xScale(deg);
            return (
              <g key={deg}>
                <line
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={padT + plotH}
                  stroke="var(--c-rule)"
                  strokeWidth={0.7}
                />
                <text
                  x={x}
                  y={padT + plotH + 16}
                  textAnchor="middle"
                  className="t2-svg-axis"
                >
                  {deg}°
                </text>
              </g>
            );
          })}

          {/* Observation boundary vertical rules */}
          <line
            x1={obsLeftX}
            y1={padT}
            x2={obsLeftX}
            y2={padT + plotH}
            stroke="var(--c-beam)"
            strokeWidth={1.2}
            strokeDasharray="4 3"
          />
          <line
            x1={obsRightX}
            y1={padT}
            x2={obsRightX}
            y2={padT + plotH}
            stroke="var(--c-beam)"
            strokeWidth={1.2}
            strokeDasharray="4 3"
          />

          {/* Probe angle lies strictly outside the measured sector. */}
          <line
            x1={xScale(probeDeg)}
            y1={padT}
            x2={xScale(probeDeg)}
            y2={padT + plotH}
            stroke="var(--c-ink)"
            strokeWidth={1.2}
            strokeDasharray="3 3"
          />
          <polyline
            fill="none"
            stroke="var(--c-warn)"
            strokeWidth={2}
            strokeDasharray="7 3"
            points={bbPath}
          />
          <polyline
            fill="none"
            stroke="var(--c-beam)"
            strokeWidth={2.4}
            points={physPath}
          />
          <circle cx={xScale(probeDeg)} cy={yScale(probe.physDb)} r={4.5} fill="var(--c-beam)" />
          <circle cx={xScale(probeDeg)} cy={yScale(probe.bbDb)} r={4.5} fill="var(--c-warn)" />
          {revealed && <>
            <polyline
              data-testid="inversion-reference"
              fill="none"
              stroke="var(--c-ink)"
              strokeWidth={2}
              strokeDasharray="4 4"
              points={truePath}
            />
            <circle cx={xScale(probeDeg)} cy={yScale(probe.trueDb)} r={7}
              fill="none" stroke="var(--c-ink)" strokeWidth={2} />
          </>}

          {/* Sample points */}
          {result.samples.map((s, idx) => (
            <circle
              key={idx}
              cx={xScale(s.thetaDeg)}
              cy={yScale(s.measuredDb)}
              r={3.3}
              fill="var(--c-panel)"
              stroke="var(--c-ink)"
              strokeWidth={1.6}
            />
          ))}

          {/* Axis captions */}
          <text
            x={padL + plotW / 2}
            y={H - 6}
            textAnchor="middle"
            className="t2-svg-caption"
          >
            方位观测角 θ（°）
          </text>
          <text
            x={14}
            y={padT + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 14 ${padT + plotH / 2})`}
            className="t2-svg-caption"
          >
            归一化方向图幅度（dB）
          </text>
        </svg>
        <small style={{display:'block', color:'var(--c-ink2)'}}>
          0 dB 对应原阵列主瓣峰值。图中低于 −45 dB 的部分画在下边界。{limit >= 60 && '60° 已进入观测区，测试点移到右侧盲区中央。'}
        </small>
        <div style={{ marginBlock: '10px 8px' }}>
          在 <strong>{probeDeg}°</strong>，阵流形预测 <strong style={{color:'var(--c-beam)'}}>{probe.physDb.toFixed(2)} dB</strong>，
          多项式预测 <strong style={{color:'var(--c-warn)'}}>{probe.bbDb.toFixed(2)} dB</strong>。
          {!revealed && '哪一个更接近真值？'}
        </div>
        <div className="t2-preset-bar" role="group" aria-label="预测盲区场强">
          {!revealed && (['phys', 'poly'] as const).map(choice =>
            <button key={choice} type="button" aria-pressed={guess === choice}
              className={'t2-preset-btn' + (guess === choice ? ' on' : '')}
              onClick={() => setGuess(choice)}>
              {choice === 'phys' ? '阵流形更接近' : '多项式更接近'}
            </button>)}
          <button type="button" className="t2-preset-btn on"
            onClick={() => revealed ? hideTruth() : setRevealed(true)}>
            {revealed ? '重新盲测' : '揭晓 ' + probeDeg + '°'}
          </button>
        </div>
        <div role="status">
          {revealed && <div style={{ marginTop: 8 }}>
            <strong>{probeDeg}° 的真值为 {probe.trueDb.toFixed(2)} dB。</strong>
            阵流形偏差 {physError.toFixed(2)} dB，多项式偏差 {polyError.toFixed(2)} dB。
            {winner === null ? '两者在这个角度很接近。'
              : (guess ? guess === winner ? '你选对了。' : '这次要修正判断。' : '') +
                (winner === 'phys' ? '阵流形' : '多项式') + '在这个角度更接近真值。'}
            这个角度的胜负能代表整个盲区吗？再看下表的外推误差。
          </div>}
        </div>
      </div>

      {/* 4 Controls */}
      <div className="t2-controls-grid">
        <label className="t2-slider-field">
          <div className="t2-slider-head">
            <span>观测样本数 <Formula tex="M" /></span>
            <strong className="num">{result.params.sampleCount} 点</strong>
          </div>
          <input
            type="range"
            min={6}
            max={24}
            step={1}
            value={result.params.sampleCount}
            onChange={(e) => updateParam('sampleCount', Number(e.target.value))}
          />
        </label>

        <label className="t2-slider-field">
          <div className="t2-slider-head">
            <span>观测半角 <Formula tex="\theta_{\mathrm{obs}}" /></span>
            <strong className="num">±{result.params.obsHalfAngleDeg}°</strong>
          </div>
          <input
            type="range"
            min={20}
            max={70}
            step={1}
            value={result.params.obsHalfAngleDeg}
            onChange={(e) => updateParam('obsHalfAngleDeg', Number(e.target.value))}
          />
        </label>

        <label className="t2-slider-field">
          <div className="t2-slider-head">
            <span>测量信噪比 <Formula tex="\mathrm{SNR}" /></span>
            <strong className="num">{snrDisplay}</strong>
          </div>
          <input
            type="range"
            min={5}
            max={40}
            step={1}
            value={Number.isFinite(result.params.snrDb) ? result.params.snrDb : 40}
            onChange={(e) => updateParam('snrDb', Number(e.target.value))}
          />
        </label>

        <label className="t2-slider-field">
          <div className="t2-slider-head">
            <span>正则化强度 <Formula tex="\lg\lambda_{\mathrm{reg}}" /></span>
            <strong className="num">{lambdaDisplay}</strong>
          </div>
          <input
            type="range"
            min={-10}
            max={0}
            step={0.1}
            value={result.params.log10LambdaReg}
            onChange={(e) => updateParam('log10LambdaReg', Number(e.target.value))}
          />
        </label>
      </div>

      {revealed && <>
      <div className="t2-audit-wrap">
        <table className="t2-audit-table">
          <thead>
            <tr>
              <th>反演模型</th>
              <th>内插 RMSE</th>
              <th>外推 RMSE</th>
              <th>功率比 / 峰值</th>
              <th>偏差检查</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>物理引导反演</strong>
                <div className="t2-audit-sub">
                  <Formula tex="(\tfrac{1}{M}\boldsymbol{A}^{\mathrm{H}}\boldsymbol{A}+\lambda\boldsymbol{I})^{-1}\tfrac{1}{M}\boldsymbol{A}^{\mathrm{H}}\boldsymbol{y}" />
                </div>
              </td>
              <td className="num">{result.physicsMetrics.interpRmse.toFixed(4)}</td>
              <td className="num">
                <strong>{result.physicsMetrics.extrapRmse.toFixed(4)}</strong>
              </td>
              <td className="num">
                <div>{result.physicsMetrics.powerRatio.toFixed(3)}</div>
                <div className="t2-audit-sub">{result.physicsMetrics.peakDb.toFixed(2)} dB</div>
              </td>
              <td>
                {result.physicsMetrics.hasViolation ? (
                  <span className="t2-audit-status is-warn">
                    <AlertTriangle size={14} /> <span>功率比或峰值超出参考范围</span>
                  </span>
                ) : (
                  <span className="t2-audit-status is-ok">
                    <CheckCircle2 size={14} /> <span>在参考范围内</span>
                  </span>
                )}
              </td>
            </tr>
            <tr>
              <td>
                <strong>多项式拟合</strong>
                <div className="t2-audit-sub">高阶多项式最小二乘（无先验）</div>
              </td>
              <td className="num">{result.blackBoxMetrics.interpRmse.toFixed(4)}</td>
              <td className="num">
                {result.blackBoxMetrics.extrapRmse > 100
                  ? `${result.blackBoxMetrics.extrapRmse.toExponential(2)}`
                  : result.blackBoxMetrics.extrapRmse.toFixed(4)}
              </td>
              <td className="num">
                <div>
                  {result.blackBoxMetrics.powerRatio > 100
                    ? `${result.blackBoxMetrics.powerRatio.toExponential(2)}`
                    : result.blackBoxMetrics.powerRatio.toFixed(3)}
                </div>
                <div className="t2-audit-sub">
                  {result.blackBoxMetrics.peakDb > 60
                    ? '> +60 dB'
                    : `${result.blackBoxMetrics.peakDb >= 0 ? '+' : ''}${result.blackBoxMetrics.peakDb.toFixed(2)} dB`}
                </div>
              </td>
              <td>
                {result.blackBoxMetrics.hasViolation ? (
                  <span className="t2-audit-status is-warn">
                    <AlertTriangle size={14} /> <span>功率比或峰值超出参考范围</span>
                  </span>
                ) : (
                  <span className="t2-audit-status is-ok">
                    <CheckCircle2 size={14} /> <span>在参考范围内</span>
                  </span>
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="t2-takeaway">
        <strong>把整个盲区的复电场逐点比较。</strong>
        阵流形的外推均方根误差（RMSE）{Math.abs(changePct) < .05
          ? '与多项式相近'
          : '比多项式' + (changePct > 0 ? '低 ' : '高 ') + Math.abs(changePct).toFixed(1) + '%'}，
        阵元复激励的相对误差为 {(result.weightRelError * 100).toFixed(2)}%。
        <div>功率比按重建与真值的 |F|² 分别对 sin θ 积分后相除。比值超出 0.75～1.25 或峰值超过 +6 dB 时提示复核。
          这是本例的检查范围。引入阵列几何可以限制外推形状，仍须用独立测量检验预测。</div>
      </div>
      </>}
    </div>
  );
}
