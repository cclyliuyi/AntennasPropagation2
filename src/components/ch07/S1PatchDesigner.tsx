import { useState, useRef } from 'react';
import { AlertTriangle, RotateCcw, Eye } from 'lucide-react';
import {
  SUBSTRATES,
  SUBSTRATE_DISCLAIMER,
  designPatch,
  analyzePatch,
  wrongLengthEstimates,
} from '../../kernel/index.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import { MathProse } from '../RichText.tsx';

export interface S1State {
  f0Ghz: number;
  substrateId: string;
  epsR: number;
  hMm: number;
  mode: 'design' | 'analyze';
  manualWMm: number;
  manualLMm: number;
}

interface S1PatchDesignerProps {
  state: S1State;
  onChange: (next: S1State) => void;
  onProbe?:()=>void;
  g1Revealed: boolean;
  setG1Revealed: (shown:boolean) => void;
}

/**
 * S1: Microstrip Patch Dimension Designer (Transmission-Line Model, §7.1, D1, G1).
 * Features:
 * - True-mm top view + 25 mm 1-yuan coin reference + dashed ΔL fringing halo
 * - Direct draggable length L handle in Analyze / G1 Guess mode
 * - Three common mistakes comparison bar (G-02)
 * - Model-layer badge + h/λ₀ > 0.05 validity alert + A1 ±1–2% accuracy band
 */
