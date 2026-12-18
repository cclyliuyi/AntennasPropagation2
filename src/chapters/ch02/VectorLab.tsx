import { useEffect, useState } from 'react';
import { ArrowLeftRight, Pause, Play } from 'lucide-react';
import { Formula } from '../../components/Formula.tsx';

type Vector = [number, number, number];
type Field = 'turn' | 'spread' | 'both' | 'potential';
type Axis = 0 | 1 | 2;
type Measure = 'curl' | 'div';

// Each row is the gradient of one component. Coordinates are offsets from P.
const fields: Record<Field, { name: string; tex: string; gradient: [Vector, Vector, Vector] }> = {
  turn: { name: '绕转', tex: '(-y,x,0)', gradient: [[0,-1,0], [1,0,0], [0,0,0]] },
  spread: { name: '向外发散', tex: '(x,y,0)', gradient: [[1,0,0], [0,1,0], [0,0,0]] },
  both: { name: '两者兼有', tex: '(x-y,x+y,0)', gradient: [[1,-1,0], [1,1,0], [0,0,0]] },
  potential: { name: '矢量磁位', tex: '(0,0,3-x)', gradient: [[0,0,0], [0,0,0], [-1,0,0]] },
};
const axes: Axis[] = [2, 0, 1];
const names = ['x', 'y', 'z'];
// The rightward axis crossed with the upward axis always points out of the page.
const planes: [Axis, Axis][] = [[1, 2], [2, 0], [0, 1]];
const ink = 'var(--c-pine)';
const copper = 'var(--c-copper)';
const paper = 'var(--c-sheet)';
const unit = 54;
const x0 = 168;
const y0 = 149;
const num = (n: number, digits = 2) => (Math.abs(n) < 1e-9 ? 0 : n).toFixed(digits).replace('-', '−');

export function measureField(field: Field, sign: number, normal: Axis, radius: number) {
  const { gradient: g } = fields[field];
  const [u, v] = planes[normal];
  function project(a: number, b: number) {
    const component = (i: Axis) => sign * (
      g[i][u] * a + g[i][v] * b + (field === 'potential' && i === 2 ? 3 : 0)
    );
    return [component(u), component(v)] as const;
  }
  const curl = planes.map(([i, j]) => sign * (g[j][i] - g[i][j]));
  const div = sign * (g[0][0] + g[1][1] + g[2][2]);
  const area = Math.PI * radius ** 2;
  const volume = area * 2 * radius;
  return { project, curl, div, area, volume, circulation: area * curl[normal], flux: volume * div };
}

function Arrow({ x, y, dx, dy, color, weight = 1.6 }: {
  x: number; y: number; dx: number; dy: number; color: string; weight?: number;
}) {
  const length = Math.hypot(dx, dy);
  if (length < .01) return <circle cx={x} cy={y} r={weight} fill={color} />;
  const head = Math.min(length * .62, 3 + 1.4 * weight);
  return (
    <g transform={'translate(' + x + ' ' + y + ') rotate(' + Math.atan2(-dy, dx) * 180 / Math.PI + ')'}>
      <path d={'M0 0H' + (length - head * .56)} stroke={color} strokeWidth={weight} strokeLinecap="round" />
      <path d={'M' + length + ' 0l-' + head + ' ' + head * .55 + 'v-' + head * 1.1 + 'Z'} fill={color} />
    </g>
  );
}

