import { Further } from '../chapters/ch01/Reading.tsx';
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
      <Further label="知识图谱 · 回到相关小节">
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
      </Further>
      <Further label="复习卡片 · 先回忆，再核对">
        <UnifiedReviewCards
          chapter={1}
          cards={bundle.cards}
          onNavigateSection={(sec) => onJumpSection(sec.replace(/^§\s*/, '').split('/')[0])}
        />
      </Further>
      <Further label="从公式到思想 · 三项场中可以忽略哪两项？">
        <ChapterMethodologyBridge
          chapter={1}
          onSelectChapter={onSwitchChapter}
          onNavigateSection={(sec) => onJumpSection(sec.replace(/^§\s*/, '').split('/')[0])}
        />
      </Further>
      <Further label="全书地图 · 在后续章节继续探索">
        <BookChapterMap currentChapter={1} onSelectChapter={onSwitchChapter} />
      </Further>
    </MathProse>
  );
}
