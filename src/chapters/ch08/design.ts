import type { S1Preset } from '../../components/ch08/S1MimoPipes.tsx';
import type { S2Preset } from '../../components/ch08/S2CouplingEccBench.tsx';
import type { S3Preset } from '../../components/ch08/S3AdaptiveBeamBench.tsx';
import type { S4Preset } from '../../components/ch08/S4CemLab.tsx';
import type { S5Preset } from '../../components/ch08/S5AnechoicChamber.tsx';
import type { S6Preset } from '../../components/ch08/S6NearFieldTransform.tsx';
import type { S7Preset, GainPreset } from '../../components/ch08/S7VnaCalBench.tsx';
import type { ArrayInversionResult } from '../../kernel/aiPhysics/arrayInversion.ts';
import type { NearFieldFocusingResult } from '../../kernel/frontier6g/nearFieldFocusing.ts';
import { analyzeCoupledDipoles, eccFromEmbeddedPatterns, eccFromSParams, simulateErgodicCapacity,
  mimoCapacityFromH, farFieldDistanceM, fdtdDispersionFormula } from '../../kernel/mimo/index.ts';

// A saved investigation still takes precedence. Reset and the chapter example share every input.
export const chamberExample = {
  mode: 'far_field', aut: 'uniform', freqGhz: 12, daM: 1.2, rangeM: 10, reflDb: -40, sourceBwDeg: 60,
} as const satisfies S5Preset;

// 旧记录只保存扫宽，新记录允许先预估下一种角域，不改变当前扫宽。
export function scanPlanningAngle(preset?: S6Preset | null) {
  const angle = preset?.planAngleDeg;
  if (angle === 30 || angle === 45 || angle === 60) return angle;
  return preset?.scanLambda === 55 ? 30 : preset?.scanLambda === 69 ? 60 : 45;
}

export function chamberEffectiveRange(mode:S5Preset['mode'], daM:number, freqGhz:number, rangeM:number) {
  // In CATR the phase ripple is modelled as 22.5°/7.5 at the edge. The room does not get longer.
  return mode==='catr' ? Math.max(rangeM, farFieldDistanceM(daM, freqGhz)*7.5) : rangeM;
}

