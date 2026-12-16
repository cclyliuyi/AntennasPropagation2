// A radial instrument needs both axes. Only claim single-finger gestures
// starting on its dial, so dragging elsewhere still scrolls the page.
export function rotaryDrag(handle: SVGGElement | null) {
  if (!handle) return;
  const claim = (e: TouchEvent) => {
    if (e.touches.length === 1 && e.cancelable) e.preventDefault();
  };
  handle.addEventListener('touchstart', claim, { passive: false });
  return () => handle.removeEventListener('touchstart', claim);
}
