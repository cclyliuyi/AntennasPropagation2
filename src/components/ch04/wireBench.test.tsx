import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { dipoleMetrics, dipoleResonantLength, dipoleZin } from '../../kernel/wire/index.ts';
import { dipoleProbe, S1DipoleFission } from './S1DipoleFission.tsx';
import { tunerReading, S3ImpedanceTuner, type S3State } from './S3ImpedanceTuner.tsx';
import { S4FoldedBalun, type S4State } from './S4FoldedBalun.tsx';

const tuner: S3State = {L:.5,aLambda:.001,sweepMode:'length',z0:50,monopole:false,folded:false};
const pair: S4State = {tab:'modes',mode:'both',L:.4775,sLambda:.02,radiusRatio:1,icmRatio:.45,feedLenLambda:.5,feedAngleDeg:90};
const noop = () => {};

test('S1 固定总辐射功率和距离，同高和倾斜方向对两副振子的选择相反', () => {
  const half=dipoleMetrics(.5), long=dipoleMetrics(1.5);
  assert.ok(Math.abs(dipoleProbe(long,90) - long.d90)<1e-10);
  assert.equal((100*dipoleProbe(long,90)/dipoleProbe(half,90)).toFixed(1),'69.3');
  assert.ok(dipoleProbe(long,43)>dipoleProbe(half,43));
  assert.equal(dipoleProbe(long,0),0);
  const html=renderToStaticMarkup(<S1DipoleFission state={{L:1.5,currentMode:'envelope',scale:'db',refOverlay:'halfwave'}} onChange={noop}/>);
  assert.match(html,/69\.3%/);
  assert.match(html,/锁定参考曲线/);
});

test('S3 定尺寸扫频同时改变电长度、相对半径，扫长度模式不受频率探针影响', () => {
  const point=tunerReading({...tuner,sweepMode:'freq'},120);
  assert.equal(point.lLambda,.6);
  assert.equal(point.aLambda,.0012);
  assert.equal(point.xin,dipoleZin(.6,.0012).xin);
  assert.equal(tunerReading(tuner,120).lLambda,.5);
  const length=dipoleResonantLength(.001).lRes;
  const resonant=tunerReading({...tuner,L:length},100);
  assert.ok(Math.abs(resonant.xin)<1e-6);
  assert.ok(resonant.g.vswr>1.2);
  const html=renderToStaticMarkup(<S3ImpedanceTuner state={{...tuner,L:1}} onChange={noop}/>);
  assert.match(html,/模型在此不可信/);
  assert.doesNotMatch(html,/NaN|Infinity/);
});

test('S4 几何半波下的折合端口保留电抗，理想抑制共模可以恢复轴向零点', () => {
  const show=(changes:Partial<S4State>)=>renderToStaticMarkup(<S4FoldedBalun state={{...pair,...changes}} onChange={noop}/>);
  assert.match(show({L:.5}),/292\.3 \+ j170\.1 Ω/);
  assert.match(show({}),/255\.8 \+ j6\.4 Ω/);
  assert.match(show({tab:'balun'}),/抑制共模/);
  assert.match(show({tab:'balun',icmRatio:0}),/轴向零点恢复/);
});
