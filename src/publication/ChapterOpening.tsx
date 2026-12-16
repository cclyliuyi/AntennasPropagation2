import { BOOK_CHAPTERS, type ActiveChapter } from '../data/bookCatalog.ts';
import { inquiries } from '../data/inquiries.ts';
import { ChapterEtching } from './ChapterEtching.tsx';
import { CHAPTER_FLOW_SPINES } from './chapterQuestions.ts';
import { RichText } from '../components/RichText.tsx';
import { usePublication } from './PublicationContext.tsx';

function sectionLabel(title: string) {
  return title.replace('2D²/λ', '$2D^2/\\lambda$')
    .replace(' ψ ', ' $\\psi$ ')
    .replace(' u-v ', ' $u$–$v$ ')
    .replace(/ (Q|N)(?= |、|$)/g, (_, symbol) => ' $' + symbol + '$')
    .replace('foF2', '$f_{\\mathrm{oF2}}$');
}

export function ChapterOpening({ chapter }: { chapter: ActiveChapter }) {
  const ch = BOOK_CHAPTERS[chapter - 1];
  const { onSelectChapter } = usePublication();
  const count = ch.sections.filter((s) => inquiries.has(s.num)).length;
  const entry = chapter + '.0';
  const flowSummary = CHAPTER_FLOW_SPINES[chapter];

  return (
    <div className="chapter-opening" id={'opening-' + entry} data-no-math="true">
      <div className="opening-title">
        <div className="iq-folio">
          <b>第 {ch.numStr} 章</b>
          <span />
          {ch.volumeLabel}　·　{count} 组探究
        </div>
        <h1>{ch.title}</h1>
      </div>
      <ChapterEtching id={chapter} />

      <nav className="chapter-flow-strip" aria-label="本章知识脉络">
        <div className="chapter-flow-head">
          <span className="chapter-flow-kicker">本章主线脉络</span>
          <p className="chapter-flow-summary">{flowSummary}</p>
        </div>
        <ol className="chapter-flow-list">
          {ch.sections.slice(1).map((sec) => (
            <li key={sec.num} className="chapter-flow-item">
              <button
                type="button"
                className="chapter-flow-link"
                onClick={() => onSelectChapter(chapter, sec.num)}
              >
                <span className="chapter-flow-num">{sec.num}</span>
                <span><RichText text={sectionLabel(sec.title)} /></span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}
