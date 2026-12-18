import { useEffect, useMemo, useState, type PointerEvent } from 'react';
import {
  GROUND_PRESETS,
  evaluateGroundReflection,
  type GroundPresetId,
} from '../../kernel/propGround/groundrefl.ts';
import { MathProse } from '../RichText.tsx';
import { useRouteDesign } from '../../chapters/ch09/SharedDesign.tsx';
import { observe, street } from '../../chapters/ch09/road.ts';
import { scrollToChapterTarget } from '../../chapters/scrollToChapterTarget.ts';
import type { RoadDesign } from '../../chapters/ch09/design.ts';

export interface S4ExternalPreset {
  groundId?: GroundPresetId;
  freqMhz?: number;
  psiDeg?: number;
  pol?: 'h' | 'v';
  sigmaHM?: number;
  nonce?: number;
}

interface S4GroundReflectionProps {
  externalPreset?: S4ExternalPreset | null;
}

const PRESET_LIST: Array<{ id: GroundPresetId; label: string }> = [
  { id: 'sea', label: '海水 (80, 5)' },
  { id: 'wet', label: '湿地 (30, 0.01)' },
  { id: 'average', label: '中等地面 (15, 0.005)' },
  { id: 'dry', label: '干地 (4, 0.001)' },
];

type ReflectionTrial = Required<
  Pick<RoadDesign, 'groundId' | 'freqMhz' | 'epsR' | 'sigma' | 'pol' | 'sigmaHM'>
>;

// Angle belongs to the link geometry. Only material, frequency and polarisation travel back.
export function reflectionForRoad(trial: ReflectionTrial) {
  const { groundId, freqMhz, epsR, sigma, pol, sigmaHM } = trial;
  if (!(freqMhz >= 100 && freqMhz <= 6000 && sigmaHM >= 0 && sigmaHM <= 1)) return null;
  const ground = GROUND_PRESETS[groundId];
  return {
    groundId,
    freqMhz,
    pol,
    sigmaHM,
    reflection: true,
    epsR: epsR === ground.epsR ? undefined : epsR,
    sigma: sigma === ground.sigma ? undefined : sigma,
  };
}

const toPhase = (angle: number, magnitude: number) =>
  magnitude < 1e-6 ? '相位略去' : angle.toFixed(1).replace('-', '−') + '°';
const toAmplitude = (mag: number) => (mag > 0 && mag < 0.0005 ? '<0.0005' : mag.toFixed(3));
const blue = 'var(--s4-blue)',
  orange = 'var(--s4-orange)';

