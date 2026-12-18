import { useMemo } from 'react';
import { traceDualReflector, DualReflectorType } from '../../kernel/index.ts';
import { MathProse } from '../RichText.tsx';

export interface S6DualState {
  type: DualReflectorType;
  fOverD: number;
  e: number;
  dsOverD: number;
  offsetClearance: number;
  showEquivParabola: boolean;
}

interface S6DualReflectorProps {
  state: S6DualState;
  onChange: (next: Partial<S6DualState>) => void;
}

const TOPO_LABELS: Record<DualReflectorType, { name: string; tag: string; desc: string }> = {
  prime: {
    name: '前馈抛物面',
    tag: '单镜基准',
    desc: '馈源吊装在焦点 F 处，长馈线损耗较大且溢漏射线朝向热地面（提高系统噪声温度）。',
  },
  cassegrain: {
    name: '卡塞格伦',
    tag: '双曲面副镜',
    desc: '凸双曲面副镜置于主焦点前，放大率 M=(e+1)/(e−1) 拉长等效焦距 Fₑ=MF，馈源紧贴主镜背后，溢漏射向冷天空。',
  },
  gregorian: {
    name: '格里高利',
    tag: '椭球面副镜',
    desc: '凹椭球面副镜置于主焦点之后，光线先经主焦点交叉再反射到主镜，同样具备拉长等效焦距与低噪声优势。',
  },
  offset: {
    name: '偏置抛物面',
    tag: '零遮挡 η_b=1',
    desc: '截取母抛物面单侧切片，馈源与支臂彻底移出辐射光路，无遮挡低副瓣且不易积雪；代价是不对称引入交叉极化。',
  },
};

