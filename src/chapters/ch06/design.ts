import { C0 } from '../../kernel/constants.ts';
import { analyzeReflector } from '../../kernel/aperture/reflector.ts';
import { analyzePyramidalHorn, optimumHornDesign, WAVEGUIDE_PRESETS } from '../../kernel/aperture/horn.ts';
import { blockageEfficiency, ruzeEfficiency, ruzeLossDb } from '../../kernel/aperture/ruze.ts';
import { traceDualReflector } from '../../kernel/aperture/dual.ts';
import { reflectorPhaseEfficiency } from '../../components/ch06/reflectorFocus.ts';
import type { S3HornState } from '../../components/ch06/S3HornBench.tsx';
import type { S4ReflectorState } from '../../components/ch06/S4ReflectorBench.tsx';
import type { S6DualState } from '../../components/ch06/S6DualReflector.tsx';
import type { S5ToleranceState } from '../../components/ch06/S5ToleranceBlockage.tsx';

export const archLabels = {
  prime: '前馈抛物面', offset: '偏置抛物面', cassegrain: '卡塞格伦', gregorian: '格里高利',
  reflectarray: '平面反射阵', horn: '角锥喇叭',
};

export interface DesignSpec {
  caseId: string;
  title: string;
  arch: keyof typeof archLabels;
  freqGhz: number;
  targetGainDbi: number;
  diameterM: number;
  assumedEta: number;
  fOverD: number;
  feedN: number;
  epsMm: number;
  blockRatio: number;
  etaPhase: number;
  etaOhmic: number;
  axialLambda: number;
  lateralLambda: number;
  e: number;
  dsOverD: number;
  offsetClearance: number;
  hornA: number;
  hornB: number;
  hornP: number;
  guide: S3HornState['waveguide'];
  fragileNote: string;
}
const common = {
  axialLambda: 0, lateralLambda: 0, e: 2, dsOverD: .14, offsetClearance: .12,
  guide: 'WR-90' as const, hornA: 134, hornB: 104, hornP: 156.5,
};
export const OFFICIAL_CASES: Record<'W1' | 'W2' | 'W3', DesignSpec> = {
  W1: {
    ...common, caseId:'W1', title:'屋顶卫星接收天线', freqGhz:12, targetGainDbi:36, assumedEta:.65,
    diameterM:.65, arch:'offset', fOverD:.6, feedN:6.2, epsMm:.4, blockRatio:0, etaPhase:.96, etaOhmic:.96,
    fragileNote:'',
  },
  W2: {
    ...common, caseId:'W2', title:'标准增益角锥喇叭', freqGhz:10, targetGainDbi:20, assumedEta:.51,
    diameterM:.134, arch:'horn', fOverD:.5, feedN:4, epsMm:.05, blockRatio:0, etaPhase:1, etaOhmic:.99,
    fragileNote:'',
  },
  W3: {
    ...common, caseId:'W3', title:'70 m 深空站升级 Ka 波段', freqGhz:32, targetGainDbi:84, assumedEta:.55,
    diameterM:70, arch:'cassegrain', fOverD:.42, feedN:14, epsMm:.6, blockRatio:.11, etaPhase:.95, etaOhmic:.97,
    e:1.25, dsOverD:.11, fragileNote:'',
  },
};
export const pressure: DesignSpec = { ...OFFICIAL_CASES.W1, caseId:'TEST', title:'安装空间受限的接收天线', diameterM:.6, targetGainDbi:38 };
export const isClear = (s: DesignSpec) => ['offset','reflectarray','horn'].includes(s.arch);
export const isMirror = (s: DesignSpec) => s.arch !== 'horn' && s.arch !== 'reflectarray';
export const effectiveBlock = (s: DesignSpec) => isClear(s) ? 0 : s.blockRatio;
export const focusState = (s: DesignSpec) => ({
  diameterM: s.diameterM, freqGhz: s.freqGhz, fOverD: s.fOverD, n: s.feedN,
  axialLambda: s.axialLambda, lateralLambda: s.lateralLambda,
});

