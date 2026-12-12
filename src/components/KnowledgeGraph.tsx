import { ALL_CHAPTER_REVIEW_BUNDLES } from '../data/unifiedBookReviewData.ts';
import { BookChapterMap } from '../publication/BookChapterMap.tsx';
import { MathProse } from './RichText.tsx';
import { ChapterMethodologyBridge } from './ChapterMethodologyBridge.tsx';
import { UnifiedKnowledgeGraph } from './UnifiedKnowledgeGraph.tsx';
import { UnifiedReviewCards } from './UnifiedReviewCards.tsx';

interface KnowledgeGraphProps {
  masteredSections: Record<string, boolean>;
  onJumpSection: (secNum: string) => void;
  onSwitchChapter?: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
}

export function KnowledgeGraph({
  onJumpSection,
  onSwitchChapter,
}: KnowledgeGraphProps) {
  const bundle = ALL_CHAPTER_REVIEW_BUNDLES[1];

  return (
    <MathProse>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <ChapterMethodologyBridge
          chapter={1}
          onSelectChapter={onSwitchChapter}
          onNavigateSection={(sec) => onJumpSection(sec.replace(/^§\s*/, '').split('/')[0])}
        />

        <UnifiedKnowledgeGraph
          chapter={1}
          title={bundle.kgTitle}
          subtitle={bundle.kgSubtitle}
          lanes={bundle.lanes}
          nodes={bundle.nodes}
          edges={bundle.edges}
          defaultSelectedId={bundle.defaultSelectedId}
          onSelectChapter={onSwitchChapter}
          onNavigateSection={(sec) => onJumpSection(sec.replace(/^§\s*/, '').split('/')[0])}
        />

        <UnifiedReviewCards
          chapter={1}
          cards={bundle.cards}
          onNavigateSection={(sec) => onJumpSection(sec.replace(/^§\s*/, '').split('/')[0])}
        />

        <BookChapterMap currentChapter={1} onSelectChapter={onSwitchChapter} />
      </div>
    </MathProse>
  );
}
