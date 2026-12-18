import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  analyzeReflector,
  reflectorApertureField,
  reflectorApertureProduct,
  spillEfficiency,
  optimumFOverD,
  optimumNForFD,
} from '../../kernel/index.ts';
import { EfficiencyChain, EfficiencyRing } from './EfficiencyChain.tsx';
import { focusGeometry, reflectorFocusCut, traceMovingFeed } from './reflectorFocus.ts';
import './S4ReflectorBench.css';

export interface S4ReflectorState {
  fOverD: number;
  n: number;
  diameterM: number;
  freqGhz: number;
  /** Axial and transverse displacement of the feed phase centre, in wavelengths. */
  axialLambda?: number;
  lateralLambda?: number;
  rayCount: 7 | 15 | 31;
  showPathLengths: boolean;
  rightChartTab: 'fd-curve' | 'n-curve' | 'pattern';
}

interface S4ReflectorBenchProps {
  state: S4ReflectorState;
  onChange: (next: Partial<S4ReflectorState>) => void;
}

type FocusGeometry = ReturnType<typeof focusGeometry>;
type FocusCut = ReturnType<typeof reflectorFocusCut>;
const signed = (n: number, digits = 2) => (Math.abs(n) < .5 * 10 ** -digits ? 0 : n).toFixed(digits);
const angle = (a: number) => signed(a, Math.abs(a) < .1 && a !== 0 ? 4 : 2) + '°';
const formatDb = (fraction: number, offset = 0) => fraction > 0 ? signed(offset + 10 * Math.log10(fraction)) : '−∞';
const percent = (x: number) => x > 0 && x < 1e-4 ? '< 0.01%' : (100 * x).toFixed(2) + '%';
const measure = (x: number) => x === 0 || x >= .001 ? x.toFixed(x >= 100 ? 1 : x >= .01 ? 3 : 5) : x.toExponential(2);
const wrapped = (waves: number) => 360 * (waves - Math.floor(waves + .5));

// The colours show wrapped phase only. The table also gives the unwrapped path
// so that an extra wavelength can be distinguished from a shorter physical path.
function PhaseDisk({ g }: { g: FocusGeometry }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = ref.current?.getContext('2d');
    if (!context) return;
    const size = context.canvas.width;
    const pixels = context.createImageData(size, size);
    for (let j = 0; j < size; j++) {
      const x = .5 - (j + .5) / size;
      for (let i = 0; i < size; i++) {
        const y = (i + .5) / size - .5;
        const r2 = x * x + y * y;
        if (r2 > .25) continue;
        const phase = wrapped(-g.pathInWaves(x, y)) / 180;
        const t = Math.abs(phase);
        const index = 4 * (j * size + i);
        const shadow = r2 > 4 * g.f * g.f;
        pixels.data[index] = shadow ? 200 : 253 - t * (phase < 0 ? 221 : 57);
        pixels.data[index + 1] = shadow ? 201 : 242 - t * (phase < 0 ? 141 : 170);
        pixels.data[index + 2] = shadow ? 202 : 208 - t * (phase < 0 ? 24 : 184);
        pixels.data[index + 3] = 255;
      }
    }
    context.putImageData(pixels, 0, 0);
  }, [g]);
  const radius = Math.min(.5, 2 * g.f);
  return (
    <>
      <strong>口面相位</strong>
      <div className="s4-map">
        <canvas ref={ref} width="224" height="224" role="img"
          aria-label="相对于中心的相位。蓝色滞后，橙色超前，见下表的三处读数。" />
        {[.8, 0, -.8].map(x => <i key={x} style={{ top: (50 - x * radius * 100) + '%' }} />)}
      </div>
      <div className="s4-legend"><span>−180°</span><span>0°</span><span>180°</span></div>
      <div className="s4-samples">
        <span>测点</span><span>光程差</span><span>相位差</span>
        {[.8, 0, -.8].map((x, i) => {
          const path = g.pathInWaves(x * radius, 0);
          return (
            <Fragment key={x}>
              <span>{['上', '中心', '下'][i]}</span>
              <span>{signed(path, 3)} λ</span>
              <span>{signed(wrapped(-path), 1)}°</span>
            </Fragment>
          );
        })}
      </div>
      <div className="s4-note">上、下测点距中心均为受照半径的 80%。蓝色滞后，橙色超前。光程每多 1λ，相位绕回原处。{g.f < .25 && '灰圈在馈源照射范围外。'}</div>
    </>
  );
}

