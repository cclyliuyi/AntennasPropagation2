import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useElementVisible } from '../../hooks/useElementVisible.ts';
import { ricianPdf, ricianPowerCdfDb } from '../../kernel/channel/fading.ts';
import type { Street } from '../../chapters/ch12/channel.ts';
import { batchStats, dbLabel, drawBatch, withoutDirect } from './ScatterModel.tsx';
import { scrub, sumColor } from './ScatterIntro.tsx';
import { ChainView } from './ScatterViews.tsx';

const blue = '#166da8';
const slate = '#384655';
const pct = (p: number) => (p > 0 && p < 0.0001 ? '<0.01%' : (p * 100).toFixed(2) + '%');

function Histogram({ cloud, k, threshold }: { cloud: { env: number }[]; k: number; threshold: number }) {
  const density = useMemo(() => Array.from({ length: 151 }, (_, i) => ricianPdf(i / 50, k)), [k]);
  const bins = new Array<number>(24).fill(0);
  for (const pt of cloud) if (pt.env < 3) bins[Math.floor(pt.env * 8)] += 8 / cloud.length;
  const max = Math.max(...density, ...bins) * 1.05;
  const x = (r: number) => 34 + r * 126,
    y = (d: number) => 126 - (106 * d) / max;
  return (
    <svg viewBox="0 0 444 155" role="img" aria-label="包络直方图与理论概率密度，红线为功率门限对应的包络值">
      <path d="M34 15V126H412" stroke="#adc3d3" fill="none" />
      {bins.map((d, i) => (
        <rect
          key={i}
          x={x(i / 8) + 1}
          y={y(d)}
          width={13.75}
          height={126 - y(d)}
          fill="#9ac8e8"
          stroke={blue}
          strokeWidth="0.7"
        />
      ))}
      <polyline
        points={density.map((d, i) => x(i / 50).toFixed(1) + ',' + y(d).toFixed(2)).join(' ')}
        fill="none"
        stroke={slate}
        strokeWidth="2.1"
      />
      {[0, 0.5, 1, 1.5, 2, 2.5, 3].map((r) => (
        <text key={r} fontSize="14" x={x(r)} y="146" textAnchor="middle">
          {r}
        </text>
      ))}
      <text x="438" y="146" fontSize="13" textAnchor="end">
        |h|
      </text>
      <text x="29" y="23" fontSize="13" textAnchor="end">
        {max.toFixed(1)}
      </text>
      <text x="29" y="128" fontSize="13" textAnchor="end">
        0
      </text>
      <line
        x1={x(10 ** (threshold / 20))}
        x2={x(10 ** (threshold / 20))}
        y1="14"
        y2="127"
        stroke={sumColor}
        strokeWidth="1.6"
        strokeDasharray="4 3"
      />
    </svg>
  );
}

function CdfPlot({
  k,
  threshold,
  change,
  cdf,
}: {
  k: number;
  threshold: number;
  change: (v: number) => void;
  cdf: (db: number) => number;
}) {
  const theory = useMemo(() => Array.from({ length: 101 }, (_, i) => ricianPowerCdfDb(-40 + i / 2, k)), [k]);
  const x = (v: number) => 62 + 7.2 * (v + 40),
    y = (p: number) => 16 - 29 * Math.log10(Math.max(1e-4, p));
  const points = (values: number[]) =>
    values.map((p, i) => (p < 1e-4 ? '' : x(-40 + i / 2).toFixed(1) + ',' + y(p).toFixed(2))).join(' ');
  return (
    <svg
      viewBox="0 0 444 165"
      role="img"
      className="sc-grab"
      aria-label="功率累积分布曲线与门限读数，拖动红色标记改变门限"
      {...scrub(x(-40), x(10), (t) => change(Math.min(0, -40 + Math.round(t * 100) / 2)))}
    >
      {[1, 0.1, 0.01, 0.001, 0.0001].map((p) => (
        <g key={p}>
          <line x1={x(-40)} x2={x(10)} y1={y(p)} y2={y(p)} stroke="#c9dbe9" strokeDasharray="4 4" />
          <text x="54" y={y(p) + 5} fontSize="14" textAnchor="end">
            {p * 100}%
          </text>
        </g>
      ))}
      {[-40, -30, -20, -10, 0, 10].map((db) => (
        <g key={db}>
          <line x1={x(db)} x2={x(db)} y1="16" y2="132" stroke="#c9dbe9" />
          <text x={x(db)} y="154" textAnchor="middle" fontSize="14">
            {db}
          </text>
        </g>
      ))}
      <polyline
        points={points(theory.map((_, i) => cdf(-40 + i / 2)))}
        fill="none"
        stroke={blue}
        strokeWidth="2.5"
      />
      <polyline points={points(theory)} fill="none" stroke={slate} strokeWidth="1.8" strokeDasharray="4 4" />
      <line x1={x(threshold)} x2={x(threshold)} y1="11" y2="132" stroke={sumColor} strokeWidth="1.5" />
      {cdf(threshold) > 0 && (
        <circle cx={x(threshold)} cy={y(cdf(threshold))} r="4.5" stroke="white" strokeWidth="1.5" fill={sumColor} />
      )}
    </svg>
  );
}

