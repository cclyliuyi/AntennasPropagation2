import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cpModeResponse } from '../../kernel/patch/cp.ts';
import { cAbs, cInstant } from '../../kernel/radiation/complex.ts';
import {
  compareTerms,
  mirrorFields,
  MODE_Q,
  splitModes,
  type RetainedTerms,
} from './modelsA.ts';

type LabProps = { onExplore: () => void; prediction?: ReactNode };
const ink = 'var(--c-ink)';
const rule = 'var(--iq-rule)';
const pine = 'var(--iq-accent)';
const copper = 'var(--iq-alt)';
const paper = 'var(--iq-paper)';

const styles = `
  .inq-a{container:lab-a / inline-size;min-width:0;font-variant-numeric:tabular-nums}
  .inq-a .inq-a-pair,.inq-a .inq-a-modes,.inq-a .inq-a-terms{display:grid;gap:12px;align-items:center;grid-template-columns:repeat(2,minmax(0,1fr))}
  .inq-a .inq-a-figure{min-width:0;text-align:center;font-size:13px;line-height:1.5;color:var(--c-ink2)}
  .inq-a .inq-a-figure strong{color:var(--c-ink);font-weight:600}
  .inq-a .inq-a-pair{width:100%;max-width:492px;justify-self:center}
  .inq-a .inq-a-drawing{position:relative;margin:6px auto 0;background:var(--iq-paper);border:1px solid var(--iq-rule);border-radius:4px;overflow:hidden}
  .inq-a .inq-a-drawing canvas{position:absolute;inset:0;width:100%;height:100%;color:var(--iq-accent);border-color:var(--iq-alt);pointer-events:none}
  .inq-a svg.iq-chart{display:block;position:relative;width:100%;height:auto;max-height:none;overflow:visible;background:transparent}
  .inq-a .inq-a-figure svg{margin:auto;max-width:214px}
  .inq-a .inq-a-drawing svg{max-width:none}
  .inq-a svg text{font:500 13px var(--f-ui,sans-serif);letter-spacing:0}
  .inq-a.th-setup>svg.iq-chart{max-width:452px;margin:auto}
  .inq-a .inq-a-drawing text{font-size:14px;stroke:var(--iq-paper);stroke-width:3px;stroke-linejoin:round;paint-order:stroke}
  .inq-a .inq-a-frame{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;color:var(--c-ink2);font-size:13px}
  .inq-a .inq-a-pause{white-space:nowrap}
  .inq-a .inq-a-point{transition:transform .28s ease-out}
  .inq-a .inq-a-modes{grid-template-columns:1.25fr 1fr;gap:6px;align-items:start;width:100%;max-width:510px;justify-self:center}
  .inq-a .inq-a-response svg{max-width:267px}
  .inq-a .inq-a-response span + span{margin-inline-start:15px}
  .inq-a .inq-a-terms{grid-template-columns:minmax(0,1fr) minmax(150px,.47fr);gap:18px}
  .inq-a .inq-a-key{display:grid;gap:7px}
  .inq-a .inq-a-key button.iq-choice{display:flex;justify-content:space-between;align-items:center;gap:6px;font-variant-numeric:tabular-nums;padding:7px 9px}
  .inq-a .inq-a-key button span{white-space:nowrap}
  .inq-a .inq-a-key button[aria-pressed=false] span:first-child{text-decoration:line-through}
  .inq-a .inq-a-key button[aria-pressed=false] span:last-child{opacity:.65}
  .inq-a .inq-a-band{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
  .inq-a .inq-a-band + .inq-a-band{margin-inline-start:auto}
  .inq-a .inq-a-band em{color:var(--c-ink2);font-size:13px;font-style:normal}
  @container lab-a (max-width:520px){
    .inq-a .inq-a-pair{gap:7px}
    .inq-a .inq-a-response span + span{margin-inline-start:8px}
    .inq-a .inq-a-terms{grid-template-columns:minmax(0,1fr);gap:8px}
    .inq-a .inq-a-key{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
    .inq-a .inq-a-key button.iq-choice{flex-direction:column;gap:2px;padding:6px 1px}
    .inq-a .inq-a-band + .inq-a-band{margin-inline-start:0}
  }
  @container lab-a (max-width:350px){
    .inq-a.th-setup svg text{font-size:14px}
    .inq-a .inq-a-drawing text{font-size:16px}
  }
  @media(prefers-reduced-motion:reduce){.inq-a .inq-a-point{transition:none}}
`;