export interface Plan {
  caseId: 'W1'|'W2'|'W3';
  cemMethod: 'FDTD'|'FEM'|'MoM';
  nLambda:number;
  testRange:'far_field'|'planar_nf'|'spherical_nf'|'catr';
  rangeM:number;
  eccMethod:'pattern'|'s_param'|'na';
  efficiency:number;
  gainMethod:'comparison'|'three_antenna'|'ota_substitution';
  targetSllDb:number;
  refDb:number;
}
export interface LabValues {
  S1:S1Preset; S2:S2Preset; S3:S3Preset; S4:S4Preset; S5:S5Preset; S6:S6Preset; S7:S7Preset;
  XL: NearFieldFocusingResult['params']; AI:ArrayInversionResult['params']; gain:GainPreset; plan:Plan;
}
export type Lab=keyof LabValues;
export type Design = Partial<LabValues>;
export const names:Record<Lab,string> = {S1:'S1 信道',S2:'S2 双振子',S3:'S3 阵列',S4:'S4 网格',S5:'S5 场地',S6:'S6 扫描',S7:'8.7 S7 校准',XL:'近场聚焦',AI:'盲区反演',gain:'8.6 S7 增益',plan:'验证计划'};
export const storeKey='em_ch08_design_v1';
export const encodeDesign=(data:Design)=>JSON.stringify(data,(_,v)=>v===Infinity?'∞':v);
const bounded=(x:unknown,min:number,max:number)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
// Persist parameters only. Reject damaged or oversized cache entries before they reach numerical solvers.
export function decodeDesign(raw:string|null):Design {
  try {
    if(!raw||raw.length>12000) return {};
    const d:Design=JSON.parse(raw,(k,v)=>k==='snrDb' && v==='∞'?Infinity:v);
    if(!d||typeof d!=='object'||Array.isArray(d)) return {};
    for(const key of Object.keys(d) as Lab[]) {
      const x=d[key];
      if(!Object.hasOwn(names,key)||!x||typeof x!=='object'||Array.isArray(x)) return {};
    }
    const {S1:a,S2:b,S3:c,S4:e,S5:f,S6:g,S7:h,plan:w,gain} = d;
    if(a&&(![1,2,3,4].includes(a.nt!)||![1,2,3,4].includes(a.nr!)||!['phase','identity','rician','ones','los_geom'].includes(a.mode!)||
      a.mode==='phase'&&(a.nt!==2||a.nr!==2)|| !bounded(a.phaseDeg,0,180)||!bounded(a.snrDb,-10,60)||!bounded(a.nRealizations,1,2000)||
      !bounded(a.kDb,-100,100)||!bounded(a.losSpacingM,.001,20))) delete d.S1;
    if(b&&(!bounded(b.dLambda,.029,.81)||!bounded(b.lossOhm,0,60)||!['3d','2d'].includes(b.scattering!)||!['conjugate','50ohm'].includes(b.matchMode!))) delete d.S2;
    if(c&&(!bounded(c.n,1,32)||!Number.isInteger(c.n)||!Array.isArray(c.interferers)||c.interferers.length>8||
      c.interferers.some(i=>!bounded(i.thetaDeg,-90,90)||!bounded(i.inrDb,-20,80))||
      !bounded(c.mu,0,.01)||!bounded(c.thetaSDeg,-90,90)||!bounded(c.steerErrorDeg,-60,60)||!bounded(c.diagLoading,0,100)||
      !['conventional','null_projection','mvdr','mvdr_sample','lms','nlms'].includes(c.algo!))) delete d.S3;
    if(e&&(!bounded(e.nLambda,2,100)||!bounded(e.courant,.01,2)||!bounded(e.freqGhz,.01,200)||!bounded(e.sizeLambda,.01,200)||!bounded(e.scaleNLambda,1,200)||!e.wiz||!e.checked)) delete d.S4;
    if(f&&(!bounded(f.daM,.001,20)||!bounded(f.rangeM,.01,500)||!bounded(f.freqGhz,.01,120)||!bounded(f.reflDb,-150,0)||!bounded(f.sourceBwDeg,0,360)||!['uniform','horn20','taylor40','ula16'].includes(f.aut!))) delete d.S5;
    if(g&&(!bounded(g.daLambda,1,56)||!bounded(g.probeDistLambda,.1,50)||!bounded(g.scanLambda,4,88)||!bounded(g.spacingLambda,.25,1)||!bounded(g.beamDeg,-90,90)||g.planAngleDeg!=null&&![30,45,60].includes(g.planAngleDeg)||!['uniform_sq','cosine_sq','circ_dish'].includes(g.autPreset!))) delete d.S6;
    if(h&&(!bounded(h.dutMag,0,1)||!bounded(h.dutPhaseDeg,-180,180)||!bounded(h.loadRlDb,15,60)||!bounded(h.e00Mag,0,1)||!bounded(h.e11Mag,0,1)||!bounded(h.trackPhaseDeg,-180,180)||
      [h.calShort,h.calOpen,h.calLoad].some(x=>x!=null&&(!Array.isArray(x)||x.length!==2||x.some(z=>!bounded(z,-3,3)))))) delete d.S7;
    if(gain&&![gain.gSghDbi,gain.deltaPDb,gain.dutMag,gain.sAbDb,gain.sAcDb,gain.sBcDb,gain.bias,gain.common,gain.gainDbi,gain.uncertaintyDb].every(Number.isFinite)) delete d.gain;
    if(w&&(!['W1','W2','W3'].includes(w.caseId)||!bounded(w.rangeM,.01,500)||!bounded(w.nLambda,2,100)||!bounded(w.efficiency,0,1)||!bounded(w.targetSllDb,1,90)||!bounded(w.refDb,0,1)||
      !['MoM','FEM','FDTD'].includes(w.cemMethod)||!['catr','spherical_nf','far_field','planar_nf'].includes(w.testRange)||
      !['na','pattern','s_param'].includes(w.eccMethod)||!['comparison','three_antenna','ota_substitution'].includes(w.gainMethod))) delete d.plan;
    if(d.XL&&(!bounded(d.XL.focalAngleDeg,-60,60)||!bounded(d.XL.user2RangeM,0,10000)||!bounded(d.XL.nElements,8,256)||!bounded(d.XL.freqGhz,1,120)||!bounded(d.XL.focalRangeM,.3,500))) delete d.XL;
    if(d.AI&&(!(Number.isFinite(d.AI.snrDb)||d.AI.snrDb===Infinity)||!bounded(d.AI.sampleCount,6,24)||!bounded(d.AI.obsHalfAngleDeg,15,80)||!bounded(d.AI.log10LambdaReg,-12,1))) delete d.AI;
    return d;
  } catch {return {}}
}

