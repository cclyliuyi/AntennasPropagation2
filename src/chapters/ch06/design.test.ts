import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { analyzePyramidalHorn } from '../../kernel/aperture/horn.ts';
import { traceDualReflector } from '../../kernel/aperture/dual.ts';
import { reflectorS2Preset } from '../../kernel/aperture/ft2d.ts';
import { canAdopt, followDesign, evaluateDesign, focusState, fromFocus, fromGeometry, fromTolerance, hornTrial,
  OFFICIAL_CASES, pressure, recoverDesign, refit, withBlock } from './design.ts';

const near = (x:number, y:number, eps=1e-8) => assert.ok(Math.abs(x-y)<eps, x+' vs '+y);
const { W1, W2, W3 } = OFFICIAL_CASES;

describe('第六章共用设计',()=>{
  it('只放宽面误差可以跨过同一屋顶方案的验收线',()=>{
    for (const [epsMm,db] of [[.4,36.84],[.8,36.31],[1,35.92]]) {
      const m=evaluateDesign({...W1,epsMm});
      near(m.finalGainDbi,db,.005);
      near(m.effective,m.lambdaM**2*10**(db/10)/(4*Math.PI),.00025);
      near(m.required,.1977284,1e-6);
      near(m.maxEps!,.961525,.00001);
    }
    near(evaluateDesign({...W1,assumedEta:.5}).finalGainDbi,evaluateDesign(W1).finalGainDbi);
    near(evaluateDesign(pressure).areaLimitDbi,37.55,.005);
    assert.ok(evaluateDesign(pressure).reqEta>1);
  });
  it('S4 偏焦经 S6 和 S5 传到 6.7，只扣一次正前方的相位损耗',()=>{
    const shifted=fromFocus(W1,{...focusState(W1),lateralLambda:.5,rayCount:15,showPathLengths:false,rightChartTab:'pattern'});
    const next=fromGeometry(shifted,{type:'offset', fOverD:.6, e:2,dsOverD:.14,offsetClearance:.12,showEquivParabola:true});
    const r=evaluateDesign(next);
    const end=fromTolerance(next,{freqGhz:12,diameterM:.65,epsMm:.4,blockRatio:.12,
      etaSpill:r.etaSpill,etaIllum:r.etaIllum,etaPhase:r.phase,etaOhmic:.96,showMonteCarlo:false});
    near(evaluateDesign(end).finalGainDbi,31.42835,1e-5);
    near(evaluateDesign(end).etaFocus,.287625,.00001);
    near(end.etaPhase,.96);
    assert.equal(end.blockRatio,0);
    assert.equal(W1.lateralLambda,0);
  });
  it('S6 的几何遮挡可重复载入，不能把实际副镜调到几何下限以下',()=>{
    const s=refit({...W1,arch:'gregorian'});
    const mirror=traceDualReflector('gregorian',s.fOverD,s.e,s.dsOverD,s.offsetClearance,11);
    near(s.blockRatio,mirror.dsOverD);
    near(withBlock(s,.1).blockRatio,s.blockRatio);
    near(evaluateDesign(s).blk.etaB,mirror.etaB);
    near(refit(W3).blockRatio,W3.blockRatio);
    assert.equal(evaluateDesign(W3).maxEps,null);
    const feed={...W3,feedN:2.5};
    near(evaluateDesign(feed).maxEps!,.52027,.00001);
    assert.ok(evaluateDesign({...feed,epsMm:.4}).marginDb>0);
    near(refit(withBlock(refit({...W1,arch:'prime'}),.18)).blockRatio,.18);
    assert.equal(canAdopt(refit({...s,e:4.5})),false);
  });
  it('S2 预览读取实际照明，缩放大口径时不改变原方案',()=>{
    const preset=reflectorS2Preset({...focusState(W3),epsMm:W3.epsMm,blockRatio:W3.blockRatio});
    assert.equal(preset.aLambda,28);
    assert.equal(preset.reflectorFeed?.n,W3.feedN);
    assert.equal(W3.diameterM,70);
    near(preset.reflectorFeed!.sourceDiameterLambda,evaluateDesign(W3).daLambda);
  });
  it('S3 扫描结果进入 W2，实际矩形面积和菲涅耳增益不受反射面参数干扰',()=>{
    const horn=hornTrial({ mode:'sweep',waveguide:'WR-90',freqGhz:10,hornType:'pyramidal',planeView:'E',
      a1Mm:180,b1Mm:104,pMm:156.5,targetGainDbi:20,compareExactSpherical:false });
    const r=evaluateDesign({...horn,epsMm:9,feedN:3,lateralLambda:.5});
    near(r.area,1.288*104**2*1e-6);
    near(r.finalGainDbi,analyzePyramidalHorn(22.86,10.16,1.288*104,104,156.5,10).gainExactDbi);
    near(r.etaRuze,1);
    near(evaluateDesign(W2).finalGainDbi,19.77,.005);
  });
  it('采用后未改动的实验跟随设计，保留显示选项和手动试算',()=>{
    const old=focusState(W1), after=focusState(W3);
    const local={...old,rayCount:31};
    assert.deepEqual(followDesign(local,old,after),{...after,rayCount:31});
    const hand={...old,n:3.9};
    assert.equal(followDesign(hand,old,after),hand);
  });
  it('当前方案、上一次和书面理由可往返，损坏的记录退回 W1',()=>{
    const current={...W3,fragileNote:'先试照明，再定加工精度。',fOverD:1.2,dsOverD:.61};
    const entry={current,previous:W2,source:'6.7'};
    assert.deepEqual(recoverDesign(JSON.stringify(entry)),entry);
    for(const bad of [null,'undefined','{}',JSON.stringify({...entry,current:{...W1,freqGhz:0}})]){
      assert.deepEqual(recoverDesign(bad).current,W1);
    }
  });
});
