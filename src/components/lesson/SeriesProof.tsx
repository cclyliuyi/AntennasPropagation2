import { useState } from 'react';
import { Formula } from '../Formula.tsx';
import { arrayChain } from './arrayExperiment.ts';

const names = ['复制一行', '整行转过 ψ', '两行相减'];
const powers = ['1', 'z', 'z²', 'z³', 'z⁴', 'z⁵', 'z⁶', 'z⁷', 'z⁸'];

export function SeriesProof({ psi, count, set }: {
  psi: number; count: number; set: (angle: number) => void;
}) {
  const [step, show] = useState(0);
  const shifted = step !== 0;
  const n = Math.max(2, count);
  const matched = arrayChain(psi, n).closed;
  const gap = 356 / n;
  const x = (i: number) => 78 + gap * i;

  return <details className="series-proof">
    <summary>把整排箭头转一次，为什么能省掉中间的加法？</summary>
    <p>把第一支箭头记作 1。每乘一次 z，箭头就逆时针转过 ψ，长度不变。把这 {n} 支箭头排成一行，再复制一份。{count === 1 && '这里用两支来演示。'}</p>
    <Formula display tex="z=e^{j\psi},\qquad S=1+z+\cdots+z^{N-1}" />
    <div className="story-choices" role="group" aria-label="等比数列的图解推导">
      {names.map((name, i) => <button key={name} type="button" aria-pressed={step === i} onClick={() => show(i)}>{i+1}　{name}</button>)}
    </div>
    <svg viewBox="0 0 480 143" className="series-strip" role="img"
      aria-label={names[step] + '。' + (shifted ? '中间 ' + (n-1) + ' 列上下同向等长。' : '上下两行完全一样。')}>
      {powers.slice(0,n+1).map((v,i) => <text key={i} x={x(i)} y="23" textAnchor="middle" fill="#b7d9d5" fontSize="17">{v}</text>)}
      {[0,1].map(row => {
        const offset = row && shifted ? 1 : 0;
        const color = row ? '#ffcc87' : '#88f4dd';
        return <g key={row}>
          <text x="23" y={61 + 53 * row} fill={color} fontSize="18">{offset ? 'zS' : 'S'}</text>
          <g className="series-shift" style={{ transform: 'translateX(' + gap * offset + 'px)' }}>
            {Array.from({ length: n }, (_, i) => {
              const cancel = step === 2 && i + offset > 0 && i + offset < n;
              return <g key={i} transform={'translate(' + x(i) + ' ' + (55 + row * 53) + ')'}>
                <g className="series-vector" style={{ transform: 'rotate(' + -(i + offset) * psi + 'deg)', opacity: cancel ? .25 : 1 }}>
                  <circle r="18" fill="none" stroke="#aad1cd55"/>
                  <path d="M0 0H14m-5 -4l5 4-5 4" stroke={color} fill="none" strokeWidth="2.7"/>
                </g>
                {cancel && <path d="M-10 10L10 -10" stroke={color} strokeWidth="1.6" />}
              </g>;
            })}
          </g>
        </g>;
      })}
      {shifted && powers.slice(1,n).map((v,i) => <path key={v} d={'M' + x(i+1) + ' 75v13'} stroke="#cee7e3" strokeDasharray="3 3"/>)}
    </svg>
    <p role="status">{step === 0 ? '两行箭头一模一样。下一步只转第二行，留意原来的第一支会和谁对齐。' :
      step === 1 ? '第二行每一支都转了 ' + psi + '°，同时向右挪了一格。逐列看，中间 ' + (n - 1) + ' 对箭头的方向和长度都相同。' :
      '现在做减法。每一列相同的箭头都抵消了，只剩第一行最左边的 1 和第二行最右边的 ' + powers[n] + '。'}</p>
    <Formula display tex={step === 0 ? 'S=\\sum_{n=0}^{N-1}z^n' : step === 1
      ? 'zS=z+z^2+\\cdots+z^N' : 'S-zS=1-z^N'} />
    <div className="story-choices" role="group" aria-label="检验等比求和的特殊情况">
      {[0,30,45,60].map(p => <button type="button" key={p} aria-pressed={p === psi} onClick={() => { show(2); set(p); }}>{p}°</button>)}
    </div>
    <p><b>{'N = ' + n + '，ψ = ' + psi + '°。'}</b>{psi === 0 ?
      '首尾之差为零，左边的系数 1 − z 也等于零。不能除以零。回头看原来的和，每支箭头都指向右边，合成长度就是 ' + n + '。' :
      matched ? '整整转过 ' + Math.round(n * psi / 360) + ' 圈，首尾相减为零。由于 1 − z 不为零，合成场只能是零。' :
        '从 1 到 ' + powers[n] + ' 共转过 ' + n * psi + '°，还差一个角度才能回到原方向。试试把 360° 分成 ' + n + ' 份。'}</p>
    {n === 7 && <p>七等分是 360°/7，约 51.43°。上图每次调 1°，调到 51° 时接近零，仍然留有一小段距离。把阵元数改成六，就能在整度刻度上找到第一个零点。</p>}
    <p>只要 z ≠ 1，就可以除以 1 − z。分子和分母的模都是单位圆上的弦长。弦所对的圆心角为 α 时，把弦平分就能看出它的长度是 2|sin(α/2)|。</p>
    <Formula display tex="\frac{|S|}{N}=\frac{|1-z^N|}{N|1-z|}=\left|\frac{\sin(N\psi/2)}{N\sin(\psi/2)}\right|" />
    <p>换成十六副，第一处相消只需相邻转过 22.5°。回到实验台 S3，把 N 调到 16，看看 45° 是第几个零点。</p>
  </details>;
}
