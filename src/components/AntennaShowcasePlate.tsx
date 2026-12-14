import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Compass, Layers, Maximize2, Radio, X } from 'lucide-react';
import {
  getAntennaById,
  type AntennaShowcaseEntry,
  type AntennaVisualPlate,
} from '../data/antennaGalleryData';
import { AntennaSceneSvg } from './AntennaSceneSvg';
import { AntennaPatternOverlay } from './AntennaPatternOverlay';
import { Atlas3DPlateViewer, hasAtlas3D } from './atlas3d/atlas3dRegistry';
import { AntennaVideoExplainer, ensureAntennaVideoStyles } from './AntennaVideoExplainer';
import { withBaseUrl } from '../utils/assetUrl.ts';

export interface AntennaShowcasePlateProps {
  /** Key in ANTENNA_GALLERY_CATALOG */
  antennaId: string;
  /** Optional target document when rendered inside an iframe portal (e.g. Chapter 05) */
  portalDocument?: Document;
}

/**
 * Self-contained CSS injected into iframe documents (Ch05) and mirrored in src/index.css.
 * Editorial monograph aesthetic: hairline top ledger, 3-column tabular parameter strip,
 * balanced 4:3 dual plates, zero pill boxes, zero thick left borders, full Light/Dark parity.
 */
