import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useElementVisible, usePrefersReducedMotion } from '../../hooks/useElementVisible.ts';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MathProse } from '../RichText.tsx';

export interface WireSegment3D {
  /** Endpoints in normalized scene units (1 unit ≈ 1 wavelength) */
  points: Array<[number, number, number]>;
  radius?: number;
  color?: string;
  dashed?: boolean;
  opacity?: number;
  /** Optional current amplitude profile along the polyline (signed for standing wave phase, length >= 2) */
  currentProfile?: number[];
  /** Show feedpoint dot at midpoint (or index 0 for monopole/helix) */
  feedAt?: 'center' | 'start' | 'none';
  /** Short-circuit bar marker at center (parasitic Yagi elements) */
  shortedCenter?: boolean;
  /** Traveling-wave animation (for S6 helix) */
  travelingWave?: {
    phaseVelP: number; // v/c
    totalLenLambda: number;
  };
}

interface WireSceneProps {
  segments: WireSegment3D[];
  height?: number;
  showGround?: boolean;
  groundY?: number;
  groundLabel?: string;
  cameraPos?: [number, number, number];
  cameraTarget?: [number, number, number];
  animatePhase?: boolean;
  showAxes?: boolean;
  className?: string;
  svgFallbackTitle?: string;
}

function isSoftwareRenderer(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const r = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (/SwiftShader|llvmpipe|Software|Mesa/i.test(r)) return true;
    }
    const base = String(gl.getParameter(gl.RENDERER) || '');
    return /SwiftShader|llvmpipe|Software/i.test(base);
  } catch {
    return false;
  }
}

/**
 * Shared 3D Wire Antenna Viewer (<WireScene>) using Three.js + RoomEnvironment PBR.
 * Respects software-WebGL performance rules (coalesced on-demand render + afterDraw pacing,
 * zero backdrop-filter over WebGL) and gracefully falls back to clean 2D SVG if WebGL fails.
 */
