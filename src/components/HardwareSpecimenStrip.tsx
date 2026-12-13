import { withBaseUrl } from '../utils/assetUrl.ts';
import { memo, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import type { HardwareSpecimen } from '../data/hardwareRealismCatalog.ts';

interface HardwareSpecimenStripProps {
  specimen: HardwareSpecimen;
  /** 'inquiry' for compact InquiryLesson context; 'sandbox' for interactive experiment benches */
  variant?: 'inquiry' | 'sandbox';
  /** Optional real-time operating summary reflecting live sandbox controls */
  liveStatus?: string;
}

export const HardwareSpecimenStrip = memo(function HardwareSpecimenStrip({
  specimen,
  variant = 'sandbox',
  liveStatus,
}: HardwareSpecimenStripProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  return (
    <>
      <figure
        className={`hw-specimen hw-specimen--${variant}`}
        data-hardware-specimen={variant}
      >
        <button
          type="button"
          className="hw-specimen-media"
          onClick={() => !imgFailed && setZoomed(true)}
          aria-label={`放大查看工程示意图：${specimen.componentName}`}
          title="点击放大查看结构示意"
        >
          {!imgFailed ? (
            <>
              <img
                src={withBaseUrl(specimen.image)}
                alt={specimen.alt}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
              />
              <span className="hw-specimen-zoom" aria-hidden="true">
                <Maximize2 size={12} />
              </span>
            </>
          ) : (
            <div className="hw-specimen-fallback" aria-hidden="true">
              <svg viewBox="0 0 120 68" width="120" height="68" fill="none">
                <line x1="60" y1="10" x2="60" y2="58" stroke="currentColor" strokeWidth="2" />
                <line x1="26" y1="26" x2="94" y2="26" stroke="currentColor" strokeWidth="2.4" />
                <circle cx="60" cy="26" r="4" fill="var(--c-copper)" />
                <path d="M38 14 A26 26 0 0 1 82 14" stroke="var(--c-copper)" strokeWidth="1.2" strokeDasharray="3 3" />
                <path d="M28 8 A38 38 0 0 1 92 8" stroke="currentColor" strokeWidth="1" opacity="0.5" />
              </svg>
              <span>{specimen.componentName}</span>
            </div>
          )}
        </button>

        <figcaption className="hw-specimen-body">
          <div className="hw-specimen-kicker">
            <span>{specimen.provenance === 'photo' ? '工程实景参考' : '工程结构示意（AI 生成）'}</span>
            {specimen.sceneTag && (
              <>
                <span aria-hidden="true">·</span>
                <span>{specimen.sceneTag}</span>
              </>
            )}
          </div>
          <div className="hw-specimen-title">{specimen.componentName}</div>
          <div className="hw-specimen-scale">{specimen.bandScale}</div>
          <p className="hw-specimen-copy">{specimen.engineeringContext}</p>
          {liveStatus && (
            <div className="hw-specimen-live" aria-live="polite">
              <span className="hw-specimen-live-label">当前实验映射</span>
              <span>{liveStatus}</span>
            </div>
          )}
        </figcaption>
      </figure>

      {zoomed && !imgFailed && (
        <div
          className="hw-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={specimen.componentName}
          onClick={() => setZoomed(false)}
        >
          <div className="hw-lightbox-card" onClick={(e) => e.stopPropagation()}>
            <div className="hw-lightbox-head">
              <div>
                <div className="hw-specimen-kicker">
                  {specimen.provenance === 'photo' ? '工程实景参考' : '工程结构示意（AI 生成）'} · {specimen.bandScale}
                </div>
                <h4>{specimen.componentName}</h4>
              </div>
              <button
                type="button"
                className="hw-lightbox-close"
                onClick={() => setZoomed(false)}
                aria-label="关闭放大预览"
              >
                <X size={16} />
              </button>
            </div>
            <img
              src={withBaseUrl(specimen.image)}
              alt={specimen.alt}
              referrerPolicy="no-referrer"
            />
            <p className="hw-lightbox-caption">{specimen.engineeringContext}</p>
          </div>
        </div>
      )}
    </>
  );
});
