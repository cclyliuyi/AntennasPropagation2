import { openingTitles } from '../../data/openingTitles.ts';
import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { usePublication } from '../../publication/PublicationContext.tsx';
import type { ActiveChapter } from '../../data/bookCatalog.ts';
import type { LessonOpeningProps } from './InquiryLesson.tsx';
import '../../styles/radiationOpenings.css';

const routes = {
  '1.2': ['只有一颗电子，也有辐射盲区吗？', '1.3', '旋转远场图，比较曲线'],
  '1.3': ['不移动探针，也能让它读零吗？', '1.4', '看电场线怎样弯折'],
  '1.4': ['探针移远一倍，场幅就减半吗？', '1.5', '画出整条磁场曲线'],
  '1.5': ['三支等长的箭头，加起来有多长？', '2.2', '比较感应项与辐射项'],
  '2.2': ['探针真正测到的波形是什么样？', '1.5', '比较准静态项与辐射项'],
  '5.3': ['把阵元铺满一个面，还能相消吗？', '6.2', '画出八元阵的零点'],
  '5.6': ['把阵列换成接收探头，还能分清这两个方向吗？', '8.4', '转动波束观察阵元相位'],
  '6.2': ['只留下八个阵元，零点还在吗？', '5.3', '看均匀口径的零点分布'],
  '8.4': ['发射阵列也会认错方向吗？', '5.6', '改变扫描角范围'],
} as const;

export function OpeningPage({ id, lead, children, go }: {
  id: keyof typeof routes;
  lead: string;
  children: ReactNode;
  go: LessonOpeningProps['go'];
}) {
  const { onSelectChapter } = usePublication();
  const [next, target, explore] = routes[id];
  return <div className="opening-story">
    <h2><span>{id}</span>{openingTitles[id]}</h2>
    <p className="story-lead">{lead}</p>
    {children}
    <div className="story-path">
      <button type="button" onClick={() => go(0)}>预测练习</button>
      <button type="button" onClick={() => go(2)}>{explore}</button>
      <button type="button" onClick={() => go(3)}>逐步看公式</button>
      <button type="button" className="story-next"
        onClick={() => onSelectChapter(Number(target.split('.')[0]) as ActiveChapter, target)}>
        {target}　{next} <ArrowRight size={16} />
      </button>
    </div>
  </div>;
}
