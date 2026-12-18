import { ArrowRight } from 'lucide-react';
import type { ActiveChapter } from '../data/bookCatalog.ts';
import { chapterRoutes } from './chapterRoutes.ts';
import { usePublication } from './PublicationContext.tsx';

export function ChapterQuestionMap({ chapter, practiced = {} }: {
  chapter: ActiveChapter;
  practiced?: Record<string, boolean>;
}) {
  const { onSelectChapter } = usePublication();
  const groups = chapterRoutes(chapter);
  return (
    <nav className="wide chapter-map" aria-label="本章问题目录" data-no-math="true">
      <h3>带着{groups.length === 3 ? '三' : '四'}个问题读这一章</h3>
      {groups.map(({ title, items }, group) => (
        <div key={title} className="chapter-map-group">
          <h4><span>0{group + 1}</span>{title}</h4>
          <div>
            {items.map(({ section, question }) => (
              <button type="button" key={section.num} onClick={() => onSelectChapter(chapter, section.num)}>
                <span>{section.num}</span>
                <span>
                  <b>{section.title}</b>{practiced[section.num] && <em>已练习</em>}
                  <small>{question}</small>
                </span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}
