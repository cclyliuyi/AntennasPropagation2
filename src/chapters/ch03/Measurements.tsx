import { useState } from 'react';
import { C0, ETA0, effectiveAperture, receiveReconciliation } from '../../kernel/metrics/index.ts';

const rad = Math.PI / 180;

// Far-zone part of the same 2 cm current element used by the probe in §2.7.
export function fieldAt(theta: number, radius = 3, peak = 1) {
  const f = theta === 180 ? 0 : Math.sin(theta * rad);
  const eMax = ETA0 * peak * 0.02 / (2 * radius);
  const field = f * eMax;
  const flux = field ** 2 / (2 * ETA0);
  return { field, eMax, f, pn: f * f, flux, intensity: radius ** 2 * flux };
}

function choices(values: readonly number[], value: number, change: (n: number) => void, labels: string[]) {
  return <div className="gauge-choices">{values.map((v, i) => <button key={v} type="button"
    className="ibtn sm" aria-pressed={value === v} onClick={() => change(v)}>{labels[i]}</button>)}</div>;
}

function point(theta: number, r: number) {
  return [150 + r * Math.sin(theta * rad), 144 - r * Math.cos(theta * rad)];
}

export function FieldTrace() {
  const [deg, move] = useState(45);
  const [r, place] = useState(3);
  const [i, excite] = useState(1);
  const [mode, choose] = useState(0);
  const { field, eMax, f, pn, intensity, flux } = fieldAt(deg, r, i);
  const relativeInduction = 1 / (2*Math.PI*r); // λ = 1 m, the transverse electric field of §2.3
  const fullMax = eMax * Math.hypot(1 - relativeInduction ** 2, relativeInduction);
  const length = (t: number) => {
    const s = Math.abs(Math.sin(t * rad));
    return 110 * (mode === 0 ? s * i * 3 / r : mode === 1 ? s : s ** 2);
  };
  const [x, y] = point(deg, 110);
  const [xp, yp] = point(deg, length(deg));
  const trace = Array.from({ length: 361 }, (_, j) => point(j, length(j)).join(',')).join(' ');
  return <figure className="r2-sphere m3-trace" data-no-math="true">
    <div>
      <svg viewBox="0 0 300 292" role="img" aria-label="竖直电流元的子午面，橙色点是探针方向，绿色半径是所选读数">
        {[.25, .5, .75, 1].map(s => <circle key={s} cx="150" cy="144" r={110*s} stroke="currentColor" opacity=".3" fill="none"/>)}
        <path d="M150 27V261M32 144H268M72 66L228 222M72 222L228 66" stroke="currentColor" opacity=".55" strokeDasharray="3 4"/>
        <polygon points={trace} stroke="var(--c-pine)" strokeWidth="2.2" fill="var(--c-pine)" fillOpacity=".12"/>
        <path d={'M150 144L'+ x +' '+y} stroke="var(--c-copper)" strokeDasharray="4 3" strokeWidth="1.8"/>
        <path d={'M150 144L'+ xp +' '+yp} stroke="var(--c-pine)" strokeWidth="3.5"/>
        <circle cx={x} cy={y} r="6" fill="var(--c-copper)"/>
        <circle cx={xp} cy={yp} r="4.5" stroke="var(--c-sheet)" fill="var(--c-pine)"/>
        <g fontSize="13" fill="currentColor" textAnchor="middle">
          <text x="150" y="18">0° · z 轴</text><text x="282" y="149">90°</text>
          <text x="150" y="280">180°</text>
        </g>
      </svg>
      <small>外圈刻度为 {mode === 0 ? fieldAt(90).field.toFixed(3) + ' V/m' : '1'}。橙点标方向，图中半径表示{['场幅', '归一化场幅', '相对功率'][mode]}。</small>
    </div>
    <figcaption>
      {choices([0, 1, 2], mode, choose, ['① 场幅', '② 除以峰值', '③ 平方'])}
      <label>探针极角 θ <b>{deg}°</b><input type="range" min="0" max="180" value={deg} aria-label="方向图探针极角" onChange={e => move(+e.target.value)}/></label>
      {choices([0, 45, 90, 135], deg, move, ['0°', '45°', '90°', '135°'])}
      <div className="m3-toggles">
        {choices([3, 6], r, place, ['3 m', '6 m'])}
        {choices([1, .5], i, excite, ['1 A', '0.5 A'])}
        <button type="button" className="ibtn sm" onClick={() => {
          place(3); excite(1); choose(0); move(45);
        }}>恢复三米实验</button>
      </div>
      <dl aria-live="polite">
        <div><dt>辐射项场幅 / 本次最大值</dt><dd>{field.toFixed(3)} / {eMax.toFixed(3)} V/m</dd></div>
        <div><dt>能流密度 S</dt><dd>{(1000 * flux).toFixed(3)} mW/m²</dd></div>
        <div><dt>辐射强度 U</dt><dd>{(1000 * intensity).toFixed(3)} mW/sr</dd></div>
        <div><dt>归一化场幅 F</dt><dd>{f.toFixed(3)}</dd></div>
        <div><dt>相对功率 p</dt><dd>{(100 * pn).toFixed(1)}%</dd></div>
        <div><dt>正侧面峰值 · 2.3 完整场解</dt><dd>{fullMax.toFixed(3)} V/m</dd></div>
      </dl>
    </figcaption>
    <p role="status">{[
      '正侧面只留辐射项，峰值为 ' + eMax.toFixed(3) + ' V/m。与完整场解相比，相差约 ' + (100 * (1 - fullMax/eMax)).toFixed(3) + '%。比较同一角度的 U，距离加倍时它变了吗？',
      '改变距离或电流，分子和分母按相同倍数变化。归一化以后，轮廓就重合了。',
      '场幅平方才是相对功率。把探针移到 45° 或 135°，图中半径恰好只有外圈半径的一半。'
    ][mode]}</p>
  </figure>;
}