export const ANTENNA_PLATE_CSS = `
.ant-plate-wrap {
  margin: 28px 0 34px;
  padding: 20px 24px 20px;
  background: var(--c-sheet, var(--c-panel, #fffcf7));
  border: 1px solid var(--c-binding, var(--c-rule, #dcd8cb));
  border-top: 2px solid var(--c-pine, #133f40);
  border-radius: 6px;
  color: var(--c-ink, #161a1b);
  font-family: var(--f-ui, system-ui, -apple-system, sans-serif);
}
.ant-plate-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px 16px;
  padding-bottom: 12px;
}
.ant-plate-title-group {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.ant-plate-kicker-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  font-family: var(--f-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--c-ink2, #485455);
}
.ant-plate-kicker {
  color: var(--c-copper, #b35223);
  font-weight: 700;
}
.ant-plate-heading-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
}
.ant-plate-heading {
  margin: 0;
  font-family: var(--f-edition, var(--f-head, serif));
  font-size: 19px;
  line-height: 1.35;
  font-weight: 700;
  color: var(--c-pine, #133f40);
  text-wrap: balance;
}
.ant-plate-en {
  font-size: 12.5px;
  color: var(--c-ink2, #57534e);
  font-weight: 400;
  font-style: italic;
}
.ant-plate-spec-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  border-top: 1px solid var(--c-rule, rgba(28, 25, 23, 0.12));
  border-bottom: 1px solid var(--c-rule, rgba(28, 25, 23, 0.12));
  margin: 2px 0 18px;
  font-variant-numeric: tabular-nums;
}
.ant-plate-spec-cell {
  padding: 9px 14px 9px 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ant-plate-spec-cell + .ant-plate-spec-cell {
  padding-left: 14px;
  border-left: 1px solid var(--c-rule, rgba(28, 25, 23, 0.12));
}
.ant-plate-spec-label {
  font-family: var(--f-mono, ui-monospace, monospace);
  font-size: 10.5px;
  letter-spacing: 0.04em;
  color: var(--c-ink3, #78716c);
  font-weight: 600;
}
.ant-plate-spec-val {
  font-family: var(--f-mono, ui-monospace, monospace);
  font-size: 12px;
  line-height: 1.45;
  color: var(--c-ink, #1c1917);
  font-weight: 500;
}
.ant-plate-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  align-items: start;
}
.ant-plate-figure {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ant-plate-media-btn {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 1px solid var(--c-rule, rgba(28, 25, 23, 0.16));
  border-radius: 4px;
  overflow: hidden;
  background: var(--c-sunk, #f4f1ea);
  aspect-ratio: 4 / 3;
  cursor: zoom-in;
  text-align: left;
  transition: border-color 160ms ease;
}
.ant-plate-media-btn:hover,
.ant-plate-media-btn:focus-visible {
  border-color: var(--c-copper, #b35223);
  outline: none;
}
.ant-plate-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 280ms cubic-bezier(0.16, 1, 0.3, 1);
}
.ant-plate-media-btn:hover .ant-plate-img {
  transform: scale(1.025);
}
.ant-scene-svg {
  display: block;
  width: 100%;
  height: 100%;
}
.ant-plate-zoom-hint {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 4;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 7px;
  border-radius: 3px;
  background: rgba(15, 23, 42, 0.78);
  color: #f8fafc;
  font-size: 10.5px;
  font-family: var(--f-mono, ui-monospace, monospace);
  opacity: 0;
  pointer-events: none;
  transition: opacity 160ms ease;
}
.ant-plate-media-btn:hover .ant-plate-zoom-hint,
.ant-plate-media-btn:focus-visible .ant-plate-zoom-hint {
  opacity: 0.94;
}
.ant-pattern-overlay {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  opacity: 0;
  transition: opacity 340ms cubic-bezier(0.16, 1, 0.3, 1);
}
.ant-pattern-scrim {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    circle at 50% 50%,
    rgba(6, 12, 24, 0.16) 0%,
    rgba(6, 12, 24, 0.36) 72%,
    rgba(4, 9, 20, 0.52) 100%
  );
  opacity: 0;
  transition: opacity 380ms cubic-bezier(0.16, 1, 0.3, 1);
}
.ant-pattern-svg {
  position: relative;
  z-index: 1;
  display: block;
  width: 100%;
  height: 100%;
}
.ant-pattern-grid {
  opacity: 0;
  transition: opacity 420ms ease 40ms;
}
.ant-pattern-lobe-group {
  transform: scale(0.76);
  opacity: 0;
  transition:
    transform 480ms cubic-bezier(0.16, 1, 0.3, 1),
    opacity 360ms cubic-bezier(0.16, 1, 0.3, 1);
}
.ant-pattern-wave {
  opacity: 0;
  transform-box: fill-box;
  transform-origin: center;
}
@keyframes antPatternWavePulse {
  0% {
    transform: scale(0.22);
    opacity: 0.65;
  }
  70% {
    opacity: 0.18;
  }
  100% {
    transform: scale(1.18);
    opacity: 0;
  }
}
.ant-pattern-top-tag {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 3px;
  background: rgba(8, 15, 29, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.28);
  backdrop-filter: blur(6px);
  color: #f1f5f9;
  font-family: var(--f-mono, ui-monospace, monospace);
  font-size: 10px;
  letter-spacing: 0.03em;
  transform: translateY(-4px);
  opacity: 0;
  transition:
    opacity 320ms ease 60ms,
    transform 360ms cubic-bezier(0.16, 1, 0.3, 1) 60ms;
}
.ant-pattern-hud {
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: 8px;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 5px 8px;
  border-radius: 4px;
  background: rgba(8, 15, 29, 0.66);
  border: 1px solid rgba(148, 163, 184, 0.24);
  backdrop-filter: blur(7px);
  color: #f8fafc;
  transform: translateY(6px);
  opacity: 0;
  transition:
    opacity 320ms ease 70ms,
    transform 380ms cubic-bezier(0.16, 1, 0.3, 1) 70ms;
}
.ant-pattern-hud-title {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.3;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ant-pattern-hud-metrics {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px 5px;
  font-family: var(--f-mono, ui-monospace, monospace);
  font-size: 10px;
  line-height: 1.3;
  color: #cbd5e1;
  font-variant-numeric: tabular-nums;
}
.ant-pattern-sep {
  opacity: 0.5;
}
.ant-pattern-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  flex-shrink: 0;
}
.ant-plate-media-btn:hover .ant-pattern-overlay,
.ant-plate-media-btn:focus-visible .ant-pattern-overlay,
.ant-lightbox-stage:hover .ant-pattern-overlay,
.ant-pattern-overlay.is-forced {
  opacity: 1;
}
.ant-plate-media-btn:hover .ant-pattern-scrim,
.ant-plate-media-btn:focus-visible .ant-pattern-scrim,
.ant-lightbox-stage:hover .ant-pattern-scrim,
.ant-pattern-overlay.is-forced .ant-pattern-scrim {
  opacity: 1;
}
.ant-plate-media-btn:hover .ant-pattern-grid,
.ant-plate-media-btn:focus-visible .ant-pattern-grid,
.ant-lightbox-stage:hover .ant-pattern-grid,
.ant-pattern-overlay.is-forced .ant-pattern-grid {
  opacity: 1;
}
.ant-plate-media-btn:hover .ant-pattern-lobe-group,
.ant-plate-media-btn:focus-visible .ant-pattern-lobe-group,
.ant-lightbox-stage:hover .ant-pattern-lobe-group,
.ant-pattern-overlay.is-forced .ant-pattern-lobe-group {
  transform: scale(1);
  opacity: 1;
}
.ant-plate-media-btn:hover .ant-pattern-wave,
.ant-plate-media-btn:focus-visible .ant-pattern-wave,
.ant-lightbox-stage:hover .ant-pattern-wave,
.ant-pattern-overlay.is-forced .ant-pattern-wave {
  animation: antPatternWavePulse 2.4s cubic-bezier(0.16, 1, 0.3, 1) infinite;
}
.ant-plate-media-btn:hover .ant-pattern-top-tag,
.ant-plate-media-btn:focus-visible .ant-pattern-top-tag,
.ant-lightbox-stage:hover .ant-pattern-top-tag,
.ant-pattern-overlay.is-forced .ant-pattern-top-tag,
.ant-plate-media-btn:hover .ant-pattern-hud,
.ant-plate-media-btn:focus-visible .ant-pattern-hud,
.ant-lightbox-stage:hover .ant-pattern-hud,
.ant-pattern-overlay.is-forced .ant-pattern-hud {
  opacity: 1;
  transform: translateY(0);
}
@media (prefers-reduced-motion: reduce) {
  .ant-pattern-overlay,
  .ant-pattern-scrim,
  .ant-pattern-grid,
  .ant-pattern-lobe-group,
  .ant-pattern-top-tag,
  .ant-pattern-hud {
    transition: opacity 150ms ease;
    transform: none !important;
  }
  .ant-pattern-wave {
    animation: none !important;
  }
}
.ant-plate-caption {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--c-ink2, #57534e);
}
.ant-plate-caption-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  color: var(--c-ink, #1c1917);
  font-weight: 600;
  line-height: 1.45;
}
.ant-plate-figcode {
  font-family: var(--f-mono, ui-monospace, monospace);
  font-size: 11.5px;
  color: var(--c-beam, #b45309);
  font-weight: 700;
  white-space: nowrap;
}
.ant-plate-role {
  font-family: var(--f-mono, ui-monospace, monospace);
  font-size: 11px;
  color: var(--c-phase, #0f766e);
  font-weight: 600;
  white-space: nowrap;
}
.ant-plate-mode-btn {
  align-self: flex-start;
  margin-top: 2px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 0;
  border: none;
  border-bottom: 1px dashed var(--c-rule2, rgba(28, 25, 23, 0.28));
  background: transparent;
  color: var(--c-phase, #0f766e);
  font-family: var(--f-mono, ui-monospace, monospace);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: color 140ms ease, border-color 140ms ease;
}
.ant-plate-mode-btn:hover,
.ant-plate-mode-btn:focus-visible {
  color: var(--c-beam, #b45309);
  border-bottom-color: var(--c-beam, #b45309);
  outline: none;
}
.ant-plate-distinctive {
  margin-top: 18px;
  padding-top: 15px;
  border-top: 1px solid var(--c-rule, rgba(28, 25, 23, 0.12));
  display: flex;
  flex-direction: column;
  gap: 11px;
}
.ant-plate-distinctive-lead {
  margin: 0;
  font-size: 14px;
  line-height: 1.65;
  color: var(--c-ink, #1c1917);
}
.ant-plate-distinctive-lead strong {
  color: var(--c-beam, #b45309);
  font-weight: 700;
  margin-right: 8px;
}
.ant-plate-distinctive-cols {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 12px 20px;
  font-size: 12.8px;
  line-height: 1.6;
  color: var(--c-ink2, #57534e);
}
.ant-plate-subhead {
  display: block;
  margin-bottom: 4px;
  font-size: 11.5px;
  font-family: var(--f-mono, ui-monospace, monospace);
  color: var(--c-ink, #1c1917);
  font-weight: 700;
}
.ant-plate-list {
  margin: 0;
  padding-left: 18px;
  list-style: disc;
}
.ant-plate-list li {
  margin: 3px 0;
}
.ant-plate-tradeoff-box {
  padding: 10px 13px;
  border-radius: 4px;
  background: var(--c-sunk, #f4f1ea);
  border: 1px solid var(--c-rule, rgba(28, 25, 23, 0.12));
}
.ant-plate-tradeoff {
  margin: 0;
}
.ant-plate-guide {
  margin-top: 2px;
  padding-top: 10px;
  border-top: 1px dashed var(--c-rule, rgba(28, 25, 23, 0.14));
  display: flex;
  align-items: baseline;
  gap: 7px;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--c-ink2, #57534e);
}
.ant-plate-guide-icon {
  color: var(--c-phase, #0f766e);
  flex-shrink: 0;
  transform: translateY(2px);
}
.ant-plate-guide strong {
  color: var(--c-phase, #0f766e);
  font-weight: 600;
  margin-right: 4px;
}
.ant-lightbox-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(12, 16, 24, 0.84);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.ant-lightbox-dialog {
  width: min(940px, 100%);
  max-height: 92vh;
  overflow-y: auto;
  background: var(--c-paper, #ffffff);
  color: var(--c-ink, #1c1917);
  border: 1px solid var(--c-rule2, rgba(255, 255, 255, 0.18));
  border-radius: 6px;
  padding: 18px 20px 20px;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.44);
}
.ant-lightbox-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.ant-lightbox-controls {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.ant-lightbox-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 10px;
  border: 1px solid var(--c-rule, rgba(28, 25, 23, 0.2));
  border-radius: 4px;
  background: var(--c-panel, #faf8f4);
  color: var(--c-ink, #1c1917);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
.ant-lightbox-btn:hover {
  border-color: var(--c-beam, #b45309);
}
.ant-lightbox-btn.is-active {
  border-color: var(--c-phase, #0f766e);
  color: var(--c-phase, #0f766e);
  font-weight: 600;
}
.ant-lightbox-stage {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 3;
  border: 1px solid var(--c-rule, rgba(28, 25, 23, 0.14));
  border-radius: 4px;
  overflow: hidden;
  background: var(--c-sunk, #f4f1ea);
}
.ant-lightbox-stage img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  background: var(--c-sunk, #f4f1ea);
}
.ant-lightbox-desc {
  margin: 12px 0 0;
  font-size: 13.5px;
  line-height: 1.65;
  color: var(--c-ink2, #57534e);
}
@media (max-width: 760px) {
  .ant-plate-wrap {
    padding: 15px 14px 16px;
    margin: 20px 0 24px;
  }
  .ant-plate-spec-grid {
    grid-template-columns: 1fr;
  }
  .ant-plate-spec-cell {
    padding: 7px 0;
  }
  .ant-plate-spec-cell + .ant-plate-spec-cell {
    padding-left: 0;
    border-left: none;
    border-top: 1px solid var(--c-rule, rgba(28, 25, 23, 0.1));
  }
  .ant-plate-grid,
  .ant-plate-distinctive-cols {
    grid-template-columns: 1fr;
  }
  .ant-lightbox-top {
    flex-direction: column;
    align-items: flex-start;
  }
}
`;

