import { useState } from 'react';
import { Formula as F } from '../../components/Formula.tsx';
import { hertzRadiationResistance } from '../../kernel/radiation/hertz.ts';
import { computeEfficiencyChain } from '../../kernel/metrics/match.ts';

const Rr = hertzRadiationResistance(.02);
const D = 1.5;
const toDb = (powerRatio: number) => 10 * Math.log10(powerRatio);
const fmt = (n: number, digits = 3) => n.toFixed(digits).replace('-', '−');
const percent = (ratio: number) => fmt(100 * ratio, 1) + '%';

type Drive = 'current' | 'accepted';

// A series loss resistance changes the required accepted power, not the shape
// of the prescribed uniform current distribution. Currents are peak values.
export function shortSource(lossRatio: number, drive: Drive) {
  const lossOhm = Rr * lossRatio;
  const peak = drive === 'current' ? 1 : Math.sqrt(2 / (Rr + lossOhm));
  const accepted = peak ** 2 * (Rr + lossOhm) / 2;
  const radiated = peak ** 2 * Rr / 2;
  const heat = peak ** 2 * lossOhm / 2;
  const efficiency = radiated / accepted;
  const gain = D * efficiency;
  const uMax = D * radiated / (4 * Math.PI);
  return { lossOhm, peak, accepted, radiated, heat, efficiency, gain, uMax };
}

const sinSquared = Array.from({ length: 91 }, (_, k) => Math.sin(k * Math.PI / 90) ** 2);

function Cuts({ primary, secondary }: { primary: number; secondary: number }) {
  // Identical horizontal scales; each absolute cut shares the same vertical
  // scale as the other antenna in that trial. Labels give the actual range.
  const top = primary < 20 ? 20 : 120;
  const curve = (height: number) =>
    sinSquared.map((p, i) => (i === 0 ? 'M' : 'L') + (43 + i * 2.9) + ' ' + (99 - p * 65 * height)).join('');
  return <svg className="gl-cuts" role="img" viewBox="0 0 330 255"
    aria-label={'A 和 B 归一化方向图完全重合。侧面辐射强度分别为 ' + fmt(primary, 2) + ' 和 ' + fmt(secondary, 2) + ' 毫瓦每球面度。'}>
    {[true, false].map((normalized, index) => (
      <g key={index} transform={'translate(0 ' + index * 130 + ')'}>
        <text x="9" y="18" className="gl-sv-title">{normalized ? '各自除以峰值　归一化功率方向图' : '同一刻度　U（mW/sr）'}</text>
        <path d="M43 34H304 M43 66.5H304 M173.5 34V99" stroke="currentColor" strokeDasharray="3 4" opacity=".3" />
        <path d="M43 30V99H308" stroke="currentColor" opacity=".6" fill="none" />
        <g textAnchor="end">
          <text x="35" y="39">{normalized ? 1 : top}</text>
          <text x="35" y="103">0</text>
        </g>
        <g textAnchor="middle">
          <text x="43" y="118">0°</text><text x="173.5" y="118">90° 侧面</text><text x="304" y="118">180°</text>
        </g>
        <path d={curve(normalized ? 1 : primary / top)} stroke="var(--c-pine)" strokeWidth="4.4" fill="none" />
        <path d={curve(normalized ? 1 : secondary / top)} stroke="var(--c-copper)" strokeWidth="2.7" strokeDasharray="7 5" fill="none" />
      </g>
    ))}
  </svg>;
}

const labels = ['B 更弱', '两者相同', 'B 更强'];

