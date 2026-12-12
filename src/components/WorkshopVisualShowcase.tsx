import { withBaseUrl } from '../utils/assetUrl.ts';
import { memo, useEffect, useRef, useState } from 'react';
import { Expand, Image as ImageIcon, X } from 'lucide-react';
import {
  getWorkshopVisual,
  type WorkshopCaseKey,
} from '../data/workshopVisuals.ts';
import { WorkshopAntennaSchematic } from './WorkshopAntennaSchematic.tsx';

export interface WorkshopLiveMetric {
  label: string;
  value: string;
}

const WORKSHOP_VISUAL_STYLE_ID = 'em-workshop-visual-styles';

export const WORKSHOP_VISUAL_CSS = `
.ws-visual-stage {
  margin: 0;
  padding: 16px 18px 14px;
  border: 1px solid var(--c-rule);
  border-radius: 10px;
  background: var(--c-panel);
  font-family: var(--f-ui);
}
.ws-visual-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-bottom: 12px;
  margin-bottom: 14px;
  border-bottom: 1px solid var(--c-rule);
}
.ws-visual-title-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.ws-visual-kicker {
  font-family: var(--f-mono);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.04em;
  color: var(--c-ink3);
}
.ws-visual-title {
  margin: 0;
  font-family: var(--f-head);
  font-size: 15.5px;
  font-weight: 650;
  line-height: 1.35;
  color: var(--c-ink);
}
.ws-visual-controls {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.ws-visual-seg {
  display: inline-flex;
  border: 1px solid var(--c-rule2);
  border-radius: 6px;
  overflow: hidden;
  background: var(--c-paper);
}
.ws-visual-seg button {
  border: 0;
  border-right: 1px solid var(--c-rule);
  background: transparent;
  color: var(--c-ink2);
  font-family: var(--f-ui);
  font-size: 12px;
  line-height: 26px;
  padding: 0 10px;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}
.ws-visual-seg button:last-child { border-right: 0; }
.ws-visual-seg button:hover { color: var(--c-ink); }
.ws-visual-seg button.on {
  background: var(--c-ink);
  color: var(--c-paper);
  font-weight: 500;
}
.ws-visual-zoom-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 9px;
  border: 1px solid var(--c-rule2);
  border-radius: 6px;
  background: var(--c-paper);
  color: var(--c-ink2);
  font-family: var(--f-ui);
  font-size: 12px;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}
.ws-visual-zoom-btn:hover {
  background: var(--c-sunk);
  color: var(--c-ink);
  border-color: var(--c-ink3);
}
.ws-visual-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.24fr) minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}
.ws-photo-col {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.ws-photo-frame {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--c-rule);
  background: var(--c-sunk);
}
.ws-photo-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  cursor: zoom-in;
  transition: transform 0.28s ease;
}
.ws-photo-img:hover {
  transform: scale(1.018);
}
.ws-photo-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  color: var(--c-ink3);
  font-size: 13px;
  text-align: center;
}
.ws-photo-caption {
  font-size: 12.5px;
  line-height: 1.58;
  color: var(--c-ink2);
  margin: 0;
}
.ws-schematic-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.ws-schematic-frame {
  padding: 10px 12px 9px;
  border-radius: 8px;
  border: 1px solid var(--c-rule);
  background: var(--c-paper);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ws-schematic-label {
  font-family: var(--f-mono);
  font-size: 10.5px;
  letter-spacing: 0.03em;
  color: var(--c-ink3);
}
.ws-schematic-svg {
  width: 100%;
  height: auto;
  display: block;
}
.ws-svg-lbl {
  font-family: var(--f-ui);
  font-size: 9.5px;
  font-weight: 500;
  fill: var(--c-ink2);
}
.ws-svg-dim {
  font-family: var(--f-mono);
  font-size: 9.5px;
  font-weight: 600;
  fill: var(--c-geom);
}
.ws-schematic-caption {
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--c-ink3);
}
.ws-spec-list {
  margin: 0;
  padding: 0;
  border-top: 1px solid var(--c-rule);
}
.ws-spec-row {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px solid var(--c-rule);
  align-items: baseline;
  font-size: 12.5px;
  line-height: 1.48;
}
.ws-spec-row dt {
  color: var(--c-ink3);
  font-weight: 500;
}
.ws-spec-row dd {
  margin: 0;
  color: var(--c-ink);
  font-variant-numeric: tabular-nums;
}
.ws-live-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 14px;
  padding: 7px 11px;
  border-radius: 6px;
  background: var(--c-sunk);
  font-size: 12px;
  line-height: 1.45;
}
.ws-live-item {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
}
.ws-live-sep {
  color: var(--c-ink3);
  margin-right: 4px;
}
.ws-live-k {
  color: var(--c-ink3);
}
.ws-live-v {
  color: var(--c-ink);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.ws-visual-takeaway {
  margin: 12px 0 0;
  padding-top: 10px;
  border-top: 1px solid var(--c-rule);
  font-size: 12.5px;
  line-height: 1.62;
  color: var(--c-ink2);
}
.ws-visual-takeaway strong {
  color: var(--c-ink);
  font-weight: 600;
}
.ws-lightbox-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: rgba(15, 17, 21, 0.72);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.ws-lightbox-card {
  width: min(920px, 94vw);
  max-height: 92vh;
  background: var(--c-panel);
  border: 1px solid var(--c-rule2);
  border-radius: 10px;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: auto;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
}
.ws-lightbox-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.ws-lightbox-head strong {
  display: block;
  font-size: 15px;
  color: var(--c-ink);
}
.ws-lightbox-img {
  width: 100%;
  max-height: 70vh;
  object-fit: contain;
  border-radius: 6px;
  background: var(--c-sunk);
}
.ws-lightbox-cap {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--c-ink2);
}
@media (max-width: 900px) {
  .ws-visual-grid {
    grid-template-columns: 1fr;
  }
}
`;

