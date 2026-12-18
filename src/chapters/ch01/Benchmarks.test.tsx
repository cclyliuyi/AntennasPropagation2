import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { S4MaxwellRelay, sheetArrival, type S4State } from '../../components/S4MaxwellRelay.tsx';
import { sheetFullWave } from '../../kernel/maxwell1d.ts';
import { signalAtAngle } from './Reception.tsx';
import { cycleReading, scopeReading, surfaceReading } from './Foundations.tsx';
import { S6EnergyJourney, S6_PRESETS } from '../../components/S6EnergyJourney.tsx';
import { computeLinkBudget } from '../../kernel/index.ts';

test('1.1、1.2 在相同相位比较纳秒和皮库仑，频率翻倍时都减半', () => {
  const peak = (mhz:number, phase:number) => cycleReading(phase).charge * 10000/(2*Math.PI*mhz);
  assert.equal(peak(100,90).toFixed(2),'15.92');
  assert.equal(peak(200,270).toFixed(2),'-7.96');
  assert.equal((.5/2.4).toFixed(3),'0.208');
  assert.equal((.5/4.8).toFixed(3),'0.104');
});

test('1.1–1.2 记录窗和积分曲面的改变各自保留什么',()=>{
  assert.equal(scopeReading(2.4,.25).captured,true);
  assert.equal(scopeReading(1.2,.25).captured,false);
  assert.equal(scopeReading(1.2,.5).captured,true);
  for(const phase of [0,37,90,180,228,270,360]){
    const a=surfaceReading(phase,false), b=surfaceReading(phase,true);
    assert.equal(a.total,b.total);
    assert.equal(a.wire,b.displacement);
    assert.equal(b.wire,0);
    assert.equal(b.pc,a.pc);
  }
  assert.equal(surfaceReading(90,true).total,0);
  assert.equal(surfaceReading(90,true).pc.toFixed(2),'15.92');
});

test('1.3 每个标记都落在模型实际的峰或平台上，关掉位移电流的假想对照不应再有时差',()=>{
  for(const source of ['sine','pulse','step'] as const) for(const probeX of [1,2,2.25,6]){
    const state:S4State={source,probeX,mode:'run',overlayBoth:false,displacementOn:true};
    const {marker,arrival}=sheetArrival(state);
    const value=(t:number)=>-sheetFullWave(probeX,t,source).ey;
    assert.ok(Math.abs(value(arrival)+sheetFullWave(0,marker,source).ey)<1e-9);
    assert.ok(value(arrival)>value(arrival-.05));
    assert.equal(sheetArrival({...state,displacementOn:false}).arrival,marker);
  }
});

test('1.8 达标取决于功率，反相的电压也能达标',()=>{
  assert.equal(signalAtAngle(60).meets,true);
  assert.equal(signalAtAngle(61).meets,false);
  assert.equal(signalAtAngle(90).microwatts,0);
  assert.ok(signalAtAngle(120).voltage<0);
  assert.equal(signalAtAngle(120).meets,true);
});

test('1.3 正弦同相与脉冲晚到 2T 可以同时成立', () => {
  const draw = (source:S4State['source'], displacementOn=true) =>
    renderToStaticMarkup(<S4MaxwellRelay state={{source, displacementOn, mode:'run', overlayBoth:false, probeX:2}}
      onChange={()=>{}}/>).replace(/<[^>]+>/g,'');
  assert.match(draw('sine'),/定格正弦.*720\.0°/s);
  assert.match(draw('pulse'),/0\.65T.*2\.65T/);
  assert.match(draw('pulse',false),/同时响应/);
  assert.equal(sheetFullWave(2,3.25,'sine').ey,sheetFullWave(2,2.65,'pulse').ey);
  assert.equal(sheetFullWave(2,.65,'pulse').ey,0);
});

test('1.8 以两端馈线损耗为 1 dB 的 2.4 GHz 链路检验 50 dB 余量', () => {
  const trial = (distanceM:number) => computeLinkBudget({distanceM, ptDbm:20, txFeedLossDb:1, txGainDbi:2,
    rxGainDbi:2, rxFeedLossDb:1, freqHz:2.4e9, sensitivityDbm:-90});
  assert.ok(trial(10).marginDb > 50);
  assert.equal(trial(12).marginDb.toFixed(2),'50.36');
  assert.equal(trial(13).marginDb.toFixed(2),'49.67');
  assert.ok(trial(20).marginDb < 50);
  const screen = (distanceM:number) => renderToStaticMarkup(<S6EnergyJourney state={{ distanceM, ptDbm:20,
    txFeedLossDb:1, txGainDbi:2, rxGainDbi:2, rxFeedLossDb:1, freqHz:2.4e9, sensitivityDbm:-90,
    showSensitivity:true }} onChange={() => {}} />).replace(/<[^>]+>/g, '');
  assert.match(screen(10), /已达到接收灵敏度。满足本题 50 dB/);
  assert.match(screen(20), /45\.9 dB.*已达到接收灵敏度。距本题 50 dB 预留要求还差/s);
  assert.doesNotMatch(screen(20), /即通信畅通/);
});

test('1.8 分列广播和卫星的收发参数，超出距离范围时不预告虚假的倍距变化', () => {
  const screen = (index:number, distanceM = S6_PRESETS[index].patch.distanceM) =>
    renderToStaticMarkup(<S6EnergyJourney state={{...S6_PRESETS[index].patch, distanceM, showSensitivity:true}}
      onChange={()=>{}} />);
  const fm = screen(2).replace(/<[^>]+>/g, '');
  assert.match(fm, /发射增益\+6 dBi发射馈线损耗2\.0 dB接收增益0 dBi接收馈线损耗1\.0 dB/);
  const sat = screen(3);
  assert.match(sat.replace(/<[^>]+>/g, ''), /35,786 km.*发射增益\+36 dBi.*接收增益\+38 dBi/s);
  assert.match(sat, /<button[^>]*disabled[^>]*>距离 ×2/);
  assert.doesNotMatch(sat, /应降 6\.02/);
  assert.match(screen(0, .5), /<button[^>]*disabled[^>]*>距离 ÷2/);
});
