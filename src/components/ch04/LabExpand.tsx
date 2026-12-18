import { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';

/** Keep the instrument mounted so the reader's settings and WebGL scene survive expansion. */
export function LabExpand({closeOn}:{closeOn?:string} = {}) {
  const [expanded, setExpanded] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!expanded) return;
    const control = button.current;
    const lab = control?.closest<HTMLElement>('.sbx');
    if (!control || !lab) return;
    const previousScroll = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    lab.classList.add('lab-expanded');
    lab.scrollTop = 0;
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false);
      if (event.key !== 'Tab') return;
      const fields = Array.from(lab.querySelectorAll<HTMLElement>(
        'button:enabled, input:enabled, select:enabled, a[href], summary, [tabindex="0"]'
      )).filter(e => e.getClientRects().length);
      const first = fields[0], last = fields[fields.length-1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const closeOnNavigation = () => setExpanded(false);
    const leaveLab = (event:MouseEvent) => {
      if (closeOn && event.target instanceof Element && event.target.closest(closeOn)) setExpanded(false);
    };
    if (closeOn) lab.addEventListener('click', leaveLab);
    document.addEventListener('keydown', key);
    window.addEventListener('hashchange', closeOnNavigation);
    return () => {
      lab.classList.remove('lab-expanded');
      document.body.style.overflow = previousScroll;
      lab.removeEventListener('click',leaveLab);
      document.removeEventListener('keydown', key);
      window.removeEventListener('hashchange', closeOnNavigation);
      if (control.isConnected) control.focus({preventScroll:true});
    };
  }, [expanded,closeOn]);
  return <button type="button" ref={button} className="ibtn sm ghost lab-expand"
    aria-pressed={expanded} onClick={()=>setExpanded(!expanded)}>
    {expanded ? <Minimize2 size={14}/> : <Maximize2 size={14}/>}
    {expanded ? '退出全屏' : '全屏'}
  </button>;
}