// Animate only a visible drawing. Use its owning window when the lesson is a portal.
type Clock = { start: number; frozen: number | null };

function animate(el: Element, clock: Clock, draw: (phase: number) => void) {
  const win = el.ownerDocument.defaultView;
  const phase = (elapsed: number) => elapsed * Math.PI * 2 / 3400;
  draw(phase(clock.frozen ?? performance.now() - clock.start));
  if (!win || clock.frozen !== null) return;
  const clockOffset = win.performance.timeOrigin - performance.timeOrigin;
  let frame = 0;
  let previous = -Infinity;
  const tick = (t: number) => {
    if (t - previous >= 33) {
      draw(phase(t + clockOffset - clock.start));
      previous = t;
    }
    frame = win.requestAnimationFrame(tick);
  };
  const observer = new win.IntersectionObserver(([entry]) => {
    win.cancelAnimationFrame(frame);
    if (entry.isIntersecting) frame = win.requestAnimationFrame(tick);
  });
  observer.observe(el);
  return () => { observer.disconnect(); win.cancelAnimationFrame(frame); };
}

function useMotion() {
  const [clock, setClock] = useState<Clock>(() => ({
    start: performance.now(),
    frozen: typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0 : null,
  }));
  const togglePlay = () => {
    const now = performance.now();
    setClock(clock.frozen === null
      ? { start: clock.start, frozen: now - clock.start }
      : { start: now - clock.frozen, frozen: null });
  };
  const toggle = (
    <button type="button" className="iq-choice inq-a-pause" onClick={togglePlay}>
      {clock.frozen === null ? '暂停动画' : '播放动画'}
    </button>
  );
  return { clock, toggle };
}

const probeX = 0.6;
const mapW = 184;
const mapH = 156;

