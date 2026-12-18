import { useState } from 'react';
import { gOverT, integrateSkyGroundAntennaTemp, noisePower, systemNoiseTemp } from '../../kernel/metrics/index.ts';

export function noiseReading(elevDeg: number, bandwidthMHz: number, nfDb: number, ecd: number) {
  const sky = integrateSkyGroundAntennaTemp({
    patternSpec: { id: 'cosq', q: 2, placement: 'aperture' }, elevDeg, tSkyK: 10, tGroundK: 290,
  });
  const sys = systemNoiseTemp(sky.taK, ecd, nfDb);
  const { nDbm } = noisePower(sys.tSysK, bandwidthMHz * 1e6);
  const gt = gOverT(10 * Math.log10(6 * ecd), sys.tSysK);
  const requiredDbm = nDbm + 15;
  return { ...sky, ...sys, nDbm, gt, requiredDbm, snr: -100 - nDbm, margin: -100 - requiredDbm };
}

function FilterDiagram({ bw }: { bw: number }) {
  const half = bw * 30;
  return <svg className="m3-filter" viewBox="0 0 340 155" role="img"
    aria-label={'通带宽 ' + bw + ' MHz，蓝色信号始终在通带内。橙色面积为相同条件下 1 MHz 噪声功率的 ' + bw + ' 倍。'}>
    <g textAnchor="middle" fill="currentColor" fontSize="14">
      <text x="170" y="20">通带 {bw} MHz</text>
      <path d={'M' + (170-half) + ' 41v-11h' + (half*2) + 'v11'} fill="none" stroke="currentColor" strokeWidth="1.5"/>
      <rect x="20" y="64" width="300" height="32" fill="var(--m3-quiet)"/>
      <rect x={170-half} y="64" width={2*half} height="32" fill="var(--m3-orange)" opacity=".8"/>
      <path d="M158 64L161 44H179L182 64Z" fill="var(--m3-blue)"/>
      <path d="M20 96H320" stroke="currentColor"/>
      <path d="M140 40V96M200 40V96" stroke="currentColor" strokeDasharray="4 4"/>
      {[-2, -1, 0, 1, 2].map(t => <g key={t} transform={'translate('+(170+t*60)+' 96)'}>
        <path d="M0 0v5" stroke="currentColor"/><text y="22">{t>0?'+'+t:t}</text>
      </g>)}
      <text x="170" y="143">相对中心频率的偏移 / MHz</text>
    </g>
  </svg>;
}

