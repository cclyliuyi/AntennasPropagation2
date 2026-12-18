import { farFieldDistanceM, reflectionRippleDb, requiredReflectivityForSllDb } from '../../kernel/mimo/index.ts';
import { phoneResult } from './design.ts';
import type { S2Preset } from '../../components/ch08/S2CouplingEccBench.tsx';

export function spacingExercise(s:S2Preset) {
  const {eta,ecc} = phoneResult(s);
  const reference = s.lossOhm === 0 && s.matchMode === 'conjugate' && s.scattering === '3d';
  const firstStep = Math.abs((s.dLambda ?? 0)-.2) < 1e-9;
  return {eta, ecc, reference, firstStep, passed: reference && firstStep && eta >= .8 && ecc <= .1};
}

const minRange = farFieldDistanceM(1.2,12);
const maxReflection = requiredReflectivityForSllDb(30,1,'both');

function spacingAt(mm:number) {
  const {eta,ecc} = phoneResult({dLambda:mm*3.5/299.792458,lossOhm:0,matchMode:'conjugate',scattering:'3d'});
  return {eta,ecc,ok:eta>=.8 && ecc<=.1};
}

// Require both feasibility and the requested boundary. Accept extra precision
// on the safe side so long as one 0.1-unit step back would violate the limit.
export function assessMeasurement(id:'C1'|'C2'|'C3'|'C4', input:string) {
  const v=Number(input);
  if (!input.trim() || !Number.isFinite(v)) return {ok:false, detail:'请先填入数值。'};
  if (id==='C4') return {ok:Math.abs(v-18.72)<=.25,detail:''};
  let feasible:boolean, tight:boolean, detail:string;
  if (id==='C1') {
    if (v<2.57 || v>68.53) return {ok:false, detail:'请在 S2 的间距范围内选择。'};
    const r=spacingAt(v);
    feasible=r.ok;
    tight=!spacingAt(v-.1).ok;
    detail=`总效率 ${(100*r.eta).toFixed(4)}%，方向图 ECC ${r.ecc.toFixed(4)}。`;
  } else if (id==='C2') {
    feasible=v>=minRange;
    tight=v-.1<minRange;
    detail=`距远场起点${feasible?'多出':'还差'} ${Math.abs(v-minRange).toFixed(4)} m。`;
  } else {
    feasible=v<=maxReflection;
    tight=v+.1>maxReflection;
    const ripple=reflectionRippleDb(v+30);
    detail=v>=-30 ? '杂散场已经不小于副瓣场。' :
      `相长误差 +${ripple.plusDb.toFixed(4)} dB，相消误差 ${ripple.minusDb.toFixed(4)} dB。`;
  }
  const advice = !feasible ? '未满足约束。' : !tight ? '已满足约束，向边界再靠近 0.1 个单位仍然合格。' : '';
  return {ok:feasible && tight,detail:detail+advice};
}
