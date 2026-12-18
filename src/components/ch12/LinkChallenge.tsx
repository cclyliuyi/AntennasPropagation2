import { useState } from 'react';
import { useStreet } from '../../chapters/ch12/StreetContext.tsx';
import { wavelengthM } from '../../chapters/ch12/channel.ts';
import { E2E_PRESETS, runE2ELink, type E2EConfig, type E2EResult } from '../../kernel/channel/e2e.ts';
import { planLabel, type probeStreet, rateRequirement, signed } from './capstone.ts';

type LinkProps = {
  result: E2EResult;
  reference: E2EConfig;
  issues: string[];
  apply: (cfg: E2EConfig) => void;
  pin: () => void;
  importStreet: () => void;
  probe: ReturnType<typeof probeStreet> | null;
  sendPlan?: () => void;
};

export function LinkChallenge({
  result,
  reference,
  issues,
  apply,
  pin,
  importStreet,
  probe,
  sendPlan,
}: LinkProps) {
  const cfg = result.config;
  const ref = runE2ELink(reference);
  const referenceRate = ref.rateEdgeBps / 1e6;
  const rate = result.rateEdgeBps / 1e6;
  const max = Math.max(referenceRate, rate, cfg.targetRateMbps, reference.targetRateMbps, 1) * 1.04;
  const minSnr = rateRequirement(cfg);
  const [hint, setHint] = useState<{ cfg: E2EConfig; text: string }>();
  const adopted = cfg.id === 'street';
  const isHotspot = cfg.id.startsWith('w1_');
  const task = adopted
    ? '这条街道能稳定传送数据吗？'
    : isHotspot
      ? '在街角保住 ' + (cfg.targetRateMbps === 1000 ? '1 Gbit/s' : cfg.targetRateMbps + ' Mbit/s') + '，先改哪一项？'
      : cfg.isSatellite
        ? '进屋之后，星地链路还能工作吗？'
        : '哪一项损耗最值得先改？';
  const first = isHotspot
    ? '先点“转入街角”，同样的天线和距离还能达标吗？'
    : cfg.isSatellite
      ? '点“环境损耗”，把穿墙损耗升到 20 dB，再对照室外。'
      : '先留作对照，再改一个环节，检查两次预算差别。';
  const line = (label: string, value: number, c: E2EConfig, color: string) => (
    <div className="last12-track" key={label}>
      <div className="last12-between">
        <b>{label}</b>
        <strong>{value.toFixed(1)} Mbit/s</strong>
      </div>
      <div className="last12-rail">
        <span style={{ width: (value / max) * 100 + '%', background: color }} />
        <i style={{ left: (c.targetRateMbps / max) * 100 + '%' }} />
      </div>
      <small>
        {planLabel(c)}
      </small>
    </div>
  );
  const nlos = E2E_PRESETS.w1_mmwave_nlos;
  const run = (value: E2EConfig, text: string) => {
    apply(value);
    setHint({ cfg: value, text });
  };
  const menu = [
    {
      label: '回到直街',
      plan: E2E_PRESETS.w1_mmwave_los,
      hint: '直街有视距。记住这一处的速率，距离保持 200 m，再转到楼后。',
    },
    {
      label: '转入街角',
      plan: nlos,
      hint: '楼后改用非视距模型，阴影标准差从 4 增至 7.82 dB。留作对照后，试试只把带宽减半，比较信噪比和速率。',
    },
    {
      label: '带宽减半',
      plan: { ...nlos, bandwidthHz: 200e6 },
      hint: '非视距基准仍用 64 发、4 收、200 m。带宽减到 200 MHz，噪声少了约 3 dB。要保持原来的速率，每赫兹要传多少？',
    },
    {
      label: '扩大发射阵列',
      plan: { ...nlos, txElements: 256 },
      hint: '在非视距基准上只把发射单元从 64 增至 256。预算多约 6 dB，距 1 Gbit/s 还有多远？',
    },
    {
      label: '接收也扩阵',
      plan: { ...nlos, txElements: 256, rxElements: 8 },
      hint: '发射 256 元、接收 8 元。接收端还要容纳更多射频通道，波束也需要跟踪。',
    },
    {
      label: '站距减半',
      plan: { ...nlos, distM: 100 },
      hint: '恢复 64 发、4 收，只把非视距距离减至 100 m。若覆盖形状相似，同面积所需站点数约为原来的四倍。',
    },
  ];
  return (
    <div className="last12" data-no-math="true">
      <div className="last12-heading">
        <strong>{task}</strong>
        <button
          type="button"
          className="chip-btn"
          aria-pressed={adopted}
          onClick={() => {
            importStreet();
            setHint(undefined);
          }}
        >
          采用街道设计
        </button>
      </div>
      <div className="last12-buttons">
        {!isHotspot && <small>回到 W1</small>}
        {menu.map((m) => (
          <button
            type="button"
            key={m.label}
            className="chip-btn"
            aria-pressed={Object.keys(m.plan).every(
              (k) => cfg[k as keyof E2EConfig] === m.plan[k as keyof E2EConfig],
            )}
            onClick={() => run(m.plan, m.hint)}
          >
            {m.label}
          </button>
        ))}
      </div>
      <div className="last12-split">
        <div>
          {line('对照 · ' + reference.name, referenceRate, reference, '#8c9cae')}
          {line('当前 · ' + cfg.name, rate, cfg, '#226ba2')}
          <div className="last12-between">
            <small>竖线标出各自目标</small>
            <div className="last12-buttons">
              <button type="button" className="chip-btn" onClick={pin}>
                留作对照
              </button>
              <button type="button" className="chip-btn" onClick={() => run(reference, '已恢复对照的预算参数。')}>
                恢复对照
              </button>
            </div>
          </div>
        </div>
        <div className="last12-verdict" aria-live="polite">
          <span>{cfg.shadowSigmaDb ? cfg.edgeCoveragePct + '% 边缘覆盖' : '未预留阴影余量'} · 相对目标</span>
          <strong style={{ color: result.feasible && !issues.length ? '#175985' : '#a43c24' }}>
            {issues.length
              ? '超出模型范围'
              : (result.feasible ? '还余 ' : '还差 ') + Math.abs(result.snrEdgeDb - minSnr).toFixed(2) + ' dB'}
          </strong>
          <div>
            边缘信噪比 {result.snrEdgeDb.toFixed(2)} dB
            <br />
            需同时满足接收与速率门限，取高值 {minSnr.toFixed(2)} dB。
          </div>
          <small>
            相对对照，边缘信噪比 {signed(result.snrEdgeDb - ref.snrEdgeDb)} dB，速率 {signed(rate - referenceRate)}{' '}
            Mbit/s。
          </small>
        </div>
      </div>
      {issues.length > 0 && (
        <div className="last12-warn">{issues.join('。')}。请调整几何或更换传播模型，再做方案选择。</div>
      )}
      {adopted && probe ? (
        <StreetCheck result={result} probe={probe} />
      ) : (
        <p className="last12-note">
          {hint?.cfg === cfg
            ? hint.text
            : first + ' 上排按钮重载 W1 的参数。点“采用街道设计”，另做 50 Mbit/s 的对照。'}
        </p>
      )}
      <div className="last12-between">
        <small>速率上限未扣除导频、控制和重传开销。送达后点“采用 S8 方案”才会替换工坊参数。</small>
        {sendPlan && (
          <button type="button" className="chip-btn" onClick={sendPlan}>
            送到综合设计工坊
          </button>
        )}
      </div>
    </div>
  );
}