export function NoiseTrial() {
  const [elev, aim] = useState(90);
  const [bw, widen] = useState(1);
  const [nf, setNf] = useState(1.5);
  const [eff, setEff] = useState(80);
  const now = noiseReading(elev, bw, nf, eff / 100);
  const sky = 100 * now.skyFraction;
  return <figure className="m3-compare m3-tuner" data-no-math="true">
    <figcaption>只把带宽改成 2 MHz，信噪比还能达到 15 dB 吗？</figcaption>
    <div className="m3-tuner-grid">
      <div>
        <FilterDiagram bw={bw}/>
        <small>示意图中蓝色为信号，虚线标出原来的 1 MHz。橙色表示进入通带的噪声，按当前噪声谱密度归一化。</small>
        <div className="m3-actions" role="group" aria-label="只改等效噪声带宽">
          {[1, 2].map(b => <button key={b} type="button" aria-pressed={bw === b} onClick={() => widen(b)}>{b} MHz</button>)}
          <button type="button" onClick={() => { aim(90); widen(1); setNf(1.5); setEff(80); }}>恢复初始条件</button>
        </div>
        <label>噪声带宽　{bw} MHz<input type="range" aria-label="等效噪声带宽" min=".5" max="5" step=".5" value={bw} onChange={e => widen(+e.target.value)}/></label>
      </div>
      <div className="m3-tuner-read">
        <dl>
          <div><dt>有用信号</dt><dd>−100.00 dBm</dd></div>
          <div><dt>噪声功率</dt><dd>{now.nDbm.toFixed(2)} dBm</dd></div>
          <div><dt>信噪比</dt><dd>{now.snr.toFixed(2)} dB</dd></div>
          <div><dt>灵敏度</dt><dd>{now.requiredDbm.toFixed(2)} dBm</dd></div>
        </dl>
        <output>余量 {now.margin >= 0 ? '+' : ''}{now.margin.toFixed(2)} dB<br/>
          {now.margin >= 0 ? '能达到解调要求。' : '低于解调门限。'}
        </output>
      </div>
    </div>
    <details>
      <summary>改变仰角，查看噪声来自哪里　{elev}° · {bw} MHz</summary>
      <div className="m3-tuner-grid">
        <div>
          <div className="m3-actions" role="group" aria-label="只改仰角">
            <button type="button" aria-pressed={elev === 90} onClick={() => aim(90)}>天顶 90°</button>
            <button type="button" aria-pressed={elev === 0} onClick={() => aim(0)}>地平线 0°</button>
          </div>
          <label>仰角　{elev}°<input type="range" aria-label="噪声实验仰角" min="0" max="90" step="2" value={elev} onChange={e => aim(+e.target.value)}/></label>
          <div className="m3-sky"><i style={{ width: sky + '%' }}/></div>
          <span>天空 10 K 的权重 {sky.toFixed(1)}%<br/>地面 290 K 的权重 {(100 - sky).toFixed(1)}%</span>
        </div>
        <dl>
          <div><dt>外界加权亮温</dt><dd>{now.taK.toFixed(1)} K</dd></div>
          <div><dt>天线输出噪声温度</dt><dd>{now.tAntennaOutK.toFixed(1)} K</dd></div>
          <div><dt>接收机等效温度</dt><dd>{now.tRxK.toFixed(1)} K</dd></div>
          <div><dt>系统温度</dt><dd>{now.tSysK.toFixed(1)} K</dd></div>
          <div><dt>G/T</dt><dd>{now.gt.toFixed(2)} dB/K</dd></div>
        </dl>
      </div>
    </details>
    <details>
      <summary>改变接收机和天线　NF {nf} dB · 效率 {eff}%</summary>
      <div className="m3-tuner-grid">
        <label>噪声系数 NF　{nf} dB<input type="range" min="0" max="6" step=".1" value={nf} onChange={e => setNf(+e.target.value)}/></label>
        <label>辐射效率　{eff}%<input type="range" min="20" max="100" step="5" value={eff} onChange={e => setEff(+e.target.value)}/></label>
      </div>
      <small>前半空间功率图为 cos²θ，方向性系数为 6。天线物理温度、噪声系数的参考温度均取 290 K。改变效率时校准源也跟着调整，仍保持入口信号不变。</small>
    </details>
  </figure>;
}

const marginChoices = [
  ['能，信号功率没变', '信号和噪声都没变，可是解调要求提高了。把 S7 的「所需解调 SNR」从 20 dB 调到 23 dB，看接收门槛怎样移动。'],
  ['能，信噪比还有 32.89 dB', '32.89 dB 是信号高出噪声的部分。扣除解调所需的 23 dB，再比较剩下的部分与 10 dB 的要求。'],
  ['不能，余量只剩 9.89 dB', '正确。信噪比仍是 32.89 dB，减去 23 dB 后还差 0.11 dB 才够。可在 S7 改用 20 MHz，再看能否保留 10 dB。'],
] as const;

export function MarginQuestion({ onCheck }: { onCheck?: () => void }) {
  const [answer, choose] = useState<number>();
  return <div className="r2-guess m3-question" data-no-math="true">
    <p>保持 <strong>80 MHz</strong>，此时余量为 12.89 dB。只把解调所需的信噪比从 20 dB 提高到 23 dB，还能预留 10 dB 吗？</p>
    <div className="m3-actions" role="group" aria-label="换一个解调门限">
      {marginChoices.map(([label], i) => <button key={label} type="button" aria-pressed={i===answer}
        onClick={() => choose(i)}>{label}</button>)}
    </div>
    <output>{answer !== undefined && <>
      {marginChoices[answer][1]}
      <br/>前面的 160 MHz 方案保留 20 dB 门限，带宽加倍使噪声多了 3.01 dB，余量降到 9.88 dB。
      本题的 80 MHz 方案只把门限提高 3.00 dB，所以余量多出 0.01 dB。
    </>}</output>
    {answer !== undefined && onCheck && <div className="r2-links">
      <button type="button" onClick={onCheck}>在 S7 重载 80 MHz 算例，对照 20 dB 和 23 dB ↑</button>
    </div>}
  </div>;
}

