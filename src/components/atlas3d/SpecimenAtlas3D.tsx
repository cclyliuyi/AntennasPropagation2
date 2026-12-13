import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Eye, Pause, Play, Radio, RotateCcw } from 'lucide-react';
import {
  SPECIMEN_3D_CONFIGS,
  evaluateSpecimenCinema,
  orbitPoseToCartesian,
  type CameraOrbitPose,
  type Specimen3DId,
  type SpecimenViewPreset,
} from './specimenPhysics';
import { buildSpecimenScene } from './specimenScenes';

export interface SpecimenAtlas3DProps {
  specimenId: Specimen3DId;
  externalHoverPartId?: string | null;
  selectedPartId?: string | null;
  onSelectPart?: (partId: string | null) => void;
  onActivePartChange?: (partId: string) => void;
  compact?: boolean;
}

const SCRATCH_POS = new THREE.Vector3();
const SCRATCH_TARGET = new THREE.Vector3();

let cachedSoftwareGl: boolean | null = null;

function isSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (probeGl) {
      const ext = probeGl.getExtension('WEBGL_debug_renderer_info');
      const rendererName = ext ? String(probeGl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '') : '';
      cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererName);
      probeGl.getExtension('WEBGL_lose_context')?.loseContext();
    } else {
      cachedSoftwareGl = false;
    }
  } catch {
    cachedSoftwareGl = false;
  }
  return cachedSoftwareGl;
}

