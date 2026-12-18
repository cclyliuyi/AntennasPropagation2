import { chapterRoutes } from './chapterRoutes.ts';
import { JourneyButton } from '../components/journey/Journey.tsx';
import { BOOK_CHAPTERS, type ActiveChapter } from '../data/bookCatalog.ts';
import { inquiries } from '../data/inquiries.ts';
import { ChapterEtching } from './ChapterEtching.tsx';
import { CHAPTER_FLOW_SPINES, chapterIntroductions, questions } from './chapterQuestions.ts';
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
        <p><strong>{questions[chapter][0]}</strong></p>
        <p className={chapter === 1 ? 'ch1-look' : undefined}>{chapterIntroductions[chapter]}</p>
        <JourneyButton chapter={chapter} />
      </div>
      {chapter !== 1 && <div className="opening-action">
        <ChapterEtching id={chapter} />
        <select
          className="chapter-flow-list"
          aria-label="进入本章探究"
          value=""
          onChange={(e) => onSelectChapter(chapter, e.target.value)}
        >
          <option disabled value="">
            选择探究
          </option>
          <option value={ch.sections[0].num}>{ch.sections[0].num}　{ch.sections[0].title}</option>
          {chapterRoutes(chapter).map(({ title, items }) => (
            <optgroup key={title} label={title}>
              {items.map(({ section }) => (
                <option key={section.num} value={section.num}>{section.num}　{section.title}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>}

      {chapter !== 1 && <div className="chapter-flow-strip" aria-label="本章知识脉络">
        <div className="chapter-flow-head">
          <span className="chapter-flow-kicker">本章思路</span>
          <p className="chapter-flow-summary">{flowSummary}</p>
        </div>
      </div>}
    </div>
  );
}
