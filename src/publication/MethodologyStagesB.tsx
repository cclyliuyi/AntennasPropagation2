import { useMemo, useState } from 'react';
import {
  Activity,
  CloudRain,
  Layers,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import { Formula } from '../components/Formula.tsx';
import {
  evaluateT5Balloon,
  evaluateT5ChuAndNoise,
  evaluateT6Pareto,
  evaluateT7MimoModes,
  evaluateT8Diversity,
  evaluateT8Ruze,
  type T6ParetoMode,
} from '../utils/methodologyStagesEngine.ts';

/* ============================================================================
 * T5 · 守恒铁律与“没有免费午餐”：4π 气球守恒 + Chu 带宽下界 & 热噪双重打击
 * ============================================================================ */

export function T5ConservationStage() {
  const [act, setAct] = useState<'balloon' | 'limits'>('balloon');
  const [beamwidthDeg, setBeamwidthDeg] = useState<number>(52);
  const [ka, setKa] = useState<number>(0.42);
  const [rainLossDb, setRainLossDb] = useState<number>(6.0);

  const balloon = useMemo(() => evaluateT5Balloon(beamwidthDeg), [beamwidthDeg]);
  const limits = useMemo(() => evaluateT5ChuAndNoise(ka, rainLossDb), [ka, rainLossDb]);

  // Act 1 Polar SVG geometry
  const polarSvg = useMemo(() => {
    const W = 540;
    const H = 408;
    const cx = 270;
    const cy = 224;
    const maxR = 178;
    const isoR = 0.38 * maxR;

    const pts = balloon.polarPoints.map((p) => {
      const r = p.normR * maxR;
      const x = cx + r * Math.sin(p.thetaRad);
      const y = cy - r * Math.cos(p.thetaRad);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const lobePath = pts.length > 0 ? `M ${pts[0]} L ${pts.slice(1).join(' L ')} Z` : '';

    const halfRad = ((balloon.beamwidthDeg * 0.5) * Math.PI) / 180;
    const rayR = Math.min(maxR, (balloon.polarPoints[Math.floor(balloon.polarPoints.length / 2)]?.normR ?? 0.5) * maxR + 14);
    const xL = cx - rayR * Math.sin(halfRad);
    const yL = cy - rayR * Math.cos(halfRad);
    const xR = cx + rayR * Math.sin(halfRad);
    const yR = cy - rayR * Math.cos(halfRad);

    return { W, H, cx, cy, maxR, isoR, lobePath, xL, yL, xR, yR };
  }, [balloon]);

  // Act 2 Dual Limits SVG geometry
  const limitsSvg = useMemo(() => {
    const W = 540;
    const H = 414;
    const padL = 48;
    const padR = 24;
    const plotW = W - padL - padR;

    // Upper plot: Chu max FBW (%) vs ka (0.15..1.4)
    const topY0 = 36;
    const topH = 148;
    const mapKaX = (val: number) => padL + ((val - 0.15) / (1.4 - 0.15)) * plotW;
    const mapFbwY = (pct: number) => topY0 + topH - (Math.min(100, pct) / 100) * topH;

    const chuLine = limits.chuCurve
      .map((p) => `${mapKaX(p.ka).toFixed(1)},${mapFbwY(p.fbwPct).toFixed(1)}`)
      .join(' ');
    const forbiddenPoly =
      `M ${padL},${topY0} ` +
      limits.chuCurve
        .map((p) => `L ${mapKaX(p.ka).toFixed(1)},${mapFbwY(p.fbwPct).toFixed(1)}`)
        .join(' ') +
      ` L ${padL + plotW},${topY0} Z`;

    return { W, H, padL, padR, plotW, topY0, topH, mapKaX, mapFbwY, chuLine, forbiddenPoly };
  }, [limits]);

  return (
    <div className="t1-stage-wrap" data-testid="t5-conservation-stage">
      <div className="t1-eq-ribbon" aria-label="4π 守恒、Chu 极限与基尔霍夫热噪声定律">
        <div className="t1-eq-cell">
          <span className="t1-eq-label">能量气球 · 4π 严格守恒</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`\iint_{4\pi} D(\theta,\varphi)\,\mathrm{d}\Omega \equiv 4\pi`} />
          </div>
        </div>
        <div className="t1-eq-cell">
          <span className="t1-eq-label">小天线代价 · Chu-Harrington 墙</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`Q_{\min}=\frac{1}{(ka)^{3}}+\frac{1}{ka}`} />
          </div>
        </div>
        <div className="t1-eq-cell">
          <span className="t1-eq-label">损耗必生噪 · 基尔霍夫双重打击</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`T_{\mathrm{sky}}=T_{\mathrm{m}}\!\left(1-\frac{1}{L}\right)+\frac{T_{\mathrm{cos}}}{L}`} />
          </div>
        </div>
      </div>

      <div className="t1-act-bar">
        <div className="pub-seg" role="tablist" aria-label="切换 T5 守恒双幕">
          <button
            type="button"
            role="tab"
            data-testid="t5-act-balloon"
            aria-selected={act === 'balloon'}
            className={act === 'balloon' ? 'on' : ''}
            onClick={() => setAct('balloon')}
          >
            <Scale size={13} />
            第一幕 · 4π 能量气球（无源增益的真相）
          </button>
          <button
            type="button"
            role="tab"
            data-testid="t5-act-limits"
            aria-selected={act === 'limits'}
            className={act === 'limits' ? 'on' : ''}
            onClick={() => setAct('limits')}
          >
            <CloudRain size={13} />
            第二幕 · Chu 带宽悬崖 &amp; 雨衰热噪双重打击
          </button>
        </div>
        <span className="t1-act-hint">
          {act === 'balloon'
            ? '把波束捏窄观察方向性暴涨，同时紧盯全空间总积分是否恒为 100.0%'
            : '缩小天线电尺寸 ka 看带宽坍塌，加大雨衰 L 看信号与热噪的双重扣分'}
        </span>
      </div>

      {act === 'balloon' ? (
        <div className="t1-split-grid">
          <div className="t1-canvas-shell">
            <div className="t1-canvas-topbar">
              <span className="num">ACT I · 3D 立体角气球切面（虚线圆 = 0 dBi 全向球）</span>
              <span className="num">∬ D dΩ / 4π = {(balloon.integralOver4Pi * 100).toFixed(1)}%</span>
            </div>

            <svg
              viewBox={`0 0 ${polarSvg.W} ${polarSvg.H}`}
              className="t1-svg"
              data-testid="t5-balloon-svg"
              role="img"
              aria-label={`波束宽度 ${balloon.beamwidthDeg} 度的 4π 守恒方向图`}
            >
              {/* Reticle rings */}
              {[0.38, 0.68, 0.96].map((f, idx) => (
                <circle
                  key={idx}
                  cx={polarSvg.cx}
                  cy={polarSvg.cy}
                  r={polarSvg.maxR * f}
                  fill="none"
                  stroke={idx === 0 ? 'rgba(255, 191, 120, 0.55)' : 'rgba(165, 219, 219,0.14)'}
                  strokeDasharray={idx === 0 ? '5 4' : '3 4'}
                  strokeWidth={idx === 0 ? 1.4 : 1}
                />
              ))}
              <line
                x1={polarSvg.cx}
                y1={24}
                x2={polarSvg.cx}
                y2={polarSvg.H - 18}
                stroke="rgba(165, 219, 219,0.16)"
                strokeDasharray="3 4"
              />
              <line
                x1={42}
                y1={polarSvg.cy}
                x2={polarSvg.W - 42}
                y2={polarSvg.cy}
                stroke="rgba(165, 219, 219,0.16)"
                strokeDasharray="3 4"
              />

              {/* Half-power sector rays */}
              {balloon.beamwidthDeg < 175 && (
                <g opacity="0.72">
                  <line
                    x1={polarSvg.cx}
                    y1={polarSvg.cy}
                    x2={polarSvg.xL}
                    y2={polarSvg.yL}
                    stroke="#ffbf78"
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                  />
                  <line
                    x1={polarSvg.cx}
                    y1={polarSvg.cy}
                    x2={polarSvg.xR}
                    y2={polarSvg.yR}
                    stroke="#ffbf78"
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                  />
                </g>
              )}

              {/* Polar radiation balloon lobe */}
              <path
                d={polarSvg.lobePath}
                fill="rgba(128, 234, 217, 0.26)"
                stroke="#80ead9"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />

              {/* Antenna phase center */}
              <circle cx={polarSvg.cx} cy={polarSvg.cy} r="4.5" fill="#ffebd0" stroke="#e69b54" strokeWidth="1.8" />

              <text x={polarSvg.cx + polarSvg.isoR + 6} y={polarSvg.cy + 14} fontSize="10" fill="#ffe4bc" fontFamily="var(--f-mono)">
                0 dBi 全向参考球
              </text>
              <text x={polarSvg.cx} y={24} textAnchor="middle" fontSize="11" fill="#96efe0" fontFamily="var(--f-mono)">
                峰值方向性 D₀ = +{balloon.peakDirectivityDbi.toFixed(1)} dBi（{balloon.peakDirectivityLinear.toFixed(1)}×）
              </text>
              <text x={20} y={polarSvg.H - 14} fontSize="10.5" fill="#a4c6c1" fontFamily="var(--f-ui)">
                主瓣变尖的每一份增益，都严格来自侧向与背向的“抽空”
              </text>
            </svg>

            <div className="t1-canvas-foot">
              <span className="num">有效覆盖立体角占比：{balloon.coveragePct < 1 ? balloon.coveragePct.toFixed(2) : balloon.coveragePct.toFixed(1)}%</span>
              <span className="t1-tone-focus">总能量恒等 4π（100.0%）</span>
            </div>
          </div>

          <div className="t1-ctrl-deck">
            <div className="t1-sub-ctrl">
              <div className="t1-slider-head">
                <span>半功率波束宽度 θ_3dB</span>
                <strong className="num">{beamwidthDeg}°</strong>
              </div>
              <input
                type="range"
                min={8}
                max={180}
                step={2}
                value={beamwidthDeg}
                aria-label="半功率波束宽度"
                onChange={(e) => setBeamwidthDeg(parseInt(e.target.value, 10))}
              />
              <div className="t1-preset-row">
                <button
                  type="button"
                  className={`ibtn sm ${beamwidthDeg >= 176 ? 'pri' : 'ghost'}`}
                  onClick={() => setBeamwidthDeg(180)}
                >
                  180° 全向球 (0 dBi)
                </button>
                <button
                  type="button"
                  className={`ibtn sm ${Math.abs(beamwidthDeg - 60) <= 4 ? 'pri' : 'ghost'}`}
                  onClick={() => setBeamwidthDeg(60)}
                >
                  60° 扇区波束
                </button>
                <button
                  type="button"
                  className={`ibtn sm ${beamwidthDeg <= 18 ? 'pri' : 'ghost'}`}
                  onClick={() => setBeamwidthDeg(16)}
                >
                  16° 窄笔波束
                </button>
              </div>
            </div>

            <div className="t1-kpi-row t1-kpi-3">
              <div className="t1-kpi-box">
                <span>峰值方向性 D₀</span>
                <strong className="num">{balloon.peakDirectivityDbi.toFixed(1)} dBi</strong>
              </div>
              <div className="t1-kpi-box">
                <span>有效覆盖占比</span>
                <strong className="num">
                  {balloon.coveragePct < 1 ? balloon.coveragePct.toFixed(2) : balloon.coveragePct.toFixed(1)}%
                </strong>
              </div>
              <div className="t1-kpi-box">
                <span>4π 积分守恒校验</span>
                <strong className="num">{(balloon.integralOver4Pi * 100).toFixed(1)}%</strong>
              </div>
            </div>

            <div className="t1-formula-box">
              <span className="t1-formula-kicker">方向性与波束立体角反比铁律</span>
              <Formula tex={String.raw`D_{0}=\frac{4\pi}{\Omega_{\mathrm{A}}}\;\Longrightarrow\;D_{0}\cdot\frac{\Omega_{\mathrm{A}}}{4\pi}\equiv 1`} />
            </div>

            <p className="t1-physics-copy">{balloon.physicsSummary}</p>

            <blockquote className="t1-coda">
              <Sparkles size={13} className="t1-coda-ico" />
              <span>{balloon.reflectionNote}</span>
            </blockquote>
          </div>
        </div>
      ) : (
        <div className="t1-split-grid">
          <div className="t1-canvas-shell">
            <div className="t1-canvas-topbar">
              <span className="num">ACT II · 两条铁墙：Chu 带宽极限 &amp; 热噪双重打击</span>
              <span className="num">ka = {ka.toFixed(2)} · 雨衰 L = {rainLossDb.toFixed(1)} dB</span>
            </div>

            <svg
              viewBox={`0 0 ${limitsSvg.W} ${limitsSvg.H}`}
              className="t1-svg"
              data-testid="t5-limits-svg"
              role="img"
              aria-label="Chu 带宽极限曲线与雨衰热噪声双重打击对比"
            >
              {/* Upper panel: Chu Limit */}
              <text x={limitsSvg.padL} y={20} fontSize="11" fill="#96efe0" fontFamily="var(--f-ui)">
                上栏：Chu-Harrington 极限 — 天线电尺寸 ka 越小，带宽上限呈三次方崩塌
              </text>
              <path d={limitsSvg.forbiddenPoly} fill="rgba(240, 154, 126, 0.14)" />
              <text
                x={limitsSvg.padL + 110}
                y={limitsSvg.topY0 + 36}
                fontSize="10.5"
                fill="#f5b7a1"
                fontFamily="var(--f-ui)"
              >
                物理禁区（任何无源小天线都无法突破）
              </text>

              {[0, 25, 50, 75, 100].map((pct) => {
                const y = limitsSvg.mapFbwY(pct);
                return (
                  <g key={pct}>
                    <line
                      x1={limitsSvg.padL}
                      y1={y}
                      x2={limitsSvg.padL + limitsSvg.plotW}
                      y2={y}
                      stroke="rgba(165, 219, 219,0.14)"
                      strokeDasharray="3 4"
                    />
                    <text x={limitsSvg.padL - 6} y={y + 3} textAnchor="end" fontSize="9.5" fill="#7ca59f" fontFamily="var(--f-mono)">
                      {pct}%
                    </text>
                  </g>
                );
              })}

              <polyline points={limitsSvg.chuLine} fill="none" stroke="#80ead9" strokeWidth="2.4" />
              {[0.2, 0.5, 0.8, 1.1, 1.4].map((kv) => (
                <text
                  key={kv}
                  x={limitsSvg.mapKaX(kv)}
                  y={limitsSvg.topY0 + limitsSvg.topH + 14}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill="#7ca59f"
                  fontFamily="var(--f-mono)"
                >
                  ka={kv.toFixed(1)}
                </text>
              ))}
              <circle
                cx={limitsSvg.mapKaX(limits.ka)}
                cy={limitsSvg.mapFbwY(limits.maxFbwPct)}
                r="6"
                fill="#ffbf78"
                stroke="#08252c"
                strokeWidth="2"
              />
              <text
                x={Math.min(limitsSvg.W - 150, Math.max(limitsSvg.padL + 8, limitsSvg.mapKaX(limits.ka) + 10))}
                y={Math.max(limitsSvg.topY0 + 16, limitsSvg.mapFbwY(limits.maxFbwPct) - 14)}
                fontSize="10.5"
                fontWeight="600"
                fill="#ffe4bc"
                stroke="#08252c"
                strokeWidth="3.5"
                paintOrder="stroke"
                fontFamily="var(--f-mono)"
              >
                FBW ≤ {limits.maxFbwPct.toFixed(1)}% (Q={limits.qMin.toFixed(1)})
              </text>

              {/* Divider */}
              <line
                x1={limitsSvg.padL}
                y1={208}
                x2={limitsSvg.W - limitsSvg.padR}
                y2={208}
                stroke="rgba(165, 219, 219,0.2)"
              />

              {/* Lower panel: Kirchhoff Thermal Noise Double-Hit Bar */}
              <text x={limitsSvg.padL} y={230} fontSize="11" fill="#ffbf78" fontFamily="var(--f-ui)">
                下栏：基尔霍夫热噪双重打击 — 衰减 L 不仅吃掉信号，还把晴空 30 K 加热成黑体噪声！
              </text>

              {/* Stacked bar (scale: 0..22 dB) */}
              <g transform={`translate(${limitsSvg.padL}, 256)`}>
                <text x="0" y="0" fontSize="10.5" fill="#d8eee8" fontFamily="var(--f-ui)">
                  晴空参考：T_sys = {limits.clearSysTempK.toFixed(0)} K（天线 30 K + 接收机 50 K）
                </text>
                <rect x="0" y="10" width="468" height="18" rx="3" fill="rgba(94, 212, 190, 0.25)" stroke="#58d3be" />
                <text x="8" y="23" fontSize="10" fill="#a7f3d0" fontFamily="var(--f-mono)">
                  基准链路余量 0 dB 损耗
                </text>

                <text x="0" y="54" fontSize="10.5" fill="#d8eee8" fontFamily="var(--f-ui)">
                  雨天实测：T_sys 飙升至 {limits.rainSysTempK.toFixed(0)} K → 总 SNR 跌落 {limits.totalSnrDropDb.toFixed(1)} dB
                </text>
                <rect x="0" y="64" width="468" height="24" rx="3" fill="rgba(165, 219, 219,0.12)" />
                {/* Signal attenuation portion */}
                <rect
                  x="0"
                  y="64"
                  width={Math.min(468, (limits.rainLossDb / 20) * 468)}
                  height="24"
                  rx="3"
                  fill="#80ead9"
                />
                {/* Extra thermal noise penalty portion */}
                <rect
                  x={Math.min(468, (limits.rainLossDb / 20) * 468)}
                  y="64"
                  width={Math.max(0, Math.min(468 - (limits.rainLossDb / 20) * 468, (limits.extraNoisePenaltyDb / 20) * 468))}
                  height="24"
                  rx="2"
                  fill="#f09a7e"
                />
                <text x="0" y="108" fontSize="10" fill="#96efe0" fontFamily="var(--f-mono)">
                  ■ 蓝段：信号衰减 −{limits.rainLossDb.toFixed(1)} dB
                </text>
                <text x="195" y="108" fontSize="10" fill="#f5b7a1" fontFamily="var(--f-mono)">
                  ■ 红段：热噪抬升 −{limits.extraNoisePenaltyDb.toFixed(1)} dB
                </text>
              </g>
            </svg>

            <div className="t1-canvas-foot">
              <span className="num">物理界线从不让步：体积换带宽 · 损耗必添热噪</span>
              <span className="t1-tone-blocked">总 SNR 跌落 −{limits.totalSnrDropDb.toFixed(1)} dB</span>
            </div>
          </div>

          <div className="t1-ctrl-deck">
            <div className="t1-sub-ctrl">
              <div className="t1-slider-head">
                <span>电小天线包络尺寸 ka = 2πa / λ</span>
                <strong className="num">ka = {ka.toFixed(2)}</strong>
              </div>
              <input
                type="range"
                min={0.18}
                max={1.3}
                step={0.02}
                value={ka}
                aria-label="电尺寸 ka"
                onChange={(e) => setKa(parseFloat(e.target.value))}
              />
            </div>

            <div className="t1-sub-ctrl">
              <div className="t1-slider-head">
                <span>大气 / 雨衰吸收损耗 L (dB)</span>
                <strong className="num">{rainLossDb.toFixed(1)} dB</strong>
              </div>
              <input
                type="range"
                min={0}
                max={12}
                step={0.5}
                value={rainLossDb}
                aria-label="雨衰损耗 L"
                onChange={(e) => setRainLossDb(parseFloat(e.target.value))}
              />
            </div>

            <div className="t1-kpi-row t1-kpi-3">
              <div className="t1-kpi-box">
                <span>Chu 品质因数 Q_min</span>
                <strong className="num">{limits.qMin.toFixed(1)}</strong>
              </div>
              <div className="t1-kpi-box">
                <span>最大相对带宽</span>
                <strong className="num">{limits.maxFbwPct.toFixed(1)}%</strong>
              </div>
              <div className="t1-kpi-box">
                <span>雨天总 SNR 跌落</span>
                <strong className="num">−{limits.totalSnrDropDb.toFixed(1)} dB</strong>
              </div>
            </div>

            <p className="t1-physics-copy">
              当雨衰达到 {limits.rainLossDb.toFixed(1)} dB 时，低温卫星接收链路（晴空系统噪声仅 {limits.clearSysTempK.toFixed(0)} K）会因雨滴热辐射激增至 {limits.rainSysTempK.toFixed(0)} K，额外扣除 {limits.extraNoisePenaltyDb.toFixed(1)} dB 信噪比——这就是为何卫星链路总恶化量远大于雨衰本身。
            </p>

            <blockquote className="t1-coda">
              <Sparkles size={13} className="t1-coda-ico" />
              <span>所有“既想极小体积又想超宽带”或“只算衰减不算生噪”的方案，都会第一时间撞上物理守恒铁墙。</span>
            </blockquote>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * T6 · 帕累托最优边界与“破缺即生机”
 * ============================================================================ */

export function T6ParetoStage() {
  const [mode, setMode] = useState<T6ParetoMode>('array-sll');
  const [sllAbsDb, setSllAbsDb] = useState<number>(25);
  const [edgeTaperDb, setEdgeTaperDb] = useState<number>(11);

  const res = useMemo(
    () => evaluateT6Pareto(mode, mode === 'array-sll' ? sllAbsDb : edgeTaperDb),
    [mode, sllAbsDb, edgeTaperDb],
  );

  const svg = useMemo(() => {
    const W = 540;
    const H = 408;
    const padL = 56;
    const padR = 26;
    const padT = 40;
    const padB = 54;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const xMin = mode === 'array-sll' ? 12 : 55;
    const xMax = mode === 'array-sll' ? 46 : 100;
    const yMin = mode === 'array-sll' ? 7 : 55;
    const yMax = mode === 'array-sll' ? 17 : 102;

    const mapX = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
    const mapY = (y: number) => padT + plotH - ((y - yMin) / (yMax - yMin)) * plotH;

    const frontierLine = res.frontier
      .map((p) => `${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`)
      .join(' ');

    // Forbidden zone polygon:
    // For array-sll (smaller HPBW y is better, larger SLL x is better): forbidden is BELOW/RIGHT of curve!
    // For dish-taper (larger η_sp x and larger η_ill y are BOTH better): forbidden is ABOVE/RIGHT of curve!
    const forbiddenPoly =
      mode === 'array-sll'
        ? `M ${mapX(res.frontier[0].x).toFixed(1)},${(padT + plotH).toFixed(1)} ` +
          res.frontier.map((p) => `L ${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`).join(' ') +
          ` L ${(padL + plotW).toFixed(1)},${(padT + plotH).toFixed(1)} Z`
        : `M ${mapX(res.frontier[0].x).toFixed(1)},${padT.toFixed(1)} ` +
          `L ${(padL + plotW).toFixed(1)},${padT.toFixed(1)} ` +
          `L ${(padL + plotW).toFixed(1)},${mapY(res.frontier[res.frontier.length - 1].y).toFixed(1)} ` +
          res.frontier
            .slice()
            .reverse()
            .map((p) => `L ${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`)
            .join(' ') +
          ' Z';

    return { W, H, padL, padR, padT, padB, plotW, plotH, xMin, xMax, yMin, yMax, mapX, mapY, frontierLine, forbiddenPoly };
  }, [mode, res]);

  return (
    <div className="t1-stage-wrap" data-testid="t6-pareto-stage">
      <div className="t1-eq-ribbon" aria-label="帕累托最优前沿与工程折衷方程">
        <div className="t1-eq-cell">
          <span className="t1-eq-label">阵列前沿 · 切比雪夫极限</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`\min\;\mathrm{HPBW}\quad\text{s.t.}\;\mathrm{SLL}\le -R_{\mathrm{dB}}`} />
          </div>
        </div>
        <div className="t1-eq-cell">
          <span className="t1-eq-label">反射面折衷 · 截获 × 均匀</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`\eta_{\mathrm{a}}=\eta_{\mathrm{sp}}(T)\cdot\eta_{\mathrm{ill}}(T)`} />
          </div>
        </div>
        <div className="t1-eq-cell">
          <span className="t1-eq-label">对称破缺 · 辐射之源</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`\text{双线张开}\;\Rightarrow\;\text{抵消破缺}\;\Rightarrow\;\text{高效辐射}`} />
          </div>
        </div>
      </div>

      <div className="t1-act-bar">
        <div className="pub-seg" role="tablist" aria-label="切换帕累托前沿案例">
          <button
            type="button"
            role="tab"
            data-testid="t6-mode-array"
            aria-selected={mode === 'array-sll'}
            className={mode === 'array-sll' ? 'on' : ''}
            onClick={() => setMode('array-sll')}
          >
            <Target size={13} />
            案例一 · 12 元阵：主瓣宽度 vs 副瓣抑制
          </button>
          <button
            type="button"
            role="tab"
            data-testid="t6-mode-dish"
            aria-selected={mode === 'dish-taper'}
            className={mode === 'dish-taper' ? 'on' : ''}
            onClick={() => setMode('dish-taper')}
          >
            <Layers size={13} />
            案例二 · 抛物面：溢漏截获 vs 口径均匀
          </button>
        </div>
        <span className="t1-act-hint">
          拖动右侧滑块沿帕累托边界滑动，直观区分“物理禁区”与“可改进次优区”
        </span>
      </div>

      <div className="t1-split-grid">
        <div className="t1-canvas-shell">
          <div className="t1-canvas-topbar">
            <span className="num">
              T6 · {mode === 'array-sll' ? '切比雪夫帕累托前沿观测图' : '抛物面边缘照射效率帕累托图'}
            </span>
            <span className="num">{res.compositeLabel}：{res.compositeValue}</span>
          </div>

          <svg
            viewBox={`0 0 ${svg.W} ${svg.H}`}
            className="t1-svg"
            data-testid="t6-pareto-svg"
            role="img"
            aria-label="帕累托最优前沿与物理禁区图"
          >
            {/* Forbidden zone shading */}
            <path d={svg.forbiddenPoly} fill="rgba(240, 154, 126, 0.14)" />

            {/* Axes */}
            <line
              x1={svg.padL}
              y1={svg.padT + svg.plotH}
              x2={svg.padL + svg.plotW}
              y2={svg.padT + svg.plotH}
              stroke="rgba(165, 219, 219,0.35)"
            />
            <line
              x1={svg.padL}
              y1={svg.padT}
              x2={svg.padL}
              y2={svg.padT + svg.plotH}
              stroke="rgba(165, 219, 219,0.35)"
            />

            {/* Grid ticks */}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const xv = svg.xMin + (svg.xMax - svg.xMin) * f;
              const yv = svg.yMin + (svg.yMax - svg.yMin) * f;
              return (
                <g key={f}>
                  <line
                    x1={svg.mapX(xv)}
                    y1={svg.padT}
                    x2={svg.mapX(xv)}
                    y2={svg.padT + svg.plotH}
                    stroke="rgba(165, 219, 219,0.11)"
                    strokeDasharray="3 4"
                  />
                  <line
                    x1={svg.padL}
                    y1={svg.mapY(yv)}
                    x2={svg.padL + svg.plotW}
                    y2={svg.mapY(yv)}
                    stroke="rgba(165, 219, 219,0.11)"
                    strokeDasharray="3 4"
                  />
                  <text
                    x={svg.mapX(xv)}
                    y={svg.padT + svg.plotH + 16}
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="#a4c6c1"
                    fontFamily="var(--f-mono)"
                  >
                    {mode === 'array-sll' ? `-${xv.toFixed(0)}` : `${xv.toFixed(0)}%`}
                  </text>
                  <text
                    x={svg.padL - 8}
                    y={svg.mapY(yv) + 3}
                    textAnchor="end"
                    fontSize="9.5"
                    fill="#a4c6c1"
                    fontFamily="var(--f-mono)"
                  >
                    {mode === 'array-sll' ? `${yv.toFixed(1)}°` : `${yv.toFixed(0)}%`}
                  </text>
                </g>
              );
            })}

            {/* Zone labels */}
            <text
              x={mode === 'array-sll' ? svg.padL + svg.plotW - 14 : svg.padL + svg.plotW - 14}
              y={mode === 'array-sll' ? svg.padT + svg.plotH - 20 : svg.padT + 26}
              textAnchor="end"
              fontSize="11"
              fill="#f5b7a1"
              fontFamily="var(--f-ui)"
            >
              物理禁区（不可逾越）
            </text>
            <text
              x={svg.padL + 14}
              y={mode === 'array-sll' ? svg.padT + 24 : svg.padT + svg.plotH - 18}
              fontSize="10.5"
              fill="#a4c6c1"
              fontFamily="var(--f-ui)"
            >
              可改进次优区（浪费口径）
            </text>

            {/* Dominated suboptimal sample points */}
            {res.dominatedSamples.map((d) => (
              <g key={d.label}>
                <polygon
                  points={`${svg.mapX(d.x)},${svg.mapY(d.y) - 5} ${svg.mapX(d.x) + 5},${svg.mapY(d.y)} ${svg.mapX(d.x)},${svg.mapY(d.y) + 5} ${svg.mapX(d.x) - 5},${svg.mapY(d.y)}`}
                  fill="#7ca59f"
                  stroke="#d8eee8"
                  strokeWidth="1"
                />
                <text
                  x={svg.mapX(d.x) + 8}
                  y={svg.mapY(d.y) + 3}
                  fontSize="9.5"
                  fill="#a4c6c1"
                  fontFamily="var(--f-ui)"
                >
                  {d.label}
                </text>
              </g>
            ))}

            {/* Pareto Frontier curve */}
            <polyline
              points={svg.frontierLine}
              fill="none"
              stroke="#80ead9"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />

            {/* Crosshairs & live golden operating point */}
            <line
              x1={svg.mapX(res.currentPoint.x)}
              y1={svg.mapY(res.currentPoint.y)}
              x2={svg.mapX(res.currentPoint.x)}
              y2={svg.padT + svg.plotH}
              stroke="rgba(255, 191, 120, 0.45)"
              strokeDasharray="3 3"
            />
            <line
              x1={svg.padL}
              y1={svg.mapY(res.currentPoint.y)}
              x2={svg.mapX(res.currentPoint.x)}
              y2={svg.mapY(res.currentPoint.y)}
              stroke="rgba(255, 191, 120, 0.45)"
              strokeDasharray="3 3"
            />
            <circle
              cx={svg.mapX(res.currentPoint.x)}
              cy={svg.mapY(res.currentPoint.y)}
              r="6.5"
              fill="#ffbf78"
              stroke="#08252c"
              strokeWidth="2"
            />

            {/* Axis captions */}
            <text
              x={svg.padL + svg.plotW / 2}
              y={svg.H - 12}
              textAnchor="middle"
              fontSize="10.5"
              fill="#d8eee8"
              fontFamily="var(--f-ui)"
            >
              {mode === 'array-sll' ? '副瓣抑制深度 SLL (dB，越右越干净)' : '溢漏截获效率 η_sp（越右接得越全）'}
            </text>
            <text
              x={16}
              y={svg.padT + svg.plotH / 2}
              textAnchor="middle"
              fontSize="10.5"
              fill="#d8eee8"
              fontFamily="var(--f-ui)"
              transform={`rotate(-90 16 ${svg.padT + svg.plotH / 2})`}
            >
              {mode === 'array-sll' ? '主瓣宽度 HPBW（越低越尖）' : '口径均匀度 η_ill（越高越均）'}
            </text>
          </svg>

          <div className="t1-canvas-foot">
            <span className="num">青线 = 帕累托最优前沿 · 灰菱形 = 被支配的次优解</span>
            <span className="t1-tone-focus">精准站上最优边界</span>
          </div>
        </div>

        <div className="t1-ctrl-deck">
          {mode === 'array-sll' ? (
            <div className="t1-sub-ctrl">
              <div className="t1-slider-head">
                <span>目标副瓣抑制电平 SLL</span>
                <strong className="num">−{sllAbsDb.toFixed(1)} dB</strong>
              </div>
              <input
                type="range"
                min={13.3}
                max={45}
                step={0.5}
                value={sllAbsDb}
                aria-label="目标副瓣抑制电平"
                onChange={(e) => setSllAbsDb(parseFloat(e.target.value))}
              />
              <div className="t1-preset-row">
                <button
                  type="button"
                  className={`ibtn sm ${sllAbsDb <= 14 ? 'pri' : 'ghost'}`}
                  onClick={() => setSllAbsDb(13.3)}
                >
                  −13.3 dB 均匀阵最窄
                </button>
                <button
                  type="button"
                  className={`ibtn sm ${Math.abs(sllAbsDb - 25) < 1 ? 'pri' : 'ghost'}`}
                  onClick={() => setSllAbsDb(25)}
                >
                  −25 dB 雷达经典
                </button>
                <button
                  type="button"
                  className={`ibtn sm ${sllAbsDb >= 38 ? 'pri' : 'ghost'}`}
                  onClick={() => setSllAbsDb(40)}
                >
                  −40 dB 极低副瓣
                </button>
              </div>
            </div>
          ) : (
            <div className="t1-sub-ctrl">
              <div className="t1-slider-head">
                <span>馈源边缘照射电平 Taper</span>
                <strong className="num">−{edgeTaperDb.toFixed(1)} dB</strong>
              </div>
              <input
                type="range"
                min={2}
                max={22}
                step={0.5}
                value={edgeTaperDb}
                aria-label="馈源边缘照射电平"
                onChange={(e) => setEdgeTaperDb(parseFloat(e.target.value))}
              />
              <div className="t1-preset-row">
                <button
                  type="button"
                  className={`ibtn sm ${edgeTaperDb <= 4 ? 'pri' : 'ghost'}`}
                  onClick={() => setEdgeTaperDb(3)}
                >
                  −3 dB 溢漏严重
                </button>
                <button
                  type="button"
                  className={`ibtn sm ${Math.abs(edgeTaperDb - 11) <= 1 ? 'pri' : 'ghost'}`}
                  onClick={() => setEdgeTaperDb(11)}
                >
                  −11 dB 黄金峰顶
                </button>
                <button
                  type="button"
                  className={`ibtn sm ${edgeTaperDb >= 19 ? 'pri' : 'ghost'}`}
                  onClick={() => setEdgeTaperDb(20)}
                >
                  −20 dB 边缘闲置
                </button>
              </div>
            </div>
          )}

          <div className="t1-kpi-row t1-kpi-3">
            <div className="t1-kpi-box">
              <span>{res.metricALabel}</span>
              <strong className="num">{res.metricAValue}</strong>
            </div>
            <div className="t1-kpi-box">
              <span>{res.metricBLabel}</span>
              <strong className="num">{res.metricBValue}</strong>
            </div>
            <div className="t1-kpi-box">
              <span>{res.compositeLabel}</span>
              <strong className="num">{res.compositeValue}</strong>
            </div>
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
 * T7 · 正交解耦与空间自由度：4×4 MIMO SVD 特征管道与注水定理
 * ============================================================================ */

