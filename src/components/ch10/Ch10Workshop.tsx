import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Layers,
  Trophy,
  Wrench,
  Database,
} from 'lucide-react';
import { DesignBar, useDesign } from '../../chapters/ch10/design';
import { defaults, gasLoss, lowOrbitTrial, groundBudget, downlink, longestReception, passInputs } from '../../chapters/ch10/designModel';
import { CH10_WORKSHOP_CASES } from '../../data/ch10Data';
import { ITU_METADATA } from '../../data/itu/index';
import {
  specificGas,
  slantRainAttenuation,
  marginAtExceedance,
  availabilityFromMargin,
  simulateLinkTimeline,
} from '../../kernel/propAtmo/index';
import { MathProse } from '../RichText.tsx';
import { WorkshopVisualShowcase } from '../WorkshopVisualShowcase.tsx';

interface Ch10WorkshopProps {
  onWriteBudget: (payload: {
    gasDb: number;
    rainDb: number;
    noiseDb: number;
    detailGas: string;
    detailRain: string;
    detailNoise: string;
  }) => void;
  onOpenProvenance: () => void;
}

export function Ch10Workshop({ onWriteBudget, onOpenProvenance }: Ch10WorkshopProps) {
  const {id:activeCaseId, select} = useDesign();
  const [activeTab, setActiveTab] = useState<'canvas' | 'challenges'>('canvas');

  // ============================================================
  // Challenges C1–C4 State & Real Kernel Graders (Spec §11.3)
  // ============================================================
  // C1: 3 frequencies
  const [c1f1, setC1f1] = useState('80');
  const [c1f2, setC1f2] = useState('60');
  const [c1f3, setC1f3] = useState('22.2');
  const [c1Result, setC1Result] = useState<{ score: number; notes: string[] } | null>(null);

  // C2: 12 dB -> availability (%)
  const [c2Ans, setC2Ans] = useState('');
  const [c2Result, setC2Result] = useState<{ score: number; msg: string; m6?: boolean } | null>(null);

  // C3: W1 min elevation angle (deg)
  const [c3El, setC3El] = useState(25.0);
  const [c3Result, setC3Result] = useState<{ score: number; msg: string } | null>(null);

  // C4: Ka gateway countermeasure combo
  const [c4Ulpc, setC4Ulpc] = useState(true);
  const [c4Div, setC4Div] = useState(true);
  const [c4Acm, setC4Acm] = useState(true);
  const [c4PowerOnly, setC4PowerOnly] = useState(false);
  const [c4Result, setC4Result] = useState<{ score: number; msg: string } | null>(null);

  const gradeC1 = () => {
    const f1 = Number(c1f1);
    const f2 = Number(c1f2);
    const f3 = Number(c1f3);
    const notes: string[] = [];
    if ([f1, f2, f3].some(f => !Number.isFinite(f) || f < 1 || f > 300)) {
      setC1Result({ score: 0, notes: ['请填入三个频点，取值范围与 S2 的 1–300 GHz 频谱相同。'] });
      return;
    }
    let pts = 0;

    // Task 1: 50–110 GHz window (71-86 or 92-100 GHz & <= 1.5x window min)
    let min50110 = Infinity;
    for (let f = 50; f <= 110; f += 0.5) {
      const g = specificGas(f, 1013.25, 288.15, 7.5).total;
      if (g < min50110) min50110 = g;
    }
    const g1 = specificGas(f1, 1013.25, 288.15, 7.5).total;
    const ok1 = ((f1 >= 71 && f1 <= 86) || (f1 >= 92 && f1 <= 100)) && g1 <= min50110 * 1.5;
    if (ok1) {
      pts += 34;
      notes.push(`✓ 业务① (${f1} GHz)：落在 E/W 大气窗口内，晴空气体比衰减 ${g1.toFixed(3)} dB/km（5 km 仅 ${(g1 * 5).toFixed(2)} dB）。`);
    } else {
      notes.push(`业务① 选了 ${f1} GHz。检查频段和衰减两项，当前 ${g1.toFixed(3)} dB/km，上限为 ${(1.5 * min50110).toFixed(3)} dB/km。`);
    }

    // Task 2: 57–64 GHz with 1 km gas attenuation >= 10 dB
    const g2 = specificGas(f2, 1013.25, 288.15, 7.5).total;
    const ok2 = f2 >= 57 && f2 <= 64 && g2 >= 10;
    if (ok2) {
      pts += 33;
      notes.push(`✓ 业务② (${f2} GHz)：位于 60 GHz O₂ 吸收带核心，1 km 额外气体衰减 ${g2.toFixed(2)} dB ≥ 10 dB，天然适合短距复用。`);
    } else {
      notes.push(`业务② 选了 ${f2} GHz，气体衰减为 ${g2.toFixed(2)} dB/km。频率须在 57–64 GHz 内，比衰减须达到 10 dB/km。`);
    }

    // Task 3: Water vapor radiometer near 22.2±1 or 183.3±3 GHz
    const ok3 = Math.abs(f3 - 22.235) <= 1.0 || Math.abs(f3 - 183.31) <= 3.0;
    if (ok3) {
      pts += 33;
      notes.push(`业务③ 的 ${f3} GHz 在水汽吸收峰附近，符合题设通道范围。`);
    } else {
      notes.push(`业务③ 的 ${f3} GHz 偏离水汽峰。试在 22.235 ± 1 GHz 或 183.31 ± 3 GHz 选频。`);
    }
    setC1Result({ score: pts, notes });
  };

  const gradeC2 = () => {
    const val = Number(c2Ans);
    if (!c2Ans.trim() || !Number.isFinite(val) || val < 0 || val > 100) {
      setC2Result({score: 0, msg: '请输入 0 到 100 之间的可用度百分数。'});
      return;
    }
    const trial = availabilityFromMargin({ ...defaults.W1, elDeg: 40 }, 12);
    const expected = trial.availabilityPct.toFixed(3);
    const missedNoise = val.toFixed(3) === trial.attenuationOnlyAvailPct.toFixed(3);
    const ok = val.toFixed(3) === expected;
    const score = ok ? 100 : missedNoise ? 40 : 20;
    const why = ok ? '通过。' : missedNoise ? '这个答案只计了雨衰。' : '检查 12 dB 如何分配。';
    setC2Result({
      score, m6: missedNoise,
      msg: `${score} 分。${why}模型给出雨衰 ${trial.allowedApDb.toFixed(2)} dB，噪声增加 ${trial.gtDegDb.toFixed(2)} dB。年可用度约为 ${expected}%，预计一年中断 ${trial.outageMin.toFixed(0)} 分钟。`,
    });
  };

  const c3LiveCheck = useMemo(() => lowOrbitTrial(c3El), [c3El]);

  const gradeC3 = () => {
    if (c3LiveCheck.marginDb < 0) {
      setC3Result({
        score: 0,
        msg: `在 ${c3El.toFixed(1)}° 仰角遇到 3 dB 雨衰，载噪比为 ${c3LiveCheck.cnDb.toFixed(3)} dB，低于 8 dB。提高最低仰角再看边缘读数。`,
      });
    } else if (c3LiveCheck.minimumStep) {
      setC3Result({
        score: 100,
        msg: `100 分。${c3El.toFixed(1)}° 是刚刚满足门限的最低一档。载噪比为 ${c3LiveCheck.cnDb.toFixed(3)} dB，全程可用 ${c3LiveCheck.durS.toFixed(0)} s。试降 0.1° 验证。`,
      });
    } else {
      const score = Math.max(40, Math.round(95 - c3LiveCheck.marginDb * 2));
      setC3Result({
        score,
        msg: `${score} 分。载噪比已达标，服务时间为 ${c3LiveCheck.durS.toFixed(0)} s。再降 0.1° 仍能通过，试找出满足门限的最低一档。`,
      });
    }
  };

  const gradeC4 = () => {
    if (c4PowerOnly || (!c4Div && !c4Acm)) {
      setC4Result({
        score: 30,
        msg: '30 分。下行需 31.1 dB，上行需 50.4 dB。上行功控最多只能补 15 dB。请检查剩余缺口，考虑站点分集或降低速率。',
      });
    } else if (c4Ulpc && c4Div && c4Acm) {
      setC4Result({
        score: 100,
        msg: '100 分。上行功控有 15 dB 上限，降档还要牺牲速率。双站能否补足余下缺口，须核查两地大雨的重叠时间和切换中断。仅凭站距不能保证 99.99% 可用度。',
      });
    } else {
      setC4Result({
        score: 75,
        msg: '75 分。比较功控上限、降档后的业务速率和两站同时中断的时间。少用一种手段，还能满足上下行要求吗？',
      });
    }
  };

  return (
    <MathProse>
    <div className="atm-workshop" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top mode switcher */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <button
            type="button"
            className={`ibtn${activeTab === 'canvas' ? ' active' : ''}`}
            onClick={() => setActiveTab('canvas')}
          >
            <Wrench size={14} /> 链路设计（W1–W3）
          </button>
          <button
            type="button"
            className={`ibtn${activeTab === 'challenges' ? ' active' : ''}`}
            onClick={() => setActiveTab('challenges')}
          >
            <Trophy size={14} /> 工程挑战（C1–C4）
          </button>
        </div>
        <button type="button" className="ibtn sm" onClick={onOpenProvenance}>
          <Database size={12} /> ITU-R 版本清单
        </button>
      </div>

      {activeTab === 'canvas' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Case Selector Strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
            {[...CH10_WORKSHOP_CASES].sort((a,b) => Number(b.id==='W2') - Number(a.id==='W2')).map((c) => {
              const active = c.id === activeCaseId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => select(c.id)}
                  style={{
                    textAlign: 'left',
                    padding: '12px 14px',
                    borderRadius: 9,
                    border: `1.5px solid ${active ? 'var(--c-beam)' : 'var(--c-rule)'}`,
                    background: active ? 'color-mix(in srgb, var(--c-beam) 7%, var(--c-paper))' : 'var(--c-paper)',
                    cursor: 'pointer',
                    color: 'var(--c-ink)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap:'wrap' }}>
                    <strong style={{ fontSize: 13.5 }}>{c.title}</strong>
                    <span className="tag-badge" style={{ fontSize: 10.5 }}>{c.tag}</span>
                  </div>
                  <p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--c-ink2)', lineHeight: '18px' }}>
                    教材初值 · {c.brief}
                  </p>
                </button>
              );
            })}
          </div>

          <DesignBar hideSelector/>
          {activeCaseId==='W3' ? <GroundDesign onWriteBudget={onWriteBudget}/> : <SatelliteDesign key={activeCaseId} onWriteBudget={onWriteBudget}/>}
        </div>
      ) : (
        /* C1–C4 Engineering Challenges */
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
          {/* C1 */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h">
              <span className="tag">C1</span>
              <span>为三种典型业务选择工作频段（实时自动判分）</span>
            </div>
            <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
              <label>
                ① 5 km 地面回传。在 71–86 或 92–100 GHz 内选频，海平面标准空气的比衰减不超过 50–110 GHz 最低值的 1.5 倍。
                <input type="number" step={0.5} value={c1f1} onChange={(e) => { setC1f1(e.target.value); setC1Result(null); }} style={{ width: '100%', marginTop: 3, padding: '5px 8px' }} />
              </label>
              <label>
                ② 200 m 室内短距。在 57–64 GHz 内选频，要求 1 km 的气体损耗至少为 10 dB。
                <input type="number" step={0.5} value={c1f2} onChange={(e) => { setC1f2(e.target.value); setC1Result(null); }} style={{ width: '100%', marginTop: 3, padding: '5px 8px' }} />
              </label>
              <label>
                ③ 天顶观测水汽含量。在低频水汽峰附近 ±1 GHz 或高频水汽峰附近 ±3 GHz 选频。
                <input type="number" step={0.1} value={c1f3} onChange={(e) => { setC1f3(e.target.value); setC1Result(null); }} style={{ width: '100%', marginTop: 3, padding: '5px 8px' }} />
              </label>
              <button type="button" className="ibtn sm" onClick={gradeC1}>
                提交自动判分
              </button>
              {c1Result && (
                <div style={{ background: 'var(--c-sunk)', padding: '8px 10px', borderRadius: 6, fontSize: 12, lineHeight: '18px' }}>
                  <strong>得分：{c1Result.score} / 100</strong>
                  {c1Result.notes.map((n, i) => (
                    <div key={i}>{n}</div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* C2 */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h">
              <span className="tag">C2</span>
              <span>12 dB 能买到几个九（Ku 下行）</span>
            </div>
            <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
              <p style={{ margin: 0, color: 'var(--c-ink2)', lineHeight: '19px' }}>
                GEO Ku 下行：12 GHz、仰角 40°、纬度 31°、R₀.₀₁ = 50 mm/h（示意）、h₀ = 4.5 km、圆极化、T_晴 = 120 K。总雨衰余量 <strong>12.0 dB</strong>。求模型预计的年可用度，以百分数表示并保留三位小数。
              </p>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="number"
                  step={0.001}
                  aria-label="预计年可用度（%）" placeholder="年可用度（%）"
                  value={c2Ans}
                  onChange={(e) => { setC2Ans(e.target.value); setC2Result(null); }}
                  style={{ flex: 1, padding: '5px 8px' }}
                />
                <button type="button" className="ibtn sm" onClick={gradeC2}>
                  校验
                </button>
              </div>
              {c2Result && (
                <div
                  style={{
                    background: c2Result.m6 ? 'color-mix(in srgb, var(--c-warn) 10%, var(--c-sunk))' : 'var(--c-sunk)',
                    padding: '8px 10px',
                    borderRadius: 6,
                    fontSize: 12,
                    lineHeight: '18px',
                  }}
                >
                  {c2Result.msg}
                </div>
              )}
            </div>
          </div>

          {/* C3 */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h">
              <span className="tag">C3</span>
              <span>低轨终端的仰角门限（W1 链路）</span>
            </div>
            <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
              <p style={{ margin: 0, color: 'var(--c-ink2)', lineHeight: '19px' }}>
                W1 课本初值，550 km 过顶，12 GHz，平板峰值增益 33 dBi，扫描指数 1.2。固定雨衰 3 dB，载噪比门限 8 dB。按 0.1° 一档，找出全程达标的最低工作仰角。
              </p>
              <label className="ctrl">
                <span>
                  最低工作仰角 θ_min = <strong className="num">{c3El.toFixed(1)}°</strong>（此处雨中 C/N ={' '}
                  <strong className="num" style={{ color: c3LiveCheck.cnDb >= 8 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
                    {c3LiveCheck.cnDb.toFixed(3)} dB
                  </strong>
                  ，仰角达标时长 {c3LiveCheck.durS.toFixed(0)} s）
                </span>
                <input type="range" min={20} max={40} step={0.1} value={c3El} onChange={(e) => { setC3El(Number(e.target.value)); setC3Result(null); }} />
              </label>
              <button type="button" className="ibtn sm" onClick={gradeC3}>
                提交仰角方案
              </button>
              {c3Result && (
                <div style={{ background: 'var(--c-sunk)', padding: '8px 10px', borderRadius: 6, fontSize: 12, lineHeight: '18px' }}>
                  {c3Result.msg}
                </div>
              )}
            </div>
          </div>

          {/* C4 */}
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h">
              <span className="tag">C4</span>
              <span>四个九的 Ka 关口站方案组合</span>
            </div>
            <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
              <p style={{ margin: 0, color: 'var(--c-ink2)', lineHeight: '19px' }}>
                W2（20/30 GHz，40°，R₀.₀₁=50 示意，目标 99.99%：下行含噪声 31.1 dB，上行 50.4 dB）。选择自洽的抗雨衰组合：
              </p>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <input type="checkbox" checked={c4Ulpc} onChange={(e) => { setC4Result(null); setC4Ulpc(e.target.checked); setC4PowerOnly(false); }} />
                上行功率控制 ULPC（上限 15 dB，覆盖中小雨）
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <input type="checkbox" checked={c4Div} onChange={(e) => { setC4Result(null); setC4Div(e.target.checked); setC4PowerOnly(false); }} />
                双站站点分集（相距 25–40 km，还要检查两站同时受雨的概率）
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <input type="checkbox" checked={c4Acm} onChange={(e) => { setC4Result(null); setC4Acm(e.target.checked); setC4PowerOnly(false); }} />
                自适应编码调制 ACM（最低档比标称低 10 dB，降速不断线）
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--c-warn)' }}>
                <input type="checkbox" checked={c4PowerOnly} onChange={(e) => { setC4Result(null); setC4PowerOnly(e.target.checked); if (e.target.checked) { setC4Div(false); setC4Acm(false); } }} />
                只增大发射功率和天线口径，最多补偿 50 dB
              </label>
              <button type="button" className="ibtn sm" onClick={gradeC4}>
                提交方案评阅
              </button>
              {c4Result && (
                <div style={{ background: 'var(--c-sunk)', padding: '8px 10px', borderRadius: 6, fontSize: 12, lineHeight: '18px' }}>
                  {c4Result.msg}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
      </MathProse>
  );
}

function SatelliteDesign({onWriteBudget}: Pick<Ch10WorkshopProps,'onWriteBudget'>) {
  const {d, edit, id:activeCaseId} = useDesign('sat');
  const {fGhz, pol, elDeg, r001, h0Km, tClearK, direction, targetAvailPct, climateSource,
    userGasInput, useNaiveRain, includeNoise, leoZenithOnly, proposedMarginDb, mitigationMode, mitigationNote} = d;
  const activeCase = CH10_WORKSHOP_CASES.find(c=>c.id === activeCaseId)!;

  const gasSource = d.gasMode === 'manual' ? '天顶 0.10 dB / sin θₑ（教学基准）' : 'ITU-R P.676-13';
  const evalData = useMemo(() => {
    const pTarget = Math.max(0.001, Math.min(5, 100 - targetAvailPct));
    const gas = {totalDb:gasLoss(d)};
    const rain = slantRainAttenuation({...d,pList:[pTarget, 0.01, 0.1, 1]});
    const targetReq = marginAtExceedance(d, pTarget);
    const achieved = availabilityFromMargin(d, proposedMarginDb);
    const achievedNoNoise = availabilityFromMargin({ ...d, direction: 'uplink' }, proposedMarginDb);
    const leoPass = activeCase.isLeo
      ? simulateLinkTimeline({hKm:d.hKm, maxElDeg:d.maxElDeg, minElDeg:elDeg, dtS:0.5}, passInputs(d))
      : null;
    const ka30Uplink = activeCaseId === 'W2'
      ? slantRainAttenuation({...d, fGhz:30, pList:[0.01,0.1]}) : null;
    const clear = downlink(d,'none');
    return {pTarget,gas,rain,targetReq,achieved,achievedNoNoise,leoPass,ka30Uplink,clear};
  }, [d,activeCase,activeCaseId]);

  // Physical Limit Interceptors (Spec §10.7.1 & §10.7.2)
  const interceptors = useMemo(() => {
    const items: Array<{ id: string; level: 'error' | 'warn'; title: string; body: string }> = [];
    if (!climateSource.trim()) {
      items.push({
        id: 'node1-source',
        level: 'warn',
        title: 'Node 1 · 缺少气候数据来源',
        body: '必须注明点雨强 R₀.₀₁ 与零度层高度 h₀ 的来源（ITU-R P.837/P.839 数字地图、当地气象实测，或本书示意预设）。',
      });
    }
    if (userGasInput.trim() && Number(userGasInput) !== evalData.gas.totalDb && (!Number.isFinite(Number(userGasInput)) || Math.abs(Number(userGasInput)-evalData.gas.totalDb) > 0.001)) {
      items.push({
        id: 'node2-gas0',
        level: 'warn',
        title: '核对晴空气体损耗',
        body: `按 ${gasSource} 计算当前晴空气体衰减为 ${evalData.gas.totalDb.toFixed(3)} dB（低仰角还会按 1/sin θ_e 放大）。预算与导出的报告使用计算值。`,
      });
    }
    if (useNaiveRain) {
      items.push({
        id: 'node3-m5',
        level: 'error',
        title: 'Node 3 · 约束校验 M5：直接采用 γ_R × L_s 乘积会严重高估雨衰',
        body: `γ_R × L_s = ${evalData.rain.naiveDb.toFixed(2)} dB，而 P.618 计入雨胞有限尺度后有效路径 L_E = ${evalData.rain.LE.toFixed(2)} km，A₀.₀₁ = ${evalData.rain.A001.toFixed(2)} dB。强暴雨不会均匀铺满整条斜路径！`,
      });
    }
    if (direction === 'downlink' && !includeNoise) {
      items.push({
        id: 'node4-m6',
        level: 'error',
        title: 'Node 4 · 约束校验 M6：漏算降雨引起的接收噪声温升',
        body: `雨层新增 ${evalData.targetReq.deltaTK.toFixed(0)} K，G/T 下降 ${evalData.targetReq.gtDegDb.toFixed(2)} dB。漏算后可用度估计为 ${evalData.achievedNoNoise.availabilityPct.toFixed(3)}%，计入后为 ${evalData.achieved.availabilityPct.toFixed(3)}%。`,
      });
    }
    if (proposedMarginDb < evalData.targetReq.totalMarginDb) items.push({
      id:'shortfall', level:'warn', title:'拟留余量不足',
      body:'达到目标还差 ' + (evalData.targetReq.totalMarginDb - proposedMarginDb).toFixed(2) + ' dB。降低目标，或说明如何补足。'
    });
    if (direction==='downlink' && proposedMarginDb>evalData.clear.marginDb) items.push({
      id:'power', level:'warn', title:'设备还没有这么多晴空余量',
      body:'实际下行只有 ' + evalData.clear.marginDb.toFixed(2) + ' dB。拟留余量只用于反算，需回到设备参数或调整带宽复核。'
    });
    if (evalData.leoPass && evalData.leoPass.serviceSummary.minMarginDb<0) items.push({
      id:'leo',level:'warn',title:'低轨窗口内出现中断',body:'当前雨况下约 ' + evalData.leoPass.serviceSummary.negativeMarginS.toFixed(1) + ' 秒低于门限。'
    });
    if (activeCase.isLeo && leoZenithOnly) {
      items.push({
        id: 'node5-zenith',
        level: 'error',
        title: 'Node 5 · 约束校验 M8：低轨链路不得仅按天顶仰角校核',
        body: `本次过境 C/N 摆幅为 ${evalData.leoPass?.serviceSummary.cnSwingDb.toFixed(2)} dB，请核对最低工作仰角。`,
      });
    }
    if ((evalData.targetReq.totalMarginDb > 18 || (evalData.ka30Uplink && evalData.ka30Uplink.A001 > 35)) && mitigationMode === 'power_only') {
      items.push({
        id: 'node6-powerwall',
        level: 'error',
        title: 'Node 6 · 物理约束校验：仅靠提升发射功率无法满足可用度要求',
        body: evalData.ka30Uplink
          ? `当前气候下，30 GHz 上行的 A₀.₀₁ 约为 ${evalData.ka30Uplink.A001.toFixed(1)} dB。试用功控、分集或降低速率等措施。`
          : `所需总余量 ${evalData.targetReq.totalMarginDb.toFixed(1)} dB 超过常规功率余量上限（15–20 dB），请评估站点分集或 ACM 降档方案。`,
      });
    }
    return items;
  }, [climateSource, userGasInput, useNaiveRain, direction, includeNoise, proposedMarginDb, evalData, tClearK, activeCase.isLeo, leoZenithOnly, mitigationMode]);

  const designReportMd = useMemo(() => {
    const pStr = `${evalData.pTarget.toFixed(evalData.pTarget < 0.05 ? 3 : 2)}%`;
    return [
      `# 《链路可用度设计书》 — ${activeCase.title}`,
      '',
      '## 1. 链路与气候假设（含数据来源）',
      `- 载波频率：${fGhz} GHz ｜ 极化：${pol} ｜ 链路方向：${direction === 'downlink' ? '下行（计入雨致噪声温升）' : '上行（仅衰减）'}`,
      `- 下行设备 EIRP ${d.eirpDbw} dBW，带宽 ${d.bwMhz} MHz，门限 ${d.cnThresholdDb} dB，${activeCase.isLeo ? '峰值增益 ' + d.g0Dbi + ' dBi' : '天线口径 ' + d.dishM + ' m'}，晴空下行余量 ${evalData.clear.marginDb.toFixed(2)} dB`,
      ...(evalData.leoPass ? [`- 轨高 ${d.hKm} km，最高仰角 ${d.maxElDeg}°，工作窗口 ${evalData.leoPass.pass.visibleDurationS.toFixed(1)} s，在当前雨况下低于门限 ${evalData.leoPass.serviceSummary.negativeMarginS.toFixed(1)} s。年可用度按固定仰角估计。`] : []),
      `- 校核仰角：θ_e = ${elDeg}° ｜ 晴空系统噪声：T_晴 = ${tClearK} K`,
      `- 站址气候假设：R₀.₀₁ = ${r001} mm/h，零度层 h₀ = ${h0Km} km`,
      `- 数据来源：${climateSource || '未注明（需补充）'}`,
      '',
      `## 2. 晴空气体吸收（${gasSource}）`,
      `- 晴空气体衰减 A_gas = ${evalData.gas.totalDb.toFixed(3)} dB`,
      '',
      '## 3. 雨衰超越概率与有效路径（ITU-R P.838-3 + P.618）',
      `- 雨衰率 γ_R(R₀.₀₁) = ${evalData.rain.gammaR.toFixed(3)} dB/km`,
      `- 几何路径 L_s = ${evalData.rain.Ls.toFixed(2)} km → 有效路径 L_E = ${evalData.rain.LE.toFixed(2)} km`,
      `- A₁% = ${(evalData.rain.Ap['1'] ?? 0).toFixed(2)} dB ｜ A₀.₁% = ${(evalData.rain.Ap['0.1'] ?? 0).toFixed(2)} dB ｜ A₀.₀₁% = ${evalData.rain.A001.toFixed(2)} dB`,
      '',
      '## 4. 降雨双重效应（信号衰减与噪声温升）',
      `- 目标可用度 ${targetAvailPct}%（p = ${pStr}）：雨衰 A_p = ${evalData.targetReq.apDb.toFixed(2)} dB`,
      `- 雨致噪声温升 ΔT = +${evalData.targetReq.deltaTK.toFixed(1)} K → G/T 恶化 = ${evalData.targetReq.gtDegDb.toFixed(2)} dB`,
      `- 所需总雨衰余量 M_雨(${pStr}) = ${evalData.targetReq.totalMarginDb.toFixed(2)} dB`,
      '',
      '## 5. 选定对抗手段与余量校核',
      `- 拟留余量：${proposedMarginDb.toFixed(2)} dB → 该余量下估算可用度 ${evalData.achieved.availabilityPct.toFixed(3)}%（全年中断 ${evalData.achieved.outageMin.toFixed(1)} min）`,
      `- 选用${mitigationMode==='power_only'?'功率补偿':'组合方案'}。说明：${mitigationNote}\n- 核验提示：${interceptors.map(item=>item.title).join('，')||'无'}`,
      '',
      '## 6. 本设计书所用 ITU-R 建议书版本清单',
      `- ${ITU_METADATA.p676.recommendation} (v${ITU_METADATA.p676.version})`,
      `- ${ITU_METADATA.p838.recommendation} (v${ITU_METADATA.p838.version})`,
      `- ${ITU_METADATA.p618.recommendation} (v${ITU_METADATA.p618.version})`,
      `- ${ITU_METADATA.p840.recommendation} (v${ITU_METADATA.p840.version})`,
      `- ${ITU_METADATA.p453.recommendation} (v${ITU_METADATA.p453.version})`,
    ].join('\n');
  }, [d, mitigationMode, interceptors, activeCase.title, fGhz, pol, direction, elDeg, tClearK, r001, h0Km, climateSource, evalData, targetAvailPct, proposedMarginDb, mitigationNote]);

  return <>
          <WorkshopVisualShowcase
            chapter={10}
            caseId={activeCaseId}
            liveMetrics={[
              { label: '频率', value: `${fGhz} GHz` },
              { label: '仰角 θ_e', value: `${elDeg}°` },
              { label: '点雨强 R₀.₀₁', value: `${r001} mm/h` },
              { label: '需总雨衰余量', value: `${evalData.targetReq.totalMarginDb.toFixed(1)} dB` },
            ]}
          />

          {activeCaseId === 'W2' && direction === 'downlink' && <div className="atm-inset">
            <div className="atm-row">
              <b>{fGhz} GHz 下行 · {d.bwMhz} MHz · 当前口径 {d.dishM.toFixed(2)} m</b>
              {[1.35, 6].map(dishM => <button type="button" key={dishM} className="ibtn sm"
                aria-pressed={d.dishM === dishM} onClick={() => edit({dishM})}>只改口径 {dishM} m</button>)}
            </div>
            <div className="atm-readout">设备的晴空余量为 <b>{evalData.clear.marginDb.toFixed(2)} dB</b>。
              目标 {targetAvailPct}% 需留 {evalData.targetReq.totalMarginDb.toFixed(2)} dB，
              {evalData.clear.marginDb >= evalData.targetReq.totalMarginDb ? '还剩' : '还差'} {Math.abs(evalData.clear.marginDb - evalData.targetReq.totalMarginDb).toFixed(2)} dB。
              下面填入的拟留余量是设计要求，调大它不会增加设备增益。</div>
          </div>}
          {/* Physical Limit Interceptors Banner */}
          {interceptors.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {interceptors.map((it) => (
                <div
                  key={it.id}
                  style={{
                    padding: '10px 14px',
                    borderRadius: 8,
                    background:
                      it.level === 'error'
                        ? 'color-mix(in srgb, var(--c-warn) 11%, var(--c-paper))'
                        : 'color-mix(in srgb, var(--c-approx) 11%, var(--c-paper))',
                    border: `1px solid ${it.level === 'error' ? 'var(--c-warn)' : 'var(--c-approx)'}`,
                    fontSize: 12.5,
                    lineHeight: '20px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontWeight: 600,
                      color: it.level === 'error' ? 'var(--c-warn)' : 'var(--c-approx)',
                    }}
                  >
                    <AlertTriangle size={14} /> 物理约束校验提示 · {it.title}
                  </div>
                  <div style={{ color: 'var(--c-ink)', marginTop: 3 }}>{it.body}</div>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 8,
                background: 'color-mix(in srgb, var(--c-ok) 10%, var(--c-paper))',
                border: '1px solid color-mix(in srgb, var(--c-ok) 35%, var(--c-rule))',
                fontSize: 12.5,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                color: 'var(--c-ok)',
                fontWeight: 600,
              }}
            >
              <CheckCircle2 size={15} /> 当前输入通过基本检查。请核对气候数据和参考条件。
            </div>
          )}

          {/* 6-Node Structured Decision Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', gap: 12 }}>
            {/* Node 1 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 1</span>
                <span>链路与气候（须注明来源）</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <label>
                    频率 (GHz)
                    <input type="number" value={fGhz} min={4} max={80} onChange={(e) => edit({fGhz:Number(e.target.value) || 12})} style={{ width: '100%', marginTop: 3, padding: '4px 6px' }} />
                  </label>
                  <label>
                    仰角 θ_e (°)
                    <input type="number" value={elDeg} min={5} max={activeCase.isLeo?85:90} step={.1} onChange={(e) => edit({elDeg:Number(e.target.value) || 40})} style={{ width: '100%', marginTop: 3, padding: '4px 6px' }} />
                  </label>
                  <label>
                    点雨强 R₀.₀₁ (mm/h)
                    <input type="number" value={r001} min={5} max={150} onChange={(e) => edit({r001:Number(e.target.value) || 50})} style={{ width: '100%', marginTop: 3, padding: '4px 6px' }} />
                  </label>
                  <label>
                    零度层 h₀ (km)
                    <input type="number" step={0.1} value={h0Km} min={1} max={6} onChange={(e) => edit({h0Km:Number(e.target.value) || 4.5})} style={{ width: '100%', marginTop: 3, padding: '4px 6px' }} />
                  </label>
                </div>
                <label>
                  雨强与零度层数据来源（必填）
                  <input
                    type="text"
                    value={climateSource}
                    onChange={(e) => edit({climateSource:e.target.value})}
                    placeholder="如：本书示意预设 / ITU-R P.837"
                    style={{ width: '100%', marginTop: 3, padding: '5px 8px' }}
                  />
                </label>
              </div>
            </div>

            {/* Node 2 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 2</span>
                <span>晴空气体吸收</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
                <div>
                  {gasSource} 晴空气体衰减计算值：
                  <strong className="num" style={{ color: 'var(--c-amp)', fontSize: 15, marginLeft: 4 }}>
                    {evalData.gas.totalDb.toFixed(3)} dB
                  </strong>
                </div>
                {activeCase.isLeo && <label><input type="checkbox" checked={d.gasMode === 'p676'} onChange={e=>edit({gasMode:e.target.checked?'p676':'manual'})}/> 使用 10.2 的气体模型与站址条件</label>}
                <label>
                  你的预算填写值（留空默认采用计算值；填 0 可测试约束校验）：
                  <input
                    type="text"
                    value={userGasInput}
                    onChange={(e) => edit({userGasInput:e.target.value})}
                    placeholder={evalData.gas.totalDb.toFixed(3)}
                    style={{ width: '100%', marginTop: 4, padding: '5px 8px' }}
                  />
                </label>
              </div>
            </div>

            {/* Node 3 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 3</span>
                <span>雨衰 A_p（有效路径 vs 朴素估计）</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>P.618 有效路径 L_E：</span>
                  <strong className="num">{evalData.rain.LE.toFixed(2)} km (L_s = {evalData.rain.Ls.toFixed(2)} km)</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>目标 p={evalData.pTarget.toFixed(evalData.pTarget < 0.05 ? 3 : 2)}% 雨衰 A_p：</span>
                  <strong className="num" style={{ color: 'var(--c-phase)' }}>{evalData.targetReq.apDb.toFixed(2)} dB</strong>
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--c-ink2)' }}>
                  <input type="checkbox" checked={useNaiveRain} onChange={(e) => edit({useNaiveRain:e.target.checked})} />
                  改用朴素乘积 γ_R × L_s = {evalData.rain.naiveDb.toFixed(2)} dB（测试 M5 约束校验）
                </label>
              </div>
            </div>

            {/* Node 4 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 4</span>
                <span>雨致噪声温升与极化</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className={`ibtn sm${direction === 'downlink' ? ' active' : ''}`} onClick={() => edit({direction:'downlink'})}>
                    下行链路
                  </button>
                  <button type="button" className={`ibtn sm${direction === 'uplink' ? ' active' : ''}`} onClick={() => edit({direction:'uplink'})}>
                    上行链路
                  </button>
                </div>
                <div>
                  噪声温升 ΔT = <strong className="num">+{evalData.targetReq.deltaTK.toFixed(1)} K</strong> → G/T 恶化{' '}
                  <strong className="num" style={{ color: 'var(--c-warn)' }}>−{evalData.targetReq.gtDegDb.toFixed(2)} dB</strong>
                </div>
                {direction === 'downlink' && (
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--c-ink2)' }}>
                    <input type="checkbox" checked={includeNoise} onChange={(e) => edit({includeNoise:e.target.checked})} />
                    下行预算计入雨致噪声温升（取消勾选测试 M6 约束校验）
                  </label>
                )}
              </div>
            </div>

            {/* Node 5 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 5</span>
                <span>下行设备与几何</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
                <div>{d.eirpDbw} dBW · {d.bwMhz} MHz · 门限 {d.cnThresholdDb} dB · 晴空下行余量 <strong>{evalData.clear.marginDb.toFixed(2)} dB</strong></div>
                {activeCase.isLeo ? <label>终端峰值增益 {d.g0Dbi} dBi
                  <input type="range" min={15} max={55} step={.1} value={d.g0Dbi} onChange={e=>edit({g0Dbi:Number(e.target.value)})}/>
                </label> : <label>接收口径 {d.dishM} m
                  <input type="range" min={.3} max={6} step={.05} value={d.dishM} onChange={e=>edit({dishM:Number(e.target.value)})}/>
                </label>}
                {activeCase.isLeo && evalData.leoPass ? (
                  <>
                    <div>
                      LEO {d.hKm} km，{d.rainMode==='none'?'晴空':d.rainMode==='fixed'?d.rainDb+' dB 雨衰':'统计雨衰'}，C/N 摆幅 <strong className="num">{evalData.leoPass.serviceSummary.cnSwingDb.toFixed(2)} dB</strong>，
                      窗口 <strong className="num">{evalData.leoPass.pass.visibleDurationS.toFixed(0)} s</strong>，最长连续可解调 {longestReception(evalData.leoPass.frames).toFixed(1)} s，累计中断 {evalData.leoPass.serviceSummary.negativeMarginS.toFixed(1)} s。全年按选定仰角另算。
                    </div>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--c-ink2)' }}>
                      <input type="checkbox" checked={leoZenithOnly} onChange={(e) => edit({leoZenithOnly:e.target.checked})} />
                      仅按正头顶 90° 校核（测试 M8 约束校验）
                    </label>
                  </>
                ) : (
                  <div style={{ color: 'var(--c-ink2)' }}>
                    静止卫星仰角恒定。按当前气候对照，30 GHz 上行 A₀.₀₁ 为 {evalData.ka30Uplink?.A001.toFixed(2)} dB。
                  </div>
                )}
              </div>
            </div>

            {/* Node 6 */}
            <div className="card" style={{ margin: 0 }}>
              <div className="card-h">
                <span className="tag">Node 6</span>
                <span>可用度目标与对抗手段</span>
              </div>
              <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <label>
                    目标可用度 (%)
                    <select value={targetAvailPct} onChange={(e) => edit({targetAvailPct:Number(e.target.value)})} style={{ width: '100%', marginTop: 3, padding: '4px 6px' }}>
                      {![99,99.9,99.99,99.999].includes(targetAvailPct) && <option value={targetAvailPct}>{Number(targetAvailPct.toFixed(5))}%</option>}
                      <option value={99}>99% (年断 87.7h)</option>
                      <option value={99.9}>99.9% (年断 8.77h)</option>
                      <option value={99.99}>99.99% (年断 52.6m)</option>
                      <option value={99.999}>99.999% (年断 5.26m)</option>
                    </select>
                  </label>
                  <label>
                    拟留雨衰余量 (dB)
                    <input
                      type="number"
                      step={0.1}
                      value={proposedMarginDb}
                      onChange={(e) => edit({proposedMarginDb:Number(e.target.value)})}
                      style={{ width: '100%', marginTop: 3, padding: '4px 6px' }}
                    />
                  </label>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className={`ibtn sm${mitigationMode === 'acm_div' ? ' active' : ''}`}
                    onClick={() => edit({mitigationMode:'acm_div'})}
                  >
                    组合方案 (ACM/分集/ULPC)
                  </button>
                  <button
                    type="button"
                    className={`ibtn sm${mitigationMode === 'power_only' ? ' active' : ''}`}
                    onClick={() => edit({mitigationMode:'power_only'})}
                  >
                    仅靠提升发射功率补偿
                  </button>
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--c-ink2)' }}>
                  拟留余量对应可用度约 <strong className="num">{evalData.achieved.availabilityPct.toFixed(3)}%</strong>（年断 {evalData.achieved.outageMin.toFixed(1)} min）
                </div>
              </div>
            </div>
          </div>

          {/* Reference insight + Export & Write Budget */}
          <div
            style={{
              padding: '14px 16px',
              borderRadius: 10,
              background: 'var(--c-sunk)',
              border: '1px solid var(--c-rule)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 13, lineHeight: '22px', color: 'var(--c-ink)' }}>
              <strong>教材初值下的参考取舍（{activeCase.id}）：</strong>
              {activeCase.referenceSummary}
            </div>
            <label className="atm-readout">我的取舍和补偿方法
              <textarea value={d.mitigationNote} style={{width:'100%'}} onChange={e=>edit({mitigationNote:e.target.value})}/>
            </label>
            <ReportActions id={activeCaseId} report={designReportMd} write={()=>onWriteBudget({
                gasDb: evalData.gas.totalDb, rainDb: evalData.targetReq.apDb, noiseDb: evalData.targetReq.gtDegDb,
                detailGas: `${activeCase.id} ${fGhz} GHz 晴空气体 (θ_e=${elDeg}°, ${gasSource})`,
                detailRain: `${activeCase.id} A_${evalData.pTarget.toFixed(3)}% = ${evalData.targetReq.apDb.toFixed(2)} dB (R₀.₀₁=${r001} 示意)`,
                detailNoise: `${activeCase.id} 雨致噪声 ΔT=+${evalData.targetReq.deltaTK.toFixed(1)} K → −${evalData.targetReq.gtDegDb.toFixed(2)} dB`,
            })}/>
          </div>
  </>;
}


function GroundDesign({onWriteBudget}: Pick<Ch10WorkshopProps, 'onWriteBudget'>) {
  const {d, edit} = useDesign('W3');
  const {gamma, gasDb, rainDb, fsplDb, r1, maximumHopKm} = groundBudget(d);
  const balance = d.proposedMarginDb-rainDb;
  const report = [
    '# W3 地面回传 · 均匀雨区校核',
    `- ${d.fGhz} GHz，${d.pathKm} km 水平链路，${d.pol} 极化，两端各 45 dBi。`,
    `- 海拔 ${d.hsKm} km，海平面参考水汽密度 ${d.rhoGm3} g/m³。雨强 ${d.r001} mm/h。来源 ${d.climateSource || '待补充'}。`,
    `- 自由空间损耗 ${fsplDb.toFixed(2)} dB，中点第一菲涅耳半径 ${r1.toFixed(2)} m，气体吸收 ${gasDb.toFixed(2)} dB。`,
    `- 全程同强度降雨 ${gamma.toFixed(2)} dB/km × ${d.pathKm} km = ${rainDb.toFixed(2)} dB。拟留 ${d.proposedMarginDb} dB，剩余 ${balance.toFixed(2)} dB。`,
    `- 按相同雨衰余量估算，单跳不超过 ${maximumHopKm.toFixed(2)} km。仍需重新核算每一跳的链路预算。`,
    '- 采用 P.676 气体与 P.838 比雨衰。未计雨区空间分布和噪声变化，年可用度须另用地面链路模型 P.530 及当地气候数据校核。',
    '- 设计取舍　'+d.mitigationNote,
  ].join('\n');
  return <>
    <WorkshopVisualShowcase chapter={10} caseId="W3" liveMetrics={[
      {label:'频率', value:d.fGhz+' GHz'}, {label:'水平距离',value:d.pathKm+' km'},
      {label:'晴空气体',value:gasDb.toFixed(2)+' dB'}, {label:'全程同强度降雨',value:rainDb.toFixed(2)+' dB'},
    ]}/>
    <div className="atm-inset">
      <strong>回到第九章 · 两端各装 45 dBi 天线，单跳还能有多长？</strong>
      <div>先用 80 GHz、3 km，与 6 GHz、40 km 比较。频率和距离的乘积相同，自由空间损耗就一样。再把降雨强度从 25 提高到 50 mm/h，观察还剩多少余量。</div>
      <div className="atm-row">
        <button type="button" className="ibtn sm" onClick={()=>edit({fGhz:80,pathKm:3})}>80 GHz · 3 km</button>
        <button type="button" className="ibtn sm" onClick={()=>edit({fGhz:6,pathKm:40})}>6 GHz · 40 km</button>
        <label>极化　
          <select value={d.pol} onChange={e=>edit({pol:e.target.value as typeof d.pol})}>
            <option value="H">水平</option><option value="V">垂直</option><option value="C">圆</option>
          </select>
        </label>
      </div>
      <div className="atm-lanes">
        {([['fGhz','频率','GHz',4,80,.1],['pathKm','距离','km',.5,50,.1],
          ['r001','雨强','mm/h',5,150,1],['proposedMarginDb','雨衰余量','dB',0,100,.1]] as const).map(([key,title,unit,min,max,step]) =>
          <label key={key}>{title}<b>{d[key]} {unit}</b><input type="range" min={min} max={max} step={step} value={d[key]} onChange={e=>edit({[key]:Number(e.target.value)})}/></label>)}
      </div>
      <div className="atm-amounts">
        <div>自由空间损耗<b>{fsplDb.toFixed(2)} dB</b></div>
        <div>中点第一菲涅耳半径<b>{r1.toFixed(2)} m</b></div>
        <div>比雨衰<b>{gamma.toFixed(2)} dB/km</b></div>
        <div>剩余雨衰余量<b style={{color:balance<0?'#923a11':undefined}}>{balance.toFixed(2)} dB</b></div>
      </div>
      <div>按全程同强度降雨、单跳雨衰余量不变估算，单跳距离上限约 {maximumHopKm.toFixed(2)} km。
        {maximumHopKm>0 ? '当前全程至少需要 ' + Math.ceil(d.pathKm/maximumHopKm) + ' 跳。' : '没有可用雨衰余量。'}
        缩短单跳距离可以降低雨衰，但增加中继站和维护成本。</div>
      <div className="atm-readout">这里只用 P.838 比雨衰乘水平距离，假定雨强均匀，忽略噪温变化。年可用度需用地面链路模型 P.530 与当地雨强统计另行校核。</div>
      <label>气象数据来源 <input value={d.climateSource} style={{width:'100%'}} onChange={e=>edit({climateSource:e.target.value})}/></label>
      <label>我的取舍与补偿方法 <textarea value={d.mitigationNote} style={{width:'100%'}} onChange={e=>edit({mitigationNote:e.target.value})}/></label>
      <details><summary>教材初值下的参考取舍</summary>{CH10_WORKSHOP_CASES.find(c=>c.id==='W3')?.referenceSummary}</details>
      <ReportActions id="W3" report={report} write={()=>onWriteBudget({
        gasDb, rainDb, noiseDb:0, detailGas:'W3 · 水平路径 '+d.pathKm+' km，'+d.fGhz+' GHz',
        detailRain:'W3 · 全程按 '+d.r001+' mm/h 均匀降雨',detailNoise:'地面回传示例忽略噪温变化',
      })}/>
    </div>
  </>;
}

function ReportActions({id,report,write}: {id:string; report:string; write:()=>void}) {
  const [status,setStatus] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(report);
      setStatus('已复制 Markdown 设计书');
    } catch {
      setStatus('浏览器不支持复制，可导出 Markdown 文件。');
    }
  }
  function download() {
    const blob = new Blob([report], {type:'text/markdown;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ch10_' + id + '_availability_design.md';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url), 1000);
  }
  return <div className="atm-row">
    <button className="ibtn" type="button" onClick={()=>{write();setStatus('已写入本次方案的气体、雨衰与噪温读数')}}><Layers size={14}/>将本方案写入瀑布图「大气与雨」槽位</button>
    <button className="ibtn sm" type="button" onClick={copy}><ClipboardCopy size={13}/>复制《链路可用度设计书》</button>
    <button className="ibtn sm" type="button" onClick={download}><Download size={13}/>导出 .md 报告</button>
    <span role="status">{status}</span>
  </div>;
}