function BeamCut({ cut, reference, gain }: { cut: FocusCut; reference: FocusCut; gain: number }) {
  const mx = (a: number) => 183 + 141 * a / cut.maxAngleDeg;
  const my = (d: number) => 16 - Math.max(-40, d) * 3.6;
  const profile = (data: FocusCut) => data.points.map(({ angle: a, db }) =>
    mx(a).toFixed(2) + ',' + my(db).toFixed(2)).join(' ');
  const peak = Math.abs(cut.peakAngleDeg);
  return (
    <>
      <strong>主切面方向图</strong>
      <div className="s4-note">以对焦时的峰值为 0 dB，向上为正角。</div>
      <svg viewBox="0 0 346 195" role="img" aria-label="当前方向图和同一副反射面对焦时的对比">
        {[0, -10, -20, -30, -40].map(db => (
          <g key={db}>
            <line x1={42} x2={324} y1={my(db)} y2={my(db)} stroke="var(--c-rule)" />
            <text x={34} y={my(db) + 4} textAnchor="end" fill="currentColor">{db}</text>
          </g>
        ))}
        {[-1, -.5, 0, .5, 1].map(r => {
          const a = r * cut.maxAngleDeg;
          return <text key={r} x={mx(a)} y={182} textAnchor="middle" fill="currentColor">
            {signed(a, cut.maxAngleDeg < 1 ? 3 : 1)}°
          </text>;
        })}
        <line x1={mx(0)} x2={mx(0)} y1={6} y2={160} stroke="var(--s4-orange)" strokeDasharray="3 3" />
        <polyline points={profile(reference)} fill="none" stroke="var(--c-ink3)" strokeDasharray="4 3" strokeWidth="1.8" />
        <polyline points={profile(cut)} fill="none" stroke="var(--s4-blue)" strokeWidth="2.2" />
        <circle r="5" cx={mx(0)} cy={my(10 * Math.log10(cut.axisPower))} fill="var(--s4-orange)" />
        {(cut.symmetricSplit ? [-peak, peak] : [cut.peakAngleDeg]).map(a =>
          <circle key={a} r="6.8" cx={mx(a)} cy={my(10 * Math.log10(cut.peakPower))}
            stroke="var(--s4-blue)" fill="none" strokeWidth="2" />)}
      </svg>
      <div className="s4-samples">
        <span>┄ 对焦参考</span><span>0°</span><span>{gain.toFixed(2)} dBi</span>
        <b className="s4-target">● 目标</b><span>0°</span><b>{formatDb(cut.axisPower, gain)} dBi</b>
        <b className="s4-peak">○ 峰值</b>
        <span>{cut.symmetricSplit ? '±' + angle(peak) : angle(cut.peakAngleDeg)}</span>
        <b>{formatDb(cut.peakPower, gain)} dBi</b>
      </div>
      <div className="s4-note">
        {cut.symmetricSplit ? '轴对称，切面上出现一对等高峰。' :
          cut.hpbwDeg != null && cut.hpbwDeg > 0 ? '半功率波束宽度 ' + angle(cut.hpbwDeg) : '图中未覆盖两个半功率点。'}
        {cut.axisPower < .0001 && '目标读数低于图底。'}
      </div>
    </>
  );
}

