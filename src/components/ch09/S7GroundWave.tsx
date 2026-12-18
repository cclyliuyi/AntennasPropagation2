import { DesignActions, useRouteDesign } from '../../chapters/ch09/SharedDesign.tsx';
import { defaults } from '../../chapters/ch09/design.ts';
import { useEffect, useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  GROUND_PRESETS,
  type GroundPresetId,
} from '../../kernel/propGround/groundrefl.ts';
import {
  evaluateGroundWave,
  groundWaveCoverageRadiusKm,
  validGroundWaveRangeKm,
} from '../../kernel/propGround/groundwave.ts';
import { dbuvPerMFromMv } from '../../kernel/propGround/fspl.ts';
import { MathProse } from '../RichText.tsx';

export interface S7ExternalPreset {
  freqMhz?: number;
  groundId?: GroundPresetId;
  pKw?: number;
  dKm?: number;
  pol?: 'v' | 'h';
  nonce?: number;
}

interface S7GroundWaveProps {
  externalPreset?: S7ExternalPreset | null;
}

const GROUNDS: Array<{ id: GroundPresetId; label: string; color: string }> = [
  { id: 'sea', label: '海水 (80, 5)', color: 'var(--c-beam)' },
  { id: 'wet', label: '湿地 (30, 0.01)', color: 'var(--c-amp)' },
  { id: 'average', label: '中等地面 (15, 0.005)', color: 'var(--c-geom)' },
  { id: 'dry', label: '干地 (4, 0.001)', color: 'var(--c-phase)' },
];

