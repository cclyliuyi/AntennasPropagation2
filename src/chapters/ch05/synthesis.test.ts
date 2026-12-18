import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// 直接执行网页及离线版共用的内核与 S5 纯计算段，避免在测试里再写一套合成算法。
const source = readFileSync(new URL('../../../public/assets/aistudio/app_40ff1ce5.js', import.meta.url), 'utf8');
const core = source.slice(0, source.indexOf('/* ==== ui.js'));
const studio = source.slice(source.indexOf('  function synthesize(s)'), source.indexOf('  UI.SB.S5 ='));
const { K, synthesize, designCheck } = runInNewContext(core + '\nconst K = EM;\n' + studio + '\n({ K, synthesize, designCheck })');
const plan = {
  N: 16, d: 0.5, theta0: 0, weight: 'uniform', sll: 30, nbar: 4, P: 0,
  sigma_a_db: 0, sigma_phi_deg: 0, f_ratio: 1, seed: 1, nulls: [], trims: {}, failed: [],
};
const evaluate = (changes = {}) => {
  const state = { ...plan, ...changes };
  const model = synthesize(state);
  return { ...model, review: designCheck(state, model) };
};
const close = (v: number, target: number, tol = 1e-7) =>
  assert.ok(Math.abs(v - target) < tol, `${v} ≠ ${target}`);

describe('5.11 原 S5 线阵综合', () => {
  it('无修改时与旧内核一致，10 GHz 设计核验始终重算法向指标', () => {
    const { mt, D, etaT } = evaluate();
    close(D, 16);
    close(mt.hpbw, 6.35873, 1e-4);
    close(etaT, 1);
    for (const theta0 of [-60, 0, 60]) {
      const s = { ...plan, theta0, weight: 'cheb', P: 4 };
      const r = evaluate(s), old = K.evalLinear(s);
      close(r.mt.hpbw, old.mt.hpbw, 1e-5);
      close(r.D, old.D, 1e-5);
      close(r.review.hpbw, 7.98, .005);
      close(r.review.sll, -30, .005);
      if (theta0) close(Math.abs(r.mt.thetaPeak), 59.49, .005);
      assert.equal(r.review.clear, true);
    }
  });

  it('间距恰到上限时端点算栅瓣，不能把临界方案判为合格', () => {
    const limit = 1 / (1 + Math.sin(Math.PI / 3));
    assert.equal(evaluate({ d: limit - 1e-6 }).review.clear, true);
    const end = evaluate({ d: limit, theta0: 60 });
    assert.equal(end.review.clear, false);
    assert.equal(end.glIn.length, 1);
    close(end.glIn[0].theta, -90, .01);
    assert.equal(end.tied, true);
    assert.equal(evaluate({ d: .7, theta0: 30 }).glIn.length, 1);
  });

  it('逐元幅相直接参与复数叠加，移位只改变传播路程，真时延另计', () => {
    const r = evaluate({ N: 2, trims: { 1: { amp: .5, phase: 90, offset: .2 } } });
    close(r.w.re[1], 0);
    close(r.w.im[1], .5);
    close(r.x[1] - r.x[0], .6);
    close(K.afAbs(r.w, r.x, 0), Math.sqrt(1.25));
    close(r.mt.uPeak, -1 / 2.4, 1e-5);
    assert.equal(r.review.clear, null);
    assert.equal(r.nonuniform, true);
    const shifted = evaluate({ theta0: 30, f_ratio: 1.1 });
    close(shifted.mt.uPeak, .5 / 1.1, 1e-5);
    close(evaluate({ theta0: 30, f_ratio: 1.1, ttd: true }).mt.uPeak, .5, 1e-5);
  });

  it('C1 两个约束的连续复权能相消，量化与故障均可能填平零陷', () => {
    const s = { theta0: 15, nulls: [-20, 45] };
    const ideal = evaluate(s), coarse = evaluate({ ...s, P: 2 }), failed = evaluate({ ...s, failed: [3] });
    for (const angle of s.nulls) {
      const u = Math.sin(angle * Math.PI / 180);
      close(K.afAbs(ideal.w, ideal.x, u), 0);
      assert.ok(K.afAbs(coarse.w, coarse.x, u) > 1e-3);
      assert.ok(K.afAbs(failed.w, failed.x, u) > 1e-3);
    }
    close(failed.w.re[3], 0);
    close(failed.w.im[3], 0);
    assert.equal(failed.review.clear, null);
  });

  it('重复约束、消除唯一主波束或只剩一个有效阵元时不给出虚假读数', () => {
    for (const s of [{ nulls: [20, 20] }, { nulls: [0] }, { N: 2, failed: [0] }, { N: 2, failed: [0, 1] }]) {
      const r = evaluate(s);
      assert.ok(r.invalid);
      assert.equal(r.mt, undefined);
      assert.equal(r.review.hpbw, null);
      assert.equal(r.review.sll, null);
      assert.equal(r.review.clear, null);
    }
  });

  it('零陷靠近目标时，不能用峰值代替目标方向性', () => {
    const near = evaluate({nulls: [2]});
    const far = evaluate({nulls: [20]});
    close(10 * Math.log10(near.targetD / 16), -6.37, .01);
    close(10 * Math.log10(near.D / 16), -1.36, .01);
    close(near.mt.thetaPeak, -3.18, .01);
    close(10 * Math.log10(far.targetD / 16), -.03534, .0001);
  });
});