export function S6DualReflector({ state, onChange }: S6DualReflectorProps) {
  const res = useMemo(
    () =>
      traceDualReflector(
        state.type,
        state.fOverD,
        state.e,
        state.dsOverD,
        state.offsetClearance,
        11,
      ),
    [state.type, state.fOverD, state.e, state.dsOverD, state.offsetClearance],
  );

  // Compute bounding box of all geometry for clean SVG framing
  const bounds = useMemo(() => {
    const zs: number[] = [0, res.F, res.zRefPlane, res.zFeed, res.zSubVertex];
    const xs: number[] = [-0.55, 0.55];
    for (const [z, x] of res.mainCurve) {
      zs.push(z);
      xs.push(x);
    }
    for (const [z, x] of res.subCurve) {
      zs.push(z);
      xs.push(x);
    }
    if (state.showEquivParabola && res.equivParabolaCurve.length > 0) {
      for (const [z, x] of res.equivParabolaCurve) {
        if (z <= res.zRefPlane + 0.55) {
          zs.push(z);
          xs.push(x);
        }
      }
    }
    const zMin = Math.min(...zs) - 0.08;
    const zMax = Math.max(...zs) + 0.14;
    const xMin = Math.min(...xs) - 0.12;
    const xMax = Math.max(...xs) + 0.12;
    return { zMin, zMax, xMin, xMax };
  }, [res, state.showEquivParabola]);

  const svgW = 680;
  const svgH = 310;
  const scale = Math.min(
    (svgW - 56) / Math.max(0.2, bounds.zMax - bounds.zMin),
    (svgH - 44) / Math.max(0.2, bounds.xMax - bounds.xMin),
  );
  const zMid = 0.5 * (bounds.zMin + bounds.zMax);
  const xMid = 0.5 * (bounds.xMin + bounds.xMax);
  const mapZ = (z: number) => svgW / 2 + (z - zMid) * scale;
  const mapX = (x: number) => svgH / 2 - (x - xMid) * scale;

  const toPath = (pts: [number, number][]) =>
    pts.map(([z, x], i) => `${i === 0 ? 'M' : 'L'}${mapZ(z).toFixed(1)},${mapX(x).toFixed(1)}`).join(' ');

  const meta = TOPO_LABELS[state.type];
  const ellipse = state.type === 'gregorian';
  const isDual = state.type === 'cassegrain' || state.type === 'gregorian';

  return (
    <MathProse>
    <div className="sb" id="sb-S6">
      <div className="sb-head">
        <span className="sb-id">S6</span>
        <span className="sb-title">馈源移到哪里，开口还有多少被挡住？</span>
        <button type="button" className="ibtn sm" onClick={()=>onChange({
          type:'prime', fOverD:.6, e:2, dsOverD:.14, offsetClearance:.12, showEquivParabola:true
        })}>恢复前馈</button>
        <span className="sp" />
        <div className="seg" role="group" aria-label="反射面构型" style={{flexWrap:'wrap'}}>
          {(Object.keys(TOPO_LABELS) as DualReflectorType[]).map((tp) => (
            <button
              key={tp}
              type="button"
              aria-pressed={state.type === tp} className={state.type === tp ? 'on' : ''}
              onClick={() => onChange({ type: tp })}
            >
              {TOPO_LABELS[tp].name}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {state.type === 'prime' && <div className="ap6-actions">
          <span>前馈对照，遮挡直径比取下方支撑尺寸的一半。</span>
          {[0.40,0.20].map(d=><button key={d} type="button" aria-pressed={state.dsOverD===d*2}
            onClick={()=>onChange({dsOverD:d*2})}>遮挡直径比 {d.toFixed(2)}</button>)}
        </div>}
        {/* Main Ray Tracing Canvas */}
        <div
          style={{
            border: '1px solid var(--c-rule)',
            borderRadius: 6,
            background: 'var(--c-paper)',
            padding: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 8 }}>
            <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--c-ink)' }}>
              {meta.name}（{meta.tag}）
            </span>
            <div className="row" style={{ gap: 10 }}>
              {isDual && (
                <label style={{ fontSize: 11.5, color: 'var(--c-ink2)', display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={state.showEquivParabola}
                    onChange={(e) => onChange({ showEquivParabola: e.target.checked })}
                  />
                  叠画等效抛物面 (Fₑ = {res.M.toFixed(2)}F)
                </label>
              )}
              <span className="num" style={{ fontSize: 11, color: 'var(--c-ok)' }}>
                光程极差 {res.maxPathSpread.toExponential(1)}F · 平行度 {res.maxOutAngleRad.toExponential(1)} rad
              </span>
            </div>
          </div>

          <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {/* Optical Axis */}
            <line x1={12} y1={mapX(0)} x2={svgW - 12} y2={mapX(0)} stroke="var(--c-rule2)" strokeDasharray="4 4" />

            {/* Equal-phase reference aperture plane */}
            <line
              x1={mapZ(res.zRefPlane)}
              y1={16}
              x2={mapZ(res.zRefPlane)}
              y2={svgH - 16}
              stroke="var(--c-phase)"
              strokeWidth={1.5}
              strokeDasharray="5 3"
            />
            <text
              x={mapZ(res.zRefPlane) - 4}
              y={26}
              textAnchor="end"
              fontSize="10"
              fontFamily="var(--f-ui)"
              fill="var(--c-phase)"
            >
              等相口面
            </text>

            {/* Equivalent Parabola (dashed) */}
            {isDual && state.showEquivParabola && res.equivParabolaCurve.length > 0 && (
              <path
                d={toPath(res.equivParabolaCurve)}
                fill="none"
                stroke="var(--c-geom)"
                strokeWidth={1.6}
                strokeDasharray="6 4"
                opacity={0.75}
              />
            )}

            {/* Exact 1-bounce or 2-bounce rays */}
            {res.rays.map((ray, idx) => (
              <polyline
                key={idx}
                points={ray.points.map(([z, x]) => `${mapZ(z).toFixed(1)},${mapX(x).toFixed(1)}`).join(' ')}
                fill="none"
                stroke="var(--c-beam)"
                strokeWidth={1.25}
                opacity={0.82}
              />
            ))}

            {/* Main Reflector */}
            <path d={toPath(res.mainCurve)} fill="none" stroke="var(--c-ink)" strokeWidth={3.2} strokeLinecap="round" />

            {/* Subreflector */}
            {res.subCurve.length > 0 && (
              <path d={toPath(res.subCurve)} fill="none" stroke="var(--c-warn)" strokeWidth={3} strokeLinecap="round" />
            )}

            {/* Primary Focus F_p */}
            <circle cx={mapZ(res.F)} cy={mapX(0)} r={3.5} fill="var(--c-geom)" />
            <text x={mapZ(res.F) + 6} y={mapX(0) - 6} fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-geom)">
              F_p
            </text>

            {/* Real Feed Phase Center */}
            <circle cx={mapZ(res.zFeed)} cy={mapX(0)} r={5} fill="var(--c-amp)" stroke="var(--c-paper)" strokeWidth={1.4} />
            <text
              x={mapZ(res.zFeed) + (isDual ? -6 : 7)}
              y={mapX(0) + 16}
              textAnchor={isDual ? 'end' : 'start'}
              fontSize="10.5"
              fontFamily="var(--f-mono)"
              fill="var(--c-amp)"
              fontWeight="600"
            >
              馈源
            </text>
          </svg>

          <p style={{ margin: '8px 0 0', fontSize: 12.5, lineHeight: '20px', color: 'var(--c-ink2)' }}>
            {meta.desc}
          </p>
        </div>

        {/* Readout Strip */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 8 }}>
          <div className="ro">
            <span className="k">{isDual ? ellipse ? '放大率 M = (1+e)/(1−e)' : '放大率 M = (e+1)/(e−1)' : '等效焦距与原焦距之比'}</span>
            <span className="v num">{res.M.toFixed(2)}×</span>
          </div>
          <div className="ro">
            <span className="k">等效焦径比 Fₑ/Dₐ</span>
            <span className="v num" style={{ color: 'var(--c-beam)' }}>
              {res.feOverD.toFixed(2)} (原 {state.fOverD.toFixed(2)})
            </span>
          </div>
          <div className="ro">
            <span className="k">有效遮挡比 d_s/Dₐ</span>
            <span className="v num" style={{ color: res.dsOverD === 0 ? 'var(--c-ok)' : 'var(--c-warn)' }}>
              {(res.dsOverD * 100).toFixed(1)}%
            </span>
          </div>
          <div className="ro">
            <span className="k">遮挡效率 η_b / 损失</span>
            <span className="v num">
              {(res.etaB * 100).toFixed(2)}% (−{res.blockLossDb.toFixed(2)} dB)
            </span>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="ctrl ctrl-grid" style={{ borderTop: '1px solid var(--c-rule)' }}>
        <label className="sl">
          <span className="lb">
            主镜焦径比 F/Dₐ <b className="num">{state.fOverD.toFixed(2)}</b>
          </span>
          <input
            type="range"
            min={0.2}
            max={1.2}
            step={0.01}
            value={state.fOverD}
            onChange={(e) => onChange({ fOverD: Number(e.target.value) })}
          />
        </label>

        {isDual && (
          <label className="sl">
            <span className="lb">
              {ellipse ? '椭圆偏心率的倒数 1/e' : '双曲线偏心率 e'} <b className="num">{state.e.toFixed(2)}</b>
            </span>
            <input
              type="range"
              min={1.25}
              max={4.5}
              step={0.05}
              value={state.e}
              aria-valuetext={ellipse ? `偏心率的倒数 ${state.e.toFixed(2)}，椭圆偏心率 ${(1/state.e).toFixed(3)}` : `双曲线偏心率 ${state.e.toFixed(2)}`}
              onChange={(e) => onChange({ e: Number(e.target.value) })}
            />
            <small>{ellipse ? '椭圆偏心率 e = ' + (1/state.e).toFixed(3) : '双曲线偏心率 e = ' + state.e.toFixed(2)}，放大率 M = {res.M.toFixed(2)}</small>
          </label>
        )}

        {state.type === 'offset' ? (
          <label className="sl">
            <span className="lb">
              偏置净空 h_c/Dₐ <b className="num">{state.offsetClearance.toFixed(2)}</b>
            </span>
            <input
              type="range"
              min={0.05}
              max={0.4}
              step={0.01}
              value={state.offsetClearance}
              onChange={(e) => onChange({ offsetClearance: Number(e.target.value) })}
            />
          </label>
        ) : (
          <label className="sl">
            <span className="lb">
              {state.type==='prime'?'馈源支撑相对尺寸（取一半作遮挡比）':'副镜遮挡直径比下限'} <b className="num">{(state.dsOverD * 100).toFixed(0)}%</b>
            </span>
            <input
              type="range"
              min={0}
              max={0.95}
              step={0.01}
              value={state.dsOverD}
              onChange={(e) => onChange({ dsOverD: Number(e.target.value) })}
            />
          </label>
        )}
      </div>
    </div>
      </MathProse>
  );
}
