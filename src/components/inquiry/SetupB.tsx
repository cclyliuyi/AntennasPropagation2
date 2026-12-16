import type { CSSProperties } from 'react';
import { C0 } from '../../kernel/constants.ts';
import type { FriisLock, ThirdPair } from './modelsB.ts';

const ink = 'var(--c-ink)';
const muted = 'var(--c-ink2)';
const accent = 'var(--iq-accent)';
const copper = 'var(--iq-alt)';
const rule = 'var(--iq-rule)';
const paper = 'var(--iq-paper)';
const diagram: CSSProperties = {
  maxWidth: 442, justifySelf: 'center', fill: ink,
  font: '16px var(--f-ui, sans-serif)', fontVariantNumeric: 'tabular-nums',
};

// Side elevation. The horns indicate boresight only, not effective aperture.
function Horn({ x, color, facing = 1 }: { x: number; color: string; facing?: 1 | -1 }) {
  return (
    <g transform={`translate(${x} 53) scale(${facing} 1)`} strokeLinejoin="round" strokeLinecap="round">
      <g fill="none" stroke={muted} strokeWidth={1.6}>
        <path d="M-4 8V31M-16 32H9M-4 17L-13 31M-4 17L5 31" />
        <path d="M-25 0H-19" strokeWidth={3} />
      </g>
      <g stroke={color} strokeWidth={1.8}>
        <path d="M-20 -6H-7L20 -18V18L-7 6H-20Z" fill={color} fillOpacity={.1} />
        <path d="M-7 -7V7M-20 -7V7" strokeWidth={2.5} />
        <ellipse cx="20" cy="0" rx="3" ry="18" fill={paper} />
      </g>
    </g>
  );
}

export function FriisSetup({ lock, freq }: { lock: FriisLock; freq: number }) {
  const tx = lock === 'areas' ? '有效口径固定' : '增益固定';
  const rx = lock === 'gains' ? '增益固定' : '有效口径固定';
  const wavelength = (100 * C0 / (freq * 1e9)).toFixed(1);
  const spacing = 40 / freq;
  return (
    <figure className="th-setup" aria-label="自由空间收发实验布置">
      <svg className="iq-chart" style={diagram} viewBox="0 0 360 124" textAnchor="middle" role="img"
        aria-label={`两副天线相向对准，距离固定。发射端${tx}，接收端${rx}。当前波长约 ${wavelength} 厘米。`}>
        <text x="54" y="18" fill={accent} fontWeight="600">发射端</text>
        <text x="306" y="18" fill={copper} fontWeight="600">接收端</text>
        <text x="180" y="18">{freq.toFixed(2)} GHz</text>
        <Horn x={54} color={accent} />
        <Horn x={306} color={copper} facing={-1} />
        <g stroke={accent} strokeWidth={1.6} fill="none">
          {Array.from({ length: Math.floor(168 / spacing) + 1 }, (_, i) =>
            <path key={i} transform={`translate(${94 + i * spacing} 53)`}
              d="M0 -16Q6 0 0 16" opacity={.72} />)}
          <path d="M80 53H277" />
        </g>
        <path d="M278 53L268 48V58Z" fill={accent} />
        <path d="M54 89V97M54 93H129M231 93H306M306 89V97" stroke={muted} fill="none" />
        <text x="180" y="98" fill={muted}>距离 R 固定</text>
        <text x="54" y="120" fill={accent}>{tx}</text>
        <text x="306" y="120" fill={copper}>{rx}</text>
        <text x="180" y="120">λ ≈ {wavelength} cm</text>
      </svg>
      <figcaption>发射功率不变。波前间距表示波长，天线图标只示意朝向。</figcaption>
    </figure>
  );
}

