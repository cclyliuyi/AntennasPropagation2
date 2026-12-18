import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { designLpda, solveLpdaCarrel, type LpdaDesign, type LpdaActiveRegionResult } from '../../kernel/wire/index.ts';
import { ModelValidityBadge } from './ModelValidityBadge.tsx';
import { WireScene, type WireSegment3D } from './WireScene.tsx';
import { useElementVisible } from '../../hooks/useElementVisible.ts';
import { LabExpand } from './LabExpand.tsx';

export interface S7State {
  tau: number;
  sigma: number;
  fMinMhz: number;
  fMaxMhz: number;
  scanFreqMhz: number;
}

interface S7LpdaScannerProps {
  state: S7State;
  onChange: (next: Partial<S7State>) => void;
  onJumpToLineage?: () => void;
}

export const LPDA_PRESETS = [
  { label: '经典 3:1', tau: .90, sigma: .16, fMinMhz: 100, fMaxMhz: 300, scanFreqMhz: 150 },
  { label: '紧凑型', tau: .82, sigma: .149, fMinMhz: 100, fMaxMhz: 300, scanFreqMhz: 150 },
  { label: '密集阵元', tau: .95, sigma: .18, fMinMhz: 100, fMaxMhz: 300, scanFreqMhz: 150 },
  { label: 'FM 88–108 MHz', tau: .90, sigma: .16, fMinMhz: 88, fMaxMhz: 108, scanFreqMhz: 98 },
] as const;

// The same integer-wavelength exclusion as the Chapter 4 thin-wire model.
function nearNode(result: LpdaActiveRegionResult) {
  return result.elements.some(e => e.lLambda > .9 && Math.abs(e.lLambda - Math.round(e.lLambda)) < .08);
}

const fmtFreq = (f:number) => Number(f.toFixed(1));
const fmtSwr = (v:number) => !Number.isFinite(v) || v > 99 ? '>99' : v.toFixed(2);

function hPattern(result: LpdaActiveRegionResult) {
  return result.hPlanePattern.map(p => {
    const a = p.angleDeg * Math.PI/180;
    return (74*p.mag*Math.cos(a)).toFixed(1)+','+(-74*p.mag*Math.sin(a)).toFixed(1);
  }).join(' ');
}

// Solve the exact same array at every probe. No interpolated currents or
// artificially shifted "active" patch. Preserve the input structure at both edges.
export function bandSamples(design: LpdaDesign) {
  return Array.from({ length:11 }, (_,i) => {
    const freqMhz = fmtFreq(design.fMinMhz + (design.fMaxMhz-design.fMinMhz)*i/10);
    const result = solveLpdaCarrel({ design, freqMhz });
    return { freqMhz, vswr:result.vswr, activeElementIndex:result.activeElementIndex, uncertain:nearNode(result) };
  });
}

