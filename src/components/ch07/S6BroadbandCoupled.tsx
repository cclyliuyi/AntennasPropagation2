import { pairSpec } from '../../chapters/ch07/design.ts';
import { useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { coupledZin, s11FromZ, sweepCoupledResonators } from '../../kernel/index.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import { TradeoffTable } from './TradeoffTable.tsx';
import { MathProse } from '../RichText.tsx';

export interface S6State {
  r1: number;
  q1: number;
  r2: number;
  q2: number;
  f2Ratio: number; // f2 / f1
  J: number;       // S (0 - 0.04)
  etaRefPct: number; // paired radiation efficiency reference from substrate
}

interface S6BroadbandCoupledProps {
  f1Ghz?: number; z0?: number; linked?: boolean;
  state: S6State;
  onChange: (next: S6State) => void;
}

const STRUCT_TABS = [
  {
    id: 'stacked',
    name: '叠层贴片',
    desc: '在主贴片上方隔一层低介电介质再叠一片寄生贴片，两片贴片形成耦合双谐振；带宽可达 15%–25%，常见于 5G AiP 与基站阵列。',
  },
  {
    id: 'parasitic',
    name: '共面寄生贴片',
    desc: '单层板上在主贴片两侧紧挨放置略微失谐的寄生贴片，通过边缘场间隙耦合展宽带宽；不增厚度但横向占地翻倍。',
  },
  {
    id: 'uslot',
    name: 'U 形槽贴片',
    desc: '在厚基片单层贴片内部刻出 U 形槽，在贴片自身引入第二个局部谐振路径，单层即可实现 20%–30% 带宽，但交叉极化上升。',
  },
  {
    id: 'eshape',
    name: 'E 形贴片',
    desc: '在贴片一侧开两条平行深槽，中间臂与两侧臂电流路径长度不同，自然形成两个靠近的谐振频率。',
  },
];

/**
 * S6: Coupled Two-Resonator Broadbanding Bench (§7.4, G-09, P8).
 * Explicitly carries "电路级模型" corner badge, pairs radiation efficiency alongside S11/BW,
 * and shows Smith Chart dual-resonance loop + dual-dip |S11|.
 */
export function S6BroadbandCoupled({ state, onChange, f1Ghz: boardFrequency=2.45, z0: boardPort=50, linked=false }: S6BroadbandCoupledProps) {
  const [structTab, setStructTab] = useState('stacked');

  const [preview, setExample] = useState(false);
  const example = preview && !linked;
  useEffect(() => { if (linked) setExample(false); }, [linked]);
  const f1Ghz = example ? 2.45 : boardFrequency;
  const z0 = example ? 50 : boardPort;
  const spec = useMemo(() => pairSpec(state, f1Ghz, z0), [state, f1Ghz, z0]);
  const sweep = useMemo(()=>sweepCoupledResonators(spec,1601),[spec]);
  const vswr = s11FromZ(coupledZin(f1Ghz, spec), z0).vswr;

  const singleRefFbw = (1 / (Math.SQRT2 * state.q1)) * 100;
  const smCx = 104;
  const smCy = 104;
  const smR = 86;

  const smithPath = sweep.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(smCx + p.gammaRe * smR).toFixed(1)} ${(smCy - p.gammaIm * smR).toFixed(1)}`)
    .join(' ');

  const fMin = sweep.points[0].fGhz;
  const fMax = sweep.points[sweep.points.length - 1].fGhz;
  const mapX = (f: number) => 34 + ((f - fMin) / Math.max(fMax - fMin, 1e-6)) * 238;
  const mapY = (db: number) => 16 + (Math.min(0, Math.max(-35, db)) / -35) * 144;
  const s11Path = sweep.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.fGhz).toFixed(1)} ${mapY(p.s11Db).toFixed(1)}`)
    .join(' ');

  const activeStruct = STRUCT_TABS.find((t) => t.id === structTab) ?? STRUCT_TABS[0];

  return (
    <MathProse>
    <div className="sb wide" id="sb-S6">
      <div className="sb-head">
        <span className="sb-id">S6</span>
        <span className="sb-title">宽带化实验台：双谐振耦合展宽机理</span>
        <span className="sp" />
        <span className="model-badge">电路级模型：展示多谐振机理，不对应具体结构尺寸</span>
        <div className="seg">
          {[0, 0.01, 0.015, 0.02, 0.025].map((jVal) => (
            <button
              key={jVal}
              type="button"
              aria-pressed={Math.abs(state.J - jVal) < 0.0005}
              onClick={() => onChange({ ...state, J: jVal })}
            >
              {jVal === 0 ? '单谐振 J=0' : `J=${jVal.toFixed(3)}`}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="ibtn sm ghost"
          onClick={() => {
            setExample(true);
            onChange({ r1: 100, q1: 40, r2: 50, q2: 40, f2Ratio: 1.0, J: 0.02, etaRefPct: state.etaRefPct });
          }}
        >
          <RotateCcw size={12} /> 载入对照组
        </button>
      </div>

      <div className="p7-bench">
        <b>f₁ = {f1Ghz.toFixed(4)} GHz　f₂ = {(f1Ghz*state.f2Ratio).toFixed(4)} GHz</b>　{z0} Ω 端口
        {example && <button type="button" className="ibtn sm" onClick={() => setExample(false)}>沿用当前板频率和端口</button>}
        <p aria-live="polite">在 f₁ 处，驻波比为 <strong>{vswr.toFixed(3)}</strong>，{vswr <= 2 ? '满足' : '超过'} 2 的上限。</p>
        <p>VSWR ≤ 2　{sweep.segments.length===0?'没有合格频段':sweep.segments.map(g=>g.fLowGhz.toFixed(4)+'–'+g.fHighGhz.toFixed(4)+' GHz').join('　与　')}</p>
        <small>{sweep.isSplitBand?'中间断开了，两个区间不能相加。':'先载入对照组，再只改 J。观察两个谷底之间的峰何时越过门槛。'}　{example ? '本次对照固定在 2.45 GHz、50 Ω。采用时只带走电路参数，7.7 按母板频率和端口重算。' : '沿用贴片谐振频率和端口，R、Q、J 是独立的电路假设。'}</small>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(250px, 0.85fr) minmax(220px, 0.8fr) minmax(270px, 1fr)',
          borderBottom: '1px solid var(--c-rule)',
        }}
        className="cols-2"
      >
        {/* Col 1: Circuit parameters */}
        <div style={{ padding: 14, borderRight: '1px solid var(--c-rule)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 500 }}>① 耦合导纳倒置器参数</div>
          <label className="sl" data-tok="phase">
            <span className="lb">
              <span>耦合强度 J（导纳倒置器）</span>
              <b className="num">{state.J.toFixed(3)} S</b>
            </span>
            <input
              type="range"
              min={0}
              max={0.035}
              step={0.001}
              value={state.J}
              onChange={(e) => onChange({ ...state, J: parseFloat(e.target.value) })}
            />
          </label>
          <label className="sl" data-tok="geom">
            <span className="lb">
              <span>谐振器 2 失谐比 f₂ / f₁</span>
              <b className="num">{state.f2Ratio.toFixed(3)}</b>
            </span>
            <input
              type="range"
              min={0.95}
              max={1.05}
              step={0.005}
              value={state.f2Ratio}
              onChange={(e) => onChange({ ...state, f2Ratio: parseFloat(e.target.value) })}
            />
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <label className="sl" data-tok="beam">
              <span className="lb"><span>R₁</span><b className="num">{state.r1} Ω</b></span>
              <input type="range" min={30} max={180} step={5} value={state.r1} onChange={(e) => onChange({ ...state, r1: parseInt(e.target.value, 10) })} />
            </label>
            <label className="sl" data-tok="beam">
              <span className="lb"><span>R₂</span><b className="num">{state.r2} Ω</b></span>
              <input type="range" min={20} max={150} step={5} value={state.r2} onChange={(e) => onChange({ ...state, r2: parseInt(e.target.value, 10) })} />
            </label>
          </div>
          <label className="sl" data-tok="reactive">
            <span className="lb"><span>两腔品质因数 Q₁ = Q₂</span><b className="num">{state.q1}</b></span>
            <input
              type="range"
              min={15}
              max={80}
              step={5}
              value={state.q1}
              onChange={(e) => {
                const qv = parseInt(e.target.value, 10);
                onChange({ ...state, q1: qv, q2: qv });
              }}
            />
          </label>

          <div className="ro-list">
            <div className="ro">
              <span className="k">最大连续 VSWR ≤ 2 带宽</span>
              <span className="v c-beam">{sweep.fbwPct.toFixed(2)}<small>%</small></span>
              <span className="s">
                单谐振参考 {singleRefFbw.toFixed(2)}% → 展宽 {(sweep.fbwPct / Math.max(singleRefFbw, 0.01)).toFixed(2)}×
                {sweep.isSplitBand ? '（过耦合！频带已分裂为两段）' : ''}
              </span>
            </div>
            <div className="ro">
              <span className="k">基片辐射效率 η_rad（常驻对照）</span>
              <span className="v">{state.etaRefPct.toFixed(1)}<small>%</small></span>
              <span className="s">多谐振靠结构展宽，不靠消耗能量换带宽</span>
            </div>
          </div>
        </div>

        {/* Col 2: Smith Chart Loop */}
        <div style={{ padding: 14, borderRight: '1px solid var(--c-rule)', display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
          <div style={{ fontSize: 12, fontWeight: 500, width: '100%' }}>② Smith 圆图上的“绕心小环”</div>
          <svg viewBox="0 0 208 208" style={{ width: 198, height: 198, background: 'var(--c-sunk)', borderRadius: '50%', border: '1px solid var(--c-rule2)' }}>
            <circle cx={smCx} cy={smCy} r={smR} fill="var(--c-panel)" stroke="var(--c-ink2)" strokeWidth={1.1} />
            <line x1={smCx - smR} y1={smCy} x2={smCx + smR} y2={smCy} stroke="var(--c-rule2)" />
            <circle cx={smCx} cy={smCy} r={smR / 3} fill="color-mix(in srgb, var(--c-ok) 10%, transparent)" stroke="var(--c-ok)" strokeDasharray="3 2" />
            <path d={smithPath} fill="none" stroke="var(--c-phase)" strokeWidth={2.2} />
            <circle cx={smCx} cy={smCy} r={2.5} fill="var(--c-ink)" />
          </svg>
          <span style={{ fontSize: 11.5, color: 'var(--c-ink3)', textAlign: 'center' }}>
            J 适中时圆弧卷成一个紧贴圆心的小环；J 过大则小环撑出 VSWR=2 圆外导致频带分裂。
          </span>
        </div>

        {/* Col 3: Dual-dip |S11| curve */}
        <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 500 }}>③ |S₁₁|(f) 从单谷变双谷</div>
          <svg viewBox="0 0 284 184" style={{ width: '100%', height: 176, background: 'var(--c-sunk)', borderRadius: 6, border: '1px solid var(--c-rule)' }}>
            {[0, -10, -20, -30].map((db) => (
              <g key={db}>
                <line x1={34} y1={mapY(db)} x2={272} y2={mapY(db)} stroke={db === -10 ? 'var(--c-ok)' : 'var(--c-rule)'} strokeDasharray={db === -10 ? '4 2' : undefined} />
                <text x={30} y={mapY(db) + 3} textAnchor="end" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{db}</text>
              </g>
            ))}
            <path d={s11Path} fill="none" stroke="var(--c-phase)" strokeWidth={2.3} />
            <text x={34} y={176} fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{fMin.toFixed(2)}</text>
            <text x={153} y={176} textAnchor="middle" fontSize={9.5} fill="var(--c-ink)" fontFamily="var(--f-mono)">{((fMin+fMax)/2).toFixed(4)} GHz</text>
            <text x={272} y={176} textAnchor="end" fontSize={9} fill="var(--c-ink3)" fontFamily="var(--f-mono)">{fMax.toFixed(2)}</text>
          </svg>

          {/* 4 Structural realizations */}
          <div style={{ marginTop: 4 }}>
            <div className="seg" style={{ marginBottom: 6 }}>
              {STRUCT_TABS.map((t) => (
                <button key={t.id} type="button" aria-pressed={structTab === t.id} onClick={() => setStructTab(t.id)}>
                  {t.name}
                </button>
              ))}
            </div>
            <div style={{ padding: '8px 10px', borderRadius: 6, background: 'var(--c-sunk)', fontSize: 12, lineHeight: '19px', color: 'var(--c-ink2)' }}>
              <strong style={{ color: 'var(--c-ink)' }}>{activeStruct.name}：</strong>
              {activeStruct.desc}
            </div>
          </div>
        </div>
      </div>

      {/* Mandatory Trade-off Table */}
      <div style={{ padding: '4px 16px 12px' }}>
        <TradeoffTable
          title="宽带化手段代价表"
          rows={[
            { method: '加厚低介电基片（降 Q_rad）', bandwidth: '↑↑ (3% → 8%)', efficiency: '↑ 但表面波/交叉极化 ↑', complexity: '→ 探针电感需补偿' },
            { method: '叠层贴片（双谐振）', bandwidth: '↑↑↑ (15% – 25%)', efficiency: '↑ 高 (方向图随频略变)', complexity: '↑↑ 多层压合/对位' },
            { method: '共面寄生贴片', bandwidth: '↑↑ (8% – 15%)', efficiency: '→ 较高 (占地面积 ×2)', complexity: '→ 单层易加工' },
            { method: 'U 形槽 / E 形贴片', bandwidth: '↑↑↑ (20% – 30%)', efficiency: '→ 交叉极化明显 ↑', complexity: '↑ 需厚基片与精调槽位' },
          ]}
        />
      </div>

      <KernelPeek
        modelName="电路级耦合谐振器模型（导纳倒置器 J）"
        validity="用于揭示双谐振在 Smith 圆图上形成小环并把 VSWR ≤ 2 带宽展宽 2.5–3 倍的通用机理，不直接对应具体几何开槽或层间距。"
        formulas={[
          'Z_in(f) = [Y₁(f) + J² / Y₂(f)]⁻¹',
          'Y_i(f) = (1/R_i) [1 + j Q_i (f/f_i − f_i/f)]',
        ]}
        metrics={[
          { label: 'J', value: `${state.J.toFixed(3)} S` },
          { label: '最大连续带宽', value: `${sweep.fbwPct.toFixed(2)}% (${sweep.bwMhz.toFixed(1)} MHz)` },
          { label: '频带分裂', value: sweep.isSplitBand ? '是（过耦合）' : '否（连续）' },
        ]}
      />
    </div>
      </MathProse>
  );
}