export function receiverAt(angle: number, radius = 3) {
  const projection = angle === 90 ? 0 : Math.cos(angle * rad);
  const rec = receiveReconciliation({
    antenna: 'hertz', freqHz: C0, eFieldPeakVm: fieldAt(90, radius).field, plf: projection ** 2,
  });
  return { ...rec, projection };
}

export function RadioProjection() {
  const [angle, turn] = useState(90);
  const { projection } = receiverAt(angle);
  const px = 127 + 98 * projection ** 2;
  const py = 126 - 98 * Math.sin(angle * rad) * projection;
  return <figure className="r2-sphere m3-trace" data-no-math="true">
    <svg viewBox="0 0 264 264" role="img" aria-label="横截面内水平来波电场在旋转的拉杆上的投影">
      <circle cx="127" cy="126" r="98" fill="none" stroke="currentColor" opacity=".4"/>
      <path d="M127 23V229M24 126H230" fill="none" stroke="currentColor" strokeDasharray="4 3" opacity=".5"/>
      <path d="M29 126H225" stroke="var(--c-pine)" strokeWidth="6" strokeLinecap="round" transform={'rotate(-'+angle+' 127 126)'}/>
      <path d="M127 126H225L216 120M225 126L216 132" stroke="var(--c-copper)" fill="none" strokeWidth="3"/>
      <path d={'M225 126L'+px+' '+py} stroke="var(--c-copper)" strokeDasharray="4 3"/>
      <path d={'M127 126L'+px+' '+py} stroke="var(--c-copper)" strokeWidth="3"/>
      <circle cx={px} cy={py} r="5" fill="var(--c-copper)" stroke="var(--c-sheet)"/>
      <text x="193" y="148" fill="var(--c-copper)" fontSize="14">水平电场</text>
      <text x="127" y="254" fill="var(--c-pine)" textAnchor="middle" fontSize="14">沿传播方向看拉杆</text>
    </svg>
    <figcaption>
      <label>拉杆与来波电场的夹角 <b>{angle}°</b>
        <input type="range" aria-label="收音机拉杆转角" min="0" max="180" value={angle} onChange={e => turn(+e.target.value)}/>
      </label>
      {choices([0, 45, 60, 61, 90, 180], angle, turn, ['水平', '45°', '60°', '61°', '竖直', '反向'])}
      <dl aria-live="polite">
        <div><dt>来波方向</dt><dd>始终正侧面</dd></div>
        <div><dt>感应电压相量比</dt><dd>{projection.toFixed(3)}</dd></div>
        <div><dt>可用功率占比</dt><dd>{(100 * projection ** 2).toFixed(1)}%</dd></div>
        {(angle === 60 || angle === 61) && <div><dt>按 1.8 节对准时的 4 μW 折算</dt><dd>{(4 * projection**2).toFixed(2)} μW</dd></div>}
      </dl>
    </figcaption>
    <p role="status">{angle === 90 ? '竖直拉杆与水平电场正交。波依然到达了收音机，沿杆的电场投影却为零。' :
      angle > 90 ? '电压比为负表示相位反转。把杆转到 180°，就能看到反相与功率恢复同时发生。' :
      angle === 0 ? '声音回来了。这里只改了极化对准程度，发射功率和传播距离都没动。' :
      angle === 60 ? '对准时若能收到 4 μW，现在恰好达到 1 μW。再偏一度呢？' :
      angle === 61 ? '只多偏一度，就低于 1.8 节的 1 μW 门槛。信号微弱与投影为零是两种情况。' :
      '橙点是电场矢量在杆上的投影终点。电压跟着投影变，功率跟着投影的平方变。'}</p>
  </figure>;
}