function FieldPlot({ model, normal, radius, angle, measure }: {
  model: ReturnType<typeof measureField>; normal: Axis; radius: number; angle: number; measure: Measure;
}) {
  const [u, v] = planes[normal];
  const R = radius * unit;
  const a = angle * Math.PI / 180;
  const c = Math.cos(a), s = Math.sin(a);
  const [fa, fb] = model.project(radius * c, radius * s);
  const [da, db] = measure === 'curl' ? [-s, c] : [c, s];
  const component = fa * da + fb * db;
  const px = x0 + R * c, py = y0 - R * s;
  return (
    <div className="vl-plot">
      <svg viewBox="0 0 336 298" role="img"
        aria-label={names[u] + names[v] + ' 平面上的场分量。测量点角度 ' + angle + ' 度，所测投影 ' + num(component)}>
        <g opacity=".38">
          {Array.from({ length: 81 }, (_, i) => {
            const x = (i % 9 - 4) * .54, y = (Math.floor(i / 9) - 4) * .48;
            const [dx, dy] = model.project(x, y);
            return <Arrow key={i} x={x0 + unit * x} y={y0 - unit * y}
              dx={dx * 6.4} dy={dy * 6.4} color={ink} weight={1.35} />;
          })}
        </g>
        <circle cx={x0} cy={y0} r={R} stroke={copper} strokeWidth={1.5} fill={copper} fillOpacity=".055" />
        {Array.from({ length: 8 }, (_, i) => {
          const t = i * Math.PI / 4;
          const x = Math.cos(t), y = Math.sin(t);
          const [dx, dy] = measure === 'curl' ? [-y, x] : [x, y];
          return <Arrow key={i} x={x0 + R * x - 4 * dx} y={y0 - R * y + 4 * dy}
            dx={dx * 12} dy={dy * 12} color={copper} weight={1.95} />;
        })}
        <path d={'M168 149L' + px + ' ' + py} stroke={ink} opacity=".52" strokeDasharray="3 4" />
        <circle cx={x0} cy={y0} r="10" fill={paper} stroke={ink} />
        <text x={x0} y={y0 + 5} textAnchor="middle" fill={ink}>P</text>
        <g transform="translate(23 267)">
          <Arrow x={0} y={0} dx={25} dy={0} color={ink} />
          <Arrow x={0} y={0} dx={0} dy={25} color={ink} />
          <text x="34" y="5" fill={ink}>{names[u]}</text>
          <text x="-4" y="-30" fill={ink}>{names[v]}</text>
        </g>
        <text x="315" y="24" textAnchor="end" fill={ink}>{'⊙ +' + names[normal]}</text>
        <g transform={'translate(' + px + ' ' + py + ')'}>
          <circle r="14" fill={paper} fillOpacity=".9" />
          <path d={'M' + (-da * 23) + ' ' + db * 23 + 'L' + da * 23 + ' ' + (-db * 23)}
            stroke={copper} strokeWidth="1.4" strokeDasharray="3 3" />
          <Arrow x={0} y={0} dx={fa * 12} dy={fb * 12} color={ink} weight={3.3} />
          <path d={'M' + fa * 12 + ' ' + (-fb * 12) + 'L' + component * da * 12 + ' ' + (-component * db * 12)}
            stroke={ink} strokeDasharray="2 3" opacity=".65" />
          <Arrow x={0} y={0} dx={component * da * 12} dy={component * db * 12} color={copper} weight={2.3} />
          <circle r="4.5" fill={paper} stroke={copper} strokeWidth="2.4" />
        </g>
      </svg>
      <div className="vl-sample">
        <span>环上 {angle}°</span>
        <span>{measure === 'curl' ? '沿切线的分量' : '沿外法线的分量'} <b>{num(component)}</b></span>
      </div>
    </div>
  );
}

