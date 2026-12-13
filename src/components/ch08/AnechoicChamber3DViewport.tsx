/**
 * Interactive Three.js 3D Microwave Anechoic Chamber Viewports (Chapter 8 §8.4)
 * - FarFieldChamber3DViewport: interactive 3D orbitable far-field / CATR chamber
 * - NearFieldChamber3DViewport: interactive 3D orbitable planar near-field XY gantry chamber
 *
 * Uses isolated canvas ref mounting, RoomEnvironment studio IBL, warm/cool 3-point lighting,
 * on-demand coalesced rendering with software-WebGL fenceSync pacing, smooth damped camera
 * preset transitions, collapsible bottom control dock, and automatic 2D SVG fallback if WebGL
 * cannot initialize.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { detectSoftwareWebGL, disposeSceneSubtree } from '../hero3d/threeRuntime.ts';
import {
  FAR_FIELD_CAMERA_PRESETS,
  NEAR_FIELD_CAMERA_PRESETS,
  type CameraPreset3D,
} from './anechoic3dLayout.ts';
import {
  buildFarFieldChamberScene,
  buildNearFieldChamberScene,
  type FarFieldSceneState,
  type NearFieldSceneState,
} from './anechoic3dScene.ts';
import {
  FarFieldChamberViewport,
  NearFieldChamberViewport,
  type FarFieldViewportProps,
  type NearFieldViewportProps,
} from './VirtualChamberViewport.tsx';

interface ChamberRuntimeHandle {
  setPreset: (preset: CameraPreset3D) => void;
  zoomBy: (factor: number) => void;
  requestRender: () => void;
  dispose: () => void;
}

function mountChamberWebGL<TState>(opts: {
  host: HTMLElement;
  presets: readonly CameraPreset3D[];
  getState: () => TState;
  isAnimating: (state: TState) => boolean;
  buildScene: (
    scene: THREE.Scene,
    doc: Document,
    isSoftwareGl: boolean,
    maxAniso: number,
  ) => { update: (state: TState, elapsedSec: number) => void };
}): ChamberRuntimeHandle {
  const { host, presets, getState, isAnimating, buildScene } = opts;
  const doc = host.ownerDocument;
  const win = doc.defaultView ?? window;
  const isSoftwareGl = detectSoftwareWebGL();
  const prefersReducedMotion =
    typeof win.matchMedia === 'function' &&
    win.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let width = Math.max(300, host.clientWidth || 720);
  let height = Math.max(240, host.clientHeight || 400);

  const canvas = doc.createElement('canvas');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  host.innerHTML = '';
  host.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(win.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = !isSoftwareGl;
  if (!isSoftwareGl) {
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1418);
  scene.fog = new THREE.FogExp2(0x0b1418, 0.022);

  // Studio environment reflection (RoomEnvironment + PMREMGenerator on every device)
  let envTarget: THREE.WebGLRenderTarget | null = null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.85;
    roomEnv.dispose();
    pmrem.dispose();
  } catch {
    envTarget = null;
  }

  // Balanced warm/cool 3-point laboratory lighting rig (1 shadow caster on GPU)
  const hemi = new THREE.HemisphereLight(0xd9f2ef, 0x16262d, 0.92);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff5e6, 2.2);
  keyLight.position.set(4.5, 8.2, 6.8);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 26;
    keyLight.shadow.camera.left = -7.5;
    keyLight.shadow.camera.right = 7.5;
    keyLight.shadow.camera.top = 5.5;
    keyLight.shadow.camera.bottom = -5.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x5eead4, 0.95);
  rimLight.position.set(-6.5, 4.0, -4.5);
  scene.add(rimLight);

  const warmBounce = new THREE.DirectionalLight(0xf3a670, 0.45);
  warmBounce.position.set(2.0, -3.5, 4.5);
  scene.add(warmBounce);

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 1);
  const controller = buildScene(scene, doc, isSoftwareGl, maxAniso);

  const defaultPreset = presets[0];
  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
  camera.position.set(...defaultPreset.position);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(...defaultPreset.target);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.78;
  controls.enablePan = true;
  controls.panSpeed = 0.55;
  controls.enableZoom = false; // Normal page scroll stays free; Ctrl+wheel / buttons zoom
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = Math.PI * 0.54;
  controls.minAzimuthAngle = -Math.PI * 0.48;
  controls.maxAzimuthAngle = Math.PI * 0.48;
  controls.update();

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  let disposed = false;
  let visible = true;
  let elapsed = 0;
  let lastNow = performance.now();
  let rafId: number | null = null;
  let timerId: number | null = null;
  let activeSync: WebGLSync | null = null;
  let renderBusy = false;
  let renderDirty = false;
  let userDragging = false;
  let updatingControls = false;

  // Smooth exponential damped camera target transition
  const goalCamPos = new THREE.Vector3(...defaultPreset.position);
  const goalCamTarget = new THREE.Vector3(...defaultPreset.target);
  let camGliding = false;

  const gl2 = renderer.getContext() as WebGL2RenderingContext;
  const hasFence = isSoftwareGl && typeof gl2?.fenceSync === 'function';

  const afterSoftwareDraw = (cb: () => void) => {
    if (disposed) return;
    if (hasFence) {
      const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
      activeSync = sync;
      gl2.flush();
      const poll = () => {
        timerId = null;
        if (disposed) {
          if (activeSync) {
            try {
              gl2.deleteSync(activeSync);
            } catch {
              // ignore
            }
            activeSync = null;
          }
          renderBusy = false;
          return;
        }
        const st = sync ? gl2.getSyncParameter(sync, gl2.SYNC_STATUS) : gl2.SIGNALED;
        if (st === gl2.UNSIGNALED) {
          timerId = win.setTimeout(poll, 8);
          return;
        }
        if (activeSync) {
          try {
            gl2.deleteSync(activeSync);
          } catch {
            // ignore
          }
          activeSync = null;
        }
        timerId = win.setTimeout(() => {
          timerId = null;
          cb();
        }, 80);
      };
      timerId = win.setTimeout(poll, 8);
    } else {
      timerId = win.setTimeout(() => {
        timerId = null;
        cb();
      }, 85);
    }
  };

  const scheduleFrame = () => {
    if (disposed || !visible || renderBusy || rafId !== null || timerId !== null) return;
    rafId = win.requestAnimationFrame(() => {
      rafId = null;
      renderFrame();
    });
  };

  const requestRender = () => {
    if (disposed || !visible) return;
    renderDirty = true;
    if (!renderBusy && rafId === null && timerId === null) {
      lastNow = performance.now();
      scheduleFrame();
    }
  };

  const renderFrame = () => {
    if (disposed || !visible) return;
    if (renderBusy) {
      renderDirty = true;
      return;
    }
    renderBusy = true;
    renderDirty = false;
    let controlsMoved = false;

    try {
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const st = getState();
      const activeMotion = isAnimating(st) && !prefersReducedMotion;
      if (activeMotion) {
        elapsed += dt;
      }

      if (camGliding) {
        if (isSoftwareGl || prefersReducedMotion) {
          camera.position.copy(goalCamPos);
          controls.target.copy(goalCamTarget);
          camGliding = false;
        } else {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, goalCamPos.x, 7.5, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, goalCamPos.y, 7.5, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, goalCamPos.z, 7.5, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, goalCamTarget.x, 7.5, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, goalCamTarget.y, 7.5, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, goalCamTarget.z, 7.5, dt);
          if (
            camera.position.distanceTo(goalCamPos) < 0.025 &&
            controls.target.distanceTo(goalCamTarget) < 0.025
          ) {
            camera.position.copy(goalCamPos);
            controls.target.copy(goalCamTarget);
            camGliding = false;
          }
        }
      }

      updatingControls = true;
      try {
        controlsMoved = Boolean(controls.update());
      } finally {
        updatingControls = false;
      }

      controller.update(st, elapsed);
      renderer.render(scene, camera);
    } catch (err) {
      console.error('[Anechoic3D] render error:', err);
      renderBusy = false;
      return;
    }

    const done = () => {
      renderBusy = false;
      if (disposed || !visible) return;
      const stNow = getState();
      const keepLooping =
        (isAnimating(stNow) && !prefersReducedMotion) ||
        renderDirty ||
        camGliding ||
        userDragging ||
        (controls.enableDamping && controlsMoved);
      if (keepLooping) {
        scheduleFrame();
      }
    };

    if (isSoftwareGl) {
      afterSoftwareDraw(done);
    } else {
      done();
    }
  };

  const setPreset = (preset: CameraPreset3D) => {
    goalCamPos.set(...preset.position);
    goalCamTarget.set(...preset.target);
    camGliding = true;
    requestRender();
  };

  const zoomBy = (factor: number) => {
    const basePos = camGliding ? goalCamPos : camera.position;
    const baseTgt = camGliding ? goalCamTarget : controls.target;
    const offset = basePos.clone().sub(baseTgt);
    const nextDist = THREE.MathUtils.clamp(offset.length() * factor, 3.2, 15.5);
    offset.setLength(nextDist);
    goalCamTarget.copy(baseTgt);
    goalCamPos.copy(baseTgt).add(offset);
    camGliding = true;
    requestRender();
  };

  const onControlStart = () => {
    userDragging = true;
    camGliding = false;
    requestRender();
  };
  const onControlEnd = () => {
    userDragging = false;
    requestRender();
  };
  const onControlChange = () => {
    if (!updatingControls && !disposed) requestRender();
  };
  controls.addEventListener('start', onControlStart);
  controls.addEventListener('end', onControlEnd);
  controls.addEventListener('change', onControlChange);

  const onWheel = (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    zoomBy(e.deltaY > 0 ? 1.1 : 0.9);
  };
  const onDblClick = () => setPreset(defaultPreset);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('dblclick', onDblClick);

  const ro = new ResizeObserver(() => {
    if (disposed) return;
    const nextW = Math.max(300, host.clientWidth || 720);
    const nextH = Math.max(240, host.clientHeight || 400);
    if (nextW !== width || nextH !== height) {
      width = nextW;
      height = nextH;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      requestRender();
    }
  });
  ro.observe(host);

  const io = new IntersectionObserver(
    (entries) => {
      const nextVis = entries.some((en) => en.isIntersecting);
      if (nextVis !== visible) {
        visible = nextVis;
        if (visible) requestRender();
      }
    },
    { threshold: 0.05 },
  );
  io.observe(host);

  // Render initial frame
  requestRender();

  return {
    setPreset,
    zoomBy,
    requestRender,
    dispose() {
      disposed = true;
      if (rafId !== null) win.cancelAnimationFrame(rafId);
      if (timerId !== null) win.clearTimeout(timerId);
      if (activeSync) {
        try {
          gl2.deleteSync(activeSync);
        } catch {
          // ignore
        }
      }
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('dblclick', onDblClick);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      disposeSceneSubtree(scene);
      if (envTarget) envTarget.dispose();
      renderer.dispose();
      host.innerHTML = '';
    },
  };
}

/** Shared collapsible bottom camera dock (no backdrop-filter over WebGL, zero side-panel clutter). */
function ChamberCameraDock({
  presets,
  activePresetId,
  onSelectPreset,
  onZoomIn,
  onZoomOut,
  onReset,
}: {
  presets: readonly CameraPreset3D[];
  activePresetId: string;
  onSelectPreset: (p: CameraPreset3D) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        bottom: 10,
        transform: 'translateX(-50%)',
        zIndex: 4,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        maxWidth: 'calc(100% - 24px)',
        pointerEvents: 'none',
      }}
    >
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
        aria-label={collapsed ? '展开 3D 视角控制栏' : '收起 3D 视角控制栏'}
        style={{
          pointerEvents: 'auto',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          padding: '2px 10px',
          borderRadius: collapsed ? 8 : '8px 8px 0 0',
          border: '1px solid #2c444e',
          borderBottom: collapsed ? '1px solid #2c444e' : 'none',
          background: 'rgba(11, 20, 24, 0.92)',
          color: '#cbd5e1',
          fontSize: 11,
          cursor: 'pointer',
        }}
      >
        {collapsed ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        <span>{collapsed ? '展开 3D 视角控制' : '收起视角栏'}</span>
      </button>

      {!collapsed && (
        <div
          style={{
            pointerEvents: 'auto',
            display: 'flex',
            flexWrap: 'nowrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            padding: '5px 9px',
            borderRadius: 9,
            border: '1px solid #2c444e',
            background: 'rgba(11, 20, 24, 0.92)',
            color: '#e2e8f0',
            fontSize: 11.5,
            whiteSpace: 'nowrap',
            overflowX: 'auto',
            maxWidth: '100%',
          }}
        >
          {presets.map((p) => {
            const active = activePresetId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPreset(p)}
                style={{
                  padding: '3px 8px',
                  borderRadius: 6,
                  border: active ? '1px solid #2dd4bf' : '1px solid #283f49',
                  background: active ? '#134e4f' : '#132229',
                  color: active ? '#f0fdfa' : '#cbd5e1',
                  fontSize: 11,
                  fontWeight: active ? 600 : 500,
                  cursor: 'pointer',
                }}
              >
                {p.label}
              </button>
            );
          })}
          <span aria-hidden="true" style={{ width: 1, height: 15, background: '#283f49', margin: '0 2px', flexShrink: 0 }} />
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="放大 3D 暗室视角"
            title="放大"
            style={{
              padding: '3px 6px',
              borderRadius: 6,
              border: '1px solid #283f49',
              background: '#132229',
              color: '#cbd5e1',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
            }}
          >
            <ZoomIn size={13} />
          </button>
          <button
            type="button"
            onClick={onZoomOut}
            aria-label="缩小 3D 暗室视角"
            title="缩小"
            style={{
              padding: '3px 6px',
              borderRadius: 6,
              border: '1px solid #283f49',
              background: '#132229',
              color: '#cbd5e1',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
            }}
          >
            <ZoomOut size={13} />
          </button>
          <button
            type="button"
            onClick={onReset}
            aria-label="复位 3D 暗室视角"
            title="复位视角"
            style={{
              padding: '3px 7px',
              borderRadius: 6,
              border: '1px solid #283f49',
              background: '#132229',
              color: '#cbd5e1',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              fontSize: 11,
            }}
          >
            <RotateCcw size={11} />
            复位
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * 3D Far-Field / CATR Virtual Microwave Anechoic Chamber Viewport.
 */
export function FarFieldChamber3DViewport(props: FarFieldViewportProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const runtimeRef = useRef<ChamberRuntimeHandle | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [activePreset, setActivePreset] = useState<string>(FAR_FIELD_CAMERA_PRESETS[0].id);

  const stateRef = useRef<FarFieldSceneState>({
    autId: props.autId,
    catrMode: props.catrMode,
    daM: props.daM,
    rangeM: props.rangeM,
    ffDistM: props.ffDistM,
    reflDb: props.reflDb,
    turntableDeg: props.turntableDeg,
    txPolDeg: props.txPolDeg,
    autRollDeg: props.autRollDeg,
    polMismatchDeg: props.polMismatchDeg,
    isSweeping: props.isSweeping,
  });

  stateRef.current = {
    autId: props.autId,
    catrMode: props.catrMode,
    daM: props.daM,
    rangeM: props.rangeM,
    ffDistM: props.ffDistM,
    reflDb: props.reflDb,
    turntableDeg: props.turntableDeg,
    txPolDeg: props.txPolDeg,
    autRollDeg: props.autRollDeg,
    polMismatchDeg: props.polMismatchDeg,
    isSweeping: props.isSweeping,
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    try {
      const handle = mountChamberWebGL<FarFieldSceneState>({
        host,
        presets: FAR_FIELD_CAMERA_PRESETS,
        getState: () => stateRef.current,
        isAnimating: (s) => s.isSweeping,
        buildScene: buildFarFieldChamberScene,
      });
      runtimeRef.current = handle;
      return () => {
        handle.dispose();
        runtimeRef.current = null;
      };
    } catch {
      setWebglFailed(true);
    }
  }, []);

  // Re-render on any state prop update without tearing down WebGL
  useEffect(() => {
    runtimeRef.current?.requestRender();
  }, [
    props.autId,
    props.catrMode,
    props.daM,
    props.rangeM,
    props.ffDistM,
    props.reflDb,
    props.turntableDeg,
    props.txPolDeg,
    props.autRollDeg,
    props.polMismatchDeg,
    props.isSweeping,
  ]);

  const handleSelectPreset = useCallback((p: CameraPreset3D) => {
    setActivePreset(p.id);
    runtimeRef.current?.setPreset(p);
  }, []);

  if (webglFailed) {
    return <FarFieldChamberViewport {...props} />;
  }

  const isNearDistorted = !props.catrMode && props.rangeM < props.ffDistM * 0.99;
  const txRad = (props.txPolDeg * Math.PI) / 180;
  const txDx = Math.sin(txRad) * 11;
  const txDy = -Math.cos(txRad) * 11;
  const autRad = (props.autRollDeg * Math.PI) / 180;
  const autDx = Math.sin(autRad) * 11;
  const autDy = -Math.cos(autRad) * 11;

  return (
    <div
      data-testid="ch08-anechoic-3d-farfield"
      data-aut={props.autId}
      data-cut={props.cutPlane}
      data-pol-mismatch={props.polMismatchDeg.toFixed(0)}
      data-catr={props.catrMode ? '1' : '0'}
      style={{
        position: 'relative',
        width: '100%',
        height: 410,
        borderRadius: 12,
        overflow: 'hidden',
        border: '1px solid var(--c-rule)',
        background: '#0b1418',
      }}
    >
      {/* Dedicated isolated WebGL canvas host */}
      <div
        ref={hostRef}
        role="img"
        aria-label={`3D 远场微波暗室仿真：待测天线 ${props.autShortName}，${props.cutPlane} 面测量，转台方位角 ${props.turntableDeg.toFixed(1)} 度，发射源极化 ${props.txPolDeg.toFixed(0)} 度，极化失配 ${props.polMismatchDeg.toFixed(0)} 度`}
        style={{ position: 'absolute', inset: 0, cursor: 'grab' }}
      />

      {/* Minimal non-occluding Top-Left Telemetry Badge (solid dark tint, no backdrop-filter) */}
      <div
        style={{
          position: 'absolute',
          top: 10,
          left: 10,
          zIndex: 3,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '7px 11px',
          borderRadius: 9,
          border: '1px solid #273e47',
          background: 'rgba(11, 20, 24, 0.92)',
          color: '#e2e8f0',
          fontSize: 11.5,
          pointerEvents: 'none',
        }}
      >
        {/* Dual-End Polarization Alignment Vector Dial (both AUT & Tx vectors rotate!) */}
        <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
          <circle cx="17" cy="17" r="15" fill="#0f1d24" stroke="#334c57" strokeWidth="1.2" />
          <line
            x1={17 - autDx}
            y1={17 - autDy}
            x2={17 + autDx}
            y2={17 + autDy}
            stroke="#f97316"
            strokeWidth="2.1"
            strokeDasharray="2.5 2"
          />
          <line
            x1={17 - txDx}
            y1={17 - txDy}
            x2={17 + txDx}
            y2={17 + txDy}
            stroke="#2dd4bf"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="17" cy="17" r="2" fill="#f8fafc" />
        </svg>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ color: '#5eead4', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
              S21 {props.liveMeasuredDb.toFixed(2)} dB
            </strong>
            <span style={{ color: '#fdba74', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
              {props.cutPlane}面 (AUT滚转 {props.autRollDeg}°)
            </span>
            <span style={{ color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>
              θ={props.turntableDeg >= 0 ? `+${props.turntableDeg.toFixed(1)}` : props.turntableDeg.toFixed(1)}°
            </span>
            <span
              style={{
                color: isNearDistorted ? '#fb923c' : '#5eead4',
                fontFamily: 'var(--font-mono)',
              }}
            >
              {props.catrMode
                ? 'CATR 准直平面波'
                : `R=${props.rangeM.toFixed(1)}m · Δφ=${props.edgePhaseDeg.toFixed(1)}°`}
            </span>
          </div>
          <div style={{ fontSize: 10.5, color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>
            Tx极化 {props.txPolDeg.toFixed(0)}° · Δχ={props.polMismatchDeg.toFixed(0)}° (PLF {props.polLossDb.toFixed(1)} dB) · 反射 {props.reflDb} dB · 青:Tx 橙:AUT
          </div>
        </div>
      </div>

      {/* Collapsible Bottom Control Dock */}
      <ChamberCameraDock
        presets={FAR_FIELD_CAMERA_PRESETS}
        activePresetId={activePreset}
        onSelectPreset={handleSelectPreset}
        onZoomIn={() => runtimeRef.current?.zoomBy(0.84)}
        onZoomOut={() => runtimeRef.current?.zoomBy(1.18)}
        onReset={() => handleSelectPreset(FAR_FIELD_CAMERA_PRESETS[0])}
      />
    </div>
  );
}

/**
 * 3D Planar Near-Field Virtual Microwave Anechoic Chamber Viewport.
 */
export function NearFieldChamber3DViewport(
  props: NearFieldViewportProps & { nfAmp?: ArrayLike<number> },
) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const runtimeRef = useRef<ChamberRuntimeHandle | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [activePreset, setActivePreset] = useState<string>(NEAR_FIELD_CAMERA_PRESETS[0].id);

  const stateRef = useRef<NearFieldSceneState>({
    autPreset: props.autPreset,
    daLambda: props.daLambda,
    probeDistLambda: props.probeDistLambda,
    scanLambda: props.scanLambda,
    crossPol: props.crossPol,
    gantry: props.gantry,
    nfAmp: props.nfAmp,
    isScanning: props.isScanning,
  });

  stateRef.current = {
    autPreset: props.autPreset,
    daLambda: props.daLambda,
    probeDistLambda: props.probeDistLambda,
    scanLambda: props.scanLambda,
    crossPol: props.crossPol,
    gantry: props.gantry,
    nfAmp: props.nfAmp,
    isScanning: props.isScanning,
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    try {
      const handle = mountChamberWebGL<NearFieldSceneState>({
        host,
        presets: NEAR_FIELD_CAMERA_PRESETS,
        getState: () => stateRef.current,
        isAnimating: (s) => s.isScanning,
        buildScene: buildNearFieldChamberScene,
      });
      runtimeRef.current = handle;
      return () => {
        handle.dispose();
        runtimeRef.current = null;
      };
    } catch {
      setWebglFailed(true);
    }
  }, []);

  useEffect(() => {
    runtimeRef.current?.requestRender();
  }, [
    props.autPreset,
    props.daLambda,
    props.probeDistLambda,
    props.scanLambda,
    props.crossPol,
    props.gantry,
    props.isScanning,
  ]);

  const handleSelectPreset = useCallback((p: CameraPreset3D) => {
    setActivePreset(p.id);
    runtimeRef.current?.setPreset(p);
  }, []);

  if (webglFailed) {
    return <NearFieldChamberViewport {...props} />;
  }

  return (
    <div
      data-testid="ch08-anechoic-3d-nearfield"
      data-aut={props.autPreset}
      data-crosspol={props.crossPol ? '1' : '0'}
      style={{
        position: 'relative',
        width: '100%',
        height: 410,
        borderRadius: 12,
        overflow: 'hidden',
        border: '1px solid var(--c-rule)',
        background: '#0b1418',
      }}
    >
      <div
        ref={hostRef}
        role="img"
        aria-label={`3D 平面近场扫描暗室仿真：探头距离 ${props.probeDistLambda} 波长，扫描进度 ${(props.gantry.progress01 * 100).toFixed(0)}%，有效角正负 ${props.validAngleDeg.toFixed(1)} 度`}
        style={{ position: 'absolute', inset: 0, cursor: 'grab' }}
      />

      {/* Minimal Top-Left Live OEWG Probe Telemetry Badge */}
      <div
        style={{
          position: 'absolute',
          top: 10,
          left: 10,
          zIndex: 3,
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          padding: '7px 11px',
          borderRadius: 9,
          border: '1px solid #273e47',
          background: 'rgba(11, 20, 24, 0.92)',
          color: '#e2e8f0',
          fontSize: 11.5,
          pointerEvents: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <strong style={{ color: '#5eead4', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
            OEWG |E|={props.gantry.probeAmpDb.toFixed(1)} dB
          </strong>
          <span style={{ color: '#fb923c', fontFamily: 'var(--font-mono)' }}>
            ∠E={props.gantry.probePhaseDeg >= 0 ? `+${props.gantry.probePhaseDeg.toFixed(0)}` : props.gantry.probePhaseDeg.toFixed(0)}°
          </span>
          <span style={{ color: '#7dd3fc', fontFamily: 'var(--font-mono)' }}>
            有效角 ±{props.validAngleDeg.toFixed(1)}°
          </span>
        </div>
        <div style={{ fontSize: 10.5, color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>
          网格 ({props.gantry.probeGridX + 1},{props.gantry.probeGridY + 1}) · z₀={props.probeDistLambda}λ · L={props.scanLambda}λ ·{' '}
          {props.crossPol ? '波导旋转90°交叉极化' : '同极化主通道'}
        </div>
      </div>

      <ChamberCameraDock
        presets={NEAR_FIELD_CAMERA_PRESETS}
        activePresetId={activePreset}
        onSelectPreset={handleSelectPreset}
        onZoomIn={() => runtimeRef.current?.zoomBy(0.84)}
        onZoomOut={() => runtimeRef.current?.zoomBy(1.18)}
        onReset={() => handleSelectPreset(NEAR_FIELD_CAMERA_PRESETS[0])}
      />
    </div>
  );
}
