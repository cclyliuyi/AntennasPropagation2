import { useState } from 'react';
import { ArrowDown, Eye, HelpCircle, Radio } from 'lucide-react';
import { LINK_BUDGET_PRESETS, evaluateLinkBudget } from '../../kernel/metrics/index.ts';
import { MathProse } from '../RichText.tsx';

interface S0DeepSpaceHeroProps {
  unlockedStages: number; // 0..4 based on chapter progress, or user can peek
  onJumpSection: (id: string) => void;
}

const LOG_MARKERS = [
  { label: '月球', distM: 3.84e8, note: '38.4 万 km' },
  { label: '火星（近）', distM: 5.5e10, note: '5500 万 km' },
  { label: '木星', distM: 6.3e11, note: '6.3 亿 km' },
  { label: '日球层顶', distM: 1.8e13, note: '180 亿 km' },
  { label: '探测器', distM: 2.4e13, note: '240 亿 km' },
];

export function S0DeepSpaceHero({ unlockedStages, onJumpSection }: S0DeepSpaceHeroProps) {
  const [peekAll, setPeekAll] = useState(false);
  const ds = evaluateLinkBudget(LINK_BUDGET_PRESETS.deep_space.input);

  const revealed = peekAll ? 4 : unlockedStages;

  const logMin = Math.log10(1e8);
  const logMax = Math.log10(3.5e13);
  const xFrac = (m: number) =>
    Math.max(0.03, Math.min(0.97, (Math.log10(m) - logMin) / (logMax - logMin)));

  const waterfallBlocks = [
    {
      id: 'pt',
      title: '发射功率 Pt',
      lit: true,
      value: `+${ds.steps[0].cumulativeDbm.toFixed(2)} dBm`,
      sub: '23 W（冰箱灯泡量级）',
      color: 'var(--c-beam)',
      sec: 's3-2',
    },
    {
      id: 'gt',
      title: '发射天线 Gt',
      lit: revealed >= 1,
      value: '+48.00 dBi',
      sub: '3.7 m 高增益抛物面',
      color: 'var(--c-amp)',
      sec: 's3-2',
    },
    {
      id: 'fspl',
      title: '自由空间损耗 FSPL',
      lit: revealed >= 2,
      value: `−${ds.fsplDb.toFixed(2)} dB`,
      sub: '8.42 GHz · 2.4×10¹³ m',
      color: 'var(--c-warn)',
      sec: 's3-6',
    },
    {
      id: 'gr',
      title: '地面抛物面接收天线 Gr',
      lit: revealed >= 3,
      value: '+74.00 dBi',
      sub: '70 m 深空网抛物面',
      color: 'var(--c-amp)',
      sec: 's3-5',
    },
    {
      id: 'pr',
      title: '接收功率 Pr',
      lit: true,
      value: `${ds.prDbm.toFixed(2)} dBm`,
      sub: `${ds.prW.toExponential(2)} W`,
      color: 'var(--c-efield)',
      sec: 's3-6',
    },
  ];

  return (
    <MathProse>
    <section
      id="s3-0"
      className="ch03-hero"
      style={{
        background: 'var(--c-sunk)',
        borderBottom: '1px solid var(--c-rule)',
        padding: '44px 24px 40px',
      }}
    >
      <div style={{ maxWidth: 1120, margin: '0 auto' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 14,
            fontSize: 12,
            color: 'var(--c-ink3)',
            fontFamily: 'var(--f-ui)',
          }}
        >
          <span>第 3 章 · 天线的基本电参数与工程度量体系</span>
          <span>全书通用参数词典 · 度量与统计链路型 · 预计 45 分钟</span>
        </div>

        <h1
          style={{
            fontFamily: 'var(--f-head)',
            fontSize: 'clamp(1.9rem, 3.4vw, 2.75rem)',
            lineHeight: 1.2,
            fontWeight: 600,
            letterSpacing: '-0.02em',
            margin: '0 0 12px',
            maxWidth: 820,
            textWrap: 'balance',
          }}
        >
          二百四十亿公里外的 23 瓦
        </h1>

        <p
          style={{
            fontFamily: 'var(--f-body)',
            fontSize: 19,
            lineHeight: '32px',
            color: 'var(--c-ink2)',
            margin: '0 0 24px',
            maxWidth: 740,
          }}
        >
          <strong style={{ color: 'var(--c-ink)', fontWeight: 600 }}>
            它的发射机功率，和一只冰箱灯泡差不多。
          </strong>
          穿过 240 亿公里到达地球时，功率整整跌落了 <span className="num" style={{ color: 'var(--c-warn)', fontWeight: 600 }}>196.56 dB</span>——十的十九点六次方倍。
          <strong style={{ color: 'var(--c-ink)', fontWeight: 600 }}>
            我们仍然每天收到它的数据。本章结束时，你能自己把这笔账算平。
          </strong>
        </p>

        {/* Full-bleed logarithmic distance axis + probe & 70m dish line art */}
        <div
          style={{
            background: 'var(--c-panel)',
            border: '1px solid var(--c-rule)',
            borderRadius: 10,
            padding: '18px 20px 14px',
            marginBottom: 18,
          }}
        >
          <svg
            viewBox="0 0 1060 184"
            width="100%"
            style={{ display: 'block', overflow: 'visible' }}
            aria-label="深空探测器至地球 70 米抛物面天线的对数距离轴"
          >
            {/* Subtle radio wave arcs from probe */}
            {[46, 72, 102, 136].map((r, i) => (
              <path
                key={r}
                d={`M ${95 + r * 0.72} ${76 - r * 0.52} A ${r} ${r} 0 0 1 ${95 + r * 0.72} ${76 + r * 0.52}`}
                fill="none"
                stroke="var(--c-beam)"
                strokeWidth={1.2}
                opacity={0.45 - i * 0.09}
                strokeDasharray="4 4"
              />
            ))}

            {/* Probe line art (left) */}
            <g transform="translate(56, 78)" stroke="var(--c-ink)" fill="none" strokeWidth={1.6}>
              {/* 3.7m high-gain dish facing right */}
              <path d="M 16 -24 Q 36 0 16 24" stroke="var(--c-beam)" strokeWidth={2.2} />
              <line x1={26} y1={0} x2={38} y2={0} stroke="var(--c-beam)" strokeWidth={1.5} />
              <circle cx={38} cy={0} r={2.2} fill="var(--c-beam)" />
              {/* Spacecraft bus */}
              <rect x={-10} y={-11} width={22} height={22} rx={2} fill="var(--c-sunk)" />
              {/* RTG boom & magnetometer boom */}
              <line x1={-10} y1={-4} x2={-36} y2={-22} />
              <line x1={-10} y1={6} x2={-34} y2={24} />
              <circle cx={-36} cy={-22} r={2.5} fill="var(--c-geom)" stroke="none" />
              <text x={-42} y={48} fontSize={11} fill="var(--c-ink2)" stroke="none" fontFamily="var(--f-mono)">
                23 W (+43.62 dBm)
              </text>
            </g>

            {/* 70 m DSN ground dish line art (right) */}
            <g transform="translate(992, 92)" stroke="var(--c-ink)" fill="none" strokeWidth={1.6}>
              {/* Dish tilted toward left-up */}
              <path d="M -18 -34 Q -42 -4 -18 22" stroke="var(--c-efield)" strokeWidth={2.4} />
              <line x1={-30} y1={-6} x2={-46} y2={-8} stroke="var(--c-efield)" strokeWidth={1.5} />
              <circle cx={-46} cy={-8} r={2.4} fill="var(--c-efield)" />
              {/* Pedestal */}
              <path d="M -22 14 L -6 36 L 14 36 L 2 10" />
              <line x1={-28} y1={36} x2={28} y2={36} stroke="var(--c-rule2)" strokeWidth={2} />
              <text x={32} y={-50} textAnchor="end" fontSize={11.5} fontWeight={600} fill="var(--c-efield)" stroke="none" fontFamily="var(--f-mono)">
                −152.94 dBm (5×10⁻¹⁹ W)
              </text>
              <text x={32} y={-35} textAnchor="end" fontSize={10} fill="var(--c-ink3)" stroke="none" fontFamily="var(--f-ui)">
                地球 70 m 深空网抛物面天线
              </text>
            </g>

            {/* Logarithmic distance ruler */}
            <line x1={134} y1={122} x2={882} y2={122} stroke="var(--c-rule2)" strokeWidth={1.5} />
            <text x={134} y={108} fontSize={10.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
              对数距离标尺 (m)
            </text>

            {LOG_MARKERS.map((mk) => {
              const x = 134 + xFrac(mk.distM) * (882 - 134);
              const isEnd = mk.label === '探测器';
              const isAbove = mk.label === '日球层顶';
              return (
                <g key={mk.label}>
                  <line
                    x1={x}
                    y1={isAbove ? 104 : 116}
                    x2={x}
                    y2={isAbove ? 127 : 129}
                    stroke={isEnd ? 'var(--c-beam)' : 'var(--c-ink3)'}
                    strokeWidth={isEnd ? 2.2 : 1.2}
                  />
                  <circle cx={x} cy={122} r={isEnd ? 4 : 2.8} fill={isEnd ? 'var(--c-beam)' : 'var(--c-ink2)'} />
                  {isAbove ? (
                    <>
                      <text
                        x={x - 10}
                        y={82}
                        textAnchor="middle"
                        fontSize={11}
                        fill="var(--c-ink)"
                        fontFamily="var(--f-ui)"
                      >
                        {mk.label}
                      </text>
                      <text
                        x={x - 10}
                        y={96}
                        textAnchor="middle"
                        fontSize={10}
                        fill="var(--c-ink3)"
                        fontFamily="var(--f-mono)"
                      >
                        {mk.note}
                      </text>
                    </>
                  ) : (
                    <>
                      <text
                        x={x}
                        y={146}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={isEnd ? 600 : 400}
                        fill={isEnd ? 'var(--c-beam)' : 'var(--c-ink)'}
                        fontFamily="var(--f-ui)"
                      >
                        {mk.label}
                      </text>
                      <text
                        x={x}
                        y={161}
                        textAnchor="middle"
                        fontSize={10}
                        fill="var(--c-ink3)"
                        fontFamily="var(--f-mono)"
                      >
                        {mk.note}
                      </text>
                    </>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Progressive Link Budget Staircase Preview */}
          <div
            style={{
              marginTop: 14,
              paddingTop: 14,
              borderTop: '1px solid var(--c-rule)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                marginBottom: 10,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--c-ink2)' }}>
                <Radio size={14} style={{ color: 'var(--c-beam)' }} />
                <span>
                  <strong style={{ color: 'var(--c-ink)' }}>一把尺子量到底</strong>：中间三道灰色问号将在 3.2、3.5、3.6 逐节点亮
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  className="ibtn sm"
                  onClick={() => setPeekAll((v) => !v)}
                >
                  <Eye size={13} />
                  {peekAll ? '恢复问号悬念' : '预览完整台阶'}
                </button>
                <button
                  type="button"
                  className="ibtn sm pri"
                  onClick={() => onJumpSection('s3-6')}
                >
                  跳至 3.6 节进行定量核算
                </button>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: 10,
              }}
            >
              {waterfallBlocks.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onJumpSection(b.sec)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: 7,
                    border: `1px solid ${b.lit ? 'var(--c-rule2)' : 'var(--c-rule)'}`,
                    background: b.lit ? 'var(--c-panel)' : 'var(--c-sunk)',
                    cursor: 'pointer',
                    display: 'grid',
                    gap: 4,
                    transition: 'border-color 0.15s',
                  }}
                >
                  <span style={{ fontSize: 11.5, color: 'var(--c-ink3)', fontFamily: 'var(--f-ui)' }}>
                    {b.title}
                  </span>
                  {b.lit ? (
                    <>
                      <span
                        className="num"
                        style={{ fontSize: 17, fontWeight: 600, color: b.color }}
                      >
                        {b.value}
                      </span>
                      <span style={{ fontSize: 11.5, color: 'var(--c-ink2)' }}>{b.sub}</span>
                    </>
                  ) : (
                    <>
                      <span
                        className="num"
                        style={{
                          fontSize: 17,
                          fontWeight: 600,
                          color: 'var(--c-approx)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <HelpCircle size={15} /> ??? dB
                      </span>
                      <span style={{ fontSize: 11.5, color: 'var(--c-ink3)' }}>学完对应小节解锁</span>
                    </>
                  )}
                </button>
              ))}
            </div>

            <div style={{ marginTop: 8, fontSize: 11.5, color: 'var(--c-ink3)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
              <span>参数取公开资料的近似值，仅作量级演示（8.42 GHz，C/N₀ = {ds.cn0DbHz.toFixed(2)} dBHz @ Tsys = 20 K）。</span>
              <span className="num">守恒验算：+43.62 + 48.00 − 318.56 + 74.00 = −152.94 dBm ✓</span>
            </div>
          </div>
        </div>

        {/* Three core questions (recovered in 3.R) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 12,
          }}
        >
          {[
            {
              lane: '① 形状主线 · 3.1–3.2',
              q: '怎样描述一副天线把能量送向了哪里？',
              desc: '方向图、E/H 主切面、dB 刻度、HPBW/SLL 与波束立体角。',
              target: 's3-1',
            },
            {
              lane: '② 能量传输主线 · 3.2–3.4',
              q: '从发射机端口到空间，一路上丢了多少？',
              desc: '端口反射 S₁₁/VSWR、欧姆热耗、极化失配 PLF 与带宽 Q。',
              target: 's3-3',
            },
            {
              lane: '③ 链路主线 · 3.5–3.6',
              q: '另一端到底能收到多少？够不够用？',
              desc: '互易定理、有效口径 A_e、噪声温度 G/T、弗里斯与雷达方程。',
              target: 's3-5',
            },
          ].map((c) => (
            <button
              key={c.target}
              type="button"
              onClick={() => onJumpSection(c.target)}
              style={{
                textAlign: 'left',
                padding: '14px 16px',
                borderRadius: 8,
                border: '1px solid var(--c-rule)',
                background: 'var(--c-panel)',
                cursor: 'pointer',
                display: 'grid',
                gap: 6,
              }}
            >
              <span style={{ fontSize: 11.5, color: 'var(--c-beam)', fontWeight: 500, fontFamily: 'var(--f-ui)' }}>
                {c.lane}
              </span>
              <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--c-ink)', fontFamily: 'var(--f-head)', lineHeight: 1.4 }}>
                {c.q}
              </span>
              <span style={{ fontSize: 12.5, color: 'var(--c-ink2)', lineHeight: 1.55 }}>{c.desc}</span>
              <span style={{ fontSize: 11.5, color: 'var(--c-ink3)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                前往本节 <ArrowDown size={12} />
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
      </MathProse>
  );
}
