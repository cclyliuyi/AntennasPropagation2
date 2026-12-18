import { useMemo } from 'react';
import { Pause, Play } from 'lucide-react';
import { equalRadius, rotatingPair, sidePhasors } from './phasorSum.ts';
import { useCycle } from './useCycle.ts';

const colors = { radiation: 'var(--probe-rad)', sum: 'var(--probe-sum)' };
const names = ['radiation', 'sum'] as const;
const x0 = 110, y0 = 123, x1 = 250, width = 240;
const reading = (value: number) => Number(value.toFixed(3)).toFixed(3).replace('-', '−');

export function PhaseTrace({ r, atEqual }: { r: number; atEqual: () => void }) {
  const { ref, time, running, play, seek } = useCycle(6600, 0, false);
  const { amplitude, phase } = sidePhasors(r);
  const scale = 76 / Math.max(1, amplitude);
  const now = rotatingPair(r, time);
  const curves = useMemo(() => {
    const values = Array.from({ length: 121 }, (_, i) => rotatingPair(r, i / 120));
    return names.map(name => values.map((v, i) => x1 + i * 2 + ',' + (y0 - scale * v[name].x).toFixed(2)).join(' '));
  }, [r, scale]);
  const equal = Math.abs(r - equalRadius) < 1e-9;
  return <div className="phase-trace" ref={ref}>
    <p>把当地辐射项达到正峰的时刻定为 0。按“等长处”，再前进四分之一周期。左图两支箭头一起转，把它们在实轴上的投影随时间画出来，就是右边的两条波形。</p>
    <div className="story-stage">
      <svg className="moving-field" viewBox="0 0 520 245" role="img"
        aria-label={'辐射项与合成场的实轴投影。合成场落后' + Math.abs(phase).toFixed(1) + '度。'}>
        <g fill="var(--probe-ink)" fontSize={16}>
          <text x="18" y="26">相量随时间转动</text>
          <text x="248" y="26" fill={colors.radiation}>辐射项 {reading(now.radiation.x)}</text>
          <text x="504" y="26" fill={colors.sum} textAnchor="end">合成场 {reading(now.sum.x)}</text>
          <text x="195" y="145" textAnchor="middle">实轴</text>
          <text x="110" y="227" textAnchor="middle">t = {time.toFixed(3)} T</text>
        </g>
        <g stroke="var(--probe-grid)" fill="none">
          <circle cx={x0} cy={y0} r={scale}/>
          {!equal && <circle cx={x0} cy={y0} r={scale * amplitude} strokeDasharray="3 5"/>}
          <path d="M16 123H210M110 37V209M250 123H490M250 41V205"/>
          <path d="M310 41V205M370 41V205M430 41V205M490 41V205" strokeDasharray="3 5"/>
        </g>
        <g fill="var(--probe-muted)" fontSize="16" textAnchor="middle">
          {['0','¼ T','½ T','¾ T','T'].map((label,i) => <text key={label} x={x1 + i * width / 4} y="227">{label}</text>)}
        </g>
        <path d={'M' + (x1 + width * time) + ' 41v164'} stroke="var(--probe-ink)" strokeWidth={1.4} opacity={.6} />
        {names.map((name, i) => {
          const { x, y } = now[name];
          const len = scale * Math.hypot(x, y);
          const angle = -Math.atan2(y, x) * 180 / Math.PI;
          const px = x0 + x * scale, py = y0 - y * scale;
          return <g key={name} stroke={colors[name]} fill={colors[name]}>
            <g transform={'translate(' + x0 + ' ' + y0 + ') rotate(' + angle + ')'}>
              <path d={'M0 0H' + Math.max(0,len - 5)} strokeWidth="2.6"/>
              <path d={'M' + len + ' 0l-9 -4v8z'}/>
            </g>
            <path d={'M' + px + ' ' + py + 'V' + y0} strokeDasharray="3 3"/>
            <circle cx={px} cy={y0} r={4} />
            <polyline points={curves[i]} fill="none" strokeWidth={2.6} strokeDasharray={i ? undefined : '6 4'}/>
            <circle cx={x1 + width * time} cy={y0 - x * scale} r={5} stroke="var(--probe-paper)" strokeWidth={1.5}/>
          </g>;
        })}
      </svg>
      <div className="story-control">
        <label>时刻
          <input aria-label="相量图的时刻" type="range" min="0" max="1" step=".005" value={time}
            aria-valuetext={time.toFixed(3) + ' 个周期'} onChange={e => seek(+e.target.value)}/>
        </label>
        <div>
          <button type="button" onClick={() => { atEqual(); seek(0); }}>等长处</button>
          <button type="button" onClick={() => seek(0)}>回到 0</button>
          <button type="button" onClick={() => seek((time + .25) % 1)}>前进 ¼ T</button>
          <button type="button" onClick={() => play(!running)}>
            {running ? <Pause size={14}/> : <Play size={14}/>}{running ? '暂停' : '播放'}
          </button>
        </div>
      </div>
    </div>
    <p aria-live={running ? 'off' : 'polite'}>以当地辐射项的峰值为 1。此刻辐射项为 <b>{reading(now.radiation.x)}</b>，合成场为 <b>{reading(now.sum.x)}</b>。
      {equal ? '两者幅度相同。辐射项到达正峰时，合成场刚好过零。再过四分之一周期，合成场才到正峰。'
        : '在当前距离，合成场的正峰比辐射项晚 ' + (Math.abs(phase) / 360).toFixed(3) + ' 个周期。'}
    </p>
  </div>;
}