function StreetCheck({ result, probe }: { result: E2EResult; probe: ReturnType<typeof probeStreet> }) {
  const { street, update } = useStreet();
  const half = result.config.bandwidthHz / 2e6;
  const step = wavelengthM({ ...street, freqGhz: result.config.freqGhz }) / 4;
  const display = Number.isFinite(probe.probeDb) ? signed(probe.probeDb) + ' dB' : '相消零点';
  const inBand = Math.abs(street.offsetMHz) <= half;
  const y = (p: number) => 23 + Math.max(-15, Math.min(35, -10 * Math.log10(p))) * 1.3;
  const coords = probe.powers.map(
    (p, i) => (((i + 0.5) / probe.powers.length) * 320).toFixed(2) + ',' + y(p).toFixed(2),
  );
  const x = 160 * (1 + street.offsetMHz / half);
  const target = result.config.targetRateMbps;
  const measured = probe.rateBps / 1e6;
  const headroom = measured - target;
  const singleNull = probe.probeDb < -30 && inBand;
  const advice =
    measured < 1e-6
      ? '整段频带同时落入零点。保留两路相向等时延波，前进四分之一波长再测。'
      : singleNull
        ? '探针很弱，其他频率却仍能传送信息。点开共享多径，试试双径相差 1 μs 和频偏 0.5 MHz。'
        : headroom < 0 && result.feasible
          ? '统计预算已经达标，局部多径仍可能让速率不足。移动四分之一波长，看看能否恢复。'
          : '把共享多径改为相向两路，频偏归零。前进四分之一波长，观察瞬时速率与上方预算各变了多少。';
  return (
    <div className="last12-check">
      <div className="last12-heading">
        <strong>同一个手机位置，频带内有多少凹口？</strong>
        <span>
          {street.rays.length} 路 · {street.speedKmh} km/h · x = {(street.xM * 100).toFixed(2)} cm
        </span>
      </div>
      <div className="last12-split">
        <div>
          <svg role="img" aria-label="街道频率响应，橙色竖线为全章探针，蓝色为相对功率" viewBox="0 0 320 80">
            <line x1="0" x2="320" y1="23" y2="23" stroke="#91a6b8" strokeDasharray="3 3" />
            <polyline points={coords.join(' ')} fill="none" stroke="#23628b" strokeWidth="1.35" />
            {inBand && (
              <g stroke="#b04d1c">
                <line x1={x} x2={x} y1={0} y2={76} />
                <circle cx={x} cy={y(10 ** (probe.probeDb / 10))} r="3" fill="#f9e3cf" />
              </g>
            )}
          </svg>
          <div className="last12-between">
            <small>−{half} MHz</small>
            <small>虚线 0 dB · 下限 −35 dB</small>
            <small>+{half} MHz</small>
          </div>
          <label className="ctrl-label">
            共享频偏 {street.offsetMHz.toFixed(3)} MHz · {display} {inBand ? '' : '（频带外）'}
            <input
              type="range"
              min={-half}
              max={half}
              step={half / 200}
              value={Math.min(half, Math.max(-half, street.offsetMHz))}
              onChange={(e) => update({ offsetMHz: Number(e.target.value) })}
            />
          </label>
          <div className="last12-buttons">
            <button
              type="button"
              className="chip-btn"
              disabled={street.xM - step < -100}
              onClick={() => update({ xM: street.xM - step })}
            >
              后退 λ/4
            </button>
            <button
              type="button"
              className="chip-btn"
              disabled={street.xM + step > 100}
              onClick={() => update({ xM: street.xM + step })}
            >
              前进 λ/4
            </button>
          </div>
        </div>
        <div className="last12-verdict">
          <span>多径下的瞬时速率估计</span>
          <strong>{measured.toFixed(1)} Mbit/s</strong>
          <div style={{ color: headroom < 0 ? '#a43c24' : '#175985' }}>
            相对 {target} Mbit/s 目标，{headroom < 0 ? '还差' : '富余'} {Math.abs(headroom).toFixed(1)} Mbit/s
          </div>
          <small>
            用本章同一组路径。先扣阴影余量 {result.shadowMarginDb.toFixed(2)} dB，再将总功率均分至{' '}
            {probe.powers.length} 个窄频段，逐段按实际合成场折算速率并相加。这里不再扣小尺度统计余量。
          </small>
          {probe.undersampled && (
            <small className="last12-warn">带宽与时延差乘积大，离散采样可能漏掉细窄凹口。</small>
          )}
        </div>
      </div>
      <p className="last12-note">{advice}</p>
      {result.config.freqGhz !== street.freqGhz && (
        <p className="last12-warn">
          设计台载频已独立改变，按本台波长重新计算相位。若要复现 S2 的零点，请重新采用街道设计。
        </p>
      )}
      <small>
        采用街道时按直射标记选择 UMi 模型，按街道的边缘覆盖目标反推等效阴影标准差（手动余量取 90%）。接收端初设 1 个 0 dBi
        单元。位置、频偏和多径跟随全章，预算参数可独立改动。再点“采用街道设计”重新读入载频、距离、速度、带宽与余量。
      </small>
    </div>
  );
}