function BandReadings({ design, freq, tune }: { design:LpdaDesign; freq:number; tune:(value:number)=>void }) {
  const samples = useMemo(() => bandSamples(design), [design]);
  const worst = samples.reduce((a,b)=>a.vswr>b.vswr?a:b);
  const frac = (freq - design.fMinMhz)/(design.fMaxMhz-design.fMinMhz);
  const limit = Math.min(8, Math.max(3, Math.ceil(worst.vswr)));
  const y = (v:number) => 93 - 72*(Math.min(v,limit)-1)/(limit-1);
  return <div className="hl-investigation">
    <div className="hl-heading"><strong>一个频点匹配，整段频带都匹配吗？</strong>
      <span>点选任一列，回看电流和方向图</span></div>
    <div className="hl-note">上排是 75 Ω 驻波比，下排是电流峰值所在的振子编号。橙色表示驻波比超过 2。{samples.some(p=>p.uncertain) && '星号表示有振子接近整波长，读数需复核。' }</div>
    <div className="hl-samples" role="group" aria-label="按频率取样，选择频点">
      <svg viewBox="0 0 1100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={'M50 '+y(2)+'h1000'} stroke="var(--w-orange)" opacity=".7" strokeDasharray="4 4"/>
        <path d={'M'+(50+frac*1000)+' 0V100'} stroke="var(--w-blue)" strokeWidth="2" opacity=".4"/>
        <polyline points={samples.map((p,i)=>(i*100+50)+','+y(p.vswr)).join(' ')}
          stroke="var(--w-blue)" fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
      </svg>
      {samples.map(({ freqMhz, vswr, activeElementIndex, uncertain }) =>
        <button key={freqMhz} type="button" aria-pressed={freqMhz===freq} onClick={()=>tune(freqMhz)}
          aria-label={'调到 '+freqMhz+' MHz，驻波比 '+fmtSwr(vswr)+'，电流峰值在第 '+activeElementIndex+' 根'}>
          <b style={{top:y(vswr)}} className={vswr>2?'hl-excess':undefined}>{fmtSwr(vswr)}{uncertain && '*'}</b>
          <span>{freqMhz} MHz</span><small>#{activeElementIndex}</small>
        </button>)}
    </div>
    <div className="hl-feedback">这 11 个频点中，<b>{worst.freqMhz} MHz</b> 的驻波比最高，{worst.vswr>2?'超过':'未超过'} 2。
      {worst.vswr>limit && '图中超出 '+limit+' 的点按上限截取，数值保留。'}
      抽样可能漏掉窄峰。移动频率滑杆，检查相邻频点。</div>
  </div>;
}

/**
 * S7: Log-Periodic Dipole Array (LPDA) Carrel Design Calculator & Active-Region Scanner (Spec §8 S7).
 * Reuses canonical `wire/mutual.ts` through `solveLpdaCarrel` (Iron Rule #4).
 */
