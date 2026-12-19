import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { AntennaSpecimen } from '../data/catalog';
import { references } from '../data/references';
import { SPECIMEN_IMAGES } from '../data/images';
import {
  formatFrequencyMHz,
  formatWavelengthRange,
  formatWavenumberRange,
} from '../utils/physics';
import { PatternSchematicSvg } from './PatternSchematicSvg';

interface SpecimenModalProps {
  specimen: AntennaSpecimen;
  categoryLabel: string;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  hasMultiple: boolean;
  onSelectTag: (tag: string) => void;
}

type ViewMode = 'overlay' | 'photo' | 'split';

export const SpecimenModal: React.FC<SpecimenModalProps> = ({
  specimen,
  categoryLabel,
  onClose,
  onPrev,
  onNext,
  hasMultiple,
  onSelectTag,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('overlay');
  const nearField = specimen.schematic.kind === 'nfc_ferrite_coil';
  const reference = references[specimen.id];
  const imgSrc = SPECIMEN_IMAGES[specimen.imageKey];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && hasMultiple) onPrev();
      if (e.key === 'ArrowRight' && hasMultiple) onNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onPrev, onNext, hasMultiple]);

  const wavenumberRange = formatWavenumberRange(specimen.freqMinMHz, specimen.freqMaxMHz);
  const wavelengthRange = formatWavelengthRange(specimen.freqMinMHz, specimen.freqMaxMHz);
  const kRef = formatWavenumberRange(specimen.refFreqMHz, specimen.refFreqMHz);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 md:p-8 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="specimen-modal-title"
      onClick={onClose}
    >
      <div
        className={`relative flex max-h-[92vh] w-full ${
          viewMode === 'split' ? 'max-w-7xl' : 'max-w-6xl'
        } flex-col overflow-hidden bg-white shadow-2xl border border-slate-200 transition-[max-width] duration-200`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar inside lightbox */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-3 py-3 sm:px-6 sm:py-4">
          <div className="flex items-baseline gap-3 min-w-0">
            <span className="font-mono text-xs text-slate-400 shrink-0">NO.{specimen.id}</span>
            <h2
              id="specimen-modal-title"
              className="text-sm leading-snug md:text-xl font-semibold tracking-tight text-slate-900"
            >
              {specimen.nameZh}
            </h2>
            <span className="hidden sm:inline truncate text-sm text-slate-500">
              {specimen.nameEn}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasMultiple && (
              <div className="flex items-center border border-slate-200">
                <button
                  type="button"
                  onClick={onPrev}
                  className="p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                  aria-label="上一款天线"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onNext}
                  className="border-l border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                  aria-label="下一款天线"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
              aria-label="关闭鉴赏详情"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable interior */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto overscroll-contain lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
          {/* Visual exhibition column */}
          <div className="flex flex-col border-b border-slate-200 bg-white lg:col-span-7 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:border-r lg:border-b-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-3 py-3 sm:px-6">
              <span className="text-xs text-slate-500">
                {categoryLabel} · {specimen.eraTag}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex border border-slate-200 text-xs">
                  {(
                    [
                      ['overlay', nearField ? '近场叠加' : '方向图叠加'],
                      ['photo', '结构图'],
                      ['split', '三图对照'],
                    ] as Array<[ViewMode, string]>
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setViewMode(mode)}
                      aria-pressed={viewMode === mode}
                      className={`px-2 sm:px-3 py-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        viewMode === mode
                          ? 'bg-slate-900 text-white font-medium'
                          : 'bg-white text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-1 flex-col justify-between bg-white p-3 sm:p-5">
              {viewMode === 'overlay' ? (
                <div className="my-auto mx-auto relative aspect-[4/3] w-full max-w-[580px] border border-slate-100 bg-white overflow-hidden">
                  <img
                    src={imgSrc}
                    style={{ scale: specimen.schematic.imageScale }}
                    alt={specimen.nameZh}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain bg-white"
                  />
                  <div className="absolute inset-0">
                    <PatternSchematicSvg specimen={specimen} mode="overlay" />
                  </div>
                </div>
              ) : viewMode === 'photo' ? (
                <div className="my-auto mx-auto aspect-[4/3] w-full max-w-[580px] bg-white">
                  <img
                    src={imgSrc}
                    alt={specimen.nameZh}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain bg-white"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {/* FIG A: Studio AI-redrawn structure */}
                  <figure className="flex flex-col border border-slate-200/80 bg-white p-2.5">
                    <div className="mx-auto aspect-[4/3] w-full bg-white flex items-center justify-center overflow-hidden">
                      <img
                        src={imgSrc}
                        alt={`${specimen.nameZh}（馆藏 AI 重绘结构图）`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <figcaption className="mt-2 border-t border-slate-100 pt-1.5 text-[11px] text-slate-500 font-mono">
                      FIG A · 馆藏 AI 重绘结构图
                    </figcaption>
                  </figure>

                  {/* FIG B: 2D Principal-Plane Radiation Pattern */}
                  <figure className="flex flex-col border border-slate-200/80 bg-white p-2.5">
                    <div className="mx-auto aspect-[4/3] w-full bg-white flex items-center justify-center overflow-hidden">
                      <PatternSchematicSvg specimen={specimen} mode="standalone" />
                    </div>
                    <figcaption className="mt-2 border-t border-slate-100 pt-1.5 text-[11px] text-slate-500 font-mono">
                      FIG B · {nearField ? '近场磁通剖面示意' : '相对场幅度切面示意'}
                    </figcaption>
                  </figure>

                  {/* FIG C: Original Reference Photo / Paper Figure */}
                  <figure className="sm:col-span-2 flex flex-col border border-slate-200/80 bg-slate-50/40 p-3">
                    {reference?.refImage ? (
                      <>
                        <div className="mx-auto flex h-[220px] sm:h-[250px] w-full items-center justify-center bg-white border border-slate-100 p-2 overflow-hidden">
                          <img
                            src={reference.refImage}
                            alt={`${specimen.nameZh} 原始实物/文献参考图`}
                            referrerPolicy="no-referrer"
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                        <figcaption className="mt-2.5 border-t border-slate-200/70 pt-2 space-y-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="text-[11px] font-mono font-medium text-slate-700">
                              FIG C · 原始实物 / 文献参考图
                            </span>
                            <a
                              href={reference.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-teal-800 underline underline-offset-4 hover:text-teal-950"
                            >
                              查看原文献 / 原始网页 ↗
                            </a>
                          </div>
                          {reference.refCaption && (
                            <p className="text-xs leading-relaxed text-slate-700">
                              {reference.refCaption}
                            </p>
                          )}
                          <p className="text-[11px] leading-relaxed text-slate-500">
                            出处：{reference.refSource || reference.title} · 原图版权归原作者/机构所有，FIG A 馆藏插画系基于其物理结构经 AI 重新绘制，仅作教学与图书溯源对照。
                          </p>
                        </figcaption>
                      </>
                    ) : (
                      <div className="flex flex-col gap-2 py-4 px-2 text-xs text-slate-600">
                        <div className="font-mono text-[11px] font-medium text-slate-500">
                          FIG C · 原始实物 / 文献参考图
                        </div>
                        <p className="leading-relaxed text-slate-600">
                          {reference?.refCaption
                            ? reference.refCaption
                            : '该早期经典条目暂未归档本地原始实物参考图，可先通过下方原文献或工程网页核对实物结构。'}
                        </p>
                        {reference?.url && (
                          <div>
                            <a
                              href={reference.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-teal-800 underline underline-offset-4 hover:text-teal-950"
                            >
                              {reference.title} ↗
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                  </figure>
                </div>
              )}

              <div className="mt-5 border-t border-slate-100 pt-3.5 text-xs text-slate-500 flex flex-wrap gap-x-6 gap-y-1">
                <span>{specimen.schematic.ePlaneLabel}</span>
                <span>{specimen.schematic.hPlaneLabel}</span>
                {!nearField && <p className="w-full leading-relaxed">
                  红点是绘图原点，不代表实测相位中心。图示采用相对场幅度，波束宽度未按实测比例绘制。
                  {viewMode === 'split' && '切面采用局部坐标，0° 指向参考轴，垂轴切面从横向起算。'}
                </p>}
              </div>
            </div>
          </div>

          {/* Engineering specification dossier */}
          <div className="flex flex-col bg-slate-50/50 p-6 lg:col-span-5 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-400">
              电磁物理档案
            </h3>

            <dl className="mt-3.5 divide-y divide-slate-200/70 border-y border-slate-200/80 text-sm">
              <div className="grid grid-cols-12 gap-2 py-2.5">
                <dt className="col-span-4 text-xs text-slate-500">工作频段</dt>
                <dd className="col-span-8 font-mono text-xs text-slate-900 tabular-nums">
                  {specimen.freqBand}
                </dd>
              </div>
              <div className="grid grid-cols-12 gap-2 py-2.5">
                <dt className="col-span-4 text-xs text-slate-500">波数 k 与波长</dt>
                <dd className="col-span-8 font-mono text-xs text-slate-900 tabular-nums">
                  <div>k = {wavenumberRange}</div>
                  <div className="mt-0.5 text-slate-500">
                    λ = {wavelengthRange}（参考 {formatFrequencyMHz(specimen.refFreqMHz)} 时 k ≈ {kRef}）
                  </div>
                </dd>
              </div>
              <div className="grid grid-cols-12 gap-2 py-2.5">
                <dt className="col-span-4 text-xs text-slate-500">电尺寸特征</dt>
                <dd className="col-span-8 text-xs text-slate-900">{specimen.electricalSize}</dd>
              </div>
              <div className="grid grid-cols-12 gap-2 py-2.5">
                <dt className="col-span-4 text-xs text-slate-500">{nearField ? '耦合方式' : '极化方式'}</dt>
                <dd className="col-span-8 text-xs font-medium text-teal-900">{specimen.polarization}</dd>
              </div>
              <div className="grid grid-cols-12 gap-2 py-2.5">
                <dt className="col-span-4 text-xs text-slate-500">{nearField ? '近场分布' : '方向图与增益'}</dt>
                <dd className="col-span-8 text-xs text-slate-900">
                  <div>{specimen.patternShape}</div>
                  {!nearField && <div className="mt-0.5 font-mono text-slate-600">
                    增益 {specimen.gainTypical} · 波束宽度 {specimen.beamwidth}
                  </div>}
                </dd>
              </div>
              <div className="grid grid-cols-12 gap-2 py-2.5">
                <dt className="col-span-4 text-xs text-slate-500">馈电与匹配</dt>
                <dd className="col-span-8 text-xs text-slate-900">{specimen.impedance}</dd>
              </div>
            </dl>

            <div className="mt-5">
              <h4 className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                {nearField ? '磁耦合原理' : '辐射机理与工作原理'}
              </h4>
              <p className="mt-2 text-[13.5px] leading-relaxed text-slate-700 whitespace-pre-line">
                {specimen.radiationMechanism}
              </p>
            </div>

            <div className="mt-5">
              <h4 className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                主要应用场景与搭载平台
              </h4>
              <ul className="mt-2 space-y-1 text-[13px] text-slate-700">
                {specimen.platforms.map((p) => (
                  <li key={p} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-teal-800" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 border-l-2 border-teal-800/70 pl-3.5">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-teal-900">
                馆藏评注
              </h4>
              <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
                {specimen.curatorialNote}
              </p>
            </div>

            {reference && (
              <div className="mt-4 border border-slate-200/80 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    参考文献与原图出处
                  </span>
                  {reference.refImage && viewMode !== 'split' && (
                    <button
                      type="button"
                      onClick={() => setViewMode('split')}
                      className="text-[11px] font-medium text-teal-800 hover:text-teal-950 underline underline-offset-4 cursor-pointer"
                    >
                      在三图对照中查看原图 →
                    </button>
                  )}
                </div>
                <p className="mt-1">
                  <a
                    className="text-teal-800 underline underline-offset-4 hover:text-teal-950"
                    href={reference.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {reference.title} ↗
                  </a>
                </p>
              </div>
            )}

            {/* Interactive cross-tag filter jumps */}
            <div className="mt-6 border-t border-slate-200/80 pt-4">
              <div className="text-[11px] text-slate-400 mb-2">点击标签筛选同类特性的其他天线</div>
              <div className="flex flex-wrap gap-1.5">
                {specimen.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      onSelectTag(tag);
                      onClose();
                    }}
                    className="border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:border-teal-800 hover:text-teal-900 transition-colors cursor-pointer"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
