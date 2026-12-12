import { useMemo, useState } from 'react';
import {
  Compass,
  RefreshCw,
  Ruler,
  Sparkles,
  Waves,
} from 'lucide-react';
import { Formula } from '../components/Formula.tsx';
import {
  T3_SCALE_PRESETS,
  evaluateT2Coherence,
  evaluateT3Scale,
  evaluateT3SmithMap,
  evaluateT4FourierDuality,
  type T2CoherenceMode,
  type T4DomainId,
  type T4WindowId,
} from '../utils/methodologyStagesEngine.ts';

/* ============================================================================
 * T2 · 相干叠加与相消干涉：复杂相量游走观测台
 * ============================================================================ */

const T2_MODE_OPTIONS: { id: T2CoherenceMode; label: string; sub: string }[] = [
  { id: 'aligned', label: '同相锁定（N² 激光律）', sub: '步调一致，场强 N 倍、功率 N²' },
  { id: 'random', label: '随机多径（N 游走律）', sub: '相位散乱，折线原地盘旋' },
  { id: 'destruct', label: '反相抵消（0 内耗律）', sub: '交替反相，力量两两归零' },
];

export function T2CoherenceStage() {
  const [mode, setMode] = useState<T2CoherenceMode>('random');
  const [countN, setCountN] = useState<number>(12);
  const [phaseSpreadDeg, setPhaseSpreadDeg] = useState<number>(75);
  const [seed, setSeed] = useState<number>(42);

  const res = useMemo(
    () => evaluateT2Coherence(countN, phaseSpreadDeg, mode, seed),
    [countN, phaseSpreadDeg, mode, seed],
  );

  const svg = useMemo(() => {
    const W = 540;
    const H = 412;
    const cx = 270;
    const cy = 186;
    const maxR = 148;
    // Scale so full coherent radius N fits neatly inside maxR
    const scale = maxR / Math.max(4, res.countN);
    const mapX = (x: number) => cx + x * scale;
    const mapY = (y: number) => cy - y * scale;
    const incoherentR = Math.sqrt(res.countN) * scale;
    const coherentR = res.countN * scale;

    return { W, H, cx, cy, maxR, scale, mapX, mapY, incoherentR, coherentR };
  }, [res.countN]);

  const toneClass =
    res.mode === 'destruct' || res.coherenceEfficiencyPct < 5
      ? 't1-tone-blocked'
      : res.coherenceEfficiencyPct >= 75
        ? 't1-tone-focus'
        : 't1-tone-boost';

  const powerFillPct = Math.min(100, (res.powerTotal / Math.max(1, res.maxCoherentPower)) * 100);
  const incohMarkerPct = Math.min(100, (res.incoherentPower / Math.max(1, res.maxCoherentPower)) * 100);

  return (
    <div className="t1-stage-wrap" data-testid="t2-coherence-stage">
      <div className="t1-eq-ribbon" aria-label="相干叠加、非相干叠加与相消干涉三态公式">
        <div className="t1-eq-cell">
          <span className="t1-eq-label">同相锁定 · 平方级合力</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`\left|\sum_{k=1}^{N}\mathrm{e}^{\mathrm{j}\cdot 0}\right|^{2}=N^{2}`} />
          </div>
        </div>
        <div className="t1-eq-cell">
          <span className="t1-eq-label">相位随机 · 退化为线性</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`\mathbb{E}\left[\left|\sum_{k=1}^{N}\mathrm{e}^{\mathrm{j}\phi_{k}}\right|^{2}\right]=N`} />
          </div>
        </div>
        <div className="t1-eq-cell">
          <span className="t1-eq-label">反相抵消 · 能量归零</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`\left|\sum_{k=1}^{N}(-1)^{k}\right|^{2}=0\;(N\text{ 偶})`} />
          </div>
        </div>
      </div>

      <div className="t1-split-grid">
        <div className="t1-canvas-shell">
          <div className="t1-canvas-topbar">
            <span className="num">T2 · 复平面相量首尾叠加观测台（N = {res.countN}）</span>
            <button
              type="button"
              className="t1-mini-btn"
              data-testid="t2-resample-btn"
              onClick={() => setSeed((s) => s + 1)}
            >
              <RefreshCw size={12} />
              重抽相位
            </button>
          </div>

          <svg
            viewBox={`0 0 ${svg.W} ${svg.H}`}
            className="t1-svg"
            data-testid="t2-phasor-svg"
            role="img"
            aria-label={`复平面相量叠加图：${res.statusLabel}`}
          >
            <defs>
              <marker
                id="t2ResultArrow"
                markerWidth="8"
                markerHeight="8"
                refX="6"
                refY="4"
                orient="auto"
              >
                <path d="M 0,1 L 7,4 L 0,7 Z" fill="#ffbf78" />
              </marker>
            </defs>

            {/* Coordinate axes */}
            <line
              x1={32}
              y1={svg.cy}
              x2={svg.W - 32}
              y2={svg.cy}
              stroke="rgba(165, 219, 219,0.16)"
              strokeDasharray="3 4"
            />
            <line
              x1={svg.cx}
              y1={20}
              x2={svg.cx}
              y2={svg.cy + svg.maxR + 12}
              stroke="rgba(165, 219, 219,0.16)"
              strokeDasharray="3 4"
            />

            {/* Coherent N outer reference circle */}
            <circle
              cx={svg.cx}
              cy={svg.cy}
              r={svg.coherentR}
              fill="none"
              stroke="rgba(128, 234, 217, 0.25)"
              strokeDasharray="5 4"
            />
            <text
              x={svg.cx + svg.coherentR - 4}
              y={svg.cy - svg.coherentR + 16}
              textAnchor="end"
              fontSize="10"
              fill="#96efe0"
              fontFamily="var(--f-mono)"
            >
              满相干圆 |E| = N ({res.countN}) → P = N² ({res.maxCoherentPower})
            </text>

            {/* Incoherent sqrt(N) reference circle */}
            <circle
              cx={svg.cx}
              cy={svg.cy}
              r={svg.incoherentR}
              fill="rgba(165, 219, 219, 0.05)"
              stroke="rgba(165, 219, 219, 0.42)"
              strokeDasharray="3 3"
            />
            <text
              x={svg.cx}
              y={svg.cy + svg.incoherentR + 14}
              textAnchor="middle"
              fontSize="10"
              fill="#a4c6c1"
              fontFamily="var(--f-mono)"
            >
              随机游走期望 √N = {Math.sqrt(res.countN).toFixed(1)}（P = N）
            </text>

            {/* Tip-to-tail phasor chain */}
            {res.steps.map((st) => {
              const x0 = svg.mapX(st.x0);
              const y0 = svg.mapY(st.y0);
              const x1 = svg.mapX(st.x1);
              const y1 = svg.mapY(st.y1);
              const color = st.index % 2 === 0 ? '#80ead9' : '#58d3be';
              return (
                <g key={st.index}>
                  <line
                    x1={x0}
                    y1={y0}
                    x2={x1}
                    y2={y1}
                    stroke={color}
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    opacity="0.9"
                  />
                  <circle cx={x1} cy={y1} r="2.2" fill={color} />
                </g>
              );
            })}

            {/* Origin anchor */}
            <circle cx={svg.cx} cy={svg.cy} r="4" fill="#eef8f5" stroke="#08252c" strokeWidth="1.5" />

            {/* Resultant glowing vector */}
            {res.resultantMag > 0.15 ? (
              <g>
                <line
                  x1={svg.cx}
                  y1={svg.cy}
                  x2={svg.mapX(res.resultantX)}
                  y2={svg.mapY(res.resultantY)}
                  stroke="#ffbf78"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  markerEnd="url(#t2ResultArrow)"
                />
                <text
                  x={Math.min(svg.W - 84, Math.max(76, svg.mapX(res.resultantX) + 8))}
                  y={Math.max(30, svg.mapY(res.resultantY) - 10)}
                  fontSize="11"
                  fontWeight="600"
                  fill="#ffe4bc"
                  fontFamily="var(--f-mono)"
                >
                  |E_tot| = {res.resultantMag.toFixed(2)}
                </text>
              </g>
            ) : (
              <text
                x={svg.cx}
                y={svg.cy - 18}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="600"
                fill="#f5b7a1"
                fontFamily="var(--f-ui)"
              >
                矢量完全折返原点 · |E_tot| ≈ 0
              </text>
            )}

            {/* Bottom horizontal power comparison gauge */}
            <g transform="translate(36, 358)">
              <text x="0" y="-6" fontSize="10.5" fill="#a4c6c1" fontFamily="var(--f-ui)">
                总辐射功率对比（满刻度 N² = {res.maxCoherentPower}）
              </text>
              <text
                x="468"
                y="-6"
                textAnchor="end"
                fontSize="10.5"
                fill="#ffe4bc"
                fontFamily="var(--f-mono)"
              >
                P = {res.powerTotal.toFixed(1)} / {res.maxCoherentPower} ({res.coherenceEfficiencyPct.toFixed(1)}%)
              </text>
              <rect x="0" y="2" width="468" height="14" rx="3" fill="rgba(165, 219, 219,0.14)" />
              <rect
                x="0"
                y="2"
                width={(468 * powerFillPct) / 100}
                height="14"
                rx="3"
                fill={res.coherenceEfficiencyPct >= 75 ? '#ffbf78' : '#80ead9'}
              />
              {/* Incoherent N tick */}
              <line
                x1={(468 * incohMarkerPct) / 100}
                y1="-1"
                x2={(468 * incohMarkerPct) / 100}
                y2="20"
                stroke="#eef8f5"
                strokeWidth="1.5"
                strokeDasharray="2 2"
              />
              <text
                x={Math.max(42, (468 * incohMarkerPct) / 100)}
                y="32"
                textAnchor="middle"
                fontSize="9.5"
                fill="#d8eee8"
                fontFamily="var(--f-mono)"
              >
                非相干基准 P=N ({res.incoherentPower})
              </text>
            </g>
          </svg>

          <div className="t1-canvas-foot">
            <span className="num">单源幅值恒定 = 1.0 · 仅改变各源相对相位</span>
            <span className={toneClass}>{res.statusLabel}</span>
          </div>
        </div>

        <div className="t1-ctrl-deck">
          <div className="t1-ctrl-group">
            <span className="t1-ctrl-label">相位组织模式</span>
            <div className="t1-choice-row">
              {T2_MODE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`t2-mode-${opt.id}`}
                  className={`t1-choice-btn${mode === opt.id ? ' is-active' : ''}`}
                  onClick={() => {
                    setMode(opt.id);
                    if (opt.id === 'aligned') setPhaseSpreadDeg(0);
                    if (opt.id === 'destruct') setPhaseSpreadDeg(0);
                    if (opt.id === 'random' && phaseSpreadDeg < 20) setPhaseSpreadDeg(95);
                  }}
                >
                  {opt.label.split('（')[0]}
                </button>
              ))}
            </div>
          </div>

          <div className="t1-sub-ctrl">
            <div className="t1-slider-head">
              <span>单元 / 波源数量 N</span>
              <strong className="num">N = {countN}（N² = {countN * countN}）</strong>
            </div>
            <input
              type="range"
              min={4}
              max={24}
              step={2}
              value={countN}
              aria-label="波源数量 N"
              onChange={(e) => setCountN(parseInt(e.target.value, 10))}
            />
          </div>

          <div className="t1-sub-ctrl">
            <div className="t1-slider-head">
              <span>相位离散度 ±Δφ</span>
              <strong className="num">±{phaseSpreadDeg}°</strong>
            </div>
            <input
              type="range"
              min={0}
              max={180}
              step={5}
              value={phaseSpreadDeg}
              aria-label="相位离散度"
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                setPhaseSpreadDeg(v);
                if (mode !== 'random' && v > 0) setMode('random');
              }}
            />
            <div className="t1-preset-row">
              <button
                type="button"
                className={`ibtn sm ${mode === 'aligned' && phaseSpreadDeg === 0 ? 'pri' : 'ghost'}`}
                onClick={() => {
                  setMode('aligned');
                  setPhaseSpreadDeg(0);
                }}
              >
                0° 完美同相
              </button>
              <button
                type="button"
                className={`ibtn sm ${mode === 'random' && phaseSpreadDeg >= 160 ? 'pri' : 'ghost'}`}
                onClick={() => {
                  setMode('random');
                  setPhaseSpreadDeg(180);
                }}
              >
                ±180° 完全散乱
              </button>
              <button
                type="button"
                className={`ibtn sm ${mode === 'destruct' ? 'pri' : 'ghost'}`}
                onClick={() => {
                  setMode('destruct');
                  setPhaseSpreadDeg(0);
                }}
              >
                反相归零
              </button>
            </div>
          </div>

          <div className="t1-kpi-row t1-kpi-3">
            <div className="t1-kpi-box">
              <span>合成总功率 |Σ|²</span>
              <strong className="num">{res.powerTotal.toFixed(1)}</strong>
            </div>
            <div className="t1-kpi-box">
              <span>相干效率</span>
              <strong className="num">{res.coherenceEfficiencyPct.toFixed(1)}%</strong>
            </div>
            <div className="t1-kpi-box">
              <span>相对随机增益</span>
              <strong className="num">
                {res.gainOverIncoherentDb > -35
                  ? `${res.gainOverIncoherentDb >= 0 ? '+' : ''}${res.gainOverIncoherentDb.toFixed(1)} dB`
                  : '−∞ dB'}
              </strong>
            </div>
          </div>

          <div className="t1-formula-box">
            <span className="t1-formula-kicker">随机相移下的相干衰减解析律</span>
            <Formula tex={String.raw`\frac{\mathbb{E}[|E|^{2}]}{N^{2}}=\operatorname{sinc}^{2}(\Delta\phi)\left(1-\frac{1}{N}\right)+\frac{1}{N}`} />
          </div>

          <p className="t1-physics-copy">{res.physicsSummary}</p>

          <blockquote className="t1-coda">
            <Sparkles size={13} className="t1-coda-ico" />
            <span>{res.reflectionNote}</span>
          </blockquote>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * T3 · 无量纲尺度与视角拉直：波长标尺 + 史密斯圆图保角变换
 * ============================================================================ */

