import { useEffect, useState } from 'react';
import { ArrowLeftRight, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  hertzRadiationResistance,
  electricWaveImpedance,
  magneticWaveImpedance,
} from '../../kernel/radiation/index.ts';
import { HertzFieldLines } from './HertzFieldLines.tsx';
import { MathProse } from '../RichText.tsx';
import { compareLoop, maxLoopRadius } from './loopComparison.ts';

interface S6DualityFlipperProps {
  externalPreset?: Record<string, unknown> | null;
}

export function S6DualityFlipper({ externalPreset }: S6DualityFlipperProps) {
  const [flipped, setFlipped] = useState(false);
  const [ellLambda, setEllLambda] = useState(0.02);
  const [aLambda, setALambda] = useState(0.01);
  const [turns, setTurns] = useState(1);
  const [current, setCurrent] = useState(1);
  const [linkSize, setLinkSize] = useState(true);

  useEffect(() => {
    if (!externalPreset) return;
    setCurrent(1);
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
  const loop = compareLoop(effectiveA, turns, current);
  const initialResistance = compareLoop(.01, 1).rrOhm;
  const radiusText = effectiveA === maxLoopRadius ? '0.1λ/(2π)' : Number(effectiveA.toFixed(5)) + 'λ';
  const zwE01 = electricWaveImpedance(0.1);
  const zwM01 = magneticWaveImpedance(0.1);

  const resetLoop = () => {
    setEllLambda(.02); setALambda(.01); setLinkSize(true); setTurns(1); setFlipped(false); setCurrent(1);
  };
  const maxBar = Math.max(0.01, rrDip, loop.rrOhm);

  return (
    <MathProse>
    <div className="sbx" id="sbx-S6">
      <div className="sbx-h">
        <span className="sb-id">S6</span>
        <span className="sb-t">电流元与小环的场和辐射电阻</span>
        <span style={{ flex: 1 }} />
        <button
          type="button"
          className={`ibtn sm${flipped ? ' pri' : ''}`}
          onClick={() => setFlipped((f) => !f)}
        >
          <ArrowLeftRight size={13} />
          {flipped ? '突出电流元' : '突出小环'}
        </button>
      </div>

      <div className="r2-presets" data-no-math="true">
        <button type="button" className="ibtn sm" onClick={resetLoop}>复位到单匝</button>
        <button type="button" className="ibtn sm" onClick={() => setTurns(1)}>同尺寸单匝</button>
        <button type="button" className="ibtn sm" onClick={() => setTurns(3)}>同尺寸三匝</button>
        <span>半径 {radiusText} · {turns} 匝 · {loop.approxValid ? '辐射电阻' : '小环公式外推'} {loop.rrOhm < .1 ? (loop.rrOhm * 1000).toPrecision(4) + ' mΩ' : loop.rrOhm.toFixed(3) + ' Ω'}</span>
          <span>以同半径、峰值 1 A 的单匝为参照{loop.approxValid ? '' : '（仅作公式外推）'}　磁矩 {+loop.momentRatio.toFixed(3)} 倍 · 辐射电阻 {+loop.resistanceRatio.toFixed(3)} 倍</span>
        </div>
        <div className="r2-presets" data-no-math="true" role="group" aria-label="保持匝数不变，改变每匝电流">
          <span>每匝电流峰值</span>
          {[1, .5, 1/3].map((amps, i) => <button type="button" key={amps} className="ibtn sm" aria-pressed={current === amps}
            onClick={() => setCurrent(amps)}>{['1 A', '1/2 A', '1/3 A'][i]}</button>)}
          <span>{loop.approxValid ? '辐射功率' : '功率外推值'} {Number((loop.radiatedW * 1000).toPrecision(4))} mW　为参照的 {+loop.powerRatio.toFixed(3)} 倍</span>
      </div>
      {/* Side-by-side <HertzFieldLines> */}
      <div style={{ padding: 12, background: 'var(--c-paper)', display: 'grid', gap: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 12 }}>
          <div style={{ opacity: flipped ? 0.65 : 1, transition: 'opacity 0.2s' }}>
            <HertzFieldLines
              id="sbx-S6-electric" mode="electric"
              compact
              title="电流元 · 电场线与磁场点阵"
            />
          </div>
          <div style={{ opacity: flipped ? 1 : 0.78, transition: 'opacity 0.2s' }}>
            <HertzFieldLines
              id="sbx-S6-magnetic" mode="magnetic"
              compact
              title="小环 · 磁场线与电场点阵"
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
            <strong>对偶关系　</strong>上图只比较场的方向与分布。尺寸与匝数改变下方的辐射电阻。由辅助电流元求小环的场时，Eₘ = −ηHₑ，Hₘ = Eₑ/η，等效磁流矩为 jωμNIS。
          </span>
          <span className="num" style={{ color: 'var(--c-ink2)' }}>
            kr=0.1：电振子 {zwE01.magOhm.toFixed(0)} Ω ({zwE01.phaseDeg.toFixed(0)}°) vs 小环 {zwM01.magOhm.toFixed(1)} Ω (+{zwM01.phaseDeg.toFixed(0)}°)
          </span>
        </div>
      </div>

      {/* Controls & Dual R_r Meters */}
      <div className="sbx-c" style={{ display: 'grid', gap: 12 }}>
        <div className="row" style={{ justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <label className="chk" style={{ fontSize: 12.5 }}>
            <input
              type="checkbox"
              checked={linkSize}
              onChange={(e) => {
                setLinkSize(e.target.checked);
                if (e.target.checked) setALambda(ellLambda / 2);
              }}
            />
            尺寸联动：令小环直径 2a = 振子长度 ℓ（保持几何尺寸相同）
          </label>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="ibtn sm" onClick={() => { setLinkSize(true); setEllLambda(0.1); setALambda(0.05); setTurns(1); }}>
              超出小环近似 · 直径 0.1λ 单匝
            </button>
            <button type="button" className="ibtn sm" onClick={() => { setLinkSize(true); setEllLambda(0.1); setALambda(0.05); setTurns(3); }}>
              对照外推值 · 直径 0.1λ 三匝
            </button>
            <button type="button" className="ibtn sm" onClick={() => { setLinkSize(false); setALambda(maxLoopRadius); }}>
              解除联动 · 每匝周长 0.1λ
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          <label className="sl" data-tok="geom">
            <span className="lb">
              <span>电振子长度 ℓ</span>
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
              <span>小环半径 a（直径 2a = {(2 * effectiveA).toFixed(5)}λ）</span>
              <b className="num">{radiusText}</b>
            </span>
            <input
              type="range"
              min={0.0025}
              max={0.05}
              step="any"
              disabled={linkSize}
              aria-valuetext={radiusText}
              value={effectiveA}
              onChange={(e) => setALambda(parseFloat(e.target.value))}
            />
          </label>

          <label className="sl" data-tok="current">
            <span className="lb">
              <span>小环绕线匝数 N（R_r ∝ N²）</span>
              <b className="num">{turns} 匝</b>
            </span>
            <input type="range" min={1} max={24} step={1} value={turns} onChange={(e) => setTurns(parseInt(e.target.value, 10))} />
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
                {loop.rrOhm < 0.1 ? (loop.rrOhm * 1000).toPrecision(4) + ' mΩ' : loop.rrOhm.toFixed(3) + ' Ω'}
              </span>
            </div>
            <div style={{ height: 8, background: 'var(--c-sunk)', borderRadius: 4, margin: '6px 0', overflow: 'hidden' }}>
              <div style={{ width: `${Math.min(100, (loop.rrOhm / maxBar) * 100)}%`, height: '100%', background: 'var(--c-hfield)' }} />
            </div>
            {effectiveA !== .01 && <div className="num" style={{ fontSize: 11, color: 'var(--c-ink3)' }}>
              {loop.approxValid ? '辐射电阻' : '外推电阻'}为复位值（半径 0.01λ 单匝）的 {(loop.rrOhm / initialResistance).toPrecision(3)} 倍
            </div>}
            <div style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 4, color: loop.approxValid ? 'var(--c-ok)' : 'var(--c-warn)' }}>
              {loop.approxValid ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
              <span className="num">
                每匝周长 C = 2πa ≈ {loop.circumferenceLambda.toFixed(5)}λ{' '}
                {loop.approxValid ? '（≤ 0.1λ，满足 A6 的尺寸条件）' : '（超出 A6 的小环范围，读数是公式外推值）'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
      </MathProse>
  );
}
