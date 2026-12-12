import { useMemo, useState } from 'react';
import { Award, CheckCircle2, RefreshCw, Target, Wrench } from 'lucide-react';
import {
  cascadeMatchNetwork,
  computeImpedanceBandwidth,
  evaluateChallengeC4,
  generateBlindPatternC1,
  jonesFromParams,
  polarizationEllipse,
  polarizationLossFactor,
  reflectionFromImpedance,
  seriesRlcImpedance,
  type MatchElement,
} from '../../kernel/metrics/index.ts';
import { MathProse } from '../RichText.tsx';

type ChallengeTab = 'C1' | 'C2' | 'C3' | 'C4';

export function Ch03Challenges() {
  const [tab, setTab] = useState<ChallengeTab>('C1');

  // ========================================================
  // C1: 盲读方向图 (Seeded Taylor-like noisy pattern)
  // ========================================================
  const [c1Seed, setC1Seed] = useState(202603);
  const c1Data = useMemo(() => generateBlindPatternC1(c1Seed), [c1Seed]);
  const [c1CursorDeg, setC1CursorDeg] = useState(0);
  const [c1HpbwInput, setC1HpbwInput] = useState('');
  const [c1SllInput, setC1SllInput] = useState('');
  const [c1FbInput, setC1FbInput] = useState('');
  const [c1Submitted, setC1Submitted] = useState(false);

  const c1CursorSample = useMemo(() => {
    const idx = Math.max(0, Math.min(c1Data.samples.length - 1, Math.round(c1CursorDeg + 180)));
    return c1Data.samples[idx];
  }, [c1Data.samples, c1CursorDeg]);

  const c1Score = useMemo(() => {
    if (!c1Submitted) return null;
    const hVal = Number(c1HpbwInput);
    const sVal = Number(c1SllInput);
    const fVal = Number(c1FbInput);
    const hOk = Number.isFinite(hVal) && Math.abs(hVal - c1Data.trueHpbwDeg) / c1Data.trueHpbwDeg <= 0.05;
    const sOk = Number.isFinite(sVal) && Math.abs(Math.abs(sVal) - Math.abs(c1Data.trueSllDb)) <= 1.0;
    const fOk = Number.isFinite(fVal) && Math.abs(fVal - c1Data.trueFbDb) <= 2.0;
    const hits = (hOk ? 1 : 0) + (sOk ? 1 : 0) + (fOk ? 1 : 0);
    const score = hits === 3 ? 100 : hits === 2 ? 75 : hits === 1 ? 40 : 0;
    return { hOk, sOk, fOk, score };
  }, [c1Submitted, c1HpbwInput, c1SllInput, c1FbInput, c1Data.trueHpbwDeg, c1Data.trueSllDb, c1Data.trueFbDb]);

  // ========================================================
  // C2: 极化救援 (E2/E1=0.7, delta=-70°, single knob!)
  // ========================================================
  const [c2Knob, setC2Knob] = useState<'ratio' | 'delta'>('ratio');
  const [c2RatioPct, setC2RatioPct] = useState(0); // -30% to +30% around 0.7
  const [c2DeltaOffset, setC2DeltaOffset] = useState(0); // -25° to +25° around -70°
  const [c2Submitted, setC2Submitted] = useState(false);

  const c2EffRatio = c2Knob === 'ratio' ? 0.7 * (1 + c2RatioPct / 100) : 0.7;
  const c2EffDelta = c2Knob === 'delta' ? -70 + c2DeltaOffset : -70;
  const c2Wave = useMemo(() => polarizationEllipse(1, c2EffRatio, c2EffDelta), [c2EffRatio, c2EffDelta]);
  const c2Plf = useMemo(
    () => polarizationLossFactor(c2Wave.jones, jonesFromParams(0, 0, 'RH')),
    [c2Wave.jones],
  );
  const c2Score = useMemo(() => {
    if (!c2Submitted) return null;
    if (c2Plf.plfDb >= -0.06) return { score: 100, msg: '优秀！仅调单一旋钮就把极化失配压到 −0.06 dB 以内（接近理论单旋钮极限）。' };
    if (c2Plf.plfDb >= -0.15) return { score: 85, msg: '已达标！PLF ≥ −0.15 dB。可对比调节另一参数，观察其所能达到的极化匹配上限。' };
    return { score: 50, msg: '还未达到 −0.15 dB 目标线：记住初始状态相位差 −70° 已经距 −90° 有 20° 缺口，把 δ 推向 −90° 或把幅度比推向 0.91 试试！' };
  }, [c2Submitted, c2Plf.plfDb]);

  // ========================================================
  // C3: 带宽争夺 (Series RLC R=20Ω, Q=8, f0=2.45 GHz, ≤2 L/C)
  // ========================================================
  const C3_F0 = 2.45e9;
  const [c3Elem1Kind, setC3Elem1Kind] = useState<'shunt_C' | 'shunt_L' | 'series_C' | 'series_L'>('series_L');
  const [c3Elem1Val, setC3Elem1Val] = useState(1.65); // nH or pF
  const [c3UseElem2, setC3UseElem2] = useState(true);
  const [c3Elem2Kind, setC3Elem2Kind] = useState<'shunt_C' | 'shunt_L' | 'series_C' | 'series_L'>('shunt_C');
  const [c3Elem2Val, setC3Elem2Val] = useState(1.6); // pF or nH
  const [c3Submitted, setC3Submitted] = useState(false);

  const c3Elements: MatchElement[] = useMemo(() => {
    const parseEl = (k: 'shunt_C' | 'shunt_L' | 'series_C' | 'series_L', val: number): MatchElement => ({
      topology: k.startsWith('series') ? 'series' : 'shunt',
      kind: k.endsWith('_L') ? 'L' : 'C',
      value: val,
    });
    const list: MatchElement[] = [parseEl(c3Elem1Kind, c3Elem1Val)];
    if (c3UseElem2) list.push(parseEl(c3Elem2Kind, c3Elem2Val));
    return list;
  }, [c3Elem1Kind, c3Elem1Val, c3UseElem2, c3Elem2Kind, c3Elem2Val]);

  const c3Result = useMemo(() => {
    const zLoad = (f: number) => seriesRlcImpedance(f, C3_F0, 20, 8);
    const zMatched = (f: number) => cascadeMatchNetwork(zLoad(f), c3Elements, f);
    const bw = computeImpedanceBandwidth(zMatched, C3_F0, 2.0, 50, 0.25);
    // Sweep curve for visualization
    const pts: Array<{ fGhz: number; s11Db: number }> = [];
    for (let i = 0; i <= 100; i++) {
      const f = C3_F0 * (0.85 + 0.3 * (i / 100));
      const r = reflectionFromImpedance(zMatched(f), 50);
      pts.push({ fGhz: f / 1e9, s11Db: Math.max(-35, -r.returnLossDb) });
    }
    const atF0 = reflectionFromImpedance(zMatched(C3_F0), 50);
    return { bw, pts, atF0 };
  }, [c3Elements]);

  const c3Score = useMemo(() => {
    if (!c3Submitted) return null;
    const fbwPct = c3Result.bw.fbwPct;
    if (fbwPct >= 7.0) return { score: 100, msg: `匹配性能优良！连续 VSWR ≤ 2 相对带宽达 ${fbwPct.toFixed(2)}%，显著高于 3% 达标要求。` };
    if (fbwPct >= 5.0) return { score: 85, msg: `优良设计！连续带宽 ${fbwPct.toFixed(2)}%（已达标），微调 L/C 可形成双谷展宽。` };
    if (fbwPct >= 3.0) return { score: 70, msg: `已达标！连续相对带宽 ${fbwPct.toFixed(2)}% ≥ 3.0%。` };
    return { score: Math.round(Math.min(60, fbwPct * 18)), msg: `当前连续带宽 ${fbwPct.toFixed(2)}% < 3.0%。试试把 20 Ω 用 L 型网络（串联电感 + 并联电容）变换到 50 Ω 附近！` };
  }, [c3Submitted, c3Result.bw.fbwPct]);

  // ========================================================
  // C4: 最省口径的链路 (5.8 GHz, 10 km, 20 MHz, EIRP<=36 dBm, SNR>=15 dB)
  // ========================================================
  const [c4PtDbm, setC4PtDbm] = useState(21);
  const [c4TxDiamCm, setC4TxDiamCm] = useState(12.0);
  const [c4RxDiamCm, setC4RxDiamCm] = useState(12.0);
  const [c4Submitted, setC4Submitted] = useState(false);

  const c4Res = useMemo(
    () =>
      evaluateChallengeC4({
        ptDbm: c4PtDbm,
        txDiamCm: c4TxDiamCm,
        rxDiamCm: c4RxDiamCm,
      }),
    [c4PtDbm, c4TxDiamCm, c4RxDiamCm],
  );

  const c4Score = useMemo(() => {
    if (!c4Submitted) return null;
    if (!c4Res.passed) {
      return {
        score: 40,
        msg: !c4Res.eirpOk
          ? `违反法规：EIRP = ${c4Res.eirpDbm.toFixed(2)} dBm > 36.0 dBm！请降 P_t 或缩发射口径。`
          : `SNR = ${c4Res.snrDb.toFixed(2)} dB < 15.0 dB，链路未闭合！`,
      };
    }
    const totalAreaCm2 = c4Res.areaSumM2 * 1e4;
    if (totalAreaCm2 <= 225) {
      return {
        score: 100,
        msg: `接近物理全局最优！总物理面积仅 ${totalAreaCm2.toFixed(1)} cm²（理论最小约 217.6 cm²，即两端等口径 11.77 cm）。`,
      };
    }
    if (totalAreaCm2 <= 260) {
      return { score: 85, msg: `很省口径！总面积 ${totalAreaCm2.toFixed(1)} cm²。用 AM-GM 不等式想想：A_t + A_r 何时最小？` };
    }
    return { score: 70, msg: `链路已闭合且合规，总面积 ${totalAreaCm2.toFixed(1)} cm²。尝试让两端面积相等并逼近 EIRP = 36 dBm 上限！` };
  }, [c4Submitted, c4Res]);

  return (
    <MathProse>
    <div className="card" id="ch03-challenges">
      <div className="card-h">
        <span className="tag">C1–C4 参数化达标设计任务</span>
        <span>四道参数化工程设计练习 · 实时自动判分</span>
      </div>

      <div className="card-b" style={{ display: 'grid', gap: 14 }}>
        {/* Tab selector */}
        <div className="seg" style={{ width: 'fit-content', flexWrap: 'wrap' }}>
          {(
            [
              ['C1', 'C1 · 盲读方向图'],
              ['C2', 'C2 · 极化救援'],
              ['C3', 'C3 · 带宽争夺'],
              ['C4', 'C4 · 最省口径链路'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>

        {/* ==================== C1 ==================== */}
        {tab === 'C1' && (
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--c-ink2)' }}>
                <strong>任务：</strong>系统隐藏了真值，随机生成一条带 0.5 dB 测量噪声的方向图切面。用下方游标量出{' '}
                <strong>HPBW（±5%）</strong>、<strong>第一副瓣电平 SLL（±1 dB）</strong> 与 <strong>前后比 F/B（±2 dB）</strong>。
              </p>
              <button
                type="button"
                className="ibtn sm"
                onClick={() => {
                  setC1Seed((s) => s + 17);
                  setC1Submitted(false);
                  setC1HpbwInput('');
                  setC1SllInput('');
                  setC1FbInput('');
                }}
              >
                <RefreshCw size={12} /> 换一道随机方向图
              </button>
            </div>

            {/* Interactive SVG Cartesian cut with draggable cursor */}
            <div style={{ background: 'var(--c-sunk)', borderRadius: 6, padding: 10 }}>
              <svg viewBox="0 0 640 230" style={{ width: '100%', height: 'auto', display: 'block' }}>
                {[-40, -30, -20, -10, -3, 0].map((db) => {
                  const y = 20 + ((0 - db) / 40) * 180;
                  return (
                    <g key={db}>
                      <line
                        x1={46}
                        y1={y}
                        x2={620}
                        y2={y}
                        stroke={db === -3 ? 'var(--c-amp)' : 'var(--c-line)'}
                        strokeDasharray={db === -3 ? '5 3' : '2 3'}
                        strokeWidth={db === -3 ? 1.2 : 0.8}
                      />
                      <text x={40} y={y + 3} textAnchor="end" fontSize={10} fill={db === -3 ? 'var(--c-amp)' : 'var(--c-ink2)'}>
                        {db} dB
                      </text>
                    </g>
                  );
                })}
                {[-180, -120, -60, 0, 60, 120, 180].map((deg) => {
                  const x = 46 + ((deg + 180) / 360) * 574;
                  return (
                    <g key={deg}>
                      <line x1={x} y1={20} x2={x} y2={200} stroke="var(--c-line)" strokeDasharray="2 3" strokeWidth={0.7} />
                      <text x={x} y={216} textAnchor="middle" fontSize={10} fill="var(--c-ink2)">
                        {deg}°
                      </text>
                    </g>
                  );
                })}
                {/* Pattern polyline */}
                <polyline
                  fill="none"
                  stroke="var(--c-beam)"
                  strokeWidth={2}
                  points={c1Data.samples
                    .map((s) => {
                      const x = 46 + ((s.angleDeg + 180) / 360) * 574;
                      const y = 20 + ((0 - Math.max(-40, Math.min(0, s.db))) / 40) * 180;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
                {/* Cursor vertical line */}
                {(() => {
                  const cx = 46 + ((c1CursorSample.angleDeg + 180) / 360) * 574;
                  const cy = 20 + ((0 - Math.max(-40, Math.min(0, c1CursorSample.db))) / 40) * 180;
                  return (
                    <g>
                      <line x1={cx} y1={20} x2={cx} y2={200} stroke="var(--c-geom)" strokeWidth={1.5} strokeDasharray="4 2" />
                      <circle cx={cx} cy={cy} r={4.5} fill="var(--c-geom)" />
                    </g>
                  );
                })()}
              </svg>

              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 6 }}>
                <label style={{ flex: 1, minWidth: 220, fontSize: 12 }}>
                  测量游标 θ = <strong className="num">{c1CursorSample.angleDeg}°</strong> · 电平 ={' '}
                  <strong className="num" style={{ color: 'var(--c-geom)' }}>
                    {c1CursorSample.db.toFixed(2)} dBc
                  </strong>
                  <input
                    className="sl"
                    type="range"
                    min={-180}
                    max={180}
                    step={1}
                    value={c1CursorDeg}
                    onChange={(e) => setC1CursorDeg(Number(e.target.value))}
                  />
                </label>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
              <label style={{ fontSize: 12, display: 'grid', gap: 4 }}>
                <span>你测出的 HPBW (°)</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="例如 18.0"
                  value={c1HpbwInput}
                  onChange={(e) => setC1HpbwInput(e.target.value)}
                  style={{ padding: '6px 8px', border: '1px solid var(--c-line)', borderRadius: 4, background: 'var(--c-paper)', color: 'var(--c-ink)' }}
                />
              </label>
              <label style={{ fontSize: 12, display: 'grid', gap: 4 }}>
                <span>第一副瓣电平 SLL (dBc)</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="例如 -18.5"
                  value={c1SllInput}
                  onChange={(e) => setC1SllInput(e.target.value)}
                  style={{ padding: '6px 8px', border: '1px solid var(--c-line)', borderRadius: 4, background: 'var(--c-paper)', color: 'var(--c-ink)' }}
                />
              </label>
              <label style={{ fontSize: 12, display: 'grid', gap: 4 }}>
                <span>前后比 F/B (dB)</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="例如 26.0"
                  value={c1FbInput}
                  onChange={(e) => setC1FbInput(e.target.value)}
                  style={{ padding: '6px 8px', border: '1px solid var(--c-line)', borderRadius: 4, background: 'var(--c-paper)', color: 'var(--c-ink)' }}
                />
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="ibtn primary" onClick={() => setC1Submitted(true)}>
                <Target size={14} /> 提交盲读判分
              </button>
              {c1Score && (
                <div style={{ fontSize: 13, fontWeight: 600, color: c1Score.score >= 75 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                  得分 <span className="num">{c1Score.score}</span> / 100 · 真值：HPBW = {c1Data.trueHpbwDeg.toFixed(1)}°（{c1Score.hOk ? '✓' : '✗'}），
                  SLL = {c1Data.trueSllDb.toFixed(1)} dBc（{c1Score.sOk ? '✓' : '✗'}），
                  F/B = {c1Data.trueFbDb.toFixed(1)} dB（{c1Score.fOk ? '✓' : '✗'}）
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== C2 ==================== */}
        {tab === 'C2' && (
          <div style={{ display: 'grid', gap: 12 }}>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--c-ink2)' }}>
              <strong>任务：</strong>一副右旋圆极化贴片因加工偏差退化为 <span className="num">E₂/E₁ = 0.70，δ = −70°</span>（对理想 RHCP 的极化失配损耗为 −0.30 dB）。
              受工艺限制，你<strong>只能二选一调整一只旋钮</strong>：幅度比微调（±30%）<em>或</em> 相位差微调（±25°）。把对理想 RHCP 的 PLF 救回 <strong>≥ −0.15 dB</strong>！
            </p>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`ibtn sm ${c2Knob === 'ratio' ? 'primary' : ''}`}
                onClick={() => {
                  setC2Knob('ratio');
                  setC2DeltaOffset(0);
                  setC2Submitted(false);
                }}
              >
                方案 A：仅调幅度比 E₂/E₁（固定 δ = −70°）
              </button>
              <button
                type="button"
                className={`ibtn sm ${c2Knob === 'delta' ? 'primary' : ''}`}
                onClick={() => {
                  setC2Knob('delta');
                  setC2RatioPct(0);
                  setC2Submitted(false);
                }}
              >
                方案 B：仅调相位差 δ（固定 E₂/E₁ = 0.70）
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, alignItems: 'center' }}>
              <div style={{ padding: 12, borderRadius: 6, background: 'var(--c-sunk)', display: 'grid', gap: 10 }}>
                {c2Knob === 'ratio' ? (
                  <label style={{ fontSize: 12.5, display: 'grid', gap: 4 }}>
                    <span>
                      幅度微调：<strong className="num">{c2RatioPct >= 0 ? '+' : ''}{c2RatioPct}%</strong> ⇒ E₂/E₁ ={' '}
                      <strong className="num">{c2EffRatio.toFixed(3)}</strong>（δ 锁定 −70°）
                    </span>
                    <input className="sl" type="range" min={-30} max={30} step={1} value={c2RatioPct} onChange={(e) => setC2RatioPct(Number(e.target.value))} />
                  </label>
                ) : (
                  <label style={{ fontSize: 12.5, display: 'grid', gap: 4 }}>
                    <span>
                      相位微调：<strong className="num">{c2DeltaOffset >= 0 ? '+' : ''}{c2DeltaOffset}°</strong> ⇒ δ ={' '}
                      <strong className="num">{c2EffDelta.toFixed(0)}°</strong>（E₂/E₁ 锁定 0.70）
                    </span>
                    <input className="sl" type="range" min={-25} max={25} step={1} value={c2DeltaOffset} onChange={(e) => setC2DeltaOffset(Number(e.target.value))} />
                  </label>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, fontSize: 12 }}>
                  <div style={{ padding: 6, borderRadius: 4, background: 'var(--c-paper)' }}>
                    轴比 AR
                    <div className="num" style={{ fontWeight: 700 }}>{c2Wave.arDb.toFixed(2)} dB</div>
                  </div>
                  <div style={{ padding: 6, borderRadius: 4, background: 'var(--c-paper)' }}>
                    旋向
                    <div style={{ fontWeight: 700 }}>{c2Wave.sense}CP</div>
                  </div>
                  <div style={{ padding: 6, borderRadius: 4, background: 'var(--c-paper)' }}>
                    对 RHCP 的 PLF
                    <div className="num" style={{ fontWeight: 700, color: c2Plf.plfDb >= -0.15 ? 'var(--c-ok)' : 'var(--c-danger)' }}>
                      {c2Plf.plfDb.toFixed(3)} dB
                    </div>
                  </div>
                </div>
              </div>

              {/* Ellipse live preview SVG */}
              <div style={{ display: 'flex', justifyContent: 'center', background: 'var(--c-sunk)', borderRadius: 6, padding: 10 }}>
                <svg viewBox="-110 -110 220 220" width={160} height={160}>
                  <circle cx={0} cy={0} r={85} fill="none" stroke="var(--c-line)" strokeDasharray="3 3" />
                  <line x1={-95} y1={0} x2={95} y2={0} stroke="var(--c-line)" />
                  <line x1={0} y1={-95} x2={0} y2={95} stroke="var(--c-line)" />
                  <polygon
                    fill="rgba(31,90,166,0.12)"
                    stroke="var(--c-beam)"
                    strokeWidth={2.2}
                    points={Array.from({ length: 72 }, (_, k) => {
                      const t = (k / 72) * 2 * Math.PI;
                      const norm = Math.hypot(1, c2EffRatio);
                      const x = (Math.cos(t) / norm) * 115;
                      const y = -(c2EffRatio * Math.cos(t + (c2EffDelta * Math.PI) / 180) / norm) * 115;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    }).join(' ')}
                  />
                  <text x={0} y={102} textAnchor="middle" fontSize={10} fill="var(--c-ink2)">
                    顺 +z 看（虚线为理想圆）
                  </text>
                </svg>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="ibtn primary" onClick={() => setC2Submitted(true)}>
                <Award size={14} /> 提交救援方案
              </button>
              {c2Score && (
                <div style={{ fontSize: 13, fontWeight: 600, color: c2Score.score >= 85 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                  得分 <span className="num">{c2Score.score}</span> / 100 · {c2Score.msg}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== C3 ==================== */}
        {tab === 'C3' && (
          <div style={{ display: 'grid', gap: 12 }}>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--c-ink2)' }}>
              <strong>任务：</strong>串联谐振天线在 <span className="num">f₀ = 2.45 GHz</span> 处阻抗为 <span className="num">R = 20 Ω，Q = 8</span>（直接接 50 Ω 线时 VSWR = 2.50，带内带宽为 0%）。
              用<strong>最多 2 个无耗电感/电容</strong>搭建匹配网络，让连续 <strong>VSWR ≤ 2（|S₁₁| ≤ −9.54 dB）</strong> 相对带宽最大化（达标要求 ≥ 3.0%）。
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 12 }}>
              <div style={{ padding: 12, borderRadius: 6, background: 'var(--c-sunk)', display: 'grid', gap: 10 }}>
                <div style={{ fontWeight: 700, fontSize: 12.5 }}>元件 1（靠近天线端口）</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(['series_L', 'series_C', 'shunt_L', 'shunt_C'] as const).map((k) => (
                    <button key={k} type="button" className={`ibtn sm ${c3Elem1Kind === k ? 'primary' : ''}`} onClick={() => setC3Elem1Kind(k)}>
                      {k === 'series_L' ? '串联 L' : k === 'series_C' ? '串联 C' : k === 'shunt_L' ? '并联 L' : '并联 C'}
                    </button>
                  ))}
                </div>
                <label style={{ fontSize: 12 }}>
                  元件值：<strong className="num">{c3Elem1Val.toFixed(2)} {c3Elem1Kind.endsWith('_L') ? 'nH' : 'pF'}</strong>
                  <input className="sl" type="range" min={0.1} max={10} step={0.05} value={c3Elem1Val} onChange={(e) => setC3Elem1Val(Number(e.target.value))} />
                </label>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px dashed var(--c-line)', paddingTop: 8 }}>
                  <span style={{ fontWeight: 700, fontSize: 12.5 }}>元件 2（靠近 50 Ω 馈线）</span>
                  <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <input type="checkbox" checked={c3UseElem2} onChange={(e) => setC3UseElem2(e.target.checked)} /> 启用
                  </label>
                </div>
                {c3UseElem2 && (
                  <>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {(['series_L', 'series_C', 'shunt_L', 'shunt_C'] as const).map((k) => (
                        <button key={k} type="button" className={`ibtn sm ${c3Elem2Kind === k ? 'primary' : ''}`} onClick={() => setC3Elem2Kind(k)}>
                          {k === 'series_L' ? '串联 L' : k === 'series_C' ? '串联 C' : k === 'shunt_L' ? '并联 L' : '并联 C'}
                        </button>
                      ))}
                    </div>
                    <label style={{ fontSize: 12 }}>
                      元件值：<strong className="num">{c3Elem2Val.toFixed(2)} {c3Elem2Kind.endsWith('_L') ? 'nH' : 'pF'}</strong>
                      <input className="sl" type="range" min={0.1} max={10} step={0.05} value={c3Elem2Val} onChange={(e) => setC3Elem2Val(Number(e.target.value))} />
                    </label>
                  </>
                )}
              </div>

              {/* |S11| sweep plot */}
              <div style={{ padding: 12, borderRadius: 6, background: 'var(--c-sunk)', display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span>
                    f₀ 处 VSWR = <strong className="num">{c3Result.atF0.vswr.toFixed(2)}</strong>
                  </span>
                  <span>
                    连续 VSWR ≤ 2 带宽 ={' '}
                    <strong className="num" style={{ color: c3Result.bw.fbwPct >= 3.0 ? 'var(--c-ok)' : 'var(--c-danger)' }}>
                      {c3Result.bw.fbwPct.toFixed(2)}%
                    </strong>{' '}
                    （{(c3Result.bw.bwHz / 1e6).toFixed(1)} MHz）
                  </span>
                </div>
                <svg viewBox="0 0 380 175" style={{ width: '100%', height: 'auto', display: 'block' }}>
                  {[0, -9.54, -20, -30].map((db) => {
                    const y = 14 + ((0 - db) / 35) * 140;
                    return (
                      <g key={db}>
                        <line
                          x1={38}
                          y1={y}
                          x2={366}
                          y2={y}
                          stroke={db === -9.54 ? 'var(--c-amp)' : 'var(--c-line)'}
                          strokeDasharray={db === -9.54 ? '5 3' : '2 3'}
                        />
                        <text x={34} y={y + 3} textAnchor="end" fontSize={9.5} fill={db === -9.54 ? 'var(--c-amp)' : 'var(--c-ink2)'}>
                          {db === -9.54 ? '−9.5' : db}
                        </text>
                      </g>
                    );
                  })}
                  <polyline
                    fill="none"
                    stroke="var(--c-beam)"
                    strokeWidth={2.2}
                    points={c3Result.pts
                      .map((p, i) => {
                        const x = 38 + (i / 100) * 328;
                        const y = 14 + ((0 - p.s11Db) / 35) * 140;
                        return `${x.toFixed(1)},${y.toFixed(1)}`;
                      })
                      .join(' ')}
                  />
                  <text x={202} y={170} textAnchor="middle" fontSize={10} fill="var(--c-ink2)">
                    频率 2.08 – 2.82 GHz（红虚线：VSWR = 2 验收线）
                  </text>
                </svg>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="ibtn primary" onClick={() => setC3Submitted(true)}>
                <Wrench size={14} /> 提交匹配网络判分
              </button>
              {c3Score && (
                <div style={{ fontSize: 13, fontWeight: 600, color: c3Score.score >= 70 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                  得分 <span className="num">{c3Score.score}</span> / 100 · {c3Score.msg}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== C4 ==================== */}
        {tab === 'C4' && (
          <div style={{ display: 'grid', gap: 12 }}>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--c-ink2)' }}>
              <strong>任务：</strong>5.8 GHz 自由空间点对点链路，距离 10 km，带宽 20 MHz，接收机 NF = 6 dB，η_ap = 60%，总固定损耗 3 dB。
              法规要求 <strong>EIRP ≤ 36 dBm</strong>，系统要求 <strong>SNR ≥ 15 dB</strong>。调整发射功率 P_t 与收发两面抛物面直径，让<strong>两面天线的总物理面积 A_t + A_r 最小</strong>！
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
              <div style={{ padding: 12, borderRadius: 6, background: 'var(--c-sunk)', display: 'grid', gap: 10 }}>
                <label style={{ fontSize: 12.5 }}>
                  发射功率 P_t：<strong className="num">{c4PtDbm.toFixed(1)} dBm</strong>
                  <input className="sl" type="range" min={5} max={30} step={0.5} value={c4PtDbm} onChange={(e) => setC4PtDbm(Number(e.target.value))} />
                </label>
                <label style={{ fontSize: 12.5 }}>
                  发射口径直径 D_at：<strong className="num">{c4TxDiamCm.toFixed(2)} cm</strong>（G_t = {c4Res.txGainDbi.toFixed(2)} dBi）
                  <input className="sl" type="range" min={5} max={35} step={0.1} value={c4TxDiamCm} onChange={(e) => setC4TxDiamCm(Number(e.target.value))} />
                </label>
                <label style={{ fontSize: 12.5 }}>
                  接收口径直径 D_ar：<strong className="num">{c4RxDiamCm.toFixed(2)} cm</strong>（G_r = {c4Res.rxGainDbi.toFixed(2)} dBi）
                  <input className="sl" type="range" min={5} max={35} step={0.1} value={c4RxDiamCm} onChange={(e) => setC4RxDiamCm(Number(e.target.value))} />
                </label>
              </div>

              <div style={{ padding: 12, borderRadius: 6, background: 'var(--c-sunk)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, alignContent: 'center' }}>
                <div style={{ padding: 8, borderRadius: 4, background: 'var(--c-paper)' }}>
                  <div style={{ fontSize: 11.5, color: 'var(--c-ink2)' }}>EIRP（上限 36 dBm）</div>
                  <div className="num" style={{ fontSize: 15, fontWeight: 700, color: c4Res.eirpOk ? 'var(--c-ok)' : 'var(--c-danger)' }}>
                    {c4Res.eirpDbm.toFixed(2)} dBm {c4Res.eirpOk ? '✓' : '✗'}
                  </div>
                </div>
                <div style={{ padding: 8, borderRadius: 4, background: 'var(--c-paper)' }}>
                  <div style={{ fontSize: 11.5, color: 'var(--c-ink2)' }}>接收 SNR（下限 15 dB）</div>
                  <div className="num" style={{ fontSize: 15, fontWeight: 700, color: c4Res.snrOk ? 'var(--c-ok)' : 'var(--c-danger)' }}>
                    {c4Res.snrDb.toFixed(2)} dB {c4Res.snrOk ? '✓' : '✗'}
                  </div>
                </div>
                <div style={{ padding: 8, borderRadius: 4, background: 'var(--c-paper)', gridColumn: '1 / -1' }}>
                  <div style={{ fontSize: 11.5, color: 'var(--c-ink2)' }}>总物理面积 A_t + A_r（越小越好）</div>
                  <div className="num" style={{ fontSize: 18, fontWeight: 700, color: 'var(--c-beam)' }}>
                    {(c4Res.areaSumM2 * 1e4).toFixed(1)} cm²
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="ibtn primary" onClick={() => setC4Submitted(true)}>
                <CheckCircle2 size={14} /> 提交最省口径方案
              </button>
              {c4Score && (
                <div style={{ fontSize: 13, fontWeight: 600, color: c4Score.score >= 85 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                  得分 <span className="num">{c4Score.score}</span> / 100 · {c4Score.msg}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
      </MathProse>
  );
}
