import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { Formula } from '../../components/Formula.tsx';
import {
  CH08_DERIVATIONS, CH08_MICRO_CHECKS, CH08_MISCONCEPTIONS, CH08_WORKSHOP_CASES,
} from '../../data/ch08Data.ts';
import { runArrayInversionComparison } from '../../kernel/aiPhysics/arrayInversion.ts';
import {
  analyzeCoupledDipoles, eccFromEmbeddedPatterns, eccFromSParams,
  runLms, buildChannelMatrix, mimoCapacityFromH, buildCovariance, conventionalWeights,
  mvdrWeights, computeOutputSinrDb, fdtdDispersionFormula, finiteRangeAperturePattern,
  farFieldDistanceM, planNearFieldScan, reflectionRippleDb,
  DEFAULT_VNA_ERRORS, cDb, cPolar, rawFromTrueGamma, gainComparison, threeAntennaGain,
} from '../../kernel/mimo/index.ts';
import { DerivationNotes } from './DerivationNotes.tsx';

const sample = (id:string) => renderToStaticMarkup(
  <DerivationNotes id={id} initiallyOpen>{Number(id.slice(1))<=7 && <div id={'deriv-'+id}>原有演算</div>}</DerivationNotes>,
);
const notes = Array.from({length:10}, (_,i) => sample('D'+(i+1)));
const check = (n:number) => notes[n-1].split('动手核对')[1];

test('8.1–8.8 详细推导按需加载、每讲标出关键一步，新旧演算共用唯一锚点，所有公式都能排版', () => {
  for (const [i,full] of notes.entries()) {
    const id = 'D'+(i+1);
    const initial = renderToStaticMarkup(<DerivationNotes id={id}><div>原有演算</div></DerivationNotes>);
    assert.match(initial, /<summary>.*详细推导.*？<\/summary>/);
    assert.doesNotMatch(initial, /katex|原有演算|<h4>/);
    assert.ok(initial.includes('id="deriv-'+id+'"'));
    assert.equal(full.split('id="deriv-'+id+'"').length,2,id);
    assert.equal(full.match(/关键一步/g)?.length,1,id);
    assert.doesNotMatch(full,/katex-error/);
    const formulas = full.match(/class="formula-display-fit"/g)?.length ?? 0;
    assert.ok(formulas >= 5,id);
    assert.equal(full.match(/class="katex-display"/g)?.length,formulas,id);
    assert.ok(check(i+1).includes('收起详细推导'));
    assert.equal(check(i+1).includes('原有演算'),i<7);
  }
  for (const derivation of Object.values(CH08_DERIVATIONS)) {
    for (const step of derivation.steps) {
      const html = renderToStaticMarkup(<Formula display tex={step.tex}/>);
      assert.match(html,/class="katex-display"/,derivation.id+step.id);
      assert.doesNotMatch(html,/katex-error/);
    }
  }
  assert.equal(sample('D11'),'');
  assert.equal(sample('constructor'),'');
});

test('8.6 增益与 8.7 反射校准的题目和预设各自回到对应位置', () => {
  const { D2,D5,D7 } = CH08_DERIVATIONS;
  assert.equal(D7.section,'8.7');
  assert.equal(CH08_MISCONCEPTIONS.find(m=>m.id==='M8')?.section,'8.7');
  assert.equal(CH08_MICRO_CHECKS.find(m=>m.id==='MC-15')?.section,'8.7');
  assert.equal(CH08_MICRO_CHECKS.find(m=>m.id==='MC-16')?.section,'8.6');
  for (const s of D7.steps.filter(s=>s.sandboxPreset)) {
    assert.equal(s.sandboxPreset?.dutMag,.2);
    assert.equal(s.sandboxPreset?.dutPhaseDeg,40);
  }
  for (const s of D2.steps.filter(s=>s.sandboxPreset)) {
    assert.equal(s.sandboxPreset?.scattering,'3d');
    assert.equal(s.sandboxPreset?.matchMode,'conjugate');
  }
  for (const s of D5.steps.filter(s=>s.sandboxPreset)) {
    assert.equal(s.sandboxPreset?.mode,'far_field');
    assert.equal(s.sandboxPreset?.aut,'uniform');
  }
});

test('8.1、8.8 同一套相位对照下，区分满秩、第二路传输能力和未归一化全 1 矩阵', () => {
  const phase = (phaseDeg:number) => mimoCapacityFromH(buildChannelMatrix(2,2,'phase',{phaseDeg}),20);
  for (const a of [0,90,180]) {
    const expected = Math.log2(2601-2500*Math.cos(a*Math.PI/360)**2);
    assert.ok(Math.abs(phase(a).capacityBpsHz-expected)<1e-9);
    assert.ok(notes[0].includes(expected.toFixed(2)));
  }
  const raw = mimoCapacityFromH(buildChannelMatrix(2,2,'ones'),20);
  assert.ok(check(1).includes(raw.capacityBpsHz.toFixed(2)));
  assert.ok(notes[9].includes(phase(5).pipeCapacities[1].toFixed(3)));
});

test('8.1 G1 无耗训练和 8.8 W1 手机筛选使用不同效率门槛，含损耗样例按方向图核验', () => {
  const lossy = analyzeCoupledDipoles({ dLambda:.1,lossOhm:30 });
  const estimate = eccFromSParams(lossy.s11,lossy.s21,lossy.s21,lossy.s11);
  assert.ok(check(2).includes(estimate.ecc.toFixed(3)));
  assert.ok(check(2).includes(eccFromEmbeddedPatterns(lossy).ecc.toFixed(3)));
  assert.ok(check(2).includes((100*lossy.etaTotalExact).toFixed(1)+'%'));
  const training = analyzeCoupledDipoles({ dLambda:.2,lossOhm:0 });
  assert.ok(check(2).includes((100*training.etaTotalExact).toFixed(1)+'%'));
  const phone = analyzeCoupledDipoles({ dLambda:20*3.5/299.792458,lossOhm:30 });
  assert.ok(notes[9].includes((100*phone.etaTotalExact).toFixed(1)));
  assert.ok(notes[9].includes(eccFromEmbeddedPatterns(phone).ecc.toFixed(4)));
  assert.match(notes[9],/60%.*80%/);
});

