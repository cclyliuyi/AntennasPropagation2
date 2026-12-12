import { useEffect, useState } from 'react';
import { ArrowLeftRight, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  hertzRadiationResistance,
  evaluateSmallLoop,
  electricWaveImpedance,
  magneticWaveImpedance,
  cAbs,
  cArgDeg,
} from '../../kernel/radiation/index.ts';
import { HertzFieldLines } from './HertzFieldLines.tsx';
import { MathProse } from '../RichText.tsx';

interface S6DualityFlipperProps {
  externalPreset?: Record<string, unknown> | null;
}

export function S6DualityFlipper({ externalPreset }: S6DualityFlipperProps) {
  const [flipped, setFlipped] = useState(false);
  const [ellLambda, setEllLambda] = useState(0.1);
  const [aLambda, setALambda] = useState(0.05);
  const [turns, setTurns] = useState(1);
  const [linkSize, setLinkSize] = useState(true);

  useEffect(() => {
    if (!externalPreset) return;
    if (typeof externalPreset.flipped === 'boolean') setFlipped(externalPreset.flipped);
    if (typeof externalPreset.ellLambda === 'number') {
      setEllLambda(externalPreset.ellLambda);
      if (externalPreset.linkSize !== false) setALambda(externalPreset.ellLambda / 2);
    }
    if (typeof externalPreset.aLambda === 'number') setALambda(externalPreset.aLambda);
    if (typeof externalPreset.turns === 'number') setTurns(externalPreset.turns);
    if (typeof externalPreset.linkSize === 'boolean') setLinkSize(externalPreset.linkSize);
  }, [externalPreset]);

  const effectiveA = linkSize ? ellLambda / 2 : aLambda;
  const rrDip = hertzRadiationResistance(ellLambda, 'uniform');
  const rrDipTri = hertzRadiationResistance(ellLambda, 'triangular');
  const loop = evaluateSmallLoop(effectiveA, turns);
  const zwE01 = electricWaveImpedance(0.1);
  const zwM01 = magneticWaveImpedance(0.1);

  const maxBar = Math.max(20, rrDip, loop.rrOhm);

  return (
    <MathProse>
    <div className="sbx" id="sbx-S6">
      <div className="sbx-h">
        <span className="sb-id">S6</span>
        <span className="sb-t">电/磁基本振子对偶切换器 & 辐射电阻计</span>
        <span style={{ flex: 1 }} />
        <button
          type="button"
          className={`ibtn sm${flipped ? ' pri' : ''}`}
          onClick={() => setFlipped((f) => !f)}
        >
          <ArrowLeftRight size={13} />
          {flipped ? '当前主视：小环（已对偶翻转）' : '一键对偶翻转 (E↔H)'}
        </button>
      </div>

      {/* Side-by-side <HertzFieldLines> */}
      <div style={{ padding: 12, background: 'var(--c-paper)', display: 'grid', gap: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
          <div style={{ opacity: flipped ? 0.65 : 1, transition: 'opacity 0.2s' }}>
            <HertzFieldLines
              mode="electric"
              compact
              title="电基本振子（E_θ, E_r 青绿线 · H_φ 橙点阵 · 垂直极化）"
            />
          </div>
          <div style={{ opacity: flipped ? 1 : 0.78, transition: 'opacity 0.2s' }}>
            <HertzFieldLines
              mode="magnetic"
              compact
              title="磁基本振子 / 小环（H_θ, H_r 橙线 · E_φ 青绿点阵 · 水平极化）"
            />
          </div>
        </div>

        {/* Duality mapping summary bar */}
        <div
          style={{
            padding: '8px 12px',
            borderRadius: 6,
            background: 'var(--c-sunk)',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 8,
            fontSize: 12,
          }}
        >
          <span>
            <strong>对偶验证 P5：</strong>E → H，H → −E，η → 1/η，Iℓ → jωμNIS（数值相对误差 &lt; 10⁻¹²）
          </span>
          <span className="num" style={{ color: 'var(--c-ink2)' }}>
            kr=0.1：电振子 {zwE01.magOhm.toFixed(0)} Ω ({zwE01.phaseDeg.toFixed(0)}°) vs 小环 {zwM01.magOhm.toFixed(1)} Ω (+{zwM01.phaseDeg.toFixed(0)}°)
          </span>
        </div>
      </div>

      {/* Controls & Dual R_r Meters */}
      <div className="sbx-c" style={{ display: 'grid', gap: 12 }}>
        <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
          <label className="chk" style={{ fontSize: 12.5 }}>
            <input
              type="checkbox"
              checked={linkSize}
              onChange={(e) => {
                setLinkSize(e.target.checked);
                if (e.target.checked) setALambda(ellLambda / 2);
              }}
            />
            尺寸联动：令小环直径 2a = 振子长度 ℓ（同尺寸公平对决）
          </label>
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="ibtn sm" onClick={() => { setLinkSize(true); setEllLambda(0.1); setALambda(0.05); setTurns(1); }}>
              黄金对比 0.1λ · N=1
            </button>
            <button type="button" className="ibtn sm" onClick={() => { setLinkSize(true); setEllLambda(0.1); setALambda(0.05); setTurns(3); }}>
              绕 3 匝反超 (17.29 Ω)
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          <label className="sl" data-tok="geom">
            <span className="lb">
              <span>电振子长度 ℓ / λ</span>
              <b className="num">{ellLambda.toFixed(3)} λ</b>
            </span>
            <input
              type="range"
              min={0.005}
              max={0.1}
              step={0.001}
              value={ellLambda}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                setEllLambda(v);
                if (linkSize) setALambda(v / 2);
              }}
            />
          </label>

          <label className="sl" data-tok="hfield">
            <span className="lb">
              <span>小环半径 a / λ（直径 2a = {(2 * effectiveA).toFixed(3)}λ）</span>
              <b className="num">{effectiveA.toFixed(3)} λ</b>
            </span>
            <input
              type="range"
              min={0.005}
              max={0.05}
              step={0.001}
              disabled={linkSize}
              value={effectiveA}
              onChange={(e) => setALambda(parseFloat(e.target.value))}
            />
          </label>

          <label className="sl" data-tok="current">
            <span className="lb">
              <span>小环绕线匝数 N（R_r ∝ N²）</span>
              <b className="num">{turns} 匝</b>
            </span>
            <input type="range" min={1} max={20} step={1} value={turns} onChange={(e) => setTurns(parseInt(e.target.value, 10))} />
          </label>
        </div>

        {/* Dual R_r Meters */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
          <div style={{ padding: '10px 12px', borderRadius: 6, border: '1px solid var(--c-rule)', background: 'var(--c-panel)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
              <strong style={{ color: 'var(--c-efield)' }}>电基本振子 R_r ∝ (ℓ/λ)²</strong>
              <span className="num" style={{ fontSize: 16, fontWeight: 700, color: 'var(--c-efield)' }}>
                {rrDip.toFixed(3)} Ω
              </span>
            </div>
            <div style={{ height: 8, background: 'var(--c-sunk)', borderRadius: 4, margin: '6px 0', overflow: 'hidden' }}>
              <div style={{ width: `${Math.min(100, (rrDip / maxBar) * 100)}%`, height: '100%', background: 'var(--c-efield)' }} />
            </div>
            <div className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
              真实三角电流短振子（1/4）：{rrDipTri.toFixed(3)} Ω
            </div>
          </div>

          <div style={{ padding: '10px 12px', borderRadius: 6, border: `1px solid ${loop.approxValid ? 'var(--c-rule)' : 'var(--c-warn)'}`, background: 'var(--c-panel)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
              <strong style={{ color: 'var(--c-hfield)' }}>小电流环 R_r ∝ (a/λ)⁴ N²</strong>
              <span className="num" style={{ fontSize: 16, fontWeight: 700, color: 'var(--c-hfield)' }}>
                {loop.rrOhm.toFixed(3)} Ω
              </span>
            </div>
            <div style={{ height: 8, background: 'var(--c-sunk)', borderRadius: 4, margin: '6px 0', overflow: 'hidden' }}>
              <div style={{ width: `${Math.min(100, (loop.rrOhm / maxBar) * 100)}%`, height: '100%', background: 'var(--c-hfield)' }} />
            </div>
            <div style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 4, color: loop.approxValid ? 'var(--c-ok)' : 'var(--c-warn)' }}>
              {loop.approxValid ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
              <span className="num">
                周长 C = 2πa = {loop.circumferenceLambda.toFixed(3)}λ{' '}
                {loop.approxValid ? '（< 0.1λ，A6 恒流假设有效）' : '（> 0.1λ，A6 近似开始失效：环上电流不再均匀！）'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
