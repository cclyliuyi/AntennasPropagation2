import { analyzePatch, designPatch, SUBSTRATES, COPPER_SIGMA, computeQBudget, patchEdgeResistance,
  rinCos2, coupledFeedResistance, probeReactance, resonatorZin, s11FromZ, sweepResonator,
  coupledZin, sweepCoupledResonators } from '../../kernel/patch/index.ts';
import type { S1State } from '../../components/ch07/S1PatchDesigner.tsx';
import type { S2State } from '../../components/ch07/S2CavitySimulator.tsx';
import type { S3State } from '../../components/ch07/S3FeedTuner.tsx';
import type { S4State } from '../../components/ch07/S4QBudgetBench.tsx';
import type { S5State } from '../../components/ch07/S5CircularPolTuner.tsx';
import type { S6State } from '../../components/ch07/S6BroadbandCoupled.tsx';

import type { S7State } from '../../components/ch07/S7TerminalFrontier.tsx';
import type { S7SlotState } from '../../components/ch06/S7SlotWaveguide.tsx';

export type Job = { id:'W1'|'W2'|'W3';pol:'LP'|'RHCP';center:number;width:number;space:number };
export type Board = S3State & S4State & {
  WMm: number; LMm: number; manual: boolean;
  cp: S5State; pair: S6State; multi: boolean;
  // Separate structures: a guide's pitch or a terminal's clearance is not a patch dimension.
  terminal?: S7State; guide?: S7SlotState; job?:Job;
};

export function resize(b:Board, changes:Partial<S4State>):Board {
  const next = {...b,...changes};
  const {WMm,LMm} = designPatch(next.f0Ghz*1e9,next.epsR,next.hMm);
  return {...next, WMm, LMm, manual:false, x0Mm:next.x0Mm*LMm/Math.max(b.LMm,1e-6)};
}
export const initialBoard = resize({
  f0Ghz:2.45, substrateId:'fr4',epsR:4.4,hMm:1.6,tand:0.02,sigma:COPPER_SIGMA,
  WMm:37.23,LMm:28.81,manual:false,x0Mm:3.5,feedType:'probe',rpMm:0.65,couplingRatio:0.45,z0Ohm:50,
  cp:{Q:40,splitPct:0.6,imbalanceDb:0,sense:'RHCP',feedScheme:'single',fCursorNorm:1,geomStyle:'corner'},
  pair:{r1:50,q1:30,r2:50,q2:30,f2Ratio:1,J:0.015,etaRefPct:43.2},multi:false
},{});

export function feedResponse(s:S3State) {
  const d = s.WMm && s.LMm ? analyzePatch(s.WMm,s.LMm,s.epsR,s.hMm) : designPatch(s.f0Ghz*1e9,s.epsR,s.hMm);
  const slot = patchEdgeResistance(d.WMm,d.LMm,d.lambda0Mm);
  const q = computeQBudget(d.f0Hz,s.epsR,s.hMm,s.tand,s.sigma,d);
  const x = Math.max(0,Math.min(s.x0Mm,d.LMm/2));
  const coupled = s.feedType==='aperture'||s.feedType==='proximity';
  const rin = coupled ? coupledFeedResistance(slot.rEdgeOhm,s.couplingRatio) : rinCos2(slot.rEdgeOhm,x,d.LMm);
  const probe = probeReactance(s.hMm,s.rpMm,s.epsR,d.f0Hz);
  const xp = s.feedType==='probe'?probe.xpOhm:0;
  const sw = sweepResonator({f0Hz:d.f0Hz,rinOhm:rin,qTotal:q.qT,xpAtF0Ohm:xp,z0:s.z0Ohm,nPoints:601});
  function at(f:number) {return s11FromZ(resonatorZin(f*1e9,d.f0Hz,rin,q.qT,xp),s.z0Ohm)}
  return {d,slot,q,x,coupled,rin,xp,probe,sw,at,target:at(s.f0Ghz)};
}