test('8.2、8.3 理想协方差与固定传播距离下，读数来自实验内核', () => {
  const c = buildCovariance({n:8,dLambda:.5,thetaSDeg:0,snrDb:0,interferers:[{thetaDeg:20,inrDb:30}]});
  for (const w of [conventionalWeights(c.aS),mvdrWeights(c.rTotal,c.aS)]) {
    const sinr = computeOutputSinrDb(w,c.aS,c.sigmaS2,c.rIn);
    assert.ok(check(3).includes(sinr.toFixed(2).replace('-','−')));
  }
  for (const n of [10,20]) {
    assert.ok(check(4).includes(fdtdDispersionFormula(n,.5,10).phaseErrDegPer10Lam.toFixed(2)+'°'));
  }
});

test('8.4 静区误差取相长和相消中较严的一侧。扫描点数计入两个端点', () => {
  const r = farFieldDistanceM(.3,10);
  const pat = finiteRangeAperturePattern({daM:.3,freqGhz:10,rangeM:r/2});
  assert.ok(check(5).includes(pat.firstNullLevelDb.toFixed(1).replace('-','−')));
  const threshold = 20*Math.log10(1-10**(-1/20))-30;
  const bounds = reflectionRippleDb(threshold+30);
  assert.ok(Math.abs(bounds.minusDb+1)<1e-9 && bounds.plusDb < 1);
  assert.ok(check(5).includes(Math.abs(threshold).toFixed(2)));
  assert.ok(CH08_WORKSHOP_CASES.find(c=>c.id==='W3')?.keyTradeoffs.join('').includes(Math.abs(threshold).toFixed(2)));
  const scan = planNearFieldScan({daM:1.2,freqGhz:12,probeDistM:.15,targetValidAngleDeg:30,spacingLambda:.5});
  assert.ok(notes[5].includes(scan.scanSizeM.toFixed(4)));
  assert.ok(notes[5].includes(String(scan.pointsPerAxis)));
});

test('8.5、8.6、8.8 盲区复场误差、校准增益和差值不确定度均能按实验重算', () => {
  const inv = runArrayInversionComparison({});
  for (const model of [inv.physicsMetrics,inv.blackBoxMetrics]) {
    assert.ok(check(8).includes(model.extrapRmse.toFixed(3)));
  }
  const known = cPolar(.2,40);
  for (const v of [known,rawFromTrueGamma(known,DEFAULT_VNA_ERRORS)]) {
    assert.ok(check(7).includes(cDb(v).toFixed(2).replace('-','−')));
  }
  const gains = threeAntennaGain({sAbDb:-32,sAcDb:-35,sBcDb:-38,freqGhz:10,rangeM:5});
  for (const v of [gains.gADbi,gains.gBDbi,gains.gCDbi]) assert.ok(notes[8].includes(v.toFixed(2)));
  const g = gainComparison({gSghDbi:15,deltaPDb:-2.4,gammaAutMag:.2,gammaSghMag:.08,applyMismatchCorrection:true});
  const start = gainComparison({gSghDbi:15,deltaPDb:-2.4,gammaAutMag:.3,gammaSghMag:.08,applyMismatchCorrection:true});
  assert.ok(check(9).includes(start.gainDbi.toFixed(2)));
  assert.ok(check(9).includes(g.gainDbi.toFixed(2)));
  assert.ok(check(9).includes(g.expandedK2Db.toFixed(2)));
  for (const common of [0,.25]) {
    assert.ok(notes[9].includes((2*Math.sqrt(2*(g.uncertaintyDb**2-common**2))).toFixed(2)));
  }
});

test('8.2 同一批训练样本能分出步长太小、达标与发散三种情况', () => {
  const scene = { n:8, dLambda:.5, thetaSDeg:0, snrDb:0, steerErrorDeg:0,
    interferers:[{thetaDeg:30,inrDb:20}] };
  const [slow,steady,unstable] = [-5,-3.5,-2.35].map(step => runLms({
    scene, mu:10 ** step, iters:1000, seed:20261203, windowStart:800, windowEnd:1000,
  }));
  assert.ok(!slow.diverged && slow.windowAvgSinrDb < 5.8);
  assert.ok(!steady.diverged && steady.windowAvgSinrDb >= 5.8);
  assert.ok(unstable.diverged);
});

test('8.3 延长路径后重查相位误差，8.6 仅改变 AB 得到三副天线的增益增量', () => {
  const error = (n: number,d: number) => Math.abs(fdtdDispersionFormula(n,.5,d).phaseErrDegOverDist);
  assert.ok(error(29,20) > 10 && error(30,20) < 10);
  assert.equal(error(32,20).toFixed(2),'8.71');
  assert.equal(error(32,40).toFixed(2),'17.42');
  const [a,b] = [-32,-30].map(sAbDb => threeAntennaGain({sAbDb,sAcDb:-35,sBcDb:-38,freqGhz:10,rangeM:5}));
  assert.deepEqual([b.gADbi-a.gADbi,b.gBDbi-a.gBDbi,b.gCDbi-a.gCDbi],[1,1,-1]);
});
