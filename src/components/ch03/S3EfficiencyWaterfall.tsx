import { useEffect, useMemo, useState } from 'react';
import {
  computeEfficiencyChain,
  gammaMagFromReturnLoss,
  gammaMagFromVswr,
  readoutFromGammaMag,
  type EfficiencyChainResult,
} from '../../kernel/metrics/index.ts';
import { efficiencyTrial } from './readingConditions.ts';
import { usePreviousSetup } from './usePreviousSetup.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import { MathProse } from '../RichText.tsx';

interface S3EfficiencyWaterfallProps {
  externalPreset?: Record<string, unknown> | null;
  targetEirpDbm?: number | null;
  onStateChange?: (res: EfficiencyChainResult) => void;
}

type MismatchInputMode = 'gamma' | 'vswr' | 'rl';

export function S3EfficiencyWaterfall({
  externalPreset,
  targetEirpDbm = 36,
  onStateChange,
}: S3EfficiencyWaterfallProps) {
  // Default initialized close to Gate G1 (Pin=30 dBm, VSWR=2, D=8 dBi, ecd=55% so user adjusts ecd >= 71% to pass G1!)
  const [pinDbm, setPinDbm] = useState(30);
  const [gammaMag, setGammaMag] = useState(1 / 3); // VSWR = 2.0
  const [mismatchMode, setMismatchMode] = useState<MismatchInputMode>('vswr');
  const [ecdLinear, setEcdLinear] = useState(0.55);
  const [dDbi, setDDbi] = useState(8);
  const { previous, remember } = usePreviousSetup(externalPreset, { pinDbm, gammaMag, mismatchMode, ecdLinear, dDbi });

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.pinDbm === 'number') setPinDbm(externalPreset.pinDbm);
    if (typeof externalPreset.gammaMag === 'number') setGammaMag(externalPreset.gammaMag);
    if (typeof externalPreset.vswr === 'number') {
      setMismatchMode('vswr');
      setGammaMag(gammaMagFromVswr(externalPreset.vswr));
    }
    if (typeof externalPreset.ecdLinear === 'number') setEcdLinear(externalPreset.ecdLinear);
    if (typeof externalPreset.dDbi === 'number') setDDbi(externalPreset.dDbi);
  }, [externalPreset]);

  const res = useMemo(
    () => computeEfficiencyChain({ pinDbm, gammaMag, ecdLinear, directivityDbi: dDbi }),
    [pinDbm, gammaMag, ecdLinear, dDbi],
  );

  useEffect(() => {
    onStateChange?.(res);
  }, [res, onStateChange]);

  const ref = readoutFromGammaMag(gammaMag);
  const trial = efficiencyTrial(res);
  const lower = (Math.round(ecdLinear * 200) - 1) / 200;
  const lowerDbm = trial.maximumDbm + 10 * Math.log10(Math.max(.05, lower));

  // Waterfall bar layout (dBm range) with generous headroom for labels
  const vals = [res.pinDbm, res.paccDbm, res.pradDbm, res.eirpDbm];
  const minVal = Math.min(...vals, targetEirpDbm ?? res.pinDbm) - 8;
  const maxVal = Math.max(...vals, targetEirpDbm ?? res.pinDbm) + 9;
  const span = Math.max(14, maxVal - minVal);
  const toY = (dbm: number) => 206 - ((dbm - minVal) / span) * 158;

  const stages = [
    {
      id: 'pin',
      label: '端口入射功率 P_inc',
      dbm: res.pinDbm,
      watts: res.pinW,
      delta: '起点',
      hollow: false,
      color: 'var(--c-ink2)',
    },
    {
      id: 'pacc',
      label: '接受功率 P_acc',
      dbm: res.paccDbm,
      watts: res.paccW,
      delta: `−${res.mismatchLossDb.toFixed(2)} dB 反射`,
      hollow: false,
      color: 'var(--c-reactive)',
    },
    {
      id: 'prad',
      label: '总辐射功率 P_rad',
      dbm: res.pradDbm,
      watts: res.pradW,
      delta: `${res.ecdDb.toFixed(2)} dB 热耗`,
      hollow: false,
      color: 'var(--c-amp)',
    },
    {
      id: 'eirp',
      label: 'EIRP（等效全向）',
      dbm: res.eirpDbm,
      watts: res.eirpW,
      delta: `+${res.directivityDbi.toFixed(2)} dBi 方向性`,
      hollow: true,
      color: 'var(--c-beam)',
    },
  ];

  const fmtW = (w: number) =>
    w >= 1 ? `${w.toFixed(3)} W` : w >= 1e-3 ? `${(w * 1e3).toFixed(2)} mW` : `${(w * 1e6).toFixed(1)} µW`;

  return (
    <MathProse>
    <div className="sbx" id="sbx-S3" data-testid="s3-efficiency-waterfall">
      <div className="sbx-h">
        <span className="sb-id">S3</span>
        <span className="sbx-t">效率瀑布 · P_inc → P_acc → P_rad ⇢ EIRP（实心=真实功率 · 空心=等效功率）</span>
        <span style={{ flex: 1 }} />
        <button
          type="button"
          className="ibtn sm"
          onClick={() => {
            if (!trial.matches || ecdLinear !== .55 || mismatchMode !== 'vswr') remember();
            setPinDbm(30);
            setMismatchMode('vswr');
            setGammaMag(1 / 3);
            setEcdLinear(0.55);
            setDDbi(8);
          }}
        >
          恢复 G1 初始条件
        </button>
        {previous && <button type="button" className="ibtn sm" onClick={() => {
          remember(); setPinDbm(previous.pinDbm); setGammaMag(previous.gammaMag); setMismatchMode(previous.mismatchMode);
          setEcdLinear(previous.ecdLinear); setDDbi(previous.dDbi);
        }}>换回上一组 · {previous.dDbi} dBi，效率 {(100 * previous.ecdLinear).toFixed(1)}%</button>}
      </div>

      {!trial.matches && targetEirpDbm !== null && <div className="m3-start" data-no-math="true">
        <span>当前条件下，辐射效率调到 100% 时 EIRP 为 {trial.maximumDbm.toFixed(2)} dBm。
          {trial.maximumDbm < targetEirpDbm && '单靠提高效率达不到目标。'}
          要比较正文的最低效率，点「恢复 G1 初始条件」回到 30 dBm、8 dBi 和驻波比 2。
        </span>
      </div>}
      {/* Controls */}
      <div className="sbx-c" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(215px, 1fr))', gap: 12 }}>
        <label className="sl" data-tok="geom">
          <span className="lb">
            <span>端口入射功率 P_inc</span>
            <b className="num">{pinDbm.toFixed(1)} dBm ({fmtW(res.pinW)})</b>
          </span>
          <input
            type="range"
            min={0}
            max={50}
            step={0.5}
            value={pinDbm}
            onChange={(e) => setPinDbm(Number(e.target.value))}
          />
        </label>

        <div style={{ display: 'grid', gap: 4 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
            <span style={{ color: 'var(--c-ink2)' }}>端口失配</span>
            <div className="seg" style={{ height: 22 }}>
              {(['vswr', 'gamma', 'rl'] as MismatchInputMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  style={{ padding: '0 6px', fontSize: 10.5 }}
                  aria-pressed={mismatchMode === m}
                  onClick={() => setMismatchMode(m)}
                >
                  {m === 'vswr' ? 'VSWR' : m === 'gamma' ? '|Γ|' : 'RL'}
                </button>
              ))}
            </div>
          </div>
          {mismatchMode === 'gamma' && (
            <label className="sl" data-tok="reactive">
              <span className="lb">
                <span>|Γ|</span>
                <b className="num">{gammaMag.toFixed(3)} (VSWR {ref.vswr.toFixed(2)})</b>
              </span>
              <input type="range" min={0} max={0.9} step={0.01} value={gammaMag} onChange={(e) => setGammaMag(Number(e.target.value))} />
            </label>
          )}
          {mismatchMode === 'vswr' && (
            <label className="sl" data-tok="reactive">
              <span className="lb">
                <span>VSWR</span>
                <b className="num">{Math.min(19, ref.vswr).toFixed(2)} (RL {Number.isFinite(ref.returnLossDb) ? `${ref.returnLossDb.toFixed(1)} dB` : '∞'})</b>
              </span>
              <input
                type="range"
                min={1}
                max={6}
                step={0.05}
                value={Math.min(6, ref.vswr)}
                onChange={(e) => setGammaMag(gammaMagFromVswr(Number(e.target.value)))}
              />
            </label>
          )}
          {mismatchMode === 'rl' && (
            <label className="sl" data-tok="reactive">
              <span className="lb">
                <span>回波损耗 RL</span>
                <b className="num">{Math.min(40, Number.isFinite(ref.returnLossDb) ? ref.returnLossDb : 40).toFixed(1)} dB</b>
              </span>
              <input
                type="range"
                min={1}
                max={40}
                step={0.5}
                value={Math.min(40, Number.isFinite(ref.returnLossDb) ? ref.returnLossDb : 40)}
                onChange={(e) => setGammaMag(gammaMagFromReturnLoss(Number(e.target.value)))}
              />
            </label>
          )}
        </div>

        <label className="sl" data-tok="amp">
          <span className="lb">
            <span>辐射效率 e_cd</span>
            <b className="num">{(ecdLinear * 100).toFixed(1)}% ({res.ecdDb.toFixed(2)} dB)</b>
          </span>
          <input
            type="range"
            min={5}
            max={100}
            step={0.5}
            value={Math.round(ecdLinear * 1000) / 10}
            onChange={(e) => setEcdLinear(Number(e.target.value) / 100)}
          />
        </label>

        <label className="sl" data-tok="beam">
          <span className="lb">
            <span>方向性系数 D</span>
            <b className="num">{dDbi.toFixed(2)} dBi</b>
          </span>
          <input
            type="range"
            min={0}
            max={30}
            step={0.5}
            value={dDbi}
            onChange={(e) => setDDbi(Number(e.target.value))}
          />
        </label>
      </div>

      {targetEirpDbm !== null && <div className="m3-start" data-no-math="true">
        <div className="gauge-choices" role="group" aria-label="相邻效率档位">
          <button type="button" className="ibtn sm" disabled={ecdLinear <= .05} onClick={() => setEcdLinear(Math.max(.05, lower))}>效率降一档</button>
          <button type="button" className="ibtn sm" disabled={ecdLinear >= 1} onClick={() => setEcdLinear(Math.min(1, (Math.round(ecdLinear*200)+1)/200))}>效率升一档</button>
        </div>
        <output>当前 {(100 * ecdLinear).toFixed(1)}%　EIRP {res.eirpDbm.toFixed(3)} dBm。
          {ecdLinear > .05 && <>低一档 {(lower * 100).toFixed(1)}% 时为 {lowerDbm.toFixed(3)} dBm。</>}
          {res.eirpDbm < targetEirpDbm ? '当前低于目标。' : lowerDbm < targetEirpDbm || ecdLinear <= .05
            ? '当前是达标的最低一档。' : '低一档也达标。'}
        </output>
      </div>}
      {/* SVG Waterfall chart */}
      <div style={{ padding: '14px 16px 10px', background: 'var(--c-panel)' }}>
        <svg viewBox="0 0 760 248" width="100%" style={{ maxHeight: 266, display: 'block' }}>
          {/* Horizontal grid & Target EIRP line */}
          {targetEirpDbm !== null && (
            <g>
              <line
                x1={46}
                y1={toY(targetEirpDbm)}
                x2={740}
                y2={toY(targetEirpDbm)}
                stroke={res.eirpDbm >= targetEirpDbm ? 'var(--c-ok)' : 'var(--c-warn)'}
                strokeDasharray="6 4"
                strokeWidth={1.4}
              />
              <text
                x={52}
                y={Math.max(16, toY(targetEirpDbm) - 8)}
                textAnchor="start"
                fontSize={11}
                fontWeight={600}
                fill={res.eirpDbm >= targetEirpDbm ? 'var(--c-ok)' : 'var(--c-warn)'}
                fontFamily="var(--f-mono)"
                style={{ paintOrder: 'stroke', stroke: 'var(--c-panel)', strokeWidth: 4, strokeLinejoin: 'round' }}
              >
                目标 EIRP = {targetEirpDbm.toFixed(1)} dBm {res.eirpDbm >= targetEirpDbm ? '✓ 达标' : '✗ 未达标'}
              </text>
            </g>
          )}

          {/* Baseline */}
          <line x1={46} y1={212} x2={740} y2={212} stroke="var(--c-rule2)" strokeWidth={1.2} />

          {/* Bars & connectors */}
          {stages.map((st, idx) => {
            const x = 86 + idx * 170;
            const barW = 92;
            const yTop = toY(st.dbm);
            const barH = Math.max(8, 212 - yTop);
            const prev = idx > 0 ? stages[idx - 1] : null;
            const prevY = prev ? toY(prev.dbm) : yTop;
            const deltaY = st.hollow
              ? (prevY + yTop) / 2 + 16
              : Math.min(prevY, yTop) - 24;
            return (
              <g key={st.id}>
                {prev && (
                  <>
                    <line
                      x1={86 + (idx - 1) * 170 + barW}
                      y1={prevY}
                      x2={x}
                      y2={yTop}
                      stroke={st.hollow ? 'var(--c-beam)' : 'var(--c-ink3)'}
                      strokeWidth={1.4}
                      strokeDasharray={st.hollow ? '5 3' : undefined}
                    />
                    <text
                      x={86 + (idx - 1) * 170 + barW + 39}
                      y={deltaY}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight={500}
                      fill={st.hollow ? 'var(--c-beam)' : 'var(--c-warn)'}
                      fontFamily="var(--f-mono)"
                      style={{ paintOrder: 'stroke', stroke: 'var(--c-panel)', strokeWidth: 4, strokeLinejoin: 'round' }}
                    >
                      {st.delta}
                    </text>
                  </>
                )}

                <rect
                  x={x}
                  y={yTop}
                  width={barW}
                  height={barH}
                  rx={4}
                  fill={st.hollow ? 'color-mix(in srgb, var(--c-beam) 10%, transparent)' : `color-mix(in srgb, ${st.color} 22%, var(--c-panel))`}
                  stroke={st.color}
                  strokeWidth={st.hollow ? 2.2 : 1.6}
                  strokeDasharray={st.hollow ? '5 3' : undefined}
                />
                <text
                  x={x + barW / 2}
                  y={yTop - 8}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={600}
                  fill={st.color}
                  fontFamily="var(--f-mono)"
                  style={{ paintOrder: 'stroke', stroke: 'var(--c-panel)', strokeWidth: 4, strokeLinejoin: 'round' }}
                >
                  {st.dbm.toFixed(2)} dBm
                </text>
                <text x={x + barW / 2} y={yTop + 16} textAnchor="middle" fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                  {fmtW(st.watts)}
                </text>
                <text x={x + barW / 2} y={230} textAnchor="middle" fontSize={11.5} fontWeight={500} fill="var(--c-ink)" fontFamily="var(--f-ui)">
                  {st.label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Conservation & Gain accounting cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 10,
            marginTop: 8,
            paddingTop: 10,
            borderTop: '1px solid var(--c-rule)',
          }}
        >
          <div>
            <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>IEEE 增益 G = e_cd·D</div>
            <div className="num" style={{ fontSize: 15, fontWeight: 600, color: 'var(--c-amp)' }}>
              {res.gainDbi.toFixed(2)} dBi
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>实现增益 G_re（含失配）</div>
            <div className="num" style={{ fontSize: 15, fontWeight: 600, color: 'var(--c-beam)' }}>
              {res.realizedGainDbi.toFixed(2)} dBi
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>弹回发射机的功率</div>
            <div className="num" style={{ fontSize: 15, fontWeight: 600, color: 'var(--c-reactive)' }}>
              {fmtW(res.reflectedW)} ({(res.gammaMag * res.gammaMag * 100).toFixed(1)}%)
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>导体/介质发热功率</div>
            <div className="num" style={{ fontSize: 15, fontWeight: 600, color: 'var(--c-warn)' }}>
              {fmtW(res.heatW)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>总功率核验守恒</div>
            <div className="num" style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--c-ok)' }}>
              P_ref + P_heat + P_rad = {fmtW(res.reflectedW + res.heatW + res.pradW)} ✓
            </div>
          </div>
        </div>
      </div>

      <KernelPeek
        modelName="metrics/match.ts :: computeEfficiencyChain"
        validity="严格遵守 IEEE Std 145-2013：Gain 不含端口失配，Realized Gain 同时扣除端口反射 (1−|Γ|²) 与导体/介质损耗 e_cd；瀑布台阶和误差 < 10⁻⁹ dB。"
        formulas={[
          'G = e_cd · D',
          'G_re = (1 − |Γ|²) · e_cd · D',
          'EIRP_dBm = P_inc,dBm + G_re,dBi',
        ]}
        metrics={[
          { label: '台阶守恒误差', value: `${res.conservationErrorDb.toExponential(1)} dB` },
          { label: '失配损耗', value: `${res.mismatchLossDb.toFixed(3)} dB` },
          { label: '欧姆损耗', value: `${(-res.ecdDb).toFixed(3)} dB` },
        ]}
      />
    </div>
      </MathProse>
  );
}