// Map geometry is 100 px per wavelength with the dipole axis at x = 68 px.
function MirrorMap({ height, z, sign, real, clock }: {
  height: number; z: number; sign: -1 | 1; real: boolean; clock: Clock;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const hatch = useId();
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;
    const rows = real ? mapH / 2 : mapH;
    const image = ctx.createImageData(mapW, rows);
    const waves = new Float32Array(mapW * rows * 2);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < mapW; x++) {
        const p = mirrorFields((x + 0.5 - 68) / 100, (77.5 - y) / 100, height, sign);
        const { re, im } = real ? p.pec : p.trial;
        const i = (y * mapW + x) * 2;
        // Soft saturation near the mathematical point source. Both maps share one scale.
        const scale = 160 / Math.hypot(3, re, im);
        waves[i] = re * scale;
        waves[i + 1] = im * scale;
      }
    }
    const css = canvas.ownerDocument.defaultView!.getComputedStyle(canvas);
    const rgb = (color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      return ctx.getImageData(0, 0, 1, 1).data;
    };
    const positive = rgb(css.color);
    const negative = rgb(css.borderTopColor);
    return animate(canvas, clock, phase => {
      const cos = Math.cos(phase);
      const sin = Math.sin(phase);
      for (let i = 0; i < waves.length; i += 2) {
        const value = waves[i] * cos - waves[i + 1] * sin;
        const color = value > 0 ? positive : negative;
        image.data[2 * i] = color[0];
        image.data[2 * i + 1] = color[1];
        image.data[2 * i + 2] = color[2];
        image.data[2 * i + 3] = Math.abs(value);
      }
      ctx.putImageData(image, 0, 0);
    });
  }, [height, sign, real, clock]);

  const source = (depth: number, direction: number) => {
    const y = 78 - 100 * depth;
    return <g>
      <path d={`M26 78V${y}M21 78h10M21 ${y}H58`} stroke={ink} fill="none"/>
      <text x="18" y={82 - Math.sign(depth) * Math.max(10, Math.abs(depth) * 50)}
        textAnchor="end" fill={ink}>h</text>
      <g transform={`translate(68 ${y})`}>
        <circle r="8" fill={paper} stroke={ink} strokeWidth="1.2"/>
        {direction === 1 ? <circle r="3" fill={ink}/> :
          <path d="M-3 -3L3 3M-3 3L3 -3" stroke={ink} strokeWidth="2"/>}
        <text x="12" y="5" fill={ink}>{depth > 0 ? '实源' : '镜像'}</text>
      </g>
    </g>;
  };
  return (
    <div className="inq-a-figure">
      <strong>{real ? '实物 · 理想导体' : '替代 · 自由空间'}</strong>
      <div className="inq-a-drawing">
        <canvas ref={ref} width={mapW} height={mapH} aria-hidden="true"/>
        <svg className="iq-chart" viewBox="0 0 184 156" role="img"
          aria-label={`实源在界面上方 ${height} 个波长，${real ? '界面下方为理想导体' : '下方等距处有' + (sign < 0 ? '反向' : '同向') + '镜像'}，探针高度 ${z} 个波长`}>
          {real && <>
            <defs><pattern id={hatch} patternUnits="userSpaceOnUse" width="8" height="8">
              <path d="M0 8L8 0" stroke={rule} strokeWidth="1"/>
            </pattern></defs>
            <rect y="78" width="184" height="78" fill={`url(#${hatch})`}/>
            <text x="12" y="143" fill={ink}>导体</text>
          </>}
          <path d="M0 78H184" stroke={ink} strokeDasharray={real ? undefined : '4 4'} strokeWidth={real ? 2 : 1}/>
          {source(height, 1)}
          {!real && source(-height, sign)}
          <g className="inq-a-point" style={{transform: `translate(128px,${78 - z * 100}px)`}}>
            <circle r="8" fill={paper} stroke={ink} strokeWidth="1.4"/>
            <path d="M-5 0H5M0 -5V5" stroke={ink} strokeWidth="1.5"/>
            <text x="13" y="5" fill={ink}>P</text>
          </g>
        </svg>
      </div>
    </div>
  );
}

