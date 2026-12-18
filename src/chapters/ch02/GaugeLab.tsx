import { useState } from 'react';
import { Formula as F } from '../../components/Formula.tsx';

// At x=L, z=0, in units of E₀. χ is imaginary in this phasor convention.
// These are signed contributions along x, not separately measurable fields.
export function gaugeReading(a: number) {
  const fromVector = 1 + a;
  const fromScalar = -a;
  return { fromVector, fromScalar, sum: fromVector + fromScalar };
}

function signed(n: number) {
  return (n > 0 ? '+' : '') + n.toFixed(1).replace('-', '−');
}

export function GaugeLab() {
  const [a, setA] = useState(0);
  const { fromVector, fromScalar, sum } = gaugeReading(a);
  return <figure className="gauge-lab">
    <figcaption>换一组势，探针读数会变吗？</figcaption>
    <p>取一列沿 +z 传播的平面波，在探针处把电场的 x 分量定为 1。先选 a = −1.0，让第一项消失。猜一猜第三行会读几，再看第二行补了多少。向左的横条表示负值。</p>
    <div className="gauge-bars" aria-live="polite">
      {[
        { label: String.raw`-j\omega A'_x`, value: fromVector },
        { label: String.raw`-\partial_x\Phi'`, value: fromScalar },
        { label: String.raw`E'_x`, value: sum },
      ].map(({ label, value }) => <div className="gauge-line" key={label}>
        <F tex={label}/>
        <div aria-hidden="true"><i style={{ left: (2 + Math.min(0, value)) * 25 + '%', width: Math.abs(value) * 25 + '%' }} /></div>
        <output>{signed(value)}</output>
      </div>)}
    </div>
    <label>规范函数系数 <span>a = {signed(a)}</span>
      <input type="range" aria-label="规范函数系数 a" min={-1} max={1} step={0.1} value={a} onChange={e => setA(Number(e.target.value))}/>
    </label>
    <div className="gauge-choices">
      {[-1, 0, 1].map(v => <button key={v} className="ibtn sm" type="button" aria-pressed={a === v} onClick={() => setA(v)}>
        {v === 0 ? '复位到 a = 0' : 'a = ' + signed(v)}
      </button>)}
    </div>
    <p role="status">{a === -1 ? '此处矢量位贡献恰好为零，电场仍然存在。' : a === 0 ? '回到原来的势，电场全部来自第一项。' : '两项的改变量大小相等、方向相反。'}磁探针也不变，因为新增的梯度场旋度为零。</p>
    <details className="r2-proof">
      <summary>代入真实的势，核对三行读数</summary>
      <p>以 <F tex="E_0"/> 为单位，取 <F tex="\Phi=0"/> 和 <F tex="\mathbf A=\hat{\mathbf x}\,jE_0 e^{-jkz}/\omega"/>。在局部区域选一个便于求导的函数，令 <F tex="L"/> 为常量长度。</p>
      <F display tex="\chi=\frac{jaE_0x^2}{2\omega L},\qquad \partial_x\chi=\frac{jaE_0x}{\omega L}"/>
      <p>在 <F tex="x=L,\ z=0"/> 处，代入变换后的两个势。第一项增加 <F tex="aE_0"/>，第二项减少同样多。</p>
      <F display tex="-j\omega A'_x=(1+a)E_0,\qquad -\partial_x\Phi'=-aE_0"/>
      <p>这里改变的是势的表示。这个局部例子没有要求变换后的势仍满足原先的规范或无穷远边界条件。</p>
    </details>
  </figure>;
}