describe('第五章正文对照使用嵌入页的实际参数', () => {
  const html = readFileSync(new URL('../../../public/ch05/index.html', import.meta.url), 'utf8');
  const actions = (n: number, id: string) =>
    [...html.split('id="s5-' + n + '"')[1].split('</section>')[0].matchAll(/data-sbset='([^']+)'/g)]
      .map(m => JSON.parse(m[1])).filter(a => a.sb === id).map(a => a.state);
  it('5.12 的等幅阵锁定斜视后的主分支，不把搜索窗口边缘当作峰顶', () => {
    const trials = actions(12, 'S5').filter(s => s.N === 16 && s.theta0 === 30 && s.d === .5 && s.weight === 'uniform' && s.P === 0);
    assert.equal(trials.length, 3);
    for (const [i, s] of trials.entries()) {
      const r = K.evalLinear({ N:s.N, d:s.d, theta0:s.theta0, fRatio:s.f_ratio, ttd:s.ttd });
      close(r.mt.thetaPeak, [30, Math.asin(.4)*180/Math.PI, 30][i], .001);
      close(r.etaT, 1, 1e-6);
    }
  });
  it('5.2 只转单元不动探针，5.3 保持转角才会多绕一圈', () => {
    const [y,x] = actions(2,'S2');
    assert.deepEqual({...y,element:'dipole_x'},x);
    assert.equal(y.probeTheta,90);
    const turns=actions(3,'S3').map(s => s.N*s.psi_cursor/(2*Math.PI));
    assert.deepEqual(turns,[1,2,1]);
  });
});