export function MirrorLab({ onExplore, prediction }: LabProps) {
  const [height, setHeight] = useState(0.25);
  const [z, setZ] = useState(0.30);
  const [sign, setSign] = useState<-1 | 1>(-1);
  const { clock, toggle } = useMotion();
  const props = { height, z, sign, clock };
  const field = mirrorFields(probeX, z, height, sign);
  return <>
    <figure className="th-setup inq-a" aria-label="镜像法实验布置">
      <style>{styles}</style>
      <div className="inq-a-pair">
        <MirrorMap {...props} real/>
        <MirrorMap {...props} real={false}/>
      </div>
      <figcaption>振子平行于导体表面，板距 h = {height.toFixed(2)}λ。沿振子轴线看，电流参考方向用 ⊙（向外）和 ⊗（向内）表示。</figcaption>
    </figure>
    {prediction}
    <div className="iq-lab inq-a">
      <div className="inq-a-frame">
        <span>瞬时电场　<span style={{color:pine}}>● 正</span>　<span style={{color:copper}}>● 负</span></span>
        <span>实物 |E| / E₀　<strong>{cAbs(field.pec).toFixed(3)}</strong></span>
        <span>替代 |E| / E₀　<strong>{cAbs(field.trial).toFixed(3)}</strong></span>
        {toggle}
      </div>
      <div className="iq-controls">
        <div className="inq-a-band" role="group" aria-label="探针位置">
          <em>探针 P</em>
          {([0.30, 0, -0.30]).map((value, i) =>
            <button type="button" className="iq-choice" key={value} aria-pressed={z === value}
              onClick={() => { if (z !== value) { setZ(value); onExplore(); } }}>
              {['上方', '界面', '下方'][i]}
            </button>)}
        </div>
        <div className="inq-a-band" role="group" aria-label="镜像电流">
          <em>镜像电流</em>
          {([-1, 1] as const).map(value =>
            <button type="button" className="iq-choice" key={value} aria-pressed={sign === value}
              onClick={() => { if (sign !== value) { setSign(value); onExplore(); } }}>
              {value === -1 ? '反向' : '同向'}
            </button>)}
        </div>
      </div>
      <label className="iq-slider">
        <span>水平电偶极子高度 h　{height.toFixed(2)}λ</span>
        <input type="range" min="0.10" max="0.60" step="0.01" value={height}
          aria-label="水平电偶极子高度" aria-valuetext={`${height.toFixed(2)} 倍波长`}
          onChange={e => { setHeight(e.currentTarget.valueAsNumber); onExplore(); }}/>
      </label>
      <div className="iq-hint" aria-live="polite">
        E₀ 为单源在 λ 处的辐射项幅度。探针 P 在实源右侧 {probeX.toFixed(2)}λ，高度 z = {z === 0 ? '0' : z.toFixed(2) + 'λ'}。{z < 0
          ? '左图的探针位于理想导体内部，右图同一位置仍在自由空间。'
          : z === 0
            ? sign < 0 ? '两个源在界面处的切向电场相消。' : '同向镜像使界面处的切向电场相加。'
            : sign < 0 ? '改变源的高度，比较两侧探针的读数。' : '试把探针移到界面，检查切向电场。'}
      </div>
    </div>
  </>;
}

const fields = [
  { label: '辐射', power: '1/r', color: pine },
  { label: '感应', power: '1/r²', color: copper },
  { label: '准静态', power: '1/r³', color: ink },
];
const allTerms: RetainedTerms = [true, true, true];
const radOnly: RetainedTerms = [true, false, false];
const minRadius = 0.02;
const logMin = Math.log10(minRadius);
const radiusFraction = (r: number) => (Math.log10(r) - logMin) / (1 - logMin);
const ticks = [minRadius, 0.1, 1, 10];
const mapR = (r: number) => 38 + 263 * radiusFraction(r);
const mapField = (level: number) => 16 + (3.5 - level) * 17;
const levelAt = (i: number, r: number) => -Math.log10(r) - i * Math.log10(2 * Math.PI * r);
const pretty = (n: number) => n >= 0.01 ? n.toFixed(2) : n.toPrecision(2);

function EquatorialProbe({radius}: {radius: number}) {
  const x = (r: number) => 116 + 218 * radiusFraction(r);
  const point = x(radius);
  const distance = Number(radius.toPrecision(3));
  return (
    <figure className="th-setup inq-a" aria-label="赫兹偶极子三项场实验布置">
      <svg className="iq-chart" viewBox="0 0 364 116" role="img"
        aria-label={`偶极子竖直放置，探针 P 位于其中点右侧 ${distance} 个波长处，两者的连线与振子垂直。`}>
        <path d="M6 60H354" stroke={ink} strokeDasharray="4 4" opacity=".5"/>
        <path d="M52 72H64V60" fill="none" stroke={ink}/>
        <text x="52" y="15" fill={ink} textAnchor="middle">竖直偶极子</text>
        <path d="M52 26V55M52 65V94" stroke={copper} strokeWidth="6" strokeLinecap="round"/>
        <path d="M34 86V34l-4 7m4-7 4 7" fill="none" stroke={copper} strokeWidth="1.8"/>
        <text x="25" y="50" textAnchor="end" fill={copper}>I</text>
        <path d={`M52 60H${point}`} stroke={pine} strokeWidth="1.8"/>
        <circle cx="52" cy="60" r="3.1" fill={paper} stroke={ink} strokeWidth="1.3"/>
        <text x={(52 + point) / 2} y="53" fill={pine} textAnchor="middle">r</text>
        {ticks.map(r => <g key={r} transform={`translate(${x(r)} 0)`}>
          <path d="M0 72V87" stroke={rule}/>
          <text y="105" textAnchor="middle" fill={ink}>{r}λ</text>
        </g>)}
        <g transform={`translate(${point} 60)`}>
          <path d="M0 10V28" stroke={pine} strokeDasharray="2 2"/>
          <circle r="9" fill={paper} stroke={pine} strokeWidth="2"/>
          <path d="M-5 0H5M0 -5V5" stroke={pine} strokeWidth="1.8"/>
          <text y="-17" fill={pine} textAnchor="middle">探针 P</text>
        </g>
      </svg>
      <figcaption>探针 P 位于赤道面内，距振子中点 r = {distance}λ。距离用对数刻度表示。</figcaption>
    </figure>
  );
}

