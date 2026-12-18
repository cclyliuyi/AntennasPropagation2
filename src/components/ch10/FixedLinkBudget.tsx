import { DesignBar, useDesign } from '../../chapters/ch10/design';
import { downlink, type LinkDesign } from '../../chapters/ch10/designModel';
import { downlinkSteps, DynamicLinkBudgetWaterfall } from './DynamicLinkBudgetWaterfall';

export function FixedLinkBudget({ onOpenProvenance }: { onOpenProvenance?: () => void }) {
  const { d, edit } = useDesign('W2');
  const now = downlink(d);
  const clear = downlink(d, 'none');
  const sliders = [
    ['dishM', '接收口径', 'm', 0.3, 6, 0.05],
    ['eirpDbw', '卫星 EIRP', 'dBW', 15, 85, 0.5],
    ['elDeg', '仰角', '°', 5, 90, 0.5],
    ['fGhz', '载频', 'GHz', 4, 80, 0.1],
    ['bwMhz', '带宽', 'MHz', 1, 500, 1],
    ['tClearK', '晴空系统噪温', 'K', 50, 400, 1],
    ['cnThresholdDb', '解调门限', 'dB', -5, 30, 0.5],
    ...(d.rainMode === 'fixed' ? [['rainDb', '雨致载波衰减', 'dB', 0, 40, 0.1] as const] : []),
  ] as const;
  const need = d.dishM * 10 ** (-now.marginDb / 20);
  return (
    <div id="sandbox-fixed" className="sandbox">
      <div className="sb-h">
        <div className="sb-title">固定站收支实验 · 只增大接收口径，能否越过门限？</div>
      </div>
      <DesignBar scope="W2" />
      <div className="atm-inset">
        <div className="atm-row">
          <strong>静止卫星下行</strong>
          {(
            [
              ['none', '晴空'],
              ['fixed', '固定降雨'],
              ['p618', '用 10.3 的雨衰'],
            ] as const
          ).map(([mode, text]) => (
            <button
              type="button"
              className={`ibtn sm${d.rainMode === mode ? ' active' : ''}`}
              key={mode}
              aria-pressed={d.rainMode === mode}
              onClick={() => edit({ rainMode: mode })}
            >
              {text}
            </button>
          ))}
          <button
            type="button"
            className="ibtn sm"
            onClick={() => edit({ dishM: 0.9, rainMode: 'fixed', rainDb: 3 })}
          >
            试一试 · 0.9 m 遇 3 dB 雨衰
          </button>
          {[1.3, 1.35, 1.8].map(size => <button key={size} type="button" className="ibtn sm"
            aria-pressed={d.dishM === size} onClick={() => edit({dishM: size})}>口径 {size.toFixed(2)} m</button>)}
          {[240, 480].map(bwMhz => <button key={bwMhz} type="button" className="ibtn sm"
            aria-pressed={d.bwMhz === bwMhz} onClick={() => edit({bwMhz})}>只改带宽 {bwMhz} MHz</button>)}
        </div>
        <div className="atm-amounts">
          <div>
            斜距<b>{now.rangeKm.toFixed(0)} km</b>
          </div>
          <div>
            接收载波功率<b>{now.carrierDbw.toFixed(2)} dBW</b>
          </div>
          <div>
            晴空余量<b>{clear.marginDb.toFixed(2)} dB</b>
          </div>
          <div>
            当前余量
            <b style={{ color: now.marginDb < 0 ? 'var(--c-warn)' : undefined }}>{now.marginDb.toFixed(2)} dB</b>
          </div>
        </div>
        <div className="atm-readout" data-no-math="true">
          口径 {d.dishM.toFixed(2)} m，带宽 {d.bwMhz} MHz。相对同一口径的晴空，载波损失 {now.rainDb.toFixed(2)} dB，
          噪声增加 {now.gtDegDb.toFixed(2)} dB，余量共减少 {(clear.marginDb - now.marginDb).toFixed(2)} dB。
        </div>
      </div>
      <div className="atm-fixed-grid">
        <div className="atm-control">
          {sliders.map(([key, label, unit, min, max, step]) => (
            <label key={key}>
              {label}
              <b>
                {d[key]} {unit}
              </b>
              <input
                type="range"
                aria-label={label}
                min={min}
                max={max}
                step={step}
                value={d[key]}
                onChange={(e) => edit({ [key]: Number(e.target.value) } as Partial<LinkDesign>)}
              />
            </label>
          ))}
        </div>
        <DynamicLinkBudgetWaterfall
          title="从 EIRP 到载噪比"
          {...now}
          steps={downlinkSteps(now)}
          bwMhz={d.bwMhz}
          thresholdDb={d.cnThresholdDb}
          onOpenProvenance={onOpenProvenance}
        />
      </div>
      <div className="atm-inset">
        <div>
          固定频率和口径效率（60%），口径加倍可增加约 6.02 dB 接收增益。
          {now.marginDb < 0
            ? need > 6
              ? '即使口径增至 6 m 仍不足。试着缩小带宽，代价是什么？'
              : '保持发射功率不变，试着把口径增大到刚好接通。'
            : '已达到解调门限。将带宽加倍，现有余量还能保住吗？'}
        </div>
        <details>
          <summary>按当前余量反算临界口径</summary>
          口径增益与直径平方成正比。设新余量为零，解出 D′ = D × 10^(−M/20)。
          {need > 100
            ? '已远超本实验可调范围，请换频段或重新选择工作条件。'
            : '当前需要约 ' + need.toFixed(3) + ' m。'}
        </details>
        <div className="atm-readout">
          晴空保留气体吸收，雨天另计载波衰减与接收噪温上升。
          {d.rainMode === 'p618' &&
            '采用年超越时间 ' + Number((100 - d.targetAvailPct).toFixed(5)) + '% 的衰减值。'}
          到 10.6 选择 W2，可把这里的晴空余量用作全年降雨校核。指向、馈线等附加损耗在此忽略。
        </div>
      </div>
    </div>
  );
}
