import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Compass,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Formula } from '../components/Formula.tsx';
import {
  evaluateSpatialEnvironment,
  evaluateTemporalConvolution,
  type SpatialEnvId,
  type TemporalInputId,
  type TemporalKernelId,
} from '../utils/t1ConvolutionEngine.ts';

type StageAct = 'space' | 'time';

const SPATIAL_ENV_OPTIONS: { id: SpatialEnvId; label: string; sub: string }[] = [
  { id: 'free-space', label: '自由空间 G₀', sub: '基准方向图' },
  { id: 'pec-mirror', label: '理想导体平面', sub: '改变源到平面的高度' },
  { id: 'parabolic-platform', label: '抛物面反射器', sub: '比较轴向场和波束宽度' },
  { id: 'cutoff-shield', label: '截止波导', sub: '观察截止以下的衰减' },
];

const TEMPORAL_INPUT_OPTIONS: { id: TemporalInputId; label: string }[] = [
  { id: 'steady-growth', label: '持续输入' },
  { id: 'burst-pulses', label: '间歇脉冲' },
  { id: 'resonant-rhythm', label: '周期输入' },
];

const TEMPORAL_KERNEL_OPTIONS: { id: TemporalKernelId; label: string }[] = [
  { id: 'short-memory', label: '短记忆快衰' },
  { id: 'long-accumulation', label: '长记忆积淀' },
  { id: 'resonant-platform', label: '衰减振荡' },
];

