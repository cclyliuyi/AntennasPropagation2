import { useMemo, useState } from 'react';
import { RefreshCw, ZoomIn } from 'lucide-react';
import { generateStreetWalkWindow, streetIsLosAt } from '../../kernel/channel/index.ts';
import { MathProse } from '../RichText.tsx';

interface S0StreetWalkHeroProps {
  externalZoom?: number | null;
  onJumpTo?: (id: string) => void;
  onOpenWaterfall?: () => void;
  fadingLit?: boolean;
}

const ZOOM_PRESETS = [
  { id: 0, label: '宏观 500 m（大尺度路径趋势）', spanM: 500, centerM: 270, note: '距离决定趋势，建筑拐角带来 25 dB 陡降' },
  { id: 1, label: '中景 100 m（对数正态阴影）', spanM: 100, centerM: 220, note: '几十米一起伏的缓波：阴影衰落（相关距离 13 m）' },
  { id: 2, label: '显微 2 m（半波长多径快衰落）', spanM: 2, centerM: 220, note: '3.5 GHz 半波长仅 4.3 cm：每隔几厘米出现 20–30 dB 尖谷' },
];

export function S0StreetWalkHero({
  externalZoom,
  onJumpTo,
  onOpenWaterfall,
  fadingLit = false,
}: S0StreetWalkHeroProps) {
  // Continuous log-scale zoom slider: spanM from 500 m down to 2 m
  const [zoomSlider, setZoomSlider] = useState<number>(0); // 0 -> 500 m, 100 -> 2 m
  const [centerM, setCenterM] = useState<number>(220);
  const [seed, setSeed] = useState<number>(12);
  const [showPathLoss, setShowPathLoss] = useState<boolean>(true);
  const [showShadow, setShowShadow] = useState<boolean>(true);
  const [showMultipath, setShowMultipath] = useState<boolean>(true);

  const effectiveZoom = externalZoom === 2 ? 100 : zoomSlider;
  const spanM = useMemo(() => 500 * Math.pow(2 / 500, effectiveZoom / 100), [effectiveZoom]);

  const windowStartM = Math.max(20, Math.min(520 - spanM, centerM - spanM / 2));
  const windowEndM = Math.min(520, windowStartM + spanM);

  const series = useMemo(
    () =>
      generateStreetWalkWindow({
        freqGhz: 3.5,
        eirpDbm: 46,
        windowStartM,
        windowEndM,
        nPoints: 720,
        seed,
      }),
    [windowStartM, windowEndM, seed],
  );

  // Build SVG path strings for the 3 mandatory §4 visual layers
  const W = 820;
  const H = 228;
  const padL = 52;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const yMin = -115;
  const yMax = -20;

  const mapX = (d: number) => padL + ((d - windowStartM) / Math.max(0.1, windowEndM - windowStartM)) * plotW;
  const mapY = (dbm: number) => {
    const clamped = Math.max(yMin, Math.min(yMax, dbm));
    return padT + ((yMax - clamped) / (yMax - yMin)) * plotH;
  };

  const { plPath, shPath, fastPath, sigmaBandPath, stats } = useMemo(() => {
    const n = series.dM.length;
    const plPts: string[] = [];
    const shPts: string[] = [];
    const fastPts: string[] = [];
    const bandTop: string[] = [];
    const bandBot: string[] = [];

    let minFast = Infinity;
    let maxFast = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = mapX(series.dM[i]).toFixed(1);
      const yPl = mapY(series.pathLossOnlyDbm[i]).toFixed(1);
      const ySh = mapY(series.withShadowDbm[i]).toFixed(1);
      const yFast = mapY(series.totalRxDbm[i]).toFixed(1);
      plPts.push(`${i === 0 ? 'M' : 'L'}${x},${yPl}`);
      shPts.push(`${i === 0 ? 'M' : 'L'}${x},${ySh}`);
      fastPts.push(`${i === 0 ? 'M' : 'L'}${x},${yFast}`);
      if (i % 4 === 0 || i === n - 1) {
        bandTop.push(`${bandTop.length === 0 ? 'M' : 'L'}${x},${mapY(series.pathLossOnlyDbm[i] + series.sigmaDb[i]).toFixed(1)}`);
        bandBot.unshift(`L${x},${mapY(series.pathLossOnlyDbm[i] - series.sigmaDb[i]).toFixed(1)}`);
      }
      if (series.totalRxDbm[i] < minFast) minFast = series.totalRxDbm[i];
      if (series.totalRxDbm[i] > maxFast) maxFast = series.totalRxDbm[i];
    }

    return {
      plPath: plPts.join(' '),
      shPath: shPts.join(' '),
      fastPath: fastPts.join(' '),
      sigmaBandPath: `${bandTop.join(' ')} ${bandBot.join(' ')} Z`,
      stats: {
        swingDb: maxFast - minFast,
        losCenter: streetIsLosAt(0.5 * (windowStartM + windowEndM)),
      },
    };
  }, [series, windowStartM, windowEndM]);

  const scaleLabel =
    spanM > 150 ? '大尺度路径损耗主导' : spanM > 15 ? '中尺度对数正态阴影主导' : '小尺度多径快衰落主导（半波长 4.3 cm）';

  const applyPreset = (idx: number) => {
    const p = ZOOM_PRESETS[idx];
    const sliderVal = (Math.log(p.spanM / 500) / Math.log(2 / 500)) * 100;
    setZoomSlider(Math.round(sliderVal));
    setCenterM(p.centerM);
  };

  return (
    <MathProse>
    <div id="sandbox-S0" className="sbx" style={{ marginTop: 18 }}>
      <div className="sbx-head">
        <div>
          <div className="sbx-kicker">S0 · 一条街上的五种放大倍数 · 3.5 GHz 城区微小区</div>
          <div className="sbx-title">连续变焦：从 500 m 路径损耗趋势到 2 m 半波长毛刺</div>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="sbx-badge">样本 720 点 · 种子 #{seed}</span>
          <button type="button" className="btn btn-sm" onClick={() => setSeed((s) => s + 1)}>
            <RefreshCw size={13} /> 换一组
          </button>
          {onOpenWaterfall && (
            <button type="button" className="btn btn-sm" onClick={onOpenWaterfall}>
              瀑布图槽位③：{fadingLit ? '已点亮' : '? 待点亮'}
            </button>
          )}
        </div>
      </div>

      {/* Top-down City Street Schematic */}
      <div style={{ padding: '12px 16px 4px', borderBottom: '1px solid var(--c-line)', background: 'var(--c-surface-2)' }}>
        <svg viewBox="0 0 820 82" style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="城市街道俯视图与当前变焦视窗">
          {/* Road background */}
          <rect x="20" y="28" width="780" height="28" rx="4" fill="var(--c-surface)" stroke="var(--c-line)" />
          <line x1="28" y1="42" x2="792" y2="42" stroke="var(--c-line)" strokeDasharray="8 6" />
          {/* Buildings causing NLOS blocks at [145..240] and [305..520] */}
          <rect x="215" y="4" width="148" height="22" rx="3" fill="var(--c-ink-3)" fillOpacity="0.22" stroke="var(--c-ink-3)" strokeWidth="1" />
          <text x="289" y="18" textAnchor="middle" fontSize="9.5" fill="var(--c-ink-2)">建筑遮挡段（NLOS）</text>
          <rect x="465" y="4" width="320" height="22" rx="3" fill="var(--c-ink-3)" fillOpacity="0.22" stroke="var(--c-ink-3)" strokeWidth="1" />
          <text x="625" y="18" textAnchor="middle" fontSize="9.5" fill="var(--c-ink-2)">密集街区（NLOS）</text>
          <rect x="95" y="58" width="170" height="18" rx="3" fill="var(--c-ink-3)" fillOpacity="0.16" stroke="var(--c-line)" />
          <rect x="330" y="58" width="190" height="18" rx="3" fill="var(--c-ink-3)" fillOpacity="0.16" stroke="var(--c-line)" />
          <rect x="570" y="58" width="215" height="18" rx="3" fill="var(--c-ink-3)" fillOpacity="0.16" stroke="var(--c-line)" />

          {/* Base Station on left */}
          <circle cx="30" cy="42" r="8" fill="var(--c-geom)" />
          <text x="30" y="72" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--c-geom)">BS (0 m)</text>

          {/* Active zoom window highlight on street */}
          {(() => {
            const x1 = 20 + ((windowStartM - 20) / 500) * 780;
            const x2 = 20 + ((windowEndM - 20) / 500) * 780;
            const w = Math.max(6, x2 - x1);
            return (
              <g>
                <rect x={x1} y="25" width={w} height="34" rx="3" fill="var(--c-beam)" fillOpacity="0.24" stroke="var(--c-beam)" strokeWidth="2" />
                <circle cx={x1 + w / 2} cy="42" r="4.5" fill="var(--c-beam)" />
              </g>
            );
          })()}
          <text x="794" y="74" textAnchor="end" fontSize="9.5" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">
            视窗：{windowStartM.toFixed(1)} m – {windowEndM.toFixed(1)} m（跨度 {spanM >= 10 ? `${spanM.toFixed(0)} m` : `${spanM.toFixed(2)} m`}）
          </text>
        </svg>
      </div>

      {/* Main 3-Layer Power Plot (Fixed §4 color coding & top-right legend) */}
      <div style={{ padding: '10px 16px 12px', position: 'relative' }}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="接收功率三尺度分层曲线">
          {/* Horizontal grid */}
          {[-20, -40, -60, -80, -100, -115].map((dbm) => {
            const y = mapY(dbm);
            return (
              <g key={dbm}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--c-line)" strokeDasharray="3 4" />
                <text x={padL - 7} y={y + 3.5} textAnchor="end" fontSize="10" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">
                  {dbm}
                </text>
              </g>
            );
          })}

          {/* Vertical grid */}
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const d = windowStartM + frac * (windowEndM - windowStartM);
            const x = mapX(d);
            return (
              <g key={frac}>
                <line x1={x} y1={padT} x2={x} y2={H - padB} stroke="var(--c-line)" strokeOpacity="0.6" />
                <text x={x} y={H - 10} textAnchor="middle" fontSize="10" fontFamily="var(--font-mono)" fill="var(--c-ink-3)">
                  {spanM < 10 ? `${d.toFixed(2)} m` : `${d.toFixed(0)} m`}
                </text>
              </g>
            );
          })}

          {/* Y axis title */}
          <text x="14" y={H / 2} transform={`rotate(-90 14 ${H / 2})`} textAnchor="middle" fontSize="10.5" fill="var(--c-ink-2)">
            接收功率 (dBm)
          </text>

          {/* Layer 2b: ±sigma_s translucent band */}
          {showShadow && <path d={sigmaBandPath} fill="var(--c-amp)" fillOpacity="0.14" />}

          {/* Layer 3: Multipath fast fading (--c-beam thin line) */}
          {showMultipath && (
            <path d={fastPath} fill="none" stroke="var(--c-beam)" strokeWidth={spanM < 15 ? '1.5' : '0.95'} strokeOpacity={spanM < 15 ? 0.95 : 0.72} />
          )}

          {/* Layer 2: Shadow fading (--c-amp medium line) */}
          {showShadow && <path d={shPath} fill="none" stroke="var(--c-amp)" strokeWidth="2.1" />}

          {/* Layer 1: Path loss median trend (--c-geom thick solid line) */}
          {showPathLoss && <path d={plPath} fill="none" stroke="var(--c-geom)" strokeWidth="2.8" />}

          {/* Fixed Top-Right 3-Layer Legend (Spec §4 Redline #1) */}
          <g transform={`translate(${W - 242}, ${padT + 4})`}>
            <rect width="220" height="58" rx="6" fill="var(--c-surface)" fillOpacity="0.92" stroke="var(--c-line)" />
            <line x1="10" y1="15" x2="32" y2="15" stroke="var(--c-geom)" strokeWidth="3" />
            <text x="38" y="18.5" fontSize="10" fill="var(--c-ink)">路径损耗趋势（百米–千米）</text>
            <line x1="10" y1="31" x2="32" y2="31" stroke="var(--c-amp)" strokeWidth="2.2" />
            <text x="38" y="34.5" fontSize="10" fill="var(--c-ink)">阴影衰落 ±σ_s（十米–百米）</text>
            <line x1="10" y1="47" x2="32" y2="47" stroke="var(--c-beam)" strokeWidth="1.4" />
            <text x="38" y="50.5" fontSize="10" fill="var(--c-ink)">多径快衰落（半波长 4.3 cm）</text>
          </g>
        </svg>

        {/* Continuous Zoom & Layer Controls */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 12,
            marginTop: 10,
            paddingTop: 10,
            borderTop: '1px solid var(--c-line)',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 4 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600 }}>
                <ZoomIn size={13} /> 连续变焦跨度
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--c-beam)' }}>
                {spanM >= 10 ? `${spanM.toFixed(0)} m` : `${spanM.toFixed(2)} m`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={zoomSlider}
              onChange={(e) => setZoomSlider(Number(e.target.value))}
              aria-label="连续变焦跨度"
              style={{ width: '100%' }}
            />
            <div style={{ display: 'flex', gap: 5, marginTop: 6, flexWrap: 'wrap' }}>
              {ZOOM_PRESETS.map((p) => (
                <button key={p.id} type="button" className="btn btn-sm" onClick={() => applyPreset(p.id)}>
                  {p.spanM} m
                </button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 4 }}>
              <span style={{ fontWeight: 600 }}>观察中心位置（沿街移动）</span>
              <span style={{ fontFamily: 'var(--font-mono)' }}>{centerM.toFixed(0)} m（{stats.losCenter ? '视距段' : '非视距段'}）</span>
            </div>
            <input
              type="range"
              min={40}
              max={500}
              value={centerM}
              onChange={(e) => setCenterM(Number(e.target.value))}
              aria-label="观察中心位置"
              style={{ width: '100%' }}
            />
            <div style={{ fontSize: '0.74rem', color: 'var(--c-ink-3)', marginTop: 5 }}>
              当前尺度：<strong>{scaleLabel}</strong> · 视窗起伏 {stats.swingDb.toFixed(1)} dB
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--c-ink-2)' }}>三层独立开关</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-sm ${showPathLoss ? 'btn-primary' : ''}`}
                onClick={() => setShowPathLoss((v) => !v)}
              >
                路径损耗
              </button>
              <button
                type="button"
                className={`btn btn-sm ${showShadow ? 'btn-primary' : ''}`}
                onClick={() => setShowShadow((v) => !v)}
              >
                阴影 ±σ
              </button>
              <button
                type="button"
                className={`btn btn-sm ${showMultipath ? 'btn-primary' : ''}`}
                onClick={() => setShowMultipath((v) => !v)}
              >
                多径快衰落
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Three Opening Question Cards (Spec §12.0) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 10,
          padding: '12px 16px 14px',
          borderTop: '1px solid var(--c-line)',
          background: 'var(--c-surface-2)',
        }}
      >
        {[
          { q: '不做射线追踪，怎么知道一公里外大概还剩多少功率？', go: 's12-1', tag: '→ 12.1 大尺度与阴影' },
          { q: '手机挪一挪就有信号了——挪的这几厘米改变了什么？', go: 's12-2', tag: '→ 12.2–12.4 小尺度三域' },
          { q: '知道信道这么“坏”，为什么今天的手机还能每秒传几百兆？', go: 's12-4', tag: '→ 12.4–12.5 抗衰落与 Capstone' },
        ].map((item, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onJumpTo?.(item.go)}
            className="card"
            style={{
              textAlign: 'left',
              padding: '10px 12px',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 6,
            }}
          >
            <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--c-ink)', lineHeight: 1.45 }}>
              {item.q}
            </span>
            <span style={{ fontSize: '0.73rem', fontFamily: 'var(--font-mono)', color: 'var(--c-beam)', fontWeight: 700 }}>
              {item.tag}
            </span>
          </button>
        ))}
      </div>
    </div>
      </MathProse>
  );
}