export function VectorLab() {
  const [field, setField] = useState<Field>('turn');
  const [sign, setSign] = useState(1);
  const [axis, setAxis] = useState<Axis>(2);
  const [measure, setMeasure] = useState<Measure>('curl');
  const [radius, setRadius] = useState(1.4);
  const [angle, setAngle] = useState(45);
  const [start, setStart] = useState<number | null>(null);
  const curlMode = measure === 'curl';
  const magnetic = field === 'potential';
  // In flux view the cylinder always encloses an in-plane field, with no flux through its caps.
  const mainAxis = magnetic ? 1 : 2;
  const normal = curlMode ? axis : mainAxis;
  const model = measureField(field, sign, normal, radius);
  const component = model.curl[normal];
  const symbol = magnetic ? '\\mathbf A' : '\\mathbf F';

  useEffect(() => {
    if (start === null) return;
    const t0 = performance.now();
    const timer = window.setInterval(() => {
      const advance = Math.min(360, Math.floor((performance.now() - t0) / 20));
      setAngle((start + advance) % 360);
      if (advance >= 360) setStart(null);
    }, 40);
    return () => window.clearInterval(timer);
  }, [start]);

  function choose(next: Field) {
    setField(next);
    if (next === 'potential') setMeasure('curl');
    setAxis(next === 'potential' ? 1 : 2);
    setSign(1);
    setAngle(next === 'potential' ? 90 : 45);
    setStart(null);
  }

  return (
    <figure className="vector-lab" data-no-math="true">
      <figcaption>
        <strong>同一组箭头，怎样分别量出旋度和散度？</strong>
        <Formula tex={symbol + '=' + (sign < 0 ? '-' : '') + fields[field].tex} annotateSymbols={false} />
      </figcaption>
      <div className="vl-row" role="group" aria-label="选择矢量场">
        {(Object.keys(fields) as Field[]).map(key => (
          <button type="button" key={key} aria-pressed={field === key} onClick={() => choose(key)}>
            {key === 'spread' && sign < 0 && field === key ? '向内汇聚' : fields[key].name}
          </button>
        ))}
        <button type="button" onClick={() => setSign(-sign)}><ArrowLeftRight size={15} />反转场方向</button>
      </div>
      <div className="vl-grid">
        <div>
          <FieldPlot model={model} normal={normal} radius={radius} angle={angle} measure={measure} />
          <div className="vl-play">
            <button type="button" onClick={() => setStart(start === null ? angle : null)}>
              {start === null ? <Play size={14} /> : <Pause size={14} />}{start === null ? '沿环走一圈' : '暂停'}
            </button>
            <input aria-label="沿环选择测量点" aria-valuetext={angle + ' 度'} type="range"
              min="0" max="360" step="1" value={angle} onChange={e => { setStart(null); setAngle(+e.target.value); }} />
          </div>
          <small>图中只画场在当前平面内的投影。圆点处的箭头已放大，橙色小箭头标出测量的正方向。</small>
        </div>
        <div className="vl-console">
          <div className="vl-row" role="group" aria-label="选择测量方法">
            <button type="button" aria-pressed={curlMode} onClick={() => setMeasure('curl')}>沿环量旋度</button>
            <button type="button" aria-pressed={!curlMode} onClick={() => setMeasure('div')}>穿面量散度</button>
          </div>
          {curlMode ? (
            <div className="vl-row vl-plane" role="group" aria-label="选择测量环所在平面">
              {axes.map(n => {
                const [u, v] = planes[n];
                return <button type="button" key={n} aria-pressed={axis === n} onClick={() => setAxis(n)}>
                  {names[u]}{names[v]} 面
                </button>;
              })}
            </div>
          ) : (
            <p>把圆沿垂直纸面的方向拉成一个高为 2r 的小圆柱。本例中场与底面平行，两个底面的通量都为零，只需计算侧面。</p>
          )}
          <label className="vl-radius">
            <span>测量半径 r <b>{num(radius, 1)}</b></span>
            <input type="range" min=".4" max="1.8" step=".1" value={radius} onChange={e => setRadius(+e.target.value)} />
          </label>
          <div className="vl-meter">
            <span>{curlMode ? '环量' : '净通量'} <b>{num(curlMode ? model.circulation : model.flux)}</b></span>
            <span>÷ {curlMode ? '圆面积' : '圆柱体积'} <b>{num(curlMode ? model.area : model.volume)}</b></span>
            <span>= {curlMode ? '旋度的 ' + names[normal] + ' 分量' : '散度'} <b>{num(curlMode ? component : model.div)}</b></span>
          </div>
          {curlMode ? (
            <p>右手四指沿橙色箭头逆时针绕行，拇指指向纸外的 +{names[normal]} 方向。把切向分量沿环积分，得到环量。
              {component === 0
                ? '沿环一周，切向分量的积分为零。换一个平面，再看旋度的其他分量。'
                : component > 0 ? '环量为正，这个分量朝纸外 ⊙。' : '环量为负，这个分量朝纸内 ⊗。'}
            </p>
          ) : (
            <p>橙色箭头指向圆柱外侧。把向外穿过侧面的通量算作正，向内算作负，合计后除以体积。
              {model.div === 0 ? '这里净通量为零。' : model.div > 0 ? '这里流出的比流入的多。' : '这里流入的比流出的多。'}
            </p>
          )}
          <div className="vl-result" role="status">
            <span>旋度 <b>({model.curl.map(value => num(value, 0)).join(', ')})</b></span>
            <span>散度 <b>{num(model.div, 0)}</b></span>
          </div>
        </div>
      </div>
      <p className="vl-note">
        {magnetic ? (
          <>
            <strong>平行的箭头也可以有旋度。</strong>取电流元轴线外一点 P，以径向向外为 +x 方向。
            {!curlMode ? '散度为零。再选“沿环量旋度”，看平行箭头能否产生磁场。' : normal !== 1 ? '这个面的环量为零。切到 zx 面再判断。' : null}磁位的 z 分量随 x {sign === 1 ? '减小' : '增大'}，环的上、下两侧对环量的贡献无法抵消。
            此处 <Formula tex="B_\varphi=-\partial A_z/\partial \rho" />，
            旋度给出磁感应强度 B，指向 {sign === 1 ? '+y' : '−y'}，也就是绕轴的{sign === 1 ? '正' : '负'}环向。再除以磁导率 μ，才是磁场强度 H。
          </>
        ) : (
          <>
            <strong>只量一个平面，得到的是旋度的一个分量。</strong>
            {field === 'turn' ? '切到“穿面量散度”，箭头贴着圆周，穿出侧面的通量是多少？'
              : field === 'spread' ? '箭头穿过圆周，却没有沿圆周的分量。反转箭头，观察哪个读数变号。'
              : '箭头既有沿圆周的分量，又有穿过侧面的分量。切换测量方法，分别看它们的贡献。'}
          </>
        )}
      </p>
      <details>
        <summary>为什么环量除以面积，净通量除以体积？</summary>
        <p>试把半径从 1.4 缩到 0.7。这里环量随面积缩为四分之一，净通量随体积缩为八分之一。除以面积或体积，就能消除测量范围大小的影响。</p>
        <p>对一般的光滑场，还要把小圆或小圆柱缩向 P。单位面积上的环量给出旋度在所选法线上的投影，单位体积的净通量给出散度。</p>
        <Formula display tex="\hat{\mathbf n}\cdot(\nabla\times\mathbf F)=\lim_{S\to0}\frac{1}{S}\oint_{\partial S}\mathbf F\cdot d\boldsymbol\ell" />
        <Formula display tex="\nabla\cdot\mathbf F=\lim_{V\to0}\frac{1}{V}\oiint_{\partial V}\mathbf F\cdot d\mathbf S" />
        <p>例如，xy 面上的环量除以面积，得到 <Formula tex="\partial F_y/\partial x-\partial F_x/\partial y" />。
          散度则是 <Formula tex="\partial F_x/\partial x+\partial F_y/\partial y+\partial F_z/\partial z" />。
          这里采用归一化坐标，各分量至多随坐标一次变化，导数处处相同，所以改变半径时，比值保持不变。磁位例子只描述某一时刻 P 附近的一阶变化。</p>
      </details>
    </figure>
  );
}
