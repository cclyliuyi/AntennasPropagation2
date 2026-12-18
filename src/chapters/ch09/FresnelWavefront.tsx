import { useId, useState, type PointerEvent } from 'react';
import { RotateCcw } from 'lucide-react';
import { C0 } from '../../kernel/constants.ts';
import { earthBulgeM, fresnelRadiusExactM, knifeEdgeLossDb, nuFromFreqKm } from '../../kernel/propGround/index.ts';

const halfM = 20_000, freqHz = 6e9, wavelengthM = C0 / freqHz;
const firstM = fresnelRadiusExactM(1, wavelengthM, halfM, halfM);
const secondM = fresnelRadiusExactM(2, wavelengthM, halfM, halfM);
const bulgeM = earthBulgeM(20, 20, 4 / 3);
type Tower = 0 | 45 | 57;

/** A point on the transverse plane at midspan. 0 means the ridge has been removed. */
export function wavefrontSample(offsetM: number, tower: Tower) {
  // Rationalise the small difference of two 20 km distances before displaying it in mm.
  const extraM = 2 * offsetM ** 2 / (Math.hypot(halfM, offsetM) + halfM);
  const lagDeg = 360 * extraM / wavelengthM;
  const clearanceM = tower ? tower - bulgeM - 20 : Infinity;
  const blocked = offsetM > clearanceM;
  // This is the field of the entire open half-plane, independent of where we sample it.
  const powerDb = tower ? -knifeEdgeLossDb(nuFromFreqKm(-clearanceM, 20, 20, freqHz)) : 0;
  return { offsetM, extraM, lagDeg, clearanceM, blocked, powerDb };
}

type Sample = ReturnType<typeof wavefrontSample>;
const blue = 'var(--fw-blue)', orange = 'var(--fw-orange)', ink = 'var(--fw-ink)';
const muted = 'var(--fw-muted)', paper = 'var(--fw-paper)';
const centreY = 116, scale = 80 / firstM;
const stops = [[0, '轴心'], [firstM / 2, '半径一半'], [firstM, '第一区边缘'], [secondM, '第二区边缘']] as const;

function Profile({ point, onMove }: { point: Sample; onMove: (metres: number) => void }) {
  const { offsetM, blocked, clearanceM } = point;
  const y = centreY + scale * offsetM;
  const crestY = centreY + scale * clearanceM;
  function move(event: PointerEvent<SVGRectElement>) {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const pos = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const metres = (pos.y - centreY) / scale;
    // Make the three geometric landmarks easy to reach with a finger.
    const snap = stops.find(([r]) => Math.abs(r - metres) * scale < 4);
    onMove(snap ? snap[0] : Math.max(0, Math.min(secondM, metres)));
  }
  return <svg className="fw9-profile" viewBox="0 0 460 245" role="img"
    aria-label={`中点下方 ${offsetM.toFixed(2)} 米处的取样点 P${blocked ? '已被山脊遮挡' : '未被遮挡'}`}>
    <g fill="none" stroke={blue}>
      <ellipse cx="230" cy={centreY} rx="195" ry={scale * secondM} strokeDasharray="5 5" opacity=".38" />
      <ellipse cx="230" cy={centreY} rx="195" ry="80" fill={blue} fillOpacity=".065" strokeWidth="1.8" />
    </g>
    <g fill={muted} textAnchor="middle">
      <text x="47" y="28">发射</text>
      <text x="413" y="28">接收</text>
      <text x="230" y="72" fill={blue}>第一菲涅耳区</text>
      <text x="126" y="106" fill={blue}>视线</text>
    </g>
    <g stroke={muted} strokeWidth="1.6" fill="none">
      {[35, 425].map(x => <g key={x} transform={`translate(${x} ${centreY})`}>
        <path d="M-22 113H22M-15 113L0 0L15 113M-15 113L10 76L-5 40H5L-10 76L15 113M-10 76H10"/>
        <path d="M-8 15H8M-11 23H11" />
      </g>)}
    </g>
    {Number.isFinite(crestY) && <g>
      <path fill="var(--fw-ridge)" stroke="var(--fw-ridge-line)" strokeWidth="1.4"
        d={`M68 237L114 217L138 219L189 ${crestY + 21}L230 ${crestY}L266 ${crestY + 24}L291 ${crestY + 29}L334 215L387 237`} />
      <path stroke="var(--fw-ridge-line)" opacity=".65" fill="none"
        d={`M141 237L210 ${crestY+28}L230 ${crestY}L254 ${crestY+35}L276 ${crestY+40}L315 237`} />
    </g>}
    <path d="M35 116H425" stroke={blue} strokeWidth="3" />
    <circle cx="230" cy="116" r="4" stroke={paper} strokeWidth="1.5" fill={blue} />
    <path d="M230 116V229" stroke={ink} opacity=".55" strokeDasharray="3 4"/>
    <path d="M221 196H239M221 229H239" stroke={blue} strokeWidth="2"/>
    <path d={`M35 116L230 ${y}L425 116`} fill="none" stroke={orange}
      strokeDasharray={blocked ? '3 6' : '9 4'} strokeWidth="2.6" opacity={blocked ? .58 : 1} />
    {[35, 425].map(x => <circle key={x} cx={x} cy={centreY} r="6" fill={blue} stroke={paper} strokeWidth="2" />)}
    <g transform={`translate(230 ${y})`}>
      <circle r="14" fill={orange} opacity=".16"/>
      <circle r="8" fill={blocked ? paper : orange} stroke={blocked ? orange : paper} strokeWidth="2.5"/>
      {blocked && <path d="M-4 -4L4 4M-4 4L4 -4" stroke={orange} strokeWidth="2.4"/>}
      <text x="17" y="6" fill={orange} fontWeight="700" stroke={paper} strokeWidth="4" paintOrder="stroke">P</text>
    </g>
    <rect className="fw9-grip" x="190" y="96" width="80" height="149" fill="transparent"
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
      onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e); }} />
  </svg>;
}