export function T1ConvolutionStage() {
  const [act, setAct] = useState<StageAct>('space');

  // --- Act 1: Spatial Green's Function State ---
  const [envId, setEnvId] = useState<SpatialEnvId>('pec-mirror');
  const [heightLambda, setHeightLambda] = useState<number>(0.25);
  const [waveAnimated, setWaveAnimated] = useState<boolean>(true);

  const spatialEval = useMemo(
    () => evaluateSpatialEnvironment(envId, heightLambda),
    [envId, heightLambda],
  );

  // --- Act 2: Temporal Causal Convolution State ---
  const [inputId, setInputId] = useState<TemporalInputId>('steady-growth');
  const [kernelId, setKernelId] = useState<TemporalKernelId>('long-accumulation');
  const [nowT, setNowT] = useState<number>(6.4);
  const [delayR, setDelayR] = useState<number>(1.4);
  const [extraPulses, setExtraPulses] = useState<number[]>([]);
  const [timePlaying, setTimePlaying] = useState<boolean>(false);

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number>(0);

  useEffect(() => {
    if (act !== 'time' || !timePlaying) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    lastTsRef.current = performance.now();
    const tick = (now: number) => {
      const dtSec = Math.min(0.06, Math.max(0, (now - lastTsRef.current) / 1000));
      lastTsRef.current = now;
      setNowT((prev) => {
        const next = prev + dtSec * 1.15;
        return next > 10.0 ? 0.5 : next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [act, timePlaying]);

  const temporalEval = useMemo(
    () => evaluateTemporalConvolution(inputId, kernelId, nowT, delayR, extraPulses),
    [inputId, kernelId, nowT, delayR, extraPulses],
  );

  // --- SVG Geometry for Act 1 (Space) ---
  const spaceSvg = useMemo(() => {
    const W = 540;
    const H = 408;
    const cx = 270;
    const cy = envId === 'pec-mirror' ? 226 : envId === 'parabolic-platform' ? 276 : 212;
    const maxR = envId === 'parabolic-platform' ? 232 : 162;

    // Build closed polar radiation lobe path anchored at (cx, cy)
    // theta = 0 points straight UP (zenith: -y in SVG)
    const pts = spatialEval.pattern.map((p) => {
      const r = p.normAmp * maxR;
      const x = cx + r * Math.sin(p.thetaRad);
      const y = cy - r * Math.cos(p.thetaRad);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const lobePath = pts.length > 0 ? `M ${pts[0]} L ${pts.slice(1).join(' L ')} Z` : '';

    // PEC conductor y-position & virtual mirror source position
    const pecGapPx = 30 + (heightLambda - 0.1) * 96; // 30px..92px
    const groundY = cy + pecGapPx;
    const mirrorY = groundY + pecGapPx;

    // Parabolic dish arc curving beneath focus (cx, cy): vertex at cy + 44
    const fDish = 44;
    const dishPts: string[] = [];
    for (let i = -24; i <= 24; i++) {
      const dx = i * 5.2; // -125..125
      const dy = fDish - (dx * dx) / (4 * fDish * 1.45);
      dishPts.push(`${(cx + dx).toFixed(1)},${(cy + dy).toFixed(1)}`);
    }
    const dishPath = `M ${dishPts[0]} L ${dishPts.slice(1).join(' L ')}`;

    return { W, H, cx, cy, maxR, lobePath, groundY, mirrorY, dishPath };
  }, [envId, heightLambda, spatialEval]);

  // --- SVG Geometry for Act 2 (Time) ---
  const timeSvg = useMemo(() => {
    const W = 540;
    const H = 424;
    const padL = 44;
    const padR = 20;
    const plotW = W - padL - padR;

    const samples = temporalEval.samples;
    let peakTop = 1.15;
    for (const s of samples) {
      if (Math.abs(s.x) > peakTop) peakTop = Math.abs(s.x);
      if (Math.abs(s.hFlipped) > peakTop) peakTop = Math.abs(s.hFlipped);
      if (Math.abs(s.integrand) > peakTop) peakTop = Math.abs(s.integrand);
    }

    // Upper plot: input x(τ), flipped kernel h(t - τ), and integrand product
    const topY0 = 34;
    const topH = 156;
    const topZero = topY0 + topH * 0.78;
    const topScale = (topH * 0.66) / Math.min(2.6, peakTop * 1.12);

    // Lower plot: accumulated y(t) and retarded echo y(t - R/c)
    const botY0 = 236;
    const botH = 148;
    const botZero = botY0 + botH * 0.80;
    const yNormMax = Math.max(1.05, temporalEval.peakY * 1.15);
    const botScale = (botH * 0.68) / yNormMax;

    const mapX = (tau: number) => padL + (tau / 10.0) * plotW;
    const mapTopY = (val: number) =>
      Math.max(topY0 + 6, Math.min(topY0 + topH - 4, topZero - val * topScale));
    const mapBotY = (val: number) =>
      Math.max(botY0 + 6, Math.min(botY0 + botH - 4, botZero - val * botScale));

    const nowPx = mapX(temporalEval.nowT);

    // Full x(τ) curve (faint future) & past x(τ) curve (solid emerald)
    const xFullLine = samples
      .map((s) => `${mapX(s.tau).toFixed(1)},${mapTopY(s.x).toFixed(1)}`)
      .join(' ');
    const pastSamples = samples.filter((s) => s.tau <= temporalEval.nowT + 1e-6);
    const xPastLine = pastSamples
      .map((s) => `${mapX(s.tau).toFixed(1)},${mapTopY(s.x).toFixed(1)}`)
      .join(' ');

    // Flipped kernel h(t - τ) on [0, nowT]
    const hFlippedLine = pastSamples
      .map((s) => `${mapX(s.tau).toFixed(1)},${mapTopY(s.hFlipped).toFixed(1)}`)
      .join(' ');

    // Integrand shaded polygon x(τ) * h(t - τ) on [0, nowT]
    const integrandPoly =
      pastSamples.length > 1
        ? `M ${mapX(pastSamples[0].tau).toFixed(1)},${topZero.toFixed(1)} ` +
          pastSamples
            .map((s) => `L ${mapX(s.tau).toFixed(1)},${mapTopY(s.integrand).toFixed(1)}`)
            .join(' ') +
          ` L ${mapX(pastSamples[pastSamples.length - 1].tau).toFixed(1)},${topZero.toFixed(1)} Z`
        : '';

    // Lower plot: full y(t') preview (faint), active y(t') up to nowT, retarded y(t'-R/c) up to nowT
    const yPreviewLine = samples
      .map((s) => `${mapX(s.tau).toFixed(1)},${mapBotY(s.y).toFixed(1)}`)
      .join(' ');
    const yPastLine = pastSamples
      .map((s) => `${mapX(s.tau).toFixed(1)},${mapBotY(s.y).toFixed(1)}`)
      .join(' ');
    const yRetardedLine = pastSamples
      .map((s) => `${mapX(s.tau).toFixed(1)},${mapBotY(s.yRetarded).toFixed(1)}`)
      .join(' ');

    const nowYpx = mapBotY(temporalEval.currentY);
    const retYpx = mapBotY(temporalEval.retardedY);
    const echoOriginPx = mapX(Math.max(0, temporalEval.nowT - temporalEval.delayR));

    return {
      W,
      H,
      padL,
      padR,
      plotW,
      topY0,
      topH,
      topZero,
      botY0,
      botH,
      botZero,
      nowPx,
      nowYpx,
      retYpx,
      echoOriginPx,
      xFullLine,
      xPastLine,
      hFlippedLine,
      integrandPoly,
      yPreviewLine,
      yPastLine,
      yRetardedLine,
      mapX,
    };
  }, [temporalEval]);

  const handleUpperTimelineClick = (e: React.MouseEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const rel = Math.max(0.03, Math.min(0.97, (e.clientX - rect.left) / rect.width));
    const tau = Number((rel * 10).toFixed(2));
    setExtraPulses((prev) => (prev.length >= 4 ? [...prev.slice(1), tau] : [...prev, tau]));
  };

  const lobeColors =
    spatialEval.statusTone === 'cancel'
      ? { stroke: '#e69b54', fill: 'rgba(245, 158, 11, 0.22)' }
      : spatialEval.statusTone === 'blocked'
        ? { stroke: '#f09a7e', fill: 'rgba(240, 154, 126, 0.22)' }
        : spatialEval.statusTone === 'focus'
          ? { stroke: '#80ead9', fill: 'rgba(128, 234, 217, 0.26)' }
          : { stroke: '#6cdbc9', fill: 'rgba(108, 219, 201, 0.22)' };

  return (
    <div className="t1-stage-wrap" data-testid="t1-convolution-stage">
      {/* Unified 3-equation intellectual ribbon */}
      <div className="t1-eq-ribbon" aria-label="空间格林函数、时间因果卷积与自由空间推迟势">
        <div className="t1-eq-cell">
          <span className="t1-eq-label">空间叠加 · 格林函数积分</span>
          <div className="t1-eq-math">
            <Formula
              tex={String.raw`\boldsymbol{A}(\boldsymbol{r})=\mu\iiint \boldsymbol{J}(\boldsymbol{r}')\,G(\boldsymbol{r},\boldsymbol{r}')\,\mathrm{d}V'`}
            />
          </div>
        </div>
        <div className="t1-eq-cell">
          <span className="t1-eq-label">时间卷积 · 线性时不变系统</span>
          <div className="t1-eq-math">
            <Formula
              tex={String.raw`y(t)=\int_{0}^{t} x(\tau)\,h(t-\tau)\,\mathrm{d}\tau`}
            />
          </div>
        </div>
        <div className="t1-eq-cell">
          <span className="t1-eq-label">自由空间 · 推迟磁矢位</span>
          <div className="t1-eq-math">
            <Formula
              tex={String.raw`\boldsymbol{A}(\boldsymbol{r},t)=\frac{\mu_0}{4\pi}\iiint \frac{\boldsymbol{J}(\boldsymbol{r}',\,t-R/c)}{R}\,\mathrm{d}V'`}
            />
          </div>
        </div>
      </div>

      {/* Dual-Act Stage Switcher */}
      <div className="t1-act-bar">
        <div className="pub-seg" role="tablist" aria-label="切换空间叠加与时间卷积">
          <button
            type="button"
            role="tab"
            data-testid="t1-act-space"
            aria-selected={act === 'space'}
            className={act === 'space' ? 'on' : ''}
            onClick={() => setAct('space')}
          >
            <Compass size={13} />
            第一幕 · 固定源，改变环境
          </button>
          <button
            type="button"
            role="tab"
            data-testid="t1-act-time"
            aria-selected={act === 'time'}
            className={act === 'time' ? 'on' : ''}
            onClick={() => setAct('time')}
          >
            <Clock size={13} />
            第二幕 · 比较记忆与传播延迟
          </button>
        </div>
        <span className="t1-act-hint">
          {act === 'space'
            ? '各图分别缩放。比较方向图形状和读数，留意观测方向。'
            : '先换记忆核，再调延迟。哪一步改变波形，哪一步只平移波形？'}
        </span>
      </div>

      {/* ==================== ACT 1: SPATIAL CONVOLUTION ==================== */}
      {act === 'space' && (
        <div className="t1-split-grid" role="tabpanel" aria-label="格林函数与边界条件">
          <div className="t1-canvas-shell">
            <div className="t1-canvas-topbar">
              <span className="num">ACT I · 空间格林函数观测台</span>
              <button
                type="button"
                className="t1-mini-btn"
                onClick={() => setWaveAnimated((v) => !v)}
                aria-label={waveAnimated ? '暂停波前扩散动画' : '恢复波前扩散动画'}
              >
                {waveAnimated ? <Pause size={12} /> : <Play size={12} />}
                {waveAnimated ? '暂停波前' : '播放波前'}
              </button>
            </div>

            <svg
              viewBox={`0 0 ${spaceSvg.W} ${spaceSvg.H}`}
              className={`t1-svg${waveAnimated ? '' : ' is-paused'}`}
              data-testid="t1-space-svg"
              role="img"
              aria-label={`空间格林函数可视化：${spatialEval.title}`}
            >
              <defs>
                <radialGradient id="t1SourceGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#ffe4bc" stopOpacity="0.95" />
                  <stop offset="55%" stopColor="#e69b54" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#e69b54" stopOpacity="0" />
                </radialGradient>
                <pattern id="t1Hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(165, 219, 219,0.38)" strokeWidth="1.4" />
                </pattern>
              </defs>

              {/* Polar reticle centered on phase center */}
              {[0.34, 0.67, 1.0].map((frac, idx) => (
                <circle
                  key={idx}
                  cx={spaceSvg.cx}
                  cy={spaceSvg.cy}
                  r={spaceSvg.maxR * frac}
                  fill="none"
                  stroke="rgba(165, 219, 219,0.14)"
                  strokeDasharray={idx === 2 ? 'none' : '3 4'}
                />
              ))}
              <line
                x1={spaceSvg.cx}
                y1={16}
                x2={spaceSvg.cx}
                y2={spaceSvg.H - 18}
                stroke="rgba(165, 219, 219,0.16)"
                strokeDasharray="3 4"
              />
              <line
                x1={32}
                y1={spaceSvg.cy}
                x2={spaceSvg.W - 32}
                y2={spaceSvg.cy}
                stroke="rgba(165, 219, 219,0.16)"
                strokeDasharray="3 4"
              />

              {/* Animated outgoing spherical phase ripples from J (suppressed outside cutoff) */}
              {envId !== 'cutoff-shield' &&
                [0, 1, 2].map((ring) => (
                  <circle
                    key={`wave-${ring}`}
                    cx={spaceSvg.cx}
                    cy={spaceSvg.cy}
                    r={28}
                    fill="none"
                    stroke="rgba(255, 191, 120, 0.34)"
                    strokeWidth="1.2"
                    className={`t1-wave-ring t1-wave-ring-${ring}`}
                  />
                ))}

              {/* Environment-specific physical boundary geometry */}
              {envId === 'pec-mirror' && (
                <g>
                  {/* PEC Conductor plane */}
                  <rect
                    x={44}
                    y={spaceSvg.groundY}
                    width={spaceSvg.W - 88}
                    height={10}
                    fill="url(#t1Hatch)"
                  />
                  <line
                    x1={44}
                    y1={spaceSvg.groundY}
                    x2={spaceSvg.W - 44}
                    y2={spaceSvg.groundY}
                    stroke="#d8eee8"
                    strokeWidth="2.2"
                  />
                  <text
                    x={spaceSvg.W - 48}
                    y={spaceSvg.groundY - 7}
                    textAnchor="end"
                    fontSize="10.5"
                    fill="#a4c6c1"
                    fontFamily="var(--f-mono)"
                  >
                    理想导体反射面 (PEC) · h = {heightLambda.toFixed(2)}λ
                  </text>

                  {/* Virtual image source −J symmetrically beneath conductor */}
                  {spaceSvg.mirrorY < spaceSvg.H - 10 && (
                    <g opacity="0.72">
                      <line
                        x1={spaceSvg.cx}
                        y1={spaceSvg.cy + 8}
                        x2={spaceSvg.cx}
                        y2={spaceSvg.mirrorY - 8}
                        stroke="rgba(223, 156, 108,0.45)"
                        strokeDasharray="4 4"
                      />
                      <line
                        x1={spaceSvg.cx - 16}
                        y1={spaceSvg.mirrorY}
                        x2={spaceSvg.cx + 16}
                        y2={spaceSvg.mirrorY}
                        stroke="#df9c6c"
                        strokeWidth="2.6"
                        strokeDasharray="4 3"
                      />
                      <circle cx={spaceSvg.cx} cy={spaceSvg.mirrorY} r="4.5" fill="#df9c6c" />
                      <text
                        x={spaceSvg.cx + 24}
                        y={spaceSvg.mirrorY + 4}
                        fontSize="11"
                        fill="#f0c09a"
                        fontFamily="var(--f-ui)"
                      >
                        反向镜像电流 −J
                      </text>
                    </g>
                  )}
                </g>
              )}

              {envId === 'parabolic-platform' && (
                <g>
                  {/* Golden Parabolic Reflector Dish behind focal feed J */}
                  <path
                    d={spaceSvg.dishPath}
                    fill="none"
                    stroke="#e69b54"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  {/* Collimated parallel phase rays bouncing upward from dish */}
                  {[-88, -44, 44, 88].map((dx) => {
                    const fDish = 44;
                    const yHit = spaceSvg.cy + (fDish - (dx * dx) / (4 * fDish * 1.45));
                    return (
                      <g key={dx} opacity="0.52">
                        <line
                          x1={spaceSvg.cx}
                          y1={spaceSvg.cy}
                          x2={spaceSvg.cx + dx}
                          y2={yHit}
                          stroke="#ffbf78"
                          strokeWidth="1"
                          strokeDasharray="3 3"
                        />
                        <line
                          x1={spaceSvg.cx + dx}
                          y1={yHit}
                          x2={spaceSvg.cx + dx}
                          y2={32}
                          stroke="#80ead9"
                          strokeWidth="1.15"
                          strokeDasharray="4 4"
                        />
                      </g>
                    );
                  })}
                  <text
                    x={spaceSvg.cx + 114}
                    y={spaceSvg.cy + 34}
                    fontSize="10.5"
                    fill="#ffbf78"
                    fontFamily="var(--f-ui)"
                  >
                    抛物面反射器 (D = 8λ)
                  </text>
                </g>
              )}

              {envId === 'cutoff-shield' && (
                <g>
                  {/* Metallic cutoff waveguide / enclosure walls */}
                  <rect x={162} y={76} width={12} height={216} fill="url(#t1Hatch)" stroke="#a4c6c1" strokeWidth="1.4" />
                  <rect x={366} y={76} width={12} height={216} fill="url(#t1Hatch)" stroke="#a4c6c1" strokeWidth="1.4" />
                  <rect x={162} y={280} width={216} height={12} fill="url(#t1Hatch)" stroke="#a4c6c1" strokeWidth="1.4" />
                  {/* Evanescent decay contours inside channel */}
                  {[36, 62, 92].map((r, i) => (
                    <circle
                      key={r}
                      cx={spaceSvg.cx}
                      cy={spaceSvg.cy}
                      r={r}
                      fill="none"
                      stroke="#f09a7e"
                      strokeWidth="1.3"
                      strokeDasharray="4 4"
                      opacity={0.62 - i * 0.18}
                    />
                  ))}
                  <text
                    x={spaceSvg.cx}
                    y={64}
                    textAnchor="middle"
                    fontSize="11"
                    fill="#f5b7a1"
                    fontFamily="var(--f-mono)"
                  >
                    f &lt; fc 截止区 · 场强按 e^(-αz) 指数衰减 (-28.2 dB)
                  </text>
                </g>
              )}

              {/* Computed real radiation field pattern lobe */}
              <path
                d={spaceSvg.lobePath}
                fill={lobeColors.fill}
                stroke={lobeColors.stroke}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />

              {/* Identical source J anchored at exact phase center across ALL 4 environments */}
              <g>
                <circle cx={spaceSvg.cx} cy={spaceSvg.cy} r="22" fill="url(#t1SourceGlow)" />
                <line
                  x1={spaceSvg.cx - 18}
                  y1={spaceSvg.cy}
                  x2={spaceSvg.cx + 18}
                  y2={spaceSvg.cy}
                  stroke="#ffebd0"
                  strokeWidth="3.4"
                  strokeLinecap="round"
                />
                <circle cx={spaceSvg.cx} cy={spaceSvg.cy} r="4.8" fill="#ffffff" stroke="#e69b54" strokeWidth="2" />
                <text
                  x={spaceSvg.cx + 26}
                  y={spaceSvg.cy - 8}
                  fontSize="11.5"
                  fontWeight="600"
                  fill="#ffebd0"
                  fontFamily="var(--f-ui)"
                >
                  电流源 J（恒定不变）
                </text>
              </g>

              {/* Cardinal orientation markers */}
              <text
                x={spaceSvg.cx + 8}
                y={26}
                fontSize="10.5"
                fill="#a4c6c1"
                fontFamily="var(--f-mono)"
              >
                0° 天顶方向
              </text>
              <text
                x={spaceSvg.W - 14}
                y={spaceSvg.cy - 6}
                textAnchor="end"
                fontSize="10"
                fill="#7ca59f"
                fontFamily="var(--f-mono)"
              >
                +90°
              </text>
            </svg>

            <div className="t1-canvas-foot">
              <span className="num">固定源激励，比较四种环境的近似模型</span>
              <span className={`t1-tone-${spatialEval.statusTone}`}>
                {spatialEval.statusTag}
              </span>
            </div>
          </div>

          {/* Act 1 Right Control & Insight Deck */}
          <div className="t1-ctrl-deck">
            <div className="t1-env-grid" role="group" aria-label="选择电磁环境格林函数">
              {SPATIAL_ENV_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`t1-env-${opt.id}`}
                  className={`t1-env-btn${envId === opt.id ? ' is-active' : ''}`}
                  onClick={() => setEnvId(opt.id)}
                >
                  <strong>{opt.label}</strong>
                  <span>{opt.sub}</span>
                </button>
              ))}
            </div>

            {envId === 'pec-mirror' && (
              <div className="t1-sub-ctrl">
                <div className="t1-slider-head">
                  <span>源到反射面高度 h / λ</span>
                  <strong className="num">{heightLambda.toFixed(2)} λ</strong>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={0.75}
                  step={0.01}
                  value={heightLambda}
                  aria-label="源到导体反射面高度 h/λ"
                  onChange={(e) => setHeightLambda(parseFloat(e.target.value))}
                />
                <div className="t1-preset-row">
                  <button
                    type="button"
                    className={`ibtn sm ${Math.abs(heightLambda - 0.25) < 0.02 ? 'pri' : 'ghost'}`}
                    onClick={() => setHeightLambda(0.25)}
                  >
                    h = 0.25λ
                  </button>
                  <button
                    type="button"
                    className={`ibtn sm ${Math.abs(heightLambda - 0.5) < 0.02 ? 'pri' : 'ghost'}`}
                    onClick={() => setHeightLambda(0.5)}
                  >
                    h = 0.50λ
                  </button>
                </div>
              </div>
            )}

            <div className="t1-kpi-row">
              <div className="t1-kpi-box">
                <span>峰值增益示意</span>
                <strong className="num">{spatialEval.peakGainDbi.toFixed(2)} dBi</strong>
              </div>
              <div className="t1-kpi-box">
                <span>天顶功率密度相对值</span>
                <strong className="num">
                  {spatialEval.relativePowerDb >= 0 ? '+' : ''}
                  {envId === 'pec-mirror' && spatialEval.zenithGainFactor === 0 ? '−∞' : spatialEval.relativePowerDb.toFixed(1)} dB
                </strong>
              </div>
            </div>

            <div className="t1-formula-box">
              <span className="t1-formula-kicker">传播核或对应的近似场表达式</span>
              <Formula tex={spatialEval.greenFormulaTex} />
            </div>

            <p className="t1-physics-copy">{spatialEval.physicsSummary}</p>

            <blockquote className="t1-coda">
              <Sparkles size={13} className="t1-coda-ico" />
              <span>{spatialEval.reflectionNote}</span>
            </blockquote>
          </div>
        </div>
      )}

      {/* ==================== ACT 2: TEMPORAL CAUSAL CONVOLUTION ==================== */}
      {act === 'time' && (
        <div className="t1-split-grid" role="tabpanel" aria-label="时间因果卷积交互舞台">
          <div className="t1-canvas-shell">
            <div className="t1-canvas-topbar">
              <span className="num">ACT II · 时间卷积与纯延迟</span>
              <div className="t1-topbar-actions">
                <button
                  type="button"
                  className="t1-mini-btn"
                  data-testid="t1-time-play"
                  onClick={() => setTimePlaying((v) => !v)}
                >
                  {timePlaying ? <Pause size={12} /> : <Play size={12} />}
                  {timePlaying ? '暂停演化' : '推进时间'}
                </button>
                <button
                  type="button"
                  className="t1-mini-btn"
                  onClick={() => {
                    setTimePlaying(false);
                    setNowT(6.4);
                    setDelayR(1.4);
                    setExtraPulses([]);
                  }}
                >
                  <RotateCcw size={12} />
                  重置
                </button>
              </div>
            </div>

            <svg
              viewBox={`0 0 ${timeSvg.W} ${timeSvg.H}`}
              className="t1-svg"
              data-testid="t1-time-svg"
              role="img"
              aria-label="时间卷积与传播延迟演化图"
            >
              {/* Subtle vertical grid lines */}
              {[0, 2, 4, 6, 8, 10].map((tick) => {
                const gx = timeSvg.mapX(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={gx}
                      x2={gx}
                      y1={timeSvg.topY0}
                      y2={timeSvg.botY0 + timeSvg.botH}
                      stroke="rgba(165, 219, 219,0.11)"
                      strokeDasharray="3 4"
                    />
                    <text
                      x={gx}
                      y={timeSvg.H - 12}
                      textAnchor="middle"
                      fontSize="10"
                      fill="#7ca59f"
                      fontFamily="var(--f-mono)"
                    >
                      t={tick}
                    </text>
                  </g>
                );
              })}

              {/* Upper plot baseline & labels */}
              <text
                x={timeSvg.padL}
                y={16}
                fontSize="10.5"
                fill="#a4c6c1"
                fontFamily="var(--f-ui)"
              >
                上栏　输入 x(τ) 与 h(t−τ)　阴影表示两者的乘积
              </text>
              <line
                x1={timeSvg.padL}
                x2={timeSvg.W - timeSvg.padR}
                y1={timeSvg.topZero}
                y2={timeSvg.topZero}
                stroke="rgba(165, 219, 219,0.28)"
              />

              {/* Integrand shaded overlap area x(τ)·h(t-τ) */}
              {timeSvg.integrandPoly && (
                <path
                  d={timeSvg.integrandPoly}
                  fill="rgba(255, 191, 120, 0.28)"
                  stroke="rgba(255, 191, 120, 0.68)"
                  strokeWidth="1.2"
                />
              )}

              {/* Faint full x(τ) into future */}
              <polyline
                points={timeSvg.xFullLine}
                fill="none"
                stroke="rgba(94, 212, 190, 0.25)"
                strokeWidth="1.4"
                strokeDasharray="4 4"
              />
              {/* Solid past x(τ) */}
              <polyline
                points={timeSvg.xPastLine}
                fill="none"
                stroke="#58d3be"
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              {/* Flipped memory kernel h(t-τ) */}
              <polyline
                points={timeSvg.hFlippedLine}
                fill="none"
                stroke="#ffbf78"
                strokeWidth="1.9"
                strokeDasharray="5 3"
                strokeLinejoin="round"
              />

              {/* Clickable overlay on upper plot to drop custom experience pulses */}
              <rect
                x={timeSvg.padL}
                y={timeSvg.topY0}
                width={timeSvg.plotW}
                height={timeSvg.topH}
                fill="transparent"
                style={{ cursor: 'crosshair' }}
                onClick={handleUpperTimelineClick}
              />

              {/* Divider between upper & lower plots */}
              <line
                x1={timeSvg.padL}
                x2={timeSvg.W - timeSvg.padR}
                y1={206}
                y2={206}
                stroke="rgba(165, 219, 219,0.18)"
              />
              <text
                x={timeSvg.padL}
                y={224}
                fontSize="10.5"
                fill="#a4c6c1"
                fontFamily="var(--f-ui)"
              >
                下栏　系统输出 y(t) 与延迟后的波形 y(t−R/c)
              </text>

              {/* Lower plot baseline */}
              <line
                x1={timeSvg.padL}
                x2={timeSvg.W - timeSvg.padR}
                y1={timeSvg.botZero}
                y2={timeSvg.botZero}
                stroke="rgba(165, 219, 219,0.28)"
              />

              {/* Full horizon preview of y(t') */}
              <polyline
                points={timeSvg.yPreviewLine}
                fill="none"
                stroke="rgba(128, 234, 217, 0.22)"
                strokeWidth="1.4"
                strokeDasharray="4 4"
              />
              {/* Retarded echo y(t' - R/c) */}
              <polyline
                points={timeSvg.yRetardedLine}
                fill="none"
                stroke="#e4a474"
                strokeWidth="1.9"
                strokeDasharray="5 3"
                strokeLinejoin="round"
              />
              {/* Active accumulated y(t') up to nowT */}
              <polyline
                points={timeSvg.yPastLine}
                fill="none"
                stroke="#80ead9"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />

              {/* Vertical golden cursor for "此刻 t" across both plots */}
              <line
                x1={timeSvg.nowPx}
                x2={timeSvg.nowPx}
                y1={timeSvg.topY0}
                y2={timeSvg.botY0 + timeSvg.botH}
                stroke="#ffbf78"
                strokeWidth="1.6"
                strokeDasharray="3 3"
              />
              <circle
                cx={timeSvg.nowPx}
                cy={timeSvg.nowYpx}
                r="5.2"
                fill="#ffbf78"
                stroke="#08252c"
                strokeWidth="2"
              />
              <circle
                cx={timeSvg.nowPx}
                cy={timeSvg.retYpx}
                r="4"
                fill="#e4a474"
                stroke="#08252c"
                strokeWidth="1.5"
              />

              {/* Propagation lag bracket R/c */}
              {delayR > 0.15 && timeSvg.nowPx - timeSvg.echoOriginPx > 14 && (
                <g>
                  <line
                    x1={timeSvg.echoOriginPx}
                    x2={timeSvg.nowPx}
                    y1={timeSvg.botY0 + 20}
                    y2={timeSvg.botY0 + 20}
                    stroke="#e4a474"
                    strokeWidth="1.2"
                  />
                  <text
                    x={(timeSvg.echoOriginPx + timeSvg.nowPx) / 2}
                    y={timeSvg.botY0 + 14}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#f2c6a2"
                    fontFamily="var(--f-mono)"
                  >
                    推迟 R/c = {delayR.toFixed(1)}
                  </text>
                </g>
              )}

              <text
                x={Math.min(timeSvg.W - 56, Math.max(timeSvg.padL + 36, timeSvg.nowPx))}
                y={timeSvg.topY0 + 6}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="600"
                fill="#ffe4bc"
                fontFamily="var(--f-mono)"
              >
                此刻 t = {temporalEval.nowT.toFixed(1)}
              </text>
            </svg>

            <div className="t1-canvas-foot">
              <span className="num">点击上栏时间轴可叠加输入脉冲（已叠加 {extraPulses.length} 次）</span>
              <span className="t1-tone-boost">因果律：仅 τ ≤ t 参与积分</span>
            </div>
          </div>

          {/* Act 2 Right Control & Insight Deck */}
          <div className="t1-ctrl-deck">
            <div className="t1-sub-ctrl">
              <div className="t1-slider-head">
                <span>当下时刻游标 t</span>
                <strong className="num">t = {nowT.toFixed(1)}</strong>
              </div>
              <input
                type="range"
                min={0.5}
                max={10.0}
                step={0.1}
                value={nowT}
                aria-label="当下时刻 t"
                onChange={(e) => {
                  setTimePlaying(false);
                  setNowT(parseFloat(e.target.value));
                }}
              />
            </div>

            <div className="t1-ctrl-group">
              <span className="t1-ctrl-label">过往输入轨迹 x(τ)</span>
              <div className="t1-choice-row">
                {TEMPORAL_INPUT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`t1-choice-btn${inputId === opt.id ? ' is-active' : ''}`}
                    onClick={() => setInputId(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="t1-ctrl-group">
              <span className="t1-ctrl-label">系统冲激响应 h(t)</span>
              <div className="t1-choice-row">
                {TEMPORAL_KERNEL_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`t1-kernel-${opt.id}`}
                    className={`t1-choice-btn${kernelId === opt.id ? ' is-active' : ''}`}
                    onClick={() => setKernelId(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="t1-sub-ctrl">
              <div className="t1-slider-head">
                <span>远方观测推迟时间 R / c</span>
                <strong className="num">{delayR.toFixed(1)} 单位</strong>
              </div>
              <input
                type="range"
                min={0}
                max={2.8}
                step={0.1}
                value={delayR}
                aria-label="推迟时间 R/c"
                onChange={(e) => setDelayR(parseFloat(e.target.value))}
              />
            </div>

            <div className="t1-kpi-row t1-kpi-3">
              <div className="t1-kpi-box">
                <span>当前输出 y(t)</span>
                <strong className="num">{temporalEval.currentY.toFixed(2)}</strong>
              </div>
              <div className="t1-kpi-box">
                <span title="积分中取绝对值后，τ 早于 t − 0.5 的部分占全部面积的比例">早期输入绝对面积占比</span>
                <strong className="num">{temporalEval.historySharePercent.toFixed(0)}%</strong>
              </div>
              <div className="t1-kpi-box">
                <span>延迟后的输出</span>
                <strong className="num">{temporalEval.retardedY.toFixed(2)}</strong>
              </div>
            </div>

            <div className="t1-formula-box">
              <span className="t1-formula-kicker">当前系统记忆核 h(t)</span>
              <Formula tex={temporalEval.kernelFormulaTex} />
            </div>

            <p className="t1-physics-copy">{temporalEval.physicsSummary}</p>

            <blockquote className="t1-coda">
              <Sparkles size={13} className="t1-coda-ico" />
              <span>{temporalEval.reflectionNote}</span>
            </blockquote>
          </div>
        </div>
      )}
    </div>
  );
}