export function ensureAntennaPlateStyles(doc: Document): void {
  const id = 'ant-showcase-plate-styles';
  const existing = doc.getElementById(id);
  if (existing) {
    if (existing.textContent !== ANTENNA_PLATE_CSS) {
      existing.textContent = ANTENNA_PLATE_CSS;
    }
    return;
  }
  const style = doc.createElement('style');
  style.id = id;
  style.textContent = ANTENNA_PLATE_CSS;
  doc.head.appendChild(style);
}

const PlateMedia: React.FC<{
  plate: AntennaVisualPlate;
  inLightbox?: boolean;
  forceSvg?: boolean;
}> = ({ plate, inLightbox = false, forceSvg = false }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [plate.imageSrc]);

  if (!forceSvg && plate.kind === 'image' && plate.imageSrc && !imgFailed) {
    return (
      <img
        src={withBaseUrl(plate.imageSrc)}
        alt={plate.alt}
        className={inLightbox ? undefined : 'ant-plate-img'}
        loading={inLightbox ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
      />
    );
  }

  return <AntennaSceneSvg sceneId={plate.svgId} />;
};

// Use the existing static plate when this browser cannot create a Three.js canvas.
let webglAvailable: boolean | undefined;
function canShowAtlas() {
  if (webglAvailable !== undefined) return webglAvailable;
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    webglAvailable = gl !== null;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webglAvailable = false;
  }
  return webglAvailable;
}