function SectionView({ point }: { point: Sample }) {
  const clip = useId();
  const { clearanceM, blocked, offsetM } = point;
  const y = 60 + 39 * offsetM / firstM;
  return <svg className="fw9-section" viewBox="0 0 120 120" role="img"
    aria-label={`从接收端看中点圆截面，取样点 P ${blocked ? '被挡住' : '可见'}`}>
    <defs><clipPath id={clip}><circle cx="60" cy="60" r="55.15"/></clipPath></defs>
    <circle cx="60" cy="60" r="55.15" fill="none" stroke={blue} opacity=".55" strokeDasharray="4 3"/>
    <circle cx="60" cy="60" r="39" fill={blue} fillOpacity=".08"/>
    {Number.isFinite(clearanceM) && <g clipPath={`url(#${clip})`}>
      <rect x="0" y={60 + 39 * clearanceM / firstM} width="120" height="60"
        fill="var(--fw-ridge)" stroke="var(--fw-ridge-line)" />
    </g>}
    <circle cx="60" cy="60" r="39" fill="none" stroke={blue} strokeWidth="1.8"/>
    <circle cx="60" cy="60" r="3" fill={blue}/>
    <path d="M60 60V115" stroke={muted} strokeDasharray="3 3"/>
    <circle cx="60" cy={y} r="4.4" stroke={orange} strokeWidth="1.7" fill={blocked ? paper : orange}/>
    {blocked && <path d={`M58 ${y - 2}l4 4m-4 0l4 -4`} stroke={orange} strokeWidth="1.4"/>}
  </svg>;
}

function Clock({ point }: { point: Sample }) {
  const { lagDeg, blocked } = point;
  return <svg className="fw9-clock" viewBox="0 0 148 148" role="img"
    aria-label={`橙色指针相对轴心顺时针转过 ${lagDeg.toFixed(1)} 度`}>
    <g transform="translate(74 74)">
      <circle r="63" stroke={muted} strokeOpacity=".3" fill="none"/>
      {Array.from({ length: 24 }, (_, i) => <path key={i} d={i % 6 ? 'M60 0H63' : 'M55 0H63'}
        stroke={muted} strokeWidth="1.5" transform={`rotate(${i * 15})`} />)}
      <circle r="47" pathLength="360" stroke={orange} strokeWidth="3" opacity=".5"
        strokeDasharray={`${Math.min(360, lagDeg)} 360`} fill="none" />
      <path d="M0 0H51M43 -6L51 0L43 6" stroke={blue} strokeWidth="5" fill="none" strokeLinejoin="round" />
      <g transform={`rotate(${lagDeg})`} fill={orange}>
        <path d="M0 0H48" stroke={orange} strokeWidth="3.5" strokeDasharray={blocked ? '4 4' : undefined}/>
        <circle cx="48" r="5.5" stroke={orange} strokeWidth="2" fill={blocked ? paper : orange}/>
      </g>
      <circle r="4" fill={ink} />
    </g>
  </svg>;
}

