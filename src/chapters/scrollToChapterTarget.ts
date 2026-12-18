import { showLessonOpening } from '../utils/sectionAnchorResolver.ts';

// Local rail, link and knowledge graph visits follow the same opening rule as
// book navigation. Target the instrument itself when transferring a preset.
export function scrollToChapterTarget(id: string) {
  const target = document.getElementById(id.replace(/^#/, ''));
  if (!target) return;
  // A preset may point into a collapsed experiment.
  for (let parent = target.parentElement; parent; parent = parent.parentElement) {
    if (parent.matches('details.ch1-further, details.w4-fold')) parent.setAttribute('open', '');
  }
  showLessonOpening(target);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
}
