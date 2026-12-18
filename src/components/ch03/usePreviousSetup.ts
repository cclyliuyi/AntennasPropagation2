import { useEffect, useRef, useState } from 'react';

// Keep one reversible comparison per station. A derivation may send a new preset
// while the student is working, so capture the old controls before applying it.
export function usePreviousSetup<T extends object>(preset: unknown, current: T) {
  const source = useRef(preset);
  const [previous, keep] = useState<T>();
  useEffect(() => {
    if (source.current === preset) return;
    source.current = preset;
    if (preset) keep(current);
  }, [preset, current]);
  const changed = previous && (Object.keys(current) as (keyof T)[])
    .some(key => current[key] !== previous[key]);
  return {
    previous: changed ? previous : undefined,
    remember: () => keep(current),
  };
}