function AngleProbe({
  active,
  psi,
  setPsi,
  pol,
  setPol,
}: {
  active: ReturnType<typeof evaluateGroundReflection>;
  psi: number;
  setPsi: (angle: number) => void;
  pol: 'h' | 'v';
  setPol: (value: 'h' | 'v') => void;
}) {
  const vertical = pol === 'v';
  const gamma = vertical ? active.gammaV : active.gammaH;
  const mag = vertical ? active.gammaVMag : active.gammaHMag;
  const phase = vertical ? active.gammaVPhaseDeg : active.gammaHPhaseDeg;
  const x = 57 * gamma.re,
    y = -57 * gamma.im;
  function rotate(e: PointerEvent<SVGRectElement>) {
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    const dx = Math.max(0, 130 - x),
      dy = Math.max(0, 122 - y);
    if (Math.hypot(dx, dy) < 12) return;
    setPsi(Math.max(0.1, Math.round((Math.atan2(dy, dx) * 1800) / Math.PI) / 10));
  }
  return (
    <div className="s4-angle" data-no-math="true">
      <svg
        viewBox="0 0 260 158"
        className="s4-rays"
        role="img"
        aria-label={`掠射角 ${psi.toFixed(2)} 度，入射和反射方向关于法线对称`}
      >
        <path
          d="M130 122V11 M22 122A108 108 0 0 1 130 14"
          stroke="var(--c-ink3)"
          strokeDasharray="3 4"
          opacity=".6"
          fill="none"
        />
        <path d="M5 122H255V155H5Z" fill="var(--c-copper)" opacity=".08" />
        <path d="M5 122H255" stroke="var(--c-copper)" strokeWidth="1.5" />
        <g transform={`translate(130 122) rotate(${psi})`} fill={blue}>
          <path d="M-108 0H0" stroke={blue} strokeWidth="3" />
          <path d="M-63 -5L-52 0L-63 5Z" />
          <circle cx="-108" r="12" opacity=".15" />
          <circle cx="-108" r="6.5" stroke="var(--c-sheet)" strokeWidth="1.7" />
        </g>
        <g transform={`translate(130 122) rotate(${-psi})`} fill={orange}>
          <path d="M0 0H108" stroke={orange} strokeWidth="3" strokeDasharray="6 3" />
          <path d="M70 -5L81 0L70 5Z" />
        </g>
        <g fontSize="14" textAnchor="middle" fill="var(--c-ink)">
          <text x="130" y="145">
            掠射角 ψ = {psi.toFixed(2)}°
          </text>
          <text x="40" y={psi > 45 ? 81 : 22} fill={blue}>
            拖动蓝点
          </text>
          <text x="220" y={psi > 45 ? 81 : 22} fill={orange}>
            反射
          </text>
        </g>
        <rect
          className="s4-grip"
          x="0"
          y="0"
          width="150"
          height="135"
          fill="transparent"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            rotate(e);
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) rotate(e);
          }}
        />
      </svg>
      <svg
        className="s4-dial"
        viewBox="0 0 146 158"
        role="img"
        aria-label={`以入射电场为参考，反射场幅比 ${toAmplitude(mag)}，${toPhase(phase, mag)}`}
      >
        <g transform="translate(73 66)">
          <circle r="57" fill="none" stroke="var(--c-ink3)" opacity=".5" />
          <path d="M-63 0H63M0 -63V63" stroke="var(--c-ink3)" strokeDasharray="3 3" opacity=".5" />
          <path d="M0 0H57M49 -5L57 0L49 5" stroke={blue} strokeWidth="4" fill="none" strokeLinejoin="round" />
          <path d={`M0 0L${x} ${y}`} stroke={orange} strokeWidth="3.5" />
          <circle cx={x} cy={y} r="4.5" fill={orange} />
        </g>
        <text x="73" y="145" textAnchor="middle" fontSize="14" fill="var(--c-ink)">
          反射点的场相量
        </text>
      </svg>
      <div>
        <div className="s4-pols">
          {(['h', 'v'] as const).map((p) => (
            <button
              type="button"
              key={p}
              aria-pressed={pol === p}
              className={`ibtn sm${pol === p ? ' on' : ''}`}
              onClick={() => setPol(p)}
            >
              {p === 'h' ? '水平极化 H' : '垂直极化 V'}
            </button>
          ))}
        </div>
        <div className="s4-vectors">
          <span>入射场 1 ∠ 0°</span>
          <b>
            反射场 {toAmplitude(mag)} ∠ {toPhase(phase, mag)}
          </b>
        </div>
        <output>
          {mag < 1e-6
            ? '镜面反射太弱，相位不作判读。减小粗糙度再试。'
            : mag < 0.02
              ? '橙点接近原点，场幅很小。把角度向两侧各移几度，看看它怎样转向。'
              : Math.abs(phase) > 150
                ? '橙点在左侧，反射带来了约半周相移。到手机还要再计入两条路径的程差。'
                : Math.abs(phase) < 30
                  ? '橙点在右侧，沿各自的极化基向量，反射场与入射场接近同相。'
                  : '橙点到圆心的距离表示场幅比。从向右的蓝箭头逆时针量起为正相位。'}
        </output>
      </div>
    </div>
  );
}

