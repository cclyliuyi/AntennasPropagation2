import { DEG2RAD, uniformUlaAf, type Complex } from '../../kernel/array/arrayPhysics.ts';

const ink = 'var(--c-ink)';
const muted = 'var(--c-ink2)';
const accent = 'var(--iq-accent)';
const alt = 'var(--iq-alt)';
const rule = 'var(--iq-rule)';
const paper = 'var(--iq-paper)';
const chartStyle = {
  maxWidth: 540, margin: '0 auto', font: '13px var(--f-ui,sans-serif)', fontVariantNumeric: 'tabular-nums',
};
const chartWidth = (width: number) => Math.min(chartStyle.maxWidth, Math.max(260, width));

// Origin at the array centre, positive angles clockwise from broadside.
function at(deg: number, radius: number) {
  return (radius * Math.sin(deg * DEG2RAD)).toFixed(2) + ',' + (-radius * Math.cos(deg * DEG2RAD)).toFixed(2);
}

function arc(from: number, to: number, r: number) {
  return 'M' + at(from, r) + 'A' + r + ' ' + r + ' 0 0 ' + Number(to > from) + ' ' + at(to, r);
}

function guides(radius: number, span: number) {
  return (
    <g fill="none" stroke={rule}>
      <path d={arc(-span, span, radius)} />
      <path d={arc(-span, span, radius / 2)} strokeDasharray="2 3" />
      {[-60, -30, 0, 30, 60].filter(d => Math.abs(d) < span).map(d =>
        <path key={d} d={'M0,0L' + at(d, radius)} stroke={d ? rule : muted} strokeDasharray={d ? '3 4' : '4 3'} />
      )}
    </g>
  );
}

export function SynthesisSetup({ width, u, weights, curve }: {
  width: number;
  u: number;
  weights: readonly Complex[];
  curve: readonly { u: number; requested: number }[];
}) {
  const w = chartWidth(width);
  const pitch = (w - 26) / 20; // Keep λ/2 fixed as the array grows from 5 to 21 elements.
  const half = (weights.length - 1) / 2;
  const angle = Math.asin(u) / DEG2RAD;
  const rayLength = Math.abs(u) === 1 ? Math.max(94, half * pitch + 12) : 94;
  const amplitudes = weights.map(weight => Math.hypot(weight.re, weight.im));
  const peak = Math.max(...amplitudes, 1e-12);
  const target = curve.map(p => at(Math.asin(p.u) / DEG2RAD, p.requested * 86)).join(' ');
  return (
    <figure className="th-setup" aria-label="从目标场反求直线阵激励实验布置">
      <svg className="iq-chart" style={chartStyle} viewBox={'0 0 ' + w + ' 174'} role="img"
        aria-label={weights.length + ' 元半波间距线阵，观察角 ' + angle.toFixed(1) + ' 度，角度从阵面法线量起'}>
        <g fill={muted}>
          <text x={6} y={15} fill={ink} fontWeight={600}>{weights.length} 元线阵</text>
          <text x={6} y={35}>d = λ/2</text>
          <text x={w / 2} y={15} textAnchor="middle">法线 0°</text>
          <text x={w - 6} y={15} textAnchor="end" fill={accent} fontWeight={600}>θ = {angle.toFixed(1)}°</text>
          <text x={w - 6} y={35} textAnchor="end">u = {u.toFixed(2)}</text>
        </g>
        <g transform={'translate(' + w / 2 + ' 112)'}>
          {guides(88, 90)}
          <path d={'M0,0L' + target + 'Z'} fill={alt} fillOpacity=".21" stroke={alt} strokeWidth={1.8} strokeLinejoin="round"/>
          <path d={arc(0, angle, 42)} fill="none" stroke={accent} strokeWidth="2"/>
          <path d={'M' + (10 - w / 2) + ' 0H' + (w / 2 - 10)} stroke={rule} />
          <g transform={'rotate(' + angle + ')'}>
            <path d={'M0 0V' + (3 - rayLength)} stroke={accent} strokeWidth={1.5}/>
            <path d="M0 0L-4 8H4Z" transform={'translate(0 ' + -rayLength + ')'} fill={accent}/>
          </g>
          {amplitudes.map((value, i) =>
            <g key={i} transform={'translate(' + ((i - half) * pitch) + ' 0)'}>
              <circle r={Math.min(5, pitch * .34)} fill={paper} stroke={accent} strokeWidth={1.6}/>
              <circle r={1.4} fill={accent} />
              <rect x={-3} y={8} width={6} height={23} rx={1.6} fill={accent} opacity=".09" />
              <rect x={-3} y={8} width={6} height={23 * value / peak} rx={1.6} fill={accent} />
            </g>
          )}
          <path d={'M' + -half * pitch + ' 35v8m0 -4H' + half * pitch + 'm0 -4v8'} stroke={muted} fill="none"/>
          <text y={58} fill={ink} textAnchor="middle">阵长 {half}λ</text>
        </g>
      </svg>
      <figcaption>轮廓是目标场幅，箭头指向选中的观察方向。各竖条表示阵元的相对馈电幅度。</figcaption>
    </figure>
  );
}

