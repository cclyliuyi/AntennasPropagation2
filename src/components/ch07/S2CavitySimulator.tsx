import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, AlertTriangle, Lock, Unlock } from 'lucide-react';
import {
  C0,
  cavityEz,
  cavityFootprint, cavityBroadside, cavityWallCurrents, type CavityWall,
  listCavityModes,
  cavityPatternCuts,
  patchDirectivity,
  patchEdgeResistance,
} from '../../kernel/index.ts';
import { KernelPeek } from '../KernelPeek.tsx';
import { useElementVisible } from '../../hooks/useElementVisible.ts';

export interface S2State {
  WMm: number;
  LMm: number;
  epsR: number;
  hMm: number;
  m: number;
  n: number;
  view: 'two_slots' | 'cavity';
  showAllWalls: boolean;
  squareLock: boolean;
  finiteGroundNote: boolean;
}

interface S2CavitySimulatorProps {
  theme?: 'light' | 'dark';
  state: S2State;
  onChange: (next: S2State) => void;
}


const allWalls = ['x0', 'xL', 'yPos', 'yNeg'] as const;
const allSet = new Set<CavityWall>(allWalls);
const pair = new Set<CavityWall>(['x0', 'xL']);
const names = { x0:'左端', xL:'右端', yPos:'上边', yNeg:'下边' };
const signed = (v:number) => (v === 0 ? '0' : (v > 0 ? '+' : '−') + Math.abs(v).toFixed(2));

