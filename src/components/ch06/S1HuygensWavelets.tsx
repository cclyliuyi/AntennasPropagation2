import { memo, type Ref, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Play, Pause, AlertTriangle } from 'lucide-react';
import { MathProse } from '../RichText.tsx';
import { useElementVisible } from '../../hooks/useElementVisible.ts';

export interface S1HuygensState {
  daLambda: number; // 1..12
  sources: number; // 1, 8, 16, 32, 64, 128
  taper: 'uniform' | 'cosine' | 'cos2';
  steerDeg: number; // -40..40
  sQuad: number; // -0.5..0.5 (negative = focus)
  view: 'instantaneous' | 'intensity';
  showRuler: boolean;
  logZ: boolean;
}

interface S1HuygensWaveletsProps {
  resetRef?: Ref<() => void>;
  theme?: 'light' | 'dark';
  state: S1HuygensState;
  onChange: (next: Partial<S1HuygensState>) => void;
}

const SOURCE_OPTIONS = [1, 8, 16, 32, 64, 128];

const HUYGENS_GW = 160;
const HUYGENS_GH = 92;
const HUYGENS_CELLS = HUYGENS_GW * HUYGENS_GH;
const TRIG_LUT_N = 4096;
const TRIG_LUT_MASK = TRIG_LUT_N - 1;
const COS_LUT = new Float32Array(TRIG_LUT_N);
const SIN_LUT = new Float32Array(TRIG_LUT_N);
for (let i = 0; i < TRIG_LUT_N; i++) {
  const ang = (2 * Math.PI * i) / TRIG_LUT_N;
  COS_LUT[i] = Math.cos(ang);
  SIN_LUT[i] = Math.sin(ang);
}

/**
 * S1 Huygens Wavelet Synthesizer (Spec §6.1 & §8 S1).
 * Exact 2D cylindrical wave superposition E(x,z,t) = Re{ sum w_n exp(-jkR_n)/sqrt(R_n) exp(j wt) }
 * rendered on a crisp Canvas 2D with instantaneous wave animation and time-averaged dB intensity.
 */
