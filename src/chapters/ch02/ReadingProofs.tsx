import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronsUpDown } from 'lucide-react';

// Native details stay independently operable. Leave hints, self-tests and
// optional reading in their current state when opening the calculation.
export function ReadingProofs({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const proofs = () => Array.from(ref.current!.querySelectorAll<HTMLDetailsElement>('.r2-proof,.gs-proof'));
  useEffect(() => {
    const article = ref.current!;
    const refresh = () => setExpanded(proofs().every(step => step.open));
    article.addEventListener('toggle', refresh, true);
    return () => article.removeEventListener('toggle', refresh, true);
  }, []);
  function toggle() {
    for (const step of proofs()) step.open = !expanded;
    setExpanded(!expanded);
  }
  return <div ref={ref}>
    <button type="button" className="r2-unfold" onClick={toggle} aria-expanded={expanded}>
      <ChevronsUpDown aria-hidden="true" size={16}/>
      {expanded ? '收起本节全部详算' : '展开本节全部详算'}
    </button>
    {children}
  </div>;
}
