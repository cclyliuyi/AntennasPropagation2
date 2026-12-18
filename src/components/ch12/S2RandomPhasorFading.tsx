import { useCallback, useEffect, useRef, useState } from 'react';
import { buildScatterAmps, fadeMarginDb, type AmpDistMode } from '../../kernel/channel/fading.ts';
import { scatterRays, type Ray, type Street } from '../../chapters/ch12/channel.ts';
import { useStreet } from '../../chapters/ch12/StreetContext.tsx';
import { compareKey, distribute, magnitude2, parts, readyToWrite, scatterBudgetWarning, withK } from './ScatterModel.tsx';
import { Statistics } from './ScatterStats.tsx';
import { StreetPanel } from './ScatterViews.tsx';
import './Scatter.css';

export interface S2ExternalPreset {
  nPaths?: number;
  kDb?: number;
  nSamples?: number;
  thresholdDb?: number;
  seed?: number;
  mode?: 'shuffle' | 'spatial';
  nonce?: number;
}

interface S2RandomPhasorFadingProps {
  externalPreset?: S2ExternalPreset | null;
  onGateG2Pass?: () => void;
  onWriteFadeMargin?: (marginDb: number, label: string, source: string) => void;
}

const labels: [AmpDistMode, string][] = [
  ['equal', '等幅'],
  ['exponential', '指数衰减'],
  ['random', '随机幅度'],
];
const rayleighMargin = fadeMarginDb(0.01, -Infinity);