// Same half-wavelength, uniform eight-element array as trackingRun, sampled across the whole upper half-plane.
function trackingPattern(beam: number, radius: number) {
  const u = Math.sin(beam * DEG2RAD);
  return 'M0,0L' + Array.from({ length: 361 }, (_, i) => {
    const angle = i / 2 - 90;
    const af = uniformUlaAf(8, Math.PI * (Math.sin(angle * DEG2RAD) - u));
    return at(angle, radius * af ** 2);
  }).join(' ') + 'Z';
}

export function FeedbackSetup({ width, sample }: {
  width: number;
  sample: { step: number; arrival: number; beam: number };
}) {
  const { step, arrival, beam } = sample;
  const w = chartWidth(width);
  const r = Math.min(94, (w / 4 - 7) / Math.sin(52 * DEG2RAD));
  const baseline = r + 34;
  return (
    <figure className="th-setup" aria-label="开环和闭环波束跟踪实验布置">
      <svg className="iq-chart" style={chartStyle} viewBox={'0 0 ' + w + ' ' + (baseline + 38)} role="img"
        aria-label={'第 ' + step + ' 拍，来波 ' + arrival + ' 度。开环固定为零度，闭环指向 ' + beam.toFixed(1) + ' 度'}>
        <line x1={w / 2} x2={w / 2} y1={8} y2={baseline + 29} stroke={rule} />
        {[0, beam].map((bearing, i) => {
          const color = i ? accent : muted;
          return (
            <g key={i} transform={'translate(' + (w / 4 * (1 + 2 * i)) + ' ' + baseline + ')'} textAnchor="middle">
              <text fill={color} y={16 - baseline} fontWeight={600}>{i ? '闭环 ' + bearing.toFixed(1) + '°' : '开环 0°'}</text>
              {guides(r, 52)}
              <path d={trackingPattern(bearing, r)} stroke={color} strokeWidth={1.7} strokeLinejoin="round"
                fill={color} fillOpacity={.18} />
              <path d={'M0,0L' + at(bearing, r)} stroke={color} strokeWidth={1.4} />
              <path d={arc(bearing, arrival, .55 * r)} strokeWidth={2.3} fill="none" stroke={alt} />
              <g transform={'rotate(' + arrival + ')'}>
                <path d={'M0 ' + (-r - 7) + 'V-4'} stroke={alt} strokeWidth="2" strokeDasharray="5 4" />
                <path d="M0 0L-4 -10H4Z" transform={'translate(0 ' + (-r * .68) + ')'} fill={alt}/>
              </g>
              <line x1={-47} x2={47} y1={3} y2={3} stroke={muted}/>
              {Array.from({ length: 8 }, (_, k) =>
                <circle key={k} cx={(k - 3.5) * 12} cy={3} r={3.6} fill={paper} stroke={color} strokeWidth={1.6} />
              )}
              <text y={29} fill={ink}>夹角 {Math.abs(arrival - bearing).toFixed(1)}°</text>
            </g>
          );
        })}
      </svg>
      <figcaption>第 {step} 拍 · 虚线表示来波方向 {arrival}°，轮廓表示八元阵的归一化接收功率。</figcaption>
    </figure>
  );
}
