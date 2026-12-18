import test from 'node:test';
import assert from 'node:assert/strict';
import { asTrials, auditBand, auditMaterialTolerance, feedResponse, fromBudget, fromFeed, initialBoard, isBoard, onBlank, resize } from './design.ts';
import { feedPointForR, sweepCoupledResonators } from '../../kernel/patch/index.ts';

test('S1 的手剪尺寸传到腔模、馈电、损耗与验收，目标频率保持独立',()=>{
  const b=initialBoard;
  const hand=onBlank(b,{...asTrials(b).S1,mode:'analyze',manualLMm:b.LMm+.5});
  const trials=asTrials(hand);
  assert.equal(trials.S2.LMm,b.LMm+.5);
  assert.equal(trials.S1.manualLMm,trials.S3.LMm);
  assert.equal(trials.S4.WMm,trials.S2.WMm);
  const feed=feedResponse(trials.S3);
  assert.ok(Math.abs(feed.d.f0Ghz-2.41021)<1e-5);
  assert.equal(trials.S3.f0Ghz,2.45);
  assert.notEqual(feed.sw.s11AtF0Db,feed.target.s11Db);
  const result=fromFeed(hand,{...trials.S3,x0Mm:9.9,feedType:'inset'});
  const higherLoss=fromBudget(result,{...trials.S4,tand:.03});
  assert.equal(higherLoss.x0Mm,9.9);
  assert.equal(higherLoss.LMm,hand.LMm);
  const verification=auditBand(higherLoss,2.44175,3.42);
  assert.equal(verification.r.d.f0Ghz,feed.d.f0Ghz);
  assert.ok(verification.r.q.etaRad<feed.q.etaRad);
  assert.equal(verification.r.xp,0);
});

test('设计模式重算时忽略旧的手调值，换板材时继承该材料的损耗',()=>{
  const old=resize(initialBoard,{tand:.004,substrateId:'custom'});
  const fresh=onBlank(old,{...asTrials(old).S1,manualLMm:3,manualWMm:5,substrateId:'fr4'});
  assert.equal(fresh.LMm,initialBoard.LMm);
  assert.equal(fresh.WMm,initialBoard.WMm);
  assert.equal(fresh.tand,.02);
  const x=feedResponse({...fresh,feedType:'proximity',couplingRatio:.5});
  assert.equal(x.rin,x.slot.rEdgeOhm/4);
  const y=feedResponse({...fresh,feedType:'probe',x0Mm:10.69});
  assert.ok(y.sw.s11MinDb<-27 && y.target.s11Db>-18);
});

test('W1 逐段检查两个精确边界，板厚与探针电抗都会改变判断',()=>{
  function run(hMm:number,probe=false) {
    const b=resize(initialBoard,{hMm,f0Ghz:2.44175});
    const x0Mm=feedPointForR(feedResponse(b).slot.rEdgeOhm,b.LMm,50);
    return auditBand({...b,x0Mm,feedType:probe?'probe':'inset'},b.f0Ghz,3.42);
  }
  const thin=run(1.6), thick=run(3.2), probe=run(3.2,true);
  assert.equal(thin.low,2.4);
  assert.equal(thin.high,2.4835);
  assert.equal(thin.covered,false);
  assert.equal(thick.covered,true);
  assert.equal(probe.covered,false);
  assert.ok(probe.left.vswr>3);
  assert.ok(thick.r.q.etaRad>thin.r.q.etaRad);
});

test('S6 两个合格端点之间有缺口时，W1 不会把两段相加',()=>{
  const pair={...initialBoard.pair,r1:100,q1:40,q2:40,J:.025};
  const b={...initialBoard,multi:true,pair};
  const v=auditBand(b,2.44175,3.42);
  assert.ok(v.left.vswr<2&&v.right.vswr<2);
  assert.equal(v.segments.length,2);
  assert.equal(v.covered,false);
  const check=sweepCoupledResonators({...pair,f1Ghz:v.r.d.f0Ghz,f2Ghz:v.r.d.f0Ghz},1601);
  assert.deepEqual(v.segments,check.segments);
  const joined=auditBand({...b,pair:{...pair,J:.02}},2.44175,3.42);
  assert.equal(joined.segments.length,1);
  assert.ok(joined.fbw>v.fbw);
});

test('本机设计序列化后可以带回各实验参数，拒绝残缺或不安全的数值',()=>{
  const b={...initialBoard,cp:{...initialBoard.cp,splitPct:2.5},guide:{freqGhz:10,f0Ghz:10,nSlots:16,taper:'cosine',offsetMm:-4},
    job:{id:'W3',center:28,pol:'LP',width:10.71,space:40}};
  const stored=JSON.parse(JSON.stringify(b));
  assert.ok(isBoard(stored));
  assert.equal(asTrials(stored).S5.splitPct,2.5);
  for(const bad of [null,{}, {...b,LMm:0},{...b,epsR:NaN},{...b,cp:{}},{...b,guide:{...b.guide,nSlots:1e8}},{...b,pair:null},{...b,job:{}}]) {
    assert.equal(isBoard(bad),false);
  }
});

test('W2、W3 以实际信号宽度和频带为准，不从显示百分数反推边界',()=>{
  const gnss=auditBand(initialBoard,1.57542,.13);
  assert.deepEqual([gnss.low,gnss.high],[1.574397,1.576443]);
  const chip=resize(initialBoard,{f0Ghz:28,epsR:3,hMm:.127,tand:.0015});
  const v=auditBand({...chip,multi:true,pair:{...chip.pair,r1:100,q1:15,q2:15,J:.02}},28,10.71);
  assert.deepEqual([v.low,v.high],[26.5,29.5]);
  assert.equal(v.covered,true);
});

test('7.7 固定厚板内嵌方案，介电常数向两侧漂移时分别检查低端、高端与段内缺口',()=>{
  const b=resize(initialBoard,{hMm:3.2,f0Ghz:2.44175});
  const x0Mm=feedPointForR(feedResponse(b).slot.rEdgeOhm,b.LMm,50);
  const board={...b,x0Mm,feedType:'inset' as const};
  const nominal=auditBand(board,2.44175,3.42);
  const t=auditMaterialTolerance(board,nominal,.2);
  assert.equal(t.risk,true);
  assert.ok(t.marginsMHz);
  assert.ok(Math.abs(t.marginsMHz.low-3.36)<.01 && Math.abs(t.marginsMHz.high-4.21)<.01);
  assert.deepEqual(t.limits.map(s=>s.result),['低频端超限','高频端超限']);
  const [low,high] = t.limits.map(l => l.band);
  for (const corner of [low,high]) {
    assert.equal(corner.low,nominal.low);
    assert.equal(corner.high,nominal.high);
    assert.equal(corner.r.d.WMm,nominal.r.d.WMm);
    assert.equal(corner.r.d.LMm,nominal.r.d.LMm);
  }
  assert.ok(low.left.vswr > 2 && low.right.vswr <= 2);
  assert.ok(high.left.vswr <= 2 && high.right.vswr > 2);
  assert.ok(Math.abs(t.limits[0].shiftMHz-53.66)<.01 && Math.abs(t.limits[1].shiftMHz+50.35)<.01);
  assert.equal(auditMaterialTolerance(board,nominal,.05).risk,true);
  assert.equal(auditMaterialTolerance(board,nominal,.01).risk,false);
  const split={...board,multi:true,pair:{...board.pair,r1:100,r2:50,q1:40,q2:40,J:.025}};
  assert.equal(auditMaterialTolerance(split,auditBand(split,2.44175,3.42),.01).marginsMHz,null);
});
