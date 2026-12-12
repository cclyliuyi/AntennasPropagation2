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
const DB_MAX = 18;

function clampDb(db: number): number {
  return Math.max(DB_MIN, Math.min(DB_MAX, db));
}

function buildPolyline(
  pts: Array<{ thetaDeg: number; db: number }>,
  xScale: (deg: number) => number,
  yScale: (db: number) => number
): string {
  return pts
    .map((p) => `${xScale(p.thetaDeg).toFixed(1)},${yScale(clampDb(p.db)).toFixed(1)}`)
    .join(' ');
}

interface PhysicsGuidedInversionSandboxProps {
  onResultChange?: (result: ArrayInversionResult) => void;
}

export function PhysicsGuidedInversionSandbox({
  onResultChange,
}: PhysicsGuidedInversionSandboxProps) {
  const [params, setParams] = useState<ArrayInversionParams>({
    ...DEFAULT_ARRAY_INVERSION_PARAMS,
  });
  const [activePreset, setActivePreset] = useState<string>('default');

  const result = useMemo(() => runArrayInversionComparison(params), [params]);

  useEffect(() => {
    onResultChange?.(result);
  }, [result, onResultChange]);

  const updateParam = <K extends keyof ArrayInversionParams>(
    key: K,
    value: ArrayInversionParams[K]
  ) => {
    setActivePreset('custom');
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (p: PresetOption) => {
    setActivePreset(p.id);
    setParams((prev) => ({ ...prev, ...p.patch }));
  };

  // SVG plot geometry
  const W = 720;
  const H = 310;
  const padL = 52;
  const padR = 22;
  const padT = 22;
  const padB = 40;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xScale = (deg: number) => padL + ((deg + 90) / 180) * plotW;
  const yScale = (db: number) =>
    padT + ((DB_MAX - db) / (DB_MAX - DB_MIN)) * plotH;

  const obsLeftX = xScale(-result.params.obsHalfAngleDeg);
  const obsRightX = xScale(result.params.obsHalfAngleDeg);
  const yZeroDb = yScale(0);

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

  const yTicks = [15, 0, -15, -30, -45];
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
            AI 时代物理引导反演实验室 · 8 元 ULA 实测稀疏采样重建
          </div>
          <h3>物理先验阵流形反演 vs. 无约束黑箱代理模型</h3>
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
        liveStatus={`实测采样窗口 ±${result.params.obsHalfAngleDeg}° · 样本数 M = ${result.params.sampleCount} · 物理正则化反演 vs. 无约束黑箱外推`}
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
      <div className="t2-plot-frame">
        <div className="t2-plot-legend">
          <span className="t2-leg-item">
            <i className="t2-sw-true" /> 真实方向图 <Formula tex="F_{\mathrm{true}}(\theta)" />
          </span>
          <span className="t2-leg-item">
            <i className="t2-sw-phys" /> 物理引导反演（阵流形 + Tikhonov）
          </span>
          <span className="t2-leg-item">
            <i className="t2-sw-bb" /> 无约束黑箱多项式拟合
          </span>
          <span className="t2-leg-item">
            <i className="t2-sw-dot" /> 含噪实测样本（<span className="num">M={result.params.sampleCount}</span>）
          </span>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="t2-svg"
          role="img"
          aria-label="物理引导阵流形反演与无约束黑箱多项式拟合方向图对比"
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
            y={padT + 14}
            textAnchor="middle"
            className="t2-svg-zone-label is-obs"
          >
            训练观测内插区（±{result.params.obsHalfAngleDeg}°）
          </text>
          {obsLeftX - padL > 68 && (
            <text
              x={(padL + obsLeftX) / 2}
              y={padT + 14}
              textAnchor="middle"
              className="t2-svg-zone-label is-ext"
            >
              盲区外推
            </text>
          )}
          {padL + plotW - obsRightX > 68 && (
            <text
              x={(obsRightX + padL + plotW) / 2}
              y={padT + 14}
              textAnchor="middle"
              className="t2-svg-zone-label is-ext"
            >
              盲区外推
            </text>
          )}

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

          {/* +6 dB unphysical threshold reference */}
          <line
            x1={padL}
            y1={yScale(6)}
            x2={padL + plotW}
            y2={yScale(6)}
            stroke="var(--c-warn)"
            strokeWidth={0.9}
            strokeDasharray="2 4"
            opacity={0.7}
          />
          <text
            x={padL + plotW - 4}
            y={yScale(6) - 4}
            textAnchor="end"
            className="t2-svg-note"
            fill="var(--c-warn)"
          >
            +6 dB 物理越界红线（相对主瓣 0 dB）
          </text>

          {/* 0 dB label */}
          <text
            x={padL + 6}
            y={yZeroDb - 4}
            className="t2-svg-note"
            fill="var(--c-ink3)"
          >
            主瓣归一化基准 0 dB
          </text>

          {/* Curves: True -> Black-box -> Physics-guided */}
          <polyline
            fill="none"
            stroke="var(--c-ink3)"
            strokeWidth={1.7}
            strokeDasharray="5 4"
            points={truePath}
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

          {/* Sample points */}
          {result.samples.map((s, idx) => (
            <circle
              key={idx}
              cx={xScale(s.thetaDeg)}
              cy={yScale(clampDb(s.measuredDb))}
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
            min={-5}
            max={0}
            step={0.1}
            value={Math.max(-5, result.params.log10LambdaReg)}
            onChange={(e) => updateParam('log10LambdaReg', Number(e.target.value))}
          />
        </label>
      </div>

      {/* Physical Conservation Audit Table */}
      <div className="t2-audit-wrap">
        <table className="t2-audit-table">
          <thead>
            <tr>
              <th>反演模型</th>
              <th>内插 RMSE</th>
              <th>外推 RMSE</th>
              <th>功率比 / 峰值</th>
              <th>物理守恒校验</th>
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
                    <AlertTriangle size={14} /> <span>正则化偏弱致功率偏差</span>
                  </span>
                ) : (
                  <span className="t2-audit-status is-ok">
                    <CheckCircle2 size={14} /> <span>满足阵流形与功率守恒</span>
                  </span>
                )}
              </td>
            </tr>
            <tr>
              <td>
                <strong>无约束黑箱代理</strong>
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
                    <AlertTriangle size={14} /> <span>违背功率守恒（盲区发散）</span>
                  </span>
                ) : (
                  <span className="t2-audit-status is-ok">
                    <CheckCircle2 size={14} /> <span>当前宽窗内尚未发散</span>
                  </span>
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="t2-takeaway">
        <strong>物理审计结论：</strong>
        在当前工况下，物理引导模型将盲区外推 RMSE 较无约束黑箱降低了{' '}
        <span className="num">
          {Math.max(0, result.extrapRmseReductionPct).toFixed(1)}%
        </span>
        （阵元复激励相对重构误差{' '}
        <span className="num">{(result.weightRelError * 100).toFixed(2)}%</span>
        ）。训练区内拟合误差小绝不代表外推安全——把麦克斯韦空间采样阵流形嵌入求解器，才是 AI 时代电磁计算的可靠性底线。
      </div>
    </div>
  );
}
