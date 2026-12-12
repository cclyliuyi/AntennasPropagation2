import { useEffect, useMemo, useState } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import {
  uniformArrayFactor,
  continuousLineUniform,
  arrayToApertureMetrics,
} from '../../kernel/index.ts';
import { MathProse } from '../RichText.tsx';
import { ChapterHeroStage } from '../hero3d/ChapterHeroStage.tsx';

const L_LAMBDA = 8.0;
const PRESET_NS = [4, 8, 16, 32, 64, 128, 256];

interface S0ArrayToApertureProps {
  nElements: number;
  onChangeN: (n: number) => void;
}

/**
 * Chapter 6 Hero S0: From Discrete Array to Continuous Aperture (L = 8 lambda).
 * Uses exact Chapter 5 uniformArrayFactor kernel and overlays continuous sinc(Lu/lambda) limit.
 * Verifies Golden Value G-01 live.
 */
export function S0ArrayToAperture({ nElements, onChangeN }: S0ArrayToApertureProps) {
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      const idx = PRESET_NS.findIndex((v) => v >= nElements);
      if (idx === -1 || idx >= PRESET_NS.length - 1) {
        setPlaying(false);
      } else {
        onChangeN(PRESET_NS[idx + 1]);
      }
    }, 1050);
    return () => window.clearInterval(timer);
  }, [playing, nElements, onChangeN]);

  const metrics = useMemo(() => arrayToApertureMetrics(L_LAMBDA, nElements), [nElements]);

  const { arrayPath, sincPath, gratingDots } = useMemo(() => {
    const W = 960;
    const H = 220;
    const padL = 46;
    const padR = 20;
    const padT = 18;
    const padB = 30;
    const pw = W - padL - padR;
    const ph = H - padT - padB;
    const dbMin = -40;

    const toX = (u: number) => padL + ((u + 1) / 2) * pw;
    const toY = (db: number) => padT + ((0 - Math.max(dbMin, Math.min(0, db))) / (0 - dbMin)) * ph;

    const nPts = 641;
    const ptsArr: string[] = [];
    const ptsSinc: string[] = [];
    for (let i = 0; i < nPts; i++) {
      const u = -1 + (2 * i) / (nPts - 1);
      const af = uniformArrayFactor(nElements, metrics.dLambda, u);
      const afDb = 20 * Math.log10(Math.max(1e-4, af));
      const sc = continuousLineUniform(L_LAMBDA, u);
      const scDb = 20 * Math.log10(Math.max(1e-4, sc));
      const x = toX(u).toFixed(1);
      ptsArr.push(`${i === 0 ? 'M' : 'L'}${x},${toY(afDb).toFixed(1)}`);
      ptsSinc.push(`${i === 0 ? 'M' : 'L'}${x},${toY(scDb).toFixed(1)}`);
    }

    const dots = metrics.gratingLobes.map((u) => ({
      u,
      x: toX(u),
      y: toY(0),
    }));

    return {
      arrayPath: ptsArr.join(' '),
      sincPath: ptsSinc.join(' '),
      gratingDots: dots,
    };
  }, [nElements, metrics.dLambda, metrics.gratingLobes]);

  const isContinuousVisual = nElements >= 64;
  const narrativeHeadline =
    nElements <= 8
      ? '还记得第 5 章的线阵吗？间距大于 λ 时，栅瓣布满可见区。'
      : nElements <= 32
        ? '保持总口径 L = 8λ 不变，把阵元越排越密——栅瓣一个个退出可见区，主瓣几乎基本保持不变。'
        : '阵元多到分不清彼此的时候，求和变成了积分——这一章的天线没有“阵元”，只有一块被照亮的口径。';

  return (
    <MathProse>
    <section className="hero-ch01" aria-label="第 6 章开篇英雄交互：从离散阵列到连续口径">
      <div className="hero-ch01-inner">
        <div className="eb">
          <span className="num">CH 06</span>
          <span>《天线与电波传播》交互式数字教材</span>
          <span style={{ opacity: 0.4 }}>·</span>
          <span className="fwd-tag">↩ 衔接第 5 章 阵列天线</span>
        </div>

        <h1>口径天线：从离散阵列到连续波前</h1>
        <p className="subtitle-serif">
          当 <b>N</b> 个阵元在固定口径 <b>L = 8λ</b> 内密到连成一片，求和变成积分，方向图化作口径场的二维傅里叶变换。
        </p>

        {/* Interactive Three.js 3D Parabolic Aperture Observatory */}
        <ChapterHeroStage
          stageId="ch06"
          legacyLabel="2D 离散→连续图"
          legacyView={
        <div
          style={{
            border: '1px solid var(--c-rule2)',
            borderRadius: 10,
            background: 'var(--c-panel)',
            overflow: 'hidden',
          }}
        >
          {/* Control Strip */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 16px',
              borderBottom: '1px solid var(--c-rule)',
              flexWrap: 'wrap',
              fontFamily: 'var(--f-ui)',
            }}
          >
            <span className="sb-id">S0</span>
            <span style={{ fontWeight: 500, fontSize: 13 }}>L = 8λ 阵列 → 连续口径极限</span>
            <div className="seg" role="group" aria-label="阵元数预设">
              {PRESET_NS.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={nElements === n}
                  onClick={() => {
                    setPlaying(false);
                    onChangeN(n);
                  }}
                >
                  N={n}
                </button>
              ))}
            </div>
            <div className="sl" data-tok="geom" style={{ minWidth: 160, flex: '1 1 160px', maxWidth: 240 }}>
              <label htmlFor="s0-n-slider">
                <i>N</i>
              </label>
              <input
                id="s0-n-slider"
                type="range"
                min={4}
                max={256}
                step={1}
                value={nElements}
                style={{ '--p': `${((nElements - 4) / (256 - 4)) * 100}%` } as React.CSSProperties}
                onChange={(e) => {
                  setPlaying(false);
                  onChangeN(Number(e.target.value));
                }}
              />
              <output>{nElements}</output>
            </div>
            <button
              type="button"
              className={`ibtn sm${playing ? '' : ' pri'}`}
              onClick={() => {
                if (playing) {
                  setPlaying(false);
                } else {
                  if (nElements >= 256) onChangeN(4);
                  setPlaying(true);
                }
              }}
            >
              {playing ? <Pause size={13} /> : <Play size={13} />}
              {playing ? '暂停' : '演进到连续'}
            </button>
            <button
              type="button"
              className="ibtn sm ghost"
              aria-label="重置 S0 到 N=16"
              onClick={() => {
                setPlaying(false);
                onChangeN(16);
              }}
            >
              <RotateCcw size={13} />
            </button>
          </div>

          {/* Physical Aperture Strip + Pattern SVG */}
          <div style={{ padding: '14px 16px 8px' }}>
            {/* Aperture element bar */}
            <div style={{ marginBottom: 10 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 12,
                  fontFamily: 'var(--f-ui)',
                  color: 'var(--c-ink2)',
                  marginBottom: 6,
                }}
              >
                <span>
                  物理口径：<strong className="num">L = 8.0 λ</strong>（{isContinuousVisual ? '阵元融合成连续发光口径' : `离散阵元间距 d = ${metrics.dLambda.toFixed(3)} λ`}）
                </span>
                <span className="num" style={{ color: 'var(--c-ink3)' }}>
                  {isContinuousVisual ? (
                    <>
                      ∑ w<sub>n</sub> e<sup>jkx<sub>n</sub>u</sup> → ∫ E<sub>a</sub>(x′) e<sup>jkx′u</sup> dx′
                    </>
                  ) : (
                    <>
                      ∑<sub>n=1..{nElements}</sub> e<sup>jkx<sub>n</sub>u</sup>
                    </>
                  )}
                </span>
              </div>
              <svg viewBox="0 0 960 44" style={{ width: '100%', height: 42, display: 'block' }}>
                <rect x={46} y={8} width={894} height={28} rx={4} fill="var(--c-sunk)" stroke="var(--c-rule)" />
                {/* Dimension ticks */}
                <text x={52} y={26} fontSize={11} fill="var(--c-ink3)" fontFamily="var(--f-mono)">−4λ</text>
                <text x={910} y={26} fontSize={11} fill="var(--c-ink3)" fontFamily="var(--f-mono)">+4λ</text>
                {isContinuousVisual ? (
                  <rect
                    x={130}
                    y={14}
                    width={726}
                    height={16}
                    rx={3}
                    fill="var(--c-efield)"
                    opacity={0.88}
                  />
                ) : (
                  Array.from({ length: nElements }, (_, i) => {
                    const span = 726;
                    const xCenter = 130 + ((i + 0.5) / nElements) * span;
                    const boxW = Math.max(4, Math.min(18, (span / nElements) * 0.42));
                    return (
                      <rect
                        key={i}
                        x={xCenter - boxW / 2}
                        y={14}
                        width={boxW}
                        height={16}
                        rx={2}
                        fill="var(--c-current)"
                      />
                    );
                  })
                )}
              </svg>
            </div>

            {/* Far-field Cartesian Pattern in u in [-1, 1] */}
            <svg viewBox="0 0 960 220" style={{ width: '100%', height: 'auto', display: 'block' }}>
              {/* Grid lines */}
              {[0, -10, -20, -30, -40].map((db) => {
                const y = 18 + ((0 - db) / 40) * 172;
                return (
                  <g key={db}>
                    <line x1={46} y1={y} x2={940} y2={y} stroke="var(--c-rule)" strokeDasharray={db === 0 ? undefined : '3 3'} />
                    <text x={40} y={y + 4} textAnchor="end" fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                      {db}
                    </text>
                  </g>
                );
              })}
              {/* -13.26 dB reference */}
              <line
                x1={46}
                y1={18 + (13.26 / 40) * 172}
                x2={940}
                y2={18 + (13.26 / 40) * 172}
                stroke="var(--c-geom)"
                strokeWidth={1}
                strokeDasharray="4 4"
                opacity={0.65}
              />
              <text
                x={936}
                y={18 + (13.26 / 40) * 172 - 4}
                textAnchor="end"
                fontSize={10}
                fill="var(--c-geom)"
                fontFamily="var(--f-mono)"
              >
                −13.26 dB (sinc)
              </text>

              {/* u ticks */}
              {[-1, -0.5, 0, 0.5, 1].map((u) => {
                const x = 46 + ((u + 1) / 2) * 894;
                return (
                  <g key={u}>
                    <line x1={x} y1={18} x2={x} y2={190} stroke="var(--c-rule)" opacity={0.5} />
                    <text x={x} y={208} textAnchor="middle" fontSize={10} fill="var(--c-ink3)" fontFamily="var(--f-mono)">
                      u = {u.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* Continuous limit sinc(8u) dashed overlay */}
              <path
                d={sincPath}
                fill="none"
                stroke="var(--c-approx)"
                strokeWidth={1.6}
                strokeDasharray="5 4"
              />

              {/* Exact N-element array factor */}
              <path
                d={arrayPath}
                fill="none"
                stroke="var(--c-beam)"
                strokeWidth={2}
              />

              {/* Grating lobe markers */}
              {gratingDots.map((g, i) => (
                <g key={i}>
                  <circle cx={g.x} cy={g.y} r={5} fill="var(--c-grating)" />
                  <text
                    x={g.x}
                    y={g.y + 16}
                    textAnchor="middle"
                    fontSize={10}
                    fill="var(--c-grating)"
                    fontFamily="var(--f-ui)"
                    fontWeight={600}
                  >
                    栅瓣
                  </text>
                </g>
              ))}
            </svg>

            <p
              style={{
                margin: '6px 0 10px',
                fontFamily: 'var(--f-body)',
                fontSize: 15,
                lineHeight: '24px',
                color: 'var(--c-ink)',
              }}
            >
              {narrativeHeadline}
            </p>
          </div>

          {/* Readouts Strip */}
          <div className="ro-grid">
            <div className="ro">
              <span className="k">阵元间距 d/λ</span>
              <span className="v">{metrics.dLambda.toFixed(3)}<small>λ</small></span>
              <span className="s">d = L / N = 8 / {nElements}</span>
            </div>
            <div className="ro">
              <span className="k">主瓣宽度 HPBW</span>
              <span className="v">{metrics.hpbwDeg.toFixed(3)}<small>°</small></span>
              <span className="s">连续极限 6.347°（0.886λ/L）</span>
            </div>
            <div className="ro">
              <span className="k">第一副瓣 SLL</span>
              <span className="v">{metrics.firstSllDb.toFixed(2)}<small>dB</small></span>
              <span className="s">连续极限 −13.26 dB（↩ 5.3）</span>
            </div>
            <div className={`ro${metrics.gratingLobes.length > 0 ? ' bad' : ' good'}`}>
              <span className="k">可见区栅瓣数</span>
              <span className="v">{metrics.gratingLobes.length}<small>个</small></span>
              <span className="s">{metrics.gratingLobes.length === 0 ? '已全部退出可见区' : 'd ≥ 1λ 引起空间混叠'}</span>
            </div>
          </div>
        </div>
          }
        />
      </div>
    </section>
      </MathProse>
  );
}
