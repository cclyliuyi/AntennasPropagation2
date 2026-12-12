import { useMemo } from 'react';
import { analyzeSlotWaveguide } from '../../kernel/index.ts';
import { MathProse } from '../RichText.tsx';

export interface S7SlotState {
  freqGhz: number;
  f0Ghz: number;
  nSlots: number;
  taper: 'uniform' | 'cosine';
}

interface S7SlotWaveguideProps {
  state: S7SlotState;
  onChange: (next: Partial<S7SlotState>) => void;
  sandboxId?: string;
  badgeLabel?: string;
}

export function S7SlotWaveguide({ state, onChange, sandboxId = 'S8', badgeLabel }: S7SlotWaveguideProps) {
  const res = useMemo(
    () => analyzeSlotWaveguide(22.86, state.freqGhz, state.f0Ghz, state.nSlots, state.taper),
    [state.freqGhz, state.f0Ghz, state.nSlots, state.taper],
  );

  // Top SVG: Broadwall waveguide schematic (640 x 116)
  const wgW = 640;
  const wgH = 116;
  const wallTop = 26;
  const wallBot = 90;
  const wallMid = (wallTop + wallBot) / 2;
  const wallH = wallBot - wallTop;
  const padX = 56;
  const usableW = wgW - 2 * padX;

  // Bottom SVG: Far-field radiation pattern (640 x 205)
  const patW = 640;
  const patH = 205;
  const pL = 42;
  const pR = 16;
  const pT = 18;
  const pB = 28;
  const pw = patW - pL - pR;
  const ph = patH - pT - pB;

  const mapAng = (deg: number) => pL + ((deg + 90) / 180) * pw;
  const mapDb = (db: number) => pT + ((0 - Math.max(-40, Math.min(0, db))) / 40) * ph;

  const patPath = useMemo(
    () =>
      res.anglesDeg
        .map((ang, i) => `${i === 0 ? 'M' : 'L'}${mapAng(ang).toFixed(1)},${mapDb(res.patternDb[i]).toFixed(1)}`)
        .join(' '),
    [res],
  );

  const squintX = mapAng(res.squintDeg);

  return (
    <MathProse>
    <div className="sb" id={`sb-${sandboxId}`}>
      <div className="sb-head">
        <span className="sb-id">{badgeLabel ?? sandboxId}</span>
        <span className="sb-title">WR-90 波导宽边纵缝阵：交错偏置反相 × 频率波束斜视（频扫）</span>
        <span className="sp" />
        <div className="row" style={{ gap: 6 }}>
          {[9.0, 10.0, 11.0].map((fPreset) => (
            <button
              key={fPreset}
              type="button"
              className={`ibtn sm${Math.abs(state.freqGhz - fPreset) < 0.05 ? ' pri' : ''}`}
              onClick={() => onChange({ freqGhz: fPreset })}
            >
              {fPreset.toFixed(0)} GHz
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* Top: WR-90 Waveguide Broadwall Schematic */}
        <div
          style={{
            border: '1px solid var(--c-rule)',
            borderRadius: 6,
            background: 'var(--c-paper)',
            padding: '8px 10px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)' }}>
              WR-90 宽边纵缝排布（a = 22.86 mm，f_c = {res.cutoffFreqGhz.toFixed(3)} GHz，缝距 d = λ_g0/2 = {res.spacingMm.toFixed(2)} mm）
            </span>
            <span className="num" style={{ fontSize: 11, color: 'var(--c-geom)' }}>
              交错偏置 ±x_s 自动补偿波导内 180° 相移
            </span>
          </div>

          <svg viewBox={`0 0 ${wgW} ${wgH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {/* Waveguide copper/brass body */}
            <rect
              x={padX - 14}
              y={wallTop}
              width={usableW + 28}
              height={wallH}
              rx={3}
              fill="color-mix(in srgb, var(--c-geom) 10%, var(--c-sunk))"
              stroke="var(--c-ink)"
              strokeWidth={1.8}
            />
            {/* Broadwall centerline (zero wall current line) */}
            <line
              x1={padX - 14}
              y1={wallMid}
              x2={wgW - padX + 14}
              y2={wallMid}
              stroke="var(--c-ink3)"
              strokeDasharray="4 3"
              strokeWidth={1}
            />
            {/* Feed arrow cleanly to the left of waveguide flange */}
            <text x={4} y={wallMid + 4} fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-amp)" fontWeight="600">
              TE₁₀→
            </text>
            {/* Staggered longitudinal slots */}
            {res.slotOffsetsMm.map((offsetMm, i) => {
              const cx =
                state.nSlots === 1
                  ? wgW / 2
                  : padX + (i / (state.nSlots - 1)) * usableW;
              const cy = wallMid - (offsetMm / res.aMm) * wallH;
              const slotLen = Math.min(18, (usableW / Math.max(4, state.nSlots)) * 0.56);
              return (
                <g key={i}>
                  <rect
                    x={cx - slotLen / 2}
                    y={cy - 2.3}
                    width={slotLen}
                    height={4.6}
                    rx={1.5}
                    fill={i % 2 === 0 ? 'var(--c-beam)' : 'var(--c-amp)'}
                  />
                </g>
              );
            })}
            {/* Spacing callout */}
            {state.nSlots >= 2 && (
              <text x={wgW / 2} y={17} textAnchor="middle" fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-ink2)">
                N = {state.nSlots} 缝 · 相邻间距 d = {res.spacingMm.toFixed(2)} mm ({res.dOverLambda.toFixed(3)} λ₀) · 当前波导波长 λ_g = {res.lambdaGMm.toFixed(2)} mm
              </text>
            )}
            <text x={wgW / 2} y={108} textAnchor="middle" fontSize="10" fontFamily="var(--f-ui)" fill="var(--c-ink3)">
              {state.taper === 'cosine'
                ? '余弦锥削：中间缝离中心线更远（耦合更强）、两端缝更靠近中心线（降低副瓣）'
                : '均匀激励：所有纵缝距中心线偏移幅度相等，左右交替以抵消 λ_g/2 导内反相'}
            </text>
          </svg>
        </div>

        {/* Bottom: Far-Field Pattern with Live Beam Squint */}
        <div
          style={{
            border: '1px solid var(--c-rule)',
            borderRadius: 6,
            background: 'var(--c-paper)',
            padding: '8px 10px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)' }}>
              远场方向图（E-面沿波导轴向剖面，展示频率偏离 f₀ 时的波束斜视）
            </span>
            <span
              className="num"
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: Math.abs(res.squintDeg) < 0.2 ? 'var(--c-ok)' : 'var(--c-phase)',
              }}
            >
              主瓣指向 θ_s = {res.squintDeg >= 0 ? '+' : ''}
              {res.squintDeg.toFixed(2)}°
            </span>
          </div>

          <svg viewBox={`0 0 ${patW} ${patH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {[0, -10, -20, -30, -40].map((db) => (
              <g key={db}>
                <line x1={pL} y1={mapDb(db)} x2={patW - pR} y2={mapDb(db)} stroke="var(--c-rule)" />
                <text x={pL - 5} y={mapDb(db) + 3.5} textAnchor="end" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                  {db}
                </text>
              </g>
            ))}
            {[-90, -60, -30, 0, 30, 60, 90].map((deg) => (
              <g key={deg}>
                <line
                  x1={mapAng(deg)}
                  y1={pT}
                  x2={mapAng(deg)}
                  y2={patH - pB}
                  stroke={deg === 0 ? 'var(--c-rule2)' : 'var(--c-rule)'}
                  strokeDasharray={deg === 0 ? '3 2' : '2 4'}
                />
                <text x={mapAng(deg)} y={patH - 8} textAnchor="middle" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                  {deg}°
                </text>
              </g>
            ))}

            {/* Squint vertical marker */}
            <line
              x1={squintX}
              y1={pT}
              x2={squintX}
              y2={patH - pB}
              stroke="var(--c-phase)"
              strokeWidth={1.6}
              strokeDasharray="4 2"
            />
            <circle cx={squintX} cy={mapDb(0)} r={4.5} fill="var(--c-phase)" />
            <text
              x={squintX + (res.squintDeg > 35 ? -8 : 8)}
              y={pT + 13}
              textAnchor={res.squintDeg > 35 ? 'end' : 'start'}
              fontSize="10.5"
              fontFamily="var(--f-mono)"
              fill="var(--c-phase)"
              fontWeight="600"
            >
              θ_s = {res.squintDeg >= 0 ? '+' : ''}
              {res.squintDeg.toFixed(2)}°
            </text>

            {/* Pattern curve */}
            <path d={patPath} fill="none" stroke="var(--c-beam)" strokeWidth={2} />
          </svg>
        </div>
      </div>

      {/* Controls */}
      <div className="ctrl ctrl-grid" style={{ borderTop: '1px solid var(--c-rule)' }}>
        <label className="sl">
          <span className="lb">
            工作频率 f <b className="num">{state.freqGhz.toFixed(2)} GHz</b>
          </span>
          <input
            type="range"
            min={8.2}
            max={12.4}
            step={0.05}
            value={state.freqGhz}
            onChange={(e) => onChange({ freqGhz: Number(e.target.value) })}
          />
        </label>

        <label className="sl">
          <span className="lb">
            设计中心频 f₀ <b className="num">{state.f0Ghz.toFixed(1)} GHz</b>
          </span>
          <input
            type="range"
            min={8.5}
            max={12.0}
            step={0.1}
            value={state.f0Ghz}
            onChange={(e) => onChange({ f0Ghz: Number(e.target.value) })}
          />
        </label>

        <label className="sl">
          <span className="lb">
            缝隙数 N <b className="num">{state.nSlots}</b>
          </span>
          <input
            type="range"
            min={4}
            max={40}
            step={2}
            value={state.nSlots}
            onChange={(e) => onChange({ nSlots: Number(e.target.value) })}
          />
        </label>

        <div className="seg" aria-label="缝隙幅度锥削">
          <button
            type="button"
            className={state.taper === 'uniform' ? 'on' : ''}
            onClick={() => onChange({ taper: 'uniform' })}
          >
            均匀分布
          </button>
          <button
            type="button"
            className={state.taper === 'cosine' ? 'on' : ''}
            onClick={() => onChange({ taper: 'cosine' })}
          >
            余弦锥削
          </button>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