export const S1HuygensWavelets = memo(function S1HuygensWavelets({ state, onChange, theme, resetRef }: S1HuygensWaveletsProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const phaseRef = useRef(0);
  const [frameReset, setFrameReset] = useState(0);
  function resetSampling() {
    setPlaying(false);
    phaseRef.current = 0;
    setFrameReset(id => id + 1);
    onChange({daLambda:4, sources:8, taper:'uniform', steerDeg:0, sQuad:0, view:'instantaneous', showRuler:true, logZ:false});
  }
  useImperativeHandle(resetRef, () => resetSampling);
  const isVisible = useElementVisible(rootRef, '180px');

  // Persistent zero-allocation scratch buffers across parameter drags
  const buffersRef = useRef<{
    reArr: Float32Array;
    imArr: Float32Array;
    ampArr: Float32Array;
    zz2Arr: Float64Array;
    sx: Float64Array;
    swRe: Float64Array;
    swIm: Float64Array;
    offCanvas: HTMLCanvasElement | null;
    offCtx: CanvasRenderingContext2D | null;
    imgData: ImageData | null;
  } | null>(null);

  if (!buffersRef.current) {
    buffersRef.current = {
      reArr: new Float32Array(HUYGENS_CELLS),
      imArr: new Float32Array(HUYGENS_CELLS),
      ampArr: new Float32Array(HUYGENS_CELLS),
      zz2Arr: new Float64Array(HUYGENS_GW),
      sx: new Float64Array(128),
      swRe: new Float64Array(128),
      swIm: new Float64Array(128),
      offCanvas: null,
      offCtx: null,
      imgData: null,
    };
  }

  // Precompute complex time-averaged field (Re, Im) on a 160 x 92 grid whenever parameters change.
  // Uses precomputed 4096-entry trig LUT & reused TypedArrays (0 bytes allocated per tick).
  const fieldGrid = useMemo(() => {
    const bufs = buffersRef.current!;
    const gw = HUYGENS_GW;
    const gh = HUYGENS_GH;
    const { reArr, imArr, ampArr, zz2Arr, sx, swRe, swIm } = bufs;

    const N = state.sources;
    const Da = state.daLambda;
    const sinSteer = Math.sin((state.steerDeg * Math.PI) / 180);

    let wSum = 0;
    for (let n = 0; n < N; n++) {
      const frac = N === 1 ? 0 : (n + 0.5) / N - 0.5; // [-0.5, 0.5]
      const xn = frac * Da;
      let w = 1;
      if (state.taper === 'cosine') w = Math.cos(Math.PI * frac);
      else if (state.taper === 'cos2') {
        const c = Math.cos(Math.PI * frac);
        w = c * c;
      }
      wSum += w;
      // Linear phase steer: exp(-j k x_n sin(theta_s)) + quadratic phase: exp(-j 8*pi*s*frac^2)
      const phi = -2 * Math.PI * xn * sinSteer - 8 * Math.PI * state.sQuad * frac * frac;
      sx[n] = xn;
      swRe[n] = w * Math.cos(phi);
      swIm[n] = w * Math.sin(phi);
    }

    const invW = wSum > 1e-9 ? 1 / wSum : 1;
    for (let n = 0; n < N; n++) {
      swRe[n] *= invW;
      swIm[n] *= invW;
    }

    const zMax = Math.max(40, 2 * Da * Da * 0.7);
    const xHalf = 12;
    const invGw1 = 1 / (gw - 1);
    const invGh1 = 1 / (gh - 1);

    // Precompute zz^2 once per column instead of gw * gh times
    if (state.logZ) {
      const base = 1 + zMax;
      for (let ix = 0; ix < gw; ix++) {
        const z = Math.pow(base, ix * invGw1) - 1;
        const zz = z > 0.15 ? z : 0.15;
        zz2Arr[ix] = zz * zz;
      }
    } else {
      for (let ix = 0; ix < gw; ix++) {
        const z = ix * invGw1 * zMax;
        const zz = z > 0.15 ? z : 0.15;
        zz2Arr[ix] = zz * zz;
      }
    }

    let maxAmp = 1e-6;
    for (let iy = 0; iy < gh; iy++) {
      const x = xHalf - 2 * xHalf * iy * invGh1;
      const rowOff = iy * gw;
      for (let ix = 0; ix < gw; ix++) {
        const zz2 = zz2Arr[ix];
        let re = 0;
        let im = 0;
        for (let n = 0; n < N; n++) {
          const dx = x - sx[n];
          const rRaw = Math.sqrt(dx * dx + zz2);
          const R = rRaw > 0.05 ? rRaw : 0.05;
          const invSqrtR = 1 / Math.sqrt(R);
          const lutIdx = ((R * TRIG_LUT_N) | 0) & TRIG_LUT_MASK;
          const c = COS_LUT[lutIdx] * invSqrtR;
          const s = -SIN_LUT[lutIdx] * invSqrtR;
          re += swRe[n] * c - swIm[n] * s;
          im += swRe[n] * s + swIm[n] * c;
        }
        reArr[rowOff + ix] = re;
        imArr[rowOff + ix] = im;
        const mag = Math.sqrt(re * re + im * im);
        ampArr[rowOff + ix] = mag;
        if (ix > 4 && mag > maxAmp) maxAmp = mag;
      }
    }

    return { gw, gh, reArr, imArr, ampArr, maxAmp, zMax, xHalf, rev: Math.random() };
  }, [state.daLambda, state.sources, state.taper, state.steerDeg, state.sQuad, state.logZ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bufs = buffersRef.current!;
    const { gw, gh, reArr, imArr, ampArr, maxAmp, zMax, xHalf } = fieldGrid;
    if (!bufs.offCanvas) {
      const off = document.createElement('canvas');
      off.width = gw;
      off.height = gh;
      const offCtx = off.getContext('2d')!;
      bufs.offCanvas = off;
      bufs.offCtx = offCtx;
      bufs.imgData = offCtx.createImageData(gw, gh);
    }
    const off = bufs.offCanvas;
    const offCtx = bufs.offCtx!;
    const img = bufs.imgData!;
    const data = img.data;

    let rafId = 0;
    let lastTime = performance.now();
    const shouldAnimate = playing && state.view === 'instantaneous' && isVisible;

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (shouldAnimate) {
        phaseRef.current = (phaseRef.current + dt * 4.2) % (2 * Math.PI);
      }

      const cosT = Math.cos(phaseRef.current);
      const sinT = Math.sin(phaseRef.current);
      const isDark = (theme ?? document.documentElement.dataset.theme) === 'dark';

      if (state.view === 'instantaneous') {
        const gain = 2.6 / maxAmp;
        for (let i = 0; i < gw * gh; i++) {
          const val = (reArr[i] * cosT - imArr[i] * sinT) * gain;
          const comp = Math.tanh(val * 1.15);
          const idx = i * 4;
          if (isDark) {
            if (comp >= 0) {
              data[idx] = (18 + 44 * comp + 0.5) | 0;
              data[idx + 1] = (24 + 188 * comp + 0.5) | 0;
              data[idx + 2] = (32 + 162 * comp + 0.5) | 0;
            } else {
              const a = -comp;
              data[idx] = (18 + 205 * a + 0.5) | 0;
              data[idx + 1] = (24 + 92 * a + 0.5) | 0;
              data[idx + 2] = (32 + 24 * a + 0.5) | 0;
            }
          } else {
            if (comp >= 0) {
              data[idx] = (251 - 208 * comp + 0.5) | 0;
              data[idx + 1] = (250 - 139 * comp + 0.5) | 0;
              data[idx + 2] = (247 - 81 * comp + 0.5) | 0;
            } else {
              const a = -comp;
              data[idx] = (251 - 34 * a + 0.5) | 0;
              data[idx + 1] = (250 - 135 * a + 0.5) | 0;
              data[idx + 2] = (247 - 220 * a + 0.5) | 0;
            }
          }
          data[idx + 3] = 255;
        }
      } else {
        const invMaxAmp = 1 / maxAmp;
        for (let i = 0; i < gw * gh; i++) {
          const ratio = ampArr[i] * invMaxAmp;
          const db = ratio > 1e-4 ? 20 * Math.log10(ratio) : -80;
          const t = Math.max(0, Math.min(1, (db + 26) / 26));
          const idx = i * 4;
          if (isDark) {
            data[idx] = (14 + 30 * t + 205 * t * t * t + 0.5) | 0;
            data[idx + 1] = (18 + 115 * t + 110 * t * t + 0.5) | 0;
            data[idx + 2] = (26 + 195 * Math.pow(t, 0.7) - 40 * t * t * t + 0.5) | 0;
          } else {
            data[idx] = (250 - 215 * Math.pow(t, 0.85) + 0.5) | 0;
            data[idx + 1] = (249 - 155 * Math.pow(t, 0.9) + 0.5) | 0;
            data[idx + 2] = (245 - 32 * t - 90 * Math.pow(t, 2.5) + 0.5) | 0;
          }
          data[idx + 3] = 255;
        }
      }

      offCtx.putImageData(img, 0, 0);

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = canvas.clientWidth || 720;
      const ch = canvas.clientHeight || 380;
      const targetW = Math.round(cw * dpr);
      const targetH = Math.round(ch * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, 0, 0, cw, ch);

      const zToPx = (z: number) =>
        state.logZ
          ? (Math.log(1 + z) / Math.log(1 + zMax)) * cw
          : (z / zMax) * cw;
      const xToPy = (x: number) => ((xHalf - x) / (2 * xHalf)) * ch;

      // Conducting screen & aperture bar at z = 0
      const yTop = xToPy(state.daLambda / 2);
      const yBot = xToPy(-state.daLambda / 2);
      ctx.fillStyle = isDark ? '#363B45' : '#555B68';
      ctx.fillRect(0, 0, 5, yTop);
      ctx.fillRect(0, yBot, 5, ch - yBot);

      // Aperture glow & wavelet source dots
      ctx.fillStyle = isDark ? '#3ED3BE' : '#0E8F80';
      ctx.fillRect(1, yTop, 5, yBot - yTop);
      const dotCount = Math.min(state.sources, 24);
      ctx.fillStyle = isDark ? '#FFFFFF' : '#1A1D23';
      for (let i = 0; i < dotCount; i++) {
        const frac = dotCount === 1 ? 0 : (i + 0.5) / dotCount - 0.5;
        const py = xToPy(frac * state.daLambda);
        ctx.beginPath();
        ctx.arc(4, py, dotCount === 1 ? 4 : 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Far-field boundary 2*Da^2/lambda & lambda/Da divergence cone
      if (state.showRuler) {
        const ffZ = 2 * state.daLambda * state.daLambda;
        if (ffZ <= zMax) {
          const fx = zToPx(ffZ);
          ctx.strokeStyle = isDark ? '#F0C350' : '#A87B0A';
          ctx.lineWidth = 1.25;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(fx, 0);
          ctx.lineTo(fx, ch);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = isDark ? '#F0C350' : '#855F04';
          ctx.font = '600 11px "JetBrains Mono", monospace';
          ctx.fillText(`2Dₐ²/λ = ${ffZ.toFixed(0)}λ (↩ 2.6)`, Math.min(cw - 148, fx + 6), 18);
        }

        // Divergence lines along steering direction +/- 0.5 * lambda / Da
        const steerRad = (state.steerDeg * Math.PI) / 180;
        const halfDiv = 0.5 * (1 / state.daLambda);
        ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.45)' : 'rgba(26,29,35,0.35)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        for (const sgn of [-1, 1]) {
          const ang = steerRad + sgn * halfDiv;
          ctx.beginPath();
          ctx.moveTo(4, xToPy(0));
          ctx.lineTo(cw, xToPy(zMax * Math.tan(ang)));
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      // Corner scientific caption
      ctx.fillStyle = isDark ? 'rgba(15,17,21,0.72)' : 'rgba(251,250,247,0.82)';
      ctx.fillRect(10, ch - 26, 338, 18);
      ctx.fillStyle = isDark ? '#A9B0BD' : '#555B68';
      ctx.font = '11px "Inter", sans-serif';
      ctx.fillText(state.view === 'instantaneous'
        ? (isDark ? '青正橙负，深色过零。' : '蓝正橙负，浅色过零。') + '场幅经压缩显示。'
        : '强度以本图峰值为 0 dB，底色为 −26 dB 及以下。', 14, ch - 13);

      ctx.restore();

      if (shouldAnimate) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [fieldGrid, frameReset, playing, isVisible, state.view, state.showRuler, state.daLambda, state.sources, state.steerDeg, state.logZ, theme]);

  const dSpacing = state.sources > 1 ? state.daLambda / state.sources : 0;
  const isSparseGrating = state.sources > 1 && dSpacing > 0.5;
  const ffDist = 2 * state.daLambda * state.daLambda;
  const hpbwEst =
    state.taper === 'uniform'
      ? 50.76 / state.daLambda
      : state.taper === 'cosine'
        ? 68.12 / state.daLambda
        : 82.54 / state.daLambda;

  return (
    <MathProse>
    <div className="sb" id="sb-S1" ref={rootRef}>
      <div className="sb-head">
        <span className="sb-id">S1</span>
        <span className="sb-title">惠更斯子波合成器</span>
        <span className="sb-sub">只加密取样，看同一口径的波前是否还在变。</span>
        <button type="button" className="ibtn sm" onClick={resetSampling}>复位到 4λ · 8 份</button>
        <button type="button" className="ibtn sm" onClick={()=>onChange({sources:64})}>只分成 64 份</button>
        <span className="sp" />
        <span className="fwd-tag">↩ 2.6 远场 2Dₐ²/λ</span>
        <span className="fwd-tag">↩ 5.5 电扫描</span>
      </div>

      {/* 4 Narrative State Buttons (Spec §6.1 A-D) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 16px',
          borderBottom: '1px solid var(--c-rule)',
          background: 'var(--c-paper)',
          flexWrap: 'wrap',
        }}
      >
        <span style={{ fontSize: 12, color: 'var(--c-ink3)' }}>独立对照</span>
        <button
          type="button"
          className={`ibtn sm${state.sources === 1 ? ' pri' : ''}`}
          onClick={() => onChange({ sources: 1, steerDeg: 0, sQuad: 0, taper: 'uniform', view: 'instantaneous' })}
        >
          A · 单子波源（圆波纹）
        </button>
        <button
          type="button"
          className={`ibtn sm${state.sources === 64 && state.daLambda === 6 && state.steerDeg === 0 && state.sQuad === 0 && state.taper === 'uniform' ? ' pri' : ''}`}
          onClick={() => onChange({ sources: 64, daLambda: 6, steerDeg: 0, sQuad: 0, taper: 'uniform', view: 'intensity' })}
        >
          B · 全部同相（光柱与 2D²/λ）
        </button>
        <button
          type="button"
          className={`ibtn sm${Math.abs(state.steerDeg - 20) < 1 ? ' pri' : ''}`}
          onClick={() => onChange({ sources: 64, daLambda: 6, steerDeg: 20, sQuad: 0, taper: 'uniform', view: 'intensity' })}
        >
          C · 线性相位偏转 20°
        </button>
        <button
          type="button"
          className={`ibtn sm${state.taper === 'cosine' && state.steerDeg === 0 ? ' pri' : ''}`}
          onClick={() => onChange({ sources: 64, daLambda: 6, steerDeg: 0, sQuad: 0, taper: 'cosine', view: 'intensity' })}
        >
          D · 余弦锥削降副瓣
        </button>
        <button
          type="button"
          className={`ibtn sm${state.sQuad <= -0.2 ? ' pri' : ''}`}
          onClick={() => onChange({ sources: 64, daLambda: 6, steerDeg: 0, sQuad: -0.25, taper: 'uniform', view: 'intensity' })}
        >
          E · 二次相位聚焦 (s=−0.25)
        </button>
      </div>

      <div className="sb-body cols-2">
        <div className="sb-main" style={{ padding: 12 }}>
          <canvas
            ref={canvasRef}
            data-testid="s1-huygens-canvas"
            style={{
              width: '100%',
              height: 360,
              borderRadius: 6,
              border: '1px solid var(--c-rule)',
            }}
          />

          {isSparseGrating && (
            <div
              style={{
                marginTop: 8,
                padding: '6px 10px',
                borderRadius: 6,
                border: '1px solid var(--c-warn)',
                color: 'var(--c-warn)',
                fontSize: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <AlertTriangle size={14} />
              子波源间距 d = {dSpacing.toFixed(2)}λ &gt; 0.5λ，加密取样并对照波前。{state.sQuad!==0 ? '含二次相位，先去掉相位弯曲再检查栅瓣。' : dSpacing*(1+Math.abs(Math.sin(state.steerDeg*Math.PI/180)))>=1 ? '按当前扫描角，阵因子的重复主峰已进入可见区。' : '仍未达到当前扫描角下的栅瓣阈值。'}
            </div>
          )}

          {/* Equivalent Surface Currents Diagram (Visual Red Line #2) */}
          <div
            style={{
              marginTop: 10,
              padding: '8px 12px',
              borderRadius: 6,
              background: 'var(--c-sunk)',
              border: '1px solid var(--c-rule)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <svg viewBox="0 0 360 44" style={{ width: 320, maxWidth: '100%', height: 38 }}>
              {/* Real current (solid triangle arrow) */}
              <line x1={12} y1={22} x2={64} y2={22} stroke="var(--c-current)" strokeWidth={2.2} />
              <polygon points="72,22 61,16 61,28" fill="var(--c-current)" />
              <text x={78} y={26} fontSize={11} fill="var(--c-ink2)" fontFamily="var(--f-ui)">真实电流 J</text>

              {/* Equivalent surface electric current Js (hollow arrow) */}
              <line x1={152} y1={22} x2={198} y2={22} stroke="var(--c-current)" strokeWidth={1.8} />
              <polygon points="208,22 197,16 197,28" fill="var(--c-panel)" stroke="var(--c-current)" strokeWidth={1.6} />
              <text x={214} y={26} fontSize={11} fill="var(--c-ink2)" fontFamily="var(--f-ui)">等效 Js</text>

              {/* Equivalent surface magnetic current Ms (double-line arrow in --c-hfield) */}
              <line x1={270} y1={19} x2={312} y2={19} stroke="var(--c-hfield)" strokeWidth={1.6} />
              <line x1={270} y1={25} x2={312} y2={25} stroke="var(--c-hfield)" strokeWidth={1.6} />
              <polyline points="306,14 318,22 306,30" fill="none" stroke="var(--c-hfield)" strokeWidth={1.8} />
              <text x={324} y={26} fontSize={11} fill="var(--c-hfield)" fontFamily="var(--f-ui)" fontWeight={600}>等效 Ms</text>
            </svg>
            <span style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
              图注：Js、Ms 均为边界<strong>等效源，非真实电流</strong>；导电屏上仅剩 Ms = −2 n × Ea。
            </span>
          </div>
        </div>

        <div className="sb-side">
          <div className="grp">
            <div className="grp-t">显示视图</div>
            <div className="row">
              <div className="seg">
                <button
                  type="button"
                  aria-pressed={state.view === 'instantaneous'}
                  onClick={() => onChange({ view: 'instantaneous' })}
                >
                  瞬时场
                </button>
                <button
                  type="button"
                  aria-pressed={state.view === 'intensity'}
                  onClick={() => onChange({ view: 'intensity' })}
                >
                  时间平均强度 (dB)
                </button>
              </div>
              {state.view === 'instantaneous' && (
                <button
                  type="button"
                  className="ibtn sq"
                  aria-label={playing ? '暂停波形动画' : '播放波形动画'}
                  onClick={() => setPlaying((p) => !p)}
                >
                  {playing ? <Pause size={13} /> : <Play size={13} />}
                </button>
              )}
            </div>
            <div className="row">
              <label className="chk">
                <input
                  type="checkbox"
                  checked={state.showRuler}
                  onChange={(e) => onChange({ showRuler: e.target.checked })}
                />
                显示 2Dₐ²/λ 与 λ/Dₐ
              </label>
              <label className="chk">
                <input
                  type="checkbox"
                  checked={state.logZ}
                  onChange={(e) => onChange({ logZ: e.target.checked })}
                />
                z 轴对数
              </label>
            </div>
          </div>

          <div className="grp">
            <div className="grp-t">口径与子波源</div>
            <div className="sl" data-tok="geom">
              <label htmlFor="s1-da">
                <i>D</i>ₐ
              </label>
              <input
                id="s1-da"
                type="range"
                min={1}
                max={12}
                step={0.5}
                value={state.daLambda}
                style={{ '--p': `${((state.daLambda - 1) / 11) * 100}%` } as React.CSSProperties}
                onChange={(e) => onChange({ daLambda: Number(e.target.value) })}
              />
              <output>{state.daLambda.toFixed(1)} λ</output>
            </div>

            <div className="row" style={{ gap: 4 }}>
              <span style={{ fontSize: 12, color: 'var(--c-ink2)', marginRight: 4 }}>子波源数</span>
              <div className="seg">
                {SOURCE_OPTIONS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={state.sources === n}
                    onClick={() => onChange({ sources: n })}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="row" style={{ gap: 4 }}>
              <span style={{ fontSize: 12, color: 'var(--c-ink2)', marginRight: 4 }}>幅度</span>
              <div className="seg">
                <button type="button" aria-pressed={state.taper === 'uniform'} onClick={() => onChange({ taper: 'uniform' })}>均匀</button>
                <button type="button" aria-pressed={state.taper === 'cosine'} onClick={() => onChange({ taper: 'cosine' })}>余弦</button>
                <button type="button" aria-pressed={state.taper === 'cos2'} onClick={() => onChange({ taper: 'cos2' })}>余弦²</button>
              </div>
            </div>
          </div>

          <div className="grp">
            <div className="grp-t">相位控制</div>
            <div className="sl" data-tok="phase">
              <label htmlFor="s1-steer">
                <i>θ</i>ₛ 偏转
              </label>
              <input
                id="s1-steer"
                type="range"
                min={-40}
                max={40}
                step={1}
                value={state.steerDeg}
                style={{ '--p': `${((state.steerDeg + 40) / 80) * 100}%` } as React.CSSProperties}
                onChange={(e) => onChange({ steerDeg: Number(e.target.value) })}
              />
              <output>{state.steerDeg > 0 ? `+${state.steerDeg}` : state.steerDeg}°</output>
            </div>

            <div className="sl" data-tok="phase">
              <label htmlFor="s1-quad">
                <i>s</i> 二次
              </label>
              <input
                id="s1-quad"
                type="range"
                min={-0.5}
                max={0.5}
                step={0.05}
                value={state.sQuad}
                style={{ '--p': `${((state.sQuad + 0.5) / 1.0) * 100}%` } as React.CSSProperties}
                onChange={(e) => onChange({ sQuad: Number(e.target.value) })}
              />
              <output>{state.sQuad.toFixed(2)} λ</output>
            </div>
          </div>

          <div className="ro-list">
            <div className="ro">
              <span className="k">按连续口径估算的远场距离</span>
              <span className="v">{ffDist.toFixed(1)}<small>λ</small></span>
            </div>
            <div className="ro">
              <span className="k">同宽连续口径的半功率宽度</span>
              <span className="v">{hpbwEst.toFixed(2)}<small>°</small></span>
              <span className="s">仅供同一幅度分布、正向同相照明时对照。二维模型中每个子波的场幅按 1/√R 衰减。</span>
            </div>
            <div className="ro">
              <span className="k">子波源间距</span>
              <span className="v">{state.sources === 1 ? '单源' : `${dSpacing.toFixed(4)} λ`}</span>
              {state.sources > 1 && state.taper==='uniform' && <span className="s">每份代表口径的 1/{state.sources}，全部权重之和保持为 1。</span>}
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
});