export function S2RandomPhasorFading({
  externalPreset,
  onGateG2Pass,
  onWriteFadeMargin,
}: S2RandomPhasorFadingProps) {
  const shared = useStreet();
  const [reference, setReference] = useState<Street | null>(null);
  const [batchId, setBatchId] = useState(0);
  const street = reference ?? shared.street;
  const { rays, seed } = street;
  const { scatter, direct, kDb } = parts(rays);
  const [id, select] = useState(1);
  const selected = rays.find((r) => r.id === id) ?? rays[0];
  const [limit, setLimit] = useState(2000);
  const [mode, setMode] = useState<'shuffle' | 'spatial'>('spatial');
  const [baseline, record] = useState('');
  const [receipt, setReceipt] = useState('');
  const [blocked, setBlocked] = useState<Ray>();

  const synced = useRef<S2ExternalPreset | null>(null);
  const n = scatter.length;
  const same = baseline === compareKey(street);
  const norm = Math.sqrt(magnitude2(scatter)) || 1;
  const currentShape = labels.find(([mode]) => {
    const amps = buildScatterAmps(n, mode, seed);
    return scatter.every((r, i) => Math.abs(amps[i] - r.amp / norm) < 1e-8);
  })?.[0];
  const margin = fadeMarginDb(0.01, kDb);
  const margin10 = fadeMarginDb(0.1, kDb);
  const ready = readyToWrite(street, baseline);
  const budgetWarning = scatterBudgetWarning(rays);
  const local = !!reference;
  const update = useCallback(
    (patch: Partial<Street>) => {
      if (local) setReference((prev) => prev && { ...prev, ...patch });
      else shared.update(patch);
      setReceipt('');
    },
    [local, shared.update],
  );
  useEffect(() => {
    setReceipt('');
  }, [rays]);
  const resetLocal = () => {
    record('');
    setBlocked(undefined);
    setReceipt('');
    select(1);
  };

  // Formula checkpoints use a local sample. They must not replace a student's route.
  useEffect(() => {
    if (!externalPreset || synced.current === externalPreset) return;
    synced.current = externalPreset;
    const p = externalPreset;
    const seed = p.seed ?? shared.street.seed;
    const sample = scatterRays(p.nPaths ?? 16, seed);
    setReference({
      ...shared.street,
      rays: withK(sample, p.kDb ?? -Infinity),
      xM: 0,
      offsetMHz: 0,
      seed,
      thresholdDb: p.thresholdDb ?? -10,
    });
    setMode(p.mode ?? 'shuffle');
    setLimit(p.nSamples ?? 2000);
    setBatchId(0);
    resetLocal();
  }, [externalPreset, shared.street]);

  const apply = (m: AmpDistMode) => {
    update({ rays: distribute(rays, m, seed) });
  };
  const generate = (count: number) => {
    if (!local && !shared.saved) shared.save();
    resetLocal();
    setBatchId((id) => id + 1);
    update({ rays: scatterRays(count, seed), xM: 0, offsetMHz: 0 });
    setMode('shuffle');
  };
  const resize = (count: number) => {
    const more = [...scatter.slice(0, count)];
    const amp = Math.sqrt(magnitude2(scatter) / Math.max(1, n)) || 1;
    const generated = scatterRays(count, seed);
    let next = Math.max(0, ...rays.map((r) => r.id));
    while (more.length < count) more.push({ ...generated[more.length], id: ++next, amp });
    select(more.at(-1)!.id);
    update({ rays: direct ? [direct, ...more] : more });
  };
  const remove = () => {
    if (selected.direct) setBlocked(selected);
    const remaining = rays.filter((r) => r.id !== selected.id);
    select(remaining[0].id);
    update({ rays: remaining });
  };
  const setK = (db: number) => {
    if (db <= -20 && direct) setBlocked(direct);
    update({ rays: withK(rays, db, blocked) });
  };
  const restore = () => {
    // Keep a removed direct path's direction and phase when setting the comparison K.
    update({ rays: withK(rays, 10, blocked) });
    select(0);
    setMode('shuffle');
  };
  const shuffle = () => {
    const next = (seed + 1) >>> 0;
    const changed = scatterRays(n, next).map((r, i) => ({
      ...scatter[i],
      angleDeg: r.angleDeg,
      phaseDeg: r.phaseDeg,
    }));
    const merged = direct ? [direct, ...changed] : changed;
    update({ seed: next, rays: currentShape === 'random' ? distribute(merged, 'random', next) : merged });
  };
  const write = () => {
    if (budgetWarning || !onWriteFadeMargin) return;
    const label = direct ? '莱斯 K=' + Number(kDb.toFixed(1)) + ' dB' : '瑞利';
    onWriteFadeMargin(
      margin,
      '多径衰落余量（1% 中断，' + label + '）',
      'ch12.S2 · ' + n + ' 条散射径 · 种子 #' + seed,
    );
    setReceipt('已写入 ' + label + ' 模型的 1% 衰落余量 ' + margin.toFixed(2) + ' dB');
    if (ready) onGateG2Pass?.();
  };

  return (
    <section id="sandbox-S2" className="sc12 sbx" data-no-math="true">
      <div className="sc-row">
        <strong className="sc-title">S2　多少条来波，能叠出一条瑞利曲线？</strong>
        <span>
          {reference ? '独立算例' : '全章街段'} · 种子 #{seed}
        </span>
      </div>
      {reference && (
        <div className="sc-tools sc-call">
          当前算例独立，街道设计已保留。
          <button
            type="button"
            onClick={() => {
              setReference(null);
              resetLocal();
            }}
          >
            接回全章
          </button>
          <button
            type="button"
            onClick={() => {
              if (!shared.saved) shared.save();
              shared.change(reference);
              setReference(null);
            }}
          >
            应用到全章
          </button>
        </div>
      )}
      <p>
        选“8 路散射”查看首个样本。点“单步”再添一个，点“继续采样”看直方图成形。想看一次低谷在哪儿出现，切回“空间扫描”，只转动一条来波的方位。
      </p>
      <div className="sc-tools">
        <strong>散射径</strong>
        {[1, 2, 4, 8, 16, 32].map((count) => (
          <button key={count} type="button" onClick={() => generate(count)}>
            {count} 路{count === 8 ? '散射' : ''}
          </button>
        ))}
        <button type="button" onClick={() => {
          setReference({...shared.street, rays: scatterRays(8, 12), xM: 0, offsetMHz: 0, seed: 12, thresholdDb: -10});
          setLimit(2000);
          setMode('shuffle');
          setBatchId(id => id + 1);
          resetLocal();
        }}>独立复测 · 8 路 #12</button>
        <button type="button" onClick={shuffle}>
          重新洗牌 / 换一组
        </button>
      </div>
      <div className="sc-tuning">
        <label className="sc-range">
          逐条增减 <output>N = {n}</output>
          <input
            type="range"
            aria-label="多径数 N"
            min={1}
            max={64}
            step={1}
            value={n}
            onChange={(e) => resize(+e.target.value)}
          />
        </label>
        <div className="sc-tools">
          {labels.map(([m, label]) => (
            <button key={m} type="button" aria-pressed={currentShape === m} onClick={() => apply(m)}>
              {label}
            </button>
          ))}
        </div>
        <label className="sc-range">
          直射 / 散射功率比 <output>{direct ? 'K = ' + Number(kDb.toFixed(2)) + ' dB' : 'K = −∞ dB'}</output>
          <input
            type="range"
            aria-label="莱斯因子 K"
            min={-20}
            max={20}
            step={1}
            value={direct ? Math.round(kDb) : -20}
            onChange={(e) => setK(+e.target.value)}
          />
        </label>
        <div className="sc-tools">
          <button type="button" onClick={() => setK(-Infinity)} aria-pressed={!direct}>
            {direct ? '遮挡直射' : '无直射'}
          </button>
          {[0, 6, 10].map((db) => (
            <button key={db} type="button" onClick={() => setK(db)} aria-pressed={Math.abs(kDb - db) < 1e-8}>
              {db} dB
            </button>
          ))}
        </div>
      </div>
      <small>
        数量按钮重设为等幅、无直射，位置和频偏归零。“独立复测”另开一组 2000 次、−10 dB 门限的样本，保留街道。滑杆增减保留其他路径。换一组重抽散射方位与初相，随机幅度也会更新。
      </small>
      <div className="sc-tools sc-switch">
        <button type="button" onClick={() => setMode('spatial')} aria-pressed={mode === 'spatial'}>
          空间扫描
        </button>
        <button type="button" onClick={() => setMode('shuffle')} aria-pressed={mode === 'shuffle'}>
          洗牌统计
        </button>
        <span>{mode === 'spatial' ? '固定来波，沿街移动手机' : '保持幅度，独立重抽相位'}</span>
      </div>
      {mode === 'spatial' && (
        <StreetPanel
          street={street}
          update={update}
          selected={selected}
          select={select}
          add={() => resize(n + 1)}
          remove={remove}
        />
      )}
      <div hidden={mode !== 'shuffle'}>
        <Statistics key={batchId} startSingle={batchId > 0} street={street} update={update} compare={same && !!direct} limit={limit} setLimit={setLimit} />
      </div>
      <div className="sc-test">
        <div className="sc-row">
          <strong>{direct ? '莱斯' : '瑞利'}模型{budgetWarning ? ' · 仅供理论对照' : '需要留多少余量？'}</strong>
          <span>10% 中断　{margin10.toFixed(2)} dB</span>
          <b>1% 中断　{margin.toFixed(2)} dB</b>
        </div>
        <p>
          {budgetWarning
            ? budgetWarning
            : !same
              ? direct
                ? '先遮挡直射，再记录无直射时的读数。'
                : '记录此时的余量，再恢复直射。保持散射径和随机种子不变，比较有多少点落进红圈。'
              : !direct
                ? '已记下无直射时的 ' + rayleighMargin.toFixed(2) + ' dB。恢复直射后，红圈内的点会更密还是更稀？'
                : '相同散射条件下，1% 中断余量从 ' +
                  rayleighMargin.toFixed(2) +
                  ' dB 变为 ' +
                  margin.toFixed(2) +
                  ' dB，节省 ' +
                  (rayleighMargin - margin).toFixed(2) +
                  ' dB。'}
        </p>
        <div className="sc-tools">
          <button
            type="button"
            disabled={!!budgetWarning || !!direct}
            onClick={() => {
              record(compareKey(street));
              setMode('shuffle');
              setReceipt('');
            }}
          >
            记录无直射
          </button>
          <button type="button" onClick={() => (direct ? setK(-Infinity) : restore())}>
            {direct ? '重新遮挡' : '恢复直射'}
          </button>
          <button type="button" className="sc-primary" disabled={!!budgetWarning || !onWriteFadeMargin} onClick={write}>
            1% 衰落余量写入瀑布图
          </button>
          <span role="status">{receipt || (ready ? '对照成立，可写入预算。' : '')}</span>
        </div>
        <small>
          恢复直射时设 K = 10
          dB。写入前，本实验要求至少 8 条非零散射径，且每条功率都小于总散射功率的一半。这个练习条件不能保证分布吻合，还要检查各路是否独立，并比较样本和理论曲线。
        </small>
      </div>
    </section>
  );
}