export function GainLab() {
  const [drive, setDrive] = useState<Drive>('current');
  const [loss, setLoss] = useState(1);
  const [guess, setGuess] = useState<number>();
  const sameCurrent = drive === 'current';
  const a = shortSource(0, drive);
  const b = shortSource(loss, drive);
  const samePower = sameCurrent || loss === 0;
  const correct = samePower ? 1 : 0;
  const row = (label: string, first: string, second: string, focus = false) =>
    <tr className={focus ? 'gl-focus' : undefined}>
      <th scope="row">{label}</th><td>{first}</td><td>{second}</td>
    </tr>;

  return <figure className="gain-lab" data-no-math="true">
    <figcaption>两副天线的归一化方向图重合，侧面的探针读数也相同吗？</figcaption>
    <p>把第二章的短电流元复制一份。两者的波长都是 1 m，长度都是 2 cm，辐射电阻 <F tex="R_r\approx0.3156\,\Omega" />。A 无耗，B 串入损耗电阻，沿线电流仍均匀分布。在同一距离上比较，探针读数与该方向的辐射强度成正比。</p>
    <div className="gl-choices" role="group" aria-label="选择相同的馈电条件">
      <button type="button" aria-pressed={sameCurrent} onClick={() => { setDrive('current'); setGuess(undefined); }}>同峰值电流 1 A</button>
      <button type="button" aria-pressed={!sameCurrent} onClick={() => { setDrive('accepted'); setGuess(undefined); }}>同接受功率 1 W</button>
    </div>
    <label className="gl-dial">
      <span>B 的损耗电阻 <b>{fmt(loss, 1)} R<sub>r</sub> ≈ {fmt(b.lossOhm, 4)} Ω</b></span>
      <input type="range" min="0" max="3" step=".1" value={loss} aria-label="B 的损耗电阻与辐射电阻之比"
        onChange={e => { setLoss(+e.target.value); setGuess(undefined); }} />
    </label>
    <div className="gl-choices gl-guess" role="group" aria-label="预测正侧面的辐射强度">
      <span>预测正侧面的辐射强度</span>
      {labels.map((label, i) => <button type="button" key={label} aria-pressed={guess === i}
        onClick={() => setGuess(i)}>{label}</button>)}
    </div>
    <div className="gl-feedback" role="status">
      {guess !== undefined && (guess === correct
        ? '预测正确。对照下图，找出决定强度的电流读数。'
        : '再看两副天线的峰值电流。正侧面的辐射强度与电流的平方成正比。')}
    </div>
    <div className="gl-comparison">
      <Cuts primary={1000 * a.uMax} secondary={1000 * b.uMax} />
      <table aria-label="两个短电流元的测量对照">
        <thead><tr><th scope="col">测量量</th><th scope="col"><i className="gl-line" />A</th><th scope="col"><i className="gl-line gl-b" />B</th></tr></thead>
        <tbody>
          {row('峰值电流 / A', fmt(a.peak), fmt(b.peak), sameCurrent)}
          {row('接受功率 / W', fmt(a.accepted, 4), fmt(b.accepted, 4), !sameCurrent)}
          {row('发热功率 / W', fmt(a.heat, 4), fmt(b.heat, 4))}
          {row('辐射功率 / W', fmt(a.radiated, 4), fmt(b.radiated, 4))}
          {row('峰值强度 / (mW/sr)', fmt(a.uMax * 1000, 2), fmt(b.uMax * 1000, 2))}
          {row('辐射效率', percent(a.efficiency), percent(b.efficiency))}
          {row('方向性系数 D', fmt(D, 2), fmt(D, 2))}
          {row('增益 G', fmt(a.gain), fmt(b.gain))}
          {row('增益 / dBi', fmt(toDb(a.gain), 2), fmt(toDb(b.gain), 2))}
        </tbody>
      </table>
    </div>
    <output className="gl-reading" aria-live="polite">
      {loss === 0 ? 'B 的损耗电阻为零，两副天线的所有读数相同。把电阻调到一个辐射电阻，再比较两种馈电条件。'
        : sameCurrent
          ? '两副天线的电流相同，实际强度曲线也重合。为维持 1 A，B 要多接受 ' + fmt(b.heat, 4) + ' W，这部分功率全部转化为热。再切到“同接受功率”。'
          : '两副天线各接受 1 W。B 的电流减小，正侧面的强度只剩 A 的 ' + percent(b.efficiency) + '。各方向同比例减弱，除以各自峰值以后，两条曲线仍然重合。'}
    </output>
    <p>由峰值电流可算得 <F tex="P_{\mathrm{rad}}=I_0^2 R_r/2" /> 和 <F tex="P_{\mathrm{acc}}=I_0^2(R_r+R_L)/2" />。这两副天线都绕轴对称，上图的 <F tex="\sin^2\theta" /> 曲线就能描述全部方向，所以 D 都是 1.5。要算增益，还得把 D 乘以辐射效率 <F tex="\eta=R_r/(R_r+R_L)" />。</p>
  </figure>;
}

