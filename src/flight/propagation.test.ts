import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sites, stroke, tip, projection, coupling, packet, fieldRatio, skyPath, weather } from './propagation.ts';

test('Flight integrates only the cloud and rain segments actually traversed',()=>{
  const loss=weather(20,50);
  assert.equal(loss(.2),0);
  assert.equal(loss(.4),loss(.55));
  assert.ok(Math.abs(loss(1)-loss(.4)-2*4.526)<.02);
  assert.equal(weather(20,0)(1),loss(.4));
  assert.ok(Math.abs(fieldRatio(10)**2-.1)<1e-10);
  assert.ok(coupling(90)<1e-20);
  assert.equal(coupling(0),1);
});
test('A finite packet leaves the source and only later excites the distant terminal',()=>{
  assert.equal(packet(12),1);
  assert.equal(packet(12-80),0);
  assert.equal(packet(92),0);
  assert.equal(packet(92-80),1);
  assert.equal(packet(104-80),0);
});
test('Flight distinguishes a single F2 return from an escaping ray',()=>{
  const low=skyPath(12),high=skyPath(24);
  assert.equal(low.returned,true);
  assert.equal(low.points.at(-1)?.hKm,0);
  assert.equal(high.returned,false);
  assert.ok(high.points.at(-1)!.hKm>500);
});

test('Surface tracers stay on the metal and share a symmetric, tapered displacement',()=>{
  let previous=stroke(0);
  for (const site of sites) {
    assert.equal(stroke(-site),stroke(site));
    assert.ok(stroke(site)<previous);
    assert.ok(site-stroke(site)>.17 && site+stroke(site)<tip-.06);
    previous=stroke(site);
  }
  assert.ok(stroke(tip)<1e-12);
});
test('With the same incident wave, voltage-like motion scales linearly, power quadratically',()=>{
  for(const [deg,ratio] of [[0,1],[45,Math.SQRT1_2],[60,.5],[90,0]]) {
    assert.ok(Math.abs(projection(deg)-ratio)<1e-12);
    assert.ok(Math.abs(coupling(deg)-ratio**2)<1e-12);
  }
  assert.equal(projection(90),0);
});