function DecayGraph({ radius, kept }: { radius: number; kept: RetainedTerms }) {
  return (
    <svg className="iq-chart" viewBox="0 0 346 190" role="img"
      aria-label="以一倍波长处的辐射项幅度为单位，三项的幅度随距离按不同斜率下降。虚线表示已删除的项。">
      {([2, 0, -2, -4]).map((p, i) => (
        <g key={p}>
          <path d={`M38 ${mapField(p)}H301`} stroke={rule}/>
          <text x="32" y={mapField(p) + 4} textAnchor="end" fill={ink}>{['10²','1','10⁻²','10⁻⁴'][i]}</text>
        </g>
      ))}
      {ticks.map(r => (
        <g key={r}>
          <path d={`M${mapR(r)} 16V161`} stroke={rule}/>
          <text x={mapR(r)} y="181" textAnchor="middle" fill={ink}>{r}λ</text>
        </g>
      ))}
      <path className="inq-a-point" d="M0 13V161" stroke={ink} strokeDasharray="2 3"
        style={{transform:`translateX(${mapR(radius)}px)`}}/>
      {fields.map(({ color, power }, i) => (
        <g key={power} fill={color}>
          <path d={`M38 ${mapField(levelAt(i, minRadius))}L301 ${mapField(levelAt(i, 10))}`}
            stroke={color} strokeWidth={kept[i] ? 2.5 : 1.2} strokeDasharray={kept[i] ? undefined : '4 4'}/>
          <circle className="inq-a-point" r="4"
            style={{transform:`translate(${mapR(radius)}px, ${mapField(levelAt(i, radius))}px)`}}
            fill={kept[i] ? color : paper} stroke={color} strokeWidth="1.5"/>
          <text x="308" y={mapField(levelAt(i, 10)) + 4}>{power}</text>
        </g>
      ))}
    </svg>
  );
}