export const AntennaShowcasePlate: React.FC<AntennaShowcasePlateProps> = React.memo(({
  antennaId,
  portalDocument,
}) => {
  const entry: AntennaShowcaseEntry | undefined = getAntennaById(antennaId);
  const [zoomIndex, setZoomIndex] = useState<number | null>(null);
  const [schematicMode, setSchematicMode] = useState<Record<number, boolean>>({});
  const [lightboxPatternOn, setLightboxPatternOn] = useState(false);
  const [preferStaticPhoto, setPreferStaticPhoto] = useState(false);

  const toggleSchematic = (idx: number) => {
    setSchematicMode((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  useEffect(() => {
    if (portalDocument) {
      ensureAntennaPlateStyles(portalDocument);
      ensureAntennaVideoStyles(portalDocument);
    }
  }, [portalDocument]);

  useEffect(() => {
    if (zoomIndex === null || !entry) return;
    const total = entry.plates.length;
    const targetWin = portalDocument?.defaultView ?? window;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomIndex(null);
      else if (e.key === 'ArrowRight') setZoomIndex((idx) => (idx === null ? null : (idx + 1) % total));
      else if (e.key === 'ArrowLeft') setZoomIndex((idx) => (idx === null ? null : (idx - 1 + total) % total));
    };
    targetWin.addEventListener('keydown', handleKey);
    return () => targetWin.removeEventListener('keydown', handleKey);
  }, [zoomIndex, entry, portalDocument]);

  if (!entry) return null;

  const zoomedPlate = zoomIndex !== null ? entry.plates[zoomIndex] : null;
  const modalHost = portalDocument?.body ?? (typeof document !== 'undefined' ? document.body : null);

  const lightboxNode =
    zoomedPlate && modalHost
      ? createPortal(
          <div
            className="ant-lightbox-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={`${zoomedPlate.figureCode} ${zoomedPlate.title}`}
            onClick={() => setZoomIndex(null)}
          >
            <div className="ant-lightbox-dialog" onClick={(e) => e.stopPropagation()}>
              <div className="ant-lightbox-top">
                <div className="ant-plate-caption-head">
                  <span className="ant-plate-figcode">{zoomedPlate.figureCode}</span>
                  <span className="ant-plate-role">{zoomedPlate.role}</span>
                  <span>{zoomedPlate.title}</span>
                </div>
                <div className="ant-lightbox-controls">
                  {zoomIndex !== null &&
                    zoomedPlate.kind === 'image' &&
                    Boolean(zoomedPlate.imageSrc) &&
                    !schematicMode[zoomIndex] && (
                      <button
                        type="button"
                        className={`ant-lightbox-btn${lightboxPatternOn ? ' is-active' : ''}`}
                        onClick={() => setLightboxPatternOn((v) => !v)}
                        aria-pressed={lightboxPatternOn}
                        aria-label={lightboxPatternOn ? '取消固定辐射方向图叠加' : '固定显示 50% 辐射方向图'}
                      >
                        <Radio size={14} aria-hidden="true" />
                        <span>{lightboxPatternOn ? '方向图常显' : '叠印方向图'}</span>
                      </button>
                    )}
                  {zoomIndex !== null && zoomedPlate.kind === 'image' && zoomedPlate.hasSchematicToggle && (
                    <button
                      type="button"
                      className="ant-lightbox-btn"
                      onClick={() => toggleSchematic(zoomIndex)}
                      aria-label={schematicMode[zoomIndex] ? '切换回实景照片' : '切换为电磁原理图解'}
                    >
                      <Layers size={14} aria-hidden="true" />
                      <span>{schematicMode[zoomIndex] ? '实景照片' : '原理图解'}</span>
                    </button>
                  )}
                  {entry.plates.length > 1 && (
                    <>
                      <button
                        type="button"
                        className="ant-lightbox-btn"
                        onClick={() =>
                          setZoomIndex((idx) =>
                            idx === null ? 0 : (idx - 1 + entry.plates.length) % entry.plates.length,
                          )
                        }
                        aria-label="上一图版"
                      >
                        <ChevronLeft size={14} aria-hidden="true" />
                        <span>上一图</span>
                      </button>
                      <button
                        type="button"
                        className="ant-lightbox-btn"
                        onClick={() =>
                          setZoomIndex((idx) =>
                            idx === null ? 0 : (idx + 1) % entry.plates.length,
                          )
                        }
                        aria-label="下一图版"
                      >
                        <span>下一图</span>
                        <ChevronRight size={14} aria-hidden="true" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="ant-lightbox-btn"
                    onClick={() => setZoomIndex(null)}
                    aria-label="关闭图版放大视图"
                  >
                    <X size={14} aria-hidden="true" />
                    <span>关闭</span>
                  </button>
                </div>
              </div>
              <div className="ant-lightbox-stage">
                <PlateMedia
                  plate={zoomedPlate}
                  inLightbox
                  forceSvg={zoomIndex !== null && Boolean(schematicMode[zoomIndex])}
                />
                {zoomedPlate.kind === 'image' &&
                  Boolean(zoomedPlate.imageSrc) &&
                  !(zoomIndex !== null && Boolean(schematicMode[zoomIndex])) && (
                    <AntennaPatternOverlay
                      antennaId={entry.id}
                      figureCode={zoomedPlate.figureCode}
                      forceVisible={lightboxPatternOn}
                    />
                  )}
              </div>
              <p className="ant-lightbox-desc">{zoomedPlate.caption}</p>
            </div>
          </div>,
          modalHost,
        )
      : null;

  const isDualPhoto = entry.plates.every((p) => p.kind === 'image' && Boolean(p.imageSrc));
  const isPropagation = entry.family === '电波传播场景';
  const [labelBand, labelGain, labelPol] = entry.specLabels ?? ['典型频段', '典型增益', '极化特性'];

  return (
    <aside
      className="ant-plate-wrap"
      aria-label={`${isPropagation ? '传播场景图谱' : '工程图谱'}：${entry.nameZh}`}
      data-antenna-plate={entry.id}
    >
      {/* Band 1: Monograph Header & Tabular Parameter Strip */}
      <header className="ant-plate-head">
        <div className="ant-plate-title-group">
          <div className="ant-plate-kicker-row">
            <span className="ant-plate-kicker">
              {isPropagation ? '传播场景图谱' : '工程图谱'} · {entry.sectionRef}
            </span>
            <span aria-hidden="true">·</span>
            <span>{entry.family}</span>
            <span aria-hidden="true">·</span>
            <span>
              {isPropagation
                ? isDualPhoto
                  ? '双实景传播图版'
                  : '空间传播实景 + 机理剖视'
                : isDualPhoto
                  ? '特写 + 实景双图版'
                  : '双图版对照'}
            </span>
          </div>
          <div className="ant-plate-heading-row">
            <h4 className="ant-plate-heading">{entry.nameZh}</h4>
            <span className="ant-plate-en">{entry.nameEn}</span>
          </div>
        </div>
      </header>

      <div className="ant-plate-spec-grid" aria-label="核心电性能指标">
        <div className="ant-plate-spec-cell">
          <span className="ant-plate-spec-label">{labelBand}</span>
          <span className="ant-plate-spec-val">{entry.distinctive.band}</span>
        </div>
        <div className="ant-plate-spec-cell">
          <span className="ant-plate-spec-label">{labelGain}</span>
          <span className="ant-plate-spec-val">{entry.distinctive.gain}</span>
        </div>
        <div className="ant-plate-spec-cell">
          <span className="ant-plate-spec-label">{labelPol}</span>
          <span className="ant-plate-spec-val">{entry.distinctive.polarization}</span>
        </div>
      </div>

      {entry.videoExplainer && (
        <AntennaVideoExplainer
          antennaId={entry.id}
          variant="inline"
          portalDocument={portalDocument}
        />
      )}

      {/* Band 2: Side-by-Side Dual Visual Plates (Hardware Render + Application Scene) */}
      <div className="ant-plate-grid">
        {entry.plates.map((plate, idx) => {
          const isSvgView = Boolean(schematicMode[idx]);
          const supportsLive3D = idx === 0 && hasAtlas3D(entry.id) && !portalDocument && canShowAtlas();
          const useLive3D = supportsLive3D && !preferStaticPhoto && !isSvgView;
          return (
            <figure key={plate.figureCode} className="ant-plate-figure">
              {useLive3D && hasAtlas3D(entry.id) ? (
                <div className="ant-plate-3d-frame">
                  <Atlas3DPlateViewer antennaId={entry.id} compact />
                </div>
              ) : (
                <button
                  type="button"
                  className="ant-plate-media-btn"
                  onClick={() => setZoomIndex(idx)}
                  aria-label={`放大查看 ${plate.figureCode}：${plate.title}`}
                >
                  <PlateMedia plate={plate} forceSvg={isSvgView} />
                  {!isSvgView && plate.kind === 'image' && plate.imageSrc && (
                    <AntennaPatternOverlay
                      antennaId={entry.id}
                      figureCode={plate.figureCode}
                    />
                  )}
                  <span className="ant-plate-zoom-hint">
                    <Maximize2 size={11} aria-hidden="true" />
                    放大
                  </span>
                </button>
              )}
              <figcaption className="ant-plate-caption">
                <div className="ant-plate-caption-head">
                  <span className="ant-plate-figcode">{plate.figureCode}</span>
                  <span className="ant-plate-role">
                    {useLive3D ? '3D 动态图谱' : isSvgView ? '原理图解' : plate.role}
                  </span>
                  <span>{plate.title}</span>
                </div>
                <span>{plate.caption}</span>
                {supportsLive3D && (
                  <button
                    type="button"
                    className="ant-plate-mode-btn"
                    onClick={() => setPreferStaticPhoto((v) => !v)}
                    aria-pressed={!preferStaticPhoto}
                  >
                    <Radio size={12} aria-hidden="true" />
                    <span>{preferStaticPhoto ? '切回 3D 动态立体方向图' : '查看静态实物原图'}</span>
                  </button>
                )}
                {plate.kind === 'image' && plate.imageSrc && plate.hasSchematicToggle && (
                  <button
                    type="button"
                    className="ant-plate-mode-btn"
                    onClick={() => toggleSchematic(idx)}
                    aria-pressed={isSvgView}
                  >
                    <Layers size={12} aria-hidden="true" />
                    <span>{isSvgView ? '切回实景照片' : '切换电磁原理图解'}</span>
                  </button>
                )}
              </figcaption>
            </figure>
          );
        })}
      </div>

      {/* Band 3: Structured Distinctive Profile ("单独特色") & Reading Guide */}
      <div className="ant-plate-distinctive">
        <p className="ant-plate-distinctive-lead">
          <strong>单独特色</strong>
          {entry.distinctive.signature}
        </p>
        <div className="ant-plate-distinctive-cols">
          <div>
            <span className="ant-plate-subhead">核心工程优势</span>
            <ul className="ant-plate-list">
              {entry.distinctive.strengths.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="ant-plate-tradeoff-box">
            <span className="ant-plate-subhead">物理制约与工程边界</span>
            <p className="ant-plate-tradeoff">{entry.distinctive.tradeoff}</p>
          </div>
        </div>
        <div className="ant-plate-guide">
          <Compass size={13} className="ant-plate-guide-icon" aria-hidden="true" />
          <span>
            <strong>实验对照</strong>
            {entry.readingGuide}
          </span>
        </div>
      </div>

      {lightboxNode}
    </aside>
  );
});
