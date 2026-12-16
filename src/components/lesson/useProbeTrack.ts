import { useCallback, useRef, type PointerEvent } from 'react';

type TrackEvent = PointerEvent<SVGGElement>;

// A finger touching a graph may be starting a page scroll. Delay the
// measurement until a tap ends or a horizontal drag has been established.
// Keep the initial coordinate so paired handles never switch hands midway.
export function useProbeTrack(change: (e: TrackEvent, tap: boolean, originX: number) => void) {
  const start = useRef<{ id: number; x: number; y: number; dragging: boolean } | null>(null);
  // Chromium can treat an unclaimed horizontal swipe as a fling, then
  // consume the next tap to stop it. Claim just the established one-finger
  // horizontal drag. The browser still owns vertical scrolling and pinching.
  const ref = useCallback((node: SVGGElement | null) => {
    if (!node) return;
    const claim = (e: TouchEvent) => {
      if (start.current?.dragging && e.touches.length === 1 && e.cancelable) e.preventDefault();
    };
    node.addEventListener('touchmove', claim, { passive: false });
    return () => node.removeEventListener('touchmove', claim);
  }, []);
  return {
    ref,
    onPointerDown(e: TrackEvent) {
      if (!e.isPrimary || e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const direct = e.pointerType !== 'touch';
      start.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: direct };
      if (direct) change(e, true, e.clientX);
    },
    onPointerMove(e: TrackEvent) {
      const origin = start.current;
      if (origin?.id !== e.pointerId || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
      if (!origin.dragging) {
        const dx = Math.abs(e.clientX - origin.x);
        const dy = Math.abs(e.clientY - origin.y);
        if (dx < 4 || dx <= dy) return;
        origin.dragging = true;
      }
      change(e, false, origin.x);
    },
    onPointerUp(e: TrackEvent) {
      const origin = start.current;
      if (origin?.id !== e.pointerId) return;
      start.current = null;
      if (e.pointerType === 'touch' && (origin.dragging || Math.abs(e.clientY - origin.y) < 6))
        change(e, !origin.dragging, origin.x);
    },
    onPointerCancel(e: TrackEvent) {
      if (start.current?.id === e.pointerId) start.current = null;
    },
  };
}
