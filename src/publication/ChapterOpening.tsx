import { JourneyButton } from "../components/journey/Journey.tsx";
import { BOOK_CHAPTERS, type ActiveChapter } from '../data/bookCatalog.ts';
import { inquiries } from '../data/inquiries.ts';
import { ChapterEtching } from './ChapterEtching.tsx';
import { questions } from './chapterQuestions.ts';
import { usePublication } from './PublicationContext.tsx';

export function ChapterOpening({ chapter }: { chapter: ActiveChapter }) {
  const ch = BOOK_CHAPTERS[chapter - 1];
  const { onSelectChapter } = usePublication();
  const count = ch.sections.filter((s) => inquiries.has(s.num)).length;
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
    </div>
  );
}