export function MeasureSetup({ pair }: { pair: ThirdPair | null }) {
  // Until a third measurement is chosen, show the last completed one.
  const current = pair ?? 'AC';
  const standby = ['A', 'B', 'C'].find(id => !current.includes(id));
  const shot = pair ? 3 : 2;
  return (
    <figure className="th-setup" aria-label="三天线增益测量实验布置">
      <svg className="iq-chart" style={diagram} viewBox="0 0 360 124" textAnchor="middle" role="img"
        aria-label={`第 ${shot} 次测量，${current[0]} 发射，${current[1]} 接收，${standby} 待用。`}>
        <text x="42" y="18" fill={accent} fontWeight="600">{current[0]} 发射</text>
        <text x="204" y="18" fill={copper} fontWeight="600">{current[1]} 接收</text>
        <text x="314" y="18" fill={muted}>{standby} 待用</text>
        <Horn x={42} color={accent} />
        <Horn x={204} color={copper} facing={-1} />
        <path d="M72 53H170" stroke={accent} strokeWidth={2} />
        <path d="M176 53L165 48V58Z" fill={accent} />
        <text x="123" y="41">第 {shot} 次</text>
        <path d="M266 4V88" stroke={muted} strokeDasharray="3 4" />
        <g opacity={.68}><Horn x={314} color={muted} /></g>
        <path d="M6 96H354" stroke={rule} />
        {['AB', 'AC', pair].map((p, i) =>
          <text key={i} x={60 + 120 * i} y="117" fill={i + 1 === shot ? accent : muted}
            fontWeight={i + 1 === shot ? 700 : 400}>
            {i + 1} · {p ? `${p[0]} → ${p[1]}` : '待选'}
          </text>)}
      </svg>
      <figcaption>每次只让两副天线相向对准。下方三角图记录配对关系。</figcaption>
    </figure>
  );
}

export function DelaySetup({ stec, l1, l2 }: { stec: number; l1: number; l2: number }) {
  const arrivals = [l1, l2].map(m => m / C0 * 1e9);
  const ns = arrivals.map(t => t.toFixed(1) + ' ns');
  return (
    <figure className="th-setup" aria-label="卫星双频传播实验布置">
      <svg className="iq-chart" style={diagram} viewBox="0 0 360 143" textAnchor="middle" role="img"
        aria-label={`同一卫星沿同一路径向接收机发送两路码信号。相对参考时刻，L1 晚 ${ns[0]}，L2 晚 ${ns[1]}。`}>
        <path d="M4 60Q79 39 154 60V87Q79 66 4 87Z"
          fill={accent} fillOpacity={.04 + stec * .0028} stroke={accent} strokeWidth={.8} />
        <path d="M4 132Q79 111 154 132" fill="none" stroke={muted} strokeWidth={1.6} />
        <g transform="translate(42 26) rotate(-45) scale(.8)" stroke={accent} strokeWidth={1.6}>
          <path d="M-32 0H32" />
          <path d="M-32 -6H-14V6H-32ZM14 -6H32V6H14Z" fill={accent} fillOpacity={.14} />
          <path d="M-26 -6V6M-20 -6V6M20 -6V6M26 -6V6" strokeWidth={1} />
          <rect x="-8" y="-9" width="16" height="17" rx="2" fill={paper} />
          <path d="M-8 8Q0 18 8 8" fill={accent} />
        </g>
        <text x="115" y="24">卫星</text>
        <path d="M50 34L120 102" stroke={copper} strokeWidth={2.2} />
        <path d="M121 103L110 99L117 92Z" fill={copper} />
        <text x="37" y="71" fill={accent}>电离层</text>
        <g transform="translate(125 110)" stroke={ink} strokeWidth={1.6}>
          <path d="M0 0V15M-10 15H10" />
          <path d="M-13 2Q-11 -8 0 -8Q11 -8 13 2Z" fill={paper} />
          <path d="M-14 2H14" strokeWidth={3} />
        </g>
        <text x="51" y="112">接收机</text>
        <path d="M165 6V139" stroke={rule} />
        <text x="263" y="18">码信号到达时刻</text>
        <path d="M212 37V121H349M341 117L349 121L341 125" fill="none" stroke={muted} />
        {arrivals.map((t, i) => {
          const y = 56 + i * 44;
          const x = 212 + t; // 1 SVG unit per ns. The largest offset is under 130 ns.
          const color = i ? copper : accent;
          return (
            <g key={i} fill={color}>
              <text x="189" y={y + 5} fontWeight="600">L{i + 1}</text>
              <text x="278" y={y - 10}>{ns[i]}</text>
              <path d={`M212 ${y}H349`} stroke={rule} strokeWidth={2} />
              <path d={`M212 ${y}H${x}`} stroke={color} strokeWidth={2} />
              <circle cx={x} cy={y} r="5" />
            </g>
          );
        })}
        <text x="212" y="139" fill={muted}>0</text>
        <text x="338" y="139" textAnchor="end" fill={muted}>时间</text>
      </svg>
      <figcaption>两路码信号同时发出。零点取真空中传播参考距离后的到达时刻。</figcaption>
    </figure>
  );
}
