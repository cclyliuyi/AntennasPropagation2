import React, { useState } from 'react';
import type { AntennaSpecimen } from '../data/catalog';
import { SPECIMEN_IMAGES } from '../data/images';
import { formatWavenumberRange } from '../utils/physics';
import { PatternSchematicSvg } from './PatternSchematicSvg';

interface SpecimenCardProps {
  specimen: AntennaSpecimen;
  categoryLabel: string;
  onSelect: (specimen: AntennaSpecimen) => void;
}

export const SpecimenCard: React.FC<SpecimenCardProps> = ({
  specimen,
  categoryLabel,
  onSelect,
}) => {
  const [hovered, setHovered] = useState(false);
  const [everHovered, setEverHovered] = useState(false);
  const [imgError, setImgError] = useState(false);

  const imgSrc = SPECIMEN_IMAGES[specimen.imageKey];
  const wavenumberStr = formatWavenumberRange(specimen.freqMinMHz, specimen.freqMaxMHz);

  const handleEnter = () => {
    setHovered(true);
    setEverHovered(true);
  };

  return (
    <article
      className="group relative flex flex-col bg-white border border-slate-200/80 transition-colors duration-200 hover:border-slate-400/90 focus-within:border-teal-800"
      onMouseEnter={handleEnter}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        onClick={() => onSelect(specimen)}
        onFocus={handleEnter}
        onBlur={() => setHovered(false)}
        className="text-left focus:outline-none flex flex-col h-full cursor-pointer"
        aria-label={`查看 ${specimen.nameZh} 详情与三维相位中心辐射方向图`}
      >
        {/* Pure-white studio media viewport: hardware stays visible while translucent 3D phase-center pattern overlays on hover */}
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-white border-b border-slate-100">
          {/* Photorealistic studio render stays visible underneath so phase-center pattern aligns directly onto real hardware */}
          {imgSrc && !imgError ? (
            <img
              src={imgSrc}
              alt={`${specimen.nameZh} (${specimen.nameEn}) 纯白摄影棚实物渲染`}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImgError(true)}
              className="h-full w-full object-contain bg-white"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-slate-50 text-sm text-slate-400">
              {specimen.nameZh}
            </div>
          )}

          {/* Translucent 3D phase-center radiation pattern & schematic overlaid directly on top of hardware */}
          <div
            aria-hidden={!hovered}
            className={`absolute inset-0 transition-opacity duration-200 ease-out ${
              hovered ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            {everHovered && <PatternSchematicSvg specimen={specimen} mode="overlay" />}
          </div>

          {/* Quiet archival corner catalog index (hidden while frosted HUD top bar is visible on hover) */}
          <span
            className={`pointer-events-none absolute top-3 left-3 font-mono text-[11px] tracking-wider transition-opacity duration-150 ${
              hovered ? 'opacity-0' : 'text-slate-400 opacity-100'
            }`}
          >
            NO.{specimen.id}
          </span>

          {/* Subtle hover prompt in bottom-right */}
          <span
            className={`pointer-events-none absolute bottom-2.5 right-3 text-[11px] tracking-wide transition-opacity duration-150 ${
              hovered ? 'opacity-0' : 'text-slate-400 opacity-85'
            }`}
          >
            悬停叠加方向图
          </span>
        </div>

        {/* Clean editorial monograph caption — zero pills on static metadata */}
        <div className="flex flex-1 flex-col px-5 pt-4 pb-5">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-[17px] font-semibold tracking-tight text-slate-900 group-hover:text-teal-900 transition-colors">
              {specimen.nameZh}
            </h3>
            <span className="shrink-0 font-mono text-[11px] text-slate-400">
              {categoryLabel}
            </span>
          </div>
          <p className="mt-0.5 text-[12px] tracking-wide text-slate-500">
            {specimen.nameEn}
          </p>

          {/* Precision tabular RF parameters */}
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-slate-100 pt-3.5 text-[12px]">
            <div>
              <dt className="text-[11px] tracking-wide text-slate-400">工作频段</dt>
              <dd className="mt-0.5 font-mono text-slate-800 tabular-nums leading-snug">
                {specimen.freqBand}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] tracking-wide text-slate-400">波数 k = 2π/λ</dt>
              <dd className="mt-0.5 font-mono text-slate-800 tabular-nums leading-snug">
                {wavenumberStr}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] tracking-wide text-slate-400">极化方式</dt>
              <dd className="mt-0.5 text-slate-800 leading-snug">
                {specimen.polarization}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] tracking-wide text-slate-400">方向图形态</dt>
              <dd className="mt-0.5 text-slate-800 leading-snug">
                {specimen.patternShape}
              </dd>
            </div>
          </dl>

          {/* Primary application platform row */}
          <div className="mt-3.5 border-t border-slate-100 pt-3 text-[12px] text-slate-600 leading-relaxed">
            <span className="mr-1.5 text-[11px] tracking-wide text-slate-400">
              典型平台
            </span>
            <span>{specimen.platforms.join(' · ')}</span>
          </div>
        </div>
      </button>
    </article>
  );
};
