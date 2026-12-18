import { useMemo, useState } from 'react';
import { evaluateMechanisms, type MechanismId, type MechanismState } from '../../kernel/propGround/mechanisms.ts';
import { MECHANISM_TABLE } from '../../data/ch09Data.ts';
import { defaults, fieldOf } from '../../chapters/ch09/design.ts';
import { MathProse } from '../RichText.tsx';

function formatFreq(freqHz: number): string {
  if (freqHz >= 1e9) return `${(freqHz / 1e9).toFixed(freqHz >= 10e9 ? 1 : 2)} GHz`;
  if (freqHz >= 1e6) return `${(freqHz / 1e6).toFixed(freqHz >= 100e6 ? 0 : 2)} MHz`;
  return `${(freqHz / 1e3).toFixed(1)} kHz`;
}

function formatDist(dKm: number): string {
  if (dKm < 1) return (1000*dKm).toFixed(1)+' m';
  if (dKm >= 1000) return `${dKm.toFixed(0)} km`;
  if (dKm >= 10) return `${dKm.toFixed(1)} km`;
  return `${dKm.toFixed(2)} km`;
}

const PRESETS = [
  { label:'3.5 GHz · 33.5 m（街道 B 点）',freqHz:3.5e9,dKm:0.0335,ground:'land' as const,isNight:false },
  { label: '1 MHz · 50 km（中波）', freqHz: 1e6, dKm: 50, ground: 'land' as const, isNight: false },
  { label: '10 MHz · 2000 km（短波）', freqHz: 10e6, dKm: 2000, ground: 'land' as const, isNight: true },
  { label: '900 MHz · 5 km（蜂窝）', freqHz: 900e6, dKm: 5, ground: 'land' as const, isNight: false },
  { label: '6 GHz · 40 km（微波接力）', freqHz: 6e9, dKm: 40, ground: 'land' as const, isNight: false },
];

export function surfaceReading(freqMhz: number, dKm: number, ground: 'land' | 'sea') {
  const read = (groundId: 'average' | 'sea') => fieldOf({ ...defaults.W3, freqMhz, dKm, pKw: 1, groundId });
  const current = read(ground === 'land' ? 'average' : 'sea');
  if (!current.valid) return '超过平地近似的适用距离，不能用它预报这里的场强。';
  const value = current.field.eMvPerM;
  return (ground === 'land' ? '陆地' : '海面') + '地表场强 ' + value.toPrecision(3) + ' mV/m。' +
    (ground === 'land' ? '只换海面，场强会变多少？' :
      '是同距离陆地场强的 ' + (value / read('average').field.eMvPerM).toFixed(2) + ' 倍。');
}