export function ensureWorkshopVisualStyles(doc: Document): void {
  if (!doc || doc.getElementById(WORKSHOP_VISUAL_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = WORKSHOP_VISUAL_STYLE_ID;
  style.textContent = WORKSHOP_VISUAL_CSS;
  doc.head.appendChild(style);
}

interface WorkshopVisualShowcaseProps {
  chapter: number;
  caseId: WorkshopCaseKey;
  /** Optional live metrics synced from the workshop sliders/controls */
  liveMetrics?: WorkshopLiveMetric[];
}

/**
 * Museum-editorial Hardware & Deployment Scenario Showcase for Capstone Workshops.
 * Pairs a real-world hardware/scenario photograph with a clean engineering
 * antenna schematic and unboxed physical specifications, syncing instantly as
 * the reader switches W1/W2/W3 cases or tunes design parameters.
 */
export const WorkshopVisualShowcase = memo(function WorkshopVisualShowcase({
  chapter,
  caseId,
  liveMetrics,
}: WorkshopVisualShowcaseProps) {
  const spec = getWorkshopVisual(chapter, caseId);
  const stageRef = useRef<HTMLElement>(null);
  const [photoTab, setPhotoTab] = useState<'primary' | 'secondary'>('primary');
  const [imgFailed, setImgFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Reset image tab & error state whenever switching chapter or case
  useEffect(() => {
    setPhotoTab('primary');
    setImgFailed(false);
    setLightboxOpen(false);
  }, [chapter, caseId]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const ownerDoc = stageRef.current?.ownerDocument ?? document;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    ownerDoc.addEventListener('keydown', onKey);
    return () => ownerDoc.removeEventListener('keydown', onKey);
  }, [lightboxOpen]);

  if (!spec) return null;

  const hasSecondary = Boolean(spec.secondaryImage);
  const activeSrc =
    photoTab === 'secondary' && spec.secondaryImage
      ? spec.secondaryImage
      : spec.primaryImage;
  const activeAlt =
    photoTab === 'secondary' && spec.secondaryImageAlt
      ? spec.secondaryImageAlt
      : spec.primaryImageAlt;

  return (
    <figure
      ref={stageRef}
      className="ws-visual-stage"
      data-testid={`workshop-visual-ch${chapter}-${caseId}`}
    >
      <div className="ws-visual-head">
        <div className="ws-visual-title-group">
          <span className="ws-visual-kicker">
            {spec.plateCode} · 实物与部署场景
          </span>
          <h4 className="ws-visual-title">{spec.title}</h4>
        </div>

        <div className="ws-visual-controls">
          {hasSecondary && (
            <div
              className="ws-visual-seg"
              role="tablist"
              aria-label="切换实物与场景视角"
            >
              <button
                type="button"
                role="tab"
                aria-selected={photoTab === 'primary'}
                className={photoTab === 'primary' ? 'on' : ''}
                onClick={() => {
                  setImgFailed(false);
                  setPhotoTab('primary');
                }}
              >
                {spec.primaryLabel ?? '部署实景'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={photoTab === 'secondary'}
                className={photoTab === 'secondary' ? 'on' : ''}
                onClick={() => {
                  setImgFailed(false);
                  setPhotoTab('secondary');
                }}
              >
                {spec.secondaryLabel ?? '硬件特写'}
              </button>
            </div>
          )}

          {!imgFailed && (
            <button
              type="button"
              className="ws-visual-zoom-btn"
              onClick={() => setLightboxOpen(true)}
              aria-label={`放大查看 ${spec.title}`}
              title="放大查看高清实物图版"
            >
              <Expand size={13} />
              <span>放大</span>
            </button>
          )}
        </div>
      </div>

      <div className="ws-visual-grid">
        {/* Dominant Left Column: Real-world Hardware / Deployment Photograph */}
        <div className="ws-photo-col">
          <div className="ws-photo-frame">
            {!imgFailed ? (
              <img
                key={activeSrc}
                src={withBaseUrl(activeSrc)}
                alt={activeAlt}
                referrerPolicy="no-referrer"
                loading="eager"
                decoding="async"
                className="ws-photo-img"
                onClick={() => setLightboxOpen(true)}
                onError={() => setImgFailed(true)}
              />
            ) : (
              <div className="ws-photo-fallback" role="img" aria-label={activeAlt}>
                <ImageIcon size={24} />
                <span>{spec.title}</span>
              </div>
            )}
          </div>
          <figcaption className="ws-photo-caption">
            {spec.primaryCaption}
          </figcaption>
        </div>

        {/* Right Column: Engineering Antenna Blueprint Schematic + Physical Specs */}
        <div className="ws-schematic-col">
          <div className="ws-schematic-frame">
            <div className="ws-schematic-label">结构简图与电磁物理构型</div>
            <WorkshopAntennaSchematic
              kind={spec.schematicKind}
              caption={spec.schematicCaption}
            />
            <div className="ws-schematic-caption">{spec.schematicCaption}</div>
          </div>

          <dl className="ws-spec-list">
            <div className="ws-spec-row">
              <dt>天线形态</dt>
              <dd>{spec.hardwareType}</dd>
            </div>
            <div className="ws-spec-row">
              <dt>典型尺度</dt>
              <dd className="num">{spec.typicalScale}</dd>
            </div>
            <div className="ws-spec-row">
              <dt>工程场景</dt>
              <dd>{spec.deploymentScene}</dd>
            </div>
          </dl>

          {liveMetrics && liveMetrics.length > 0 && (
            <div className="ws-live-strip" aria-label="当前设计工况实时尺度">
              {liveMetrics.map((m) => (
                <span key={m.label} className="ws-live-item">
                  <span className="ws-live-k">{m.label}</span>
                  <strong className="ws-live-v num">{m.value}</strong>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <p className="ws-visual-takeaway">
        <strong>结构观察要点：</strong>
        {spec.visualTakeaway}
      </p>

      {lightboxOpen && !imgFailed && (
        <div
          className="ws-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={spec.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxOpen(false);
          }}
        >
          <div className="ws-lightbox-card">
            <div className="ws-lightbox-head">
              <div>
                <span className="ws-visual-kicker">{spec.plateCode}</span>
                <strong>{spec.title}</strong>
              </div>
              <button
                type="button"
                className="ibtn sm ghost"
                onClick={() => setLightboxOpen(false)}
                aria-label="关闭大图预览"
              >
                <X size={16} />
              </button>
            </div>
            <img
              src={withBaseUrl(activeSrc)}
              alt={activeAlt}
              referrerPolicy="no-referrer"
              className="ws-lightbox-img"
            />
            <p className="ws-lightbox-cap">{spec.primaryCaption}</p>
          </div>
        </div>
      )}
    </figure>
  );
});