export function T7OrthogonalModesStage() {
  const [rho, setRho] = useState<number>(0.25);
  const [snrDb, setSnrDb] = useState<number>(14);

  const res = useMemo(() => evaluateT7MimoModes(rho, snrDb), [rho, snrDb]);

  // Water-filling vessel SVG geometry
  const svg = useMemo(() => {
    const W = 540;
    const H = 408;
    const padL = 52;
    const padR = 26;
    const topY = 58;
    const botY = 338;
    const vesselH = botY - topY;
    const binW = 86;
    const gap = 26;
    const startX = padL + 22;

    const snrLin = Math.pow(10, res.snrDb / 10);
    const floors = res.modes.map((m) => 1 / (snrLin * m.lambda));
    // Scale y-axis cleanly around waterLevelMu so water & floor contrast vividly
    const yCeiling = Math.max(res.waterLevelMu * 1.45, 0.5);
    const mapHeight = (val: number) => Math.min(vesselH, (val / yCeiling) * vesselH);
    const waterLineY = botY - mapHeight(res.waterLevelMu);

    return { W, H, padL, padR, topY, botY, vesselH, binW, gap, startX, floors, yCeiling, mapHeight, waterLineY };
  }, [res]);

  return (
    <div className="t1-stage-wrap" data-testid="t7-mimo-stage">
      <div className="t1-eq-ribbon" aria-label="SVD 正交解耦、注水功率分配与有效秩">
        <div className="t1-eq-cell">
          <span className="t1-eq-label">奇异值解耦 · 化纠缠为平行</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`\mathbf{H}=\mathbf{U}\mathbf{\Sigma}\mathbf{V}^{\mathrm{H}}\;\Rightarrow\;\tilde{y}_{i}=\sigma_{i}\tilde{x}_{i}+\tilde{n}_{i}`} />
          </div>
        </div>
        <div className="t1-eq-cell">
          <span className="t1-eq-label">香农注水定理 · 优管多注</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`P_{i}=\left(\mu-\frac{1}{\mathrm{SNR}\cdot\sigma_{i}^{2}}\right)^{+}`} />
          </div>
        </div>
        <div className="t1-eq-cell">
          <span className="t1-eq-label">空间自由度 · 容量上限</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`C=\sum_{i=1}^{r}\log_{2}\!\left(1+P_{i}\,\mathrm{SNR}\,\sigma_{i}^{2}\right)`} />
          </div>
        </div>
      </div>

      <div className="t1-split-grid">
        <div className="t1-canvas-shell">
          <div className="t1-canvas-topbar">
            <span className="num">T7 · 4×4 MIMO 正交特征管道与注水容器</span>
            <span className="num">有效秩 Rank = {res.effectiveRank.toFixed(2)} / 4.00</span>
          </div>

          <svg
            viewBox={`0 0 ${svg.W} ${svg.H}`}
            className="t1-svg"
            data-testid="t7-mimo-svg"
            role="img"
            aria-label="4×4 MIMO SVD 正交子通道注水功率分配图"
          >
            <text x={svg.padL} y={28} fontSize="11" fill="#a4c6c1" fontFamily="var(--f-ui)">
              灰底 = 子通道噪声池底 1/(SNR·σᵢ²) · 青水 = 注水分配功率 Pᵢ · 金虚线 = 统一水位 μ
            </text>

            {/* Vessel base line */}
            <line
              x1={svg.padL}
              y1={svg.botY}
              x2={svg.W - svg.padR}
              y2={svg.botY}
              stroke="rgba(165, 219, 219,0.45)"
              strokeWidth="1.5"
            />

            {/* Four eigen-pipe bins */}
            {res.modes.map((m, idx) => {
              const bx = svg.startX + idx * (svg.binW + svg.gap);
              const floorVal = svg.floors[idx];
              const floorH = svg.mapHeight(floorVal);
              const waterH = m.active ? Math.max(0, svg.mapHeight(floorVal + m.allocatedPower) - floorH) : 0;
              const floorTopY = svg.botY - floorH;
              const waterTopY = floorTopY - waterH;

              return (
                <g key={m.index}>
                  {/* Outer vessel frame */}
                  <rect
                    x={bx}
                    y={svg.topY}
                    width={svg.binW}
                    height={svg.vesselH}
                    rx="4"
                    fill="rgba(15, 23, 42, 0.55)"
                    stroke={m.active ? 'rgba(128, 234, 217, 0.42)' : 'rgba(165, 219, 219, 0.22)'}
                  />

                  {/* Allocated water P_i */}
                  {m.active && waterH > 1 && (
                    <rect
                      x={bx + 2}
                      y={waterTopY}
                      width={svg.binW - 4}
                      height={waterH}
                      fill="rgba(128, 234, 217, 0.36)"
                      stroke="#80ead9"
                      strokeWidth="1.4"
                    />
                  )}

                  {/* Noise floor block */}
                  <rect
                    x={bx + 2}
                    y={floorTopY}
                    width={svg.binW - 4}
                    height={Math.max(4, floorH)}
                    fill={m.active ? 'rgba(100, 116, 139, 0.48)' : 'rgba(240, 154, 126, 0.24)'}
                  />

                  {/* Power label inside water or cutoff label */}
                  {m.active ? (
                    <text
                      x={bx + svg.binW / 2}
                      y={Math.min(floorTopY - 8, waterTopY + Math.max(16, waterH / 2 + 4))}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fill="#e0f2fe"
                      fontFamily="var(--f-mono)"
                    >
                      P={Math.round(m.allocatedPower * 100)}%
                    </text>
                  ) : (
                    <text
                      x={bx + svg.binW / 2}
                      y={svg.topY + 26}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="600"
                      fill="#f5b7a1"
                      fontFamily="var(--f-ui)"
                    >
                      关断 (P=0)
                    </text>
                  )}

                  {/* Header above bin: eigenvalue */}
                  <text
                    x={bx + svg.binW / 2}
                    y={svg.topY - 8}
                    textAnchor="middle"
                    fontSize="10.5"
                    fill={m.active ? '#96efe0' : '#7ca59f'}
                    fontFamily="var(--f-mono)"
                  >
                    σ{m.index}² = {m.lambda.toFixed(2)}
                  </text>

                  {/* Footer below bin: stream capacity */}
                  <text
                    x={bx + svg.binW / 2}
                    y={svg.botY + 18}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill={m.active ? '#eef8f5' : '#7ca59f'}
                    fontFamily="var(--f-ui)"
                  >
                    正交流 #{m.index}
                  </text>
                  <text
                    x={bx + svg.binW / 2}
                    y={svg.botY + 34}
                    textAnchor="middle"
                    fontSize="10"
                    fill={m.active ? '#58d3be' : '#7ca59f'}
                    fontFamily="var(--f-mono)"
                  >
                    {m.streamCapacityBpsHz.toFixed(2)} bps/Hz
                  </text>
                </g>
              );
            })}

            {/* Golden horizontal water level line μ */}
            <line
              x1={svg.padL}
              y1={svg.waterLineY}
              x2={svg.W - svg.padR}
              y2={svg.waterLineY}
              stroke="#ffbf78"
              strokeWidth="2"
              strokeDasharray="6 4"
            />
            <text
              x={svg.W - svg.padR}
              y={svg.waterLineY - 6}
              textAnchor="end"
              fontSize="10.5"
              fontWeight="600"
              fill="#ffe4bc"
              fontFamily="var(--f-mono)"
            >
              注水线 μ = {res.waterLevelMu.toFixed(2)}
            </text>
          </svg>

          <div className="t1-canvas-foot">
            <span className="num">总信道功率 Σσᵢ² ≡ 4.00 恒定 · 仅改变散射相关性 ρ</span>
            <span className={res.effectiveRank < 1.6 ? 't1-tone-blocked' : 't1-tone-boost'}>
              {res.activeStreamCount} 条正交流激活 · {res.totalCapacityBpsHz.toFixed(1)} bps/Hz
            </span>
          </div>
        </div>

        <div className="t1-ctrl-deck">
          <div className="t1-ctrl-group">
            <span className="t1-ctrl-label">典型无线传播散射环境</span>
            <div className="t1-choice-row">
              <button
                type="button"
                data-testid="t7-preset-rich"
                className={`t1-choice-btn${rho <= 0.25 ? ' is-active' : ''}`}
                onClick={() => setRho(0.1)}
              >
                城市丰富散射
              </button>
              <button
                type="button"
                data-testid="t7-preset-mid"
                className={`t1-choice-btn${rho > 0.25 && rho < 0.85 ? ' is-active' : ''}`}
                onClick={() => setRho(0.65)}
              >
                中等天线互耦
              </button>
              <button
                type="button"
                data-testid="t7-preset-los"
                className={`t1-choice-btn${rho >= 0.85 ? ' is-active' : ''}`}
                onClick={() => setRho(0.97)}
              >
                空旷视距塌缩
              </button>
            </div>
          </div>

          <div className="t1-sub-ctrl">
            <div className="t1-slider-head">
              <span>阵元空间相关性 ρ（0=完全正交，0.99=秩塌缩）</span>
              <strong className="num">ρ = {rho.toFixed(2)}</strong>
            </div>
            <input
              type="range"
              min={0}
              max={0.99}
              step={0.01}
              value={rho}
              aria-label="空间相关性 rho"
              onChange={(e) => setRho(parseFloat(e.target.value))}
            />

            <div className="t1-slider-head" style={{ marginTop: 4 }}>
              <span>总发射信噪比 SNR</span>
              <strong className="num">{snrDb.toFixed(0)} dB</strong>
            </div>
            <input
              type="range"
              min={0}
              max={26}
              step={1}
              value={snrDb}
              aria-label="总信噪比 SNR"
              onChange={(e) => setSnrDb(parseFloat(e.target.value))}
            />
          </div>

          <div className="t1-kpi-row t1-kpi-3">
            <div className="t1-kpi-box">
              <span>有效空间秩 Rank</span>
              <strong className="num">{res.effectiveRank.toFixed(2)} / 4</strong>
            </div>
            <div className="t1-kpi-box">
              <span>4×4 MIMO 容量</span>
              <strong className="num">{res.totalCapacityBpsHz.toFixed(1)} bps/Hz</strong>
            </div>
            <div className="t1-kpi-box">
              <span>相比 SISO 倍率</span>
              <strong className="num">
                {(res.totalCapacityBpsHz / Math.max(0.1, res.sisoCapacityBpsHz)).toFixed(2)}×
              </strong>
            </div>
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
 * T8 · 拥抱不确定性：独立分集 p^M 护城河 + Ruze 随机误差悬崖
 * ============================================================================ */

