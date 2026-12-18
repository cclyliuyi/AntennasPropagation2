import { sectionForActivity } from '../../data/ch01Outline.ts';
import { openingTitles } from '../../data/openingTitles.ts';
import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { usePublication } from '../../publication/PublicationContext.tsx';
import type { ActiveChapter } from '../../data/bookCatalog.ts';
import { studies } from './discovery/registry.ts';
import { learningStages } from './transferCases.ts';
import '../../styles/radiationOpenings.css';

const routes = {
  '1.2': ['只有一颗电子，也有辐射盲区吗？', '1.3'],
  '1.3': ['不移动探针，也能让它读零吗？', '1.4'],
  '1.4': ['探针移远一倍，场幅就减半吗？', '1.5'],
  '1.5': ['三支等长的箭头，加起来有多长？', '2.2'],
  '2.2': ['回到振荡电荷，探针波形比加速度晚了多久？', '1.3'],
  '5.3': ['把阵元铺满一个面，还能相消吗？', '6.2'],
  '5.6': ['把阵列换成接收探头，还能分清这两个方向吗？', '8.4'],
  '6.2': ['只留下八个阵元，零点还在吗？', '5.3'],
  '8.4': ['发射阵列也会认错方向吗？', '5.6'],
} as const satisfies Record<keyof typeof openingTitles, readonly [string, keyof typeof openingTitles]>;

export function OpeningPage({ id, lead, children }: {
  id: keyof typeof routes;
  lead: string;
  children: ReactNode;
}) {
  return <div className="opening-story">
    <h2><span>{sectionForActivity(id)}</span>{openingTitles[id]}</h2>
    <p className="story-lead">{lead}</p>
    {children}
  </div>;
}

// All body sections end with the same three entry points. Reviews only link
// to the next question, since they have no separate three-step exercise.
export function OpeningPath({ id, go }: { id: string; go?: (step: number) => void }) {
  const { onSelectChapter } = usePublication();
  const study = studies.get(id);
  const [question, target] = study
    ? [study.next[1], study.next[0]]
    : routes[id as keyof typeof routes];
  return (
    <nav className="story-path" aria-label={sectionForActivity(id) + ' 继续探索'}>
      {go && <div className="story-steps">
        {learningStages.map((stage, i) => (
          <button type="button" key={stage} onClick={() => go(i)}>
            <span aria-hidden="true">0{i + 1}</span>{stage}
          </button>
        ))}
      </div>}
      <button type="button" className="story-next"
        onClick={() => onSelectChapter(Number(target.split('.')[0]) as ActiveChapter, sectionForActivity(target))}>
        {sectionForActivity(target)}　{question} <ArrowRight size={16} />
      </button>
    </nav>
  );
}