/** S2 compares contributions with the standing wave held fixed. */
export const S2CavitySimulator = memo(function S2CavitySimulator({ state, onChange, theme }: S2CavitySimulatorProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [custom, setCustom] = useState<{ mode: S2State; walls: ReadonlySet<CavityWall> }>();
  const [step, setStep] = useState(0);
  const phaseRef = useRef(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgDataRef = useRef<ImageData | null>(null);
  const arrowGroupRefs = useRef<Array<SVGGElement | null>>([]);
  const isVisible = useElementVisible(rootRef, '0px');

  const effW = state.squareLock ? state.LMm : state.WMm;
  const effL = state.LMm;
  const { epsR, hMm, m, n } = state;
  const { LeMm, WeMm, square } = cavityFootprint(effW, effL, epsR, hMm);
  const allModes = useMemo(() => listCavityModes(effW, effL, epsR, hMm), [effW, effL, epsR, hMm]);
  const modeInfo = allModes.find(a => a.m === m && a.n === n)!;
  const f10 = allModes.find(a => a.label === 'TM10')!.fCorrGhz;
  const hOverLam = hMm * modeInfo.fCorrGhz * 1e6 / C0;

  // Keep the TM10 impedance reference at its own frequency when browsing other modes.
  const slotRes = useMemo(() => patchEdgeResistance(effW, effL, C0 / (f10 * 1e6)), [effW, effL, f10]);
  const dirRes = useMemo(() => patchDirectivity(effW, LeMm, f10 * 1e9), [effW, LeMm, f10]);

  const twoSlots = state.view === 'two_slots' || !state.showAllWalls;
  // External presets and reloading a board replace the state object, restoring its wall defaults.
  const selected = twoSlots ? pair : custom?.mode === state ? custom.walls : allSet;
  const change = (patch: Partial<S2State>) => {
    const next = { ...state, ...patch };
    if (patch.view || patch.m !== undefined || patch.n !== undefined) setCustom(undefined);
    else if (custom?.mode === state) setCustom({ ...custom, mode:next });
    onChange(next);
  };
  const toggle = (wall: CavityWall) => {
    const walls = new Set(selected);
    if (walls.has(wall)) walls.delete(wall);
    else walls.add(wall);
    setCustom({ mode:state, walls });
  };
  const sums = useMemo(() => cavityBroadside(cavityWallCurrents(m, n, WeMm, LeMm), WeMm), [m, n, WeMm, LeMm]);
  const broadside = sums.selected(selected);
  const fullBroadside = sums.selected(allSet).mag;
  const full = useMemo(() => cavityPatternCuts(m,n,effW,effL,epsR,hMm), [m,n,effW,effL,epsR,hMm]);
  const cuts = useMemo(() => selected.size === 4 ? full :
    cavityPatternCuts(m,n,effW,effL,epsR,hMm,selected,181,full.maxMag), [m,n,effW,effL,epsR,hMm,selected,full]);
  const nullAtZ = broadside.mag === 0;
  const showDiagonal = m*n > 0 || (selected.size < 4 && (!twoSlots || n > 0));
  const scale = Math.min(242/effL, 190/effW);
  const pw = effL*scale, ph = effW*scale, x0 = 190-pw/2, y0 = 146-ph/2;
  // Precompute static spatial standing-wave grid Ez(x, y) once per mode/geometry change
  const ezGrid = useMemo(() => {
    const cw = 126;
    const ch = 92;
    const grid = new Float32Array(cw * ch);
    for (let j = 0; j < ch; j++) {
      const yMm = 0.5 * effW - ((j + 0.5) / ch) * effW;
      const rowOff = j * cw;
      for (let i = 0; i < cw; i++) {
        const xMm = ((i + 0.5) / cw) * effL;
        grid[rowOff + i] = cavityEz(state.m, state.n, xMm, yMm, effL, effW);
      }
    }
    return grid;
  }, [state.m, state.n, effW, effL]);

  // In the top view +y points up. Both the canvas and the arrows use the
  // same coordinates, including the sign reversal between physical and SVG y.
  const baseWallArrows = useMemo(() =>
    cavityWallCurrents(m, n, effW, effL, 6).filter(s => selected.has(s.wall)).map(s => {
      const axis = s.wall === 'x0' || s.wall === 'xL' ? 'y' : 'x';
      const cx = 190 + s.xMm * scale + (axis === 'y' ? 11*Math.sign(s.xMm) : 0);
      const cy = 146 - s.yMm * scale - (axis === 'x' ? 11*Math.sign(s.yMm) : 0);
      return { cx, cy, axis, amp: axis === 'y' ? -s.my/2 : s.mx/2 };
    }), [m, n, effW, effL, scale, selected]);

  // Direct canvas + SVG transform animation loop (zero React re-renders & zero ImageData allocations per frame)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = canvas.width;
    const ch = canvas.height;
    let img = imgDataRef.current;
    if (!img || img.width !== cw || img.height !== ch) {
      img = ctx.createImageData(cw, ch);
      imgDataRef.current = img;
    }
    const data = img.data;
    const total = cw * ch;

    const [pR,pG,pB] = [80,151,199], [nR,nG,nB] = [222,147,87], [zR,zG,zB] = theme === 'dark' ? [28,44,57] : [255,252,247];
    const paint = (cosT: number) => {
      for (let k = 0; k < total; k++) {
        const v = ezGrid[k] * cosT;
        const a = v < 0 ? (-v > 1 ? 1 : -v) : (v > 1 ? 1 : v);
        const tR = v >= 0 ? pR : nR;
        const tG = v >= 0 ? pG : nG;
        const tB = v >= 0 ? pB : nB;
        const idx = k * 4;
        data[idx] = (zR + (tR - zR) * a + 0.5) | 0;
        data[idx + 1] = (zG + (tG - zG) * a + 0.5) | 0;
        data[idx + 2] = (zB + (tB - zB) * a + 0.5) | 0;
        data[idx + 3] = 255;
      }
      ctx.putImageData(img!, 0, 0);

      for (let i = 0; i < baseWallArrows.length; i++) {
        const gEl = arrowGroupRefs.current[i];
        if (!gEl) continue;
        const a = baseWallArrows[i];
        const scaled = a.amp * cosT;
        if (Math.abs(scaled) <= 0.08) {
          gEl.setAttribute('opacity', '0');
        } else {
          gEl.setAttribute('opacity', '1');
          const s = Math.max(-1, Math.min(1, scaled));
          const sx = a.axis === 'x' ? s : 1;
          const sy = a.axis === 'y' ? s : 1;
          gEl.setAttribute('transform', `translate(${a.cx},${a.cy}) scale(${sx.toFixed(3)},${sy.toFixed(3)})`);
        }
      }
    };

    paint(Math.cos(phaseRef.current));
    if (!playing || !isVisible) return;

    let raf = 0;
    let last = performance.now();
    let lastDraw = last;
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      phaseRef.current = (phaseRef.current + dt * 1.1) % (Math.PI * 2);
      if (now - lastDraw >= 33) {
        lastDraw = now;
        paint(Math.cos(phaseRef.current));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ezGrid, baseWallArrows, playing, isVisible, step, theme]);

  // Build SVG polar upper-hemisphere paths for E-plane & H-plane
  const peakRatio = full.maxMag > 1e-12 ? Math.max(1,cuts.maxMag/full.maxMag) : 1;
  const polarR = 90 / peakRatio;
  const polarCx = 150;
  const polarCy = 119;
  const buildPolarPath = (vals: number[]) =>
    vals
      .map((rNorm, i) => {
        const deg = cuts.anglesDeg[i];
        const rad = (deg * Math.PI) / 180;
        const r = Math.max(0, rNorm) * polarR;
        const x = polarCx + r * Math.sin(rad);
        const y = polarCy - r * Math.cos(rad);
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');

  const ePath = buildPolarPath(cuts.ePlaneLin);
  const hPath = buildPolarPath(cuts.hPlaneLin);

  const diagPath = buildPolarPath(cuts.diagonalLin);
  const modePairs: [number, number][] = [
    [1, 0],
    [0, 1],
    [1, 1],
    [2, 0],
    [0, 2],
    [2, 1],
    [1, 2],
    [2, 2],
  ];

  const maxFreq = Math.max(...allModes.map(md => md.fCorrGhz), modeInfo.fIdealGhz);
  const freqX = (f:number) => 12 + f / maxFreq * 276;
  const jumpPhase = (phase:number) => {
    setPlaying(false);
    phaseRef.current = phase;
    setStep(v => v + 1);
  };
  const halfPower = (angle:number|null) => angle === null ? '上半空间内未降至半功率' : angle.toFixed(1)+'°';
  const message = !selected.size ? '四边都未计入。先选一边，试着预判再加一边会怎样。'
    : twoSlots && (m !== 1 || n !== 0) ? '这里只保留左右两端。高次模或正交模的主辐射边可能已经改变，请切到四壁视图核对。'
    : twoSlots ? '这里只计入左右两端。切回四壁视图，看看上边和下边对正上方的贡献。'
    : m === 1 && n === 0 && selected.size === 3 && !selected.has('yPos') ? '上边两半的贡献正好相反。现在再取消左端，比较合场的读数。'
    : selected.size < 4 ? '只改变求和范围，贴片上的驻波保持原样。再勾选一边，观察合成场幅。'
    : m === 1 && n === 0 ? '依次取消上边和左端，观察合成场幅。哪一条边的贡献恰好为零？'
    : m === 2 && n === 0 ? '两端电场同号，外法向相反。去掉右端，原来的法向零点还在吗？'
    : m === 0 && n === 1 ? '换成沿 y 变化的半波，改由上下两边在正上方相加。'
    : '法向抵消时，偏离法线仍可有辐射。检查不同切面，再逐边核对。';

  return (
    <div className="sb wide cavity7" id="sb-S2" ref={rootRef} data-no-math="true">
      <div className="sb-head">
        <span className="sb-id">S2</span>
        <span className="sb-title">腔模电场与双辐射缝</span>
        <button type="button" className="ibtn sm" onClick={() => {
          change({ view: 'cavity', showAllWalls: true, m: 1, n: 0, squareLock: false });
          jumpPhase(0);
        }}>恢复主模</button>
        <span className="sp" />
        <div className="cv7-tools" role="group" aria-label="S2 物理视图切换">
          <button type="button" aria-pressed={twoSlots}
            onClick={() => change({ view:'two_slots', showAllWalls:false })}>双辐射缝视图</button>
          <button type="button" aria-pressed={!twoSlots}
            onClick={() => change({ view:'cavity', showAllWalls:true })}>腔模四壁视图</button>
        </div>
      </div>
      <div className="cv7-grid">
        <div>
          <div className="cv7-label">
            <b>俯视　TM<sub>{m}{n}</sub></b>
            <span>L {effL.toFixed(2)} × W {effW.toFixed(2)} mm</span>
          </div>
          <svg viewBox="0 0 380 296" className="cv7-patch" role="img" aria-label={'从正上方看，x 向右，y 向上。TM'+m+n+' 驻波及所选边的磁流。'}>
            <foreignObject x={x0} y={y0} width={pw} height={ph}>
              <canvas ref={canvasRef} width={126} height={92} style={{width:'100%',height:'100%',display:'block'}}/>
            </foreignObject>
            <rect x={x0} y={y0} width={pw} height={ph} fill="none" stroke="var(--c-ink)" strokeWidth="1.5"/>
            <path d="M25 40V13m-4 6 4-6 4 6M25 40H52m-6 -4 6 4-6 4" fill="none" stroke="currentColor" strokeWidth="1.6"/>
            <text x="12" y="22">y</text><text x="62" y="44">x</text>
              {/* Equivalent magnetic current double-line arrows (--c-hfield), scaled directly in rAF */}
              {baseWallArrows.map((a, idx) => {
                const half = Math.min(11, (a.axis === "y" ? ph : pw) / 14);
                const head = Math.min(5.5,half);
                if (a.axis === 'y') {
                  return (
                    <g
                      key={idx}
                      ref={(el) => {
                        arrowGroupRefs.current[idx] = el;
                      }}
                      transform={`translate(${a.cx},${a.cy}) scale(1,${Math.max(-1, Math.min(1, a.amp)).toFixed(3)})`}
                      opacity={1}
                    >
                      <line x1={-1.4} y1={-half} x2={-1.4} y2={half - head} stroke="var(--c-hfield)" strokeWidth={1.2} />
                      <line x1={1.4} y1={-half} x2={1.4} y2={half - head} stroke="var(--c-hfield)" strokeWidth={1.2} />
                      <polygon points={`0,${half} -3.8,${half - head} 3.8,${half - head}`} fill="var(--c-hfield)" />
                    </g>
                  );
                }
                return (
                  <g
                    key={idx}
                    ref={(el) => {
                      arrowGroupRefs.current[idx] = el;
                    }}
                    transform={`translate(${a.cx},${a.cy}) scale(${Math.max(-1, Math.min(1, a.amp)).toFixed(3)},1)`}
                    opacity={1}
                  >
                    <line x1={-half} y1={-1.4} x2={half - head} y2={-1.4} stroke="var(--c-hfield)" strokeWidth={1.2} />
                    <line x1={-half} y1={1.4} x2={half - head} y2={1.4} stroke="var(--c-hfield)" strokeWidth={1.2} />
                    <polygon points={`${half},0 ${half - head},-3.8 ${half - head},3.8`} fill="var(--c-hfield)" />
                  </g>
                );
              })}


            <text x="190" y={y0-24}>上边　y = +W/2</text>
            <text x="190" y={y0+ph+38}>下边　y = −W/2</text>
            <text transform={'translate('+(x0-31)+' 146) rotate(-90)'}>左端　x = 0</text>
            <text transform={'translate('+(x0+31+pw)+' 146) rotate(90)'}>右端　x = L</text>
          </svg>
          <div className="cv7-legend">
            <span><i style={{background:'#5097c7'}}/>+E<sub>z</sub></span>
            <span><i style={{background:theme === 'dark' ? '#1c2c39' : '#fffcf7'}}/>0</span>
            <span><i style={{background:'#de9357'}}/>−E<sub>z</sub></span>
            <span style={{color:'var(--c-hfield)'}}>⟹ 磁流 Mₛ</span>
          </div>
          <div className="cv7-tools">
            <button type="button" onClick={()=>setPlaying(v=>!v)}>
              {playing ? <><Pause size={14}/>暂停振荡</> : <><Play size={14}/>慢放振荡</>}
            </button>
            <button type="button" onClick={()=>jumpPhase(phaseRef.current + Math.PI)}>过半周期</button>
            <button type="button" onClick={()=>jumpPhase(0)}>回到正峰</button>
          </div>
          <div className="cv7-label">
            <b>计入正上方的场</b>
            {!twoSlots && <button type="button" onClick={()=>setCustom(undefined)}>全部四边</button>}
          </div>
          <div className="cv7-walls">
            {allWalls.map((wall, i) => <label key={wall}>
              <span><input type="checkbox" checked={selected.has(wall)} disabled={twoSlots}
                onChange={()=>toggle(wall)}/>{names[wall]}</span>
              <b>{i<2?'x':'y'}　{signed(sums.byWall[wall])}</b>
            </label>)}
          </div>
          <div className="cv7-note">
            {twoSlots ? '双缝视图只算左右两端。切回四壁视图可逐边勾选。' :
              '上边单独看，左半段 '+signed(sums.topLeft)+'，右半段 '+signed(sums.topRight)+'。'}
            按相量计，符号表示相对相位，未选中边的读数保留作对照。
          </div>
        </div>
        <div>
          <div className="cv7-label cv7-selector"><b>换一种驻波</b><span>各自的谐振频率 / GHz</span></div>
          {selected.size < 4 && !twoSlots && <div className="cv7-note cv7-mode-tip">换模式时，四边重新计入。</div>}
          <div className="cv7-modes">
            {modePairs.map(([mm,nn])=>{
              const md=allModes.find(a=>a.m===mm && a.n===nn)!;
              return <button key={md.label} type="button" aria-pressed={m===mm && n===nn}
                onClick={()=>change({m:mm,n:nn})}>
                <b>{md.label}</b>
                <span>{md.fCorrGhz.toFixed(3)}</span>
              </button>;
            })}
          </div>
          <div className="cv7-tune">
            <svg viewBox="0 0 300 28" role="img" aria-label="八个模式的修正频率刻度，当前模式与理想磁壁比较">
              <path d="M12 14H288" stroke="var(--c-rule2)" strokeWidth="1.5"/>
              {allModes.map(md => <line key={md.label} x1={freqX(md.fCorrGhz)} x2={freqX(md.fCorrGhz)}
                y1={md === modeInfo ? 2 : 8} y2="18" stroke={md === modeInfo ? 'var(--c-efield)' : 'var(--c-ink3)'}
                strokeWidth={md === modeInfo ? 3.5 : 1.3}/>)}
              <circle cx={freqX(modeInfo.fIdealGhz)} cy="21" r="4" fill="var(--c-hfield)"/>
            </svg>
            <span>修正 {modeInfo.fCorrGhz.toFixed(3)} GHz</span>
            <span>● 理想磁壁 {modeInfo.fIdealGhz.toFixed(3)} GHz</span>
          </div>
          {hOverLam>.05 && <div className="cv7-note"><AlertTriangle size={14}/> h/λ₀ = {hOverLam.toFixed(3)}，已超出薄基片近似范围。</div>}
          <div className="cv7-tools">
            <button type="button" aria-pressed={state.squareLock} onClick={()=>change({squareLock:!state.squareLock})}>
              {state.squareLock ? <Lock size={14}/> : <Unlock size={14}/>}锁定方形 W = L
            </button>
            <label><input type="checkbox" checked={state.finiteGroundNote}
              onChange={e=>change({finiteGroundNote:e.target.checked})}/>有限地板提示</label>
          </div>
          {square && <div className="cv7-note">方片两轴做相同的边缘修正，TM₁₀ 和 TM₀₁ 同频，极化正交。</div>}
          <div className="cv7-label">
            <b>上半空间场幅</b>
            <span>实线 xz　虚线 yz{showDiagonal && '　点线 45°'}</span>
          </div>
          <svg viewBox="0 0 300 141" className="cv7-polar" role="img"
            aria-label={'TM'+m+n+' 模上半空间方向图，正上方合成场幅 '+broadside.mag.toFixed(2)}>
            {[.5,1].map(r=><path key={r} d={'M'+(polarCx-r*polarR)+' '+polarCy+'a'+r*polarR+' '+r*polarR+' 0 0 1 '+2*r*polarR+' 0'}
              fill="none" stroke="var(--c-rule2)" strokeDasharray="3 3"/>)}
            <path d="M150 23V119M30 119H270" stroke="var(--c-rule2)"/>
            <text x="150" y="16">+z</text>
            <text x="26" y="136">−90°</text><text x="274" y="136">+90°</text>
            <path d={ePath} fill="var(--c-efield)" fillOpacity=".08" stroke="var(--c-efield)" strokeWidth="2.2"/>
            <path d={hPath} fill="none" stroke="var(--c-hfield)" strokeWidth="2.1" strokeDasharray="6 4"/>
            {showDiagonal && <path d={diagPath} fill="none" stroke="var(--cv7-blue)" strokeWidth="2.4" strokeDasharray="2 3"/>}
          </svg>
          <div className="cv7-note">外圈虚线取本模四壁全开时三个切面的最大采样场幅。切换模式会改变频率和参考值。</div>
          <div className="cv7-sum" aria-live="polite">
            <div>正上方合成场幅　<b>{broadside.mag.toFixed(2)}</b>
              {nullAtZ && (selected.size ? '　法向相消' : '　未选边')}</div>
            <span>x 分量 {signed(broadside.x)}　y 分量 {signed(broadside.y)}</span>
            <span>{fullBroadside > 1e-10
              ? '以四边全计的正上方强度为 100%，当前为 ' + Number((100*(broadside.mag/fullBroadside)**2).toFixed(1)) + '%'
              : '全计四边时正上方为零点，不能用它归一化。'}</span>
            <div className="cv7-note">令同板 TM₁₀ 左端场幅为 1，略去频率和距离因子。这里只比较各边的叠加。</div>
          </div>
          <div className="cv7-hint">{message}</div>
        </div>
      </div>
      <div className="cv7-foot">
        {state.finiteGroundNote && <div>地板有限时，边缘绕射可能引入后瓣、方向图波纹和谐振偏移。这里保留无限大地板的结果，实际尺寸需用全波仿真或实测核对。</div>}
        <b>同板 TM₁₀ 双缝参考　{f10.toFixed(3)} GHz</b>　切换模式或单独关掉一边时，以下读数保持不变。
        <div>方向性 {dirRes.directivityDbi.toFixed(2)} dBi　半功率宽度　E 面 {halfPower(dirRes.hpbwEDeg)}，H 面 {halfPower(dirRes.hpbwHDeg)}</div>
        <div>单缝电导 G₁ {slotRes.g1mS.toFixed(2)} mS　互电导 G₁₂ {slotRes.g12mS.toFixed(2)} mS　边缘电阻 <b>{slotRes.rEdgeOhm.toFixed(1)} Ω</b></div>
      </div>
      <KernelPeek
        modelName="四壁等效磁流与双缝解析模型"
        validity="薄基片、无限大地板。矩形腔模仅延长 L，方形腔模两轴对称延长。双缝端口参考沿用实际宽度 W。勾选边仅筛选积分项。"
        formulas={[
          'Ez = E₀ cos(mπx/L) cos[nπ(y+W/2)/W]',
          'Ms = −2 n̂ × ẑ Ez',
          'G₁ = (1/120π²) ∫ [sin(k₀W cosϑ/2)/cosϑ]² sin³ϑ dϑ',
          'R_edge = 1 / [2(G₁ + G₁₂)]',
        ]}
        metrics={[
          { label:'模式', value:modeInfo.label },
          { label:'积分边', value:[...selected].map(key=>names[key]).join('、')||'无' },
          { label:'正上方合成场幅', value:broadside.mag.toFixed(3) },
          { label:'f_corr / f_ideal', value:modeInfo.fCorrGhz.toFixed(3)+' / '+modeInfo.fIdealGhz.toFixed(3)+' GHz' },
          { label:'D (TM10)', value:dirRes.directivityDbi.toFixed(2)+' dBi' },
          { label:'R_edge (TM10)', value:slotRes.rEdgeOhm.toFixed(1)+' Ω' },
        ]}
      />
    </div>
  );
});
