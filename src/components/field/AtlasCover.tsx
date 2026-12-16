import { memo } from 'react';
import { withBaseUrl } from '../../utils/assetUrl.ts';
import { plates } from './atlasStories.ts';

// The wavefronts and index marks are book illustrations. Only the plate below uses model coordinates.
function TransmitterPrint() {
  return (
    <div className="atlas-print" aria-hidden="true">
      <img src={withBaseUrl('/frontispieces/field-atlas-night.webp')} alt="" width="2172" height="724" />
      <svg viewBox="0 0 2172 724" fill="none">
        <defs>
          <linearGradient id="atlas-wave-ink" x1="0" y1="-244" x2="0" y2="208" gradientUnits="userSpaceOnUse">
            <stop stopColor="#a4dbcb" stopOpacity="0" />
            <stop offset=".53" stopColor="#a4dbcb" stopOpacity=".88" />
            <stop offset="1" stopColor="#a4dbcb" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g transform="translate(1490 178)">
          {Array.from({ length: 10 }, (_, i) => (
            <ellipse key={i} rx={52 + i * 57} ry={35 + i * 36} stroke="url(#atlas-wave-ink)"
              strokeWidth={i % 3 ? 1.25 : 2} strokeDasharray={i % 3 === 1 ? '3 6' : undefined}
              opacity={1 - i * .058} />
          ))}
          <g fill="#ffd39b">
            <circle cx="-166" r="4" />
            <circle cx="280" r="4" />
            <circle cx="-451" r="3.5" />
          </g>
        </g>
      </svg>
    </div>
  );
}

const motifs: Record<string, string> = {
    '1.3': 'M24 6V17M24 23V34 M18 13Q12 20 18 27 M30 13Q36 20 30 27 M13 9Q3 20 13 31 M35 9Q45 20 35 31 M8 5Q-6 20 8 35 M40 5Q54 20 40 35',
    '3.3': 'M5 20H43 M24 3V37 M8.4 29A18 8 -30 1 1 39.6 11A18 8 -30 1 1 8.4 29 M24 20L35 7 M29 7H35V13',
    '5.6': 'M6 35V26L17 7 M15 35V26L24 11 M24 35V26L31 15 M33 35V26L38 19 M42 35V26L45 23 M11 3L46 24 M6 10L39 30',
    '9.5': 'M3 6V31 M9 6V26 M15 6V19 M8 35L22 19L38 35 M22 6V19 M28 6V18Q28 23 32 25 M35 6V18Q35 27 41 29 M42 6V18Q42 22 45 24',
    '11.3': 'M3 32Q24 19 45 32 M4 18Q24 2 44 18 M4 12Q24 -4 44 12 M7 29Q24 -2 41 29 M35 27L41 29L42 23',
};

function PlateMark({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 48 40" fill="none" stroke="currentColor" strokeWidth="1.5"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={motifs[id]} />
    </svg>
  );
}

export const AtlasCover = memo(function AtlasCover({ index, onSelect }: {
  index: number;
  onSelect: (index: number) => void;
}) {
  return (
    <header className="atlas-cover">
      <TransmitterPrint />
      <div className="atlas-intro">
        <em className="folio-english" lang="en">Field Studies</em>
        <h2 className="folio-heading" id="atlas-title">电磁图志</h2>
        <p>图上的线，<span>都是电波走过的路吗？</span></p>
      </div>
      <div className="field-index" role="group" aria-label="选择图版">
        {plates.map((plate, i) => (
          <button type="button" key={plate.id} onClick={() => onSelect(i)} aria-pressed={index === i}
            title={plate.picture + ' · ' + plate.title}>
            <PlateMark id={plate.id} />
            <span>{plate.num}</span>
            {plate.topic}
          </button>
        ))}
      </div>
    </header>
  );
});
