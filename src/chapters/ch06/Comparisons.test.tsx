import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { S1HuygensWavelets } from '../../components/ch06/S1HuygensWavelets.tsx';
import { appliedErrors, S5ToleranceBlockage } from '../../components/ch06/S5ToleranceBlockage.tsx';
import { dishGainWithRuze, ruzePeakFreqGhz } from '../../kernel/aperture/ruze.ts';
import { OFFICIAL_CASES, toTolerance } from './design.ts';
import { S6DualReflector } from '../../components/ch06/S6DualReflector.tsx';
import { analyzePyramidalHorn } from '../../kernel/aperture/horn.ts';

test('6.1 等宽口径取样变密时同时缩小间距和权重',()=>{
  const view = (sources:number) => renderToStaticMarkup(<S1HuygensWavelets state={{daLambda:4,
    sources,taper:'uniform',steerDeg:0,sQuad:0,view:'instantaneous',showRuler:true,logZ:false}} onChange={()=>{}}/>).replace(/<[^>]+>/g,'');
  assert.match(view(8),/0\.5000 λ.*1\/8/s);
  assert.match(view(64),/0\.0625 λ.*1\/64/s);
});
test('6.3 轴长 156.5 mm 的联动扫描保留相位和面积两侧的损失',()=>{
  for (const [height,expected] of [[140,17.16],[104,19.81],[100,19.81],[80,19.01]]) {
    const horn=analyzePyramidalHorn(22.86,10.16,1.288*height,height,156.5,10);
    assert.ok(Math.abs(horn.gainExactDbi-expected)<.005);
  }
});
test('6.5 两组前馈遮挡对照取支撑尺寸的一半作为直径比',()=>{
  const view=(dsOverD:number) => renderToStaticMarkup(<S6DualReflector state={{type:'prime',fOverD:.6,e:2,dsOverD,
    offsetClearance:.12,showEquivParabola:true}} onChange={()=>{}}/>);
  assert.match(view(.8),/70\.56%/);
  assert.match(view(.4),/92\.16%/);
});

test('6.5 同一控制值对应互为倒数的两种圆锥曲线偏心率',()=>{
  const view=(type:'cassegrain'|'gregorian')=>renderToStaticMarkup(<S6DualReflector
    state={{type,fOverD:.6,e:2,dsOverD:.14,offsetClearance:.12,showEquivParabola:true}}
    onChange={()=>{}}/>);
  assert.match(view('cassegrain'),/aria-valuetext="双曲线偏心率 2\.00"/);
  assert.match(view('gregorian'),/aria-valuetext="偏心率的倒数 2\.00，椭圆偏心率 0\.500"/);
  assert.match(view('cassegrain'),/26\.0%[\s\S]*0\.61 dB/);
  assert.match(view('gregorian'),/46\.3%[\s\S]*2\.10 dB/);
  for(const type of ['cassegrain','gregorian'] as const) assert.match(view(type),/3\.00×/);
});
test('6.6 暂停损耗只改变参与计算的值。关闭公差时实测曲线和理想面重合',()=>{
  const state={...toTolerance(OFFICIAL_CASES.W1),epsMm:1,showMonteCarlo:false};
  const active=appliedErrors(state,{ruze:true,block:true});
  const off=appliedErrors(state,{ruze:false,block:true});
  assert.equal(active.epsMm,1);
  assert.equal(off.epsMm,0);
  assert.equal(off.blockRatio,active.blockRatio);
  assert.equal(appliedErrors(state,{ruze:true,block:false}).blockRatio,0);
  assert.equal(ruzePeakFreqGhz(off.epsMm),Infinity);
  for(const f of [1,12,23.86,100]) {
    const p=dishGainWithRuze(state.diameterM,.6,off.epsMm,f);
    assert.equal(p.idealDbi,p.actualDbi);
  }
  const markup=renderToStaticMarkup(<S5ToleranceBlockage state={state} s4EtaIllum={.8} s4EtaSpill={.9} onChange={()=>{}}/>);
  assert.ok((markup.match(/35\.92/g)??[]).length>=2);
  assert.match(markup, /距 36 dBi 还差 0\.08 dB/);
  for (const [epsMm, expected] of [[.8, '还差 0.19 dB'], [.4, '还剩 0.34 dB']] as const) {
    const view = renderToStaticMarkup(<S5ToleranceBlockage state={{...state, epsMm}} s4EtaIllum={.8} s4EtaSpill={.9} onChange={()=>{}}/>);
    assert.ok(view.includes('预留 0.50 dB 后' + expected));
  }
});
