import * as THREE from 'three';

// Preserve the horizontal field of view on narrow cards. Move the optical
// centre into the space between the title and the wrapping playback dock.
export function frameAtlasCamera(
  camera: THREE.PerspectiveCamera, w: number, h: number, top: number, bottom: number,
) {
  const scale = Math.max(1, 1.32 * h / w, 0.8 * h / Math.max(h * 0.6, h - top - bottom));
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(Math.PI / 9) * scale));
  camera.setViewOffset(w, h, 0, (bottom - top) / 2, w, h);
}
