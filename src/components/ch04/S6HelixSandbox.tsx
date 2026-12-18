import { useMemo, useState } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { analyzeHelix, helixAxialPattern, helixPsi, type HelixAnalysis, type HelixSense } from '../../kernel/wire/index.ts';
import { WireScene, type WireSegment3D } from './WireScene.tsx';
import { ModelValidityBadge } from './ModelValidityBadge.tsx';
import { LabExpand } from './LabExpand.tsx';

export interface S6State {
  cLambda: number;
  alphaDeg: number;
  turns: number;
  sense: HelixSense;
  showUnrolled: boolean;
}

interface S6HelixSandboxProps {
  state: S6State;
  onChange: (next: Partial<S6State>) => void;
  onJumpToLineage?: () => void;
}

const MODE_BANDS = [
  ['normal', '法向模', 'C/λ < 0.50'],
  ['transition', '过渡区', '0.50 ≤ C/λ < 0.75'],
  ['axial', '轴向模', '0.75 ≤ C/λ ≤ 1.33'],
  ['conical', '可能呈锥形', 'C/λ > 1.33'],
] as const;

const TURNS = [5, 10, 20] as const;
const axialDefault = { cLambda: 1, alphaDeg: 13, turns: 10 };
const compact = { cLambda: .2, alphaDeg: 5.71, turns: 8 };
const rad = Math.PI / 180;

// Model directivity at the probe, not just the on-axis peak. The axial cut is
// normalized at theta=0. At an exact null report zero, not an arbitrary floor.
export function probeHelix(analysis: HelixAnalysis, theta: number) {
  const { cLambda, alphaDeg, turns, axialLenLambda } = analysis.geometry;
  if (analysis.mode !== 'axial' && (analysis.mode !== 'normal' || axialLenLambda >= .5)) return null;
  const axial = analysis.mode === 'axial';
  const mag = axial
    ? helixAxialPattern(theta * rad, cLambda, alphaDeg, turns)
    : Math.abs(Math.sin(theta * rad));
  const dbi = mag > 1e-10 ? analysis.directivityModelDbi + 20 * Math.log10(mag) : null;
  const phase = axial ? helixPsi(theta * rad, cLambda, alphaDeg, turns) / rad : null;
  return { mag, dbi, phase };
}

function displayD(dbi: number | null) {
  return dbi === null ? '零点' : dbi.toFixed(2) + ' dBi';
}

function TurnComparison({ cLambda, alphaDeg, turns, theta }: Pick<S6State, 'cLambda'|'alphaDeg'|'turns'> & { theta:number }) {
  const cases = useMemo(() => TURNS.map(n => analyzeHelix({ cLambda, alphaDeg, turns:n })), [cLambda, alphaDeg]);
  const series = cases.map(a => ({ ...a, atAngle:probeHelix(a, theta)!.dbi }));
  const best = series.reduce((a,b) => (b.atAngle ?? -Infinity) > (a.atAngle ?? -Infinity) ? b : a);
  return <div className="hl-investigation">
    <div className="hl-heading">
      <strong>目标偏离轴线，圈数越多越好吗？</strong>
      <span>固定周长和升角，比较同一方向的读数</span>
    </div>
    <table className="hl-summary" aria-label="圈数、轴长与目标方向的方向性">
      <thead><tr><th>圈数</th><th>轴长 / λ</th><th>峰值 / dBi</th><th>半功率波束宽度</th><th>目标 {theta}° / dBi</th></tr></thead>
      <tbody>{series.map(a => <tr key={a.geometry.turns} className={a.geometry.turns === turns ? 'hl-selected' : undefined}>
        <th>{a.geometry.turns}</th>
        <td>{a.geometry.axialLenLambda.toFixed(2)}</td>
        <td>{a.directivityModelDbi.toFixed(2)}</td>
        <td>{a.hpbwModelDeg.toFixed(1)}°</td>
        <td>{a.atAngle === null ? '零点' : a === best ? <b>{a.atAngle.toFixed(2)}</b> : a.atAngle.toFixed(2)}</td>
      </tr>)}</tbody>
    </table>
    <div className="hl-feedback" role="status">{best.atAngle === null
      ? '这里是方向图的零点。把目标移回轴线附近，再比较三种圈数。'
      : <>同样的总辐射功率下，三副天线中 <b>{best.geometry.turns} 圈</b>在 {theta}° 方向最强。{theta === 0
        ? '把目标移到 20°，再选一次。'
        : '增加圈数使轴向主瓣变窄。把目标移回 0°，结果还一样吗？'}</>}</div>
  </div>;
}