// Solve the inverse problem on a dB scale so that equal gain is reachable exactly.
export function EqualGainTrial() {
  const [lossDb, setLossDb] = useState(0);
  const gain = 9 - lossDb;
  const fraction = 10 ** (-lossDb / 10);
  return <figure className="gain-lab" data-no-math="true">
    <figcaption>反过来，增益相同能推出方向性相同吗？</figcaption>
    <p>另有两副天线，都接受 1 W。甲无耗，方向性系数为 6 dBi。乙的方向性系数为 9 dBi。只改变乙的热损耗，使两者在各自最强方向上的场强相等。</p>
    <label className="gl-dial">
      <span>乙的耗散损耗 <b>{fmt(lossDb, 1)} dB　·　效率 {fmt(100 * fraction, 2)}%</b></span>
      <input type="range" min="0" max="6" step=".1" value={lossDb} aria-label="等增益实验的耗散损耗" onChange={e => setLossDb(+e.target.value)}/>
    </label>
    <div className="gl-choices">
      {[0, 1.5, 3, 4.5, 6].map(v => <button type="button" key={v} aria-pressed={v === lossDb} onClick={() => setLossDb(v)}>{v} dB</button>)}
    </div>
    <div className="gl-compare" aria-label="峰值辐射强度，条长按线性值绘制">
      {[6, gain].map((g, i) => <div key={i}>
        <span>{i ? '乙' : '甲'}　{fmt(g, 1)} dBi</span>
        <div><i style={{width: (100 * 10 ** ((g - 9) / 10)) + '%'}}/></div>
        <span>{fmt(10 ** (g / 10) / (4 * Math.PI))} W/sr</span>
      </div>)}
    </div>
    <output className="gl-reading" aria-live="polite">{gain === 6
      ? '两者的增益同为 6 dBi。乙只有约 50.12% 的功率变成辐射，但更集中的方向图补偿了损耗。若要覆盖主瓣以外的方向，还得看方向图。'
      : '乙的峰值增益比甲' + (gain > 6 ? '高' : '低') + ' ' + fmt(Math.abs(gain - 6), 1) + ' dB。固定方向性不变，试着' + (gain > 6 ? '增加' : '减小') + '损耗。'}</output>
  </figure>;
}

export function portReading(efficiency: number, reflection: number) {
  return computeEfficiencyChain({
    pinDbm: 30, gammaMag: reflection, ecdLinear: efficiency, directivityDbi: toDb(D),
  });
}

type Reference = 'pradW' | 'paccW' | 'pinW';
const references: { key: Reference; name: string; symbol: string; label: string }[] = [
  { key: 'pradW', name: '方向性系数', symbol: 'D', label: '辐射功率' },
  { key: 'paccW', name: '增益', symbol: 'G', label: '接受功率' },
  { key: 'pinW', name: '实现增益', symbol: 'G', label: '入射功率' },
];

function PowerStrip({ name, reading, reference }: {
  name: string; reading: ReturnType<typeof portReading>; reference: Reference;
}) {
  const quantity = reading[reference];
  const ratio = reading.eirpW / quantity;
  return <div className="gl-strip">
    <div className="gl-strip-head">
      <strong>{name}</strong>
      <span>辐射 {fmt(reading.pradW)} W</span>
      <span>发热 {fmt(reading.heatW)} W</span>
      <span>反射 {fmt(reading.reflectedW)} W</span>
    </div>
    <div className="gl-power" aria-hidden="true">
      <i className="gl-rad" style={{ width: percent(reading.pradW) }} />
      <i className="gl-heat" style={{ width: percent(reading.heatW) }} />
      <i className="gl-reflect" style={{ width: percent(reading.reflectedW) }} />
      <i className="gl-brace" style={{ width: percent(quantity) }} />
    </div>
    <div className="gl-equation">
      <span className="gl-fraction">
        <b>{fmt(reading.eirpW)} W</b>
        <span>{fmt(quantity)} W</span>
      </span>
      <span>= {fmt(ratio)}</span>
      <b>{fmt(toDb(ratio), 2)} dBi</b>
      <span className="gl-eirp">EIRP　{fmt(reading.eirpW)} W · {fmt(reading.eirpDbm, 2)} dBm</span>
    </div>
  </div>;
}