// An estimate for the specified axis. Keep pointing error separate from the residual phase budget.
export function evaluateDesign(s: DesignSpec) {
  const lambdaM = C0 / (s.freqGhz * 1e9);
  const horn = s.arch === 'horn';
  const guide = WAVEGUIDE_PRESETS[s.guide];
  const hornModel = horn ? analyzePyramidalHorn(guide.aMm, guide.bMm, s.hornA, s.hornB, s.hornP, s.freqGhz) : null;
  const area = horn ? s.hornA * s.hornB * 1e-6 : Math.PI * s.diameterM ** 2 / 4;
  const required = lambdaM ** 2 * 10 ** (s.targetGainDbi / 10) / (4 * Math.PI);
  const reqEta = required / area;
  const areaLimitDbi = 10 * Math.log10(4 * Math.PI * area / lambdaM ** 2);
  const reqDiameterM = 2 * Math.sqrt(required / (Math.PI * s.assumedEta));
  const refl = analyzeReflector(s.fOverD, s.feedN, s.diameterM, s.freqGhz, false);
  const etaSpill = horn ? 1 : refl.etaS;
  const etaIllum = horn ? 8 / Math.PI ** 2 : refl.etaT;
  const etaFocus = isMirror(s) && (s.axialLambda || s.lateralLambda) ? reflectorPhaseEfficiency(focusState(s)) : 1;
  const phase = hornModel ? hornModel.etaAp / etaIllum : s.etaPhase * etaFocus;
  const blk = blockageEfficiency(effectiveBlock(s));
  const ruzeLoss = horn ? 0 : ruzeLossDb(s.epsMm, s.freqGhz);
  const etaRuze = horn ? 1 : ruzeEfficiency(s.epsMm, s.freqGhz);
  const base = etaSpill * etaIllum * phase * blk.etaB * s.etaOhmic;
  const etaTotal = base * etaRuze;
  // Evaluate the loss in dB before exponentiation underflows at extreme frequency and RMS.
  const finalGainDbi = areaLimitDbi + 10 * Math.log10(base) - ruzeLoss;
  const marginDb = finalGainDbi - s.targetGainDbi;
  const span = horn ? Math.hypot(s.hornA,s.hornB) / 1000 : s.diameterM;
  const maxEps = base > 0 && base >= reqEta ? lambdaM * 1000 * Math.sqrt(Math.log(base / reqEta)) / (4 * Math.PI) : null;
  return { lambdaM, area, required, reqEta, reqDiameterM, areaLimitDbi, etaTotal, etaRuze, ruzeLoss, etaSpill, etaIllum,
    phase, etaFocus, blk, finalGainDbi, marginDb, refl, hornModel, maxEps, effective: area * etaTotal,
    daLambda: s.diameterM / lambdaM, farFieldM: 2 * span ** 2 / lambdaM,
    hpbwEstDeg: horn ? 56 * lambdaM * 1000 / s.hornB : 70 * lambdaM / s.diameterM };
}

export function withBlock(s:DesignSpec, value:number) {
  if (isClear(s)) return {...s,blockRatio:0};
  if (Math.abs(s.blockRatio-value)<1e-9) return s;
  const dsOverD=s.arch==='prime'?Math.min(.95,value*2):value;
  return refit({...s,dsOverD});
}
export function refit(s: DesignSpec):DesignSpec {
  if (s.arch==='horn'||s.arch==='reflectarray') return s;
  return fromGeometry(s,{type:s.arch,fOverD:s.fOverD,e:s.e,dsOverD:s.dsOverD,
    offsetClearance:s.offsetClearance,showEquivParabola:true});
}
export function canAdopt(s: DesignSpec) {
  return s.blockRatio >= 0 && s.blockRatio<=.95;
}