export function WireScene({
  segments,
  height = 240,
  showGround = false,
  groundY = 0,
  cameraPos = [1.8, 1.15, 2.2],
  cameraTarget = [0, 0, 0],
  animatePhase = false,
  showAxes = true,
  className,
  svgFallbackTitle = '线天线三维结构',
}: WireSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // Refs for persistent renderer & scene
  const sceneRef = useRef<THREE.Scene | null>(null);
  const groupRef = useRef<THREE.Group | null>(null);
  const animMeshesRef = useRef<THREE.Mesh[]>([]);
  const travelBeadsRef = useRef<
    Array<{
      mesh: THREE.Mesh;
      curve: THREE.CatmullRomCurve3;
      baseU: number;
      speedPerSec: number;
    }>
  >([]);
  const renderFnRef = useRef<(() => void) | null>(null);
  const isSoftRef = useRef(false);

  // Initialize Three.js renderer once
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }

    const gl = renderer.getContext();
    isSoftRef.current = isSoftwareRenderer(gl);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftRef.current ? 1 : 2));
    renderer.setSize(el.clientWidth || 320, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // RoomEnvironment PBR reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envTarget = pmrem.fromScene(room, 0.04);
    room.dispose();
    pmrem.dispose();
    scene.environment = envTarget.texture;

    const hemi = new THREE.HemisphereLight(0xfffaf2, 0xc8d4e3, 0.9);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff6e8, 1.3);
    key.position.set(4, 6, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x9fc4f0, 0.5);
    rim.position.set(-5, 2, -4);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(36, (el.clientWidth || 320) / height, 0.05, 60);
    camera.position.set(cameraPos[0], cameraPos[1], cameraPos[2]);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(cameraTarget[0], cameraTarget[1], cameraTarget[2]);
    controls.enableDamping = false;
    controls.enablePan = false;
    controls.minDistance = 0.7;
    controls.maxDistance = 12;
    controls.update();

    const contentGroup = new THREE.Group();
    scene.add(contentGroup);
    groupRef.current = contentGroup;

    let queued = false;
    let renderRafId = 0;
    let disposed = false;
    const requestRender = () => {
      if (queued || disposed) return;
      queued = true;
      renderRafId = requestAnimationFrame(() => {
        queued = false;
        if (disposed) return;
        renderer.render(scene, camera);
      });
    };
    renderFnRef.current = requestRender;

    controls.addEventListener('change', requestRender);

    const ro = new ResizeObserver(() => {
      const w = el.clientWidth || 320;
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
      requestRender();
    });
    ro.observe(el);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(renderRafId);
      ro.disconnect();
      controls.dispose();
      envTarget.dispose();
      renderer.dispose();
      renderFnRef.current = null;
      sceneRef.current = null;
      groupRef.current = null;
    };
  }, [height]);

  // Rebuild wire geometry whenever segments / ground change
  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    // Dispose previous children
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj: THREE.Object3D) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m: THREE.Material) => m.dispose());
          else mesh.material.dispose();
        }
      });
    }
    animMeshesRef.current = [];
    travelBeadsRef.current = [];

    // Subtle coordinate axes
    if (showAxes) {
      const axisMat = new THREE.LineBasicMaterial({ color: 0x9aa4b2, transparent: true, opacity: 0.35 });
      const makeAxis = (a: THREE.Vector3, b: THREE.Vector3) => {
        const g = new THREE.BufferGeometry().setFromPoints([a, b]);
        group.add(new THREE.Line(g, axisMat));
      };
      makeAxis(new THREE.Vector3(-1.4, 0, 0), new THREE.Vector3(1.4, 0, 0));
      makeAxis(new THREE.Vector3(0, -1.2, 0), new THREE.Vector3(0, 1.2, 0));
      makeAxis(new THREE.Vector3(0, 0, -1.4), new THREE.Vector3(0, 0, 1.4));
    }

    // Optional PEC / Real ground plane
    if (showGround) {
      const planeGeo = new THREE.PlaneGeometry(4.2, 4.2);
      const planeMat = new THREE.MeshStandardMaterial({
        color: 0xd5c4a8,
        metalness: 0.25,
        roughness: 0.65,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      });
      const plane = new THREE.Mesh(planeGeo, planeMat);
      plane.rotation.x = -Math.PI / 2;
      plane.position.y = groundY;
      group.add(plane);

      const grid = new THREE.GridHelper(4.2, 14, 0x8b7e6a, 0xbab0a0);
      grid.position.y = groundY + 0.002;
      group.add(grid);
    }

    // Add each wire segment
    const copperMatCache = new Map<string, THREE.MeshStandardMaterial>();
    const getWireMat = (hex: string, opacity: number) => {
      const key = `${hex}_${opacity}`;
      let m = copperMatCache.get(key);
      if (!m) {
        m = new THREE.MeshStandardMaterial({
          color: new THREE.Color(hex),
          metalness: 0.72,
          roughness: 0.28,
          transparent: opacity < 0.99,
          opacity,
        });
        copperMatCache.set(key, m);
      }
      return m;
    };

    const currentPosMat = new THREE.MeshStandardMaterial({
      color: 0xd9483b,
      roughness: 0.45,
      metalness: 0.1,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
    });
    const currentNegMat = new THREE.MeshStandardMaterial({
      color: 0xd9483b,
      roughness: 0.45,
      metalness: 0.1,
      wireframe: true,
      transparent: true,
      opacity: 0.75,
    });
    const feedMat = new THREE.MeshStandardMaterial({
      color: 0xd9483b,
      emissive: 0x7a1e16,
      roughness: 0.25,
    });
    const shortMat = new THREE.MeshStandardMaterial({
      color: 0x2c3645,
      metalness: 0.85,
      roughness: 0.2,
    });

    for (const seg of segments) {
      if (seg.points.length < 2) continue;
      // Map antenna (x, y, z) -> Three.js (x, z, y) so antenna z-axis is vertical UP (+Y in Three.js)
      const pts = seg.points.map(([ax, ay, az]) => new THREE.Vector3(ax, az, ay));
      const r = seg.radius ?? 0.018;
      const op = seg.opacity ?? 1;
      const col = seg.color ?? '#2a3342';

      if (seg.dashed) {
        const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const lineMat = new THREE.LineDashedMaterial({
          color: new THREE.Color(col),
          dashSize: 0.06,
          gapSize: 0.04,
          transparent: true,
          opacity: op,
        });
        const line = new THREE.Line(lineGeo, lineMat);
        line.computeLineDistances();
        group.add(line);
      } else if (pts.length === 2) {
        const dir = new THREE.Vector3().subVectors(pts[1], pts[0]);
        const len = dir.length();
        if (len > 1e-5) {
          const cylGeo = new THREE.CylinderGeometry(r, r, len, 12);
          const mesh = new THREE.Mesh(cylGeo, getWireMat(col, op));
          mesh.position.copy(pts[0]).addScaledVector(dir, 0.5);
          mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
          group.add(mesh);
        }
      } else {
        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeGeo = new THREE.TubeGeometry(curve, Math.min(180, pts.length * 4), r, 10, false);
        group.add(new THREE.Mesh(tubeGeo, getWireMat(col, op)));

        // Traveling wave dashes along helix
        if (seg.travelingWave) {
          const beadCount = Math.min(36, Math.max(12, Math.round(seg.travelingWave.totalLenLambda * 3.5)));
          const beadGeo = new THREE.SphereGeometry(r * 2.1, 8, 8);
          const beadMat = new THREE.MeshStandardMaterial({
            color: 0xe64a3b,
            emissive: 0x8f2218,
            roughness: 0.3,
          });
          // Speed in curve-u per second: 1 RF cycle per 2.2 seconds -> advances p*lambda along arc length L_tot
          // du/dt = (p / totalLenLambda) / 2.2
          const speedPerSec = seg.travelingWave.phaseVelP / Math.max(0.1, seg.travelingWave.totalLenLambda) / 2.2;
          for (let b = 0; b < beadCount; b++) {
            const u = b / beadCount;
            const bm = new THREE.Mesh(beadGeo, beadMat);
            bm.position.copy(curve.getPointAt(u));
            group.add(bm);
            travelBeadsRef.current.push({ mesh: bm, curve, baseU: u, speedPerSec });
          }
        }
      }

      // Feedpoint dot or parasitic short-circuit bar
      if (seg.feedAt === 'center' && pts.length >= 2) {
        const mid = pts[0].clone().lerp(pts[pts.length - 1], 0.5);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(r * 2.4, 12, 12), feedMat);
        dot.position.copy(mid);
        group.add(dot);
      } else if (seg.feedAt === 'start') {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(r * 2.4, 12, 12), feedMat);
        dot.position.copy(pts[0]);
        group.add(dot);
      }
      if (seg.shortedCenter && pts.length === 2) {
        const mid = pts[0].clone().lerp(pts[1], 0.5);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(r * 3.2, r * 1.8, r * 3.2), shortMat);
        bar.position.copy(mid);
        group.add(bar);
      }

      // Standing-wave current envelope ribbon on straight wires (solid for +, hatched/wireframe for -)
      if (seg.currentProfile && seg.currentProfile.length >= 2 && pts.length === 2) {
        const nP = seg.currentProfile.length;
        const p0 = pts[0];
        const p1 = pts[1];
        const dir = new THREE.Vector3().subVectors(p1, p0);
        const perp = Math.abs(dir.y) > 0.8 * dir.length() ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);

        for (let i = 0; i < nP - 1; i++) {
          const t0 = i / (nP - 1);
          const t1 = (i + 1) / (nP - 1);
          const c0 = seg.currentProfile[i];
          const c1 = seg.currentProfile[i + 1];
          const cMid = 0.5 * (c0 + c1);
          if (Math.abs(cMid) < 0.01) continue;

          const a0 = p0.clone().lerp(p1, t0);
          const a1 = p0.clone().lerp(p1, t1);
          const w0 = Math.abs(c0) * 0.24;
          const w1 = Math.abs(c1) * 0.24;
          const sign = cMid >= 0 ? 1 : -1;

          const b0 = a0.clone().addScaledVector(perp, w0);
          const b1 = a1.clone().addScaledVector(perp, w1);
          const quad = new THREE.BufferGeometry();
          quad.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(
              [
                a0.x, a0.y, a0.z,
                b0.x, b0.y, b0.z,
                b1.x, b1.y, b1.z,
                a0.x, a0.y, a0.z,
                b1.x, b1.y, b1.z,
                a1.x, a1.y, a1.z,
              ],
              3,
            ),
          );
          // Collapse only the outer edge onto the wire, keeping both endpoints fixed
          // even on horizontal, tilted and offset segments.
          quad.morphAttributes.position = [
            new THREE.Float32BufferAttribute([
              a0.x, a0.y, a0.z, a0.x, a0.y, a0.z, a1.x, a1.y, a1.z,
              a0.x, a0.y, a0.z, a1.x, a1.y, a1.z, a1.x, a1.y, a1.z,
            ], 3),
          ];
          quad.computeVertexNormals();
          const ribbon = new THREE.Mesh(quad, sign >= 0 ? currentPosMat : currentNegMat);
          group.add(ribbon);
          animMeshesRef.current.push(ribbon);
        }
      }
    }

    renderFnRef.current?.();
  }, [segments, showGround, groundY, showAxes, height]);

  const isVisible = useElementVisible(hostRef);
  const reducedMotion = usePrefersReducedMotion();

  // Optional paced animation loop for standing-wave / traveling-wave current visualization
  useEffect(() => {
    if (!animatePhase || !isVisible || reducedMotion) return;
    let alive = true;
    let rafId = 0;
    let timerId: number | undefined;
    const start = performance.now();

    const tick = () => {
      if (!alive) return;
      const elapsedSec = (performance.now() - start) / 1000;

      // Update traveling wave beads (helix)
      for (const b of travelBeadsRef.current) {
        const u = (b.baseU + elapsedSec * b.speedPerSec) % 1;
        b.mesh.position.copy(b.curve.getPointAt(u < 0 ? u + 1 : u));
      }

      // Pulse standing-wave current ribbons
      const cosWt = Math.cos(elapsedSec * 3.2);
      const collapse = 1 - Math.max(0.08, Math.abs(cosWt));
      for (const mesh of animMeshesRef.current) {
        if (mesh.morphTargetInfluences) mesh.morphTargetInfluences[0] = collapse;
      }

      renderFnRef.current?.();

      if (isSoftRef.current) {
        // Software-WebGL: pace cleanly at ~12 fps via setTimeout after draw
        timerId = window.setTimeout(() => {
          rafId = requestAnimationFrame(tick);
        }, 85);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      if (timerId !== undefined) window.clearTimeout(timerId);
      for (const mesh of animMeshesRef.current) {
        if (mesh.morphTargetInfluences) mesh.morphTargetInfluences[0] = 0;
      }
      renderFnRef.current?.();
    };
  }, [animatePhase, segments, isVisible, reducedMotion]);

  if (webglFailed) {
    return (
      <div
        className={className}
        style={{
          height,
          border: '1px solid var(--c-rule)',
          borderRadius: 8,
          background: 'var(--c-sunk)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 12,
        }}
      >
        <svg width="100%" height={height - 24} viewBox="-120 -80 240 160" aria-label={svgFallbackTitle}>
          {showGround && (
            <line x1={-110} y1={45} x2={110} y2={45} stroke="var(--c-medium-1)" strokeWidth={3} />
          )}
          {segments.map((seg, idx) => {
            const pts = seg.points.map(([ax, , az]) => `${(ax * 65).toFixed(1)},${(-az * 65).toFixed(1)}`).join(' ');
            return (
              <polyline
                key={idx}
                points={pts}
                fill="none"
                stroke={seg.color ?? 'var(--c-ink)'}
                strokeWidth={seg.dashed ? 1.5 : 3}
                strokeDasharray={seg.dashed ? '4 3' : undefined}
                opacity={seg.opacity ?? 1}
              />
            );
          })}
        </svg>
      </div>
    );
  }

  return (
    <MathProse>
    <div
      className={className}
      style={{
        position: 'relative',
        width: '100%',
        height,
        borderRadius: 8,
        overflow: 'hidden',
        border: '1px solid var(--c-rule)',
        background: 'radial-gradient(circle at 50% 35%, var(--c-panel) 0%, var(--c-sunk) 100%)',
      }}
    >
      <div ref={hostRef} style={{ width: '100%', height: '100%', cursor: 'grab' }} />
      <div
        style={{
          position: 'absolute',
          bottom: 6,
          right: 8,
          fontSize: 10,
          fontFamily: 'var(--f-mono)',
          color: 'var(--c-ink3)',
          pointerEvents: 'none',
        }}
      >
        拖动旋转 3D 结构
      </div>
    </div>
      </MathProse>
  );
}