function readPhase({ lagDeg, blocked, offsetM }: Sample) {
  if (blocked) return '视线仍通，P 却被山脊挡住。虚线指针只表示移走山脊后该点的相位。';
  if (lagDeg < .05) return 'P 与轴心重合。向下拖，看看橙色指针在哪里第一次与蓝色箭头反向。';
  if (Math.abs(lagDeg - 180) < .05) return '多走半个波长，P 与轴心的贡献恰好反向。这一圈点划出了第一区的边界。';
  if (lagDeg > 359.95) return '多走一个波长，P 与轴心又同相了。第一区之外的子波也会参与叠加。';
  if (Math.abs(offsetM - firstM / 2) < .001) return 'P 在轴心和边界的正中间。把它移到边界，距离加倍，指针会从 45° 转到 90° 吗？';
  if (lagDeg < 180) return '橙点仍在第一区内。离轴心越远，子波到达得越晚。';
  return '已经越过第一区。继续向外移，橙色指针会转回蓝色箭头的方向吗？';
}

export function FresnelWavefront() {
  const [offsetM, setOffsetM] = useState(firstM / 2);
  const [tower, setTower] = useState<Tower>(0);
  const point = wavefrontSample(offsetM, tower);
  return <figure className="fw9">
    <div className="fw9-head">
      <strong>把橙点 P 拖到蓝色边界，子波会落后多少？</strong>
      <button type="button" onClick={() => { setOffsetM(firstM / 2); setTower(0); }}><RotateCcw size={15} />复位</button>
    </div>
    <div className="fw9-grid">
      <div>
        <div className="fw9-units">40 km 链路 · 6 GHz · 波长 {(wavelengthM * 1e3).toFixed(2)} mm</div>
        <Profile point={point} onMove={setOffsetM}/>
        <label className="fw9-slider">
          <span>P 在视线下方</span>
          <input type="range" min={0} max={secondM} step="any" value={offsetM}
            aria-label="取样点 P 到视线的距离" aria-valuetext={offsetM.toFixed(2) + ' 米'}
            onChange={e => setOffsetM(+e.currentTarget.value)} />
          <b>{offsetM.toFixed(2)} m</b>
        </label>
        <div className="fw9-options">
          {stops.map(([r,label]) => <button key={label} type="button" aria-pressed={Math.abs(r - offsetM) < .0001}
            onClick={() => setOffsetM(r)}>{label}</button>)}
        </div>
      </div>
      <div>
        <div className="fw9-sample">
          <Clock point={point} />
          <div>
            <span>相对<span className="fw9-ref">轴心</span>多走</span>
            <b>{(point.extraM * 1e3).toFixed(2)} mm</b>
            <span>相当于 {(point.lagDeg / 360).toFixed(3)} λ</span>
            <b>滞后 {point.lagDeg.toFixed(1)}°</b>
          </div>
        </div>
        <output className="fw9-observe">{readPhase(point)}</output>
        <div className="fw9-question">两塔之间有一道山脊，P 会被挡住吗？</div>
        <div className="fw9-options">
          {([0,45,57] as const).map(t => <button key={t} type="button" aria-pressed={tower === t}
            onClick={() => setTower(t)}>{t ? '塔高 ' + t + ' m' : '无遮挡'}</button>)}
        </div>
        <div className="fw9-result">
          <SectionView point={point} />
          <div>从接收端看中点截面
            <output>{tower
              ? <>净空 <b>{point.clearanceM.toFixed(2)} m</b>，P {point.blocked ? '被挡住' : '可见'}。总接收功率相对自由空间 <b>{point.powerDb > 0 ? '+' : '−'}{Math.abs(point.powerDb).toFixed(2)} dB</b>。</>
              : <>蓝圈半径 <b>{firstM.toFixed(2)} m</b>。先把 P 放到半径的一半，再比较两种塔高。</>}</output>
          </div>
        </div>
      </div>
    </div>
    <figcaption>纵向放大。橙色折线用来计算经 P 的路程，指针只比相位。中点山脊高 20 m，等效地球半径取实际值的 4/3。功率按 9.5 的单刃模型合成整个开放截面的场，移动取样点不会改变它。{point.powerDb > 0 && '这里遮去了部分相消的贡献，接收功率略有上升。'}</figcaption>
  </figure>;
}