export function fromFocus(s: DesignSpec, v: S4ReflectorState): DesignSpec {
  return refit({ ...s, fOverD: v.fOverD, feedN: v.n, diameterM:v.diameterM, freqGhz:v.freqGhz,
    axialLambda:v.axialLambda ?? 0, lateralLambda:v.lateralLambda ?? 0 });
}
export function fromGeometry(s: DesignSpec, v: S6DualState): DesignSpec {
  const t = traceDualReflector(v.type, v.fOverD, v.e, v.dsOverD, v.offsetClearance, 11);
  return { ...s, arch:v.type, fOverD:v.fOverD, blockRatio:t.dsOverD, dsOverD:v.dsOverD, e:v.e, offsetClearance:v.offsetClearance };
}
export function toTolerance(s: DesignSpec) {
  const r = evaluateDesign(s);
  return {freqGhz:s.freqGhz, diameterM:s.diameterM, epsMm:s.epsMm, blockRatio:effectiveBlock(s),
    etaSpill:r.etaSpill, etaIllum:r.etaIllum, etaPhase:r.phase, etaOhmic:s.etaOhmic};
}
export function fromTolerance(s: DesignSpec, v: S5ToleranceState): DesignSpec {
  return { ...withBlock(s,v.blockRatio), diameterM:v.diameterM, freqGhz:v.freqGhz, epsMm:v.epsMm };
}

export function hornTrial(v: S3HornState) {
  const wg = WAVEGUIDE_PRESETS[v.waveguide];
  const dims = v.mode === 'optimum' ? optimumHornDesign(v.targetGainDbi,wg.aMm,wg.bMm,v.freqGhz) :
    v.mode === 'sweep' ? { a1Mm: Math.max(wg.aMm+2,1.288*v.b1Mm), b1Mm:v.b1Mm, pMm:v.pMm } : v;
  return { ...OFFICIAL_CASES.W2, freqGhz:v.freqGhz, guide:v.waveguide, hornA:dims.a1Mm, hornB:dims.b1Mm,
    hornP:dims.pMm, diameterM:dims.a1Mm / 1000, targetGainDbi:v.targetGainDbi, etaOhmic:1 };
}

export type Portfolio = { current: DesignSpec; previous?: DesignSpec; source: string };
export const designKey = 'em_ch06_design_v1';
export function recoverDesign(raw: string | null): Portfolio {
  const fallback = {current:OFFICIAL_CASES.W1,source:'W1 起点'};
  if (!raw) return fallback;
  const valid = (v: DesignSpec) => {
    if (!v || !Object.hasOwn(archLabels,v.arch) || !Object.hasOwn(WAVEGUIDE_PRESETS,v.guide)) return false;
    const bounds = {
      freqGhz:[.1,1000], targetGainDbi:[0,120], diameterM:[.001,500], assumedEta:[.01,1],
      fOverD:[.2,1.2], feedN:[0,100], epsMm:[0,20], blockRatio:[0,.95], etaPhase:[0,1], etaOhmic:[0,1],
      axialLambda:[-1,1], lateralLambda:[-1,1], e:[1.01,6], dsOverD:[0,.95], offsetClearance:[0,.6],
      hornA:[.01,1e5], hornB:[.01,1e5], hornP:[.01,1e5],
    };
    return Object.entries(bounds).every(([k,[lo,hi]]) => {
      const n = v[k as keyof DesignSpec];
      return typeof n === 'number' && Number.isFinite(n) && n >= lo && n <= hi;
    }) && [v.caseId,v.title,v.fragileNote].every(t => typeof t === 'string');
  };
  try {
    const data = JSON.parse(raw);
    if (valid(data?.current) && typeof data.source === 'string') return { current:data.current,
      previous: valid(data.previous) ? data.previous : undefined, source:data.source };
  } catch { /* The original exercise records are independent of the design. */ }
  return fallback;
}

// Follow a newly adopted design only if this bench has no independent experiment in progress.
// Display-only fields (ray count, zoom, Monte Carlo etc.) belong to each bench.
export function followDesign<T extends object>(local:T, before:Partial<T>, after:Partial<T>):T {
  const keys = Object.keys(before) as (keyof T)[];
  if (keys.some(k=>local[k]!==before[k])) return local;
  if (keys.every(k=>local[k]===after[k])) return local;
  return {...local,...after};
}

export function feedExercise(s: {fOverD:number; axialLambda?:number; lateralLambda?:number}, etaProduct:number) {
  const focused = !s.axialLambda && !s.lateralLambda;
  const geometry = Math.abs(s.fOverD - .5) < 1e-9;
  return { focused, geometry, passed: focused && geometry && etaProduct >= .81 };
}
