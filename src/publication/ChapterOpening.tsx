import { JourneyButton } from '../components/journey/Journey.tsx';
import { BOOK_CHAPTERS, type ActiveChapter } from '../data/bookCatalog.ts';
import { inquiries } from '../data/inquiries.ts';
import { ChapterEtching } from './ChapterEtching.tsx';
import { CHAPTER_FLOW_SPINES, questions } from './chapterQuestions.ts';
import { usePublication } from './PublicationContext.tsx';

export function ChapterOpening({ chapter }: { chapter: ActiveChapter }) {
  const ch = BOOK_CHAPTERS[chapter - 1];
  const { onSelectChapter } = usePublication();
  const count = ch.sections.filter((s) => inquiries.has(s.num)).length;
  const flowSummary = CHAPTER_FLOW_SPINES[chapter];

  return (
    <div className="chapter-opening" data-no-math="true">
      <div className="opening-title">
        <div className="iq-folio">
          <b>第 {ch.numStr} 章</b>
          <span />
          {ch.volumeLabel}　·　{count} 组探究
        </div>
        <h1>{ch.title}</h1>
        <p>{questions[chapter][0]}</p>
        <JourneyButton chapter={chapter} />
      </div>
      <div className="opening-action">
        <ChapterEtching id={chapter} />
        <select
          aria-label="进入本章探究"
          value=""
          onChange={(e) => onSelectChapter(chapter, e.target.value)}
        >
          <option disabled value="">
            选择探究
          </option>
          {ch.sections
            .filter((s) => inquiries.has(s.num))
            .map((s) => (
              <option key={s.num} value={s.num}>
                {s.num}　{inquiries.get(s.num)!.question}
              </option>
            ))}
        </select>
      </div>

      <nav className="chapter-flow-strip" aria-label="本章知识脉络">
        <div className="chapter-flow-head">
          <span className="chapter-flow-kicker">本章主线脉络</span>
          <p className="chapter-flow-summary">{flowSummary}</p>
        </div>
        <ol className="chapter-flow-list">
          {ch.sections.map((sec, idx) => (
            <li key={sec.num} className="chapter-flow-item">
              <button
                type="button"
                className="chapter-flow-link"
                onClick={() => onSelectChapter(chapter, sec.num)}
              >
                <span className="chapter-flow-num">{sec.num}</span>
                <span>{sec.title}</span>
              </button>
              {idx < ch.sections.length - 1 && (
                <span className="chapter-flow-arrow" aria-hidden="true">→</span>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}