export function S7GroundWave({ externalPreset }: S7GroundWaveProps) {
  const {draft,patch,replace} = useRouteDesign('W3');
  const {freqMhz,dKm,groundId,pKw,thresholdMv,pol} = draft;
  const logFreqMhz = Math.log10(freqMhz);
  const logDKm = Math.log10(dKm);

  useEffect(() => {
    if (!externalPreset) return;
    const {nonce,...params} = externalPreset;
    patch(Object.fromEntries(Object.entries(params).filter(([,v])=>v!==undefined && v!=='ideal_grazing')));
  }, [externalPreset,patch]);

  const activeGround = GROUND_PRESETS[groundId];
  const validMaxKm = validGroundWaveRangeKm(freqMhz);

  const activeEval = useMemo(
    () =>
      evaluateGroundWave({
        freqMhz,
        epsR: activeGround.epsR,
        sigma: activeGround.sigma,
        pKw,
        dKm,
      }),
    [freqMhz, activeGround, pKw, dKm],
  );

  const coverage = useMemo(
    () =>
      groundWaveCoverageRadiusKm({
        freqMhz,
        epsR: activeGround.epsR,
        sigma: activeGround.sigma,
        pKw,
        thresholdMvPerM: thresholdMv,
      }),
    [freqMhz, activeGround, pKw, thresholdMv],
  );

  // Sample curves from 1 km to 1000 km on log grid
  const W = 820;
  const H = 265;
  const padL = 54;
  const padR = 24;
  const padT = 20;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xForD = (d: number) => padL + (Math.log10(Math.max(1, Math.min(1000, d))) / 3) * plotW;
  const yForDb = (db: number) => padT + ((115 - Math.max(15, Math.min(115, db))) / 100) * plotH;

  const curves = useMemo(() => {
    const buildCurve = (epsR: number, sigma: number) => {
      const validPts: string[] = [];
      const invalidPts: string[] = [];
      for (let i = 0; i <= 180; i++) {
        const d = Math.pow(10, (3 * i) / 180);
        const r = evaluateGroundWave({ freqMhz, epsR, sigma, pKw, dKm: d });
        const pt = `${xForD(d).toFixed(1)},${yForDb(r.eDbuvPerM).toFixed(1)}`;
        if (d <= validMaxKm) {
          validPts.push(`${validPts.length === 0 ? 'M' : 'L'}${pt}`);
        } else {
          if (invalidPts.length === 0 && validPts.length > 0) {
            const lastValid = validPts[validPts.length - 1].slice(1);
            invalidPts.push(`M${lastValid}`);
          }
          invalidPts.push(`${invalidPts.length === 0 ? 'M' : 'L'}${pt}`);
        }
      }
      return { valid: validPts.join(' '), invalid: invalidPts.join(' ') };
    };

    const e0Pts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const d = Math.pow(10, (3 * i) / 60);
      const e0Db = dbuvPerMFromMv((300 * Math.sqrt(pKw)) / d);
      e0Pts.push(`${i === 0 ? 'M' : 'L'}${xForD(d).toFixed(1)},${yForDb(e0Db).toFixed(1)}`);
    }

    return {
      e0: e0Pts.join(' '),
      byGround: GROUNDS.map((g) => ({
        ...g,
        ...buildCurve(GROUND_PRESETS[g.id].epsR, GROUND_PRESETS[g.id].sigma),
      })),
    };
  }, [freqMhz, pKw, validMaxKm]);

  const threshDb = dbuvPerMFromMv(thresholdMv);
  const validX = xForD(Math.min(1000, validMaxKm));
  const curX = xForD(dKm);

  return (
    <MathProse>
    <div className="sb" id="ch09-s7">
      <div className="sb-h">
        <div className="sb-h-l">
          <span className="sb-tag">S7 · 地表面波</span>
          <span className="sb-title">诺顿（Norton）平地表面波衰减与适用域边界</span>
        </div>
        <div className="sb-h-r">
          <button type="button" className={`ibtn sm${pol === 'v' ? ' on' : ''}`} onClick={() => patch({pol:'v'})}>
            垂直极化 V（支持表面波）
          </button>
          <button type="button" className={`ibtn sm${pol === 'h' ? ' on' : ''}`} onClick={() => patch({pol:'h'})}>
            水平极化 H
          </button>
        </div>
      </div>

      {pol === 'v' && <div className="r9-state" data-no-math="true">
        <span>{freqMhz.toFixed(2)} MHz · {dKm.toFixed(1)} km · {pKw.toFixed(1)} kW</span>
        {activeEval.inValidRange ? <>
          <b>场强 {activeEval.eMvPerM.toPrecision(4)} mV/m</b>
          <span>{activeEval.eMvPerM >= thresholdMv ? '达到' : '未达到'} {thresholdMv.toFixed(2)} mV/m 门限</span>
        </> : <b>超过平地模型适用上限 {validMaxKm.toFixed(1)} km，需另作球面修正。</b>}
      </div>}
      <div className="sb-ctrl" style={{ borderBottom: '1px solid var(--c-rule)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, width: '100%' }}>
          {GROUNDS.map((g) => (
            <button
              key={g.id}
              aria-pressed={groundId === g.id}
              type="button"
              className={`ibtn sm${groundId === g.id ? ' on' : ''}`}
              onClick={() => patch({groundId:g.id})}
            >
              {g.label}
            </button>
          ))}
          <button
            type="button"
            className="ibtn sm ghost"
            onClick={()=>replace(defaults.W3)}
          >
            重置 1 MHz 中波广播
          </button>
          <button type="button" className="ibtn sm" onClick={() => replace({...defaults.W3, groundId: 'dry'})}>
            50 km 干地 · 10 kW
          </button>
          {groundId === 'dry' && pol === 'v' && activeEval.inValidRange &&
            [16.1, 16.2].map(kW => <button key={kW} type="button" className="ibtn sm"
              aria-pressed={pKw === kW} onClick={() => patch({pKw:kW})}>只改到 {kW} kW</button>)}
        </div>
      </div>

      <div className="sb-ctrl">
        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>工作频率 f</span>
            <span className="num">{freqMhz >= 1 ? `${freqMhz.toFixed(2)} MHz` : `${(freqMhz * 1000).toFixed(0)} kHz`}</span>
          </div>
          <input
            type="range"
            min={Math.log10(0.1)}
            max={Math.log10(30)}
            step={0.02}
            aria-label="中波频率" value={logFreqMhz}
            onChange={(e) => patch({freqMhz:10**Number(e.target.value)})}
          />
        </div>

        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>发射功率 P_t</span>
            <span className="num">{pKw >= 1 ? `${pKw.toFixed(1)} kW` : `${(pKw * 1000).toFixed(0)} W`}</span>
          </div>
          <input type="range" min={0.1} max={100} step={0.1} aria-label="发射功率" value={pKw} onChange={(e) => patch({pKw:Number(e.target.value)})} />
        </div>

        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>观测距离 d</span>
            <span className="num">{dKm.toFixed(1)} km</span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.log10(800)}
            step={0.01}
            aria-label="观测距离" value={logDKm}
            onChange={(e) => patch({dKm:10**Number(e.target.value)})}
          />
        </div>

        <div className="ctrl-item">
          <div className="ctrl-top">
            <span>可用场强门限</span>
            <span className="num">{thresholdMv.toFixed(2)} mV/m ({threshDb.toFixed(1)} dBμV/m)</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={5}
            step={0.1}
            aria-label="场强门限" value={thresholdMv}
            onChange={(e) => patch({thresholdMv:Number(e.target.value)})}
          />
        </div>
      </div>

      <div className="sb-b" style={{ padding: 14 }}>
        {pol === 'h' ? (
          <div
            style={{
              padding: '16px 18px',
              borderRadius: 8,
              border: '1.5px dashed var(--c-warn)',
              background: 'color-mix(in srgb, var(--c-warn) 7%, var(--c-panel))',
              fontSize: 13.5,
              lineHeight: '22px',
              color: 'var(--c-ink)',
            }}
          >
            <strong style={{ color: 'var(--c-warn)' }}>换成水平极化，为什么曲线消失了？</strong>
            水平电场平行于高导电地面，近掠射时反射波和直达波往往接近反相，远距地表面波很弱。这里的诺顿场强公式只适用于垂直极化。
            请切回垂直极化，再比较海面和干地。
          </div>
        ) : (
          <>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--c-paper)', borderRadius: 6, border: '1px solid var(--c-rule)' }}
              role="img"
              aria-label="地表面波场强随距离衰减双对数曲线与平地适用域边界"
            >
              {/* Out-of-domain shaded area (Iron Rule #4) */}
              {validMaxKm < 1000 && (
                <rect
                  x={validX}
                  y={padT}
                  width={Math.max(0, W - padR - validX)}
                  height={plotH}
                  fill="var(--c-approx)"
                  fillOpacity="0.11"
                />
              )}

              {/* Horizontal dBuV/m grid */}
              {[20, 40, 60, 80, 100].map((db) => {
                const sy = yForDb(db);
                return (
                  <g key={db}>
                    <line x1={padL} y1={sy} x2={W - padR} y2={sy} stroke="var(--c-rule)" strokeWidth="0.7" strokeDasharray="3 3" />
                    <text x={padL - 6} y={sy + 3.5} textAnchor="end" fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                      {db}
                    </text>
                  </g>
                );
              })}

              {/* Distance log ticks */}
              {[1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].map((d) => {
                const sx = xForD(d);
                return (
                  <g key={d}>
                    <line x1={sx} y1={padT} x2={sx} y2={H - padB} stroke="var(--c-rule)" strokeWidth="0.6" strokeDasharray="2 4" />
                    <text x={sx} y={H - 12} textAnchor="middle" fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                      {d} km
                    </text>
                  </g>
                );
              })}

              {/* Threshold line */}
              <line x1={padL} y1={yForDb(threshDb)} x2={W - padR} y2={yForDb(threshDb)} stroke="var(--c-ok)" strokeWidth="1.2" strokeDasharray="6 3" />
              <text x={padL + 6} y={yForDb(threshDb) - 5} fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-ok)">
                可用门限 {thresholdMv.toFixed(1)} mV/m ({threshDb.toFixed(1)} dBμV/m)
              </text>

              {/* Ideal lossless E0 */}
              <path d={curves.e0} fill="none" stroke="var(--c-ink3)" strokeWidth="1.2" strokeDasharray="2 3" />
              <text x={xForD(4)} y={yForDb(dbuvPerMFromMv((300 * Math.sqrt(pKw)) / 4)) - 6} fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                无损理想地 E₀
              </text>

              {/* Ground curves: solid inside valid domain, dashed --c-approx gray outside! (Iron Rule #4) */}
              {curves.byGround.map((c) => {
                const isActive = c.id === groundId;
                return (
                  <g key={c.id} opacity={isActive ? 1 : 0.35}>
                    {c.valid && <path d={c.valid} fill="none" stroke={c.color} strokeWidth={isActive ? 2.4 : 1.3} />}
                    {c.invalid && (
                      <path
                        d={c.invalid}
                        fill="none"
                        stroke="var(--c-approx)"
                        strokeWidth={isActive ? 1.8 : 1.1}
                        strokeDasharray="5 4"
                      />
                    )}
                  </g>
                );
              })}

              {/* Valid range boundary vertical line */}
              {validMaxKm < 1000 && (
                <g>
                  <line x1={validX} y1={padT} x2={validX} y2={H - padB} stroke="var(--c-approx)" strokeWidth="1.5" strokeDasharray="5 3" />
                  <text
                    x={Math.min(W - padR - 170, validX + 6)}
                    y={padT + 14}
                    fontSize="10.5"
                    fontFamily="var(--f-mono)"
                    fontWeight="600"
                    fill="var(--c-approx)"
                  >
                    平地适用上限 d_max = {validMaxKm.toFixed(1)} km
                  </text>
                  <text
                    x={Math.min(W - padR - 170, validX + 6)}
                    y={padT + 28}
                    fontSize="9.5"
                    fontFamily="var(--f-mono)"
                    fill="var(--c-approx)"
                  >
                    右侧需 ITU-R P.368 球面绕射修正
                  </text>
                </g>
              )}

              {/* Active distance cursor */}
              <line x1={curX} y1={padT} x2={curX} y2={H - padB} stroke="var(--c-ink)" strokeWidth="1" strokeDasharray="2 2" />
              <circle
                cx={curX}
                cy={yForDb(activeEval.eDbuvPerM)}
                r="5"
                fill={activeEval.inValidRange ? 'var(--c-beam)' : 'var(--c-approx)'}
                stroke="var(--c-panel)"
                strokeWidth="2"
              />

              <text x={padL + 6} y={padT + 13} fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-ink2)">
                场强 E (dBμV/m)
              </text>
            </svg>

            {/* Out-of-Domain explicit alert (Iron Rule #4) */}
            {!activeEval.inValidRange && (
              <div
                style={{
                  marginTop: 10,
                  padding: '9px 12px',
                  borderRadius: 6,
                  border: '1px dashed var(--c-approx)',
                  background: 'var(--c-sunk)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 12,
                  color: 'var(--c-approx)',
                }}
              >
                <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                <span>
                  当前距离 {dKm.toFixed(1)} km 已超出平地诺顿模型适用域（80 / f_MHz^(1/3) = {validMaxKm.toFixed(1)} km）。
                  虚线数值仅供数量级参考；真实工程须改用 ITU-R P.368 球面地球绕射曲线。
                </span>
              </div>
            )}

            {/* Readouts */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))',
                gap: 8,
                marginTop: 12,
              }}
            >
              <div className="ro">
                <div className="ro-k">数值距离 p 与相角 b</div>
                <div className="ro-v num" style={{ color: activeEval.inValidRange ? 'var(--c-ink)' : 'var(--c-approx)' }}>
                  p = {activeEval.p < 10 ? activeEval.p.toFixed(2) : activeEval.p.toFixed(1)} · b = {activeEval.bDeg.toFixed(1)}°
                </div>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>x = {activeEval.x.toFixed(1)}</div>
              </div>

              <div className="ro">
                <div className="ro-k">衰减因子 A(p, b)</div>
                <div className="ro-v num" style={{ color: activeEval.inValidRange ? 'var(--c-geom)' : 'var(--c-approx)' }}>
                  {activeEval.A.toFixed(4)}（{activeEval.ADb.toFixed(2)} dB）
                </div>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                  {activeEval.inValidRange ? '平地适用域内' : '超出平地适用域'}
                </div>
              </div>

              <div className="ro">
                <div className="ro-k">当前场强 E ({dKm.toFixed(1)} km)</div>
                <div className="ro-v num" style={{ color: activeEval.inValidRange ? 'var(--c-beam)' : 'var(--c-approx)' }}>
                  {activeEval.eMvPerM >= 0.01 ? `${activeEval.eMvPerM.toFixed(3)} mV/m` : `${(activeEval.eMvPerM * 1000).toFixed(1)} μV/m`}
                </div>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                  {activeEval.eDbuvPerM.toFixed(1)} dBμV/m（无损基准 {activeEval.e0MvPerM.toFixed(2)} mV/m）
                </div>
              </div>

              <div className="ro">
                <div className="ro-k">≥ {thresholdMv.toFixed(1)} mV/m 覆盖半径</div>
                <div
                  className="ro-v num"
                  style={{ color: coverage.inValidRange ? 'var(--c-ok)' : 'var(--c-approx)' }}
                >
                  {coverage.inValidRange
                    ? `${coverage.radiusKm.toFixed(1)} km`
                    : `> ${coverage.validMaxKm.toFixed(0)} km（超平地适用域）`}
                </div>
                <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                  {coverage.inValidRange
                    ? `位于平地适用上限 ${coverage.validMaxKm.toFixed(0)} km 内`
                    : `平地外推 ${coverage.radiusKm.toFixed(0)} km，需球面绕射修正`}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
      <DesignActions route="W3" />
    </div>
      </MathProse>
  );
}
