import { test } from 'node:test';
import assert from 'node:assert/strict';
import {edgePhaseErrorDeg, fdtdDispersionFormula, planNearFieldScan, gainComparison, mismatchLossDb} from '../../kernel/mimo/index.ts';
import {scanPlanningAngle, chamberExample, chamberEffectiveRange, decodeDesign, describe, encodeDesign, linkResult, phoneResult, type Design} from './design.ts';
import {DEFAULT_ARRAY_INVERSION_PARAMS} from '../../kernel/aiPhysics/arrayInversion.ts';

const base:Design={
  S1:{mode:'phase',nt:2,nr:2,phaseDeg:0,nRealizations:500,kDb:-50,snrDb:20,losSpacingM:.5},
  S2:{dLambda:20*3.5/299.792458,lossOhm:0,matchMode:'conjugate',scattering:'3d'},
  S5:{mode:'far_field',aut:'uniform',daM:1.2,freqGhz:12,rangeM:10,reflDb:-45,sourceBwDeg:60},
  S6:{autPreset:'circ_dish',daLambda:1.2*12/.299792458,scanLambda:55,probeDistLambda:6,spacingLambda:.5,beamDeg:0,phaseLost:true,edgeWindow:false},
  S7:{loadRlDb:60,dutMag:.3,dutPhaseDeg:45,e00Mag:.054,e11Mag:.112,trackPhaseDeg:-34.4,calShort:[-1,0],calOpen:[1,0],calLoad:[0,0],calibrated:true,residual:0},
  AI:{...DEFAULT_ARRAY_INVERSION_PARAMS,snrDb:Infinity},
  plan:{caseId:'W1',cemMethod:'FDTD',nLambda:32,testRange:'spherical_nf',rangeM:3,eccMethod:'pattern',efficiency:.6,gainMethod:'ota_substitution',targetSllDb:20,refDb:.25},
};
test('8.1 第二模态的速率门槛独立于振子间距与端口反射', () => {
  for (const [phaseDeg, expect] of [[0, 0], [5, .067], [180, 5.672]]) {
    assert.ok(Math.abs(linkResult({...base.S1, phaseDeg}).contribution - expect) < .0005);
  }
  const half = phoneResult({...base.S2, dLambda:10*3.5/299.792458});
  assert.ok(Math.abs(half.eta - .627) < .0005 && Math.abs(half.ecc - .196) < .0005);
});
test('8.3 一维传播 20 个波长，稳定网格仍可能超过相位容差', () => {
  const error = (n:number) => Math.abs(fdtdDispersionFormula(n,.5,20).phaseErrDegOverDist);
  assert.ok(error(29) > 10 && error(30) < 10);
  assert.ok(error(32) * 2 > 10);
});
test('8.4 扫描预算按整步排点，保留尚未应用的角域试算', () => {
  for (const [targetValidAngleDeg, points] of [[30,12321], [45,14884], [60,19321]]) {
    const plan = planNearFieldScan({daM:1.2, freqGhz:12, probeDistM:.15, targetValidAngleDeg, spacingLambda:.5});
    assert.equal(plan.totalPoints, points);
    assert.equal(scanPlanningAngle({scanLambda:(plan.pointsPerAxis-1)*.5}), targetValidAngleDeg);
    assert.equal(plan.totalPoints <= 13000, targetValidAngleDeg === 30);
  }
  assert.equal(scanPlanningAngle({scanLambda:55,planAngleDeg:60}), 60);
});
test('8.6 与 8.7 对同一反射系数给出相同修正，仪器端会低估纯电缆例的失配', () => {
  const gain = gainComparison({gSghDbi:15,deltaPDb:-2.4,gammaAutMag:.3,gammaSghMag:.08,applyMismatchCorrection:true});
  assert.ok(Math.abs(gain.gainDbi - 12.982) < .0005);
  assert.equal(gain.mismatchCorrDb, mismatchLossDb(.3)-mismatchLossDb(.08));
  assert.ok(mismatchLossDb(10**(-14/20)) < mismatchLossDb(10**(-10/20)));
});
test('8.8 同一手机参照方案允许不同瞬时信道，不能从低 ECC 推断满秩',()=>{
  const p=phoneResult(base.S2!);
  assert.ok(p.ecc<.01 && p.eta>.84 && p.issues.length===0);
  const compare=(phaseDeg:number)=>linkResult({...base.S1,phaseDeg});
  assert.equal(compare(0).contribution,0);
  assert.ok(compare(5).contribution<.07 && compare(5).second>0);
  assert.ok(compare(180).contribution>5.67);
  assert.equal(describe(base).S2, describe({...base,S1:{...base.S1,phaseDeg:180}}).S2);
});
test('8.8 手机间距、整机效率阈值和无耗练习互不替代，有耗时保留两种 ECC',()=>{
  const p=phoneResult({...base.S2,dLambda:.1,lossOhm:30});
  assert.ok(p.estimate<.011&&p.ecc>.52&&p.eta<.45&&p.reflection<-18);
  assert.equal(p.issues.length,2);
  assert.equal(phoneResult({...base.S2,lossOhm:30}).issues.length,0);
  assert.equal(phoneResult({...base.S2,dLambda:.5}).issues.length,1);
  assert.equal(phoneResult({...base.S2,dLambda:10*3.5/299.792458}).issues.length,1);
});
test('8.8 恢复记录保留无噪声、失去相位的反例、复数校准件与计划',()=>{
  const restored=decodeDesign(encodeDesign(base));
  assert.deepEqual(restored,base);
  const lines=describe(restored);
  assert.match(lines.S5!,/115\.3/);
  assert.match(lines.S6!,/仅幅度/);
  assert.match(lines.AI!,/∞/);
  assert.match(lines.S7!,/已做 SOL/);
});
test('8.8 拒绝非 2×2 的相位矩阵及失控网格，保留其他记录',()=>{
  const bad=decodeDesign(encodeDesign({...base,S1:{...base.S1,nr:3},S6:{...base.S6,spacingLambda:0}}));
  assert.equal(bad.S1,undefined);
  assert.equal(bad.S6,undefined);
  assert.deepEqual(bad.S2,base.S2);
  assert.deepEqual(decodeDesign('{bad'),{});
  assert.deepEqual(decodeDesign(null),{});
});

test('8.4 起点和复位使用 10 m 的 12 GHz 大口径算例。紧缩场只改变等效波前曲率',()=>{
  const {daM,freqGhz,rangeM,mode}=chamberExample;
  assert.deepEqual([daM,freqGhz,rangeM,mode],[1.2,12,10,'far_field']);
  const direct=chamberEffectiveRange(mode,daM,freqGhz,rangeM);
  const catr=chamberEffectiveRange('catr',daM,freqGhz,rangeM);
  assert.equal(direct,10);
  assert.ok(Math.abs(edgePhaseErrorDeg(daM,freqGhz,direct)-259.38)<.02);
  assert.ok(Math.abs(edgePhaseErrorDeg(daM,freqGhz,catr)-3)<1e-8);
  assert.match(describe({S5:chamberExample}).S5!,/10 m.*115\.3 m/);
});
test('8.2 复核记录分别标出 LMS 末次权值和最后两百步平均 SINR',()=>{
  const rec=describe({S3:{algo:'lms',sinrDb:8.5,windowAvgSinrDb:8.2}});
  assert.match(rec.S3!,/末次权值 SINR 8\.50 dB.*最后 200 步均值 8\.20 dB/);
});
