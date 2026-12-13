import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Eye, Layers, Pause, Play, RotateCcw } from 'lucide-react';
import {
  CH01_ANTENNA_MAP,
  CH01_ANTENNA_SPECS,
  CH01_CINEMA_DURATION_SEC,
  CH01_VIEW_PRESETS,
  evaluateCinemaState,
  orbitPoseToCartesian,
  type CameraOrbitPose,
  type Ch01AntennaId,
  type Ch01ViewPreset,
} from './ch01ScalePhysics';
import { buildCh01ScaleScene } from './ch01ScaleScene';

export interface Ch01ScaleAtlas3DProps {
  /** Externally hovered antenna ID (e.g. from sidebar cards) */
  externalHoverId?: Ch01AntennaId | null;
  /** Externally locked/selected antenna ID (null = follow auto cinema loop) */
  selectedId?: Ch01AntennaId | null;
  /** Callback when user clicks or hovers an antenna inside the 3D scene */
  onSelectAntenna?: (id: Ch01AntennaId | null) => void;
  onActiveChange?: (id: Ch01AntennaId) => void;
  /** Compact mode for narrower plates (e.g., Chapter 1 dual-plate column) */
  compact?: boolean;
}

const SCRATCH_CAM_POS = new THREE.Vector3();
const SCRATCH_TARGET = new THREE.Vector3();
const SCRATCH_POINTER = new THREE.Vector2();

let cachedCh01SoftwareGl: boolean | null = null;

function isCh01SoftwareWebGL(): boolean {
  if (cachedCh01SoftwareGl !== null) return cachedCh01SoftwareGl;
  try {
    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (probeGl) {
      const ext = probeGl.getExtension('WEBGL_debug_renderer_info');
      const rendererName = ext ? String(probeGl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '') : '';
      cachedCh01SoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererName);
      probeGl.getExtension('WEBGL_lose_context')?.loseContext();
    } else {
      cachedCh01SoftwareGl = false;
    }
  } catch {
    cachedCh01SoftwareGl = false;
  }
  return cachedCh01SoftwareGl;
}