export const Statistics = memo(
  function Statistics({
    street,
    update,
    limit,
    setLimit,
    startSingle,
    compare,
  }: {
    compare: boolean;
    startSingle: boolean;
    street: Street;
    update: (patch: Partial<Street>) => void;
    limit: number;
    setLimit: (v: number) => void;
  }) {
    const { seed, rays, thresholdDb: threshold } = street;
    const batch = useMemo(() => drawBatch(rays, seed, limit), [rays, seed, limit]);
    const [running, setRunning] = useState(false);
    const initialCount = startSingle ? 1 : limit;
    const [n, setN] = useState(initialCount);
    const ref = useRef<HTMLDivElement>(null);
    const visible = useElementVisible(ref, '0px');
    const k = batch.kDb;
    useEffect(() => {
      setRunning(false);
      setN(initialCount);
    }, [limit, initialCount]);
    const count = Math.min(n, limit);
    const stats = useMemo(() => batchStats(batch, count), [batch, count]);
    const steps = batch.at(count - 1);
    const [ghost, setGhost] = useState(true);
    const original = useMemo(
      () => (compare ? stats.cloud.map((pt) => withoutDirect(pt, k)) : null),
      [compare, k, stats],
    );
    const theory = Number.isFinite(k) ? '莱斯' : '瑞利';
    const measured = stats.cdf(threshold);
    const change = (v: number) => update({ thresholdDb: v });

    useEffect(() => {
      if (!running || !visible) return;
      if (count >= limit) {
        setRunning(false);
        return;
      }
      const tick = window.setTimeout(
        () => {
          setN(
            Math.min(limit, count + (count < 8 ? 1 : count < 64 ? 4 : count < 200 ? 16 : Math.ceil(limit / 40))),
          );
        },
        count < 8 ? 220 : 85,
      );
      return () => window.clearTimeout(tick);
    }, [running, count, visible, limit]);

    return (
      <div ref={ref}>
        <div className="sc-tools">
          <button
            type="button"
            className="sc-primary"
            onClick={() => {
              if (count === limit) setN(1);
              setRunning(!running);
            }}
          >
            {running ? '暂停采样' : count === limit ? '逐次采样' : '继续采样'}
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setN(count === limit ? 1 : count + 1);
            }}
          >
            单步
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setN(limit);
            }}
          >
            取满样本
          </button>
          <select aria-label="样本总数" value={limit} onChange={(e) => setLimit(+e.target.value)}>
            {Array.from(new Set([200, 500, 2000, 5000, limit]))
              .sort((a, b) => a - b)
              .map((m) => (
                <option key={m} value={m}>
                  {m} 次
                </option>
              ))}
          </select>
          <span className="sc-last">
            第 {count} / {limit} 次 · K-S = {stats.ks.toFixed(3)}
          </span>
        </div>
        <div className="sc-stats">
          <div>
            <div className="sc-row">
              <strong>复平面端点云</strong>
              <small>红圈内为中断</small>
            </div>
            <ChainView steps={steps} cloud={stats.cloud} ghost={ghost ? original : null} threshold={threshold} />
            {steps.at(-1)?.ray.direct && <small>从空心点沿绿色箭头加一次直达相量，红点为合场。</small>}
            {original && (
              <label className="sc-ghost">
                <input type="checkbox" checked={ghost} onChange={(e) => setGhost(e.target.checked)} />{' '}
                灰点叠加无直射对照
              </label>
            )}
            {original && (
              <div className="sc-row">
                <span>无直射时低于门限</span>
                <b>
                  {original.filter((p) => p.db < threshold).length} / {count}
                </b>
              </div>
            )}
            <div className="sc-row">
              <span>本次样本低于门限</span>
              <b>
                {Math.round(measured * count)} / {count}
              </b>
            </div>
            <div className="sc-row">
              <span>样本比例</span>
              <b style={{ color: blue }}>{pct(measured)}</b>
            </div>
            <div className="sc-row">
              <span>{theory}模型预测</span>
              <b>{pct(ricianPowerCdfDb(threshold, k))}</b>
            </div>
            {rays.length === 1 ? (
              <small>单路等幅波只变相位，包络不变。归一化功率始终为 0 dB，增加样本也不会产生深衰落。</small>
            ) : measured === 0 && (
              <small>这批样本没有越过门限，不能据此判定中断概率为零。试着增加样本或换一组。</small>
            )}
          </div>
          <div>
            <div className="sc-row">
              <strong>包络概率密度</strong>
              <small>蓝柱为样本 · 实线为{theory}模型</small>
            </div>
            <Histogram cloud={stats.cloud} k={k} threshold={threshold} />
            <div className="sc-row">
              <strong>低于门限的概率</strong>
              <small>蓝线为样本 · 虚线为模型</small>
            </div>
            <CdfPlot k={k} threshold={threshold} cdf={stats.cdf} change={change} />
            <label className="sc-range">
              功率门限 <output>{threshold.toFixed(1)} dB</output>
              <input
                type="range"
                aria-label="功率门限"
                min={-40}
                max={0}
                step={0.5}
                value={threshold}
                onChange={(e) => change(+e.target.value)}
              />
            </label>
            <div className="sc-tools sc-center">
              {[-30, -20, -10, -3].map((v) => (
                <button key={v} type="button" aria-pressed={threshold === v} onClick={() => change(v)}>
                  {v} dB
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="sc-row sc-foot">
          <span>样本功率中位数　{dbLabel(stats.median)}</span>
          <span>包络均值 / 均方根　{stats.meanRms.toFixed(3)}（理想瑞利 0.886）</span>
        </div>
        <small>
          每次只重抽各条散射径的相位，保留原幅度，以直射为正实轴。各路功率和归一为 1。端点云最多抽显 800
          点，统计使用全部样本。累积分布的横轴为相对功率（dB），低于 0.01% 的概率不画。K-S
          是累积分布的最大差值，越小越接近模型。
        </small>
      </div>
    );
  },
  (a, b) =>
    a.street.rays === b.street.rays &&
    a.street.seed === b.street.seed &&
    a.street.thresholdDb === b.street.thresholdDb &&
    a.compare === b.compare &&
    a.limit === b.limit &&
    a.update === b.update &&
    a.setLimit === b.setLimit,
);
