import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { C0 } from '../../kernel/constants.ts';
import { wavelengthCm } from '../../publication/readerExperiment.ts';

const wavelength = wavelengthCm / 100;
const periodNs = 1e9 * wavelength / C0;
type Axis = 'time' | 'distance';

// For E/E₀ = cos(ωt − kz), the records at z = 0 and t = 0 coincide
// when the abscissa is measured in periods and wavelengths respectively.
const wave = Array.from({ length: 401 }, (_, i) =>
  (i ? 'L' : 'M') + (50 + i) + ' ' + (136 - 58 * Math.cos(i * Math.PI / 100)).toFixed(2)
).join(' ');

export function AtlasClosing({ onRead }: { onRead: () => void }) {
  const [axis, setAxis] = useState<Axis>();
  const byTime = axis === 'time';
  const interval = !axis ? '?' : byTime ? '约 ' + periodNs.toFixed(2) + ' ns' : wavelength + ' m';
  const label = !axis ? '横轴待定' : byTime ? '时间' : '沿传播方向的距离';
  return (
    <section className="atlas-closing" tabIndex={-1} aria-labelledby="atlas-test">
      <div>
        <span>合上图志前</span>
        <h3 id="atlas-test">两个波峰之间，量到的是什么？</h3>
        <p>这里有一列在真空中传播的正弦波。横轴的字迹被擦掉了。只凭曲线的形状，你能把它补回来吗？</p>
        <div className="atlas-axis" role="group" aria-label="选择记录电场的方法，再选一次可遮住横轴">
          <button type="button" aria-pressed={byTime}
            onClick={() => setAxis(byTime ? undefined : 'time')}>守在一个地方，连续记录</button>
          <button type="button" aria-pressed={axis === 'distance'}
            onClick={() => setAxis(axis === 'distance' ? undefined : 'distance')}>排开一列探针，同时读数</button>
        </div>
        <p className="atlas-conclusion" aria-live="polite">
          {!axis ? '先选一种测法，读一遍横轴。换一种测法，哪一部分变了？'
            : byTime ? '位置不变。相邻两个波峰先后经过探针，间隔' + interval + '。你量到的是周期。'
            : '时刻不变。相邻两个波峰出现在相距 ' + interval + ' 的两处。你量到的是波长。'}
        </p>
      </div>
      <svg viewBox="0 0 500 246" role="img" aria-label={'两周期余弦曲线。纵轴是相对电场，' + label + '，相邻波峰间隔' + interval}>
        <g stroke="currentColor" fill="none">
          <path d="M50 209V45l-5 10m5-10 5 10M36 136H475l-10-5m10 5-10 5" strokeWidth="1.4" />
          <path d="M250 46V204M450 46V204M50 78H450M50 194H450" strokeDasharray="3 5" opacity=".35" />
          <path d={wave} strokeWidth="3.4" />
        </g>
        <g fill="var(--c-copper)">
          <path d="M50 63V32H250V63M62 25L50 32L62 39M238 25L250 32L238 39"
            stroke="currentColor" fill="none" strokeWidth="1.7" style={{ color: 'var(--c-copper)' }} />
          <circle cx="50" cy="78" r="5.5" />
          <circle cx="250" cy="78" r="5.5" />
          <rect x="84" y="16" width="132" height="30" fill="var(--c-sheet)" />
          <text x="150" y="39" textAnchor="middle" fontSize="21">{interval}</text>
          <text x="456" y="230" textAnchor="end" fontSize="18">{label}</text>
        </g>
        <g fill="currentColor" fontSize="18">
          <text x="2" y="25" fontStyle="italic">E / E₀</text>
          <text x="25" y="84">1</text>
          <text x="18" y="142">0</text>
          <text x="12" y="200">−1</text>
        </g>
      </svg>
      <div className="atlas-bridge">
        <p>读下一幅图时，先问一句，<strong>谁在变，谁保持不动，仪器实际读到了什么？</strong></p>
        <button type="button" onClick={onRead}>用收音机接收这列波 <ArrowRight size={16} /></button>
      </div>
    </section>
  );
}
