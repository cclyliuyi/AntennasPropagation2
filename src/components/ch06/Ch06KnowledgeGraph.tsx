import { ALL_CHAPTER_REVIEW_BUNDLES } from '../../data/unifiedBookReviewData.ts';
import { BookChapterMap } from '../../publication/BookChapterMap.tsx';
import { MathProse } from '../RichText.tsx';
import { ChapterMethodologyBridge } from '../ChapterMethodologyBridge.tsx';
import { UnifiedKnowledgeGraph } from '../UnifiedKnowledgeGraph.tsx';
import { UnifiedReviewCards } from '../UnifiedReviewCards.tsx';

interface Ch06KnowledgeGraphProps {
  masteredSections: Record<string, boolean>;
  onJumpSection: (secNum: string) => void;
  onSwitchChapter: (ch: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => void;
}

export function Ch06KnowledgeGraph({
  onJumpSection,
  onSwitchChapter,
}: Ch06KnowledgeGraphProps) {
  const bundle = ALL_CHAPTER_REVIEW_BUNDLES[6];

  return (
    <MathProse>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <ChapterMethodologyBridge
          chapter={6}
          onSelectChapter={onSwitchChapter}
          onNavigateSection={(sec) => onJumpSection(sec.replace(/^§\s*/, '').split('/')[0])}
        />

        <UnifiedKnowledgeGraph
          chapter={6}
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
          chapter={6}
          cards={bundle.cards}
          onNavigateSection={(sec) => onJumpSection(sec.replace(/^§\s*/, '').split('/')[0])}
        />

        <BookChapterMap currentChapter={6} onSelectChapter={onSwitchChapter} />
      </div>
    </MathProse>
  );
}