export function TermsLab({ onExplore, prediction }: LabProps) {
  const [radius, setRadius] = useState(0.1);
  const [kept, setKept] = useState<RetainedTerms>(allTerms);
  const { magnitudes, errorPct, exact, approx } = compareTerms(radius, kept);
  const phase = Math.atan2(
    approx.im * exact.re - approx.re * exact.im,
    approx.re * exact.re + approx.im * exact.im
  ) * 180 / Math.PI;
  const changeTerms = (next: RetainedTerms) => {
    if (!kept.every((k, i) => k === next[i])) { setKept(next); onExplore(); }
  };
  const move = (r: number) => { if (r !== radius) { setRadius(r); onExplore(); } };
  return <>
    <EquatorialProbe radius={radius}/>
    {prediction}
    <div className="iq-lab inq-a">
      <style>{styles}</style>
      <div className="inq-a-frame">
        <span>各项幅度 · 以 r = λ 处的辐射项为 1</span>
        <span>实线保留，虚线删去</span>
      </div>
      <div className="inq-a-terms">
        <DecayGraph radius={radius} kept={kept}/>
        <div className="inq-a-key" role="group" aria-label="选择保留的项">
          {fields.map(({ label, power }, i) => (
            <button type="button" key={label} className="iq-choice" aria-pressed={kept[i]}
              aria-label={`${label}项 ${power}，幅度 ${pretty(magnitudes[i] / radius)}`}
              onClick={() => {
                const next: [boolean, boolean, boolean] = [...kept];
                next[i] = !next[i];
                changeTerms(next);
              }}>
              <span>{label} {power}</span>
              <span>{pretty(magnitudes[i] / radius)}</span>
            </button>
          ))}
        </div>
      </div>
      <label className="iq-slider">
        <span>观察距离 r　{Number(radius.toPrecision(3))}λ</span>
        <input type="range" min="-1.70" max="1" step="0.01" value={Math.log10(radius)}
          aria-label="观察距离" aria-valuetext={`${radius.toPrecision(3)} 倍波长`}
          onChange={e => move(Math.max(minRadius, 10 ** e.currentTarget.valueAsNumber))}/>
      </label>
      <div className="iq-controls">
        <div className="inq-a-band">
          {[0.1, 1, 10].map(r =>
            <button type="button" className="iq-choice" key={r} aria-pressed={r === radius}
              onClick={() => move(r)}>{r}λ</button>)}
        </div>
        <div className="inq-a-band">
          <button type="button" className="iq-choice" aria-pressed={kept[0] && !kept[1] && !kept[2]}
            onClick={() => changeTerms(radOnly)}>只留辐射项</button>
          <button type="button" className="iq-choice" aria-pressed={kept.every(Boolean)}
            onClick={() => changeTerms(allTerms)}>恢复三项</button>
        </div>
      </div>
      <div className="iq-reading" aria-live="polite">
        <span>复场误差 <strong>{errorPct.toFixed(2)}%</strong></span>
        <span>相位偏差 <strong>{cAbs(approx) < 1e-10 ? '未定义' : phase.toFixed(2) + '°'}</strong></span>
        <span>{errorPct <= 5 ? '满足' : '超出'} 5% 容差</span>
      </div>
      <div className="iq-hint">
        {kept.every(Boolean) ? '点选各项可单独删去或恢复。' :
          !kept.some(Boolean) ? '三项全部删去，近似场为零。' :
          '误差取两复场之差的模，除以完整场的模。'}
      </div>
    </div>
  </>;
}

type Modes = ReturnType<typeof splitModes>;