export function T8UncertaintyStage() {
  const [act, setAct] = useState<'diversity' | 'ruze'>('diversity');

  // Act 1: Diversity state
  const [branchesM, setBranchesM] = useState<number>(3);
  const [marginDb, setMarginDb] = useState<number>(10);
  const [seed, setSeed] = useState<number>(7);

  const divRes = useMemo(
    () => evaluateT8Diversity(branchesM, marginDb, seed),
    [branchesM, marginDb, seed],
  );

  // Act 2: Ruze state
  const [sigmaMm, setSigmaMm] = useState<number>(0.45);
  const [freqGhz, setFreqGhz] = useState<number>(30);

  const ruzeRes = useMemo(() => evaluateT8Ruze(sigmaMm, freqGhz), [sigmaMm, freqGhz]);

  // Act 1 Fading SVG geometry
  const divSvg = useMemo(() => {
    const W = 540;
    const H = 408;
    const padL = 48;
    const padR = 20;
    const padT = 36;
    const padB = 46;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const minDb = -26;
    const maxDb = 12;
    const mapX = (t: number) => padL + (t / 10) * plotW;
    const mapY = (db: number) => padT + ((maxDb - Math.max(minDb, Math.min(maxDb, db))) / (maxDb - minDb)) * plotH;

    const singleLine = divRes.samples
      .map((s) => `${mapX(s.t).toFixed(1)},${mapY(s.singleDb).toFixed(1)}`)
      .join(' ');
    const combinedLine = divRes.samples
      .map((s) => `${mapX(s.t).toFixed(1)},${mapY(s.combinedDb).toFixed(1)}`)
      .join(' ');
    const threshY = mapY(-divRes.marginDb);

    return { W, H, padL, padR, padT, padB, plotW, plotH, mapX, mapY, singleLine, combinedLine, threshY };
  }, [divRes]);

  // Act 2 Ruze SVG geometry
  const ruzeSvg = useMemo(() => {
    const W = 540;
    const H = 408;
    const padL = 52;
    const padR = 24;
    const padT = 38;
    const padB = 48;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const mapF = (f: number) => padL + ((f - 5) / 95) * plotW;
    const mapL = (lossDb: number) => padT + (Math.min(25, Math.max(0, lossDb)) / 25) * plotH;

    const curveLine = ruzeRes.curve
      .map((p) => `${mapF(p.freqGhz).toFixed(1)},${mapL(p.lossDb).toFixed(1)}`)
      .join(' ');
    const curX = mapF(ruzeRes.freqGhz);
    const curY = mapL(ruzeRes.lossDb);

    return { W, H, padL, padR, padT, padB, plotW, plotH, mapF, mapL, curveLine, curX, curY };
  }, [ruzeRes]);

  const formatOutage = (pct: number) => {
    if (pct < 0.001) return `${pct.toExponential(1)}%`;
    if (pct < 0.1) return `${pct.toFixed(3)}%`;
    return `${pct.toFixed(2)}%`;
  };

  return (
    <div className="t1-stage-wrap" data-testid="t8-uncertainty-stage">
      <div className="t1-eq-ribbon" aria-label="分集护城河、瑞利衰落与 Ruze 误差悬崖公式">
        <div className="t1-eq-cell">
          <span className="t1-eq-label">统计护城河 · 独立分集</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`P_{\mathrm{out}}(M)\approx p_{\mathrm{single}}^{M}`} />
          </div>
        </div>
        <div className="t1-eq-cell">
          <span className="t1-eq-label">最大比合并 · Erlang-M 分布</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`\gamma_{\mathrm{MRC}}=\sum_{m=1}^{M}|h_{m}|^{2}`} />
          </div>
        </div>
        <div className="t1-eq-cell">
          <span className="t1-eq-label">随机相移悬崖 · Ruze 公式</span>
          <div className="t1-eq-math">
            <Formula tex={String.raw`\frac{G}{G_{0}}=\exp\!\left[-\left(\frac{4\pi\sigma}{\lambda}\right)^{2}\right]`} />
          </div>
        </div>
      </div>

      <div className="t1-act-bar">
        <div className="pub-seg" role="tablist" aria-label="切换 T8 不确定性双幕">
          <button
            type="button"
            role="tab"
            data-testid="t8-act-diversity"
            aria-selected={act === 'diversity'}
            className={act === 'diversity' ? 'on' : ''}
            onClick={() => setAct('diversity')}
          >
            <ShieldCheck size={13} />
            第一幕 · 独立分集 pᴹ 护城河
          </button>
          <button
            type="button"
            role="tab"
            data-testid="t8-act-ruze"
            aria-selected={act === 'ruze'}
            className={act === 'ruze' ? 'on' : ''}
            onClick={() => setAct('ruze')}
          >
            <Activity size={13} />
            第二幕 · Ruze 制造公差指数悬崖
          </button>
        </div>
        <span className="t1-act-hint">
          {act === 'diversity'
            ? '把独立支路数 M 从 1 拨到 4，看深衰落掉线如何被统计学指数级抹平'
            : '调高工作频率至毫米波段，看同样的 0.45 mm 加工误差如何引发断崖式增益塌缩'}
        </span>
      </div>

      {act === 'diversity' ? (
        <div className="t1-split-grid">
          <div className="t1-canvas-shell">
            <div className="t1-canvas-topbar">
              <span className="num">ACT I · 瑞利多径衰落时域波形（单路 vs M={branchesM} 路合并）</span>
              <button
                type="button"
                className="t1-mini-btn"
                data-testid="t8-resample-btn"
                onClick={() => setSeed((s) => s + 1)}
              >
                <RefreshCw size={12} />
                换一组样本
              </button>
            </div>

            <svg
              viewBox={`0 0 ${divSvg.W} ${divSvg.H}`}
              className="t1-svg"
              data-testid="t8-diversity-svg"
              role="img"
              aria-label="单支路与 M 支路分集合并的瑞利深衰落对比图"
            >
              {/* Outage danger zone below threshold */}
              <rect
                x={divSvg.padL}
                y={divSvg.threshY}
                width={divSvg.plotW}
                height={Math.max(0, divSvg.padT + divSvg.plotH - divSvg.threshY)}
                fill="rgba(240, 154, 126, 0.14)"
              />

              {/* Horizontal dB grid */}
              {[10, 0, -10, -20].map((db) => {
                const y = divSvg.mapY(db);
                return (
                  <g key={db}>
                    <line
                      x1={divSvg.padL}
                      y1={y}
                      x2={divSvg.W - divSvg.padR}
                      y2={y}
                      stroke="rgba(165, 219, 219,0.14)"
                      strokeDasharray="3 4"
                    />
                    <text x={divSvg.padL - 6} y={y + 3} textAnchor="end" fontSize="9.5" fill="#7ca59f" fontFamily="var(--f-mono)">
                      {db > 0 ? `+${db}` : db}
                    </text>
                  </g>
                );
              })}

              {/* Outage threshold line */}
              <line
                x1={divSvg.padL}
                y1={divSvg.threshY}
                x2={divSvg.W - divSvg.padR}
                y2={divSvg.threshY}
                stroke="#f09a7e"
                strokeWidth="1.6"
                strokeDasharray="5 3"
              />
              <text
                x={divSvg.W - divSvg.padR - 4}
                y={divSvg.threshY - 5}
                textAnchor="end"
                fontSize="10"
                fill="#f5b7a1"
                fontFamily="var(--f-mono)"
              >
                解调中断门限 −{divRes.marginDb} dB（跌破即掉线）
              </text>

              {/* Single branch fading curve (amber) */}
              <polyline
                points={divSvg.singleLine}
                fill="none"
                stroke="#ffbf78"
                strokeWidth="1.7"
                opacity="0.82"
              />

              {/* Combined M-branch MRC curve (cyan) */}
              <polyline
                points={divSvg.combinedLine}
                fill="none"
                stroke="#80ead9"
                strokeWidth="2.6"
              />

              {/* Legend */}
              <text x={divSvg.padL} y={20} fontSize="10.5" fill="#ffe4bc" fontFamily="var(--f-ui)">
                ━ 黄细线：单天线深衰落（本段掉线 {divRes.singleDeepFadeCount} 帧）
              </text>
              <text x={divSvg.padL + 236} y={20} fontSize="10.5" fill="#96efe0" fontFamily="var(--f-ui)">
                ━ 青粗线：M={branchesM} 路独立合并（掉线 {divRes.combinedDeepFadeCount} 帧）
              </text>

              <text x={divSvg.padL + divSvg.plotW / 2} y={divSvg.H - 12} textAnchor="middle" fontSize="10" fill="#7ca59f" fontFamily="var(--f-mono)">
                移动空间 / 时间演化轨迹（单位：波长周期）
              </text>
            </svg>

            <div className="t1-canvas-foot">
              <span className="num">单路风险 {formatOutage(divRes.singleOutagePct)} → {branchesM} 路合并 {formatOutage(divRes.mrcOutagePct)}</span>
              <span className="t1-tone-boost">
                风险骤降 {Math.round(divRes.outageReductionFactor).toLocaleString()}×
              </span>
            </div>
          </div>

          <div className="t1-ctrl-deck">
            <div className="t1-sub-ctrl">
              <div className="t1-slider-head">
                <span>统计独立的分集支路数 M</span>
                <strong className="num">M = {branchesM} 路</strong>
              </div>
              <input
                type="range"
                min={1}
                max={6}
                step={1}
                value={branchesM}
                aria-label="独立分集支路数 M"
                onChange={(e) => setBranchesM(parseInt(e.target.value, 10))}
              />
              <div className="t1-preset-row">
                {[1, 2, 4, 6].map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`ibtn sm ${branchesM === m ? 'pri' : 'ghost'}`}
                    onClick={() => setBranchesM(m)}
                  >
                    M = {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="t1-sub-ctrl">
              <div className="t1-slider-head">
                <span>系统预设衰落余量</span>
                <strong className="num">{marginDb} dB</strong>
              </div>
              <input
                type="range"
                min={4}
                max={18}
                step={1}
                value={marginDb}
                aria-label="系统衰落余量"
                onChange={(e) => setMarginDb(parseInt(e.target.value, 10))}
              />
            </div>

            <div className="t1-kpi-row t1-kpi-3">
              <div className="t1-kpi-box">
                <span>单路中断率</span>
                <strong className="num">{formatOutage(divRes.singleOutagePct)}</strong>
              </div>
              <div className="t1-kpi-box">
                <span>M 路 MRC 中断率</span>
                <strong className="num">{formatOutage(divRes.mrcOutagePct)}</strong>
              </div>
              <div className="t1-kpi-box">
                <span>可靠性提升倍数</span>
                <strong className="num">
                  {divRes.outageReductionFactor >= 1e5
                    ? `${(divRes.outageReductionFactor / 1e4).toFixed(0)}万×`
                    : `${Math.round(divRes.outageReductionFactor).toLocaleString()}×`}
                </strong>
              </div>
            </div>

            <p className="t1-physics-copy">{divRes.physicsSummary}</p>

            <blockquote className="t1-coda">
              <Sparkles size={13} className="t1-coda-ico" />
              <span>{divRes.reflectionNote}</span>
            </blockquote>
          </div>
        </div>
      ) : (
        <div className="t1-split-grid">
          <div className="t1-canvas-shell">
            <div className="t1-canvas-topbar">
              <span className="num">ACT II · Ruze 随机表面误差增益塌缩曲线（σ = {sigmaMm.toFixed(2)} mm）</span>
              <span className="num">σ / λ = 1 / {(1 / ruzeRes.sigmaOverLambda).toFixed(1)}</span>
            </div>

            <svg
              viewBox={`0 0 ${ruzeSvg.W} ${ruzeSvg.H}`}
              className="t1-svg"
              data-testid="t8-ruze-svg"
              role="img"
              aria-label="Ruze 公式随频率升高的增益损耗悬崖曲线"
            >
              {/* Grid lines */}
              {[0, 3, 10, 20].map((loss) => {
                const y = ruzeSvg.mapL(loss);
                return (
                  <g key={loss}>
                    <line
                      x1={ruzeSvg.padL}
                      y1={y}
                      x2={ruzeSvg.W - ruzeSvg.padR}
                      y2={y}
                      stroke={loss === 3 ? 'rgba(255, 191, 120, 0.48)' : 'rgba(165, 219, 219,0.14)'}
                      strokeDasharray={loss === 3 ? '5 3' : '3 4'}
                    />
                    <text x={ruzeSvg.padL - 8} y={y + 3} textAnchor="end" fontSize="9.5" fill={loss === 3 ? '#ffe4bc' : '#7ca59f'} fontFamily="var(--f-mono)">
                      {loss === 0 ? '0 dB' : `−${loss} dB`}
                    </text>
                  </g>
                );
              })}

              {[10, 30, 50, 70, 90].map((f) => {
                const x = ruzeSvg.mapF(f);
                return (
                  <g key={f}>
                    <line
                      x1={x}
                      y1={ruzeSvg.padT}
                      x2={x}
                      y2={ruzeSvg.padT + ruzeSvg.plotH}
                      stroke="rgba(165, 219, 219,0.11)"
                      strokeDasharray="3 4"
                    />
                    <text x={x} y={ruzeSvg.padT + ruzeSvg.plotH + 16} textAnchor="middle" fontSize="9.5" fill="#a4c6c1" fontFamily="var(--f-mono)">
                      {f} GHz
                    </text>
                  </g>
                );
              })}

              <text x={ruzeSvg.W - ruzeSvg.padR - 4} y={ruzeSvg.mapL(3) - 6} textAnchor="end" fontSize="10" fill="#ffe4bc" fontFamily="var(--f-ui)">
                −3 dB 工程半功率红线（σ ≈ λ / 15）
              </text>

              {/* Ruze loss cliff curve */}
              <polyline points={ruzeSvg.curveLine} fill="none" stroke="#f09a7e" strokeWidth="2.8" />

              {/* Operating point */}
              <line
                x1={ruzeSvg.curX}
                y1={ruzeSvg.padT}
                x2={ruzeSvg.curX}
                y2={ruzeSvg.padT + ruzeSvg.plotH}
                stroke="rgba(255, 191, 120, 0.45)"
                strokeDasharray="3 3"
              />
              <circle cx={ruzeSvg.curX} cy={ruzeSvg.curY} r="6.5" fill="#ffbf78" stroke="#08252c" strokeWidth="2" />
              <text
                x={Math.min(ruzeSvg.W - 118, Math.max(ruzeSvg.padL + 10, ruzeSvg.curX + 10))}
                y={Math.max(ruzeSvg.padT + 18, ruzeSvg.curY - 10)}
                fontSize="11"
                fontWeight="600"
                fill="#ffe4bc"
                fontFamily="var(--f-mono)"
              >
                {ruzeRes.freqGhz} GHz → −{ruzeRes.lossDb.toFixed(1)} dB
              </text>

              <text x={ruzeSvg.padL + ruzeSvg.plotW / 2} y={ruzeSvg.H - 12} textAnchor="middle" fontSize="10.5" fill="#a4c6c1" fontFamily="var(--f-ui)">
                工作频率 f (GHz) — 频率翻倍，损耗 dB 数直接乘 4！
              </text>
            </svg>

            <div className="t1-canvas-foot">
              <span className="num">波长 λ = {ruzeRes.wavelengthMm.toFixed(1)} mm · 表面误差 σ = {sigmaMm.toFixed(2)} mm</span>
              <span className={ruzeRes.lossDb > 3 ? 't1-tone-blocked' : 't1-tone-focus'}>
                相干效率 {ruzeRes.efficiencyPct.toFixed(1)}%
              </span>
            </div>
          </div>

          <div className="t1-ctrl-deck">
            <div className="t1-sub-ctrl">
              <div className="t1-slider-head">
                <span>反射面均方根加工误差 σ</span>
                <strong className="num">{sigmaMm.toFixed(2)} mm</strong>
              </div>
              <input
                type="range"
                min={0.05}
                max={1.0}
                step={0.05}
                value={sigmaMm}
                aria-label="表面误差 sigma"
                onChange={(e) => setSigmaMm(parseFloat(e.target.value))}
              />

              <div className="t1-slider-head" style={{ marginTop: 4 }}>
                <span>工作频率 f</span>
                <strong className="num">{freqGhz} GHz（λ = {ruzeRes.wavelengthMm.toFixed(1)} mm）</strong>
              </div>
              <input
                type="range"
                min={6}
                max={90}
                step={2}
                value={freqGhz}
                aria-label="工作频率"
                onChange={(e) => setFreqGhz(parseInt(e.target.value, 10))}
              />

              <div className="t1-preset-row">
                <button type="button" className="ibtn sm ghost" onClick={() => setFreqGhz(6)}>
                  C 波段 6 GHz
                </button>
                <button type="button" className="ibtn sm ghost" onClick={() => setFreqGhz(30)}>
                  Ka 卫星 30 GHz
                </button>
                <button type="button" className="ibtn sm ghost" onClick={() => setFreqGhz(76)}>
                  毫米波 76 GHz
                </button>
              </div>
            </div>

            <div className="t1-kpi-row t1-kpi-3">
              <div className="t1-kpi-box">
                <span>电精度 σ / λ</span>
                <strong className="num">λ / {(1 / ruzeRes.sigmaOverLambda).toFixed(1)}</strong>
              </div>
              <div className="t1-kpi-box">
                <span>相干效率</span>
                <strong className="num">{ruzeRes.efficiencyPct.toFixed(1)}%</strong>
              </div>
              <div className="t1-kpi-box">
                <span>Ruze 增益损耗</span>
                <strong className="num">−{ruzeRes.lossDb.toFixed(2)} dB</strong>
              </div>
            </div>

            <p className="t1-physics-copy">{ruzeRes.physicsSummary}</p>

            <blockquote className="t1-coda">
              <Sparkles size={13} className="t1-coda-ico" />
              <span>{ruzeRes.reflectionNote}</span>
            </blockquote>
          </div>
        </div>
      )}
    </div>
  );
}