describe('嵌入页里的长度、峰数和功率参照', () => {
  const page = readFileSync(new URL('../../../public/ch05/index.html',import.meta.url),'utf8');
  it('5.3 S9 按首尾位置算测距，按取样长度算零点，5.11 仍给出实测跨度', () => {
    const {span,sampled,rff,firstNullDeg}=K.lineDistances(16,.5);
    close(span,7.5);
    close(sampled,8);
    close(rff,112.5);
    close(K.edgePhaseErrDeg(span,rff),22.5);
    const array=evaluate();
    close(span,array.x0[15]-array.x0[0]);
    close(span*K.C0/1e7,224.84,.01);
    close(firstNullDeg,K.deg(Math.asin(array.mt.uNull[1])),.0001);
    assert.match(page,/112\.5λ.*224\.8 mm.*128λ/);
    const example=page.match(/data-sbset='([^']+)'[^>]*>打开 5\.1 的误差计/);
    assert.ok(example);
    const {N,d,r_ratio}=JSON.parse(example[1]).state;
    close(K.lineDistances(N,d).rff*r_ratio*343/4000,1);
  });
  it('5.4 P3 以两个端射方向都计入的等高峰为准', () => {
    const data=readFileSync(new URL('../../../public/assets/aistudio/data_3abc7c9d.js',import.meta.url),'utf8');
    const q=runInNewContext(data+';window.CH5.predict.P3',{window:{}});
    assert.match(q.prompt,/0\.50λ.*1\.00λ.*等高.*±90°/);
    assert.equal(q.answer,'变多');
    const {N,d,beta}=q.show.state;
    assert.equal(beta,0);
    const peaks=(spacing:number)=>K.evalLinear({N,d:spacing,theta0:0}).mt.grating
      .filter((p:{peakInside:boolean})=>p.peakInside);
    assert.equal(peaks(.5).length,0);
    assert.equal(peaks(d).length,2);
    close(peaks(d)[0].theta,-90);
    close(peaks(d)[1].theta,90);
  });
  it('5.7 同一峰值和同一总辐射功率对应两种不同的比较',()=>{
    const a=K.evalLinear({N:10,d:.5,theta0:30}), b=K.evalLinear({N:10,d:.7,theta0:30});
    close(a.mt.peak,b.mt.peak);
    close(a.D/b.D,1.34,.005);
    close(b.D/a.D,.745,.0005);
    close(b.frac.grating,.447,.0005);
  });
  it('5.7 同一副十二元阵只改间距，两种总功率的比较都以半波阵为参照', () => {
    for (const [d, total, sameTotal] of [[.5, 1, 1], [.68, 1.2632, .7916]]) {
      const r = K.evalLinear({ N: 12, theta0: 30, d });
      const m = K.targetPower(r, 30);
      close(m.relative, 1);
      close(m.total, total, .0001);
      close(m.sameTotal, sameTotal, .0001);
    }
  });
  it('5.8 零点与半功率点分开测量，宽度收紧后可以换权值复核', () => {
    for (const [weight, sll, hp, fn] of [['cheb', 30, 7.98, 21.42], ['taylor', 30, 8.07, 21.69], ['cheb', 26, 7.53, 19.38]] as const) {
      const r = K.evalLinear({ N: 16, d: .5, weight, sll });
      assert.ok(K.hasZeroPair(r));
      close(r.mt.hpbw, hp, .005);
      close(r.mt.fnbw, fn, .005);
      for (const u of r.mt.uHalf) close(K.afAbs(r.w, r.x, u) ** 2 / r.mt.peak ** 2, .5);
    }
    assert.equal(K.hasZeroPair(K.evalLinear({ N: 4, d: .5, amp: [1, 2, 2, .5] })), false);
  });
  it('5.12 直接复算四个按钮的指向和同一目标处的强度', () => {
    const section = page.split('data-n="5.12"')[1].split('data-sb="S5"')[0];
    const buttons = Array.from(section.matchAll(/data-sbset='([^']+)'/g), m => JSON.parse(m[1]).state);
    assert.equal(buttons.length, 4);
    buttons.forEach((p, i) => {
      const r = K.evalLinear({ ...p, P: null, fRatio: p.f_ratio });
      close(r.mt.thetaPeak, [30, 23.578, 30, 23.578][i], .001);
      close(K.targetPower(r, p.theta0).relative, [1, 0, 1, .410533][i], .00001);
    });
  });
  it('5.13 失败方案在光栅与阵列两图有同一个负一级副本', () => {
    const u = Math.sin(Math.PI / 3);
    for (const d of [.6, .5]) {
      const orders = K.gratingOrders(d, u);
      const array = K.evalLinear({ N: 14, d, weight: 'cheb', sll: 30, theta0: 60 });
      const copy = array.mt.grating.find((v: { peakInside: boolean }) => v.peakInside);
      assert.equal(orders.length, d === .6 ? 2 : 1);
      if (d === .6) close(copy.theta, orders[0].theta);
      else assert.equal(copy, undefined);
    }
  });
  it('5.12 主控台的初始几何和指向与首个对照按钮一致',()=>{
    const section=page.split('data-n="5.12"')[1].split('</section>')[0];
    const start=JSON.parse(section.match(/data-sbset='([^']+)'/)![1]).state;
    const lab=JSON.parse(section.match(/data-sb="S5" data-opts='([^']+)'/)![1]).state;
    for(const field of ['mode','N','d','theta0','weight','f_ratio','ttd']) assert.equal(lab[field],start[field]);
    assert.equal(lab.theta0,30);
  });
});

it('5.8、5.9、5.12、5.13 的读数、临界档位和案例条件与内核相符', () => {
  const html = readFileSync(new URL('../../../public/ch05/index.html', import.meta.url), 'utf8');
  const data = readFileSync(new URL('../../../public/assets/aistudio/data_3abc7c9d.js', import.meta.url), 'utf8');
  assert.doesNotMatch(html + source + data, /往主瓣一侧|向主瓣一侧|必然关于法线对称|一千千米/);
  close(evaluate().mt.fnbw, 14.36, .005);
  close(evaluate({ weight: 'cheb' }).mt.fnbw, 21.42, .005);
  const bound = 1 / (1 + Math.sin(Math.PI / 3));
  for (const [limit, step] of [[bound, .534], [2 * bound / Math.sqrt(3), .618]]) {
    assert.ok(step < limit && step + .002 > limit);
    assert.ok(html.includes(limit.toFixed(6)) && html.includes(step.toFixed(3) + 'λ'));
  }
  assert.match(html, /正入射 · 看一比特的镜像瓣/);
  assert.match(html, /0.0013 m \/ 10⁷ m/);
});
