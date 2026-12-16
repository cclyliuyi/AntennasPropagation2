import { useEffect, useRef, useState } from 'react';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';

// The animation clock belongs to the picture. No writes to the notebook or
// rerenders of the chapter while a probe is stationary.
export function useCycle(periodMs: number, initial = 0, auto = true) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const visible = useElementVisible(ref, '0px');
  const [running, play] = useState(() => auto && !reduced);
  const [time, setTime] = useState(initial);
  useEffect(() => { if (reduced) play(false); }, [reduced]);

  useEffect(() => {
    if (!running || !visible) return;
    let frame = 0, last = performance.now();
    function tick(now: number) {
      const dt = now - last;
      if (dt >= 32) {
        setTime(t => (t + Math.min(90, dt) / periodMs) % 1);
        last = now;
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, visible, periodMs]);

  function seek(t: number) {
    play(false);
    setTime(t);
  }
  return { ref, time, running, play, seek };
}
