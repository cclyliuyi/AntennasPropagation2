import React, { Suspense, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Box, Image as ImageIcon, X } from 'lucide-react';
import type { AntennaShowcaseEntry } from '../../data/antennaGalleryData';
import type { ActiveChapter } from '../../data/bookCatalog';
import { withBaseUrl } from '../../utils/assetUrl';
import { AntennaPatternOverlay } from '../AntennaPatternOverlay';
import { AntennaSceneSvg } from '../AntennaSceneSvg';
import { Ch01ScaleAtlas3D, hasAtlas3D, SpecimenAtlas3D } from './atlas3dRegistry';
import {
  CH01_ANTENNA_MAP,
  CH01_ANTENNA_SPECS,
  type Ch01AntennaId,
} from './ch01ScalePhysics';
import { SPECIMEN_3D_CONFIGS } from './specimenPhysics';

export interface AntennaAtlasDetailModalProps {
  entry: AntennaShowcaseEntry;
  onClose: () => void;
  onSelectChapter: (ch: ActiveChapter, sectionNum?: string) => void;
}

type ModalViewMode = '3d' | 'photo';

export const AntennaAtlasDetailModal: React.FC<AntennaAtlasDetailModalProps> = ({
  entry,
  onClose,
  onSelectChapter,
}) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<ModalViewMode>(hasAtlas3D(entry.id) ? '3d' : 'photo');
  const [unavailable, setUnavailable] = useState(false);

  const showPhotoFallback = () => {
    setUnavailable(true);
    setMode('photo');
  };

  // Ch01 4-antenna sync state
  const [ch01HoverId, setCh01HoverId] = useState<Ch01AntennaId | null>(null);
  const [ch01SelectedId, setCh01SelectedId] = useState<Ch01AntennaId | null>(null);
  const [ch01ActiveId, setCh01ActiveId] = useState<Ch01AntennaId>('am-tower');

  // Specimen 3-part sync state
  const [partHoverId, setPartHoverId] = useState<string | null>(null);
  const [partSelectedId, setPartSelectedId] = useState<string | null>(null);

  const isCh01 = entry.id === 'ch01-electrical-scale';
  const specimenId = hasAtlas3D(entry.id) && entry.id !== 'ch01-electrical-scale' ? entry.id : null;
  const specimenCfg = specimenId ? SPECIMEN_3D_CONFIGS[specimenId] : null;

  const [partActiveId, setPartActiveId] = useState(specimenCfg?.parts[0].id ?? '');

  useLayoutEffect(() => {
    const el = dialog.current!;
    const previousOverflow = document.body.style.overflow;
    const trigger = document.activeElement;
    el.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      el.close();
      document.body.style.overflow = previousOverflow;
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  const activeCh01Spec = CH01_ANTENNA_MAP[ch01HoverId ?? ch01SelectedId ?? ch01ActiveId];
  const activePart = specimenCfg
    ? specimenCfg.parts.find((p) => p.id === (partHoverId ?? partSelectedId ?? partActiveId)) ??
      specimenCfg.parts[0]
    : null;

  const modalNode = (
    <dialog
      ref={dialog}
      onCancel={onClose}
      onKeyDown={event => event.stopPropagation()}
      className="atlas-3d-modal-backdrop"
      aria-modal="true"
      aria-label={`${entry.nameZh} 3D 交互图谱`}
      data-testid="atlas-3d-detail-modal"
      data-atlas-id={entry.id}
      data-view-mode={mode}
      onClick={onClose}
    >
      <div className="atlas-3d-modal-dialog" onClick={(e) => e.stopPropagation()}>
        {/* Top editorial header with instant 3D <-> Real Photo toggle */}
        <header className="atlas-3d-modal-head">
          <div className="atlas-3d-modal-title-wrap">
            <div className="atlas-3d-modal-kicker">
              <span className="ant-atlas-ch">
                第 {entry.chapter} 章 · {entry.sectionRef}
              </span>
              <span aria-hidden="true">·</span>
              <span>{entry.family}</span>
              <span aria-hidden="true">·</span>
              <span>{entry.nameEn}</span>
            </div>
            <h3 className="atlas-3d-modal-title">{entry.nameZh}</h3>
          </div>

          <div className="atlas-3d-modal-actions">
            <div className="atlas-3d-mode-switch" role="tablist" aria-label="切换 3D 视图或实物照片">
              <button
                type="button"
                role="tab"
                aria-selected={mode === '3d'}
                className={`atlas-3d-mode-tab${mode === '3d' ? ' is-on' : ''}`}
                disabled={!hasAtlas3D(entry.id)}
                onClick={() => { setUnavailable(false); setMode('3d'); }}
              >
                <Box size={13} aria-hidden="true" />
                <span>3D 立体动态图谱</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'photo'}
                className={`atlas-3d-mode-tab${mode === 'photo' ? ' is-on' : ''}`}
                onClick={() => setMode('photo')}
              >
                <ImageIcon size={13} aria-hidden="true" />
                <span>实物图版照片</span>
              </button>
            </div>

            <button
              type="button"
              className="atlas-3d-modal-close"
              onClick={onClose}
              aria-label="关闭图谱详情"
            >
              <X size={16} aria-hidden="true" />
              <span>关闭</span>
            </button>
          </div>
        </header>

        {/* Body: 3D Interactive Stage OR Real Hardware Photo Plates */}
        {mode === '3d' ? (
          <div className="atlas-3d-modal-split">
            <div className="atlas-3d-modal-stage">
              <Suspense fallback={<div className="atlas-3d-loading" role="status">正在装入三维场景…</div>}>
                {isCh01 ? (
                  <Ch01ScaleAtlas3D
                    onUnavailable={showPhotoFallback}
                    externalHoverId={ch01HoverId}
                    selectedId={ch01SelectedId}
                    onSelectAntenna={setCh01SelectedId}
                    onActiveChange={setCh01ActiveId}
                  />
                ) : specimenId ? (
                  <SpecimenAtlas3D
                    onUnavailable={showPhotoFallback}
                    specimenId={specimenId}
                    externalHoverPartId={partHoverId}
                    selectedPartId={partSelectedId}
                    onSelectPart={setPartSelectedId}
                    onActivePartChange={setPartActiveId}
                  />
                ) : null}
              </Suspense>
            </div>

            <aside className="atlas-3d-modal-side">
              {isCh01 ? (
                <>
                  <p className="ant-atlas-featured-lead">
                    悬停或点击下方任意天线，三维立体方向图将即时展开，视角同步侧转，清晰呈现法向贴片与毫米波阵列的立体波束纵深。
                  </p>

                  <div
                    className="ch01-specimen-list"
                    role="group"
                    aria-label="第 1 章四类跨尺度天线列表"
                    onMouseLeave={() => setCh01HoverId(null)}
                  >
                    {CH01_ANTENNA_SPECS.map((spec) => {
                      const isActive = activeCh01Spec.id === spec.id;
                      const isLocked = ch01SelectedId === spec.id;
                      return (
                        <button
                          key={spec.id}
                          type="button"
                          className={`ch01-specimen-row${isActive ? ' is-active' : ''}${isLocked ? ' is-locked' : ''}`}
                          onMouseEnter={() => setCh01HoverId(spec.id)}
                          onFocus={() => setCh01HoverId(spec.id)}
                          onBlur={() => setCh01HoverId(null)}
                          onClick={() =>
                            setCh01SelectedId((prev) => (prev === spec.id ? null : spec.id))
                          }
                          aria-pressed={isLocked}
                        >
                          <span
                            className="ch01-specimen-bar"
                            style={{ backgroundColor: spec.accentHex }}
                            aria-hidden="true"
                          />
                          <span className="ch01-specimen-main">
                            <span className="ch01-specimen-top">
                              <span className="ch01-specimen-name">{spec.nameZh}</span>
                              <span className="ch01-specimen-freq">
                                {spec.frequencyLabel} · {spec.wavelengthLabel}
                              </span>
                            </span>
                            <span className="ch01-specimen-sub">
                              <span>{spec.physicalSizeLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span>{spec.patternTitle}</span>
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="ch01-specimen-note">
                    <div className="ch01-specimen-note-metrics">
                      <span>{activeCh01Spec.electricalScaleLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeCh01Spec.gainLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeCh01Spec.beamwidthLabel}</span>
                    </div>
                    <p>{activeCh01Spec.patternSummary}</p>
                  </div>
                </>
              ) : specimenCfg && activePart ? (
                <>
                  <div className="atlas-3d-spec-strip">
                    <div>
                      <span className="atlas-3d-spec-k">典型频段</span>
                      <span className="atlas-3d-spec-v">{specimenCfg.frequencyLabel}</span>
                    </div>
                    <div>
                      <span className="atlas-3d-spec-k">增益与波束</span>
                      <span className="atlas-3d-spec-v">{specimenCfg.gainLabel}</span>
                    </div>
                    <div>
                      <span className="atlas-3d-spec-k">极化特性</span>
                      <span className="atlas-3d-spec-v">{specimenCfg.polarizationLabel}</span>
                    </div>
                  </div>

                  <div
                    className="ch01-specimen-list"
                    role="group"
                    aria-label="切换 3D 观察视角与物理结构要点"
                    onMouseLeave={() => setPartHoverId(null)}
                  >
                    {specimenCfg.parts.map((part) => {
                      const isActive = activePart.id === part.id;
                      const isLocked = partSelectedId === part.id;
                      return (
                        <button
                          key={part.id}
                          type="button"
                          className={`ch01-specimen-row${isActive ? ' is-active' : ''}${isLocked ? ' is-locked' : ''}`}
                          onMouseEnter={() => setPartHoverId(part.id)}
                          onFocus={() => setPartHoverId(part.id)}
                          onBlur={() => setPartHoverId(null)}
                          onClick={() =>
                            setPartSelectedId((prev) => (prev === part.id ? null : part.id))
                          }
                          aria-pressed={isLocked}
                        >
                          <span
                            className="ch01-specimen-bar"
                            style={{ backgroundColor: part.accentHex }}
                            aria-hidden="true"
                          />
                          <span className="ch01-specimen-main">
                            <span className="ch01-specimen-top">
                              <span className="ch01-specimen-name">{part.title}</span>
                            </span>
                            <span className="ch01-specimen-sub">
                              <span>{part.metric}</span>
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="ch01-specimen-note">
                    <div className="ch01-specimen-note-metrics">
                      <span>{specimenCfg.patternTitle}</span>
                    </div>
                    <p>{activePart.description}</p>
                  </div>
                </>
              ) : null}

              <div className="atlas-3d-modal-foot">
                <button
                  type="button"
                  className="ant-atlas-featured-jump"
                  onClick={() => {
                    onClose();
                    onSelectChapter(entry.chapter as ActiveChapter, entry.sectionAnchor);
                  }}
                >
                  <span>直达第 {entry.chapter} 章正文与实验台</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            </aside>
          </div>
        ) : (
          <div className="atlas-3d-photo-pane">
            {unavailable && (
              <p role="status" className="atlas-3d-notice">
                当前设备未能启动 WebGL 2，已为你打开实物照片。可点击「3D 立体动态图谱」重试。
              </p>
            )}
            <div className="atlas-3d-photo-grid">
              {entry.plates.map((plate) => (
                <figure key={plate.figureCode} className="atlas-3d-photo-fig">
                  <div className="atlas-3d-photo-stage">
                    {plate.kind === 'image' && plate.imageSrc ? (
                      <>
                        <img
                          src={withBaseUrl(plate.imageSrc)}
                          alt={plate.alt}
                          decoding="async"
                          referrerPolicy="no-referrer"
                        />
                        <AntennaPatternOverlay
                          antennaId={entry.id}
                          figureCode={plate.figureCode}
                        />
                      </>
                    ) : (
                      <AntennaSceneSvg sceneId={plate.svgId} />
                    )}
                  </div>
                  <figcaption className="atlas-3d-photo-cap">
                    <div className="ant-plate-caption-head">
                      <span className="ant-plate-figcode">{plate.figureCode}</span>
                      <span className="ant-plate-role">{plate.role}</span>
                      <span>{plate.title}</span>
                    </div>
                    <p>{plate.caption}</p>
                  </figcaption>
                </figure>
              ))}
            </div>

            <div className="atlas-3d-photo-footer">
              <p className="atlas-3d-photo-sig">
                <strong>工程特色</strong>
                {entry.distinctive.signature}
              </p>
              <button
                type="button"
                className="ant-atlas-featured-jump"
                onClick={() => {
                  onClose();
                  onSelectChapter(entry.chapter as ActiveChapter, entry.sectionAnchor);
                }}
              >
                <span>直达第 {entry.chapter} 章正文与实验台</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(modalNode, document.body);
};