function Patch({ split }: { split: number }) {
  const cut = 59 * Math.sqrt(split / (2 * MODE_Q));
  return (
    <figure className="th-setup inq-a" aria-label="切角贴片实验布置">
      <svg className="iq-chart" viewBox="0 0 364 162" role="img"
        aria-label={`俯视方形贴片，${split === 0 ? '尚未切角' : '上下两角已沿同一对角线对称切去'}。馈点位于中心左下，激励 x 和 y 两个正交模式。观察方向垂直于贴片。`}>
        <text x="86" y="15" textAnchor="middle" fill={ink}>俯视</text>
        <g transform="translate(14 18)">
          <path d="M72 13L131 72L72 131L13 72Z" fill="none" stroke={copper} strokeDasharray="3 3"/>
          <path d={`M13 72L${72-cut} ${13+cut}h${2*cut}L131 72L${72+cut} ${131-cut}h${-2*cut}Z`}
            fill={copper} fillOpacity=".16" stroke={copper} strokeWidth="1.5" strokeLinejoin="round"/>
          <path d="M22 72H122M72 27V117" stroke={ink} strokeDasharray="3 3" opacity=".55"/>
          <path d="M72 72H114l-5 -3m5 3l-5 3" stroke={pine} strokeWidth="2" fill="none"/>
          <path d="M72 72V34l-3 5m3 -5l3 5" stroke={copper} strokeWidth="2" fill="none"/>
          <text x="104" y="65" fill={pine}>x</text>
          <text x="79" y="44" fill={copper}>y</text>
          <path d="M54 90L33 111H5" fill="none" stroke={ink}/>
          <text x="4" y="129" fill={ink}>馈点</text>
          <circle cx="54" cy="90" r="4" fill={ink} stroke={paper} strokeWidth="1.5"/>
          <path d={`M72 ${13+cut}L102 10H110M72 ${131-cut}L102 134H110`}
            stroke={copper} fill="none" strokeDasharray="3 2"/>
          {[15,138].map(y => <text key={y} x="114" y={y} fill={copper}>{split === 0 ? '待切' : '切角'}</text>)}
        </g>
        <path d="M182 8V154" stroke={rule}/>
        <text x="272" y="15" textAnchor="middle" fill={ink}>侧视</text>
        <rect x="202" y="96" width="140" height="26" fill={pine} fillOpacity=".07" stroke={rule}/>
        <path d="M219 95H325" stroke={copper} strokeWidth="4"/>
        <text x="219" y="85" fill={copper}>贴片</text>
        <text x="272" y="114" fill={ink} textAnchor="middle">介质层</text>
        <path d="M202 122H342" stroke={ink} strokeWidth="3"/>
        <text x="272" y="142" fill={ink} textAnchor="middle">接地板</text>
        <path d="M272 92V33l-4 7m4-7 4 7" fill="none" stroke={pine} strokeWidth="2"/>
        <text x="282" y="64" fill={pine}>观察方向</text>
      </svg>
      <figcaption>从贴片正上方观察。馈点同时激励 x、y 两个正交模式，切角尺寸仅作示意。</figcaption>
    </figure>
  );
}

function Resonances({ modes, detuning }: { modes: Modes; detuning: number }) {
  const x = (u: number) => 90 + u * 44;
  const y = (amp: number) => 110 - amp * 90;
  const curve = (fm: number) => Array.from({ length: 151 }, (_, i) => {
    const u = (i - 75) / 44;
    return `${x(u)},${y(cpModeResponse(1 + u / MODE_Q, fm, MODE_Q).amp).toFixed(2)}`;
  }).join(' ');
  return (
    <div className="inq-a-figure inq-a-response">
      <strong>两模谐振</strong>
      <svg className="iq-chart" viewBox="0 0 180 144" role="img" aria-label="两条模态响应曲线，竖线为工作频率">
        <path d="M15 20H165M15 65H165M15 110H165M90 15V110" stroke={rule}/>
        <path d={`M${x(detuning)} 12V110`} stroke={ink} strokeWidth="1.2"/>
        <polyline points={curve(modes.fa)} stroke={pine} strokeWidth="2.5" fill="none"/>
        <polyline points={curve(modes.fb)} stroke={copper} strokeWidth="2.5" strokeDasharray="5 3" fill="none"/>
        <circle cx={x(detuning)} cy={y(modes.a.amp)} r="4.8" fill={pine} stroke={paper}/>
        <circle cx={x(detuning)} cy={y(modes.b.amp)} r="3" fill={copper} stroke={paper}/>
        {[-1,0,1].map(t => <text key={t} x={x(t)} y="130" fill={ink} textAnchor="middle">{t === 0 ? 'f₀' : t < 0 ? '−1' : '+1'}</text>)}
      </svg>
      <span style={{color:pine}}>x　{modes.a.amp.toFixed(2)}</span>
      <span style={{color:copper}}>y　{modes.b.amp.toFixed(2)}</span>
    </div>
  );
}

