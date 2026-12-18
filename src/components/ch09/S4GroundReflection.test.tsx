import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { observe, street } from '../../chapters/ch09/road.ts';
import { DesignProvider } from '../../chapters/ch09/SharedDesign.tsx';
import { evaluateGroundReflection } from '../../kernel/propGround/groundrefl.ts';
import { reflectionForRoad, S4GroundReflection } from './S4GroundReflection.tsx';

const trial = { ...street, epsR: 15, sigma: .005 };

test('9.4 S4 从街道 B 点开始，图例和相量取同一组菲涅耳系数', () => {
  const { ray } = observe(street);
  const html = renderToStaticMarkup(<DesignProvider><S4GroundReflection /></DesignProvider>);
  assert.ok(html.includes('掠射角 ψ = '+ray.psiDeg.toFixed(2)+'°'));
  assert.ok(html.includes('反射场 '+ray.gammaMag.toFixed(3)+' ∠ '+ray.gammaPhaseDeg.toFixed(1)+'°'));
  assert.doesNotMatch(html, /NaN|Infinity/);
});

test('9.4 S4 仅传材料、极化、工作频率和粗糙度，S5 随手机位置重算掠射角', () => {
  const atC = { ...street, dM: 35, hr: 1.6, reflection: false };
  const fields = reflectionForRoad({ ...trial, epsR: 5, sigma: .002, pol:'v', sigmaHM:.01 });
  assert.ok(fields);
  const route = { ...atC, ...fields };
  assert.equal(route.dM, atC.dM);
  assert.equal(route.hr, atC.hr);
  assert.equal(route.reflection, true);
  const { ray } = observe(route);
  assert.notEqual(ray.psiDeg, observe(street).ray.psiDeg);
  const active = evaluateGroundReflection(3.5e9, ray.psiDeg, 5, .002, .01);
  assert.ok(Math.abs(ray.gammaMag - active.gammaVMag) < 1e-9);
  const restored = { ...route, ...reflectionForRoad(trial) };
  assert.equal(restored.epsR, undefined);
  assert.equal(restored.sigma, undefined);
  assert.equal(observe(restored).lossDb, observe({ ...atC, reflection:true }).lossDb);
});

test('9.4 S4 拒绝超出 W2 适用范围的试算，保留边界参数', () => {
  for (const freqMhz of [99,6001]) assert.equal(reflectionForRoad({...trial, freqMhz}), null);
  assert.equal(reflectionForRoad({...trial,sigmaHM:1.01}),null);
  for (const freqMhz of [100,6000]) assert.ok(reflectionForRoad({...trial, freqMhz, sigmaHM: 1}));
});