export function S7LpdaScanner({ state, onChange, onJumpToLineage }: S7LpdaScannerProps) {
  const { tau, sigma, fMinMhz, fMaxMhz, scanFreqMhz } = state;
  const [viewMode, setViewMode] = useState<'active' | '3d'>('active');
  const [scanning, setScanning] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const visible = useElementVisible(stage);
  const [compare, setCompare] = useState(false);
  function apply(patch:Partial<S7State>) {
    setScanning(false);
    onChange(patch);
  }
  function load({tau,sigma,fMinMhz,fMaxMhz,scanFreqMhz}:S7State) {
    apply({tau,sigma,fMinMhz,fMaxMhz,scanFreqMhz});
  }

  const clampedScanFreq = Math.max(fMinMhz, Math.min(fMaxMhz, scanFreqMhz));

  // Draw and solve the same geometry. Explicitly flag a truncated design.
  const design = useMemo(
    () => designLpda({ tau, sigma, fMinMhz, fMaxMhz, maxElements: 32 }),
    [tau, sigma, fMinMhz, fMaxMhz],
  );
  const truncated = Math.ceil(design.nFloat) > design.nElements;
  const carrel = useMemo(
    () => solveLpdaCarrel({ design, freqMhz: clampedScanFreq }),
    [design, clampedScanFreq],
  );

  const classic = useMemo(() => {
    if (!compare || (tau===.9 && sigma===.16)) return null;
    return designLpda({tau:.9,sigma:.16,fMinMhz,fMaxMhz,maxElements:32});
  },[compare,tau,sigma,fMinMhz,fMaxMhz]);
  const reference = useMemo(()=>classic ? solveLpdaCarrel({design:classic,freqMhz:clampedScanFreq}) : null,
    [classic,clampedScanFreq]);
  const closeToNode = nearNode(carrel);
  const classicTruncated = classic && Math.ceil(classic.nFloat)>classic.nElements;

  // Auto-scan frequency from fMin to fMax
  useEffect(() => {
    if (!scanning) return;
    if (!visible) { setScanning(false); return; }
    let alive = true;
    let timer = 0;
    const t0 = performance.now();
    const tick = () => {
      if (!alive) return;
      const frac = ((performance.now() - t0) / 6000) % 1;
      const nextF = Math.round((fMinMhz + frac * (fMaxMhz - fMinMhz)) * 10) / 10;
      onChange({ scanFreqMhz: nextF });
      timer = window.setTimeout(tick, 90);
    };
    timer = window.setTimeout(tick, 90);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [scanning, visible, fMinMhz, fMaxMhz, onChange]);

  // 3D WireScene geometry
  const segments3D = useMemo<WireSegment3D[]>(() => {
    const boomLen = Math.max(0.1, design.boomLengthM);
    const maxL = Math.max(0.1, design.elements[0]?.lengthM ?? 1);
    const scale = 2.1 / Math.max(boomLen, maxL);
    const xMid = boomLen * 0.5;
    const segs: WireSegment3D[] = [
      {
        points: [
          [-xMid * scale, 0, 0],
          [xMid * scale, 0, 0],
        ],
        radius: 0.015,
        color: '#6e7682',
      },
    ];
    carrel.elements.forEach((el, i) => {
      const x = (el.xAlongBoomM - xMid) * scale;
      const halfL = (el.lengthM * 0.5) * scale;
      const isActive = el.iNorm >= 0.45;
      segs.push({
        points: [
          [x, 0, -halfL],
          [x, 0, halfL],
        ],
        radius: isActive ? 0.024 : 0.016,
        color: isActive ? '#d9483b' : '#2a3342',
        feedAt: i === carrel.elements.length - 1 ? 'center' : 'none',
      });
    });
    return segs;
  }, [design, carrel.elements]);


  return <div id="S7" className="sbx hl-lab" data-no-math="true">
    <div className="sbx-h">
      <span className="tag">S7 · 旗舰</span>
      <strong>对数周期振子阵设计与活动区扫描</strong>
      <span style={{ flex:1 }}/>
      <ModelValidityBadge modelValid={!truncated && !closeToNode}
        invalidReason={truncated ? "计算长度已截断，带边响应与完整设计可能不同。" : "有振子接近整波长，电流节点附近的读数需要复核。"}
        label="Carrel 导纳矩阵"
        scopeNote="从短端馈电，按正弦电流互耦、75 Ω 交叉馈线和长端短路支节计算。各杆的互耦和截断边缘会影响电流峰值。长杆接近整波长时，正弦电流模型在节点附近会失准。"
        shapeLabel="实物与结构" jumpTitle="回到本节工程图谱" onJumpToLineage={onJumpToLineage} />
      <LabExpand />
    </div>
    <div className="sbx-b">
      <div className="hl-tools" role="group" aria-label="对数周期阵预设">
        {LPDA_PRESETS.map(p=><button key={p.label} type="button"
          aria-pressed={p.tau===tau && p.sigma===sigma && p.fMinMhz===fMinMhz && p.fMaxMhz===fMaxMhz}
          onClick={()=>load(p)}>{p.label}</button>)}
        <button type="button" aria-pressed={compare} onClick={()=>setCompare(v=>!v)}>与经典几何对照</button>
        <button type="button" onClick={()=>{load(LPDA_PRESETS[0]);setCompare(false);setViewMode('active')}}>
          <RotateCcw size={13}/> 重置</button>
      </div>
      {truncated && <div className="hl-excess" role="status">
        设计需要 {Math.ceil(design.nFloat)} 根振子。当前只对最长的 {design.nElements} 根求解，主梁长度、方向图和表格均对应截断后的结构。缩小频率范围或降低 τ 可恢复完整计算。
      </div>}
      <div className="hl-stage" ref={stage}>
        <div className="hl-block hl-wire">
          <div className="hl-tools" role="group" aria-label="对数周期阵视图">
            <button type="button" aria-pressed={viewMode==='active'} onClick={()=>setViewMode('active')}>活动区电流分布</button>
            <button type="button" aria-pressed={viewMode==='3d'} onClick={()=>setViewMode('3d')}>3D 立体结构</button>
            <button type="button" aria-pressed={scanning} onClick={()=>setScanning(s=>!s)}>
              {scanning ? <Pause size={13}/> : <Play size={13}/>}{scanning?'停止扫频':'自动扫频'}</button>
          </div>
            {viewMode === 'active' ? (
              <svg className="hl-array" viewBox="0 0 440 232" role="img" aria-label="沿交叉馈线的振子与相对电流，短端在右">
                {(() => {
                  const boom = Math.max(1e-3, design.boomLengthM);
                  const maxL = Math.max(1e-3, design.elements[0]?.lengthM ?? 1);
                  const mapX = (xm: number) => 34 + (xm / boom) * 356;
                  const mapHalfH = (lm: number) => (lm / maxL) * 78;
                  const tipHalf = mapHalfH(design.elements[design.elements.length - 1].lengthM);

                  return (
                    <>
                      {/* Envelope triangle lines converging to virtual apex */}
                      <line x1={34} y1={104 - 78} x2={390} y2={104 - tipHalf} stroke="var(--c-rule2)" strokeDasharray="3 3" />
                      <line x1={34} y1={104 + 78} x2={390} y2={104 + tipHalf} stroke="var(--c-rule2)" strokeDasharray="3 3" />

                      {/* Crisscrossed twin-boom feeder */}
                      {[-1,1].map(sign=><polyline key={sign} fill="none" stroke="var(--w-muted)" strokeWidth="1.25"
                        points={carrel.elements.map(e=>mapX(e.xAlongBoomM)+','+(104+sign*(e.index%2 ? 3:-3))).join(' ')}/> )}
                      <text x={398} y={107} fontSize={12} fill="var(--c-beam)" fontFamily="var(--f-mono)" fontWeight={700}>馈电端</text>

                      {/* Elements colored & highlighted by normalized Carrel current |I_n| */}
                      {carrel.elements.map((el) => {
                        const sx = mapX(el.xAlongBoomM);
                        const hh = mapHalfH(el.lengthM);
                        const isPeak = el.index === carrel.activeElementIndex;
                        const isActive = el.iNorm >= 0.45;
                        const barH = el.iNorm * 28;
                        return (
                          <g key={el.index}>
                            {/* Active halo */}
                            {isActive && (
                              <rect
                                x={sx - 7}
                                y={104 - hh - 3}
                                width={14}
                                height={hh * 2 + 6}
                                rx={5}
                                fill="var(--c-current)"
                                opacity={0.12 + el.iNorm * 0.22}
                              />
                            )}
                            {/* Dipole rod */}
                            <line
                              x1={sx}
                              y1={104 - hh}
                              x2={sx}
                              y2={104 + hh}
                              stroke={isPeak ? 'var(--c-current)' : isActive ? 'var(--c-beam)' : 'var(--c-ink2)'}
                              strokeWidth={isPeak ? 4.5 : isActive ? 3.2 : 2}
                              strokeLinecap="round"
                            />
                            {/* Crisscross polarity dot */}
                            <circle
                              cx={sx}
                              cy={el.index % 2 === 0 ? 101 : 107}
                              r={2.2}
                              fill={isPeak ? 'var(--c-current)' : 'var(--c-ink)'}
                            />
                            {/* Bottom current amplitude bar */}
                            <rect
                              x={sx - 4}
                              y={212 - barH}
                              width={8}
                              height={Math.max(2, barH)}
                              rx={1.5}
                              fill={isPeak ? 'var(--c-current)' : isActive ? 'var(--c-beam)' : 'var(--c-rule2)'}
                            />
                            {isPeak && (
                              <text x={Math.max(62, Math.min(378, sx))} y={16} textAnchor="middle" fontSize={12} fill="var(--c-current)" fontFamily="var(--f-mono)" fontWeight={700}>
                                活动区 #{el.index} ({el.lLambda.toFixed(2)}λ)
                              </text>
                            )}
                          </g>
                        );
                      })}
                      <text x={2} y={211} fontSize={12} fill="var(--c-ink3)" fontFamily="var(--f-mono)">|I|</text>
                      <text x={34} y={228} fontSize={12} fill="var(--c-ink3)" fontFamily="var(--f-mono)">长端 (低频)</text>
                      <text x={390} y={228} textAnchor="end" fontSize={12} fill="var(--c-ink3)" fontFamily="var(--f-mono)">短端 (高频)</text>
                    </>
                  );
                })()}
              </svg>
            ) : (
              <WireScene
                segments={segments3D}
                height={224}
                cameraPos={[1.8, 1.4, 2.2]}
                svgFallbackTitle="对数周期阵三维结构"
              />
            )}


          <label className="sl"><span className="lb"><b>{clampedScanFreq.toFixed(1)} MHz</b>波长 {carrel.lambdaM.toFixed(2)} m</span>
            <input type="range" min={fMinMhz} max={fMaxMhz} step={.1} value={clampedScanFreq}
              aria-label="扫描频率" onChange={e=>apply({scanFreqMhz:e.target.valueAsNumber})}/>
          </label>
        </div>

        <div className="hl-block">
          <div className="hl-heading"><b>H 面方向图</b><span>0° 朝短端</span></div>
          <svg className="hl-polar" viewBox="-111 -91 222 182" role="img" aria-label="H 面归一化场幅方向图，短端朝右">
            {[.33, Math.SQRT1_2, 1].map(f => <circle key={f} r={74*f} fill="none" stroke="var(--w-line)" strokeDasharray={f<1?'3 3':undefined}/>)}
            <path d="M-80 0H80 M0 -80V80 M-54 -54L54 54 M-54 54L54 -54" stroke="var(--w-line)" />
            <polygon points={hPattern(carrel)} stroke="var(--c-beam)" fill="var(--c-beam)" strokeWidth="2" fillOpacity=".14"/>
            {reference && <polygon points={hPattern(reference)} fill="none" stroke="var(--w-orange)" strokeWidth="1.8" strokeDasharray="4 3"/>}
            <text x="96" y="4">短端</text><text x="-96" y="4">长端</text>
          </svg>
          <div>主瓣 {carrel.mainBeamAngleDeg===0 ? '指向短端' : Math.abs(carrel.mainBeamAngleDeg)===180 ? '指向长端' : '偏离短端 '+Math.abs(carrel.mainBeamAngleDeg)+'°'}</div>
          <div className="hl-note">半径为归一化场幅。{reference ? '虚线为经典几何。' : '前后比只比较两端。'}</div>
        </div>
        <div className="hl-stats">
          <div className="ro"><div className="k">主梁长 · 振子数</div>
            <div className="v num">{design.boomLengthM.toFixed(2)} m · {design.nElements} 根</div>
            {classic && <div className="hl-delta">经典 {classic.boomLengthM.toFixed(2)} m · {classic.nElements} 根</div>}</div>
          <div className="ro"><div className="k">电流峰值所在的振子</div>
            <div className="v num">第 {carrel.activeElementIndex} 根 · {carrel.activeCenterLLambda.toFixed(3)} λ</div></div>
          <div className="ro"><div className="k">前后比 F/B</div>
            <div className="v num">{carrel.fbDb.toFixed(1)} dB</div>
            {reference && <div className="hl-delta">经典 {reference.fbDb.toFixed(1)} dB</div>}</div>
          <div className="ro"><div className="k">输入阻抗</div>
            <div className="v num">{carrel.zin.re.toFixed(1)} {carrel.zin.im >= 0 ? '+' : '−'} j{Math.abs(carrel.zin.im).toFixed(1)} Ω</div></div>
          <div className="ro"><div className="k">驻波比 · 75 Ω</div>
            <div className="v num">{fmtSwr(carrel.vswr)}</div>
            {reference && <div className="hl-delta">经典 {fmtSwr(reference.vswr)}</div>}</div>
        </div>
      </div>
      <div className="hl-note">{viewMode==='active'
        ? '橙色标出电流峰值。下方柱高按本频点最大值归一。' : '红色标出活动区内的振子。'}
        以峰值的 45% 为活动区显示阈值。{compare && (classic
          ? '对照组按相同频带、同一频点，采用 τ = 0.90、σ = 0.16。'
          : '当前已是经典几何。试选紧凑型或密集阵元。')}
        {classicTruncated && <b className="hl-excess">经典对照超出求解上限，按最长的 32 根计算。</b>}
        {closeToNode && <b className="hl-excess">有振子接近整波长，模型在电流节点附近的读数可能失准。</b>}</div>
      <div className="hl-controls">
        <label className="sl"><span className="lb">比例因子 τ <b>{tau.toFixed(2)}</b></span>
          <input type="range" min={.76} max={.96} step={.01} value={tau}
            aria-label="比例因子" onChange={e=>apply({tau:e.target.valueAsNumber})}/></label>
        <label className="sl"><span className="lb">间隔因子 σ <b>{sigma.toFixed(3)}</b></span>
          <input type="range" min={.05} max={.22} step={.001} value={sigma}
            aria-label="间隔因子" onChange={e=>apply({sigma:e.target.valueAsNumber})}/></label>
        <label className="sl"><span className="lb">下限频率 <b>{fMinMhz} MHz</b></span>
          <input type="range" min={30} max={Math.min(fMaxMhz-15,Math.floor(fMaxMhz/1.05))} step={1} value={fMinMhz}
            aria-label="下限频率" onChange={e=>apply({fMinMhz:e.target.valueAsNumber,scanFreqMhz:Math.max(e.target.valueAsNumber,clampedScanFreq)})}/></label>
        <label className="sl"><span className="lb">上限频率 <b>{fMaxMhz} MHz</b></span>
          <input type="range" min={Math.max(fMinMhz+15,Math.ceil(fMinMhz*1.05))} max={1000} step={1} value={fMaxMhz}
            aria-label="上限频率" onChange={e=>apply({fMaxMhz:e.target.valueAsNumber,scanFreqMhz:Math.min(e.target.valueAsNumber,clampedScanFreq)})}/></label>
      </div>
      <div className="hl-data">
        <div><span>半顶角 α · 最长单元</span><b>{design.alphaDeg.toFixed(2)}° · {design.elements[0].lengthM.toFixed(2)} m</b></div>
        <div><span>频率比 B</span><b>{design.bandwidthB.toFixed(2)} : 1</b></div>
        <div><span>活动区带宽 · 结构带宽</span><b>{design.bar.toFixed(3)} · {design.bs.toFixed(3)}</b></div>
        <div><span>振子数 · 设计值 → 参与求解</span><b>{design.nFloat.toFixed(2)} → {design.nElements} 根</b></div>
      </div>
      <BandReadings design={design} freq={clampedScanFreq} tune={scanFreqMhz=>apply({scanFreqMhz})}/>
      <details className="hl-units">
        <summary>各单元尺寸与电流相量表（{carrel.elements.length} 根）</summary>
        <div className="hl-note">电流相位以馈电电流为 0°，各杆统一取向，从长端开始编号。</div>
        <div className="hl-scroll" tabIndex={0} role="region" aria-label="逐杆电流，可滚动">
          <table className="hl-summary">
            <thead><tr><th>编号</th><th>物理长 / m</th><th>位置 / m</th><th>电长度 / λ</th><th>相对电流幅度</th><th>相位</th></tr></thead>
            <tbody>{carrel.elements.map(el=><tr key={el.index} className={el.index===carrel.activeElementIndex?'hl-selected':undefined}>
              <td data-field="编号">{el.index}</td><td data-field="物理长 / m">{el.lengthM.toFixed(3)}</td><td data-field="位置 / m">{el.xAlongBoomM.toFixed(3)}</td>
              <td data-field="电长度 / λ">{el.lLambda.toFixed(3)}</td><td data-field="相对幅度">{(el.iNorm*100).toFixed(1)}%</td><td data-field="相位">{el.iPhaseDeg.toFixed(1)}°</td>
            </tr>)}</tbody>
          </table>
        </div>
      </details>
    </div>
  </div>;
}
