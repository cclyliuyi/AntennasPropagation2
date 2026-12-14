import { useState } from 'react';
import { ArrowRight, Box, PlayCircle } from 'lucide-react';
import type { ActiveChapter } from '../data/bookCatalog.ts';
import {
  ANTENNA_FAMILIES,
  ANTENNA_GALLERY_LIST,
  getPrimaryImagePlate,
  type AntennaShowcaseEntry,
} from '../data/antennaGalleryData.ts';
import { AntennaSceneSvg } from '../components/AntennaSceneSvg.tsx';
import { AntennaPatternOverlay } from '../components/AntennaPatternOverlay.tsx';
import { hasAtlas3D } from '../components/atlas3d/atlas3dRegistry.tsx';
import { AntennaAtlasDetailModal } from '../components/atlas3d/AntennaAtlasDetailModal.tsx';
import { withBaseUrl } from '../utils/assetUrl.ts';

interface BookAntennaAtlasProps {
  onSelectChapter: (ch: ActiveChapter, sectionNum?: string) => void;
}

type FamilyFilter = 'all' | (typeof ANTENNA_FAMILIES)[number];

export function BookAntennaAtlas({ onSelectChapter }: BookAntennaAtlasProps) {
  const [family, setFamily] = useState<FamilyFilter>('all');
  const [active3DEntry, setActive3DEntry] = useState<AntennaShowcaseEntry | null>(null);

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
            全书 12 章、24 类工程图谱已 100% 升级为可交互 3D 立体模型：任意点开一张卡片即可直达自动侧转巡航的三维立体方向图或电波传播场景，并支持一键切换实物图版照片或直达所在章节正文与实验台。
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
          const is3DReady = hasAtlas3D(entry.id);
          return (
            <article
              key={entry.id}
              className={`ant-atlas-card${is3DReady ? ' has-3d-atlas' : ''}`}
              data-atlas-card-id={entry.id}
            >
              <button
                type="button"
                className="ant-atlas-card-btn"
                onClick={() => {
                  if (is3DReady) {
                    setActive3DEntry(entry);
                  } else {
                    onSelectChapter(entry.chapter as ActiveChapter, entry.sectionAnchor);
                  }
                }}
                aria-label={
                  is3DReady
                    ? `进入 ${entry.nameZh} 3D 立体交互图谱（支持切换实物照片）`
                    : `前往第 ${entry.chapter} 章 ${entry.sectionRef} 查看 ${entry.nameZh}`
                }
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
                  {is3DReady && (
                    <span className="ant-atlas-3d-corner" aria-hidden="true">
                      <Box size={11} />
                      <span>3D 立体图谱</span>
                    </span>
                  )}
                </div>

                <div className="ant-atlas-body">
                  <div className="ant-atlas-meta">
                    <span className="ant-atlas-ch">
                      第 {entry.chapter} 章 · {entry.sectionRef}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.plates.length} 图版</span>
                    {is3DReady && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="ant-atlas-3d-meta">含 3D 动态</span>
                      </>
                    )}
                    {entry.videoExplainer && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="ant-atlas-video-meta">
                          <PlayCircle size={11} aria-hidden="true" />
                          <span>含 {entry.videoExplainer.durationSec}s 视频讲解</span>
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="ant-atlas-title">{entry.nameZh}</h3>

                  <div className="ant-atlas-specs">
                    <span>{entry.distinctive.band}</span>
                    <span>{entry.distinctive.gain}</span>
                  </div>

                  <p className="ant-atlas-sig">{entry.distinctive.signature}</p>

                  <span className="ant-atlas-jump">
                    <span>{is3DReady ? '点开查看 3D 立体图谱 / 实物照' : '直达本章正文与双图版'}</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </span>
                </div>
              </button>
            </article>
          );
        })}
      </div>

      {active3DEntry && (
        <AntennaAtlasDetailModal
          entry={active3DEntry}
          onClose={() => setActive3DEntry(null)}
          onSelectChapter={onSelectChapter}
        />
      )}
    </section>
  );
}