function formatFreq(fHz: number): string {
  if (fHz >= 1e9) return `${(fHz / 1e9).toFixed(2)} GHz`;
  if (fHz >= 1e6) return `${(fHz / 1e6).toFixed(1)} MHz`;
  if (fHz >= 1e3) return `${(fHz / 1e3).toFixed(1)} kHz`;
  return `${fHz.toFixed(0)} Hz`;
}

function formatLen(m: number): string {
  if (m >= 1000) return `${(m / 1000).toFixed(m >= 100000 ? 0 : 1)} km`;
  if (m >= 1) return `${m.toFixed(2)} m`;
  if (m >= 0.01) return `${(m * 100).toFixed(2)} cm`;
  return `${(m * 1000).toFixed(1)} mm`;
}

export function T3ScalePerspectiveStage() {
  const [act, setAct] = useState<'scale' | 'smith'>('scale');

  // Act 1: Scale Ruler state
  const [activePresetId, setActivePresetId] = useState<string>('uhv-grid');
  const [logFreq, setLogFreq] = useState<number>(Math.log10(50));
  const [logLen, setLogLen] = useState<number>(Math.log10(5_000_000));
  const [epsR, setEpsR] = useState<number>(1.0);

  const scaleRes = useMemo(
    () => evaluateT3Scale(Math.pow(10, logLen), Math.pow(10, logFreq), epsR),
    [logLen, logFreq, epsR],
  );

  // Act 2: Smith Conformal Map state
  const [rNorm, setRNorm] = useState<number>(0.5);
  const [xNorm, setXNorm] = useState<number>(1.2);
  const [lineLenLambda, setLineLenLambda] = useState<number>(0.14);

  const smithRes = useMemo(
    () => evaluateT3SmithMap(rNorm, xNorm, lineLenLambda),
    [rNorm, xNorm, lineLenLambda],
  );

  // Act 1 SVG mapping: log10(L/lambda) from -8 to +2
  const rulerSvg = useMemo(() => {
    const W = 540;
    const H = 414;
    const padL = 36;
    const padR = 24;
    const trackW = W - padL - padR;
    const minLog = -8;
    const maxLog = 2;
    const mapLogX = (val: number) => {
      const lv = Math.max(minLog, Math.min(maxLog, Math.log10(Math.max(1e-9, val))));
      return padL + ((lv - minLog) / (maxLog - minLog)) * trackW;
    };

    const xLumpedEnd = mapLogX(0.05);
    const xTransEnd = mapLogX(0.12);
    const xCur = mapLogX(scaleRes.electricalLength);

    // Wave snapshot along wire s in [0, 1]
    const waveY0 = 244;
    const waveH = 120;
    const waveMidY = waveY0 + waveH / 2;
    const waveAmp = 44;
    const instLine = scaleRes.waveSamples
      .map(
        (p) =>
          `${(padL + p.s * trackW).toFixed(1)},${(waveMidY - p.instant * waveAmp).toFixed(1)}`,
      )
      .join(' ');

    const presetLayout: Record<string, { y: number; anchor: 'start' | 'end' | 'middle'; dx: number; short: string }> = {
      'usb-cable': { y: 138, anchor: 'start', dx: 6, short: '50 Hz 电源线 (1 m)' },
      'wifi-dipole': { y: 138, anchor: 'end', dx: -8, short: '2.4 GHz Wi-Fi (0.5λ)' },
      'uhv-grid': { y: 156, anchor: 'end', dx: -8, short: '50 Hz 电网 (0.83λ)' },
      'ai-pcb': { y: 156, anchor: 'start', dx: 8, short: '10 GHz PCB (2λ)' },
    };
    const presetMarkers = T3_SCALE_PRESETS.map((p) => {
      const ev = evaluateT3Scale(p.lengthMeters, p.freqHz, p.epsR);
      const lay = presetLayout[p.id] ?? { y: 138, anchor: 'start' as const, dx: 6, short: p.label.split(' (')[0] };
      return {
        id: p.id,
        label: lay.short,
        x: mapLogX(ev.electricalLength),
        y: lay.y,
        anchor: lay.anchor,
        dx: lay.dx,
        ratio: ev.electricalLength,
      };
    });

    const waveAreaPoly =
      `M ${padL.toFixed(1)},${waveMidY.toFixed(1)} ` +
      scaleRes.waveSamples
        .map(
          (p) =>
            `L ${(padL + p.s * trackW).toFixed(1)},${(waveMidY - p.instant * waveAmp).toFixed(1)}`,
        )
        .join(' ') +
      ` L ${(padL + trackW).toFixed(1)},${waveMidY.toFixed(1)} Z`;

    return {
      W,
      H,
      padL,
      trackW,
      xLumpedEnd,
      xTransEnd,
      xCur,
      waveY0,
      waveH,
      waveMidY,
      instLine,
      waveAreaPoly,
      presetMarkers,
      mapLogX,
    };
  }, [scaleRes]);

  // Act 2 SVG geometry: Left Z-plane & Right Smith Unit Disk
  const smithSvg = useMemo(() => {
    const W = 540;
    const H = 414;
    // Left Impedance Plane box
    const zX0 = 24;
    const zY0 = 72;
    const zW = 172;
    const zH = 266;
    const mapZr = (r: number) => zX0 + (Math.min(4.5, Math.max(0, r)) / 4.5) * zW;
    const mapZx = (x: number) => zY0 + zH / 2 - (Math.max(-3.5, Math.min(3.5, x)) / 3.5) * (zH / 2);

    // Right Smith Chart circle (78px center corridor for Möbius label)
    const sCx = 400;
    const sCy = 205;
    const sR = 120;
    const mapSr = (re: number) => sCx + re * sR;
    const mapSi = (im: number) => sCy - im * sR;

    // Rotation arc along VSWR circle from gamma to gammaRot
    const arcPts: string[] = [];
    const steps = 40;
    const startAng = Math.atan2(smithRes.gammaIm, smithRes.gammaRe);
    const sweep = -4 * Math.PI * smithRes.lineLenLambda;
    for (let i = 0; i <= steps; i++) {
      const a = startAng + (sweep * i) / steps;
      const gx = smithRes.gammaMag * Math.cos(a);
      const gy = smithRes.gammaMag * Math.sin(a);
      arcPts.push(`${mapSr(gx).toFixed(1)},${mapSi(gy).toFixed(1)}`);
    }

    return {
      W,
      H,
      zX0,
      zY0,
      zW,
      zH,
      mapZr,
      mapZx,
      sCx,
      sCy,
      sR,
      mapSr,
      mapSi,
      arcLine: arcPts.join(' '),
    };
  }, [smithRes]);

  return (
    <div className="t1-stage-wrap" data-testid="t3-scale-stage">
      <div className="t1-eq-ribbon" aria-label="无量纲电尺寸与史密斯莫比乌斯映射公式">
        <div className="t1-eq-cell">
          <span className="t1-eq-label">唯一标尺 · 电尺寸</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`\frac{\ell}{\lambda_{\mathrm{d}}}=\frac{\ell\,f\sqrt{\varepsilon_{\mathrm{r}}}}{c_{0}}`} />
          </div>
        </div>
        <div className="t1-eq-cell">
          <span className="t1-eq-label">模型边界 · 路场分水岭</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`\ell \ll 0.05\lambda\;\text{(集总)}\quad\text{vs}\quad\ell \gtrsim 0.1\lambda\;\text{(波动)}`} />
          </div>
        </div>
        <div className="t1-eq-cell">
          <span className="t1-eq-label">视角拉直 · 莫比乌斯圆盘</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`\Gamma=\frac{z-1}{z+1},\quad \Gamma(\ell)=\Gamma_{\mathrm{L}}\,\mathrm{e}^{-\mathrm{j}2\beta\ell}`} />
          </div>
        </div>
      </div>

      <div className="t1-act-bar">
        <div className="pub-seg" role="tablist" aria-label="切换 T3 双幕舞台">
          <button
            type="button"
            role="tab"
            data-testid="t3-act-scale"
            aria-selected={act === 'scale'}
            className={act === 'scale' ? 'on' : ''}
            onClick={() => setAct('scale')}
          >
            <Ruler size={13} />
            第一幕 · 波长标尺（50 Hz 电网 vs 10 GHz 芯片）
          </button>
          <button
            type="button"
            role="tab"
            data-testid="t3-act-smith"
            aria-selected={act === 'smith'}
            className={act === 'smith' ? 'on' : ''}
            onClick={() => setAct('smith')}
          >
            <Compass size={13} />
            第二幕 · 史密斯圆图保角拉直
          </button>
        </div>
        <span className="t1-act-hint">
          {act === 'scale'
            ? '点选四种跨越十个数量级的工程对象，看它们如何落在同一把 ℓ/λ 尺子上'
            : '拖动右半阻抗平面负载 z_L 与线长 ℓ/λ，看复杂正切公式如何变成圆周匀速旋转'}
        </span>
      </div>

      {act === 'scale' ? (
        <div className="t1-split-grid">
          <div className="t1-canvas-shell">
            <div className="t1-canvas-topbar">
              <span className="num">ACT I · 十个数量级无量纲电尺寸标尺（ℓ / λd）</span>
              <span className="num">
                f = {formatFreq(scaleRes.freqHz)} · L = {formatLen(scaleRes.lengthMeters)}
              </span>
            </div>

            <svg
              viewBox={`0 0 ${rulerSvg.W} ${rulerSvg.H}`}
              className="t1-svg"
              data-testid="t3-scale-svg"
              role="img"
              aria-label="无量纲电尺寸对数标尺与沿线驻波分布"
            >
              {/* Regime bands on logarithmic scale */}
              <text x={rulerSvg.padL} y={32} fontSize="10.5" fill="#a4c6c1" fontFamily="var(--f-ui)">
                上栏：对数电尺寸标尺 log₁₀(ℓ / λd)（自然界唯一认可的尺度）
              </text>

              {/* Lumped band */}
              <rect
                x={rulerSvg.padL}
                y={50}
                width={rulerSvg.xLumpedEnd - rulerSvg.padL}
                height={42}
                rx="3"
                fill="rgba(94, 212, 190, 0.14)"
                stroke="rgba(94, 212, 190, 0.35)"
              />
              <text
                x={(rulerSvg.padL + rulerSvg.xLumpedEnd) / 2}
                y={75}
                textAnchor="middle"
                fontSize="11"
                fill="#8ee9d9"
                fontFamily="var(--f-ui)"
              >
                集总电路域（KCL/KVL 成立）
              </text>

              {/* Transition band */}
              <rect
                x={rulerSvg.xLumpedEnd}
                y={50}
                width={Math.max(12, rulerSvg.xTransEnd - rulerSvg.xLumpedEnd)}
                height={42}
                fill="rgba(255, 191, 120, 0.18)"
                stroke="rgba(255, 191, 120, 0.45)"
              />

              {/* Wave & Radiation band */}
              <rect
                x={rulerSvg.xTransEnd}
                y={50}
                width={rulerSvg.padL + rulerSvg.trackW - rulerSvg.xTransEnd}
                height={42}
                rx="3"
                fill="rgba(128, 234, 217, 0.16)"
                stroke="rgba(128, 234, 217, 0.4)"
              />
              <text
                x={(rulerSvg.xTransEnd + rulerSvg.padL + rulerSvg.trackW) / 2}
                y={75}
                textAnchor="middle"
                fontSize="11"
                fill="#96efe0"
                fontFamily="var(--f-ui)"
              >
                强波动与辐射域
              </text>

              {/* Decade ticks */}
              {[-8, -6, -4, -2, -1, 0, 1, 2].map((exp) => {
                const tx = rulerSvg.mapLogX(Math.pow(10, exp));
                return (
                  <g key={exp}>
                    <line x1={tx} y1={92} x2={tx} y2={100} stroke="#7ca59f" />
                    <text
                      x={tx}
                      y={114}
                      textAnchor="middle"
                      fontSize="9.5"
                      fill="#a4c6c1"
                      fontFamily="var(--f-mono)"
                    >
                      {exp === 0 ? '1λ' : exp === -1 ? '0.1λ' : `10^${exp}`}
                    </text>
                  </g>
                );
              })}

              {/* Reference markers for 4 real-world presets */}
              {rulerSvg.presetMarkers.map((pm) => (
                <g key={pm.id} opacity={activePresetId === pm.id ? 1 : 0.62}>
                  <line
                    x1={pm.x}
                    y1={92}
                    x2={pm.x}
                    y2={pm.y - 4}
                    stroke="rgba(165, 219, 219,0.28)"
                    strokeDasharray="2 2"
                  />
                  <circle
                    cx={pm.x}
                    cy={pm.y}
                    r="3.2"
                    fill={activePresetId === pm.id ? '#ffbf78' : '#d8eee8'}
                  />
                  <text
                    x={pm.x + pm.dx}
                    y={pm.y + 3.5}
                    textAnchor={pm.anchor}
                    fontSize="9.5"
                    fill={activePresetId === pm.id ? '#ffe4bc' : '#d8eee8'}
                    fontFamily="var(--f-ui)"
                  >
                    {pm.label}
                  </text>
                </g>
              ))}

              {/* Active golden pointer */}
              <g>
                <line
                  x1={rulerSvg.xCur}
                  y1={42}
                  x2={rulerSvg.xCur}
                  y2={106}
                  stroke="#ffbf78"
                  strokeWidth="2.4"
                />
                <polygon
                  points={`${rulerSvg.xCur - 6},42 ${rulerSvg.xCur + 6},42 ${rulerSvg.xCur},50`}
                  fill="#ffbf78"
                />
                <text
                  x={Math.min(rulerSvg.W - 72, Math.max(82, rulerSvg.xCur))}
                  y={186}
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="600"
                  fill="#ffe4bc"
                  fontFamily="var(--f-mono)"
                >
                  当前 ℓ/λd = {scaleRes.electricalLength < 0.001 ? scaleRes.electricalLength.toExponential(2) : scaleRes.electricalLength.toFixed(3)}
                </text>
              </g>

              {/* Divider */}
              <line
                x1={rulerSvg.padL}
                y1={206}
                x2={rulerSvg.W - 24}
                y2={206}
                stroke="rgba(165, 219, 219,0.18)"
              />

              {/* Bottom panel: Spatial wave distribution along wire */}
              <text x={rulerSvg.padL} y={226} fontSize="10.5" fill="#a4c6c1" fontFamily="var(--f-ui)">
                下栏：沿导体全长 0 → L 的瞬时电压/电流波形（集总域处处相等，波动域出现驻波节腹）
              </text>
              <line
                x1={rulerSvg.padL}
                y1={rulerSvg.waveMidY}
                x2={rulerSvg.padL + rulerSvg.trackW}
                y2={rulerSvg.waveMidY}
                stroke="rgba(165, 219, 219,0.28)"
                strokeDasharray="4 4"
              />
              <path
                d={rulerSvg.waveAreaPoly}
                fill={scaleRes.regime === 'lumped' ? 'rgba(94, 212, 190, 0.14)' : 'rgba(128, 234, 217, 0.16)'}
              />
              <polyline
                points={rulerSvg.instLine}
                fill="none"
                stroke={scaleRes.regime === 'lumped' ? '#58d3be' : '#80ead9'}
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              <text x={rulerSvg.padL} y={388} fontSize="10" fill="#7ca59f" fontFamily="var(--f-mono)">
                起点 z = 0
              </text>
              <text
                x={rulerSvg.padL + rulerSvg.trackW}
                y={388}
                textAnchor="end"
                fontSize="10"
                fill="#7ca59f"
                fontFamily="var(--f-mono)"
              >
                终点 z = L（累计相位差 {scaleRes.phaseSpreadDeg < 0.1 ? scaleRes.phaseSpreadDeg.toExponential(1) : scaleRes.phaseSpreadDeg.toFixed(0)}°）
              </text>
            </svg>

            <div className="t1-canvas-foot">
              <span className="num">介质波长 λd = {formatLen(scaleRes.wavelengthMeters)}</span>
              <span
                className={
                  scaleRes.regime === 'wave'
                    ? 't1-tone-boost'
                    : scaleRes.regime === 'transition'
                      ? 't1-tone-cancel'
                      : 't1-tone-focus'
                }
              >
                {scaleRes.regimeLabel}
              </span>
            </div>
          </div>

          <div className="t1-ctrl-deck">
            <div className="t1-env-grid" role="group" aria-label="选择跨尺度经典工程对象">
              {T3_SCALE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-testid={`t3-preset-${p.id}`}
                  className={`t1-env-btn${activePresetId === p.id ? ' is-active' : ''}`}
                  onClick={() => {
                    setActivePresetId(p.id);
                    setLogFreq(Math.log10(p.freqHz));
                    setLogLen(Math.log10(p.lengthMeters));
                    setEpsR(p.epsR);
                  }}
                >
                  <strong>{p.label.split(' (')[0]}</strong>
                  <span>{p.label.split(' (')[1]?.replace(')', '') ?? ''}</span>
                </button>
              ))}
            </div>

            <div className="t1-sub-ctrl">
              <div className="t1-slider-head">
                <span>工作频率 f（对数滑动）</span>
                <strong className="num">{formatFreq(scaleRes.freqHz)}</strong>
              </div>
              <input
                type="range"
                min={1.7}
                max={10.5}
                step={0.05}
                value={logFreq}
                aria-label="工作频率"
                onChange={(e) => {
                  setActivePresetId('custom');
                  setLogFreq(parseFloat(e.target.value));
                }}
              />

              <div className="t1-slider-head" style={{ marginTop: 4 }}>
                <span>几何长度 L（对数滑动）</span>
                <strong className="num">{formatLen(scaleRes.lengthMeters)}</strong>
              </div>
              <input
                type="range"
                min={-2}
                max={6.7}
                step={0.05}
                value={logLen}
                aria-label="几何长度"
                onChange={(e) => {
                  setActivePresetId('custom');
                  setLogLen(parseFloat(e.target.value));
                }}
              />

              <div className="t1-slider-head" style={{ marginTop: 4 }}>
                <span>介质相对介电常数 εr（缩波系数 √εr）</span>
                <strong className="num">εr = {epsR.toFixed(1)}</strong>
              </div>
              <input
                type="range"
                min={1}
                max={12}
                step={0.5}
                value={epsR}
                aria-label="介电常数"
                onChange={(e) => {
                  setActivePresetId('custom');
                  setEpsR(parseFloat(e.target.value));
                }}
              />
            </div>

            <div className="t1-kpi-row t1-kpi-3">
              <div className="t1-kpi-box">
                <span>介质波长 λd</span>
                <strong className="num">{formatLen(scaleRes.wavelengthMeters)}</strong>
              </div>
              <div className="t1-kpi-box">
                <span>无量纲电尺寸</span>
                <strong className="num">
                  {scaleRes.electricalLength < 0.001
                    ? scaleRes.electricalLength.toExponential(1)
                    : scaleRes.electricalLength.toFixed(2)}
                  λ
                </strong>
              </div>
              <div className="t1-kpi-box">
                <span>两端相位差</span>
                <strong className="num">
                  {scaleRes.phaseSpreadDeg < 0.1
                    ? `${scaleRes.phaseSpreadDeg.toExponential(1)}°`
                    : `${scaleRes.phaseSpreadDeg.toFixed(0)}°`}
                </strong>
              </div>
            </div>

            <p className="t1-physics-copy">{scaleRes.physicsSummary}</p>

            <blockquote className="t1-coda">
              <Sparkles size={13} className="t1-coda-ico" />
              <span>{scaleRes.reflectionNote}</span>
            </blockquote>
          </div>
        </div>
      ) : (
        <div className="t1-split-grid">
          <div className="t1-canvas-shell">
            <div className="t1-canvas-topbar">
              <span className="num">ACT II · 无限阻抗平面 z → 有限单位圆盘 Γ（史密斯圆图）</span>
              <span className="num">
                z_L = {smithRes.rNorm.toFixed(2)} {smithRes.xNorm >= 0 ? '+' : '−'} j{Math.abs(smithRes.xNorm).toFixed(2)}
              </span>
            </div>

            <svg
              viewBox={`0 0 ${smithSvg.W} ${smithSvg.H}`}
              className="t1-svg"
              data-testid="t3-smith-svg"
              role="img"
              aria-label="右半复阻抗平面到史密斯圆图的莫比乌斯保角变换"
            >
              <defs>
                <clipPath id="t3SmithClip">
                  <circle cx={smithSvg.sCx} cy={smithSvg.sCy} r={smithSvg.sR} />
                </clipPath>
              </defs>

              {/* Left panel: Right-Half Impedance Plane */}
              <text x={smithSvg.zX0} y={48} fontSize="11" fill="#a4c6c1" fontFamily="var(--f-ui)">
                原始视角：无限右半阻抗平面 (r, x)
              </text>
              <rect
                x={smithSvg.zX0}
                y={smithSvg.zY0}
                width={smithSvg.zW}
                height={smithSvg.zH}
                fill="rgba(15, 23, 42, 0.55)"
                stroke="rgba(165, 219, 219,0.28)"
              />
              {[0.5, 1, 2, 3].map((rVal) => (
                <line
                  key={`zr-${rVal}`}
                  x1={smithSvg.mapZr(rVal)}
                  y1={smithSvg.zY0}
                  x2={smithSvg.mapZr(rVal)}
                  y2={smithSvg.zY0 + smithSvg.zH}
                  stroke={rVal === 1 ? 'rgba(128, 234, 217,0.45)' : 'rgba(165, 219, 219,0.16)'}
                  strokeDasharray={rVal === 1 ? 'none' : '3 3'}
                />
              ))}
              {[-2, -1, 0, 1, 2].map((xVal) => (
                <line
                  key={`zx-${xVal}`}
                  x1={smithSvg.zX0}
                  y1={smithSvg.mapZx(xVal)}
                  x2={smithSvg.zX0 + smithSvg.zW}
                  y2={smithSvg.mapZx(xVal)}
                  stroke={xVal === 0 ? 'rgba(165, 219, 219,0.38)' : 'rgba(165, 219, 219,0.15)'}
                />
              ))}
              {/* Load point z_L in Z-plane */}
              <circle
                cx={smithSvg.mapZr(smithRes.rNorm)}
                cy={smithSvg.mapZx(smithRes.xNorm)}
                r="5.5"
                fill="#80ead9"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              {/* Input point z_in in Z-plane (if within box) */}
              {smithRes.zInRe <= 4.5 && Math.abs(smithRes.zInIm) <= 3.5 && (
                <circle
                  cx={smithSvg.mapZr(smithRes.zInRe)}
                  cy={smithSvg.mapZx(smithRes.zInIm)}
                  r="5.5"
                  fill="#ffbf78"
                  stroke="#08252c"
                  strokeWidth="1.5"
                />
              )}
              <text x={smithSvg.zX0 + 6} y={smithSvg.zY0 + smithSvg.zH + 18} fontSize="10" fill="#7ca59f" fontFamily="var(--f-mono)">
                r = 0 → ∞（无界难画）
              </text>

              {/* Center Möbius transformation arrow (in 78px corridor x=196..280) */}
              <text x={238} y={194} textAnchor="middle" fontSize="9.5" fill="#96efe0" fontFamily="var(--f-mono)">
                Γ=(z−1)/(z+1)
              </text>
              <line x1={212} y1={205} x2={258} y2={205} stroke="#80ead9" strokeWidth="1.8" />
              <polygon points="256,201 265,205 256,209" fill="#80ead9" />

              {/* Right panel: Unit-Disk Smith Chart */}
              <text x={smithSvg.sCx} y={48} textAnchor="middle" fontSize="11" fill="#ffe4bc" fontFamily="var(--f-ui)">
                换坐标后：史密斯单位圆盘（沿线移动 = 匀速画圆）
              </text>
              <circle
                cx={smithSvg.sCx}
                cy={smithSvg.sCy}
                r={smithSvg.sR}
                fill="rgba(15, 23, 42, 0.7)"
                stroke="rgba(165, 219, 219,0.45)"
                strokeWidth="1.5"
              />
              <g clipPath="url(#t3SmithClip)">
                {/* Horizontal real axis */}
                <line
                  x1={smithSvg.sCx - smithSvg.sR}
                  y1={smithSvg.sCy}
                  x2={smithSvg.sCx + smithSvg.sR}
                  y2={smithSvg.sCy}
                  stroke="rgba(165, 219, 219,0.32)"
                />
                {/* Constant-r circles */}
                {[0.33, 1, 2].map((rVal) => {
                  const rad = smithSvg.sR / (1 + rVal);
                  const ccx = smithSvg.sCx + (rVal / (1 + rVal)) * smithSvg.sR;
                  return (
                    <circle
                      key={`sr-${rVal}`}
                      cx={ccx}
                      cy={smithSvg.sCy}
                      r={rad}
                      fill="none"
                      stroke={rVal === 1 ? 'rgba(128, 234, 217,0.48)' : 'rgba(165, 219, 219,0.18)'}
                    />
                  );
                })}
                {/* Constant-x arcs */}
                {[-2, -1, -0.5, 0.5, 1, 2].map((xVal) => {
                  const rad = smithSvg.sR / Math.abs(xVal);
                  const ccy = smithSvg.sCy - (1 / xVal) * smithSvg.sR;
                  return (
                    <circle
                      key={`sx-${xVal}`}
                      cx={smithSvg.sCx + smithSvg.sR}
                      cy={ccy}
                      r={rad}
                      fill="none"
                      stroke="rgba(165, 219, 219,0.16)"
                    />
                  );
                })}
              </g>

              {/* Constant VSWR circle */}
              <circle
                cx={smithSvg.sCx}
                cy={smithSvg.sCy}
                r={smithRes.gammaMag * smithSvg.sR}
                fill="none"
                stroke="rgba(255, 191, 120, 0.38)"
                strokeDasharray="4 3"
              />

              {/* Rotation trajectory arc */}
              {smithRes.lineLenLambda > 0.005 && (
                <polyline
                  points={smithSvg.arcLine}
                  fill="none"
                  stroke="#ffbf78"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              )}

              {/* Load point Γ_L */}
              <circle
                cx={smithSvg.mapSr(smithRes.gammaRe)}
                cy={smithSvg.mapSi(smithRes.gammaIm)}
                r="5.5"
                fill="#80ead9"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              {/* Rotated input point Γ_in */}
              <circle
                cx={smithSvg.mapSr(smithRes.gammaRotRe)}
                cy={smithSvg.mapSi(smithRes.gammaRotIm)}
                r="6"
                fill="#ffbf78"
                stroke="#08252c"
                strokeWidth="1.8"
              />
              {/* Center matched point (z=1) */}
              <circle cx={smithSvg.sCx} cy={smithSvg.sCy} r="2.8" fill="#58d3be" />
              <text x={smithSvg.sCx} y={smithSvg.sCy + smithSvg.sR + 22} textAnchor="middle" fontSize="10" fill="#a4c6c1" fontFamily="var(--f-mono)">
                圆心 = 完美匹配 (Γ=0) · 顺时针转 0.5λ 回原点
              </text>
            </svg>

            <div className="t1-canvas-foot">
              <span className="num">蓝点：负载 z_L · 金点：走过 {lineLenLambda.toFixed(2)}λ 后的输入阻抗 z_in</span>
              <span className="t1-tone-focus">线性正切 → 圆周旋转</span>
            </div>
          </div>

          <div className="t1-ctrl-deck">
            <div className="t1-sub-ctrl">
              <div className="t1-slider-head">
                <span>归一化负载电阻 r = R / Z₀</span>
                <strong className="num">r = {rNorm.toFixed(2)}</strong>
              </div>
              <input
                type="range"
                min={0.1}
                max={4.0}
                step={0.05}
                value={rNorm}
                aria-label="归一化电阻 r"
                onChange={(e) => setRNorm(parseFloat(e.target.value))}
              />

              <div className="t1-slider-head" style={{ marginTop: 4 }}>
                <span>归一化负载电抗 x = X / Z₀</span>
                <strong className="num">{xNorm >= 0 ? `+j${xNorm.toFixed(2)}` : `−j${Math.abs(xNorm).toFixed(2)}`}</strong>
              </div>
              <input
                type="range"
                min={-3.0}
                max={3.0}
                step={0.05}
                value={xNorm}
                aria-label="归一化电抗 x"
                onChange={(e) => setXNorm(parseFloat(e.target.value))}
              />

              <div className="t1-slider-head" style={{ marginTop: 4 }}>
                <span>向信源移动的传输线长度 ℓ / λ</span>
                <strong className="num">{lineLenLambda.toFixed(2)} λ（转 {(lineLenLambda * 720).toFixed(0)}°）</strong>
              </div>
              <input
                type="range"
                min={0}
                max={0.5}
                step={0.01}
                value={lineLenLambda}
                aria-label="传输线长度"
                onChange={(e) => setLineLenLambda(parseFloat(e.target.value))}
              />

              <div className="t1-preset-row">
                <button
                  type="button"
                  className="ibtn sm ghost"
                  onClick={() => {
                    setRNorm(1.0);
                    setXNorm(0);
                    setLineLenLambda(0);
                  }}
                >
                  50Ω 匹配点
                </button>
                <button
                  type="button"
                  className="ibtn sm ghost"
                  onClick={() => {
                    setRNorm(0.5);
                    setXNorm(1.2);
                    setLineLenLambda(0.14);
                  }}
                >
                  感性天线失配
                </button>
                <button
                  type="button"
                  className="ibtn sm ghost"
                  onClick={() => {
                    setRNorm(0.25);
                    setXNorm(-0.8);
                    setLineLenLambda(0.25);
                  }}
                >
                  λ/4 阻抗倒置
                </button>
              </div>
            </div>

            <div className="t1-kpi-row t1-kpi-3">
              <div className="t1-kpi-box">
                <span>反射系数 |Γ|</span>
                <strong className="num">{smithRes.gammaMag.toFixed(3)}</strong>
              </div>
              <div className="t1-kpi-box">
                <span>电压驻波比 VSWR</span>
                <strong className="num">{smithRes.vswr > 50 ? '>50' : smithRes.vswr.toFixed(2)}</strong>
              </div>
              <div className="t1-kpi-box">
                <span>回波损耗 RL</span>
                <strong className="num">{smithRes.returnLossDb.toFixed(1)} dB</strong>
              </div>
            </div>

            <div className="t1-formula-box">
              <span className="t1-formula-kicker">换坐标后的几何不变量</span>
              <Formula tex={String.raw`|\Gamma(\ell)|\equiv|\Gamma_{\mathrm{L}}|,\quad \angle\Gamma(\ell)=\angle\Gamma_{\mathrm{L}}-4\pi\frac{\ell}{\lambda}`} />
            </div>

            <p className="t1-physics-copy">
              在直角阻抗平面里，沿无耗线移动需要计算复杂的复数双曲正切；一经莫比乌斯映射折入史密斯单位圆盘，整段传输线瞬间“拉直”为绕圆心等半径旋转——每走 0.25λ 恰好转 180°（阻抗倒置），每走 0.5λ 完美复原！
            </p>

            <blockquote className="t1-coda">
              <Sparkles size={13} className="t1-coda-ico" />
              <span>真正的高手遇到棘手非线性问题时，不硬算，而是先换一个把难题拉直的坐标系。</span>
            </blockquote>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * T4 · 对偶与傅里叶同构：三域同构交互台
 * ============================================================================ */

const T4_DOMAIN_TABS: { id: T4DomainId; label: string }[] = [
  { id: 'aperture-beam', label: '天线：口径 ↔ 波束' },
  { id: 'pulse-spectrum', label: '信号：脉冲 ↔ 频谱' },
  { id: 'delay-bandwidth', label: '信道：时延 ↔ 相干带宽' },
];

const T4_WINDOW_OPTIONS: { id: T4WindowId; label: string }[] = [
  { id: 'rect', label: '矩形均匀窗' },
  { id: 'cosine', label: '余弦收边窗' },
  { id: 'gaussian', label: '高斯平滑窗' },
];

export function T4FourierDualityStage() {
  const [domain, setDomain] = useState<T4DomainId>('aperture-beam');
  const [widthParam, setWidthParam] = useState<number>(0.65);
  const [windowId, setWindowId] = useState<T4WindowId>('rect');

  const res = useMemo(
    () => evaluateT4FourierDuality(domain, widthParam, windowId),
    [domain, widthParam, windowId],
  );

  const svg = useMemo(() => {
    const W = 540;
    const H = 418;
    const padL = 44;
    const padR = 20;
    const plotW = W - padL - padR;

    // Upper plot: Domain A g(x) for x in [-1, 1], amp in [0, 1]
    const topY0 = 36;
    const topH = 140;
    const topBase = topY0 + topH - 12;
    const topAmpH = topH - 26;
    const mapXLeft = (x: number) => padL + ((x + 1) / 2) * plotW;
    const mapYLeft = (a: number) => topBase - a * topAmpH;

    const leftLine = res.leftSamples
      .map((p) => `${mapXLeft(p.x).toFixed(1)},${mapYLeft(p.amp).toFixed(1)}`)
      .join(' ');
    const leftPoly =
      `M ${mapXLeft(-1).toFixed(1)},${topBase.toFixed(1)} ` +
      res.leftSamples
        .map((p) => `L ${mapXLeft(p.x).toFixed(1)},${mapYLeft(p.amp).toFixed(1)}`)
        .join(' ') +
      ` L ${mapXLeft(1).toFixed(1)},${topBase.toFixed(1)} Z`;

    // Lower plot: Fourier Dual |F(u)| in dB from 0 down to -48 dB
    const botY0 = 224;
    const botH = 160;
    const botTop = botY0 + 12;
    const botRangeH = botH - 24;
    const uMax = 5.5;
    const mapXRight = (u: number) => padL + ((u + uMax) / (2 * uMax)) * plotW;
    const mapYDb = (db: number) => botTop + (Math.min(48, Math.max(0, -db)) / 48) * botRangeH;

    const rightLine = res.rightSamples
      .map((p) => `${mapXRight(p.u).toFixed(1)},${mapYDb(p.magDb).toFixed(1)}`)
      .join(' ');

    const yMinus3 = mapYDb(-3);
    const ySll = mapYDb(res.peakSidelobeDb);
    const xBwLeft = mapXRight(-res.rightHalfPowerWidth / 2);
    const xBwRight = mapXRight(res.rightHalfPowerWidth / 2);

    return {
      W,
      H,
      padL,
      padR,
      plotW,
      topY0,
      topBase,
      botY0,
      botTop,
      botH,
      mapXLeft,
      mapXRight,
      mapYDb,
      leftLine,
      leftPoly,
      rightLine,
      yMinus3,
      ySll,
      xBwLeft,
      xBwRight,
    };
  }, [res]);

  return (
    <div className="t1-stage-wrap" data-testid="t4-fourier-stage">
      <div className="t1-eq-ribbon" aria-label="三大电子信息领域傅里叶对偶同构">
        <div className="t1-eq-cell">
          <span className="t1-eq-label">天线口径 ↔ 远场波束</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`E_{\mathrm{a}}(x')\;\xrightleftharpoons{\;\mathcal{F}\;}\;f(\sin\theta)`} />
          </div>
        </div>
        <div className="t1-eq-cell">
          <span className="t1-eq-label">发射脉冲 ↔ 频率谱线</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`g(t)\;\xrightleftharpoons{\;\mathcal{F}\;}\;G(f)`} />
          </div>
        </div>
        <div className="t1-eq-cell">
          <span className="t1-eq-label">多径时延 ↔ 相干带宽</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`\mathrm{PDP}(\tau)\;\xrightleftharpoons{\;\mathcal{F}\;}\;R_{H}(\Delta f)`} />
          </div>
        </div>
      </div>

      <div className="t1-act-bar">
        <div className="pub-seg" role="tablist" aria-label="切换傅里叶同构物理领域">
          {T4_DOMAIN_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              data-testid={`t4-domain-${t.id}`}
              aria-selected={domain === t.id}
              className={domain === t.id ? 'on' : ''}
              onClick={() => setDomain(t.id)}
            >
              <Waves size={13} />
              {t.label}
            </button>
          ))}
        </div>
        <span className="t1-act-hint">
          切换上方三个不同学科，底层傅里叶波形与测不准乘积一字不差！
        </span>
      </div>

      <div className="t1-split-grid">
        <div className="t1-canvas-shell">
          <div className="t1-canvas-topbar">
            <span className="num">T4 · 实时傅里叶对偶双联示波器</span>
            <span className="num">乘积 Δ₁ · Δ₂ = {res.uncertaintyProduct.toFixed(2)}</span>
          </div>

          <svg
            viewBox={`0 0 ${svg.W} ${svg.H}`}
            className="t1-svg"
            data-testid="t4-fourier-svg"
            role="img"
            aria-label={`${res.leftTitle} 与 ${res.rightTitle} 傅里叶对偶图`}
          >
            {/* Upper plot: Domain A */}
            <text x={svg.padL} y={20} fontSize="11" fill="#8ee9d9" fontFamily="var(--f-ui)">
              原域：{res.leftTitle}（宽 Δ₁ = {res.leftWidth.toFixed(2)}）
            </text>
            <line
              x1={svg.padL}
              y1={svg.topBase}
              x2={svg.W - svg.padR}
              y2={svg.topBase}
              stroke="rgba(165, 219, 219,0.32)"
            />
            <line
              x1={svg.mapXLeft(0)}
              y1={svg.topY0}
              x2={svg.mapXLeft(0)}
              y2={svg.topBase}
              stroke="rgba(165, 219, 219,0.16)"
              strokeDasharray="3 3"
            />
            <path d={svg.leftPoly} fill="rgba(94, 212, 190, 0.2)" />
            <polyline
              points={svg.leftLine}
              fill="none"
              stroke="#58d3be"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {/* Support width bracket */}
            <line
              x1={svg.mapXLeft(-widthParam)}
              y1={svg.topBase + 10}
              x2={svg.mapXLeft(widthParam)}
              y2={svg.topBase + 10}
              stroke="#ffbf78"
              strokeWidth="1.6"
            />
            <text
              x={svg.W - svg.padR}
              y={svg.topBase + 16}
              textAnchor="end"
              fontSize="9.5"
              fill="#7ca59f"
              fontFamily="var(--f-mono)"
            >
              {res.leftAxisLabel}
            </text>

            {/* Divider */}
            <line
              x1={svg.padL}
              y1={198}
              x2={svg.W - svg.padR}
              y2={198}
              stroke="rgba(165, 219, 219,0.2)"
            />

            {/* Lower plot: Fourier Dual in dB */}
            <text x={svg.padL} y={216} fontSize="11" fill="#96efe0" fontFamily="var(--f-ui)">
              对偶域：{res.rightTitle}（dB 刻度 · 主瓣宽 Δ₂ = {res.rightHalfPowerWidth.toFixed(2)}）
            </text>

            {/* dB horizontal grid */}
            {[0, -13.3, -25, -40].map((db) => {
              const gy = svg.mapYDb(db);
              return (
                <g key={db}>
                  <line
                    x1={svg.padL}
                    y1={gy}
                    x2={svg.W - svg.padR}
                    y2={gy}
                    stroke="rgba(165, 219, 219,0.14)"
                    strokeDasharray="3 4"
                  />
                  <text
                    x={svg.padL - 6}
                    y={gy + 3}
                    textAnchor="end"
                    fontSize="9.5"
                    fill="#7ca59f"
                    fontFamily="var(--f-mono)"
                  >
                    {db === -13.3 ? '-13' : db}
                  </text>
                </g>
              );
            })}

            {/* -3 dB half-power width highlight */}
            <line
              x1={svg.xBwLeft}
              y1={svg.yMinus3}
              x2={svg.xBwRight}
              y2={svg.yMinus3}
              stroke="#ffbf78"
              strokeWidth="2"
            />
            <circle cx={svg.xBwLeft} cy={svg.yMinus3} r="3" fill="#ffbf78" />
            <circle cx={svg.xBwRight} cy={svg.yMinus3} r="3" fill="#ffbf78" />

            {/* Peak sidelobe reference dashed line */}
            <line
              x1={svg.padL}
              y1={svg.ySll}
              x2={svg.W - svg.padR}
              y2={svg.ySll}
              stroke="rgba(240, 154, 126, 0.55)"
              strokeDasharray="5 3"
            />
            <text
              x={svg.W - svg.padR - 4}
              y={Math.max(svg.botTop + 14, svg.ySll - 5)}
              textAnchor="end"
              fontSize="10"
              fill="#f5b7a1"
              fontFamily="var(--f-mono)"
            >
              第一副瓣 SLL = {res.peakSidelobeDb.toFixed(1)} dB
            </text>

            {/* Dual spectrum / pattern curve */}
            <polyline
              points={svg.rightLine}
              fill="none"
              stroke="#80ead9"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />

            <text
              x={svg.W - svg.padR}
              y={svg.H - 12}
              textAnchor="end"
              fontSize="9.5"
              fill="#7ca59f"
              fontFamily="var(--f-mono)"
            >
              {res.rightAxisLabel}
            </text>
          </svg>

          <div className="t1-canvas-foot">
            <span className="num">压窄一侧必展宽另一侧 · 柔化边界必压低副瓣</span>
            <span className="t1-tone-boost">Δ₁ · Δ₂ = {res.uncertaintyProduct.toFixed(2)}</span>
          </div>
        </div>

        <div className="t1-ctrl-deck">
          <div className="t1-sub-ctrl">
            <div className="t1-slider-head">
              <span>原域宽度（口径 / 脉宽 / 时延扩展）</span>
              <strong className="num">Δ₁ = {res.leftWidth.toFixed(2)}</strong>
            </div>
            <input
              type="range"
              min={0.25}
              max={1.0}
              step={0.05}
              value={widthParam}
              aria-label="原域宽度"
              onChange={(e) => setWidthParam(parseFloat(e.target.value))}
            />
            <div className="t1-preset-row">
              <button
                type="button"
                className={`ibtn sm ${widthParam <= 0.35 ? 'pri' : 'ghost'}`}
                onClick={() => setWidthParam(0.3)}
              >
                窄口径 / 窄脉冲
              </button>
              <button
                type="button"
                className={`ibtn sm ${widthParam >= 0.9 ? 'pri' : 'ghost'}`}
                onClick={() => setWidthParam(0.95)}
              >
                大口径 / 长脉冲
              </button>
            </div>
          </div>

          <div className="t1-ctrl-group">
            <span className="t1-ctrl-label">边界加权窗形（控制对偶域副瓣涟漪）</span>
            <div className="t1-choice-row">
              {T4_WINDOW_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`t4-win-${opt.id}`}
                  className={`t1-choice-btn${windowId === opt.id ? ' is-active' : ''}`}
                  onClick={() => setWindowId(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="t1-kpi-row t1-kpi-3">
            <div className="t1-kpi-box">
              <span>对偶域主瓣 Δ₂</span>
              <strong className="num">{res.rightHalfPowerWidth.toFixed(2)}</strong>
            </div>
            <div className="t1-kpi-box">
              <span>测不准乘积</span>
              <strong className="num">{res.uncertaintyProduct.toFixed(2)}</strong>
            </div>
            <div className="t1-kpi-box">
              <span>峰值第一副瓣</span>
              <strong className="num">{res.peakSidelobeDb.toFixed(1)} dB</strong>
            </div>
          </div>

          <div className="t1-formula-box">
            <span className="t1-formula-kicker">当前物理领域傅里叶变换对</span>
            <Formula tex={res.dualityFormulaTex} />
          </div>

          <p className="t1-physics-copy">{res.physicsSummary}</p>

          <blockquote className="t1-coda">
            <Sparkles size={13} className="t1-coda-ico" />
            <span>{res.reflectionNote}</span>
          </blockquote>
        </div>
      </div>
    </div>
  );
}