export function linkScale(multiplier: number, fixedArea: boolean, distance: number, fixedReceiveArea = fixedArea) {
  // At 1 GHz both reference antennas have G = 20 dBi. Compare ideal frequency scalings.
  const lambda = C0 / (1e9 * multiplier);
  const gain = 100 * (fixedArea ? multiplier ** 2 : 1);
  const ae = effectiveAperture(fixedReceiveArea ? 100 * multiplier ** 2 : 100, lambda);
  const pr = gain * ae / (4 * Math.PI * distance ** 2);
  return { gain, ae, pr };
}

export function FrequencyTrial() {
  const [multiple, change] = useState(1);
  const [receiveOnly, tryReceiveOnly] = useState(false);
  const [distance, move] = useState(1000);
  const ref = linkScale(1, false, 1000).pr;
  return <figure className="m3-compare" data-no-math="true">
    <figcaption>同样把频率加倍，为什么会得到相反的结果？</figcaption>
    <p>起点为 1 GHz、1 km，两端增益均为 20 dBi。发射天线始终接受 1 W，保持远场、对准、极化匹配与接收端共轭匹配。</p>
    <div className="m3-toggles">
      {choices([1, 2, 4], multiple, change, ['1 GHz', '2 GHz', '4 GHz'])}
      {choices([1000, 2000], distance, move, ['1 km', '2 km'])}
      <button className="ibtn sm" type="button" onClick={() => { change(1); move(1000); tryReceiveOnly(false); }}>回到起点</button>
    </div>
    <div className="m3-pair" aria-live="polite">
      {[false, true].map(area => {
        const { gain, ae, pr } = linkScale(multiple, area && !receiveOnly, distance, area);
        const db = 10 * Math.log10(pr / ref);
        return <div key={String(area)}>
          <b>{area ? receiveOnly ? '只固定接收面积和发射增益' : '两端有效面积固定' : '两端增益固定'}</b>
          <span>发射增益　{(10 * Math.log10(gain)).toFixed(2)} dBi</span>
          <span>接收面积　{ae.toFixed(4)} m²</span>
          <span>到达接收端的能流密度　{(pr / ae * 1e6).toFixed(2)} μW/m²</span>
          <span>接收功率　{(pr * 1e6).toFixed(3)} μW</span>
          <svg width="100%" viewBox="0 0 275 53" role="img" aria-label={'接收功率相对起点变化 ' + db.toFixed(2) + ' dB'}>
            <path d="M18 21H257M161 5V31" stroke="currentColor" strokeWidth="1.4"/>
            <rect x={161 + Math.min(0,db) * 7.7} y={13} width={Math.abs(db)*7.7} height={16}
              fill={db > 0 ? 'var(--c-pine)' : 'var(--c-copper)'}/>
            {[-18,-12,-6,0,6,12].map(t => <g key={t} transform={'translate('+(161+t*7.7)+' 21)'}>
              <path d="M0 0v9" stroke="currentColor"/>
              <text y="25" fontSize="13" fill="currentColor" textAnchor="middle">{t > 0 ? '+' : ''}{t}</text>
            </g>)}
          </svg>
          <output>{db > 0 ? '+' : ''}{db.toFixed(2)} dB</output>
        </div>;
      })}
    </div>
    <p>横轴为相对起点的接收功率变化，单位 dB。{multiple === 1
      ? distance === 1000 ? '此刻两种方案重合。只改变频率，先找出哪个方案的能流密度会变。' : '两组频率都没变，距离加倍都少收约 6 dB。'
      : receiveOnly
        ? '两列的发射增益相同，接收点的能流密度也相同。右列只靠保留接收面积抵消了升频带来的面积损失。'
        : '固定增益时，升频让接收面积缩小。固定两端有效面积时，接收面积不变，发射增益随频率平方增长。两组都没有介质吸收。'}</p>
    <button type="button" className="ibtn sm" aria-pressed={receiveOnly} onClick={() => tryReceiveOnly(!receiveOnly)}>
      {receiveOnly ? '让右列恢复两端面积固定' : '换条件核对 · 右列只固定接收面积，发射增益改为 20 dBi'}
    </button>
  </figure>;
}

