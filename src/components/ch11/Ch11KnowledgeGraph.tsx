import { useMemo } from 'react';
import { ArrowUpRight, Compass } from 'lucide-react';
import {
  CH11_APPROX_LEDGER,
  CH11_LANES,
} from '../../data/ch11Data.ts';
import { ALL_CHAPTER_REVIEW_BUNDLES } from '../../data/unifiedBookReviewData.ts';
import {
  buildDiurnalLayers,
  computeDiurnalWindowSeries,
  profileNe,
} from '../../kernel/propIono/index.ts';
import { BookChapterMap } from '../../publication/BookChapterMap.tsx';
import { MathProse } from '../RichText.tsx';
import { UnifiedKnowledgeGraph } from '../UnifiedKnowledgeGraph.tsx';
import { UnifiedReviewCards } from '../UnifiedReviewCards.tsx';
import { ChapterMethodologyBridge } from '../ChapterMethodologyBridge.tsx';

interface Ch11KnowledgeGraphProps {
  onJumpToSection: (sectionId: string) => void;
  onSelectChapter: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
}

export function Ch11KnowledgeGraph({
  onJumpToSection,
  onSelectChapter,
}: Ch11KnowledgeGraphProps) {
  const bundle = ALL_CHAPTER_REVIEW_BUNDLES[11];

  // 24h Diurnal Master Chart data
  const masterData = useMemo(() => {
    const win = computeDiurnalWindowSeries(
      { distanceKm: 2000, hVirtKm: 300, latDeg: 30, season: 'equinox', fdMhz: 9, fnMhz: 4, A0: 430, LmaxDb: 20 },
      15,
      0.5,
    );
    const cells: Array<{ t: number; h: number; neLog: number; dLayer: boolean }> = [];
    const hmCurve: Array<{ t: number; hm: number }> = [];
    for (let ti = 0; ti < 24; ti++) {
      const t = ti + 0.5;
      const d = buildDiurnalLayers({ localTimeH: t, latDeg: 30, season: 'equinox', activity: 0.5, f2NightHold: true });
      const f2 = d.layers.find((l) => l.id === 'F2');
      hmCurve.push({ t, hm: f2 ? f2.hm : 320 });
      for (let hi = 0; hi < 16; hi++) {
        const h = 60 + hi * 30;
        const ne = profileNe(d.layers, h, d.chiDeg);
        const neLog = ne > 1e7 ? Math.log10(ne) : 7;
        cells.push({ t: ti, h, neLog, dLayer: h <= 95 && d.chiDeg < 88 });
      }
    }
    return { win, cells, hmCurve };
  }, []);

  const mW = 920;
  const mL = 56;
  const mR = 20;
  const xT = (t: number) => mL + (t / 24) * (mW - mL - mR);
  const yH = (h: number) => 136 - ((h - 60) / 480) * 114;
  const yF = (f: number) => 296 - (Math.min(30, Math.max(0, f)) / 30) * 126;

  const mufPath = masterData.win.series
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xT(p.tH).toFixed(1)} ${yF(p.mufMhz).toFixed(1)}`)
    .join(' ');
  const fotPath = masterData.win.series
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xT(p.tH).toFixed(1)} ${yF(p.fotMhz).toFixed(1)}`)
    .join(' ');
  const lufPath = masterData.win.series
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xT(p.tH).toFixed(1)} ${yF(p.lufMhz).toFixed(1)}`)
    .join(' ');
  const winFill = [
    ...masterData.win.series.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xT(p.tH).toFixed(1)} ${yF(p.mufMhz).toFixed(1)}`),
    ...[...masterData.win.series].reverse().map((p) => `L ${xT(p.tH).toFixed(1)} ${yF(p.lufMhz).toFixed(1)}`),
    'Z',
  ].join(' ');

  const handleNavigateSection = (sec: string) => {
    const clean = sec.replace(/^§\s*/, '').split('/')[0];
    onJumpToSection(clean.startsWith('s') ? clean : `s${clean.replace('.', '-')}`);
  };

  return (
    <MathProse>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* 1. Three-Lane Summary Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
          {[
            {
              lane: CH11_LANES[0],
              oneLiner: '高空自由电子随电场反向晃动，把折射率拉到小于 1；低于临界频率即发生全反射。',
              formula: 'f_p = 8.98 √N_e (Hz)，n = √(1 − f_p²/f²)',
              anchorNum: 'N_e = 10¹² m⁻³ → f_p = 8.98 MHz',
              target: 's11-2',
            },
            {
              lane: CH11_LANES[1],
              oneLiner: '斜射能用更高的频率（正割定律），但太高会留下寂静区、频率过低则会遭受日间 D 层的强烈吸收。',
              formula: 'MUF = f_oF_2 · sec φ₀，FOT = 0.85 MUF',
              anchorNum: '2000 km 镜面 sec φ₀ = 2.816 · 午夜降频',
              target: 's11-3',
            },
            {
              lane: CH11_LANES[2],
              oneLiner: '穿过电离层的星地信号会被地磁场扭转极化，被色散拖慢测距码，还可能被不规则体晃出闪烁。',
              formula: 'Δρ = ±40.31 · TEC / f²，Ω = K · B_L · TEC / f²',
              anchorNum: 'L1 上 1 TECU = 0.162 m · 双频噪声 ×2.98',
              target: 's11-5',
            },
          ].map((item) => (
            <div
              key={item.lane.id}
              style={{
                background: 'var(--c-paper)',
                border: '1px solid var(--c-rule)',
                borderTop: `2.5px solid ${item.lane.color}`,
                borderRadius: 10,
                padding: '14px 16px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 14, color: item.lane.color }}>主线 · {item.lane.label}</strong>
                  <button type="button" className="ibtn sm" onClick={() => onJumpToSection(item.target)}>
                    回看 <ArrowUpRight size={11} />
                  </button>
                </div>
                <p style={{ margin: '8px 0 8px', fontSize: 13.5, lineHeight: '22px', color: 'var(--c-ink)' }}>
                  {item.oneLiner}
                </p>
                <div
                  className="num"
                  style={{
                    fontSize: 12,
                    padding: '6px 8px',
                    borderRadius: 5,
                    background: 'var(--c-sunk)',
                    color: 'var(--c-ink)',
                  }}
                >
                  {item.formula}
                </div>
              </div>
              <div className="num" style={{ fontSize: 12, fontWeight: 600, color: item.lane.color }}>
                ★ {item.anchorNum}
              </div>
            </div>
          ))}
        </div>

        {/* 2. "一层天空，三种身份" + Opening 3 Questions Recap */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
          <div className="card" style={{ margin: 0 }}>
            <div className="card-h">
              <span className="tag">对照</span>
              <span>一层天空，三种身份</span>
            </div>
            <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, lineHeight: '21px' }}>
              <div>
                <strong style={{ color: 'var(--c-phase)' }}>① 对短波（3–30 MHz）是镜子：</strong>
                斜入射可折返地面，实现数千千米超视距通信；但该反射层的电子密度与虚高随昼夜交替及太阳活动剧烈变化。
              </div>
              <div>
                <strong style={{ color: 'var(--c-beam)' }}>② 对甚高频以上（&gt;100 MHz）是窗户：</strong>
                电子跟不上高频交变电场，折射率趋近于 1，电波穿窗而出进入太空。
              </div>
              <div>
                <strong style={{ color: 'var(--c-efield)' }}>③ 对 100 MHz–2 GHz 星地信号是带刻度的毛玻璃：</strong>
                法拉第旋转与群时延都按 1/f² 刻度作用，不规则体则像凹凸毛玻璃带来闪烁。
              </div>
            </div>
          </div>

          <div className="card" style={{ margin: 0 }}>
            <div className="card-h">
              <span className="tag">回扣</span>
              <span>开篇三问的完整答案</span>
            </div>
            <div className="card-b" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, lineHeight: '21px' }}>
              <div>
                <strong>Q1 夜里电台变多：</strong>白天 D 层把低频中短波吸收殆尽，只剩近距地波（↩ 9.5）；入夜后 D 层熄灭、F2 层保留，天波打到千里之外。
              </div>
              <div>
                <strong>Q2 几百千米处反而收不到：</strong>当工作频率高于 foF2，高仰角射线全部穿透，最近的返回射线落在跳距之外——中间便是寂静区。
              </div>
              <div>
                <strong>Q3 卫星透明却要发双频：</strong>群速略慢于光速使 L1 测距偏长数米到二十多米；借 1/f² 比例做双频线性组合可精确消去一阶误差。
              </div>
            </div>
          </div>
        </div>

        {/* 3. 24-Hour Diurnal Master Chart */}
        <div className="sandbox">
          <div className="sb-h">
            <div className="sb-title">
              <span className="tag">昼夜总图</span>
              <span>24 小时电离层剖面演化 × 2000 km 频率窗口（MUF / FOT / LUF / 15 MHz）</span>
            </div>
            <span className="num" style={{ fontSize: 11.5, color: 'var(--c-ink3)' }}>示意模型 · 春秋分 30°N</span>
          </div>
          <div style={{ padding: '10px 14px', background: 'var(--c-paper)' }}>
            <svg viewBox={`0 0 ${mW} 326`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              <text x={mL} y={13} fontSize="10.5" fill="var(--c-ink2)" fontWeight="600">
                上半：电离层电子密度剖面随地方时变化（紫深 = F2 高密度；底红纹 = 白天 D 层吸收带）
              </text>
              {masterData.cells.map((c, idx) => {
                const frac = Math.max(0, Math.min(1, (c.neLog - 8.5) / 3.7));
                const w = (mW - mL - mR) / 24;
                const hPx = 114 / 16;
                return (
                  <rect
                    key={idx}
                    x={xT(c.t)}
                    y={yH(c.h + 30)}
                    width={w + 0.5}
                    height={hPx + 0.5}
                    fill={c.dLayer ? 'var(--c-warn)' : 'var(--c-phase)'}
                    fillOpacity={c.dLayer ? 0.22 : 0.06 + frac * 0.52}
                  />
                );
              })}
              <path
                d={masterData.hmCurve
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xT(p.t).toFixed(1)} ${yH(p.hm).toFixed(1)}`)
                  .join(' ')}
                fill="none"
                stroke="var(--c-paper)"
                strokeWidth="1.6"
                strokeDasharray="4 3"
              />
              {[100, 300, 500].map((h) => (
                <g key={h}>
                  <line x1={mL} y1={yH(h)} x2={mW - mR} y2={yH(h)} stroke="var(--c-rule)" strokeWidth="0.7" strokeOpacity="0.6" />
                  <text x={mL - 6} y={yH(h) + 3} textAnchor="end" fontSize="9.5" fill="var(--c-ink3)" className="num">
                    {h} km
                  </text>
                </g>
              ))}
              <line x1={mL} y1={148} x2={mW - mR} y2={148} stroke="var(--c-rule2)" strokeWidth="1" />
              <text x={mL} y={162} fontSize="10.5" fill="var(--c-ink2)" fontWeight="600">
                下半：2000 km 贯穿链路可用频率窗口（蓝 = MUF ｜ 蓝虚 = FOT ｜ 红 = LUF ｜ 绿线 = 15 MHz 固定频率）
              </text>
              {[0, 10, 20, 30].map((f) => (
                <g key={f}>
                  <line x1={mL} y1={yF(f)} x2={mW - mR} y2={yF(f)} stroke="var(--c-rule)" strokeWidth="0.8" />
                  <text x={mL - 6} y={yF(f) + 3} textAnchor="end" fontSize="9.5" fill="var(--c-ink3)" className="num">
                    {f} MHz
                  </text>
                </g>
              ))}
              {[0, 4, 8, 12, 16, 20, 24].map((t) => (
                <g key={t}>
                  <line x1={xT(t)} y1={22} x2={xT(t)} y2={296} stroke="var(--c-rule)" strokeWidth="0.8" strokeDasharray="2 3" />
                  <text x={xT(t)} y={312} textAnchor="middle" fontSize="10" fill="var(--c-ink3)" className="num">
                    {String(t).padStart(2, '0')}:00
                  </text>
                </g>
              ))}
              <path d={winFill} fill="var(--c-visible)" />
              <path d={mufPath} fill="none" stroke="var(--c-beam)" strokeWidth="2.2" />
              <path d={fotPath} fill="none" stroke="var(--c-beam)" strokeWidth="1.4" strokeDasharray="5 3" />
              <path d={lufPath} fill="none" stroke="var(--c-warn)" strokeWidth="2.0" />
              <line x1={mL} y1={yF(15)} x2={mW - mR} y2={yF(15)} stroke="var(--c-amp)" strokeWidth="1.8" strokeDasharray="6 3" />
              <text x={xT(13)} y={yF(15) - 5} fontSize="10" fill="var(--c-amp)" fontWeight="600">
                15 MHz（7.4 h–20.6 h 可通，夜间穿透）
              </text>
            </svg>
          </div>
        </div>

        {/* 3.5 Cross-Course Methodology & Transfer Studio */}
        <ChapterMethodologyBridge
          chapter={11}
          onSelectChapter={onSelectChapter}
          onNavigateSection={handleNavigateSection}
        />

        {/* 4. Unified Knowledge Graph */}
        <UnifiedKnowledgeGraph
          chapter={11}
          title={bundle.kgTitle}
          subtitle={bundle.kgSubtitle}
          lanes={bundle.lanes}
          nodes={bundle.nodes}
          edges={bundle.edges}
          defaultSelectedId={bundle.defaultSelectedId}
          onSelectChapter={onSelectChapter}
          onNavigateSection={handleNavigateSection}
        />

        {/* 5. Approximation Ledger A1–A8 */}
        <div className="card" style={{ margin: 0 }}>
          <div className="card-h">
            <span className="tag">A1–A8</span>
            <span>本章近似条件汇总（逐项标明略去项、适用条件与核验方式）</span>
          </div>
          <div className="card-b" style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--c-rule)', textAlign: 'left', color: 'var(--c-ink3)' }}>
                  <th style={{ padding: '6px 8px' }}>ID</th>
                  <th style={{ padding: '6px 8px' }}>出处</th>
                  <th style={{ padding: '6px 8px' }}>丢掉了什么</th>
                  <th style={{ padding: '6px 8px' }}>成立条件</th>
                  <th style={{ padding: '6px 8px' }}>误差可视化 / 核验</th>
                </tr>
              </thead>
              <tbody>
                {CH11_APPROX_LEDGER.map((row) => (
                  <tr key={row.id} style={{ borderBottom: '1px solid var(--c-rule)' }}>
                    <td style={{ padding: '7px 8px', fontWeight: 700, color: 'var(--c-approx)' }}>{row.id}</td>
                    <td style={{ padding: '7px 8px' }} className="num">{row.source}</td>
                    <td style={{ padding: '7px 8px' }}>{row.drop}</td>
                    <td style={{ padding: '7px 8px', color: 'var(--c-ink2)' }}>{row.condition}</td>
                    <td style={{ padding: '7px 8px', color: 'var(--c-ink2)' }}>{row.meter}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 6. Unified Review Cards */}
        <UnifiedReviewCards
          chapter={11}
          cards={bundle.cards}
          onNavigateSection={handleNavigateSection}
        />

        {/* 7. Propagation Arc Progress & Chapter 12 Teaser */}
        <div
          style={{
            padding: '16px 18px',
            borderRadius: 10,
            background: 'var(--c-sunk)',
            border: '1px solid var(--c-rule2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ flex: '1 1 420px', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--c-phase)', fontWeight: 600 }}>
              <Compass size={14} /> 传播篇进度 · 下一章预告：第 12 章 多径衰落与端到端信道
            </div>
            <p style={{ margin: 0, fontFamily: 'var(--f-body)', fontSize: 16, lineHeight: '26px', color: 'var(--c-ink)' }}>
              第 9 章地面、第 10 章大气、第 11 章电离层——“三章讲的都是确定的路径。下一章，路径多到数不清，只能用统计来描述。”
            </p>
          </div>
          <button type="button" className="ibtn" onClick={() => onSelectChapter(12)}>
            进入第 12 章 <ArrowUpRight size={14} />
          </button>
        </div>

        <BookChapterMap currentChapter={11} onSelectChapter={onSelectChapter} />
      </div>
    </MathProse>
  );
}
