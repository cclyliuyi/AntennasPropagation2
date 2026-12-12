import { useState } from 'react';
import { ChapterHeroStage } from '../components/hero3d/ChapterHeroStage.tsx';
import { withBaseUrl } from '../utils/assetUrl.ts';

export function BookCoverPlate() {
  const [plateMode, setPlateMode] = useState<'3d' | 'art'>('3d');

  return (
    <figure className="pub-cover-plate" aria-label="电磁辐射、阵列干涉与电波传播统一三维观测台与示意图版">
      <div className="pub-cover-frame">
        <div className="pub-cover-sheet">
          {/* Single clean monograph plate header + 3D/Artwork switcher */}
          <div className="pub-cover-bar pub-cover-bar-top" style={{ flexWrap: 'nowrap' }}>
            <span className="pub-cover-bar-label">
              图版 I · 全书三维物理观测台
            </span>
            <div className="pub-cover-mode-seg" role="tablist" aria-label="封面图版模式">
              <button
                type="button"
                role="tab"
                aria-selected={plateMode === '3d'}
                className={plateMode === '3d' ? 'is-on' : ''}
                onClick={() => setPlateMode('3d')}
              >
                3D 观测
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={plateMode === 'art'}
                className={plateMode === 'art' ? 'is-on' : ''}
                onClick={() => setPlateMode('art')}
              >
                典藏图版
              </button>
            </div>
          </div>

          {plateMode === '3d' ? (
            <ChapterHeroStage stageId="cover" compact viewportHeight={336} />
          ) : (
            <div className="pub-cover-stage">
              <img
                src={withBaseUrl('/src/assets/images/cover_plate_unified_1796789250193.webp')}
                alt="基本半波偶极子辐射、八单元相控阵定向干涉波束与近地及电离层电波传播统一三维通透几何渲染图"
                className="pub-cover-art"
                decoding="async"
                referrerPolicy="no-referrer"
              />
              <svg
                viewBox="0 0 428 428"
                className="pub-cover-overlay"
                aria-hidden="true"
              >
                <text x="16" y="28" fill="#8f2d49" fontFamily="var(--f-mono)" fontSize="9.5" opacity="0.88">
                  <tspan fontFamily="var(--f-serif)" fontStyle="italic">L</tspan>
                  <tspan> = </tspan>
                  <tspan fontFamily="var(--f-serif)" fontStyle="italic">λ</tspan>
                  <tspan>/2 · 73.08 Ω</tspan>
                </text>
                <text x="234" y="24" fill="#1d4ed8" fontFamily="var(--f-mono)" fontSize="9.8" opacity="0.92">
                  <tspan fontFamily="var(--f-serif)" fontStyle="italic">θ</tspan>
                  <tspan dy="2.2" fontSize="7.2">0</tspan>
                  <tspan dy="-2.2"> = 30°</tspan>
                </text>
                <text x="234" y="38" fill="#475569" fontFamily="var(--f-mono)" fontSize="9.2" opacity="0.86">
                  <tspan fontFamily="var(--f-serif)" fontStyle="italic">β</tspan>
                  <tspan> = −</tspan>
                  <tspan fontFamily="var(--f-serif)" fontStyle="italic">kd</tspan>
                  <tspan> sin </tspan>
                  <tspan fontFamily="var(--f-serif)" fontStyle="italic">θ</tspan>
                  <tspan dy="2.2" fontSize="7.2">0</tspan>
                </text>
                <text x="16" y="294" fill="#0f766e" fontFamily="var(--f-mono)" fontSize="9.5" opacity="0.92">
                  F2 IONOSPHERE
                </text>
                <text x="16" y="308" fill="#475569" fontFamily="var(--f-mono)" fontSize="9.2" opacity="0.86">
                  <tspan>MUF = </tspan>
                  <tspan fontFamily="var(--f-serif)" fontStyle="italic">f</tspan>
                  <tspan dy="2.2" fontSize="7.2">c</tspan>
                  <tspan dy="-2.2"> sec </tspan>
                  <tspan fontFamily="var(--f-serif)" fontStyle="italic">φ</tspan>
                  <tspan dy="2.2" fontSize="7.2">0</tspan>
                </text>
                <text
                  x="214"
                  y="412"
                  textAnchor="middle"
                  fill="#8a6219"
                  fontFamily="var(--f-mono)"
                  fontSize="9.5"
                  letterSpacing="0.5"
                  opacity="0.92"
                >
                  <tspan>EARTH SURFACE · </tspan>
                  <tspan fontFamily="var(--f-serif)" fontStyle="italic">k</tspan>
                  <tspan> = 4/3</tspan>
                </text>
              </svg>
            </div>
          )}

          {/* Bottom CODATA physical constants colophon */}
          <div className="pub-cover-bar pub-cover-bar-bottom">
            <span>
              <em>η</em>
              <sub>0</sub> = 376.7303 Ω · <em>c</em> = 299 792 458 m/s
            </span>
            <span>
              e<sup>+j<em>ωt</em></sup>
            </span>
          </div>
        </div>
      </div>
      <figcaption className="pub-cover-caption">
        图版 I · 从基本振子辐射、相控阵干涉波束到近地与电离层电波传播的统一三维观测视图
      </figcaption>
    </figure>
  );
}