export function S4ReflectorBench({ state, onChange }: S4ReflectorBenchProps) {
  const [ringEnabled, setRingEnabled] = useState<Record<string, boolean>>({
    spill: true,
    illum: true,
  });

  const metrics = useMemo(
    () =>
      analyzeReflector(
        state.fOverD,
        state.n,
        state.diameterM,
        state.freqGhz,
        state.rightChartTab === 'pattern',
      ),
    [state.fOverD, state.n, state.diameterM, state.freqGhz, state.rightChartTab],
  );

  const [panel, setPanel] = useState(0);
  const { fOverD, n, diameterM, freqGhz, axialLambda, lateralLambda } = state;
  const nominal = useMemo(() => ({ fOverD, n, diameterM, freqGhz }), [fOverD, n, diameterM, freqGhz]);
  const displaced = useMemo(() => ({ ...nominal, axialLambda, lateralLambda }), [nominal, axialLambda, lateralLambda]);
  const g = useMemo(() => focusGeometry(displaced), [displaced]);
  const reference = useMemo(() => reflectorFocusCut(nominal), [nominal]);
  const cut = useMemo(() => g.centered ? reference : reflectorFocusCut(displaced), [g, reference, displaced]);
  const rayTrace = useMemo(() => traceMovingFeed(displaced, state.rayCount), [displaced, state.rayCount]);

  const optN = useMemo(() => {
    const best = Math.max(.5, Math.min(18, optimumNForFD(state.fOverD).n));
    return { n: best, etaProduct: reflectorApertureProduct(best, state.fOverD) };
  }, [state.fOverD]);
  const optFD = useMemo(() => {
    const best = Math.max(.2, Math.min(1.2, optimumFOverD(state.n).fOverD));
    return { fOverD: best, etaProduct: reflectorApertureProduct(state.n, best) };
  }, [state.n]);

  // Parabola curve points in (z, x) normalized to Da = 1
  const parabolaPts = useMemo(() => {
    const pts: Array<[number, number]> = [];
    const F = rayTrace.F;
    for (let i = 0; i <= 60; i++) {
      const x = -0.5 + i / 60;
      pts.push([(x * x) / (4 * F), x]);
    }
    return pts;
  }, [rayTrace.F]);

  // Feed power lobe in (z, x), aimed parallel to the negative z axis.
  const feedLobePath = useMemo(() => {
    const F = rayTrace.F;
    const lobeR = Math.min(0.42, Math.max(0.16, F * 0.55));
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= 72; i++) {
      const alpha = -Math.PI / 2 + (Math.PI * i) / 72;
      const power = Math.pow(Math.max(0, Math.cos(alpha)), state.n);
      const r = lobeR * power;
      pts.push([g.feedZ - r * Math.cos(alpha), g.dx + r * Math.sin(alpha)]);
    }
    return pts;
  }, [g, rayTrace.F, state.n]);

  // Use the same scale for x and z and leave room to label the selected optical paths.
  const svgW = 424;
  const svgH = 314;
  const zWavefront = Math.max(rayTrace.F, rayTrace.zRim);
  const zMaxPhys = zWavefront + .1;
  const zMinPhys = -0.08;
  const zSpan = zMaxPhys - zMinPhys;
  const xSpan = 1.32;
  const scale = Math.min((svgW - 128) / zSpan, (svgH - 16) / xSpan);
  const mapZ = (z: number) => (svgW - 108 - zSpan * scale) / 2 + (z - zMinPhys) * scale;
  const mapX = (x: number) => svgH / 2 - x * scale;

  // Aperture field Ea(rho) curve (dB)
  const fieldPts = useMemo(() => {
    const pts: Array<{ rho: number; db: number }> = [];
    for (let i = 0; i <= 40; i++) {
      const rho = i / 40;
      const e = reflectorApertureField(rho, state.n, state.fOverD);
      pts.push({ rho, db: 20 * Math.log10(Math.max(1e-4, e)) });
    }
    return pts;
  }, [state.n, state.fOverD]);

  // Right-bottom curve: either eta vs F/D (at current n) or eta vs n (at current F/D)
  const tradeCurve = useMemo(() => {
    const pts: Array<{ x: number; es: number; et: number; prod: number }> = [];
    if (state.rightChartTab === 'fd-curve') {
      for (let i = 0; i <= 50; i++) {
        const fd = 0.2 + (1.0 * i) / 50;
        const es = spillEfficiency(state.n, fd);
        const prod = reflectorApertureProduct(state.n, fd);
        pts.push({ x: fd, es, et: es > 1e-9 ? prod / es : 0, prod });
      }
    } else if (state.rightChartTab === 'n-curve') {
      for (let i = 0; i <= 50; i++) {
        const nv = 0.5 + (17.5 * i) / 50;
        const es = spillEfficiency(nv, state.fOverD);
        const prod = reflectorApertureProduct(nv, state.fOverD);
        pts.push({ x: nv, es, et: es > 1e-9 ? prod / es : 0, prod });
      }
    }
    return pts;
  }, [state.rightChartTab, state.n, state.fOverD]);

  const edgeDark = metrics.theta0Deg >= 90;
  const rings: EfficiencyRing[] = [
    {
      id: 'spill',
      label: '溢漏效率',
      symbol: 'η_s',
      eta: metrics.etaS,
      color: 'var(--c-warn)',
      enabled: ringEnabled.spill,
      note: `有 ${((1 - metrics.etaS) * 100).toFixed(1)}% 能量越过反射面边缘产生溢漏`,
    },
    {
      id: 'illum',
      label: '照射效率',
      symbol: 'η_t',
      eta: metrics.etaT,
      color: 'var(--c-amp)',
      enabled: ringEnabled.illum,
      note: edgeDark ? '镜缘未受照明' : `边缘总照射 ${metrics.edgeTaperDb.toFixed(1)} dB`,
    },
  ];

  // Small plot helper
  const smW = 360;
  const smH = 148;
  const pL = 36;
  const pR = 12;
  const pT = 12;
  const pB = 24;
  const pw = smW - pL - pR;
  const ph = smH - pT - pB;

  const physicalArea = Math.PI * state.diameterM ** 2 / 4;
  const focusedArea = physicalArea * metrics.etaProduct;
  const effectiveArea = focusedArea * cut.axisPower;
  const shift = (ax: number, lat: number) => {
    const clamp = (x: number) => Number(Math.max(-g.limit, Math.min(g.limit, x)).toFixed(2));
    onChange({ axialLambda: clamp(ax), lateralLambda: clamp(lat) });
  };
  const resize = (change: Partial<S4ReflectorState>) => {
    const next = focusGeometry({ ...state, ...change });
    onChange({ ...change, axialLambda: next.ax, lateralLambda: next.lat });
  };
  const captured = rayTrace.rays.filter(ray => ray.captured);
  const selected = [captured[0], captured[Math.floor(captured.length / 2)], captured[captured.length - 1]];
  const origin = useRef<{ x: number; y: number; ax: number; lat: number } | null>(null);

  return (
    <div className="sb s4-dish" id="sb-S4" data-no-math="true">
      <div className="sb-head">
        <span className="sb-id">S4</span>
        <span className="sb-title">移动馈源，信号变弱还是波束偏转？</span>
        <span className="sp" />
        <span className="num">{state.diameterM} m · {state.freqGhz} GHz · D = {g.electricalD.toFixed(1)} λ</span>
      </div>
      <div className="s4-main">
        <div className="s4-row">
          <span>目标固定在正前方。每次选一种移动方式，另一个方向归零。</span>
          <div className="s4-buttons">
            <button type="button" aria-pressed={g.centered} onClick={() => shift(0, 0)}>回到焦点</button>
            <button type="button" aria-pressed={g.ax === g.limit && !g.lat}
              onClick={() => shift(g.limit, 0)}>沿轴移出 {g.limit}λ</button>
            <button type="button" aria-pressed={!g.ax && g.lat === Math.min(.5, g.limit)}
              onClick={() => shift(0, Math.min(.5, g.limit))}>向上移 {Math.min(.5, g.limit)}λ</button>
          </div>
        </div>
        <div className="s4-shift">
          {(['轴向', '横向'] as const).map((name, i) => {
            const value = i ? g.lat : g.ax;
            return <label key={name}>
              <span>{name}位移 <small>{i ? '向上为正' : '远离主镜为正'}</small>
                <b>{value.toFixed(2)} λ · {(value * g.lambdaM * 1000).toFixed(1)} mm</b></span>
              <input aria-label={name + '位移（波长）'} type="range" min={-g.limit} max={g.limit} step={.01}
                value={value} onChange={e => i ? shift(g.ax, Number(e.target.value)) : shift(Number(e.target.value), g.lat)} />
            </label>;
          })}
        </div>
        <div className="s4-buttons s4-mobile">
          {['光线', '相位', '方向图'].map((name, i) =>
            <button type="button" key={name} aria-pressed={panel === i} onClick={() => setPanel(i)}>{name}</button>)}
        </div>
        <div className="s4-panels" data-panel={panel}>
          <div>
            <div className="s4-row">
              <strong>反射光线</strong>
              <div className="s4-buttons">
                {([7, 15, 31] as const).map(rc =>
                  <button key={rc} type="button" aria-pressed={state.rayCount === rc} onClick={() => onChange({ rayCount: rc })}>
                    {rc} 条
                  </button>)}
              </div>
            </div>
            <svg viewBox={'0 0 ' + svgW + ' ' + svgH} role="img" aria-label="可拖动馈源的抛物面剖面，向右为轴向，虚线为光程参考面">
              <path d={'M10 ' + mapX(0) + ' H' + (svgW - 10)} stroke="var(--c-ink3)" strokeDasharray="4 5" />
              <line x1={mapZ(zWavefront)} y1={mapX(.56)} x2={mapZ(zWavefront)} y2={mapX(-.56)}
                stroke="var(--c-phase)" strokeWidth="1.6" strokeDasharray="5 3" />
              <text x={mapZ(zWavefront)} y={mapX(.57) - 5} textAnchor="middle" fill="var(--c-phase)">{g.f >= .25 ? '焦平面' : '参考面'}</text>
              <polygon points={feedLobePath.map(([z, x]) => mapZ(z) + ',' + mapX(x)).join(' ')}
                fill="var(--c-amp)" fillOpacity=".13" strokeWidth="1.6" stroke="var(--c-amp)" />
              {rayTrace.rays.map((ray, i) => {
                const [hz, hx] = ray.hitPt;
                const [dz, dx] = ray.outDir ?? [0, 0];
                const after = dz > 0 ? (zWavefront - hz) / dz : 0;
                const endX = mapX(hx + after * dx);
                const length = (Math.hypot(hz - g.feedZ, hx - g.dx) + after) * g.electricalD;
                const amp = Math.pow(Math.cos(ray.angleDeg * Math.PI / 180), state.n);
                return <g key={i}>
                  <line x1={mapZ(g.feedZ)} y1={mapX(g.dx)} x2={mapZ(hz)} y2={mapX(hx)}
                    stroke={ray.captured ? 'var(--s4-blue)' : 'var(--s4-orange)'}
                    strokeDasharray={ray.captured ? undefined : '5 5'} strokeWidth="1.7" opacity={.35 + .6 * amp} />
                  {after > 0 && <>
                    <line x1={mapZ(hz)} y1={mapX(hx)} x2={mapZ(zWavefront)} y2={endX}
                      stroke="var(--s4-blue)" strokeWidth="2" opacity={.35 + .6 * amp} />
                    <circle cx={mapZ(zWavefront)} cy={endX} r={3} fill="var(--s4-blue)" />
                  </>}
                  <title>{after > 0 ? '到参考面的光程 ' + length.toFixed(4) + ' λ' : '越过镜缘'}</title>
                </g>;
              })}
              <polyline points={parabolaPts.map(([z, x]) => mapZ(z) + ',' + mapX(x)).join(' ')}
                fill="none" stroke="var(--c-ink)" strokeWidth="6" strokeLinecap="round" />
              {state.showPathLengths && selected.map((ray, i) => {
                if (!ray?.outDir || ray.outDir[0] <= 0) return null;
                const [hz, hx] = ray.hitPt;
                const after = (zWavefront - hz) / ray.outDir[0];
                const length = (Math.hypot(hz - g.feedZ, hx - g.dx) + after) * g.electricalD;
                return <text key={i} x={mapZ(zWavefront) + 31}
                  y={Math.min(svgH - 8, Math.max(18, mapX(hx + after * ray.outDir[1]) + 5))}
                  fill="currentColor" stroke="var(--c-paper)" strokeWidth="4" paintOrder="stroke">
                  {g.centered ? (length / (g.electricalD * g.f)).toFixed(4) + ' F' : length.toFixed(2) + 'λ'}
                </text>;
              })}
              <circle cx={mapZ(rayTrace.F)} cy={mapX(0)} r="10" fill="none" stroke="var(--c-ink)" strokeWidth="2" />
              <text x={mapZ(rayTrace.F)} y={mapX(0) - 17} textAnchor="middle"
                fill="currentColor" stroke="var(--c-paper)" strokeWidth="4" paintOrder="stroke">焦点</text>
              <circle cx={mapZ(g.feedZ)} cy={mapX(g.dx)} r="7" fill="var(--s4-orange)" />
              <circle cx={mapZ(g.feedZ)} cy={mapX(g.dx)} r="25" fill="transparent"
                style={{ touchAction: 'none', cursor: 'move' }}
                onPointerDown={e => {
                  origin.current = { x: e.clientX, y: e.clientY, ax: g.ax, lat: g.lat };
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={e => {
                  const start = origin.current;
                  if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
                  // Fine drag: retain a usable grip even when a wavelength is subpixel.
                  const px = Math.max(36, (e.currentTarget.getScreenCTM()?.a ?? 1) * scale / g.electricalD);
                  shift(start.ax + (e.clientX - start.x) / px, start.lat - (e.clientY - start.y) / px);
                }}
                onLostPointerCapture={() => { origin.current = null; }}>
                <title>拖动橙点微调馈源位置</title>
              </circle>
            </svg>
            <div className="s4-row">
              <span><b className="s4-target">●</b> 拖动馈源微调</span>
              <label><input type="checkbox" checked={state.showPathLengths}
                onChange={e => onChange({ showPathLengths: e.target.checked })} /> 标光程</label>
            </div>
            <div className="s4-note">
              蓝线被截获，橙色虚线越过镜缘。
              {g.centered ? <>等光程误差 {rayTrace.maxPathError.toExponential(1)} F，平行度误差 {rayTrace.maxAngleErrorRad.toExponential(1)} rad。</>
                : <>出射光线最大偏角 {angle(rayTrace.maxAngleErrorRad * 180 / Math.PI)}。</>}
            </div>
          </div>
          <div><PhaseDisk g={g} /></div>
          <div><BeamCut cut={cut} reference={reference} gain={metrics.gainIdealDbi} /></div>
        </div>
        <div className="s4-result">
          <div><span>主镜投影面积</span><b>{measure(physicalArea)} m²</b></div>
          <div><span>正前方调焦效率</span><b>{percent(cut.axisPower)}</b></div>
          <div><span>正前方有效面积</span><b>{measure(effectiveArea)} m²</b></div>
          <div><span>可用接收功率</span><b>{measure(effectiveArea)} μW</b></div>
        </div>
        <div className="s4-guide">
          {g.centered ? '三处相位相同，波束峰值正对目标。试着把馈源向上移，找一找峰值。'
            : cut.symmetricSplit ? '此时切面上有两个对称峰。把馈源移回焦点，观察它们如何合拢。'
              : g.lat === 0 ? '上、下两处多走或少走的距离相同，中心却不同。波束仍然对准目标，但各处电场相加时有一部分抵消。'
                : '比较上、下两处光程。' + (cut.peakAngleDeg * g.lat < 0 ? '馈源移向一侧，主峰偏向另一侧。' : '试着单独调整横向位移。')
                  + '以对焦时的正前方为参照，切面峰值还剩 ' + percent(cut.peakPower)
                  + '，卫星方向只收到 ' + percent(cut.axisPower) + '。'}
        </div>
        <div className="s4-note">
          同极化、共轭匹配，正前方入射功率密度为 1 μW/m²。这里的有效面积只计溢漏、照射和偏焦三项影响。
          同样照明下，对焦可得 {measure(focusedArea)} μW，当前相对对焦 {formatDb(cut.axisPower)} dB。
        </div>
        <details className="s4-model">
          <summary>两张图中的光程怎样计算？</summary>
          光线图按反射定律逐条计算到焦平面的实际路程，勾选后标出三条。对焦时以焦距 F 为单位，移开后以波长 λ 为单位。
          当 F/D 小于 0.25 时，镜缘越过焦平面，图中改用镜缘平面作参考。相位图把镜面投影到口面，
          沿正前方比较各点的路程。设馈源为 Q，镜面点为 P，顶点为 O，P 的轴向坐标为 z，
          则光程差 ΔL = |QP| − z − |QO|，相位差为 −360° × ΔL/λ。测点在受照半径的 80% 处。
          把口面各处的复振幅按观察角叠加，就得到方向图。用目标方向的功率除以对焦时该方向的功率，得到调焦效率。这里用等效轴对称主镜，固定对焦时的照明幅度，
          只算小偏焦引起的相位变化。其他相位误差、遮挡和表面误差可在后续效率预算中另计。实际天线的偏焦方向图应通过测量核对。
        </details>
        {g.electricalD < 10 && <div className="s4-target">此时口径不足 10λ，几何光学和小偏移近似仅供观察趋势，位移限制在 0.1D 以内。</div>}
      </div>
      <div className="s4-tune">
        <div className="s4-row"><strong>调整照明，怎样让更多能量用在主镜上？</strong>
          <button type="button" className="ibtn sm" onClick={() => shift(0, 0)}>先对焦</button>
        </div>
        <div className="s4-note">增大 n，馈源波束收窄，越过镜缘的能量减少。继续增大 n，镜缘还能得到足够照明吗？</div>

        <div className="s4-size">
          {([
            { key: 'fOverD', name: '焦径比 F/D', min: .2, max: 1.2, step: .01 },
            { key: 'n', name: '馈源指数 n', min: .5, max: 18, step: .01 },
            { key: 'diameterM', name: '口径 D（m）', min: .3, max: 300, step: .05 },
            { key: 'freqGhz', name: '频率（GHz）', min: 1, max: 100, step: .1 },
          ] as const).map(({ key, name, min, max, step }) => {
            const value = state[key], log = key === 'diameterM';
            const convert = (v: number) => log ? Math.log10(v) : v;
            const update = (v: number) => {
              if (Number.isFinite(v)) resize({ [key]: Number(Math.max(min, Math.min(max, v)).toFixed(5)) });
            };
            return <div key={key}>
              <span>{name}
                <input key={value} type="number" min={min} max={max} step="any" aria-label={name + '精确输入'}
                  defaultValue={+value.toFixed(5)}
                  onBlur={e => {
                    update(e.currentTarget.valueAsNumber);
                    e.currentTarget.value = String(+value.toFixed(5));
                  }}
                  onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
              </span>
              <input aria-label={name} aria-valuetext={String(value)} type="range" min={convert(min)} max={convert(max)}
                step={log ? 'any' : step} value={convert(value)}
                onChange={e => {
                  const v = Number(e.target.value);
                  update(log ? step * Math.round(10 ** v / step) : v);
                }} />
            </div>;
          })}
        </div>
        <div className="s4-tune-charts">
          {/* Aperture illumination at focus */}
          <div
            style={{
              border: '1px solid var(--c-rule)',
              borderRadius: 6,
              background: 'var(--c-paper)',
              padding: '8px 10px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', marginBottom: 4 }}>
              <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--c-ink)' }}>
                口面幅度分布 Eₐ(ρ) · θ₀ = {metrics.theta0Deg.toFixed(1)}°
              </span>
              <span
                className="num"
                style={{
                  fontSize: 11,
                  color: Math.abs(metrics.edgeTaperDb + 10.9) < 2.2 ? 'var(--c-ok)' : 'var(--c-warn)',
                }}
              >
                {edgeDark ? '镜缘照明为零' : <>边缘 {metrics.edgeTaperDb.toFixed(1)} dB = 馈源 {metrics.feedTaperDb.toFixed(1)} + 空间 {metrics.spaceAttenDb.toFixed(1)}</>}
              </span>
            </div>
            <svg viewBox={`0 0 ${smW} 118`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {/* Optimal -11 dB sweet band */}
              <rect
                x={pL}
                y={10 + ((0 - -9.5) / 30) * 84}
                width={pw}
                height={(3 / 30) * 84}
                fill="color-mix(in srgb, var(--c-ok) 14%, transparent)"
              />
              {[0, -10, -20, -30].map((db) => {
                const y = 10 + ((0 - db) / 30) * 84;
                return (
                  <g key={db}>
                    <line x1={pL} y1={y} x2={smW - pR} y2={y} stroke="var(--c-rule)" />
                    <text x={pL - 5} y={y + 3} textAnchor="end" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                      {db}
                    </text>
                  </g>
                );
              })}
              <path
                d={fieldPts
                  .map((pt, i) => {
                    const x = pL + pt.rho * pw;
                    const y = 10 + ((0 - Math.max(-30, pt.db)) / 30) * 84;
                    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
                fill="none"
                stroke="var(--c-amp)"
                strokeWidth={2}
              />
              <text x={pL + pw - 2} y={10 + ((0 - -11) / 30) * 84 + 17} textAnchor="end" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ok)" paintOrder="stroke" stroke="var(--c-paper)" strokeWidth={3}>
                −11 dB 参考带
              </text>
              <text x={pL} y={112} fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                ρ = 0（中心）
              </text>
              <text x={smW - pR} y={112} textAnchor="end" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                ρ = 1（口面边缘）
              </text>
            </svg>
          </div>

          {/* Trade-off curve or focused Hankel pattern */}
          <div
            style={{
              border: '1px solid var(--c-rule)',
              borderRadius: 6,
              background: 'var(--c-paper)',
              padding: '8px 10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
              <div className="seg">
                <button
                  type="button"
                  className={state.rightChartTab === 'n-curve' ? 'on' : ''}
                  onClick={() => onChange({ rightChartTab: 'n-curve' })}
                >
                  改变 n
                </button>
                <button
                  type="button"
                  className={state.rightChartTab === 'fd-curve' ? 'on' : ''}
                  onClick={() => onChange({ rightChartTab: 'fd-curve' })}
                >
                  改变 F/D
                </button>
                <button
                  type="button"
                  className={state.rightChartTab === 'pattern' ? 'on' : ''}
                  onClick={() => onChange({ rightChartTab: 'pattern' })}
                >
                  对焦方向图
                </button>
              </div>
              <button
                type="button"
                className="ibtn sm"
                onClick={() => onChange({ n: Number(optN.n.toFixed(2)) })}
              >
                优化照明 n = {optN.n.toFixed(2)}
              </button>
            </div>

            {state.rightChartTab === 'pattern' ? (
              <svg viewBox={`0 0 ${smW} ${smH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
                {[0, -10, -20, -30, -40].map((db) => {
                  const y = pT + ((0 - db) / 40) * ph;
                  return (
                    <g key={db}>
                      <line x1={pL} y1={y} x2={smW - pR} y2={y} stroke="var(--c-rule)" />
                      <text x={pL - 5} y={y + 3} textAnchor="end" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                        {db}
                      </text>
                    </g>
                  );
                })}
                <path
                  d={metrics.patternAnglesDeg
                    .map((ang, i) => {
                      const aMax = metrics.patternAnglesDeg[metrics.patternAnglesDeg.length - 1] || 1;
                      const x = pL + ((ang + aMax) / (2 * aMax)) * pw;
                      const y = pT + ((0 - Math.max(-40, metrics.patternDb[i])) / 40) * ph;
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="var(--c-beam)"
                  strokeWidth={2}
                />
                <text x={smW / 2} y={smH - 5} textAnchor="middle" fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-ink2)">
                  {reference.hpbwDeg == null ? '未覆盖两个半功率点' : 'HPBW = ' + angle(metrics.hpbwDeg)}
                  {metrics.sllDb > -100 && <> · SLL = {metrics.sllDb.toFixed(1)} dB</>}
                </text>
              </svg>
            ) : (
              <>
                <div
                  className="num"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap',
                    fontSize: 11,
                    marginBottom: 4,
                  }}
                >
                  <span style={{ color: 'var(--c-warn)' }}>┄ η<sub>s</sub> 溢漏</span>
                  <span style={{ color: 'var(--c-amp)' }}>┄ η<sub>t</sub> 照射</span>
                  <span style={{ color: 'var(--c-beam)', fontWeight: 500 }}>
                    ━ η<sub>s</sub>·η<sub>t</sub> 乘积（峰 {((state.rightChartTab === 'fd-curve' ? optFD.etaProduct : optN.etaProduct) * 100).toFixed(1)}%）
                  </span>
                </div>
                <svg viewBox={`0 0 ${smW} ${smH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
                  {[0, 0.25, 0.5, 0.75, 1].map((v) => {
                    const y = pT + (1 - v) * ph;
                    return (
                      <g key={v}>
                        <line x1={pL} y1={y} x2={smW - pR} y2={y} stroke="var(--c-rule)" />
                        <text x={pL - 5} y={y + 3} textAnchor="end" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                          {Math.round(v * 100)}%
                        </text>
                      </g>
                    );
                  })}
                  {(() => {
                    const xMin = state.rightChartTab === 'fd-curve' ? 0.2 : 0.5;
                    const xMax = state.rightChartTab === 'fd-curve' ? 1.2 : 18.0;
                    const curX = state.rightChartTab === 'fd-curve' ? state.fOverD : state.n;
                    const bestX = state.rightChartTab === 'fd-curve' ? optFD.fOverD : optN.n;
                    const bestY = state.rightChartTab === 'fd-curve' ? optFD.etaProduct : optN.etaProduct;
                    const mx = (v: number) => pL + ((v - xMin) / (xMax - xMin)) * pw;
                    const my = (v: number) => pT + (1 - v) * ph;
                    const mk = (key: 'es' | 'et' | 'prod') =>
                      tradeCurve
                        .map((pt, i) => `${i === 0 ? 'M' : 'L'}${mx(pt.x).toFixed(1)},${my(pt[key]).toFixed(1)}`)
                        .join(' ');
                    return (
                      <>
                        <path d={mk('es')} fill="none" stroke="var(--c-warn)" strokeWidth={1.3} strokeDasharray="3 2" />
                        <path d={mk('et')} fill="none" stroke="var(--c-amp)" strokeWidth={1.3} strokeDasharray="3 2" />
                        <path d={mk('prod')} fill="none" stroke="var(--c-beam)" strokeWidth={2.2} />
                        {bestX >= xMin && bestX <= xMax && (
                          <circle cx={mx(bestX)} cy={my(bestY)} r={4} fill="var(--c-ok)" />
                        )}
                        {curX >= xMin && curX <= xMax && (
                          <>
                            <line x1={mx(curX)} y1={pT} x2={mx(curX)} y2={pT + ph} stroke="var(--c-ink)" strokeDasharray="2 2" />
                            <circle cx={mx(curX)} cy={my(metrics.etaProduct)} r={4.5} fill="var(--c-beam)" stroke="var(--c-paper)" strokeWidth={1.4} />
                          </>
                        )}
                        <text x={smW / 2} y={smH - 4} textAnchor="middle" fontSize="9.5" fontFamily="var(--f-mono)" fill="var(--c-ink3)">
                          {state.rightChartTab === 'fd-curve'
                            ? `F/Dₐ (0.20 → 1.20，当前最佳 F/D = ${optFD.fOverD.toFixed(3)})`
                            : `馈源方向性指数 n (0.5 → 18，当前最佳 n = ${optN.n.toFixed(2)})`}
                        </text>
                      </>
                    );
                  })()}
                </svg>
              </>
            )}
          </div>
        </div>
        <div className="s4-note">
          效率曲线上，小圆点标出最优值，竖线标出当前照明。下方可临时关掉任一损失，对照理想上限。
          这里仅比较溢漏和照射，开关不改变上面的设计。
        </div>
        <EfficiencyChain
          title="对焦时的增益 · 溢漏 × 照射"
          rings={rings}
          areaLimitDbi={metrics.areaLimitDbi}
          onToggleRing={(id) => setRingEnabled((prev) => ({ ...prev, [id]: !prev[id] }))}
        />
      </div>
    </div>
  );
}