export function S1MechanismPanorama() {
  // Log sliders: log10(freqHz) in [4, 11] (10 kHz .. 100 GHz), log10(dKm) in [-2, 4] (10 m .. 10000 km)
  const [logF, setLogF] = useState(Math.log10(PRESETS[0].freqHz));
  const [logD, setLogD] = useState(Math.log10(PRESETS[0].dKm));
  const [phone,setPhone] = useState(true);
  const [ground, setGround] = useState<'land' | 'sea'>('land');
  const [isNight, setIsNight] = useState(false);

  const freqHz = Math.pow(10, logF);
  const dKm = Math.pow(10, logD);

  const evalRes = useMemo(
    () =>
      evaluateMechanisms({
        freqHz,
        dKm,
        ground,
        htM: phone ? 10 : 30,
        hrM: phone ? 1.5 : 30,
        isNight,
      }),
    [freqHz, dKm, ground, isNight, phone],
  );

  const stateMap = useMemo(() => {
    const m = new Map<MechanismId, MechanismState>();
    for (const s of evalRes.statuses) m.set(s.id, s.state);
    return m;
  }, [evalRes]);

  const pathStyle = (id: MechanismId) => {
    const st = stateMap.get(id) ?? 'absent';
    if (st === 'dominant') {
      return { stroke: 'var(--c-beam)', strokeWidth: 3.2, opacity: 1, dash: undefined as string | undefined };
    }
    if (st === 'present') {
      return { stroke: 'var(--c-ink3)', strokeWidth: 1.5, opacity: 0.72, dash: '5 4' };
    }
    return { stroke: 'var(--c-rule2)', strokeWidth: 1, opacity: 0.16, dash: '2 5' };
  };

  const W = 760;
  const H = 260;

  return (
    <MathProse>
    <div className="sb" id="ch09-s1">
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">S1 · 机制概览</span>
          <span className="sb-title">在不同频率和距离下，哪些路径值得考虑？</span>
        </div>
        <div className="sb-h-r">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              aria-pressed={logF === Math.log10(p.freqHz) && logD === Math.log10(p.dKm) && ground === p.ground && isNight === p.isNight}
              type="button"
              className="ibtn sm"
              onClick={() => {
                setPhone(p===PRESETS[0]);
                setLogF(Math.log10(p.freqHz));
                setLogD(Math.log10(p.dKm));
                setGround(p.ground);
                setIsNight(p.isNight);
              }}
            >
              {p === PRESETS[0] && '复位到 '}{p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="r9-state" data-no-math="true">
        <span>天线高度 {phone ? '10 m / 1.5 m' : '30 m / 30 m'}，{isNight ? '夜间' : '白天'}，{ground === 'sea' ? '海面' : '陆地'}。</span>
        <span>优先检查 <b>{evalRes.statuses.find(s => s.id === evalRes.dominant)?.label}</b>。下图只筛选路径，不估算功率。</span>
      </div>
      <div className="sb-ctrl">
        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>工作频率 f</span>
            <span className="num">{formatFreq(freqHz)}</span>
          </div>
          <input
            type="range"
            min={4}
            max={11}
            step={0.02}
            value={logF}
            onChange={(e) => setLogF(Number(e.target.value))}
            aria-label="工作频率对数滑块"
          />
        </div>

        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>传播距离 d</span>
            <span className="num">{formatDist(dKm)}</span>
          </div>
          <input
            type="range"
            min={-2}
            max={4}
            step={0.02}
            value={logD}
            onChange={(e) => setLogD(Number(e.target.value))}
            aria-label="传播距离对数滑块"
          />
        </div>

        <div className="ctrl-item" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`ibtn sm${ground === 'land' ? ' on' : ''}`}
            aria-pressed={ground === 'land'} onClick={() => setGround('land')}
          >
            陆地
          </button>
          <button
            type="button"
            className={`ibtn sm${ground === 'sea' ? ' on' : ''}`}
            aria-pressed={ground === 'sea'} onClick={() => setGround('sea')}
          >
            海面
          </button>
          <button
            type="button"
            className={`ibtn sm${!isNight ? ' on' : ''}`}
            onClick={() => setIsNight(false)}
          >
            白天
          </button>
          <button
            type="button"
            className={`ibtn sm${isNight ? ' on' : ''}`}
            onClick={() => setIsNight(true)}
          >
            夜间
          </button>
        </div>
      </div>

      {freqHz <= 3e6 && <div className="r9-state" role="status" data-no-math="true">
          <span>地表面波 · 垂直极化 · 1 kW</span>
          <strong>{surfaceReading(freqHz / 1e6, dKm, ground)}</strong>
        </div>}
        <div className="sb-b" style={{ padding: 14 }}>
        {/* Schematic Cross-Section SVG (with mandatory "示意" badge per Spec §8 S1) */}
        <svg
          viewBox={`0 0 ${W} ${H}`}
          style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-paper)', borderRadius: 6, border: '1px solid var(--c-rule)' }}
          role="img"
          aria-label="地球、对流层与电离层电波传播机制剖面示意图"
        >
          {/* Ionosphere band */}
          <path
            d="M 20,62 Q 380,8 740,62 L 740,94 Q 380,40 20,94 Z"
            fill={isNight ? 'color-mix(in srgb, var(--c-phase) 16%, transparent)' : 'color-mix(in srgb, var(--c-phase) 9%, transparent)'}
            stroke="var(--c-phase)"
            strokeOpacity="0.35"
            strokeDasharray="4 4"
          />
          <text x="48" y="54" fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-phase)">
            电离层（60–400 km · {isNight ? '夜间 D 层消失，F 层强反射' : '白天 D 层吸收增强'}）
          </text>

          {/* Troposphere band */}
          <path
            d="M 20,145 Q 380,96 740,145 L 740,185 Q 380,136 20,185 Z"
            fill="color-mix(in srgb, var(--c-efield) 8%, transparent)"
          />
          <text x="48" y="138" fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
            对流层（0–15 km）
          </text>

          {/* Earth surface arc */}
          <path
            d="M 20,218 Q 380,156 740,218 L 740,260 L 20,260 Z"
            fill={ground === 'sea' ? 'var(--c-medium-2)' : 'var(--c-medium-1)'}
            stroke="var(--c-ink2)"
            strokeWidth="1.5"
          />
          <text x="380" y="246" textAnchor="middle" fontSize="11" fontFamily="var(--f-mono)" fill="var(--c-ink2)">
            地球表面（{ground === 'sea' ? '海面 · 高电导率 σ=5 S/m' : '陆地 · 中等地面'}）
          </text>

          {/* Tx & Rx */}
          <line x1="125" y1="196" x2="125" y2="174" stroke="var(--c-ink)" strokeWidth="2.4" />
          <circle cx="125" cy="174" r="4" fill="var(--c-beam)" />
          <text x="125" y="214" textAnchor="middle" fontSize="11" fontFamily="var(--f-mono)" fontWeight="600" fill="var(--c-ink)">
            Tx
          </text>

          <line x1="635" y1="196" x2="635" y2="174" stroke="var(--c-ink)" strokeWidth="2.4" />
          <circle cx="635" cy="174" r="4" fill="var(--c-amp)" />
          <text x="635" y="214" textAnchor="middle" fontSize="11" fontFamily="var(--f-mono)" fontWeight="600" fill="var(--c-ink)">
            Rx ({formatDist(dKm)})
          </text>

          {/* 1. Ground surface wave (hugs Earth arc) */}
          {(() => {
            const st = pathStyle('groundwave');
            return (
              <g>
                <path
                  d="M 125,193 Q 380,150 635,193"
                  fill="none"
                  stroke={st.stroke}
                  strokeWidth={st.strokeWidth}
                  strokeOpacity={st.opacity}
                  strokeDasharray={st.dash}
                />
                {st.opacity > 0.3 && (
                  <text x="380" y="168" textAnchor="middle" fontSize="10.5" fontFamily="var(--f-mono)" fill={st.stroke} fontWeight={st.strokeWidth > 2 ? 600 : 400}>
                    地表面波
                  </text>
                )}
              </g>
            );
          })()}

          {/* 2. Skywave (bounces off ionosphere) */}
          {(() => {
            const st = pathStyle('skywave');
            return (
              <g>
                <path
                  d="M 125,174 L 380,55 L 635,174"
                  fill="none"
                  stroke={st.stroke}
                  strokeWidth={st.strokeWidth}
                  strokeOpacity={st.opacity}
                  strokeDasharray={st.dash}
                />
                {st.opacity > 0.3 && (
                  <text x="380" y="45" textAnchor="middle" fontSize="10.5" fontFamily="var(--f-mono)" fill={st.stroke} fontWeight={st.strokeWidth > 2 ? 600 : 400}>
                    天波（电离层反射）
                  </text>
                )}
              </g>
            );
          })()}

          {/* 3. Direct + Ground reflection (LoS) */}
          {(() => {
            const st = pathStyle('los_reflection');
            return (
              <g>
                <path
                  d="M 125,174 Q 255,156 385,174"
                  fill="none"
                  stroke={st.stroke}
                  strokeWidth={st.strokeWidth}
                  strokeOpacity={st.opacity}
                  strokeDasharray={st.dash}
                />
                <path
                  d="M 125,174 L 255,188 L 385,174"
                  fill="none"
                  stroke={st.stroke}
                  strokeWidth={Math.max(1.2, st.strokeWidth * 0.7)}
                  strokeOpacity={st.opacity * 0.85}
                  strokeDasharray="6 4"
                />
                {st.opacity > 0.3 && (
                  <text x="255" y="156" textAnchor="middle" fontSize="10.5" fontFamily="var(--f-mono)" fill={st.stroke} fontWeight={st.strokeWidth > 2 ? 600 : 400}>
                    直射 + 地面反射
                  </text>
                )}
              </g>
            );
          })()}

          {/* 4. Diffraction over bulge / obstacle */}
          {(() => {
            const st = pathStyle('diffraction');
            return (
              <g>
                <path
                  d="M 125,174 L 380,148 L 635,174"
                  fill="none"
                  stroke={st.stroke}
                  strokeWidth={st.strokeWidth}
                  strokeOpacity={st.opacity}
                  strokeDasharray={st.dash ?? '3 3'}
                />
                {st.opacity > 0.3 && (
                  <text x="510" y="152" textAnchor="middle" fontSize="10.5" fontFamily="var(--f-mono)" fill={st.stroke} fontWeight={st.strokeWidth > 2 ? 600 : 400}>
                    绕射
                  </text>
                )}
              </g>
            );
          })()}

          {/* 5. Tropospheric scatter / duct */}
          {(() => {
            const st = pathStyle('tropo_scatter');
            return (
              <g>
                <path
                  d="M 125,174 L 380,118 L 635,174"
                  fill="none"
                  stroke={st.stroke}
                  strokeWidth={st.strokeWidth}
                  strokeOpacity={st.opacity}
                  strokeDasharray={st.dash}
                />
                {st.opacity > 0.3 && (
                  <text x="380" y="112" textAnchor="middle" fontSize="10.5" fontFamily="var(--f-mono)" fill={st.stroke} fontWeight={st.strokeWidth > 2 ? 600 : 400}>
                    对流层折射 / 散射
                  </text>
                )}
              </g>
            );
          })()}

          {/* 6. Space penetration (satellite) */}
          {(() => {
            const st = pathStyle('space_penetrate');
            return (
              <g>
                <line
                  x1="125"
                  y1="174"
                  x2="205"
                  y2="14"
                  stroke={st.stroke}
                  strokeWidth={st.strokeWidth}
                  strokeOpacity={st.opacity}
                  strokeDasharray={st.dash}
                />
                {st.opacity > 0.3 && (
                  <text x="215" y="24" fontSize="10" fontFamily="var(--f-mono)" fill={st.stroke}>
                    穿透电离层（卫星）↗
                  </text>
                )}
              </g>
            );
          })()}

          {/* Mandatory Schematic Badge */}
          <g transform={`translate(${W - 92}, 10)`}>
            <rect x="0" y="0" width="80" height="22" rx="4" fill="var(--c-panel)" stroke="var(--c-rule2)" />
            <text x="40" y="14.5" textAnchor="middle" fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-ink2)">
              示意（非等比）
            </text>
          </g>
        </svg>

        {/* Live Dominant Readout */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 10,
            marginTop: 12,
          }}
        >
          <div className="ro" style={{ borderColor: 'var(--c-beam)' }}>
            <div className="ro-k">当前主导传播机制</div>
            <div className="ro-v" style={{ color: 'var(--c-beam)' }}>
              {evalRes.dominantLabel}
            </div>
          </div>
          <div className="ro">
            <div className="ro-k">典型工程业务</div>
            <div className="ro-v" style={{ fontSize: 13 }}>
              {evalRes.typicalServices.join(' · ')}
            </div>
          </div>
          <div className="ro">
            <div className="ro-k">参考无线电视距（{phone?'10 m / 1.5 m':'30 m / 30 m'}）</div>
            <div className="ro-v num">
              {evalRes.losKm.toFixed(1)} km（当前 {dKm <= evalRes.losKm ? '视距内' : '超视距'}）
            </div>
          </div>
        </div>

        {/* Highlighted Overview Table */}
        <div style={{ overflowX: 'auto', marginTop: 12 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--c-rule2)', textAlign: 'left', color: 'var(--c-ink3)' }}>
                <th style={{ padding: '6px 8px' }}>机制</th>
                <th style={{ padding: '6px 8px' }}>当前状态</th>
                <th style={{ padding: '6px 8px' }}>适用频段与距离</th>
                <th style={{ padding: '6px 8px' }}>本书去向</th>
              </tr>
            </thead>
            <tbody>
              {MECHANISM_TABLE.map((row) => {
                const st = evalRes.statuses.find((s) => s.id === row.id);
                const isDom = evalRes.dominant === row.id;
                return (
                  <tr
                    key={row.id}
                    style={{
                      borderBottom: '1px solid var(--c-rule)',
                      background: isDom ? 'color-mix(in srgb, var(--c-beam) 8%, transparent)' : 'transparent',
                    }}
                  >
                    <td style={{ padding: '7px 8px', fontWeight: isDom ? 600 : 400, color: isDom ? 'var(--c-beam)' : 'var(--c-ink)' }}>
                      {row.mechanism}
                    </td>
                    <td style={{ padding: '7px 8px', fontFamily: 'var(--f-mono)', fontSize: 11 }}>
                      {st?.state === 'dominant' ? (
                        <span style={{ color: 'var(--c-beam)', fontWeight: 600 }}>● 主导</span>
                      ) : st?.state === 'present' ? (
                        <span style={{ color: 'var(--c-ink2)' }}>○ 存在</span>
                      ) : (
                        <span style={{ color: 'var(--c-approx)' }}>· 极弱/无</span>
                      )}
                    <div style={{ marginTop: 4 }}>{st?.reason}</div>
                    </td>
                    <td style={{ padding: '7px 8px', color: 'var(--c-ink2)' }}>
                    {row.band} · {row.distance}
                    </td>
                    <td style={{ padding: '7px 8px', fontFamily: 'var(--f-mono)', color: 'var(--c-ink3)', whiteSpace: 'nowrap' }}>
                      {row.location}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