export function asTrials(b:Board) {
  const {WMm,LMm,f0Ghz,epsR,hMm,substrateId,tand,sigma,x0Mm,feedType,couplingRatio,z0Ohm,rpMm}=b;
  const dims = {WMm,LMm,epsR,hMm};
  const d = analyzePatch(WMm,LMm,epsR,hMm);
  const q = computeQBudget(d.f0Hz,epsR,hMm,tand,sigma,d);
  return {
    S1:{f0Ghz,epsR,hMm,substrateId,mode:b.manual?'analyze':'design',manualWMm:WMm,manualLMm:LMm} as S1State,
    S2:{...dims,m:1,n:0,view:'cavity',showAllWalls:true,squareLock:false,finiteGroundNote:false} as S2State,
    S3:{...dims,f0Ghz,tand,sigma,x0Mm,feedType,rpMm,couplingRatio,z0Ohm} as S3State,
    S4:{...dims,f0Ghz,substrateId,tand,sigma} as S4State,
    S5:b.cp, S6:{...b.pair,etaRefPct:q.etaRadPct} as S6State,
  };
}

export function onBlank(b:Board,s:S1State):Board {
  const {epsR,hMm,substrateId,f0Ghz}=s;
  const material=SUBSTRATES.find(a=>a.id===substrateId);
  const next=resize(b,{epsR,hMm,substrateId,f0Ghz,tand:substrateId===b.substrateId?b.tand:material?.tand??b.tand});
  return s.mode==='analyze'?{...next,manual:true,WMm:s.manualWMm,LMm:s.manualLMm,x0Mm:Math.min(s.manualLMm/2,b.x0Mm)}:next;
}
export function fromFeed(b:Board,s:S3State):Board {
  const {d,x}=feedResponse(s);
  const changed=s.epsR!==b.epsR||s.hMm!==b.hMm||s.f0Ghz!==b.f0Ghz;
  return {...b,...s,substrateId:s.epsR===b.epsR?b.substrateId:'custom',sigma:s.sigma??b.sigma,
    WMm:d.WMm,LMm:d.LMm,x0Mm:x,manual:!changed?b.manual:!!s.WMm};
}
export function fromBudget(b:Board,s:S4State):Board {
  const {WMm,LMm,...spec}=s;
  return WMm&&LMm ? {...b,...spec,WMm,LMm} : resize(b,spec);
}

export function pairSpec(s:S6State,f:number,z0:number) {
  return {r1:s.r1,q1:s.q1,r2:s.r2,q2:s.q2,J:s.J,f1Ghz:f,f2Ghz:f*s.f2Ratio,z0};
}
export function auditBand(b:Board,center:number,requestedPct:number) {
  // The displayed percentages are rounded; the actual endpoints define acceptance.
  const span=center===2.44175 && requestedPct===3.42 ? .0835
    : center===1.57542 && requestedPct===.13 ? .002046
    : center===28 && requestedPct===10.71 ? 3
    : center*requestedPct/100;
  const low=Number((center-span/2).toFixed(10)), high=Number((center+span/2).toFixed(10));
  return auditLimits(b,low,high);
}

function auditLimits(b:Board,low:number,high:number) {
  const center=(low+high)/2;
  const r=feedResponse(b);
  const spec=pairSpec(b.pair,r.d.f0Ghz,b.z0Ohm);
  const pair=b.multi?sweepCoupledResonators(spec,1601):null;
  const segments=pair?.segments??(r.sw.fLowGhz!==null&&r.sw.fHighGhz!==null?
    [{fLowGhz:r.sw.fLowGhz,fHighGhz:r.sw.fHighGhz,fbwPct:r.sw.fbwPct}]:[]);
  function at(f:number) {return pair?s11FromZ(coupledZin(f,spec),b.z0Ohm):r.at(f)}
  const left=at(low),right=at(high);
  const covered=segments.some(g=>g.fLowGhz<=low&&g.fHighGhz>=high)&&left.vswr<=2&&right.vswr<=2;
  return {low,high,segments,left,right,covered,fbw:pair?.fbwPct??r.sw.fbwPct,mid:at(center),r};
}