export function PortLab() {
  const [gamma, setGamma] = useState(.2);
  const [eta, setEta] = useState(.8);
  const [selected, setSelected] = useState(1);
  const ref = references[selected];
  const a = portReading(eta, 0);
  const b = portReading(eta, gamma);
  return <figure className="gain-lab" data-no-math="true">
    <figcaption>两副天线增益相同，只改变端口匹配，哪个比值会改变？</figcaption>
    <p>两副天线都取 D = 1.5，辐射效率相同。以实数阻抗为参考，两个端口的入射功率都是 <F tex="P_{\mathrm{inc}}=1\,\mathrm{W}" />。甲完全匹配，乙的反射系数可调。先选出你认为会改变的比值，再比较两行读数。</p>
    <div className="gl-dials">
      <label className="gl-dial">
        <span>乙的反射系数模 <b>|Γ| = {fmt(gamma, 2)}</b></span>
        <input type="range" aria-label="乙的反射系数模" min="0" max=".9" step=".1" value={gamma}
          onChange={e => setGamma(+e.target.value)} />
      </label>
      <label className="gl-dial">
        <span>两者的辐射效率 <b>η = {fmt(eta, 2)}</b></span>
        <input type="range" aria-label="两者的辐射效率" min=".1" max="1" step=".1" value={eta}
          onChange={e => setEta(+e.target.value)} />
      </label>
    </div>
    <div className="gl-choices" role="group" aria-label="选择一个比值，比较两副天线">
      {references.map((item, index) => <button type="button" key={item.key} aria-pressed={selected === index}
        onClick={() => setSelected(index)}>{item.name} {item.symbol}{item.key === 'pinW' && <sub>re</sub>}</button>)}
    </div>
    <div className="gl-legend">
      <span>三个比值的共同分子 <b>4πU<sub>max</sub> = EIRP</b></span>
      <span>括线标出分母　<strong>{ref.label}</strong></span>
    </div>
    <div className="gl-key">
      <span><i className="gl-rad" />辐射</span>
      <span><i className="gl-heat" />发热</span>
      <span><i className="gl-reflect" />反射</span>
    </div>
    <PowerStrip name="甲　完全匹配" reading={a} reference={ref.key} />
    <PowerStrip name="乙　可调匹配" reading={b} reference={ref.key} />
    <output className="gl-reading" aria-live="polite">
      {gamma === 0 ? '现在两个端口都完全匹配。把乙的 |Γ| 从 0 调到 0.50，再观察三个分母。'
        : ref.key === 'pradW' ? '分母只取绿色的辐射功率。乙的总辐射功率和峰值强度同比例下降，方向性系数保持 1.5。'
        : ref.key === 'paccW' ? '辐射和发热合起来就是接受功率。乙只接受 ' + fmt(b.paccW) + ' W，但每接受 1 W 的辐射效果与甲相同。试把分母换成入射功率。'
        : '分母取全部 1 W。乙反射了入射功率的 ' + percent(gamma ** 2) + '，实现增益比甲低 ' + fmt(b.mismatchLossDb, 2) + ' dB。'}
    </output>
    <p>同一副天线的三个比值都用 <F tex="4\pi U_{\max}" /> 作分子。这个量是等效全向辐射功率，表示要让理想全向源在同一距离上产生同样的最大功率密度，需要辐射多少功率。核对 1 W 的去向时，只加反射、发热和实际辐射三项。</p>
  </figure>;
}
