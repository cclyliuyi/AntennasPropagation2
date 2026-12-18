import { useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  DEFAULT_ISAC_PARAMS,
  evaluateIsacTradeoff,
  type IsacParams,
  type IsacResult,
} from '../kernel/frontier6g/isacTradeoff.ts';
import { Formula } from './Formula.tsx';

interface IsacTradeoffSandboxProps {
  onResultChange?: (result: IsacResult) => void;
}

export function IsacTradeoffSandbox({ onResultChange }: IsacTradeoffSandboxProps) {
  const [params, setParams] = useState<IsacParams>({ ...DEFAULT_ISAC_PARAMS });

  const result = useMemo(() => evaluateIsacTradeoff(params), [params]);

  useEffect(() => {
    onResultChange?.(result);
  }, [result, onResultChange]);

  // SVG Pareto Frontier Geometry: X = Comm Rate (Gbps), Y = Sensing Precision 1/sigma_R (m^-1)
  const W = 680;
  const H = 290;
  const padL = 62;
  const padR = 26;
  const padT = 22;
  const padB = 42;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxRate = Math.max(
    0.5,
    ...result.isacFrontier.map((p) => p.commRateGbps)
  ) * 1.08;
  // Anchor the vertical scale at 60 m when moving the target away.
  const referencePrec = Math.max(...result.isacFrontier.map(p=>p.sensingPrecisionInvM))
    * (result.params.targetRangeM / 60) ** 2;
  const maxPrec = Math.max(
    referencePrec,
    1,
    ...result.isacFrontier.map((p) => p.sensingPrecisionInvM)
  ) * 1.12;

  const xScale = (rate: number) => padL + (rate / maxRate) * plotW;
  const yScale = (prec: number) => padT + (1 - prec / maxPrec) * plotH;

  const isacPath = result.isacFrontier
    .map(
      (pt) =>
        `${xScale(pt.commRateGbps).toFixed(1)},${yScale(pt.sensingPrecisionInvM).toFixed(1)}`
    )
    .join(' ');

  const tdmaPath = result.tdmaFrontier
    .map(
      (pt) =>
        `${xScale(pt.commRateGbps).toFixed(1)},${yScale(pt.sensingPrecisionInvM).toFixed(1)}`
    )
    .join(' ');

  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * maxRate);
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * maxPrec);

  return (
    <div
      className="t2-sandbox"
      id="sb-t2-isac-tradeoff"
      data-testid="isac-tradeoff-sandbox"
    >
      <div className="t2-sandbox-head">
        <div>
          <div className="t2-sandbox-kicker">
            6G 前沿主线 · 通感一体化（ISAC）通信速率与雷达测距精度帕累托权衡
          </div>
          <h3>同一副毫米波阵列，测距精度相同时能传多快？</h3>
        </div>
        <button
          type="button"
          className="ibtn sm ghost"
          onClick={() => setParams({ ...DEFAULT_ISAC_PARAMS })}
        >
          <RotateCcw size={13} />
          恢复 28 GHz 基准
        </button>
      </div>

      {/* KPI Cards */}
      <div className="t2-kpi-grid">
        <div className="t2-kpi-card">
          <span>下行通信速率 <Formula tex="C(\rho)" /></span>
          <strong className="num c-beam">
            {result.current.commRateGbps.toFixed(2)} Gbps
          </strong>
          <small>
            通信 SNR <span className="num">{result.current.commSnrDb.toFixed(1)} dB</span> · 容量较 TDMA 高{' '}
            <span className="num">+{result.rateGainOverTdmaPct.toFixed(1)}%</span>
          </small>
        </div>

        <div className="t2-kpi-card">
          <span>雷达测距下界 <Formula tex="\sigma_R(\rho)" /></span>
          <strong className="num c-ok">
            {result.current.rangingCrlbCm < 100
              ? `${result.current.rangingCrlbCm.toFixed(2)} cm`
              : `${result.current.rangingCrlbM.toFixed(2)} m`}
          </strong>
          <small>
            回波 SNR <span className="num">{result.current.echoSnrDb.toFixed(1)} dB</span>（<Formula tex="1/R_t^4" /> 衰减）
          </small>
        </div>

        <div className="t2-kpi-card">
          <span>功率分配比 <Formula tex="\rho / (1-\rho)" /></span>
          <strong className="num">
            {Math.round(result.params.powerSplitRho * 100)}% /{' '}
            {Math.round((1 - result.params.powerSplitRho) * 100)}%
          </strong>
          <small>
            Gabor 有效带宽 <Formula tex="B_{\mathrm{rms}}" /> ={' '}
            <span className="num">{(result.gaborBrmsHz / 1e6).toFixed(1)} MHz</span>
          </small>
        </div>
      </div>

      {/* Pareto Plot */}
      <div className="t2-plot-frame">
        <div className="t2-plot-legend">
          <span className="t2-leg-item">
            <i className="t2-sw-phys" /> 共享波形 ISAC 帕累托前沿（功率分割 <Formula tex="\rho" />）
          </span>
          <span className="t2-leg-item">
            <i className="t2-sw-true" /> 正交时分 TDMA 基线（时间分割 <Formula tex="\tau" />）
          </span>
          <span className="t2-leg-item">
            <i className="t2-sw-dot" /> 当前工作点
          </span>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="t2-svg"
          role="img"
          aria-label="ISAC 通信速率与雷达测距精度帕累托前沿对比图"
        >
          {/* Grid */}
          {yTicks.map((v, i) => (
            <g key={i}>
              <line
                x1={padL}
                y1={yScale(v)}
                x2={padL + plotW}
                y2={yScale(v)}
                stroke="var(--c-rule)"
                strokeWidth={0.8}
              />
              <text
                x={padL - 8}
                y={yScale(v) + 4}
                textAnchor="end"
                className="t2-svg-axis"
              >
                {v >= 100 ? v.toFixed(0) : v.toFixed(1)}
              </text>
            </g>
          ))}
          {xTicks.map((v, i) => (
            <g key={i}>
              <line
                x1={xScale(v)}
                y1={padT}
                x2={xScale(v)}
                y2={padT + plotH}
                stroke="var(--c-rule)"
                strokeWidth={0.8}
              />
              <text
                x={xScale(v)}
                y={padT + plotH + 16}
                textAnchor="middle"
                className="t2-svg-axis"
              >
                {v.toFixed(2)}
              </text>
            </g>
          ))}

          {/* TDMA baseline */}
          <polyline
            fill="none"
            stroke="var(--c-ink3)"
            strokeWidth={1.8}
            strokeDasharray="6 4"
            points={tdmaPath}
          />

          {/* Shared-waveform ISAC frontier */}
          <polyline
            fill="none"
            stroke="var(--c-beam)"
            strokeWidth={2.6}
            points={isacPath}
          />

          {/* Connector showing rate gain over TDMA at same sensing precision */}
          <line
            x1={xScale(result.tdmaAtSameSplit.commRateGbps)}
            y1={yScale(result.tdmaAtSameSplit.sensingPrecisionInvM)}
            x2={xScale(result.current.commRateGbps)}
            y2={yScale(result.current.sensingPrecisionInvM)}
            stroke="var(--c-ok)"
            strokeWidth={1.6}
            strokeDasharray="3 2"
          />

          {/* TDMA matching dot */}
          <circle
            cx={xScale(result.tdmaAtSameSplit.commRateGbps)}
            cy={yScale(result.tdmaAtSameSplit.sensingPrecisionInvM)}
            r={4.2}
            fill="var(--c-panel)"
            stroke="var(--c-ink3)"
            strokeWidth={1.8}
          />

          {/* Current ISAC operating dot */}
          <circle
            cx={xScale(result.current.commRateGbps)}
            cy={yScale(result.current.sensingPrecisionInvM)}
            r={6}
            fill="var(--c-beam)"
            stroke="var(--c-panel)"
            strokeWidth={2}
          />

          <text
            x={Math.min(padL + plotW - 95, xScale(result.current.commRateGbps) + 10)}
            y={Math.max(padT + 16, yScale(result.current.sensingPrecisionInvM) - 8)}
            className="t2-svg-note"
            fill="var(--c-beam)"
          >
            ISAC (ρ={result.params.powerSplitRho.toFixed(2)})
          </text>

          <text
            x={padL + plotW / 2}
            y={H - 6}
            textAnchor="middle"
            className="t2-svg-caption"
          >
            下行香农通信速率 C（Gbps）
          </text>
          <text
            x={16}
            y={padT + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 16 ${padT + plotH / 2})`}
            className="t2-svg-caption"
          >
            测距误差下界的倒数 1/σ_R（m⁻¹）
          </text>
        </svg>
      </div>

      <div className="row" style={{gap:8,flexWrap:'wrap'}} role="group" aria-label="保持通信用户位置，只移动雷达目标">
        <span>只移雷达目标</span>
        {[60,120].map(targetRangeM=><button className="ibtn sm" key={targetRangeM} type="button"
          aria-pressed={result.params.targetRangeM===targetRangeM}
          onClick={()=>setParams(p=>({...p,targetRangeM}))}>{targetRangeM} m</button>)}
        <span role="status">测距下界为同条件下 60 m 处的 {((result.params.targetRangeM/60)**2).toFixed(2)} 倍</span>
      </div>

      {/* Controls */}
      <div className="t2-controls-grid">
        <label className="t2-slider-field">
          <div className="t2-slider-head">
            <span>通信功率配比 <Formula tex="\rho" /></span>
            <strong className="num">{Math.round(result.params.powerSplitRho * 100)}% 通信</strong>
          </div>
          <input
            type="range"
            min={0.05}
            max={0.95}
            step={0.05}
            value={result.params.powerSplitRho}
            onChange={(e) =>
              setParams((p) => ({ ...p, powerSplitRho: Number(e.target.value) }))
            }
          />
        </label>

        <label className="t2-slider-field">
          <div className="t2-slider-head">
            <span>系统带宽 <Formula tex="B" /></span>
            <strong className="num">{result.params.bandwidthMhz} MHz</strong>
          </div>
          <input
            type="range"
            min={40}
            max={1200}
            step={20}
            value={result.params.bandwidthMhz}
            onChange={(e) =>
              setParams((p) => ({ ...p, bandwidthMhz: Number(e.target.value) }))
            }
          />
        </label>

        <label className="t2-slider-field">
          <div className="t2-slider-head">
            <span>感知目标距离 <Formula tex="R_t" /></span>
            <strong className="num">{result.params.targetRangeM} m</strong>
          </div>
          <input
            type="range"
            min={15}
            max={200}
            step={5}
            value={result.params.targetRangeM}
            onChange={(e) =>
              setParams((p) => ({ ...p, targetRangeM: Number(e.target.value) }))
            }
          />
        </label>

        <label className="t2-slider-field">
          <div className="t2-slider-head">
            <span>目标散射截面积 <Formula tex="\sigma_{\mathrm{RCS}}" /></span>
            <strong className="num">{result.params.rcsM2.toFixed(1)} m²</strong>
          </div>
          <input
            type="range"
            min={0.2}
            max={30}
            step={0.2}
            value={result.params.rcsM2}
            onChange={(e) =>
              setParams((p) => ({ ...p, rcsM2: Number(e.target.value) }))
            }
          />
        </label>
      </div>

      <div className="t2-takeaway">
        <strong>先看两个点为什么一样高。</strong> 本模型保持总时长和总发射能量相同。给通信分配
        <span className="num"> {Math.round(result.params.powerSplitRho * 100)}% </span>
        的功率并用满全时段，或用满功率只占同样比例的时间，留给测距的能量相同，测距误差下界也相同。
        沿水平线从空心点读到实心点，通信容量从 <span className="num">{result.tdmaAtSameSplit.commRateGbps.toFixed(2)}</span> 变为
        <span className="num"> {result.current.commRateGbps.toFixed(2)} Gbps</span>。差别来自容量随功率的对数关系。这里没有计入两项任务的相互干扰。
        <p>点 60 m，再点 120 m。两次保持通信用户位置和图的刻度不变。单站雷达回波按 <Formula tex="1/R_t^4" /> 衰减，回波信噪比降低约 12.04 dB。此时两个点沿哪个方向移动？</p>
      </div>
    </div>
  );
}