export const Ch01ScaleAtlas3D: React.FC<Ch01ScaleAtlas3DProps> = ({
  externalHoverId = null,
  selectedId = null,
  onSelectAntenna,
  onActiveChange,
  compact = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [viewPreset, setViewPreset] = useState<Ch01ViewPreset>('cinema');
  const [showAllLobes, setShowAllLobes] = useState(false);
  const [canvasHoverId, setCanvasHoverId] = useState<Ch01AntennaId | null>(null);
  const [cinemaActiveId, setCinemaActiveId] = useState<Ch01AntennaId>('am-tower');
  const [isUserOrbiting, setIsUserOrbiting] = useState(false);

  // Store reactive state & callbacks in refs so the WebGL renderer mounts once and never resets
  const stateRef = useRef({
    isPlaying: true,
    viewPreset: 'cinema' as Ch01ViewPreset,
    showAllLobes: false,
    externalHoverId: null as Ch01AntennaId | null,
    selectedId: null as Ch01AntennaId | null,
    canvasHoverId: null as Ch01AntennaId | null,
    isUserOrbiting: false,
    cinemaTimeSec: 0,
    focusTimeSec: 0,
  });

  const callbacksRef = useRef({ onSelectAntenna, onActiveChange });
  callbacksRef.current.onSelectAntenna = onSelectAntenna;
  callbacksRef.current.onActiveChange = onActiveChange;

  stateRef.current.isPlaying = isPlaying;
  stateRef.current.viewPreset = viewPreset;
  stateRef.current.showAllLobes = showAllLobes;
  stateRef.current.externalHoverId = externalHoverId;
  stateRef.current.selectedId = selectedId;
  stateRef.current.canvasHoverId = canvasHoverId;
  stateRef.current.isUserOrbiting = isUserOrbiting;

  // Whenever an external card or view preset is picked, smoothly yield back from manual drag
  useEffect(() => {
    if (selectedId !== null || externalHoverId !== null) {
      setIsUserOrbiting(false);
      stateRef.current.isUserOrbiting = false;
    }
  }, [selectedId, externalHoverId]);

  const effectiveActiveId: Ch01AntennaId =
    canvasHoverId ?? externalHoverId ?? selectedId ?? cinemaActiveId;
  const activeSpec = CH01_ANTENNA_MAP[effectiveActiveId];

  useEffect(() => {
    callbacksRef.current.onActiveChange?.(effectiveActiveId);
  }, [effectiveActiveId]);

  // Mount Three.js WebGL scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = isCh01SoftwareWebGL();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      preserveDrawingBuffer: isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const initW = Math.max(container.clientWidth, 320);
    const initH = Math.max(container.clientHeight, 240);
    renderer.setSize(initW, initH, false);

    const sceneHandle = buildCh01ScaleScene();
    const { scene, interactables, updateVisuals } = sceneHandle;

    // Populate studio PBR reflections via RoomEnvironment on EVERY device (including software WebGL)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.1, 80);
    const initialBeat = evaluateCinemaState(0);
    const initPos = orbitPoseToCartesian(initialBeat.camera);
    camera.position.set(initPos.x, initPos.y, initPos.z);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(
      initialBeat.camera.target.x,
      initialBeat.camera.target.y,
      initialBeat.camera.target.z,
    );
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 2.4;
    controls.maxDistance = 12.0;
    controls.minPolarAngle = 0.18;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();

    const onControlStart = () => {
      stateRef.current.isUserOrbiting = true;
      setIsUserOrbiting(true);
    };
    controls.addEventListener('start', onControlStart);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting against the 4 lightweight antenna hitboxes
    const raycaster = new THREE.Raycaster();
    let pointerDownPos = { x: 0, y: 0 };

    const pickAntenna = (clientX: number, clientY: number): Ch01AntennaId | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      SCRATCH_POINTER.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      SCRATCH_POINTER.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(SCRATCH_POINTER, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      if (hits.length > 0) {
        return (hits[0].object.userData.antennaId as Ch01AntennaId) ?? null;
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.buttons !== 0) return; // Don't hover-switch mid-drag
      const hitId = pickAntenna(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      if (hitId !== stateRef.current.canvasHoverId) {
        stateRef.current.canvasHoverId = hitId;
        setCanvasHoverId(hitId);
      }
    };

    const onPointerLeave = () => {
      renderer.domElement.style.cursor = 'grab';
      if (stateRef.current.canvasHoverId !== null) {
        stateRef.current.canvasHoverId = null;
        setCanvasHoverId(null);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 6) return; // User dragged to orbit
      const hitId = pickAntenna(e.clientX, e.clientY);
      if (hitId) {
        stateRef.current.isUserOrbiting = false;
        setIsUserOrbiting(false);
        setViewPreset('cinema');
        callbacksRef.current.onSelectAntenna?.(
          stateRef.current.selectedId === hitId ? null : hitId,
        );
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // WebGL context loss resilience
    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 280);
        const h = Math.max(Math.floor(entry.contentRect.height), 200);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        if (!contextLost) {
          renderer.render(scene, camera);
        }
      }
    });
    resizeObserver.observe(container);

    // Frame pacing loop (software-WebGL safe via afterDraw pacing)
    let disposed = false;
    let rafId = 0;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let lastTime = performance.now();
    let lastReportedCinemaId: Ch01AntennaId = 'am-tower';

    // Paint the initial frame synchronously so the stage is immediately visible on mount
    updateVisuals(initialBeat.bloomWeights, initialBeat.activeId, null, 0.15, 0.016);
    controls.update();
    renderer.render(scene, camera);

    const glCtx = renderer.getContext();
    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) {
        rafId = window.requestAnimationFrame(cb);
        return;
      }
      // On SwiftShader/software WebGL, wait for GPU sync & yield so main thread stays silky responsive
      if (typeof WebGL2RenderingContext !== 'undefined' && glCtx instanceof WebGL2RenderingContext) {
        const sync = glCtx.fenceSync(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
        glCtx.flush();
        let polls = 0;
        const poll = () => {
          if (disposed) {
            if (sync) glCtx.deleteSync(sync);
            return;
          }
          polls++;
          if (!sync || polls > 16 || glCtx.clientWaitSync(sync, 0, 0) !== glCtx.TIMEOUT_EXPIRED) {
            if (sync) glCtx.deleteSync(sync);
            timerId = setTimeout(cb, 72);
          } else {
            timerId = setTimeout(poll, 24);
          }
        };
        timerId = setTimeout(poll, 16);
      } else {
        timerId = setTimeout(cb, 85);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;

      if (!contextLost) {
        const st = stateRef.current;
        const hovered = st.canvasHoverId ?? st.externalHoverId;
        const focused = hovered ?? st.selectedId;

        // Advance cinema clock when playing and not pinned/hovered
        if (st.isPlaying && focused === null && st.viewPreset === 'cinema' && !st.isUserOrbiting) {
          st.cinemaTimeSec = (st.cinemaTimeSec + dt) % CH01_CINEMA_DURATION_SEC;
        }
        st.focusTimeSec += dt;

        const cinema = evaluateCinemaState(st.cinemaTimeSec);
        if (cinema.activeId !== lastReportedCinemaId) {
          lastReportedCinemaId = cinema.activeId;
          setCinemaActiveId(cinema.activeId);
        }

        // Update thin progress bar DOM directly (zero React re-renders per frame!)
        if (progressBarRef.current) {
          progressBarRef.current.style.width = `${(cinema.cycleProgress * 100).toFixed(2)}%`;
        }

        // Determine per-antenna volumetric bloom weights
        const blooms: Record<Ch01AntennaId, number> = {
          'am-tower': cinema.bloomWeights['am-tower'],
          'vhf-dipole': cinema.bloomWeights['vhf-dipole'],
          'uhf-patch': cinema.bloomWeights['uhf-patch'],
          'mmwave-aip': cinema.bloomWeights['mmwave-aip'],
        };

        if (st.showAllLobes) {
          for (const spec of CH01_ANTENNA_SPECS) {
            blooms[spec.id] = spec.id === (focused ?? cinema.activeId) ? 1.0 : 0.84;
          }
        } else if (focused !== null) {
          for (const spec of CH01_ANTENNA_SPECS) {
            blooms[spec.id] = spec.id === focused ? 1.0 : 0.1;
          }
        }

        // Determine desired camera orbit pose (unless user is manually orbiting)
        if (!st.isUserOrbiting) {
          let desiredPose: CameraOrbitPose;
          if (st.viewPreset !== 'cinema') {
            const base = CH01_VIEW_PRESETS[st.viewPreset];
            // Gentle alive 5° breathing drift even on preset views when playing
            const drift = st.isPlaying ? Math.sin(st.focusTimeSec * 0.65) * 6 : 0;
            desiredPose = {
              ...base,
              azimuthDeg: base.azimuthDeg + drift,
            };
          } else if (focused !== null) {
            const spec = CH01_ANTENNA_MAP[focused];
            // Swing to signature oblique 3D inspection angle + gentle turntable sweep so 3D depth shines!
            const gentleOrbit = Math.sin(st.focusTimeSec * 0.82) * 11;
            const gentleEl = Math.cos(st.focusTimeSec * 0.6) * 2.5;
            desiredPose = {
              azimuthDeg: spec.focusCamera.azimuthDeg + gentleOrbit,
              elevationDeg: spec.focusCamera.elevationDeg + gentleEl,
              distance: spec.focusCamera.distance,
              target: spec.focusCamera.target,
            };
          } else {
            desiredPose = cinema.camera;
          }

          const desiredCart = orbitPoseToCartesian(desiredPose);
          SCRATCH_CAM_POS.set(desiredCart.x, desiredCart.y, desiredCart.z);
          SCRATCH_TARGET.set(
            desiredPose.target.x,
            desiredPose.target.y,
            desiredPose.target.z,
          );

          const camDamp = 1 - Math.exp(-4.6 * dt);
          camera.position.lerp(SCRATCH_CAM_POS, camDamp);
          controls.target.lerp(SCRATCH_TARGET, camDamp);
        }

        controls.update();
        const wavePhase = (st.focusTimeSec * 0.58) % 1;
        updateVisuals(blooms, focused ?? cinema.activeId, hovered, wavePhase, dt);

        renderer.render(scene, camera);
      }

      afterDraw(tick);
    };

    afterDraw(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      if (timerId !== null) clearTimeout(timerId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      pmrem.dispose();
      envTex.dispose();
      sceneHandle.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleSelectPreset = (preset: Ch01ViewPreset) => {
    setViewPreset(preset);
    setIsUserOrbiting(false);
    stateRef.current.isUserOrbiting = false;
    if (preset !== 'cinema') {
      onSelectAntenna?.(null);
    }
  };

  const handleResumeCinema = () => {
    setViewPreset('cinema');
    setIsPlaying(true);
    setIsUserOrbiting(false);
    stateRef.current.isUserOrbiting = false;
    onSelectAntenna?.(null);
  };

  const handleJumpSegment = (index: number, id: Ch01AntennaId) => {
    const beatSec = CH01_CINEMA_DURATION_SEC / CH01_ANTENNA_SPECS.length;
    stateRef.current.cinemaTimeSec = (index + 0.22) * beatSec;
    setCinemaActiveId(id);
    setViewPreset('cinema');
    setIsUserOrbiting(false);
    stateRef.current.isUserOrbiting = false;
    onSelectAntenna?.(id);
  };

  return (
    <div
      className={`ch01-3d-stage${compact ? ' is-compact' : ''}`}
      data-testid="ch01-3d-atlas-stage"
      data-active-antenna={effectiveActiveId}
      data-cinema-playing={String(isPlaying)}
      data-view-preset={viewPreset}
    >
      <div ref={mountRef} className="ch01-3d-canvas-host" />

      {/* Minimal Light-Editorial Top Readout (no dark heavy scrim, no backdrop-filter) */}
      <div className="ch01-3d-topbar" aria-live="polite">
        <div className="ch01-3d-readout">
          <span
            className="ch01-3d-swatch"
            style={{ backgroundColor: activeSpec.accentHex }}
            aria-hidden="true"
          />
          <span className="ch01-3d-readout-name">{activeSpec.nameZh}</span>
          <span className="ch01-3d-readout-sep" aria-hidden="true">·</span>
          <span className="ch01-3d-readout-pattern">{activeSpec.patternTitle}</span>
        </div>
        {!compact && activeSpec.facesFrontNormal && (
          <span className="ch01-3d-angle-note">
            视角已侧转 · 展示法向 (+Z) 立体波束纵深
          </span>
        )}
      </div>

      {/* Compact Bottom Control Dock */}
      <div className="ch01-3d-dock" role="toolbar" aria-label="3D 图谱播放与视角控制">
        <div className="ch01-3d-dock-row">
          <button
            type="button"
            className={`ch01-3d-btn${isPlaying && selectedId === null && !isUserOrbiting ? ' is-on' : ''}`}
            onClick={() => {
              if (selectedId !== null || isUserOrbiting || viewPreset !== 'cinema') {
                handleResumeCinema();
              } else {
                setIsPlaying((v) => !v);
              }
            }}
            aria-label={isPlaying ? '暂停自动轮播' : '播放 9 秒自动巡航'}
          >
            {isPlaying && selectedId === null && !isUserOrbiting && viewPreset === 'cinema' ? (
              <>
                <Pause size={12} aria-hidden="true" />
                <span>暂停轮播</span>
              </>
            ) : (
              <>
                <Play size={12} aria-hidden="true" />
                <span>{isUserOrbiting || selectedId !== null ? '恢复巡航' : '播放动效'}</span>
              </>
            )}
          </button>

          <div className="ch01-3d-seg" role="group" aria-label="视角预设">
            <button
              type="button"
              className={`ch01-3d-seg-btn${viewPreset === 'oblique' ? ' is-on' : ''}`}
              onClick={() => handleSelectPreset('oblique')}
            >
              侧面透视
            </button>
            <button
              type="button"
              className={`ch01-3d-seg-btn${viewPreset === 'front' ? ' is-on' : ''}`}
              onClick={() => handleSelectPreset('front')}
            >
              正面对照
            </button>
            <button
              type="button"
              className={`ch01-3d-seg-btn${viewPreset === 'top' ? ' is-on' : ''}`}
              onClick={() => handleSelectPreset('top')}
            >
              俯视全览
            </button>
          </div>

          <button
            type="button"
            className={`ch01-3d-btn${showAllLobes ? ' is-on' : ''}`}
            onClick={() => setShowAllLobes((v) => !v)}
            aria-pressed={showAllLobes}
            title="同时展开全部 4 个天线的三维方向图"
          >
            <Layers size={12} aria-hidden="true" />
            <span>{showAllLobes ? '单看聚焦' : '全部立体图'}</span>
          </button>

          {isUserOrbiting && (
            <button
              type="button"
              className="ch01-3d-btn"
              onClick={handleResumeCinema}
              aria-label="重置视角并恢复自动巡航"
            >
              <RotateCcw size={12} aria-hidden="true" />
              <span>复位</span>
            </button>
          )}

          {!compact && (
            <span className="ch01-3d-drag-hint">
              <Eye size={11} aria-hidden="true" />
              悬停天线或拖拽旋转视角
            </span>
          )}
        </div>

        {/* 4-Antenna Interactive Scrubber & 9.2s Reel Progress */}
        <div className="ch01-3d-timeline" role="group" aria-label="选择第 1 章图谱中的 4 类天线">
          <div className="ch01-3d-progress-track" aria-hidden="true">
            <div ref={progressBarRef} className="ch01-3d-progress-fill" />
          </div>
          <div className="ch01-3d-timeline-tabs">
            {CH01_ANTENNA_SPECS.map((spec, idx) => {
              const isCurrent = effectiveActiveId === spec.id;
              return (
                <button
                  key={spec.id}
                  type="button"
                  className={`ch01-3d-tab${isCurrent ? ' is-active' : ''}`}
                  onClick={() => handleJumpSegment(idx, spec.id)}
                  aria-pressed={isCurrent}
                >
                  <span
                    className="ch01-3d-tab-dot"
                    style={{ backgroundColor: spec.accentHex }}
                    aria-hidden="true"
                  />
                  <span>{spec.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