export function S6HelixSandbox({ state, onChange, onJumpToLineage }: S6HelixSandboxProps) {
  const { cLambda, alphaDeg, turns, sense, showUnrolled } = state;
  const [animateTravel, setAnimateTravel] = useState(false);
  const [theta, setTheta] = useState(20);
  const analysis = useMemo(() => analyzeHelix({ cLambda, alphaDeg, turns, sense }), [cLambda, alphaDeg, turns, sense]);
  const { geometry: g, mode, kraus } = analysis;
  const axial = mode === 'axial';
  const probe = probeHelix(analysis, theta);
  const normalTooLong = mode === 'normal' && !probe;
  const reset = () => {
    setAnimateTravel(false);
    setTheta(20);
    onChange({ ...axialDefault, sense:'RHCP', showUnrolled:false });
  };

  // Build 3D helical wire geometry (z-axis vertical UP in WireScene)
  const helixSegments3D = useMemo<WireSegment3D[]>(() => {
    const pts: Array<[number, number, number]> = [];
    const totalHeight = Math.min(1.95, Math.max(.85, 1.1 * Math.sqrt(g.axialLenLambda)));
    const radVis = Math.max(.14, Math.min(.62, totalHeight * g.diameterLambda / (2 * g.axialLenLambda)));
    // WireScene swaps y and z for its vertical axis. Reverse the angle to preserve handedness.
    const sign = sense === 'RHCP' ? -1 : 1;
    const steps = Math.max(48, turns * 14);

    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const ang = sign * frac * turns * 2 * Math.PI;
      const z = -0.8 + frac * totalHeight;
      pts.push([radVis * Math.cos(ang), radVis * Math.sin(ang), z]);
    }

    return [
      {
        points: pts,
        radius: Math.min(0.02, .31 * totalHeight / turns),
        color: '#b8682f',
        feedAt: 'start',
        travelingWave:
          mode === 'axial'
            ? {
                phaseVelP: analysis.p,
                totalLenLambda: g.totalWireLenLambda,
              }
            : undefined,
      },
    ];
  }, [turns, g.axialLenLambda, g.diameterLambda, g.totalWireLenLambda, sense, mode, analysis.p]);

  // Polar pattern polygon (0 deg = +z axis pointing UP)
  const polarPoly = useMemo(() => {
    const R = 74;
    return analysis.patternCut
      .map((pt) => {
        const rad = (pt.thetaDeg * Math.PI) / 180;
        const r = pt.mag * R;
        return `${(r * Math.sin(rad)).toFixed(1)},${(-r * Math.cos(rad)).toFixed(1)}`;
      })
      .join(' ');
  }, [analysis.patternCut]);

  // Polarization ellipse radii (minor = major / AR).
  const ellipseRx = 40;
  const ellipseRy = ellipseRx / Math.max(1, analysis.arLinear);
  const pitchHeight = 118 * Math.tan(alphaDeg * Math.PI / 180);


  return <div className="sbx hl-lab" id="S6" data-no-math="true">
    <div className="sbx-h">
      <span className="tag">S6 · 旗舰</span>
      <strong>螺旋天线仿真实验</strong>
      <span style={{ flex:1 }} />
      <ModelValidityBadge modelValid={!!probe}
        label={axial ? '增强端射模型' : mode === 'normal' ? '小环与短振子' : '周长判据'}
        scopeNote="周长只用来初判模式。轴向模采用汉森–伍德亚德相速，方向性取全空间积分，过轴图仅显示前半空间。轴比和输入电阻取经验估算。法向模要求周长与总轴长都远小于波长。"
        invalidReason={normalTooLong ? '轴长已达半波长，小尺寸近似不可靠。' : '此区间没有可靠的简化模型，只显示结构尺寸。'}
        shapeLabel="实物与结构" jumpTitle="回到本节工程图谱" onJumpToLineage={onJumpToLineage}/>
      <LabExpand />
    </div>
    <div className="sbx-b">
      <div className="hl-tools" role="group" aria-label="螺旋天线预设">
        <button type="button" aria-pressed={cLambda===compact.cLambda && turns===compact.turns && alphaDeg===compact.alphaDeg}
          onClick={()=>{setAnimateTravel(false);onChange(compact)}}>法向模近圆极化</button>
        {TURNS.map(n => <button type="button" key={n} aria-pressed={cLambda===1 && alphaDeg===13 && n===turns}
          onClick={()=>onChange({...axialDefault,turns:n})}>轴向 N={n}</button>)}
        <button type="button" aria-pressed={showUnrolled} onClick={()=>onChange({showUnrolled:!showUnrolled})}>
          {showUnrolled ? '收起展开图' : '展开一圈'}</button>
        <button type="button" onClick={reset}><RotateCcw size={13}/> 重置</button>
      </div>
      <div className="hl-bands" aria-label="按周长初判模式">
        {MODE_BANDS.map(([id,title,range]) => <div key={id} aria-current={id===mode}>
          <b>{title}</b><span>{range}</span></div>)}
      </div>
      <div className="hl-stage">
        <div className="hl-block hl-wire">
          <div className="hl-heading"><b>绕线与馈电</b><span>总轴长 {g.axialLenLambda.toFixed(2)} λ</span></div>
          <WireScene segments={helixSegments3D} height={224}
            showGround={axial} groundY={-.82} cameraPos={[2.24,1.1,2.76]} cameraTarget={[0,.12,0]}
            animatePhase={animateTravel && axial} svgFallbackTitle="螺旋天线三维结构" />
          {showUnrolled && (
            <div
                style={{
                  background: 'var(--c-panel)',
                  border: '1px solid var(--c-rule)',
                  borderRadius: 8,
                  padding: '8px 12px',
                  display: 'flex', flexWrap: 'wrap', justifyContent: 'center',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <svg width={150} height={68} viewBox="0 0 150 68">
                  <polygon points={'14,56 132,56 132,' + (56 - pitchHeight)} fill="color-mix(in srgb, var(--c-geom) 14%, transparent)" stroke="var(--c-geom)" strokeWidth={1.8} />
                  <text x={72} y={66} textAnchor="middle" fontSize={9.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">C = {g.cLambda.toFixed(2)}λ</text>
                  <text x={136} y={58 - pitchHeight / 2} fontSize={9.5} fill="var(--c-ink2)" fontFamily="var(--f-mono)">S</text>
                  <text x={66} y={44 - pitchHeight * .67} textAnchor="middle" fontSize={9.5} fill="var(--c-geom)" fontFamily="var(--f-mono)">L₀={g.l0Lambda.toFixed(3)}λ</text>
                  <text x={34} y={10} fontSize={9} fill="var(--c-current)" fontFamily="var(--f-mono)">α={alphaDeg}°</text>
                </svg>
                <div style={{ fontSize: 13, color: 'var(--c-ink2)', lineHeight: '18px' }}>
                  <div>螺距 <b>S = {g.sLambda.toFixed(4)}λ</b></div>
                  <div>单圈长 <b>L₀ = {g.l0Lambda.toFixed(4)}λ</b></div>
                  <div>总轴长 <b>NS = {g.axialLenLambda.toFixed(3)}λ</b></div>
                </div>
              </div>
          )}
          <div className="hl-note">保留圈数和绕向，细长结构压缩显示。{axial && '三维图中的红点示意沿线行波。'}</div>
        </div>

        {probe ? <>
          <div className="hl-block">
            <div className="hl-heading"><b>过轴方向图</b><span>{axial ? '轴向最强' : '侧向最强'}</span></div>
            <svg className="hl-polar" viewBox="-110 -99 220 190" role="img" aria-label="归一化场幅与目标方向，向上为轴向">
              {[.33, Math.SQRT1_2, 1].map(f => <circle key={f} r={74*f} fill="none" stroke="var(--w-line)" strokeDasharray={f<1?'3 3':undefined}/>)}
              <path d="M-80 0H80 M0 -80V80 M-54 -54L54 54 M-54 54L54 -54" stroke="var(--w-line)" />
              <polygon points={polarPoly} stroke="var(--c-beam)" strokeWidth="1.8" fill="var(--c-beam)" fillOpacity=".14"/>
              <text y="-84">0° 轴向</text><text x="96" y="4">90°</text>
              <g transform={'rotate('+theta+')'}>
                <path d="M0 0V-79" stroke="var(--w-orange)" strokeWidth="1.7" strokeDasharray="4 2"/>
                <circle cy={-74*probe.mag} r="4" fill="var(--w-orange)" />
              </g>
            </svg>
            <label className="sl">
              <span className="lb">目标偏轴 {theta}° <b>{displayD(probe.dbi)}</b></span>
              <input aria-label="目标偏离螺旋轴的角度" type="range" min="0" max="90" step="1" value={theta} onChange={e=>setTheta(e.target.valueAsNumber)}/>
            </label>
            <div className="hl-note">曲线半径为相对场幅，橙点标出目标。{axial ? '仅画前半空间。' : '轴线上为零点。'}</div>
          </div>
          <div className="hl-block hl-pol">
            <div className="hl-heading"><b>{axial ? '轴上电场' : '侧向极化'}</b>
              <span>{axial ? (sense==='RHCP' ? '右旋 RHCP' : '左旋 LHCP') : '小尺寸近似'}</span></div>
            <svg className="hl-ellipse" viewBox="-56 -56 112 112" role="img" aria-label="电场端点轨迹">
              <path d="M-48 0H48 M0 -48V48" stroke="var(--w-line)"/>
              <ellipse rx={ellipseRx} ry={ellipseRy} fill="var(--w-orange)" fillOpacity=".08" stroke="var(--w-orange)" strokeWidth="1.7"/>
              {axial && <>
                <path d={'M0 '+(-ellipseRy-4)+'l'+(sense==='RHCP'?7:-7)+' 4 '+(sense==='RHCP'?-7:7)+' 4'}
                  stroke="var(--w-orange)" strokeWidth="2" fill="none"/>
                <g transform={'scale(1 '+1/analysis.arLinear+')'}>
                  <g className="hl-vector" style={{animationPlayState:animateTravel?'running':'paused',animationDirection:sense==='RHCP'?'normal':'reverse'}}>
                    <path d="M0 0H40" stroke="var(--w-blue)" strokeWidth="2"/>
                    <circle cx="40" r="3.2" fill="var(--w-blue)"/>
                  </g>
                </g>
              </>}
            </svg>
            <div>轴比 {analysis.arLinear.toFixed(3)}　<b>{analysis.arDb.toFixed(2)} dB</b></div>
            <div className="hl-note">{axial
              ? '沿 +z 传播方向看。换绕向，观察旋向与方向图各有什么变化。'
              : '侧向轴比越接近 0 dB，极化越接近圆。这里不标轴向旋向。'}</div>
            {axial && <button type="button" aria-pressed={animateTravel} onClick={()=>setAnimateTravel(v=>!v)}>
              {animateTravel ? <Pause size={14}/> : <Play size={14}/>}{animateTravel ? '暂停动画' : '播放行波与电场'}</button>}
          </div>
        </> : <div className="hl-block hl-invalid" role="status">
          <strong>{normalTooLong ? '周长虽小，整副天线已经很长。' : '单凭周长，无法可靠预测方向图。'}</strong>
          {normalTooLong ? '总轴长已达半波长，小环与短振子的近似在此失效。减小升角或圈数，再看侧向极化。'
            : '当前处于'+(mode==='transition' ? '过渡区，两种模式可能混合。' : '可能形成锥形波束的区域。')+'这里仅保留几何量，选一个轴向模预设可继续观察。'}
        </div>}
      </div>
      <div className="hl-controls">
        <label className="sl"><span className="lb">单圈周长 C <b>{cLambda.toFixed(2)} λ</b></span>
          <input type="range" aria-label="单圈周长" min="0.1" max="1.6" step="0.01" value={cLambda} onChange={e=>onChange({cLambda:e.target.valueAsNumber})}/></label>
        <label className="sl"><span className="lb">升角 {alphaDeg.toFixed(2)}° <b>螺距 {g.sLambda.toFixed(3)} λ</b></span>
          <input type="range" aria-label="螺旋升角" min="3" max="20" step="0.01" value={alphaDeg} onChange={e=>onChange({alphaDeg:e.target.valueAsNumber})}/></label>
        <label className="sl"><span className="lb">圈数 N <b>{turns} 圈</b></span>
          <input type="range" aria-label="圈数" min="3" max="30" step="1" value={turns} onChange={e=>onChange({turns:e.target.valueAsNumber})}/></label>
        <div className="hl-tools" role="group" aria-label="螺旋绕向">
          <button type="button" aria-pressed={sense==='RHCP'} onClick={()=>onChange({sense:'RHCP'})}>右手绕制</button>
          <button type="button" aria-pressed={sense==='LHCP'} onClick={()=>onChange({sense:'LHCP'})}>左手绕制</button>
        </div>
      </div>
      {axial && probe?.phase != null && <>
        <div className="hl-data">
          <div><span>峰值方向性 · 积分 / Kraus</span><b>{analysis.directivityModelDbi.toFixed(2)} / {kraus.directivityDbi.toFixed(2)} dBi</b></div>
          <div><span>半功率波束宽度 · 模型 / Kraus</span><b>{analysis.hpbwModelDeg.toFixed(1)}° / {kraus.hpbwDeg.toFixed(1)}°</b></div>
          <div><span>相速比 p</span><b>{analysis.p.toFixed(4)}</b></div>
          <div><span>输入电阻估算</span><b>约 {analysis.rinEstOhm.toFixed(0)} Ω</b></div>
        </div>
        <div className="hl-note">看向 {theta}°，下一圈电流滞后 {(360*g.l0Lambda/analysis.p).toFixed(1)}°，靠近目标补回 {Math.abs(360*g.sLambda*Math.cos(theta*rad)).toFixed(1)}°。扣掉一整周后仍滞后 <b>{Math.abs(360+probe.phase).toFixed(1)}°</b>。
          {alphaDeg<12 || alphaDeg>14 || turns<4 ? '已偏离常用设计条件，经验式只作趋势参考。' : '各组均按增强端射条件重新计算相速。'}</div>
        <TurnComparison cLambda={cLambda} alphaDeg={alphaDeg} turns={turns} theta={theta}/>
      </>}
      {probe && !axial && <div className="hl-feedback">
        周长和总轴长都远小于波长时，可把这副天线看成小环和短振子的组合。若保持当前螺距，近似圆极化要求周长约为 {analysis.normalModeCircularC.toFixed(3)} λ。试着只改升角，看椭圆怎样变扁。
      </div>}
    </div>
  </div>;
}
