import assert from 'node:assert/strict';
import test from 'node:test';
import { dipoleReading, fieldRadius, reflectedFraction } from './dipolePlate.ts';
import { vDipolePatternCut } from './vdipole.ts';
import { mirrorWave } from './mirrorWave.ts';

test('The 3D plate shares one field scale and reproduces the normal projection', () => {
  for (const angle of [0,1,30,60,90,106,107,120,150,180]) {
    const factor = Math.sin(angle*Math.PI/360);
    assert.ok(Math.abs(fieldRadius(angle,0,1,0)-factor)<1e-12);
    assert.ok(Math.abs(dipoleReading(angle).normal-factor**2)<1e-12);
  }
  assert.ok(fieldRadius(180,0,0,1)<1e-8);
  assert.equal(dipoleReading(0).total,0);
  assert.equal(dipoleReading(180).total,1);
  assert.equal(dipoleReading(90).total.toFixed(3),'0.548');
});

test('Every D2 resistance and the G2 interval are consistent with the kernel', () => {
  assert.deepEqual([0,30,60,90,120,150,180].map(g=>dipoleReading(g).rRadOhm.toFixed(2)),
    ['0.00','5.82','20.98','40.03','57.35','69.01','73.08']);
  assert.ok(dipoleReading(106).rRadOhm<50 && dipoleReading(107).rRadOhm>50);
});

test('Finite spacing affects the parallel pair only, including at the 1° boundary', () => {
  const cut = (g:number,s:number)=>vDipolePatternCut(g,.25,s,72);
  assert.notDeepEqual(cut(0,.01),cut(0,.25));
  assert.deepEqual(cut(1,.01),cut(1,.25));
  assert.equal(cut(0,0)[0].ampAbs,0);
});

test('A 50 ohm real part alone does not determine reflected power', () => {
  assert.equal(reflectedFraction(0),0);
  assert.equal(reflectedFraction(50),.2);
  assert.equal(reflectedFraction(-50),.2);
});

test('The standing wave has complementary nodes and a constant travelling-wave control', () => {
  assert.ok(mirrorWave(.5,true).e < 1e-12);
  assert.equal(mirrorWave(.5,true).h,2);
  assert.ok(mirrorWave(.25,true).h < 1e-12);
  for(let i=0;i<=100;i++){
    const {e,h}=mirrorWave(i/100,true);
    assert.ok(Math.abs(e*e+h*h-4)<1e-12);
    assert.deepEqual(mirrorWave(i/100,false),{e:1,h:1});
  }
});