export function S1PatchDesigner({
  state,
  onChange,
  onProbe, g1Revealed, setG1Revealed,
}: S1PatchDesignerProps) {
  const [g1GuessL, setG1GuessL] = useState<number>(45.0);


  const design = designPatch(state.f0Ghz * 1e9, state.epsR, state.hMm);
  const analyzed = analyzePatch(state.manualWMm, state.manualLMm, state.epsR, state.hMm);
  const wrong = wrongLengthEstimates(state.f0Ghz * 1e9, state.epsR, state.hMm);

  const activeW = state.mode === 'design' ? design.WMm : state.manualWMm;
  const activeL = state.mode === 'design' ? design.LMm : state.manualLMm;
  const activeEpsEff = state.mode === 'design' ? design.epsEff : analyzed.epsEff;
  const activeDL = state.mode === 'design' ? design.dLMm : analyzed.dLMm;
  const activeF0Ghz = state.mode === 'design' ? state.f0Ghz : analyzed.f0Ghz;
  const activeHOverLam = state.mode === 'design' ? design.hOverLambda0 : analyzed.hOverLambda0;
  const activeModelValid = state.mode === 'design' ? design.modelValid : analyzed.modelValid;
  const activeWarning = state.mode === 'design' ? design.modelWarning : analyzed.modelWarning;

  // True-mm visual scale: fit patch and 25mm coin cleanly inside 360×220 canvas
  const maxSpanMm = Math.max(activeW + 12, activeL + 2 * activeDL + 38, 65);
  const pxPerMm = 210 / maxSpanMm;
  const patchWpx = activeW * pxPerMm;
  const patchLpx = activeL * pxPerMm;
  const dLpx = activeDL * pxPerMm;
  const coinRpx = 12.5 * pxPerMm; // 1 yuan coin diameter = 25 mm

  const cx = 148;
  const cy = 114;

  const drag=useRef<{start:number;axis:'L'|'W';scale:number;size:number}|null>(null);
  const handle=(axis:'L'|'W')=>{
    const length=axis==='L';
    return <g key={axis} style={{cursor:length?'ew-resize':'ns-resize',touchAction:'none'}}
      transform={'translate('+(cx+(length?patchLpx/2:0))+' '+(cy-(length?0:patchWpx/2))+')'}
      onPointerDown={e=>{
        const scale=(e.currentTarget.ownerSVGElement?.getBoundingClientRect().width??380)/380*pxPerMm;
        drag.current={axis,start:length?e.clientX:e.clientY,scale,size:length?activeL:activeW};
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e=>{
        const p=drag.current;
        if(!p||p.axis!==axis||!e.currentTarget.hasPointerCapture(e.pointerId))return;
        const raw=p.size+2*(length?e.clientX-p.start:p.start-e.clientY)/p.scale;
        const size=Math.max(2,Math.min(Math.max(length?70:80,p.size),Math.round(raw*20)/20));
        onChange({...state,mode:'analyze',manualLMm:length?size:activeL,manualWMm:length?activeW:size});
      }}
      onLostPointerCapture={()=>{drag.current=null}}>
      <circle r="13" fill="transparent"/><circle r="6" fill="var(--c-copper)" stroke="var(--c-sheet)" strokeWidth="1.5"/>
      <path d="M-3 0H3M-1 -2L-3 0L-1 2M1 -2L3 0L1 2" transform={length?'':'rotate(90)'} stroke="var(--c-sheet)" fill="none"/>
    </g>
  };
  const wavelength = state.mode==='design'?design.lambda0Mm:analyzed.lambda0Mm;
  const pathPhase = 360*(activeL+2*activeDL)*Math.sin(Math.PI/3)/wavelength;
  const selectSubstrate = (id: string) => {
    const sub = SUBSTRATES.find((s) => s.id === id);
    if (!sub) return;
    const d = designPatch(state.f0Ghz * 1e9, sub.epsR, sub.defaultHMm);
    onChange({
      ...state,
      substrateId: sub.id,
      epsR: sub.epsR,
      hMm: sub.defaultHMm,
      manualWMm: Number(d.WMm.toFixed(2)),
      manualLMm: Number(d.LMm.toFixed(2)),
    });
  };

  const bars = [
    { label: '自由空间 λ₀/2（忽略介质）', val: wrong.halfLambda0Mm, color: 'var(--c-approx)' },
    { label: 'c/(2f₀√ε_eff)（忘扣 2ΔL）', val: wrong.noFringeMm, color: 'var(--c-reactive)' },
    { label: 'λ₀/(2√εr)（用 εr 代替 ε_eff）', val: wrong.halfLambdaDMm, color: 'var(--c-phase)' },
    { label: '传输线模型估计 L', val: wrong.correctLMm, color: 'var(--c-geom)' },
  ];
  const maxBar = Math.max(...bars.map((b) => b.val), 1);

  return (
    <MathProse>
    <div className="sb wide" id="sb-S1">
      <div className="sb-head">
        <span className="sb-id">S1</span>
        <span className="sb-title">贴片尺寸设计器（毫米级真实比例）</span>
        <span className="sb-sub">W → ε_eff → ΔL → L</span>
        <span className="sp" />
        <span className="model-badge">模型层：传输线模型</span>
        {!activeModelValid && (
          <span className="model-badge warn">
            <AlertTriangle size={11} /> h/λ₀ = {activeHOverLam.toFixed(3)} &gt; 0.05
          </span>
        )}
        <div className="seg" role="group" aria-label="S1 模式切换">
          <button
            type="button"
            aria-pressed={state.mode === 'design'}
            onClick={() => onChange({ ...state, mode: 'design' })}
          >
            设计模式（f₀ → 尺寸）
          </button>
          <button
            type="button"
            aria-pressed={state.mode === 'analyze'}
            onClick={() =>
              onChange({
                ...state,
                mode: 'analyze',
                manualWMm: activeW,
                manualLMm: activeL,
              })
            }
          >
            分析模式（调 L/W → f₀）
          </button>
        </div>
        <button
          type="button"
          className="ibtn sm ghost"
          onClick={() => {
            const d0 = designPatch(2.45e9, 4.4, 1.6);
            onChange({
              f0Ghz: 2.45,
              substrateId: 'fr4',
              epsR: 4.4,
              hMm: 1.6,
              mode: 'design',
              manualWMm: Number(d0.WMm.toFixed(2)),
              manualLMm: Number(d0.LMm.toFixed(2)),
            });
          }}
        >
          <RotateCcw size={12} /> 默认 FR-4
        </button>
      </div>

      <div className="p7-bench">
        <div className="p7-tools">
          <b>固定材料和厚度</b>
          <button type="button" onClick={()=>onChange({...state,mode:'analyze',manualWMm:activeW,manualLMm:activeL+0.5})}>只加长 0.50 mm</button>
          <button type="button" onClick={()=>onChange({...state,mode:'analyze',manualWMm:activeW+0.5,manualLMm:activeL})}>只加宽 0.50 mm</button>
          <button type="button" onClick={()=>onChange({...state,mode:'design'})}>回到计算尺寸</button>
        </div>
        <p>目标 {state.f0Ghz.toFixed(5)} GHz　当前谐振 <b>{activeF0Ghz.toFixed(4)} GHz</b>　偏移 {((activeF0Ghz-state.f0Ghz)*1000).toFixed(1)} MHz</p>
        <small>先改长度，记录偏移。回到计算尺寸，再改同样的宽度。哪一个直接改变了驻波的路程？</small>
      </div>
      {/* Substrate quick presets */}
      <div className="ctrl" style={{ borderBottom: '1px solid var(--c-rule)', background: 'var(--c-sunk)' }}>
        <span style={{ fontSize: 12, color: 'var(--c-ink2)', fontWeight: 500 }}>基片库：</span>
        <div className="seg">
          {SUBSTRATES.map((sub) => (
            <button
              key={sub.id}
              type="button"
              aria-pressed={state.substrateId === sub.id}
              onClick={() => selectSubstrate(sub.id)}
            >
              {sub.shortName}
            </button>
          ))}
        </div>
        <span className="sp" />
        <span style={{ fontSize: 11, color: 'var(--c-ink3)' }}>{SUBSTRATE_DISCLAIMER}</span>
      </div>

      <div className="sb-body cols-2">
        <div className="sb-main" style={{ padding: 16, display: 'grid', gap: 14 }}>
          {/* True-mm top-view SVG with 1-yuan coin & ΔL fringing halo */}
          <svg
            viewBox="0 0 380 230"
            style={{
              width: '100%',
              height: 'auto',
              background: 'var(--c-sunk)',
              borderRadius: 6,
              border: '1px solid var(--c-rule)',
            }}
            role="img"
            aria-label={`贴片真实比例俯视图：L=${activeL.toFixed(2)} mm，W=${activeW.toFixed(2)} mm，旁边对照直径 25 mm 的 1 元硬币`}
          >
            {/* 10 mm background grid */}
            <defs>
              <pattern
                id="s1-mm-grid"
                width={Math.max(8, 10 * pxPerMm)}
                height={Math.max(8, 10 * pxPerMm)}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${Math.max(8, 10 * pxPerMm)} 0 L 0 0 0 ${Math.max(8, 10 * pxPerMm)}`}
                  fill="none"
                  stroke="var(--c-rule)"
                  strokeWidth={0.7}
                />
              </pattern>
            </defs>
            <rect x={0} y={0} width={380} height={230} fill="url(#s1-mm-grid)" />

            {/* Ground substrate outline */}
            <rect
              x={cx - patchLpx / 2 - dLpx - 18}
              y={cy - patchWpx / 2 - 18}
              width={patchLpx + 2 * dLpx + 36}
              height={patchWpx + 36}
              rx={3}
              fill="var(--c-medium-3)"
              fillOpacity={0.32}
              stroke="var(--c-rule2)"
              strokeDasharray="4 3"
            />

            {/* Dashed ΔL electrical extension halo */}
            <rect
              x={cx - patchLpx / 2 - dLpx}
              y={cy - patchWpx / 2}
              width={patchLpx + 2 * dLpx}
              height={patchWpx}
              fill="color-mix(in srgb, var(--c-efield) 10%, transparent)"
              stroke="var(--c-efield)"
              strokeWidth={1.3}
              strokeDasharray="4 2"
            />

            {/* Physical Copper Patch */}
            <rect
              x={cx - patchLpx / 2}
              y={cy - patchWpx / 2}
              width={patchLpx}
              height={patchWpx}
              fill="color-mix(in srgb, var(--c-geom) 24%, var(--c-panel))"
              stroke="var(--c-ink)"
              strokeWidth={1.6}
            />

            {/* Radiating edges highlight */}
            <line
              x1={cx - patchLpx / 2}
              y1={cy - patchWpx / 2}
              x2={cx - patchLpx / 2}
              y2={cy + patchWpx / 2}
              stroke="var(--c-hfield)"
              strokeWidth={3}
            />
            <line
              x1={cx + patchLpx / 2}
              y1={cy - patchWpx / 2}
              x2={cx + patchLpx / 2}
              y2={cy + patchWpx / 2}
              stroke="var(--c-hfield)"
              strokeWidth={3}
            />

            {/* Dimension callouts */}
            <text x={cx} y={cy - 4} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--c-ink)" fontFamily="var(--f-mono)">
              L = {activeL.toFixed(2)} mm
            </text>
            <text x={cx} y={cy + 13} textAnchor="middle" fontSize={11} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
              W = {activeW.toFixed(2)} mm
            </text>
            <text x={cx} y={cy + patchWpx / 2 + 14} textAnchor="middle" fontSize={10} fill="var(--c-efield)" fontFamily="var(--f-mono)">
              虚线外扩 ΔL = {activeDL.toFixed(3)} mm（每端）
            </text>

            {/* 1-Yuan Coin (25 mm diameter) real-scale reference */}
            <g transform="translate(316, 114)">
              <circle
                cx={0}
                cy={0}
                r={Math.min(54, Math.max(8, coinRpx))}
                fill="color-mix(in srgb, var(--c-ink) 8%, var(--c-panel))"
                stroke="var(--c-ink2)"
                strokeWidth={1.2}
                strokeDasharray="3 2"
              />
              <text x={0} y={-2} textAnchor="middle" fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-ui)">
                1元硬币
              </text>
              <text x={0} y={11} textAnchor="middle" fontSize={9.5} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                ⌀ 25 mm
              </text>
            </g>

            {handle('L')}{handle('W')}
            {/* Scale bar */}
            <g transform="translate(14, 212)">
              <line x1={0} y1={0} x2={10 * pxPerMm} y2={0} stroke="var(--c-ink)" strokeWidth={1.8} />
              <line x1={0} y1={-4} x2={0} y2={4} stroke="var(--c-ink)" strokeWidth={1.2} />
              <line x1={10 * pxPerMm} y1={-4} x2={10 * pxPerMm} y2={4} stroke="var(--c-ink)" strokeWidth={1.2} />
              <text x={10 * pxPerMm + 6} y={4} fontSize={10} fill="var(--c-ink2)" fontFamily="var(--f-mono)">
                10 mm
              </text>
            </g>
          </svg>

          <div className="p7-spot">
            拖动右边的圆点改 L，拖动上边的圆点改 W。也可在分析模式下用滑块微调。
            <p>跟随当前谐振点，在 60° 处两路相差 {pathPhase.toFixed(1)}°。相对正上方，功率密度为 <b>{(100*Math.cos(pathPhase*Math.PI/360)**2).toFixed(1)}%</b>。</p>
            <details><summary>只改 L，为什么这个比例几乎没变？</summary>
              这里始终跟随新的谐振频率。固定 W、介质和厚度时，有效长度与自由空间波长同步变化，比值不变。固定发射频率时还会有失谐，需看 S3 的反射曲线。
            </details>
            <button type="button" className="ibtn" onClick={onProbe}>带着当前尺寸回看双缝探针</button>
          </div>
          {/* G1 Interactive Guess-then-Reveal Bar */}
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 6,
              background: 'var(--c-sunk)',
              border: '1px solid var(--c-rule)',
              display: 'grid',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)' }}>
                G1　换回 2.45 GHz 的 FR-4 基准板，哪种估法会让铜片偏长？
              </span>
              <button
                type="button"
                className="ibtn sm pri"
                onClick={() => {
                  if (g1Revealed) { setG1Revealed(false); return; }
                  setG1Revealed(true);
                  onChange({ ...state, mode: 'analyze', f0Ghz: 2.45, substrateId: 'fr4', epsR: 4.4, hMm: 1.6, manualWMm: 37.23, manualLMm: g1GuessL });
                }}
              >
                <Eye size={12} /> {g1Revealed ? '换个长度' : '按这个长度试制并比较误差'}
              </button>
            </div>
            {!g1Revealed ? (
              <label className="sl" data-tok="geom">
                <span className="lb">
                  <span>试制长度 L</span>
                  <b className="num">{g1GuessL.toFixed(1)} mm</b>
                </span>
                <input
                  type="range"
                  min={15}
                  max={70}
                  step={0.5}
                  value={g1GuessL}
                  onChange={(e) => setG1GuessL(parseFloat(e.target.value))}
                />
              </label>
            ) : (
              <div style={{ display: 'grid', gap: 6 }}>
                <div style={{ fontSize: 12, color: 'var(--c-ink2)' }}>
                  选定的试制长度 <strong className="num">{g1GuessL.toFixed(1)} mm</strong>
                  　→　基准宽度 37.23 mm 下估计长度 <strong className="num c-geom">28.81 mm</strong>
                  <br />当前 W = {activeW.toFixed(2)} mm，L = {activeL.toFixed(2)} mm，预测谐振 <strong className="num">{activeF0Ghz.toFixed(4)} GHz</strong>。G1 请在分析模式下把基准板调到 2450 ± 10 MHz。
                </div>
              </div>
            )}
          </div>

          {/* Three common mistakes comparison bar (G-02) */}
          <div style={{ display: 'grid', gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink2)' }}>
              固定计算宽度，按三种估算长度试制。下行是谐振相对目标的频偏（{state.f0Ghz.toFixed(2)} GHz, εr={state.epsR.toFixed(2)}）
            </div>
            {bars.map((b) => (
              <div key={b.label} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.9fr) minmax(28px, 1fr) 72px', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--c-ink2)' }}>{b.label}</span>
                <div style={{ height: 10, background: 'var(--c-sunk)', borderRadius: 3, overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${(b.val / maxBar) * 100}%`,
                      height: '100%',
                      background: b.color,
                      borderRadius: 3,
                    }}
                  />
                </div>
                <span className="num" style={{ fontSize: 12, textAlign: 'right' }}>{b.val.toFixed(2)} mm
                  <br /><small>{Math.abs(b.val-design.LMm) < .00001 ? '参考' :
                    (1000 * (analyzePatch(design.WMm,b.val,state.epsR,state.hMm).f0Ghz-state.f0Ghz)).toFixed(1)+' MHz'}</small>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Controls & Step-by-Step Readouts */}
        <div className="sb-side">
          <div className="grp">
            <div className="grp-t">输入参数（毫米优先）</div>
            {state.mode === 'design' ? (
              <label className="sl" data-tok="phase">
                <span className="lb">
                  <span>目标谐振频率 f₀</span>
                  <b className="num">{state.f0Ghz.toFixed(2)} GHz</b>
                </span>
                <input
                  type="range"
                  min={0.9}
                  max={30}
                  step={0.05}
                  value={state.f0Ghz}
                  onChange={(e) => onChange({ ...state, f0Ghz: parseFloat(e.target.value) })}
                />
              </label>
            ) : (
              <>
                <label className="sl" data-tok="geom">
                  <span className="lb">
                    <span>物理长度 L（谐振边）</span>
                    <b className="num">{state.manualLMm.toFixed(2)} mm</b>
                  </span>
                  <input
                    type="range"
                    min={2}
                    max={Math.max(70,activeL,design.LMm)}
                    step={0.05}
                    value={state.manualLMm}
                    onChange={(e) => onChange({ ...state, manualLMm: parseFloat(e.target.value) })}
                  />
                </label>
                <label className="sl" data-tok="geom">
                  <span className="lb">
                    <span>物理宽度 W（辐射边长）</span>
                    <b className="num">{state.manualWMm.toFixed(2)} mm</b>
                  </span>
                  <input
                    type="range"
                    min={2}
                    max={Math.max(80,activeW,design.WMm)}
                    step={0.05}
                    value={state.manualWMm}
                    onChange={(e) => onChange({ ...state, manualWMm: parseFloat(e.target.value) })}
                  />
                </label>
              </>
            )}

            <label className="sl" data-tok="amp">
              <span className="lb">
                <span>相对介电常数 εr</span>
                <b className="num">{state.epsR.toFixed(2)}</b>
              </span>
              <input
                type="range"
                min={1.05}
                max={25}
                step={0.05}
                value={state.epsR}
                onChange={(e) =>
                  onChange({ ...state, substrateId: 'custom', epsR: parseFloat(e.target.value) })
                }
              />
            </label>

            <label className="sl" data-tok="geom">
              <span className="lb">
                <span>基片厚度 h</span>
                <b className="num">{state.hMm.toFixed(3)} mm</b>
              </span>
              <input
                type="range"
                min={0.1}
                max={6.0}
                step={0.05}
                value={state.hMm}
                onChange={(e) => onChange({ ...state, hMm: parseFloat(e.target.value) })}
              />
            </label>
          </div>

          <div className="grp">
            <div className="grp-t">按当前板形逐步计算</div>
            <div className="ro-list">
              <div className="ro">
                <span className="k">① 贴片宽度 W</span>
                <span className="v">{activeW.toFixed(3)}<small>mm</small></span>
                <span className="s">电尺寸 {(activeW / wavelength).toFixed(3)} λ₀</span>
              </div>
              <div className="ro">
                <span className="k">② 有效介电常数 ε_eff</span>
                <span className="v">{activeEpsEff.toFixed(4)}</span>
                <span className="s">介于空气 1 与基片 {state.epsR.toFixed(2)} 之间</span>
              </div>
              <div className="ro">
                <span className="k">③ 单端边缘延伸 ΔL</span>
                <span className="v">{activeDL.toFixed(4)}<small>mm</small></span>
                <span className="s">≈ {(activeDL / Math.max(state.hMm, 1e-6)).toFixed(2)} h</span>
              </div>
              <div className="ro">
                <span className="k">④ 物理长度 L</span>
                <span className="v c-geom">{activeL.toFixed(3)}<small>mm</small></span>
                <span className="s">
                  L / λ_d = {(activeL / (wavelength / Math.sqrt(activeEpsEff))).toFixed(3)} · 等效 L_e = {(activeL + 2 * activeDL).toFixed(2)} mm
                </span>
              </div>
              <div className="ro">
                <span className="k">预测谐振频率 f₀</span>
                <span className="v">{activeF0Ghz.toFixed(3)}<small>GHz</small></span>
                <span className="s">
                  若按 ±1.5% 估算频偏：[{(activeF0Ghz * 0.985).toFixed(3)}, {(activeF0Ghz * 1.015).toFixed(3)}] GHz
                </span>
              </div>
              <div className={`ro${!activeModelValid ? ' bad' : ''}`}>
                <span className="k">基片电厚度 h / λ₀</span>
                <span className="v">{activeHOverLam.toFixed(4)}</span>
                <span className="s">{activeModelValid ? '≤ 0.05，薄基片模型有效' : '超出 0.05 上限，须全波仿真'}</span>
              </div>
            </div>
          </div>

          {activeWarning && (
            <div style={{ padding: '8px 10px', borderRadius: 6, border: '1px solid var(--c-warn)', color: 'var(--c-warn)', fontSize: 12, lineHeight: '19px' }}>
              <AlertTriangle size={12} style={{ display: 'inline', verticalAlign: -2, marginRight: 4 }} />
              {activeWarning}
            </div>
          )}
        </div>
      </div>

      <KernelPeek
        modelName="传输线模型（Hammerstad 有效介电常数 + 边缘延伸近似）"
        validity="h / λ₀ ≲ 0.05 且 W / h > 1 的单层矩形微带贴片；谐振频率估算精度约 ±1%–2%。模型估算，打样前须全波仿真与实测调谐。"
        formulas={[
          'W = (c / 2f₀) √[2 / (εr + 1)]',
          'ε_eff = (εr+1)/2 + [(εr−1)/2] (1 + 12h/W)^(-1/2)',
          'ΔL = 0.412 h [(ε_eff+0.3)(W/h+0.264)] / [(ε_eff−0.258)(W/h+0.8)]',
          'L = c / (2 f₀ √ε_eff) − 2ΔL',
        ]}
        metrics={[
          { label: 'W', value: `${activeW.toFixed(3)} mm` },
          { label: 'L', value: `${activeL.toFixed(3)} mm` },
          { label: 'ε_eff', value: activeEpsEff.toFixed(4) },
          { label: 'ΔL', value: `${activeDL.toFixed(4)} mm` },
          { label: 'h / λ₀', value: activeHOverLam.toFixed(4) },
        ]}
      />
    </div>
      </MathProse>
  );
}
