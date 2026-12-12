import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { ActiveChapter } from '../data/bookCatalog.ts';
import {
  ANTENNA_FAMILIES,
  ANTENNA_GALLERY_LIST,
  getPrimaryImagePlate,
  type AntennaShowcaseEntry,
} from '../data/antennaGalleryData.ts';
import { AntennaSceneSvg } from '../components/AntennaSceneSvg.tsx';
import { AntennaPatternOverlay } from '../components/AntennaPatternOverlay.tsx';
import { withBaseUrl } from '../utils/assetUrl.ts';

interface BookAntennaAtlasProps {
  onSelectChapter: (ch: ActiveChapter, sectionNum?: string) => void;
}

type FamilyFilter = 'all' | (typeof ANTENNA_FAMILIES)[number];

export function BookAntennaAtlas({ onSelectChapter }: BookAntennaAtlasProps) {
  const [family, setFamily] = useState<FamilyFilter>('all');

  const entries: AntennaShowcaseEntry[] =
    family === 'all'
      ? ANTENNA_GALLERY_LIST
      : ANTENNA_GALLERY_LIST.filter((item) => item.family === family);

  return (
    <section
      id="antenna-atlas"
      className="pub-section pub-ruled-section"
      aria-label="全书核心天线实物与场景总图谱"
      data-book-antenna-atlas
      style={{ scrollMarginTop: 76 }}
    >
      <div className="pub-toc-header">
        <div style={{ flex: '1 1 520px', minWidth: 0, maxWidth: 740 }}>
          <span className="pub-sec-kicker">
            ANTENNA &amp; PROPAGATION VISUAL ATLAS · 全书天线实物与电波传播场景总图谱（{ANTENNA_GALLERY_LIST.length} 类 · {ANTENNA_GALLERY_LIST.reduce((acc, item) => acc + item.plates.length, 0)} 图版）
          </span>
          <h2>从基本振子、动态超表面到全景电波传播的 {ANTENNA_GALLERY_LIST.length} 类工程图谱</h2>
          <p className="pub-appendix-note" style={{ marginTop: 6 }}>
            全书 12 章 100% 图谱覆盖：上篇第 1–8 章囊括 19 类基础尺度、VNA 实测仪器与核心天线实物及场景特写，下篇第 9–12 章覆盖视距/高铁龙伯球、地波雷达、对流层散射、短波天波超视距与城市多径传播全景可视化。点击任意图版可直达所在章节正文与交互实验台。
          </p>
        </div>

        <div className="pub-seg" role="tablist" aria-label="按天线谱系筛选图谱">
          <button
            type="button"
            role="tab"
            aria-selected={family === 'all'}
            className={family === 'all' ? 'on' : ''}
            onClick={() => setFamily('all')}
          >
            全部 {ANTENNA_GALLERY_LIST.length} 类
          </button>
          {ANTENNA_FAMILIES.map((fam) => (
            <button
              key={fam}
              type="button"
              role="tab"
              aria-selected={family === fam}
              className={family === fam ? 'on' : ''}
              onClick={() => setFamily(fam)}
            >
              {fam}
            </button>
          ))}
        </div>
      </div>

      <div className="ant-atlas-grid">
        {entries.map((entry) => {
          const primary = getPrimaryImagePlate(entry);
          return (
            <article key={entry.id} className="ant-atlas-card">
              <button
                type="button"
                className="ant-atlas-card-btn"
                onClick={() =>
                  onSelectChapter(entry.chapter as ActiveChapter, entry.sectionAnchor)
                }
                aria-label={`前往第 ${entry.chapter} 章 ${entry.sectionRef} 查看 ${entry.nameZh}`}
              >
                <div className="ant-atlas-thumb">
                  {primary.imageSrc ? (
                    <>
                      <img
                        src={withBaseUrl(primary.imageSrc)}
                        alt={primary.alt}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                      />
                      <AntennaPatternOverlay
                        antennaId={entry.id}
                        figureCode={primary.figureCode}
                        compact
                      />
                    </>
                  ) : (
                    <AntennaSceneSvg sceneId={primary.svgId} />
                  )}
                </div>

                <div className="ant-atlas-body">
                  <div className="ant-atlas-meta">
                    <span className="ant-atlas-ch">
                      第 {entry.chapter} 章 · {entry.sectionRef}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.plates.length} 图版</span>
                  </div>

                  <h3 className="ant-atlas-title">{entry.nameZh}</h3>

                  <div className="ant-atlas-specs">
                    <span>{entry.distinctive.band}</span>
                    <span>{entry.distinctive.gain}</span>
                  </div>

                  <p className="ant-atlas-sig">{entry.distinctive.signature}</p>

                  <span className="ant-atlas-jump">
                    <span>直达本章正文与双图版</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </span>
                </div>
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
