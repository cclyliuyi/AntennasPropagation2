import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { S3AcceleratingCharge, type S3State } from '../../components/S3AcceleratingCharge.tsx';
import { C0 } from '../../kernel/constants.ts';
import { createTrajectory, fieldLW } from '../../kernel/lw.ts';
import { fixedScaleTerms, S5PowerTrial } from '../../components/S5ThreeTerms.tsx';
import { AccelerationLesson, OscillationLesson, electronReadings, pulseAt } from './Radiation.tsx';

test('S3 shows the transverse velocity field without reporting spurious radiation', () => {
  const state: S3State = {
    preset: 'uniform', vOverC: 0.3, tau: 0.5, t: 2.8, probeX: 2.2, probeY: 1.6,
    lineCount: 12, spacing: 'equiangular', showSamples: false, showWavefront: true,
    showGhost: true, highlightTransverse: true,
  };
  const draw = (patch: Partial<S3State>) => renderToStaticMarkup(
    <S3AcceleratingCharge state={{ ...state, ...patch }} onChange={() => {}} />
  );
  const steady = draw({});
  assert.match(steady, /总横向场 [^<]+<b>0\.[0-9]*[1-9][0-9]*<\/b>/);
  assert.match(steady, /辐射项 [^<]+<b>0\.0000<\/b>/);
  const kick = { preset: 'kick', t: 3.25, vOverC: 0.05 } as const;
  assert.match(draw({ ...kick, probeX: 0, probeY: 3 }), /探针正收到辐射/);
  assert.match(draw({ ...kick, probeX: 3, probeY: 0 }), /横向加速度为零/);
});

test('1.4 录波的两个时钟彼此独立，必须捕获两个边沿并各留半纳秒基线', () => {
  assert.equal(pulseAt(3,11,9).state, '正在接收');
  assert.equal(pulseAt(6,15,9).state, '尚未到达');
  assert.equal(pulseAt(6,21,9).captured, 0);
  assert.equal(pulseAt(6,21,19).captured, 2);
  assert.equal(pulseAt(6,21,21).captured, 1);
  for (let start = 0; start <= 22; start += 0.5) {
    assert.equal(pulseAt(6,15,start).complete, start >= 17.5 && start <= 19.5);
  }
  assert.equal(pulseAt(9,30,29).complete, true);
  assert.equal(pulseAt(9,30,31).complete, false);
  const kick = createTrajectory({preset:'kick',vOverC:.05,tau:.6});
  const near = fieldLW(kick,0,3,3.3);
  const far = fieldLW(kick,0,6,6.3);
  assert.ok(Math.abs(near.tr - .3) < .001 && Math.abs(far.tr - .3) < .001);
  assert.ok(Math.abs(far.radiationMagnitude / near.radiationMagnitude - pulseAt(6,21,19).peak) < .001);
  assert.equal(fieldLW(kick,3,0,3.3).radiationMagnitude,0);
});

test('1.4 S5 统一标尺显示三种衰减，并能复核 10、20、30 m 处的平均能流', () => {
  const one = fixedScaleTerms(.1);
  const two = fixedScaleTerms(.2);
  assert.equal(one.radiation / two.radiation, 2);
  assert.equal(one.induction / two.induction, 4);
  assert.equal(one.staticField / two.staticField, 8);
  assert.ok(Math.abs(two.total / one.total - .20) < .002);
  const screen = (m: number) => renderToStaticMarkup(<S5PowerTrial state={{rLambda:m/5, chartMode:'power',
    freqRefHz:C0/5, showSamples:false}} onChange={()=>{}}/>).replace(/<[^>]+>/g,'');
  for (const m of [10,20,30]) {
    const html = screen(m);
    assert.match(html,/整球平均有功功率0\.1578 W/);
    const reading = Number(html.match(/([0-9.]+) μW\/m²/)?.[1]);
    assert.ok(Math.abs(reading * 4 * Math.PI * m ** 2 / 1.5 / 1e6 - .1578) < .0001);
  }
  assert.match(screen(30),/为 10 m 处的 11\.1%/);
});

test('An electron at a turning point emits a maximum that arrives 10.25 cycles later', () => {
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const [z, v, a, e, flux] = electronReadings(t, true);
    const received = electronReadings(t + 10.25, false);
    assert.ok(Math.abs(z * z + v * v - 1) < 1e-12);
    assert.equal(a, -z);
    assert.equal(e, a);
    assert.equal(flux, e * e);
    assert.ok(Math.abs(e - received[3]) < 1e-12);
    assert.ok(Math.abs(flux - received[4]) < 1e-12);
  }
  assert.ok(Math.abs(electronReadings(0, false)[3]) < 1e-12);
  assert.equal(electronReadings(0, true)[4], 1);
  assert.ok(electronReadings(0.25, true)[4] < 1e-12);
});

test('First frames show the pulse between probes and the five traces before the angle experiment', () => {
  const acceleration = renderToStaticMarkup(
    <AccelerationLesson opening={null} lab="S3_SLOT" checks={null} extras={null}/>
  );
  const oscillation = renderToStaticMarkup(
    <OscillationLesson opening="ANGLE_SLOT" lab={null} checks={null} extras={null}/>
  );
  assert.match(acceleration, /15\.0 ns.*已经通过.*尚未到达.*已录到 0\.0 \/ 2 ns.*S3_SLOT.*29–34 ns/s);
  assert.match(oscillation, /位移 z.*速度 v.*加速度 a.*辐射电场 E.*能流密度 S.*校正传播延迟.*ANGLE_SLOT/s);
  assert.doesNotMatch(acceleration + oscillation, /katex-error|NaN|Infinity/);
});