export function S4GroundReflection({ externalPreset }: S4GroundReflectionProps) {
  const { draft, patch } = useRouteDesign('W2');
  const [groundId, setGroundId] = useState<GroundPresetId>(draft.groundId);
  const [epsR, setEpsR] = useState(draft.epsR ?? GROUND_PRESETS[draft.groundId].epsR);
  const [sigma, setSigma] = useState(draft.sigma ?? GROUND_PRESETS[draft.groundId].sigma);
  const [freqMhz, setFreqMhz] = useState(draft.freqMhz);
  const [psiDeg, setPsiDeg] = useState(() => observe(draft).ray.psiDeg);
  const [sigmaHM, setSigmaHM] = useState(draft.sigmaHM);
  const [pol, setPol] = useState(draft.pol);
  const [logPsiAxis, setLogPsiAxis] = useState<boolean>(false);
  const ideal = groundId === 'ideal_grazing';
  const material = GROUND_PRESETS[groundId];
  const custom = epsR !== material.epsR || sigma !== material.sigma;
  const forRoad = reflectionForRoad({ groundId, freqMhz, pol, sigmaHM, epsR, sigma });
  function readRoute(route: RoadDesign) {
    setGroundId(route.groundId);
    setEpsR(route.epsR ?? GROUND_PRESETS[route.groundId].epsR);
    setSigma(route.sigma ?? GROUND_PRESETS[route.groundId].sigma);
    setFreqMhz(route.freqMhz);
    setPsiDeg(observe(route).ray.psiDeg);
    setSigmaHM(route.sigmaHM);
    setPol(route.pol);
  }

  useEffect(() => {
    if (!externalPreset) return;
    if (externalPreset.groundId && Object.hasOwn(GROUND_PRESETS, externalPreset.groundId)) {
      const p = GROUND_PRESETS[externalPreset.groundId];
      setGroundId(p.id);
      setEpsR(p.epsR);
      setSigma(p.sigma);
    }
    if (externalPreset.pol) setPol(externalPreset.pol);
    if (typeof externalPreset.freqMhz === 'number') setFreqMhz(externalPreset.freqMhz);
    if (typeof externalPreset.psiDeg === 'number') setPsiDeg(externalPreset.psiDeg);
    if (typeof externalPreset.sigmaHM === 'number') setSigmaHM(externalPreset.sigmaHM);
  }, [externalPreset]);

  const freqHz = freqMhz * 1e6;

  const active = useMemo(
    () => evaluateGroundReflection(freqHz, psiDeg, epsR, sigma, sigmaHM, ideal),
    [freqHz, psiDeg, epsR, sigma, sigmaHM, ideal],
  );

  // Sample curves over psi in [0.1, 90] deg
  const samples = useMemo(() => {
    const n = 220;
    const psiArr: number[] = [];
    const magH: number[] = [];
    const magV: number[] = [];
    const phH: number[] = [];
    const phV: number[] = [];
    const ghPts: Array<[number, number]> = [];
    const gvPts: Array<[number, number]> = [];

    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const psi = logPsiAxis ? 0.1 * Math.pow(900, u) : 0.1 + 89.9 * u;
      const r = evaluateGroundReflection(freqHz, psi, epsR, sigma, sigmaHM, ideal);
      psiArr.push(psi);
      magH.push(r.gammaHMag);
      magV.push(r.gammaVMag);
      phH.push(r.gammaHMag < 1e-6 ? NaN : r.gammaHPhaseDeg);
      phV.push(r.gammaVMag < 1e-6 ? NaN : r.gammaVPhaseDeg);
      ghPts.push([r.gammaH.re, r.gammaH.im]);
      gvPts.push([r.gammaV.re, r.gammaV.im]);
    }
    return { psiArr, magH, magV, phH, phV, ghPts, gvPts };
  }, [freqHz, epsR, sigma, sigmaHM, logPsiAxis, ideal]);

  const W = 540;
  const H1 = 160;
  const H2 = 135;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 24;
  const plotW = W - padL - padR;

  const xForPsi = (psi: number) => {
    if (logPsiAxis) {
      const u = (Math.log10(Math.max(0.1, psi)) - Math.log10(0.1)) / (Math.log10(90) - Math.log10(0.1));
      return padL + u * plotW;
    }
    return padL + (psi / 90) * plotW;
  };

  const yMag = (m: number) => padT + (H1 - padT - padB) * (1 - Math.max(0, Math.min(1, m)));
  const yPh = (deg: number) => padT + (H2 - padT - padB) * (1 - (deg + 180) / 360);

  const linePath = (ys: number[], yFn: (v: number) => number) =>
    samples.psiArr
      .map((psi, i) =>
        !Number.isFinite(ys[i])
          ? ''
          : `${i === 0 || !Number.isFinite(ys[i - 1]) ? 'M' : 'L'}${xForPsi(psi).toFixed(1)},${yFn(ys[i]).toFixed(1)}`,
      )
      .join(' ');

  const brewX = xForPsi(active.brewster.angleDeg);
  const curX = xForPsi(psiDeg);

  // Complex plane SVG (240 x 240)
  const cw = 250;
  const ch = 250;
  const ccx = cw / 2;
  const ccy = ch / 2;
  const cr = 92;
  const cToScr = (re: number, im: number): [number, number] => [ccx + re * cr, ccy - im * cr];

  const ghLocus = samples.ghPts
    .map(([re, im], i) => {
      const [sx, sy] = cToScr(re, im);
      return `${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`;
    })
    .join(' ');
  const gvLocus = samples.gvPts
    .map(([re, im], i) => {
      const [sx, sy] = cToScr(re, im);
      return `${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`;
    })
    .join(' ');
  const [curGhX, curGhY] = cToScr(active.gammaH.re, active.gammaH.im);
  const [curGvX, curGvY] = cToScr(active.gammaV.re, active.gammaV.im);

  const xTicks = logPsiAxis ? [0.1, 1, 5, 15, 45, 90] : [0, 15, 30, 45, 60, 75, 90];

  return (
    <MathProse>
      <div className="sb" id="ch09-s4">
        <div className="sb-h">
          <div className="sb-h-l">
            <span className="sb-tag">S4 · 地面反射</span>
            <span className="sb-title">水平与垂直极化反射系数 Γ_h / Γ_v、伪布儒斯特角与粗糙度</span>
          </div>
          <div className="sb-h-r">
            <button
              type="button"
              className={`ibtn sm${!logPsiAxis ? ' on' : ''}`}
              onClick={() => setLogPsiAxis(false)}
            >
              线性 ψ 轴
            </button>
            <button
              type="button"
              className={`ibtn sm${logPsiAxis ? ' on' : ''}`}
              onClick={() => setLogPsiAxis(true)}
            >
              对数 ψ 轴（放大掠射）
            </button>
          </div>
        </div>

        <div className="sb-ctrl" style={{ borderBottom: '1px solid var(--c-rule)' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, width: '100%' }}>
            {PRESET_LIST.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`ibtn sm${!custom && groundId === p.id ? ' on' : ''}`}
                onClick={() => {
                  const gp = GROUND_PRESETS[p.id];
                  setGroundId(p.id);
                  setEpsR(gp.epsR);
                  setSigma(gp.sigma);
                }}
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              className="ibtn sm ghost"
              disabled={ideal}
              onClick={() => {
                setPsiDeg(active.brewster.angleDeg);
                setPol('v');
              }}
            >
              {ideal
                ? '理想掠射无伪布儒斯特角'
                : '跳至伪布儒斯特角（V，' + active.brewster.angleDeg.toFixed(1) + '°）'}
            </button>
          </div>
        </div>

        <div className="sb-ctrl">
          <div className="ctrl-item">
            <div className="ctrl-top">
              <span>工作频率 f</span>
              <span className="num">
                {freqMhz >= 1000 ? `${(freqMhz / 1000).toFixed(2)} GHz` : `${freqMhz.toFixed(1)} MHz`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.log10(30000)}
              step="any"
              aria-label="S4 工作频率"
              value={Math.log10(freqMhz)}
              onChange={(e) => setFreqMhz(Number((10 ** Number(e.target.value)).toPrecision(8)))}
            />
          </div>

          <div className="ctrl-item">
            <div className="ctrl-top">
              <span>掠射角 ψ</span>
              <span className="num">{psiDeg.toFixed(2)}°</span>
            </div>
            <input
              type="range"
              aria-label="掠射角 ψ"
              min={0.001}
              max={90}
              step="any"
              value={psiDeg}
              onChange={(e) => setPsiDeg(Number(e.target.value))}
            />
          </div>

          <div className="ctrl-item">
            <div className="ctrl-top">
              <span>相对介电常数 ε_r</span>
              <span className="num">{epsR.toFixed(1)}</span>
            </div>
            <input
              type="range"
              aria-label="相对介电常数"
              disabled={ideal}
              min={1.5}
              max={85}
              step={0.5}
              value={epsR}
              onChange={(e) => setEpsR(Number(e.target.value))}
            />
          </div>

          <div className="ctrl-item">
            <div className="ctrl-top">
              <span>电导率 σ</span>
              <span className="num">{sigma < 0.01 ? sigma.toFixed(4) : sigma.toFixed(3)} S/m</span>
            </div>
            <input
              type="range"
              aria-label="电导率"
              disabled={ideal}
              min={-4}
              max={Math.log10(5)}
              step={0.05}
              value={Math.log10(Math.max(1e-4, sigma))}
              onChange={(e) => setSigma(Math.pow(10, Number(e.target.value)))}
            />
          </div>

          <div className="ctrl-item">
            <div className="ctrl-top">
              <span>地表粗糙度 σ_h</span>
              <span className="num">
                {sigmaHM.toFixed(2)} m（ρ_s={active.rhoS.toFixed(2)}）
              </span>
            </div>
            <input
              type="range"
              aria-label="地表粗糙度"
              min={0}
              max={1.5}
              step={0.01}
              value={sigmaHM}
              onChange={(e) => setSigmaHM(Number(e.target.value))}
            />
          </div>
        </div>

        <AngleProbe active={active} psi={psiDeg} setPsi={setPsiDeg} pol={pol} setPol={setPol} />
        <div className="s4-trial" data-no-math="true">
          <div>
            <button type="button" className="ibtn sm" onClick={() => readRoute(street)}>
              复位到街道 B 点
            </button>
            <button type="button" className="ibtn sm" onClick={() => readRoute(draft)}>
              读入 S5
            </button>
            <button
              type="button"
              className="ibtn sm on"
              disabled={!forRoad}
              onClick={() => {
                if (!forRoad) return;
                patch(forRoad);
                requestAnimationFrame(() => scrollToChapterTarget('ch09-s5'));
              }}
            >
              用于 S5
            </button>
          </div>
          <span>
            {ideal ? '理想掠射，忽略材料参数' : custom ? '自定义地面' : material.label}。
            {forRoad
              ? '带入频率、地面、粗糙度和极化，开启反射。S5 保留原位置和高度，按几何重算 ψ 为 ' +
                observe(draft).ray.psiDeg.toFixed(2) +
                '°。'
              : 'S5 仅接受 100–6000 MHz、粗糙度 0–1 m。请调回范围内再带入。'}
          </span>
        </div>
        <div className="sb-b" style={{ padding: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'var(--s4-cols)', gap: 14, alignItems: 'start' }}>
            {/* Left: Stacked Magnitude & Phase plots */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {/* Magnitude Plot */}
              <svg
                viewBox={`0 0 ${W} ${H1}`}
                style={{
                  width: '100%',
                  height: 'auto',
                  display: 'block',
                  background: 'var(--c-paper)',
                  borderRadius: 6,
                  border: '1px solid var(--c-rule)',
                }}
                role="img"
                aria-label="水平与垂直极化反射系数幅度随掠射角变化曲线"
              >
                {[0, 0.25, 0.5, 0.75, 1].map((v) => {
                  const y = yMag(v);
                  return (
                    <g key={v}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={W - padR}
                        y2={y}
                        stroke="var(--c-rule)"
                        strokeWidth="0.7"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={padL - 6}
                        y={y + 3.5}
                        textAnchor="end"
                        fontSize="10"
                        fontFamily="var(--f-mono)"
                        fill="var(--c-ink3)"
                      >
                        {v.toFixed(2)}
                      </text>
                    </g>
                  );
                })}

                {/* Pseudo-Brewster vertical marker */}
                <line
                  visibility={ideal ? 'hidden' : undefined}
                  x1={brewX}
                  y1={padT}
                  x2={brewX}
                  y2={H1 - padB}
                  stroke="var(--c-phase)"
                  strokeWidth="1.2"
                  strokeDasharray="4 3"
                />
                <text
                  visibility={ideal ? 'hidden' : undefined}
                  x={Math.min(W - 88, brewX + 5)}
                  y={padT + 12}
                  fontSize="10"
                  fontFamily="var(--f-mono)"
                  fill="var(--c-phase)"
                >
                  ψ_B={active.brewster.angleDeg.toFixed(1)}°
                </text>

                {/* Active psi cursor */}
                <line x1={curX} y1={padT} x2={curX} y2={H1 - padB} stroke="var(--c-ink3)" strokeWidth="1" />

                {/* Curves */}
                <path d={linePath(samples.magH, yMag)} fill="none" stroke="var(--c-beam)" strokeWidth="2" />
                <path d={linePath(samples.magV, yMag)} fill="none" stroke="var(--c-geom)" strokeWidth="2" />

                {/* Dots */}
                <circle cx={curX} cy={yMag(active.gammaHMag)} r="4" fill="var(--c-beam)" />
                <circle cx={curX} cy={yMag(active.gammaVMag)} r="4" fill="var(--c-geom)" />

                {/* Legend */}
                <g transform={`translate(${W - 180}, ${padT + 4})`}>
                  <line x1="0" y1="6" x2="16" y2="6" stroke="var(--c-beam)" strokeWidth="2" />
                  <text x="20" y="10" fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-ink)">
                    |Γ_h|
                  </text>
                  <line x1="64" y1="6" x2="80" y2="6" stroke="var(--c-geom)" strokeWidth="2" />
                  <text x="84" y="10" fontSize="10.5" fontFamily="var(--f-mono)" fill="var(--c-ink)">
                    |Γ_v|
                  </text>
                </g>
              </svg>

              {/* Phase Plot */}
              <svg
                viewBox={`0 0 ${W} ${H2}`}
                style={{
                  width: '100%',
                  height: 'auto',
                  display: 'block',
                  background: 'var(--c-paper)',
                  borderRadius: 6,
                  border: '1px solid var(--c-rule)',
                }}
                role="img"
                aria-label="水平与垂直极化反射系数相位随掠射角变化曲线"
              >
                {[-180, -90, 0, 90, 180].map((deg) => {
                  const y = yPh(deg);
                  return (
                    <g key={deg}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={W - padR}
                        y2={y}
                        stroke="var(--c-rule)"
                        strokeWidth="0.7"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={padL - 6}
                        y={y + 3.5}
                        textAnchor="end"
                        fontSize="9.5"
                        fontFamily="var(--f-mono)"
                        fill="var(--c-ink3)"
                      >
                        {deg}°
                      </text>
                    </g>
                  );
                })}

                {xTicks.map((t) => {
                  const sx = xForPsi(t);
                  return (
                    <text
                      key={t}
                      x={sx}
                      y={H2 - 6}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontFamily="var(--f-mono)"
                      fill="var(--c-ink3)"
                    >
                      {t}°
                    </text>
                  );
                })}

                <line
                  visibility={ideal ? 'hidden' : undefined}
                  x1={brewX}
                  y1={padT}
                  x2={brewX}
                  y2={H2 - padB}
                  stroke="var(--c-phase)"
                  strokeWidth="1.2"
                  strokeDasharray="4 3"
                />
                <line x1={curX} y1={padT} x2={curX} y2={H2 - padB} stroke="var(--c-ink3)" strokeWidth="1" />

                <path d={linePath(samples.phH, yPh)} fill="none" stroke="var(--c-beam)" strokeWidth="1.9" />
                <path d={linePath(samples.phV, yPh)} fill="none" stroke="var(--c-geom)" strokeWidth="1.9" />

                <circle
                  cx={curX}
                  visibility={active.gammaHMag < 1e-6 ? 'hidden' : undefined}
                  cy={yPh(active.gammaHPhaseDeg)}
                  r="3.8"
                  fill="var(--c-beam)"
                />
                <circle
                  cx={curX}
                  visibility={active.gammaVMag < 1e-6 ? 'hidden' : undefined}
                  cy={yPh(active.gammaVPhaseDeg)}
                  r="3.8"
                  fill="var(--c-geom)"
                />

                <text x={padL + 6} y={padT + 11} fontSize="10" fontFamily="var(--f-mono)" fill="var(--c-ink2)">
                  相位 arg Γ（掠射角 ψ → 0° 时两种极化均趋向 ±180°）
                </text>
              </svg>
            </div>

            {/* Right: Complex Gamma Plane Locus */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <svg
                viewBox={`0 0 ${cw} ${ch}`}
                style={{
                  width: '100%',
                  height: 'auto',
                  display: 'block',
                  background: 'var(--c-paper)',
                  borderRadius: 6,
                  border: '1px solid var(--c-rule)',
                }}
                role="img"
                aria-label="复平面反射系数轨迹图"
              >
                <circle
                  cx={ccx}
                  cy={ccy}
                  r={cr}
                  fill="none"
                  stroke="var(--c-rule2)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle cx={ccx} cy={ccy} r={cr * 0.5} fill="none" stroke="var(--c-rule)" strokeWidth="0.8" />
                <line
                  x1={ccx - cr - 14}
                  y1={ccy}
                  x2={ccx + cr + 14}
                  y2={ccy}
                  stroke="var(--c-rule2)"
                  strokeWidth="1"
                />
                <line
                  x1={ccx}
                  y1={ccy - cr - 14}
                  x2={ccx}
                  y2={ccy + cr + 14}
                  stroke="var(--c-rule2)"
                  strokeWidth="1"
                />

                {/* (-1, 0) Grazing Anchor */}
                <circle cx={ccx - cr} cy={ccy} r="3.5" fill="var(--c-warn)" />
                <text
                  x={ccx - cr + 4}
                  y={ccy - 8}
                  fontSize="9.5"
                  fontFamily="var(--f-mono)"
                  fill="var(--c-warn)"
                >
                  −1 (ψ→0)
                </text>
                <text
                  x={ccx + cr - 4}
                  y={ccy - 6}
                  textAnchor="end"
                  fontSize="9.5"
                  fontFamily="var(--f-mono)"
                  fill="var(--c-ink3)"
                >
                  +1
                </text>

                <path d={ghLocus} fill="none" stroke="var(--c-beam)" strokeWidth="2" />
                <path d={gvLocus} fill="none" stroke="var(--c-geom)" strokeWidth="2" />

                <circle
                  cx={curGhX}
                  cy={curGhY}
                  r="5"
                  fill="var(--c-beam)"
                  stroke="var(--c-panel)"
                  strokeWidth="1.5"
                />
                <circle
                  cx={curGvX}
                  cy={curGvY}
                  r="5"
                  fill="var(--c-geom)"
                  stroke="var(--c-panel)"
                  strokeWidth="1.5"
                />

                <text
                  x="10"
                  y="16"
                  fontSize="10.5"
                  fontFamily="var(--f-mono)"
                  fontWeight="600"
                  fill="var(--c-ink2)"
                >
                  复 Γ 平面轨迹
                </text>
              </svg>

              <div className="ro" style={{ fontSize: 12 }}>
                <div className="ro-k">瑞利粗糙度判据 h_crit = λ/(8 sin ψ)</div>
                <div className="ro-v num">
                  {active.hCritM > 99 ? `${active.hCritM.toFixed(0)} m` : `${active.hCritM.toFixed(3)} m`}
                </div>
                <div
                  style={{ fontSize: 11, color: sigmaHM <= active.hCritM ? 'var(--c-ok)' : 'var(--c-warn)' }}
                >
                  σ_h / h_crit = {(sigmaHM / Math.max(1e-6, active.hCritM)).toFixed(2)}（
                  {sigmaHM <= active.hCritM ? '镜面反射区' : '粗糙漫散射主导，反射衰减'}）
                </div>
              </div>
            </div>
          </div>

          {/* Readout bar */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 8,
              marginTop: 12,
            }}
          >
            <div className="ro">
              <div className="ro-k">水平极化 Γ_h (ψ={psiDeg.toFixed(2)}°)</div>
              <div className="ro-v num" style={{ color: 'var(--c-beam)' }}>
                {toAmplitude(active.gammaHMag)} ∠ {toPhase(active.gammaHPhaseDeg, active.gammaHMag)}
              </div>
            </div>
            <div className="ro">
              <div className="ro-k">垂直极化 Γ_v (ψ={psiDeg.toFixed(2)}°)</div>
              <div className="ro-v num" style={{ color: 'var(--c-geom)' }}>
                {toAmplitude(active.gammaVMag)} ∠ {toPhase(active.gammaVPhaseDeg, active.gammaVMag)}
              </div>
            </div>
            <div className="ro">
              <div className="ro-k">平滑地面伪布儒斯特角 ψ_B</div>
              <div className="ro-v num" style={{ color: 'var(--c-phase)' }}>
                {ideal ? (
                  '不适用'
                ) : (
                  <>
                    {active.brewster.angleDeg.toFixed(2)}°（|Γ_v|_min={toAmplitude(active.brewster.minMag)}）
                  </>
                )}
              </div>
            </div>
            <div className="ro">
              <div className="ro-k">复介电常数 ε_c</div>
              <div className="ro-v num">
                {active.ec.re.toFixed(1)} − j
                {Math.abs(active.ec.im) >= 10
                  ? Math.abs(active.ec.im).toFixed(1)
                  : Math.abs(active.ec.im).toFixed(3)}
              </div>
              <div style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
                {Math.abs(active.ec.im) > active.ec.re ? '导电主导（低频/海水）' : '介质主导（高频/陆地）'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </MathProse>
  );
}