export function phoneResult(s:S2Preset) {
  const dLambda=s.dLambda ?? 20*3.5/299.792458;
  const coupled=analyzeCoupledDipoles({...s,dLambda});
  const ecc=eccFromEmbeddedPatterns(coupled,{nTheta:40,nPhi:90,scattering:s.scattering??'3d'}).ecc;
  const estimate=eccFromSParams(coupled.s11,coupled.s21,coupled.s21,coupled.s11).ecc;
  const mm=dLambda*299.792458/3.5, eta=coupled.etaTotalExact;
  const issues=[mm>20+1e-8?'间距超过 20 mm':'',eta<.6?'总效率低于 60%':'',ecc>.1?'方向图 ECC 超过 0.10':'',
    s.scattering==='2d'?'还缺三维散射对照':''].filter(Boolean);
  return {mm,eta,ecc,estimate,issues,reflection:coupled.s11Db};
}
export function linkResult(s:S1Preset){
  const {nt=2,nr=2,mode='phase',snrDb=20}=s;
  const run=simulateErgodicCapacity({...s,nt,nr,mode,snrDb,seed:20261201,dtM:s.losSpacingM,drM:s.losSpacingM,rangeM:100,lambdaM:.005});
  const sample=mimoCapacityFromH(run.sampleH,snrDb);
  const second=sample.singularValues[1]??0;
  return {second, contribution:sample.pipeCapacities[1]??0, mean:run.meanBpsHz,
    message:nt!==2||nr!==2?'请换回 2×2 与手机任务比较':second<1e-7?'两条消息无法唯一分开':(10**(snrDb/10)/nt)*second**2<1?'满秩，但第二模态信噪比低于 0 dB':'此样本有两个可分辨模态，仍需多场景验证'};
}
export function describe(d:Design) {
  const lines:Partial<Record<Lab,string>>={};
  const {S1:a,S2:b,S3:c,S4:e,S5:f,S6:g,S7:h,XL:x,AI:i,gain:y,plan:w}=d;
  if(a){
    const m=linkResult(a);
    lines.S1=`${a.nt}×${a.nr} · ${a.mode==='phase'?a.phaseDeg+'°':a.mode==='identity'?'单位阵':a.mode==='ones'?'全 1 阵':a.mode==='rician'?'散射信道 K = '+a.kDb+' dB，'+a.nRealizations+' 次':'视距间距 '+a.losSpacingM+' m'} · ${a.snrDb} dB · 样本 σ₂ = ${m.second.toFixed(4)}，第二路 ${m.contribution.toFixed(3)} bit/s/Hz。${m.message}。`;
  }
  if(b){
    const r=phoneResult(b);
    lines.S2=`${r.mm.toFixed(2)} mm · ${b.lossOhm} Ω · ${b.matchMode==='50ohm'?'50 Ω 直连':'共轭匹配'} · ${b.scattering==='3d'?'三维':'二维'} · S₁₁ = ${r.reflection.toFixed(2)} dB · η = ${(r.eta*100).toFixed(1)}% · 方向图 ECC ${r.ecc.toFixed(4)}，S 参数估计 ${r.estimate.toFixed(4)}。${r.issues.join('、')||'参照模型达标，待整机验证'}。`;
  }
  if(c) lines.S3=`${c.n} 元 · ${c.algo} · ${c.interferers?.length} 个干扰源 · ${c.algo==='lms'||c.algo==='nlms'?'末次权值':'输出'} SINR ${c.sinrDb!=null&&c.sinrDb>-90?c.sinrDb.toFixed(2)+' dB':'发散'}${typeof c.windowAvgSinrDb==='number'?' · 最后 200 步均值 '+c.windowAvgSinrDb.toFixed(2)+' dB':''}`;
  if(e) lines.S4=`一维网格 λ/${e.nLambda} · S = ${e.courant} · ${e.courant!>1?'超出稳定边界':'20λ 相位偏差 '+Math.abs(fdtdDispersionFormula(e.nLambda!,e.courant!,20).phaseErrDegOverDist).toFixed(1)+'°'}`;
  if(f) lines.S5=`${f.freqGhz} GHz · ${f.daM} m · ${f.mode==='catr'?'紧缩场':'直接测距 '+f.rangeM+' m'} · 远场参考 ${farFieldDistanceM(f.daM!,f.freqGhz!).toFixed(1)} m · 反射 ${f.reflDb} dB`;
  if(g) lines.S6=`口径 ${g.daLambda?.toFixed(2)}λ · 探距 ${g.probeDistLambda?.toFixed(2)}λ · 扫宽 ${g.scanLambda}λ · 间距 ${g.spacingLambda}λ · ${g.phaseLost?'仅幅度':'保留复场'} · 指向 ${g.beamDeg}°`;
  if(h) lines.S7=`|Γ| = ${h.dutMag?.toFixed(3)} · ${h.calibrated?'已做 SOL':'未完成 SOL'} · 复误差 ${h.residual?.toFixed(4)}`;
  if(y) lines.gain=`|Γ| = ${y.dutMag.toFixed(3)} · ${y.gainDbi.toFixed(2)} ± ${y.uncertaintyDb.toFixed(2)} dBi（k = 1）`;
  if(x) lines.XL=`${x.freqGhz} GHz · ${x.nElements} 元 · 聚焦 ${x.focalRangeM} m`;
  if(i) lines.AI=`观测 ±${i.obsHalfAngleDeg}° · ${i.sampleCount} 点 · SNR ${isFinite(i.snrDb)?i.snrDb:'∞'} dB · log₁₀ α = ${i.log10LambdaReg}`;
  if(w) lines.plan=`${w.caseId} · ${w.cemMethod} · λ/${w.nLambda} · ${w.testRange} · ${w.gainMethod}`;
  return lines;
}