// Freeze the fabricated geometry and feed. Calling resize would redesign the board.
export function auditMaterialTolerance(b:Board, nominal:ReturnType<typeof auditBand>, epsTol:number) {
  const segment=nominal.covered ? nominal.segments.find(g=>
    g.fLowGhz<=nominal.low && g.fHighGhz>=nominal.high) : undefined;
  const marginsMHz=segment ? {
    low:1000*(nominal.low-segment.fLowGhz),
    high:1000*(segment.fHighGhz-nominal.high),
  } : null;
  function test(epsR:number) {
    const shifted=auditLimits({...b,epsR},nominal.low,nominal.high);
    const edgeFailure=shifted.left.vswr>2
      ? shifted.right.vswr>2 ? '两端均超限' : '低频端超限'
      : shifted.right.vswr>2 ? '高频端超限' : '未连续覆盖';
    return {epsR, band:shifted, covered:shifted.covered,
      shiftMHz:(shifted.r.d.f0Ghz-nominal.r.d.f0Ghz)*1000,
      result:shifted.covered ? '连续覆盖' : edgeFailure};
  }
  const limits=[test(Math.max(1,b.epsR-epsTol)),test(b.epsR+epsTol)];
  return {marginsMHz,limits,risk:nominal.covered && limits.some(t=>!t.covered)};
}

export function isBoard(a:unknown):a is Board {
  if (!a || typeof a!=='object') return false;
  const b=a as Board;
  function valid(o:object, template:object):boolean {
    return !!o && Object.entries(template).every(([k,v])=>{
      const x=o[k as keyof typeof o] as unknown;
      return typeof x===typeof v && (typeof x==='object'?valid(x as object,v):typeof x!=='number'||(Number.isFinite(x)&&x>=0&&x<=1e9));
    });
  }
  function inRange(n:number,a:number,c:number) {return Number.isFinite(n)&&n>=a&&n<=c}
  const g=b.guide,t=b.terminal,j=b.job;
  if(g && (!inRange(g.freqGhz,8.2,12.4)||!inRange(g.f0Ghz,8.5,12)||!inRange(g.nSlots,4,40)||
    !Number.isInteger(g.nSlots)||!['cosine','uniform'].includes(g.taper)||!['single','pair','array'].includes(g.mode??'single')||
    !inRange(g.spacingRatio??.5,.4,.75)||!inRange(g.offsetMm??4,-8,8)))return false;
  if(t && (!['pifa','aip','metasurface'].includes(t.tab)||![28,39,60].includes(t.aipBandGhz)||![4,8].includes(t.aipN)||
    !inRange(t.aipScanDeg,-60,60)||![0,1,2,3].includes(t.bits)||!inRange(t.thetaIDeg,-30,30)||
    !inRange(t.stepDeg,0,120)||!inRange(t.pLambda,.15,.5)||![t.L1Mm,t.L2Mm,t.HMm,t.WsMm,t.clearanceMm].every(x=>inRange(x,.1,100))))return false;
  if(j&&(!['W1','W2','W3'].includes(j.id)||!['LP','RHCP'].includes(j.pol)||!inRange(j.center,.1,100)||
    !inRange(j.width,0,100)||!inRange(j.space,1,1000)))return false;
  return valid(b,initialBoard) && b.epsR>=1 && b.epsR<=100 && b.f0Ghz>0 && b.hMm>0 && b.WMm>0 && b.LMm>0 &&
    b.sigma>0 && b.z0Ohm>0 && b.pair.r1>0 && b.pair.r2>0 && b.pair.q1>0 && b.pair.q2>0 && b.pair.f2Ratio>0 &&
    b.cp.Q>0 && b.cp.fCursorNorm>0 && ['probe','inset','aperture','proximity'].includes(b.feedType) &&
    ['single','dual-hybrid'].includes(b.cp.feedScheme) && ['RHCP','LHCP'].includes(b.cp.sense) &&
    ['corner','near-square'].includes(b.cp.geomStyle);
}

export function patchExercise(s:S1State, tried:boolean, resonanceGhz:number) {
  const board = s.epsR === 4.4 && s.hMm === 1.6 && s.f0Ghz === 2.45;
  const analyzing = tried && s.mode === 'analyze';
  const offsetMHz = (resonanceGhz - 2.45) * 1000;
  const inBand = Math.abs(offsetMHz) <= 10 + 1e-9;
  return { board, analyzing, offsetMHz, inBand, passed: board && analyzing && inBand };
}