function PolarTrace({ modes, clock }: { modes: Modes; clock: Clock }) {
  const arrow = useRef<SVGPathElement>(null);
  const { a, b, arDb } = modes;
  const point = (theta: number) => [72 + 55 * cInstant(a, theta), 72 - 55 * cInstant(b, theta)];
  const path = Array.from({ length: 101 }, (_, i) =>
    point(i * Math.PI / 50).map(n => n.toFixed(2)).join(',')
  ).join(' ');
  useEffect(() => {
    const marker = arrow.current;
    if (!marker) return;
    return animate(marker, clock, theta => {
      const x = 72 + 55 * cInstant(a, theta);
      const y = 72 - 55 * cInstant(b, theta);
      marker.setAttribute('d', `M72 72L${x} ${y}m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0`);
    });
  }, [a, b, clock]);
  const kind = !Number.isFinite(arDb) ? '线极化' : arDb < 1e-5 ? '圆极化' : '椭圆极化';
  return (
    <div className="inq-a-figure">
      <strong>电场端点轨迹</strong>
      <svg className="iq-chart" viewBox="0 0 144 144" role="img" aria-label={kind}>
        <circle cx="72" cy="72" r="55" fill="none" stroke={rule} strokeDasharray="3 3"/>
        <path d="M8 72H136M72 8V136" stroke={rule}/>
        <text x="127" y="66" fill={ink}>x</text>
        <text x="79" y="14" fill={ink}>y</text>
        <polyline points={path} stroke={pine} strokeWidth="2.4" fill="none"/>
        <path ref={arrow} fill={copper} stroke={copper} strokeWidth="2"/>
        <circle cx="72" cy="72" r="2.2" fill={ink}/>
      </svg>
      {kind}
    </div>
  );
}

export function ModesLab({ onExplore, prediction }: LabProps) {
  const [split, setSplit] = useState(0);
  const [detuning, setDetuning] = useState(0);
  const { clock, toggle } = useMotion();
  const modes = splitModes(split, detuning);
  const separate = (s: number) => { if (split !== s) { setSplit(s); onExplore(); } };
  const retune = (v: number) => { if (detuning !== v) { setDetuning(v); onExplore(); } };
  return <>
    <Patch split={split}/>
    {prediction}
    <div className="iq-lab inq-a">
      <style>{styles}</style>
      <div className="inq-a-modes">
        <Resonances modes={modes} detuning={detuning}/>
        <PolarTrace modes={modes} clock={clock}/>
      </div>
      <div className="inq-a-frame">
        <span>频差与偏频均以 f₀ / Q 为单位，Q = {MODE_Q}</span>
        {toggle}
      </div>
      <label className="iq-slider">
        <span>切角引起的归一化频差　{split.toFixed(2)}</span>
        <input type="range" min="0" max="2" step="0.02" value={split} aria-label="切角引起的归一化频差"
          onChange={e => separate(e.currentTarget.valueAsNumber)}/>
      </label>
      <label className="iq-slider">
        <span>工作频率相对中心的偏移　{detuning.toFixed(2)}</span>
        <input type="range" min="-1" max="1" step="0.01" value={detuning} aria-label="工作频率相对中心的偏移"
          onChange={e => retune(e.currentTarget.valueAsNumber)}/>
      </label>
      <div className="iq-controls">
        {[0, 1, 2].map(s => (
          <button key={s} type="button" className="iq-choice" aria-pressed={s === split}
            onClick={() => separate(s)}>频差 {s}</button>
        ))}
        <button type="button" className="iq-choice" aria-pressed={detuning === 0}
          onClick={() => retune(0)}>回到中心频率</button>
      </div>
      <div className="iq-reading" aria-live="polite">
        <span>相位差 <strong>{modes.phase.toFixed(1)}°</strong></span>
        <span>轴比 <strong>{Number.isFinite(modes.arDb) ? modes.arDb.toFixed(2) : '∞'} dB</strong></span>
      </div>
      <div className="iq-hint">
        {split === 0 ? '两条响应曲线重合。' :
          detuning !== 0 ? '竖线标出工作频率，比较两条曲线在此处的高度。' :
          '两模在中心频率等幅，留意相位差怎样改变轨迹。'}
      </div>
    </div>
  </>;
}