export const SpecimenAtlas3D: React.FC<SpecimenAtlas3DProps> = ({
  specimenId,
  externalHoverPartId = null,
  selectedPartId = null,
  onSelectPart,
  onActivePartChange,
  compact = false,
}) => {
  const cfg = SPECIMEN_3D_CONFIGS[specimenId];
  const mountRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [viewPreset, setViewPreset] = useState<SpecimenViewPreset>('cinema');
  const [showPattern, setShowPattern] = useState(true);
  const [cinemaPartId, setCinemaPartId] = useState<string>(cfg.parts[0].id);
  const [isUserOrbiting, setIsUserOrbiting] = useState(false);

  const stateRef = useRef({
    specimenId,
    isPlaying: true,
    viewPreset: 'cinema' as SpecimenViewPreset,
    showPattern: true,
    externalHoverPartId: null as string | null,
    selectedPartId: null as string | null,
    isUserOrbiting: false,
    cinemaTimeSec: 0,
    focusTimeSec: 0,
  });

  const callbacksRef = useRef({ onSelectPart, onActivePartChange });
  callbacksRef.current.onSelectPart = onSelectPart;
  callbacksRef.current.onActivePartChange = onActivePartChange;

  stateRef.current.specimenId = specimenId;
  stateRef.current.isPlaying = isPlaying;
  stateRef.current.viewPreset = viewPreset;
  stateRef.current.showPattern = showPattern;
  stateRef.current.externalHoverPartId = externalHoverPartId;
  stateRef.current.selectedPartId = selectedPartId;
  stateRef.current.isUserOrbiting = isUserOrbiting;

  useEffect(() => {
    if (selectedPartId !== null || externalHoverPartId !== null) {
      setIsUserOrbiting(false);
      stateRef.current.isUserOrbiting = false;
    }
  }, [selectedPartId, externalHoverPartId]);

  const effectivePartId = externalHoverPartId ?? selectedPartId ?? cinemaPartId;
  const activePart = cfg.parts.find((p) => p.id === effectivePartId) ?? cfg.parts[0];

  useEffect(() => {
    callbacksRef.current.onActivePartChange?.(activePart.id);
  }, [activePart.id]);

  // Mount WebGL scene once per specimenId
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    stateRef.current.cinemaTimeSec = 0;
    stateRef.current.focusTimeSec = 0;
    const initialPartId = SPECIMEN_3D_CONFIGS[specimenId].parts[0].id;
    setCinemaPartId(initialPartId);

    const isSoftwareGl = isSoftwareWebGL();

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

    const sceneHandle = buildSpecimenScene(specimenId);
    const { scene, updateVisuals } = sceneHandle;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.1, 90);
    const initBeat = evaluateSpecimenCinema(specimenId, 0);
    const initPos = orbitPoseToCartesian(initBeat.camera);
    camera.position.set(initPos.x, initPos.y, initPos.z);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(
      initBeat.camera.target.x,
      initBeat.camera.target.y,
      initBeat.camera.target.z,
    );
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 2.4;
    controls.maxDistance = 12.5;
    controls.minPolarAngle = 0.16;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    const onControlStart = () => {
      stateRef.current.isUserOrbiting = true;
      setIsUserOrbiting(true);
    };
    controls.addEventListener('start', onControlStart);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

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

    let disposed = false;
    let rafId = 0;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let lastTime = performance.now();
    let lastReportedPart = initialPartId;
    const glCtx = renderer.getContext();

    // Paint the first frame synchronously so opening the modal is never blank
    updateVisuals(initialPartId, stateRef.current.showPattern, 0.15, 0.016);
    controls.update();
    renderer.render(scene, camera);

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) {
        rafId = window.requestAnimationFrame(cb);
        return;
      }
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
        const specCfg = SPECIMEN_3D_CONFIGS[st.specimenId];
        const focusedPartId = st.externalHoverPartId ?? st.selectedPartId;

        if (st.isPlaying && focusedPartId === null && st.viewPreset === 'cinema' && !st.isUserOrbiting) {
          st.cinemaTimeSec = (st.cinemaTimeSec + dt) % specCfg.cinemaDurationSec;
        }
        st.focusTimeSec += dt;

        const cinema = evaluateSpecimenCinema(st.specimenId, st.cinemaTimeSec);
        if (cinema.activePartId !== lastReportedPart) {
          lastReportedPart = cinema.activePartId;
          setCinemaPartId(cinema.activePartId);
        }

        if (progressBarRef.current) {
          progressBarRef.current.style.width = `${(cinema.cycleProgress * 100).toFixed(2)}%`;
        }

        const currentPartId = focusedPartId ?? cinema.activePartId;

        if (!st.isUserOrbiting) {
          let desiredPose: CameraOrbitPose;
          if (st.viewPreset !== 'cinema') {
            const base = specCfg.viewPresets[st.viewPreset];
            const drift = st.isPlaying ? Math.sin(st.focusTimeSec * 0.65) * 6 : 0;
            desiredPose = { ...base, azimuthDeg: base.azimuthDeg + drift };
          } else if (focusedPartId !== null) {
            const part = specCfg.parts.find((p) => p.id === focusedPartId) ?? specCfg.parts[0];
            const gentleOrbit = Math.sin(st.focusTimeSec * 0.8) * 12;
            const gentleEl = Math.cos(st.focusTimeSec * 0.6) * 2.5;
            desiredPose = {
              azimuthDeg: part.camera.azimuthDeg + gentleOrbit,
              elevationDeg: part.camera.elevationDeg + gentleEl,
              distance: part.camera.distance,
              target: part.camera.target,
            };
          } else {
            desiredPose = cinema.camera;
          }

          const cart = orbitPoseToCartesian(desiredPose);
          SCRATCH_POS.set(cart.x, cart.y, cart.z);
          SCRATCH_TARGET.set(
            desiredPose.target.x,
            desiredPose.target.y,
            desiredPose.target.z,
          );
          const camDamp = 1 - Math.exp(-4.6 * dt);
          camera.position.lerp(SCRATCH_POS, camDamp);
          controls.target.lerp(SCRATCH_TARGET, camDamp);
        }

        controls.update();
        updateVisuals(currentPartId, st.showPattern, (st.focusTimeSec * 0.6) % 1, dt);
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
  }, [specimenId]);

  const handleResumeCinema = () => {
    setViewPreset('cinema');
    setIsPlaying(true);
    setIsUserOrbiting(false);
    stateRef.current.isUserOrbiting = false;
    onSelectPart?.(null);
  };

  const handleSelectPreset = (preset: SpecimenViewPreset) => {
    setViewPreset(preset);
    setIsUserOrbiting(false);
    stateRef.current.isUserOrbiting = false;
    if (preset !== 'cinema') onSelectPart?.(null);
  };

  const handleJumpPart = (idx: number, partId: string) => {
    const beatSec = cfg.cinemaDurationSec / cfg.parts.length;
    stateRef.current.cinemaTimeSec = (idx + 0.2) * beatSec;
    setCinemaPartId(partId);
    setViewPreset('cinema');
    setIsUserOrbiting(false);
    stateRef.current.isUserOrbiting = false;
    onSelectPart?.(partId);
  };

  return (
    <div
      className={`ch01-3d-stage${compact ? ' is-compact' : ''}`}
      data-testid={`specimen-3d-${specimenId}`}
      data-active-part={activePart.id}
    >
      <div ref={mountRef} className="ch01-3d-canvas-host" />

      <div className="ch01-3d-topbar" aria-live="polite">
        <div className="ch01-3d-readout">
          <span
            className="ch01-3d-swatch"
            style={{ backgroundColor: activePart.accentHex }}
            aria-hidden="true"
          />
          <span className="ch01-3d-readout-name">{activePart.title}</span>
        </div>
        {!compact && cfg.facesFrontNormal && (
          <span className="ch01-3d-angle-note">
            视角已自动侧转 · 呈现三维主瓣与旁瓣纵深
          </span>
        )}
      </div>

      <div className="ch01-3d-dock" role="toolbar" aria-label="3D 图谱播放与视角控制">
        <div className="ch01-3d-dock-row">
          <button
            type="button"
            className={`ch01-3d-btn${isPlaying && selectedPartId === null && !isUserOrbiting && viewPreset === 'cinema' ? ' is-on' : ''}`}
            onClick={() => {
              if (selectedPartId !== null || isUserOrbiting || viewPreset !== 'cinema') {
                handleResumeCinema();
              } else {
                setIsPlaying((v) => !v);
              }
            }}
          >
            {isPlaying && selectedPartId === null && !isUserOrbiting && viewPreset === 'cinema' ? (
              <>
                <Pause size={12} aria-hidden="true" />
                <span>暂停巡航</span>
              </>
            ) : (
              <>
                <Play size={12} aria-hidden="true" />
                <span>{isUserOrbiting || selectedPartId !== null ? '恢复巡航' : '播放动效'}</span>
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
            className={`ch01-3d-btn${showPattern ? ' is-on' : ''}`}
            onClick={() => setShowPattern((v) => !v)}
            aria-pressed={showPattern}
          >
            <Radio size={12} aria-hidden="true" />
            <span>
              {cfg.isPropagationScene
                ? showPattern
                  ? '隐藏波束场'
                  : '显示波束场'
                : showPattern
                  ? '隐藏方向图'
                  : '显示方向图'}
            </span>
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
              拖拽旋转 · 滚轮缩放
            </span>
          )}
        </div>

        <div className="ch01-3d-timeline" role="group" aria-label="切换观察视角与结构要点">
          <div className="ch01-3d-progress-track" aria-hidden="true">
            <div ref={progressBarRef} className="ch01-3d-progress-fill" />
          </div>
          <div
            className="ch01-3d-timeline-tabs"
            style={{ gridTemplateColumns: `repeat(${cfg.parts.length}, minmax(0, 1fr))` }}
          >
            {cfg.parts.map((part, idx) => {
              const isCurrent = activePart.id === part.id;
              return (
                <button
                  key={part.id}
                  type="button"
                  className={`ch01-3d-tab${isCurrent ? ' is-active' : ''}`}
                  onClick={() => handleJumpPart(idx, part.id)}
                  aria-pressed={isCurrent}
                >
                  <span
                    className="ch01-3d-tab-dot"
                    style={{ backgroundColor: part.accentHex }}
                    aria-hidden="true"
                  />
                  <span>{part.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
